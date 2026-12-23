import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { mergeActivities, type Activity, type ActivityBatch } from "./rank";

export function useActivityFeed(token: string, seed?: Activity[]) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const query = useQuery<ActivityBatch>({
    queryKey: ["hsportal-activities"],
    enabled: !!seed,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: "always",
    refetchInterval: (q) =>
      q.state.error?.message === "expired" ? false : q.state.data?.refreshing ? 15000 : 60000,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/roadmap/planner/activities", {
        signal,
        cache: "no-store",
        headers: { Authorization: "Bearer " + token },
      });
      if (!response.ok) throw new Error(response.status === 401 ? "expired" : "offline");
      const body = await response.json();
      if (!Array.isArray(body.items) || !Number.isFinite(body.updated)) throw new Error("format");
      return body;
    },
  });
  const batch = query.data;
  const items = useMemo(() => mergeActivities(seed ?? [], batch), [seed, batch]);
  const stale =
    !!query.error || !!batch?.failed || (!!batch?.updated && now - batch.updated > 12 * 60000);
  return {
    items,
    now,
    stale,
    expired: query.error?.message === "expired",
    updated: batch?.updated,
    fetching: query.isFetching,
    refreshing: !!batch?.refreshing,
    reload: query.refetch,
  };
}
export type ActivityFeed = ReturnType<typeof useActivityFeed>;

export function FeedNotice({ feed }: { feed: ActivityFeed }) {
  const time = feed.updated
    ? new Date(feed.updated).toLocaleString("ko-KR", {
        timeZone: "Asia/Seoul",
        month: "numeric",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  return (
    <div className="my-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="text-sm">HS포털</strong>
        <span aria-live="polite">
          {time ? "최근 갱신 " + time + " (한국)" : "최신 공고 확인 전"}
        </span>
        <button
          type="button"
          onClick={() => feed.reload()}
          disabled={feed.fetching || feed.expired}
          className="ml-auto font-semibold text-blue-700 underline"
        >
          {feed.fetching ? "확인 중…" : "다시 확인"}
        </button>
      </div>
      {feed.expired ? (
        <a className="text-amber-800 underline" href="/login">
          세션이 만료되었습니다. 다시 로그인해 주세요.
        </a>
      ) : feed.stale ? (
        <p role="status" className="text-amber-800">
          갱신 지연 · 이전 자료입니다. 원문에서 접수 상태를 확인하세요.
        </p>
      ) : feed.refreshing ? (
        <p>학교에서 새 공고를 확인하고 있습니다.</p>
      ) : (
        <p>서버가 5분 간격으로 확인합니다. 남은 자리와 신청 자격은 원문이 기준입니다.</p>
      )}
    </div>
  );
}
