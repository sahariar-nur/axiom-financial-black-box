import "server-only";
import { randomUUID } from "node:crypto";
import type { WorkspacePrincipal } from "../auth/principal";
import { withWorkspaceTransaction } from "./workspace-transaction";
import { getPool } from "./pool";

export type AgentStatus = "active" | "paused" | "archived";
export interface AgentRecord { readonly id: string; readonly workspaceId: string; readonly name: string; readonly description: string; readonly status: AgentStatus; readonly createdBy: string; readonly createdAt: string; readonly updatedAt: string }
export interface WorkspaceMember { readonly userId: string; readonly role: "admin" | "operator" | "auditor" }
export interface WorkspaceSummary { readonly id: string; readonly name: string; readonly agentCount: number; readonly memberCount: number | null }
export interface WorkspaceListItem { readonly id: string; readonly name: string; readonly role: WorkspaceMember["role"] }
export interface AuditPreviewItem { readonly id: string; readonly action: string; readonly actorId: string; readonly occurredAt: string }

const agentColumns = "id, workspace_id, name, description, status, created_by, created_at, updated_at";
function mapAgent(row: { id: string; workspace_id: string; name: string; description: string; status: AgentStatus; created_by: string; created_at: Date; updated_at: Date }): AgentRecord {
  return { id: row.id, workspaceId: row.workspace_id, name: row.name, description: row.description, status: row.status, createdBy: row.created_by, createdAt: row.created_at.toISOString(), updatedAt: row.updated_at.toISOString() };
}

async function appendAudit(client: import("pg").PoolClient, principal: WorkspacePrincipal, action: string, targetId: string): Promise<void> {
  await client.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, $4, $5)", [randomUUID(), principal.workspaceId, principal.userId, action, targetId]);
}

type WorkspaceDirectoryClient = Pick<import("pg").PoolClient, "query">;

/** Read the directory through the same transaction-local context required by workspace RLS. */
export async function readWorkspaceDirectory(client: WorkspaceDirectoryClient, userId: string): Promise<readonly WorkspaceListItem[]> {
  await client.query("SELECT set_config('axiom.user_id', $1, true)", [userId]);
  const memberships = await client.query<{ workspace_id: string; role: WorkspaceMember["role"] }>(
    "SELECT workspace_id, role FROM axiom.memberships WHERE user_id = $1 AND revoked_at IS NULL ORDER BY workspace_id", [userId]);
  const rows: Array<{ id: string; name: string; role: WorkspaceMember["role"] }> = [];
  for (const membership of memberships.rows) {
    await client.query("SELECT set_config('axiom.workspace_id', $1, true), set_config('axiom.workspace_role', $2, true)", [membership.workspace_id, membership.role]);
    const workspace = await client.query<{ id: string; name: string }>(
      "SELECT id, name FROM axiom.workspaces WHERE id = $1", [membership.workspace_id]);
    if (workspace.rows[0]) rows.push({ ...workspace.rows[0], role: membership.role });
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export class PostgresWorkspaceRepository {
  async listWorkspacesForUser(userId: string): Promise<readonly WorkspaceListItem[]> {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE axiom_app");
      // Workspace RLS requires a transaction-local context. The helper uses only
      // each persisted membership role and never guesses or elevates a role.
      const rows = await readWorkspaceDirectory(client, userId);
      await client.query("COMMIT");
      return rows;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("Workspace directory lookup failed", { errorType: error instanceof Error ? error.name : "UnknownError" });
      throw new Error("Workspace directory unavailable.");
    } finally { client.release(); }
  }

  async getSummary(principal: WorkspacePrincipal): Promise<WorkspaceSummary | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<{ id: string; name: string; agent_count: string; member_count: string }>(
        "SELECT w.id, w.name, (SELECT count(*) FROM axiom.agents a WHERE a.workspace_id = w.id) AS agent_count, (SELECT count(*) FROM axiom.memberships m WHERE m.workspace_id = w.id AND m.revoked_at IS NULL) AS member_count FROM axiom.workspaces w WHERE w.id = $1", [principal.workspaceId]);
      const row = result.rows[0];
      return row ? { id: row.id, name: row.name, agentCount: Number(row.agent_count), memberCount: principal.role === "operator" ? null : Number(row.member_count) } : null;
    });
  }

  async listAgents(principal: WorkspacePrincipal): Promise<readonly AgentRecord[]> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query(`SELECT ${agentColumns} FROM axiom.agents WHERE workspace_id = $1 ORDER BY created_at DESC, id`, [principal.workspaceId]);
      return result.rows.map(mapAgent);
    });
  }

  async getAgent(principal: WorkspacePrincipal, agentId: string): Promise<AgentRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query(`SELECT ${agentColumns} FROM axiom.agents WHERE workspace_id = $1 AND id = $2`, [principal.workspaceId, agentId]);
      return result.rows[0] ? mapAgent(result.rows[0]) : null;
    });
  }

  async createAgent(principal: WorkspacePrincipal, input: { name: string; description: string }): Promise<AgentRecord> {
    return withWorkspaceTransaction(principal, async (client) => {
      const id = randomUUID();
      const result = await client.query(`INSERT INTO axiom.agents (id, workspace_id, name, description, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING ${agentColumns}`,
        [id, principal.workspaceId, input.name, input.description, principal.userId]);
      await appendAudit(client, principal, "agent.registered", id);
      return mapAgent(result.rows[0]);
    });
  }

  async updateAgent(principal: WorkspacePrincipal, agentId: string, input: { name?: string; description?: string; status?: AgentStatus }): Promise<AgentRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const before = await client.query(`SELECT ${agentColumns} FROM axiom.agents WHERE workspace_id = $1 AND id = $2 FOR UPDATE`, [principal.workspaceId, agentId]);
      const old = before.rows[0];
      if (!old) return null;
      const name = input.name ?? old.name;
      const description = input.description ?? old.description;
      const status = input.status ?? old.status;
      const detailsChanged = name !== old.name || description !== old.description;
      const statusChanged = status !== old.status;
      if (!detailsChanged && !statusChanged) return mapAgent(old);
      const result = principal.role === "operator"
        ? await client.query(`UPDATE axiom.agents SET status = $1 WHERE workspace_id = $2 AND id = $3 RETURNING ${agentColumns}`,
          [status, principal.workspaceId, agentId])
        : await client.query(`UPDATE axiom.agents SET name = $1, description = $2, status = $3 WHERE workspace_id = $4 AND id = $5 RETURNING ${agentColumns}`,
          [name, description, status, principal.workspaceId, agentId]);
      if (detailsChanged) await appendAudit(client, principal, "agent.details.updated", agentId);
      if (statusChanged) await appendAudit(client, principal, "agent.status.changed", agentId);
      return result.rows[0] ? mapAgent(result.rows[0]) : null;
    });
  }

  async listMembers(principal: WorkspacePrincipal): Promise<readonly WorkspaceMember[]> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<{ user_id: string; role: WorkspaceMember["role"] }>("SELECT user_id, role FROM axiom.memberships WHERE workspace_id = $1 AND revoked_at IS NULL ORDER BY role, user_id", [principal.workspaceId]);
      return result.rows.map((row) => ({ userId: row.user_id, role: row.role }));
    });
  }

  async getAuditPreview(principal: WorkspacePrincipal): Promise<readonly AuditPreviewItem[]> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<{ id: string; action: string; actor_id: string; occurred_at: Date }>(
        "SELECT id, action, actor_user_id AS actor_id, created_at AS occurred_at FROM axiom.audit_events WHERE workspace_id = $1 ORDER BY created_at DESC, id LIMIT 20",
        [principal.workspaceId],
      );
      return result.rows.map((row) => ({ id: row.id, action: row.action, actorId: row.actor_id, occurredAt: row.occurred_at.toISOString() }));
    });
  }

  async updateWorkspaceName(principal: WorkspacePrincipal, name: string): Promise<WorkspaceSummary | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const before = await client.query<{ id: string; name: string }>("SELECT id, name FROM axiom.workspaces WHERE id = $1 FOR UPDATE", [principal.workspaceId]);
      const current = before.rows[0];
      if (!current) return null;
      let updated = current;
      if (current.name !== name) {
        const result = await client.query<{ id: string; name: string }>("UPDATE axiom.workspaces SET name = $1 WHERE id = $2 RETURNING id, name", [name, principal.workspaceId]);
        updated = result.rows[0];
        await appendAudit(client, principal, "workspace.name.updated", principal.workspaceId);
      }
      const summary = await client.query<{ agent_count: string; member_count: string }>("SELECT (SELECT count(*) FROM axiom.agents WHERE workspace_id = $1) AS agent_count, (SELECT count(*) FROM axiom.memberships WHERE workspace_id = $1 AND revoked_at IS NULL) AS member_count", [principal.workspaceId]);
      return { ...updated, agentCount: Number(summary.rows[0].agent_count), memberCount: principal.role === "operator" ? null : Number(summary.rows[0].member_count) };
    });
  }
}
