import "server-only";
import type { Pool } from "pg";
import { PostgresRateLimiter } from "../db/postgres-rate-limiter";
import { getPool } from "../db/pool";
import type { StudioConfig } from "./config";

const limiter = new PostgresRateLimiter();

// Reserve one provider call atomically across all instances and both providers.
// The active user ID survives session rotation and cannot be set by a header.
export async function reserveQuota(
  userId: string, config: StudioConfig, signal: AbortSignal, pool: Pick<Pool, "connect"> = getPool(),
): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL ROLE axiom_app");
    for (const [scope, principal, limit, seconds] of [
      ["proposal-minute", userId, config.minute, 60],
      ["proposal-day", userId, config.daily, 86400],
      ["proposal-global", "all", config.globalDaily, 86400],
    ] as const) {
      signal.throwIfAborted();
      const result = await limiter.consumeOnClient(client, scope, principal, limit, seconds);
      if (result.allowed !== true) {
        await client.query("ROLLBACK");
        return result.retryAfterSeconds || seconds;
      }
    }
    signal.throwIfAborted();
    await client.query("COMMIT");
    return 0;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
