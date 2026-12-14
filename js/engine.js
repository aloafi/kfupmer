// KFUPMer Monte Carlo engine — rank-preserving mapping of the 2026 cutoff onto the 2027 distribution.
// Each run redraws: the 2026 and 2027 survey distributions, the survey-participation tilt, the competition per seat,
// the second-period effect, Qudrat retakes and the model error (taken from the 2025→2026 backtest).

export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  let spare = null;
  const normal = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0, v = 0;
    while (u === 0) u = next();
    v = next();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
  return { next, normal };
}

function triangular(u, a, c, b) {
  if (b <= a) return a;
  const f = (c - a) / (b - a);
  return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c));
}

export const DEFAULTS = { comp: 0, p2: 0.25, extra: 0, qd: true, full: false, bias: 0 };

// opts: { runs, idx: [major indices], comp, p2, extra, qd, full, bias (number or {idx: value}), seed, onChunk }
export function simulate(data, opts = {}) {
  const o = { ...DEFAULTS, runs: 20000, seed: 20261214, ...opts };
  const majors = o.idx ?? data.majors.map((_, i) => i);
  const R = rng(o.seed);
  const k26 = data.w26.map((r) => r[0]), n26 = data.w26.map((r) => r[1]);
  const k27 = data.w27.map((r) => r[0]), n27 = data.w27.map((r) => r[1]);
  const N26 = n26.reduce((a, b) => a + b, 0), N27 = data.n27all;
  const sd26 = n26.map((n) => Math.sqrt(n * (1 - n / N26))), sd27 = n27.map((n) => Math.sqrt(n * (1 - n / N27)));
  const resid = data.resid, nr = resid.length;
  const M = majors.length;
  const cfg = majors.map((i) => {
    const m = data.majors[i];
    const b = typeof o.bias === "number" ? o.bias : (o.bias?.[i] ?? 0);
    return { c: m.c26, mult: m.mult, add: (o.full ? m.dFull : 0) + b };
  });
  const out = new Float32Array(o.runs * M);
  const b26 = new Float64Array(k26.length), b27 = new Float64Array(k27.length);
  const gc = Math.log(1 + o.comp);
  const p2a = Math.max(0, o.p2 - 0.25), p2b = o.p2 + 0.5;
  for (let r = 0; r < o.runs; r++) {
    const band = R.next() < 0.5 ? 79 : 80;
    for (let j = 0; j < k26.length; j++) b26[j] = Math.max(0, n26[j] + sd26[j] * R.normal());
    const tau = 0.025 * R.normal();
    for (let j = 0; j < k27.length; j++) b27[j] = Math.max(0, n27[j] + sd27[j] * R.normal()) * Math.exp(-tau * (k27[j] + 0.5 - 85));
    const g = Math.exp(gc + 0.05 * R.normal());
    const p2 = triangular(R.next(), p2a, o.p2, p2b);
    const qd = o.qd ? 0.2 * R.next() : 0;
    let s26 = 0, s27 = 0;
    for (let j = 0; j < k26.length; j++) if (k26[j] >= band) s26 += b26[j];
    for (let j = 0; j < k27.length; j++) if (k27[j] >= band) s27 += b27[j];
    for (let mi = 0; mi < M; mi++) {
      const { c, mult, add } = cfg[mi];
      let above = 0;
      for (let j = 0; j < k26.length; j++) {
        const k = k26[j];
        if (k < band) continue;
        const w = k + 1 - c;
        if (w >= 1) above += b26[j]; else if (w > 0) above += b26[j] * w;
      }
      const T = (above / s26) * s27 / g;
      let cum = 0, x = band;
      for (let j = k27.length - 1; j >= 0; j--) {
        const k = k27[j];
        if (k < band) break;
        if (cum + b27[j] >= T) { x = k + 1 - (T - cum) / Math.max(b27[j], 1e-9); break; }
        cum += b27[j];
      }
      const e = -resid[(R.next() * nr) | 0] * mult;
      out[r * M + mi] = x + p2 + qd + o.extra + add + e;
    }
  }
  return { out, M, runs: o.runs, majors };
}

export function column(sim, mi) {
  const v = new Float32Array(sim.runs);
  for (let r = 0; r < sim.runs; r++) v[r] = sim.out[r * sim.M + mi];
  return v;
}

export function quantile(sorted, p) {
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

export function chance(values, score) {
  let n = 0;
  for (let i = 0; i < values.length; i++) if (values[i] <= score) n++;
  return n / values.length;
}
