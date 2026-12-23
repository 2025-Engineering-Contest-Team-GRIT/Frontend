import {
  courseOptions,
  type CourseRow,
  type Entry,
  type School,
  activityStatus,
  suggestTracks,
  matchTaking,
  semesterSummary,
  activityOptions,
  mergeActivities,
  type Plan,
  type History,
  type Activity,
} from "./rank";

const row = (major: string, code: string, category: string, grade = 2): CourseRow => ({
  major,
  code,
  label: major + "트랙",
  category,
  grade,
  credits: 3,
  name: code + " 데이터 분석",
  semester: 1,
  active: true,
  prior: [],
  choice: "",
});
const school: School = { passed: ["A"], taking: ["B"] };
const plan: Entry[] = [
  { kind: "course", key: "C", name: "기초", slot: 1, credits: 3, done: false },
];
const options = (rows: CourseRow[], items = plan) =>
  courseOptions(rows, ["X", "Y"], 3, "데이터", school, items);

const draft: Plan = {
  year: "2026",
  primary: "X",
  secondary: "Y",
  goal: "데이터",
  future: "",
  limit: 18,
  items: plan,
};
test("이름만 있는 수강 내역은 학기와 이름이 같은 코드가 하나일 때만 보완", () => {
  const h: History = {
    code: "",
    name: "C 데이터분석",
    semester: "FIRST",
    slot: 1,
    credits: 0,
    state: "taking",
  };
  const candidate = row("X", "C", "전선");
  expect(matchTaking([h], [candidate, { ...candidate, code: "E" }])[0].code).toBe("");
  const history = matchTaking(
    [h],
    [candidate, { ...candidate, major: "Y" }, { ...candidate, semester: 2, code: "F" }],
  );
  expect(history[0].code).toBe("C");
  expect(
    semesterSummary({ ...draft, items: [{ ...plan[0], done: true }] }, history, 1),
  ).toMatchObject({ credits: 3, done: 0 });
  expect(semesterSummary(draft, [{ ...history[0], state: "passed" }], 1)).toMatchObject({
    credits: 3,
    done: 1,
  });
});

test("마감, 날짜 오류, 타 학기와 기존 계획을 뺀 뒤 학과 및 관심 분야를 반영", () => {
  const a: Activity = {
    key: "K",
    name: "데이터",
    org: "센터",
    group: "학습",
    terms: [1],
    majors: ["X"],
    period: "1학기",
    points: "5",
    start: "",
    end: "",
    url: "",
  };
  const items = [...draft.items, { ...plan[0], kind: "activity" as const, key: "B", credits: 0 }];
  const list = activityOptions(
    [
      { ...a, key: "M", name: "공통", majors: [] },
      a,
      { ...a, key: "B" },
      { ...a, key: "C", terms: [2] },
      { ...a, key: "D", start: "오류" },
      { ...a, key: "E", start: "2025-01-01", end: "2025-02-01" },
    ],
    { ...draft, items },
    1,
    Date.parse("2026-03-01"),
  );
  expect(list.map((x) => x.key)).toEqual(["K", "M"]);
});

test("이수·수강 중·이미 담은 과목, 타 학기, 운영 미확인은 추천에서 제외", () => {
  const rows = ["A", "B", "C", "D"].map((x) => row("X", x, "전필"));
  expect(
    options([
      ...rows,
      { ...row("Y", "E", "전필"), semester: 2 },
      { ...row("X", "F", "전필"), active: false },
      row("Z", "G", "전필"),
    ]).map((x) => x.code),
  ).toEqual(["D"]);
});
test("인정 구분과 학점은 전공별로 유지하고 학기 내 코드는 한 번만 추천", () => {
  const all = options([row("X", "D", "전선"), { ...row("Y", "D", "전필"), credits: 2 }]);
  expect(all).toHaveLength(1);
  expect(all[0].matches.map((x) => [x.category, x.credits])).toEqual([
    ["전선", 3],
    ["전필", 2],
  ]);
  expect(all[0].score).toEqual(all[0].reasons.reduce((n, r) => n + r.points, 0));
});
test("필수·관심·준비도 점수와 선택 선수 조건, 미래 계획은 미이수로 유지", () => {
  const ready = { ...row("X", "F", "전필"), prior: ["A", "E"], choice: "선택지" };
  const later = { ...row("X", "G", "전선"), prior: ["C"], choice: "단일 문구" };
  const ranked = options([later, ready], [{ ...plan[0], slot: 5 }]);
  expect(ranked.map((x) => x.code)).toEqual(["F", "G"]);
  expect(ranked[0].readiness).toContain("이수");
  expect(ranked[1].readiness).toContain("확인");
  expect(options([later])[0].readiness).toContain("계획");
});
test("관심사와 이수 과목이 없으면 임의 전공 추천을 만들지 않음", () => {
  expect(suggestTracks([row("V001", "D", "전선")], "", [])).toEqual([]);
  expect(suggestTracks([row("V001", "D", "전선")], "데이터", [])[0].major).toBe("V001");
});
test("한국 시간 모집 시작·종료 및 가이드북의 일정 미확정 처리", () => {
  const a = { start: "2026-11-01T09:00:00+09:00", end: "2026-11-02T09:00:00+09:00" };
  expect(activityStatus(a, Date.parse("2026-11-01T00:00:00Z"))).toBe("접수 중");
  expect(activityStatus(a, Date.parse("2026-11-02T00:00:01Z"))).toBe("마감");
  expect(activityStatus({ start: "", end: "" }, 0)).toBe("운영 계획");
});

test("회차 키로 최신값을 덮어쓰고 사라진 회차, 마감 및 취소는 추천에서 제외", () => {
  const now = Date.parse("2026-12-10T12:00:00+09:00");
  const a: Activity = {
    key: "14305-1",
    name: "행사",
    org: "센터",
    group: "진로",
    terms: [2],
    majors: [],
    period: "2026-12-21",
    points: "10",
    start: "2026-12-01T10:00:00+09:00",
    end: "2026-12-10T09:00:00+09:00",
    url: "",
  };
  const live = { ...a, end: "2026-12-13T10:00:00+09:00", points: "20" };
  const items = mergeActivities([a, { ...live, key: "14305-2" }, { ...a, key: "14305-3" }], {
    updated: now,
    checked: now,
    failed: false,
    refreshing: false,
    items: [live, { ...live, key: "14305-4", cancelled: true }],
  });
  expect(activityOptions(items, draft, 2, now).map((r) => [r.key, r.points])).toEqual([
    ["14305-1", "20"],
  ]);
  expect(activityOptions(items, draft, 2, now, "마감·취소")).toHaveLength(2);
  expect(activityOptions(items, draft, 2, now, "확인 필요").map((r) => r.key)).toEqual(["14305-2"]);
  expect(activityOptions(items, draft, 1, now)).toHaveLength(0);
  expect(activityOptions(mergeActivities([live]), draft, 2, now)).toHaveLength(0);
  expect(activityOptions(items, draft, 0, now)).toHaveLength(1);
});
