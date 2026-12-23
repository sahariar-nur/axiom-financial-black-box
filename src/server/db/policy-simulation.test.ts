import test from "node:test";
import assert from "node:assert/strict";
import { simulateCurrentPolicy, type PolicySimulationInput, type SpendingPolicy } from "./postgres-decision-ledger-repository";

const agentId = "40000000-0000-4000-8000-000000000001";
const policy: SpendingPolicy = {
  id: "50000000-0000-4000-8000-000000000001", name: "Current policy", isActive: true, version: 4,
  versionId: "51000000-0000-4000-8000-000000000001",
  criteria: { maxAmountMinor: "1000", reviewThresholdMinor: "500", allowedCurrencies: ["USD"], allowedCategories: ["purchase"] },
  createdBy: "10000000-0000-4000-8000-000000000001", createdAt: "2026-12-19T00:00:00.000Z",
};
const input: PolicySimulationInput = { agentId, amountMinor: "250", currency: "USD", actionCategory: "purchase" };

test("current simulation evaluates the active policy and pins its version", () => {
  const before = structuredClone(input);
  const result = simulateCurrentPolicy(policy, input);
  assert.equal(result.status, "simulated");
  assert.equal(result.hypothetical, true);
  assert.equal(result.policy?.versionId, policy.versionId);
  assert.equal(result.policy?.version, 4);
  assert.equal(result.outcome, "policy_allowed");
  assert.deepEqual(input, before);
});

test("current simulation reports rejection and inclusive review boundaries", () => {
  const rejected = simulateCurrentPolicy(policy, { ...input, amountMinor: "1001" });
  assert.equal(rejected.outcome, "policy_denied");
  assert.ok(rejected.reasonCodes.includes("AMOUNT_EXCEEDS_POLICY_LIMIT"));

  const review = simulateCurrentPolicy(policy, { ...input, amountMinor: "500" });
  assert.equal(review.outcome, "human_review_required");
  assert.ok(review.reasonCodes.includes("HUMAN_REVIEW_THRESHOLD_MET"));
});

test("current simulation handles missing policy, unsupported evaluator, and invalid inputs safely", () => {
  assert.equal(simulateCurrentPolicy(null, input).status, "no_active_policy");
  assert.equal(simulateCurrentPolicy({ ...policy, isActive: false }, input).status, "no_active_policy");
  assert.equal(simulateCurrentPolicy(policy, input, "axiom-policy-evaluator/2").status, "unsupported_evaluator");
  assert.equal(simulateCurrentPolicy(policy, { ...input, amountMinor: "0" }).status, "invalid_input");
  assert.equal(simulateCurrentPolicy(policy, { ...input, currency: "usd" }).status, "invalid_input");
});
