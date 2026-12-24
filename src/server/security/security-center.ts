import type { AuditPreviewItem } from "../db/postgres-workspace-repository";
import type { SecurityIntegritySummary } from "../db/postgres-commitment-repository";

export type EvidenceState = "implemented_unverified" | "available_unverified" | "verified_recorded" | "inconsistent" | "not_configured";

export function buildSecurityCenterReport(input: {
  auditEvents: readonly AuditPreviewItem[];
  integrity: SecurityIntegritySummary;
}) {
  const { auditEvents, integrity } = input;
  const verifiedAnchors = integrity.confirmedEvidenceCount;
  const anchorState: EvidenceState = integrity.inconsistentConfirmedCount > 0
    ? "inconsistent"
    : verifiedAnchors > 0 ? "verified_recorded" : "available_unverified";
  return {
    overall: { state: "review_required" as const, explanation: "AXIOM does not calculate an overall security score. Several external and operational controls remain unverified." },
    auditHistory: {
      state: "implemented_unverified" as const,
      source: "workspace.audit_events",
      previewCount: auditEvents.length,
      lastRecordedAt: auditEvents[0]?.occurredAt ?? null,
      explanation: "Database append-only controls are implemented and real PostgreSQL checks are recorded. This view does not cryptographically verify the history or establish that its contents are truthful.",
    },
    commitments: {
      state: integrity.commitmentCount === 0 ? "not_configured" as const : "available_unverified" as const,
      source: "workspace.decision_commitments protocol metadata",
      count: integrity.commitmentCount,
      supportedProtocolCount: integrity.supportedCommitmentCount,
      unsupportedProtocolCount: Math.max(0, integrity.commitmentCount - integrity.supportedCommitmentCount),
      explanation: "Record presence and protocol metadata are shown only. The Security Center has not recomputed private commitment material, so it does not claim cryptographic verification.",
    },
    stellar: {
      state: anchorState,
      source: "workspace.anchor_outbox and persisted verification evidence",
      network: "Stellar Testnet",
      expectedContractId: integrity.expectedContractId,
      counts: integrity.outboxCounts,
      confirmedWithConsistentEvidence: verifiedAnchors,
      inconsistentConfirmedRecords: integrity.inconsistentConfirmedCount,
      lastVerifiedAt: integrity.lastVerifiedAt,
      explanation: "Confirmed counts include only stored confirmed records whose transaction hash, contract, protocol version, commitment, and verification timestamps agree with the linked commitment. This is persisted prior verification evidence, not a new live RPC check.",
    },
    limitations: [
      { id: "auth0", state: "not_verified" as const, label: "A live Auth0 session, callback and protected workspace were observed; clean-session, CSRF and failure-path coverage remain unverified." },
      { id: "mfa", state: "not_verified" as const, label: "MFA and account recovery configuration has not been verified with an identity provider." },
      { id: "proof-bundle", state: "not_verified" as const, label: "The public demo verifies its stored commitment with the actual verifier; exported proof-bundle coverage remains outstanding." },
      { id: "production", state: "not_verified" as const, label: "The website is deployed live; production security acceptance, clean-session browser coverage and operations remain unverified." },
      { id: "operations", state: "not_verified" as const, label: "Backup recovery, monitoring, and incident-response readiness remain unverified." },
      { id: "browser", state: "not_verified" as const, label: "Full authenticated desktop, tablet, and mobile-browser acceptance remains incomplete." },
    ],
  };
}
