import test from "node:test";
import assert from "node:assert/strict";
import { Auth0SessionIdentityVerifier, type ActiveIdentityResolver, type Auth0SessionReader } from "./auth0-session-verifier";

const issuer = "https://axiom-test.us.auth0.com/";
const subject = "auth0|opaque-subject";
const userId = "10000000-0000-4000-8000-000000000001";
const request = new Request("https://axiom.example.test/api/private");

function verifier(session: { user?: { sub?: unknown } } | null, resolvedId: string | null) {
  const sessions: Auth0SessionReader = { getSession: async () => session };
  const users: ActiveIdentityResolver = { findActiveUserId: async (actualIssuer, actualSubject) => actualIssuer === issuer && actualSubject === subject ? resolvedId : null };
  return new Auth0SessionIdentityVerifier(sessions, users, issuer);
}

test("missing Auth0 session is unauthenticated", async () => {
  assert.equal(await verifier(null, userId).verify(request), null);
});

test("session without a valid subject is rejected", async () => {
  assert.equal(await verifier({ user: { sub: "" } }, userId).verify(request), null);
});

test("verified provider subject must map to an active AXIOM user", async () => {
  assert.equal(await verifier({ user: { sub: subject } }, null).verify(request), null);
});

test("valid SDK session resolves only the matched internal identity", async () => {
  assert.deepEqual(await verifier({ user: { sub: subject } }, userId).verify(request), { userId, issuer, subject });
});

test("disabled identity mapping errors propagate so routes can fail closed as unavailable", async () => {
  const sessions: Auth0SessionReader = { getSession: async () => { throw new Error("session store unavailable"); } };
  const users: ActiveIdentityResolver = { findActiveUserId: async () => { throw new Error("database unavailable"); } };
  await assert.rejects(() => new Auth0SessionIdentityVerifier(sessions, users, issuer).verify(request), /session store unavailable/);
  const validSession: Auth0SessionReader = { getSession: async () => ({ user: { sub: subject } }) };
  await assert.rejects(() => new Auth0SessionIdentityVerifier(validSession, users, issuer).verify(request), /database unavailable/);
});

test("session invalidation denies subsequent requests without retaining identity state", async () => {
  let active = true;
  const sessions: Auth0SessionReader = { getSession: async () => active ? { user: { sub: subject } } : null };
  const users: ActiveIdentityResolver = { findActiveUserId: async () => userId };
  const identityVerifier = new Auth0SessionIdentityVerifier(sessions, users, issuer);
  assert.equal((await identityVerifier.verify(request))?.userId, userId);
  active = false;
  assert.equal(await identityVerifier.verify(request), null);
});
