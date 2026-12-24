import "server-only";
import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { getPool } from "./pool";

export interface RateLimitDecision {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
  readonly remaining: number;
}

export class RateLimitExceededError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super("Request rate limit exceeded.");
    this.name = "RateLimitExceededError";
  }
}

/** Uses one atomic PostgreSQL counter per authenticated principal and route. */
export class PostgresRateLimiter {
  private bucket(scope: string, principalKey: string): string {
    return createHash("sha256")
      .update(`AXIOM:RATE-LIMIT:v1:${scope}:${principalKey}`, "utf8")
      .digest("hex");
  }

  async consumeOnClient(client: PoolClient, scope: string, principalKey: string, limit: number, windowSeconds: number): Promise<RateLimitDecision> {
    const bucketKey = this.bucket(scope, principalKey);
    const result = await client.query<{ allowed: boolean; retry_after_seconds: number; remaining: number }>(
      "SELECT allowed, retry_after_seconds, remaining FROM axiom.consume_rate_limit($1, $2, $3)",
      [bucketKey, limit, windowSeconds],
    );
    const row = result.rows[0];
    if (!row) throw new Error("Rate-limit function returned no result.");
    return { allowed: row.allowed, retryAfterSeconds: row.retry_after_seconds, remaining: row.remaining };
  }

  async consume(scope: string, principalKey: string, limit: number, windowSeconds: number): Promise<RateLimitDecision> {
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("SET LOCAL ROLE axiom_app");
      const result = await this.consumeOnClient(client, scope, principalKey, limit, windowSeconds);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      console.error("Rate-limit operation failed", { errorType: error instanceof Error ? error.name : "UnknownError" });
      throw new Error("Rate-limit operation failed.");
    } finally {
      client.release();
    }
  }
}
