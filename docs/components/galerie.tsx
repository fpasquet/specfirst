import { basePath } from '@/lib/shared';
import type { ReactNode } from 'react';

// La galerie (public/galerie/, construite par scripts/build-example.mjs) est faite de pages HTML autonomes :
// des liens ordinaires, préfixés à la main, et non des liens Next.js qui chercheraient une route.
const href = (path: string) => `${basePath}/galerie/${path}`;

export function GalerieLink({ path, children }: { path: string; children: ReactNode }) {
  return (
    <a href={href(path)} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

export function GaleriePreview({ path, title, height = 560 }: { path: string; title: string; height?: number }) {
  // Cadre de navigateur, comme l'aperçu de l'accueil : l'adresse de la page, puis la page elle-même
  return (
    <figure className="not-prose my-6 overflow-hidden rounded-2xl border bg-fd-card shadow-lg shadow-indigo-500/5 dark:shadow-black/30">
      <div className="flex items-center gap-3 border-b bg-fd-muted/60 px-4 py-2.5">
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="size-2.5 rounded-full bg-rose-400/80" />
          <span className="size-2.5 rounded-full bg-amber-400/80" />
          <span className="size-2.5 rounded-full bg-emerald-400/80" />
        </div>
        <span className="min-w-0 flex-1 truncate rounded-md bg-fd-background px-3 py-1 font-mono text-xs text-fd-muted-foreground">
          galerie/{path}
        </span>
        <a
          href={href(path)}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 text-xs font-medium text-fd-primary hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-fd-ring focus-visible:outline-none"
        >
          Plein écran ↗
        </a>
      </div>
      <iframe src={href(path)} title={title} loading="lazy" className="block w-full bg-white" style={{ height }} />
      <figcaption className="border-t px-4 py-2.5 text-sm text-fd-muted-foreground">{title}</figcaption>
    </figure>
  );
}
