import { useEffect, useState } from "react";
import { compact, matchTaking, type Catalog, type Plan, type Profile } from "./rank";

const endpoint = "/api/roadmap/planner";

async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(endpoint + path, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + token,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (!response.ok) throw response.status;
  return response.json();
}

function message(status: unknown) {
  if (status === 401) return "로그인 시간이 만료되었습니다.";
  if (status === 409)
    return "다른 창에서 수정한 계획이 있습니다. 입력 내용을 복사한 뒤 새로고침해 주세요.";
  if (status === 400) return "저장할 항목과 기준 연도를 확인해 주세요.";
  return "서버에 연결하지 못했습니다. 다시 시도해 주세요.";
}

export function trackOptions(data: Catalog) {
  return Array.from(new Map(data.rows.map((r) => [r.major, r.label]))).sort((a, b) =>
    a[1].localeCompare(b[1], "ko"),
  );
}
function choose(name: string | undefined, data: Catalog) {
  if (!name) return "";
  const norm = (s: string) => compact(s).replace(/트랙$/, "");
  const results = trackOptions(data).filter(
    ([code, label]) => code === name || norm(label) === norm(name),
  );
  return results.length === 1 ? results[0][0] : "";
}
const catalogPath = (year: string) =>
  "/catalog" + (year ? "?year=" + encodeURIComponent(year) : "");

export function usePlanner(token: string) {
  const [attempt, retry] = useState(0);
  const [person, setPerson] = useState<Profile>();
  const [catalog, setCatalog] = useState<Catalog>();
  const [plan, setPlan] = useState<Plan>();
  const [slot, setSlot] = useState(1);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [expired, setExpired] = useState(false);
  function fail(status: unknown) {
    setError(message(status));
    setExpired(status === 401);
  }
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      try {
        setError("");
        const p = await request<Profile>(token, "", { signal });
        let data: Catalog;
        try {
          data = await request<Catalog>(token, catalogPath(p.plan?.year || ""), { signal });
        } catch (e) {
          if (e !== 400 || !p.plan?.year) throw e;
          data = await request<Catalog>(token, catalogPath(""), { signal });
          setError("저장한 연도 자료가 없어 최신 연도로 표시합니다. 기존 계획을 확인해 주세요.");
        }
        const latest =
          data.years[0] &&
          data.year !== data.years[0] &&
          p.history.some((h) => h.state === "taking" && !h.code)
            ? await request<Catalog>(token, catalogPath(data.years[0]), { signal })
            : data;
        if (signal.aborted) return;
        setPerson({ ...p, history: matchTaking(p.history, latest.rows) });
        setCatalog(data);
        setSlot(p.current || 1);
        const primary = choose(p.tracks[0], data);
        const secondary = choose(p.tracks[1], data);
        setPlan(
          p.plan
            ? { ...p.plan, year: data.year }
            : {
                year: data.year,
                primary,
                secondary: secondary === primary ? "" : secondary,
                goal: "",
                future: "",
                items: [],
                limit: 18,
              },
        );
      } catch (e) {
        if (!signal.aborted) fail(e);
      }
    }
    load();
    return () => controller.abort();
  }, [token, attempt]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function change(fields: Partial<Plan>) {
    setPlan((prev) => (prev ? { ...prev, ...fields } : prev));
    setDirty(true);
  }
  async function changeYear(year: string) {
    setBusy(true);
    setError("");
    try {
      const data = await request<Catalog>(token, catalogPath(year));
      setCatalog(data);
      change({ year: data.year });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!person || !plan || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<{ version: number }>(token, "", {
        method: "PUT",
        body: JSON.stringify({ version: person.version, plan }),
      });
      setPerson({ ...person, version: result.version, plan });
      setDirty(false);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return {
    catalog,
    person,
    plan,
    slot,
    setSlot,
    busy,
    dirty,
    error,
    expired,
    changeYear,
    change,
    save,
    retry: () => retry((n) => n + 1),
  };
}
