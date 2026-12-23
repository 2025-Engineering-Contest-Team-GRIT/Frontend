import { Planner } from "@/components/planner/Planner";

export const dynamic = "force-dynamic"; // SSR

export default async function RoadmapPage() {
  return <Planner />;
}
