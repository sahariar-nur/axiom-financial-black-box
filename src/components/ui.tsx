import type { ReactNode } from "react";
import Link from "next/link";

export function ButtonLink({ href, children, variant = "primary", className = "" }: { href: string; children: ReactNode; variant?: "primary" | "quiet" | "outline"; className?: string }) {
  return <Link className={`button button--${variant} ${className}`.trim()} href={href}>{children}</Link>;
}

export function SectionHeading({ eyebrow, title, description, align = "left" }: { eyebrow: string; title: string; description?: string; align?: "left" | "center" }) {
  return <div className={`section-heading section-heading--${align}`}><p className="eyebrow">{eyebrow}</p><h2>{title}</h2>{description && <p className="section-description">{description}</p>}</div>;
}

export function GlassPanel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`glass-panel ${className}`.trim()}>{children}</div>;
}
