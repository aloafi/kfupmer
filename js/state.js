// Shared state, persistence and a tiny event bus.
export const store = {
  get(k, d) { try { const v = localStorage.getItem("kfupmer:" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("kfupmer:" + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};

const savedScore = store.get("score", null);
export const S = {
  D: null,
  role: store.get("role", null) || "student",
  score: savedScore,
  // how the student entered the score: Qudrat + university test, Qudrat + science + skills, or the weighted score itself
  inputs: store.get("inputs", null) || (savedScore != null ? { mode: "w", w: savedScore } : { mode: "qt" }),
  list: store.get("list", []),
  home: null,                 // { cols: sorted Float32Array per major, opts }
  homeOpts: { comp: 0, p2: 0.25 },
  heroDrawn: false,
  lastMajor: null,
  scrollMem: {},              // scroll position per page, restored when coming back from a major
  from: null,                 // page the current major page was opened from
  view: store.get("view", null), // "cards" | "table"
};

const subs = {};
export const bus = {
  on(ev, fn) { (subs[ev] ||= new Set()).add(fn); return () => subs[ev].delete(fn); },
  emit(ev, data) { subs[ev]?.forEach((fn) => fn(data)); },
};

// listeners registered while a page is shown; cleared on every route change
let scope = [];
export function listen(ev, fn) { scope.push(bus.on(ev, fn)); }
export function onLeave(fn) { scope.push(fn); }
export function clearScope() { scope.forEach((f) => f()); scope = []; }

export function setScore(v) {
  const s = v == null || isNaN(v) || v < 50 || v > 100 ? null : Math.round(v * 100) / 100;
  if (s === S.score) return;
  S.score = s;
  store.set("score", s);
  bus.emit("score", s);
}
export function setInputs(patch) {
  S.inputs = { ...S.inputs, ...patch };
  store.set("inputs", S.inputs);
  bus.emit("inputs", S.inputs);
}
// a weighted score that arrives as a single number (shared link, example button)
export function setScoreDirect(v) {
  setInputs({ mode: "w", w: v == null ? null : Math.round(v * 100) / 100 });
  setScore(v);
}
export function setRole(r) { S.role = r; store.set("role", r); bus.emit("role", r); }
export function inList(code) { return S.list.includes(code); }
export const maxList = () => S.D?.majors?.length || 34; // the university's form lets you rank every major (admissions FAQ)
export function toggleList(code) {
  const on = !inList(code);
  if (on && S.list.length >= maxList()) return null;
  S.list = on ? [...S.list, code] : S.list.filter((c) => c !== code);
  store.set("list", S.list);
  bus.emit("list", { code, on });
  return on;
}
export function setList(codes) { S.list = codes; store.set("list", codes); bus.emit("list", {}); }
