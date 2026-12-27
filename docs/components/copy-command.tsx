'use client';
import { Fragment, useState } from 'react';

/** Une commande à copier, avec un bouton qui annonce la copie aux lecteurs d'écran. */
export function CopyCommand({ command, label }: { command: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers refusé (contexte non sécurisé) : la commande reste sélectionnable à la main
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {label ? <span className="text-xs font-medium text-fd-muted-foreground">{label}</span> : null}
      <div className="flex min-w-0 items-start gap-3 rounded-xl border bg-fd-card/80 py-1.5 pr-1.5 pl-4 font-mono text-sm shadow-sm backdrop-blur">
        <span aria-hidden="true" className="py-1.5 select-none text-fd-primary">
          $
        </span>
        {/* Retour à la ligne aux seules espaces : un nom de skill ne se coupe jamais */}
        <code className="min-w-0 flex-1 py-1.5">
          {command.split(' ').map((part, i) => (
            <Fragment key={i}>
              {i > 0 ? ' ' : null}
              <span className="whitespace-nowrap">{part}</span>
            </Fragment>
          ))}
        </code>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? 'Commande copiée' : 'Copier la commande'}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground focus-visible:ring-2 focus-visible:ring-fd-ring focus-visible:outline-none"
        >
          {copied ? (
            <svg viewBox="0 0 24 24" className="size-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="11" height="11" rx="2.5" />
              <path d="M5 15V6.5A1.5 1.5 0 0 1 6.5 5H15" />
            </svg>
          )}
        </button>
        <span role="status" className="sr-only">
          {copied ? 'Commande copiée' : ''}
        </span>
      </div>
    </div>
  );
}
