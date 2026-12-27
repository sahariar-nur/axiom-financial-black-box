import test from "node:test";
import assert from "node:assert/strict";
import { createApiHandlers } from "./handlers";
import type { VerifiedIdentity } from "../auth/request-authorization";
import type { WorkspaceRole } from "../auth/principal";
import { AgentAuthenticationError, WorkspaceConflictError } from "../db/workspace-transaction";
import type { AgentRecord, AgentStatus } from "../db/postgres-workspace-repository";
import type { DecisionRecord, HistoricalReplayResult, PolicySimulationResult } from "../db/postgres-decision-ledger-repository";
import type { OutboxRecord } from "../db/postgres-commitment-repository";
import { ONE_TIME_OUTBOX_RECOVERY, OutboxRecoveryConflictError } from "../db/outbox-recovery";
import { RateLimitExceededError } from "../db/postgres-rate-limiter";

const userId = "10000000-0000-4000-8000-000000000001";
const workspaceA = "20000000-0000-4000-8000-000000000001";
const workspaceB = "20000000-0000-4000-8000-000000000002";
const agentId = "40000000-0000-4000-8000-000000000001";
const decisionId = "60000000-0000-4000-8000-000000000001";
const identity: VerifiedIdentity = { userId, issuer: "https://axiom-test.us.auth0.com/", subject: "auth0|opaque" };

function decisionRecord(status: DecisionRecord["status"] = "submitted"): DecisionRecord {
  return { id: decisionId, workspaceId: workspaceA, agentId, agentName: "Bot", submittedBy: userId, submittedByUserId: userId, submittedByAgentId: null, submissionSource: "human", amountMinor: "250",
    currency: "USD", actionCategory: "purchase", purpose: "Synthetic request", metadata: {}, status, policyVersionId: null,
    policyVersion: null, policyName: null, policyCriteria: null, policyOutcome: null, reasonCodes: [], limitComparisons: {},
    evaluatorVersion: null, evaluatedAt: null, authorizedAmountMinor: null, humanDecision: null, humanReason: null,
    humanAuthorizedBy: null, humanAuthorizedAt: null, createdAt: new Date(0).toISOString(), evidence: [], events: [] };
}

const replayResult: HistoricalReplayResult = {
  decisionId, status: "incomplete_evidence", deterministic: false, policyVersionId: null, policyVersion: null, evaluatorVersion: null,
  recorded: { decisionStatus: "submitted", policyOutcome: null, reasonCodes: [], limitComparisons: {} }, reconstructed: null,
  evidence: { count: 0, complete: true }, history: { eventCount: 0, complete: false, missingTypes: ["request.submitted"], inconsistentTypes: [] },
  attribution: { submissionSource: "human", authorized: false, createdAt: new Date(0).toISOString(), evaluatedAt: null },
  explanation: "Historical replay cannot be completed because required policy, evaluation, evidence, or history data is incomplete.",
};

const simulationResult: PolicySimulationResult = {
  status: "simulated", hypothetical: true, evaluatorVersion: "axiom-policy-evaluator/1",
  policy: { id: decisionId, versionId: decisionId, version: 2, name: "Current policy" },
  request: { agentId, amountMinor: "250", currency: "USD", actionCategory: "purchase" },
  outcome: "policy_allowed", reasonCodes: ["WITHIN_POLICY_LIMITS"],
  limitComparisons: { requestedAmountMinor: "250", maximumAmountMinor: "1000" },
  explanation: "Hypothetical result only. This simulation does not create, authorize, or execute a financial decision.",
};

function setup(options: { identity?: VerifiedIdentity | null; identityError?: boolean; memberWorkspace?: string; role?: WorkspaceRole | null; databaseError?: boolean; repositoryError?: boolean; securityError?: boolean; replayError?: boolean; simulationError?: boolean; simulationMissing?: boolean; conflict?: boolean; recoveryError?: Error; rateLimited?: boolean } = {}) {
  const calls: string[] = [];
  const handlers = createApiHandlers({
    identityVerifier: { verify: async () => {
      if (options.identityError) throw new Error("sensitive provider failure");
      return options.identity === undefined ? identity : options.identity;
    } },
    memberships: { findRole: async (_user, workspace) => {
      calls.push(`membership:${workspace}`);
      if (options.databaseError) throw new Error("sensitive database failure");
      return workspace === (options.memberWorkspace ?? workspaceA) ? ("role" in options ? options.role ?? null : "admin") : null;
    } },
    workspaceRepository: {
      getSummary: async (principal) => { calls.push(`summary:${principal.workspaceId}:${principal.role}`); return { id: principal.workspaceId, name: "Synthetic workspace", agentCount: 1, memberCount: 2 }; },
      getAuditPreview: async (principal) => { calls.push(`audit:${principal.workspaceId}:${principal.role}`); return []; },
      updateWorkspaceName: async (principal, name) => { calls.push(`update:${principal.workspaceId}:${principal.role}:${name}`); return { id: principal.workspaceId, name, agentCount: 1, memberCount: 2 }; },
      listAgents: async (principal) => { calls.push(`agents:${principal.workspaceId}:${principal.role}`); if (options.repositoryError) throw new Error("private SQL failure"); return []; },
      getAgent: async (principal, id) => { calls.push(`agent:${principal.workspaceId}:${id}:${principal.role}`); return { id, workspaceId: principal.workspaceId, name: "Bot", description: "", status: "active", createdBy: userId, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString() }; },
      createAgent: async (principal, input) => { calls.push(`create:${principal.workspaceId}:${principal.role}:${input.name}`); if (options.repositoryError) throw new Error("private SQL failure"); if (options.conflict) throw new WorkspaceConflictError(); return { id: agentId, workspaceId: principal.workspaceId, ...input, status: "active", createdBy: userId, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString() }; },
      updateAgent: async (principal, id, input) => { calls.push(`agent-update:${principal.workspaceId}:${id}:${principal.role}:${JSON.stringify(input)}`); return { id, workspaceId: principal.workspaceId, name: input.name ?? "Bot", description: input.description ?? "", status: input.status ?? "active", createdBy: userId, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString() }; },
      listMembers: async (principal) => { calls.push(`members:${principal.workspaceId}:${principal.role}`); return [{ userId, role: "admin" as const }]; },
      listWorkspacesForUser: async (id) => { calls.push(`workspaces:${id}`); return [{ id: workspaceA, name: "Synthetic workspace", role: "admin" as const }]; },
    },
    decisionLedgerRepository: {
      getPolicy: async () => null,
      savePolicy: async () => ({ id: decisionId, name: "Policy", isActive: true, version: 1, versionId: decisionId, criteria: { maxAmountMinor: "1000", reviewThresholdMinor: null, allowedCurrencies: ["USD"], allowedCategories: ["purchase"] }, createdBy: userId, createdAt: new Date(0).toISOString() }),
      setPolicyActive: async () => null,
      listDecisions: async () => [],
      getDecision: async () => decisionRecord(),
      replayDecision: async () => { if (options.replayError) throw new Error("private replay database failure"); return replayResult; },
      simulatePolicy: async () => { if (options.simulationError) throw new Error("private simulation database failure"); if (options.simulationMissing) return null; calls.push("simulation"); return simulationResult; },
      createDecision: async () => { calls.push("decision:create"); return { decision: decisionRecord(), replayed: false }; },
      evaluateDecision: async () => decisionRecord("policy_allowed"),
      authorizeDecision: async () => decisionRecord("authorized"),
    },
    agentSubmissionRepository: { createAgentDecision: async (token) => {
      if (options.rateLimited) throw new RateLimitExceededError(17);
      if (!token || !token.startsWith("axm_agent_v1.")) throw new AgentAuthenticationError();
      return { decision: { ...decisionRecord(), submittedBy: agentId, submittedByUserId: null, submittedByAgentId: agentId, submissionSource: "agent" as const }, replayed: false };
    } },
    agentCredentialRepository: {
      list: async () => [],
      issue: async () => ({ credential: { id: decisionId, workspaceId: workspaceA, agentId, label: "test", createdAt: new Date(0).toISOString(), expiresAt: new Date(86400000).toISOString(), revokedAt: null }, oneTimeToken: "token" }),
      revoke: async () => null,
      rotate: async () => null,
    },
    commitmentRepository: {
      create: async () => ({ commitment: { id: decisionId, workspaceId: workspaceA, decisionId, recordVersion: 1 as const, protocolVersion: "axiom-decision-commitment-v1", canonicalization: "RFC8785-JCS", hashAlgorithm: "SHA-256", domainSeparator: "AXIOM:DECISION-COMMITMENT:v1", commitment: "a".repeat(64), createdBy: userId, createdAt: new Date(0).toISOString(), integrityVerified: true, outbox: { id: decisionId, workspaceId: workspaceA, commitmentId: decisionId, network: "testnet" as const, expectedContractId: null, state: "queued", attemptCount: 0, nextAttemptAt: new Date(0).toISOString(), leaseOwner: null, leaseExpiresAt: null, externalTransactionId: null, lastError: null, reconciliationRequired: false, submittedAt: null, confirmedAt: null, verifiedContractId: null, verifiedEvent: null, lastVerificationResult: null, verifiedAt: null, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString() } }, replayed: false }),
      get: async () => null, getForDecision: async () => null, listOutbox: async () => [], getOutbox: async () => null, getSecurityIntegritySummary: async () => { if (options.securityError) throw new Error("private integrity query failure"); return { commitmentCount: 0, supportedCommitmentCount: 0, outboxCounts: { queued: 0, processing: 0, submitted: 0, submission_unknown: 0, pending: 0, confirmed: 0, failed: 0, verification_unavailable: 0 }, confirmedEvidenceCount: 0, inconsistentConfirmedCount: 0, lastVerifiedAt: null, expectedContractId: null }; },
    },
    anchorWorker: {
      processNext: async () => null,
      reconcileNext: async () => null,
      recoverFailed: async () => {
        if (options.recoveryError) throw options.recoveryError;
        return { id: ONE_TIME_OUTBOX_RECOVERY.outboxId, workspaceId: workspaceA, commitmentId: decisionId, network: "testnet", expectedContractId: null, state: "queued", attemptCount: 1, nextAttemptAt: new Date(0).toISOString(), leaseOwner: null, leaseExpiresAt: null, externalTransactionId: ONE_TIME_OUTBOX_RECOVERY.externalTransactionId, lastError: "original failure", reconciliationRequired: false, submittedAt: null, confirmedAt: null, verifiedContractId: null, verifiedEvent: null, lastVerificationResult: null, verifiedAt: null, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString() } satisfies OutboxRecord;
      },
    },
    rateLimiter: options.rateLimited === undefined ? undefined : {
      consume: async () => ({ allowed: !options.rateLimited, retryAfterSeconds: 17, remaining: options.rateLimited ? 0 : 29 }),
    },
    appOrigin: "https://axiom.example.test",
  });
  return { handlers, calls };
}

const workspaceRequest = () => new Request(`https://axiom.example.test/api/v1/workspaces/${workspaceA}/summary`);
const patchRequest = (origin = "https://axiom.example.test", body = '{"name":"Reviewed name"}') => new Request("https://axiom.example.test/api/v1/workspaces/" + workspaceA + "/settings", {
  method: "PATCH", headers: { origin, "content-type": "application/json" }, body,
});

test("/me denies missing, malformed, and disabled identity mappings without exposing provider claims", async () => {
  for (const value of [null, { ...identity, issuer: "http://invalid.test" }, { ...identity, userId: "not-a-uuid" }] as Array<VerifiedIdentity | null>) {
    const { handlers } = setup({ identity: value });
    assert.equal((await handlers.identity(new Request("https://axiom.example.test/api/v1/me"))).status, 401);
  }
  const { handlers } = setup();
  const response = await handlers.identity(new Request("https://axiom.example.test/api/v1/me"));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { userId });
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
});

test("/me fails closed on identity repository errors without leaking details", async () => {
  const { handlers } = setup({ identityError: true });
  const response = await handlers.identity(new Request("https://axiom.example.test/api/v1/me"));
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "service_unavailable" });
});

test("workspace summary returns only repository data for an authorized member", async () => {
  const { handlers, calls } = setup();
  const response = await handlers.workspaceSummary(workspaceRequest(), workspaceA);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { workspace: { id: workspaceA, name: "Synthetic workspace", agentCount: 1, memberCount: 2 }, role: "admin" });
  assert.deepEqual(calls, [`membership:${workspaceA}`, `summary:${workspaceA}:admin`]);
});

test("Security Center is tenant-scoped, read-only, and excludes sensitive record material", async () => {
  const { handlers, calls } = setup({ role: "auditor" });
  const response = await handlers.securityCenter(new Request("https://axiom.example.test/api"), workspaceA);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  const body = JSON.stringify(await response.json());
  assert.match(body, /review_required/);
  assert.doesNotMatch(body, /"(salt|canonical_record|credential|privateSnapshot|evidence|lastError|sourceSecretKey)"\s*:/i);
  assert.ok(calls.some((call) => call.startsWith("membership:")));
  assert.ok(calls.some((call) => call.startsWith("audit:")));
  assert.equal(calls.some((call) => call.includes("create") || call.includes("update")), false);
  const unauthenticated = setup({ identity: null }).handlers;
  assert.equal((await unauthenticated.securityCenter(new Request("https://axiom.example.test/api"), workspaceA)).status, 401);
  const foreign = setup({ memberWorkspace: workspaceB }).handlers;
  assert.equal((await foreign.securityCenter(new Request("https://axiom.example.test/api"), workspaceA)).status, 403);
  const failed = setup({ securityError: true }).handlers;
  const failedResponse = await failed.securityCenter(new Request("https://axiom.example.test/api"), workspaceA);
  assert.equal(failedResponse.status, 503);
  assert.deepEqual(await failedResponse.json(), { error: "service_unavailable" });
});

test("missing authentication is denied before workspace data is accessed", async () => {
  const { handlers, calls } = setup({ identity: null });
  assert.equal((await handlers.workspaceSummary(workspaceRequest(), workspaceA)).status, 401);
  assert.deepEqual(calls, []);
});

test("caller-selected foreign workspace and missing membership are denied", async () => {
  const { handlers, calls } = setup();
  assert.equal((await handlers.workspaceSummary(workspaceRequest(), workspaceB)).status, 403);
  assert.deepEqual(calls, [`membership:${workspaceB}`]);
});

test("revoked or absent membership is denied", async () => {
  const { handlers } = setup({ role: null });
  assert.equal((await handlers.workspaceSummary(workspaceRequest(), workspaceA)).status, 403);
});

test("database errors fail closed and return no internal error text", async () => {
  const { handlers } = setup({ databaseError: true });
  const response = await handlers.workspaceSummary(workspaceRequest(), workspaceA);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "service_unavailable" });
});

test("auditor can read the audit preview but cannot modify workspace settings", async () => {
  const { handlers, calls } = setup({ role: "auditor" });
  assert.equal((await handlers.auditPreview(workspaceRequest(), workspaceA)).status, 200);
  const response = await handlers.updateWorkspaceSettings(patchRequest(), workspaceA);
  assert.equal(response.status, 403);
  assert.deepEqual(calls, [`membership:${workspaceA}`, `audit:${workspaceA}:auditor`, `membership:${workspaceA}`]);
});

test("operator can use permitted workspace operations but cannot administer settings", async () => {
  const { handlers, calls } = setup({ role: "operator" });
  assert.equal((await handlers.workspaceSummary(workspaceRequest(), workspaceA)).status, 200);
  assert.equal((await handlers.updateWorkspaceSettings(patchRequest(), workspaceA)).status, 403);
  assert.equal(calls.some((call) => call.startsWith("update:")), false);
});

test("Admin settings update requires exact same-origin JSON and records through the repository", async () => {
  const { handlers, calls } = setup();
  assert.equal((await handlers.updateWorkspaceSettings(patchRequest("https://evil.example"), workspaceA)).status, 403);
  assert.equal((await handlers.updateWorkspaceSettings(patchRequest("https://axiom.example.test/path"), workspaceA)).status, 403);
  assert.equal((await handlers.updateWorkspaceSettings(new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "text/plain" }, body: "x" }), workspaceA)).status, 400);
  const response = await handlers.updateWorkspaceSettings(patchRequest(), workspaceA);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { workspace: { id: workspaceA, name: "Reviewed name", agentCount: 1, memberCount: 2 } });
  assert.equal(calls.at(-1), `update:${workspaceA}:admin:Reviewed name`);
});

test("all cookie-authenticated state changes reject cross-origin requests before authorization or repository access", async () => {
  const { handlers, calls } = setup();
  const request = (method: string, body?: string, extra: Record<string, string> = {}) => new Request("https://axiom.example.test/api", {
    method,
    headers: { origin: "https://evil.example", ...(body === undefined ? {} : { "content-type": "application/json" }), ...extra },
    ...(body === undefined ? {} : { body }),
  });
  const policy = JSON.stringify({ name: "Policy", criteria: { maxAmountMinor: "1000", reviewThresholdMinor: null, allowedCurrencies: ["USD"], allowedCategories: ["purchase"] } });
  const decision = JSON.stringify({ agentId, amountMinor: "250", currency: "USD", actionCategory: "purchase", purpose: "Synthetic request", metadata: {}, evidence: [] });
  const authorization = JSON.stringify({ decision: "approve", reason: "Reviewed" });
  const cases = [
    handlers.createAgent(request("POST", '{"name":"x","description":""}'), workspaceA),
    handlers.updateAgent(request("PATCH", '{"status":"paused"}'), workspaceA, agentId),
    handlers.saveSpendingPolicy(request("PUT", policy), workspaceA),
    handlers.setSpendingPolicyActive(request("PATCH", '{"active":true}'), workspaceA),
    handlers.createDecision(request("POST", decision, { "idempotency-key": "origin-test-decision-1" }), workspaceA),
    handlers.issueAgentCredential(request("POST", '{"label":"test","expiresInDays":1}'), workspaceA, agentId),
    handlers.revokeAgentCredential(request("POST"), workspaceA, agentId, decisionId),
    handlers.rotateAgentCredential(request("POST", '{"label":"test","expiresInDays":1}'), workspaceA, agentId, decisionId),
    handlers.createCommitment(request("POST", undefined, { "idempotency-key": "origin-test-commitment" }), workspaceA, decisionId),
    handlers.processOutbox(request("POST"), workspaceA, "worker-1"),
    handlers.reconcileOutbox(request("POST"), workspaceA, decisionId, "worker-1"),
    handlers.evaluateDecision(request("POST"), workspaceA, decisionId),
    handlers.authorizeDecision(request("POST", authorization), workspaceA, decisionId),
    handlers.updateWorkspaceSettings(request("PATCH", '{"name":"x"}'), workspaceA),
  ];
  for (const response of await Promise.all(cases)) assert.equal(response.status, 403);
  assert.deepEqual(calls, []);
});

test("one-time recovery is Admin-only, same-origin, confirmation-bound, and maps duplicate recovery safely", async () => {
  const request = (body: unknown, origin = "https://axiom.example.test") => new Request("https://axiom.example.test/api", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
  });
  const admin = setup().handlers;
  assert.equal((await admin.recoverOutbox(request({ confirmation: "wrong" }), workspaceA, ONE_TIME_OUTBOX_RECOVERY.outboxId)).status, 400);
  assert.equal((await admin.recoverOutbox(request({ confirmation: ONE_TIME_OUTBOX_RECOVERY.confirmation }, "https://evil.example"), workspaceA, ONE_TIME_OUTBOX_RECOVERY.outboxId)).status, 403);
  assert.equal((await setup({ role: "operator" }).handlers.recoverOutbox(request({ confirmation: ONE_TIME_OUTBOX_RECOVERY.confirmation }), workspaceA, ONE_TIME_OUTBOX_RECOVERY.outboxId)).status, 403);
  assert.equal((await setup({ identity: null }).handlers.recoverOutbox(request({ confirmation: ONE_TIME_OUTBOX_RECOVERY.confirmation }), workspaceA, ONE_TIME_OUTBOX_RECOVERY.outboxId)).status, 401);
  assert.equal((await setup({ recoveryError: new OutboxRecoveryConflictError() }).handlers.recoverOutbox(request({ confirmation: ONE_TIME_OUTBOX_RECOVERY.confirmation }), workspaceA, ONE_TIME_OUTBOX_RECOVERY.outboxId)).status, 409);
  const response = await admin.recoverOutbox(request({ confirmation: ONE_TIME_OUTBOX_RECOVERY.confirmation }), workspaceA, ONE_TIME_OUTBOX_RECOVERY.outboxId);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).outbox.state, "queued");
});

test("settings endpoint rejects malformed, oversized, extra-key, and control-character bodies", async () => {
  const { handlers, calls } = setup();
  for (const body of ["not-json", '{"name":"ok","role":"admin"}', '{"name":"bad\\u0001"}', JSON.stringify({ name: "x".repeat(5000) })]) {
    assert.equal((await handlers.updateWorkspaceSettings(patchRequest(undefined, body), workspaceA)).status, 400);
  }
  assert.equal(calls.length, 0);
});

test("workspace directory and agent reads are limited to server-resolved active memberships", async () => {
  const { handlers, calls } = setup({ role: "operator" });
  assert.equal((await handlers.workspaces(workspaceRequest())).status, 200);
  assert.equal((await handlers.listAgents(workspaceRequest(), workspaceA)).status, 200);
  assert.equal((await handlers.getAgent(workspaceRequest(), workspaceA, agentId)).status, 200);
  assert.equal((await handlers.getAgent(workspaceRequest(), workspaceA, "invalid-id")).status, 404);
  assert.equal((await handlers.listAgents(workspaceRequest(), workspaceB)).status, 403);
  assert.equal(calls.at(-1), `membership:${workspaceB}`);
});

test("unauthenticated and foreign-workspace users cannot reach agent or member operations", async () => {
  const anonymous = setup({ identity: null }).handlers;
  const postAgent = new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"name":"Guest","description":""}' });
  const patchAgent = new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"status":"paused"}' });
  assert.equal((await anonymous.workspaces(workspaceRequest())).status, 401);
  assert.equal((await anonymous.listAgents(workspaceRequest(), workspaceA)).status, 401);
  assert.equal((await anonymous.getAgent(workspaceRequest(), workspaceA, agentId)).status, 401);
  assert.equal((await anonymous.createAgent(postAgent, workspaceA)).status, 401);
  assert.equal((await anonymous.updateAgent(patchAgent, workspaceA, agentId)).status, 401);
  assert.equal((await anonymous.workspaceMembers(workspaceRequest(), workspaceA)).status, 401);

  const foreign = setup({ memberWorkspace: workspaceB, role: "operator" }).handlers;
  assert.equal((await foreign.listAgents(workspaceRequest(), workspaceA)).status, 403);
  assert.equal((await foreign.getAgent(workspaceRequest(), workspaceA, agentId)).status, 403);
  const foreignPost = new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"name":"Guest","description":""}' });
  const foreignPatch = new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"status":"paused"}' });
  assert.equal((await foreign.createAgent(foreignPost, workspaceA)).status, 403);
  assert.equal((await foreign.updateAgent(foreignPatch, workspaceA, agentId)).status, 403);
  assert.equal((await foreign.workspaceMembers(workspaceRequest(), workspaceA)).status, 403);
});

test("only Admin registers agents; same-origin bounded input is normalized and audit is delegated atomically", async () => {
  const { handlers, calls } = setup();
  const request = (body: string, origin = "https://axiom.example.test") => new Request(`https://axiom.example.test/api/v1/workspaces/${workspaceA}/agents`, { method: "POST", headers: { origin, "content-type": "application/json" }, body });
  assert.equal((await handlers.createAgent(request('{"name":"Allowed","description":"ok"}'), workspaceA)).status, 201);
  assert.equal(calls.at(-1), `create:${workspaceA}:admin:Allowed`);
  const update = new Request(`https://axiom.example.test/api/v1/workspaces/${workspaceA}/agents/${agentId}`, { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"name":"Renamed","description":"Updated"}' });
  assert.equal((await handlers.updateAgent(update, workspaceA, agentId)).status, 200);
  const operatorHandlers = setup({ role: "operator" }).handlers;
  assert.equal((await operatorHandlers.createAgent(request('{"name":"Denied","description":""}'), workspaceA)).status, 403);
  assert.equal((await handlers.createAgent(request('{"name":"No","description":""}', "https://evil.test"), workspaceA)).status, 403);
  assert.equal(calls.some((call) => call.includes(":operator:Denied")), false);
});

test("agent database failures return generic no-store responses", async () => {
  const { handlers } = setup({ repositoryError: true });
  const response = await handlers.listAgents(workspaceRequest(), workspaceA);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "service_unavailable" });
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
});

test("duplicate agent registration maps the database uniqueness conflict to 409", async () => {
  const { handlers } = setup({ conflict: true });
  const request = new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"name":"Existing","description":""}' });
  const response = await handlers.createAgent(request, workspaceA);
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: "conflict" });
});

test("agent HTTP lifecycle supports register, list, detail, edit, pause, resume, and terminal archive", async () => {
  const agents = new Map<string, AgentRecord>();
  const audits: string[] = [];
  const repository = {
    getSummary: async () => ({ id: workspaceA, name: "Workspace", agentCount: agents.size, memberCount: 1 }),
    getAuditPreview: async () => [], updateWorkspaceName: async () => null,
    listAgents: async () => [...agents.values()], getAgent: async (_principal: unknown, id: string) => agents.get(id) ?? null,
    listMembers: async () => [], listWorkspacesForUser: async () => [],
    createAgent: async (principal: { userId: string; workspaceId: string }, input: { name: string; description: string }) => {
      if ([...agents.values()].some((item) => item.name.toLowerCase() === input.name.toLowerCase())) throw new WorkspaceConflictError();
      const now = new Date().toISOString();
      const value: AgentRecord = { id: agentId, workspaceId: principal.workspaceId, ...input, status: "active", createdBy: principal.userId, createdAt: now, updatedAt: now };
      agents.set(agentId, value); audits.push("agent.registered"); return value;
    },
    updateAgent: async (_principal: unknown, id: string, input: { name?: string; description?: string; status?: AgentStatus }) => {
      const previous = agents.get(id); if (!previous) return null;
      if (previous.status === "archived" && input.status !== undefined && input.status !== "archived") throw new WorkspaceConflictError();
      const next = { ...previous, ...input, updatedAt: new Date().toISOString() };
      agents.set(id, next);
      if (next.name !== previous.name || next.description !== previous.description) audits.push("agent.details.updated");
      if (next.status !== previous.status) audits.push("agent.status.changed");
      return next;
    },
  };
  const handlers = createApiHandlers({
    identityVerifier: { verify: async () => identity },
    memberships: { findRole: async () => "admin" },
    workspaceRepository: repository,
    decisionLedgerRepository: {
      getPolicy: async () => null, savePolicy: async () => { throw new Error("not used"); }, setPolicyActive: async () => null,
      listDecisions: async () => [], getDecision: async () => null, createDecision: async () => ({ decision: decisionRecord(), replayed: false }),
      replayDecision: async () => null, simulatePolicy: async () => null,
      evaluateDecision: async () => null, authorizeDecision: async () => null,
    },
    agentSubmissionRepository: { createAgentDecision: async () => ({ decision: decisionRecord(), replayed: false }) },
    agentCredentialRepository: { list: async () => [], issue: async () => { throw new Error("not used"); }, revoke: async () => null, rotate: async () => null },
    commitmentRepository: { create: async () => null, get: async () => null, getForDecision: async () => null, listOutbox: async () => [], getOutbox: async () => null, getSecurityIntegritySummary: async () => ({ commitmentCount: 0, supportedCommitmentCount: 0, outboxCounts: { queued: 0, processing: 0, submitted: 0, submission_unknown: 0, pending: 0, confirmed: 0, failed: 0, verification_unavailable: 0 }, confirmedEvidenceCount: 0, inconsistentConfirmedCount: 0, lastVerifiedAt: null, expectedContractId: null }) },
    anchorWorker: { processNext: async () => null, reconcileNext: async () => null },
    appOrigin: "https://axiom.example.test",
  });
  const post = (body: string) => new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body });
  const patch = (body: string) => new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body });

  assert.equal((await handlers.createAgent(post('{"name":"Lifecycle Agent","description":"initial"}'), workspaceA)).status, 201);
  assert.equal((await handlers.listAgents(workspaceRequest(), workspaceA)).status, 200);
  assert.equal((await handlers.getAgent(workspaceRequest(), workspaceA, agentId)).status, 200);
  assert.equal((await handlers.updateAgent(patch('{"name":"Renamed Agent","description":"reviewed"}'), workspaceA, agentId)).status, 200);
  assert.equal((await handlers.updateAgent(patch('{"status":"paused"}'), workspaceA, agentId)).status, 200);
  assert.equal((await handlers.updateAgent(patch('{"status":"active"}'), workspaceA, agentId)).status, 200);
  assert.equal((await handlers.updateAgent(patch('{"status":"archived"}'), workspaceA, agentId)).status, 200);
  assert.equal((await handlers.updateAgent(patch('{"status":"active"}'), workspaceA, agentId)).status, 409);
  assert.equal((await handlers.updateAgent(patch('{"status":"sleeping"}'), workspaceA, agentId)).status, 400);
  assert.equal((await handlers.createAgent(post('{"name":"renamed AGENT","description":"duplicate"}'), workspaceA)).status, 409);
  assert.deepEqual(audits, ["agent.registered", "agent.details.updated", "agent.status.changed", "agent.status.changed", "agent.status.changed"]);
});

test("decision endpoints enforce workspace roles and keep policy, evaluation, and human authorization separate", async () => {
  const admin = setup().handlers;
  const jsonPost = (body: unknown, role: string, headers: Record<string, string> = {}) => new Request("https://axiom.example.test/api", {
    method: role, headers: { origin: "https://axiom.example.test", "content-type": "application/json", ...headers }, body: JSON.stringify(body),
  });
  const payload = { agentId, amountMinor: "250", currency: "USD", actionCategory: "purchase", purpose: "Synthetic request", metadata: { invoiceRef: "internal-23" }, evidence: [{ kind: "internal_record", referenceKey: "record:23", label: "Invoice reference" }] };
  const create = await admin.createDecision(jsonPost(payload, "POST", { "idempotency-key": "request-key-000001" }), workspaceA);
  assert.equal(create.status, 201);
  assert.deepEqual(await create.json(), { decision: decisionRecord(), replayed: false });
  assert.equal((await admin.listDecisions(workspaceRequest(), workspaceA)).status, 200);
  assert.equal((await admin.getDecision(workspaceRequest(), workspaceA, decisionId)).status, 200);
  assert.equal((await admin.evaluateDecision(new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test" } }), workspaceA, decisionId)).status, 200);
  const adminAuth = await admin.authorizeDecision(jsonPost({ decision: "approve", reason: "reviewed" }, "POST"), workspaceA, decisionId);
  assert.equal(adminAuth.status, 403);

  const operator = setup({ role: "operator" }).handlers;
  assert.equal((await operator.createDecision(jsonPost(payload, "POST", { "idempotency-key": "request-key-000002" }), workspaceA)).status, 201);
  assert.equal((await operator.saveSpendingPolicy(new Request("https://axiom.example.test/api", { method: "PUT", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: JSON.stringify({ name: "P", criteria: { maxAmountMinor: "1000", reviewThresholdMinor: null, allowedCurrencies: ["USD"], allowedCategories: ["purchase"] } }) }), workspaceA)).status, 403);
  assert.equal((await operator.authorizeDecision(jsonPost({ decision: "approve", reason: "reviewed" }, "POST"), workspaceA, decisionId)).status, 200);

  const auditor = setup({ role: "auditor" }).handlers;
  assert.equal((await auditor.listDecisions(workspaceRequest(), workspaceA)).status, 200);
  assert.equal((await auditor.createDecision(jsonPost(payload, "POST", { "idempotency-key": "request-key-000003" }), workspaceA)).status, 403);
  assert.equal((await auditor.evaluateDecision(new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test" } }), workspaceA, decisionId)).status, 403);
  assert.equal((await auditor.authorizeDecision(jsonPost({ decision: "reject", reason: "no" }, "POST"), workspaceA, decisionId)).status, 403);

  const anonymous = setup({ identity: null }).handlers;
  assert.equal((await anonymous.listDecisions(workspaceRequest(), workspaceA)).status, 401);
  assert.equal((await anonymous.createDecision(jsonPost(payload, "POST", { "idempotency-key": "request-key-000004" }), workspaceA)).status, 401);
  const foreign = setup({ memberWorkspace: workspaceB }).handlers;
  assert.equal((await foreign.getDecision(workspaceRequest(), workspaceA, decisionId)).status, 403);
  assert.equal((await foreign.saveSpendingPolicy(new Request("https://axiom.example.test/api", { method: "PUT", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: JSON.stringify({ name: "P", criteria: { maxAmountMinor: "1000", reviewThresholdMinor: null, allowedCurrencies: ["USD"], allowedCategories: ["purchase"] } }) }), workspaceA)).status, 403);
});

test("decision inputs reject spoofed actors, invalid amounts, oversized metadata, URL evidence, and idempotency omissions", async () => {
  const { handlers } = setup();
  const base = { agentId, amountMinor: "250", currency: "USD", actionCategory: "purchase", purpose: "Valid request", metadata: {}, evidence: [] };
  const make = (body: unknown, key = "request-key-000001") => new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json", ...(key ? { "idempotency-key": key } : {}) }, body: JSON.stringify(body) });
  const invalid = [
    { ...base, amountMinor: "1.5" }, { ...base, amountMinor: "0" }, { ...base, workspaceId: workspaceB },
    { ...base, actorId: workspaceB }, { ...base, metadata: { apiKey: "secret" } },
    { ...base, evidence: [{ kind: "document_reference", referenceKey: "https://127.0.0.1/private", label: "url" }] },
    { ...base, evidence: [{ kind: "other", referenceKey: "x", label: "bad type" }] },
    { ...base, metadata: { note: "x".repeat(5000) } }, { ...base, purpose: "bad\u0001purpose" },
  ];
  for (const body of invalid) assert.equal((await handlers.createDecision(make(body), workspaceA)).status, 400);
  assert.equal((await handlers.createDecision(make(base, ""), workspaceA)).status, 400);
  assert.equal((await handlers.createDecision(make(base), workspaceB)).status, 403);
});

test("historical replay is read-only and available to every ledger reader only within its workspace", async () => {
  const request = new Request("https://axiom.example.test/api/v1/workspaces/replay/decisions/detail");
  for (const role of ["admin", "operator", "auditor"] as const) {
    const response = await setup({ role }).handlers.replayDecision(request, workspaceA, decisionId);
    assert.equal(response.status, 200);
    const body = await response.text();
    assert.equal(JSON.parse(body).replay.status, "incomplete_evidence");
    assert.doesNotMatch(body, /salt|credential|private snapshot/i);
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
  }
  assert.equal((await setup({ identity: null }).handlers.replayDecision(request, workspaceA, decisionId)).status, 401);
  assert.equal((await setup({ memberWorkspace: workspaceB }).handlers.replayDecision(request, workspaceA, decisionId)).status, 403);
  assert.equal((await setup().handlers.replayDecision(request, workspaceA, "invalid")).status, 404);
});

test("historical replay fails closed on repository errors without exposing database details", async () => {
  const response = await setup({ replayError: true }).handlers.replayDecision(workspaceRequest(), workspaceA, decisionId);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "service_unavailable" });
  assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
});

test("current policy simulation is read-only, role-visible, tenant-scoped, and explicitly hypothetical", async () => {
  const body = JSON.stringify({ agentId, amountMinor: "250", currency: "USD", actionCategory: "purchase" });
  const makeRequest = () => new Request("https://axiom.example.test/api/v1/workspaces/simulate/decisions/simulate", {
    method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body,
  });
  for (const role of ["admin", "operator", "auditor"] as const) {
    const setupResult = setup({ role });
    const response = await setupResult.handlers.simulateDecision(makeRequest(), workspaceA);
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.equal(JSON.parse(text).simulation.hypothetical, true);
    assert.match(text, /policy_allowed/);
    assert.doesNotMatch(text, /credential|salt|private snapshot/i);
    assert.equal(response.headers.get("cache-control"), "no-store, max-age=0");
    assert.deepEqual(setupResult.calls, [`membership:${workspaceA}`, "simulation"]);
  }
  assert.equal((await setup({ identity: null }).handlers.simulateDecision(makeRequest(), workspaceA)).status, 401);
  assert.equal((await setup({ memberWorkspace: workspaceB }).handlers.simulateDecision(makeRequest(), workspaceA)).status, 403);
  assert.equal((await setup({ simulationError: true }).handlers.simulateDecision(makeRequest(), workspaceA)).status, 503);
  assert.equal((await setup({ simulationMissing: true }).handlers.simulateDecision(makeRequest(), workspaceA)).status, 404);
  assert.equal((await setup().handlers.simulateDecision(new Request("https://axiom.example.test/api", { method: "POST", headers: { "content-type": "application/json" }, body }), workspaceA)).status, 403);
});

test("current policy simulation rejects malformed and oversized hypothetical inputs", async () => {
  const make = (value: unknown) => new Request("https://axiom.example.test/api/v1/workspaces/simulate/decisions/simulate", {
    method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: JSON.stringify(value),
  });
  assert.equal((await setup().handlers.simulateDecision(make({ agentId, amountMinor: "0", currency: "USD", actionCategory: "purchase" }), workspaceA)).status, 400);
  assert.equal((await setup().handlers.simulateDecision(make({ agentId, amountMinor: "250", currency: "usd", actionCategory: "purchase" }), workspaceA)).status, 400);
  assert.equal((await setup().handlers.simulateDecision(make({ agentId, amountMinor: "250", currency: "USD", actionCategory: "purchase", extra: "nope" }), workspaceA)).status, 400);
  assert.equal((await setup().handlers.simulateDecision(make({ agentId, amountMinor: "9".repeat(100), currency: "USD", actionCategory: "purchase" }), workspaceA)).status, 400);
  assert.equal((await setup().handlers.simulateDecision(new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: "x".repeat(5000) }), workspaceA)).status, 400);
});

test("agent submission requires bearer authentication and never accepts a client agent identity", async () => {
  const { handlers } = setup();
  const body = { amountMinor: "250", currency: "USD", actionCategory: "purchase", purpose: "Agent request", metadata: {}, evidence: [] };
  const request = (authorization?: string, extra: Record<string, unknown> = {}) => new Request("https://axiom.example.test/api/v1/agent/decisions", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "agent-request-0001", ...(authorization ? { authorization } : {}) },
    body: JSON.stringify({ ...body, ...extra }),
  });
  assert.equal((await handlers.createAgentDecision(request())).status, 401);
  assert.equal((await handlers.createAgentDecision(request("Bearer axm_agent_v1.credential.secret", { agentId }))).status, 400);
  const accepted = await handlers.createAgentDecision(request("Bearer axm_agent_v1.credential.secret"));
  assert.equal(accepted.status, 201);
  assert.equal((await accepted.json()).decision.submissionSource, "agent");
});

test("sensitive agent and human-authorization writes return shared rate-limit responses", async () => {
  const body = { amountMinor: "250", currency: "USD", actionCategory: "purchase", purpose: "Agent request", metadata: {}, evidence: [] };
  const agentRequest = new Request("https://axiom.example.test/api/v1/agent/decisions", {
    method: "POST", headers: { "content-type": "application/json", "idempotency-key": "agent-request-0001", authorization: "Bearer axm_agent_v1.synthetic-test-token" },
    body: JSON.stringify(body),
  });
  const limited = setup({ rateLimited: true }).handlers;
  const agentResponse = await limited.createAgentDecision(agentRequest);
  assert.equal(agentResponse.status, 429);
  assert.equal(agentResponse.headers.get("retry-after"), "17");
  assert.deepEqual(await agentResponse.json(), { error: "rate_limited", retryAfterSeconds: 17 });

  const authRequest = new Request("https://axiom.example.test/api/v1/workspaces/authorization", {
    method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: JSON.stringify({ decision: "approve", reason: "Reviewed" }),
  });
  const authResponse = await setup({ role: "operator", rateLimited: true }).handlers.authorizeDecision(authRequest, workspaceA, decisionId);
  assert.equal(authResponse.status, 429);
  assert.equal((await authResponse.json()).error, "rate_limited");
});

test("only Admin can manage agent credentials", async () => {
  const admin = setup().handlers;
  const operator = setup({ role: "operator" }).handlers;
  const auditor = setup({ role: "auditor" }).handlers;
  const request = new Request("https://axiom.example.test/api", { headers: { origin: "https://axiom.example.test" } });
  assert.equal((await admin.listAgentCredentials(request, workspaceA, agentId)).status, 200);
  assert.equal((await operator.listAgentCredentials(request, workspaceA, agentId)).status, 403);
  assert.equal((await auditor.listAgentCredentials(request, workspaceA, agentId)).status, 403);
});

test("commitment preparation is role-protected, idempotent-key bounded, and read-visible to auditors", async () => {
  const admin = setup().handlers;
  const operator = setup({ role: "operator" }).handlers;
  const auditor = setup({ role: "auditor" }).handlers;
  const request = (headers: Record<string, string> = {}) => new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", ...headers } });
  assert.equal((await admin.createCommitment(request({ "idempotency-key": "commitment-key-0001" }), workspaceA, decisionId)).status, 201);
  assert.equal((await operator.createCommitment(request({ "idempotency-key": "commitment-key-0002" }), workspaceA, decisionId)).status, 201);
  assert.equal((await auditor.createCommitment(request({ "idempotency-key": "commitment-key-0003" }), workspaceA, decisionId)).status, 403);
  assert.equal((await admin.createCommitment(request({ "idempotency-key": "short" }), workspaceA, decisionId)).status, 400);
  assert.equal((await auditor.listOutbox(new Request("https://axiom.example.test/api"), workspaceA)).status, 200);
  assert.equal((await auditor.getCommitment(new Request("https://axiom.example.test/api"), workspaceA, decisionId)).status, 404);
});

test("agent inputs reject unknown keys, invalid status, controls, and oversized payloads", async () => {
  const { handlers, calls } = setup();
  const make = (body: string) => new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body });
  for (const body of ['{"name":"x","description":"","role":"admin"}', '{"name":" ","description":""}', JSON.stringify({ name: "valid", description: "x".repeat(5000) }), '{"name":"bad\\u0001","description":""}']) {
    assert.equal((await handlers.createAgent(make(body), workspaceA)).status, 400);
  }
  const op = setup({ role: "operator" }).handlers;
  assert.equal((await op.updateAgent(new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"status":"archived"}' }), workspaceA, agentId)).status, 403);
  assert.equal(calls.length, 0);
});

test("Operator can perform only status operations; Auditor cannot update agents or list members", async () => {
  const operator = setup({ role: "operator" }).handlers;
  const statusRequest = new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"status":"paused"}' });
  assert.equal((await operator.updateAgent(statusRequest, workspaceA, agentId)).status, 200);
  const auditor = setup({ role: "auditor" }).handlers;
  assert.equal((await auditor.listAgents(workspaceRequest(), workspaceA)).status, 200);
  const auditorStatusRequest = new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"status":"paused"}' });
  assert.equal((await auditor.updateAgent(auditorStatusRequest, workspaceA, agentId)).status, 403);
  assert.equal((await auditor.workspaceMembers(workspaceRequest(), workspaceA)).status, 200);
  assert.equal((await setup({ role: "operator" }).handlers.workspaceMembers(workspaceRequest(), workspaceA)).status, 403);
  const operatorDetails = new Request("https://axiom.example.test/api", { method: "PATCH", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"description":"forbidden edit"}' });
  assert.equal((await operator.updateAgent(operatorDetails, workspaceA, agentId)).status, 403);
  const auditorCreate = new Request("https://axiom.example.test/api", { method: "POST", headers: { origin: "https://axiom.example.test", "content-type": "application/json" }, body: '{"name":"forbidden","description":""}' });
  assert.equal((await auditor.createAgent(auditorCreate, workspaceA)).status, 403);
  assert.equal((await auditor.updateWorkspaceSettings(patchRequest(), workspaceA)).status, 403);
});

test("optional commitment lookup preserves authorization and the default missing-resource response", async () => {
  const request = new Request(workspaceRequest().url + "?optional=1");
  const { handlers } = setup({ role: "auditor" });
  assert.equal((await handlers.getDecisionCommitment(workspaceRequest(), workspaceA, decisionId)).status, 404);
  const result = await handlers.getDecisionCommitment(request, workspaceA, decisionId);
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { commitment: null });
  assert.equal((await handlers.getDecisionCommitment(request, workspaceA, "invalid")).status, 404);
  assert.equal((await setup({ identity: null }).handlers.getDecisionCommitment(request, workspaceA, decisionId)).status, 401);
  assert.equal((await setup({ memberWorkspace: workspaceB }).handlers.getDecisionCommitment(request, workspaceA, decisionId)).status, 403);
});
