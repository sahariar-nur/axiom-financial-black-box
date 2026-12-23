import "server-only";
import { randomBytes, randomUUID, scrypt as nodeScrypt, timingSafeEqual } from "node:crypto";

export const AGENT_CREDENTIAL_PREFIX = "axm_agent_v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SECRET = /^[A-Za-z0-9_-]{43}$/;
const SCRYPT_N = 16_384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEY_LENGTH = 32;
const SCRYPT_MAXMEM = 32 * 1024 * 1024;

export interface ParsedAgentCredential {
  readonly credentialId: string;
  readonly secret: string;
}

export interface IssuedAgentCredential {
  readonly credentialId: string;
  readonly token: string;
  readonly secretHash: string;
}

export function isAgentCredentialUsable(expiresAt: Date, revokedAt: Date | null, now = Date.now()): boolean {
  return revokedAt === null && expiresAt.getTime() > now;
}

export function isAgentCredentialLocked(lockedUntil: Date | null, now = Date.now()): boolean {
  return lockedUntil !== null && lockedUntil.getTime() > now;
}

function scrypt(secret: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    nodeScrypt(secret, salt, SCRYPT_KEY_LENGTH, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM }, (error, derived) => {
      if (error) reject(error);
      else resolve(derived);
    });
  });
}

export function parseAgentCredential(value: string | null | undefined): ParsedAgentCredential | null {
  if (!value || value.length > 180) return null;
  const parts = value.split(".");
  if (parts.length !== 3 || parts[0] !== AGENT_CREDENTIAL_PREFIX || !UUID.test(parts[1]) || !SECRET.test(parts[2])) return null;
  return { credentialId: parts[1], secret: parts[2] };
}

export async function hashAgentCredential(secret: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(secret, salt);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyAgentCredential(secret: string, encoded: string): Promise<boolean> {
  const parts = encoded.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt" || parts[1] !== String(SCRYPT_N) || parts[2] !== String(SCRYPT_R) || parts[3] !== String(SCRYPT_P)) return false;
  try {
    const salt = Buffer.from(parts[4], "base64url");
    const expected = Buffer.from(parts[5], "base64url");
    if (salt.length !== 16 || expected.length !== SCRYPT_KEY_LENGTH) return false;
    const actual = await scrypt(secret, salt);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export async function issueAgentCredential(): Promise<IssuedAgentCredential> {
  const credentialId = randomUUID();
  const secret = randomBytes(32).toString("base64url");
  return { credentialId, token: `${AGENT_CREDENTIAL_PREFIX}.${credentialId}.${secret}`, secretHash: await hashAgentCredential(secret) };
}
