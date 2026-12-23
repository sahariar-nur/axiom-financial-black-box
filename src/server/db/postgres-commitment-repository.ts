import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { WorkspacePrincipal } from "../auth/principal";
import {
  buildPrivateProofBundle,
  canonicalizeJcs,
  commitmentMatches,
  createCommitmentMaterial,
  recomputeCommitment,
  type DecisionCommitmentSnapshot,
  type ProofBundleV1,
} from "../crypto/commitment-protocol";
import { readDecision, type DecisionRecord } from "./postgres-decision-ledger-repository";
import { WorkspaceConflictError, withWorkspaceTransaction } from "./workspace-transaction";

export type OutboxState = "queued" | "processing" | "submitted" | "submission_unknown" | "pending" | "confirmed" | "failed" | "verification_unavailable";

export interface CommitmentRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly decisionId: string;
  readonly recordVersion: 1;
  readonly protocolVersion: string;
  readonly canonicalization: string;
  readonly hashAlgorithm: string;
  readonly domainSeparator: string;
  readonly commitment: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly integrityVerified: boolean;
  readonly outbox: OutboxRecord;
}

export interface OutboxRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly commitmentId: string;
  readonly network: "testnet";
  readonly expectedContractId: string | null;
  readonly state: OutboxState;
  readonly attemptCount: number;
  readonly nextAttemptAt: string | null;
  readonly leaseOwner: string | null;
  readonly leaseExpiresAt: string | null;
  readonly externalTransactionId: string | null;
  readonly lastError: string | null;
  readonly reconciliationRequired: boolean;
  readonly submittedAt: string | null;
  readonly confirmedAt: string | null;
  readonly verifiedContractId: string | null;
  readonly verifiedEvent: Record<string, unknown> | null;
  readonly lastVerificationResult: string | null;
  readonly verifiedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly recoveryGeneration?: number;
}

export interface SecurityIntegritySummary {
  readonly commitmentCount: number;
  readonly supportedCommitmentCount: number;
  readonly outboxCounts: Readonly<Record<OutboxState, number>>;
  readonly confirmedEvidenceCount: number;
  readonly inconsistentConfirmedCount: number;
  readonly lastVerifiedAt: string | null;
  readonly expectedContractId: string | null;
}

type Client = import("pg").PoolClient;
type CommitmentRow = {
  id: string; workspace_id: string; decision_id: string; record_version: 1; protocol_version: string;
  canonicalization: string; hash_algorithm: string; domain_separator: string; commitment: string;
  created_by: string; created_at: Date; salt: Buffer; canonical_record: Record<string, unknown>; canonical_bytes: Buffer;
};
type OutboxRow = {
  id: string; workspace_id: string; commitment_id: string; network: "testnet"; expected_contract_id: string | null; state: OutboxState; attempt_count: number;
  next_attempt_at: Date | null; lease_owner: string | null; lease_expires_at: Date | null;
  external_transaction_id: string | null; last_error: string | null; reconciliation_required: boolean;
  submitted_at: Date | null; confirmed_at: Date | null; verified_contract_id: string | null; verified_event: Record<string, unknown> | null;
  last_verification_result: string | null; verified_at: Date | null; created_at: Date; recovery_generation: number; updated_at: Date;
};

const COMMITMENT_IDEMPOTENCY_DOMAIN = "AXIOM:COMMITMENT-IDEMPOTENCY:v1";
const LEASE_SECONDS = 60;
const MAX_ATTEMPTS = 8;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function idempotencyDigest(value: string): string {
  return createHash("sha256").update(COMMITMENT_IDEMPOTENCY_DOMAIN, "utf8").update("\0", "utf8").update(value, "utf8").digest("hex");
}

export function retryDelayMs(attemptCount: number): number {
  const attempt = Math.max(1, Math.min(attemptCount, MAX_ATTEMPTS));
  return Math.min(60 * 60 * 1000, 30 * 1000 * (2 ** (attempt - 1)));
}

function mapOutbox(row: OutboxRow): OutboxRecord {
  return {
    id: row.id, workspaceId: row.workspace_id, commitmentId: row.commitment_id, network: row.network,
    expectedContractId: row.expected_contract_id, state: row.state,
    attemptCount: row.attempt_count, nextAttemptAt: row.next_attempt_at?.toISOString() ?? null,
    leaseOwner: row.lease_owner, leaseExpiresAt: row.lease_expires_at?.toISOString() ?? null,
    externalTransactionId: row.external_transaction_id, lastError: row.last_error,
    reconciliationRequired: row.reconciliation_required, submittedAt: row.submitted_at?.toISOString() ?? null,
    confirmedAt: row.confirmed_at?.toISOString() ?? null, verifiedContractId: row.verified_contract_id,
    verifiedEvent: row.verified_event, lastVerificationResult: row.last_verification_result,
    verifiedAt: row.verified_at?.toISOString() ?? null, createdAt: row.created_at.toISOString(), recoveryGeneration: row.recovery_generation ?? 0, updatedAt: row.updated_at.toISOString(),
  };
}

async function readOutbox(client: Client, workspaceId: string, commitmentId: string): Promise<OutboxRecord | null> {
  const result = await client.query<OutboxRow>(`SELECT id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count,
      next_attempt_at, lease_owner, lease_expires_at, external_transaction_id, last_error,
      reconciliation_required, submitted_at, confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at
    FROM axiom.anchor_outbox WHERE workspace_id = $1 AND commitment_id = $2`, [workspaceId, commitmentId]);
  return result.rows[0] ? mapOutbox(result.rows[0]) : null;
}

async function readCommitment(client: Client, workspaceId: string, commitmentId: string): Promise<CommitmentRecord | null> {
  const result = await client.query<CommitmentRow>(`SELECT id, workspace_id, decision_id, record_version,
      protocol_version, canonicalization, hash_algorithm, domain_separator, commitment, created_by, created_at,
      salt, canonical_record, canonical_bytes
    FROM axiom.decision_commitments WHERE workspace_id = $1 AND id = $2`, [workspaceId, commitmentId]);
  const row = result.rows[0];
  if (!row) return null;
  const canonicalBytes = Buffer.from(row.canonical_bytes);
  let integrityVerified = false;
  try {
    const canonicalRecord = canonicalBytes.toString("utf8");
    const parsed = JSON.parse(canonicalRecord) as DecisionCommitmentSnapshot;
    integrityVerified = canonicalizeJcs(row.canonical_record) === canonicalRecord
      && commitmentMatches(row.commitment, recomputeCommitment(parsed, Buffer.from(row.salt)));
  } catch { integrityVerified = false; }
  const outbox = await readOutbox(client, workspaceId, row.id);
  if (!outbox) throw new Error("Commitment outbox record is unavailable.");
  return { id: row.id, workspaceId: row.workspace_id, decisionId: row.decision_id, recordVersion: 1,
    protocolVersion: row.protocol_version, canonicalization: row.canonicalization, hashAlgorithm: row.hash_algorithm,
    domainSeparator: row.domain_separator, commitment: row.commitment, createdBy: row.created_by,
    createdAt: row.created_at.toISOString(), integrityVerified, outbox };
}

function snapshotDecision(decision: DecisionRecord): DecisionCommitmentSnapshot {
  return {
    recordVersion: 1,
    decisionId: decision.id,
    workspaceId: decision.workspaceId,
    agentId: decision.agentId,
    submission: {
      source: decision.submissionSource,
      userId: decision.submittedByUserId,
      agentId: decision.submittedByAgentId,
      createdAt: decision.createdAt,
    },
    request: {
      amountMinor: decision.amountMinor,
      currency: decision.currency,
      actionCategory: decision.actionCategory,
      purpose: decision.purpose,
      metadata: decision.metadata,
      evidence: decision.evidence.map((item) => ({
        id: item.id, kind: item.kind, referenceKey: item.referenceKey, label: item.label,
        contentSha256: item.contentSha256, createdByUserId: item.createdBy, createdByAgentId: item.createdByAgentId,
      })),
    },
    policy: {
      versionId: decision.policyVersionId,
      version: decision.policyVersion,
      name: decision.policyName,
      criteria: decision.policyCriteria as unknown as Readonly<Record<string, unknown>> | null,
      outcome: decision.policyOutcome,
      reasonCodes: decision.reasonCodes,
      limitComparisons: decision.limitComparisons,
      evaluatorVersion: decision.evaluatorVersion,
      evaluatedAt: decision.evaluatedAt,
    },
    authorization: {
      status: decision.status,
      authorizedAmountMinor: decision.authorizedAmountMinor,
      humanDecision: decision.humanDecision,
      humanReason: decision.humanReason,
      humanAuthorizedBy: decision.humanAuthorizedBy,
      humanAuthorizedAt: decision.humanAuthorizedAt,
    },
    history: decision.events.map((item) => ({
      id: item.id, type: item.type, actorUserId: item.actorUserId, actorAgentId: item.actorAgentId,
      reason: item.reason, details: item.details, occurredAt: item.occurredAt,
    })),
  };
}

export class PostgresCommitmentRepository {
  async create(principal: WorkspacePrincipal, decisionId: string, idempotencyKey: string): Promise<{ commitment: CommitmentRecord; replayed: boolean } | null> {
    if (!UUID.test(decisionId) || idempotencyKey.length < 16 || idempotencyKey.length > 128) throw new WorkspaceConflictError();
    return withWorkspaceTransaction(principal, async (client) => {
      const keyDigest = idempotencyDigest(idempotencyKey);
      const existingKey = await client.query<{ decision_id: string; commitment_id: string }>(
        `SELECT c.decision_id, c.id AS commitment_id FROM axiom.anchor_outbox o
         JOIN axiom.decision_commitments c ON c.workspace_id = o.workspace_id AND c.id = o.commitment_id
         WHERE o.workspace_id = $1 AND o.idempotency_key = $2`, [principal.workspaceId, keyDigest]);
      if (existingKey.rows[0]) {
        if (existingKey.rows[0].decision_id !== decisionId) throw new WorkspaceConflictError();
        const replay = await readCommitment(client, principal.workspaceId, existingKey.rows[0].commitment_id);
        if (!replay) throw new Error("Commitment replay record is unavailable.");
        return { commitment: replay, replayed: true };
      }

      const decision = await readDecision(client, principal.workspaceId, decisionId, true);
      if (!decision) return null;
      if (decision.status !== "policy_allowed" && decision.status !== "authorized") throw new WorkspaceConflictError();
      const existingDecision = await client.query<{ id: string }>(
        "SELECT id FROM axiom.decision_commitments WHERE workspace_id = $1 AND decision_id = $2", [principal.workspaceId, decisionId]);
      if (existingDecision.rows[0]) {
        throw new WorkspaceConflictError();
      }

      const material = createCommitmentMaterial(snapshotDecision(decision));
      const commitmentId = randomUUID();
      await client.query(`INSERT INTO axiom.decision_commitments
        (id, workspace_id, decision_id, record_version, protocol_version, canonicalization, hash_algorithm,
         domain_separator, commitment, salt, canonical_record, canonical_bytes, created_by)
        VALUES ($1,$2,$3,1,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12)`, [
        commitmentId, principal.workspaceId, decisionId, "axiom-decision-commitment-v1", "RFC8785-JCS", "SHA-256",
        "AXIOM:DECISION-COMMITMENT:v1", material.commitment, material.salt, material.canonicalRecord,
        material.canonicalBytes, principal.userId,
      ]);
      const outboxId = randomUUID();
      await client.query(`INSERT INTO axiom.anchor_outbox
        (id, workspace_id, commitment_id, idempotency_key, state, next_attempt_at)
        VALUES ($1,$2,$3,$4,'queued',now())`, [outboxId, principal.workspaceId, commitmentId, keyDigest]);
      await client.query(`INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id)
        VALUES ($1,$2,$3,'commitment.created',$4)`, [randomUUID(), principal.workspaceId, principal.userId, commitmentId]);
      const created = await readCommitment(client, principal.workspaceId, commitmentId);
      if (!created) throw new Error("Created commitment record is unavailable.");
      return { commitment: created, replayed: false };
    });
  }

  async get(principal: WorkspacePrincipal, commitmentId: string): Promise<CommitmentRecord | null> {
    return withWorkspaceTransaction(principal, (client) => readCommitment(client, principal.workspaceId, commitmentId));
  }

  async getForDecision(principal: WorkspacePrincipal, decisionId: string): Promise<CommitmentRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<{ id: string }>(
        "SELECT id FROM axiom.decision_commitments WHERE workspace_id = $1 AND decision_id = $2", [principal.workspaceId, decisionId]);
      return result.rows[0] ? readCommitment(client, principal.workspaceId, result.rows[0].id) : null;
    });
  }

  async listOutbox(principal: WorkspacePrincipal): Promise<readonly OutboxRecord[]> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<OutboxRow>(`SELECT id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count,
        next_attempt_at, lease_owner, lease_expires_at, external_transaction_id, last_error,
        reconciliation_required, submitted_at, confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at
        FROM axiom.anchor_outbox WHERE workspace_id = $1 ORDER BY created_at DESC, id`, [principal.workspaceId]);
      return result.rows.map(mapOutbox);
    });
  }

  async getSecurityIntegritySummary(principal: WorkspacePrincipal): Promise<SecurityIntegritySummary> {
    return withWorkspaceTransaction(principal, async (client) => {
      const commitments = await client.query<{ total: string; supported: string }>(
        `SELECT count(*) AS total,
          count(*) FILTER (WHERE protocol_version = 'axiom-decision-commitment-v1'
            AND record_version = 1 AND canonicalization = 'RFC8785-JCS'
            AND hash_algorithm = 'SHA-256' AND domain_separator = 'AXIOM:DECISION-COMMITMENT:v1') AS supported
         FROM axiom.decision_commitments WHERE workspace_id = $1`, [principal.workspaceId]);
      const anchors = await client.query<{ state: OutboxState; count: string }>(
        `SELECT state, count(*) AS count FROM axiom.anchor_outbox WHERE workspace_id = $1 GROUP BY state`, [principal.workspaceId]);
      const verified = await client.query<{ count: string; inconsistent: string; last_verified_at: Date | null; expected_contract_ids: string[] | null }>(
        `SELECT count(*) FILTER (WHERE o.state = 'confirmed'
            AND o.external_transaction_id = o.verified_event->>'transactionHash'
            AND o.expected_contract_id = o.verified_contract_id
            AND o.verified_event->>'contractId' = o.verified_contract_id
            AND o.verified_event->>'commitment' = c.commitment
            AND o.verified_event->>'protocolVersion' = '1'
            AND o.verified_at IS NOT NULL AND o.confirmed_at IS NOT NULL
            AND o.verified_at <= now() AND o.confirmed_at <= now()
            AND (o.submitted_at IS NULL OR o.verified_at >= o.submitted_at)
            AND o.last_verification_result = 'Stellar Testnet SUCCESS transaction and exact AXIOM anchor event verified.') AS count,
          count(*) FILTER (WHERE o.state = 'confirmed'
            AND NOT (o.external_transaction_id = o.verified_event->>'transactionHash'
              AND o.expected_contract_id = o.verified_contract_id
              AND o.verified_event->>'contractId' = o.verified_contract_id
              AND o.verified_event->>'commitment' = c.commitment
              AND o.verified_event->>'protocolVersion' = '1'
              AND o.verified_at IS NOT NULL AND o.confirmed_at IS NOT NULL
              AND o.verified_at <= now() AND o.confirmed_at <= now()
              AND (o.submitted_at IS NULL OR o.verified_at >= o.submitted_at)
              AND o.last_verification_result = 'Stellar Testnet SUCCESS transaction and exact AXIOM anchor event verified.')) AS inconsistent,
          max(o.verified_at) FILTER (WHERE o.state = 'confirmed'
            AND o.external_transaction_id = o.verified_event->>'transactionHash'
            AND o.expected_contract_id = o.verified_contract_id
            AND o.verified_event->>'contractId' = o.verified_contract_id
            AND o.verified_event->>'commitment' = c.commitment
            AND o.verified_event->>'protocolVersion' = '1'
            AND o.verified_at IS NOT NULL AND o.confirmed_at IS NOT NULL
            AND o.verified_at <= now() AND o.confirmed_at <= now()
            AND (o.submitted_at IS NULL OR o.verified_at >= o.submitted_at)
            AND o.last_verification_result = 'Stellar Testnet SUCCESS transaction and exact AXIOM anchor event verified.') AS last_verified_at,
          array_agg(DISTINCT o.expected_contract_id) FILTER (WHERE o.expected_contract_id IS NOT NULL) AS expected_contract_ids
         FROM axiom.anchor_outbox o JOIN axiom.decision_commitments c
           ON c.workspace_id = o.workspace_id AND c.id = o.commitment_id
         WHERE o.workspace_id = $1`, [principal.workspaceId]);
      const outboxCounts: Record<OutboxState, number> = { queued: 0, processing: 0, submitted: 0, submission_unknown: 0, pending: 0, confirmed: 0, failed: 0, verification_unavailable: 0 };
      for (const row of anchors.rows) if (row.state in outboxCounts) outboxCounts[row.state] = Number(row.count);
      const confirmedCount = outboxCounts.confirmed;
      const evidenceCount = Number(verified.rows[0]?.count ?? 0);
      return {
        commitmentCount: Number(commitments.rows[0]?.total ?? 0),
        supportedCommitmentCount: Number(commitments.rows[0]?.supported ?? 0),
        outboxCounts,
        confirmedEvidenceCount: evidenceCount,
        inconsistentConfirmedCount: Math.max(0, confirmedCount - evidenceCount),
        lastVerifiedAt: verified.rows[0]?.last_verified_at?.toISOString() ?? null,
        expectedContractId: verified.rows[0]?.expected_contract_ids?.length === 1 ? verified.rows[0].expected_contract_ids[0] : null,
      };
    });
  }

  async getOutbox(principal: WorkspacePrincipal, outboxId: string): Promise<OutboxRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<OutboxRow>(`SELECT id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count,
        next_attempt_at, lease_owner, lease_expires_at, external_transaction_id, last_error,
        reconciliation_required, submitted_at, confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at
        FROM axiom.anchor_outbox WHERE workspace_id = $1 AND id = $2`, [principal.workspaceId, outboxId]);
      return result.rows[0] ? mapOutbox(result.rows[0]) : null;
    });
  }

  async authorizeRecovery(principal: WorkspacePrincipal, outboxId: string, decisionId: string, externalTransactionId: string, recoveryGeneration = 1): Promise<OutboxRecord | null> {
    if (recoveryGeneration !== 1 && recoveryGeneration !== 2) throw new WorkspaceConflictError();
    const recoverySetting = recoveryGeneration === 2 ? "authorized-v2" : "authorized-v1";
    const expectedAttemptCount = recoveryGeneration === 2 ? 3 : 1;
    const expectedCurrentGeneration = recoveryGeneration - 1;
    return withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', 'admin-recovery', true), set_config('axiom.outbox_recovery', $1, true)", [recoverySetting]);
      const current = await client.query<OutboxRow>(`SELECT o.id, o.workspace_id, o.commitment_id, o.network, o.expected_contract_id, o.state, o.attempt_count,
          o.next_attempt_at, o.lease_owner, o.lease_expires_at, o.external_transaction_id, o.last_error,
          o.reconciliation_required, o.submitted_at, o.confirmed_at, o.verified_contract_id, o.verified_event,
          o.last_verification_result, o.verified_at, o.created_at, o.updated_at
        FROM axiom.anchor_outbox o
        JOIN axiom.decision_commitments c ON c.workspace_id = o.workspace_id AND c.id = o.commitment_id
        WHERE o.workspace_id = $1 AND o.id = $2 AND c.decision_id = $3
          AND o.network = 'testnet' AND o.state = 'failed' AND o.attempt_count = $5
          AND (o.recovery_generation = $6 OR ($7 = 2 AND o.recovery_generation = 0 AND EXISTS (
            SELECT 1 FROM axiom.anchor_outbox_attempts prior_recovery
            WHERE prior_recovery.workspace_id = o.workspace_id AND prior_recovery.outbox_id = o.id
              AND prior_recovery.outcome = 'recovery_authorized'
              AND prior_recovery.external_transaction_id = o.external_transaction_id
          )))
          AND o.external_transaction_id = $4::text AND o.reconciliation_required = false
          AND o.lease_owner IS NULL AND o.lease_expires_at IS NULL
          AND o.confirmed_at IS NULL AND o.verified_at IS NULL
          AND o.verified_contract_id IS NULL AND o.verified_event IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM axiom.anchor_outbox_attempts prior
            WHERE prior.workspace_id = o.workspace_id AND prior.outbox_id = o.id
              AND prior.external_transaction_id IS NOT NULL
              AND prior.external_transaction_id <> $4::text
          )
        FOR UPDATE OF o`, [principal.workspaceId, outboxId, decisionId, externalTransactionId, expectedAttemptCount, expectedCurrentGeneration, recoveryGeneration]);

      if (!current.rows[0]) return null;
      const updated = await client.query<OutboxRow>(`UPDATE axiom.anchor_outbox
        SET state = 'queued', recovery_generation = $4, next_attempt_at = now(), lease_owner = NULL, lease_expires_at = NULL
        WHERE workspace_id = $1 AND id = $2 AND network = 'testnet' AND state = 'failed' AND attempt_count = $5
          AND external_transaction_id = $3::text AND reconciliation_required = false
          AND (recovery_generation = $6 OR ($4 = 2 AND recovery_generation = 0 AND EXISTS (
            SELECT 1 FROM axiom.anchor_outbox_attempts prior_recovery
            WHERE prior_recovery.workspace_id = anchor_outbox.workspace_id AND prior_recovery.outbox_id = anchor_outbox.id
              AND prior_recovery.outcome = 'recovery_authorized'
              AND prior_recovery.external_transaction_id = anchor_outbox.external_transaction_id
          )))
          AND confirmed_at IS NULL AND verified_at IS NULL
          AND verified_contract_id IS NULL AND verified_event IS NULL
        RETURNING id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count, next_attempt_at,
          lease_owner, lease_expires_at, external_transaction_id, last_error, reconciliation_required, submitted_at,
          confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at`,
        [principal.workspaceId, outboxId, externalTransactionId, recoveryGeneration, expectedAttemptCount, expectedCurrentGeneration]);
      if (!updated.rows[0]) return null;
      await this.appendAttempt(client, principal.workspaceId, outboxId, expectedAttemptCount, "recovery_authorized", "admin-recovery", externalTransactionId,
        `${recoveryGeneration === 2 ? "Second bounded" : "One-time"} recovery generation ${recoveryGeneration} authorized after fresh Testnet preflight and absent transaction history.`);
      await client.query(`INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id)
        VALUES ($1,$2,$3,'anchor.recovery.authorized',$4)`, [randomUUID(), principal.workspaceId, principal.userId, outboxId]);
      return mapOutbox(updated.rows[0]);
    });
  }

  async claimNext(principal: WorkspacePrincipal, workerId: string): Promise<OutboxRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', $1, true)", [workerId]);
      const result = await client.query<OutboxRow>(`SELECT id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count,
        next_attempt_at, lease_owner, lease_expires_at, external_transaction_id, last_error,
        reconciliation_required, submitted_at, confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at
        FROM axiom.anchor_outbox
        WHERE workspace_id = $1 AND state = 'queued' AND next_attempt_at <= now()
        ORDER BY next_attempt_at, id FOR UPDATE SKIP LOCKED LIMIT 1`, [principal.workspaceId]);
      const row = result.rows[0];
      if (!row) return null;
      const updated = await client.query<OutboxRow>(`UPDATE axiom.anchor_outbox SET state = 'processing',
        attempt_count = attempt_count + 1, lease_owner = $2, lease_expires_at = now() + ($3 || ' seconds')::interval,
        next_attempt_at = NULL, last_error = NULL WHERE id = $1
        RETURNING id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count, next_attempt_at, lease_owner,
          lease_expires_at, external_transaction_id, last_error, reconciliation_required, submitted_at,
          confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at`, [row.id, workerId, LEASE_SECONDS]);
      await this.appendAttempt(client, principal.workspaceId, row.id, updated.rows[0].attempt_count, "claimed", workerId);
      return mapOutbox(updated.rows[0]);
    });
  }

  async claimUnknown(principal: WorkspacePrincipal, outboxId: string, workerId: string): Promise<OutboxRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', $1, true)", [workerId]);
      const result = await client.query<OutboxRow>(`SELECT id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count,
        next_attempt_at, lease_owner, lease_expires_at, external_transaction_id, last_error,
        reconciliation_required, submitted_at, confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at
        FROM axiom.anchor_outbox WHERE workspace_id = $1 AND id = $2 AND state = 'submission_unknown' FOR UPDATE`, [principal.workspaceId, outboxId]);
      if (!result.rows[0]) return null;
      if (result.rows[0].attempt_count >= MAX_ATTEMPTS) {
        const terminal = await client.query<OutboxRow>(`UPDATE axiom.anchor_outbox SET state = 'failed',
          next_attempt_at = NULL, lease_owner = NULL, lease_expires_at = NULL,
          last_error = 'Retry limit exhausted; external outcome requires manual review',
          reconciliation_required = false
          WHERE id = $1
          RETURNING id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count, next_attempt_at, lease_owner,
            lease_expires_at, external_transaction_id, last_error, reconciliation_required, submitted_at,
            confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at`, [outboxId]);
        await this.appendAttempt(client, principal.workspaceId, outboxId, result.rows[0].attempt_count,
          "terminal_failure", workerId, undefined, "Retry limit exhausted; external outcome requires manual review");
        await client.query(`INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id)
          VALUES ($1,$2,$3,'anchor.failed',$4)`, [randomUUID(), principal.workspaceId, principal.userId, outboxId]);
        return mapOutbox(terminal.rows[0]);
      }
      const updated = await client.query<OutboxRow>(`UPDATE axiom.anchor_outbox SET state = 'processing',
        attempt_count = attempt_count + 1, lease_owner = $2, lease_expires_at = now() + ($3 || ' seconds')::interval,
        next_attempt_at = NULL WHERE id = $1
        RETURNING id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count, next_attempt_at, lease_owner,
          lease_expires_at, external_transaction_id, last_error, reconciliation_required, submitted_at,
          confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at`, [outboxId, workerId, LEASE_SECONDS]);
      return mapOutbox(updated.rows[0]);
    });
  }

  async claimPending(principal: WorkspacePrincipal, outboxId: string, workerId: string): Promise<OutboxRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', $1, true)", [workerId]);
      const result = await client.query<OutboxRow>(`SELECT id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count,
        next_attempt_at, lease_owner, lease_expires_at, external_transaction_id, last_error,
        reconciliation_required, submitted_at, confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at
        FROM axiom.anchor_outbox WHERE workspace_id = $1 AND id = $2
          AND (state IN ('submitted','pending') OR (state = 'processing' AND lease_owner = $3)) FOR UPDATE`, [principal.workspaceId, outboxId, workerId]);
      if (!result.rows[0]) return null;
      if (result.rows[0].state === "processing") return mapOutbox(result.rows[0]);
      const updated = await client.query<OutboxRow>(`UPDATE axiom.anchor_outbox SET state = 'processing',
        lease_owner = $2, lease_expires_at = now() + ($3 || ' seconds')::interval,
        next_attempt_at = NULL WHERE id = $1
        RETURNING id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count, next_attempt_at, lease_owner,
          lease_expires_at, external_transaction_id, last_error, reconciliation_required, submitted_at,
          confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at`, [outboxId, workerId, LEASE_SECONDS]);
      return mapOutbox(updated.rows[0]);
    });
  }

  async recoverExpiredLeases(principal: WorkspacePrincipal, workerId: string): Promise<number> {
    return withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', $1, true)", [workerId]);
      const rows = await client.query<{ id: string; attempt_count: number }>(`SELECT id, attempt_count FROM axiom.anchor_outbox
        WHERE workspace_id = $1 AND state = 'processing' AND lease_expires_at < now() FOR UPDATE SKIP LOCKED`, [principal.workspaceId]);
      for (const row of rows.rows) {
        await client.query(`UPDATE axiom.anchor_outbox SET state = 'submission_unknown', reconciliation_required = true,
          lease_owner = NULL, lease_expires_at = NULL, last_error = 'Worker lease expired; external outcome must be reconciled'
          WHERE id = $1`, [row.id]);
        await this.appendAttempt(client, principal.workspaceId, row.id, row.attempt_count, "lease_recovered", workerId);
        await client.query(`INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id)
          VALUES ($1,$2,$3,'anchor.submission_unknown',$4)`, [randomUUID(), principal.workspaceId, principal.userId, row.id]);
      }
      return rows.rowCount ?? 0;
    });
  }

  async persistExternalTransactionId(principal: WorkspacePrincipal, outboxId: string, workerId: string, transactionId: string): Promise<void> {
    if (!/^[0-9a-f]{64}$/i.test(transactionId)) throw new WorkspaceConflictError();
    await withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', $1, true)", [workerId]);
      const result = await client.query(`UPDATE axiom.anchor_outbox AS o SET external_transaction_id = $1
        WHERE o.workspace_id = $2 AND o.id = $3 AND o.state = 'processing' AND o.lease_owner = $4
          AND (o.external_transaction_id IS NULL OR o.external_transaction_id = $1 OR (
            o.attempt_count > 1
            AND EXISTS (
              SELECT 1 FROM axiom.anchor_outbox_attempts recovery
              WHERE recovery.workspace_id = o.workspace_id
                AND recovery.outbox_id = o.id
                AND recovery.outcome = 'recovery_authorized'
                AND recovery.external_transaction_id = o.external_transaction_id
            )
          ))`, [transactionId, principal.workspaceId, outboxId, workerId]);
      if (result.rowCount !== 1) throw new WorkspaceConflictError();
    });
  }

  async persistExpectedContractId(principal: WorkspacePrincipal, outboxId: string, workerId: string, contractId: string): Promise<void> {
    if (!/^C[A-Z2-7]{55}$/.test(contractId)) throw new WorkspaceConflictError();
    await withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', $1, true)", [workerId]);
      const result = await client.query(`UPDATE axiom.anchor_outbox SET expected_contract_id = COALESCE(expected_contract_id, $1)
        WHERE workspace_id = $2 AND id = $3 AND state = 'processing' AND lease_owner = $4
          AND (expected_contract_id IS NULL OR expected_contract_id = $1)`, [contractId, principal.workspaceId, outboxId, workerId]);
      if (result.rowCount !== 1) throw new WorkspaceConflictError();
    });
  }

  async recordOutcome(principal: WorkspacePrincipal, outboxId: string, workerId: string,
    outcome: { kind: "submitted" | "pending" | "submission_unknown" | "confirmed" | "verification_unavailable" | "retryable_failure" | "terminal_failure"; externalTransactionId?: string; error?: string; verifiedContractId?: string; verifiedEvent?: Record<string, unknown>; verificationResult?: string }): Promise<OutboxRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      await client.query("SELECT set_config('axiom.outbox_worker', $1, true)", [workerId]);
      const current = await client.query<OutboxRow>(`SELECT id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count,
        next_attempt_at, lease_owner, lease_expires_at, external_transaction_id, last_error,
        reconciliation_required, submitted_at, confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at
        FROM axiom.anchor_outbox WHERE workspace_id = $1 AND id = $2 AND state = 'processing' AND lease_owner = $3 FOR UPDATE`,
        [principal.workspaceId, outboxId, workerId]);
      if (!current.rows[0]) return null;
      const row = current.rows[0];
      const error = outcome.error?.slice(0, 1000) || null;
      let state: OutboxState;
      let nextAttempt: string | null = null;
      let reconciliationRequired = row.reconciliation_required;
      if (outcome.kind === "retryable_failure") {
        if (row.attempt_count >= MAX_ATTEMPTS) state = "failed";
        else { state = "queued"; nextAttempt = `${retryDelayMs(row.attempt_count)} milliseconds`; }
      } else if (outcome.kind === "terminal_failure") state = "failed";
      else if (outcome.kind === "submission_unknown") { state = "submission_unknown"; reconciliationRequired = true; }
      else if (outcome.kind === "submitted") state = "submitted";
      else if (outcome.kind === "pending") state = "pending";
      else if (outcome.kind === "confirmed") state = "confirmed";
      else state = "verification_unavailable";
      const updated = await client.query<OutboxRow>(`UPDATE axiom.anchor_outbox SET state = $1,
        next_attempt_at = CASE WHEN $2::text IS NULL THEN NULL ELSE now() + $2::interval END,
        lease_owner = NULL, lease_expires_at = NULL, external_transaction_id = COALESCE($3, external_transaction_id),
        last_error = $4, reconciliation_required = $5,
        verified_contract_id = COALESCE($6, verified_contract_id),
        verified_event = COALESCE($7::jsonb, verified_event),
        last_verification_result = COALESCE($8, last_verification_result),
        submitted_at = CASE WHEN $1 IN ('submitted','pending','confirmed') THEN COALESCE(submitted_at, now()) ELSE submitted_at END,
        confirmed_at = CASE WHEN $1 = 'confirmed' THEN now() ELSE confirmed_at END,
        verified_at = CASE WHEN $1 = 'confirmed' THEN now() ELSE verified_at END
        WHERE id = $9 RETURNING id, workspace_id, commitment_id, network, expected_contract_id, state, attempt_count, next_attempt_at, lease_owner,
          lease_expires_at, external_transaction_id, last_error, reconciliation_required, submitted_at,
          confirmed_at, verified_contract_id, verified_event, last_verification_result, verified_at, created_at, recovery_generation, updated_at`, [state, nextAttempt, outcome.externalTransactionId ?? null, error, reconciliationRequired, outcome.verifiedContractId ?? null, outcome.verifiedEvent ? JSON.stringify(outcome.verifiedEvent) : null, outcome.verificationResult ?? null, outboxId]);
      await this.appendAttempt(client, principal.workspaceId, outboxId, row.attempt_count,
        outcome.kind === "retryable_failure" ? (state === "failed" ? "terminal_failure" : "retryable_failure") : outcome.kind,
        workerId, outcome.externalTransactionId, error);
      const auditAction = state === "confirmed" ? "anchor.verified" : state === "submission_unknown" ? "anchor.submission_unknown" : state === "verification_unavailable" ? "anchor.verification_unavailable" : state === "failed" ? "anchor.failed" : (state === "submitted" || state === "pending") ? "anchor.submitted" : null;
      if (auditAction) {
        await client.query(`INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id)
          VALUES ($1,$2,$3,$4,$5)`, [randomUUID(), principal.workspaceId, principal.userId, auditAction, outboxId]);
      }
      return mapOutbox(updated.rows[0]);
    });
  }

  async getPrivateProofBundle(principal: WorkspacePrincipal, commitmentId: string): Promise<ProofBundleV1 | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<{ commitment: string; salt: Buffer; canonical_record: Record<string, unknown>; canonical_bytes: Buffer }>(
        `SELECT commitment, salt, canonical_record, canonical_bytes FROM axiom.decision_commitments
         WHERE workspace_id = $1 AND id = $2`, [principal.workspaceId, commitmentId]);
      const row = result.rows[0];
      if (!row) return null;
      const canonicalRecord = Buffer.from(row.canonical_bytes).toString("utf8");
      const material = { snapshot: row.canonical_record as never, canonicalRecord, canonicalBytes: Buffer.from(row.canonical_bytes), salt: Buffer.from(row.salt), commitment: row.commitment };
      return buildPrivateProofBundle(material);
    });
  }

  private async appendAttempt(client: Client, workspaceId: string, outboxId: string, attemptNumber: number, outcome: string,
    workerId: string, externalTransactionId?: string, error?: string | null): Promise<void> {
    await client.query(`INSERT INTO axiom.anchor_outbox_attempts
      (id, workspace_id, outbox_id, attempt_number, outcome, worker_id, external_transaction_id, error)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [randomUUID(), workspaceId, outboxId, attemptNumber, outcome, workerId,
      externalTransactionId ?? null, error ?? null]);
  }
}
