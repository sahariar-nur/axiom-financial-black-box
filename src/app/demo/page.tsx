"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Demo = {
  workspace: { name: string; synthetic: boolean };
  agents: Array<{ name: string; description: string; status: string }>;
  policy: { name: string; version: number; isActive: boolean; criteria: { maxAmountMinor: string; reviewThresholdMinor: string | null; allowedCurrencies: string[]; allowedCategories: string[] } } | null;
  decisions: Array<{ id: string; agentName: string; amountMinor: string; currency: string; actionCategory: string; purpose: string; status: string; policyOutcome: string | null; reasonCodes: string[]; evidence: Array<{ kind: string; referenceKey: string; label: string }>; history: Array<{ type: string; reason: string | null; occurredAt: string }> }>;
  proofs: Array<{ decisionId: string; status: string; commitment: string | null; protocolVersion?: string; outbox: { state: string; transactionId: string | null; contractId: string | null; verifiedAt: string | null } | null }>;
  anchors: { confirmed: number; pending: number; expectedContractId: string | null };
};

export default function DemoPage() {
  const [demo, setDemo] = useState<Demo | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { fetch("/api/demo", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject()).then(setDemo).catch(() => setError(true)); }, []);
  return <main className="management-shell">
    <header className="management-header"><Link className="brand" href="/">AXIOM</Link><span>PUBLIC READ-ONLY DEMO</span></header>
    {!demo && !error && <section className="management-state"><h1>Loading synthetic demo</h1><p>Reading the deployed AXIOM database and verification services.</p></section>}
    {error && <section className="management-state"><h1>Demo unavailable</h1><p>The synthetic demonstration environment is not configured or is temporarily unavailable.</p></section>}
    {demo && <>
      <section className="management-state"><p className="eyebrow">SYNTHETIC DATA · READ ONLY</p><h1>{demo.workspace.name}</h1><p>This public view uses synthetic records from the deployed AXIOM application. It cannot submit requests, change policies, approve decisions, or access credentials.</p></section>
      <section className="management-grid" aria-label="Demo overview">
        <article className="management-card"><h2>Agent</h2>{demo.agents.map((agent) => <p key={agent.name}><strong>{agent.name}</strong><br />{agent.description}<br /><span className="management-id">{agent.status}</span></p>)}</article>
        <article className="management-card"><h2>Policy</h2>{demo.policy ? <><p><strong>{demo.policy.name}</strong> · version {demo.policy.version}</p><p>Maximum: {demo.policy.criteria.maxAmountMinor} minor units<br />Review threshold: {demo.policy.criteria.reviewThresholdMinor ?? "none"}<br />Currencies: {demo.policy.criteria.allowedCurrencies.join(", ")}</p></> : <p>No active policy.</p>}</article>
        <article className="management-card"><h2>Anchoring state</h2><p>Confirmed: {demo.anchors.confirmed}<br />Pending or submitted: {demo.anchors.pending}</p><p>AXIOM does not claim an anchor until chain verification succeeds.</p></article>
      </section>
      <section><h2>Decision ledger</h2><div className="management-grid">{demo.decisions.map((decision) => { const proof = demo.proofs.find((item) => item.decisionId === decision.id); return <article className="management-card" key={decision.id}><div className="management-card-heading"><h3>{decision.agentName}</h3><span className="agent-status">{decision.status.replaceAll("_", " ")}</span></div><p>{decision.amountMinor} {decision.currency} minor units · {decision.actionCategory}</p><p>{decision.purpose}</p><p>Policy outcome: {decision.policyOutcome ?? "not evaluated"}<br />Reason: {decision.reasonCodes.join(", ") || "none"}</p><p>Evidence: {decision.evidence.map((item) => `${item.label} (${item.referenceKey})`).join("; ") || "none"}</p><p>Independent proof verifier: <strong>{proof?.status ?? "not available"}</strong><br />Commitment: <code>{proof?.commitment ?? "not available"}</code><br />Outbox state: {proof?.outbox?.state ?? "not available"}</p></article>; })}</div></section>
    </>}
  </main>;
}
