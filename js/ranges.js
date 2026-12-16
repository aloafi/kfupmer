// "Your score against every cutoff": one axis, one row per major (forecast range + most likely cutoff),
// and a single line for the student's score. Axis runs right-to-left like the rest of the site (low on the right).
import { S } from "./state.js";
import { $, $$, esc, f2, pctChip, chanceSorted, dcode, CLS, REDUCED, flip } from "./ui.js";
import { classify } from "./stats.js";

const WINDOW = 12;

export function rangeChart(el, { onToggle } = {}) {
  const D = S.D, ms = D.majors;
  const lo = Math.floor((Math.min(...ms.map((m) => m.lower)) - 0.4) * 2) / 2;
  const hi = Math.ceil((Math.max(...ms.map((m) => m.upper)) + 0.4) * 2) / 2;
  const P = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
  const ticks = [];
  for (let v = Math.ceil(lo); v <= Math.floor(hi); v++) ticks.push(v);
  let s = null, all = false, drawn = false;

  el.innerHTML = `
    <div class="rc-legend" aria-hidden="true">
      <span><i class="lg-band"></i>النطاق المتوقع</span><span><i class="lg-dot"></i>الحد الأرجح</span><span class="lg-you-w"><i class="lg-you"></i>موزونتك</span>
    </div>
    <div class="rc-axis" aria-hidden="true"><span class="rc-sp"></span><span class="rc-ticks">${ticks.map((v) => `<i style="right:${(P(v) * 100).toFixed(2)}%">${v}</i>`).join("")}</span><span class="rc-sp2"></span></div>
    <div class="rc-body">
      <div class="rc-grid" aria-hidden="true"><span class="rc-sp"></span><span class="rc-gl">${ticks.map((v) => `<i style="right:${(P(v) * 100).toFixed(2)}%"></i>`).join("")}</span><span class="rc-sp2"></span></div>
      ${ms.map((m, i) => `<a class="rr" href="#/m/${encodeURIComponent(m.code)}" data-i="${i}" style="--lo:${P(m.lower).toFixed(4)};--c:${P(m.central).toFixed(4)};--hi:${P(m.upper).toFixed(4)};--dl:${(i * 0.025).toFixed(3)}s">
          <span class="rr-l"><b>${esc(dcode(m))}</b><span>${esc(m.short)}</span></span>
          <span class="rr-t"><i class="rr-band"></i><i class="rr-dot"></i></span>
          <span class="rr-p num"></span>
        </a>`).join("")}
      <div class="rc-you" aria-hidden="true"><span class="rc-you-l num"></span></div>
    </div>
    <div class="rc-tip" role="tooltip" hidden></div>`;
  const body = $(".rc-body", el), you = $(".rc-you", el), youL = $(".rc-you-l", el), tip = $(".rc-tip", el);
  const rows = $$(".rr", el);

  const windowSet = () => {
    if (all) return null;
    if (s == null) return new Set(rows.slice(0, WINDOW).map((r) => +r.dataset.i));
    let k = 0, best = Infinity;
    ms.forEach((m, i) => { const d = Math.abs(m.central - s); if (d < best) { best = d; k = i; } });
    const start = Math.max(0, Math.min(ms.length - WINDOW, k - Math.floor(WINDOW / 2)));
    return new Set(Array.from({ length: WINDOW }, (_, j) => start + j));
  };
  const applyWindow = (animate) => {
    const set = windowSet();
    const mutate = () => rows.forEach((r) => { r.hidden = set ? !set.has(+r.dataset.i) : false; });
    if (animate && drawn) flip(body, mutate, 420); else mutate();
  };
  const paint = () => {
    el.classList.toggle("has-you", s != null);
    rows.forEach((r) => {
      const i = +r.dataset.i, m = ms[i], p = $(".rr-p", r);
      r.classList.remove("cls-above", "cls-within", "cls-below");
      if (s == null) {
        p.textContent = f2(m.central);
        r.setAttribute("aria-label", `${m.name}: الحد المتوقع ${f2(m.central)}، النطاق ${f2(m.lower)} إلى ${f2(m.upper)}`);
        return;
      }
      const cls = classify(m, s), c = S.home ? chanceSorted(S.home.cols[i], s) : null;
      r.classList.add("cls-" + cls);
      p.textContent = c == null ? "…" : pctChip(c);
      r.setAttribute("aria-label", `${m.name}: الحد المتوقع ${f2(m.central)}، النطاق ${f2(m.lower)} إلى ${f2(m.upper)}، فرصتك ${c == null ? "تنحسب" : pctChip(c)}، ${CLS[cls].t}`);
    });
    if (s != null) {
      const x = P(s), out = s < lo ? "low" : s > hi ? "high" : "";
      you.style.setProperty("--s", x.toFixed(4));
      you.dataset.out = out;
      youL.textContent = (out === "low" ? "← " : "") + s.toFixed(2) + (out === "high" ? " →" : "");
    }
  };
  // hover details for mouse users; touch goes straight to the major page
  el.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = e.target.closest(".rr");
    if (!r) { tip.hidden = true; return; }
    const i = +r.dataset.i, m = ms[i], c = s != null && S.home ? chanceSorted(S.home.cols[i], s) : null;
    tip.innerHTML = `<b>${esc(m.name)}</b><span>الحد الأرجح <b class="num">${f2(m.central)}</b></span><span>النطاق <span class="num">${f2(m.lower)}–${f2(m.upper)}</span></span>${s != null ? `<span>فرصتك <b class="num">${c == null ? "…" : pctChip(c)}</b> · ${CLS[classify(m, s)].t}</span>` : ""}`;
    tip.hidden = false;
    const box = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = e.clientX - box.left - tw / 2, y = e.clientY - box.top - th - 14;
    x = Math.max(4, Math.min(box.width - tw - 4, x));
    if (y < 0) y = e.clientY - box.top + 18;
    tip.style.transform = `translate(${x}px, ${y}px)`;
  });
  el.addEventListener("pointerleave", () => { tip.hidden = true; });

  return {
    update(score, { animate = true, keepWindow = false } = {}) {
      const moved = s !== score;
      s = score;
      paint();
      if (moved && !keepWindow) applyWindow(animate);
    },
    toggleAll() { all = !all; applyWindow(true); onToggle?.(all); return all; },
    reveal() {
      if (drawn) return;
      drawn = true;
      if (REDUCED) { el.classList.add("shown-now", "settled"); return; }
      el.classList.add("shown");
      setTimeout(() => el.classList.add("settled"), 1900);
    },
    get all() { return all; },
  };
}
