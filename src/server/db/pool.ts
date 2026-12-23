import "server-only";
import { Pool } from "pg";
import { readDatabaseUrl } from "../env";

const key = Symbol.for("axiom.pg.pool");
type PoolGlobal = typeof globalThis & { [key]?: Pool };

export function getPool(): Pool {
  const root = globalThis as PoolGlobal;
  if (!root[key]) {
    const pool = new Pool({ connectionString: readDatabaseUrl(), max: 10, connectionTimeoutMillis: 5_000, idleTimeoutMillis: 30_000, statement_timeout: 10_000 });
    pool.on("error", (error: Error) => {
      console.error("PostgreSQL idle client error", { errorType: error.name });
    });
    root[key] = pool;
  }
  return root[key]!;
}
