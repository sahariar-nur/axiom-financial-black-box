import Link from "next/link";
import { DecisionLedger } from "@/components/decision-ledger";

export default async function DecisionDetailsPage({ params }: { params: Promise<{ workspaceId: string; decisionId: string }> }) {
  const { workspaceId, decisionId } = await params;
  return <main className="management-shell"><header className="management-header"><Link className="brand" href="/">AXIOM</Link><Link href="/dashboard">All workspaces</Link></header><DecisionLedger mode="detail" workspaceId={workspaceId} decisionId={decisionId} /></main>;
}
