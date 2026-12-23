import "server-only";
import { randomUUID } from "node:crypto";
import type { WorkspacePrincipal } from "../auth/principal";
import { issueAgentCredential } from "../auth/agent-credential";
import { WorkspaceConflictError, withWorkspaceTransaction } from "./workspace-transaction";

export interface AgentCredentialRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly agentId: string;
  readonly label: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly revokedAt: string | null;
}

function mapCredential(row: { id: string; workspace_id: string; agent_id: string; label: string; created_at: Date; expires_at: Date; revoked_at: Date | null }): AgentCredentialRecord {
  return { id: row.id, workspaceId: row.workspace_id, agentId: row.agent_id, label: row.label,
    createdAt: row.created_at.toISOString(), expiresAt: row.expires_at.toISOString(), revokedAt: row.revoked_at?.toISOString() ?? null };
}

export class PostgresAgentCredentialRepository {
  async list(principal: WorkspacePrincipal, agentId: string): Promise<readonly AgentCredentialRecord[]> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query(`SELECT id, workspace_id, agent_id, label, created_at, expires_at, revoked_at
        FROM axiom.agent_credentials WHERE workspace_id = $1 AND agent_id = $2 ORDER BY created_at DESC, id`, [principal.workspaceId, agentId]);
      return result.rows.map(mapCredential);
    });
  }

  async issue(principal: WorkspacePrincipal, agentId: string, label: string, expiresAt: Date): Promise<{ credential: AgentCredentialRecord; oneTimeToken: string }> {
    const issued = await issueAgentCredential();
    return withWorkspaceTransaction(principal, async (client) => {
      const agent = await client.query<{ status: string }>("SELECT status FROM axiom.agents WHERE workspace_id = $1 AND id = $2 FOR UPDATE", [principal.workspaceId, agentId]);
      if (agent.rowCount !== 1 || agent.rows[0].status === "archived") throw new WorkspaceConflictError();
      const result = await client.query(`INSERT INTO axiom.agent_credentials
        (id, workspace_id, agent_id, label, secret_hash, created_by, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, workspace_id, agent_id, label, created_at, expires_at, revoked_at`,
        [issued.credentialId, principal.workspaceId, agentId, label, issued.secretHash, principal.userId, expiresAt]);
      await client.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, 'agent.credential.issued', $4)",
        [randomUUID(), principal.workspaceId, principal.userId, issued.credentialId]);
      return { credential: mapCredential(result.rows[0]), oneTimeToken: issued.token };
    });
  }

  async revoke(principal: WorkspacePrincipal, agentId: string, credentialId: string): Promise<AgentCredentialRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const current = await client.query(`SELECT id, workspace_id, agent_id, label, created_at, expires_at, revoked_at
        FROM axiom.agent_credentials WHERE workspace_id = $1 AND agent_id = $2 AND id = $3 FOR UPDATE`, [principal.workspaceId, agentId, credentialId]);
      if (current.rowCount !== 1) return null;
      if (!current.rows[0].revoked_at) {
        const updated = await client.query(`UPDATE axiom.agent_credentials SET revoked_at = now()
          WHERE workspace_id = $1 AND agent_id = $2 AND id = $3 RETURNING id, workspace_id, agent_id, label, created_at, expires_at, revoked_at`,
          [principal.workspaceId, agentId, credentialId]);
        await client.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, 'agent.credential.revoked', $4)",
          [randomUUID(), principal.workspaceId, principal.userId, credentialId]);
        return mapCredential(updated.rows[0]);
      }
      return mapCredential(current.rows[0]);
    });
  }

  async rotate(principal: WorkspacePrincipal, agentId: string, credentialId: string, label: string, expiresAt: Date): Promise<{ credential: AgentCredentialRecord; oneTimeToken: string } | null> {
    const issued = await issueAgentCredential();
    return withWorkspaceTransaction(principal, async (client) => {
      const current = await client.query("SELECT id, revoked_at FROM axiom.agent_credentials WHERE workspace_id = $1 AND agent_id = $2 AND id = $3 FOR UPDATE", [principal.workspaceId, agentId, credentialId]);
      if (current.rowCount !== 1) return null;
      const agent = await client.query<{ status: string }>("SELECT status FROM axiom.agents WHERE workspace_id = $1 AND id = $2 FOR UPDATE", [principal.workspaceId, agentId]);
      if (agent.rowCount !== 1 || agent.rows[0].status === "archived") throw new WorkspaceConflictError();
      await client.query("UPDATE axiom.agent_credentials SET revoked_at = COALESCE(revoked_at, now()) WHERE workspace_id = $1 AND agent_id = $2 AND id = $3", [principal.workspaceId, agentId, credentialId]);
      const result = await client.query(`INSERT INTO axiom.agent_credentials
        (id, workspace_id, agent_id, label, secret_hash, created_by, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, workspace_id, agent_id, label, created_at, expires_at, revoked_at`,
        [issued.credentialId, principal.workspaceId, agentId, label, issued.secretHash, principal.userId, expiresAt]);
      await client.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, 'agent.credential.rotated', $4)",
        [randomUUID(), principal.workspaceId, principal.userId, issued.credentialId]);
      return { credential: mapCredential(result.rows[0]), oneTimeToken: issued.token };
    });
  }
}
