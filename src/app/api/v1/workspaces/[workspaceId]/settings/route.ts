import { getApiHandlers } from "@/server/api/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ workspaceId: string }> }): Promise<Response> {
  try {
    const { workspaceId } = await context.params;
    return await getApiHandlers().updateWorkspaceSettings(request, workspaceId);
  } catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
