import Link from "next/link";
import { DecisionLab } from "@/components/decision-lab";

export default function DemoPage() {
  return <DecisionLab home={<Link href="/">Back to AXIOM</Link>} />;
}
