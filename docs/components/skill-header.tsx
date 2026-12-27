import { CopyCommand } from '@/components/copy-command';
import { Icon } from '@/components/icons';
import { githubFile } from '@/lib/shared';
import { type Phase, type Skill, tones } from '@/lib/skills';

// En-tête d'une page de skill, autour du titre : le temps du projet au-dessus, puis le nom du skill, sa version, ses
// fichiers de référence et la commande qui l'installe. Le titre et le texte court viennent de lib/skills.ts.

export function SkillPhase({ skill, phase }: { skill: Skill; phase: Phase }) {
  const tone = tones[phase.tone];
  return (
    <div className="not-prose flex items-center gap-3">
      <span className={`inline-flex size-10 items-center justify-center rounded-xl ring-1 ${tone.icon}`}>
        <Icon name={skill.icon} />
      </span>
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${tone.badge}`}>
        Temps {phase.step} sur 3 · {phase.title}
      </span>
    </div>
  );
}

const link =
  'font-medium text-fd-foreground underline decoration-fd-primary/40 underline-offset-4 transition-colors hover:decoration-fd-primary focus-visible:rounded focus-visible:ring-2 focus-visible:ring-fd-ring focus-visible:outline-none';

export function SkillFacts({ name, version, outputs }: { name: string; version?: string; outputs: string[] }) {
  return (
    <div className="not-prose flex flex-col gap-4">
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-fd-muted-foreground">
        <li>
          <code className="rounded-md border bg-fd-secondary px-1.5 py-0.5 font-mono text-[0.8125rem] text-fd-foreground">
            {name}
          </code>
        </li>
        {version ? (
          <li>
            Version <span className="font-medium text-fd-foreground">{version}</span>
          </li>
        ) : null}
        <li>
          <a href={githubFile(`skills/${name}/SKILL.md`)} className={link}>
            SKILL.md
          </a>
        </li>
        <li>
          <a href={githubFile(`skills/${name}/CHANGELOG.md`)} className={link}>
            Journal des versions
          </a>
        </li>
      </ul>
      <p className="flex flex-wrap items-center gap-1.5 text-sm text-fd-muted-foreground">
        <span className="mr-1">Produit</span>
        {outputs.map((output) => (
          <span key={output} className="rounded-md bg-fd-secondary px-2 py-0.5 text-xs font-medium text-fd-secondary-foreground">
            {output}
          </span>
        ))}
      </p>
      <CopyCommand command={`npx skills add fpasquet/specfirst --skill ${name}`} />
    </div>
  );
}
