import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

test("default-privilege probe is removed before protected-table RLS inventory", async () => {
  const verifier = await readFile(join(process.cwd(), "scripts", "verify-postgres.ts"), "utf8");
  const probeCreation = verifier.indexOf("CREATE TABLE axiom.default_privilege_probe");
  const probeCheck = verifier.indexOf("futureTableGrants.rows[0].app_select");
  const probeDrop = verifier.indexOf("DROP TABLE axiom.default_privilege_probe");
  const probeAbsenceCheck = verifier.indexOf("to_regclass('axiom.default_privilege_probe')");
  const protectedTableInventory = verifier.indexOf("const tables = await adminDb.query");

  assert.ok(probeCreation >= 0);
  assert.ok(probeCheck > probeCreation);
  assert.ok(probeDrop > probeCheck);
  assert.ok(probeAbsenceCheck > probeDrop);
  assert.ok(protectedTableInventory > probeAbsenceCheck);
});

test("PostgreSQL audit verifier fixtures honor the required target_id contract", async () => {
  const verifier = await readFile(join(process.cwd(), "scripts", "verify-postgres.ts"), "utf8");
  const migration = await readFile(join(process.cwd(), "db", "migrations", "0004_agents_workspace_management.sql"), "utf8");
  const repository = await readFile(join(process.cwd(), "src", "server", "db", "postgres-workspace-repository.ts"), "utf8");
  const insertColumns = [...verifier.matchAll(/INSERT INTO axiom\.audit_events \(([^)]+)\) VALUES/g)].map((match) => match[1]);

  assert.equal(insertColumns.length, 3, "Admin, Operator, and Auditor audit attempts are covered");
  assert.ok(insertColumns.every((columns) => columns.split(",").map((column) => column.trim()).includes("target_id")));
  assert.match(verifier, /\[randomUUID\(\), workspaceA, userA, workspaceA\]/);
  assert.match(verifier, /\[randomUUID\(\), workspaceB, userB, workspaceB\]/);
  assert.match(verifier, /\[randomUUID\(\), workspaceC, userC, workspaceC\]/);
  assert.match(migration, /ALTER COLUMN target_id SET NOT NULL/);
  assert.match(repository, /appendAudit\(client, principal, "workspace\.name\.updated", principal\.workspaceId\)/);
});
