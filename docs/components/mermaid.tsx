'use client';

import { Suspense, use, useId, useSyncExternalStore } from 'react';

// Schémas Mermaid des pages : les blocs ```mermaid deviennent <Mermaid chart="…" /> (remarkMdxMermaid, lib/source.ts).
// Rendu dans le navigateur, au thème du site ; le texte du schéma s'affiche tel quel s'il ne se rend pas.
export function Mermaid({ chart }: { chart: string }) {
  // false sur le serveur et pendant l'hydratation : l'export statique ne contient que le texte de repli
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  if (!isClient) return <Source chart={chart} />;
  return (
    <Suspense fallback={<Source chart={chart} />}>
      <Diagram chart={chart} />
    </Suspense>
  );
}

function Source({ chart }: { chart: string }) {
  return (
    <pre className={`${frame} text-sm text-fd-muted-foreground`}>{chart}</pre>
  );
}

// Le schéma et son texte de repli, dans le même cadre que les blocs de code
const frame = 'my-6 overflow-x-auto rounded-xl border bg-fd-card p-4 sm:p-6';

// Couleurs des schémas, celles du site (app/global.css) : nœuds indigo pâle bordés de la couleur de marque, groupes
// en retrait, flèches et libellés lisibles sur le fond (contraste d'au moins 4.5:1 pour le texte)
const palettes = {
  default: {
    darkMode: false,
    background: '#ffffff',
    primaryColor: '#eef0ff',
    primaryBorderColor: '#7c7ff2',
    primaryTextColor: '#1b1a3a',
    secondaryColor: '#f4f3ff',
    secondaryBorderColor: '#b9bbef',
    secondaryTextColor: '#1b1a3a',
    tertiaryColor: '#f8f8fd',
    tertiaryBorderColor: '#d6d7f3',
    tertiaryTextColor: '#1b1a3a',
    lineColor: '#6e71a8',
    textColor: '#1b1a3a',
    clusterBkg: '#f7f7fd',
    clusterBorder: '#c9cbef',
    titleColor: '#312e81',
    edgeLabelBackground: '#ffffff',
  },
  dark: {
    darkMode: true,
    background: '#121121',
    primaryColor: '#1f1d40',
    primaryBorderColor: '#7f83f5',
    primaryTextColor: '#e4e6ff',
    secondaryColor: '#1a1934',
    secondaryBorderColor: '#3f3d82',
    secondaryTextColor: '#e4e6ff',
    tertiaryColor: '#161529',
    tertiaryBorderColor: '#34336a',
    tertiaryTextColor: '#e4e6ff',
    lineColor: '#9599d8',
    textColor: '#e4e6ff',
    clusterBkg: '#15142a',
    clusterBorder: '#3a3878',
    titleColor: '#c7cbff',
    edgeLabelBackground: '#121121',
  },
};

const cache = new Map<string, Promise<unknown>>();

function cached<T>(key: string, create: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, create());
  return cache.get(key) as Promise<T>;
}

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => observer.disconnect();
}

function Diagram({ chart }: { chart: string }) {
  const id = useId().replace(/[^a-zA-Z0-9-]/g, '');
  const theme = useSyncExternalStore<'dark' | 'default'>(
    subscribeTheme,
    () => (document.documentElement.classList.contains('dark') ? 'dark' : 'default'),
    () => 'default',
  );
  const { default: mermaid } = use(cached('mermaid', () => import('mermaid')));
  // La police du site, pour que Mermaid mesure les libellés comme ils s'affichent ; une erreur de syntaxe rejette
  // le rendu (texte de repli) au lieu de dessiner son image d'erreur
  const fontFamily = getComputedStyle(document.body).fontFamily;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    suppressErrorRendering: true,
    fontFamily,
    theme: 'base',
    themeVariables: { ...palettes[theme], fontFamily, fontSize: '14px' },
    flowchart: { wrappingWidth: 280, padding: 12 },
  });
  const svg = use(
    cached(`${theme}:${chart}`, () =>
      mermaid.render(`mermaid-${id}-${theme}`, chart).then(
        (result) => result.svg,
        () => null,
      ),
    ),
  );
  if (!svg) return <Source chart={chart} />;
  return <div className={`${frame} mermaid-diagram flex justify-center [&_svg]:max-w-full`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
