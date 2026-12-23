import { getApiHandlers } from "@/server/api/runtime";

type Context = { params: Promise<{ workspaceId: string; decisionId: string }> };

export async function GET(request: Request, context: Context): Promise<Response> {
  try { const params = await context.params; return await getApiHandlers().getDecisionCommitment(request, params.workspaceId, params.decisionId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}

export async function POST(request: Request, context: Context): Promise<Response> {
  try { const params = await context.params; return await getApiHandlers().createCommitment(request, params.workspaceId, params.decisionId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
