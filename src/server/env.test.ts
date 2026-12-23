import test from "node:test";
import assert from "node:assert/strict";
import { ConfigurationError, readDatabaseUrl } from "./env";

test("database configuration accepts PostgreSQL URLs without logging them", () => {
  assert.equal(readDatabaseUrl({ DATABASE_URL: "postgresql://user:secret@localhost:5432/axiom" }), "postgresql://user:secret@localhost:5432/axiom");
});
test("missing or malformed database configuration fails generically", () => {
  assert.throws(() => readDatabaseUrl({}), ConfigurationError);
  assert.throws(() => readDatabaseUrl({ DATABASE_URL: "https://example.test/db" }), ConfigurationError);
  assert.throws(() => readDatabaseUrl({ DATABASE_URL: "postgres://localhost" }), ConfigurationError);
});
