import type { ReactNode } from "react";

type IconName = "arrow" | "chevron" | "grid" | "layers" | "shield" | "ledger" | "settings" | "search" | "plus" | "spark";

const paths: Record<IconName, ReactNode> = {
  arrow: <><path d="M4.75 12h14.5" /><path d="m13 5.75 6.25 6.25L13 18.25" /></>,
  chevron: <path d="m8 10 4 4 4-4" />,
  grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></>,
  shield: <><path d="M12 3 19 6v5c0 4.7-2.9 8-7 10-4.1-2-7-5.3-7-10V6l7-3Z" /><path d="m9 12 2 2 4-4" /></>,
  ledger: <><path d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v13a.5.5 0 0 1-.5.5H6A2.5 2.5 0 0 1 3.5 17V6A1.5 1.5 0 0 1 5 4.5Z" /><path d="M7 4.5V20M10 9h7M10 13h7" /></>,
  settings: <><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" /><path d="m19.4 13.5 1.2 1-.9 2.1-1.6-.1a7.4 7.4 0 0 1-1.5 1.5l.1 1.6-2.1.9-1-1.2a7.4 7.4 0 0 1-2.1 0l-1 1.2-2.1-.9.1-1.6A7.4 7.4 0 0 1 7 16.5l-1.6.1-.9-2.1 1.2-1a7.4 7.4 0 0 1 0-2.1l-1.2-1 .9-2.1 1.6.1a7.4 7.4 0 0 1 1.5-1.5l-.1-1.6 2.1-.9 1 1.2a7.4 7.4 0 0 1 2.1 0l1-1.2 2.1.9-.1 1.6a7.4 7.4 0 0 1 1.5 1.5l1.6-.1.9 2.1-1.2 1a7.4 7.4 0 0 1 0 2.1Z" transform="translate(-1 -1) scale(1.08)" /></>,
  search: <><circle cx="10.75" cy="10.75" r="6.25" /><path d="m15.5 15.5 4 4" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  spark: <><path d="m12 3 1.7 6.3L20 11l-6.3 1.7L12 19l-1.7-6.3L4 11l6.3-1.7L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></>,
};

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}
