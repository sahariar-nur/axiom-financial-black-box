import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../../app/api/version/route";

test("revision reports only full Git object IDs and never caches an unknown deployment", async (t) => {
  const original = process.env.RAILWAY_GIT_COMMIT_SHA;
  t.after(() => {
    if (original === undefined) delete process.env.RAILWAY_GIT_COMMIT_SHA;
    else process.env.RAILWAY_GIT_COMMIT_SHA = original;
  });
  for (const sha of [undefined, "main", "a".repeat(41), "a".repeat(64) + "\n", "0".repeat(40), "b".repeat(64)]) {
    if (sha === undefined) delete process.env.RAILWAY_GIT_COMMIT_SHA;
    else process.env.RAILWAY_GIT_COMMIT_SHA = sha;
    const response = GET();
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { revision: sha?.length === 40 || sha?.length === 64 ? sha : null });
  }
});

test("version accepts Vercel and Render Git metadata and rejects malformed IDs", async (t) => {
  const keys = ["RAILWAY_GIT_COMMIT_SHA", "VERCEL_GIT_COMMIT_SHA", "RENDER_GIT_COMMIT"];
  const saved = keys.map(key => process.env[key]);
  t.after(() => keys.forEach((key, i) => {
    if (saved[i] === undefined) delete process.env[key];
    else process.env[key] = saved[i];
  }));
  for (const key of keys) delete process.env[key];
  for (const key of keys) {
    process.env[key] = "f".repeat(64);
    assert.deepEqual(await GET().json(), { revision: "f".repeat(64) });
    process.env[key] = "not-a-revision";
    assert.deepEqual(await GET().json(), { revision: null });
    delete process.env[key];
  }
});
