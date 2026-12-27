"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { examples, inspectEvidence, originalPurpose, policy, proposal, runLab, compareBytes, thresholdScale } from "../shared/lab";
import type { ActionCategory } from "../shared/policy";
import { validBundle } from "../shared/public-vector";
import { anchor, gateContract, gateFlows } from "../shared/testnet-evidence";
import type { PublicDemo } from "../server/demo/public-demo";
import type { StudioResponse } from "../shared/studio";
import { Frame, Mark } from "./frame";
import { LedgerBlock } from "./ledger-block";
import "./foundation.css";
import "./decision-lab.css";

const source = "https://github.com/sahariar-nur/axiom-financial-black-box";
const explorer = "https://stellar.expert/explorer/testnet/";
const pages = [
  ["overview", "Overview", "Governance overview", "Simulate an AI agent’s spending request. Policy decides what needs review."],
  ["lab", "Decision Lab", "Decision Lab", "Test a proposal against the active policy. Manual edits stay in this browser."],
  ["trace", "Decision Autopsy", "Decision Autopsy", "Compare your simulation with a separate recorded test."],
  ["proof", "Break the Proof", "Break the Proof", "Edit an unanchored sample to recompute its commitment locally."],
  ["stellar", "Stellar Inspector", "Stellar Inspector", "Historical Testnet transactions · No live RPC query."],
] as const;
type Page = typeof pages[number][0];
type Result = ReturnType<typeof runLab>;
type Valid = NonNullable<Result>;
const verdicts = {
  policy_allowed: ["Allowed", "All rules pass. No human approval required.", "good", "check"],
  policy_denied: ["Denied", "A policy rule failed. Human review cannot override it.", "bad", "close"],
  human_review_required: ["Review required", "An authenticated Operator must decide. No approval has been given.", "review", "clock"],
} as const;
const fixtures = [examples[0], examples[2], examples[1]];
const money = (minor: string | number) => (Number(minor) / 100).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const maximum = policy.criteria.maxAmountMinor;
const threshold = policy.criteria.reviewThresholdMinor;
const vector = validBundle();

function Status({ result }: {result: Result}) {
  if (!result?.outcome) return <strong className="bad">Invalid input</strong>;
  const [label,,tone,symbol] = verdicts[result.outcome];
  return <span className={"flag " + tone}><Mark name={symbol} size={15}/>{label}</span>;
}

function Threshold({ result }: {result: Valid}) {
  const { review, limit, point } = thresholdScale(result);
  const label = "Request " + money(result.request.amountMinor) + " " + result.request.currency
    + ". USD review from " + money(threshold) + ", maximum " + money(maximum) + ".";
  return <div className="scale">
    <svg width="100%" height="62" role="img" aria-label={label}>
      <defs><pattern id="ticks" width="6" height="36" patternUnits="userSpaceOnUse">
        <path stroke="white" strokeWidth="2" d="M0 0V36"/>
      </pattern></defs>
      <rect x="0" y="14" width="100%" height="32" fill="var(--red)"/>
      <rect x="0" y="14" width={limit+"%"} height="32" fill="var(--amber)"/>
      <rect x="0" y="14" width={review+"%"} height="32" fill="var(--green)"/>
      <rect y="14" width="100%" height="32" fill="url(#ticks)"/>
      {[review,limit].map(x=><line key={x} x1={x+"%"} x2={x+"%"} y1="7" y2="54" stroke="var(--ink)" strokeDasharray="2 2"/>)}
      <g className="pointer" style={{transform:"translateX("+point+"%)"}}>
        <line x1="0" x2="0" y1="6" y2="53" stroke="white" strokeWidth="6"/>
        <line x1="0" x2="0" y1="6" y2="53" stroke="var(--ink)" strokeWidth="2"/>
        <circle cx="0" cy="7" r="5" stroke="white" strokeWidth="2" fill="var(--ink)"/>
      </g>
    </svg>
    <div className="scale-key"><span>Below review<b>&lt; ${money(threshold)}</b></span>
      <span>Review from<b>${money(threshold)}</b></span><span>Maximum<b>${money(maximum)}</b></span></div>
    {result.request.currency !== "USD" && <p>USD limits only. No currency conversion is applied.</p>}
  </div>;
}

function Presets({choose, selected}: {choose: (value: string)=>void; selected: string}) {
  return <div className="presets">{fixtures.map(f=><button key={f.name} aria-pressed={selected===f.amount} onClick={()=>choose(f.amount)}>{f.name}</button>)}</div>;
}

function AnchorTile({open}: {open: ()=>void}) {
  return <section className="anchor-tile">
    <div className="line"><h2><Mark name="stellar" size={22}/>Stellar Testnet</h2><span className="small">Historical</span></div>
    <LedgerBlock/>
    <div className="anchor-meta"><span><Mark name="check" size={16}/>Anchor verified</span>
      <strong>Ledger {anchor.ledger.toLocaleString("en-US")}</strong></div>
    <button className="jump" onClick={open}>Inspect transaction <Mark name="arrow"/></button>
  </section>;
}

function PolicyDial({result}: {result: Result}) {
  const scale = result && thresholdScale(result, 1000000);
  const outcome = result?.outcome && verdicts[result.outcome];
  const usd = result?.request.currency === "USD";
  const angle = (value: number) => value * 2.16 - 108;
  return <div className={"dial " + (outcome ? outcome[2] : "")}>
    <svg viewBox="0 0 370 234" aria-hidden="true">
      <defs>
        <linearGradient id="bezel" x2=".3" y2="1">
          <stop stopColor="#faffff"/><stop offset=".45" stopColor="#9aafae"/><stop offset=".62" stopColor="#fbfffd"/><stop offset="1" stopColor="#d4e1df"/>
        </linearGradient>
      </defs>
      <g transform="translate(185 169)">
        <path d="M-152 49a160 160 0 1 1 304 0" stroke="url(#bezel)" strokeWidth="3" fill="none"/>
        {Array.from({length:101},(_,i)=>{
          const tone = !scale || !usd ? "var(--metal)" : i < scale.review ? "var(--green)" : i <= scale.limit ? "var(--amber)" : "var(--red)";
          return <path key={i} transform={"rotate("+angle(i)+")"} d={i%10===0?"M0-152v25":"M0-152v16"} stroke={tone} strokeWidth={i%10===0?3:2} strokeLinecap="round"/>;
        })}
        {scale && usd && <g className="needle" style={{transform:"rotate("+angle(scale.point)+"deg)"}}>
          <path d="M-6-164h12L0-117Z" stroke="white" strokeWidth="2" fill="var(--ink)"/>
          <circle cy="-160" r="6" fill="var(--ink)" stroke="white" strokeWidth="2"/>
        </g>}
      </g>
    </svg>
    <div className="reading" role="status">
      <span className="seal"><Mark name={outcome ? outcome[3] : "close"} size={28}/></span>
      <strong>{outcome ? outcome[0] : "Invalid amount"}</strong>
      <span>{!result ? "Use 0.01 to 10,000" : usd ? "$"+money(result.request.amountMinor)+" requested" : "EUR outside USD policy"}</span>
    </div>
  </div>;
}

function Overview({result, choose, selected, go, amount, edit, purpose, currency, action}: {
  result: Result; choose: (v: string)=>void; selected: string; go: (id: Page)=>void;
  amount: string; edit: (value:string)=>void; purpose:string; currency:string; action:string;
}) {
  const [editing,setEditing]=useState(false);
  return <div className="overview">
    <section className="console">
      <div className="instrument">
        <div className="line"><h2><Mark name="agent" size={21}/>Agent proposal</h2>
          <button className="edit-link" onClick={()=>go("lab")}>Edit proposal <Mark name="lab" size={16}/></button>
        </div>
        <p>{purpose} · {action}</p>
        <label className="entry">
          <span>{currency==="USD"?"$":"€"}</span>
          <input aria-label="Proposal amount" inputMode="decimal" autoComplete="off" maxLength={8} aria-invalid={!result}
            value={editing||!result?amount:money(result.request.amountMinor)}
            onFocus={e=>{setEditing(true);const input=e.currentTarget;requestAnimationFrame(()=>{if(document.activeElement===input)input.select();});}} onBlur={()=>setEditing(false)}
            onChange={e=>edit(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")e.currentTarget.blur();}}/>
          <b>{currency}</b>
        </label>
        <Presets {...{choose,selected}}/>
        <div className="range-head"><span>{policy.name} v{policy.version}</span><span>Review at ${money(threshold).split(".")[0]} · Max ${money(maximum).split(".")[0]}</span></div>
        <input type="range" aria-label="Adjust proposal amount" min="0.01" max="10000" step="0.01"
          aria-valuetext={result?money(result.request.amountMinor)+" "+currency:"Invalid amount"}
          value={result?amount:"0.01"} onChange={e=>edit(e.target.value)}/>
      </div>
      <div className="response">
        <PolicyDial result={result}/>
        <div className="decision">
          <span className="small">Human authorization</span>
          <p>{result?.outcome ? verdicts[result.outcome][1] : "Enter a positive amount with up to two decimal places."}</p>
          <button className="primary" onClick={()=>go("trace")} disabled={!result}>Trace decision <Mark name="arrow"/></button>
        </div>
      </div>
    </section>
    <div className="bench">
      <section className="pathway">
        <h2><Mark name="trace"/>Decision path</h2>
        <ol>
          <li><Mark name="agent"/><span>Proposal</span></li>
          <li><Mark name="lab"/><span>Policy</span></li>
          <li><Mark name="lock"/><span>{!result?"Waiting":result.outcome==="human_review_required"?"Operator":result.outcome==="policy_allowed"?"Allowed":"Denied"}</span></li>
        </ol>
        <button className="jump" onClick={()=>go("lab")}>Inspect rules <Mark name="arrow"/></button>
      </section>
      <section className="sample">
        <h2><Mark name="proof"/>Evidence integrity</h2>
        <p>Unanchored sample · SHA-256</p>
        <Fingerprint digest={vector.commitment}/>
        <button className="jump" onClick={()=>go("proof")}>Break the Proof <Mark name="arrow"/></button>
      </section>
      <AnchorTile open={()=>go("stellar")}/>
    </div>
  </div>;
}

function Field({ title, children }: { title: string; children: ReactNode }) {
  return <div className="datum"><span>{title}</span><div>{children}</div></div>;
}

function Rule({ ok, children }: { ok: boolean; children: ReactNode }) {
  return <li><span className={ok ? "good" : "bad"} aria-label={ok ? "Pass" : "Fail"} role="img">{ok ? "✓" : "×"}</span>{children}</li>;
}



function Autopsy({ result, draft }: { result: Result; draft?: StudioResponse }) {
  if (!result?.outcome) return <p role="status">Return to Decision Lab and enter a valid proposal.</p>;
  const { amountMinor, currency, actionCategory } = result.request;
  const stages = [
    ["Agent request", "Synthetic", (draft?.proposal.purpose ?? proposal.purpose) + " · " + amountMinor + " minor units · " + currency + " · " + actionCategory],
    ["Policy version", "Local", policy.name + " v" + policy.version + " · " + result.evaluatorVersion],
    ["Policy evaluation", verdicts[result.outcome][0], result.reasonCodes.join(" · ")],
    ["Human authorization", result.outcome === "human_review_required" ? "Required" : "Not requested", verdicts[result.outcome][1]],
    ["Evidence snapshot", "Not persisted", draft ? "Synthetic model draft. No evidence was persisted." : "QUOTE-042 is a synthetic reference. This exercise creates no database record."],
    ["Canonical commitment", "Not created", "A protected record would be canonicalized and salted. Break the Proof uses a separate public vector."],
    ["Durable outbox", "Not queued", "Only a persisted commitment can enter the worker queue. Unknown broadcasts require reconciliation."],
    ["Stellar anchor", "Unanchored", "No Testnet transaction was submitted for this proposal."],
    ["Independent verification", "Unavailable", "There is no exported decision or chain event for this simulation."],
  ];
  return <article className="panel stages">
    <div className="line"><h2>Proposal lifecycle</h2><span className="small">Current simulation</span></div>
    <div className="line amount"><strong>{money(amountMinor)} <small>{currency}</small></strong><Status result={result}/></div>
    <p>{verdicts[result.outcome][1]}</p>
    <p>No signed or persisted decision.</p>
    {stages.map(([label, state, explanation], i) => <details key={label} open={i === 2}>
      <summary><small>0{i + 1}</small>{label}<span>{state}</span></summary><p>{explanation}</p>
    </details>)}
  </article>;
}



function RecordedExample() {
  return <article className="panel">
    <span className="small">PostgreSQL · Separate recorded test</span>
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
  return <article className="panel">
    <span className="small">Separate records · Read only</span><h2>{data.workspace.name}</h2>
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



function Copy({value, label}: {value: string; label: string}) {
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(()=>()=>clearTimeout(timer.current), []);
  async function copy(){
    try { await navigator.clipboard.writeText(value); setNote("Copied"); }
    catch { setNote("Select text to copy"); }
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>setNote(""),2400);
  }
  return <button className="copy" onClick={copy} aria-label={"Copy "+label+(note?" · "+note:"")} title={"Copy "+label}>
    <Mark name={note==="Copied"?"check":"copy"} size={16}/><span role="status">{note}</span>
  </button>;
}

function Data({label, value, link}: {label: string; value: string; link?: string}) {
  return <div className="datum"><div className="line"><span className="small">{label}</span><Copy label={label} value={value}/></div>
    {link ? <a href={explorer+link+value} target="_blank" rel="noreferrer"><code>{value}</code> <Mark name="out" size={14}/></a> : <code>{value}</code>}
  </div>;
}

function Fingerprint({digest, reference=digest, index}: {digest:string;reference?:string;index?:number}){
  const bytes=compareBytes(reference,digest);
  return <div className="bytes" aria-hidden="true">{bytes.map((byte,i)=>
    <span data-selected={index===i} className={byte.changed?"different":""} key={i} title={"Byte "+(i+1)+" · "+byte.original+" → "+byte.value}>{byte.value}</span>)}</div>;
}

function BreakProof() {
  const [index, setIndex] = useState(0);
  const [purpose, setPurpose] = useState(originalPurpose);
  const [check, setCheck] = useState<{ input: string; result?: Awaited<ReturnType<typeof inspectEvidence>>; error?: string }>();
  useEffect(() => {
    let current = true;
    inspectEvidence(purpose).then(result => { if (current) setCheck({ input: purpose, result }); },
      () => { if (current) setCheck({ input: purpose, error: "Use 1–48 letters, numbers, spaces or simple punctuation. Web Crypto requires HTTPS or localhost." }); });
    return () => { current = false; };
  }, [purpose]);
  const checked = check?.input === purpose ? check : null;
  const result = checked?.result;
  const bytes = result && compareBytes(vector.commitment,result.actual);
  const changed = bytes?.filter(b=>b.changed).length;
  const byte = bytes?.[index];
  return <section className="panel evidence">
    <div className="editor">
      <div><h2>Evidence editor</h2><p>Original purpose <b>café</b> · 2.50 USD purchase</p></div>
      <label>Request purpose<input value={purpose} maxLength={48} onChange={e=>setPurpose(e.target.value)}/></label>
      <div className="actions"><button className="primary" onClick={()=>setPurpose("cafe")}>Remove accent</button>
        <button className="secondary" onClick={()=>setPurpose(originalPurpose)}><Mark name="reset" size={15}/>Restore original</button></div>
    </div>
    <div className={"comparison "+(!result?"":result.matches?"good":"bad")} role="status">
      <h2><Mark name={!result?"clock":result.matches?"proof":"close"}/>{!checked?"Checking…":checked.error?"Cannot verify":result?.matches?"Commitment matches":"Mismatch detected"}</h2>
      {result && <b>{changed} of 32 bytes differ</b>}
    </div>
    {checked?.error && <p role="alert">{checked.error}</p>}
    <div className="pair">
      <div><Data label="Original commitment" value={vector.commitment}/><Fingerprint index={index} digest={vector.commitment}/></div>
      <div><Data label="Recomputed commitment" value={result?.actual ?? "Unavailable"}/>
        {result && <Fingerprint index={index} digest={result.actual} reference={vector.commitment}/>}</div>
    </div>
    {byte && <div className="probe">
      <label>Inspect byte {index+1}
        <input type="range" min="1" max="32" value={index+1} aria-label="Inspect digest byte" onChange={e=>setIndex(Number(e.target.value)-1)}/>
      </label>
      <code>{byte.original} · {parseInt(byte.original,16).toString(2).padStart(8,"0")} → {byte.value} · {parseInt(byte.value,16).toString(2).padStart(8,"0")}</code>
      <strong className={byte.changed?"bad":"good"}>{byte.changed?"Changed":"Identical"}</strong>
    </div>}
    <p>Each cell represents one SHA-256 byte. Underlined bytes differ from the original. A match confirms integrity against this reference. It cannot establish that a purchase happened.</p>
    <details><summary>Original synthetic record</summary><pre>{JSON.stringify(JSON.parse(vector.canonicalRecord),null,2)}</pre></details>
    <details><summary>Canonical bytes and public salt</summary><Data label="Public salt · base64url" value={vector.saltBase64Url}/>
      <h3>RFC 8785 · UTF-8</h3><pre>{result?.canonical ?? "Unavailable"}</pre></details>
  </section>;
}

function Inspector(){
  return <div className="stack inspector">
    <section className="panel anchor-details">
      <div className="line"><h2><Mark name="stellar" size={24}/>Stellar Testnet</h2><span className="good flag"><Mark name="check"/>Anchor event verified</span></div>
      <div className="facts">{[["RPC check","27 Dec 2026"],["Transaction","SUCCESS"],["Ledger",anchor.ledger.toLocaleString("en-US")],["Anchor protocol","v"+anchor.protocol]].map(([key,val])=>
        <div key={key}><span className="small">{key}</span><strong>{val}</strong></div>)}</div>
      <Data label="Anchor contract ID" value={anchor.contractId} link="contract/"/>
      <Data label="Transaction hash" value={anchor.transactionHash} link="tx/"/>
      <Data label={"Event commitment · AXIOM / anchor / "+anchor.protocol} value={anchor.commitment}/>
      <p>This event records inclusion of a commitment. It does not establish authorship or verify the current simulation.</p>
      <Data label="Recheck anchor" value="npm run proof:verify-chain -- --public"/>
    </section>
    <section className="panel">
      <h2><Mark name="trace"/>Human approval gate</h2>
      <p>Independent contract · Historical signer transitions do not authorize workspace proposals.</p>
      <Data label="Approval contract ID" value={gateContract} link="contract/"/>
      {gateFlows.map(flow=><details key={flow.requestId}><summary>Submitted → Under review → {flow.events[2][0]}</summary>
        <Data label="Request ID" value={flow.requestId}/><Data label="Gate commitment" value={flow.commitment}/>
        <ol className="steps">{flow.events.map(([status,ledger,hash],i)=>
          <li key={hash}><b>{["Requester","Reviewer","Approver"][i]} · {status}</b>
            <Data label={"Transaction · Ledger "+ledger} value={hash} link="tx/"/></li>)}</ol>
      </details>)}
      <Data label="Recheck both sequences" value="npm run proof:verify-chain -- --gate"/>
      <p>These commands need retained Testnet RPC history. Unavailable history leaves the fresh check unverified.</p>
    </section>
  </div>;
}

function Evaluation({result}:{result:Result}) {
  if (!result?.outcome) return <section className="panel" role="alert"><h2>Check the amount</h2><p>Enter 0.01 to 10,000 with up to two decimal places. No result has been calculated.</p></section>;
  const rules=result.limitComparisons;
  return <section className="panel">
    <div className="line"><h2>Policy evaluation</h2><span className="mono">{policy.name} v{policy.version}</span></div>
    <div role="status"><div className="line amount"><strong>{money(result.request.amountMinor)} <small>{result.request.currency}</small></strong><Status result={result}/></div>
      <p>{verdicts[result.outcome][1]}</p></div>
    <Threshold result={result}/>
    <ul className="rules">
      <Rule ok={!!rules.actionCategoryAllowed}>Purchase only</Rule>
      <Rule ok={!!rules.currencyAllowed}>USD only</Rule>
      <Rule ok={!!rules.withinMaximum}>At or below ${money(maximum)}</Rule>
    </ul>
    <Field title="Reason codes"><code>{result.reasonCodes.join(" · ")}</code></Field>
    <p>Review starts at ${money(threshold)} if all rules pass. No request is stored.</p>
  </section>;
}

export function DecisionLab({revision, initial="overview", Studio}:{revision?:string;initial?:Page;Studio?:ComponentType<{onApply:(response:StudioResponse)=>void}>}) {
  const [page,setPage]=useState<Page>(initial);
  const [amount,setAmount]=useState(examples[0].amount);
  const [currency,setCurrency]=useState("USD");
  const [action,setAction]=useState<ActionCategory>("purchase");
  const [draft,setDraft]=useState<StudioResponse>();
  const purpose=draft?.proposal.purpose??proposal.purpose;
  const heading=useRef<HTMLHeadingElement>(null);
  const [,,title,summary]=pages.find(item=>item[0]===page)!;
  const result=runLab(amount,currency,action);
  const selected=currency==="USD"&&action==="purchase"&&result ? String(Number(result.request.amountMinor)/100) : "";
  function edit(value:string){setDraft(undefined);setAmount(value);}
  function apply(response:StudioResponse) {
    const {amountMinor,currency,actionCategory}=response.proposal;
    const digits=amountMinor.padStart(3,"0");
    setAmount(digits.slice(0,-2)+"."+digits.slice(-2));
    setCurrency(currency);
    setAction(actionCategory);
    setDraft(response);
    go("lab");
  }
  function choose(value:string){edit(value);setCurrency("USD");setAction("purchase");}
  useEffect(()=>{
    const update=()=>{
      if (location.hash==="#content") return;
      const target=pages.find(p=>p[0]===location.hash.slice(1));
      setPage(target?.[0]??({"#trust":"proof","#approach":"trace"} as Record<string,Page>)[location.hash]??initial);
    };
    if(location.hash) update();
    window.addEventListener("hashchange",update);
    return ()=>window.removeEventListener("hashchange",update);
  },[initial]);
  // Focus the committed view so keyboard users hear the new title.
  const previousPage = useRef(page);
  useLayoutEffect(() => {
    if (previousPage.current === page) return;
    previousPage.current = page;
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page]);
  function go(id: Page){ location.hash=id; }
  const navigation=<nav aria-label="Governance">
    {pages.map(([id,text],index)=><div key={id}>
      {(index===0||index===3)&&<div className="group">{index===0?"Governance":"Verification"}</div>}
      <a href={"#"+id} aria-current={page===id?"page":undefined}><Mark name={id}/>{text}</a>
    </div>)}
  </nav>;
  return <Frame navigation={navigation}
    context={<><Mark name="layers"/><b>Synthetic workspace</b></>}
    tools={<a className="source" href={source} aria-label="Source code"><Mark name="code"/> Source <Mark name="out" size={14}/></a>}
    footer={<>
      {!revision && <><a href="/dashboard"><Mark name="lock"/>Protected workspace</a><a href="/design-system"><Mark name="layers"/>Design system</a></>}

      {revision && <a href={source+"/blob/main/docs/PUBLIC_SETUP.md"}>AI Studio setup <Mark name="out" size={14}/></a>}
      {revision && <a className="revision" href={source+"/commit/"+revision}>Revision · {revision.slice(0,10)}</a>}
    </>}>
    <div className="title">
      <div><h1 ref={heading} tabIndex={-1}>{title}</h1><p>{summary}</p></div>
      <div className="actions">
      {Studio && (page==="overview"||page==="lab") && <Studio onApply={apply}/>}
      {page==="overview" && !Studio && <button className="primary" onClick={()=>go("lab")}><Mark name="lab"/>Decision Lab<Mark name="arrow" size={16}/></button>}
      {page==="lab" && <button className="primary" onClick={()=>go("trace")}>Trace decision <Mark name="arrow"/></button>}
      </div>
    </div>
    <div className="enter" key={page}>
      {page==="overview" && <Overview {...{result,choose,selected,go,amount,edit,purpose,currency,action}}/>}
      {page==="lab" && <div className="grid lab">
        <section className="panel">
          <div className="line"><h2><Mark name="agent"/>Agent proposal</h2><span className="mono">{draft?"AI draft · "+draft.provider:"QUOTE-042"}</span></div>
          <p>{purpose}</p>
          <Presets {...{choose,selected}}/>
          <label>Amount<input inputMode="decimal" value={amount} maxLength={8} aria-invalid={!result} onChange={e=>edit(e.target.value)}/></label>
          <div className="pair">
            <label>Currency<select value={currency} onChange={e=>{setDraft(undefined);setCurrency(e.target.value);}}><option>USD</option><option>EUR</option></select></label>
            <label>Action<select value={action} onChange={e=>{setDraft(undefined);setAction(e.target.value as ActionCategory);}}><option value="purchase">Purchase</option><option value="transfer">Transfer</option></select></label>
          </div>
          <details><summary>Inspect agent request</summary><pre>{result?JSON.stringify({...(draft?.proposal??proposal),...result.request},null,2):"Invalid proposal"}</pre></details>
        </section>
        <Evaluation result={result}/>
      </div>}
      {page==="trace" && <div className="grid"><Autopsy result={result} draft={draft}/><div className="stack"><RecordedExample/>{!revision&&<RecordedLedger/>}</div></div>}
      {page==="proof" && <BreakProof/>}
      {page==="stellar" && <Inspector/>}
    </div>
    <footer>AXIOM · The Financial Black Box for AI<span>{revision?"Browser simulation · No live AI or payments":"Synthetic proposals · No payments"}</span></footer>
  </Frame>;
}
