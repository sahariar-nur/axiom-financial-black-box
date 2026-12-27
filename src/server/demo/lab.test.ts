import assert from "node:assert/strict";
import test from "node:test";
import { thresholdScale, compareBytes, inspectEvidence, originalPurpose, policy, runLab } from "../../shared/lab";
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

test("displayed positions track the evaluated minor units, including both boundaries", () => {
  for (const amount of ["0.01", "2999.99", "3000", "5000", "5000.01", "6400", "10000"]) {
    const result = runLab(amount, "USD", "purchase");
    assert.ok(result);
    const {point, review, limit} = thresholdScale(result);
    assert.ok(point > 0 && point <= 100);
    assert.equal(point >= review, result.limitComparisons.humanReviewRequired);
    assert.equal(point <= limit, result.limitComparisons.withinMaximum);
    assert.equal(point === review, amount === "3000");
    assert.equal(point === limit, amount === "5000");
  }
  assert.deepEqual(runLab("1250","EUR","purchase")?.reasonCodes, ["CURRENCY_NOT_ALLOWED"]);
  assert.deepEqual(runLab("1250","USD","transfer")?.reasonCodes, ["ACTION_CATEGORY_NOT_ALLOWED"]);
});

test("fingerprint marks exactly the changed bytes, including offsets zero and 31", async () => {
  const reference = validBundle().commitment;
  const edit = (await inspectEvidence("cafe")).actual;
  const compared = compareBytes(reference, edit);
  assert.equal(compared.length, 32);
  assert.equal(compared.map(b => b.value).join(""), edit);
  assert.equal(compared.filter(b => b.changed).length, 32);
  assert.equal(compareBytes(reference, reference).some(b => b.changed), false);
  const partial = "ff" + reference.slice(2, 62) + "ff";
  assert.deepEqual(compareBytes(reference, partial).flatMap((b,i) => b.changed ? [i] : []), [0,31]);
  assert.throws(() => compareBytes(reference, "0".repeat(63)));
  assert.throws(() => compareBytes("zz".repeat(32), edit));
});

test("the console dial shares the slider domain across presets and both exact boundaries", () => {
  for (const amount of ["0.01", "1250", "3000", "3800", "5000", "5000.01", "6400", "10000"]) {
    const result = runLab(amount, "USD", "purchase")!;
    const dial = thresholdScale(result, 1000000);
    assert.equal(dial.review, 30);
    assert.equal(dial.limit, 50);
    assert.equal(dial.point, Number(result.request.amountMinor) / 10000);
  }
});
