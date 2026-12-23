import { getApiHandlers } from "@/server/api/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ workspaceId: string }> }): Promise<Response> {
  try { return await getApiHandlers().workspaceMembers(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
