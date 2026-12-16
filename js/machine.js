// The admission machine. Every dot is one simulated admission season: "a version of you". Dots pour from the hopper
// down a chute past your preferences in order, and each one stops at the first preference that admits it. Trays fill
// like bars, so the share of dots in a tray is the chance the sort stops there. Changing the score moves dots between
// trays: up when the score rises, down when it falls.
import { REDUCED } from "./ui.js";

export const DOTS = 200;
const ROWS = 6;

export function createMachine(root, { onCount } = {}) {
  const cv = root.querySelector(".mc-cv"), ctx = cv.getContext("2d");
  const parts = Array.from({ length: DOTS }, (_, i) => ({ i, lane: -1, slot: -1, x: 0, y: 0, vy: 0, st: 0, t0: 0, dur: 0, fx: 0, fy: 0, cx: 0, cy: 0, tx: 0, ty: 0, pop: -1e9, rel: 0, ph: Math.random() * 6.28 }));
  let W = 0, H = 0, dpr = 1, geo = null, raf = 0, last = 0, best = -1, alive = true;
  let counts = [], next = [], got = [], settleCb = null, sparks = [];

  /* ---------------------------------------------------------------- geometry, read from the lane rows */
  function layout() {
    const r = root.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    const lanes = [...root.querySelectorAll(".ml")].map((el) => {
      const tr = el.querySelector(".ml-tr").getBoundingClientRect(), ch = el.querySelector(".ml-ch").getBoundingClientRect(), lr = el.getBoundingClientRect();
      const rtl = getComputedStyle(el).direction === "rtl";
      return { top: tr.top - r.top, h: tr.height, start: (rtl ? tr.right : tr.left) - r.left, dir: rtl ? -1 : 1, w: tr.width, cy: lr.top - r.top + lr.height / 2, cx: ch.left - r.left + ch.width / 2 };
    });
    if (!lanes.length) { geo = null; return; }
    const hop = root.querySelector(".mc-hop").getBoundingClientRect();
    const cols = Math.ceil(DOTS / ROWS);
    const pitch = Math.min(6.4, Math.min(...lanes.map((l) => l.w)) / cols, Math.min(...lanes.map((l) => l.h)) / ROWS);
    geo = { lanes, pitch, rad: Math.max(1.2, pitch * 0.34), chute: lanes[0].cx, hop: { cx: lanes[0].cx, top: hop.top - r.top, h: hop.height, w: Math.min(hop.width, 84) } };
    parts.forEach((p) => {
      if ((p.st === 3 || p.st === 4) && p.lane >= 0 && p.slot >= 0) { const s = slotXY(p.lane, p.slot); p.x = p.tx = s.x; p.y = p.ty = s.y; if (p.st === 4) p.st = 3; }
      else if (p.st === 0) hopperXY(p);
    });
    draw();
  }
  function slotXY(lane, slot) {
    const L = geo.lanes[Math.min(lane, geo.lanes.length - 1)], c = Math.floor(slot / ROWS), rr = slot % ROWS;
    const y0 = L.top + (L.h - ROWS * geo.pitch) / 2;
    return { x: L.start + L.dir * (c + 0.5) * geo.pitch, y: y0 + (rr + 0.5) * geo.pitch };
  }
  function hopperXY(p) {
    const h = geo.hop, v = Math.random(), y = h.top + 3 + v * (h.h - 8);
    const half = (h.w / 2 - 5) * (1 - 0.78 * ((y - h.top) / h.h));
    p.x = h.cx + (Math.random() * 2 - 1) * half; p.y = y;
  }

  /* ---------------------------------------------------------------- whole dots whose shares match the probabilities */
  function allocate(ps) {
    const raw = ps.map((p) => p * DOTS), out = raw.map(Math.floor);
    let left = DOTS - out.reduce((a, b) => a + b, 0);
    raw.map((v, k) => ({ k, f: v - Math.floor(v) })).sort((a, b) => b.f - a.f).forEach(({ k }) => { if (left > 0) { out[k]++; left--; } });
    return out;
  }

  /* ---------------------------------------------------------------- the pour: dots leave in random order, trays fill together */
  function pour(ps, { fast = false } = {}) {
    if (!geo) return Promise.resolve();
    counts = allocate(ps);
    next = counts.map(() => 0);
    got = counts.map(() => 0);
    best = -1;
    const bag = [];
    counts.forEach((n, k) => { for (let s = 0; s < n; s++) bag.push(k); });
    for (let j = bag.length - 1; j > 0; j--) { const q = Math.floor(Math.random() * (j + 1)); [bag[j], bag[q]] = [bag[q], bag[j]]; }
    const now = performance.now(), emit = fast ? 520 : 1250;
    parts.forEach((p, j) => {
      p.lane = bag[j]; p.slot = -1;
      if (REDUCED) { p.slot = next[p.lane]++; const s = slotXY(p.lane, p.slot); Object.assign(p, { x: s.x, y: s.y, st: 3, pop: -1e9 }); return; }
      hopperXY(p);
      p.st = 0; p.vy = 0;
      p.rel = now + 140 + (j / DOTS) * emit + Math.random() * 30;
    });
    if (REDUCED) { counts.forEach((n, k) => onCount?.(k, n, true)); draw(); return Promise.resolve(); }
    counts.forEach((_, k) => onCount?.(k, 0, false));
    return new Promise((res) => { settleCb = res; run(); });
  }

  /* ---------------------------------------------------------------- reflow: only the dots that must change tray move */
  function shift(ps) {
    if (!geo) return Promise.resolve();
    if (!counts.length || parts.some((p) => p.st !== 3)) return pour(ps, { fast: true });
    const want = allocate(ps);
    if (want.length !== counts.length) return pour(ps, { fast: true });
    const pool = [], need = [];
    for (let k = want.length - 1; k >= 0; k--) {
      if (want[k] < counts[k]) parts.filter((p) => p.lane === k && p.slot >= want[k]).sort((a, b) => b.slot - a.slot).forEach((p) => pool.push(p));
    }
    for (let k = 0; k < want.length; k++) for (let s = counts[k]; s < want[k]; s++) need.push([k, s]);
    const now = performance.now();
    need.forEach(([k, s], j) => {
      const p = pool[j];
      if (!p) return;
      const to = slotXY(k, s);
      p.lane = k; p.slot = s;
      if (REDUCED) { p.x = p.tx = to.x; p.y = p.ty = to.y; p.st = 3; return; }
      const side = geo.chute + (geo.lanes[0].dir < 0 ? 22 : -22);
      Object.assign(p, { st: 4, t0: now + j * 5, dur: 480 + Math.min(320, Math.abs(to.y - p.y) * 0.7), fx: p.x, fy: p.y, tx: to.x, ty: to.y, cx: side, cy: (p.y + to.y) / 2 });
    });
    counts = want;
    counts.forEach((n, k) => onCount?.(k, n, true));
    run();
    return Promise.resolve();
  }

  /* ---------------------------------------------------------------- frame loop, only while something moves */
  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
  function step(now) {
    raf = 0;
    if (!alive || !geo) return;
    const dt = Math.min(0.034, (now - last) / 1000);
    last = now;
    let moving = false;
    for (const p of parts) {
      if (p.st === 0) {
        if (!p.rel) continue;
        moving = true;
        if (now < p.rel) continue;
        p.st = 1; p.vy = 40;
      }
      if (p.st === 1) {
        moving = true;
        const L = geo.lanes[p.lane];
        p.vy = Math.min(1000, p.vy + 2700 * dt);
        p.y += p.vy * dt;
        p.x += (geo.chute + Math.sin(now / 85 + p.ph) * 1.8 - p.x) * Math.min(1, dt * 16);
        if (p.y >= L.cy) {
          p.slot = next[p.lane]++;
          const to = slotXY(p.lane, p.slot);
          Object.assign(p, { st: 2, t0: now, dur: 220 + Math.abs(to.x - p.x) * 1.05, fx: p.x, fy: L.cy, y: L.cy, tx: to.x, ty: to.y, cx: p.x + (to.x - p.x) * 0.3, cy: L.cy - 9 });
        }
        continue;
      }
      if (p.st === 2 || p.st === 4) {
        moving = true;
        if (now < p.t0) continue;
        const k = Math.min(1, (now - p.t0) / p.dur), e = 1 - Math.pow(1 - k, 3), a = 1 - e;
        p.x = a * a * p.fx + 2 * a * e * p.cx + e * e * p.tx;
        p.y = a * a * p.fy + 2 * a * e * p.cy + e * e * p.ty;
        if (k >= 1) {
          if (p.st === 2) { got[p.lane]++; onCount?.(p.lane, got[p.lane], false); }
          p.st = 3; p.pop = now;
        }
        continue;
      }
      if (now - p.pop < 240) moving = true;
    }
    if (sparks.length) {
      sparks = sparks.filter((q) => now - q.t0 < q.life);
      for (const q of sparks) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.93; q.vy = q.vy * 0.93 + 30 * dt; }
      if (sparks.length) moving = true;
    }
    draw(now);
    if (moving) raf = requestAnimationFrame(step);
    else if (settleCb) { const cb = settleCb; settleCb = null; cb(); }
  }

  /* ---------------------------------------------------------------- drawing */
  function draw(now = performance.now()) {
    if (!geo) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const h = geo.hop, r = geo.rad, lastL = geo.lanes[geo.lanes.length - 1], noneLane = geo.lanes.length - 1;
    // chute and funnel
    ctx.strokeStyle = "rgba(243,240,231,.10)"; ctx.lineWidth = 14; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(geo.chute, h.top + h.h + 4); ctx.lineTo(geo.chute, lastL.cy); ctx.stroke();
    ctx.strokeStyle = "rgba(243,240,231,.6)"; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(h.cx - h.w / 2, h.top); ctx.lineTo(h.cx - 7, h.top + h.h); ctx.lineTo(h.cx - 7, h.top + h.h + 7);
    ctx.moveTo(h.cx + h.w / 2, h.top); ctx.lineTo(h.cx + 7, h.top + h.h); ctx.lineTo(h.cx + 7, h.top + h.h + 7);
    ctx.stroke();
    for (const p of parts) {
      let rad = r, col;
      if (p.st === 3) {
        const k = Math.min(1, (now - p.pop) / 240);
        rad = r * (1 + 0.8 * (1 - k));
        col = p.lane === noneLane ? "#9DB1A6" : p.lane === best ? "#FFE4A3" : "#D6B877";
      } else if (p.st === 0) col = "rgba(236,206,128,.9)";
      else {
        col = "#FFEBB8";
        ctx.fillStyle = "rgba(255,226,150,.2)";
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.8, 0, 6.2832); ctx.fill();
      }
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 6.2832); ctx.fill();
    }
    for (const q of sparks) {
      const a = Math.max(0, 1 - (now - q.t0) / q.life), s = q.r * (0.6 + a * 0.8);
      ctx.fillStyle = `rgba(255,231,168,${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y - s * 2); ctx.quadraticCurveTo(q.x, q.y, q.x + s * 2, q.y); ctx.quadraticCurveTo(q.x, q.y, q.x, q.y + s * 2);
      ctx.quadraticCurveTo(q.x, q.y, q.x - s * 2, q.y); ctx.quadraticCurveTo(q.x, q.y, q.x, q.y - s * 2);
      ctx.fill();
    }
  }

  const ro = new ResizeObserver(() => { if (alive) layout(); });
  ro.observe(root);
  layout();
  return {
    layout,
    pour,
    shift,
    poured: () => counts.length > 0 && parts.every((p) => p.st === 3),
    highlight(k) { best = k; draw(); },
    // a small burst of sparks from the tip of a tray (the winning one, after the pour)
    burst(k) {
      if (REDUCED || !geo || k < 0 || !counts[k]) return;
      const tip = slotXY(k, counts[k] - 1), y = geo.lanes[k].cy, now = performance.now();
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * 6.2832 + Math.random() * 0.35, v = 50 + Math.random() * 90;
        sparks.push({ x: tip.x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: now + Math.random() * 60, life: 620 + Math.random() * 380, r: 1.4 + Math.random() * 2 });
      }
      run();
    },
    reset() { counts = []; best = -1; settleCb = null; parts.forEach((p) => { p.st = 0; p.rel = 0; p.lane = -1; p.slot = -1; if (geo) hopperXY(p); }); draw(); },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); },
  };
}
