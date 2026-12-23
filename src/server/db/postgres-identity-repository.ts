import "server-only";
import { getPool } from "./pool";
import type { ActiveIdentityResolver } from "../auth/auth0-session-verifier";
import type { ActiveMembershipLookup } from "../auth/request-authorization";
import type { WorkspaceRole } from "../auth/principal";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISSUER = /^https:\/\/[^/?#]+\/?$/;

/** Reads only the verified Auth0 subject and active workspace membership. */
export class PostgresIdentityRepository implements ActiveIdentityResolver, ActiveMembershipLookup {
  async findActiveUserId(issuer: string, subject: string): Promise<string | null> {
    if (!ISSUER.test(issuer) || subject.length < 1 || subject.length > 500) return null;
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE axiom_app");
      await client.query("SELECT set_config('axiom.auth_issuer', $1, true), set_config('axiom.auth_subject', $2, true)", [issuer, subject]);
      const result = await client.query<{ id: string }>("SELECT id FROM axiom.users WHERE issuer = $1 AND subject = $2 AND disabled_at IS NULL", [issuer, subject]);
      if (result.rowCount !== 0 && result.rowCount !== 1) throw new Error("Identity mapping is ambiguous.");
      await client.query("COMMIT");
      return result.rows[0]?.id ?? null;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  async findRole(userId: string, workspaceId: string): Promise<WorkspaceRole | null> {
    if (!UUID.test(userId) || !UUID.test(workspaceId)) return null;
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE axiom_app");
      await client.query("SELECT set_config('axiom.user_id', $1, true)", [userId]);
      const result = await client.query<{ role: WorkspaceRole }>(
        "SELECT role FROM axiom.memberships WHERE user_id = $1 AND workspace_id = $2 AND revoked_at IS NULL",
        [userId, workspaceId],
      );
      if (result.rowCount !== 0 && result.rowCount !== 1) throw new Error("Workspace membership is ambiguous.");
      await client.query("COMMIT");
      return result.rows[0]?.role ?? null;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}
