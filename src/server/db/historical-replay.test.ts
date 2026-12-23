import test from "node:test";
import assert from "node:assert/strict";
import { replayHistoricalDecision, type DecisionRecord } from "./postgres-decision-ledger-repository";

const decisionId = "60000000-0000-4000-8000-000000000001";
const workspaceId = "20000000-0000-4000-8000-000000000001";
const agentId = "40000000-0000-4000-8000-000000000001";
const policyVersionId = "50000000-0000-4000-8000-000000000001";
const createdAt = "2026-12-19T00:00:00.000Z";
const evaluatedAt = "2026-12-19T00:01:00.000Z";

function decision(overrides: Partial<DecisionRecord> = {}): DecisionRecord {
  return {
    id: decisionId, workspaceId, agentId, agentName: "Registered agent", submittedBy: "10000000-0000-4000-8000-000000000001",
    submittedByUserId: "10000000-0000-4000-8000-000000000001", submittedByAgentId: null, submissionSource: "human", amountMinor: "250",
    currency: "USD", actionCategory: "purchase", purpose: "Recorded purpose", metadata: {}, status: "policy_allowed",
    policyVersionId, policyVersion: 3, policyName: "Historical policy",
    policyCriteria: { maxAmountMinor: "1000", reviewThresholdMinor: null, allowedCurrencies: ["USD"], allowedCategories: ["purchase"] },
    policyOutcome: "policy_allowed", reasonCodes: ["WITHIN_POLICY_LIMITS"], limitComparisons: {
      requestedAmountMinor: "250", maximumAmountMinor: "1000", withinMaximum: true, currencyAllowed: true,
      actionCategoryAllowed: true, reviewThresholdMinor: null, humanReviewRequired: false,
    }, evaluatorVersion: "axiom-policy-evaluator/1", evaluatedAt, authorizedAmountMinor: "250", humanDecision: null,
    humanReason: null, humanAuthorizedBy: null, humanAuthorizedAt: null, createdAt,
    evidence: [{ id: "70000000-0000-4000-8000-000000000001", kind: "internal_record", referenceKey: "record-1", label: "Source record", contentSha256: null, createdBy: "10000000-0000-4000-8000-000000000001", createdByAgentId: null, createdAt }],
    events: [
      { id: "71000000-0000-4000-8000-000000000001", type: "request.submitted", actorUserId: "10000000-0000-4000-8000-000000000001", actorAgentId: null, reason: null, details: { status: "submitted", submissionSource: "human" }, occurredAt: createdAt },
      { id: "71000000-0000-4000-8000-000000000002", type: "policy.evaluated", actorUserId: "10000000-0000-4000-8000-000000000001", actorAgentId: null, reason: null, details: { outcome: "policy_allowed", policyVersionId, reasonCodes: ["WITHIN_POLICY_LIMITS"], limitComparisons: { requestedAmountMinor: "250", maximumAmountMinor: "1000", withinMaximum: true, currencyAllowed: true, actionCategoryAllowed: true, reviewThresholdMinor: null, humanReviewRequired: false }, evaluatorVersion: "axiom-policy-evaluator/1", evaluatedAt }, occurredAt: evaluatedAt },
    ],
    ...overrides,
  };
}

test("historical replay selects the recorded policy version and matches the stored evaluation", () => {
  const result = replayHistoricalDecision(decision());
  assert.equal(result.status, "matched");
  assert.equal(result.deterministic, true);
  assert.equal(result.policyVersionId, policyVersionId);
  assert.equal(result.policyVersion, 3);
  assert.deepEqual(result.reconstructed?.reasonCodes, ["WITHIN_POLICY_LIMITS"]);
  assert.equal(result.evidence.complete, true);
  assert.equal(result.history.complete, true);
  assert.deepEqual(result.history.inconsistentTypes, []);
});

test("historical replay reports a mismatch without changing the decision", () => {
  const original = decision({ reasonCodes: ["RECORDED_DIFFERENTLY"], events: decision().events.map((event) => event.type === "policy.evaluated"
    ? { ...event, details: { ...event.details, reasonCodes: ["RECORDED_DIFFERENTLY"] } }
    : event) });
  const before = structuredClone(original);
  const result = replayHistoricalDecision(original);
  assert.equal(result.status, "mismatch");
  assert.deepEqual(original, before);
});

test("historical replay refuses missing records and unsupported evaluator versions", () => {
  const missingPolicy = replayHistoricalDecision(decision({ policyVersionId: null, policyVersion: null, policyCriteria: null }));
  assert.equal(missingPolicy.status, "incomplete_evidence");
  assert.equal(missingPolicy.deterministic, false);

  const unsupported = replayHistoricalDecision(decision({ evaluatorVersion: "axiom-policy-evaluator/2", events: decision().events.map((event) => event.type === "policy.evaluated"
    ? { ...event, details: { ...event.details, evaluatorVersion: "axiom-policy-evaluator/2" } }
    : event) }));
  assert.equal(unsupported.status, "unsupported_evaluator");
  assert.equal(unsupported.deterministic, false);
});

test("historical replay reports incomplete evidence when required history or references are missing", () => {
  const missingHistory = replayHistoricalDecision(decision({ events: [] }));
  assert.equal(missingHistory.status, "incomplete_evidence");
  assert.deepEqual(missingHistory.history.missingTypes, ["request.submitted", "policy.evaluated"]);

  const malformedEvidence = replayHistoricalDecision(decision({ evidence: [{ ...decision().evidence[0], referenceKey: "" }] }));
  assert.equal(malformedEvidence.status, "incomplete_evidence");
  assert.equal(malformedEvidence.evidence.complete, false);
});

test("historical replay refuses inconsistent append-only history instead of returning a false match", () => {
  const tamperedEvent = decision({ events: decision().events.map((event) => event.type === "policy.evaluated"
    ? { ...event, details: { ...event.details, policyVersionId: "50000000-0000-4000-8000-000000000099" } }
    : event) });
  const result = replayHistoricalDecision(tamperedEvent);
  assert.equal(result.status, "incomplete_evidence");
  assert.equal(result.deterministic, false);
  assert.ok(result.history.inconsistentTypes.includes("policy.evaluated:details"));
});

test("historical replay refuses duplicate or reordered history events", () => {
  const events = decision().events;
  const duplicate = replayHistoricalDecision(decision({ events: [...events, events[1]] }));
  assert.equal(duplicate.status, "incomplete_evidence");
  assert.ok(duplicate.history.inconsistentTypes.includes("policy.evaluated:duplicate"));

  const reordered = replayHistoricalDecision(decision({ events: [...events].reverse() }));
  assert.equal(reordered.status, "incomplete_evidence");
  assert.ok(reordered.history.inconsistentTypes.includes("event_order"));
});
