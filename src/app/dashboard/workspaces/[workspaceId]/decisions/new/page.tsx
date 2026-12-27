import { DecisionLedger } from "@/components/decision-ledger";

export default async function NewDecisionPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <DecisionLedger mode="new" workspaceId={workspaceId} />;
}
