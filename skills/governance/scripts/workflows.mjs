#!/usr/bin/env node
/**
 * Workflows du dépôt (docs/workflows.md) : contrôle de leur forme et, pour un ticket, le workflow que donnent ses
 * étiquettes, étape par étape, avec le fichier de chaque rôle. Le skill tickets le lance pour prendre et finir un
 * ticket. Format : en-tête de flows.mjs et templates/workflows.md.
 *
 * Usage : node workflows.mjs [<dépôt>] [--file docs/workflows.md] [--agents docs/agents] [--labels bug,api] [--strict] [--json]
 *
 * Sans --labels : chaque workflow, ses étapes par temps, puis les problèmes et les notes.
 * Avec --labels : le workflow choisi et pourquoi (son étiquette, sinon le workflow par défaut). Plusieurs étiquettes
 * du ticket qui mènent à des workflows différents : la commande les cite et échoue, la personne choisit.
 *
 * Problèmes (code de sortie 1 avec --strict) : champ inconnu ou manquant, temps vide ou trop long, rôle hors de son
 * temps ou sans fichier, corrections ou fin mal écrites, pas exactement un workflow par défaut, nom ou étiquette en
 * double. Notes : rôle sans workflow, rôle absent de .claude/agents/ quand le dépôt a un dossier .claude/.
 * Code de sortie 2 : pas de docs/workflows.md.
 */
import { resolve } from 'node:path';
import { AGENTS_DIR, checkWorkflows, chooseWorkflow, PHASES, readClaudeAgents, readRoles, readWorkflows, WORKFLOWS_FILE } from './flows.mjs';
import { repoRoot } from './registers.mjs';

const args = process.argv.slice(2);
const valueOf = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : null);
const start = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const root = repoRoot(start) ?? start;
const file = valueOf('--file') ?? WORKFLOWS_FILE;
const agentsDir = valueOf('--agents') ?? AGENTS_DIR;

const workflows = readWorkflows(root, file);
if (!workflows) {
  console.error(`${file} not found: copy templates/workflows.md there, and the roles it uses from templates/agents/ into ${agentsDir}/.`);
  process.exit(2);
}
const roles = readRoles(root, agentsDir);
const { problems, notes } = checkWorkflows(workflows, roles, { where: file, claudeAgents: readClaudeAgents(root) });

const ORDER = {
  analyses: 'one after the other, each gets the notes before it',
  implementations: 'one after the other, on the same branch',
  verifications: 'together, once the implementations are pushed and their tests pass',
};
const stepLine = (s) => `${s.role}${s.instruction ? ` · ${s.instruction}` : ''} → ${roles.get(s.role) ?? `${agentsDir}/${s.role}.md (missing)`}`;
const corrections = (wf) => (!wf.corrections ? '?' : wf.corrections.mode === 'manual' ? 'manual: a person picks what to correct' : `automatic, ${wf.corrections.rounds} round(s) at most, then a person decides`);
const end = (wf) => (wf.end === 'ready' ? 'ready for review once nothing is left to correct, draft otherwise' : wf.end === 'draft' ? 'draft pull request' : '?');
function show(wf) {
  const out = [];
  let n = 1;
  for (const phase of PHASES) {
    if (!wf[phase.key].length) continue;
    out.push(`  ${n++}. ${phase.label} (${ORDER[phase.key]}):`);
    wf[phase.key].forEach((s) => out.push(`     - ${stepLine(s)}`));
  }
  out.push(`  ${n++}. Corrections: ${corrections(wf)}`);
  out.push(`  ${n}. Fin: ${end(wf)}`);
  return out.join('\n');
}
const report = () => {
  if (problems.length) {
    console.log(`\nProblems (${problems.length}):`);
    problems.forEach((p) => console.log(`  - ${p}`));
  }
  notes.forEach((note) => console.log(`NOTE: ${note}`));
};

if (args.includes('--labels')) {
  const labels = (valueOf('--labels') ?? '').split(',').map((l) => l.trim()).filter(Boolean);
  const choice = chooseWorkflow(workflows, labels);
  if (args.includes('--json')) console.log(JSON.stringify({ labels, ...choice, problems, notes }, null, 2));
  else if (choice.workflow) {
    console.log(`Workflow for ${labels.length ? `labels ${labels.join(', ')}` : 'a ticket without label'}: ${choice.workflow.name} (${choice.why}), ${file}:${choice.workflow.line}`);
    console.log(show(choice.workflow));
    report();
  } else if (choice.matches.length) {
    console.log(`The labels lead to several workflows: ${choice.matches.map((w) => `${w.name} (${w.label})`).join(', ')}. Ask the person which one to follow.`);
  } else console.log(`No workflow for these labels and no default workflow in ${file}.`);
  process.exit(!choice.workflow || (args.includes('--strict') && problems.length) ? 1 : 0);
}

if (args.includes('--json')) console.log(JSON.stringify({ file, workflows, roles: Object.fromEntries(roles), problems, notes }, null, 2));
else {
  console.log(`${workflows.length} workflow(s) in ${file}, ${roles.size} role(s) in ${agentsDir}/.`);
  for (const wf of workflows) {
    console.log(`\n${wf.name} · ${wf.isDefault ? 'default' : wf.label ? `label "${wf.label}"` : 'no label'}`);
    console.log(show(wf));
  }
  report();
  if (!problems.length) console.log('\nNo problem found.');
}
process.exit(args.includes('--strict') && problems.length ? 1 : 0);
