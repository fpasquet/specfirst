import { rehypeCodeDefaultOptions, type RehypeCodeOptions } from 'fumadocs-core/mdx-plugins';

type Transformer = NonNullable<RehypeCodeOptions['transformers']>[number];
type Token = { content: string; offset: number; htmlStyle?: Record<string, string> } & Record<string, unknown>;

/** Thèmes des blocs de code : la palette actuelle de GitHub, plus colorée que la version à contraste renforcé, et dont
 * chaque couleur dépasse 5:1 sur le fond des blocs (blanc, et le fond sombre du site). */
export const codeThemes = { light: 'github-light-default', dark: 'github-dark-default' } as const;

/** Couleurs des jetons des en-têtes de scripts, reprises de ces deux thèmes (texte, fonction, constante, variable,
 * chaîne) pour s'accorder au reste du code ; un intitulé est en gras. */
const colors = {
  label: ['#1f2328', '#e6edf3'],
  command: ['#8250df', '#d2a8ff'],
  option: ['#0550ae', '#79c0ff'],
  placeholder: ['#953800', '#ffa657'],
  path: ['#0a3069', '#a5d6ff'],
} as const;
type Kind = keyof typeof colors;

// Une option ou un paramètre ne se coupe pas sur son tiret quand la ligne revient à la ligne
const styleOf = (kind: Kind): Record<string, string> => ({
  '--shiki-light': colors[kind][0],
  '--shiki-dark': colors[kind][1],
  ...(kind === 'label' ? { 'font-weight': '600' } : {}),
  ...(kind === 'option' || kind === 'placeholder' ? { 'white-space': 'nowrap' } : {}),
});

// Dans une ligne d'usage : <paramètre>, "chaîne", --option, chemin ou fichier (une chaîne a la couleur d'un chemin). Le
// jeton qui commence le plus tôt l'emporte : <projet>/ui donne un paramètre puis un chemin, <id>.mdx un paramètre puis
// la suite du chemin.
const TOKEN = new RegExp(
  [
    String.raw`(?<placeholder><[^<>\n]{1,60}>)`,
    String.raw`(?<string>"[^"\n]*")`,
    String.raw`(?<option>(?<![\p{L}\p{N}_-])--?[a-zA-Z][\w-]*)`,
    String.raw`(?<path>(?<![\p{L}\p{N}_./-])(?:[\w.*@~-]+\/[\w.*@/~-]*|\.{0,2}\/[\w.*@/~-]+|[\w*@-][\w.*@-]*\.(?:mjs|cjs|js|ts|tsx|json|mdx?|html|css|png|svg|ya?ml|feature|txt)\b|(?<=>)[\w.*@/~-]*[\w*@~/]))`,
  ].join('|'),
  'gu',
);
const LEAD = /^(\s*)((?:Usage|Exemples?)\s*:\s*)?(?:(node|npx|npm|git|gh)\b)?/;

/** Découpe une ligne d'usage en segments, chacun avec son genre (ou aucun : la couleur du texte). */
export function usageSegments(line: string): [string, Kind | null][] {
  const out: [string, Kind | null][] = [];
  const push = (text: string, kind: Kind | null) => text && out.push([text, kind]);
  // Intitulé court (« Sources : », « Sorties : ») : toute la ligne
  if (/^\S/.test(line) && /:\s*$/.test(line) && line.length <= 60) return [[line, 'label']];
  const [lead, indent, label, command] = LEAD.exec(line)!;
  push(indent, null);
  if (label) push(label, 'label');
  if (command) push(command, 'command');
  let at = lead.length;
  for (const match of line.slice(lead.length).matchAll(TOKEN)) {
    const start = lead.length + match.index!;
    const [kind] = Object.entries(match.groups!).find(([, value]) => value !== undefined)!;
    push(line.slice(at, start), null);
    push(match[0], kind === 'string' ? 'path' : (kind as Kind));
    at = start + match[0].length;
  }
  push(line.slice(at), null);
  return out;
}

/** Retrait des lignes suivantes quand une ligne revient à la ligne : sous la description d'une option ou d'un fichier
 * (après le terme et ses espaces), sinon après « Usage : », sinon sous le début de la ligne. */
export function hangOf(line: string): number {
  const term = /^\s*\S(?:.*?\S)?\s{2,}(?=\S)/.exec(line);
  if (term) return term[0].length;
  const usage = /^(?:Usage|Exemples?)\s*:\s*/.exec(line);
  return usage ? usage[0].length : /^\s*/.exec(line)![0].length;
}

/**
 * ```text usage : les en-têtes des scripts (usage, options, fichiers). Le bloc reste du texte, et chaque ligne reçoit
 * ses couleurs : intitulés, commande, options, paramètres, chemins. Une ligne trop longue revient à la ligne sous sa
 * description (app/global.css, --hang).
 */
function transformerUsage(): Transformer {
  const isUsage = (options: { lang: string; meta?: { __raw?: unknown } }) =>
    options.lang === 'text' && /(^|\s)usage(\s|$)/.test(String(options.meta?.__raw ?? ''));
  return {
    name: 'specfirst:usage',
    tokens(lines) {
      if (!isUsage(this.options)) return;
      const source = this.source.split('\n');
      return (lines as Token[][]).map((tokens, i) => {
        const plain = tokens[0]?.htmlStyle;
        let offset = tokens[0]?.offset ?? 0;
        return usageSegments(source[i] ?? '').map(([content, kind]) => {
          const token: Token = { content, offset, htmlStyle: kind ? styleOf(kind) : plain };
          offset += content.length;
          return token;
        });
      }) as typeof lines;
    },
    line(node, line) {
      if (!isUsage(this.options)) return;
      const hang = hangOf(this.source.split('\n')[line - 1] ?? '');
      if (hang) node.properties.style = `--hang:${hang}ch`;
    },
  };
}

// Langages chargés pour les blocs de code d'un exemple Markdown ; un langage inconnu de Highlights ferait échouer le
// build de la page
const EMBEDDED = new Set(['yaml', 'json', 'jsonc', 'js', 'jsx', 'ts', 'tsx', 'bash', 'sh', 'css', 'html', 'md', 'mdx']);

/**
 * Langages qu'un bloc Markdown ou MDX emploie sans les nommer : YAML pour son frontmatter, et celui de ses blocs de
 * code. Sans eux, Highlights laisse ces parties en texte brut.
 */
function transformerEmbeddedLangs(): Transformer {
  return {
    name: 'specfirst:embedded-langs',
    _fd_prepare(code, options) {
      if (!['md', 'markdown', 'mdx'].includes(options.lang)) return;
      const langs = new Set<string>();
      if (/^---\r?\n/.test(code)) langs.add('yaml');
      for (const [, lang] of code.matchAll(/^\s*(?:`{3,}|~{3,})\s*([\w+-]+)/gm)) if (EMBEDDED.has(lang)) langs.add(lang);
      return Promise.resolve([...langs]);
    },
  };
}

export const codeTransformers: Transformer[] = [
  ...(rehypeCodeDefaultOptions.transformers ?? []),
  transformerEmbeddedLangs(),
  transformerUsage(),
];
