import { proposal } from "../src/shared/lab";
import { parseAgentCredential } from "../src/server/auth/agent-credential";

// Run only against an isolated local AXIOM workspace with synthetic records.
export function agentRequest(token: string, key: string, port = "3000") {
  if (!parseAgentCredential(token) || !/^[A-Za-z0-9._~-]{16,128}$/.test(key)
    || !/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) throw new Error("Invalid agent configuration.");
  return new Request("http://127.0.0.1:" + port + "/api/v1/agent/decisions", {
    method: "POST", redirect: "error",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, "Idempotency-Key": key },
    body: JSON.stringify({ ...proposal, currency: "USD", amountMinor: "380000", actionCategory: "purchase" }),
  });
}

async function submit() {
  const response = await fetch(agentRequest(process.env.AXIOM_AGENT_TOKEN ?? "", process.argv[2] ?? "", process.env.AXIOM_LOCAL_PORT));
  if (!response.ok) {
    console.error("Proposal rejected or unavailable. HTTP", response.status);
    process.exitCode = 1;
    return;
  }
  const { decision, replayed } = await response.json();
  console.log({ id: decision.id, status: decision.status, replayed });
}

if (process.argv[1]?.endsWith("agent-example.ts")) {
  void submit().catch(() => {
    console.error("Check the local server, scoped token, port and idempotency key. Reuse the key after an uncertain response.");
    process.exitCode = 1;
  });
}
