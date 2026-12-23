import test from "node:test";
import assert from "node:assert/strict";
import { evaluatePolicy, type PolicyCriteria } from "./postgres-decision-ledger-repository";

const criteria: PolicyCriteria = {
  maxAmountMinor: "1000",
  reviewThresholdMinor: "500",
  allowedCurrencies: ["USD"],
  allowedCategories: ["purchase", "transfer"],
};

test("policy evaluator allows an in-limit request and records exact comparisons", () => {
  const result = evaluatePolicy(criteria, { amountMinor: "499", currency: "USD", actionCategory: "purchase" });
  assert.equal(result.outcome, "policy_allowed");
  assert.deepEqual(result.reasons, ["WITHIN_POLICY_LIMITS"]);
  assert.deepEqual(result.comparisons, {
    requestedAmountMinor: "499", maximumAmountMinor: "1000", withinMaximum: true,
    currencyAllowed: true, actionCategoryAllowed: true, reviewThresholdMinor: "500", humanReviewRequired: false,
  });
});

test("policy evaluator requires human review at the inclusive threshold", () => {
  const result = evaluatePolicy(criteria, { amountMinor: "500", currency: "USD", actionCategory: "transfer" });
  assert.equal(result.outcome, "human_review_required");
  assert.deepEqual(result.reasons, ["HUMAN_REVIEW_THRESHOLD_MET"]);
});

test("policy evaluator rejects currency, category, and amount violations with explicit reason codes", () => {
  const result = evaluatePolicy(criteria, { amountMinor: "1001", currency: "EUR", actionCategory: "withdrawal" });
  assert.equal(result.outcome, "policy_denied");
  assert.deepEqual(result.reasons, ["CURRENCY_NOT_ALLOWED", "ACTION_CATEGORY_NOT_ALLOWED", "AMOUNT_EXCEEDS_POLICY_LIMIT"]);
});

test("zero review threshold requires review without floating-point amount arithmetic", () => {
  const result = evaluatePolicy({ ...criteria, reviewThresholdMinor: "0" }, { amountMinor: "1", currency: "USD", actionCategory: "purchase" });
  assert.equal(result.outcome, "human_review_required");
});
