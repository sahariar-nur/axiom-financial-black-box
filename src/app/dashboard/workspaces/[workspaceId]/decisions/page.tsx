import { DecisionLedger } from "@/components/decision-ledger";

export default async function DecisionsPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <DecisionLedger mode="list" workspaceId={workspaceId} />;
}
