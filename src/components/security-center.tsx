"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Report = {
  overall: { state: "review_required"; explanation: string };
  auditHistory: { state: string; explanation: string; previewCount: number; lastRecordedAt: string | null };
  commitments: { state: string; explanation: string; count: number; supportedProtocolCount: number; unsupportedProtocolCount: number };
  stellar: { state: string; explanation: string; network: string; counts: Record<string, number>; confirmedWithConsistentEvidence: number; lastVerifiedAt: string | null };
  limitations: readonly { id: string; state: string; label: string }[];
};

function State({ value }: { value: string }) { return <span className={`status status--${value}`}>{value.replaceAll("_", " ")}</span>; }

export function SecurityCenter({ workspaceId }: { workspaceId: string }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/v1/workspaces/${encodeURIComponent(workspaceId)}/security`, { cache: "no-store" })
      .then(async (response) => { if (!response.ok) throw new Error("security unavailable"); return await response.json() as { security: Report }; })
      .then((payload) => { if (!cancelled) setReport(payload.security); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [workspaceId]);
  if (error) return <section className="management-card" role="alert"><h1>Security Center</h1><p>Security evidence is unavailable. Try again later.</p></section>;
  if (!report) return <section className="management-card" aria-live="polite"><h1>Security Center</h1><p>Loading security evidence…</p></section>;
  return <section className="management-stack"><header className="management-header"><div><p className="eyebrow">READ-ONLY WORKSPACE VIEW</p><h1>Security Center</h1><p>Evidence and limitations from existing AXIOM records. This page cannot authorize actions, create anchors, or change financial history.</p></div><Link className="button button--outline" href={`/dashboard/workspaces/${workspaceId}`}>Workspace</Link></header>
    <section className="management-card"><h2>Overall status</h2><p><State value={report.overall.state} /></p><p>{report.overall.explanation}</p></section>
    <section className="management-grid" aria-label="Security evidence sections">
      <article className="management-card"><h2>Audit history</h2><p><State value={report.auditHistory.state} /></p><p>{report.auditHistory.explanation}</p><p>Recent recorded events: {report.auditHistory.previewCount}</p>{report.auditHistory.lastRecordedAt && <p>Latest recorded event: <time dateTime={report.auditHistory.lastRecordedAt}>{report.auditHistory.lastRecordedAt}</time></p>}</article>
      <article className="management-card"><h2>Commitments</h2><p><State value={report.commitments.state} /></p><p>{report.commitments.explanation}</p><p>Records: {report.commitments.count} · supported protocol records: {report.commitments.supportedProtocolCount} · unsupported: {report.commitments.unsupportedProtocolCount}</p></article>
      <article className="management-card"><h2>Stellar anchoring</h2><p><State value={report.stellar.state} /></p><p>{report.stellar.explanation}</p><p>Network: {report.stellar.network} · confirmed with consistent evidence: {report.stellar.confirmedWithConsistentEvidence}</p><p>Queued: {report.stellar.counts.queued} · pending: {report.stellar.counts.pending} · unknown: {report.stellar.counts.submission_unknown} · failed: {report.stellar.counts.failed} · unavailable: {report.stellar.counts.verification_unavailable}</p>{report.stellar.lastVerifiedAt && <p>Last stored verification: <time dateTime={report.stellar.lastVerifiedAt}>{report.stellar.lastVerifiedAt}</time></p>}</article>
    </section>
    <section className="management-card"><h2>Outstanding limitations</h2><ul>{report.limitations.map((item) => <li key={item.id}><State value={item.state} /> {item.label}</li>)}</ul></section>
  </section>;
}
