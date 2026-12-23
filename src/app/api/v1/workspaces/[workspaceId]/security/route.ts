import { getApiHandlers } from "@/server/api/runtime";

export async function GET(request: Request, context: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await context.params;
    return await getApiHandlers().securityCenter(request, workspaceId);
  } catch {
    return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store, max-age=0" } });
  }
}
