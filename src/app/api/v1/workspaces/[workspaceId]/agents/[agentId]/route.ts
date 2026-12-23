import { getApiHandlers } from "@/server/api/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ workspaceId: string; agentId: string }> };
export async function GET(request: Request, context: Context): Promise<Response> {
  try { const params = await context.params; return await getApiHandlers().getAgent(request, params.workspaceId, params.agentId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
export async function PATCH(request: Request, context: Context): Promise<Response> {
  try { const params = await context.params; return await getApiHandlers().updateAgent(request, params.workspaceId, params.agentId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
