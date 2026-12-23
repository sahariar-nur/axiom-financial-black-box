import test from "node:test";
import assert from "node:assert/strict";
import { AuthorizationError, requirePermission } from "./authorize";
import type { WorkspacePrincipal } from "./principal";

const auditor: WorkspacePrincipal = { userId: "10000000-0000-4000-8000-000000000001", issuer: "test", subject: "a", workspaceId: "20000000-0000-4000-8000-000000000001", role: "auditor" };

test("unauthenticated requests fail closed", () => {
  assert.throws(() => requirePermission(null, "ledger:read"), (e) => e instanceof AuthorizationError && e.code === "UNAUTHENTICATED");
});
test("auditors can read but cannot mutate or review", () => {
  assert.equal(requirePermission(auditor, "ledger:read"), auditor);
  assert.throws(() => requirePermission(auditor, "policy:write"), (e) => e instanceof AuthorizationError && e.code === "FORBIDDEN");
  assert.throws(() => requirePermission(auditor, "decision:review"), (e) => e instanceof AuthorizationError && e.code === "FORBIDDEN");
});

test("only Admin manages policy versions and only Operator authorizes human review", () => {
  const admin: WorkspacePrincipal = { ...auditor, role: "admin" };
  const operator: WorkspacePrincipal = { ...auditor, role: "operator" };
  assert.equal(requirePermission(admin, "policy:write"), admin);
  assert.throws(() => requirePermission(operator, "policy:write"), (e) => e instanceof AuthorizationError && e.code === "FORBIDDEN");
  assert.throws(() => requirePermission(admin, "decision:authorize"), (e) => e instanceof AuthorizationError && e.code === "FORBIDDEN");
  assert.equal(requirePermission(operator, "decision:authorize"), operator);
});
