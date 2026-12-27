import { WorkspaceManagement } from "@/components/workspace-management";

export const metadata = { title: "Register agent | AXIOM" };
export default async function NewAgentPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <WorkspaceManagement mode="new" workspaceId={workspaceId} />;
}
