import { WorkspaceManagement } from "@/components/workspace-management";
import Link from "next/link";

export const metadata = { title: "Agent details | AXIOM" };
export default async function AgentPage({ params }: { params: Promise<{ workspaceId: string; agentId: string }> }) {
  const { workspaceId, agentId } = await params;
  return <main className="management-shell"><header className="management-header"><Link className="brand" href="/">AXIOM</Link><Link href="/dashboard">All workspaces</Link></header><WorkspaceManagement mode="agent" workspaceId={workspaceId} agentId={agentId} /></main>;
}
