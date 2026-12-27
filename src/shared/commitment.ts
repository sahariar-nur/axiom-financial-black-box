export const COMMITMENT_PROTOCOL_VERSION = "axiom-decision-commitment-v1" as const;
export const COMMITMENT_CANONICALIZATION = "RFC8785-JCS" as const;
export const COMMITMENT_HASH_ALGORITHM = "SHA-256" as const;
export const COMMITMENT_DOMAIN_SEPARATOR = "AXIOM:DECISION-COMMITMENT:v1" as const;
export const COMMITMENT_SALT_BYTES = 32;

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

/** Identical framing for Web Crypto and Node. The salt stays with the caller. */
export function commitmentBytes(canonicalBytes: Uint8Array, salt: Uint8Array) {
  if (salt.length !== COMMITMENT_SALT_BYTES) throw new Error("Invalid commitment salt length.");
  const domain = new TextEncoder().encode(COMMITMENT_DOMAIN_SEPARATOR);
  const offset = domain.length + 1 + salt.length;
  const bytes = new Uint8Array(offset + canonicalBytes.length);
  bytes.set(domain);
  bytes.set(salt, domain.length + 1);
  bytes.set(canonicalBytes, offset);
  return bytes;
}
