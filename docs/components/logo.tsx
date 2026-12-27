import { appName } from '@/lib/shared';

/** Marque de specfirst : des lignes de spec et un point qui marque l'avancée, sur un fond en dégradé. */
export function LogoMark({ className = 'size-6' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[25%] bg-linear-to-br from-indigo-600 to-fuchsia-600 ${className}`}
    >
      <svg viewBox="0 0 32 32" className="size-full">
        <path d="M9 11h14M9 16h14M9 21h8" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="22.5" cy="21" r="2.25" fill="#fff" />
      </svg>
    </span>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <LogoMark />
      {appName}
    </span>
  );
}
