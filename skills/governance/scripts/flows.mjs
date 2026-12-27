/**
 * Workflows d'un dépôt (docs/workflows.md), partagés par workflows.mjs et audit.mjs : lecture, contrôle de la forme,
 * choix du workflow d'un ticket par ses étiquettes.
 *
 * Un workflow par section « ## Nom » (templates/workflows.md), dans un cadre fixe de cinq temps, toujours dans cet ordre :
 *   - **Étiquette** : par défaut               (ou une étiquette de ticket : bug, sécurité… ; un seul workflow par défaut)
 *   - **Analyses** : analyste (consigne)      (facultatif, 3 au plus, l'une après l'autre ; « aucune » si vide)
 *   - **Implémentations** : developpeur, developpeur-docs (documentation et changelog)
 *                                             (la première est obligatoire, 4 au plus, l'une après l'autre, même branche)
 *   - **Vérifications** : relecteur-specs, testeur   (facultatif, 5 au plus, en parallèle)
 *   - **Corrections** : manuelles             (ou « automatiques, 1 tour », 2 tours au plus)
 *   - **Fin** : brouillon                     (ou « prête pour revue », quand plus rien n'est à corriger)
 *
 * Une étape est un rôle : un fichier docs/agents/<rôle>.md (templates/agents/), suivi au besoin de sa consigne entre
 * parenthèses. Le début du nom dit le temps où il peut servir : analyste…, developpeur…, relecteur… ou testeur….
 * Pas de dépendance libre entre étapes : un workflow bien formé est toujours exécutable.
 *
 * Une vérification peut ne dépendre que de ce que touche le diff : son rôle a une section « ## Quand » qui liste, entre
 * accents graves, les chemins qui la déclenchent (`migrations/`, `*.sql`). Comme dans .gitignore : un motif sans
 * « / » vaut à toute profondeur, un motif avec « / » part de la racine du dépôt, « ** » traverse les dossiers, un « / »
 * final désigne un dossier à toute profondeur. Sans cette section, la vérification passe à chaque ticket.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const WORKFLOWS_FILE = 'docs/workflows.md';
export const AGENTS_DIR = 'docs/agents';
export const PHASES = [
  { key: 'analyses', label: 'Analyses', kinds: ['analyste'], max: 3, optional: true },
  { key: 'implementations', label: 'Implémentations', kinds: ['developpeur'], max: 4, optional: false },
  { key: 'verifications', label: 'Vérifications', kinds: ['relecteur', 'testeur'], max: 5, optional: true },
];
const FIELDS = ['Étiquette', 'Analyses', 'Implémentations', 'Vérifications', 'Corrections', 'Fin'];
const NONE = /^(aucune?|—|-)$/i;
const DEFAULT = /^par défaut$/i;
const ROLE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Retire commentaires et blocs de code en gardant leurs sauts de ligne : les numéros de ligne restent justes. */
const strip = (text) => text.replace(/<!--[\s\S]*?-->|```[\s\S]*?```/g, (block) => block.replace(/[^\n]/g, ''));
const norm = (label) => label.normalize('NFC').trim().toLowerCase();

/** Découpe « a (x, y), b » aux virgules hors parenthèses. */
function splitSteps(value) {
  const out = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth++;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (char === ',' && depth === 0) {
      out.push(current);
      current = '';
    } else current += char;
  }
  out.push(current);
  return out.map((s) => s.trim()).filter(Boolean);
}

/** Une étape : { role, instruction } ou { error }. */
function parseStep(text) {
  const m = text.match(/^([^\s(]+)\s*(?:\((.*)\))?$/);
  if (!m) return { error: `"${text}" is not "role" or "role (instruction)"` };
  return { role: m[1], instruction: m[2]?.trim() || null };
}

/** Workflows de docs/workflows.md : [{ name, line, label, isDefault, analyses, implementations, verifications, corrections, end, errors }]. */
export function parseWorkflows(text) {
  const workflows = [];
  let current = null;
  strip(text)
    .split('\n')
    .forEach((line, i) => {
      const heading = line.match(/^## +(.+?) *$/);
      if (heading) {
        current = { name: heading[1], line: i + 1, fields: {}, errors: [] };
        workflows.push(current);
        return;
      }
      const field = line.match(/^[-*] +\*\*(.+?)\*\* *: *(.*?) *$/);
      if (!current || !field) return;
      if (!FIELDS.includes(field[1])) current.errors.push(`unknown field "${field[1]}" (expected ${FIELDS.join(', ')})`);
      else current.fields[field[1]] = field[2];
    });
  return workflows.map(({ name, line, fields, errors }) => {
    const wf = { name, line, errors };
    for (const f of ['Étiquette', 'Implémentations', 'Corrections', 'Fin']) if (!fields[f]) errors.push(`no "**${f}**" field`);
    const label = fields['Étiquette'] ?? '';
    wf.isDefault = DEFAULT.test(label);
    wf.label = wf.isDefault || !label ? null : label.replace(/^`|`$/g, '');
    for (const phase of PHASES) {
      const value = fields[phase.label] ?? '';
      const steps = !value || NONE.test(value) ? [] : splitSteps(value).map(parseStep);
      for (const s of steps) if (s.error) errors.push(`${phase.label}: ${s.error}`);
      wf[phase.key] = steps.filter((s) => !s.error);
    }
    const corrections = fields.Corrections ?? '';
    const auto = corrections.match(/^automatiques?,? *(\d+) *tours?$/i);
    if (/^manuelles?$/i.test(corrections)) wf.corrections = { mode: 'manual', rounds: 0 };
    else if (auto) wf.corrections = { mode: 'auto', rounds: Number(auto[1]) };
    else if (corrections) errors.push(`Corrections: "${corrections}" is not "manuelles" or "automatiques, N tour(s)"`);
    const end = fields.Fin ?? '';
    if (/^brouillon$/i.test(end)) wf.end = 'draft';
    else if (/^prête pour (la )?revue$/i.test(end)) wf.end = 'ready';
    else if (end) errors.push(`Fin: "${end}" is not "brouillon" or "prête pour revue"`);
    return wf;
  });
}

/** Rôles décrits dans le dossier des agents : Map rôle → chemin. */
export function readRoles(root, dir = AGENTS_DIR) {
  const full = join(root, dir);
  const roles = new Map();
  if (!existsSync(full)) return roles;
  for (const file of readdirSync(full)) if (file.endsWith('.md') && file !== 'README.md') roles.set(file.slice(0, -3), `${dir}/${file}`);
  return roles;
}

/** Motif de chemin (.gitignore simplifié, voir l'en-tête) → expression régulière sur un chemin relatif du dépôt. */
export function globToRegExp(glob) {
  let g = glob.trim().replace(/^\.\//, '');
  const dir = g.endsWith('/');
  if (dir) g = g.slice(0, -1);
  const anchored = g.includes('/');
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') {
      if (g[i + 2] === '/') {
        re += '(?:.*/)?';
        i += 2;
      } else {
        re += '.*';
        i++;
      }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`${anchored ? '^' : '(?:^|/)'}${re.replace(/^\//, '')}${dir ? '/' : '$'}`);
}

/**
 * Condition d'un rôle : les motifs de sa section « ## Quand », ou null sans section. Map rôle → { globs, line }.
 */
export function readConditions(root, roles) {
  const conditions = new Map();
  for (const [role, path] of roles) {
    const text = strip(readFileSync(join(root, path), 'utf8'));
    const lines = text.split('\n');
    const start = lines.findIndex((l) => /^##\s+Quand\s*$/i.test(l));
    if (start < 0) continue;
    const end = lines.findIndex((l, i) => i > start && /^#{1,2}\s/.test(l));
    const body = lines.slice(start + 1, end < 0 ? undefined : end).join('\n');
    conditions.set(role, { globs: [...body.matchAll(/`([^`\s]+)`/g)].map((m) => m[1]), line: start + 1 });
  }
  return conditions;
}

/** Chemins du diff qui déclenchent une condition : [] si aucun. */
export const triggering = (condition, files) => {
  const patterns = condition.globs.map(globToRegExp);
  return files.filter((file) => patterns.some((re) => re.test(file)));
};

/** Contrôle de la forme : { problems, notes } (chaînes en anglais, comme les autres scripts). */
export function checkWorkflows(workflows, roles, { where = WORKFLOWS_FILE, claudeAgents = null, conditions = new Map() } = {}) {
  const problems = [];
  const notes = [];
  const at = (wf) => `${where}:${wf.line} (${wf.name})`;
  if (!workflows.length) problems.push(`${where}: no workflow (a "## Name" section per workflow, templates/workflows.md)`);
  const defaults = workflows.filter((w) => w.isDefault);
  if (workflows.length && defaults.length !== 1) problems.push(`${where}: ${defaults.length} workflows marked "par défaut", exactly one is needed`);
  const seenNames = new Map();
  const seenLabels = new Map();
  const used = new Set();
  for (const wf of workflows) {
    wf.errors.forEach((e) => problems.push(`${at(wf)}: ${e}`));
    const name = norm(wf.name);
    if (seenNames.has(name)) problems.push(`${at(wf)}: same name as the workflow on line ${seenNames.get(name)}`);
    seenNames.set(name, wf.line);
    if (wf.label) {
      const label = norm(wf.label);
      if (seenLabels.has(label)) problems.push(`${at(wf)}: label "${wf.label}" already leads to ${seenLabels.get(label)}: a label leads to one workflow`);
      seenLabels.set(label, wf.name);
    }
    for (const phase of PHASES) {
      const steps = wf[phase.key];
      if (!phase.optional && !steps.length) problems.push(`${at(wf)}: ${phase.label} needs at least one step`);
      if (steps.length > phase.max) problems.push(`${at(wf)}: ${steps.length} steps in ${phase.label}, ${phase.max} at most`);
      for (const step of steps) {
        used.add(step.role);
        if (!ROLE.test(step.role)) problems.push(`${at(wf)}: role "${step.role}" is not a file name (lower case, hyphens)`);
        else if (!phase.kinds.some((k) => step.role === k || step.role.startsWith(`${k}-`)))
          problems.push(`${at(wf)}: ${step.role} cannot serve in ${phase.label} (its name starts with ${phase.kinds.map((k) => `${k}…`).join(' or ')})`);
        else if (!roles.has(step.role)) problems.push(`${at(wf)}: role ${step.role} has no file ${AGENTS_DIR}/${step.role}.md (templates/agents/)`);
        else if (conditions.has(step.role) && phase.key !== 'verifications')
          problems.push(`${at(wf)}: ${step.role} has a "## Quand" section, so it depends on the diff: only a verification can (${phase.label} runs before or while the code is written)`);
      }
    }
    if (wf.corrections?.mode === 'auto' && (wf.corrections.rounds < 1 || wf.corrections.rounds > 2))
      problems.push(`${at(wf)}: ${wf.corrections.rounds} automatic correction round(s): 1 or 2, then a person decides`);
    if (wf.corrections?.mode === 'auto' && !wf.verifications.length) notes.push(`${at(wf)}: automatic corrections without any verification: nothing will feed them`);
    if (wf.end === 'ready' && !wf.verifications.length) notes.push(`${at(wf)}: "prête pour revue" without any verification: the pull request leaves draft unread by any reviewer role`);
  }
  for (const [role, path] of roles) if (!used.has(role)) notes.push(`${path}: role used by no workflow`);
  for (const [role, { globs, line }] of conditions) if (!globs.length) problems.push(`${roles.get(role)}:${line}: "## Quand" lists no path between backquotes (\`migrations/\`): remove the section to run it on every ticket`);
  if (claudeAgents) for (const role of used) if (roles.has(role) && !claudeAgents.has(role)) notes.push(`.claude/agents/${role}.md missing: Claude Code will not offer ${role} as a subagent (link it to ${AGENTS_DIR}/${role}.md)`);
  return { problems, notes };
}

/**
 * Workflow d'un ticket selon ses étiquettes : { workflow, why } ; { matches } si plusieurs étiquettes mènent à des
 * workflows différents (la personne choisit).
 */
export function chooseWorkflow(workflows, labels) {
  const wanted = new Set(labels.map(norm));
  const matches = workflows.filter((w) => w.label && wanted.has(norm(w.label)));
  if (matches.length > 1) return { matches };
  if (matches.length === 1) return { workflow: matches[0], why: `label "${matches[0].label}"` };
  const fallback = workflows.find((w) => w.isDefault);
  return fallback ? { workflow: fallback, why: 'default workflow' } : { matches: [] };
}

/** Rôles que Claude Code voit comme sous-agents (.claude/agents/), ou null si le dépôt n'a pas de dossier .claude/. */
export function readClaudeAgents(root) {
  if (!existsSync(join(root, '.claude'))) return null;
  const dir = join(root, '.claude', 'agents');
  return new Set(existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)) : []);
}

export const readWorkflows = (root, file = WORKFLOWS_FILE) => (existsSync(join(root, file)) ? parseWorkflows(readFileSync(join(root, file), 'utf8')) : null);
