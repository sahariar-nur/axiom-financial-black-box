import { DecisionLedger } from "@/components/decision-ledger";

export default async function CurrentPolicySimulationPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <DecisionLedger mode="simulate" workspaceId={workspaceId} />;
}
