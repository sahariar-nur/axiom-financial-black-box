import test from "node:test";
import assert from "node:assert/strict";
import { securityHeaders } from "./security-headers";

test("security headers deny framing and unsafe resource classes", () => {
  const headers = securityHeaders(false);
  assert.equal(headers["X-Content-Type-Options"], "nosniff");
  assert.equal(headers["X-Frame-Options"], "DENY");
  assert.equal(headers["Referrer-Policy"], "strict-origin-when-cross-origin");
  assert.equal(headers["Permissions-Policy"], "camera=(), microphone=(), geolocation=()");
  assert.match(headers["Content-Security-Policy"], /default-src 'self'/);
  assert.match(headers["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.match(headers["Content-Security-Policy"], /object-src 'none'/);
  assert.match(headers["Content-Security-Policy"], /unsafe-eval/);
  assert.equal(headers["Strict-Transport-Security"], undefined);
});

test("production security headers enforce HTTPS transport", () => {
  const headers = securityHeaders(true);
  assert.equal(headers["Strict-Transport-Security"], "max-age=31536000; includeSubDomains");
  assert.doesNotMatch(headers["Content-Security-Policy"], /unsafe-eval/);
});
