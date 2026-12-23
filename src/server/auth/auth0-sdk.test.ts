import test from "node:test";
import assert from "node:assert/strict";
import { Auth0Client } from "@auth0/nextjs-auth0/server";
import { generateSessionCookie } from "@auth0/nextjs-auth0/testing";
import type { SessionData } from "@auth0/nextjs-auth0/types";
import { NextRequest, NextResponse } from "next/server";
import { createAuth0ClientOptions } from "./auth0";
import { readAuth0Config } from "./auth0-config";

const secret = "a".repeat(64);
const configValues = {
  AUTH0_DOMAIN: "axiom-test.us.auth0.com",
  AUTH0_CLIENT_ID: "test-only-client-id",
  AUTH0_CLIENT_SECRET: "test-only-placeholder",
  AUTH0_SECRET: secret,
  APP_BASE_URL: "http://localhost:3000",
};
const baseConfig = readAuth0Config(configValues, false);

function makeClient(config = baseConfig) {
  return new Auth0Client(createAuth0ClientOptions(config));
}

function request(cookie?: string, path = "/api/v1/me") {
  const headers = cookie ? { cookie } : undefined;
  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

test("Auth0 SDK configuration uses constrained cookie, expiry, and redirect settings", () => {
  const dev = createAuth0ClientOptions(baseConfig);
  assert.equal(dev.signInReturnToPath, "/dashboard");
  assert.equal(dev.session?.rolling, true);
  assert.equal(dev.session?.absoluteDuration, 8 * 60 * 60);
  assert.equal(dev.session?.inactivityDuration, 30 * 60);
  assert.deepEqual(dev.session?.cookie, { name: "axiom-session-local", sameSite: "lax", secure: false, path: "/" });
  assert.deepEqual(dev.transactionCookie, { sameSite: "lax", secure: false, path: "/" });
  const production = createAuth0ClientOptions(readAuth0Config({ ...configValues, APP_BASE_URL: "https://axiom.example.test" }, true));
  assert.deepEqual(production.session?.cookie, { name: "__Host-axiom-session", sameSite: "lax", secure: true, path: "/" });
  assert.deepEqual(production.transactionCookie, { sameSite: "lax", secure: true, path: "/" });
});

test("official SDK returns no session for missing, malformed, or mismatched-key cookies", async () => {
  assert.equal(await makeClient().getSession(request()), null);
  assert.equal(await makeClient().getSession(request("axiom-session-local=not-a-valid-session")), null);
  const validCookie = await generateSessionCookie({ user: { sub: "auth0|synthetic" } }, { secret });
  assert.equal(await makeClient(readAuth0Config({ ...configValues, AUTH0_SECRET: "b".repeat(64) }, false)).getSession(request(`axiom-session-local=${validCookie}`)), null);
});

test("official SDK decrypts sessions, rejects expired encrypted cookies, and caps rolling-cookie expiry", async () => {
  const activeCookie = await generateSessionCookie({ user: { sub: "auth0|synthetic" } }, { secret });
  const active = await makeClient().getSession(request(`axiom-session-local=${activeCookie}`));
  assert.equal(active?.user.sub, "auth0|synthetic");

  const realNow = Date.now;
  let expiredCookie: string;
  try {
    Date.now = () => realNow() - 2 * 60 * 60 * 1000;
    expiredCookie = await generateSessionCookie({ user: { sub: "auth0|expired" } }, { secret });
  } finally { Date.now = realNow; }
  assert.equal(await makeClient().getSession(request(`axiom-session-local=${expiredCookie}`)), null);

  const oldSessionCookie = await generateSessionCookie({
    user: { sub: "auth0|old" },
    internal: { sid: "synthetic-old", createdAt: Math.floor(Date.now() / 1000) - 9 * 60 * 60 },
  }, { secret });
  const oldRequest = request(`axiom-session-local=${oldSessionCookie}`);
  const response = NextResponse.next();
  await makeClient().updateSession(oldRequest, response, {
    user: { sub: "auth0|old" }, tokenSet: { accessToken: "synthetic", expiresAt: Math.floor(Date.now() / 1000) + 3600 },
    internal: { sid: "replacement", createdAt: Math.floor(Date.now() / 1000) },
  } satisfies SessionData);
  const cookie = response.headers.get("set-cookie") ?? "";
  assert.match(cookie, /Max-Age=0/i);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
});

test("Auth0 SDK rejects an unsolicited callback without a matching state transaction", async () => {
  const response = await makeClient().middleware(request(undefined, "/auth/callback?code=synthetic&state=missing"));
  assert.notEqual(response.status, 200);
  assert.equal(response.headers.get("set-cookie")?.includes("axiom-session-local") ?? false, false);
});

test("Auth0 SDK login stays on the configured provider and uses a fixed safe return default", async () => {
  const options = createAuth0ClientOptions(baseConfig);
  assert.equal(options.signInReturnToPath, "/dashboard");
  const response = await makeClient().middleware(request(undefined, "/auth/login?returnTo=https%3A%2F%2Fevil.example%2Fsteal"));
  const location = response.headers.get("location");
  assert.ok(location);
  assert.equal(new URL(location).origin, "https://axiom-test.us.auth0.com");
  assert.notEqual(new URL(location).origin, "https://evil.example");
  // The installed SDK then validates the saved returnTo against the configured same-origin URL.
});

test("Auth0 SDK logout clears the local session cookie and does not accept an external return target", async () => {
  const validCookie = await generateSessionCookie({ user: { sub: "auth0|logout" }, tokenSet: { idToken: "synthetic-id-token", accessToken: "synthetic-access-token", expiresAt: Math.floor(Date.now() / 1000) + 3600 } }, { secret });
  const response = await makeClient().middleware(request(`axiom-session-local=${validCookie}`, "/auth/logout?returnTo=https%3A%2F%2Fevil.example%2Fsteal"));
  const setCookie = response.headers.get("set-cookie") ?? "";
  assert.match(setCookie, /axiom-session-local/i);
  assert.match(setCookie, /Max-Age=0/i);
  const location = response.headers.get("location");
  if (location) assert.notEqual(new URL(location).origin, "https://evil.example");
});
