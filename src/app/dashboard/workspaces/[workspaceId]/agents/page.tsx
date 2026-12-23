import { WorkspaceManagement } from "@/components/workspace-management";
import Link from "next/link";

export const metadata = { title: "Agents | AXIOM" };
export default async function AgentsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <main className="management-shell"><header className="management-header"><Link className="brand" href="/">AXIOM</Link><Link href="/dashboard">All workspaces</Link></header><WorkspaceManagement mode="agents" workspaceId={workspaceId} /></main>;
}
