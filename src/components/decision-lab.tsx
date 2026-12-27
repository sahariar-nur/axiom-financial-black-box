"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { examples, inspectEvidence, originalPurpose, policy, proposal, runLab } from "../shared/lab";
import type { ActionCategory } from "../shared/policy";
import { validBundle } from "../shared/public-vector";
import { anchor, gateContract, gateFlows } from "../shared/testnet-evidence";
import type { PublicDemo } from "../server/demo/public-demo";
import "./decision-lab.css";

const source = "https://github.com/sahariar-nur/axiom-financial-black-box";
const explorer = "https://stellar.expert/explorer/testnet/";
const sections = ["Decision Lab", "Decision Autopsy", "Break the Proof", "Stellar Inspector"];
const titles = ["Test a financial decision.", "Trace the decision.", "Change one fact.", "Inspect the anchor."];
const summaries = [
  "Choose a scenario or edit the proposal. The same policy engine used in the workspace evaluates every change.",
  "Inspect each stage and see where this simulation stops. No one has approved or signed it.",
  "Edit a public test record and watch its cryptographic fingerprint change. This example is unanchored.",
  "Check a historical Testnet event independently. It belongs to a different record from the lab and proof experiment.",
];
const verdicts = {
  policy_allowed: ["Allowed", "Within policy. No human approval required.", "green"],
  policy_denied: ["Denied", "A policy rule failed. Human review cannot override it.", "red"],
  human_review_required: ["Review required", "An authenticated Operator must decide. No approval has been given.", "amber"],
} as const;

function Field({ title, children }: { title: string; children: ReactNode }) {
  return <div className="ax-field"><span>{title}</span><div>{children}</div></div>;
}

function Rule({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <li><span className={ok ? "ax-good" : "ax-bad"} aria-label={ok ? "Pass" : "Fail"} role="img">{ok ? "✓" : "×"}</span>{children}</li>;
}

type Result = ReturnType<typeof runLab>;

function Verdict({ result }: { result: Result }) {
  if (!result?.outcome) return <div className="ax-card" role="status"><h2>Check the amount</h2><p>Enter 0.01 to 10000 with up to two decimal places. No decision has been made.</p></div>;
  const [name, detail, color] = verdicts[result.outcome];
  const rules = result.limitComparisons;
  const usage = Number(result.request.amountMinor) / Number(policy.criteria.maxAmountMinor) * 100;
  return <article className={"ax-card ax-verdict ax-" + color}>
    <div className="ax-line"><span className="ax-label">Policy result</span><span className="ax-stamp">Procurement · v{policy.version}</span></div>
    <div className="ax-reading">
      <div className="ax-gauge">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" />
          <circle cx="50" cy="50" r="44" pathLength="100" strokeDasharray={Math.min(usage, 100) + " 100"} transform="rotate(-90 50 50)" /></svg>
        <b>{usage < 0.1 ? "<0.1" : Number(usage.toFixed(1))}%</b><small>of limit</small>
      </div>
      <div role="status"><h2>{name}</h2><p>{detail}</p></div>
    </div>
    <ul className="ax-rules">
      <Rule ok={!!rules.actionCategoryAllowed}>Action must be a purchase</Rule>
      <Rule ok={!!rules.currencyAllowed}>Currency must be USD</Rule>
      <Rule ok={!!rules.withinMaximum}>Maximum of 5,000.00 USD</Rule>
      <li><span aria-hidden="true">↗</span>Review from 3,000.00 USD if all rules pass</li>
    </ul>
    <div className="ax-foot">Ephemeral · No stored evidence or payment</div>
  </article>;
}

function Autopsy({ result }: { result: Result }) {
  if (!result?.outcome) return <p role="status">Return to Decision Lab and enter a valid proposal.</p>;
  const { amountMinor, currency, actionCategory } = result.request;
  const stages = [
    ["Agent request", "Synthetic", proposal.purpose + " · " + amountMinor + " minor units · " + currency + " · " + actionCategory],
    ["Policy version", "Local", policy.name + " v" + policy.version + " · " + result.evaluatorVersion],
    ["Policy evaluation", verdicts[result.outcome][0], result.reasonCodes.join(" · ")],
    ["Human authorization", result.outcome === "human_review_required" ? "Required" : "Not requested", verdicts[result.outcome][1]],
    ["Evidence snapshot", "Not persisted", "QUOTE-042 is a synthetic reference. This exercise creates no database record."],
    ["Canonical commitment", "Not created", "A protected record would be canonicalized and salted. Break the Proof uses a separate public vector."],
    ["Durable outbox", "Not queued", "Only a persisted commitment can enter the worker queue. Unknown broadcasts require reconciliation."],
    ["Stellar anchor", "Unanchored", "No Testnet transaction was submitted for this proposal."],
    ["Independent verification", "Unavailable", "There is no exported decision or chain event for this simulation."],
  ];
  return <article className="ax-card ax-stages"><h2>Proposal lifecycle</h2><p>Expand each step for its evidence.</p>
    {stages.map(([label, state, explanation], i) => <details key={label} open={i === 2}>
      <summary><small>0{i + 1}</small>{label}<span>{state}</span></summary><p>{explanation}</p>
    </details>)}
  </article>;
}

function BreakProof() {
  const [purpose, setPurpose] = useState(originalPurpose);
  const [check, setCheck] = useState<{ input: string; result?: Awaited<ReturnType<typeof inspectEvidence>>; error?: string }>();
  useEffect(() => {
    let current = true;
    inspectEvidence(purpose).then(result => { if (current) setCheck({ input: purpose, result }); },
      error => { if (current) setCheck({ input: purpose, error: error instanceof Error ? error.message : "Verification unavailable." }); });
    return () => { current = false; };
  }, [purpose]);
  const checked = check?.input === purpose ? check : null;
  const result = checked?.result;
  return <div className="ax-grid">
    <article className="ax-card"><span className="ax-label">Public test vector · v1</span>
      <h2>Evidence editor</h2><p>Original purpose: café · 2.50 USD · Purchase</p>
      <label>Request purpose<input value={purpose} maxLength={48} onChange={e => setPurpose(e.target.value)} /></label>
      <div className="ax-tools"><button onClick={() => setPurpose("cafe")}>Remove accent</button>
        <button onClick={() => setPurpose(originalPurpose)}>Restore original</button></div>
      <details><summary>Original synthetic record</summary><pre>{JSON.stringify(JSON.parse(validBundle().canonicalRecord), null, 2)}</pre></details>
      <details><summary>Canonical bytes and public salt</summary><p>RFC 8785 · UTF-8 · Salt (base64url)</p>
        <code>{validBundle().saltBase64Url}</code><pre>{result?.canonical ?? "No valid input"}</pre></details>
    </article>
    <article className="ax-card">
      <span className="ax-label">SHA-256 · In your browser</span>
      <h2 role="status" className={!result ? "" : result.matches ? "ax-good" : "ax-bad"}>
        {!checked ? "Checking…" : checked.error ? "Cannot verify" : result?.matches ? "Commitment matches" : "Mismatch detected"}</h2>
      {checked?.error && <p role="alert">{checked.error}</p>}
      <Field title="Original commitment"><code>{validBundle().commitment}</code></Field>
      <Field title="Recomputed commitment"><code>{result?.actual ?? "Unavailable"}</code></Field>
      <p>The same domain, salt and canonical record produce the same digest. A match checks integrity against this reference. It cannot prove that the purchase happened.</p>
    </article>
  </div>;
}

function Inspector() {
  return <div className="ax-grid">
    <article className="ax-card"><span className="ax-label">Stellar Testnet · Historical</span>
      <h2 className="ax-good">Anchor event verified</h2>
      <p>RPC check on 27 Dec 2026 · SUCCESS · Ledger {anchor.ledger.toLocaleString("en-US")}</p>
      <Field title="Contract ID"><a href={explorer + "contract/" + anchor.contractId}>{anchor.contractId} ↗</a></Field>
      <Field title="Transaction hash"><a href={explorer + "tx/" + anchor.transactionHash}>{anchor.transactionHash} ↗</a></Field>
      <Field title={"Event · AXIOM / anchor / " + anchor.protocol}><code>{anchor.commitment}</code></Field>
      <p>Anyone can submit a commitment. Inclusion alone cannot establish authorship or factual truth.</p>
      <Field title="Recheck from a local clone"><code>npm run proof:verify-chain -- --public</code></Field>
    </article>
    <article className="ax-card"><span className="ax-label">Independent contract</span><h2>Human approval gate</h2>
      <p>Historical Testnet flows with distinct signing roles. These events do not authorize workspace proposals.</p>
      <Field title="Contract ID"><a href={explorer + "contract/" + gateContract}>{gateContract} ↗</a></Field>
      {gateFlows.map(flow => <details key={flow.requestId}><summary>Submit → Review → {flow.events[2][0]}</summary>
        <Field title="Request ID"><code>{flow.requestId}</code></Field><Field title="Commitment"><code>{flow.commitment}</code></Field>
        {flow.events.map(([status, ledger, hash]) => <Field key={hash} title={status + " · Ledger " + ledger}>
          <a href={explorer + "tx/" + hash}>{hash} ↗</a></Field>)}</details>)}
      <Field title="Recheck both transition sequences"><code>npm run proof:verify-chain -- --gate</code></Field>
      <p>Checks require retained Testnet RPC history. This view makes no live network claim.</p>
    </article>
  </div>;
}

function RecordedExample() {
  return <article className="ax-card">
    <span className="ax-label">Separate example · Recorded test run</span>
    <h2>Operator approval</h2>
    <p>A scoped agent submitted a synthetic 3,800.00 USD purchase to a disposable PostgreSQL workspace. The verifier supplied test identities for the human roles.</p>
    <Field title="Procurement v1 · History (UTC)">
      2026-12-27 · 05:05:58.486 · Request submitted<br/>
      2026-12-27 · 05:05:58.806 · Review required<br/>
      2026-12-27 · 05:05:58.859 · Test Operator approved
    </Field>
    <Field title="Verified snapshot · RFC 8785 + salted SHA-256">
      <code>30c1f0846f51cdbe4bfe22a0e2b3f9be692c05f5f1be98ee16f05a70303186ff</code>
    </Field>
    <p>The independent verifier matched the private snapshot during the test. The outbox was queued when the test ended. No transaction was broadcast.</p>
    <details><summary>Reproduce this workflow</summary><p>Run <code>npm run db:verify-postgres</code> in an isolated PostgreSQL 18 cluster. Fresh IDs, timestamps and salt produce a different commitment each time.</p></details>
  </article>;
}

function RecordedLedger() {
  const [data, setData] = useState<PublicDemo | null>();
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/demo", { cache: "no-store", signal: abort.signal })
      .then(response => response.ok ? response.json() : null)
      .then(setData).catch(() => { if (!abort.signal.aborted) setData(null); });
    return () => abort.abort();
  }, []);
  if (!data) return <p role="status">{data === undefined ? "Loading recorded decisions…" : "No configured synthetic ledger is available. The local simulation still works."}</p>;
  return <article className="ax-card">
    <span className="ax-label">Separate records · Read only</span><h2>{data.workspace.name}</h2>
    {data.agents.map(agent => <p key={agent.name}>{agent.name} · {agent.status} · {agent.description}</p>)}
    {data.policy && <p>Current policy: {data.policy.name} v{data.policy.version} · Maximum {data.policy.criteria.maxAmountMinor} minor units · Review from {data.policy.criteria.reviewThresholdMinor ?? "disabled"} · {data.policy.criteria.allowedCurrencies.join(", ")}</p>}
    <p>{data.anchors.confirmed} confirmed · {data.anchors.pending} queued, pending or submitted</p>
    {data.decisions.map(row => {
      const proof = data.proofs.find(p => p.decisionId === row.id);
      return <details key={row.id}><summary>{row.agentName} · {row.status.replaceAll("_", " ")}</summary>
        <p>{row.purpose} · {row.amountMinor} minor units · {row.currency} · {row.actionCategory}</p>
        <p>Outcome: {row.policyOutcome ?? "unevaluated"} · {row.reasonCodes.join(", ")}</p>
        {row.history.map((item, i) => <p key={i}>{item.type} · {item.occurredAt}</p>)}
        {row.evidence.map(item => <p key={item.referenceKey}>{item.label} · {item.referenceKey}</p>)}
        <Field title="Snapshot integrity">{proof?.status ?? "unavailable"}</Field>
        <Field title="Commitment"><code>{proof?.commitment ?? "Unavailable"}</code></Field>
        <Field title="Outbox">{proof?.outbox?.state ?? "No job"}</Field>
        <Field title="Verified anchor">{proof?.outbox?.state === "confirmed" && proof.outbox.verifiedAt ? proof.outbox.transactionId : "No confirmed event"}</Field>
      </details>;
    })}
  </article>;
}

export function DecisionLab({ revision, home }: { revision?: string; home?: ReactNode }) {
  const [step, setStep] = useState(0);
  const [amount, setAmount] = useState(examples[0].amount);
  const [currency, setCurrency] = useState("USD");
  const [action, setAction] = useState<ActionCategory>("purchase");
  const heading = useRef<HTMLHeadingElement>(null);
  const result = runLab(amount, currency, action);
  function next() {
    setStep((step + 1) % sections.length);
    heading.current?.focus();
  }
  return <main className="ax-lab">
    <header><div className="ax-wrap ax-line">
      <div className="ax-brand"><svg viewBox="0 0 48 44" width="32" aria-hidden="true">
        <path d="M0 42 24 0l24 42H37L24 19 11 42Z" fill="currentColor"/><path d="m17 42 7-12 7 12Z" fill="#008064"/></svg>AXIOM</div>
      <div className="ax-line"><span className="ax-safe">Synthetic · No payments</span><a href={source}>Source ↗</a></div>
    </div></header>
    <div className="ax-wrap">
      <nav aria-label="Verification journey">{sections.map((label, i) =>
        <button key={label} aria-pressed={i === step} onClick={() => setStep(i)}><small>0{i + 1}</small>{label}</button>)}</nav>
      <div className="ax-title"><h1 ref={heading} tabIndex={-1}>{titles[step]}</h1><p>{summaries[step]}</p></div>
      <div key={step} className="ax-enter">
        {step === 0 && <div className="ax-grid">
          <article className="ax-card">
            <div className="ax-line"><span className="ax-label">Agent proposal</span><span className="ax-stamp">Synthetic agent · 01</span></div>
            <h2>{proposal.purpose}</h2>
            <div className="ax-options" role="group" aria-label="Scenarios">
              {examples.map(({ name, amount: value }) => <button key={name} aria-pressed={value === amount && currency === "USD" && action === "purchase"}
                onClick={() => { setAmount(value); setAction("purchase"); setCurrency("USD"); }}>{name}</button>)}
            </div>
            <div className="ax-inputs">
              <label>Amount<input inputMode="decimal" maxLength={8} value={amount} aria-invalid={!result} onChange={e => setAmount(e.target.value)}/></label>
              <label>Currency<select value={currency} onChange={e => setCurrency(e.target.value)}><option>USD</option><option>EUR</option></select></label>
              <label>Action<select value={action} onChange={e => setAction(e.target.value as ActionCategory)}><option value="purchase">Purchase</option><option value="transfer">Transfer</option></select></label>
            </div>
            <div className="ax-foot">QUOTE-042 · Synthetic reference · No AI model connected</div>
            <details><summary>Inspect agent request</summary><pre>{result ? JSON.stringify({ ...proposal, amountMinor: result.request.amountMinor, currency, actionCategory: action }, null, 2) : "Invalid proposal"}</pre></details>
          </article>
          <Verdict result={result}/>
        </div>}
        {step === 1 && <div className="ax-grid"><Autopsy result={result}/><div className="ax-stack"><RecordedExample/>{!revision && <RecordedLedger/>}</div></div>}
        {step === 2 && <BreakProof/>}
        {step === 3 && <Inspector/>}
      </div>
      <div className="ax-line ax-bottom">
        <span>0{step + 1} / 04 · {step === 0 ? "Changes stay in this browser" : sections[step]}</span>
        <button className="ax-next" onClick={next}>{step === 3 ? "Back to Decision Lab" : sections[step + 1]} <span aria-hidden="true">→</span></button>
      </div>
      <footer className="ax-line"><span>AXIOM · Financial Black Box for AI</span>
        {revision ? <a href={source + "/commit/" + revision}>Source revision · {revision.slice(0, 10)} ↗</a> : home}
      </footer>
    </div>
  </main>;
}
