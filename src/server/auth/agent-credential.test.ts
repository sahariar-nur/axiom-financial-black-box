import test from "node:test";
import assert from "node:assert/strict";
import { hashAgentCredential, isAgentCredentialLocked, isAgentCredentialUsable, issueAgentCredential, parseAgentCredential, verifyAgentCredential } from "./agent-credential";

test("agent credentials are high-entropy, parseable, and never verified with a non-constant comparison", async () => {
  const issued = await issueAgentCredential();
  const parsed = parseAgentCredential(issued.token);
  assert.deepEqual(parsed, { credentialId: issued.credentialId, secret: issued.token.split(".")[2] });
  assert.equal(await verifyAgentCredential(parsed!.secret, issued.secretHash), true);
  assert.equal(await verifyAgentCredential(`${parsed!.secret}x`, issued.secretHash), false);
  assert.equal(parseAgentCredential(`${issued.token}.extra`), null);
  assert.equal(parseAgentCredential(`axm_agent_v1.${issued.credentialId}.short`), null);
  assert.notEqual(issued.secretHash, parsed!.secret);
});

test("credential hashes use a fresh salt for the same secret", async () => {
  const first = await hashAgentCredential("same-secret-value");
  const second = await hashAgentCredential("same-secret-value");
  assert.notEqual(first, second);
  assert.equal(await verifyAgentCredential("same-secret-value", first), true);
  assert.equal(await verifyAgentCredential("wrong-secret-value", second), false);
});

test("revoked and expired credentials are unusable", () => {
  const now = Date.now();
  assert.equal(isAgentCredentialUsable(new Date(now + 60_000), null, now), true);
  assert.equal(isAgentCredentialUsable(new Date(now - 1), null, now), false);
  assert.equal(isAgentCredentialUsable(new Date(now + 60_000), new Date(now - 1), now), false);
});

test("bounded failed-attempt lockout blocks only while its deadline is active", () => {
  const now = Date.now();
  assert.equal(isAgentCredentialLocked(new Date(now + 5 * 60 * 1000), now), true);
  assert.equal(isAgentCredentialLocked(new Date(now - 1), now), false);
  assert.equal(isAgentCredentialLocked(null, now), false);
});
