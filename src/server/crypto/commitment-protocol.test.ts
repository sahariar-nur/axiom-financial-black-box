import test from "node:test";
import assert from "node:assert/strict";
import {
  COMMITMENT_DOMAIN_SEPARATOR,
  buildPrivateProofBundle,
  canonicalizeJcs,
  commitmentMatches,
  createCommitmentMaterial,
  recomputeCommitment,
  type DecisionCommitmentSnapshot,
} from "./commitment-protocol";

function snapshot(overrides: Partial<DecisionCommitmentSnapshot> = {}): DecisionCommitmentSnapshot {
  return {
    recordVersion: 1,
    decisionId: "60000000-0000-4000-8000-000000000001",
    workspaceId: "20000000-0000-4000-8000-000000000001",
    agentId: "40000000-0000-4000-8000-000000000001",
    submission: { source: "human", userId: "10000000-0000-4000-8000-000000000001", agentId: null, createdAt: "2026-12-18T00:00:00.000Z" },
    request: { amountMinor: "250", currency: "USD", actionCategory: "purchase", purpose: "café", metadata: { z: "last", a: 1 }, evidence: [] },
    policy: { versionId: "50000000-0000-4000-8000-000000000001", version: 1, name: "Default", criteria: { maxAmountMinor: "1000" }, outcome: "policy_allowed", reasonCodes: ["WITHIN_POLICY_LIMITS"], limitComparisons: { withinMaximum: true }, evaluatorVersion: "axiom-policy-evaluator/1", evaluatedAt: "2026-12-18T00:01:00.000Z" },
    authorization: { status: "policy_allowed", authorizedAmountMinor: "250", humanDecision: null, humanReason: null, humanAuthorizedBy: null, humanAuthorizedAt: null },
    history: [],
    ...overrides,
  };
}

test("JCS canonicalization is deterministic across object insertion order and Unicode", () => {
  assert.equal(canonicalizeJcs({ z: "café", a: 1, nested: { b: true, a: null } }), '{"a":1,"nested":{"a":null,"b":true},"z":"café"}');
  assert.equal(canonicalizeJcs(-0), "0");
  assert.throws(() => canonicalizeJcs(Number.NaN));
  assert.throws(() => canonicalizeJcs(undefined));
});

test("commitments use independent random salts and a versioned domain separator", () => {
  const first = createCommitmentMaterial(snapshot());
  const second = createCommitmentMaterial(snapshot());
  assert.equal(first.canonicalRecord, second.canonicalRecord);
  assert.equal(first.salt.length, 32);
  assert.notDeepEqual(first.salt, second.salt);
  assert.notEqual(first.commitment, second.commitment);
  assert.notEqual(first.commitment, "");
  assert.equal(COMMITMENT_DOMAIN_SEPARATOR, "AXIOM:DECISION-COMMITMENT:v1");
  assert.equal(commitmentMatches(first.commitment, first.commitment), true);
  assert.equal(commitmentMatches(first.commitment, "0".repeat(64)), false);
});

test("recomputation detects altered records, salts, and protocol versions", () => {
  const material = createCommitmentMaterial(snapshot());
  assert.equal(recomputeCommitment(material.snapshot, material.salt), material.commitment);
  assert.notEqual(recomputeCommitment({ ...material.snapshot, request: { ...material.snapshot.request, amountMinor: "251" } }, material.salt), material.commitment);
  const wrongSalt = Buffer.from(material.salt); wrongSalt[0] ^= 1;
  assert.notEqual(recomputeCommitment(material.snapshot, wrongSalt), material.commitment);
  assert.throws(() => recomputeCommitment({ ...material.snapshot, recordVersion: 2 } as unknown as DecisionCommitmentSnapshot, material.salt));
});

test("private proof bundle contains protocol metadata and is not the ordinary commitment response", () => {
  const material = createCommitmentMaterial(snapshot());
  const bundle = buildPrivateProofBundle(material);
  assert.equal(bundle.format, "axiom-proof-bundle-v1");
  assert.equal(bundle.commitment, material.commitment);
  assert.equal(bundle.canonicalRecord, material.canonicalRecord);
  assert.equal(bundle.saltBase64Url, material.salt.toString("base64url"));
});
