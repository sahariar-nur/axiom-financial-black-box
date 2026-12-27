"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  studioExamples, validateStudioInstruction, validateStudioResponse, type StudioResponse,
} from "../shared/studio";
import { DecisionLab } from "./decision-lab";
import { Mark } from "./frame";
import "./proposal-studio.css";

const failures: Record<number, string> = {
  400: "Use an example and adjust its amount or currency.",
  401: "Sign in with an active AXIOM account to generate a proposal.",
  403: "Use the original site address to generate a proposal.",
  429: "Too many requests. Wait a moment before trying again.",
  503: "AI proposals are unavailable in this workspace. Continue with manual entry.",
};

export function ProposalStudio({ onApply }: { onApply: (response: StudioResponse) => void }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLHeadingElement>(null);
  const request = useRef<AbortController | null>(null);
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState<string>(studioExamples[0]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<StudioResponse | null>(null);

  useEffect(() => {
    if (open) {
      dialog.current?.showModal();
      editor.current?.focus();
    }
    return () => request.current?.abort();
  }, [open]);

  useEffect(() => {
    if (result) preview.current?.focus();
  }, [result]);

  function close() {
    request.current?.abort();
    request.current = null;
    setOpen(false);
    setPending(false);
    setResult(null);
    setError("");
    setInstruction(studioExamples[0]);
    trigger.current?.focus();
  }

  async function generate() {
    if (request.current) return;
    if (!validateStudioInstruction(instruction)) {
      setError("Start with an example. Use one USD or EUR amount up to 10,000 and keep the example purpose.");
      editor.current?.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/proposal", {
        method: "POST", mode: "same-origin", credentials: "same-origin", redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction }), signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setError(failures[response.status] ?? "Unable to generate a proposal. Try again or use manual entry.");
        return;
      }
      const verified = validateStudioResponse(await response.json(), instruction);
      if (controller.signal.aborted) return;
      if (verified) setResult(verified);
      else setError("The proposal could not be verified against your instruction. Nothing was applied.");
    } catch {
      if (!controller.signal.aborted) setError("Unable to reach the studio. Try again or use manual entry.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  return <>
    <button type="button" className="secondary studio-trigger" ref={trigger}
      aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Mark name="agent"/>AI Proposal Studio
    </button>
    {open && createPortal(
      <dialog ref={dialog} className="proposal-studio" aria-labelledby={id} onClose={close}>
        <div className="studio-head">
          <span className="studio-icon"><Mark name="agent" size={23}/></span>
          <h2 id={id}>AI Proposal Studio</h2>
          <button type="button" aria-label="Close studio" onClick={() => dialog.current?.close()}>
            <Mark name="close" size={20}/>
          </button>
        </div>
        <p>AI drafts a proposal. Only the policy engine evaluates it. No payment is authorized or sent.</p>
        <div className="studio-editor">
          <label htmlFor={id+"-input"}>Synthetic instruction</label>
          <textarea ref={editor} id={id+"-input"} value={instruction} maxLength={1000}
            spellCheck={false} autoComplete="off" readOnly={pending}
            aria-describedby={id+"-hint"}
            onChange={event => { setInstruction(event.target.value); setResult(null); setError(""); }}/>
          <p id={id+"-hint"}>Sent to an external AI provider when you generate. Use fictional data only. Leave out names, account details and secrets.</p>
          <div className="studio-examples" role="group" aria-label="Example instructions">
            {studioExamples.map((example, i) => <button type="button" key={example} disabled={pending}
              aria-pressed={instruction === example}
              onClick={() => { setInstruction(example); setError(""); setResult(null); }}>
              {["Design software", "Licenses", "Cloud hosting"][i]}
            </button>)}
          </div>
        </div>
        <div role="status">{pending && "Generating and checking the proposal…"}</div>
        {error && <p className="studio-error" role="alert">{error}</p>}
        {result && <section className="studio-preview">
          <h3 ref={preview} tabIndex={-1}><Mark name="check"/> Review proposal</h3>
          <dl>
            <div><dt>Amount</dt><dd>{result.proposal.currency} {new Intl.NumberFormat("en-US", {
              minimumFractionDigits: 2,
            }).format(Number(result.proposal.amountMinor) / 100)}</dd></div>
            <div><dt>Action</dt><dd>{result.proposal.actionCategory}</dd></div>
            <div><dt>Purpose</dt><dd>{result.proposal.purpose}</dd></div>
          </dl>
          <p>{result.provider === "groq" ? "Groq" : "Gemini"} · {result.model} · {result.latencyMs} ms</p>
        </section>}
        <div className="studio-actions">
          <button type="button" className="secondary" onClick={() => dialog.current?.close()}>Use manual entry</button>
          {result
            ? <button type="button" className="primary" onClick={() => {
              dialog.current?.close();
              onApply(result);
            }}>Apply to policy <Mark name="arrow" size={16}/></button>
            : <button type="button" className="primary" disabled={pending || !instruction.trim()}
              onClick={generate}>{pending ? "Generating…" : "Generate proposal"} <Mark name={pending ? "clock" : "arrow"} size={16}/></button>}
        </div>
      </dialog>, document.body)}
  </>;
}

// Only Next.js mounts the network-enabled Studio. Pages imports DecisionLab directly.
export function ConnectedLab({initial}: {initial?: "lab"}) {
  return <DecisionLab initial={initial} Studio={ProposalStudio}/>;
}
