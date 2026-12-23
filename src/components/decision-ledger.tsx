"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

type Role = "admin" | "operator" | "auditor";
type Agent = { id: string; name: string; status: "active" | "paused" | "archived" };
type Evidence = { id: string; kind: string; referenceKey: string; label: string; contentSha256: string | null; createdAt: string };
type Event = { id: string; type: string; actorUserId: string | null; actorAgentId: string | null; reason: string | null; details: Record<string, unknown>; occurredAt: string };
type Outbox = { id: string; commitmentId: string; network: "testnet"; expectedContractId: string | null; state: string; attemptCount: number; nextAttemptAt: string | null; externalTransactionId: string | null; lastError: string | null; reconciliationRequired: boolean; submittedAt: string | null; confirmedAt: string | null; verifiedContractId: string | null; verifiedEvent: Record<string, unknown> | null; lastVerificationResult: string | null; verifiedAt: string | null; createdAt: string; updatedAt: string };
type Commitment = { id: string; decisionId: string; protocolVersion: string; canonicalization: string; hashAlgorithm: string; domainSeparator: string; commitment: string; createdBy: string; createdAt: string; integrityVerified: boolean; outbox: Outbox };
type HistoricalReplay = { decisionId: string; status: "matched" | "mismatch" | "incomplete_evidence" | "unsupported_evaluator"; deterministic: boolean; policyVersionId: string | null; policyVersion: number | null; evaluatorVersion: string | null; recorded: { decisionStatus: string; policyOutcome: string | null; reasonCodes: string[]; limitComparisons: Record<string, unknown> }; reconstructed: { outcome: string; reasonCodes: string[]; limitComparisons: Record<string, unknown> } | null; evidence: { count: number; complete: boolean }; history: { eventCount: number; complete: boolean; missingTypes: string[]; inconsistentTypes: string[] }; attribution: { submissionSource: "human" | "agent"; authorized: boolean; createdAt: string; evaluatedAt: string | null }; explanation: string };
type PolicySimulation = { status: "simulated" | "no_active_policy" | "unsupported_evaluator" | "invalid_input"; hypothetical: true; evaluatorVersion: string; policy: { id: string; versionId: string; version: number; name: string } | null; request: { agentId: string; amountMinor: string; currency: string; actionCategory: string }; outcome: string | null; reasonCodes: string[]; limitComparisons: Record<string, unknown>; explanation: string };
type Decision = {
  id: string; workspaceId: string; agentId: string; agentName: string; submittedBy: string; submittedByUserId: string | null; submittedByAgentId: string | null; submissionSource: "human" | "agent"; amountMinor: string; currency: string;
  actionCategory: string; purpose: string; metadata: Record<string, unknown>; status: string; policyVersionId: string | null;
  policyVersion: number | null; policyName: string | null; policyCriteria: { maxAmountMinor: string; reviewThresholdMinor: string | null; allowedCurrencies: string[]; allowedCategories: string[] } | null;
  policyOutcome: string | null; reasonCodes: string[]; limitComparisons: Record<string, unknown>; evaluatorVersion: string | null;
  evaluatedAt: string | null; authorizedAmountMinor: string | null; humanDecision: string | null; humanReason: string | null;
  humanAuthorizedBy: string | null; humanAuthorizedAt: string | null; createdAt: string; evidence: Evidence[]; events: Event[];
};
type Policy = { id: string; name: string; isActive: boolean; version: number; versionId: string; criteria: NonNullable<Decision["policyCriteria"]>; createdBy: string; createdAt: string };
type Workspace = { id: string; name: string; role: Role };
type Mode = "list" | "new" | "detail" | "policy" | "simulate";

const ONE_TIME_RECOVERY_UI = {
  decisionId: "810efbe6-4ec2-42ce-93f2-eae446467333",
  outboxId: "72e4196c-c193-4190-986f-0d24b416f9c7",
  externalTransactionId: "b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6",
  confirmation: "RECOVER_EXISTING_FAILED_ANCHOR_72E4196C_GENERATION_2",
} as const;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", headers: { ...(init?.body ? { "content-type": "application/json" } : {}), ...init?.headers } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.error === "conflict" ? "This request conflicts with the current decision or policy state. Refresh and review it." :
      payload.error === "access_denied" ? "Your workspace role does not permit this action." :
      payload.error === "authentication_required" ? "Sign in is required to access this workspace." :
      payload.error === "recovery_not_eligible" ? "Recovery was not authorized because the outbox state changed or a recovery already occurred. Refresh the decision before taking any action." :
      payload.error === "recovery_unavailable" ? "Recovery is unavailable because server-side preflight or authoritative reconciliation did not establish eligibility. The outbox was not recovered." :
      payload.error === "invalid_request" ? "Check the fields and try again." : "The request could not be completed. Please try again.";
    throw new Error(message);
  }
  return payload as T;
}

export function DecisionLedger({ workspaceId, mode, decisionId }: { workspaceId: string; mode: Mode; decisionId?: string }) {
  const router = useRouter();
  const base = `/api/v1/workspaces/${encodeURIComponent(workspaceId)}`;
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [decision, setDecision] = useState<Decision | null>(null);
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [replay, setReplay] = useState<HistoricalReplay | null>(null);
  const [simulation, setSimulation] = useState<PolicySimulation | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false);
  const [recoveryResult, setRecoveryResult] = useState<Outbox | null>(null);
  const [agentId, setAgentId] = useState("");
  const [amountMinor, setAmountMinor] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [category, setCategory] = useState("purchase");
  const [purpose, setPurpose] = useState("");
  const [metadata, setMetadata] = useState("{}");
  const [evidenceKey, setEvidenceKey] = useState("");
  const [evidenceLabel, setEvidenceLabel] = useState("");
  const [reviewReason, setReviewReason] = useState("");
  const [policyName, setPolicyName] = useState("");
  const [maxAmountMinor, setMaxAmountMinor] = useState("");
  const [reviewThresholdMinor, setReviewThresholdMinor] = useState("");
  const [allowedCurrencies, setAllowedCurrencies] = useState("USD");
  const [allowedCategories, setAllowedCategories] = useState("purchase, transfer");
  const requestKey = useRef<{ fingerprint: string; key: string } | null>(null);
  const submissionPending = useRef(false);

  const load = useCallback(async () => {
    setLoadState("loading"); setMessage("");
    try {
      const summary = await api<{ workspace: { id: string; name: string }; role: Role }>(`${base}/summary`);
      setWorkspace({ ...summary.workspace, role: summary.role });
      if (mode === "list") {
        const result = await api<{ decisions: Decision[] }>(`${base}/decisions`); setDecisions(result.decisions);
      } else if (mode === "new" || mode === "simulate") {
        const result = await api<{ agents: Agent[] }>(`${base}/agents`); setAgents(result.agents.filter((item) => item.status === "active"));
        if (!agentId && result.agents[0]) setAgentId(result.agents.find((item) => item.status === "active")?.id ?? "");
      } else if (mode === "detail") {
        const result = await api<{ decision: Decision }>(`${base}/decisions/${encodeURIComponent(decisionId ?? "")}`); setDecision(result.decision);
        setReviewReason(result.decision.humanReason ?? "");
        const commitmentResponse = await fetch(`${base}/decisions/${encodeURIComponent(decisionId ?? "")}/commitment`, { cache: "no-store" });
        if (commitmentResponse.ok) setCommitment((await commitmentResponse.json() as { commitment: Commitment }).commitment);
        else if (commitmentResponse.status === 404) setCommitment(null);
        else throw new Error("Unable to load commitment status.");
        const replayResponse = await fetch(base + "/decisions/" + encodeURIComponent(decisionId ?? "") + "/replay", { cache: "no-store" });
        if (replayResponse.ok) setReplay((await replayResponse.json() as { replay: HistoricalReplay }).replay);
        else throw new Error("Unable to load historical replay.");
      } else if (mode === "policy") {
        const result = await api<{ policy: Policy | null }>(`${base}/policy`); setPolicy(result.policy);
        if (result.policy) {
          setPolicyName(result.policy.name); setMaxAmountMinor(result.policy.criteria.maxAmountMinor);
          setReviewThresholdMinor(result.policy.criteria.reviewThresholdMinor ?? "");
          setAllowedCurrencies(result.policy.criteria.allowedCurrencies.join(", "));
          setAllowedCategories(result.policy.criteria.allowedCategories.join(", "));
        }
      }
      setLoadState("ready");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load decision data."); setLoadState("error"); }
  }, [agentId, base, decisionId, mode]);

  useEffect(() => { void load(); }, [load]);

  async function run(url: string, method: string, body?: unknown, headers: Record<string, string> = {}) {
    setBusy(true); setMessage("");
    try { await api(url, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }), headers }); await load(); setMessage("Saved successfully."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save this change."); }
    finally { setBusy(false); }
  }

  async function authorizeOneTimeRecovery() {
    if (!commitment || workspace?.role !== "admin") return;
    setBusy(true); setMessage(""); setRecoveryResult(null);
    try {
      const result = await api<{ outbox: Outbox }>(`${base}/outbox/${encodeURIComponent(ONE_TIME_RECOVERY_UI.outboxId)}/recover`, {
        method: "POST",
        body: JSON.stringify({ confirmation: ONE_TIME_RECOVERY_UI.confirmation }),
        headers: { origin: window.location.origin },
      });
      setRecoveryResult(result.outbox);
      setRecoveryConfirmed(false);
      await load();
      setMessage(`Recovery server result: ${result.outbox.state}. This control does not submit a Stellar transaction.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to authorize the one-time recovery."); }
    finally { setBusy(false); }
  }

  async function exportProof() {
    if (!commitment) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`${base}/decisions/${encodeURIComponent(decisionId ?? "")}/proof`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error === "anchor_not_confirmed" ? "The anchor must be confirmed before exporting proof." : "Unable to export proof.");
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob); const link = document.createElement("a");
      link.href = url; link.download = `axiom-proof-${decisionId}.json`; link.click(); URL.revokeObjectURL(url);
      setMessage("Independent proof bundle exported.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to export proof."); }
    finally { setBusy(false); }
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionPending.current) return;
    submissionPending.current = true; setBusy(true); setMessage("");
    try {
      let parsedMetadata: unknown;
      try { parsedMetadata = JSON.parse(metadata); } catch { throw new Error("Metadata must be a valid JSON object."); }
      const evidence = evidenceKey.trim() ? [{ kind: "internal_record", referenceKey: evidenceKey.trim(), label: evidenceLabel.trim() || "Private reference" }] : [];
      const payload = { agentId, amountMinor, currency, actionCategory: category, purpose, metadata: parsedMetadata, evidence };
      const fingerprint = JSON.stringify(payload);
      if (!requestKey.current || requestKey.current.fingerprint !== fingerprint) requestKey.current = { fingerprint, key: crypto.randomUUID() };
      const result = await api<{ decision: Decision }>(`${base}/decisions`, {
        method: "POST", headers: { "idempotency-key": requestKey.current.key }, body: JSON.stringify(payload),
      });
      requestKey.current = null;
      router.push(`/dashboard/workspaces/${workspaceId}/decisions/${result.decision.id}`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to submit this request."); }
    finally { submissionPending.current = false; setBusy(false); }
  }

  async function savePolicy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const categories = allowedCategories.split(",").map((item) => item.trim()).filter(Boolean);
    const currencies = allowedCurrencies.split(",").map((item) => item.trim()).filter(Boolean);
    await run(`${base}/policy`, "PUT", { name: policyName, criteria: { maxAmountMinor, reviewThresholdMinor: reviewThresholdMinor || null, allowedCurrencies: currencies, allowedCategories: categories } });
  }

  async function runSimulation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setSimulation(null);
    try {
      const result = await api<{ simulation: PolicySimulation }>(`${base}/decisions/simulate`, {
        method: "POST", body: JSON.stringify({ agentId, amountMinor, currency, actionCategory: category }),
        headers: { origin: window.location.origin },
      });
      setSimulation(result.simulation); setMessage("Simulation completed. No financial decision was created.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to run this simulation."); }
    finally { setBusy(false); }
  }

  if (loadState === "loading") return <section className="management-state" aria-live="polite"><span className="state-spinner" />Loading decision ledger…</section>;
  if (loadState === "error") return <section className="management-state" role="alert"><h2>Decision ledger unavailable</h2><p>{message}</p><button className="button button--outline" onClick={() => void load()}>Try again</button></section>;
  if (!workspace) return null;

  const title = mode === "list" ? "Decision ledger" : mode === "new" ? "Submit financial request" : mode === "simulate" ? "Current Policy Simulation" : mode === "policy" ? "Spending policy" : "Decision details";
  const back = `/dashboard/workspaces/${workspaceId}/decisions`;
  return <>
    <div className="workspace-breadcrumb"><Link href="/dashboard">Workspaces</Link><span>/</span><Link href={`/dashboard/workspaces/${workspaceId}`}>{workspace.name}</Link><span>/</span><strong>{title}</strong></div>
    <div className="workspace-title-row"><div><p className="eyebrow">{workspace.role.toUpperCase()} ACCESS</p><h1>{title}</h1><p className="workspace-subtitle">Financial governance records only. AXIOM does not execute payments.</p></div>
      {mode === "list" && <div className="management-actions"><Link className="button button--outline" href={`${back}/simulate`}>Current Policy Simulation</Link>{workspace.role !== "auditor" && <Link className="button button--primary" href={`${back}/new`}>New request</Link>}</div>}
    </div>
    <nav className="management-tabs" aria-label="Workspace sections">
      <Link href={`/dashboard/workspaces/${workspaceId}`}>Workspace</Link><Link href={`/dashboard/workspaces/${workspaceId}/agents`}>Agents</Link>
      <Link href={back}>Decision ledger</Link><Link href={`${back}/simulate`}>Simulation</Link><Link href={`/dashboard/workspaces/${workspaceId}/policy`}>Policy</Link>
    </nav>
    {message && <p className="management-message" role="status">{message}</p>}
    {mode === "list" && (decisions.length === 0 ? <section className="management-state"><h2>No financial requests</h2><p>Submitted requests, policy evaluations, and human decisions will appear here. An unevaluated request is never presented as approved.</p>{workspace.role !== "auditor" && <Link className="button button--primary" href={`${back}/new`}>Submit first request</Link>}</section> : <div className="management-grid">{decisions.map((item) => <article className="management-card" key={item.id}><div className="management-card-heading"><h2>{item.agentName}</h2><span className="agent-status">{item.status.replaceAll("_", " ")}</span></div><p>{item.amountMinor} {item.currency} minor units · {item.actionCategory}</p><p>{item.purpose}</p><p className="management-id">Submitted {new Date(item.createdAt).toLocaleString()}</p><Link className="text-link" href={`${back}/${item.id}`}>Open decision details →</Link></article>)}</div>)}
    {mode === "new" && (workspace.role === "auditor" ? <section className="management-state"><h2>Read-only access</h2><p>Auditors can inspect decision records but cannot submit requests.</p></section> : <form className="management-form" onSubmit={(event) => void submitRequest(event)}>
      {agents.length === 0 ? <section className="management-state"><h2>No active agent</h2><p>Register and activate an agent before attaching a financial request.</p></section> : <>
        <label className="field"><span>Registered agent</span><select required value={agentId} onChange={(event) => setAgentId(event.target.value)}>{agents.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="field"><span>Amount in minor units</span><input inputMode="numeric" pattern="[0-9]+" required value={amountMinor} onChange={(event) => setAmountMinor(event.target.value)} /><small>Enter an exact positive integer. No currency conversion or payment is performed.</small></label>
        <div className="decision-form-row"><label className="field"><span>Currency code</span><input autoCapitalize="characters" maxLength={3} pattern="[A-Z]{3}" required value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
          <label className="field"><span>Action category</span><select value={category} onChange={(event) => setCategory(event.target.value)}>{["transfer", "purchase", "investment", "withdrawal", "other"].map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <label className="field"><span>Purpose or justification</span><textarea maxLength={2000} required rows={4} value={purpose} onChange={(event) => setPurpose(event.target.value)} /></label>
        <label className="field"><span>Bounded metadata (JSON object)</span><textarea maxLength={4096} rows={3} value={metadata} onChange={(event) => setMetadata(event.target.value)} /><small>Small flat fields only. Do not include secrets, private prompts, or credentials.</small></label>
        <div className="decision-form-row"><label className="field"><span>Private evidence reference key (optional)</span><input maxLength={200} value={evidenceKey} onChange={(event) => setEvidenceKey(event.target.value)} /><small>Opaque reference only; URLs and file uploads are not accepted.</small></label><label className="field"><span>Reference label</span><input maxLength={120} value={evidenceLabel} onChange={(event) => setEvidenceLabel(event.target.value)} /></label></div>
        <div className="management-actions"><button className="button button--primary" disabled={busy || !agentId}>{busy ? "Submitting…" : "Submit request"}</button><Link className="button button--outline" href={back}>Cancel</Link></div>
      </>}
    </form>)}
    {mode === "simulate" && <>
      <section className="management-card"><h2>Hypothetical evaluation only</h2><p>Current Policy Simulation evaluates hypothetical inputs against the currently active workspace policy. It is not historical replay, does not create a decision, and does not authorize or execute spending.</p></section>
      <form className="management-form" onSubmit={(event) => void runSimulation(event)}>
        {agents.length === 0 ? <section className="management-state"><h2>No active agent</h2><p>An active registered agent is required as the request context for simulation.</p></section> : <>
          <label className="field"><span>Registered agent context</span><select required value={agentId} onChange={(event) => setAgentId(event.target.value)}>{agents.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="field"><span>Hypothetical amount in minor units</span><input inputMode="numeric" pattern="[0-9]+" required value={amountMinor} onChange={(event) => setAmountMinor(event.target.value)} /><small>Exact positive integer. No currency conversion or payment is performed.</small></label>
          <div className="decision-form-row"><label className="field"><span>Currency code</span><input autoCapitalize="characters" maxLength={3} pattern="[A-Z]{3}" required value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
            <label className="field"><span>Action category</span><select value={category} onChange={(event) => setCategory(event.target.value)}>{["transfer", "purchase", "investment", "withdrawal", "other"].map((item) => <option key={item}>{item}</option>)}</select></label></div>
          <div className="management-actions"><button className="button button--primary" disabled={busy || !agentId}>{busy ? "Simulating…" : "Run current policy simulation"}</button><Link className="button button--outline" href={back}>Cancel</Link></div>
        </>}
      </form>
      {simulation && <section className="management-card" aria-live="polite"><h2>Simulation result</h2><p><strong>{simulation.status.replaceAll("_", " ")}</strong> · hypothetical and non-binding</p><p>{simulation.explanation}</p><p>Policy: {simulation.policy ? `${simulation.policy.name} · version ${simulation.policy.version} · ${simulation.policy.versionId}` : "No active policy"}</p><p>Evaluator: {simulation.evaluatorVersion}</p>{simulation.outcome && <><p>Outcome: <strong>{simulation.outcome.replaceAll("_", " ")}</strong></p><p>Reason codes: {simulation.reasonCodes.join(", ") || "None"}</p><pre className="decision-json">{JSON.stringify(simulation.limitComparisons, null, 2)}</pre></>}</section>}
    </>}
    {mode === "detail" && decision && <>
      {commitment?.outbox.state === "confirmed" && <button className="button button--outline" disabled={busy} onClick={() => void exportProof()}>Export independent proof bundle</button>}
      <section className="management-card decision-detail"><div className="management-card-heading"><h2>{decision.agentName}</h2><span className="agent-status">{decision.status.replaceAll("_", " ")}</span></div>
        <dl className="management-summary"><div><dt>Request ID</dt><dd>{decision.id}</dd></div><div><dt>Amount</dt><dd>{decision.amountMinor} {decision.currency} minor units</dd></div><div><dt>Action</dt><dd>{decision.actionCategory}</dd></div><div><dt>Submission source</dt><dd>{decision.submissionSource === "agent" ? `Authenticated agent · ${decision.submittedByAgentId}` : `Human workspace member · ${decision.submittedByUserId}`}</dd></div><div><dt>Submitted at</dt><dd>{new Date(decision.createdAt).toLocaleString()}</dd></div></dl>
        <h3>Purpose</h3><p>{decision.purpose}</p><h3>Private metadata</h3><pre className="decision-json">{JSON.stringify(decision.metadata, null, 2)}</pre>
        {decision.evidence.length > 0 && <><h3>Evidence references</h3><ul className="decision-event-list">{decision.evidence.map((item) => <li key={item.id}><strong>{item.label}</strong><span>{item.kind} · {item.referenceKey}</span></li>)}</ul></>}
      </section>
      <div className="management-grid"><section className="management-card"><h2>Policy evaluation</h2>{decision.policyOutcome ? <><p>Outcome: <strong>{decision.policyOutcome.replaceAll("_", " ")}</strong></p><p>Policy: {decision.policyName ?? "Workspace policy"} · version {decision.policyVersion} ({decision.policyVersionId})</p><p>Evaluated {decision.evaluatedAt ? new Date(decision.evaluatedAt).toLocaleString() : "—"} · {decision.evaluatorVersion}</p><p>Reason codes: {decision.reasonCodes.join(", ")}</p><pre className="decision-json">{JSON.stringify(decision.limitComparisons, null, 2)}</pre></> : <p>This request has not been evaluated. It is not approved.</p>}
        {decision.status === "submitted" && workspace.role !== "auditor" && <button className="button button--primary" disabled={busy} onClick={() => void run(`${base}/decisions/${decision.id}/evaluate`, "POST")}>{busy ? "Evaluating…" : "Evaluate against active policy"}</button>}
      </section>
      <section className="management-card"><h2>Human authorization</h2>{decision.status === "human_review_required" && workspace.role === "operator" ? <form className="management-form" onSubmit={(event) => { event.preventDefault(); void run(`${base}/decisions/${decision.id}/authorization`, "POST", { decision: "approve", reason: reviewReason }); }}><label className="field"><span>Decision reason</span><textarea maxLength={1000} required rows={3} value={reviewReason} onChange={(event) => setReviewReason(event.target.value)} /></label><div className="management-actions"><button className="button button--primary" disabled={busy}>Approve request</button><button className="button button--outline" type="button" disabled={busy || !reviewReason.trim()} onClick={() => void run(`${base}/decisions/${decision.id}/authorization`, "POST", { decision: "reject", reason: reviewReason })}>Reject request</button></div></form> : decision.humanDecision ? <><p>{decision.humanDecision === "approve" ? "Approved" : "Rejected"} by {decision.humanAuthorizedBy}</p><p>{decision.humanReason}</p><p>{decision.humanAuthorizedAt ? new Date(decision.humanAuthorizedAt).toLocaleString() : ""}</p></> : <p>No human authorization has been recorded.</p>}</section></div>
            <section className="management-card" aria-live="polite"><h2>Historical replay</h2>{replay ? <><p>Replay result: <strong>{replay.status.replaceAll("_", " ")}</strong>{replay.deterministic ? " · deterministic" : " · deterministic reconstruction unavailable"}</p><p>{replay.explanation}</p><p>Recorded policy version: {replay.policyVersion === null ? "unavailable" : replay.policyVersion} · evaluator: {replay.evaluatorVersion ?? "unavailable"}</p><p>Evidence references: {replay.evidence.count} · {replay.evidence.complete ? "complete" : "incomplete"}. History events: {replay.history.eventCount} · {replay.history.complete ? "complete" : [...replay.history.missingTypes.map((type) => "missing " + type), ...replay.history.inconsistentTypes.map((type) => "inconsistent " + type)].join(", ")}</p>{replay.reconstructed && <><p>Recorded outcome: {replay.recorded.policyOutcome?.replaceAll("_", " ") ?? "unavailable"} · reconstructed outcome: {replay.reconstructed.outcome.replaceAll("_", " ")}</p><p>Recorded reason codes: {replay.recorded.reasonCodes.join(", ")}</p><p>Reconstructed reason codes: {replay.reconstructed.reasonCodes.join(", ")}</p></>}<p className="management-id">This is a read-only reconstruction of the recorded decision. It does not authorize, execute, or anchor a financial action.</p></> : <p>Historical replay is unavailable.</p>}</section><section className="management-card"><h2>Cryptographic commitment and anchor queue</h2>{commitment ? <><p>Protocol: {commitment.protocolVersion} · {commitment.canonicalization} · {commitment.hashAlgorithm}</p><p>Commitment: <code>{commitment.commitment}</code></p><p>Local record consistency: <strong>{commitment.integrityVerified ? "verified" : "failed"}</strong></p><p>Network: <strong>Stellar Testnet</strong> · expected contract: <code>{commitment.outbox.expectedContractId ?? "configuration required"}</code></p><p>Outbox state: <strong>{commitment.outbox.state === "confirmed" ? "Confirmed on Stellar Testnet" : commitment.outbox.state.replaceAll("_", " ")}</strong> · attempts {commitment.outbox.attemptCount}</p>{commitment.outbox.externalTransactionId && <p>Transaction hash: <code>{commitment.outbox.externalTransactionId}</code></p>}{commitment.outbox.verifiedContractId && <p>Verified contract: <code>{commitment.outbox.verifiedContractId}</code></p>}{commitment.outbox.lastVerificationResult && <p>Verification: {commitment.outbox.lastVerificationResult}</p>}{commitment.outbox.lastError && <p role="alert">Latest operational error: {commitment.outbox.lastError}</p>}{commitment.outbox.reconciliationRequired && <p>External outcome is uncertain and requires reconciliation before any retry.</p>}{commitment.outbox.state === "queued" && workspace.role !== "auditor" && <><p>This submits the existing synthetic commitment to Stellar Testnet. It does not execute a payment or create another decision.</p><button className="button button--primary" disabled={busy} onClick={() => void run(`${base}/outbox/process`, "POST", undefined, { "x-axiom-worker-id": "web-ui-anchor" })}>{busy ? "Submitting Testnet anchor…" : "Submit queued synthetic anchor to Stellar Testnet"}</button></>}<p className="management-id">Only a successful Testnet transaction with the expected contract event can become confirmed. Private salts and snapshots remain inaccessible here.</p></> : decision.status === "policy_allowed" || decision.status === "authorized" ? <>{workspace.role === "auditor" ? <p>No commitment has been prepared for this decision.</p> : <><p>Eligible decisions can be snapshotted into a salted, domain-separated commitment and a durable outbox job.</p><button className="button button--outline" disabled={busy} onClick={() => void run(`${base}/decisions/${decision.id}/commitment`, "POST", undefined, { "idempotency-key": crypto.randomUUID() })}>Prepare commitment</button></>}</> : <p>Commitments are available only after policy approval or human authorization. This decision is not eligible.</p>}</section>
        {commitment && workspace.role === "admin" && commitment.decisionId === ONE_TIME_RECOVERY_UI.decisionId && commitment.outbox.id === ONE_TIME_RECOVERY_UI.outboxId && commitment.outbox.state === "failed" && commitment.outbox.attemptCount === 3 && commitment.outbox.externalTransactionId === ONE_TIME_RECOVERY_UI.externalTransactionId && <section className="management-card" aria-labelledby="second-recovery-title"><h2 id="second-recovery-title">Second bounded failed anchor recovery</h2><p>This control is restricted to the approved failed synthetic anchor. The server performs a fresh unsigned Testnet preflight and authoritative reconciliation before changing the existing outbox to queued. It does not submit a transaction.</p><dl className="management-summary"><div><dt>Decision ID</dt><dd>{ONE_TIME_RECOVERY_UI.decisionId}</dd></div><div><dt>Outbox ID</dt><dd>{ONE_TIME_RECOVERY_UI.outboxId}</dd></div><div><dt>Original transaction hash</dt><dd>{ONE_TIME_RECOVERY_UI.externalTransactionId}</dd></div><div><dt>Current state</dt><dd>failed · attempt {commitment.outbox.attemptCount}</dd></div></dl><label className="recovery-confirmation"><input type="checkbox" checked={recoveryConfirmed} disabled={busy} onChange={(event) => setRecoveryConfirmed(event.target.checked)} /><span>I explicitly confirm this exact outbox may be authorized for second bounded recovery after server-side preflight and reconciliation.</span></label><button className="button button--primary" disabled={busy || !recoveryConfirmed} onClick={() => void authorizeOneTimeRecovery()}>{busy ? "Checking recovery prerequisites…" : "Authorize second recovery generation for this failed outbox"}</button></section>}
        {recoveryResult && <section className="management-card" aria-live="polite"><h2>Recovery server result</h2><p>Server returned state: <strong>{recoveryResult.state}</strong>. This control does not submit a Stellar transaction.</p><p className="management-id">Outbox {recoveryResult.id} · attempt count {recoveryResult.attemptCount}</p></section>}
        <section className="management-card"><h2>Append-only history</h2>{decision.events.length === 0 ? <p>No history events.</p> : <ol className="decision-event-list">{decision.events.map((item) => <li key={item.id}><strong>{item.type.replaceAll(".", " ")}</strong><span>{item.actorUserId ? `Human ${item.actorUserId}` : item.actorAgentId ? `Agent ${item.actorAgentId}` : "Unknown actor"} · {new Date(item.occurredAt).toLocaleString()}</span>{item.reason && <p>{item.reason}</p>}<pre className="decision-json">{JSON.stringify(item.details, null, 2)}</pre></li>)}</ol>}<p className="management-id">Database history is append-only at the application role boundary; it is not cryptographically anchored.</p></section>
    </>}
    {mode === "policy" && (workspace.role !== "admin" ? <section className="management-state"><h2>Administrator access required</h2><p>Only workspace Admins can create or activate policy versions. Other members can view the current version.</p>{policy && <PolicyReadOnly policy={policy} />}</section> : <>
      {policy && <section className="management-card"><h2>Current version {policy.version} {policy.isActive ? "· active" : "· inactive"}</h2><p>{policy.name} · {policy.versionId}</p><p>Maximum {policy.criteria.maxAmountMinor} minor units. Review threshold: {policy.criteria.reviewThresholdMinor ?? "none"}.</p><p>Allowed currencies: {policy.criteria.allowedCurrencies.join(", ")}. Categories: {policy.criteria.allowedCategories.join(", ")}.</p><div className="management-actions"><button className="button button--outline" disabled={busy} onClick={() => void run(`${base}/policy`, "PATCH", { active: !policy.isActive })}>{policy.isActive ? "Deactivate policy" : "Reactivate current version"}</button></div></section>}
      <form className="management-form" onSubmit={(event) => void savePolicy(event)}><h2>{policy ? "Create a new immutable policy version" : "Create workspace spending policy"}</h2>
        <label className="field"><span>Policy name</span><input maxLength={120} required value={policyName} onChange={(event) => setPolicyName(event.target.value)} /></label>
        <label className="field"><span>Maximum request amount (minor units)</span><input inputMode="numeric" pattern="[0-9]+" required value={maxAmountMinor} onChange={(event) => setMaxAmountMinor(event.target.value)} /></label>
        <label className="field"><span>Human review threshold (optional, minor units)</span><input inputMode="numeric" pattern="[0-9]+" value={reviewThresholdMinor} onChange={(event) => setReviewThresholdMinor(event.target.value)} /><small>Requests at or above this threshold require an Operator decision.</small></label>
        <label className="field"><span>Allowed 3-letter currency codes</span><input required value={allowedCurrencies} onChange={(event) => setAllowedCurrencies(event.target.value.toUpperCase())} /></label>
        <label className="field"><span>Allowed action categories</span><input required value={allowedCategories} onChange={(event) => setAllowedCategories(event.target.value)} /><small>transfer, purchase, investment, withdrawal, other</small></label>
        <div className="management-actions"><button className="button button--primary" disabled={busy}>{busy ? "Saving…" : policy ? "Save new version" : "Create policy"}</button></div>
      </form>
    </>)}
  </>;
}

function PolicyReadOnly({ policy }: { policy: Policy }) {
  return <div className="management-card"><h3>{policy.name} · version {policy.version} {policy.isActive ? "(active)" : "(inactive)"}</h3><p>Maximum {policy.criteria.maxAmountMinor} minor units; review threshold {policy.criteria.reviewThresholdMinor ?? "none"}.</p><p>Allowed: {policy.criteria.allowedCurrencies.join(", ")} · {policy.criteria.allowedCategories.join(", ")}.</p></div>;
}
