import "server-only";
import { getPool } from "./pool";
import type { WorkspacePrincipal } from "../auth/principal";
import type { AgentPrincipal } from "../auth/principal";
import { isAgentCredentialLocked, isAgentCredentialUsable, parseAgentCredential, verifyAgentCredential } from "../auth/agent-credential";
import { RateLimitExceededError } from "./postgres-rate-limiter";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class WorkspaceConflictError extends Error {
  constructor() { super("A workspace record conflicts with an existing record."); this.name = "WorkspaceConflictError"; }
}

export class AgentAuthenticationError extends Error {
  constructor() { super("Agent authentication failed."); this.name = "AgentAuthenticationError"; }
}

export async function withWorkspaceTransaction<T>(principal: WorkspacePrincipal, action: (client: import("pg").PoolClient) => Promise<T>): Promise<T> {
  if (!UUID.test(principal.userId) || !UUID.test(principal.workspaceId)) throw new Error("Invalid workspace context.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // The runtime login is intentionally NOINHERIT. Enter the narrowly granted
    // application role before accessing protected objects in this transaction.
    await client.query("SET LOCAL ROLE axiom_app");
    await client.query("SELECT set_config('axiom.user_id', $1, true)", [principal.userId]);
    const membership = await client.query("SELECT role FROM axiom.memberships WHERE workspace_id = $1 AND user_id = $2", [principal.workspaceId, principal.userId]);
    if (membership.rowCount !== 1 || membership.rows[0].role !== principal.role) throw new Error("Workspace membership is unavailable.");
    await client.query("SELECT set_config('axiom.workspace_id', $1, true)", [principal.workspaceId]);
    await client.query("SELECT set_config('axiom.workspace_role', $1, true)", [principal.role]);
    const result = await action(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if (error && typeof error === "object" && "code" in error && (error.code === "23505" || error.code === "23514")) throw new WorkspaceConflictError();
    if (error instanceof WorkspaceConflictError) throw error;
    const errorCode = error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : undefined;
    // Database messages can contain values from rejected SQL parameters. Keep
    // operational logs to stable type/code fields and return a generic error.
    console.error("Workspace database operation failed", { errorType: error instanceof Error ? error.name : "UnknownError", errorCode });
    throw new Error("Workspace operation failed.");
  } finally {
    client.release();
  }
}

export async function withAgentCredentialTransaction<T>(token: string | null, action: (client: import("pg").PoolClient, principal: AgentPrincipal) => Promise<T>): Promise<T> {
  const parsed = parseAgentCredential(token);
  if (!parsed) throw new AgentAuthenticationError();
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE axiom_app");
    await client.query("SELECT set_config('axiom.credential_lookup_id', $1, true)", [parsed.credentialId]);
    const result = await client.query<{ id: string; workspace_id: string; agent_id: string; secret_hash: string; expires_at: Date; revoked_at: Date | null; failed_attempts: number; locked_until: Date | null }>(
      `SELECT id, workspace_id, agent_id, secret_hash, expires_at, revoked_at, failed_attempts, locked_until
       FROM axiom.agent_credentials WHERE id = $1 FOR UPDATE`, [parsed.credentialId]);
    const credential = result.rows[0];
    const usable = credential && isAgentCredentialUsable(credential.expires_at, credential.revoked_at)
      && !isAgentCredentialLocked(credential.locked_until);
    const verified = usable && await verifyAgentCredential(parsed.secret, credential.secret_hash);
    if (!credential || !verified) {
      if (credential && usable) {
        await client.query(`UPDATE axiom.agent_credentials
          SET failed_attempts = LEAST(failed_attempts + 1, 5),
              locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '5 minutes' ELSE locked_until END
          WHERE id = $1`, [credential.id]);
      }
      await client.query("COMMIT");
      throw new AgentAuthenticationError();
    }
    if (credential.failed_attempts !== 0 || credential.locked_until) {
      await client.query("UPDATE axiom.agent_credentials SET failed_attempts = 0, locked_until = NULL WHERE id = $1", [credential.id]);
    }
    await client.query("SELECT set_config('axiom.workspace_id', $1, true), set_config('axiom.agent_id', $2, true)", [credential.workspace_id, credential.agent_id]);
    const agent = await client.query("SELECT id FROM axiom.agents WHERE workspace_id = $1 AND id = $2 AND status = 'active'", [credential.workspace_id, credential.agent_id]);
    if (agent.rowCount !== 1) throw new AgentAuthenticationError();
    const value = await action(client, { workspaceId: credential.workspace_id, agentId: credential.agent_id, credentialId: credential.id });
    await client.query("COMMIT");
    return value;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if (error instanceof AgentAuthenticationError) throw error;
    if (error instanceof RateLimitExceededError) throw error;
    if (error && typeof error === "object" && "code" in error && (error.code === "23505" || error.code === "23514")) throw new WorkspaceConflictError();
    console.error("Agent database operation failed", { errorType: error instanceof Error ? error.name : "UnknownError" });
    throw new Error("Agent operation failed.");
  } finally { client.release(); }
}
