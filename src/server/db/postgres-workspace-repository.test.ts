import { strict as assert } from "node:assert";
import test from "node:test";
import { readWorkspaceDirectory } from "./postgres-workspace-repository";

test("workspace directory establishes each persisted membership context before reading workspace rows", async () => {
  const workspaceId = "a5a7e0d0-3b44-4c0b-9fd6-2fdd4a5e1c11";
  const calls: Array<{ sql: string; params?: readonly unknown[] }> = [];
  const client = {
    async query(sql: string, params?: readonly unknown[]) {
      calls.push({ sql, params });
      if (sql.startsWith("SELECT workspace_id, role FROM axiom.memberships")) {
        return { rows: [{ workspace_id: workspaceId, role: "admin" }] };
      }
      if (sql.startsWith("SELECT id, name FROM axiom.workspaces")) {
        assert.deepEqual(params, [workspaceId]);
        return { rows: [{ id: workspaceId, name: "AXIOM Demo Workspace" }] };
      }
      return { rows: [] };
    },
  };

  const result = await readWorkspaceDirectory(client as never, "b6c2bda6-86b3-4b1f-9b12-7c2e1f9b2a11");

  assert.deepEqual(result, [{ id: workspaceId, name: "AXIOM Demo Workspace", role: "admin" }]);
  const contextIndex = calls.findIndex((call) => call.sql.includes("set_config('axiom.workspace_id'"));
  const workspaceIndex = calls.findIndex((call) => call.sql.startsWith("SELECT id, name FROM axiom.workspaces"));
  assert.ok(contextIndex >= 0 && contextIndex < workspaceIndex, "workspace context must be set before the RLS-protected read");
  assert.deepEqual(calls[contextIndex].params, [workspaceId, "admin"]);
});
