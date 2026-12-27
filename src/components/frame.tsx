import type { ReactNode } from "react";

const paths = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  lab: "M3 7h8m4 0h6M3 17h3m4 0h11M15 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  trace: "M5 7v10m0-5h14m0 0V7M7 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M7 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  proof: "M12 2 3 6v6q1 7 9 10 8-3 9-10V6ZM8 12l3 3 5-6",
  stellar: "M2 15 22 5M2 19 22 9M4 14a8.3 8.3 0 0 1 14-8M20 10a8.3 8.3 0 0 1-14 8",
  layers: "m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  menu: "M3 6h18M3 12h18M3 18h18", close:"M5 5l14 14M19 5 5 19",
  arrow: "M3 12h17m-6-6 6 6-6 6", out:"M6 18 18 6M7 6h11v11",
  copy:"M9 9h12v12H9zM5 15H3V3h12v2", check:"m4 12 5 5L20 6",
  code:"M7 7 2 12l5 5m10-10 5 5-5 5M14 4l-4 16",
  lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  doc:"M5 3h10l4 4v14H5zM9 11h6M9 15h4M14 3v5h5",
  next:"m9 6 6 6-6 6", agent:"M3 7h18v12H3zM12 7V3m-4 9v2m8-2v2",
  reset:"M3 4v6h6M3 10a9 9 0 1 1 2 8",
};
export type SymbolName = keyof typeof paths;
export function Mark({ name, size = 18 }: { name: SymbolName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

export function Wordmark() {
  return <span className="wordmark"><svg aria-hidden="true" viewBox="0 0 48 44" width="32">
    <path d="M0 42 24 0l24 42H37L24 19 11 42Z" fill="currentColor"/><path d="m17 42 7-12 7 12Z" fill="var(--green)"/></svg>AXIOM</span>;
}

export function Frame({ children, navigation, context, tools, footer, home="#overview" }: {
  children: ReactNode; navigation: ReactNode; context: ReactNode; tools: ReactNode; footer: ReactNode; home?: string;
}) {
  return <div className={home==="#overview"?"frame optical":"frame"}>
    <a className="skip" href="#content">Skip to content</a>
    <aside><a className="logo" href={home} aria-label="AXIOM home"><Wordmark/></a>
      {navigation}{home==="#overview"?<div className="context">{context}</div>:<div className="rail-end">{footer}</div>}
    </aside>
    <div className="surface">
      {home==="#overview"?null:<header className="topline"><div className="context">{context}</div>{tools}</header>}
      <main id="content" tabIndex={-1}>{children}</main>
      {home==="#overview"&&<div className="links">{tools}{footer}</div>}
    </div>
  </div>;
}
