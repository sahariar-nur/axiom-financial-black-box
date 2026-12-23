import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Client } from "pg";
import { readDatabaseUrl } from "../env";

const bootstrapMigration = "0001_workspace_security.sql";

/** Keep checksums over the original bytes; normalize execution role only after hashing. */
export function prepareMigrationSql(name: string, source: string): string {
  let ownerRoleSql = source;
  if (name === bootstrapMigration) {
    const bootstrapBoundary = /^(CREATE SCHEMA IF NOT EXISTS axiom AUTHORIZATION axiom_owner;)\r?\nGRANT USAGE ON SCHEMA axiom TO axiom_app;\r?\nSET ROLE axiom_owner;$/m;
    if (!bootstrapBoundary.test(ownerRoleSql)) throw new Error("Bootstrap migration role boundary is unsupported.");
    ownerRoleSql = ownerRoleSql.replace(bootstrapBoundary, "$1\nSET ROLE axiom_owner;\nGRANT USAGE ON SCHEMA axiom TO axiom_app;");
  } else {
    ownerRoleSql = `SET LOCAL ROLE axiom_owner;\n${ownerRoleSql}`;
  }
  return ownerRoleSql.replace(/^[ \t]*RESET ROLE;[ \t]*$/gm, "SET ROLE axiom_owner;");
}

export async function applyMigrationTransaction(
  query: (text: string, values?: unknown[]) => Promise<unknown>,
  name: string,
  source: string,
  sha256: string,
): Promise<void> {
  await query("BEGIN");
  try {
    await query(prepareMigrationSql(name, source));
    // Migration DDL runs as axiom_owner; migration history is written by the
    // authenticated runner identity, which has only the needed SELECT/INSERT.
    await query("RESET ROLE");
    await query("INSERT INTO public.axiom_migrations (name, sha256) VALUES ($1, $2)", [name, sha256]);
    await query("COMMIT");
  } catch (error) {
    await query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}

export async function applyMigrations(connectionString = readDatabaseUrl(process.env, "DATABASE_MIGRATION_URL")): Promise<void> {
  const client = new Client({ connectionString, connectionTimeoutMillis: 5_000, application_name: "axiom-migrations" });
  await client.connect();
  try {
    await client.query("SELECT pg_advisory_lock(817244901)");
    await client.query("CREATE TABLE IF NOT EXISTS public.axiom_migrations (name text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())");
    const dir = join(process.cwd(), "db", "migrations");
    const files = (await readdir(dir)).filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/i.test(name)).sort();
    for (const name of files) {
      const sql = await readFile(join(dir, name), "utf8");
      const sha256 = createHash("sha256").update(sql).digest("hex");
      const prior = await client.query("SELECT sha256 FROM public.axiom_migrations WHERE name = $1", [name]);
      if (prior.rowCount) {
        if (prior.rows[0].sha256 !== sha256) throw new Error(`Applied migration checksum changed: ${name}`);
        continue;
      }
      await applyMigrationTransaction(client.query.bind(client), name, sql, sha256);
    }
  } finally {
    await client.query("SELECT pg_advisory_unlock(817244901)").catch(() => undefined);
    await client.end();
  }
}

if (process.argv[1]?.endsWith("migrate.ts")) {
  applyMigrations().then(() => console.info("Database migrations applied.")).catch((error: unknown) => {
    const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" && /^[0-9A-Z]{5}$/.test(error.code)
      ? error.code
      : undefined;
    const message = typeof error === "object" && error !== null && "message" in error && typeof error.message === "string"
      ? error.message
      : undefined;
    const safePermissionDetail = code === "42501" && message && /^[A-Za-z0-9_ ."-]{1,200}$/.test(message)
      ? ` Detail: ${message}`
      : "";
    console.error(code
      ? `Database migration failed (PostgreSQL error code ${code}).${safePermissionDetail}`
      : "Database migration failed. Review server-side logs without exposing credentials.");
    process.exitCode = 1;
  });
}
