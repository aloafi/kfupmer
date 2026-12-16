// Where a score sits inside the unofficial survey samples (same method as the study workbook, sheet 28).
// Bins are counts of reported scores in [from, to); inside a bin scores are assumed uniform, so positions are estimates.

const b27 = (D) => D.w27.map(([k, n]) => [k, k + 1, n]);
const b26 = (D) => D.w26.map(([k, n]) => [k, k + 1, n]);
const b25 = (D) => D.w25;

// people at or above x
function atOrAbove(bins, x) {
  let c = 0;
  for (const [a, b, n] of bins) {
    if (x <= a) c += n;
    else if (x < b) c += (n * (b - x)) / (b - a);
  }
  return c;
}
// x such that atOrAbove(bins, x) = T, scanning down from the top bin
function fromTop(bins, T) {
  const s = [...bins].sort((p, q) => q[0] - p[0]);
  let cum = 0;
  for (const [a, b, n] of s) {
    if (cum + n >= T) return b - ((T - cum) / Math.max(n, 1e-9)) * (b - a);
    cum += n;
  }
  return s[s.length - 1][0];
}

// position inside the 2027 sample (S1, Saudis, 1895 people; 257 below 78 without detail)
export function position(D, s) {
  const bins = b27(D), N = D.n27all;
  const lumped = N - bins.reduce((t, b) => t + b[2], 0);
  const min = bins[0][0], max = bins[bins.length - 1][1];
  if (s < min) return { known: false, N, maxBelow: lumped / N, min };
  const above = atOrAbove(bins, s);
  const below = (N - above) / N;
  const bin = bins.find(([a, b]) => s >= a && s < b);
  let lo = below, hi = below;
  if (bin) { const startAbove = atOrAbove(bins, bin[0]); lo = (N - startAbove) / N; hi = (N - startAbove + bin[2]) / N; }
  return { known: true, N, below, above: above / N, lo, hi, top: s >= max };
}

// same relative position inside the 80+ band in 2026 and 2025 (position, not admission chance)
export function equivalents(D, s) {
  if (s < 80) return null;
  const w27 = b27(D), w26 = b26(D).filter((b) => b[0] >= 80), w25 = b25(D).filter((b) => b[0] >= 80);
  const share = atOrAbove(w27, s) / atOrAbove(w27, 80);
  if (share <= 0) return { share: 0, beyond: true, y26: w26.at(-1)[1], y25: null };
  return { share, y26: fromTop(w26, share * atOrAbove(w26, 80)), y25: fromTop(w25, share * atOrAbove(w25, 80)) };
}

// share of the 80+ band per one-point bin, for the cohort comparison chart
export function bandShares(D) {
  const w27 = D.w27.filter(([k]) => k >= 80), w26 = D.w26.filter(([k]) => k >= 80);
  const t27 = w27.reduce((a, [, n]) => a + n, 0), t26 = w26.reduce((a, [, n]) => a + n, 0);
  const ks = [...new Set([...w27.map((r) => r[0]), ...w26.map((r) => r[0])])].sort((a, b) => a - b);
  return ks.map((k) => ({ k, y27: (w27.find((r) => r[0] === k)?.[1] ?? 0) / t27, y26: (w26.find((r) => r[0] === k)?.[1] ?? 0) / t26 }));
}

export function classify(m, s) {
  if (s > m.upper) return "above";
  if (s >= m.lower) return "within";
  return "below";
}

export function counts(D, s) {
  const c = { above: 0, within: 0, below: 0 };
  D.majors.forEach((m) => c[classify(m, s)]++);
  return c;
}

// majors nearest to the score (by distance to the central forecast)
export function nearest(D, s, n = 6) {
  return D.majors.map((m, i) => ({ m, i, gap: s - m.central })).sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap)).slice(0, n)
    .sort((a, b) => b.m.central - a.m.central);
}
