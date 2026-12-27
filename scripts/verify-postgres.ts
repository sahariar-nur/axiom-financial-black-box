import { verifyProofBundle } from "../src/server/crypto/independent-proof-verifier";
import { agentRequest } from "./agent-example";
import { policy } from "../src/shared/lab";
import { createApiHandlers } from "../src/server/api/handlers";
import { getPool } from "../src/server/db/pool";
import { PostgresDecisionLedgerRepository } from "../src/server/db/postgres-decision-ledger-repository";
import { PostgresIdentityRepository } from "../src/server/db/postgres-identity-repository";
import { PostgresWorkspaceRepository } from "../src/server/db/postgres-workspace-repository";
import { PostgresAgentCredentialRepository } from "../src/server/db/postgres-agent-credential-repository";
import { PostgresCommitmentRepository } from "../src/server/db/postgres-commitment-repository";
import { PostgresRateLimiter } from "../src/server/db/postgres-rate-limiter";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { appendFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client, Pool } from "pg";
import { applyMigrations } from "../src/server/db/migrate";

const serviceHost = "127.0.0.1";
const servicePort = Number(process.env.AXIOM_VERIFY_PG_PORT ?? 5432);
if (!Number.isInteger(servicePort) || servicePort < 1 || servicePort > 65535) throw new Error("Invalid verifier port.");
const databaseName = `axiom_verify_${randomBytes(5).toString("hex")}`;
const runtimeRole = `axiom_rt_${randomBytes(5).toString("hex")}`;
const runtimePassword = randomBytes(32).toString("hex");
const lockKey = 817244901;
const userA = randomUUID();
const userB = randomUUID();
const userC = randomUUID();
const userD = randomUUID();
const workspaceA = randomUUID();
const workspaceB = randomUUID();
const workspaceC = randomUUID();
const agentA = randomUUID();
const agentB = randomUUID();
const revokedWorkspace = randomUUID();
const verificationLog: string[] = [`PostgreSQL verifier started at ${new Date().toISOString()}.`];
const verificationReport = join(process.cwd(), "docs", "POSTGRES_REAL_SERVER_VERIFICATION.md");

function promptHidden(label: string): Promise<string> {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== "function") {
    throw new Error("Run this verifier in an interactive terminal so the password can be entered without echo.");
  }
  process.stdout.write(`${label}: `);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding("utf8");
  return new Promise((resolve, reject) => {
    let value = "";
    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === "\u0003") {
          process.stdin.off("data", onData);
          process.stdin.setRawMode(false);
          process.stdout.write("\nCancelled.\n");
          reject(new Error("Password prompt cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          process.stdin.off("data", onData);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") value = value.slice(0, -1);
        else value += character;
      }
    };
    process.stdin.on("data", onData);
  });
}

function assertPass(condition: unknown, label: string): void {
  if (!condition) {
    verificationLog.push(`FAIL ${label}`);
    throw new Error(label);
  }
  recordPass(label);
}

function recordPass(label: string): void {
  verificationLog.push(`PASS ${label}`);
  console.info(`PASS ${label}`);
}

async function persistVerificationLog(): Promise<void> {
  await mkdir(join(process.cwd(), "docs"), { recursive: true });
  await appendFile(verificationReport, `\n## Run ${new Date().toISOString()}\n\n${verificationLog.join("\n")}\n`, "utf8");
}

function urlFor(user: string, password: string, database: string): string {
  const url = new URL(`postgresql://${user}@${serviceHost}:${servicePort}/${database}`);
  url.password = password;
  return url.toString();
}

async function checkMigrationRunner(connectionString: string, admin: Client): Promise<void> {
  const sourceRoot = process.cwd();
  const tempRoot = await mkdtemp(join(tmpdir(), "axiom-pg-migration-"));
  const migrationDir = join(tempRoot, "db", "migrations");
  await mkdir(migrationDir, { recursive: true });
  const firstMigration = await readFile(join(sourceRoot, "db", "migrations", "0001_workspace_security.sql"), "utf8");
  await writeFile(join(migrationDir, "0001_workspace_security.sql"), firstMigration, "utf8");
  const broken = "CREATE TABLE axiom.migration_probe (id integer); SELECT 1 / 0;\n";
  const repaired = "CREATE TABLE axiom.migration_probe (id integer);\n";
  try {
    await writeFile(join(migrationDir, "0002_probe.sql"), broken, "utf8");
    process.chdir(tempRoot);
    await assert.rejects(() => applyMigrations(connectionString));
    const absent = await admin.query("SELECT to_regclass('axiom.migration_probe') AS relation");
    assert.equal(absent.rows[0].relation, null, "failed migration should roll back DDL");
    recordPass("failed migration rolled back cleanly");

    await writeFile(join(migrationDir, "0002_probe.sql"), repaired, "utf8");
    await applyMigrations(connectionString);
    const created = await admin.query("SELECT to_regclass('axiom.migration_probe') AS relation");
    assert.equal(created.rows[0].relation, "axiom.migration_probe");
    recordPass("failed migration recovered after repair");

    await writeFile(join(migrationDir, "0002_probe.sql"), `${repaired}-- changed\n`, "utf8");
    await assert.rejects(() => applyMigrations(connectionString), /checksum changed/);
    recordPass("applied migration checksum drift rejected");
  } finally {
    process.chdir(sourceRoot);
    await rm(tempRoot, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const postgresPassword = process.env.AXIOM_VERIFY_PG_PASSWORD ?? await promptHidden("Enter the local PostgreSQL postgres account password (hidden; never logged)");
  if (!postgresPassword) throw new Error("An empty PostgreSQL password is not accepted by this verifier.");

  const admin = new Client({ host: serviceHost, port: servicePort, user: "postgres", password: postgresPassword, database: "postgres", connectionTimeoutMillis: 5000 });
  let databaseCreated = false;
  let runtimeRoleCreated = false;
  let pool: Pool | undefined;
  let adminDb: Client | undefined;
  try {
    await admin.connect();
    const server = await admin.query("SELECT current_setting('server_version') AS version, current_setting('server_version_num')::int AS version_num");
    const version = server.rows[0] as { version: string; version_num: number };
    assertPass(version.version_num >= 180000 && version.version_num < 190000, `real PostgreSQL 18 server detected (${version.version})`);

    await admin.query(`CREATE DATABASE "${databaseName}"`);
    databaseCreated = true;
    const migrationUrl = urlFor("postgres", postgresPassword, databaseName);
    await applyMigrations(migrationUrl);
    await applyMigrations(migrationUrl);
    recordPass("fresh verifier database created and all current migrations applied twice");

    const adminDbUrl = urlFor("postgres", postgresPassword, databaseName);
    adminDb = new Client({ connectionString: adminDbUrl });
    await adminDb.connect();
    const appliedMigrations = await adminDb.query("SELECT name, sha256 FROM public.axiom_migrations ORDER BY name");
    const migrationNames = (await readdir(join(process.cwd(), "db", "migrations")))
      .filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/i.test(name)).sort();
    const expectedMigrations = await Promise.all(migrationNames.map(async (name) => ({
      name,
      sha256: createHash("sha256").update(await readFile(join(process.cwd(), "db", "migrations", name))).digest("hex"),
    })));
    assertPass(appliedMigrations.rowCount === migrationNames.length && JSON.stringify(appliedMigrations.rows) === JSON.stringify(expectedMigrations), "all migration versions and SHA-256 checksums match the current source");
    const advisoryA = await adminDb.query("SELECT pg_try_advisory_lock($1) AS acquired", [lockKey]);
    assert.equal(advisoryA.rows[0].acquired, true);
    const contender = new Client({ connectionString: adminDbUrl });
    await contender.connect();
    try {
      const advisoryB = await contender.query("SELECT pg_try_advisory_lock($1) AS acquired", [lockKey]);
      assert.equal(advisoryB.rows[0].acquired, false);
      await adminDb.query("SELECT pg_advisory_unlock($1)", [lockKey]);
      const advisoryRetry = await contender.query("SELECT pg_try_advisory_lock($1) AS acquired", [lockKey]);
      assert.equal(advisoryRetry.rows[0].acquired, true);
      await contender.query("SELECT pg_advisory_unlock($1)", [lockKey]);
      recordPass("advisory lock excludes a concurrent migration runner and releases");
    } finally {
      await contender.end();
    }

    await adminDb.query("INSERT INTO axiom.users (id, issuer, subject) VALUES ($1, 'https://issuer.example.test/', 'subject-a'), ($2, 'https://issuer.example.test/', 'subject-b'), ($3, 'https://issuer.example.test/', 'subject-c'), ($4, 'https://issuer.example.test/', 'subject-disabled')", [userA, userB, userC, userD]);
    await adminDb.query("UPDATE axiom.users SET disabled_at = now() WHERE id = $1", [userD]);
    await adminDb.query("INSERT INTO axiom.workspaces (id, name) VALUES ($1, 'Synthetic A'), ($2, 'Synthetic B'), ($3, 'Revoked membership'), ($4, 'Synthetic C')", [workspaceA, workspaceB, revokedWorkspace, workspaceC]);
    await adminDb.query("INSERT INTO axiom.memberships (workspace_id, user_id, role, revoked_at) VALUES ($1, $2, 'admin', NULL), ($3, $4, 'operator', NULL), ($5, $4, 'auditor', now()), ($6, $7, 'auditor', NULL)", [workspaceA, userA, workspaceB, userB, revokedWorkspace, workspaceC, userC]);
    await adminDb.query("INSERT INTO axiom.agents (id, workspace_id, name, created_by) VALUES ($1, $2, 'Synthetic Agent A', $3), ($4, $5, 'Synthetic Agent B', $6)", [agentA, workspaceA, userA, agentB, workspaceB, userB]);

    await adminDb.query(`CREATE ROLE "${runtimeRole}" LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD '${runtimePassword}'`);
    runtimeRoleCreated = true;
    await adminDb.query(`GRANT axiom_app TO "${runtimeRole}"`);

    const roleCheck = await adminDb.query(`
      SELECT r.rolcanlogin, r.rolsuper, r.rolbypassrls, r.rolinherit,
             pg_has_role(r.oid, 'axiom_app', 'MEMBER') AS is_app_member,
             has_table_privilege(r.oid, 'axiom.workspaces', 'SELECT') AS can_select,
             has_table_privilege(r.oid, 'axiom.workspaces', 'INSERT') AS can_insert,
             has_table_privilege(r.oid, 'axiom.workspaces', 'UPDATE') AS can_update,
             has_table_privilege(r.oid, 'axiom.workspaces', 'DELETE') AS can_delete
      FROM pg_roles r WHERE r.rolname = $1
    `, [runtimeRole]);
    const runtime = roleCheck.rows[0] as Record<string, boolean>;
    assertPass(runtime.rolcanlogin && !runtime.rolsuper && !runtime.rolbypassrls && !runtime.rolinherit && runtime.is_app_member, "runtime login is non-superuser, non-BYPASSRLS, NOINHERIT, and a member of axiom_app");
    assertPass(!runtime.can_select && !runtime.can_insert && !runtime.can_update && !runtime.can_delete, "NOINHERIT login has no direct table privileges before SET ROLE");

    const appRole = await adminDb.query(`
      SELECT r.rolcanlogin, r.rolsuper, r.rolbypassrls,
             has_table_privilege('axiom_app', 'axiom.users', 'SELECT') AS can_read_users,
             (has_table_privilege('axiom_app', 'axiom.users', 'INSERT') OR has_table_privilege('axiom_app', 'axiom.users', 'UPDATE') OR has_table_privilege('axiom_app', 'axiom.users', 'DELETE') OR has_table_privilege('axiom_app', 'axiom.users', 'TRUNCATE') OR has_table_privilege('axiom_app', 'axiom.users', 'REFERENCES') OR has_table_privilege('axiom_app', 'axiom.users', 'TRIGGER')) AS extra_users,
             has_table_privilege('axiom_app', 'axiom.workspaces', 'SELECT') AS can_read_workspaces,
             (has_table_privilege('axiom_app', 'axiom.workspaces', 'INSERT') OR has_table_privilege('axiom_app', 'axiom.workspaces', 'DELETE') OR has_table_privilege('axiom_app', 'axiom.workspaces', 'TRUNCATE') OR has_table_privilege('axiom_app', 'axiom.workspaces', 'REFERENCES') OR has_table_privilege('axiom_app', 'axiom.workspaces', 'TRIGGER')) AS extra_workspaces,
             has_column_privilege('axiom_app', 'axiom.workspaces', 'name', 'UPDATE') AS can_update_workspace_name,
             (has_column_privilege('axiom_app', 'axiom.workspaces', 'id', 'UPDATE') OR has_column_privilege('axiom_app', 'axiom.workspaces', 'created_at', 'UPDATE')) AS extra_workspace_update_columns,
             has_table_privilege('axiom_app', 'axiom.memberships', 'SELECT') AS can_read_memberships,
             (has_table_privilege('axiom_app', 'axiom.memberships', 'INSERT') OR has_table_privilege('axiom_app', 'axiom.memberships', 'UPDATE') OR has_table_privilege('axiom_app', 'axiom.memberships', 'DELETE') OR has_table_privilege('axiom_app', 'axiom.memberships', 'TRUNCATE') OR has_table_privilege('axiom_app', 'axiom.memberships', 'REFERENCES') OR has_table_privilege('axiom_app', 'axiom.memberships', 'TRIGGER')) AS extra_memberships
      FROM pg_roles r WHERE r.rolname = 'axiom_app'
    `);
    const restrictedApp = appRole.rows[0] as Record<string, boolean>;
    assertPass(appRole.rowCount === 1 && !restrictedApp.rolcanlogin && !restrictedApp.rolsuper && !restrictedApp.rolbypassrls, "axiom_app is NOLOGIN, NOSUPERUSER, and NOBYPASSRLS");
    const auditAccess = await adminDb.query(`
      SELECT has_table_privilege('axiom_app', 'axiom.audit_events', 'SELECT') AS can_read,
             has_column_privilege('axiom_app', 'axiom.audit_events', 'id', 'INSERT') AS can_insert_id,
             has_column_privilege('axiom_app', 'axiom.audit_events', 'action', 'INSERT') AS can_insert_action,
             has_column_privilege('axiom_app', 'axiom.audit_events', 'created_at', 'INSERT') AS can_insert_created_at,
             (has_table_privilege('axiom_app', 'axiom.audit_events', 'UPDATE') OR has_table_privilege('axiom_app', 'axiom.audit_events', 'DELETE') OR has_table_privilege('axiom_app', 'axiom.audit_events', 'TRUNCATE')) AS can_mutate_history
    `);
    const audit = auditAccess.rows[0] as Record<string, boolean>;
    assertPass(restrictedApp.can_read_users && restrictedApp.can_read_workspaces && restrictedApp.can_read_memberships && !restrictedApp.extra_users && !restrictedApp.extra_workspaces && !restrictedApp.extra_memberships && restrictedApp.can_update_workspace_name && !restrictedApp.extra_workspace_update_columns, "axiom_app keeps read grants and only name-column workspace update");
    assertPass(audit.can_read && audit.can_insert_id && audit.can_insert_action && !audit.can_insert_created_at && !audit.can_mutate_history, "axiom_app can read audit and insert only explicit fields without editing history");
    const schemaAccess = await adminDb.query(`
      SELECT has_schema_privilege('axiom_app', 'axiom', 'USAGE') AS app_usage,
             has_schema_privilege('axiom_app', 'axiom', 'CREATE') AS app_create,
             n.nspacl
      FROM pg_namespace n WHERE n.nspname = 'axiom'
    `);
    const appSchema = schemaAccess.rows[0] as { app_usage: boolean; app_create: boolean; nspacl: string | null };
    assertPass(appSchema.app_usage && !appSchema.app_create, "axiom_app has schema USAGE but not CREATE");
    const publicSchemaGrants = await adminDb.query(`
      SELECT a.privilege_type FROM pg_namespace n
      CROSS JOIN LATERAL aclexplode(COALESCE(n.nspacl, acldefault('n', n.nspowner))) a
      WHERE n.nspname = 'axiom' AND a.grantee = 0
    `);
    assertPass(publicSchemaGrants.rowCount === 0, "PUBLIC has no axiom schema privileges");
    const publicTableGrants = await adminDb.query(`
      SELECT c.relname, a.privilege_type
      FROM pg_class c
      CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
      WHERE c.relnamespace = 'axiom'::regnamespace
        AND c.relkind IN ('r', 'p') AND a.grantee = 0
    `);
    assertPass(publicTableGrants.rowCount === 0, "PUBLIC has no table privileges in the axiom schema");
    await adminDb.query("SET ROLE axiom_owner");
    try {
      await adminDb.query("CREATE TABLE axiom.default_privilege_probe (id integer)");
    } finally {
      await adminDb.query("RESET ROLE");
    }
    const futureTableGrants = await adminDb.query(`
      SELECT has_table_privilege('axiom_app', 'axiom.default_privilege_probe', 'SELECT') AS app_select,
             (SELECT count(*) FROM pg_class c
              CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
              WHERE c.oid = 'axiom.default_privilege_probe'::regclass AND a.grantee = 0) AS public_count
    `);
    assertPass(!futureTableGrants.rows[0].app_select && Number(futureTableGrants.rows[0].public_count) === 0, "future axiom_owner tables receive no default app or PUBLIC grants");
    await adminDb.query("DROP TABLE axiom.default_privilege_probe");
    const probeGone = await adminDb.query("SELECT to_regclass('axiom.default_privilege_probe') AS relation");
    assertPass(probeGone.rows[0].relation === null, "temporary default-privilege probe is removed before protected-table inventory");
    const functionGrants = await adminDb.query(`
      SELECT has_function_privilege('axiom_app', 'axiom.current_user_id()', 'EXECUTE') AS app_execute,
             has_function_privilege('axiom_app', 'axiom.consume_rate_limit(text, integer, integer)', 'EXECUTE') AS rate_limit_execute,
             (SELECT count(*) FROM pg_proc p
              CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
              WHERE p.oid = 'axiom.current_user_id()'::regprocedure AND a.grantee = 0) AS public_grants
    `);
    assertPass(functionGrants.rows[0].app_execute && functionGrants.rows[0].rate_limit_execute && Number(functionGrants.rows[0].public_grants) === 0, "axiom_app alone has EXECUTE on the tenant-context and shared rate-limit functions");
    const rateLimitAccess = await adminDb.query(`
      SELECT has_table_privilege('axiom_app', 'axiom.rate_limit_buckets', 'SELECT') AS app_select,
             has_table_privilege('axiom_app', 'axiom.rate_limit_buckets', 'INSERT') AS app_insert,
             has_table_privilege('axiom_app', 'axiom.rate_limit_buckets', 'UPDATE') AS app_update,
             has_table_privilege('axiom_app', 'axiom.rate_limit_buckets', 'DELETE') AS app_delete,
             (SELECT count(*)
              FROM pg_class c
              CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
              WHERE c.oid = 'axiom.rate_limit_buckets'::regclass AND a.grantee = 0) AS public_grants
    `);
    const rateLimitPrivileges = rateLimitAccess.rows[0] as Record<string, boolean | string>;
    assertPass(!rateLimitPrivileges.app_select && !rateLimitPrivileges.app_insert && !rateLimitPrivileges.app_update && !rateLimitPrivileges.app_delete && Number(rateLimitPrivileges.public_grants) === 0, "shared rate-limit table is not directly readable or writable by axiom_app or PUBLIC");
    const tables = await adminDb.query(`
      SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity, pg_get_userbyid(c.relowner) AS owner
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'axiom' AND c.relkind IN ('r', 'p') AND c.relname <> 'rate_limit_buckets'
    `);
    assertPass((tables.rowCount ?? 0) >= 15 && tables.rows.every((row) => row.relrowsecurity && row.relforcerowsecurity && row.owner === "axiom_owner"), "all migrated tenant tables are forced-RLS and owned by axiom_owner");

    const appendOnly = await adminDb.query(`
      SELECT has_table_privilege('axiom_app', 'axiom.audit_events', 'UPDATE') AS audit_update,
             has_table_privilege('axiom_app', 'axiom.audit_events', 'DELETE') AS audit_delete,
             has_table_privilege('axiom_app', 'axiom.decision_events', 'UPDATE') AS decision_event_update,
             has_table_privilege('axiom_app', 'axiom.decision_events', 'DELETE') AS decision_event_delete,
             has_table_privilege('axiom_app', 'axiom.decision_commitments', 'UPDATE') AS commitment_update,
             has_table_privilege('axiom_app', 'axiom.decision_commitments', 'DELETE') AS commitment_delete,
             has_table_privilege('axiom_app', 'axiom.anchor_outbox_attempts', 'UPDATE') AS attempt_update,
             has_table_privilege('axiom_app', 'axiom.anchor_outbox_attempts', 'DELETE') AS attempt_delete,
             has_table_privilege('axiom_app', 'public.axiom_migrations', 'SELECT') AS app_migration_history_read
    `);
    const immutable = appendOnly.rows[0] as Record<string, boolean>;
    assertPass(Object.values(immutable).every((allowed) => !allowed), "audit, decision events, commitments, anchor attempts, and migration history are not mutable/readable by axiom_app");

    const runtimeUrl = urlFor(runtimeRole, runtimePassword, databaseName);
    pool = new Pool({ connectionString: runtimeUrl, max: 1, connectionTimeoutMillis: 5000 });
    const scoped = await pool.connect();
    try {
      await assert.rejects(() => scoped.query("SELECT id FROM axiom.workspaces"), (error: { code?: string }) => error.code === "42501");
      await assert.rejects(() => scoped.query("SELECT bucket_key FROM axiom.rate_limit_buckets"), (error: { code?: string }) => error.code === "42501");
      recordPass("runtime login cannot access application tables before SET ROLE");
      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userA, workspaceA]);
      await scoped.query("SELECT set_config('axiom.auth_issuer', $1, true), set_config('axiom.auth_subject', $2, true)", ["https://issuer.example.test/", "subject-a"]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      const mappedUsers = await scoped.query("SELECT id FROM axiom.users WHERE issuer = $1 AND subject = $2", ["https://issuer.example.test/", "subject-a"]);
      assert.deepEqual(mappedUsers.rows.map((row) => row.id), [userA]);
      const otherIdentity = await scoped.query("SELECT id FROM axiom.users WHERE issuer = $1 AND subject = $2", ["https://issuer.example.test/", "subject-b"]);
      assert.equal(otherIdentity.rowCount, 0);
      const disabledIdentity = await scoped.query("SELECT id FROM axiom.users WHERE issuer = $1 AND subject = $2", ["https://issuer.example.test/", "subject-disabled"]);
      assert.equal(disabledIdentity.rowCount, 0);
      const ownWorkspace = await scoped.query("SELECT id FROM axiom.workspaces ORDER BY id");
      assert.deepEqual(ownWorkspace.rows.map((row) => row.id), [workspaceA]);
      const ownMembership = await scoped.query("SELECT workspace_id FROM axiom.memberships ORDER BY workspace_id");
      assert.deepEqual(ownMembership.rows.map((row) => row.workspace_id), [workspaceA]);
      await scoped.query("COMMIT");
      recordPass("verified external identity maps only to its active user; disabled and other identities are hidden");
      recordPass("selected tenant and self-membership reads succeed");

      const contextAfterCommit = await scoped.query("SELECT NULLIF(current_setting('axiom.user_id', true), '') AS user_id, NULLIF(current_setting('axiom.workspace_id', true), '') AS workspace_id");
      assert.equal(contextAfterCommit.rows[0].user_id, null);
      assert.equal(contextAfterCommit.rows[0].workspace_id, null);
      recordPass("transaction-local tenant context clears after commit on reused connection");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userA, workspaceA]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      await scoped.query("ROLLBACK");
      const contextAfterRollback = await scoped.query("SELECT NULLIF(current_setting('axiom.user_id', true), '') AS user_id, NULLIF(current_setting('axiom.workspace_id', true), '') AS workspace_id");
      assert.equal(contextAfterRollback.rows[0].user_id, null);
      assert.equal(contextAfterRollback.rows[0].workspace_id, null);
      recordPass("transaction-local tenant context clears after rollback on reused connection");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userA, workspaceB]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      const otherTenant = await scoped.query("SELECT id FROM axiom.workspaces WHERE id = $1", [workspaceB]);
      assert.equal(otherTenant.rowCount, 0);
      const foreignMembership = await scoped.query("SELECT workspace_id FROM axiom.memberships WHERE user_id = $1", [userB]);
      assert.equal(foreignMembership.rowCount, 0);
      const foreignAgent = await scoped.query("SELECT id FROM axiom.agents WHERE id = $1", [agentB]);
      assert.equal(foreignAgent.rowCount, 0);
      await scoped.query("COMMIT");
      recordPass("cross-tenant workspace, membership, and agent reads are denied");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userA, workspaceA]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      await scoped.query("RESET axiom.workspace_id");
      const missingContext = await scoped.query("SELECT id FROM axiom.workspaces");
      assert.equal(missingContext.rowCount, 0, "missing workspace context must expose no workspaces");
      const missingAgentContext = await scoped.query("SELECT id FROM axiom.agents");
      assert.equal(missingAgentContext.rowCount, 0, "missing workspace context must expose no agents");
      await scoped.query("ROLLBACK");
      recordPass("missing workspace context denies workspace and agent reads");

      await scoped.query("BEGIN");
      await scoped.query("SET LOCAL ROLE axiom_app");
      await assert.rejects(() => scoped.query("INSERT INTO axiom.workspaces (id, name) VALUES ($1, 'forbidden')", [randomUUID()]), (error: { code?: string }) => error.code === "42501");
      await scoped.query("ROLLBACK");
      recordPass("workspace insert denied because no runtime insert grant exists");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userA, workspaceA]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      const changed = await scoped.query("UPDATE axiom.workspaces SET name = 'Admin updated synthetic' WHERE id = $1 RETURNING name", [workspaceA]);
      assert.equal(changed.rowCount, 1);
      await scoped.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, 'workspace.name.updated', $4)", [randomUUID(), workspaceA, userA, workspaceA]);
      const ownAudit = await scoped.query("SELECT action FROM axiom.audit_events WHERE workspace_id = $1", [workspaceA]);
      assert.equal(ownAudit.rowCount, 1);
      await scoped.query("COMMIT");
      recordPass("Admin can update workspace name and append an audit event under forced RLS");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userB, workspaceB]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      const operatorUpdate = await scoped.query("UPDATE axiom.workspaces SET name = 'forbidden' WHERE id = $1 RETURNING id", [workspaceB]);
      assert.equal(operatorUpdate.rowCount, 0);
      await assert.rejects(() => scoped.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, 'workspace.name.updated', $4)", [randomUUID(), workspaceB, userB, workspaceB]), (error: { code?: string }) => error.code === "42501");
      await scoped.query("ROLLBACK");
      recordPass("Operator cannot update workspace settings or append admin-only audit events");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userC, workspaceC]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      const auditorUpdate = await scoped.query("UPDATE axiom.workspaces SET name = 'forbidden' WHERE id = $1 RETURNING id", [workspaceC]);
      assert.equal(auditorUpdate.rowCount, 0);
      await assert.rejects(() => scoped.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, 'workspace.name.updated', $4)", [randomUUID(), workspaceC, userC, workspaceC]), (error: { code?: string }) => error.code === "42501");
      await scoped.query("ROLLBACK");
      recordPass("Auditor cannot update workspace settings or append audit events at the database layer");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userA, workspaceB]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      const foreignUpdate = await scoped.query("UPDATE axiom.workspaces SET name = 'cross tenant' WHERE id = $1 RETURNING id", [workspaceB]);
      assert.equal(foreignUpdate.rowCount, 0);
      await scoped.query("ROLLBACK");
      recordPass("workspace update policy denies cross-tenant writes");

      await scoped.query("BEGIN");
      await scoped.query("SELECT set_config('axiom.user_id', $1, true), set_config('axiom.workspace_id', $2, true)", [userA, revokedWorkspace]);
      await scoped.query("SET LOCAL ROLE axiom_app");
      const revoked = await scoped.query("SELECT workspace_id FROM axiom.memberships WHERE workspace_id = $1", [revokedWorkspace]);
      assert.equal(revoked.rowCount, 0);
      await scoped.query("ROLLBACK");
      recordPass("revoked membership is not visible to runtime role");

      const rateLimitKey = `postgres-verifier:${randomUUID()}`;
      const consume = async (): Promise<{ allowed: boolean; retry_after_seconds: number; remaining: number }> => {
        const client = new Client({ connectionString: runtimeUrl });
        await client.connect();
        try {
          await client.query("BEGIN");
          await client.query("SET LOCAL ROLE axiom_app");
          const result = await client.query("SELECT allowed, retry_after_seconds, remaining FROM axiom.consume_rate_limit($1, 2, 60)", [rateLimitKey]);
          await client.query("COMMIT");
          return result.rows[0] as { allowed: boolean; retry_after_seconds: number; remaining: number };
        } catch (error) {
          await client.query("ROLLBACK").catch(() => undefined);
          throw error;
        } finally {
          await client.end();
        }
      };
      const rateLimitResults = await Promise.all(Array.from({ length: 5 }, () => consume()));
      const allowedCount = rateLimitResults.filter((result) => result.allowed).length;
      const denied = rateLimitResults.filter((result) => !result.allowed);
      assert.equal(allowedCount, 2);
      assert.equal(denied.length, 3);
      assert(denied.every((result) => result.retry_after_seconds >= 1 && result.remaining === 0));
      recordPass("shared PostgreSQL rate limiter is atomic under concurrent requests and returns retry-after data for 429 handling");
    } finally {
      scoped.release();
    }
    await pool.end();
    pool = undefined;

    await checkMigrationRunner(adminDbUrl, adminDb);
    await Promise.all([applyMigrations(adminDbUrl), applyMigrations(adminDbUrl)]);
    recordPass("concurrent migration runners serialize and remain idempotent");
    // Exercise real repositories and role checks with in-memory synthetic identities.
    // The verifier never accepts Auth0 sessions or creates an HTTP listener.
    await adminDb.query("INSERT INTO axiom.memberships (workspace_id,user_id,role) VALUES ($1,$2,'operator'), ($1,$3,'auditor')", [workspaceA, userB, userC]);
    process.env.DATABASE_URL = runtimeUrl;
    const origin = "http://127.0.0.1:3000";
    const ledger = new PostgresDecisionLedgerRepository();
    const credentials = new PostgresAgentCredentialRepository();
    const commitments = new PostgresCommitmentRepository();
    const identity = (userId: string) => ({ userId, issuer: "https://issuer.example.test/", subject: userId === userA ? "subject-a" : userId === userB ? "subject-b" : "subject-c" });
    const adminPrincipal = { ...identity(userA), workspaceId: workspaceA, role: "admin" as const };
    const handlers = (userId: string) => createApiHandlers({
      appOrigin: origin, identityVerifier: { verify: async () => identity(userId) },
      memberships: new PostgresIdentityRepository(), workspaceRepository: new PostgresWorkspaceRepository(),
      decisionLedgerRepository: ledger, agentCredentialRepository: credentials, agentSubmissionRepository: ledger,
      commitmentRepository: commitments, rateLimiter: new PostgresRateLimiter(),
      anchorWorker: { processNext: async () => { throw new Error("Signing forbidden in verifier"); },
        reconcileNext: async () => { throw new Error("RPC forbidden in verifier"); } },
    });
    try {
      const operator = handlers(userB);
      const auditor = handlers(userC);
      await ledger.savePolicy(adminPrincipal, policy);
      for (const [userId, role] of [[userB, "operator"], [userC, "auditor"]] as const) {
        const simulated = await ledger.simulatePolicy({ ...identity(userId), workspaceId: workspaceA, role },
          { agentId: agentA, currency: "USD", amountMinor: "300000", actionCategory: "purchase" });
        assert.equal(simulated?.outcome, "human_review_required", role + " can simulate the active policy");
      }
      const { credential, oneTimeToken } = await credentials.issue(adminPrincipal, agentA, "Synthetic test", new Date(Date.now() + 3600000));
      const key = randomUUID();
      const send = () => operator.createAgentDecision(agentRequest(oneTimeToken, key));
      const submissions = await Promise.all([send(), send()]);
      assert.deepEqual(submissions.map(r => r.status).sort(), [200, 201]);
      const [one, two] = await Promise.all(submissions.map(r => r.json()));
      const id = one.decision.id;
      assert.equal(id, two.decision.id);
      assert.equal(one.decision.submissionSource, "agent");
      recordPass("scoped agent submission and concurrent replay create a single decision");
      const action = () => new Request(origin, { method: "POST", headers: { origin, "Content-Type": "application/json" },
        body: JSON.stringify({ decision: "approve", reason: "Synthetic test only" }) });
      assert.equal((await auditor.evaluateDecision(action(), workspaceA, id)).status, 403);
      const evaluated = await operator.evaluateDecision(action(), workspaceA, id);
      assert.equal(evaluated.status, 200, "operator evaluation");
      assert.equal((await evaluated.json()).decision.status, "human_review_required");
      assert.equal((await auditor.authorizeDecision(action(), workspaceA, id)).status, 403);
      assert.equal((await handlers(userA).authorizeDecision(action(), workspaceA, id)).status, 403);
      assert.equal((await operator.authorizeDecision(action(), workspaceA, id)).status, 200);
      assert.equal((await operator.authorizeDecision(action(), workspaceA, id)).status, 409);
      const inspected = await auditor.getDecision(new Request(origin), workspaceA, id);
      assert.equal(inspected.status, 200);
      const recorded = (await inspected.json()).decision;
      assert.equal(recorded.status, "authorized");
      assert.equal(recorded.policyVersion, 1);
      const commitKey = randomUUID();
      const saved = await commitments.create(adminPrincipal, id, commitKey);
      assert.ok(saved?.commitment.integrityVerified);
      assert.equal(saved.commitment.outbox.state, "queued");
      assert.equal((await commitments.create(adminPrincipal, id, commitKey))?.replayed, true);
      const bundle = await commitments.getPrivateProofBundle(adminPrincipal, saved.commitment.id);
      assert.equal(verifyProofBundle(bundle).status, "verified");
      recordPass("synthetic decision snapshot verifies independently and commitment replay leaves one queued job");
      recordPass("Operator evaluates and authorizes once, Auditor reads but cannot approve");
      await credentials.revoke(adminPrincipal, agentA, credential.id);
      assert.equal((await send()).status, 401);
      recordPass("revoked agent cannot replay a previous request");

      // Observe actual lock contention instead of inferring ordering from a timer.
      const blocker = adminDb;
      const keyName = "axiom:policy:" + workspaceA.toLowerCase();
      const simulate = () => ledger.simulatePolicy({ ...identity(userB), workspaceId: workspaceA, role: "operator" },
        { agentId: agentA, currency: "USD", amountMinor: "300000", actionCategory: "purchase" });
      async function waitForBlockedPolicyQuery() {
        for (let i = 0; i < 100; i++) {
          const waiting = await blocker.query(`SELECT 1 FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event = 'advisory'
              AND pg_backend_pid() = ANY(pg_blocking_pids(pid))`);
          if (waiting.rowCount) return;
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        throw new Error("Policy query did not wait for its workspace lock");
      }

      await blocker.query("BEGIN");
      try {
        await blocker.query("SELECT pg_advisory_xact_lock_shared(hashtextextended($1, 0))", [keyName]);
        assert.equal((await simulate())?.policy?.version, 1);
        const edit = ledger.savePolicy(adminPrincipal, { ...policy, name: "Revised procurement" });
        try { await waitForBlockedPolicyQuery(); }
        finally { await blocker.query("COMMIT"); }
        assert.equal((await edit).version, 2);
      } catch (error) {
        await blocker.query("ROLLBACK");
        throw error;
      }
      recordPass("shared policy reads coexist and block an Admin edit until commit");

      await blocker.query("BEGIN");
      await blocker.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [keyName]);
      const pendingRead = simulate();
      try { await waitForBlockedPolicyQuery(); }
      finally { await blocker.query("ROLLBACK"); }
      assert.equal((await pendingRead)?.policy?.version, 2);
      assert.equal((await ledger.getDecision(adminPrincipal, id))?.policyVersion, 1);
      recordPass("exclusive policy lock releases on rollback and prior decisions retain their pinned version");
    } finally {
      await getPool().end();
    }
    recordPass("completed real PostgreSQL verification matrix");
  } finally {
    if (pool) await pool.end().catch(() => verificationLog.push("FAIL runtime connection pool cleanup"));
    if (adminDb) await adminDb.end().catch(() => verificationLog.push("FAIL database admin connection cleanup"));
    if (databaseCreated) {
      try {
        await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
        verificationLog.push("PASS verifier-owned synthetic database cleanup");
        console.info("Cleaned up the verifier's uniquely named synthetic test database.");
      } catch {
        verificationLog.push("FAIL verifier-owned synthetic database cleanup");
      }
    }
    if (runtimeRoleCreated) {
      try {
        await admin.query(`DROP ROLE IF EXISTS "${runtimeRole}"`);
        verificationLog.push("PASS verifier-owned runtime login cleanup");
      } catch {
        verificationLog.push("FAIL verifier-owned runtime login cleanup");
      }
    }
    await admin.end().catch(() => undefined);
    console.info("Verifier finished; credentials were not written to files, logs, or command arguments.");
    await persistVerificationLog().catch(() => console.error("Could not persist sanitized PostgreSQL verification log."));
  }
}

main().catch((error: unknown) => {
  console.error("PostgreSQL verification failed. Review the named check; no connection string or password is shown.");
  console.error(error instanceof Error ? error.message : "Unknown error.");
  if (!verificationLog.some((line) => line.startsWith("FAIL "))) verificationLog.push("FAIL verifier aborted; see interactive console for error detail.");
  void persistVerificationLog().catch(() => console.error("Could not persist sanitized PostgreSQL verification log."));
  process.exitCode = 1;
});
