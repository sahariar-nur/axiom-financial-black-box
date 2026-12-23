import assert from "node:assert/strict";
import test from "node:test";
import type { WorkspacePrincipal } from "../auth/principal";
import type { CommitmentRecord, OutboxRecord } from "./postgres-commitment-repository";
import type { AnchorSubmissionResult } from "./postgres-outbox-worker";
import {
  authorizeOneTimeOutboxRecovery,
  ONE_TIME_OUTBOX_RECOVERY,
  OutboxRecoveryBlockedError,
  OutboxRecoveryConflictError,
  OUTBOX_RECOVERY_NOT_FOUND_RECONCILIATION,
} from "./outbox-recovery";

const principal: WorkspacePrincipal = {
  userId: "10000000-0000-4000-8000-000000000001",
  workspaceId: "20000000-0000-4000-8000-000000000001",
  role: "admin",
  issuer: "https://axiom-test.us.auth0.com/",
  subject: "auth0|synthetic",
};

const outbox: OutboxRecord = {
  id: ONE_TIME_OUTBOX_RECOVERY.outboxId, workspaceId: principal.workspaceId, commitmentId: "70000000-0000-4000-8000-000000000001",
  network: "testnet", expectedContractId: "CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3",
  state: "failed", attemptCount: 1, nextAttemptAt: null, leaseOwner: null, leaseExpiresAt: null,
  externalTransactionId: ONE_TIME_OUTBOX_RECOVERY.externalTransactionId, lastError: "Stellar RPC rejected the transaction (txBadAuth).",
  reconciliationRequired: false, submittedAt: null, confirmedAt: null, verifiedContractId: null, verifiedEvent: null,
  lastVerificationResult: null, verifiedAt: null, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
};

const commitment: CommitmentRecord = {
  id: outbox.commitmentId, workspaceId: principal.workspaceId, decisionId: ONE_TIME_OUTBOX_RECOVERY.decisionId, recordVersion: 1,
  protocolVersion: "axiom-decision-commitment-v1", canonicalization: "RFC8785-JCS", hashAlgorithm: "SHA-256",
  domainSeparator: "AXIOM:DECISION-COMMITMENT:v1", commitment: "ab".repeat(32), createdBy: principal.userId,
  createdAt: new Date(0).toISOString(), integrityVerified: true, outbox,
};

function fake(options: { current?: OutboxRecord; preflight?: "ready" | "failed"; reconcile?: "not_found" | "unknown" | "confirmed" } = {}) {
  let current = options.current ?? outbox;
  let writes = 0;
  let submitted = 0;
  const repository = {
    getOutbox: async () => current,
    get: async () => commitment,
    authorizeRecovery: async () => {
      if (current.state !== "failed") return null;
      writes += 1;
      current = { ...current, state: "queued", nextAttemptAt: new Date(1).toISOString() };
      return current;
    },
  };
  const adapter = {
    preflight: async () => options.preflight === "failed" ? { kind: "failed" as const, error: "simulation rejected" } : { kind: "ready" as const, networkPassphrase: "Test SDF Network ; September 2015" },
    reconcile: async (): Promise<AnchorSubmissionResult> => options.reconcile === "unknown"
      ? { kind: "unknown" as const, externalTransactionId: ONE_TIME_OUTBOX_RECOVERY.externalTransactionId, error: "RPC unavailable" }
      : options.reconcile === "confirmed"
        ? { kind: "confirmed" as const, externalTransactionId: ONE_TIME_OUTBOX_RECOVERY.externalTransactionId, verifiedContractId: outbox.expectedContractId!, verifiedEvent: {}, verificationResult: "verified" }
        : { kind: "unknown" as const, externalTransactionId: ONE_TIME_OUTBOX_RECOVERY.externalTransactionId, error: OUTBOX_RECOVERY_NOT_FOUND_RECONCILIATION },
    submit: async () => { submitted += 1; return { kind: "pending" as const, externalTransactionId: outbox.externalTransactionId }; },
  };
  return { repository, adapter, stats: () => ({ writes, submitted }) };
}

test("recovery rejects wrong confirmation, target, or non-admin principal before preflight", async () => {
  const { repository, adapter } = fake();
  await assert.rejects(() => authorizeOneTimeOutboxRecovery(principal, outbox.id, ONE_TIME_OUTBOX_RECOVERY.decisionId, "wrong", repository, adapter), OutboxRecoveryConflictError);
  await assert.rejects(() => authorizeOneTimeOutboxRecovery({ ...principal, role: "operator" }, outbox.id, ONE_TIME_OUTBOX_RECOVERY.decisionId, ONE_TIME_OUTBOX_RECOVERY.confirmation, repository, adapter), OutboxRecoveryConflictError);
  await assert.rejects(() => authorizeOneTimeOutboxRecovery(principal, "80000000-0000-4000-8000-000000000001", ONE_TIME_OUTBOX_RECOVERY.decisionId, ONE_TIME_OUTBOX_RECOVERY.confirmation, repository, adapter), OutboxRecoveryConflictError);
});

test("recovery requires fresh preflight and definitive absent-history reconciliation", async () => {
  for (const options of [{ preflight: "failed" as const }, { reconcile: "unknown" as const }, { reconcile: "confirmed" as const }]) {
    const { repository, adapter, stats } = fake(options);
    await assert.rejects(() => authorizeOneTimeOutboxRecovery(principal, outbox.id, ONE_TIME_OUTBOX_RECOVERY.decisionId, ONE_TIME_OUTBOX_RECOVERY.confirmation, repository, adapter), OutboxRecoveryBlockedError);
    assert.deepEqual(stats(), { writes: 0, submitted: 0 });
  }
});

test("recovery authorizes exactly one queued transition and never submits", async () => {
  const { repository, adapter, stats } = fake();
  const recovered = await authorizeOneTimeOutboxRecovery(principal, outbox.id, ONE_TIME_OUTBOX_RECOVERY.decisionId, ONE_TIME_OUTBOX_RECOVERY.confirmation, repository, adapter);
  assert.equal(recovered.state, "queued");
  assert.deepEqual(stats(), { writes: 1, submitted: 0 });
  await assert.rejects(() => authorizeOneTimeOutboxRecovery(principal, outbox.id, ONE_TIME_OUTBOX_RECOVERY.decisionId, ONE_TIME_OUTBOX_RECOVERY.confirmation, repository, adapter), OutboxRecoveryConflictError);
  assert.deepEqual(stats(), { writes: 1, submitted: 0 });
});

test("concurrent recovery attempts serialize at the repository boundary", async () => {
  const { repository, adapter, stats } = fake();
  const results = await Promise.allSettled([
    authorizeOneTimeOutboxRecovery(principal, outbox.id, ONE_TIME_OUTBOX_RECOVERY.decisionId, ONE_TIME_OUTBOX_RECOVERY.confirmation, repository, adapter),
    authorizeOneTimeOutboxRecovery(principal, outbox.id, ONE_TIME_OUTBOX_RECOVERY.decisionId, ONE_TIME_OUTBOX_RECOVERY.confirmation, repository, adapter),
  ]);
  assert.equal(results.filter((result) => result.status === "fulfilled").length, 1);
  assert.equal(results.filter((result) => result.status === "rejected" && result.reason instanceof OutboxRecoveryConflictError).length, 1);
  assert.deepEqual(stats(), { writes: 1, submitted: 0 });
});
