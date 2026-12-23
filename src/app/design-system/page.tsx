import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { GlassPanel } from "@/components/ui";

export const metadata: Metadata = { title: "Design system" };

const palette = [
  { name: "Graphite ink / structure", value: "#0F1115", css: "#0F1115" },
  { name: "Dark graphite", value: "#2A2F36", css: "#2A2F36" },
  { name: "Steel grey / readable secondary", value: "#4B5563", css: "#4B5563" },
  { name: "Pale silver / decorative only", value: "#9CA3AF", css: "#9CA3AF" },
  { name: "Silver borders & highlights", value: "#D1D5DB", css: "#D1D5DB" },
  { name: "Frosted light surface", value: "#F3F4F6", css: "#F3F4F6" },
  { name: "Neutral canvas (approved)", value: "#FFFFFF", css: "#FFFFFF" },
];

export default function DesignSystemPage() {
  return (
    <>
      <a className="skip-link" href="#design-main">Skip to design system</a>
      <SiteHeader />
      <main id="design-main" className="design-page section-wrap">
        <div className="design-intro">
          <p className="eyebrow">AXIOM · PHASE 2 FOUNDATION</p>
          <h1>Design with clarity. Build for trust.</h1>
          <p>This page documents the light-silver website presentation: an approved white neutral canvas, the complete Steel Grey identity, and a hierarchy of frosted navigation over quieter reading surfaces. Components and state examples are frontend references only; no backend, financial operation, or blockchain verification is connected.</p>
        </div>
        <div className="design-grid">
          <GlassPanel className="design-card design-card--wide"><h2>Steel Grey identity + neutral canvas</h2><div className="token-swatches">{palette.map((color) => <div className="token-swatch" key={color.value}><i style={{ background: color.css }} /><span>{color.name}<br />{color.value}</span></div>)}</div><p className="palette-note">The six approved Steel Grey colors remain unchanged. White is an approved neutral page canvas, not a replacement brand color. #9CA3AF is reserved for decorative silver details; use #4B5563 for readable secondary text on light surfaces.</p></GlassPanel>
          <GlassPanel className="design-card"><h2>Typography</h2><div className="type-sample"><span className="eyebrow">EYEBROW · 11PX · LETTER SPACED</span><span className="display-sample">Decision clarity</span><span className="secondary-sample">Body copy uses a calm, readable rhythm with generous line height.</span></div></GlassPanel>
          <GlassPanel className="design-card"><h2>Spacing scale</h2><p>Base spacing follows a four-point rhythm with larger section steps.</p><div className="spacing-samples" aria-label="Spacing examples: 8, 16, 24, and 32 pixels"><span><i />8</span><span><i />16</span><span><i />24</span><span><i />32</span></div></GlassPanel>
          <GlassPanel className="design-card design-card--wide"><h2>Reusable actions</h2><p>Controls use high-contrast labels, visible focus rings, and descriptive states.</p><div className="component-row"><Link className="button button--primary" href="/dashboard">Primary action <span aria-hidden="true">→</span></Link><Link className="button button--quiet" href="/dashboard">Quiet action <span aria-hidden="true">→</span></Link><Link className="button button--outline" href="/">Back to home</Link><button className="button button--quiet button--disabled" type="button" disabled>Unavailable in preview</button></div></GlassPanel>
          <GlassPanel className="design-card"><h2>Form controls</h2><p>Visual references only. These fields do not submit or save information.</p><div className="form-stack">
            <div className="field"><label htmlFor="preview-name">Workspace name</label><input id="preview-name" placeholder="e.g. Research operations" autoComplete="off" /><span className="field-help">Text fields are not connected to a backend.</span></div>
            <div className="field"><label htmlFor="preview-role">Review role</label><select id="preview-role" defaultValue=""><option value="" disabled>Select a role</option><option>Operator</option><option>Auditor</option></select></div>
            <label className="checkbox-row"><input type="checkbox" /> <span>Require human review for this sample policy</span></label>
          </div></GlassPanel>
          <GlassPanel className="design-card"><h2>System state examples</h2><p>Illustrative copy and visuals only; these do not represent real service or verification status.</p><div className="state-grid">
            <div className="sample-state sample-state__loading" aria-label="Loading state example"><strong>Loading example</strong><span className="skeleton" /><span className="skeleton" /></div>
            <div className="sample-state"><strong>Empty example</strong><p>No records in this preview.</p></div>
            <div className="sample-state sample-state__error"><strong>Error example</strong><p>Example message · no request was made.</p></div>
            <div className="sample-state sample-state__success"><strong>Success example</strong><p>Example confirmation · no operation occurred.</p></div>
          </div></GlassPanel>
        </div>
        <div className="design-note"><span className="eyebrow">ACCESSIBILITY FOUNDATIONS</span><p>Semantic landmarks, skip links, keyboard-visible focus, labelled controls, reduced-motion styles, and responsive layouts are included. Contrast and device-size checks are tracked in the Phase 2 verification record.</p></div>
      </main>
      <footer className="site-footer"><div className="footer-inner"><span>AXIOM · DESIGN SYSTEM</span><Link className="footer-link" href="/">Back to home</Link><span>PRODUCT IN DEVELOPMENT</span></div></footer>
    </>
  );
}
