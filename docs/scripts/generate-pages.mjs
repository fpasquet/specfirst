#!/usr/bin/env node
/**
 * Génère les pages de la documentation tirées des fichiers du dépôt, qui restent leur seule source :
 *
 *   content/docs/skills/<skill>.md        README.md du skill, avec la version et la description de son SKILL.md (frontmatter)
 *   content/docs/reference/format-projet.md  tables des schémas de schemas/ (format des projets)
 *   content/docs/reference/sources-mdx.md  format des sources MDX : en-tête de mdx.mjs, schéma du frontmatter,
 *                                          fichiers et état E2 de l'exemple Orbe
 *   content/docs/reference/scripts.md      en-têtes des scripts des skills (usage et options)
 *   content/docs/reference/tickets.mdx     tickets de l'exemple Orbe, nouvelles specs et évolution : les lots que la galerie
 *                                          écrit (npm run gallery, lancé avant au build), affichés par <TicketPreview>
 *
 * Les deux dossiers sont entièrement générés (et ignorés par git) : ne rien y écrire à la main.
 * Usage : node scripts/generate-pages.mjs   (lancé par npm run dev et npm run build)
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(DOCS, '..');
const CONTENT = join(DOCS, 'content', 'docs');
const REPO = 'https://github.com/fpasquet/specfirst/blob/main';

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const json = (value) => JSON.stringify(value, null, 2) + '\n';

/** Échappe les chevrons hors du code : en Markdown, « <projet> » serait lu comme une balise HTML et disparaîtrait. */
function escapeText(markdown) {
  let fence = null;
  return markdown
    .split('\n')
    .map((line) => {
      const marker = line.match(/^\s*(```+|~~~+)/)?.[1];
      if (marker && (!fence || marker.startsWith(fence))) {
        fence = fence ? null : marker;
        return line;
      }
      return fence ? line : escapeInline(line);
    })
    .join('\n');
}

/** Échappe les « < » d'une ligne hors de ses portions de code : une portion s'ouvre sur une suite d'accents graves et se
 * ferme sur une suite de même longueur ; un accent grave précédé d'une barre oblique inverse n'ouvre rien. */
function escapeInline(line) {
  let out = '';
  for (let i = 0; i < line.length; ) {
    if (line[i] === '\\') {
      out += line.slice(i, i + 2);
      i += 2;
    } else if (line[i] === '`') {
      const run = /^`+/.exec(line.slice(i))[0];
      const close = new RegExp(`(?<!\`)${run}(?!\`)`, 'g');
      close.lastIndex = i + run.length;
      const end = close.exec(line) ? close.lastIndex : i + run.length;
      out += line.slice(i, end);
      i = end;
    } else {
      out += line[i] === '<' ? '&lt;' : line[i];
      i += 1;
    }
  }
  return out;
}

/** Frontmatter YAML de la page : valeurs simples, toujours quotées. */
const frontmatter = (fields) =>
  `---\n${Object.entries(fields)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join('\n')}\n---\n\n`;

/** Champs utiles du frontmatter d'un SKILL.md (name, description en bloc plié, metadata.version). */
function skillMeta(text) {
  const block = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
  const lines = block.split('\n');
  const meta = {};
  for (let i = 0; i < lines.length; i++) {
    const [, key, value] = lines[i].match(/^(\w[\w-]*):\s*(.*)$/) ?? [];
    if (!key) continue;
    if (/^[>|]-?$/.test(value)) {
      const folded = [];
      while (lines[i + 1]?.startsWith('  ')) folded.push(lines[++i].trim());
      meta[key] = folded.join(' ');
    } else meta[key] = value.replace(/^["']|["']$/g, '');
  }
  meta.version = block.match(/^\s+version:\s*["']?([^"'\n]+)/m)?.[1];
  return meta;
}

// Skills : ordre du tableau du README de la racine (la chaîne de travail), puis les autres par ordre alphabétique
const skillDirs = readdirSync(join(ROOT, 'skills'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(ROOT, 'skills', e.name, 'SKILL.md')))
  .map((e) => e.name);
const rootReadme = read('README.md');
const rank = (name) => {
  const at = rootReadme.indexOf(`skills/${name}/`);
  return at < 0 ? Infinity : at;
};
const skills = skillDirs.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));

function skillPage(name) {
  const meta = skillMeta(read(`skills/${name}/SKILL.md`));
  let body = read(`skills/${name}/README.md`).replace(/^# .*\n+/, '');
  // Liens du README : vers un autre skill → sa page ; vers un fichier du dépôt → GitHub
  body = body.replace(/\]\((?!https?:|#|mailto:)([^)\s]+)\)/g, (_, target) => {
    const [path, anchor = ''] = target.split('#');
    const other = path.match(/^\.\.\/([a-z0-9-]+)\/README\.md$/)?.[1];
    if (other && skills.includes(other)) return `](/docs/skills/${other}${anchor && `#${anchor}`})`;
    const resolved = new URL(path, `${REPO}/skills/${name}/`).href;
    return `](${resolved}${anchor && `#${anchor}`})`;
  });
  // La version, le SKILL.md et le journal s'affichent dans l'en-tête de la page (components/skill-header.tsx)
  return (
    frontmatter({
      title: name,
      description: meta.description.split(' Utiliser dès que')[0],
      source: `skills/${name}/README.md`,
      version: meta.version,
    }) + escapeText(body)
  );
}

// Schémas : une table par objet (clé, type, obligatoire, description), les sous-objets en clés pointées
function typeLabel(schema, root) {
  if (schema.$ref) return `\`${schema.$ref.split('/').pop()}\` (plus bas)`;
  if (schema.enum) return schema.enum.map((v) => `\`${v}\``).join(', ');
  if (schema.oneOf) return schema.oneOf.map((s) => typeLabel(s, root)).join(' ou ');
  if (schema.type === 'array') return `liste de ${typeLabel(schema.items ?? {}, root)}`;
  if (schema.type === 'object') {
    if (schema.properties) return 'objet (plus bas)';
    const keys = schema.propertyNames?.pattern ? `clés \`${schema.propertyNames.pattern}\`` : 'clés libres';
    return schema.additionalProperties ? `objet, ${keys} → ${typeLabel(schema.additionalProperties, root)}` : `objet, ${keys}`;
  }
  const types = { string: 'texte', boolean: 'booléen', integer: 'entier', number: 'nombre' };
  const label = types[schema.type] ?? schema.type ?? 'valeur';
  return schema.pattern ? `${label} \`${schema.pattern}\`` : label;
}

const cell = (text = '') => text.replace(/\|/g, '\\|').replace(/\n/g, ' ');

function schemaTables(schema, root, path = '') {
  const rows = [];
  const nested = [];
  for (const [key, prop] of Object.entries(schema.properties ?? {})) {
    const name = path + key;
    const required = (schema.required ?? []).includes(key) ? 'oui' : '';
    rows.push(`| \`${name}\` | ${cell(typeLabel(prop, root))} | ${required} | ${cell(escapeText(prop.description ?? ''))} |`);
    const inner = prop.type === 'array' ? prop.items : prop;
    if (inner?.properties) nested.push([`${name}${prop.type === 'array' ? '[]' : ''}.`, inner]);
    for (const option of prop.oneOf ?? []) if (option.properties) nested.push([`${name}.`, option]);
  }
  let out = rows.length ? `| Clé | Type | Obligatoire | Description |\n|---|---|---|---|\n${rows.join('\n')}\n` : '';
  for (const [prefix, inner] of nested) out += `\n${schemaTables(inner, root, prefix)}`;
  return out;
}

function formatPage() {
  // Le frontmatter des sources MDX a sa page, avec le reste du format des sources
  const files = readdirSync(join(ROOT, 'schemas')).filter((f) => f.endsWith('.schema.json') && f !== 'mdx.schema.json').sort();
  const order = ['site', 'feature', 'published', 'design-system', 'tickets'];
  files.sort((a, b) => order.indexOf(a.split('.')[0]) - order.indexOf(b.split('.')[0]));
  let body =
    "Le format des projets est un contrat : les skills de conception de specfirst l'écrivent, `design-system` le lit pour l'application, et `requirements-doc` en tire le cahier des charges. Les schémas JSON de [`schemas/`](" +
    `${REPO.replace('/blob/main', '/tree/main')}/schemas) en sont la référence ; cette page en est tirée. Les clés inconnues sont tolérées, sauf dans les étapes des scénarios. Les sources des écrans ont leur page : [Sources MDX](/docs/reference/sources-mdx). Un projet complet : [l'exemple Orbe](/docs/galerie).\n`;
  for (const file of files) {
    const schema = JSON.parse(read(`schemas/${file}`));
    body += `\n## ${escapeText(schema.title)}\n\n${escapeText(schema.description ?? '')} Schéma : [\`${file}\`](${REPO}/schemas/${file}).\n\n`;
    if (schema.properties) body += schemaTables(schema, schema);
    else if (schema.additionalProperties) body += `Un objet : ${escapeText(typeLabel(schema, schema))}.\n`;
    for (const [name, def] of Object.entries(schema.$defs ?? {})) {
      body += `\n### \`${name}\`\n\n${def.description ? `${escapeText(def.description)}\n\n` : ''}`;
      body += def.properties ? schemaTables(def, schema) : `${escapeText(typeLabel(def, schema))}\n`;
    }
  }
  return frontmatter({ title: 'Format des projets', description: 'Les fichiers de configuration des projets, tirés des schémas JSON (format 2).', source: 'schemas' }) + body;
}

// Scripts : l'en-tête /** … */ de chaque script, tel quel ; les copies de shared/ une seule fois
// Sources MDX : l'exemple Orbe pour se repérer, puis le schéma du frontmatter et l'en-tête de mdx.mjs, qui fait foi
function mdxPage() {
  const schema = JSON.parse(read('schemas/mdx.schema.json'));
  const feature = 'examples/orbe/ui/sources/demandes';
  const tree = readdirSync(join(ROOT, feature), { recursive: true })
    .map((f) => f.split('\\').join('/'))
    .filter((f) => /\.(mdx|html|json)$/.test(f))
    .sort();
  let body =
    "Les specs s'écrivent en MDX : le texte d'un écran dans un fichier `.mdx`, chacune de ses maquettes dans un fichier HTML à part. Une relecture lit le texte comme un document, et un diff montre une phrase changée sans la noyer dans le balisage des maquettes. `build.mjs` rend ces sources en pages HTML, qui ne se committent pas. `split.mjs` écrit les sources d'une nouvelle fonctionnalité dans ce format. Seules les sections libres (écarts…) s'écrivent en HTML. Un projet d'avant \`ui-specs\` 4.0.0, aux sources HTML, se convertit avec \`ui-specs\` 4.x : `build.mjs` refuse ses sources HTML.\n" +
    `\n## Les fichiers d'une fonctionnalité\n\nLa fonctionnalité « demandes » de l'exemple Orbe, dans \`ui/sources/demandes/\` :\n\n\`\`\`text title="ui/sources/demandes/"\n${tree.join('\n')}\n\`\`\`\n` +
    "\nLe préfixe numérique donne l'ordre des sections dans la page de la fonctionnalité ; le nom dit le genre de la source. Chaque maquette est un fichier HTML dont l'élément racine porte `data-frame=\"e2-desktop\"`.\n" +
    `\n## Un état d'écran\n\n\`030-e2.mdx\`, tel qu'il est dans l'exemple :\n\n\`\`\`mdx title="ui/sources/demandes/030-e2.mdx"\n${read(`${feature}/030-e2.mdx`).trim()}\n\`\`\`\n` +
    `\n## Le brief du projet\n\n\`sources/brief.mdx\`, facultatif, s'affiche sur l'accueil du site : le contexte, les objectifs, le périmètre et les contraintes, en une page. Celui de l'exemple :\n\n\`\`\`mdx title="ui/sources/brief.mdx"\n${read('examples/orbe/ui/sources/brief.mdx').trim()}\n\`\`\`\n` +
    `\n## Frontmatter\n\n${escapeText(schema.description)} Schéma : [\`mdx.schema.json\`](${REPO}/schemas/mdx.schema.json).\n`;
  for (const [name, def] of Object.entries(schema.$defs)) body += `\n### \`${name}\`\n\n${escapeText(def.description)}\n\n${schemaTables(def, schema)}`;
  body += `\n## Règles du format\n\nL'en-tête de [\`mdx.mjs\`](${REPO}/shared/scripts/mdx.mjs), qui lit les sources et refuse tout écart, avec le fichier et la ligne :\n\n${escapeText(headerMarkdown(scriptHeader(read('shared/scripts/mdx.mjs'))))}\n`;
  return frontmatter({ title: 'Sources MDX', description: "Le format des sources des specs : le texte en MDX, chaque maquette dans son fichier HTML.", source: 'shared/scripts/mdx.mjs' }) + body;
}

function scriptHeader(text) {
  const doc = text.match(/^(?:#!.*\n)?(?:\/\/.*\n)*\/\*\*\n([\s\S]*?)\n\s*\*\//)?.[1];
  return doc && reflow(doc.split('\n').map((line) => line.replace(/^ \* ?| \*$/, '')).join('\n').trim());
}

/**
 * Recolle les lignes d'un paragraphe que le code coupe vers 120 colonnes, pour que la page les remette à la largeur de
 * l'écran (les blocs de texte reviennent à la ligne, app/global.css). Une ligne courte, indentée (options, exemples),
 * qui finit par « : » ou qui commence une liste ou un usage garde sa place.
 */
function reflow(text) {
  const lines = [];
  for (const line of text.split('\n')) {
    const prev = lines.at(-1);
    const joins =
      prev &&
      prev.length >= 80 &&
      line.trim() &&
      !/^\s/.test(prev) &&
      !/^\s/.test(line) &&
      !/:$/.test(prev.trimEnd()) &&
      !/^([-*•]\s|\d+[.)]\s|Usage\b|Exemples?\b)/.test(line);
    if (joins) lines[lines.length - 1] = `${prev} ${line}`;
    else lines.push(line);
  }
  return lines.join('\n');
}

/**
 * En-tête d'un script en Markdown : ses paragraphes de prose en texte, qui revient à la ligne comme le reste de la page,
 * et le reste (usage, options, fichiers) dans des blocs ```text usage, que lib/code-highlight.ts colore.
 */
function headerMarkdown(header) {
  const parts = [];
  let code = [];
  const flush = () => {
    if (code.length) parts.push(`\`\`\`text usage\n${code.map(joinUsage).join('\n\n')}\n\`\`\``);
    code = [];
  };
  for (const block of header.split(/\n\s*\n/)) {
    if (isProse(block)) {
      flush();
      parts.push(proseMarkdown(block));
    } else code.push(block);
  }
  flush();
  return parts.join('\n\n');
}

const LIST_ITEM = /^\s*([-*•]|\d+[.)])\s/;

/** Recolle à leur élément les lignes de suite d'une liste (« - … » puis « … » plus en retrait), et ramène les éléments
 * en retrait au bord : une liste dans la prose. */
function joinListItems(lines) {
  const out = [];
  let item = null; // retrait de l'élément en cours
  for (const line of lines) {
    const indent = /^\s*/.exec(line)[0].length;
    if (item !== null && indent > item && !LIST_ITEM.test(line)) {
      out[out.length - 1] += ` ${line.trim()}`;
      continue;
    }
    item = LIST_ITEM.test(line) ? indent : null;
    out.push(item === null ? line : line.trimStart());
  }
  return out;
}

/** Colonne où commence la description d'une ligne d'usage (après le terme et au moins deux espaces), ou la suite de
 * « Usage : » ; null si la ligne n'en a pas. */
function descriptionColumn(line) {
  const term = /^\s*\S(?:.*?\S)?\s{2,}(?=\S)/.exec(line);
  if (term) return term[0].length;
  const usage = /^(?:Usage|Exemples?)\s*:\s*/.exec(line);
  return usage ? usage[0].length : null;
}

/** Recolle à sa ligne la suite d'une description ou d'un usage, renvoyée à la ligne sous sa colonne : le bloc revient
 * à la ligne de lui-même, à la largeur de l'écran, et aligne la suite sous la colonne (lib/code-highlight.ts). Un terme
 * qui déborde sur la colonne du tableau n'en est séparé que par une espace : il en reçoit une seconde. */
function joinUsage(block) {
  const out = [];
  let column = null; // colonne de la ligne en cours
  let table = null; // colonne et retrait des lignes du tableau en cours
  let row = 0; // retrait de la ligne en cours
  for (let line of block.split('\n')) {
    if (!line.trim()) {
      out.push(line);
      column = table = null;
      continue;
    }
    const indent = /^\s*/.exec(line)[0].length;
    const floor = Math.min(column ?? Infinity, table?.column ?? Infinity) - 1;
    if (out.length && column !== null && indent > row && indent >= floor && !/^\s*(?:[-*•]|\d+[.)]|node|npx|npm|git|gh)\s/.test(line)) {
      out[out.length - 1] += ` ${line.trim()}`;
      continue;
    }
    if (table && indent === table.indent && descriptionColumn(line) === null) {
      const term = /^\s*\S+ (?=\S)/.exec(line);
      if (term && term[0].length >= table.column - 1) line = `${term[0]} ${line.slice(term[0].length)}`;
    }
    out.push(line);
    row = indent;
    column = descriptionColumn(line);
    if (column !== null && !/^(?:Usage|Exemples?)\s*:/.test(line)) table = { column: table?.column ?? column, indent };
    else if (column === null) table = table && indent === table.indent ? table : null;
  }
  return out.join('\n');
}

/** Un paragraphe ou une liste de prose : aucune ligne en retrait (hors suite d'un élément de liste), ni usage, ni
 * commande, ni simple intitulé (« Sorties : »). */
function isProse(block) {
  const lines = joinListItems(block.split('\n'));
  return (
    lines.every((line) => !/^\s/.test(line)) &&
    !/^(Usage|Exemples?)\s*:/.test(lines[0]) &&
    !lines.some((line) => /^(node|npx|npm|git|gh)\s/.test(line)) &&
    !(lines.length === 1 && /:\s*$/.test(lines[0]) && lines[0].length <= 60)
  );
}

// Dans la prose d'un en-tête : attribut="valeur", chemin (qui peut contenir des <paramètres>, et ne finit pas par le
// point de la phrase), <paramètre>, { objet }, "clé", --option, fichier
const PLACEHOLDER = String.raw`<[^<>\s]+>`;
const CODEISH = new RegExp(
  [
    String.raw`[\w-]+="[^"\n]*"`,
    String.raw`(?:<[^<>\n]{1,60}>|[\w*@~-])(?:${PLACEHOLDER}|[\w.*@/~-])*\/(?:${PLACEHOLDER}|[\w.*@/~-])*(?<!\.)`,
    String.raw`<[^<>\n]{1,60}>`,
    String.raw`\{[^{}\n]{0,120}\}`,
    String.raw`"[^"\s]{1,40}"(?::\s*(?:true|false|null|\d+))?`,
    String.raw`(?<![\p{L}\p{N}_-])--[a-zA-Z][\w-]*`,
    String.raw`(?<![\p{L}\p{N}_./-])(?:${PLACEHOLDER}|[\w*@-])(?:${PLACEHOLDER}|[\w.*@-])*\.(?:mjs|cjs|js|ts|tsx|json|mdx?|html|css|png|svg|ya?ml|feature|txt)\b`,
  ].join('|'),
  'u',
);

/** Une ligne de prose en Markdown : les accents graves de l'en-tête gardés, les termes de code mis entre accents graves
 * (deux termes accolés n'en font qu'un), le reste échappé. */
function inlineMarkdown(text) {
  const parts = [];
  const add = (value, code) => {
    const last = parts.at(-1);
    if (last && last.code === code) last.value += value;
    else if (value) parts.push({ value, code });
  };
  text.split(/(`[^`\n]+`)/).forEach((chunk, i) => {
    if (i % 2) return add(chunk.slice(1, -1), true);
    chunk.split(new RegExp(`(${CODEISH.source})`, 'u')).forEach((part, j) => add(part, j % 2 === 1));
  });
  return parts
    .map(({ value, code }) => (code ? `\`${value}\`` : value.replace(/[\\`*_[\]{}]/g, '\\$&')))
    .join('')
    .replace(/^#/, '\\#');
}

/** Prose d'un en-tête en Markdown : une ligne par paragraphe, sauf les éléments d'une liste, qui restent ensemble. */
function proseMarkdown(block) {
  const lines = joinListItems(block.split('\n'));
  return lines
    .map((line, i) => {
      const md = inlineMarkdown(line.replace(/^•\s/, '- '));
      return i === 0 ? md : `${LIST_ITEM.test(line) && LIST_ITEM.test(lines[i - 1]) ? '\n' : '\n\n'}${md}`;
    })
    .join('');
}

function scriptsPage() {
  const manifest = JSON.parse(read('shared/manifest.json')).files;
  const section = (title, intro, entries) =>
    `\n## ${title}\n\n${intro}\n` +
    entries
      .map(([file, header, owners]) => {
        const copies = owners ? `\n\nCopié dans ${owners.map((skill) => `\`${skill}\``).join(', ')}.` : '';
        return `\n### \`${file}\`\n\n${header ? headerMarkdown(header) : 'Pas d’en-tête.'}${copies}\n`;
      })
      .join('');
  let body =
    "L'en-tête de chaque script, tiré du code : usage, options et sorties. Les scripts se lancent avec Node 18 ou plus, sans dépendance, depuis la racine du dépôt qui contient les specs (`node <dossier du skill>/scripts/build.mjs specs/ui`), ou de l'application pour `design-system`. Les agents les appellent d'eux-mêmes ; cette page sert à les lancer à la main ou en CI.\n";
  for (const skill of skills) {
    const dir = join(ROOT, 'skills', skill, 'scripts');
    if (!existsSync(dir)) continue;
    const own = readdirSync(dir)
      .filter((f) => f.endsWith('.mjs') && !manifest[`scripts/${f}`]?.includes(skill))
      .sort()
      .map((f) => [f, scriptHeader(readFileSync(join(dir, f), 'utf8'))]);
    if (own.length) body += section(skill, `Dans \`skills/${skill}/scripts/\`.`, own);
  }
  const shared = Object.entries(manifest)
    .filter(([path]) => path.startsWith('scripts/'))
    .map(([path, owners]) => [path.slice(8), scriptHeader(read(`shared/${path}`)), owners]);
  body += section('Communs', 'Une seule source dans `shared/scripts/`, copiée dans chaque skill qui en a besoin.', shared);
  return frontmatter({ title: 'Scripts', description: 'Usage et options des scripts des skills, tirés de leurs en-têtes.', source: 'shared/scripts' }) + escapeText(body);
}

// Tickets : les lots de l'exemple (specs neuves, puis après une évolution), que la galerie écrit (npm run gallery, lancé avant au build) et que la page
// affiche avec <TicketPreview> ; sans galerie, la page le dit et les aperçus aussi
function ticketsPage() {
  const indexFile = join(DOCS, 'public', 'galerie', 'tickets', 'tickets.json');
  const index = existsSync(indexFile) ? JSON.parse(readFileSync(indexFile, 'utf8')) : null;
  const lot = index
    ? `\`\`\`text\n${['tickets.json', ...index.tickets.flatMap((t) => [t.file, ...t.attachments])].join('\n')}\n\`\`\``
    : "La galerie n'est pas construite : `npm run gallery` écrit les lots de l'exemple, puis `npm run pages` cette page.";
  const indexBlock = index ? `\`\`\`json title="tickets.json"\n${JSON.stringify(index, null, 2)}\n\`\`\`` : '';
  const body = `\`tickets.mjs\` (skill \`ui-specs\`) tire des specs un lot de tickets pour n'importe quel outil de suivi : GitHub, GitLab, Jira, Linear, Trello, fichiers Markdown… Le skill [\`tickets\`](/docs/skills/tickets) l'envoie ensuite avec l'accès disponible (connecteur, CLI ou API de l'outil), en suivant les conventions de la cible ([\`outils.md\`](${REPO}/skills/tickets/references/outils.md)), puis inscrit la référence de chaque ticket créé dans \`feature.json\`. Aucun des deux skills ne contient de code propre à un outil, sauf un script pour les champs que la CLI de GitHub ne règle pas. Les options du lot (\`--by feature\`, \`--record\`…) sont sur la page [Scripts](/docs/reference/scripts), et la prise et la livraison des tickets dans [Travailler par tickets](/docs/equipe/travailler-par-tickets).

Les exigences non fonctionnelles et les décisions techniques du [cahier des charges](/docs/skills/requirements-doc) ne font pas de ticket : ce sont des conditions de « terminé », que l'équipe rappelle dans ses tickets.

Cette page montre deux lots de [l'exemple Orbe](/docs/galerie), écrits à chaque build de la documentation : celui des specs telles qu'elles sont et celui d'une évolution.

## Des tickets courts

Un ticket doit se lire, se valider et se tester seul, en quelques minutes. Le lot découpe donc chaque fonctionnalité :

- un **ticket parent** : l'objectif de la fonctionnalité, ses écrans dans l'ordre où les prendre, ses règles, et les points ouverts qui ne visent aucun écran ;
- un **ticket par écran**, sous-ticket du parent : l'objectif de l'écran, comment l'atteindre pour le tester, ses captures, ses critères d'acceptation et ses points ouverts. Le reste (parcours, suite de l'écran) reste dans les specs, que le ticket cite.

Un ticket n'est **prêt** qu'une fois tranchés les points ouverts bloquants qui le visent. Un point bloque les tickets des écrans qu'il cite (le parent s'il n'en cite aucun), sauf si sa réponse recommandée finit par « (non bloquant) » : elle peut alors se développer telle quelle. Le ticket visé le rappelle en tête de son corps, et le lot le note (\`blocking\`). Dans Orbe, le point sur la confirmation avant de résoudre bloque E2, et celui sur les comptes professionnels, non bloquant, laisse E1 prêt.

Un ticket d'écran **dépend** des écrans qui y mènent : E2, qu'on atteint depuis E1, est bloqué par E1. Le skill \`tickets\` crée le parent d'abord, puis chaque ticket d'écran comme son sous-ticket, bloqué par ceux dont il dépend, avec les liens de l'outil (sous-tickets et « bloqué par » dans GitHub, Jira ou Linear) ou, à défaut, en tête du corps. Une fonctionnalité d'un seul écran tient en un ticket ; \`--by feature\` garde un ticket par fonctionnalité.

Pour une application à construire, \`--components\` ajoute en tête du lot un **ticket des composants** partagés, tiré de la référence design : les composants de base (boutons, champs, pastilles d'état) et les templates communs aux écrans (coquilles desktop et mobile), avec leurs variantes, les écrans qui les emploient et une capture de chacun. Les tickets des écrans en dépendent : chacun emploie ces composants au lieu de les refaire. À l'évolution, il ne garde que les composants qui changent.

Le résumé du lot (\`lot.mjs\` du skill \`tickets\`) range les tickets en **vagues** : la première n'attend aucun ticket, chacune des suivantes attend celles d'avant. Les tickets d'une même vague se prennent en parallèle, par plusieurs personnes ou agents. Dans Orbe : les composants, puis E1, puis E2.

Le lot des specs d'Orbe, dans l'ordre d'envoi, avec la vague de chaque ticket :

<TicketLot lot="tickets" />

## Le lot

\`\`\`bash
node skills/ui-specs/scripts/tickets.mjs examples/orbe/ui --components
\`\`\`

${lot}

- \`tickets.json\` : l'index du lot, à lire plutôt que les corps (schéma : [Format des projets](/docs/reference/format-projet)). Il donne le parent (\`parent\`) et les tickets qui bloquent chacun (\`depends\`), d'où se tirent les vagues.
- \`composants.md\`, \`demandes.md\`, \`demandes-e1.md\`… : le corps de chaque ticket, en Markdown standard sans HTML. Les annotations des écrans et les règles fonctionnelles y deviennent des critères d'acceptation.
- \`images/\` : une capture par maquette, jointe au ticket de l'écran quand l'outil le permet. Sinon, le ticket renvoie à l'écran du site publié.

## Tickets de nouvelles specs

Le titre proposé et le corps de chaque ticket, tels qu'un outil de suivi les affiche. Le ticket des composants, à prendre en premier :

<TicketPreview lot="tickets" id="composants" height="full" />

Le parent de la fonctionnalité :

<TicketPreview lot="tickets" id="demandes" height="full" />

Puis le ticket d'un écran, ici E2, à prendre après E1 :

<TicketPreview lot="tickets" id="demandes-e2" height="full" />

## Tickets d'évolution

Le support a décidé d'une confirmation courte avant de résoudre une demande : la spec d'E2 change, une règle s'ajoute, le point ouvert est retiré. Sur la branche qui porte cette évolution ([\`evolution.patch\`](${REPO}/examples/orbe/evolution.patch)), \`--changes\` compare les specs à la branche de base, comme une PR, et ne décrit que ce qui change : un ticket par écran modifié, sous un parent qui porte les changements de la fonctionnalité.

\`\`\`bash
node skills/ui-specs/scripts/tickets.mjs <projet>/ui --changes main
\`\`\`

<TicketLot lot="tickets-changes" />

<TicketPreview lot="tickets-changes" height="full" />

<TicketPreview lot="tickets-changes" id="demandes-e2" height="full" />

Si le ticket de la fonctionnalité ou de l'écran a déjà été créé et inscrit (\`--record\`), le lot le rappelle (\`existing\`) : l'agent le complète, par un commentaire ou un ticket lié, plutôt que d'en créer un doublon.

## L'index

\`tickets.json\` du premier lot. Celui d'une évolution a \`"kind": "changes"\` et la branche de base (\`base\`).

${indexBlock}
`;
  return frontmatter({ title: 'Tickets', description: "Les tickets que ui-specs tire des specs pour n'importe quel outil de suivi : un parent par fonctionnalité, un ticket court par écran et leurs dépendances, sur l'exemple Orbe.", source: 'skills/ui-specs/scripts/tickets.mjs' }) + body;
}

// Écriture : les dossiers générés sont recréés à chaque fois (un skill retiré disparaît de la documentation)
for (const [folder, pages, meta] of [
  ['skills', skills.map((name) => [`${name}.md`, skillPage(name)]), { title: 'Skills', pages: skills }],
  [
    'reference',
    [['format-projet.md', formatPage()], ['sources-mdx.md', mdxPage()], ['tickets.mdx', ticketsPage()], ['scripts.md', scriptsPage()]],
    { title: 'Référence', pages: ['format-projet', 'sources-mdx', 'tickets', 'scripts'] },
  ],
]) {
  const dir = join(CONTENT, folder);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [file, text] of pages) writeFileSync(join(dir, file), text);
  writeFileSync(join(dir, 'meta.json'), json(meta));
}
console.log(`Generated ${skills.length} skill page(s) and the reference (format, MDX sources, tickets, scripts) in ${CONTENT}.`);
