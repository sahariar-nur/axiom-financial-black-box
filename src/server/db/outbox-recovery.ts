import type { AnchorPreflightResult } from "../stellar/testnet-anchor";
import { STELLAR_TESTNET_PASSPHRASE } from "../stellar/testnet-anchor";
import type { AnchorSubmissionAdapter } from "./postgres-outbox-worker";
import type { WorkspacePrincipal } from "../auth/principal";
import type { CommitmentRecord, OutboxRecord, PostgresCommitmentRepository } from "./postgres-commitment-repository";

export const ONE_TIME_OUTBOX_RECOVERY = Object.freeze({
  outboxId: "72e4196c-c193-4190-986f-0d24b416f9c7",
  decisionId: "810efbe6-4ec2-42ce-93f2-eae446467333",
  externalTransactionId: "b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6",
  confirmation: "RECOVER_EXISTING_FAILED_ANCHOR_72E4196C",
} as const);

export const SECOND_OUTBOX_RECOVERY = Object.freeze({
  outboxId: ONE_TIME_OUTBOX_RECOVERY.outboxId,
  decisionId: ONE_TIME_OUTBOX_RECOVERY.decisionId,
  externalTransactionId: ONE_TIME_OUTBOX_RECOVERY.externalTransactionId,
  confirmation: "RECOVER_EXISTING_FAILED_ANCHOR_72E4196C_GENERATION_2",
  generation: 2,
} as const);

const NOT_FOUND_RECONCILIATION = "Transaction is not available from the RPC history.";

export class OutboxRecoveryBlockedError extends Error {
  constructor() { super("Outbox recovery is unavailable until a fresh Testnet preflight and reconciliation are definitive."); this.name = "OutboxRecoveryBlockedError"; }
}

export class OutboxRecoveryConflictError extends Error {
  constructor() { super("This failed outbox is no longer eligible for one-time recovery."); this.name = "OutboxRecoveryConflictError"; }
}

type RecoveryRepository = Pick<PostgresCommitmentRepository, "getOutbox" | "get" | "authorizeRecovery">;
type RecoveryAdapter = Pick<AnchorSubmissionAdapter, "reconcile"> & {
  preflight(commitment: CommitmentRecord, outbox: OutboxRecord): Promise<AnchorPreflightResult>;
};

export async function authorizeOneTimeOutboxRecovery(
  principal: WorkspacePrincipal,
  outboxId: string,
  decisionId: string,
  confirmation: string,
  repository: RecoveryRepository,
  adapter: RecoveryAdapter,
): Promise<OutboxRecord> {
  return authorizeBoundedOutboxRecovery(principal, outboxId, decisionId, confirmation, repository, adapter, ONE_TIME_OUTBOX_RECOVERY, 1);
}

export async function authorizeSecondOutboxRecovery(
  principal: WorkspacePrincipal,
  outboxId: string,
  decisionId: string,
  confirmation: string,
  repository: RecoveryRepository,
  adapter: RecoveryAdapter,
): Promise<OutboxRecord> {
  return authorizeBoundedOutboxRecovery(principal, outboxId, decisionId, confirmation, repository, adapter, SECOND_OUTBOX_RECOVERY, 2);
}

async function authorizeBoundedOutboxRecovery(
  principal: WorkspacePrincipal,
  outboxId: string,
  decisionId: string,
  confirmation: string,
  repository: RecoveryRepository,
  adapter: RecoveryAdapter,
  recovery: { readonly outboxId: string; readonly decisionId: string; readonly externalTransactionId: string; readonly confirmation: string },
  generation: 1 | 2,
): Promise<OutboxRecord> {
  if (principal.role !== "admin" || outboxId !== recovery.outboxId || decisionId !== recovery.decisionId
    || confirmation !== recovery.confirmation) throw new OutboxRecoveryConflictError();
  const outbox = await repository.getOutbox(principal, outboxId);
  if (!outbox || outbox.state !== "failed" || outbox.attemptCount !== (generation === 2 ? 3 : 1)
    || !((outbox.recoveryGeneration ?? 0) === generation - 1 || (generation === 2 && (outbox.recoveryGeneration ?? 0) === 0))
    || outbox.externalTransactionId !== recovery.externalTransactionId
    || outbox.reconciliationRequired || outbox.leaseOwner || outbox.leaseExpiresAt) throw new OutboxRecoveryConflictError();
  const commitment = await repository.get(principal, outbox.commitmentId);
  if (!commitment || commitment.decisionId !== decisionId || !commitment.integrityVerified) throw new OutboxRecoveryConflictError();
  const preflight = await adapter.preflight(commitment, outbox);
  if (preflight.kind !== "ready" || preflight.networkPassphrase !== STELLAR_TESTNET_PASSPHRASE) throw new OutboxRecoveryBlockedError();
  const reconciliation = await adapter.reconcile(outbox, commitment);
  if (reconciliation.kind !== "unknown" || reconciliation.externalTransactionId !== recovery.externalTransactionId
    || reconciliation.error !== NOT_FOUND_RECONCILIATION) throw new OutboxRecoveryBlockedError();
  const recovered = await repository.authorizeRecovery(principal, outboxId, decisionId, recovery.externalTransactionId, generation);
  if (!recovered) throw new OutboxRecoveryConflictError();
  return recovered;
}

export const OUTBOX_RECOVERY_NOT_FOUND_RECONCILIATION = NOT_FOUND_RECONCILIATION;
