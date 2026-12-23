import "server-only";
import type { WorkspacePrincipal } from "../auth/principal";
import type { CommitmentRecord, OutboxRecord, PostgresCommitmentRepository } from "./postgres-commitment-repository";
import { authorizeOneTimeOutboxRecovery, authorizeSecondOutboxRecovery } from "./outbox-recovery";

export class UnknownAnchorOutcomeError extends Error {
  constructor(message = "External submission outcome is unknown and must be reconciled.") {
    super(message);
    this.name = "UnknownAnchorOutcomeError";
  }
}

export type AnchorSubmissionResult =
  | { readonly kind: "submitted" | "pending"; readonly externalTransactionId: string }
  | { readonly kind: "confirmed"; readonly externalTransactionId: string; readonly verifiedContractId: string; readonly verifiedEvent: Record<string, unknown>; readonly verificationResult: string }
  | { readonly kind: "unknown"; readonly externalTransactionId?: string; readonly error?: string }
  | { readonly kind: "unavailable"; readonly error: string }
  | { readonly kind: "failed"; readonly retryable: boolean; readonly error: string; readonly externalTransactionId?: string };

export interface AnchorSubmissionContext {
  persistExpectedContractId(contractId: string): Promise<void>;
  persistTransactionId(transactionId: string): Promise<void>;
}

export interface AnchorSubmissionAdapter {
  submit(commitment: CommitmentRecord, context: AnchorSubmissionContext): Promise<AnchorSubmissionResult>;
  reconcile(outbox: OutboxRecord, commitment: CommitmentRecord): Promise<AnchorSubmissionResult>;
  preflight?(commitment: CommitmentRecord, outbox: OutboxRecord): Promise<import("../stellar/testnet-anchor").AnchorPreflightResult>;
}

type WorkerRepository = Pick<PostgresCommitmentRepository, "claimNext" | "claimUnknown" | "get" | "recordOutcome" | "persistExpectedContractId" | "persistExternalTransactionId">;
type RecoveryWorkerRepository = WorkerRepository & Pick<PostgresCommitmentRepository, "getOutbox" | "authorizeRecovery">;
type ReconciliationRepository = WorkerRepository & Pick<PostgresCommitmentRepository, "claimUnknown" | "claimPending">;

/**
 * The worker has no default adapter. Phase 7 only provides this durable boundary;
 * a Phase 8 adapter must submit and independently reconcile external transactions.
 */
export class AnchorOutboxWorker {
  constructor(private readonly repository: WorkerRepository, private readonly adapter: AnchorSubmissionAdapter) {}

  async processNext(principal: WorkspacePrincipal, workerId: string): Promise<OutboxRecord | null> {
    const job = await this.repository.claimNext(principal, workerId);
    if (!job) return null;
    return this.submitClaimed(principal, workerId, job);
  }

  async reconcileNext(principal: WorkspacePrincipal, outboxId: string, workerId: string): Promise<OutboxRecord | null> {
    const reconciliationRepository = this.repository as ReconciliationRepository;
    const job = await reconciliationRepository.claimUnknown(principal, outboxId, workerId)
      ?? await reconciliationRepository.claimPending(principal, outboxId, workerId);
    if (!job) return null;
    try {
      const commitment = await this.repository.get(principal, job.commitmentId);
      if (!commitment) return this.applyResult(principal, workerId, job.id, { kind: "failed", retryable: false, error: "Commitment record unavailable." }, true);
      const result = await this.adapter.reconcile(job, commitment);
      return this.applyResult(principal, workerId, job.id, result, true);
    } catch (error) {
      if (error instanceof UnknownAnchorOutcomeError) return this.applyResult(principal, workerId, job.id, { kind: "unknown", error: error.message }, true);
      return this.applyResult(principal, workerId, job.id, { kind: "unknown", error: "Reconciliation failed before a definitive result." }, true);
    }
  }

  async recoverFailed(principal: WorkspacePrincipal, outboxId: string, decisionId: string, confirmation: string): Promise<OutboxRecord> {
    if (!this.adapter.preflight) throw new Error("Stellar Testnet preflight is unavailable.");
    const repository = this.repository as Partial<RecoveryWorkerRepository>;
    if (!repository.getOutbox || !repository.authorizeRecovery) throw new Error("Outbox recovery repository is unavailable.");
    return authorizeOneTimeOutboxRecovery(principal, outboxId, decisionId, confirmation, repository as RecoveryWorkerRepository, {
      preflight: this.adapter.preflight.bind(this.adapter),
      reconcile: this.adapter.reconcile.bind(this.adapter),
    });
  }

  async recoverSecondGeneration(principal: WorkspacePrincipal, outboxId: string, decisionId: string, confirmation: string): Promise<OutboxRecord> {
    if (!this.adapter.preflight) throw new Error("Stellar Testnet preflight is unavailable.");
    const repository = this.repository as Partial<RecoveryWorkerRepository>;
    if (!repository.getOutbox || !repository.authorizeRecovery) throw new Error("Outbox recovery repository is unavailable.");
    return authorizeSecondOutboxRecovery(principal, outboxId, decisionId, confirmation, repository as RecoveryWorkerRepository, {
      preflight: this.adapter.preflight.bind(this.adapter),
      reconcile: this.adapter.reconcile.bind(this.adapter),
    });
  }

  private async submitClaimed(principal: WorkspacePrincipal, workerId: string, job: OutboxRecord): Promise<OutboxRecord | null> {
    const commitment = await this.repository.get(principal, job.commitmentId);
    if (!commitment) return this.applyResult(principal, workerId, job.id, { kind: "failed", retryable: false, error: "Commitment record unavailable." });
    try {
      return this.applyResult(principal, workerId, job.id, await this.adapter.submit(commitment, {
        persistExpectedContractId: (contractId) => this.repository.persistExpectedContractId(principal, job.id, workerId, contractId),
        persistTransactionId: (transactionId) => this.repository.persistExternalTransactionId(principal, job.id, workerId, transactionId),
      }));
    } catch (error) {
      if (error instanceof UnknownAnchorOutcomeError) return this.applyResult(principal, workerId, job.id, { kind: "unknown", error: error.message });
      return this.applyResult(principal, workerId, job.id, { kind: "failed", retryable: true, error: "Submission failed before a definitive external result." });
    }
  }

  private applyResult(principal: WorkspacePrincipal, workerId: string, outboxId: string, result: AnchorSubmissionResult, reconciling = false): Promise<OutboxRecord | null> {
    if (result.kind === "unknown") return this.repository.recordOutcome(principal, outboxId, workerId, { kind: "submission_unknown", externalTransactionId: result.externalTransactionId, error: result.error });
    if (result.kind === "unavailable") return this.repository.recordOutcome(principal, outboxId, workerId, { kind: "verification_unavailable", error: result.error });
    if (result.kind === "confirmed") return this.repository.recordOutcome(principal, outboxId, workerId, { kind: "confirmed", externalTransactionId: result.externalTransactionId, verifiedContractId: result.verifiedContractId, verifiedEvent: result.verifiedEvent, verificationResult: result.verificationResult });
    if (result.kind === "submitted" || result.kind === "pending") return this.repository.recordOutcome(principal, outboxId, workerId, { kind: result.kind, externalTransactionId: result.externalTransactionId });
    if (result.kind === "failed") return this.repository.recordOutcome(principal, outboxId, workerId, { kind: !reconciling && result.retryable ? "retryable_failure" : "terminal_failure", error: result.error });
    throw new Error("Unsupported anchor submission result.");
  }
}
