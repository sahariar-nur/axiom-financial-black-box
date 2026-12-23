import Link from "next/link";

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className={`brand${compact ? " brand--compact" : ""}`} href="/" aria-label="AXIOM home">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M16 3.5 28.5 26H3.5L16 3.5Z" stroke="currentColor" strokeWidth="1.5" />
          <path d="m16 11 8.3 15H7.7L16 11Z" stroke="currentColor" strokeWidth="1.2" opacity=".62" />
          <circle cx="16" cy="20" r="2.2" fill="currentColor" />
        </svg>
      </span>
      <span className="brand-word">AXIOM</span>
      {!compact && <span className="brand-divider" aria-hidden="true" />}
      {!compact && <span className="brand-caption">FINANCIAL BLACK BOX FOR AI</span>}
    </Link>
  );
}
