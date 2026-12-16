// Simulation client: uses a module worker when available, otherwise runs in small chunks on the main thread.
import { simulate, column } from "./engine.js";
import { S, bus } from "./state.js";

let worker = null, D = null, seq = 0;
const pending = new Map();

export function initSim(data) {
  D = data;
  try {
    worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
    worker.onmessage = (e) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      if (e.data.progress != null) { p.onProgress?.(e.data.progress); return; }
      pending.delete(e.data.id);
      if (e.data.error) p.reject(new Error(e.data.error)); else p.resolve(e.data);
    };
    worker.onerror = (ev) => { ev.preventDefault?.(); fallback(); };
    worker.postMessage({ cmd: "init", data });
  } catch { worker = null; }
}

function fallback() {
  worker?.terminate?.();
  worker = null;
  const jobs = [...pending.values()];
  pending.clear();
  jobs.forEach((p) => local(p.msg, p.onProgress).then(p.resolve, p.reject));
}

function call(msg, onProgress) {
  if (!worker) return local(msg, onProgress);
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress, msg });
    worker.postMessage({ ...msg, id });
  });
}

const frame = () => new Promise((r) => setTimeout(r, 0));
async function local(m, onProgress) {
  if (m.cmd === "home") {
    const M = D.majors.length, per = m.runs / m.chunks;
    const cols = D.majors.map(() => new Float32Array(m.runs));
    for (let c = 0; c < m.chunks; c++) {
      const s = simulate(D, { runs: per, seed: 1000 + c, ...m.opts });
      for (let i = 0; i < M; i++) cols[i].set(column(s, i), c * per);
      onProgress?.((c + 1) / m.chunks);
      await frame();
    }
    cols.forEach((v) => v.sort());
    return { cols };
  }
  if (m.cmd === "major") { await frame(); return { v: column(simulate(D, { runs: m.runs, idx: [m.idx], seed: m.seed, ...m.opts }), 0) }; }
  if (m.cmd === "joint") { await frame(); const s = simulate(D, { runs: m.runs, idx: m.idxs, seed: m.seed, ...m.opts }); return { out: s.out, M: s.M }; }
  throw new Error("unknown job");
}

// one shared run per setting: the home page and other pages reuse the same promise
// every caller can follow the progress of the run it shares (the loading screen and the matrix both listen)
let homeKey = null, homeP = null, homeRun = null;
export function homeSim(opts, onProgress) {
  const key = `${opts.comp}|${opts.p2}`;
  if (key === homeKey && homeP) {
    if (onProgress && homeRun) { homeRun.subs.add(onProgress); onProgress(homeRun.last); }
    return homeP;
  }
  homeKey = key;
  const run = (homeRun = { subs: new Set(onProgress ? [onProgress] : []), last: 0 });
  homeP = call({ cmd: "home", runs: 40000, chunks: 8, opts }, (p) => { run.last = p; run.subs.forEach((f) => f(p)); })
    .then((r) => { run.last = 1; return r.cols; });
  return homeP;
}
export const majorSim = (idx, runs, opts = {}, seed = 77) => call({ cmd: "major", idx, runs, opts, seed }).then((r) => r.v);
export const jointSim = (idxs, opts = {}, runs = 30000, seed = 4242) => call({ cmd: "joint", idxs, runs, seed, opts });

// run (or reuse) the shared 40,000-run simulation for the current settings, then tell every page
export async function ensureHome(onProgress) {
  const opts = { ...S.homeOpts };
  if (S.home && S.home.opts.comp === opts.comp && S.home.opts.p2 === opts.p2) return S.home;
  const cols = await homeSim(opts, onProgress);
  if (opts.comp !== S.homeOpts.comp || opts.p2 !== S.homeOpts.p2) return null; // a newer setting replaced this one
  if (!S.home || S.home.cols !== cols) { S.home = { cols, opts }; bus.emit("home"); }
  return S.home;
}
