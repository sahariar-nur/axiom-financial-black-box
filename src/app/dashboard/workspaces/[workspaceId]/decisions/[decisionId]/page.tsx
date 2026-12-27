import { DecisionLedger } from "@/components/decision-ledger";

export default async function DecisionDetailsPage({ params }: { params: Promise<{ workspaceId: string; decisionId: string }> }) {
  const { workspaceId, decisionId } = await params;
  return <DecisionLedger mode="detail" workspaceId={workspaceId} decisionId={decisionId} />;
}
