import Link from "next/link";
import { RoadmapPageClient } from "@/components/client/RoadmapPageClient";

export default function HistoryPage() {
  return (
    <>
      <Link href="/roadmap" className="inline-block p-4 text-blue-700">
        ← 나의 진로 로드맵
      </Link>
      <RoadmapPageClient />
    </>
  );
}
