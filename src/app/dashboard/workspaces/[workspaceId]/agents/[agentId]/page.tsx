import { WorkspaceManagement } from "@/components/workspace-management";

export const metadata = { title: "Agent details | AXIOM" };
export default async function AgentPage({ params }: { params: Promise<{ workspaceId: string; agentId: string }> }) {
  const { workspaceId, agentId } = await params;
  return <WorkspaceManagement mode="agent" workspaceId={workspaceId} agentId={agentId} />;
}
