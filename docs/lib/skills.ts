import type { IconName } from '@/components/icons';

// Les huit skills, rangés par temps du projet : l'accueil les présente, et chaque page de skill en reprend l'en-tête
// (titre, temps, texte court). La description longue, qui sert au déclenchement, reste dans le SKILL.md.

// Couleur de chacun des trois temps du projet

export const tones = {
  violet: {
    badge: 'bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-300',
    icon: 'bg-violet-500/10 text-violet-600 ring-violet-500/20 dark:text-violet-300',
    line: 'from-violet-500 to-fuchsia-500',
    hover: 'hover:border-violet-500/40 hover:shadow-violet-500/10',
  },
  sky: {
    badge: 'bg-sky-500/10 text-sky-700 ring-sky-500/25 dark:text-sky-300',
    icon: 'bg-sky-500/10 text-sky-600 ring-sky-500/20 dark:text-sky-300',
    line: 'from-sky-500 to-cyan-400',
    hover: 'hover:border-sky-500/40 hover:shadow-sky-500/10',
  },
  emerald: {
    badge: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300',
    icon: 'bg-emerald-500/10 text-emerald-600 ring-emerald-500/20 dark:text-emerald-300',
    line: 'from-emerald-500 to-teal-400',
    hover: 'hover:border-emerald-500/40 hover:shadow-emerald-500/10',
  },
};

export type Skill = { name: string; icon: IconName; title: string; text: string; outputs: string[] };

export const phases: { tone: keyof typeof tones; step: string; title: string; text: string; skills: Skill[] }[] = [
  {
    tone: 'violet',
    step: '1',
    title: 'Concevoir',
    text: "L'interface se décide avant le code, sur des maquettes que toute l'équipe relit.",
    skills: [
      {
        name: 'ui-directions',
        icon: 'palette',
        title: "Choisir l'identité",
        text: "Le brief du projet, puis trois propositions qui diffèrent par la disposition et par le thème, à comparer sur le même écran et à combiner. Ou l'identité reprise d'un site existant.",
        outputs: ['brief', 'propositions.html', 'tokens.css'],
      },
      {
        name: 'ui-specs',
        icon: 'layout',
        title: 'Maquetter et spécifier',
        text: "Écrans annotés pour un site, une application mobile ou desktop, règles et scénarios « Étant donné / Quand / Alors », parcours cliquables, points ouverts. Un site dont l'accueil résume les changements à venir.",
        outputs: ['écrans E1, E2…', 'règles RF', 'parcours cliquable'],
      },
      {
        name: 'product-video',
        icon: 'video',
        title: 'Présenter en vidéo',
        text: "Une courte vidéo de tout le produit ou d'une fonctionnalité, avec les vrais écrans des maquettes. Durée maximale, format et thème au choix, et une planche à valider avant le rendu.",
        outputs: ['scenario.json', 'planche', 'MP4'],
      },
    ],
  },
  {
    tone: 'sky',
    step: '2',
    title: 'Préparer le développement',
    text: 'Tout se tire des specs, rien ne se réécrit : une spec modifiée complète son ticket.',
    skills: [
      {
        name: 'requirements-doc',
        icon: 'document',
        title: 'Rédiger le cahier des charges',
        text: "La partie technique : exigences non fonctionnelles, architecture et stack validées, infrastructure, risques. Les décisions d'architecture s'écrivent une par fichier, et le code les cite.",
        outputs: ['exigences non fonctionnelles', 'décisions ADR'],
      },
      {
        name: 'tickets',
        icon: 'ticket',
        title: 'Créer et livrer les tickets',
        text: "Un ticket par écran, avec captures, critères et dépendances, rangé en vagues dans l'outil de l'équipe. Puis la prise, la recette critère par critère, la PR, la revue et la rétro.",
        outputs: ['vagues', 'recette', 'revue'],
      },
    ],
  },
  {
    tone: 'emerald',
    step: '3',
    title: 'Développer et vérifier',
    text: 'Le code suit les specs, et le montre : chaque règle a son test, chaque écran son statut.',
    skills: [
      {
        name: 'design-system',
        icon: 'code',
        title: 'Passer au code',
        text: 'Les tokens des specs copiés avec leur provenance, des classes sémantiques, des composants shadcn/ui ou daisyUI et Storybook. Une application native reprend les tokens au format DTCG.',
        outputs: ['Tailwind v4', 'Storybook', 'tokens.json'],
      },
      {
        name: 'governance',
        icon: 'shield',
        title: 'Encadrer les agents',
        text: 'Une constitution AGENTS.md courte, prêt et terminé reliés aux specs, workflows et rôles des agents, apprentissages et règle des deux erreurs, audit mensuel des règles.',
        outputs: ['AGENTS.md', 'workflows', 'apprentissages'],
      },
      {
        name: 'ui-audit',
        icon: 'audit',
        title: "Auditer l'interface",
        text: "Accessibilité et UX mesurées aux formats de la cible, rapport priorisé, conformité de chaque écran à sa maquette, parcours essayé par un agent qui n'a pas lu les specs, tests avec des utilisateurs.",
        outputs: ['accessibilité', 'conformité', 'tests utilisateurs'],
      },
    ],
  },
];

export type Phase = (typeof phases)[number];

/** Le skill et son temps, pour l'en-tête de sa page ; undefined pour un skill que l'accueil ne présente pas encore. */
export function findSkill(name: string): { skill: Skill; phase: Phase } | undefined {
  for (const phase of phases) {
    const skill = phase.skills.find((s) => s.name === name);
    if (skill) return { skill, phase };
  }
}
