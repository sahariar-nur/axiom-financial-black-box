import Link from "next/link";
import { Brand } from "@/components/brand";
import { Icon } from "@/components/icons";

const links = [
  { href: "/#approach", label: "Approach" },
  { href: "/#trust", label: "Trust model" },
  { href: "/dashboard", label: "Workspace" },
];

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Main navigation">
          {links.map((link) => <Link href={link.href} key={link.href}>{link.label}</Link>)}
        </nav>
        <Link className="button button--small button--quiet header-action" href="/dashboard">
          Open workspace <Icon name="arrow" size={16} />
        </Link>
        <details className="mobile-nav">
          <summary aria-label="Open navigation menu"><span className="menu-lines" aria-hidden="true" /></summary>
          <nav aria-label="Mobile navigation">
            {links.map((link) => <Link href={link.href} key={link.href}>{link.label}</Link>)}
            <Link href="/dashboard">Open workspace <Icon name="arrow" size={16} /></Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
