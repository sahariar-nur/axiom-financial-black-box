import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { verifyProofBundle, verifyProofBundleJson, type IndependentVerificationResult } from "./independent-proof-verifier";

const canonicalRecord = "{\"agentId\":\"40000000-0000-4000-8000-000000000001\",\"authorization\":{\"authorizedAmountMinor\":\"250\",\"humanAuthorizedAt\":null,\"humanAuthorizedBy\":null,\"humanDecision\":null,\"humanReason\":null,\"status\":\"policy_allowed\"},\"decisionId\":\"60000000-0000-4000-8000-000000000001\",\"history\":[],\"policy\":{\"criteria\":{\"allowedCategories\":[\"purchase\"],\"allowedCurrencies\":[\"USD\"],\"maxAmountMinor\":\"1000\",\"reviewThresholdMinor\":null},\"evaluatedAt\":\"2026-12-18T00:01:00.000Z\",\"evaluatorVersion\":\"axiom-policy-evaluator/1\",\"limitComparisons\":{\"actionCategoryAllowed\":true,\"currencyAllowed\":true,\"humanReviewRequired\":false,\"maximumAmountMinor\":\"1000\",\"requestedAmountMinor\":\"250\",\"reviewThresholdMinor\":null,\"withinMaximum\":true},\"name\":\"Default\",\"outcome\":\"policy_allowed\",\"reasonCodes\":[\"WITHIN_POLICY_LIMITS\"],\"version\":1,\"versionId\":\"50000000-0000-4000-8000-000000000001\"},\"recordVersion\":1,\"request\":{\"actionCategory\":\"purchase\",\"amountMinor\":\"250\",\"currency\":\"USD\",\"evidence\":[],\"metadata\":{\"a\":1,\"z\":\"last\"},\"purpose\":\"café\"},\"submission\":{\"agentId\":null,\"createdAt\":\"2026-12-18T00:00:00.000Z\",\"source\":\"human\",\"userId\":\"10000000-0000-4000-8000-000000000001\"},\"workspaceId\":\"20000000-0000-4000-8000-000000000001\"}";
const validBundle = () => ({
  format: "axiom-proof-bundle-v1",
  protocolVersion: "axiom-decision-commitment-v1",
  canonicalization: "RFC8785-JCS",
  hashAlgorithm: "SHA-256",
  domainSeparator: "AXIOM:DECISION-COMMITMENT:v1",
  recordVersion: 1,
  commitment: "519a7684d8a482d0b44b94ea060dd5c8d90467dcd2a367ecf2c3f85f4f897510",
  saltBase64Url: "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8",
  canonicalRecord,
});

function testJcs(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(testJcs).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${testJcs(record[key])}`).join(",")}}`;
}

function selfConsistentBundle(snapshot: Record<string, unknown>) {
  const saltBase64Url = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8";
  const salt = Buffer.from(saltBase64Url, "base64url");
  const canonical = testJcs(snapshot);
  const commitment = createHash("sha256").update("AXIOM:DECISION-COMMITMENT:v1").update("\0").update(salt).update(canonical).digest("hex");
  return { ...validBundle(), saltBase64Url, commitment, canonicalRecord: canonical };
}

function legacyIncompleteBundle() {
  const snapshot = JSON.parse(canonicalRecord) as Record<string, unknown>;
  const policy = snapshot.policy as Record<string, unknown>;
  policy.criteria = { maxAmountMinor: "1000" };
  policy.limitComparisons = { withinMaximum: true };
  return { ...validBundle(), commitment: "7a0672e7930ed4064bd9ee2de125d955b7b71cc893dd5482a0c5e6c5f9ae96d7", canonicalRecord: testJcs(snapshot) };
}

function status(bundle: unknown): IndependentVerificationResult["status"] { return verifyProofBundle(bundle).status; }

test("independent verifier accepts a fixed known-good vector without production imports", () => {
  assert.equal(status(validBundle()), "verified");
  assert.equal(verifyProofBundle(validBundle()).chain.status, "unavailable");
  const source = readFileSync(new URL("./independent-proof-verifier.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /from ["'].*commitment-protocol|import .*recomputeCommitment|import .*commitmentMatches/);
});

test("independent verifier rejects snapshot, salt, commitment, domain, and algorithm tampering", () => {
  const cases = [
    { ...validBundle(), canonicalRecord: validBundle().canonicalRecord.replace("250", "251") },
    { ...validBundle(), saltBase64Url: "AQECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8" },
    { ...validBundle(), commitment: "0".repeat(64) },
    { ...validBundle(), domainSeparator: "AXIOM:OTHER:v1" },
    { ...validBundle(), hashAlgorithm: "SHA-512" },
  ];
  for (const bundle of cases) assert.notEqual(status(bundle), "verified");
});

test("independent verifier rejects unsupported versions, unexpected fields, duplicate fields, and malformed encodings", () => {
  assert.equal(status({ ...validBundle(), protocolVersion: "axiom-decision-commitment-v2" }), "unsupported_version");
  assert.equal(status({ ...validBundle(), extra: true }), "malformed");
  assert.equal(verifyProofBundleJson('{"format":"axiom-proof-bundle-v1","format":"axiom-proof-bundle-v1"}').status, "malformed");
  assert.equal(status({ ...validBundle(), saltBase64Url: "short" }), "malformed");
  assert.equal(status({ ...validBundle(), commitment: "ABC" }), "malformed");
  assert.equal(status({ ...validBundle(), canonicalRecord: "[]" }), "incomplete");
  assert.equal(status(legacyIncompleteBundle()), "incomplete");
});

test("independent verifier rejects invalid structure, numeric limits, Unicode tampering, and oversized bundles", () => {
  const snapshot = JSON.parse(validBundle().canonicalRecord) as Record<string, unknown>;
  const altered = { ...snapshot, request: { ...(snapshot.request as Record<string, unknown>), purpose: "café" } };
  const alteredRecord = JSON.stringify(altered);
  assert.notEqual(status({ ...validBundle(), canonicalRecord: alteredRecord }), "verified");
  assert.equal(status({ ...validBundle(), canonicalRecord: "x".repeat(192 * 1024 + 1) }), "malformed");
  assert.equal(verifyProofBundleJson(JSON.stringify(validBundle()) + " ".repeat(256 * 1024)).status, "malformed");
});

test("independent verifier rejects nested tampering and does not echo private proof material", () => {
  const snapshot = JSON.parse(validBundle().canonicalRecord) as Record<string, unknown>;
  const alteredPolicy = { ...snapshot, policy: { ...(snapshot.policy as Record<string, unknown>), outcome: "policy_rejected" } };
  const alteredEvidence = { ...snapshot, request: { ...(snapshot.request as Record<string, unknown>), evidence: [{ id: "70000000-0000-4000-8000-000000000001", kind: "invoice", referenceKey: "private", label: "private", contentSha256: null, createdByUserId: null, createdByAgentId: null, unexpected: true }] } };
  assert.notEqual(status({ ...validBundle(), canonicalRecord: JSON.stringify(alteredPolicy) }), "verified");
  assert.equal(status({ ...validBundle(), canonicalRecord: JSON.stringify(alteredEvidence) }), "incomplete");
  const result = JSON.stringify(verifyProofBundle(validBundle()));
  assert.doesNotMatch(result, /AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8/);
  assert.doesNotMatch(result, /canonicalRecord/);
});

test("self-consistent malformed snapshots are rejected instead of verified", () => {
  const base = JSON.parse(canonicalRecord) as Record<string, unknown>;
  const cases: Record<string, unknown>[] = [];
  cases.push({ ...base, request: { ...(base.request as Record<string, unknown>), amountMinor: "not-a-number" } });
  cases.push({ ...base, request: { ...(base.request as Record<string, unknown>), currency: "EUR" } });
  cases.push({ ...base, request: { ...(base.request as Record<string, unknown>), actionCategory: "unsupported" } });
  cases.push({ ...base, submission: { ...(base.submission as Record<string, unknown>), createdAt: "2026-99-99T99:99:99.000Z" } });
  cases.push({ ...base, request: { ...(base.request as Record<string, unknown>), metadata: { token: "secret" } } });
  cases.push({ ...base, request: { ...(base.request as Record<string, unknown>), evidence: [{ id: "70000000-0000-4000-8000-000000000001", kind: "invoice", referenceKey: "private", label: "private", contentSha256: null, createdByUserId: null, createdByAgentId: null }] } });
  cases.push({ ...base, policy: { ...(base.policy as Record<string, unknown>), criteria: { allowedCategories: ["unsupported"], allowedCurrencies: ["USD"], maxAmountMinor: "0", reviewThresholdMinor: null } } });
  cases.push({ ...base, authorization: { ...(base.authorization as Record<string, unknown>), authorizedAmountMinor: "251" } });
  for (const snapshot of cases) assert.notEqual(status(selfConsistentBundle(snapshot)), "verified");
});

test("canonicalization and validation reject excessive recursive nesting", () => {
  let nested: unknown = {};
  for (let depth = 0; depth <= 32; depth += 1) nested = { nested };
  const snapshot = JSON.parse(canonicalRecord) as Record<string, unknown>;
  snapshot.history = [{ id: "70000000-0000-4000-8000-000000000001", type: "request.submitted", actorUserId: "10000000-0000-4000-8000-000000000001", actorAgentId: null, reason: null, details: nested, occurredAt: "2026-12-18T00:00:00.000Z" }];
  assert.equal(status(selfConsistentBundle(snapshot)), "incomplete");
});

test("approved v1 lower boundaries remain valid", () => {
  const snapshot = JSON.parse(canonicalRecord) as Record<string, unknown>;
  const request = snapshot.request as Record<string, unknown>;
  const policy = snapshot.policy as Record<string, unknown>;
  request.amountMinor = "1";
  request.metadata = Object.fromEntries(Array.from({ length: 12 }, (_, index) => [`k${index}`, index]));
  const criteria = policy.criteria as Record<string, unknown>;
  criteria.maxAmountMinor = "1";
  const comparisons = policy.limitComparisons as Record<string, unknown>;
  comparisons.maximumAmountMinor = "1";
  comparisons.requestedAmountMinor = "1";
  snapshot.authorization = { ...(snapshot.authorization as Record<string, unknown>), authorizedAmountMinor: "1" };
  assert.equal(status(selfConsistentBundle(snapshot)), "verified");
});

test("persisted normalization and attribution constraints are enforced independently", () => {
  const base = JSON.parse(canonicalRecord) as Record<string, unknown>;
  const normalizedCases: Record<string, unknown>[] = [];
  normalizedCases.push({ ...base, request: { ...(base.request as Record<string, unknown>), purpose: " café " } });
  normalizedCases.push({ ...base, request: { ...(base.request as Record<string, unknown>), purpose: "café" } });
  normalizedCases.push({ ...base, request: { ...(base.request as Record<string, unknown>), evidence: [{ id: "70000000-0000-4000-8000-000000000001", kind: "internal_record", referenceKey: "ref", label: " label ", contentSha256: null, createdByUserId: "10000000-0000-4000-8000-000000000001", createdByAgentId: null }] } });
  normalizedCases.push({ ...base, request: { ...(base.request as Record<string, unknown>), evidence: [{ id: "70000000-0000-4000-8000-000000000001", kind: "internal_record", referenceKey: " ref ", label: "label", contentSha256: null, createdByUserId: "10000000-0000-4000-8000-000000000001", createdByAgentId: null }] } });
  normalizedCases.push({ ...base, policy: { ...(base.policy as Record<string, unknown>), name: " Défault " } });
  for (const snapshot of normalizedCases) assert.notEqual(status(selfConsistentBundle(snapshot)), "verified");

  const authorized = JSON.parse(canonicalRecord) as Record<string, unknown>;
  authorized.policy = { ...(authorized.policy as Record<string, unknown>), outcome: "human_review_required", reasonCodes: ["HUMAN_REVIEW_THRESHOLD_MET"], criteria: { allowedCategories: ["purchase"], allowedCurrencies: ["USD"], maxAmountMinor: "1000", reviewThresholdMinor: "250" }, limitComparisons: { actionCategoryAllowed: true, currencyAllowed: true, humanReviewRequired: true, maximumAmountMinor: "1000", requestedAmountMinor: "250", reviewThresholdMinor: "250", withinMaximum: true } };
  authorized.authorization = { status: "authorized", authorizedAmountMinor: "250", humanAuthorizedAt: "2026-12-18T00:02:00.000Z", humanAuthorizedBy: "10000000-0000-4000-8000-000000000001", humanDecision: "approve", humanReason: "Reason", };
  assert.notEqual(status(selfConsistentBundle({ ...authorized, authorization: { ...(authorized.authorization as Record<string, unknown>), humanReason: " Reason " } })), "verified");

  const userEvidence = { id: "70000000-0000-4000-8000-000000000001", kind: "internal_record", referenceKey: "ref", label: "label", contentSha256: null, createdByUserId: "10000000-0000-4000-8000-000000000001", createdByAgentId: null };
  const agentEvidence = { ...userEvidence, id: "70000000-0000-4000-8000-000000000002", createdByUserId: null, createdByAgentId: "40000000-0000-4000-8000-000000000001" };
  assert.equal(status(selfConsistentBundle({ ...base, request: { ...(base.request as Record<string, unknown>), evidence: [userEvidence] } })), "verified");
  assert.equal(status(selfConsistentBundle({ ...base, request: { ...(base.request as Record<string, unknown>), evidence: [agentEvidence] } })), "verified");

  const userEvent = { id: "71000000-0000-4000-8000-000000000001", type: "request.submitted", actorUserId: "10000000-0000-4000-8000-000000000001", actorAgentId: null, reason: null, details: {}, occurredAt: "2026-12-18T00:00:00.000Z" };
  const agentEvent = { ...userEvent, id: "71000000-0000-4000-8000-000000000002", actorUserId: null, actorAgentId: "40000000-0000-4000-8000-000000000001" };
  assert.equal(status(selfConsistentBundle({ ...base, history: [userEvent] })), "verified");
  assert.equal(status(selfConsistentBundle({ ...base, history: [agentEvent] })), "verified");
});

test("evidence and history uniqueness and XOR attribution fail closed", () => {
  const base = JSON.parse(canonicalRecord) as Record<string, unknown>;
  const evidence = { id: "70000000-0000-4000-8000-000000000001", kind: "internal_record", referenceKey: "ref", label: "label", contentSha256: null, createdByUserId: null, createdByAgentId: null };
  assert.notEqual(status(selfConsistentBundle({ ...base, request: { ...(base.request as Record<string, unknown>), evidence: [evidence] } })), "verified");
  const duplicateEvidence = { ...evidence, createdByUserId: "10000000-0000-4000-8000-000000000001", createdByAgentId: null };
  assert.notEqual(status(selfConsistentBundle({ ...base, request: { ...(base.request as Record<string, unknown>), evidence: [duplicateEvidence, duplicateEvidence] } })), "verified");
  const event = { id: "71000000-0000-4000-8000-000000000001", type: "request.submitted", actorUserId: null, actorAgentId: null, reason: null, details: {}, occurredAt: "2026-12-18T00:00:00.000Z" };
  assert.notEqual(status(selfConsistentBundle({ ...base, history: [event] })), "verified");
  const duplicateEvent = { ...event, actorUserId: "10000000-0000-4000-8000-000000000001", actorAgentId: null };
  assert.notEqual(status(selfConsistentBundle({ ...base, history: [duplicateEvent, duplicateEvent] })), "verified");
});
