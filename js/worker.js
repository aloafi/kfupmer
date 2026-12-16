// Runs the Monte Carlo off the main thread so drawing and scrolling stay smooth.
import { simulate, column } from "./engine.js";

let D = null;
self.onmessage = (e) => {
  const m = e.data;
  try {
    if (m.cmd === "init") { D = m.data; return; }
    if (m.cmd === "home") {
      const M = D.majors.length, per = m.runs / m.chunks;
      const cols = D.majors.map(() => new Float32Array(m.runs));
      const joint = new Float32Array(m.runs * M); // run-major: every row is one simulated season for all majors
      for (let c = 0; c < m.chunks; c++) {
        const s = simulate(D, { runs: per, seed: 1000 + c, ...m.opts });
        joint.set(s.out, c * per * M);
        for (let i = 0; i < M; i++) cols[i].set(column(s, i), c * per);
        self.postMessage({ id: m.id, progress: (c + 1) / m.chunks });
      }
      cols.forEach((v) => v.sort());
      self.postMessage({ id: m.id, cols, joint }, [...cols.map((v) => v.buffer), joint.buffer]);
      return;
    }
    if (m.cmd === "major") {
      const v = column(simulate(D, { runs: m.runs, idx: [m.idx], seed: m.seed, ...m.opts }), 0);
      self.postMessage({ id: m.id, v }, [v.buffer]);
      return;
    }
    if (m.cmd === "joint") {
      const s = simulate(D, { runs: m.runs, idx: m.idxs, seed: m.seed, ...m.opts });
      self.postMessage({ id: m.id, out: s.out, M: s.M }, [s.out.buffer]);
    }
  } catch (err) {
    self.postMessage({ id: m.id, error: String(err) });
  }
};
