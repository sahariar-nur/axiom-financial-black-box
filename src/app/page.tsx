import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { Brand } from "@/components/brand";
import { Icon } from "@/components/icons";
import { SignatureOrbit } from "@/components/signature-orbit";
import { ButtonLink, GlassPanel, SectionHeading } from "@/components/ui";

const principles = [
  { number: "01", icon: "layers" as const, title: "Policy context", copy: "Capture the policy version and rule that shaped a request, with a clear distinction between a decision and a payment." },
  { number: "02", icon: "ledger" as const, title: "Human authority", copy: "Keep review, authorization, and supporting evidence visible in a structured decision history." },
  { number: "03", icon: "shield" as const, title: "Integrity evidence", copy: "Use verifiable commitments to check whether exported records match the bytes that were anchored." },
];

function PreviewLedger() {
  return (
    <div className="preview-window" aria-label="Illustrative AXIOM workspace preview">
      <div className="preview-topbar">
        <div className="window-dots" aria-hidden="true"><i /><i /><i /></div>
        <span>WORKSPACE PREVIEW</span>
        <span className="preview-live"><span /> DEVELOPMENT ONLY</span>
      </div>
      <div className="preview-body">
        <aside className="preview-rail" aria-hidden="true">
          <span className="rail-mark">A</span><i className="rail-active"><Icon name="grid" size={17} /></i><i><Icon name="layers" size={17} /></i><i><Icon name="ledger" size={17} /></i><i><Icon name="shield" size={17} /></i>
        </aside>
        <div className="preview-content">
          <div className="preview-heading"><div><span className="eyebrow">COMMAND CENTER · SAMPLE UI</span><h3>Decision overview</h3></div><span className="sample-tag">Illustrative only</span></div>
          <div className="preview-stats">
            <div><span>AGENT REQUESTS</span><strong>—</strong><small>No live data connected</small></div>
            <div><span>AWAITING REVIEW</span><strong>—</strong><small>No live data connected</small></div>
            <div><span>VERIFIED ANCHORS</span><strong>—</strong><small>Testnet not connected</small></div>
          </div>
          <div className="preview-activity">
            <div className="activity-title"><div><span className="eyebrow">ILLUSTRATIVE RECORD</span><strong>Sample policy review</strong></div><span className="status-pill">DEVELOPMENT SAMPLE</span></div>
            <div className="activity-row"><span className="activity-icon"><Icon name="layers" size={17} /></span><span><b>Policy evaluation</b><small>Example only · no agent connected</small></span><span className="row-state">Not a real decision</span><Icon name="chevron" size={16} /></div>
          </div>
          <p className="preview-disclaimer">All workspace content shown is illustrative UI. No real agent, financial record, payment, or Stellar verification is connected.</p>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader />
      <main id="main">
        <section className="hero section-wrap">
          <div className="hero-copy">
            <div className="availability"><span className="availability-dot" /> IN DEVELOPMENT <span className="availability-separator">/</span> WEB PLATFORM</div>
            <p className="eyebrow hero-eyebrow">FINANCIAL BLACK BOX FOR AI</p>
            <h1>Make every agent decision <span>accountable.</span></h1>
            <p className="hero-description">AXIOM records AI-agent financial requests with the policy context, human authorization, and integrity evidence behind each decision. A record of authorization is not a payment.</p>
            <div className="hero-actions">
              <ButtonLink href="/demo" variant="outline">Open public demo <Icon name="arrow" size={17} /></ButtonLink>
              <ButtonLink href="/dashboard">Explore the workspace <Icon name="arrow" size={17} /></ButtonLink>
              <a className="text-link" href="#approach">How it works <span aria-hidden="true">↓</span></a>
            </div>
            <p className="hero-note"><Icon name="shield" size={15} /> Structured evidence, not private AI thoughts.</p>
          </div>
          <SignatureOrbit />
        </section>

        <section className="preview-section section-wrap" aria-labelledby="preview-title" data-reveal>
          <div className="preview-intro"><p className="eyebrow">A CLEARER VIEW OF AI FINANCE</p><h2 id="preview-title">From request to record.</h2><p>The protected website contains the full workflow. A separate <Link className="text-link" href="/demo">public synthetic demo</Link> shows the read-only ledger with clearly labeled demonstration records.</p></div>
          <PreviewLedger />
        </section>

        <section className="approach-section section-wrap" id="approach" aria-labelledby="approach-title" data-reveal>
          <SectionHeading eyebrow="BUILT AROUND THE DECISION" title="Context that stands up to review." description="A financial action should be explainable through structured records: what was requested, which policy applied, who authorized it, and what evidence was retained." />
          <div className="principle-grid">
            {principles.map((item) => <GlassPanel className="principle-card" key={item.number}><div className="principle-top"><span>{item.number}</span><Icon name={item.icon} size={21} /></div><h3>{item.title}</h3><p>{item.copy}</p><span className="planned-label">IMPLEMENTED · LOCAL</span></GlassPanel>)}
          </div>
        </section>

        <section className="trust-section section-wrap" id="trust" aria-labelledby="trust-title" data-reveal>
          <div className="trust-copy"><p className="eyebrow">A PRECISE TRUST MODEL</p><h2 id="trust-title">Integrity is not truth.</h2><p>A cryptographic commitment can help verify that data matches a digest. It cannot prove the underlying event was truthful, complete, or authorized in the real world.</p><ButtonLink href="/dashboard" variant="outline">Open protected workspace <Icon name="arrow" size={16} /></ButtonLink></div>
          <GlassPanel className="trust-panel"><div className="trust-panel-icon"><Icon name="shield" size={22} /></div><p className="eyebrow">PRODUCT PRINCIPLE</p><h3>Proof should be precise.</h3><ul><li>Private decision records stay off-chain.</li><li>Payment execution is outside the MVP.</li><li>Verification status must be clear and honest.</li></ul><div className="trust-foot"><span className="trust-line" /><span>DESIGNED FOR VERIFIABILITY</span></div></GlassPanel>
        </section>

        <section className="closing-section section-wrap" aria-labelledby="closing-title" data-reveal>
          <GlassPanel className="closing-panel">
            <div className="closing-orbit closing-orbit--outer" aria-hidden="true" />
            <div className="closing-orbit closing-orbit--inner" aria-hidden="true" />
            <p className="eyebrow">AXIOM · IN DEVELOPMENT</p>
            <h2 id="closing-title">Clarity belongs<br />in every decision.</h2>
            <p>Explore the browser-based product foundation and its design system.</p>
            <div className="closing-actions"><ButtonLink href="/demo" variant="outline">Open public demo <Icon name="arrow" size={17} /></ButtonLink><ButtonLink href="/dashboard">Explore the workspace <Icon name="arrow" size={17} /></ButtonLink><Link className="text-link" href="/design-system">View design system <span aria-hidden="true">→</span></Link></div>
            <span className="closing-note">PUBLIC SYNTHETIC DEMO · PROTECTED WORKSPACE USES AUTH0</span>
          </GlassPanel>
        </section>
      </main>
      <footer className="site-footer"><div className="footer-inner"><Brand compact /><p>Designed for accountable AI finance.</p><a className="footer-link" href="/design-system">Design system</a><span>PRODUCT IN DEVELOPMENT</span></div></footer>
    </>
  );
}
