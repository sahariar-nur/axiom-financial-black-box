import assert from "node:assert/strict";
import test from "node:test";
import { publicDecisions } from "./public-demo";

const row = {
  id: "synthetic", agentName: "Demo", amountMinor: "100", currency: "USD",
  actionCategory: "purchase", purpose: "Example", status: "submitted", policyOutcome: null,
  reasonCodes: [], createdAt: "2026-12-21", evidence: [],
  metadata: { synthetic: true, privateField: "hidden" },
  events: [{ id: "event", type: "submitted", actorAgentId: null, actorUserId: "hidden",
    reason: "hidden", details: { note: "hidden" }, occurredAt: "2026-12-21" }],
} as const;

test("demo denies the entire batch on mixed provenance or excessive size", () => {
  assert.equal(publicDecisions([row, { ...row, metadata: { synthetic: "true" } }]), null);
  assert.equal(publicDecisions(Array(101).fill(row)), null);
});

test("demo projects only public decision fields and event timestamps", () => {
  const result = publicDecisions([row]);
  assert.deepEqual(result?.[0].history, [{ type: "submitted", occurredAt: "2026-12-21" }]);
  assert.equal(result?.[0].amountMinor, "100");
  assert.doesNotMatch(JSON.stringify(result), /hidden|metadata/);
});
