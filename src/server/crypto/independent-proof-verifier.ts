import { createHash, timingSafeEqual } from "node:crypto";

/** Independent implementation of the documented proof-bundle protocol. */
export const INDEPENDENT_PROTOCOL_VERSION = "axiom-decision-commitment-v1" as const;
export const INDEPENDENT_CANONICALIZATION = "RFC8785-JCS" as const;
export const INDEPENDENT_HASH_ALGORITHM = "SHA-256" as const;
export const INDEPENDENT_DOMAIN_SEPARATOR = "AXIOM:DECISION-COMMITMENT:v1" as const;
export const INDEPENDENT_FORMAT = "axiom-proof-bundle-v1" as const;
export const INDEPENDENT_RECORD_VERSION = 1 as const;
export const PROOF_BUNDLE_MAX_BYTES = 256 * 1024;
export const CANONICAL_RECORD_MAX_BYTES = 192 * 1024;
/** Maximum JSON nesting accepted by the independent parser and canonicalizer. */
export const MAX_CANONICAL_DEPTH = 32;

type VerificationStatus = "verified" | "invalid" | "incomplete" | "unsupported_version" | "malformed" | "unavailable";
export interface IndependentVerificationResult {
  readonly status: VerificationStatus;
  readonly checks: {
    readonly structure: "passed" | "failed";
    readonly canonicalization: "passed" | "failed";
    readonly commitment: "passed" | "failed";
    readonly chain: "not_present";
  };
  readonly reasonCodes: readonly string[];
  readonly explanation: string;
  readonly commitment?: string;
  readonly recordVersion?: number;
  readonly chain: { readonly status: "unavailable"; readonly explanation: string };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HEX_64 = /^[0-9a-f]{64}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const MINOR_UNITS = /^[0-9]{1,38}$/;
const CURRENCY = /^[A-Z]{3}$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const ACTION_CATEGORIES = ["transfer", "purchase", "investment", "withdrawal", "other"] as const;
const EVIDENCE_KINDS = ["internal_record", "document_reference", "transaction_reference"] as const;
const POLICY_OUTCOMES = ["policy_allowed", "policy_denied", "human_review_required"] as const;
const DECISION_STATUSES = ["policy_allowed", "authorized"] as const;
const EVENT_TYPES = ["request.submitted", "policy.evaluated", "authorization.approved", "authorization.rejected"] as const;
const BUNDLE_KEYS = ["canonicalRecord", "canonicalization", "commitment", "domainSeparator", "format", "hashAlgorithm", "protocolVersion", "recordVersion", "saltBase64Url"] as const;
const SNAPSHOT_KEYS = ["agentId", "authorization", "decisionId", "history", "policy", "recordVersion", "request", "submission", "workspaceId"] as const;
const SUBMISSION_KEYS = ["agentId", "createdAt", "source", "userId"] as const;
const REQUEST_KEYS = ["actionCategory", "amountMinor", "evidence", "currency", "metadata", "purpose"] as const;
const EVIDENCE_KEYS = ["contentSha256", "createdByAgentId", "createdByUserId", "id", "kind", "label", "referenceKey"] as const;
const POLICY_KEYS = ["criteria", "evaluatedAt", "evaluatorVersion", "limitComparisons", "name", "outcome", "reasonCodes", "version", "versionId"] as const;
const AUTH_KEYS = ["authorizedAmountMinor", "humanAuthorizedAt", "humanAuthorizedBy", "humanDecision", "humanReason", "status"] as const;
const HISTORY_KEYS = ["actorAgentId", "actorUserId", "details", "id", "occurredAt", "reason", "type"] as const;
const CRITERIA_KEYS = ["allowedCategories", "allowedCurrencies", "maxAmountMinor", "reviewThresholdMinor"] as const;
const LIMIT_COMPARISON_KEYS = ["actionCategoryAllowed", "currencyAllowed", "humanReviewRequired", "maximumAmountMinor", "requestedAmountMinor", "reviewThresholdMinor", "withinMaximum"] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function exactKeys(value: Record<string, unknown>, expected: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  return actual.length === expected.length && actual.every((key, index) => key === [...expected].sort()[index]);
}

/** JCS-compatible JSON serialization for the JSON values permitted by AXIOM snapshots. */
function canonicalize(value: unknown, depth = 0): string {
  if (depth > MAX_CANONICAL_DEPTH) throw new Error("maximum_nesting_depth");
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("non_finite_number");
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw new Error("unsupported_number");
    return encoded;
  }
  if (Array.isArray(value)) return `[${value.map((item) => canonicalize(item, depth + 1)).join(",")}]`;
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalize(value[key], depth + 1)}`).join(",")}}`;
  }
  throw new Error("unsupported_json_value");
}

function duplicateKeys(json: string): boolean {
  const stack: Array<Set<string>> = [];
  let inString = false;
  let escaped = false;
  for (let index = 0; index < json.length; index += 1) {
    const char = json[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      const start = index;
      index += 1;
      let stringEscaped = false;
      for (; index < json.length; index += 1) {
        const current = json[index];
        if (stringEscaped) stringEscaped = false;
        else if (current === "\\") stringEscaped = true;
        else if (current === '"') break;
      }
      if (index >= json.length) return true;
      let next = index + 1;
      while (/\s/.test(json[next] ?? "")) next += 1;
      if (json[next] === ":" && stack.length > 0) {
        let key: string;
        try { key = JSON.parse(json.slice(start, index + 1)) as string; } catch { return true; }
        const current = stack[stack.length - 1];
        if (current.has(key)) return true;
        current.add(key);
      }
      continue;
    }
    if (char === "{") stack.push(new Set());
    else if (char === "}") {
      if (stack.length === 0) return true;
      stack.pop();
    }
  }
  return inString || stack.length !== 0;
}

function string(value: unknown, max = 4096): value is string { return typeof value === "string" && value.length > 0 && value.length <= max; }
function uuidOrNull(value: unknown): boolean { return value === null || (typeof value === "string" && UUID.test(value)); }
function object(value: unknown): value is Record<string, unknown> { return isPlainObject(value) && Object.keys(value).length <= 128; }
function stringArray(value: unknown): value is string[] { return Array.isArray(value) && value.length <= 256 && value.every((item) => string(item, 256)); }

function validMinor(value: unknown, positive: boolean): value is string {
  if (typeof value !== "string" || !MINOR_UNITS.test(value)) return false;
  return !positive || BigInt(value) > BigInt(0);
}

function validTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return false;
  const canonical = new Date(parsed).toISOString();
  return value === canonical || value === canonical.replace(".000Z", "Z");
}

function validText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.normalize("NFC").trim().length > 0
    && value.normalize("NFC").length <= max && !CONTROL_CHARS.test(value);
}

function validCanonicalText(value: unknown, max: number): value is string {
  return validText(value, max) && value === value.normalize("NFC").trim();
}

function validCanonicalTrimmedText(value: unknown, max: number): value is string {
  return validText(value, max) && value === value.trim();
}

function validMetadata(value: unknown): value is Record<string, string | number | boolean> {
  if (!isPlainObject(value)) return false;
  const entries = Object.entries(value);
  if (entries.length > 12) return false;
  let encoded: string;
  try { encoded = JSON.stringify(value); } catch { return false; }
  if (Buffer.byteLength(encoded, "utf8") > 4096) return false;
  return entries.every(([key, item]) => /^[A-Za-z][A-Za-z0-9_.-]{0,47}$/.test(key)
    && !/(token|secret|password|credential|prompt|private|api.?key)/i.test(key)
    && (typeof item === "boolean" || (typeof item === "number" && Number.isSafeInteger(item))
      || (typeof item === "string" && item.length <= 256 && !CONTROL_CHARS.test(item))));
}

function withinDepth(value: unknown, depth = 0): boolean {
  if (depth > MAX_CANONICAL_DEPTH) return false;
  if (Array.isArray(value)) return value.every((item) => withinDepth(item, depth + 1));
  if (isPlainObject(value)) return Object.values(value).every((item) => withinDepth(item, depth + 1));
  return value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value));
}

function validNullableCanonicalText(value: unknown, max: number): boolean { return value === null || validCanonicalText(value, max); }

function validCriteria(value: unknown): value is Record<string, unknown> {
  if (!object(value) || !exactKeys(value, CRITERIA_KEYS) || !validMinor(value.maxAmountMinor, true)) return false;
  const threshold = value.reviewThresholdMinor;
  if (threshold !== null && (!validMinor(threshold, false) || BigInt(threshold) > BigInt(value.maxAmountMinor as string))) return false;
  const currencies = value.allowedCurrencies;
  if (!Array.isArray(currencies) || currencies.length < 1 || currencies.length > 20
    || currencies.some((item) => typeof item !== "string" || !CURRENCY.test(item))
    || new Set(currencies).size !== currencies.length) return false;
  const categories = value.allowedCategories;
  return Array.isArray(categories) && categories.length >= 1 && categories.length <= ACTION_CATEGORIES.length
    && categories.every((item) => ACTION_CATEGORIES.includes(item as (typeof ACTION_CATEGORIES)[number]))
    && new Set(categories).size === categories.length;
}

function validLimitComparisons(value: unknown): value is Record<string, unknown> {
  if (!object(value) || !exactKeys(value, LIMIT_COMPARISON_KEYS)
    || !validMinor(value.requestedAmountMinor, true) || !validMinor(value.maximumAmountMinor, true)
    || typeof value.withinMaximum !== "boolean" || typeof value.currencyAllowed !== "boolean"
    || typeof value.actionCategoryAllowed !== "boolean" || typeof value.humanReviewRequired !== "boolean") return false;
  return value.reviewThresholdMinor === null || validMinor(value.reviewThresholdMinor, false);
}

function policyConsistent(policy: Record<string, unknown>, request: Record<string, unknown>): boolean {
  const criteria = policy.criteria as Record<string, unknown>;
  const comparisons = policy.limitComparisons as Record<string, unknown>;
  const amount = request.amountMinor as string;
  const currency = request.currency as string;
  const category = request.actionCategory as string;
  const allowedCurrencies = criteria.allowedCurrencies as string[];
  const allowedCategories = criteria.allowedCategories as string[];
  const maximum = criteria.maxAmountMinor as string;
  const threshold = criteria.reviewThresholdMinor as string | null;
  const withinMaximum = BigInt(amount) <= BigInt(maximum);
  const currencyAllowed = allowedCurrencies.includes(currency);
  const categoryAllowed = allowedCategories.includes(category);
  const reviewRequired = threshold !== null && BigInt(amount) >= BigInt(threshold);
  const reasons: string[] = [];
  if (!currencyAllowed) reasons.push("CURRENCY_NOT_ALLOWED");
  if (!categoryAllowed) reasons.push("ACTION_CATEGORY_NOT_ALLOWED");
  if (!withinMaximum) reasons.push("AMOUNT_EXCEEDS_POLICY_LIMIT");
  const outcome = reasons.length ? "policy_denied" : reviewRequired ? "human_review_required" : "policy_allowed";
  if (outcome === "human_review_required") reasons.push("HUMAN_REVIEW_THRESHOLD_MET");
  if (outcome === "policy_allowed") reasons.push("WITHIN_POLICY_LIMITS");
  return policy.outcome === outcome
    && JSON.stringify(policy.reasonCodes) === JSON.stringify(reasons)
    && comparisons.requestedAmountMinor === amount
    && comparisons.maximumAmountMinor === maximum
    && comparisons.withinMaximum === withinMaximum
    && comparisons.currencyAllowed === currencyAllowed
    && comparisons.actionCategoryAllowed === categoryAllowed
    && comparisons.reviewThresholdMinor === threshold
    && comparisons.humanReviewRequired === reviewRequired;
}

function validSnapshot(value: unknown): value is Record<string, unknown> {
  if (!withinDepth(value) || !object(value) || !exactKeys(value, SNAPSHOT_KEYS) || value.recordVersion !== 1
    || !UUID.test(String(value.decisionId)) || !UUID.test(String(value.workspaceId)) || !UUID.test(String(value.agentId))) return false;
  const submission = value.submission;
  if (!object(submission) || !exactKeys(submission, SUBMISSION_KEYS) || !["human", "agent"].includes(String(submission.source))
    || !uuidOrNull(submission.userId) || !uuidOrNull(submission.agentId) || !validTimestamp(submission.createdAt)
    || (submission.source === "human" && (typeof submission.userId !== "string" || submission.agentId !== null))
    || (submission.source === "agent" && (submission.userId !== null || submission.agentId !== value.agentId))) return false;
  const request = value.request;
  if (!object(request) || !exactKeys(request, REQUEST_KEYS) || !validMinor(request.amountMinor, true) || !CURRENCY.test(String(request.currency))
    || !ACTION_CATEGORIES.includes(request.actionCategory as (typeof ACTION_CATEGORIES)[number]) || !validCanonicalText(request.purpose, 2000)
    || !validMetadata(request.metadata) || !Array.isArray(request.evidence) || request.evidence.length > 8) return false;
  const evidenceIds = new Set<string>();
  for (const item of request.evidence) {
    if (!object(item) || !exactKeys(item, EVIDENCE_KEYS) || !UUID.test(String(item.id))
      || evidenceIds.has(String(item.id)) || !EVIDENCE_KINDS.includes(item.kind as (typeof EVIDENCE_KINDS)[number]) || !validCanonicalTrimmedText(item.referenceKey, 200)
      || /^[a-z][a-z0-9+.-]*:\/\//i.test(String(item.referenceKey)) || !validCanonicalText(item.label, 120)
      || !(item.contentSha256 === null || (typeof item.contentSha256 === "string" && HEX_64.test(item.contentSha256)))
      || !uuidOrNull(item.createdByUserId) || !uuidOrNull(item.createdByAgentId)
      || ((item.createdByUserId === null) === (item.createdByAgentId === null))) return false;
    evidenceIds.add(String(item.id));
  }
  const policy = value.policy;
  if (!object(policy) || !exactKeys(policy, POLICY_KEYS) || !UUID.test(String(policy.versionId)) || !(Number.isInteger(policy.version) && Number(policy.version) > 0)
    || !validCanonicalText(policy.name, 120) || !validCriteria(policy.criteria) || !POLICY_OUTCOMES.includes(policy.outcome as (typeof POLICY_OUTCOMES)[number])
    || !stringArray(policy.reasonCodes) || !validLimitComparisons(policy.limitComparisons) || policy.evaluatorVersion !== "axiom-policy-evaluator/1"
    || !validTimestamp(policy.evaluatedAt)) return false;
  const authorization = value.authorization;
  if (!object(authorization) || !exactKeys(authorization, AUTH_KEYS) || !DECISION_STATUSES.includes(authorization.status as (typeof DECISION_STATUSES)[number])
    || !validMinor(authorization.authorizedAmountMinor, false) || !([null, "approve"].includes(authorization.humanDecision as null | string))
    || !uuidOrNull(authorization.humanAuthorizedBy) || !validNullableCanonicalText(authorization.humanReason, 1000)
    || !(authorization.humanAuthorizedAt === null || validTimestamp(authorization.humanAuthorizedAt))) return false;
  if (authorization.status === "policy_allowed"
    && (policy.outcome !== "policy_allowed" || authorization.authorizedAmountMinor !== request.amountMinor
      || authorization.humanDecision !== null || authorization.humanReason !== null || authorization.humanAuthorizedBy !== null || authorization.humanAuthorizedAt !== null)) return false;
  if (authorization.status === "authorized"
    && (policy.outcome !== "human_review_required" || authorization.authorizedAmountMinor !== request.amountMinor
      || authorization.humanDecision !== "approve" || typeof authorization.humanReason !== "string"
      || typeof authorization.humanAuthorizedBy !== "string" || typeof authorization.humanAuthorizedAt !== "string")) return false;
  if (!policyConsistent(policy, request)) return false;
  const history = value.history;
  if (!Array.isArray(history) || history.length > 512) return false;
  const historyIds = new Set<string>();
  for (const item of history) {
    if (!object(item) || !exactKeys(item, HISTORY_KEYS) || !UUID.test(String(item.id)) || !EVENT_TYPES.includes(item.type as (typeof EVENT_TYPES)[number])
      || historyIds.has(String(item.id)) || !uuidOrNull(item.actorUserId) || !uuidOrNull(item.actorAgentId)
      || ((item.actorUserId === null) === (item.actorAgentId === null)) || !validNullableCanonicalText(item.reason, 1000)
      || !object(item.details) || !validTimestamp(item.occurredAt)) return false;
    historyIds.add(String(item.id));
  }
  return true;
}

function hexEqual(left: string, right: string): boolean {
  if (!HEX_64.test(left) || !HEX_64.test(right)) return false;
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function result(status: VerificationStatus, reasonCodes: readonly string[], explanation: string, checks: { structure: "passed" | "failed"; canonicalization: "passed" | "failed"; commitment: "passed" | "failed" }, bundle?: Record<string, unknown>): IndependentVerificationResult {
  return { status, checks: { ...checks, chain: "not_present" }, reasonCodes, explanation, commitment: typeof bundle?.commitment === "string" ? bundle.commitment : undefined, recordVersion: typeof bundle?.recordVersion === "number" ? bundle.recordVersion : undefined, chain: { status: "unavailable", explanation: "This proof-bundle format contains no authoritative chain response. Stellar anchoring is not independently verified offline." } };
}

export function verifyProofBundleJson(input: string): IndependentVerificationResult {
  if (Buffer.byteLength(input, "utf8") > PROOF_BUNDLE_MAX_BYTES) return result("malformed", ["bundle_too_large"], "The proof bundle exceeds the bounded input size.", { structure: "failed", canonicalization: "failed", commitment: "failed" });
  if (duplicateKeys(input)) return result("malformed", ["duplicate_or_malformed_json"], "The proof bundle is malformed or contains duplicate object fields.", { structure: "failed", canonicalization: "failed", commitment: "failed" });
  let parsed: unknown;
  try { parsed = JSON.parse(input); } catch { return result("malformed", ["invalid_json"], "The proof bundle is not valid JSON.", { structure: "failed", canonicalization: "failed", commitment: "failed" }); }
  return verifyProofBundle(parsed);
}

export function verifyProofBundle(bundle: unknown): IndependentVerificationResult {
  if (!object(bundle) || !exactKeys(bundle, BUNDLE_KEYS)) return result("malformed", ["bundle_schema_invalid"], "The proof bundle has missing or unexpected fields.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, object(bundle) ? bundle : undefined);
  if (bundle.format !== INDEPENDENT_FORMAT) return result("malformed", ["unsupported_bundle_format"], "The proof bundle format is unsupported.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  if (bundle.protocolVersion !== INDEPENDENT_PROTOCOL_VERSION || bundle.recordVersion !== INDEPENDENT_RECORD_VERSION) return result("unsupported_version", ["unsupported_protocol_version"], "The proof bundle protocol or record version is unsupported.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  if (bundle.canonicalization !== INDEPENDENT_CANONICALIZATION || bundle.hashAlgorithm !== INDEPENDENT_HASH_ALGORITHM || bundle.domainSeparator !== INDEPENDENT_DOMAIN_SEPARATOR) return result("invalid", ["protocol_metadata_mismatch"], "The protocol metadata does not match the documented AXIOM commitment protocol.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  if (typeof bundle.commitment !== "string" || !HEX_64.test(bundle.commitment)) return result("malformed", ["invalid_commitment_encoding"], "The commitment must be exactly 32 bytes encoded as lowercase hexadecimal.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  if (typeof bundle.saltBase64Url !== "string" || !/^[A-Za-z0-9_-]+$/.test(bundle.saltBase64Url)) return result("malformed", ["invalid_salt_encoding"], "The salt is not valid unpadded base64url.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  let salt: Buffer;
  try { salt = Buffer.from(bundle.saltBase64Url, "base64url"); } catch { return result("malformed", ["invalid_salt_encoding"], "The salt cannot be decoded.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle); }
  if (salt.length !== 32 || salt.toString("base64url") !== bundle.saltBase64Url) return result("malformed", ["invalid_salt_length"], "The salt must decode to exactly 32 bytes.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  if (typeof bundle.canonicalRecord !== "string" || Buffer.byteLength(bundle.canonicalRecord, "utf8") > CANONICAL_RECORD_MAX_BYTES) return result("malformed", ["canonical_record_missing_or_too_large"], "The canonical record is missing or exceeds the bounded size.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  if (duplicateKeys(bundle.canonicalRecord)) return result("malformed", ["duplicate_record_fields"], "The canonical record contains duplicate or malformed object fields.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  let snapshot: unknown;
  try { snapshot = JSON.parse(bundle.canonicalRecord); } catch { return result("malformed", ["invalid_canonical_record_json"], "The canonical record is not valid JSON.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle); }
  if (!validSnapshot(snapshot)) return result("incomplete", ["snapshot_schema_invalid"], "The canonical record is missing required historical fields or contains unsupported structure.", { structure: "failed", canonicalization: "failed", commitment: "failed" }, bundle);
  let recomputedCanonical: string;
  try { recomputedCanonical = canonicalize(snapshot); } catch { return result("malformed", ["canonicalization_failed"], "The record contains a JSON value unsupported by the protocol.", { structure: "passed", canonicalization: "failed", commitment: "failed" }, bundle); }
  if (recomputedCanonical !== bundle.canonicalRecord) return result("invalid", ["canonical_record_not_canonical"], "The supplied record is not the exact canonical representation required by the protocol.", { structure: "passed", canonicalization: "failed", commitment: "failed" }, bundle);
  const digest = createHash("sha256").update(INDEPENDENT_DOMAIN_SEPARATOR, "utf8").update("\0", "utf8").update(salt).update(Buffer.from(bundle.canonicalRecord, "utf8")).digest("hex");
  if (!hexEqual(bundle.commitment, digest)) return result("invalid", ["commitment_mismatch"], "Independent recomputation does not match the supplied commitment.", { structure: "passed", canonicalization: "passed", commitment: "failed" }, bundle);
  return result("verified", ["structure_verified", "canonicalization_verified", "commitment_verified", "chain_evidence_unavailable"], "The proof-bundle structure and salted AXIOM commitment recompute successfully. This does not verify Stellar anchoring or the truthfulness of the original decision or evidence.", { structure: "passed", canonicalization: "passed", commitment: "passed" }, bundle);
}
