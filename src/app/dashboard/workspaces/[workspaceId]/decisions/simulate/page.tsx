import Link from "next/link";
import { DecisionLedger } from "@/components/decision-ledger";

export default async function CurrentPolicySimulationPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <main className="management-shell"><header className="management-header"><Link className="brand" href="/">AXIOM</Link><Link href="/dashboard">All workspaces</Link></header><DecisionLedger mode="simulate" workspaceId={workspaceId} /></main>;
}
