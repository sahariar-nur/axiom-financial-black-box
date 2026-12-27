import { WorkspaceManagement } from "@/components/workspace-management";

export const metadata = { title: "Workspace management | AXIOM" };
export default async function WorkspacePage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <WorkspaceManagement mode="workspace" workspaceId={workspaceId} />;
}
