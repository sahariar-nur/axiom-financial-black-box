import { getApiHandlers } from "@/server/api/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ workspaceId: string }> };
export async function GET(request: Request, context: Context): Promise<Response> {
  try { return await getApiHandlers().listAgents(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
export async function POST(request: Request, context: Context): Promise<Response> {
  try { return await getApiHandlers().createAgent(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
