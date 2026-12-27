import assert from "node:assert/strict";
import test from "node:test";
import { inspectEvidence, originalPurpose, policy, runLab } from "../../shared/lab";
import { validBundle } from "../../shared/public-vector";
import { evaluatePolicy } from "../db/postgres-decision-ledger-repository";
import { recomputeCommitment } from "../crypto/commitment-protocol";
import { verifyProofBundle } from "../crypto/independent-proof-verifier";

test("lab uses workspace policy semantics including inclusive review and maximum boundaries", () => {
  for (const [amount, expected] of [
    ["0.01", "policy_allowed"], ["1250", "policy_allowed"], ["2999.99", "policy_allowed"],
    ["3000", "human_review_required"], ["3800", "human_review_required"], ["5000", "human_review_required"],
    ["5000.01", "policy_denied"], ["6400", "policy_denied"],
  ]) {
    const result = runLab(amount, "USD", "purchase");
    assert.ok(result?.hypothetical);
    assert.equal(result.outcome, expected);
    assert.deepEqual(result, runLab(amount, "USD", "purchase"));
    const evaluated = evaluatePolicy(policy.criteria, result.request);
    assert.deepEqual(result.reasonCodes, evaluated.reasons);
    assert.deepEqual(result.limitComparisons, evaluated.comparisons);
  }
  assert.deepEqual(runLab("3800", "EUR", "transfer")?.reasonCodes, ["CURRENCY_NOT_ALLOWED", "ACTION_CATEGORY_NOT_ALLOWED"]);
});

test("lab rejects malformed, excessive and unsupported input", () => {
  for (const invalid of ["-1", "1.234", "1e2", "0", "00", "0.00", "", " 1", "10000.01", "9".repeat(4000)]) {
    assert.equal(runLab(invalid, "USD", "purchase"), null);
  }
  assert.equal(runLab("1", "GBP", "purchase"), null);
  assert.equal(runLab("1", "USD", "withdrawal"), null);
});

test("public vector agrees across Web Crypto, production and independent verifier", async () => {
  const original = await inspectEvidence(originalPurpose);
  const vector = validBundle();
  assert.equal(original.matches, true);
  assert.equal(original.canonical, vector.canonicalRecord);
  assert.equal(original.actual, recomputeCommitment(JSON.parse(original.canonical), Buffer.from(vector.saltBase64Url, "base64url")));
  assert.equal(verifyProofBundle(vector).status, "verified");
});

test("one changed character breaks the reference and restoration recovers it", async () => {
  const changed = await inspectEvidence("cafe");
  assert.equal(changed.matches, false);
  assert.notEqual(changed.actual, validBundle().commitment);
  assert.equal(verifyProofBundle({ ...validBundle(), canonicalRecord: changed.canonical }).status, "invalid");
  assert.equal((await inspectEvidence(originalPurpose)).actual, validBundle().commitment);
});

test("malformed public evidence cannot produce a valid state", async () => {
  for (const purpose of ["", " ", "café\n", "a".repeat(49), "<script>", "\u0000"]) {
    await assert.rejects(inspectEvidence(purpose));
  }
});
