import Link from 'next/link';
import type { ReactNode } from 'react';
import { CopyCommand } from '@/components/copy-command';
import { OrbePreview } from '@/components/home/orbe-preview';
import { Icon, type IconName } from '@/components/icons';
import { basePath, docsRoute, repoUrl } from '@/lib/shared';
import { phases, tones } from '@/lib/skills';

const identifiers = [
  { id: 'E2', kind: 'Écran', text: 'Chaque écran et chacun de ses états, à son format.', cited: "repris par les tickets, les captures et le statut d'implémentation" },
  { id: 'RF-DEMA-01', kind: 'Règle', text: 'Une règle fonctionnelle, avec ses scénarios « Étant donné / Quand / Alors ».', cited: 'citée par son test, que trace.mjs exige' },
  { id: 'ADR-003', kind: 'Décision', text: "Une décision d'architecture, proposée dans la PR, acceptée par une personne.", cited: 'citée par le code, contrôlée par decisions.mjs' },
  { id: 'LRN-007', kind: 'Apprentissage', text: "Un piège découvert, confirmé tant qu'il tient, relu à chaque audit.", cited: 'devient une règle à la deuxième erreur' },
];

const workflow = [
  { title: 'Analyses', text: 'Lire les specs, les décisions et les apprentissages du domaine, puis poser les questions avant le plan.' },
  { title: 'Implémentations', text: "Les tests d'acceptation d'abord, écrits depuis le seul ticket puis figés ; ensuite le code." },
  { title: 'Vérifications', text: 'La recette critère par critère, puis des relectures en parallèle, chacune dans un contexte neuf.' },
  { title: 'Corrections', text: 'Manuelles, ou deux tours automatiques au plus ; ce qui reste revient à une personne.' },
  { title: 'Fin', text: "Une PR en brouillon ou prête pour revue. Aucun agent n'approuve ni ne fusionne." },
];

const guardrails = [
  'Constitution AGENTS.md',
  'Prêt et terminé reliés aux specs',
  'Règle des deux erreurs',
  'Fichiers qui cadrent les agents protégés',
  'Audit mensuel',
];

const principles: { icon: IconName; title: string; text: ReactNode }[] = [
  {
    icon: 'branch',
    title: 'Relu en PR, comme du code',
    text: (
      <>
        Le texte de chaque écran en MDX, ses maquettes en HTML et Tailwind, dans <code>specs/</code> de l'application ou dans un dépôt de
        specs.
      </>
    ),
  },
  {
    icon: 'browser',
    title: 'Un artifact ou un site statique',
    text: 'Les livrables se lisent dans un artifact claude.ai ou sur un site déployé par la CI, avec une preview par PR et la vue des seuls changements.',
  },
  {
    icon: 'ticket',
    title: 'Les tickets restent dans votre outil',
    text: 'GitHub, GitLab, Jira, Linear, Trello ou des fichiers Markdown : les specs ne gardent que la référence du ticket.',
  },
  {
    icon: 'memory',
    title: 'Une mémoire courte',
    text: (
      <>
        L'agent lit d'abord la mémoire du livrable (<code>CONTEXTE.md</code>, <code>AUDIT.md</code>…) au lieu de relire tout le projet à
        chaque demande.
      </>
    ),
  },
  {
    icon: 'terminal',
    title: 'Des scripts sans dépendance',
    text: 'Node suffit : les sites se reconstruisent en quelques secondes, et les contrôles tournent en CI avec les modèles fournis.',
  },
  {
    icon: 'layers',
    title: 'Tailwind CSS v4',
    text: (
      <>
        Tokens en bloc <code>@theme</code>, maquettes écrites avec ses classes, sans rien installer. <code>ui-audit</code> fonctionne sur
        n'importe quelle interface.
      </>
    ),
  },
];

const compatibility = [
  { label: 'Agents', items: ['Claude Code', 'Cursor', 'Codex', 'opencode'] },
  { label: 'Outils de suivi', items: ['GitHub', 'GitLab', 'Jira', 'Linear', 'Trello', 'Markdown'] },
  { label: 'Cibles', items: ['Web responsive', 'iOS', 'Android', 'macOS', 'Windows', 'Linux'] },
];

const installs = [
  { label: 'Là où vivent les specs', command: 'npx skills add fpasquet/specfirst --skill ui-directions ui-specs requirements-doc' },
  { label: "Dans l'application", command: 'npx skills add fpasquet/specfirst --skill tickets design-system governance' },
  { label: 'Sur une interface existante', command: 'npx skills add fpasquet/specfirst --skill ui-audit' },
];

// ---------- Éléments de mise en page ----------

const focusRing = 'focus-visible:ring-2 focus-visible:ring-fd-ring focus-visible:outline-none';

function SectionHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <p className="text-sm font-semibold tracking-wide text-fd-primary uppercase">{eyebrow}</p>
      <h2 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">{title}</h2>
      {children ? <p className="text-lg text-pretty text-fd-muted-foreground">{children}</p> : null}
    </div>
  );
}

function Chip({ children, className }: { children: ReactNode; className: string }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${className}`}>{children}</span>;
}

function MoreLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`w-fit rounded font-medium text-fd-primary hover:underline ${focusRing}`}>
      {children} →
    </Link>
  );
}

/** Une règle de l'exemple Orbe, suivie de la spec à la PR. */
function TraceCard() {
  const steps = [
    {
      label: 'Spec',
      title: "E2 · Détail d'une demande",
      dot: 'bg-violet-500',
      body: (
        <>
          <code className="text-violet-700 dark:text-violet-300">RF-DEMA-01</code> Seule une demande résolue peut être rouverte.
          <span className="mt-1 block text-fd-muted-foreground">
            Étant donné une demande résolue, quand l'agent la rouvre, alors elle repasse « En cours ».
          </span>
        </>
      ),
    },
    {
      label: 'Ticket',
      title: "Demandes · E2 Détail d'une demande",
      dot: 'bg-sky-500',
      body: (
        <>
          Critère d'acceptation <code className="text-sky-700 dark:text-sky-300">RF-DEMA-01</code>, captures et dépendances.
        </>
      ),
    },
    {
      label: 'Test',
      title: 'Écrit avant le code, puis figé',
      dot: 'bg-emerald-500',
      status: '✓ passe',
      body: <code className="text-emerald-700 dark:text-emerald-300">RF-DEMA-01 · rouvre une demande résolue</code>,
    },
    {
      label: 'PR',
      title: 'Recette : Validé, avec sa preuve',
      dot: 'bg-fuchsia-500',
      body: 'Relue face aux specs dans un contexte neuf, puis par une personne.',
    },
  ];
  return (
    <figure className="rounded-2xl border bg-fd-card/90 p-5 shadow-2xl shadow-indigo-500/10 backdrop-blur dark:shadow-black/40">
      <figcaption className="mb-4 flex items-center justify-between gap-4 text-xs font-medium text-fd-muted-foreground">
        <span>Une règle, de la spec à la PR</span>
        <span className="font-mono">exemple Orbe</span>
      </figcaption>
      <ol className="relative flex flex-col gap-4">
        <span aria-hidden="true" className="absolute top-2 bottom-2 left-[5px] w-px bg-linear-to-b from-violet-500 via-sky-500 to-fuchsia-500 opacity-40" />
        {steps.map((step) => (
          <li key={step.label} className="relative flex gap-4">
            <span aria-hidden="true" className={`mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-fd-card ${step.dot}`} />
            <div className="flex min-w-0 flex-col gap-1 text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold tracking-wide text-fd-muted-foreground uppercase">{step.label}</span>
                <span className="font-medium">{step.title}</span>
                {step.status ? <Chip className="bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300">{step.status}</Chip> : null}
              </p>
              <p className="leading-relaxed">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </figure>
  );
}

// ---------- Page ----------

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col">
      {/* En-tête */}
      <section className="relative isolate overflow-hidden border-b">
        <div aria-hidden="true" className="home-glow absolute inset-0 -z-10" />
        <div aria-hidden="true" className="home-grid absolute inset-0 -z-10 opacity-60" />
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-6 py-16 md:py-24 lg:grid-cols-[1.1fr_1fr]">
          <div className="home-rise flex flex-col gap-6">
            <p className="w-fit rounded-full border bg-fd-card/70 px-3 py-1 text-sm font-medium text-fd-muted-foreground backdrop-blur">
              <span className="text-fd-primary">7 skills d'agents</span> · spécification Agent Skills
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-balance md:text-6xl">
              Les specs au cœur du projet,{' '}
              <span className="bg-linear-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-indigo-300 dark:via-violet-300 dark:to-fuchsia-300">
                de la maquette à la PR
              </span>
            </h1>
            <p className="max-w-xl text-lg text-pretty text-fd-muted-foreground">
              Des skills qui conçoivent l'interface, rédigent le cahier des charges, créent les tickets et encadrent les agents qui
              développent. Chaque document est tiré des specs, pour le fonctionnel comme pour la technique, et suit leurs changements
              jusqu'au code.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={`${docsRoute}/demarrage/premier-projet`}
                className={`rounded-xl bg-fd-primary px-5 py-2.5 font-medium text-fd-primary-foreground shadow-lg shadow-indigo-500/25 transition hover:brightness-110 ${focusRing}`}
              >
                Démarrer
              </Link>
              <Link
                href={`${docsRoute}/galerie`}
                className={`rounded-xl border bg-fd-card/70 px-5 py-2.5 font-medium backdrop-blur transition-colors hover:bg-fd-accent ${focusRing}`}
              >
                Voir l'exemple Orbe
              </Link>
              <a
                href={repoUrl}
                className={`inline-flex items-center gap-2 rounded-xl border bg-fd-card/70 px-5 py-2.5 font-medium backdrop-blur transition-colors hover:bg-fd-accent ${focusRing}`}
              >
                <Icon name="github" className="size-4" />
                GitHub
              </a>
            </div>
            <div className="max-w-md">
              <CopyCommand command="npx skills add fpasquet/specfirst" />
            </div>
          </div>
          <div className="home-rise [animation-delay:120ms]">
            <TraceCard />
          </div>
        </div>
      </section>

      {/* Compatibilité */}
      <section aria-label="Compatibilité" className="border-b bg-fd-card/40">
        <dl className="mx-auto grid w-full max-w-6xl gap-6 px-6 py-8 md:grid-cols-3">
          {compatibility.map((group) => (
            <div key={group.label} className="flex flex-col gap-2">
              <dt className="text-xs font-semibold tracking-wide text-fd-muted-foreground uppercase">{group.label}</dt>
              <dd className="flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <span key={item} className="rounded-md border bg-fd-background px-2 py-0.5 text-sm">
                    {item}
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-6 py-20 md:gap-32 md:py-28">
        {/* Les skills, par temps du projet */}
        <section className="flex flex-col gap-10">
          <SectionHeading eyebrow="Sept skills, un seul fil" title="Du brief à l'interface en ligne">
            Chaque skill lit ce que le précédent a écrit. On peut s'arrêter après n'importe lequel : des specs seules forment déjà un livrable
            complet.
          </SectionHeading>
          <div className="grid gap-10 lg:grid-cols-3 lg:gap-8">
            {phases.map((phase) => {
              const tone = tones[phase.tone];
              return (
                <div key={phase.title} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-2">
                    <div className={`h-1 w-16 rounded-full bg-linear-to-r ${tone.line}`} />
                    <h3 className="flex items-center gap-2 text-lg font-semibold">
                      <Chip className={tone.badge}>{phase.step}</Chip>
                      {phase.title}
                    </h3>
                    <p className="text-sm text-fd-muted-foreground">{phase.text}</p>
                  </div>
                  {phase.skills.map((skill) => (
                    <Link
                      key={skill.name}
                      href={`${docsRoute}/skills/${skill.name}`}
                      className={`group flex flex-col gap-3 rounded-2xl border bg-fd-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl ${tone.hover} ${focusRing}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${tone.icon}`}>
                          <Icon name={skill.icon} />
                        </span>
                        <div className="flex min-w-0 flex-col">
                          <span className="font-semibold">{skill.title}</span>
                          <code className="text-xs text-fd-muted-foreground">{skill.name}</code>
                        </div>
                        <span aria-hidden="true" className="ml-auto text-fd-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-fd-foreground">
                          →
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-fd-muted-foreground">{skill.text}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {skill.outputs.map((output) => (
                          <Chip key={output} className="bg-fd-muted text-fd-muted-foreground ring-fd-border">
                            {output}
                          </Chip>
                        ))}
                      </div>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </section>

        {/* Identifiants */}
        <section className="grid gap-10 lg:grid-cols-[1fr_1.3fr] lg:items-start">
          <div className="flex flex-col gap-6">
            <SectionHeading eyebrow="Une seule source" title="Des identifiants qui ne changent jamais">
              Écrans, règles, décisions et apprentissages ont chacun un identifiant stable. Le code, les tests, les tickets et le cahier des
              charges les citent, et des scripts vérifient que rien ne se perd en route.
            </SectionHeading>
            <MoreLink href={`${docsRoute}/methode/memoire-et-identifiants`}>Mémoire et identifiants</MoreLink>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {identifiers.map((item) => (
              <div key={item.id} className="flex flex-col gap-2 rounded-2xl border bg-fd-card p-5 shadow-sm">
                <p className="flex items-center justify-between gap-2">
                  <code className="rounded-md bg-fd-primary/10 px-2 py-0.5 text-sm font-semibold text-fd-primary">{item.id}</code>
                  <span className="text-xs font-semibold tracking-wide text-fd-muted-foreground uppercase">{item.kind}</span>
                </p>
                <p className="text-sm">{item.text}</p>
                <p className="text-sm text-fd-muted-foreground">→ {item.cited}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Workflow des agents */}
        <section className="flex flex-col gap-10">
          <SectionHeading eyebrow="Des agents qui livrent dans un cadre" title="Chaque ticket suit le workflow de l'équipe">
            Les rôles des agents et leurs étapes se déclarent dans le dépôt. La constitution dit quand un ticket est prêt et quand il est
            terminé, en reprenant les identifiants des specs.
          </SectionHeading>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {workflow.map((step, i) => (
              <li key={step.title} className="flex flex-col gap-2 rounded-2xl border bg-fd-card p-5 shadow-sm">
                <span className="inline-flex size-8 items-center justify-center rounded-full bg-linear-to-br from-indigo-500 to-fuchsia-500 text-sm font-semibold text-white">
                  {i + 1}
                </span>
                <span className="font-semibold">{step.title}</span>
                <span className="text-sm leading-relaxed text-fd-muted-foreground">{step.text}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-4 rounded-2xl border bg-linear-to-br from-indigo-500/5 via-transparent to-fuchsia-500/5 p-6 lg:flex-row lg:items-center lg:justify-between">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {guardrails.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span aria-hidden="true" className="text-emerald-600 dark:text-emerald-400">
                    ✓
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            <div className="flex shrink-0 flex-wrap gap-x-5 gap-y-2 text-sm">
              <MoreLink href={`${docsRoute}/equipe/travailler-par-tickets`}>Travailler par tickets</MoreLink>
              <MoreLink href={`${docsRoute}/equipe/gouvernance`}>Gouvernance</MoreLink>
            </div>
          </div>
        </section>

        {/* Exemple */}
        <section className="flex flex-col gap-10">
          <SectionHeading eyebrow="Un vrai projet" title="Orbe, produit avec les skills et construit par la CI">
            Un outil de traitement des demandes clients pour une équipe support : propositions, specs en desktop et en mobile, parcours
            cliquable, tickets et audit.
          </SectionHeading>
          <OrbePreview />
          <MoreLink href={`${docsRoute}/galerie`}>Toute la galerie, tickets compris</MoreLink>
        </section>

        {/* Principes */}
        <section className="flex flex-col gap-10">
          <SectionHeading eyebrow="Des fichiers, pas une plateforme" title="Tout vit dans un dossier du dépôt">
            Aucun service à ouvrir : les specs se versionnent avec le code, et chaque outil reste celui que l'équipe connaît.
          </SectionHeading>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {principles.map((item) => (
              <div key={item.title} className="flex flex-col gap-3 rounded-2xl border bg-fd-card p-5 shadow-sm">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-fd-primary/10 text-fd-primary">
                  <Icon name={item.icon} />
                </span>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="text-sm leading-relaxed text-fd-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Installer */}
        <section className="relative isolate overflow-hidden rounded-3xl bg-linear-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white shadow-2xl shadow-indigo-500/20 sm:p-8 md:p-12">
          <div aria-hidden="true" className="absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-white/10 blur-3xl" />
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
              <div className="flex max-w-2xl flex-col gap-4">
                <h2 className="text-3xl font-bold tracking-tight text-balance md:text-4xl">Commencer par un écran</h2>
                <p className="text-lg text-pretty text-white/85">
                  Installez les skills de conception là où vivent les specs, puis ceux de l'application quand le développement commence.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link
                  href={`${docsRoute}/demarrage/premier-projet`}
                  className="rounded-xl bg-white px-5 py-2.5 font-medium text-indigo-700 transition hover:bg-white/90 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                >
                  Premier projet
                </Link>
                <Link
                  href={`${docsRoute}/demarrage/installation`}
                  className="rounded-xl border border-white/40 px-5 py-2.5 font-medium transition hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                >
                  Installation
                </Link>
              </div>
            </div>
            <div className="grid min-w-0 gap-4 rounded-2xl bg-fd-background p-4 text-fd-foreground shadow-xl sm:p-5">
              {installs.map((item) => (
                <CopyCommand key={item.label} label={item.label} command={item.command} />
              ))}
            </div>
          </div>
        </section>
      </div>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-8 text-sm text-fd-muted-foreground md:flex-row md:items-center md:justify-between">
          <p>specfirst · licence MIT</p>
          <nav aria-label="Pied de page" className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href={docsRoute} className="hover:text-fd-foreground">
              Documentation
            </Link>
            <Link href={`${docsRoute}/galerie`} className="hover:text-fd-foreground">
              Galerie
            </Link>
            <a href={`${basePath}/llms.txt`} className="hover:text-fd-foreground">
              llms.txt
            </a>
            <a href={repoUrl} className="hover:text-fd-foreground">
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </main>
  );
}
