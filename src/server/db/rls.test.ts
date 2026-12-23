import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { hashAgentCredential } from "../auth/agent-credential";

const db = new PGlite();
const userA = "10000000-0000-4000-8000-000000000001";
const userB = "10000000-0000-4000-8000-000000000002";
const userC = "10000000-0000-4000-8000-000000000003";
const userD = "10000000-0000-4000-8000-000000000004";
const spaceA = "20000000-0000-4000-8000-000000000001";
const spaceB = "20000000-0000-4000-8000-000000000002";
const spaceC = "20000000-0000-4000-8000-000000000003";

before(async () => {
  await db.exec(await readFile("db/migrations/0001_workspace_security.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0002_runtime_least_privilege.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0003_identity_api_audit.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0004_agents_workspace_management.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0005_decision_ledger.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0006_agent_authentication_policy_integrity.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0007_commitments_crash_safe_outbox.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0008_stellar_testnet_anchor_verification.sql", "utf8"));
  await db.exec(await readFile("db/migrations/0009_workspace_context_required.sql", "utf8"));
  await db.exec(`
    INSERT INTO axiom.users (id, issuer, subject) VALUES
      ('${userA}', 'https://issuer.test/', 'a'), ('${userB}', 'https://issuer.test/', 'b'), ('${userC}', 'https://issuer.test/', 'c'), ('${userD}', 'https://issuer.test/', 'd');
    UPDATE axiom.users SET disabled_at = now() WHERE id = '${userD}';
    INSERT INTO axiom.workspaces (id, name) VALUES ('${spaceA}', 'A'), ('${spaceB}', 'B'), ('${spaceC}', 'C');
    INSERT INTO axiom.memberships (workspace_id, user_id, role) VALUES
      ('${spaceA}', '${userA}', 'admin'), ('${spaceB}', '${userB}', 'operator'), ('${spaceB}', '${userA}', 'admin'), ('${spaceC}', '${userC}', 'auditor'), ('${spaceC}', '${userA}', 'admin');
  `);
});
after(async () => { await db.close(); });

test("workspace reads are pinned to the active workspace context while self-memberships remain visible", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceA}',false);`);
  const rows = await db.query("SELECT id FROM axiom.workspaces ORDER BY id");
  const memberships = await db.query("SELECT workspace_id FROM axiom.memberships");
  assert.deepEqual((rows.rows as Array<{ id: string }>).map((r) => r.id), [spaceA]);
  assert.deepEqual((memberships.rows as Array<{ workspace_id: string }>).map((r) => r.workspace_id).sort(), [spaceA, spaceB, spaceC].sort());
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
});

test("workspace member directory RLS requires Admin or Auditor role context", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userB}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','operator',false);`);
  assert.equal((await db.query("SELECT user_id FROM axiom.memberships WHERE workspace_id = $1", [spaceB])).rowCount, 1);
  await db.exec(`SELECT set_config('axiom.user_id','${userC}',false); SELECT set_config('axiom.workspace_id','${spaceC}',false); SELECT set_config('axiom.workspace_role','auditor',false);`);
  assert.equal((await db.query("SELECT user_id FROM axiom.memberships WHERE workspace_id = $1", [spaceC])).rowCount, 2);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
});

test("missing tenant context denies protected workspace reads", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceA}',false); SELECT set_config('axiom.workspace_role','admin',false); RESET axiom.workspace_id;`);
  const rows = await db.query("SELECT id FROM axiom.workspaces");
  assert.equal(rows.rowCount, 0);
  await db.exec("RESET ROLE;");
});

test("the app role is non-owner and cannot bypass RLS", async () => {
  const result = await db.query("SELECT rolbypassrls, rolsuper FROM pg_roles WHERE rolname = 'axiom_app'");
  const role = result.rows[0] as { rolbypassrls: boolean; rolsuper: boolean };
  assert.equal(role.rolbypassrls, false);
  assert.equal(role.rolsuper, false);
  const owner = await db.query("SELECT pg_get_userbyid(relowner) AS owner FROM pg_class WHERE oid = 'axiom.workspaces'::regclass");
  assert.equal((owner.rows[0] as { owner: string }).owner, "axiom_owner");
});

test("the app role has only narrowly scoped grants", async () => {
  const result = await db.query(`
    SELECT has_table_privilege('axiom_app', 'axiom.workspaces', 'SELECT') AS can_read,
           has_table_privilege('axiom_app', 'axiom.workspaces', 'INSERT') AS can_insert,
           has_column_privilege('axiom_app', 'axiom.workspaces', 'name', 'UPDATE') AS can_update_name,
           has_column_privilege('axiom_app', 'axiom.workspaces', 'created_at', 'UPDATE') AS can_update_created_at,
           has_table_privilege('axiom_app', 'axiom.workspaces', 'DELETE') AS can_delete,
           has_schema_privilege('axiom_app', 'axiom', 'CREATE') AS can_create_objects
  `);
  const grants = result.rows[0] as { can_read: boolean; can_insert: boolean; can_update_name: boolean; can_update_created_at: boolean; can_delete: boolean; can_create_objects: boolean };
  assert.equal(grants.can_read, true);
  assert.equal(grants.can_insert, false);
  assert.equal(grants.can_update_name, true);
  assert.equal(grants.can_update_created_at, false);
  assert.equal(grants.can_delete, false);
  assert.equal(grants.can_create_objects, false);
  const agentGrants = await db.query("SELECT has_table_privilege('axiom_app', 'axiom.agents', 'DELETE') AS can_delete, has_table_privilege('axiom_app', 'axiom.audit_events', 'UPDATE') AS can_update_audit, has_table_privilege('axiom_app', 'axiom.audit_events', 'DELETE') AS can_delete_audit");
  const protectedGrants = agentGrants.rows[0] as { can_delete: boolean; can_update_audit: boolean; can_delete_audit: boolean };
  assert.equal(protectedGrants.can_delete, false);
  assert.equal(protectedGrants.can_update_audit, false);
  assert.equal(protectedGrants.can_delete_audit, false);
});

test("identity mapping can see only the external identity placed in transaction context", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.auth_issuer','https://issuer.test/',false); SELECT set_config('axiom.auth_subject','a',false);`);
  const own = await db.query("SELECT id FROM axiom.users WHERE issuer = $1 AND subject = $2", ["https://issuer.test/", "a"]);
  const other = await db.query("SELECT id FROM axiom.users WHERE issuer = $1 AND subject = $2", ["https://issuer.test/", "b"]);
  const disabled = await db.query("SELECT id FROM axiom.users WHERE issuer = $1 AND subject = $2", ["https://issuer.test/", "d"]);
  assert.deepEqual((own.rows as Array<{ id: string }>).map((r) => r.id), [userA]);
  assert.equal(other.rowCount, 0);
  assert.equal(disabled.rowCount, 0);
  await db.exec("RESET ROLE; RESET axiom.auth_issuer; RESET axiom.auth_subject;");
});

test("Admin can update only workspace name and append audit history", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceA}',false);`);
  const updated = await db.query("UPDATE axiom.workspaces SET name = 'Admin changed' WHERE id = $1 RETURNING name", [spaceA]);
  assert.equal(updated.rowCount, 1);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000001',$1,$2,'workspace.name.updated',$1)", [spaceA, userA]);
  const audit = await db.query("SELECT action FROM axiom.audit_events WHERE workspace_id = $1", [spaceA]);
  assert.equal(audit.rowCount, 1);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
});

test("Operator and Auditor roles cannot write workspace settings or audit history through RLS", async () => {
  for (const [space, user] of [[spaceB, userB], [spaceC, userC]]) {
    await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${user}',false); SELECT set_config('axiom.workspace_id','${space}',false);`);
    const update = await db.query("UPDATE axiom.workspaces SET name = 'forbidden' WHERE id = $1 RETURNING id", [space]);
    assert.equal(update.rowCount, 0);
    await assert.rejects(() => db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000002',$1,$2,'workspace.name.updated',$1)", [space, user]));
    await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
  }
});

test("new owner tables receive no default app or PUBLIC grants", async () => {
  await db.exec("SET ROLE axiom_owner; CREATE TABLE axiom.default_privilege_probe (id integer); RESET ROLE;");
  const result = await db.query(`
    SELECT has_table_privilege('axiom_app', 'axiom.default_privilege_probe', 'SELECT') AS app_select,
           (SELECT count(*) FROM pg_class c
            CROSS JOIN LATERAL aclexplode(COALESCE(c.relacl, acldefault('r', c.relowner))) a
            WHERE c.oid = 'axiom.default_privilege_probe'::regclass AND a.grantee = 0) AS public_count
  `);
  const access = result.rows[0] as { app_select: boolean; public_count: number | bigint };
  assert.equal(access.app_select, false);
  assert.equal(Number(access.public_count), 0);
});

test("Admin completes agent lifecycle with one accurate audit event per state/detail change", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceA}',false);`);
  const agentId = "40000000-0000-4000-8000-000000000001";
  await db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Risk Analyst','Synthetic only',$3)", [agentId, spaceA, userA]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000003',$1,$2,'agent.registered',$3)", [spaceA, userA, agentId]);
  await db.query("UPDATE axiom.agents SET description = 'Updated details' WHERE id = $1", [agentId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000005',$1,$2,'agent.details.updated',$3)", [spaceA, userA, agentId]);
  await db.query("UPDATE axiom.agents SET status = 'paused' WHERE id = $1", [agentId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000006',$1,$2,'agent.status.changed',$3)", [spaceA, userA, agentId]);
  await db.query("UPDATE axiom.agents SET status = 'active' WHERE id = $1", [agentId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000007',$1,$2,'agent.status.changed',$3)", [spaceA, userA, agentId]);
  await db.query("UPDATE axiom.agents SET status = 'archived' WHERE id = $1", [agentId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000008',$1,$2,'agent.status.changed',$3)", [spaceA, userA, agentId]);
  await assert.rejects(() => db.query("UPDATE axiom.agents SET status = 'active' WHERE id = $1", [agentId]));
  assert.equal((await db.query("SELECT id FROM axiom.agents WHERE workspace_id = $1", [spaceA])).rowCount, 1);
  assert.equal((await db.query("SELECT id FROM axiom.agents WHERE workspace_id = $1", [spaceB])).rowCount, 0);
  await assert.rejects(() => db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ('40000000-0000-4000-8000-000000000002',$1,'risk analyst','duplicate',$2)", [spaceA, userA]));
  const audit = await db.query("SELECT workspace_id,actor_user_id,action,target_id,created_at FROM axiom.audit_events WHERE target_id = $1 ORDER BY action,created_at", [agentId]);
  assert.equal(audit.rowCount, 5);
  assert.deepEqual((audit.rows as Array<{ action: string }>).map((row) => row.action).sort(), ["agent.details.updated", "agent.registered", "agent.status.changed", "agent.status.changed", "agent.status.changed"].sort());
  for (const event of audit.rows as Array<{ workspace_id: string; actor_user_id: string; target_id: string; created_at: Date }>) {
    assert.equal(event.workspace_id, spaceA);
    assert.equal(event.actor_user_id, userA);
    assert.equal(event.target_id, agentId);
    assert.ok(event.created_at instanceof Date);
  }
  await assert.rejects(() => db.query("UPDATE axiom.audit_events SET action = 'agent.status.changed' WHERE target_id = $1", [agentId]));
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
});

test("concurrent case-insensitive duplicate registrations yield exactly one agent", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceA}',false);`);
  const registrations = await Promise.allSettled([
    db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ('40000000-0000-4000-8000-000000000010',$1,'Concurrent Name','one',$2)", [spaceA, userA]),
    db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ('40000000-0000-4000-8000-000000000011',$1,'concurrent name','two',$2)", [spaceA, userA]),
  ]);
  assert.equal(registrations.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(registrations.filter((result) => result.status === "rejected").length, 1);
  assert.equal((await db.query("SELECT id FROM axiom.agents WHERE workspace_id = $1 AND lower(name) = lower('Concurrent Name')", [spaceA])).rowCount, 1);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
});

test("agent mutation rolls back when its audit append fails", async () => {
  const agentId = "40000000-0000-4000-8000-000000000001";
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceA}',false); BEGIN;`);
  await db.query("UPDATE axiom.agents SET description = 'must roll back' WHERE id = $1", [agentId]);
  await assert.rejects(() => db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000003',$1,$2,'agent.details.updated',$3)", [spaceA, userA, agentId]));
  await db.exec("ROLLBACK;");
  const current = await db.query("SELECT description FROM axiom.agents WHERE id = $1", [agentId]);
  assert.equal((current.rows[0] as { description: string }).description, "Updated details");
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
});

test("Operator can change only active/paused status and append status audit", async () => {
  const operatorAgent = "40000000-0000-4000-8000-000000000002";
  // Seed via a real Admin principal; the operator role cannot register agents.
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false);`);
  await db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Operator Agent','',$3)", [operatorAgent, spaceB, userA]);
  await db.exec(`SELECT set_config('axiom.user_id','${userB}',false);`);
  const changed = await db.query("UPDATE axiom.agents SET status = 'paused' WHERE id = $1 RETURNING status", [operatorAgent]);
  assert.equal((changed.rows[0] as { status: string }).status, "paused");
  await assert.rejects(() => db.query("UPDATE axiom.agents SET name = 'Changed by operator' WHERE id = $1", [operatorAgent]));
  await assert.rejects(() => db.query("UPDATE axiom.agents SET status = 'archived' WHERE id = $1", [operatorAgent]));
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000004',$1,$2,'agent.status.changed',$3)", [spaceB, userB, operatorAgent]);
  assert.equal((await db.query("SELECT id FROM axiom.audit_events WHERE target_id = $1", [operatorAgent])).rowCount, 1);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
});

test("Auditor cannot insert, update, or delete agents; workspace directory is tenant-scoped", async () => {
  const auditorAgent = "40000000-0000-4000-8000-000000000003";
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceC}',false);`);
  await db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Auditor Fixture','',$3)", [auditorAgent, spaceC, userA]);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id;");
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userC}',false); SELECT set_config('axiom.workspace_id','${spaceC}',false); SELECT set_config('axiom.workspace_role','auditor',false);`);
  assert.equal((await db.query("SELECT user_id FROM axiom.memberships ORDER BY user_id")).rowCount, 2);
  assert.equal((await db.query("SELECT id FROM axiom.agents WHERE workspace_id = $1", [spaceA])).rowCount, 0);
  const id = "40000000-0000-4000-8000-000000000004";
  await assert.rejects(() => db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Audit Agent','',$3)", [id, spaceC, userC]));
  assert.equal((await db.query("UPDATE axiom.agents SET description = 'forbidden' WHERE id = $1 RETURNING id", [auditorAgent])).rowCount, 0);
  await assert.rejects(() => db.query("DELETE FROM axiom.agents WHERE id = $1", [auditorAgent]));
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
});

test("revoked workspace membership loses existing workspace, agent, and directory visibility", async () => {
  await db.query("UPDATE axiom.memberships SET revoked_at = now() WHERE workspace_id = $1 AND user_id = $2", [spaceC, userC]);
  // Match the production transaction boundary: tenant and role context are set
  // only after the active membership lookup succeeds. A revoked member gets no
  // tenant context and therefore cannot read protected rows.
  await db.exec("RESET axiom.workspace_id; RESET axiom.workspace_role; BEGIN; SET LOCAL ROLE axiom_app;");
  await db.query("SELECT set_config('axiom.user_id',$1,true)", [userC]);
  const membership = await db.query("SELECT role FROM axiom.memberships WHERE workspace_id = $1 AND user_id = $2 AND revoked_at IS NULL", [spaceC, userC]);
  assert.equal(membership.rowCount, 0);
  assert.equal((await db.query("SELECT id FROM axiom.workspaces WHERE id = $1", [spaceC])).rowCount, 0);
  assert.equal((await db.query("SELECT id FROM axiom.agents WHERE workspace_id = $1", [spaceC])).rowCount, 0);
  assert.equal((await db.query("SELECT user_id FROM axiom.memberships WHERE workspace_id = $1", [spaceC])).rowCount, 0);
  await assert.rejects(() => db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ('40000000-0000-4000-8000-000000000020',$1,'Revoked User Agent','',$2) RETURNING id", [spaceC, userC]));
  await db.exec("ROLLBACK; RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
});

test("decision ledger pins immutable policy versions and records evaluation and human authorization atomically", async () => {
  const agentId = "40000000-0000-4000-8000-000000000030";
  const policyId = "50000000-0000-4000-8000-000000000001";
  const version1 = "50000000-0000-4000-8000-000000000002";
  const version2 = "50000000-0000-4000-8000-000000000003";
  const allowId = "60000000-0000-4000-8000-000000000001";
  const reviewId = "60000000-0000-4000-8000-000000000002";
  const deniedId = "60000000-0000-4000-8000-000000000003";
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','admin',false);`);
  await db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Ledger Agent','',$3)", [agentId, spaceB, userA]);
  await db.query("INSERT INTO axiom.spending_policies (id,workspace_id,name,created_by,is_active) VALUES ($1,$2,'Workspace spend policy',$3,false)", [policyId, spaceB, userA]);
  const criteria = { maxAmountMinor: "1000", reviewThresholdMinor: "500", allowedCurrencies: ["USD"], allowedCategories: ["purchase", "transfer"] };
  await db.query("INSERT INTO axiom.spending_policy_versions (id,workspace_id,policy_id,version,policy_name,criteria,created_by) VALUES ($1,$2,$3,1,'Workspace spend policy',$4::jsonb,$5)", [version1, spaceB, policyId, JSON.stringify(criteria), userA]);
  await db.query("UPDATE axiom.spending_policies SET current_version_id=$1,is_active=true WHERE id=$2", [version1, policyId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000030',$1,$2,'policy.version.activated',$3)", [spaceB, userA, version1]);
  await db.query(`INSERT INTO axiom.decision_requests (id,workspace_id,agent_id,submitted_by_user_id,submission_source,amount_minor,currency,action_category,purpose,metadata)
    VALUES ($1,$2,$3,$4,'human',250,'USD','purchase','Approved under policy','{}'),
           ($5,$2,$3,$4,'human',500,'USD','purchase','Review threshold','{}'),
           ($6,$2,$3,$4,'human',1200,'USD','purchase','Over maximum','{}')`, [allowId, spaceB, agentId, userA, reviewId, deniedId]);
  const eventCount = await db.query("SELECT decision_id,event_type,actor_user_id FROM axiom.decision_events WHERE workspace_id=$1 ORDER BY decision_id", [spaceB]);
  assert.equal(eventCount.rowCount, 3);
  assert.ok((eventCount.rows as Array<{ event_type: string }>).every((row) => row.event_type === "request.submitted"));
  await assert.rejects(() => db.query(`UPDATE axiom.decision_requests SET status='policy_allowed', policy_version_id=$1, policy_outcome='policy_allowed',
    reason_codes=ARRAY['WITHIN_POLICY_LIMITS'], limit_comparisons='{}'::jsonb, evaluator_version='axiom-policy-evaluator/1',
    evaluated_at=now(), authorized_amount_minor=250 WHERE id=$2`, [version1, allowId]));
  await db.query(`UPDATE axiom.decision_requests SET status='policy_allowed', policy_version_id=$1, policy_outcome='policy_allowed',
    reason_codes=ARRAY['WITHIN_POLICY_LIMITS'], limit_comparisons='{"requestedAmountMinor":"250","maximumAmountMinor":"1000","withinMaximum":true,"currencyAllowed":true,"actionCategoryAllowed":true,"reviewThresholdMinor":"500","humanReviewRequired":false}'::jsonb,
    evaluator_version='axiom-policy-evaluator/1', evaluated_at=now(), authorized_amount_minor=250 WHERE id=$2`, [version1, allowId]);
  await db.query(`UPDATE axiom.decision_requests SET status='human_review_required', policy_version_id=$1, policy_outcome='human_review_required',
    reason_codes=ARRAY['HUMAN_REVIEW_THRESHOLD_MET'], limit_comparisons='{"requestedAmountMinor":"500","maximumAmountMinor":"1000","withinMaximum":true,"currencyAllowed":true,"actionCategoryAllowed":true,"reviewThresholdMinor":"500","humanReviewRequired":true}'::jsonb,
    evaluator_version='axiom-policy-evaluator/1', evaluated_at=now() WHERE id=$2`, [version1, reviewId]);
  await db.query(`UPDATE axiom.decision_requests SET status='policy_denied', policy_version_id=$1, policy_outcome='policy_denied',
    reason_codes=ARRAY['AMOUNT_EXCEEDS_POLICY_LIMIT'], limit_comparisons='{"requestedAmountMinor":"1200","maximumAmountMinor":"1000","withinMaximum":false,"currencyAllowed":true,"actionCategoryAllowed":true,"reviewThresholdMinor":"500","humanReviewRequired":true}'::jsonb,
    evaluator_version='axiom-policy-evaluator/1', evaluated_at=now(), authorized_amount_minor=0 WHERE id=$2`, [version1, deniedId]);
  const outcomes = await db.query("SELECT id,status,policy_version_id,authorized_amount_minor::text FROM axiom.decision_requests WHERE workspace_id=$1 ORDER BY id", [spaceB]);
  assert.deepEqual((outcomes.rows as Array<{ status: string }>).map((row) => row.status), ["policy_allowed", "human_review_required", "policy_denied"]);
  assert.ok((outcomes.rows as Array<{ policy_version_id: string }>).every((row) => row.policy_version_id === version1));
  await db.query("INSERT INTO axiom.spending_policy_versions (id,workspace_id,policy_id,version,policy_name,criteria,created_by) VALUES ($1,$2,$3,2,'Workspace spend policy revised',$4::jsonb,$5)", [version2, spaceB, policyId, JSON.stringify({ ...criteria, maxAmountMinor: "2000" }), userA]);
  await db.query("UPDATE axiom.spending_policies SET name='Workspace spend policy revised',current_version_id=$1 WHERE id=$2", [version2, policyId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ('30000000-0000-4000-8000-000000000031',$1,$2,'policy.version.activated',$3)", [spaceB, userA, version2]);
  const pinned = await db.query("SELECT d.policy_version_id,v.policy_name FROM axiom.decision_requests d JOIN axiom.spending_policy_versions v ON v.id=d.policy_version_id WHERE d.id=$1", [allowId]);
  assert.deepEqual(pinned.rows[0], { policy_version_id: version1, policy_name: "Workspace spend policy" });
  await assert.rejects(() => db.query("UPDATE axiom.spending_policy_versions SET criteria='{}'::jsonb WHERE id=$1", [version1]));
  await assert.rejects(() => db.query("UPDATE axiom.decision_requests SET purpose='changed historical fact' WHERE id=$1", [allowId]));

  await assert.rejects(() => db.query(`UPDATE axiom.decision_requests SET status='authorized',authorized_amount_minor=500,human_decision='approve',
    human_reason='admin attempt',human_authorized_by=$1,human_authorized_at=now() WHERE id=$2`, [userA, reviewId]));
  await db.exec(`SELECT set_config('axiom.user_id','${userB}',false); SELECT set_config('axiom.workspace_role','operator',false);`);
  await db.query(`UPDATE axiom.decision_requests SET status='authorized',authorized_amount_minor=500,human_decision='approve',
    human_reason='Reviewed and approved',human_authorized_by=$1,human_authorized_at=now() WHERE id=$2`, [userB, reviewId]);
  const history = await db.query("SELECT event_type,actor_user_id,reason,details FROM axiom.decision_events WHERE decision_id=$1 ORDER BY created_at,id", [reviewId]);
  assert.deepEqual((history.rows as Array<{ event_type: string }>).map((row) => row.event_type), ["request.submitted", "policy.evaluated", "authorization.approved"]);
  assert.equal((history.rows[2] as { actor_user_id: string }).actor_user_id, userB);
  assert.equal((history.rows[2] as { reason: string }).reason, "Reviewed and approved");
  assert.equal((history.rows[1] as { details: { policyVersionId: string } }).details.policyVersionId, version1);
  await assert.rejects(() => db.query("UPDATE axiom.decision_events SET reason='rewritten' WHERE decision_id=$1", [reviewId]));
  await assert.rejects(() => db.query("DELETE FROM axiom.decision_events WHERE decision_id=$1", [reviewId]));
  await assert.rejects(() => db.query("UPDATE axiom.decision_requests SET status='human_rejected' WHERE id=$1", [reviewId]));
  const idemKey = "a".repeat(64);
  const requestDigest = "b".repeat(64);
  await db.exec(`SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_role','admin',false);`);
  const retryId = "60000000-0000-4000-8000-000000000005";
  await db.exec("BEGIN");
  await db.query("INSERT INTO axiom.decision_requests (id,workspace_id,agent_id,submitted_by_user_id,submission_source,amount_minor,currency,action_category,purpose,metadata) VALUES ($1,$2,$3,$4,'human',250,'USD','purchase','Idempotent retry','{}')", [retryId, spaceB, agentId, userA]);
  await db.query("INSERT INTO axiom.decision_idempotency (workspace_id,agent_id,key_digest,request_digest,decision_id,expires_at) VALUES ($1,$2,$3,$4,$5,now()+interval '24 hours')", [spaceB, agentId, idemKey, requestDigest, retryId]);
  await assert.rejects(() => db.query("INSERT INTO axiom.decision_idempotency (workspace_id,agent_id,key_digest,request_digest,decision_id,expires_at) VALUES ($1,$2,$3,$4,$5,now()+interval '24 hours')", [spaceB, agentId, idemKey, requestDigest, deniedId]));
  await db.exec("COMMIT");
  await db.exec(`SELECT set_config('axiom.user_id','${userB}',false); SELECT set_config('axiom.workspace_role','operator',false);`);
  assert.equal((await db.query("DELETE FROM axiom.decision_idempotency WHERE workspace_id=$1 AND key_digest=$2", [spaceB, idemKey])).rowCount, 0);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
});

test("decision ledger RLS and app grants deny auditor writes, foreign tenant reads, and missing context", async () => {
  const decisionId = "60000000-0000-4000-8000-000000000004";
  const grants = await db.query(`SELECT has_table_privilege('axiom_app','axiom.decision_events','INSERT') AS event_insert,
    has_table_privilege('axiom_app','axiom.decision_events','UPDATE') AS event_update,
    has_table_privilege('axiom_app','axiom.decision_events','DELETE') AS event_delete,
    has_table_privilege('axiom_app','axiom.decision_evidence','UPDATE') AS evidence_update,
    has_table_privilege('axiom_app','axiom.decision_evidence','DELETE') AS evidence_delete,
    has_table_privilege('axiom_app','axiom.spending_policy_versions','UPDATE') AS policy_update,
    has_table_privilege('axiom_app','axiom.decision_requests','DELETE') AS request_delete`);
  assert.deepEqual(grants.rows[0], { event_insert: false, event_update: false, event_delete: false, evidence_update: false, evidence_delete: false, policy_update: false, request_delete: false });
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userC}',false); SELECT set_config('axiom.workspace_id','${spaceC}',false); SELECT set_config('axiom.workspace_role','auditor',false);`);
  assert.equal((await db.query("SELECT id FROM axiom.decision_requests WHERE workspace_id=$1", [spaceB])).rowCount, 0);
  await assert.rejects(() => db.query("INSERT INTO axiom.spending_policies (id,workspace_id,name,created_by,is_active) VALUES ($1,$2,'Auditor policy',$3,false)", ["50000000-0000-4000-8000-000000000030", spaceC, userC]));
  await assert.rejects(() => db.query("INSERT INTO axiom.decision_requests (id,workspace_id,agent_id,submitted_by_user_id,submission_source,amount_minor,currency,action_category,purpose) VALUES ($1,$2,'40000000-0000-4000-8000-000000000030',$3,'human',1,'USD','other','No')", [decisionId, spaceC, userC]));
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
  await db.exec("SET ROLE axiom_app; RESET axiom.user_id; RESET axiom.workspace_id;");
  assert.equal((await db.query("SELECT id FROM axiom.decision_requests")).rowCount, 0);
  await db.exec("RESET ROLE;");
});

test("decision request and automatic event roll back together when event append fails", async () => {
  const decisionId = "60000000-0000-4000-8000-000000000010";
  const agentId = "40000000-0000-4000-8000-000000000031";
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','admin',false);`);
  await db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Rollback Agent','',$3)", [agentId, spaceB, userA]);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
  await db.exec(`CREATE FUNCTION axiom.test_fail_decision_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF current_setting('axiom.fail_decision_event', true) = 'on' THEN RAISE EXCEPTION 'synthetic history append failure'; END IF;
    RETURN NEW; END $$;
    CREATE TRIGGER test_fail_decision_event BEFORE INSERT ON axiom.decision_events FOR EACH ROW EXECUTE FUNCTION axiom.test_fail_decision_event();`);
  await db.exec(`BEGIN; SET LOCAL ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',true); SELECT set_config('axiom.workspace_id','${spaceB}',true);
    SELECT set_config('axiom.workspace_role','admin',true); SELECT set_config('axiom.fail_decision_event','on',true);`);
  await assert.rejects(() => db.query(`INSERT INTO axiom.decision_requests (id,workspace_id,agent_id,submitted_by_user_id,submission_source,amount_minor,currency,action_category,purpose)
    VALUES ($1,$2,$3,$4,'human',25,'USD','purchase','Rollback check')`, [decisionId, spaceB, agentId, userA]));
  await db.exec("ROLLBACK; RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
  assert.equal((await db.query("SELECT id FROM axiom.decision_requests WHERE id=$1", [decisionId])).rowCount, 0);
  assert.equal((await db.query("SELECT id FROM axiom.decision_events WHERE decision_id=$1", [decisionId])).rowCount, 0);
  await db.exec("DROP TRIGGER test_fail_decision_event ON axiom.decision_events; DROP FUNCTION axiom.test_fail_decision_event();");
});

test("database policy criteria validation rejects malformed limits, thresholds, currencies, and categories", async () => {
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','admin',false);`);
  const invalids = [
    { maxAmountMinor: "0", reviewThresholdMinor: null, allowedCurrencies: ["USD"], allowedCategories: ["purchase"] },
    { maxAmountMinor: "100", reviewThresholdMinor: "101", allowedCurrencies: ["USD"], allowedCategories: ["purchase"] },
    { maxAmountMinor: "100", reviewThresholdMinor: null, allowedCurrencies: ["usd"], allowedCategories: ["purchase"] },
    { maxAmountMinor: "100", reviewThresholdMinor: null, allowedCurrencies: ["USD"], allowedCategories: ["unknown"] },
  ];
  for (const [index, criteria] of invalids.entries()) {
    await assert.rejects(() => db.query(`INSERT INTO axiom.spending_policy_versions
      (id,workspace_id,policy_id,version,policy_name,criteria,created_by) VALUES ($1,$2,'50000000-0000-4000-8000-000000000001',$3,'Invalid',$4::jsonb,$5)`,
      [`50000000-0000-4000-8000-0000000000${10 + index}`, spaceB, 10 + index, JSON.stringify(criteria), userA]));
  }
  await assert.rejects(() => db.query(`INSERT INTO axiom.spending_policy_versions
    (id,workspace_id,policy_id,version,policy_name,criteria,created_by) VALUES
    ('50000000-0000-4000-8000-000000000020',$1,'50000000-0000-4000-8000-000000000001',4,'Skipped',
     '{"maxAmountMinor":"100","reviewThresholdMinor":null,"allowedCurrencies":["USD"],"allowedCategories":["purchase"]}'::jsonb,$2)`, [spaceB, userA]));
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role;");
});

test("agent credentials and agent-authenticated submissions are tenant-scoped and auditable without secrets", async () => {
  const agentId = "40000000-0000-4000-8000-000000000040";
  const credentialId = "70000000-0000-4000-8000-000000000001";
  const decisionId = "60000000-0000-4000-8000-000000000040";
  const secretHash = await hashAgentCredential("synthetic-agent-secret");
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','admin',false);`);
  await db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Credential Agent','',$3)", [agentId, spaceB, userA]);
  await db.query(`INSERT INTO axiom.agent_credentials (id,workspace_id,agent_id,label,secret_hash,created_by,expires_at)
    VALUES ($1,$2,$3,'Synthetic',$4,$5,now()+interval '30 days')`, [credentialId, spaceB, agentId, secretHash, userA]);
  await db.query(`INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id)
    VALUES ('30000000-0000-4000-8000-000000000040',$1,$2,'agent.credential.issued',$3)`, [spaceB, userA, credentialId]);
  await db.exec(`SELECT set_config('axiom.user_id','',false); SELECT set_config('axiom.workspace_role','',false); SELECT set_config('axiom.credential_lookup_id','${credentialId}',false); SELECT set_config('axiom.agent_id','${agentId}',false);`);
  const credential = await db.query("SELECT id,secret_hash FROM axiom.agent_credentials WHERE id=$1 FOR SHARE", [credentialId]);
  assert.equal(credential.rowCount, 1);
  assert.notEqual((credential.rows[0] as { secret_hash: string }).secret_hash, "synthetic-agent-secret");
  await db.exec(`SELECT set_config('axiom.workspace_id','${spaceB}',false);`);
  await db.query(`INSERT INTO axiom.decision_requests
    (id,workspace_id,agent_id,submitted_by_agent_id,submission_source,amount_minor,currency,action_category,purpose,metadata)
    VALUES ($1,$2,$3,$3,'agent',25,'USD','purchase','Agent submission','{}')`, [decisionId, spaceB, agentId]);
  const event = await db.query("SELECT event_type,actor_user_id,actor_agent_id,details FROM axiom.decision_events WHERE decision_id=$1", [decisionId]);
  assert.equal(event.rowCount, 1);
  assert.equal((event.rows[0] as { actor_user_id: string | null }).actor_user_id, null);
  assert.equal((event.rows[0] as { actor_agent_id: string }).actor_agent_id, agentId);
  assert.equal((event.rows[0] as { details: { submissionSource: string } }).details.submissionSource, "agent");
  await db.exec(`SELECT set_config('axiom.user_id','${userB}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','operator',false); SELECT set_config('axiom.agent_id','',false); RESET axiom.credential_lookup_id;`);
  assert.equal((await db.query("SELECT id FROM axiom.agent_credentials WHERE id=$1", [credentialId])).rowCount, 0);
  assert.equal((await db.query("UPDATE axiom.agent_credentials SET revoked_at=now() WHERE id=$1", [credentialId])).rowCount, 0);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role; RESET axiom.agent_id; RESET axiom.credential_lookup_id;");
});

test("commitments and outbox jobs are tenant-scoped, append-only, and recover uncertain leases", async () => {
  const decisionId = "60000000-0000-4000-8000-000000000050";
  const commitmentId = "70000000-0000-4000-8000-000000000050";
  const outboxId = "80000000-0000-4000-8000-000000000050";
  const agentId = "40000000-0000-4000-8000-000000000050";
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','admin',false);`);
  await db.query("INSERT INTO axiom.agents (id,workspace_id,name,description,created_by) VALUES ($1,$2,'Commitment Agent','',$3)", [agentId, spaceB, userA]);
  const policy = await db.query<{ current_version_id: string; criteria: { maxAmountMinor: string; reviewThresholdMinor: string | null; allowedCurrencies: string[]; allowedCategories: string[] } }>("SELECT p.current_version_id,v.criteria FROM axiom.spending_policies p JOIN axiom.spending_policy_versions v ON v.id=p.current_version_id WHERE p.workspace_id=$1", [spaceB]);
  assert.equal(policy.rowCount, 1);
  const criteria = policy.rows[0].criteria;
  const amount = "1";
  const currency = criteria.allowedCurrencies[0];
  const category = criteria.allowedCategories[0];
  const reviewRequired = criteria.reviewThresholdMinor !== null && BigInt(amount) >= BigInt(criteria.reviewThresholdMinor);
  const outcome = reviewRequired ? "human_review_required" : "policy_allowed";
  const reasonCodes = reviewRequired ? ["HUMAN_REVIEW_THRESHOLD_MET"] : ["WITHIN_POLICY_LIMITS"];
  const authorizedAmount = reviewRequired ? null : amount;
  await db.query(`INSERT INTO axiom.decision_requests
    (id,workspace_id,agent_id,submitted_by_user_id,submission_source,amount_minor,currency,action_category,purpose,metadata)
    VALUES ($1,$2,$3,$4,'human',$5,$6,$7,'Commitment request','{}')`, [decisionId, spaceB, agentId, userA, amount, currency, category]);
  await db.query(`UPDATE axiom.decision_requests SET status=$1,policy_version_id=$2,policy_outcome=$1,
    reason_codes=$3,limit_comparisons=$4::jsonb,evaluator_version='axiom-policy-evaluator/1',evaluated_at=now(),authorized_amount_minor=$5 WHERE id=$6`,
    [outcome, policy.rows[0].current_version_id, reasonCodes, JSON.stringify({ requestedAmountMinor: amount, maximumAmountMinor: criteria.maxAmountMinor, withinMaximum: true, currencyAllowed: true, actionCategoryAllowed: true, reviewThresholdMinor: criteria.reviewThresholdMinor, humanReviewRequired: reviewRequired }), authorizedAmount, decisionId]);
  await db.query(`INSERT INTO axiom.decision_commitments
    (id,workspace_id,decision_id,record_version,protocol_version,canonicalization,hash_algorithm,domain_separator,commitment,salt,canonical_record,canonical_bytes,created_by)
    VALUES ($1,$2,$3,1,'axiom-decision-commitment-v1','RFC8785-JCS','SHA-256','AXIOM:DECISION-COMMITMENT:v1',$4,decode(repeat('ab',32),'hex'),'{}'::jsonb,convert_to('{}','utf8'),$5)`, [commitmentId, spaceB, decisionId, "a".repeat(64), userA]);
  await db.query("INSERT INTO axiom.anchor_outbox (id,workspace_id,commitment_id,idempotency_key) VALUES ($1,$2,$3,$4)", [outboxId, spaceB, commitmentId, "b".repeat(64)]);
  assert.equal((await db.query("SELECT id FROM axiom.decision_commitments WHERE id=$1", [commitmentId])).rowCount, 1);
  assert.equal((await db.query<{ state: string }>("SELECT state FROM axiom.anchor_outbox WHERE id=$1", [outboxId])).rows[0].state, "queued");
  await db.exec(`SELECT set_config('axiom.outbox_worker','worker-a',false);`);
  await db.query("UPDATE axiom.anchor_outbox SET state='processing',attempt_count=1,lease_owner='worker-a',lease_expires_at=now()+interval '1 minute',next_attempt_at=NULL WHERE id=$1", [outboxId]);
  await db.query("INSERT INTO axiom.anchor_outbox_attempts (id,workspace_id,outbox_id,attempt_number,outcome,worker_id) VALUES ($1,$2,$3,1,'claimed','worker-a')", ["90000000-0000-4000-8000-000000000050", spaceB, outboxId]);
  await assert.rejects(() => db.query("UPDATE axiom.anchor_outbox SET state='confirmed',lease_owner=NULL,lease_expires_at=NULL WHERE id=$1", [outboxId]));
  await db.query("UPDATE axiom.anchor_outbox SET state='submission_unknown',reconciliation_required=true,lease_owner=NULL,lease_expires_at=NULL,last_error='uncertain' WHERE id=$1", [outboxId]);
  assert.equal((await db.query<{ state: string }>("SELECT state,reconciliation_required FROM axiom.anchor_outbox WHERE id=$1", [outboxId])).rows[0].state, "submission_unknown");
  await assert.rejects(() => db.query("UPDATE axiom.decision_commitments SET commitment=$1 WHERE id=$2", ["c".repeat(64), commitmentId]));
  await assert.rejects(() => db.query("DELETE FROM axiom.anchor_outbox_attempts WHERE outbox_id=$1", [outboxId]));
  await db.exec(`SELECT set_config('axiom.user_id','${userB}',false); SELECT set_config('axiom.workspace_id','${spaceA}',false); SELECT set_config('axiom.workspace_role','operator',false); RESET axiom.outbox_worker;`);
  assert.equal((await db.query("SELECT id FROM axiom.decision_commitments WHERE id=$1", [commitmentId])).rowCount, 0);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role; RESET axiom.outbox_worker;");
});

test("commitment and outbox creation roll back together when the audit append fails", async () => {
  const decisionId = "60000000-0000-4000-8000-000000000001";
  const commitmentId = "70000000-0000-4000-8000-000000000051";
  const outboxId = "80000000-0000-4000-8000-000000000051";
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','admin',false);`);
  await db.exec(`RESET ROLE; CREATE FUNCTION axiom.test_fail_commitment_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.action = 'commitment.created' AND current_setting('axiom.fail_commitment_audit', true) = 'on' THEN RAISE EXCEPTION 'synthetic commitment audit failure'; END IF;
    RETURN NEW; END $$; CREATE TRIGGER test_fail_commitment_audit BEFORE INSERT ON axiom.audit_events FOR EACH ROW EXECUTE FUNCTION axiom.test_fail_commitment_audit();`);
  await db.exec(`BEGIN; SET LOCAL ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',true); SELECT set_config('axiom.workspace_id','${spaceB}',true); SELECT set_config('axiom.workspace_role','admin',true); SELECT set_config('axiom.fail_commitment_audit','on',true);`);
  await db.query(`INSERT INTO axiom.decision_commitments
    (id,workspace_id,decision_id,record_version,protocol_version,canonicalization,hash_algorithm,domain_separator,commitment,salt,canonical_record,canonical_bytes,created_by)
    VALUES ($1,$2,$3,1,'axiom-decision-commitment-v1','RFC8785-JCS','SHA-256','AXIOM:DECISION-COMMITMENT:v1',$4,decode(repeat('cd',32),'hex'),'{}'::jsonb,convert_to('{}','utf8'),$5)`, [commitmentId, spaceB, decisionId, "d".repeat(64), userA]);
  await db.query("INSERT INTO axiom.anchor_outbox (id,workspace_id,commitment_id,idempotency_key) VALUES ($1,$2,$3,$4)", [outboxId, spaceB, commitmentId, "e".repeat(64)]);
  await assert.rejects(() => db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ($1,$2,$3,'commitment.created',$4)", ["30000000-0000-4000-8000-000000000051", spaceB, userA, commitmentId]));
  await db.exec("ROLLBACK; RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role; RESET axiom.fail_commitment_audit;");
  assert.equal((await db.query("SELECT id FROM axiom.decision_commitments WHERE id=$1", [commitmentId])).rowCount, 0);
  assert.equal((await db.query("SELECT id FROM axiom.anchor_outbox WHERE id=$1", [outboxId])).rowCount, 0);
  await db.exec("DROP TRIGGER test_fail_commitment_audit ON axiom.audit_events; DROP FUNCTION axiom.test_fail_commitment_audit();");
});

test("outbox recovery and retry-limit audit events are atomic", async () => {
  const outbox = await db.query<{ id: string }>("SELECT id FROM axiom.anchor_outbox WHERE workspace_id=$1 LIMIT 1", [spaceB]);
  assert.equal(outbox.rowCount, 1);
  const outboxId = outbox.rows[0].id;
  await db.exec(`RESET ROLE; CREATE FUNCTION axiom.test_fail_anchor_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.action = 'anchor.submission_unknown' AND current_setting('axiom.fail_anchor_audit', true) = 'unknown' THEN RAISE EXCEPTION 'synthetic unknown audit failure'; END IF;
    IF NEW.action = 'anchor.failed' AND current_setting('axiom.fail_anchor_audit', true) = 'failed' THEN RAISE EXCEPTION 'synthetic failed audit failure'; END IF;
    RETURN NEW; END $$; CREATE TRIGGER test_fail_anchor_audit BEFORE INSERT ON axiom.audit_events FOR EACH ROW EXECUTE FUNCTION axiom.test_fail_anchor_audit();`);
  await db.exec(`SET ROLE axiom_app; SELECT set_config('axiom.user_id','${userA}',false); SELECT set_config('axiom.workspace_id','${spaceB}',false); SELECT set_config('axiom.workspace_role','admin',false); SELECT set_config('axiom.outbox_worker','recovery-test',false);`);

  await db.query(`UPDATE axiom.anchor_outbox SET state='processing', attempt_count=2, lease_owner='recovery-test',
    lease_expires_at=now()-interval '1 minute', next_attempt_at=NULL WHERE id=$1`, [outboxId]);
  await db.exec("BEGIN; SELECT set_config('axiom.fail_anchor_audit','unknown',true);");
  await db.query("UPDATE axiom.anchor_outbox SET state='submission_unknown', reconciliation_required=true, lease_owner=NULL, lease_expires_at=NULL WHERE id=$1", [outboxId]);
  await assert.rejects(() => db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ($1,$2,$3,'anchor.submission_unknown',$4)", ["30000000-0000-4000-8000-000000000060", spaceB, userA, outboxId]));
  await db.exec("ROLLBACK;");
  assert.equal((await db.query<{ state: string }>("SELECT state FROM axiom.anchor_outbox WHERE id=$1", [outboxId])).rows[0].state, "processing");

  await db.exec("BEGIN; SELECT set_config('axiom.fail_anchor_audit','',true);");
  await db.query("UPDATE axiom.anchor_outbox SET state='submission_unknown', reconciliation_required=true, lease_owner=NULL, lease_expires_at=NULL WHERE id=$1", [outboxId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ($1,$2,$3,'anchor.submission_unknown',$4)", ["30000000-0000-4000-8000-000000000061", spaceB, userA, outboxId]);
  await db.exec("COMMIT;");
  assert.equal((await db.query("SELECT action FROM axiom.audit_events WHERE target_id=$1 AND action='anchor.submission_unknown'", [outboxId])).rowCount, 1);

  await db.query(`UPDATE axiom.anchor_outbox SET state='processing', attempt_count=8, lease_owner='retry-test',
    lease_expires_at=now()+interval '1 minute', next_attempt_at=NULL WHERE id=$1`, [outboxId]);
  await db.query("UPDATE axiom.anchor_outbox SET state='submission_unknown', reconciliation_required=true, lease_owner=NULL, lease_expires_at=NULL WHERE id=$1", [outboxId]);
  await db.exec("BEGIN; SELECT set_config('axiom.fail_anchor_audit','failed',true);");
  await db.query("UPDATE axiom.anchor_outbox SET state='failed', reconciliation_required=false, last_error='retry limit' WHERE id=$1", [outboxId]);
  await assert.rejects(() => db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ($1,$2,$3,'anchor.failed',$4)", ["30000000-0000-4000-8000-000000000062", spaceB, userA, outboxId]));
  await db.exec("ROLLBACK;");
  assert.equal((await db.query<{ state: string }>("SELECT state FROM axiom.anchor_outbox WHERE id=$1", [outboxId])).rows[0].state, "submission_unknown");

  await db.exec("BEGIN; SELECT set_config('axiom.fail_anchor_audit','',true);");
  await db.query("UPDATE axiom.anchor_outbox SET state='failed', reconciliation_required=false, last_error='retry limit' WHERE id=$1", [outboxId]);
  await db.query("INSERT INTO axiom.audit_events (id,workspace_id,actor_user_id,action,target_id) VALUES ($1,$2,$3,'anchor.failed',$4)", ["30000000-0000-4000-8000-000000000063", spaceB, userA, outboxId]);
  await db.exec("COMMIT;");
  assert.equal((await db.query("SELECT action FROM axiom.audit_events WHERE target_id=$1 AND action='anchor.failed'", [outboxId])).rowCount, 1);
  await db.exec("RESET ROLE; RESET axiom.user_id; RESET axiom.workspace_id; RESET axiom.workspace_role; RESET axiom.outbox_worker; RESET axiom.fail_anchor_audit; DROP TRIGGER test_fail_anchor_audit ON axiom.audit_events; DROP FUNCTION axiom.test_fail_anchor_audit();");
});
