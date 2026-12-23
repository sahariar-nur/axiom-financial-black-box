import { WorkspaceManagement } from "@/components/workspace-management";
import Link from "next/link";

export const metadata = { title: "Workspaces | AXIOM" };

export default function DashboardPage() {
  return <main className="management-shell"><header className="management-header"><Link className="brand" href="/">AXIOM</Link><span>SECURE WORKSPACE</span></header><WorkspaceManagement mode="home" /></main>;
}
