import { WorkspaceManagement } from "@/components/workspace-management";

export const metadata = { title: "Agents | AXIOM" };
export default async function AgentsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <WorkspaceManagement mode="agents" workspaceId={workspaceId} />;
}
