'use client';
import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { basePath } from '@/lib/shared';

// Pages de la galerie (public/galerie/, construite par la CI depuis examples/orbe) : des pages HTML autonomes
const views = [
  { label: 'Accueil des specs', path: 'ui/index.html', caption: "Le brief du projet et les changements à venir : ce que les specs annoncent et que l'application n'a pas encore." },
  { label: 'Écran annoté', path: 'ui/demandes/e1.html', caption: "E1 · Liste des demandes : la maquette, ses repères numérotés, ses états, et d'où l'on vient et où l'on va." },
  { label: 'Parcours cliquable', path: 'ui/demandes/parcours.html', caption: 'Les maquettes enchaînées, pour une démo ou un test avec de vrais utilisateurs, sans prototype à maintenir.' },
  { label: 'Application mobile', path: 'mobile/ui/demandes/e2.html', caption: 'La même fonctionnalité en application mobile, avec les conventions iOS et Android.' },
  { label: 'Propositions', path: 'ui/propositions.html', caption: "Trois propositions qui diffèrent par la disposition et par le thème, sur le même écran, avant de choisir l'identité." },
  { label: "Rapport d'audit", path: 'audit/index.html', caption: "L'accessibilité et l'UX mesurées aux formats de la cible, avec un rapport priorisé." },
];

/** L'exemple Orbe, vue par vue, dans un cadre de navigateur. */
export function OrbePreview() {
  const [index, setIndex] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const id = useId();
  const view = views[index];
  const src = `${basePath}/galerie/${view.path}`;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: views.length - 1 };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const next = (moves[event.key] + views.length) % views.length;
    setIndex(next);
    tabs.current[next]?.focus();
  }

  return (
    <div className="overflow-hidden rounded-2xl border bg-fd-card shadow-2xl shadow-indigo-500/10 dark:shadow-black/40">
      <div className="flex items-center gap-3 border-b bg-fd-muted/60 px-4 py-2.5">
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="size-3 rounded-full bg-rose-400/80" />
          <span className="size-3 rounded-full bg-amber-400/80" />
          <span className="size-3 rounded-full bg-emerald-400/80" />
        </div>
        <span className="min-w-0 flex-1 truncate rounded-md bg-fd-background px-3 py-1 font-mono text-xs text-fd-muted-foreground">
          galerie/{view.path}
        </span>
        <a href={src} target="_blank" rel="noreferrer" className="shrink-0 text-xs font-medium text-fd-primary hover:underline">
          Plein écran ↗
        </a>
      </div>
      <div role="tablist" aria-label="Vues de l'exemple Orbe" onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto border-b px-2 py-2">
        {views.map((v, i) => (
          <button
            key={v.path}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${i}`}
            aria-selected={i === index}
            aria-controls={`${id}-panel`}
            tabIndex={i === index ? 0 : -1}
            onClick={() => setIndex(i)}
            className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground focus-visible:ring-2 focus-visible:ring-fd-ring focus-visible:outline-none aria-selected:bg-fd-primary aria-selected:text-fd-primary-foreground"
          >
            {v.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${index}`}>
        <iframe key={src} src={src} title={`Exemple Orbe · ${view.label}`} loading="lazy" className="block h-[460px] w-full bg-white md:h-[620px]" />
        <p className="border-t px-4 py-3 text-sm text-fd-muted-foreground">{view.caption}</p>
      </div>
    </div>
  );
}
