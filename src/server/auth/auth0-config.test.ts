import test from "node:test";
import assert from "node:assert/strict";
import { Auth0ConfigurationError, readAuth0Config } from "./auth0-config";

const base = {
  AUTH0_DOMAIN: "axiom-test.us.auth0.com",
  AUTH0_CLIENT_ID: "test-only-client-id",
  AUTH0_CLIENT_SECRET: "test-only-placeholder",
  AUTH0_SECRET: "a".repeat(64),
  APP_BASE_URL: "http://localhost:3000",
};

test("Auth0 configuration accepts a loopback development URL", () => {
  const config = readAuth0Config(base, false);
  assert.equal(config.domain, "axiom-test.us.auth0.com");
  assert.equal(config.appBaseUrl, "http://localhost:3000");
  assert.equal(config.production, false);
});

test("Auth0 configuration keeps HTTPS for non-loopback production while allowing local loopback runtime", () => {
  assert.equal(readAuth0Config(base, true).production, false);
  assert.throws(() => readAuth0Config({ ...base, APP_BASE_URL: "http://example.test" }, true), Auth0ConfigurationError);
  assert.equal(readAuth0Config({ ...base, APP_BASE_URL: "https://axiom.example.test" }, true).production, true);
});

test("incomplete settings and malformed cookie keys fail closed", () => {
  assert.throws(() => readAuth0Config({ ...base, AUTH0_CLIENT_SECRET: "" }, false), Auth0ConfigurationError);
  assert.throws(() => readAuth0Config({ ...base, AUTH0_SECRET: "short" }, false), Auth0ConfigurationError);
});

test("untrusted domains and non-loopback insecure development URLs are rejected", () => {
  assert.throws(() => readAuth0Config({ ...base, AUTH0_DOMAIN: "http://issuer.example.test" }, false), Auth0ConfigurationError);
  assert.throws(() => readAuth0Config({ ...base, APP_BASE_URL: "http://example.test" }, false), Auth0ConfigurationError);
});
