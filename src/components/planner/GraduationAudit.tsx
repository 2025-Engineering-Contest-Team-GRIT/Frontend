"use client";
import { useState } from "react";
import { FiCheckCircle, FiHelpCircle, FiMinusCircle } from "react-icons/fi";
import Link from "next/link";
import { fields, button } from "./Candidates";

type Criteria = {
  year: number;
  entry: string;
  path: string;
  points?: number;
  terms?: number;
  areas?: number;
  primary?: boolean;
  secondary?: boolean;
  registered?: boolean;
  core?: boolean;
};
type Status = "MET" | "SHORT" | "REVIEW";
type Check = {
  label: string;
  actual?: number;
  minimum: number;
  unit: string;
  missing?: number;
  basis: string;
  state: Status;
};
type Decision = "PASS" | "ASSESSED" | "PENDING";
type Linked = {
  updated: number;
  source?: "HS" | "ASSESSMENT" | null;
  hs?: "OK" | "DUPLICATED" | "UNAVAILABLE" | null;
  previous?: { points: number; updated: number } | null;
  date?: string | null;
  points?: number | null;
  primary?: Decision | null;
  secondary?: Decision | null;
};
type Audit = {
  portal?: Linked | null;
  input: Criteria;
  confirmed: boolean;
  state: Status;
  checks: Check[];
  notes: string[];
};
type Props = { audit: Audit; version: number; token: string; reload: () => Promise<unknown> };
const entries = {
  NEW: "신입학",
  TRANSFER: "일반편입",
  BACHELOR: "학사편입",
  SPECIAL: "외국인·조기졸업 등 별도 기준",
};
const paths = {
  DUAL: "융합전공 Ⅰ · 39 + 39",
  MINOR: "융합전공 Ⅱ · 57 + 21",
  DEEP: "심화전공 · 78",
  CREATIVE: "창의융합대학 심화 · 78",
  SINGLE: "학사편입 한 전공 · 39",
};
const statusText = {
  MET: "입력·연동 기준 충족",
  SHORT: "부족한 항목이 있습니다",
  REVIEW: "추가 확인이 필요합니다",
};
const options = (map: Record<string, string>) =>
  Object.entries(map).map(([key, value]) => (
    <option key={key} value={key}>
      {value}
    </option>
  ));
const choose = fields + " mt-1.5";
const sources = [
  ["졸업·학위", 6234],
  ["전공", 6218],
  ["교양", 6219],
  ["편입", 6221],
  ["비교과", 6220],
];

const accepted = (result?: Decision | null) => result === "PASS" || result === "ASSESSED";

const schoolTime = (time: number) =>
  new Date(time).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    dateStyle: "medium",
    timeStyle: "short",
  });

function PortalStatus({
  portal,
  multi,
  points,
}: {
  portal: Linked;
  multi: boolean;
  points: boolean;
}) {
  const current = portal.source === "HS";
  const certification = (value?: Decision | null) =>
    value === "PASS"
      ? "합격"
      : value === "ASSESSED"
        ? "가사정 합격"
        : value === "PENDING"
          ? "합격 미확인"
          : "조회값 없음";
  const manual =
    (points && portal.points == null) ||
    !accepted(portal.primary) ||
    (multi && !accepted(portal.secondary));
  return (
    <section className="rounded-xl bg-slate-50 p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h4 className="font-bold text-sm">학교 연동 내역</h4>
        <span className="text-xs text-slate-600">{schoolTime(portal.updated)} 조회</span>
      </div>
      <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
        {points && (
          <div>
            <dt className="text-xs text-slate-600">
              {current ? "HS포털 졸업 인정" : "비교과 포인트"}
            </dt>
            <dd className="font-bold mt-1 tabular-nums text-blue-700">
              {portal.points == null ? "조회값 없음" : portal.points + "P"}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-xs text-slate-600">1전공 졸업 인증</dt>
          <dd className="font-bold mt-1">{certification(portal.primary)}</dd>
        </div>
        {multi && (
          <div>
            <dt className="text-xs text-slate-600">2전공 졸업 인증</dt>
            <dd className="font-bold mt-1">{certification(portal.secondary)}</dd>
          </div>
        )}
      </dl>
      <div className="text-xs leading-5 text-slate-600">
        {points && current && (
          <p>HS포털에서 졸업에 인정한 누적 포인트입니다. 로그인할 때 갱신됩니다.</p>
        )}
        {points && !current && portal.hs === "DUPLICATED" && (
          <p role="status" className="text-amber-800">
            HS포털이 다른 기기에서 사용 중이라 기존 접속을 유지했습니다.
          </p>
        )}
        {points && !current && portal.hs === "UNAVAILABLE" && (
          <p role="status" className="text-amber-800">
            HS포털 포인트를 갱신하지 못했습니다.
          </p>
        )}
        {points && !current && portal.previous && (
          <p>
            이전 HS포털 조회값 {portal.previous.points}P ({schoolTime(portal.previous.updated)})는
            이번 판정에서 제외했습니다.
          </p>
        )}
        {points && !current && portal.points != null && (
          <p>
            포인트는 {portal.date ? portal.date + " " : ""}졸업 가사정 기준입니다. 이후 적립분은
            반영되지 않을 수 있습니다.
          </p>
        )}
        {points && portal.points == null && (
          <p>
            학교에서 인정 점수를 확인하지 못했습니다. 직접 입력한 점수가 있으면 그 값으로
            판정합니다.
          </p>
        )}
        {manual && (
          <p>
            확인되지 않은 항목은 아래에서 직접 입력할 수 있습니다. 졸업 심사 전에도 합격 미확인으로
            표시됩니다.
          </p>
        )}
      </div>
    </section>
  );
}

export function GraduationAudit({ audit, version, token, reload }: Props) {
  const [input, setInput] = useState<Criteria>(audit.input);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);
  const change = (patch: Partial<Criteria>) => {
    setChanged(true);
    setInput((prev) => ({ ...prev, ...patch }));
  };
  const bachelor = input.entry === "BACHELOR",
    special = input.entry === "SPECIAL";
  const multi = input.path === "DUAL";
  const portal = audit.portal;
  const check = (key: "primary" | "secondary" | "registered" | "core", text: string) => (
    <label className="text-sm text-slate-600">
      {text}
      <select
        className={choose}
        value={input[key] == null ? "" : String(input[key])}
        onChange={(e) =>
          change({ [key]: e.target.value === "" ? undefined : e.target.value === "true" })
        }
      >
        <option value="">미확인</option>
        <option value="true">충족</option>
        <option value="false">미충족</option>
      </select>
    </label>
  );
  const number = (key: "points" | "terms" | "areas", text: string, max: number) => (
    <label className="text-sm text-slate-600">
      {text}
      <input
        type="number"
        className={choose}
        placeholder="미확인"
        min={0}
        max={max}
        value={input[key] ?? ""}
        onChange={(e) =>
          change({ [key]: e.target.value === "" ? undefined : e.target.valueAsNumber })
        }
      />
    </label>
  );
  async function save() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/graduation/criteria", {
        method: "PUT",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify({ version, input }),
      });
      if (!res.ok) {
        setError(
          res.status === 409
            ? "다른 창에서 수정했습니다. 다시 불러와 주세요."
            : res.status === 401
              ? "로그인이 만료되었습니다."
              : "입력값을 확인해 주세요.",
        );
        return;
      }
      await reload();
    } catch {
      setError("저장 결과를 확인하지 못했습니다. 다시 불러와 주세요.");
    } finally {
      setBusy(false);
    }
  }
  const shortages = audit.checks.filter((row) => row.state === "SHORT").length;
  const unknown = audit.checks.filter((row) => row.state === "REVIEW").length;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-bold">졸업요건 점검</h2>
        <Link href="/roadmap" className={button}>
          로드맵으로
        </Link>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
        className="bg-white border border-slate-200 p-5 rounded-2xl"
      >
        <fieldset disabled={busy} className="space-y-4 min-w-0">
          <div className="flex gap-3 flex-wrap items-baseline">
            <h3 className="font-bold">나의 입학 기준</h3>
            <p className="text-xs text-slate-500">
              {audit.confirmed
                ? "학교에서 인정한 내역을 기준으로 입력해 주세요."
                : "첫 선택값은 예시입니다. 본교 입학년도와 이수 방식을 확인해 주세요."}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="text-sm text-slate-600">
              입학년도
              <select
                className={choose}
                value={input.year}
                onChange={(e) =>
                  change({ year: +e.target.value, core: undefined, areas: undefined })
                }
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={2026 - i}>
                    {2026 - i}학년도
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-slate-600">
              입학 유형
              <select
                className={choose}
                value={input.entry}
                onChange={(e) =>
                  change({
                    entry: e.target.value,
                    path: e.target.value === "BACHELOR" ? "SINGLE" : "DUAL",
                    primary: undefined,
                    secondary: undefined,
                    core: undefined,
                  })
                }
              >
                {options(entries)}
              </select>
            </label>
            {!special && (
              <label className="text-sm text-slate-600">
                전공 이수 방식
                <select
                  className={choose}
                  value={input.path}
                  onChange={(e) =>
                    change({ path: e.target.value, primary: undefined, secondary: undefined })
                  }
                >
                  {options(
                    bachelor
                      ? { SINGLE: paths.SINGLE, DUAL: paths.DUAL }
                      : {
                          DUAL: paths.DUAL,
                          MINOR: paths.MINOR,
                          DEEP: paths.DEEP,
                          CREATIVE: paths.CREATIVE,
                        },
                  )}
                </select>
              </label>
            )}
          </div>
          {!special && portal && (
            <PortalStatus portal={portal} multi={multi} points={input.year >= 2016} />
          )}
          {!special && (
            <details open={!audit.confirmed || undefined}>
              <summary className="cursor-pointer text-sm font-semibold text-blue-700">
                직접 확인할 항목
              </summary>
              <p className="text-xs text-slate-500 my-3">
                계획에 담은 과목과 비교과는 취득 실적에 포함되지 않습니다. 면제와 대체 인정은
                학교에서 확인한 결과를 사용하세요.
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {input.year >= 2016 &&
                  portal?.points == null &&
                  number("points", "비교과 인정 포인트", 100000)}
                {number("terms", "등록 학기 수", 40)}
                {check("registered", "졸업 심사 학기 등록")}
                {!accepted(portal?.primary) && check("primary", "1전공 졸업 인증")}
                {multi && !accepted(portal?.secondary) && check("secondary", "2전공 졸업 인증")}
                {!bachelor && input.year >= 2019 && number("areas", "배분이수 영역 수", 5)}
                {!bachelor && input.year >= 2017 && check("core", "지정 교양과목 이수·대체 확인")}
              </div>
            </details>
          )}
          <div className="flex items-center flex-wrap gap-3">
            <button
              className="rounded-lg bg-blue-700 px-5 py-2.5 font-bold text-white text-sm hover:bg-blue-800"
              type="submit"
            >
              {busy ? "확인 중…" : "기준 저장 및 판정"}
            </button>
            {changed && <small>저장하면 아래 결과가 갱신됩니다.</small>}
            {error && (
              <span role="alert" className="text-red-700 text-sm">
                {error}{" "}
                <button type="button" onClick={() => location.reload()} className="underline">
                  다시 불러오기
                </button>
              </span>
            )}
          </div>
        </fieldset>
      </form>
      <section className="rounded-2xl overflow-hidden border border-slate-200 bg-white">
        <div className="p-5 bg-slate-900 text-white">
          <p className="text-slate-300 text-sm">
            {audit.confirmed ? "저장한 기준" : "저장 전 미리보기"} · {audit.input.year}학년도 ·{" "}
            {entries[audit.input.entry as keyof typeof entries]}
          </p>
          <h3 className="text-xl font-bold my-2">
            {audit.confirmed ? statusText[audit.state] : "입학 기준을 확인해 주세요"}
          </h3>
          {audit.checks.length > 0 && (
            <p className="text-sm text-slate-200">
              충족 {audit.checks.length - unknown - shortages} · 부족 {shortages} · 확인 필요{" "}
              {unknown}
            </p>
          )}
        </div>
        {audit.notes.length > 0 && (
          <ul className="p-4 text-sm bg-amber-50 text-amber-900">
            {audit.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
        {audit.checks.map((x) => (
          <div
            key={x.label}
            className="flex gap-3 flex-wrap sm:flex-nowrap px-5 py-3 items-center border-b border-slate-100"
          >
            <div className="flex-1 min-w-40">
              <strong className="text-sm">{x.label}</strong>
              <p className="text-xs mt-1 text-slate-500">{x.basis}</p>
            </div>
            {x.unit !== "확인" && (
              <span className="text-sm text-slate-600 tabular-nums">
                {x.actual ?? "—"} / {x.minimum}
                {x.unit}
              </span>
            )}
            <span
              className={
                "sm:min-w-32 justify-end inline-flex gap-1 items-center text-sm font-bold " +
                (x.state === "MET"
                  ? "text-teal-700"
                  : x.state === "SHORT"
                    ? "text-rose-700"
                    : "text-slate-500")
              }
            >
              {x.state === "MET" ? (
                <>
                  <FiCheckCircle />
                  충족
                </>
              ) : x.state === "SHORT" ? (
                <>
                  <FiMinusCircle />
                  {x.unit === "확인" ? "미충족" : x.missing + x.unit + " 부족"}
                </>
              ) : (
                <>
                  <FiHelpCircle />
                  확인 필요
                </>
              )}
            </span>
          </div>
        ))}
        <div className="p-5 text-xs text-slate-600 leading-6">
          학교의 최종 졸업심사 전 참고용입니다. 전공별 시험·논문·작품, 교양 대체·면제는 종정시
          졸업요건에서 확인하세요.
          <div className="flex gap-3 flex-wrap mt-1">
            <a
              className="text-blue-700 underline"
              target="_blank"
              rel="noopener noreferrer"
              href="https://info.hansung.ac.kr/jsp_21/student/graduation/graduation_requirement.jsp"
            >
              종정시 졸업요건 ↗
            </a>
            <a
              className="text-blue-700 underline"
              target="_blank"
              rel="noopener noreferrer"
              href="https://info.hansung.ac.kr/jsp_21/student/graduation/joluprequire_track.jsp"
            >
              가사정표 ↗
            </a>
            <a
              className="text-blue-700 underline"
              target="_blank"
              rel="noopener noreferrer"
              href="https://hsportal.hansung.ac.kr/ko/mypage/point"
            >
              HS포털 포인트 ↗
            </a>
            {sources.map(([name, id]) => (
              <a
                key={id}
                className="text-blue-700 underline"
                target="_blank"
                rel="noopener noreferrer"
                href={"https://hansung.ac.kr/hansung/" + id + "/subview.do"}
              >
                {name} ↗
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
