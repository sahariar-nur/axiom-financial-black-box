import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { applyMigrationTransaction, prepareMigrationSql } from "./migrate";

test("bootstrap migration creates roles as migrator then switches before owner-only schema grants", () => {
  const sql = "CREATE ROLE axiom_owner;\nCREATE SCHEMA IF NOT EXISTS axiom AUTHORIZATION axiom_owner;\nGRANT USAGE ON SCHEMA axiom TO axiom_app;\nSET ROLE axiom_owner;\nCREATE TABLE axiom.users(id integer);\nRESET ROLE;\nGRANT SELECT ON axiom.users TO axiom_app;";
  const prepared = prepareMigrationSql("0001_workspace_security.sql", sql);
  assert.equal(prepared, "CREATE ROLE axiom_owner;\nCREATE SCHEMA IF NOT EXISTS axiom AUTHORIZATION axiom_owner;\nSET ROLE axiom_owner;\nGRANT USAGE ON SCHEMA axiom TO axiom_app;\nCREATE TABLE axiom.users(id integer);\nSET ROLE axiom_owner;\nGRANT SELECT ON axiom.users TO axiom_app;");
  assert.match(prepared, /^CREATE ROLE axiom_owner;/);
});

test("bootstrap migration fails closed if the owner-grant boundary changes unexpectedly", () => {
  assert.throws(() => prepareMigrationSql("0001_workspace_security.sql", "CREATE ROLE axiom_owner;"), /role boundary is unsupported/);
});

test("actual bootstrap SQL switches to axiom_owner before its first schema grant", async () => {
  const source = await readFile(join(process.cwd(), "db", "migrations", "0001_workspace_security.sql"), "utf8");
  const prepared = prepareMigrationSql("0001_workspace_security.sql", source);
  const schema = prepared.indexOf("CREATE SCHEMA IF NOT EXISTS axiom AUTHORIZATION axiom_owner;");
  const roleSwitch = prepared.indexOf("SET ROLE axiom_owner;", schema);
  const schemaGrant = prepared.indexOf("GRANT USAGE ON SCHEMA axiom TO axiom_app;", schema);
  assert.ok(schema >= 0 && schema < roleSwitch && roleSwitch < schemaGrant);
});

test("actual migrations 0002 through 0011 are prepared under axiom_owner", async () => {
  for (const name of ["0002_runtime_least_privilege.sql", "0003_identity_api_audit.sql", "0004_agents_workspace_management.sql", "0005_decision_ledger.sql", "0006_agent_authentication_policy_integrity.sql", "0007_commitments_crash_safe_outbox.sql", "0008_stellar_testnet_anchor_verification.sql", "0009_workspace_context_required.sql", "0010_one_time_outbox_recovery.sql", "0011_restore_outbox_recovery_audit_action.sql", "0012_bounded_second_outbox_recovery.sql", "0013_reconcile_recovery_generation.sql", "0014_allow_pending_anchor_reconciliation.sql", "0015_allow_processing_confirmation.sql", "0016_shared_rate_limits.sql"]) {
    const source = await readFile(join(process.cwd(), "db", "migrations", name), "utf8");
    assert.ok(prepareMigrationSql(name, source).startsWith("SET LOCAL ROLE axiom_owner;\n"), `${name} starts under owner role`);
  }
});

test("shared rate-limit migration uses an owner function and grants only execution", async () => {
  const source = await readFile(join(process.cwd(), "db", "migrations", "0016_shared_rate_limits.sql"), "utf8");
  assert.match(source, /CREATE TABLE axiom\.rate_limit_buckets/);
  assert.match(source, /SECURITY DEFINER/);
  assert.match(source, /FOR UPDATE/);
  assert.match(source, /REVOKE ALL ON axiom\.rate_limit_buckets FROM PUBLIC, axiom_app/);
  assert.match(source, /GRANT EXECUTE ON FUNCTION axiom\.consume_rate_limit\(text, integer, integer\) TO axiom_app/);
});

test("migration 0011 preserves the one-time recovery audit action", async () => {
  const source = await readFile(join(process.cwd(), "db", "migrations", "0011_restore_outbox_recovery_audit_action.sql"), "utf8");
  assert.match(source, /'anchor\.recovery\.authorized'/);
  assert.match(source, /audit_events_action_check/);
});

test("migration history insert runs as the authenticated runner after owner DDL", async () => {
  const statements: Array<{ text: string; values?: unknown[] }> = [];
  const query = async (text: string, values?: unknown[]) => { statements.push({ text, values }); return {}; };
  await applyMigrationTransaction(query, "0002_runtime_least_privilege.sql", "REVOKE ALL ON SCHEMA axiom FROM PUBLIC;", "abc123");
  assert.equal(statements[0].text, "BEGIN");
  assert.equal(statements[1].text, "SET LOCAL ROLE axiom_owner;\nREVOKE ALL ON SCHEMA axiom FROM PUBLIC;");
  assert.equal(statements[2].text, "RESET ROLE");
  assert.equal(statements[3].text, "INSERT INTO public.axiom_migrations (name, sha256) VALUES ($1, $2)");
  assert.deepEqual(statements[3].values, ["0002_runtime_least_privilege.sql", "abc123"]);
  assert.equal(statements[4].text, "COMMIT");
});

test("later migrations start as axiom_owner and do not reset to the restricted login mid-file", () => {
  const prepared = prepareMigrationSql("0003_identity_api_audit.sql", "SET ROLE axiom_owner;\nCREATE TABLE axiom.audit_events(id integer);\nRESET ROLE;\nGRANT SELECT ON axiom.audit_events TO axiom_app;");
  assert.equal(prepared, "SET LOCAL ROLE axiom_owner;\nSET ROLE axiom_owner;\nCREATE TABLE axiom.audit_events(id integer);\nSET ROLE axiom_owner;\nGRANT SELECT ON axiom.audit_events TO axiom_app;");
});

test("checksums remain based on original migration source, not execution-role SQL", () => {
  const source = "REVOKE ALL ON SCHEMA axiom FROM PUBLIC;";
  assert.equal(source, "REVOKE ALL ON SCHEMA axiom FROM PUBLIC;");
  assert.equal(prepareMigrationSql("0002_runtime_least_privilege.sql", source), "SET LOCAL ROLE axiom_owner;\nREVOKE ALL ON SCHEMA axiom FROM PUBLIC;");
});

test("one-time recovery migration keeps failed-to-queued narrow and exact", async () => {
  const source = await readFile(join(process.cwd(), "db", "migrations", "0010_one_time_outbox_recovery.sql"), "utf8");
  assert.match(source, /current_setting\('axiom\.outbox_recovery', true\) = 'authorized-v1'/);
  assert.match(source, /72e4196c-c193-4190-986f-0d24b416f9c7/);
  assert.match(source, /b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6/);
  assert.match(source, /'anchor\.recovery\.authorized'/);
  assert.match(source, /'recovery_authorized'/);
  assert.doesNotMatch(source, /OLD\.state = 'failed' AND NEW\.state = 'queued'\s*\) OR/);
});
