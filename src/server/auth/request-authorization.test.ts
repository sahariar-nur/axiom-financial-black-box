import test from "node:test";
import assert from "node:assert/strict";
import { AuthorizationError } from "./authorize";
import { authorizeWorkspaceRequest, type ActiveMembershipLookup, type RequestIdentityVerifier, type VerifiedIdentity } from "./request-authorization";

const userId = "10000000-0000-4000-8000-000000000001";
const workspaceA = "20000000-0000-4000-8000-000000000001";
const workspaceB = "20000000-0000-4000-8000-000000000002";
const identity: VerifiedIdentity = { userId, issuer: "https://identity.example.test", subject: "subject-1" };
const request = new Request("https://axiom.example.test/api/v1/workspaces/" + workspaceA);

function dependencies(role: "admin" | "operator" | "auditor" | null, verified: VerifiedIdentity | null = identity) {
  const identityVerifier: RequestIdentityVerifier = { verify: async () => verified };
  const memberships: ActiveMembershipLookup = { findRole: async (_user, workspace) => workspace === workspaceA ? role : null };
  return { identityVerifier, memberships };
}

test("missing authentication adapter fails closed", async () => {
  await assert.rejects(() => authorizeWorkspaceRequest(request, workspaceA, "ledger:read", { identityVerifier: null, memberships: dependencies("admin").memberships }), (error) => error instanceof AuthorizationError && error.code === "UNAUTHENTICATED");
});

test("invalid verified identity fails closed before membership lookup", async () => {
  let membershipLookups = 0;
  const invalidMemberships: ActiveMembershipLookup = { findRole: async () => { membershipLookups++; return "admin"; } };
  await assert.rejects(() => authorizeWorkspaceRequest(request, workspaceA, "ledger:read", { identityVerifier: dependencies("admin", { ...identity, issuer: "http://identity.example.test" }).identityVerifier, memberships: invalidMemberships }), (error) => error instanceof AuthorizationError && error.code === "UNAUTHENTICATED");
  assert.equal(membershipLookups, 0);
});

test("missing membership and a caller-selected other workspace are denied", async () => {
  const deps = dependencies("admin");
  await assert.rejects(() => authorizeWorkspaceRequest(request, workspaceB, "ledger:read", deps), (error) => error instanceof AuthorizationError && error.code === "FORBIDDEN");
});

test("auditor cannot use a write permission even when authenticated and a member", async () => {
  await assert.rejects(() => authorizeWorkspaceRequest(request, workspaceA, "policy:write", dependencies("auditor")), (error) => error instanceof AuthorizationError && error.code === "FORBIDDEN");
});

test("active member with the required role is authorized", async () => {
  const principal = await authorizeWorkspaceRequest(request, workspaceA, "ledger:read", dependencies("admin"));
  assert.deepEqual(principal, { ...identity, workspaceId: workspaceA, role: "admin" });
});
