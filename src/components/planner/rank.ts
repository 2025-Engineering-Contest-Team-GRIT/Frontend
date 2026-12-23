export type CourseRow = {
  major: string;
  label: string;
  name: string;
  code: string;
  semester: number;
  category: string;
  grade: number;
  credits: number;
  active: boolean;
  prior: string[];
  choice: string;
  hint?: string;
};
export type Entry = {
  kind: "course" | "activity" | "policy" | "external";
  key: string;
  name: string;
  slot: number;
  credits: number;
  done: boolean;
};
export type Plan = {
  year: string;
  primary: string;
  secondary: string;
  goal: string;
  future: string;
  limit: number;
  items: Entry[];
};
export type School = { passed: string[]; taking: string[] };
export type Activity = {
  key: string;
  name: string;
  org: string;
  group: string;
  terms: number[];
  majors: string[];
  period: string;
  points: string;
  cancelled?: boolean;
  removed?: boolean;
  target?: string;
  grade?: string;
  department?: string;
  capacity?: string;
  start: string;
  end: string;
  url: string;
};
export type History = {
  code: string;
  name: string;
  credits: number;
  slot: number;
  state: "passed" | "taking";
  semester: string;
  inferred?: boolean;
};
export type Profile = {
  version: number;
  plan?: Plan;
  current: number;
  tracks: string[];
  history: History[];
  earned: number;
  activities: Activity[];
};
export type Catalog = {
  year: string;
  years: string[];
  rows: CourseRow[];
  sources: Record<string, string>;
};

export function compact(s: string) {
  return s.toLowerCase().replace(/[\s·./_-]/g, "");
}

const related: Record<string, string[]> = {
  백엔드: ["서버", "데이터베이스", "웹프로그래밍", "클라우드", "네트워크"],
  프론트엔드: ["웹", "ui", "ux", "인터페이스"],
  인공지능: ["ai", "딥러닝", "머신러닝", "기계학습"],
  ai: ["인공지능", "딥러닝", "머신러닝", "기계학습"],
  마케팅: ["광고", "브랜드", "소비자"],
  큐레이터: ["전시", "박물관", "큐레이션"],
  데이터: ["통계", "빅데이터", "데이터분석"],
};
function interests(goal: string) {
  const tokens = goal
    .toLowerCase()
    .split(/[\s,/·]+/)
    .filter((x) => x.length >= 2);
  const words = [...new Set(tokens.flatMap((t) => [t, ...(related[t] || [])]))];
  return (s: string) =>
    words.find((word) => compact(s).includes(compact(word)) && compact(word).length >= 2);
}

function preparation(row: CourseRow, school: School, earlier: Set<string>) {
  const { prior, choice } = row;
  if (!prior.length) return { label: "선수 근거 없음", points: 0 };
  const match = (test: (code: string) => boolean) =>
    choice === "선택지" ? prior.some(test) : prior.every(test);
  if (match((c) => school.passed.includes(c))) return { label: "참고 선수 이수", points: 8 };
  if (match((c) => school.passed.includes(c) || earlier.has(c)))
    return { label: "앞 학기에 선수 계획", points: 4 };
  return { label: "선수 정보 확인", points: 0 };
}

// Ranking is deterministic. The same code may have multiple recognition rows, but only one score.
export function courseOptions(
  rows: CourseRow[],
  majors: string[],
  slot: number,
  goal: string,
  school: School,
  items: Entry[],
) {
  const courses = items.filter((x) => x.kind === "course");
  const exclude = new Set([...school.passed, ...school.taking, ...courses.map((c) => c.key)]);
  const earlier = new Set(courses.filter((x) => x.slot < slot).map((x) => x.key));
  const matchesGoal = interests(goal);
  const groups = new Map<string, CourseRow[]>();
  const year = Math.ceil(slot / 2);
  for (const row of rows) {
    if (
      row.semester !== (slot % 2 ? 1 : 2) ||
      !row.active ||
      !majors.includes(row.major) ||
      exclude.has(row.code)
    )
      continue;
    const list = groups.get(row.code) || [];
    list.push(row);
    groups.set(row.code, list);
  }
  return Array.from(groups.values())
    .map((matches) => {
      matches.sort((a, b) => majors.indexOf(a.major) - majors.indexOf(b.major));
      const first = matches[0];
      const reasons: { label: string; points: number }[] = [];
      const required = matches.find((x) => ["전필", "교필"].includes(x.category));
      if (required) reasons.push({ label: required.label + " " + required.category, points: 35 });
      else if (matches.some((x) => x.category === "전기"))
        reasons.push({ label: "전공 기초", points: 12 });
      if (matches.some((x) => x.grade === year))
        reasons.push({ label: year + "학년 편성", points: 26 });
      else if (matches.some((x) => x.grade > 0 && x.grade < year))
        reasons.push({ label: "앞 학년 미이수", points: 12 });
      const keyword = matchesGoal(first.name);
      if (keyword) reasons.push({ label: "관심 키워드 ‘" + keyword + "’", points: 20 });
      if (new Set(matches.map((x) => x.major)).size > 1)
        reasons.push({ label: "두 전공 공통 편성", points: 6 });
      const info = preparation(matches.find((x) => x.prior.length) ?? first, school, earlier);
      if (info.points) reasons.push(info);
      return {
        ...first,
        matches,
        readiness: info.label,
        score: reasons.reduce((n, r) => n + r.points, 0),
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score || a.code.localeCompare(b.code));
}

export function suggestTracks(rows: CourseRow[], goal: string, passed: string[]) {
  const match = interests(goal);
  const tracks = new Map<
    string,
    { major: string; label: string; topics: Set<string>; known: Set<string> }
  >();
  for (const r of rows) {
    if (!r.active || /^[LMUX]/.test(r.major) || !/(트랙|학과|전공)$/.test(r.label)) continue;
    const t = tracks.get(r.major) ?? {
      major: r.major,
      label: r.label,
      topics: new Set<string>(),
      known: new Set<string>(),
    };
    if (match(r.name)) t.topics.add(r.code);
    if (passed.includes(r.code)) t.known.add(r.code);
    if (t.known.size || t.topics.size) tracks.set(r.major, t);
  }
  return Array.from(tracks.values())
    .map((t) => ({ ...t, score: t.topics.size * 2 + t.known.size }))
    .sort((a, b) => b.score - a.score || a.major.localeCompare(b.major))
    .slice(0, 3);
}

export type ActivityBatch = {
  updated: number;
  checked: number;
  failed: boolean;
  refreshing: boolean;
  items: Activity[];
};
export function mergeActivities(seed: Activity[], batch?: ActivityBatch) {
  const byKey = new Map<string, Activity>();
  for (const a of seed) byKey.set(a.key, a.start ? { ...a, removed: true } : a);
  if (batch?.updated) for (const a of batch.items) byKey.set(a.key, a);
  return [...byKey.values()];
}
export function activityStatus(
  a: Pick<Activity, "start" | "end" | "cancelled" | "removed">,
  now: number,
) {
  if (a.cancelled) return "취소";
  if (!a.start && !a.end) return "운영 계획";
  const start = Date.parse(a.start),
    end = Date.parse(a.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "일정 미확인";
  if (now > end) return "마감";
  if (a.removed) return "접수 미확인";
  return now >= start ? "접수 중" : "접수 예정";
}
export const programFilters = [
  "추천",
  "접수 중",
  "접수 예정",
  "운영 계획",
  "마감·취소",
  "확인 필요",
] as const;
export type ProgramFilter = (typeof programFilters)[number];
export function activityOptions(
  data: Activity[],
  plan: Plan,
  slot: number,
  now: number,
  filter: ProgramFilter = "추천",
) {
  const chosen = new Set(plan.items.filter((i) => i.kind === "activity").map((i) => i.key));
  const keyword = interests(plan.goal);
  return data
    .filter((a) => !chosen.has(a.key) && (slot === 0 || a.terms.includes(slot % 2 ? 1 : 2)))
    .map((a) => {
      const status = activityStatus(a, now);
      const linked = a.majors.some((m) => m === plan.primary || m === plan.secondary);
      const topic = keyword(a.name + " " + a.group);
      const score =
        (linked ? 3 : 0) +
        (topic ? 4 : 0) +
        (status === "접수 중" ? 2 : status === "접수 예정" ? 1 : 0);
      return { ...a, status, linked, topic, score };
    })
    .filter((a) => {
      if (filter === "추천") return ["접수 중", "접수 예정", "운영 계획"].includes(a.status);
      if (filter === "마감·취소") return ["마감", "취소"].includes(a.status);
      if (filter === "확인 필요") return ["일정 미확인", "접수 미확인"].includes(a.status);
      return a.status === filter;
    })
    .sort((a, b) =>
      filter === "마감·취소"
        ? b.end.localeCompare(a.end)
        : b.score - a.score || a.end.localeCompare(b.end) || a.key.localeCompare(b.key),
    );
}

// The portal timetable only supplies titles. Never choose between homonymous course codes.
export function matchTaking(history: History[], rows: CourseRow[]): History[] {
  const normalize = (text: string) => text.normalize("NFC").replace(/\s+/g, "").toLowerCase();
  return history.map((h) => {
    if (h.code || h.state !== "taking" || !h.name || !["FIRST", "SECOND"].includes(h.semester))
      return h;
    const rowsForName = rows.filter(
      (r) =>
        r.active &&
        r.semester === (h.semester === "FIRST" ? 1 : 2) &&
        normalize(r.name) === normalize(h.name),
    );
    if (new Set(rowsForName.map((r) => r.code)).size !== 1) return h;
    const credits = new Set(rowsForName.map((r) => r.credits));
    return {
      ...h,
      code: rowsForName[0].code,
      credits: credits.size === 1 ? rowsForName[0].credits : 0,
      inferred: true,
    };
  });
}

// An item may have been synchronized after it was added. Never count it twice.
export function semesterSummary(plan: Plan, history: History[], slot: number) {
  const actual = history.filter((h) => h.slot === slot);
  const planned = plan.items.filter((i) => i.slot === slot);
  const separate = planned.filter(
    (i) => i.kind !== "course" || !history.some((h) => h.code === i.key),
  );
  const done = planned.filter((i) => {
    const records = i.kind === "course" ? history.filter((h) => h.code === i.key) : [];
    return records.length ? records.some((h) => h.state === "passed") : i.done;
  }).length;
  const credits = [...actual, ...separate].reduce((sum, x) => sum + (x.credits || 0), 0);
  return { actual, planned, credits, done };
}
