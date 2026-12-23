"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";

type Workspace = { id: string; name: string; role: "admin" | "operator" | "auditor"; agentCount?: number; memberCount?: number };
type Agent = { id: string; workspaceId: string; name: string; description: string; status: "active" | "paused" | "archived"; createdBy: string; createdAt: string; updatedAt: string };
type Credential = { id: string; workspaceId: string; agentId: string; label: string; createdAt: string; expiresAt: string; revokedAt: string | null };
type Mode = "home" | "agents" | "new" | "agent" | "workspace";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, cache: "no-store", headers: { ...(init?.body ? { "content-type": "application/json" } : {}), ...init?.headers } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error === "conflict" ? "An agent with this name already exists in this workspace." : payload.error === "access_denied" ? "Your workspace role does not permit this action." : payload.error === "authentication_required" ? "Sign in is required to access this workspace." : "The request could not be completed. Please try again.");
  return payload as T;
}

export function WorkspaceManagement({ mode, workspaceId, agentId }: { mode: Mode; workspaceId?: string; agentId?: string }) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [agent, setAgent] = useState<Agent | null>(null);
  const [members, setMembers] = useState<Array<{ userId: string; role: string }>>([]);
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [credentialLabel, setCredentialLabel] = useState("Primary integration");
  const [credentialDays, setCredentialDays] = useState("30");
  const [oneTimeToken, setOneTimeToken] = useState("");
  const base = workspaceId ? `/api/v1/workspaces/${encodeURIComponent(workspaceId)}` : "";

  const load = useCallback(async () => {
    setState("loading"); setMessage("");
    try {
      if (mode === "home") {
        const result = await api<{ workspaces: Workspace[] }>("/api/v1/workspaces"); setAgents([]); setMembers([]); setWorkspace(null); setHomeWorkspaces(result.workspaces);
      } else {
        const [summary, agentResult] = await Promise.all([
          api<{ workspace: Workspace; role: Workspace["role"] }>(`${base}/summary`),
          mode === "agents" || mode === "agent" ? api<{ agents?: Agent[]; agent?: Agent }>(mode === "agent" ? `${base}/agents/${encodeURIComponent(agentId ?? "")}` : `${base}/agents`) : Promise.resolve({} as { agents?: Agent[]; agent?: Agent }),
        ]);
        const loadedWorkspace = { ...summary.workspace, role: summary.role };
        setWorkspace(loadedWorkspace); setAgents(agentResult.agents ?? []); setAgent(agentResult.agent ?? null);
        setName(mode === "new" ? "" : loadedWorkspace.name);
        if (mode === "agent" && agentResult.agent) { setName(agentResult.agent.name); setDescription(agentResult.agent.description); }
        if (mode === "agent" && loadedWorkspace.role === "admin" && agentResult.agent) {
          const credentialResult = await api<{ credentials: Credential[] }>(`${base}/agents/${encodeURIComponent(agentId ?? "")}/credentials`);
          setCredentials(credentialResult.credentials);
        } else setCredentials([]);
        if (mode === "workspace" && (loadedWorkspace.role === "admin" || loadedWorkspace.role === "auditor")) {
          const memberResult = await api<{ members: Array<{ userId: string; role: string }> }>(`${base}/members`); setMembers(memberResult.members);
        }
      }
      setState("ready");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load this workspace."); setState("error"); }
  }, [agentId, base, mode]);
  const [homeWorkspaces, setHomeWorkspaces] = useState<Workspace[]>([]);
  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>, url: string, method: string, body: unknown) {
    event.preventDefault(); setBusy(true); setMessage("");
    try { await api(url, { method, body: JSON.stringify(body) }); await load(); setMessage("Saved successfully."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to save changes."); }
    finally { setBusy(false); }
  }

  async function issueCredential(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setOneTimeToken("");
    try {
      const result = await api<{ credential: Credential; oneTimeToken: string }>(`${base}/agents/${encodeURIComponent(agentId ?? "")}/credentials`, { method: "POST", body: JSON.stringify({ label: credentialLabel, expiresInDays: Number(credentialDays) }) });
      setOneTimeToken(result.oneTimeToken); setCredentials((current) => [result.credential, ...current]); setMessage("Credential issued. Copy the token now; it will not be shown again.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to issue credential."); }
    finally { setBusy(false); }
  }

  async function revokeCredential(credentialId: string) {
    setBusy(true); setMessage("");
    try { await api(`${base}/agents/${encodeURIComponent(agentId ?? "")}/credentials/${encodeURIComponent(credentialId)}/revoke`, { method: "POST" }); await load(); setMessage("Credential revoked."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Unable to revoke credential."); }
    finally { setBusy(false); }
  }

  if (state === "loading") return <section className="management-state" aria-live="polite"><span className="state-spinner" />Loading workspace data…</section>;
  if (state === "error") return <section className="management-state" role="alert"><h2>Workspace unavailable</h2><p>{message}</p><button className="button button--outline" onClick={() => void load()}>Try again</button></section>;

  if (mode === "home") return <>
    <div className="workspace-title-row"><div><p className="eyebrow">SECURE WORKSPACES</p><h1>Your workspaces</h1><p className="workspace-subtitle">Workspace access and roles are verified by AXIOM for every request.</p></div></div>
    {homeWorkspaces.length === 0 ? <section className="management-state"><h2>No active workspace membership</h2><p>An administrator must grant access before workspace data is available.</p></section> : <div className="management-grid">{homeWorkspaces.map((item) => <article className="management-card" key={item.id}><p className="eyebrow">{item.role.toUpperCase()}</p><h2>{item.name}</h2><p className="management-id">Workspace reference · {item.id}</p><Link className="button button--outline" href={`/dashboard/workspaces/${item.id}`}>Open workspace</Link></article>)}</div>}
  </>;

  if (!workspace) return null;
  const canManage = workspace.role === "admin";
  const pageTitle = mode === "agents" ? "Agents" : mode === "new" ? "Register agent" : mode === "agent" ? agent?.name ?? "Agent details" : "Workspace management";
  return <>
    <div className="workspace-breadcrumb"><Link href="/dashboard">Workspaces</Link><span>/</span><Link href={`/dashboard/workspaces/${workspaceId}`}>{workspace.name}</Link><span>/</span><strong>{pageTitle}</strong></div>
    <div className="workspace-title-row"><div><p className="eyebrow">{workspace.role.toUpperCase()} ACCESS</p><h1>{pageTitle}</h1><p className="workspace-subtitle">{workspace.name} · {workspace.agentCount ?? 0} registered agents</p></div>
      {mode === "agents" && canManage && <Link className="button button--primary" href={`${base.replace("/api/v1", "/dashboard")}/agents/new`}>Register agent</Link>}
    </div>
    <nav className="management-tabs" aria-label="Workspace sections"><Link href={`/dashboard/workspaces/${workspaceId}`}>Workspace</Link><Link href={`/dashboard/workspaces/${workspaceId}/agents`}>Agents</Link><Link href={`/dashboard/workspaces/${workspaceId}/decisions`}>Decision ledger</Link><Link href={`/dashboard/workspaces/${workspaceId}/policy`}>Policy</Link><Link href={`/dashboard/workspaces/${workspaceId}/security`}>Security Center</Link></nav>
    {message && <p className="management-message" role="status">{message}</p>}
    {mode === "agents" && (agents.length === 0 ? <section className="management-state"><h2>No agents registered</h2><p>Register an agent to establish its workspace identity. Registration does not connect an AI system.</p>{canManage && <Link className="button button--primary" href={`/dashboard/workspaces/${workspaceId}/agents/new`}>Register first agent</Link>}</section> : <div className="management-grid">{agents.map((item) => <article className="management-card" key={item.id}><div className="management-card-heading"><h2>{item.name}</h2><span className={`agent-status agent-status--${item.status}`}>{item.status}</span></div><p>{item.description || "No description provided."}</p><Link className="text-link" href={`/dashboard/workspaces/${workspaceId}/agents/${item.id}`}>View agent details →</Link></article>)}</div>)}
    {mode === "new" && (canManage ? <form className="management-form" onSubmit={(event) => void submit(event, `${base}/agents`, "POST", { name, description })}><label className="field"><span>Agent name</span><input autoComplete="off" maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} /></label><label className="field"><span>Description</span><textarea maxLength={2000} rows={5} value={description} onChange={(event) => setDescription(event.target.value)} /><small>Do not include credentials, private prompts, or authentication tokens.</small></label><div className="management-actions"><button className="button button--primary" disabled={busy}>{busy ? "Registering…" : "Register agent"}</button><Link className="button button--outline" href={`/dashboard/workspaces/${workspaceId}/agents`}>Cancel</Link></div></form> : <section className="management-state"><h2>Administrator access required</h2><p>Only workspace Admins can register agents.</p></section>)}
    {mode === "agent" && agent && <>
      <section className="management-card"><p className="management-id">Agent ID · {agent.id}</p><p>Status: <span className={`agent-status agent-status--${agent.status}`}>{agent.status}</span></p><p>Created {new Date(agent.createdAt).toLocaleString()} by {agent.createdBy}</p>{canManage ? <form className="management-form" onSubmit={(event) => void submit(event, `${base}/agents/${agent.id}`, "PATCH", { name, description })}><label className="field"><span>Name</span><input maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} /></label><label className="field"><span>Description</span><textarea maxLength={2000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} /></label><button className="button button--primary" disabled={busy}>{busy ? "Saving…" : "Save details"}</button></form> : null}{workspace.role !== "auditor" && agent.status !== "archived" && <button className="button button--outline" disabled={busy} onClick={() => void submit({ preventDefault() {} } as FormEvent<HTMLFormElement>, `${base}/agents/${agent.id}`, "PATCH", { status: agent.status === "active" ? "paused" : "active" })}>{agent.status === "active" ? "Pause agent" : "Resume agent"}</button>}</section>
      {canManage && <section className="management-card"><h2>Agent credentials</h2><p>Credentials are shown once and are never stored in the browser or audit history.</p>{oneTimeToken && <div className="management-message" role="alert"><strong>Copy this token now:</strong><code className="credential-token">{oneTimeToken}</code></div>}<form className="management-form" onSubmit={(event) => void issueCredential(event)}><label className="field"><span>Credential label</span><input maxLength={120} required value={credentialLabel} onChange={(event) => setCredentialLabel(event.target.value)} /></label><label className="field"><span>Expires in days</span><input inputMode="numeric" min={1} max={90} type="number" required value={credentialDays} onChange={(event) => setCredentialDays(event.target.value)} /></label><button className="button button--primary" disabled={busy || agent.status === "archived"}>{busy ? "Issuing…" : "Issue credential"}</button></form>{credentials.length === 0 ? <p>No credentials issued.</p> : <ul className="member-list">{credentials.map((credential) => <li key={credential.id}><span>{credential.label} · {credential.revokedAt ? "revoked" : new Date(credential.expiresAt) <= new Date() ? "expired" : "active"}</span>{!credential.revokedAt && <button className="button button--outline" disabled={busy} onClick={() => void revokeCredential(credential.id)}>Revoke</button>}</li>)}</ul>}</section>}
    </>}
    {mode === "workspace" && <div className="management-grid"><section className="management-card"><h2>Workspace summary</h2><dl className="management-summary"><div><dt>Workspace ID</dt><dd>{workspace.id}</dd></div><div><dt>Active members</dt><dd>{workspace.memberCount ?? "—"}</dd></div><div><dt>Registered agents</dt><dd>{workspace.agentCount ?? 0}</dd></div><div><dt>Your role</dt><dd>{workspace.role}</dd></div></dl>{canManage && <form className="management-form" onSubmit={(event) => void submit(event, `${base}/settings`, "PATCH", { name })}><label className="field"><span>Workspace name</span><input maxLength={120} required value={name || workspace.name} onChange={(event) => setName(event.target.value)} /></label><button className="button button--primary" disabled={busy}>{busy ? "Saving…" : "Update workspace"}</button></form>}</section>{(workspace.role === "admin" || workspace.role === "auditor") && <section className="management-card"><h2>Workspace members</h2>{members.length === 0 ? <p>No active members.</p> : <ul className="member-list">{members.map((member) => <li key={member.userId}><span>{member.userId}</span><span className="agent-status">{member.role}</span></li>)}</ul>}<p className="management-id">Member identifiers are internal AXIOM references.</p></section>}</div>}
  </>;
}
