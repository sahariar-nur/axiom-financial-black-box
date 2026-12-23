import Link from "next/link";
import { SecurityCenter } from "@/components/security-center";

export const metadata = { title: "Security Center | AXIOM" };

export default async function SecurityPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <main className="management-shell"><header className="management-header"><Link className="brand" href="/">AXIOM</Link><Link href="/dashboard">All workspaces</Link></header><SecurityCenter workspaceId={workspaceId} /></main>;
}
