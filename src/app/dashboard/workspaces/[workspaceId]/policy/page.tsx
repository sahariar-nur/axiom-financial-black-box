import { DecisionLedger } from "@/components/decision-ledger";

export default async function PolicyPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <DecisionLedger mode="policy" workspaceId={workspaceId} />;
}
