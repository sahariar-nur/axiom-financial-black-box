import { WorkspaceManagement } from "@/components/workspace-management";

export const metadata = { title: "Workspaces | AXIOM" };

export default function DashboardPage() {
  return <WorkspaceManagement mode="home" />;
}
