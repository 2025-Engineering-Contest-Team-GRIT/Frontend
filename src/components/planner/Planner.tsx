"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FiCheck, FiPrinter, FiSave, FiX, FiBookOpen, FiArrowRight, FiFlag } from "react-icons/fi";
import { useAuth } from "@/hooks/useStore";
import { SSRLoadingSpinner } from "@/components/server/Layout";
import { Candidates, fields, button } from "./Candidates";
import { trackOptions, usePlanner } from "./usePlanner";
import { useActivityFeed } from "./ActivityFeed";
import { semesterSummary, suggestTracks, activityStatus, type Entry } from "./rank";

const semesters = Array.from({ length: 8 }, (_, index) => index + 1);
const label = (slot: number) => Math.ceil(slot / 2) + "학년 " + (slot % 2 ? 1 : 2) + "학기";
const kindName = { course: "교과", activity: "비교과", policy: "교내 제도", external: "교외 활동" };

export function Planner() {
  const { authInfo } = useAuth();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return <SSRLoadingSpinner />;
  return authInfo?.token ? (
    <Editor key={authInfo.userId} token={authInfo.token} />
  ) : (
    <Link className="block m-8 text-blue-700" href="/login">
      로그인하고 내 로드맵 보기 →
    </Link>
  );
}

function Editor({ token }: { token: string }) {
  const {
    person,
    plan,
    catalog,
    slot,
    setSlot,
    busy,
    dirty,
    expired,
    error,
    retry,
    change,
    save,
    changeYear,
  } = usePlanner(token);
  const feed = useActivityFeed(token, person?.activities);
  const tracks = useMemo(() => (catalog ? trackOptions(catalog) : []), [catalog]);
  const suggestions = useMemo(
    () =>
      suggestTracks(
        catalog?.rows || [],
        plan?.goal || "",
        person?.history.filter((x) => x.state === "passed").map((x) => x.code) || [],
      ),
    [catalog, plan?.goal, person],
  );
  const notice = error && (
    <div
      role="alert"
      className="flex items-center gap-3 bg-amber-50 text-amber-900 p-4 rounded-xl text-sm"
    >
      {error}{" "}
      {expired ? (
        <Link href="/login" className="underline">
          로그인
        </Link>
      ) : (
        !plan && (
          <button onClick={retry} className={button}>
            다시 시도
          </button>
        )
      )}
    </div>
  );
  if (!plan || !catalog || !person)
    return notice ? (
      <div className="p-6">{notice}</div>
    ) : (
      <SSRLoadingSpinner message="내 이수 내역과 교육과정을 불러오는 중입니다." />
    );
  const fullNames = new Map(tracks);
  const programs = new Map(feed.items.map((a) => [a.key, a]));
  const overview = semesters.map((s) => semesterSummary(plan, person.history, s));
  const { actual, planned, credits } = overview[slot - 1];
  const done = overview.reduce((sum, x) => sum + x.done, 0);
  const pct = plan.items.length ? Math.round((100 * done) / plan.items.length) : 0;
  const majors = [plan.primary, plan.secondary];
  function recognized(code: string, s: number) {
    return catalog!.rows.filter(
      (r) =>
        r.code === code && r.semester === (s % 2 ? 1 : 2) && majors.includes(r.major) && r.active,
    );
  }
  const trackLabel = (code: string) => fullNames.get(code) || code;
  const synced = (item: Entry) =>
    item.kind === "course" &&
    (person.history.find((h) => h.code === item.key && h.state === "passed") ||
      person.history.find((h) => h.code === item.key));
  const selectTrack = (index: number) => (
    <label className="text-xs font-semibold min-w-0 text-slate-600">
      {index + 1}전공{index === 1 ? " (선택)" : ""}
      <select
        className={fields + " mt-1.5"}
        value={majors[index]}
        onChange={(e) =>
          change(index === 0 ? { primary: e.target.value } : { secondary: e.target.value })
        }
      >
        <option value="">전공 선택</option>
        {majors[index] && !fullNames.has(majors[index]) && (
          <option value={majors[index]}>{majors[index]} · 자료 없음</option>
        )}
        {tracks.map(([k, v]) => (
          <option disabled={k === majors[1 - index]} key={k} value={k}>
            {v} [{k}]
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="mx-auto w-full max-w-[1320px] p-4 md:p-6 xl:p-8 text-slate-900 break-words">
      <div className="flex flex-wrap gap-3 justify-between items-center mb-5 print:hidden">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">나의 진로 로드맵</h2>
          <Link
            href="/roadmap/history"
            className="text-sm text-slate-500 hover:underline inline-flex gap-1 items-center mt-1"
          >
            기존 이수 지도 <FiArrowRight />
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <span aria-live="polite" className="text-xs text-slate-500 mr-1">
            {busy ? "처리 중…" : dirty ? "저장 전" : person.version ? "저장됨" : ""}
          </span>
          <button className={button} onClick={() => window.print()}>
            <FiPrinter />
            인쇄
          </button>
          <button
            disabled={busy || expired || !dirty}
            onClick={save}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 bg-blue-700 text-white font-bold text-sm disabled:bg-slate-400"
          >
            <FiSave />
            저장
          </button>
        </div>
      </div>
      {notice}
      <fieldset disabled={busy} className="min-w-0 space-y-5 print:hidden">
        <section className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.3fr_1fr_1fr_130px]">
            <label className="text-xs font-semibold text-slate-600">
              희망 진로 · 관심 키워드
              <input
                className={fields + " mt-1.5"}
                maxLength={150}
                value={plan.goal}
                onChange={(e) => change({ goal: e.target.value })}
                placeholder="예: 데이터 분석, 마케팅"
              />
            </label>
            {selectTrack(0)}
            {selectTrack(1)}
            <label className="text-xs font-semibold text-slate-600">
              교육과정 기준
              <select
                className={fields + " mt-1.5"}
                onChange={(e) => changeYear(e.target.value)}
                value={catalog.year}
              >
                {!catalog.year && <option>자료 없음</option>}
                {catalog.years.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-2 mt-4 flex-wrap text-xs">
            {suggestions.length ? (
              <>
                <b className="text-slate-600">추천 전공</b>
                {suggestions.map((t) => (
                  <button
                    key={t.major}
                    disabled={majors.includes(t.major)}
                    className="text-blue-800 rounded-full px-3 py-1.5 border border-blue-100 hover:bg-blue-100 bg-blue-50 disabled:text-slate-500 disabled:bg-slate-50 disabled:border-slate-200"
                    onClick={() =>
                      change(!plan.primary ? { primary: t.major } : { secondary: t.major })
                    }
                  >
                    {t.label} · 관심 {t.topics.size} / 이수 {t.known.size}
                  </button>
                ))}
                <span className="text-slate-500">
                  {plan.primary ? "선택 시 2전공에 반영" : "선택 시 1전공에 반영"}
                </span>
              </>
            ) : (
              <span className="text-slate-500">
                관심 키워드와 일치하는 과목이 있으면 관련 전공을 알려드립니다.
              </span>
            )}
          </div>
          {!catalog.rows.length && (
            <p className="text-sm text-amber-800 mt-2">
              교육과정 자료가 없습니다. 직접 입력으로 계획을 세울 수 있습니다.
            </p>
          )}
        </section>

        <section className="rounded-2xl bg-slate-900 p-5 text-white">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300 mb-5 items-center">
            <span>
              취득 학점 <strong className="text-white ml-1 text-lg">{person.earned}</strong>
            </span>
            <span>
              계획 달성{" "}
              <strong className="text-white ml-1 text-lg">
                {done}/{plan.items.length}
              </strong>
            </span>
            <div className="flex gap-3 items-center sm:ml-auto">
              <div className="w-24 md:w-36 h-1.5 rounded-full bg-slate-700">
                <div className="h-full bg-teal-300 rounded-full" style={{ width: pct + "%" }} />
              </div>
              <b className="text-teal-200">{pct}%</b>
            </div>
          </div>
          <div className="grid grid-cols-4 lg:grid-cols-8 gap-1.5 sm:gap-2">
            {semesters.map((s) => (
              <button
                key={s}
                aria-label={label(s)}
                aria-pressed={slot === s}
                className={
                  "text-center rounded-xl px-1 py-3 " +
                  (slot === s
                    ? "bg-blue-600 ring-1 ring-blue-400"
                    : "bg-slate-800 hover:bg-slate-700")
                }
                onClick={() => setSlot(s)}
              >
                <span className="font-bold text-sm sm:text-base">
                  {Math.ceil(s / 2)}-{s % 2 ? 1 : 2}
                  {person.current === s && (
                    <span className="inline-block ml-1 align-top text-teal-300" title="현재 학기">
                      •
                    </span>
                  )}
                </span>
                <span className="block mt-1 text-xs text-slate-200">
                  {overview[s - 1].credits}학점
                </span>
                <span className="text-xs text-slate-200">
                  계획 {overview[s - 1].planned.length}
                </span>
              </button>
            ))}
          </div>
        </section>

        {person.history.some((h) => !h.code || !h.slot) && (
          <p className="text-sm text-amber-800">
            학기 또는 코드가 불명확한 연동 과목이 있습니다. 동명 과목은 추천 목록에서 직접 확인해
            주세요.
          </p>
        )}
        <div className="grid gap-5 items-start xl:grid-cols-[1fr_1.06fr]">
          <div className="min-w-0 space-y-5">
            <section className="rounded-2xl bg-white border border-slate-200 p-5">
              <div className="flex justify-between gap-2 items-center flex-wrap">
                <h3 className="text-lg font-bold">
                  {label(slot)} <span className="text-blue-700">{credits}학점</span>
                </h3>
                <label className="text-xs text-slate-600">
                  학기별 목표{" "}
                  <select
                    value={plan.limit}
                    className="py-1 px-2 rounded-md border border-slate-200"
                    onChange={(e) => change({ limit: Number(e.target.value) })}
                  >
                    {Array.from({ length: 30 }, (_, i) => (
                      <option key={i} value={i + 1}>
                        {i + 1}학점
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {credits > plan.limit && (
                <p className="text-sm mt-3 text-amber-800">
                  설정한 학기 목표보다 {credits - plan.limit}학점 많습니다.
                </p>
              )}
              {actual.length > 0 && (
                <details open className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
                  <summary className="font-semibold cursor-pointer text-slate-600">
                    학사 연동 {actual.length}과목
                  </summary>
                  {actual.map((a, i) => (
                    <div key={i} className="flex gap-2 items-center mt-2 text-sm">
                      <span className="text-teal-700 shrink-0 text-xs">
                        {a.state === "passed" ? "이수" : "수강 중"}
                        {a.semester === "WINTER"
                          ? " · 동계"
                          : a.semester === "SUMMER"
                            ? " · 하계"
                            : ""}
                      </span>
                      {a.name}
                      <span className="ml-auto shrink-0">
                        {a.inferred ? "이름 대조 · " : ""}
                        {a.credits ? a.credits + "학점" : "학점 미확인"}
                      </span>
                    </div>
                  ))}
                </details>
              )}
              {!planned.length && (
                <div className="text-center py-8 mt-5 rounded-xl border border-dashed border-slate-200 text-slate-500">
                  <FiBookOpen className="mx-auto mb-3 text-2xl text-blue-500" />
                  <strong className="text-sm text-slate-700">아직 담은 계획이 없습니다.</strong>
                  <p className="text-xs mt-1.5">추천 탐색에서 과목과 활동을 담아 보세요.</p>
                </div>
              )}
              {planned.map((item) => {
                const school = synced(item);
                const matches = recognized(item.key, slot);
                const activity = programs.get(item.key);
                return (
                  <div
                    key={item.kind + item.key}
                    className="border-t border-slate-100 pt-4 mt-4 flex gap-3 items-start"
                  >
                    <input
                      className="size-5 shrink-0 accent-teal-600"
                      type="checkbox"
                      aria-label={item.name + " 달성"}
                      checked={school ? school.state === "passed" : item.done}
                      disabled={!!school}
                      onChange={() =>
                        change({
                          items: plan.items.map((x) => (x === item ? { ...x, done: !x.done } : x)),
                        })
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="font-semibold text-sm">{item.name}</h4>
                      <div className="text-xs text-slate-500 mt-1">
                        {kindName[item.kind]}{" "}
                        {item.kind === "course" && " · " + item.key + " · " + item.credits + "학점"}
                        {school && (school.state === "passed" ? " · 이수 반영" : " · 수강 중")}
                      </div>
                      {item.kind === "course" &&
                        (matches.length ? (
                          matches.map((m) => (
                            <div className="text-xs mt-1 text-blue-700" key={m.major + m.category}>
                              {m.label} · {m.category} {m.credits}학점
                            </div>
                          ))
                        ) : (
                          <p className="text-xs text-amber-800 mt-1">
                            현재 선택한 기준에서 인정 내역을 확인해 주세요.
                          </p>
                        ))}
                      {activity && (
                        <a
                          href={activity.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs mt-1 underline text-blue-700"
                        >
                          {activityStatus(activity, feed.now)} · {activity.period}
                          {activity.start && feed.stale ? " · 갱신 지연" : ""} ↗
                        </a>
                      )}
                      {item.kind === "activity" && !activity && (
                        <p className="text-xs text-amber-800">
                          모집 정보 미확인{" "}
                          {/^\d+-\d+$/.test(item.key) && (
                            <a
                              href={
                                "https://hsportal.hansung.ac.kr/ko/program/all/view/" +
                                item.key.split("-")[0]
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline"
                            >
                              원문 확인 ↗
                            </a>
                          )}
                        </p>
                      )}
                    </div>
                    <button
                      aria-label={item.name + " 삭제"}
                      onClick={() => change({ items: plan.items.filter((x) => x !== item) })}
                      className="p-1 text-slate-500 hover:text-red-600"
                    >
                      <FiX />
                    </button>
                  </div>
                );
              })}
              <p className="mt-4 text-xs text-slate-500 leading-5">
                체크한 활동은 개인 달성률에 반영됩니다. 학기 합계는 학사 연동과 계획을 합쳐 공통
                과목을 한 번만 셉니다.
              </p>
            </section>
            <section className="rounded-2xl bg-white border border-slate-200 p-5">
              <label className="font-bold flex gap-2 items-center mb-3" htmlFor="future">
                <FiFlag className="text-blue-700" />
                졸업 후 5년 계획
              </label>
              <textarea
                className={fields}
                id="future"
                rows={4}
                maxLength={2000}
                value={plan.future}
                onChange={(e) => change({ future: e.target.value })}
                placeholder="도전할 직무와 이루고 싶은 목표를 적어 보세요."
              />
            </section>
            <p className="text-xs leading-5 text-slate-500">
              8개 학기 모두 선택한 연도의 편성을 참고합니다. 입학 연도별 졸업요건과 수강신청 가능
              여부는 종합정보시스템에서 확인하세요.
            </p>
          </div>
          <Candidates
            feed={feed}
            key={slot}
            plan={plan}
            person={person}
            catalog={catalog}
            slot={slot}
            credits={credits}
            add={(item) => change({ items: [...plan.items, item] })}
          />
        </div>
        <div className="flex justify-end">
          <button disabled={!dirty || expired} className={button} onClick={save}>
            <FiCheck />
            {dirty ? "변경 내용 저장" : "저장할 변경 없음"}
          </button>
        </div>
      </fieldset>
      <section className="hidden print:block">
        <h2 className="text-2xl font-bold mb-2">나의 진로 로드맵 · {plan.goal}</h2>
        <p>
          {plan.year}년 교육과정 · {majors.filter(Boolean).map(trackLabel).join(" / ")} · 계획 달성{" "}
          {done}/{plan.items.length}
        </p>
        {overview.map((o, i) => (
          <div className="mt-4 border-t pt-2" key={i}>
            <h3 className="font-bold">
              {label(i + 1)} · {o.credits}학점
            </h3>
            {o.actual.map((x, j) => (
              <p key={j}>
                {x.state === "passed" ? "이수" : "수강 중"} · {x.name} {x.credits}학점
              </p>
            ))}
            {o.planned.map((item) => (
              <p key={item.kind + item.key}>
                {(
                  synced(item)
                    ? person.history.some((h) => h.code === item.key && h.state === "passed")
                    : item.done
                )
                  ? "☑"
                  : "☐"}{" "}
                {kindName[item.kind]} · {item.name}{" "}
                {item.kind === "course" &&
                  recognized(item.key, i + 1)
                    .map((m) => m.label + " " + m.category + " " + m.credits + "학점")
                    .join(" / ")}
              </p>
            ))}
          </div>
        ))}
        <h3 className="font-bold mt-6">졸업 후 5년 계획</h3>
        <p className="whitespace-pre-wrap">{plan.future}</p>
      </section>
    </div>
  );
}
