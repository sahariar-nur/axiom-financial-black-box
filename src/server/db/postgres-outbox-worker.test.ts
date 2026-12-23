import test from "node:test";
import assert from "node:assert/strict";
import { AnchorOutboxWorker, UnknownAnchorOutcomeError } from "./postgres-outbox-worker";

const principal = { userId: "10000000-0000-4000-8000-000000000001", issuer: "https://issuer.test/", subject: "u", workspaceId: "20000000-0000-4000-8000-000000000001", role: "admin" as const };
const job = { id: "80000000-0000-4000-8000-000000000001", workspaceId: principal.workspaceId, commitmentId: "70000000-0000-4000-8000-000000000001", network: "testnet" as const, expectedContractId: null, state: "queued" as const, attemptCount: 1, nextAttemptAt: null, leaseOwner: "w", leaseExpiresAt: null, externalTransactionId: null, lastError: null, reconciliationRequired: false, submittedAt: null, confirmedAt: null, verifiedContractId: null, verifiedEvent: null, lastVerificationResult: null, verifiedAt: null, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString() };
const commitment = { id: job.commitmentId, workspaceId: principal.workspaceId, decisionId: "60000000-0000-4000-8000-000000000001", recordVersion: 1 as const, protocolVersion: "axiom-decision-commitment-v1", canonicalization: "RFC8785-JCS", hashAlgorithm: "SHA-256", domainSeparator: "AXIOM:DECISION-COMMITMENT:v1", commitment: "a".repeat(64), createdBy: principal.userId, createdAt: new Date(0).toISOString(), integrityVerified: true, outbox: job };

test("worker converts uncertain submission outcomes into reconciliation-required state", async () => {
  const calls: unknown[] = [];
  const repository = {
    claimNext: async () => job,
    claimUnknown: async () => null,
    get: async () => commitment,
    recordOutcome: async (_principal: unknown, id: string, worker: string, outcome: unknown) => { calls.push([id, worker, outcome]); return { ...job, state: "submission_unknown" as const }; },
    persistExpectedContractId: async () => undefined,
    persistExternalTransactionId: async () => undefined,
  };
  const worker = new AnchorOutboxWorker(repository, { submit: async () => ({ kind: "unknown" as const, error: "timeout" }), reconcile: async () => ({ kind: "unknown" as const }) });
  const result = await worker.processNext(principal, "worker-a");
  assert.equal(result?.state, "submission_unknown");
  assert.deepEqual(calls[0], [job.id, "worker-a", { kind: "submission_unknown", externalTransactionId: undefined, error: "timeout" }]);
});

test("worker never retries an exception with an automatic resubmission", async () => {
  const outcomes: unknown[] = [];
  const repository = {
    claimNext: async () => job,
    claimUnknown: async () => null,
    get: async () => commitment,
    recordOutcome: async (_principal: unknown, _id: string, _worker: string, outcome: unknown) => { outcomes.push(outcome); return { ...job, state: "submission_unknown" as const }; },
    persistExpectedContractId: async () => undefined,
    persistExternalTransactionId: async () => undefined,
  };
  const worker = new AnchorOutboxWorker(repository, { submit: async () => { throw new UnknownAnchorOutcomeError("connection lost after submit"); }, reconcile: async () => ({ kind: "unknown" as const }) });
  await worker.processNext(principal, "worker-b");
  assert.deepEqual(outcomes, [{ kind: "submission_unknown", externalTransactionId: undefined, error: "connection lost after submit" }]);
});

test("worker reconciliation can move an uncertain job to pending", async () => {
  const outcomes: unknown[] = [];
  const unknownJob = { ...job, state: "submission_unknown" as const, reconciliationRequired: true };
  const repository = {
    claimNext: async () => null,
    claimUnknown: async () => unknownJob,
    get: async () => commitment,
    recordOutcome: async (_principal: unknown, _id: string, _worker: string, outcome: unknown) => { outcomes.push(outcome); return { ...unknownJob, state: "pending" as const }; },
    persistExpectedContractId: async () => undefined,
    persistExternalTransactionId: async () => undefined,
  };
  const worker = new AnchorOutboxWorker(repository, { submit: async () => ({ kind: "unknown" as const }), reconcile: async () => ({ kind: "pending" as const, externalTransactionId: "tx-1" }) });
  const result = await worker.reconcileNext(principal, unknownJob.id, "worker-c");
  assert.equal(result?.state, "pending");
  assert.deepEqual(outcomes, [{ kind: "pending", externalTransactionId: "tx-1" }]);
});

test("reconciliation errors remain unknown and are never scheduled for blind retry", async () => {
  const outcomes: unknown[] = [];
  const unknownJob = { ...job, state: "submission_unknown" as const, reconciliationRequired: true };
  const repository = {
    claimNext: async () => null,
    claimUnknown: async () => unknownJob,
    get: async () => commitment,
    recordOutcome: async (_principal: unknown, _id: string, _worker: string, outcome: unknown) => { outcomes.push(outcome); return { ...unknownJob, state: "submission_unknown" as const }; },
    persistExpectedContractId: async () => undefined,
    persistExternalTransactionId: async () => undefined,
  };
  const worker = new AnchorOutboxWorker(repository, { submit: async () => ({ kind: "unknown" as const }), reconcile: async () => { throw new Error("RPC unavailable"); } });
  const result = await worker.reconcileNext(principal, unknownJob.id, "worker-d");
  assert.equal(result?.state, "submission_unknown");
  assert.deepEqual(outcomes, [{ kind: "submission_unknown", externalTransactionId: undefined, error: "Reconciliation failed before a definitive result." }]);
});

test("reconciliation at the retry limit becomes a safe terminal failure", async () => {
  const limitedJob = { ...job, state: "submission_unknown" as const, attemptCount: 8, reconciliationRequired: true };
  const outcomes: unknown[] = [];
  const repository = {
    claimUnknown: async () => limitedJob,
    get: async () => commitment,
    recordOutcome: async (_principal: unknown, _id: string, _worker: string, outcome: unknown) => { outcomes.push(outcome); return { ...limitedJob, state: "failed" as const }; },
  } as never;
  const worker = new AnchorOutboxWorker(repository, { submit: async () => ({ kind: "failed" as const, retryable: true, error: "unused" }), reconcile: async () => ({ kind: "failed" as const, retryable: true, error: "still unknown" }) });
  const result = await worker.reconcileNext(principal, limitedJob.id, "worker-a");
  assert.equal(result?.state, "failed");
  assert.deepEqual(outcomes, [{ kind: "terminal_failure", error: "still unknown" }]);
});
