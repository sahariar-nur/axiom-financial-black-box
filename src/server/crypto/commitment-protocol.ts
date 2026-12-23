import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const COMMITMENT_PROTOCOL_VERSION = "axiom-decision-commitment-v1" as const;
export const COMMITMENT_CANONICALIZATION = "RFC8785-JCS" as const;
export const COMMITMENT_HASH_ALGORITHM = "SHA-256" as const;
export const COMMITMENT_DOMAIN_SEPARATOR = "AXIOM:DECISION-COMMITMENT:v1" as const;
export const COMMITMENT_SALT_BYTES = 32;
const HEX_64 = /^[0-9a-f]{64}$/;

export interface DecisionCommitmentSnapshot {
  readonly recordVersion: 1;
  readonly decisionId: string;
  readonly workspaceId: string;
  readonly agentId: string;
  readonly submission: {
    readonly source: "human" | "agent";
    readonly userId: string | null;
    readonly agentId: string | null;
    readonly createdAt: string;
  };
  readonly request: {
    readonly amountMinor: string;
    readonly currency: string;
    readonly actionCategory: string;
    readonly purpose: string;
    readonly metadata: Readonly<Record<string, unknown>>;
    readonly evidence: readonly {
      readonly id: string;
      readonly kind: string;
      readonly referenceKey: string;
      readonly label: string;
      readonly contentSha256: string | null;
      readonly createdByUserId: string | null;
      readonly createdByAgentId: string | null;
    }[];
  };
  readonly policy: {
    readonly versionId: string | null;
    readonly version: number | null;
    readonly name: string | null;
    readonly criteria: Readonly<Record<string, unknown>> | null;
    readonly outcome: string | null;
    readonly reasonCodes: readonly string[];
    readonly limitComparisons: Readonly<Record<string, unknown>>;
    readonly evaluatorVersion: string | null;
    readonly evaluatedAt: string | null;
  };
  readonly authorization: {
    readonly status: string;
    readonly authorizedAmountMinor: string | null;
    readonly humanDecision: string | null;
    readonly humanReason: string | null;
    readonly humanAuthorizedBy: string | null;
    readonly humanAuthorizedAt: string | null;
  };
  readonly history: readonly {
    readonly id: string;
    readonly type: string;
    readonly actorUserId: string | null;
    readonly actorAgentId: string | null;
    readonly reason: string | null;
    readonly details: Readonly<Record<string, unknown>>;
    readonly occurredAt: string;
  }[];
}

export interface CommitmentMaterial {
  readonly snapshot: DecisionCommitmentSnapshot;
  readonly canonicalRecord: string;
  readonly canonicalBytes: Buffer;
  readonly salt: Buffer;
  readonly commitment: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

/** RFC 8785 JCS for JSON values. Objects are sorted by UTF-16 code units as required by JCS. */
export function canonicalizeJcs(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Unsupported non-finite JSON number.");
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw new Error("Unsupported JSON number.");
    return encoded;
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalizeJcs(item)).join(",")}]`;
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalizeJcs(value[key])}`).join(",")}}`;
  }
  throw new Error("Unsupported value in canonical commitment record.");
}

function commitmentDigest(canonicalBytes: Buffer, salt: Buffer): string {
  return createHash("sha256")
    .update(COMMITMENT_DOMAIN_SEPARATOR, "utf8")
    .update("\0", "utf8")
    .update(salt)
    .update(canonicalBytes)
    .digest("hex");
}

export function createCommitmentMaterial(snapshot: DecisionCommitmentSnapshot): CommitmentMaterial {
  if (snapshot.recordVersion !== 1) throw new Error("Unsupported commitment record version.");
  const canonicalRecord = canonicalizeJcs(snapshot);
  const canonicalBytes = Buffer.from(canonicalRecord, "utf8");
  const salt = randomBytes(COMMITMENT_SALT_BYTES);
  return { snapshot, canonicalRecord, canonicalBytes, salt, commitment: commitmentDigest(canonicalBytes, salt) };
}

export function recomputeCommitment(snapshot: DecisionCommitmentSnapshot, salt: Buffer | Uint8Array): string {
  if (snapshot.recordVersion !== 1) throw new Error("Unsupported commitment record version.");
  const saltBuffer = Buffer.from(salt);
  if (saltBuffer.length !== COMMITMENT_SALT_BYTES) throw new Error("Invalid commitment salt length.");
  return commitmentDigest(Buffer.from(canonicalizeJcs(snapshot), "utf8"), saltBuffer);
}

export function commitmentMatches(expected: string, actual: string): boolean {
  if (!HEX_64.test(expected) || !HEX_64.test(actual)) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}

export interface ProofBundleV1 {
  readonly format: "axiom-proof-bundle-v1";
  readonly protocolVersion: typeof COMMITMENT_PROTOCOL_VERSION;
  readonly canonicalization: typeof COMMITMENT_CANONICALIZATION;
  readonly hashAlgorithm: typeof COMMITMENT_HASH_ALGORITHM;
  readonly domainSeparator: typeof COMMITMENT_DOMAIN_SEPARATOR;
  readonly recordVersion: 1;
  readonly commitment: string;
  readonly saltBase64Url: string;
  readonly canonicalRecord: string;
}

export function buildPrivateProofBundle(material: CommitmentMaterial): ProofBundleV1 {
  return {
    format: "axiom-proof-bundle-v1",
    protocolVersion: COMMITMENT_PROTOCOL_VERSION,
    canonicalization: COMMITMENT_CANONICALIZATION,
    hashAlgorithm: COMMITMENT_HASH_ALGORITHM,
    domainSeparator: COMMITMENT_DOMAIN_SEPARATOR,
    recordVersion: 1,
    commitment: material.commitment,
    saltBase64Url: material.salt.toString("base64url"),
    canonicalRecord: material.canonicalRecord,
  };
}
