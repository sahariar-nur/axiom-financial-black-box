import { SecurityCenter } from "@/components/security-center";

export const metadata = { title: "Security Center | AXIOM" };

export default async function SecurityPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = await params;
  return <SecurityCenter workspaceId={workspaceId} />;
}
