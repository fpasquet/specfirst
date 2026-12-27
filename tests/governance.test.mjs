// Scripts du skill governance : registre des apprentissages (learnings.mjs), partie automatique de l'audit (audit.mjs), workflows (workflows.mjs).
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ROOT, git, run, tempDir } from './helpers.mjs';

const script = (name) => `skills/governance/scripts/${name}.mjs`;
const template = (name) => readFileSync(join(ROOT, 'skills', 'governance', 'templates', name), 'utf8');

/** Dépôt git d'application avec une constitution remplie (gabarit sans ses {{…}}). */
function repository(t) {
  const repo = tempDir(t, 'specfirst-gov-');
  git(repo, 'init', '-q');
  const constitution = template('constitution.md')
    .split('\n')
    .filter((line) => !line.includes('{{'))
    .join('\n');
  writeFileSync(join(repo, 'AGENTS.md'), `# Orbe\n${constitution.replace(/^# .*\n/, '')}`);
  mkdirSync(join(repo, 'docs'), { recursive: true });
  writeFileSync(join(repo, 'docs', 'gouvernance.md'), template('gouvernance.md').replace('{{JJ/MM/AAAA}}', '01/12/2026'));
  return repo;
}

/** Apprentissage complet, aux champs donnés. */
function learning(repo, id, slug, title, { date = '14/10/2026', fields = '', body = true } = {}) {
  const dir = join(repo, 'docs', 'learnings');
  mkdirSync(dir, { recursive: true });
  const sections = body ? '\n## Contexte\n\nLe total différait d\'un centime (RF-FACT-04).\n\n## Leçon\n\nArrondir chaque ligne, puis additionner.\n\n## Où vérifier\n\n`src/totals.ts`.\n' : '\n## Contexte\n\n## Leçon\n';
  writeFileSync(join(dir, `${id}-${slug}.md`), `# ${id} · ${title}\n\n- **Date** : ${date}\n- **Domaine** : Paiement\n${fields}${sections}`);
}

test('learnings : --new, index, gabarit à remplir, citations inconnues, --repeat puis règle', (t) => {
  const repo = repository(t);
  const cwd = { cwd: repo };

  let { code, output } = run(script('learnings'), [], cwd);
  assert.equal(code, 2, output);
  assert.match(output, /No learnings register in docs\/learnings/);

  ({ code, output } = run(script('learnings'), ['--new', "Le total des remises s'arrondit ligne par ligne", '--domain', 'Paiement'], cwd));
  assert.equal(code, 0, output);
  const dir = join(repo, 'docs', 'learnings');
  assert.deepEqual(readdirSync(dir).sort(), ['LRN-001-le-total-des-remises-s-arrondit.md', 'README.md']);
  const created = readFileSync(join(dir, 'LRN-001-le-total-des-remises-s-arrondit.md'), 'utf8');
  assert.match(created, /^# LRN-001 · Le total des remises s'arrondit ligne par ligne$/m);
  assert.match(created, /^- \*\*Domaine\*\* : Paiement$/m);
  assert.match(created, /^- \*\*Date\*\* : \d{2}\/\d{2}\/\d{4}$/m);
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /\| \[LRN-001\]\(LRN-001-le-total-des-remises-s-arrondit\.md\) \| Le total des remises s'arrondit ligne par ligne \| Paiement \|/);

  // Gabarit non rempli : problème ; citation inconnue : signalée, bloquante avec --strict seulement
  mkdirSync(join(repo, 'src'));
  writeFileSync(join(repo, 'src', 'totals.ts'), '// LRN-001 : arrondir chaque ligne\n// LRN-042 : faute de frappe\n');
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.equal(code, 1, output);
  assert.match(output, /LRN-001: 3 template placeholder\(s\)/);
  assert.match(output, /LRN-042 \(src\/totals\.ts:2\)/);

  learning(repo, 'LRN-001', 'le-total-des-remises-s-arrondit', "Le total des remises s'arrondit ligne par ligne");
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.equal(code, 0, output);
  ({ code, output } = run(script('learnings'), ['--strict'], cwd));
  assert.equal(code, 1, output);
  writeFileSync(join(repo, 'src', 'totals.ts'), '// LRN-001 : arrondir chaque ligne\n');

  // Deuxième fois : --repeat, signalé tant que la règle n'est pas écrite, puis règle qui cite l'apprentissage
  ({ code, output } = run(script('learnings'), ['--repeat', 'LRN-001'], cwd));
  assert.equal(code, 0, output);
  assert.match(output, /It becomes a rule now/);
  assert.match(readFileSync(join(dir, 'LRN-001-le-total-des-remises-s-arrondit.md'), 'utf8'), /^- \*\*Domaine\*\* : Paiement\n- \*\*Répétée le\*\* : \d{2}\/\d{2}\/\d{4}$/m);
  ({ code, output } = run(script('learnings'), ['--strict'], cwd));
  assert.equal(code, 0, output);
  assert.match(output, /Repeated, not yet a rule \(1\)/);
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /\*\*à écrire\*\* \(répétée le/);

  const file = join(dir, 'LRN-001-le-total-des-remises-s-arrondit.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(- \*\*Répétée le\*\* : .*)/, '$1\n- **Règle** : src/AGENTS.md'));
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.equal(code, 1, output);
  assert.match(output, /its rule file "src\/AGENTS\.md" does not exist/);
  writeFileSync(join(repo, 'src', 'AGENTS.md'), '# Code\n\n- Arrondir chaque ligne avant d\'additionner.\n');
  ({ code, output } = run(script('learnings'), [], cwd));
  assert.match(output, /does not cite LRN-001/);
  writeFileSync(join(repo, 'src', 'AGENTS.md'), '# Code\n\n- Arrondir chaque ligne avant d\'additionner (LRN-001).\n');
  ({ code, output } = run(script('learnings'), ['--strict'], cwd));
  assert.equal(code, 0, output);
  assert.match(output, /No problem found/);
  assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /\| `src\/AGENTS\.md` \|/);

  // Registre incohérent : nom, titre, numéro en double, date
  learning(repo, 'LRN-003', 'doublon', 'Doublon', { date: '2026-10-14' });
  writeFileSync(join(dir, 'LRN-004-doublon-bis.md'), '# LRN-003 · Doublon bis\n\n- **Date** : 15/10/2026\n\n## Contexte\n\nx\n\n## Leçon\n\ny\n');
  writeFileSync(join(dir, 'piege.md'), '# Piège\n');
  ({ code, output } = run(script('learnings'), ['--json'], cwd));
  assert.equal(code, 1, output);
  const { problems, notes } = JSON.parse(output);
  assert.ok(problems.some((p) => /LRN-003: date "2026-10-14" is not written JJ\/MM\/AAAA/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /its heading says LRN-003, its file name LRN-004/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /LRN-003 is used twice/.test(p)), problems.join('\n'));
  assert.ok(problems.some((p) => /piege\.md: the file name must be LRN-NNN/.test(p)), problems.join('\n'));
  assert.ok(notes.some((n) => /numbers not in the register: LRN-002/.test(n)), notes.join('\n'));
});

test('audit : constitution, règles des dossiers, CLAUDE.md, registres muets, dernier audit, --record', (t) => {
  const repo = repository(t);
  const cwd = { cwd: repo };
  learning(repo, 'LRN-001', 'arrondi', 'Arrondi des remises', { date: '14/10/2026' });
  symlinkSync('AGENTS.md', join(repo, 'CLAUDE.md'));

  let { code, output } = run(script('audit'), ['--today', '20/12/2026', '--strict'], cwd);
  assert.equal(code, 0, output);
  assert.match(output, /Constitution: AGENTS\.md, \d+ lines\./);
  assert.match(output, /Learnings: 1 in docs\/learnings, last on 14\/10\/2026/);
  assert.match(output, /Learnings in docs\/learnings: no new entry for 67 days/);
  assert.doesNotMatch(output, /Problems/);
  assert.doesNotMatch(output, /CLAUDE\.md sits next to AGENTS\.md/);
  assert.match(output, /Still to read yourself/);

  // Problèmes : gabarit, lien cassé, citation inconnue ; signaux : dossier trop long, CLAUDE.md qui diverge, prêt absent
  const constitution = readFileSync(join(repo, 'AGENTS.md'), 'utf8');
  writeFileSync(join(repo, 'AGENTS.md'), constitution.replace('## Prêt', '## Avant').concat('\n- Lancer : `{{commande}}`\n- Voir [le guide](docs/absent.md).\n- Voir LRN-009.\n'));
  mkdirSync(join(repo, 'api'));
  writeFileSync(join(repo, 'api', 'AGENTS.md'), `# API\n\n${Array.from({ length: 110 }, (_, i) => `- Règle ${i + 1}.`).join('\n')}\n`);
  writeFileSync(join(repo, 'api', 'CLAUDE.md'), '# API pour Claude\n\n- Une autre version des règles.\n');
  ({ code, output } = run(script('audit'), ['--today', '20/12/2026', '--json'], cwd));
  assert.equal(code, 0, output);
  const report = JSON.parse(output);
  const has = (list, re) => assert.ok(report[list].some((m) => re.test(m)), `${list} : ${re}\n${report[list].join('\n')}`);
  has('problems', /^AGENTS\.md: 1 template placeholder/);
  has('problems', /^AGENTS\.md: broken link to docs\/absent\.md/);
  has('problems', /^LRN-009 is cited but not in docs\/learnings \(AGENTS\.md:\d+\)/);
  has('alarms', /^api\/AGENTS\.md has 112 lines/);
  has('alarms', /^api\/CLAUDE\.md sits next to AGENTS\.md without pointing to it/);
  has('alarms', /^AGENTS\.md has no definition of ready/);
  assert.equal(run(script('audit'), ['--today', '20/12/2026', '--strict'], cwd).code, 1);

  // Dernier audit trop ancien, puis --record
  ({ output } = run(script('audit'), ['--today', '20/01/2027'], cwd));
  assert.match(output, /last audit on 01\/12\/2026, 50 days ago/);
  ({ code, output } = run(script('audit'), ['--today', '20/01/2027', '--record'], cwd));
  assert.equal(code, 0, output);
  assert.match(readFileSync(join(repo, 'docs', 'gouvernance.md'), 'utf8'), /^- \*\*Dernier audit\*\* : 20\/01\/2027$/m);
  assert.doesNotMatch(run(script('audit'), ['--today', '20/01/2027'], cwd).output, /last audit on/);

  // Décisions du cahier des charges : nombre et registre muet
  const decisions = join(repo, 'specs', 'requirements', 'decisions');
  mkdirSync(decisions, { recursive: true });
  writeFileSync(join(decisions, 'ADR-001-file-postgres.md'), '# ADR-001 · File dans PostgreSQL\n\n- **Statut** : acceptée\n- **Date** : 02/09/2026\n');
  ({ output } = run(script('audit'), ['--today', '20/12/2026'], cwd));
  assert.match(output, /Decisions: 1 in specs\/requirements\/decisions/);
  assert.match(output, /Decisions in specs\/requirements\/decisions: no new entry for 109 days/);
});

test('audit : sans constitution ni registre', (t) => {
  const repo = tempDir(t, 'specfirst-gov-');
  git(repo, 'init', '-q');
  const { code, output } = run(script('audit'), ['--strict'], { cwd: repo });
  assert.equal(code, 1, output);
  assert.match(output, /no constitution: write AGENTS\.md/);
  assert.match(output, /NOTE: no learnings register yet/);
  assert.match(output, /NOTE: no docs\/gouvernance\.md/);
});

/** Workflows du gabarit, avec les rôles qu'ils utilisent copiés dans docs/agents/. */
function withWorkflows(repo) {
  writeFileSync(join(repo, 'docs', 'workflows.md'), template('workflows.md'));
  mkdirSync(join(repo, 'docs', 'agents'), { recursive: true });
  for (const file of readdirSync(join(ROOT, 'skills', 'governance', 'templates', 'agents'))) writeFileSync(join(repo, 'docs', 'agents', file), template(`agents/${file}`));
}

test('workflows : gabarit et rôles cohérents, aiguillage par étiquette, plusieurs workflows possibles', (t) => {
  const repo = repository(t);
  withWorkflows(repo);
  const all = run(script('workflows'), [repo, '--strict']);
  assert.equal(all.code, 0, all.output);
  assert.match(all.output, /^3 workflow\(s\) in docs\/workflows\.md, 8 role\(s\) in docs\/agents\/\.$/m);
  assert.match(all.output, /^Standard · default$/m);
  assert.match(all.output, /Implémentations \(one after the other, on the same branch\):\n {5}- developpeur-acceptation → docs\/agents\/developpeur-acceptation\.md\n {5}- developpeur → /);
  assert.match(all.output, /Vérifications \(together, once the implementations are pushed and their tests pass\):\n {5}- relecteur-specs → docs\/agents\/relecteur-specs\.md\n {5}- relecteur-decisions → docs\/agents\/relecteur-decisions\.md\n {5}- relecteur-donnees → docs\/agents\/relecteur-donnees\.md \(only if the diff touches migrations\/, \*\.sql, /);
  assert.match(all.output, /Corrections: automatic, 1 round\(s\) at most, then a person decides/);
  assert.match(all.output, /No problem found\./);

  const bug = run(script('workflows'), [repo, '--labels', 'api,bug']);
  assert.equal(bug.code, 0, bug.output);
  assert.match(bug.output, /^Workflow for labels api, bug: Bug \(label "bug"\), docs\/workflows\.md:21$/m, 'numéro de ligne du fichier, commentaires compris');
  assert.match(bug.output, /1\. Analyses \(one after the other, each gets the notes before it\):\n {5}- analyste · reproduire le bug et donner le test qui échoue, sans le corriger → docs\/agents\/analyste\.md/);
  assert.match(bug.output, /Corrections: manual: a person picks what to correct/);
  assert.match(run(script('workflows'), [repo, '--labels', '']).output, /Standard \(default workflow\)/);
  const both = run(script('workflows'), [repo, '--labels', 'Bug,sécurité']);
  assert.equal(both.code, 1, 'deux étiquettes, deux workflows : la personne choisit');
  assert.match(both.output, /several workflows: Bug \(bug\), Sécurité \(sécurité\)\. Ask the person/);
  const json = JSON.parse(run(script('workflows'), [repo, '--labels', 'sécurité', '--json']).output);
  assert.deepEqual(json.workflow.verifications.map((s) => s.role), ['relecteur-securite', 'relecteur-specs']);

  // Claude Code : un rôle sans lien dans .claude/agents/ se signale, sans bloquer
  mkdirSync(join(repo, '.claude', 'agents'), { recursive: true });
  symlinkSync('../../docs/agents/analyste.md', join(repo, '.claude', 'agents', 'analyste.md'));
  const claude = run(script('workflows'), [repo, '--strict']);
  assert.equal(claude.code, 0, claude.output);
  assert.match(claude.output, /NOTE: \.claude\/agents\/developpeur\.md missing: Claude Code will not offer developpeur as a subagent/);
  assert.doesNotMatch(claude.output, /agents\/analyste\.md missing/);
});

test('workflows : forme refusée (rôle hors de son temps, rôle sans fichier, tours, défaut, étiquette), et audit', (t) => {
  const repo = repository(t);
  withWorkflows(repo);
  const file = join(repo, 'docs', 'workflows.md');
  const broken = template('workflows.md')
    .replace('- **Vérifications** : relecteur-specs, relecteur-decisions, relecteur-donnees, testeur', '- **Vérifications** : developpeur, relecteur-perf')
    .replace('- **Corrections** : automatiques, 1 tour', '- **Corrections** : automatiques, 3 tours')
    .replace('- **Étiquette** : sécurité', '- **Étiquette** : par défaut')
    .replace('- **Fin** : brouillon\n\n## Sécurité', '- **Fin** : fusionnée\n- **Priorité** : haute\n\n## Sécurité');
  writeFileSync(file, `${broken}\n## Bug bis\n\n- **Étiquette** : BUG\n- **Implémentations** : analyste\n- **Corrections** : manuelles\n- **Fin** : brouillon\n`);
  const out = run(script('workflows'), [repo, '--strict']);
  assert.equal(out.code, 1, out.output);
  for (const problem of [
    /2 workflows marked "par défaut", exactly one is needed/,
    /\(Standard\): developpeur cannot serve in Vérifications \(its name starts with relecteur… or testeur…\)/,
    /\(Standard\): role relecteur-perf has no file docs\/agents\/relecteur-perf\.md/,
    /\(Standard\): 3 automatic correction round\(s\): 1 or 2, then a person decides/,
    /\(Bug\): unknown field "Priorité"/,
    /\(Bug\): Fin: "fusionnée" is not "brouillon" or "prête pour revue"/,
    /\(Bug bis\): label "BUG" already leads to Bug/,
    /\(Bug bis\): analyste cannot serve in Implémentations/,
  ]) assert.match(out.output, problem);
  assert.match(out.output, /NOTE: docs\/agents\/testeur\.md: role used by no workflow/);

  const audit = run(script('audit'), [repo, '--strict', '--today', '10/12/2026']);
  assert.equal(audit.code, 1, 'un workflow mal formé est un problème de l\'audit');
  assert.match(audit.output, /^Workflows: 4 in docs\/workflows\.md, 8 role\(s\)/m);
  assert.match(audit.output, /3 automatic correction round\(s\)/);
  rmSync(file);
  assert.equal(run(script('workflows'), [repo]).code, 2, 'pas de docs/workflows.md');
  assert.doesNotMatch(run(script('audit'), [repo, '--today', '10/12/2026']).output, /Workflows:/, 'facultatif pour l\'audit');
});

test('workflows : une vérification selon le diff (section « ## Quand » du rôle), --diff, et sa forme contrôlée', (t) => {
  const repo = repository(t);
  withWorkflows(repo);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'base');
  const base = git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').trim();
  git(repo, 'checkout', '-qb', 'ticket');
  const write = (path, text = 'x\n') => {
    mkdirSync(join(repo, path, '..'), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  const donnees = (output) => output.match(/- relecteur-donnees → .*$/m)?.[0];

  write('src/demandes/rouvrir.ts');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-qm', 'feat');
  const code = run(script('workflows'), [repo, '--labels', '', '--diff', base]);
  assert.equal(code.code, 0, code.output);
  assert.match(code.output, new RegExp(`^Diff since ${base} \\([0-9a-f]{7}\\): 1 file\\(s\\)\\.$`, 'm'));
  assert.match(donnees(code.output), /\(skip it: the diff touches none of migrations\/, \*\.sql, /);

  // Une migration, même pas encore commitée, déclenche la relecture des données
  write('apps/api/db/migrations/004_motif.sql');
  const migration = run(script('workflows'), [repo, '--labels', '', '--diff', base]);
  assert.match(donnees(migration.output), /\(run it: the diff touches apps\/api\/db\/migrations\/004_motif\.sql\)$/);
  const json = JSON.parse(run(script('workflows'), [repo, '--labels', '', '--diff', base, '--json']).output);
  assert.deepEqual(json.workflow.verifications.map((s) => [s.role, s.run]), [['relecteur-specs', true], ['relecteur-decisions', true], ['relecteur-donnees', true], ['testeur', true]]);
  assert.deepEqual(json.diff.files, ['apps/api/db/migrations/004_motif.sql', 'src/demandes/rouvrir.ts']);
  assert.equal(run(script('workflows'), [repo, '--labels', '', '--diff', 'absente']).code, 2);

  // Une condition sans motif, ou sur un rôle qui n'est pas une vérification : refusée
  const agent = join(repo, 'docs', 'agents');
  writeFileSync(join(agent, 'developpeur.md'), `${template('agents/developpeur.md')}\n## Quand\n\nSeulement si le diff touche : \`src/\`.\n`);
  writeFileSync(join(agent, 'relecteur-donnees.md'), template('agents/relecteur-donnees.md').replace(/Seulement si le diff touche : .*\n/, 'Toujours.\n'));
  const broken = run(script('workflows'), [repo, '--strict']);
  assert.equal(broken.code, 1, broken.output);
  assert.match(broken.output, /\(Standard\): developpeur has a "## Quand" section, so it depends on the diff: only a verification can/);
  assert.match(broken.output, /docs\/agents\/relecteur-donnees\.md:\d+: "## Quand" lists no path between backquotes/);
});

test('audit : les fichiers qui cadrent les agents ont un responsable (CODEOWNERS), sinon une note', (t) => {
  const repo = repository(t);
  withWorkflows(repo);
  mkdirSync(join(repo, '.github', 'workflows'), { recursive: true });
  writeFileSync(join(repo, '.github', 'workflows', 'ci.yml'), 'on: pull_request\n');
  const audit = () => run(script('audit'), [repo, '--today', '15/12/2026']);

  assert.match(audit().output, /^NOTE: no CODEOWNERS: the files that frame the agents \(AGENTS\.md, docs\/gouvernance\.md, docs\/workflows\.md, docs\/agents\/, …\) can change without a review by the team/m);

  // Le gabarit tel quel : ses {{…}} sont à remplir
  writeFileSync(join(repo, '.github', 'CODEOWNERS'), template('CODEOWNERS'));
  const raw = run(script('audit'), [repo, '--today', '15/12/2026', '--strict']);
  assert.equal(raw.code, 1, raw.output);
  assert.match(raw.output, /- \.github\/CODEOWNERS: template placeholder\(s\) \{\{…\}\} left/);
  assert.match(raw.output, /^Code owners: \.github\/CODEOWNERS, 6 of 6 part\(s\) that frame the agents owned\.$/m);

  // Le dernier motif l'emporte : un motif sans responsable rend le fichier orphelin
  writeFileSync(join(repo, '.github', 'CODEOWNERS'), '* @orbe/dev\n/docs/agents/ @orbe/tech\n/docs/workflows.md\n');
  const partial = audit();
  assert.equal(partial.code, 0, partial.output);
  assert.match(partial.output, /^Code owners: \.github\/CODEOWNERS, 5 of 6 part\(s\) that frame the agents owned\.$/m);
  assert.match(partial.output, /^NOTE: \.github\/CODEOWNERS gives no owner to what frames the agents: docs\/workflows\.md; a change there could merge without the team's review/m);

  // Une section GitLab donne ses responsables à ses motifs
  rmSync(join(repo, '.github', 'CODEOWNERS'));
  mkdirSync(join(repo, '.gitlab'));
  writeFileSync(join(repo, '.gitlab', 'CODEOWNERS'), '[Gouvernance] @orbe/tech\n/*.md\n/docs/\n/.github/\n/.gitlab/\n');
  assert.match(audit().output, /^Code owners: \.gitlab\/CODEOWNERS, 6 of 6 part\(s\) that frame the agents owned\.$/m);
});

test('learnings : --confirm date la vérification ; l\'audit signale un apprentissage que personne n\'a revu depuis longtemps', (t) => {
  const repo = repository(t);
  learning(repo, 'LRN-001', 'arrondi', 'Arrondir chaque ligne', { date: '02/01/2026' });
  learning(repo, 'LRN-002', 'fuseau', 'Dates en UTC', { date: '03/02/2026', fields: '- **Répétée le** : 10/03/2026\n' });
  learning(repo, 'LRN-003', 'cache', 'Vider le cache des listes', { date: '01/12/2026' });
  const cwd = { cwd: repo };
  const audit = (...more) => run(script('audit'), [repo, '--today', '15/12/2026', ...more]);

  // Deux apprentissages écrits il y a plus de 180 jours, jamais revus
  assert.match(audit().output, /- 2 learning\(s\) not verified for more than 180 days \(LRN-001, 02\/01\/2026; LRN-002, 03\/02\/2026\): reread them, learnings\.mjs --confirm the ones that still hold/);
  assert.doesNotMatch(audit('--verify-days', '400').output, /not verified for more than/);

  // Un ticket l'a vu tenir : « Vérifié le », sous « Répétée le » s'il y en a un, remplacé à la vérification suivante
  const confirmed = run(script('learnings'), ['--confirm', 'LRN-002'], cwd);
  assert.equal(confirmed.code, 0, confirmed.output);
  assert.match(confirmed.output, /^LRN-002 verified on \d{2}\/\d{2}\/\d{4}: it still holds\.$/m);
  const file = join(repo, 'docs', 'learnings', 'LRN-002-fuseau.md');
  assert.match(readFileSync(file, 'utf8'), /- \*\*Répétée le\*\* : 10\/03\/2026\n- \*\*Vérifié le\*\* : \d{2}\/\d{2}\/\d{4}\n/);
  assert.match(run(script('learnings'), ['--confirm', 'LRN-002'], cwd).output, /\(last verified on \d{2}\/\d{2}\/\d{4}\)/);
  assert.equal(readFileSync(file, 'utf8').match(/Vérifié le/g).length, 1);
  assert.match(run(script('learnings'), ['--confirm', 'LRN-001'], cwd).output, /^LRN-001 verified on/m);
  assert.match(readFileSync(join(repo, 'docs', 'learnings', 'LRN-001-arrondi.md'), 'utf8'), /- \*\*Domaine\*\* : Paiement\n- \*\*Vérifié le\*\* : /);
  assert.doesNotMatch(audit().output, /not verified for more than/);

  // Une date mal écrite est une incohérence du registre ; un identifiant inconnu, une erreur d'usage
  writeFileSync(file, readFileSync(file, 'utf8').replace(/Vérifié le\*\* : .*/, 'Vérifié le** : hier'));
  assert.match(run(script('learnings'), [], cwd).output, /LRN-002: "Vérifié le" "hier" is not written JJ\/MM\/AAAA/);
  assert.equal(run(script('learnings'), ['--confirm', 'LRN-009'], cwd).code, 2);
});
