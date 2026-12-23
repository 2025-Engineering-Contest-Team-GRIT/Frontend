import { useMemo, useState } from "react";
import { FeedNotice, type ActivityFeed } from "./ActivityFeed";
import { FiPlus, FiSearch, FiArrowUpRight } from "react-icons/fi";
import {
  activityOptions,
  programFilters,
  type ProgramFilter,
  courseOptions,
  compact,
  type Plan,
  type Profile,
  type Catalog,
  type Entry,
} from "./rank";

export const fields =
  "w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-blue-500";
export const button =
  "inline-flex items-center justify-center gap-1.5 text-sm font-semibold border border-slate-200 bg-white text-slate-700 rounded-lg px-3 py-2 hover:bg-slate-50 disabled:opacity-50";
const tabs = ["전공", "교양", "비교과", "직접 입력"];
type Props = {
  feed: ActivityFeed;
  plan: Plan;
  person: Profile;
  catalog: Catalog;
  slot: number;
  credits: number;
  add: (entry: Entry) => void;
};

export function Candidates({ plan, person, catalog, slot, credits, add, feed }: Props) {
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(6);
  const [kind, setKind] = useState<"policy" | "external">("policy");
  const [filter, setFilter] = useState<ProgramFilter>("추천");
  const [allTerms, setAllTerms] = useState(false);
  const majors = [plan.primary, plan.secondary].filter(Boolean);
  const semester = slot % 2 ? 1 : 2;
  const names = useMemo(() => new Map(catalog.rows.map((r) => [r.code, r.name])), [catalog]);
  const courses = useMemo(
    () =>
      courseOptions(
        catalog.rows,
        tab === 1
          ? Array.from(
              new Set(catalog.rows.filter((r) => r.major.startsWith("L11")).map((r) => r.major)),
            )
          : [plan.primary, plan.secondary].filter(Boolean),
        slot,
        plan.goal,
        {
          passed: person.history.filter((h) => h.state === "passed").map((h) => h.code),
          taking: person.history.filter((h) => h.state === "taking").map((h) => h.code),
        },
        plan.items,
      ),
    [catalog, tab, slot, person, plan],
  );
  const search = (s: string) => compact(s).includes(compact(query));
  const options = courses.filter((r) =>
    search([r.name, r.code, ...r.matches.map((m) => m.label + m.category)].join(" ")),
  );
  const activities = activityOptions(
    feed.items,
    plan,
    allTerms ? 0 : slot,
    feed.now,
    filter,
  ).filter((a) => search([a.name, a.group, a.org, a.department].join(" ")));
  const count = tab === 2 ? activities.length : options.length;
  const max = plan.items.length >= 240;
  return (
    <section className="min-w-0 bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="p-5 pb-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold">추천 탐색</h3>
          <span className="text-xs text-slate-500">{tab < 3 && count + "건"}</span>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          {tabs.map((t, i) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === i}
              onClick={() => {
                setTab(i);
                setQuery("");
                setShown(6);
              }}
              className={
                "grow text-sm px-1 py-2 font-semibold rounded-lg " +
                (tab === i ? "bg-white shadow-sm text-blue-700" : "text-slate-600")
              }
            >
              {t}
            </button>
          ))}
        </div>
        {tab === 3 ? (
          <form
            className="space-y-3 mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!query.trim() || max) return;
              add({
                kind,
                name: query.trim(),
                key: crypto.randomUUID(),
                credits: 0,
                slot,
                done: false,
              });
              setQuery("");
            }}
          >
            <select
              className={fields}
              aria-label="활동 종류"
              value={kind}
              onChange={(e) => setKind(e.target.value === "policy" ? "policy" : "external")}
            >
              <option value="policy">교내 제도</option>
              <option value="external">교외 활동</option>
            </select>
            <input
              className={fields}
              aria-label="활동 이름"
              placeholder={kind === "policy" ? "예: 교환학생 지원" : "예: 디자인 공모전"}
              value={query}
              maxLength={180}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" disabled={!query.trim() || max} className={button}>
              <FiPlus />
              계획에 담기
            </button>
          </form>
        ) : (
          <>
            {tab === 2 && (
              <>
                <FeedNotice feed={feed} />
                <div className="flex flex-wrap gap-1.5">
                  {programFilters.map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={filter === f}
                      className={
                        "text-xs font-semibold px-2 py-1.5 rounded-lg " +
                        (filter === f ? "text-white bg-teal-700" : "text-slate-600 bg-slate-100")
                      }
                      onClick={() => {
                        setFilter(f);
                        setShown(6);
                      }}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-2 mt-3 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={allTerms}
                    onChange={(e) => {
                      setAllTerms(e.target.checked);
                      setShown(6);
                    }}
                  />
                  다른 학기의 활동도 보기
                </label>
              </>
            )}
            <label className="relative block mt-3">
              <FiSearch className="absolute left-3 top-3 text-slate-400" />
              <input
                className={fields + " pl-9"}
                aria-label="추천 결과 검색"
                type="search"
                value={query}
                placeholder={
                  tab === 2 ? "프로그램명, 분야, 운영 부서" : "과목명, 과목코드, 이수구분"
                }
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShown(6);
                }}
              />
            </label>
            <p className="mt-3 text-xs text-slate-500 leading-relaxed">
              {tab === 2
                ? (allTerms ? "전체 학기" : semester + "학기") +
                  " 활동 · 운영 계획은 2026 가이드북 자료입니다. 이미 담은 회차는 제외됩니다."
                : catalog.sources[semester]
                  ? catalog.year +
                    "년 " +
                    semester +
                    "학기 " +
                    catalog.sources[semester] +
                    " · 운영 표시가 있는 미이수 과목입니다. 실제 개설과 졸업 인정은 별도 확인이 필요합니다."
                  : "선택한 학기 자료가 없습니다."}
            </p>
          </>
        )}
        {max && <p role="alert">계획은 240건까지 저장됩니다.</p>}
      </div>
      {tab !== 3 && count === 0 && (
        <p className="px-6 py-10 text-center text-sm text-slate-500">
          {!majors.length && !tab
            ? "위에서 전공을 선택해 주세요."
            : query
              ? "검색 결과가 없습니다."
              : tab === 2
                ? "이 학기에 추가할 비교과 정보가 없습니다."
                : "이 학기에 추가할 수 있는 과목이 없습니다. 다른 기준 연도나 전공을 확인하세요."}
        </p>
      )}
      {tab < 2 &&
        options.slice(0, shown).map((r) => {
          const over = r.credits + credits > plan.limit;
          return (
            <article key={r.code} className="border-t border-slate-100 p-5">
              <div className="flex gap-2 justify-between items-start">
                <div>
                  <h4 className="font-bold break-words">{r.name}</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    {r.code} · {r.credits}학점{r.grade ? " · " + r.grade + "학년" : ""}
                  </p>
                </div>
                <button
                  className={button + " shrink-0 text-blue-700"}
                  disabled={max || over}
                  title={over ? "학기 목표 학점을 늘려주세요" : ""}
                  aria-label={r.name + " 담기"}
                  onClick={() =>
                    add({
                      key: r.code,
                      name: r.name,
                      slot,
                      kind: "course",
                      credits: r.credits,
                      done: false,
                    })
                  }
                >
                  <FiPlus />
                  담기
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.matches.map((m) => (
                  <span
                    key={m.major + m.category}
                    className="bg-blue-50 text-blue-800 text-xs font-semibold px-2 py-1 rounded-md"
                  >
                    {m.label} · {m.category} {m.credits}학점
                  </span>
                ))}
              </div>
              {over && <p className="mt-2 text-xs text-amber-800">목표 학점을 초과합니다.</p>}
              <details className="mt-2 text-xs leading-6 text-slate-600">
                <summary className="cursor-pointer">
                  <strong className="text-blue-700">{r.score}점</strong> ·{" "}
                  {r.reasons[0]?.label || "선택 교육과정"} · {r.readiness}
                </summary>
                <div className="mt-1 bg-slate-50 rounded-lg p-3">
                  {r.reasons.map((x) => (
                    <p key={x.label} className="flex justify-between">
                      <span>{x.label}</span>
                      <b>+{x.points}</b>
                    </p>
                  ))}
                  {r.matches.map((m) => (
                    <div key={m.major + m.category}>
                      {!!m.prior.length && (
                        <p>
                          {m.label} 참고 선수 ·{" "}
                          {m.prior
                            .map((k) => names.get(k) || k)
                            .join(m.choice === "선택지" ? " 또는 " : ", ")}
                        </p>
                      )}
                      {m.hint && <p>{m.hint}</p>}
                    </div>
                  ))}
                  <p>점수는 추천 순서에만 사용합니다. 선수 정보가 불분명해도 담을 수 있습니다.</p>
                </div>
              </details>
            </article>
          );
        })}
      {tab === 2 &&
        activities.slice(0, shown).map((a) => (
          <article className="border-t border-slate-100 p-5" key={a.key}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs text-teal-700 font-semibold">
                  {a.status} · {a.period}
                  {a.points ? " · " + a.points + "P" : ""}
                </span>
                <h4 className="mt-1 font-bold">{a.name}</h4>
                <p className="text-xs text-slate-500 mt-2">
                  {a.org} · {a.group}
                </p>
                {a.target && (
                  <p className="text-xs text-slate-600 mt-2">
                    {[a.target, a.grade, a.department].filter(Boolean).join(" · ")}
                  </p>
                )}
                {a.capacity && <p className="text-xs text-slate-600 mt-2">{a.capacity}</p>}
                {a.end && (
                  <p className="text-xs text-slate-500 mt-2">
                    신청 {a.start.slice(0, 10)} ~ {a.end.slice(0, 16).replace("T", " ")} (한국)
                  </p>
                )}
              </div>
              <button
                className={button + " shrink-0"}
                disabled={max || !["접수 중", "접수 예정", "운영 계획"].includes(a.status)}
                aria-label={a.name + " 담기"}
                onClick={() =>
                  add({ key: a.key, kind: "activity", name: a.name, slot, done: false, credits: 0 })
                }
              >
                <FiPlus />
                담기
              </button>
            </div>
            <div className="flex gap-2 items-center mt-3 text-xs text-teal-700 font-medium">
              {a.linked && "전공명 일치 "}
              {a.topic && "관심사 · " + a.topic}
              <a
                className="inline-flex items-center gap-1 text-blue-700 underline"
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {a.start ? "HS포털" : "가이드북"} 원문
                <FiArrowUpRight />
              </a>
            </div>
          </article>
        ))}
      {tab !== 3 && count > shown && (
        <div className="p-4 border-t border-slate-100 text-center">
          <button className={button + " w-full"} onClick={() => setShown((v) => v + 10)}>
            더 보기 ({shown}/{count})
          </button>
        </div>
      )}
    </section>
  );
}
