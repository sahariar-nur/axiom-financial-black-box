import assert from "node:assert/strict";
import test from "node:test";
import { buildSecurityCenterReport } from "./security-center";

const counts = { queued: 0, processing: 0, submitted: 0, submission_unknown: 0, pending: 0, confirmed: 0, failed: 0, verification_unavailable: 0 } as const;
test("security center does not infer commitment verification from record presence", () => {
  const report = buildSecurityCenterReport({ auditEvents: [], integrity: { commitmentCount: 2, supportedCommitmentCount: 2, outboxCounts: counts, confirmedEvidenceCount: 0, inconsistentConfirmedCount: 0, lastVerifiedAt: null, expectedContractId: null } });
  assert.equal(report.commitments.state, "available_unverified");
  assert.equal(report.stellar.state, "available_unverified");
  assert.equal(report.overall.state, "review_required");
});

test("security center refuses a confirmed state when persisted evidence is inconsistent", () => {
  const report = buildSecurityCenterReport({ auditEvents: [], integrity: { commitmentCount: 1, supportedCommitmentCount: 1, outboxCounts: { ...counts, confirmed: 1 }, confirmedEvidenceCount: 0, inconsistentConfirmedCount: 1, lastVerifiedAt: null, expectedContractId: "C".repeat(56) } });
  assert.equal(report.stellar.state, "inconsistent");
  assert.equal(report.stellar.confirmedWithConsistentEvidence, 0);
  assert.equal(report.stellar.inconsistentConfirmedRecords, 1);
});

test("security center treats malformed persisted verification evidence as inconsistent", () => {
  const report = buildSecurityCenterReport({ auditEvents: [], integrity: { commitmentCount: 1, supportedCommitmentCount: 1, outboxCounts: { ...counts, confirmed: 1 }, confirmedEvidenceCount: 0, inconsistentConfirmedCount: 1, lastVerifiedAt: null, expectedContractId: null } });
  assert.equal(report.stellar.state, "inconsistent");
  assert.match(report.stellar.explanation, /persisted prior verification evidence/);
});

test("security center keeps unknown, pending, failed and unavailable distinct", () => {
  const report = buildSecurityCenterReport({ auditEvents: [], integrity: { commitmentCount: 0, supportedCommitmentCount: 0, outboxCounts: { ...counts, submission_unknown: 2, pending: 3, failed: 4, verification_unavailable: 5 }, confirmedEvidenceCount: 0, inconsistentConfirmedCount: 0, lastVerifiedAt: null, expectedContractId: null } });
  assert.equal(report.stellar.state, "available_unverified");
  assert.equal(report.stellar.counts.submission_unknown, 2);
  assert.equal(report.stellar.counts.pending, 3);
  assert.equal(report.stellar.counts.failed, 4);
  assert.equal(report.stellar.counts.verification_unavailable, 5);
});
