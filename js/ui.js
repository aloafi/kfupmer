// UI helpers shared by every page: formatting, icons, headings, motion.
import { GLYPHS } from "./glyphs.js";

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const f2 = (v) => Number(v).toFixed(2);
export const ceil4 = (v) => (Math.ceil(v * 4 - 1e-9) / 4).toFixed(2);
export const fmtInt = (v) => Math.round(v).toLocaleString("en-US");
export const pctTxt = (p) => (p >= 0.995 ? "99+" : p < 0.005 ? "0" : Math.round(p * 100).toString());
export const pctChip = (p) => (p >= 0.995 ? ">99%" : p < 0.005 ? "<1%" : Math.round(p * 100) + "%");
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
export const dcode = (m) => (m.code === "BIOE Pre-Med" ? "Pre-Med" : m.code);
export const DISC = "موقع مستقل وغير رسمي، ولا يمثل جامعة الملك فهد للبترول والمعادن. الأرقام توقعات من استبيانات طلابية، مو ضمان قبول.";
// how a score compares with a major's forecast range, in plain words
export const CLS = {
  above: { t: "فرصتك قوية", s: "قوية", d: "موزونتك فوق نطاق الحد", c: "above" },
  within: { t: "على الحد", s: "على الحد", d: "موزونتك داخل نطاق الحد", c: "within" },
  below: { t: "صعبة", s: "صعبة", d: "موزونتك تحت نطاق الحد", c: "below" },
};

// headings are Thmanyah outlines; with draw=true they sketch themselves in from right to left
export function gl(key, cls = "", label = "", draw = true) {
  const g = GLYPHS[key];
  if (!g) return `<span class="${cls}">${esc(label)}</span>`;
  return `<span class="gl${draw ? " draw" : ""} ${cls}" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 ${g.w} ${g.h}" aria-hidden="true">` +
    `<path class="gp" pathLength="1" d="${g.d}" fill="currentColor"/></svg></span>`;
}

export const STAR = `<svg class="star-ic" viewBox="0 0 40 40" aria-hidden="true"><polygon points="20,3 24.6,14.3 36.8,14.7 27.2,22.3 30.6,34 20,27.2 9.4,34 12.8,22.3 3.2,14.7 15.4,14.3" fill="#D5B779" stroke="#293B36" stroke-width="3" stroke-linejoin="round"/></svg>`;
const sv = (body, vb = "0 0 24 24") => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
export const ICON = {
  lock: sv(`<rect x="4.5" y="10" width="15" height="11.5" rx="3" fill="#D5B779" stroke="#293B36" stroke-width="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="#293B36" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15.5" r="1.6" fill="#123C32"/>`),
  target: sv(`<circle cx="12" cy="12" r="10" fill="#D5B779" stroke="#293B36" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="#F3F0E7" stroke="#293B36" stroke-width="2"/><circle cx="12" cy="12" r="2" fill="#123C32"/>`),
  trend: sv(`<rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#C9D6CE" stroke="#293B36" stroke-width="2"/><path d="M5 16l4.5-4.5 3 3L19 8" fill="none" stroke="#123C32" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  gear: sv(`<circle cx="12" cy="12" r="10" fill="#7D9B8B" stroke="#293B36" stroke-width="2"/><path d="M12 6v3M12 15v3M6 12h3M15 12h3" stroke="#F3F0E7" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2.6" fill="#F3F0E7" stroke="#293B36" stroke-width="1.6"/>`),
  shield: sv(`<path d="M12 2l8 3v6c0 6-8 11-8 11S4 17 4 11V5z" fill="#123C32" stroke="#293B36" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="#D5B779" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  warn: sv(`<path d="M12 2.5L22 20.5H2z" fill="#EFE2C2" stroke="#293B36" stroke-width="2" stroke-linejoin="round"/><path d="M12 9v5" stroke="#293B36" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17" r="1.4" fill="#293B36"/>`),
  dice: sv(`<rect x="2" y="2" width="20" height="20" rx="5" fill="#F3F0E7" stroke="#293B36" stroke-width="2"/><circle cx="7.5" cy="7.5" r="1.7" fill="#123C32"/><circle cx="16.5" cy="16.5" r="1.7" fill="#123C32"/><circle cx="12" cy="12" r="1.7" fill="#D5B779"/><circle cx="16.5" cy="7.5" r="1.7" fill="#123C32"/><circle cx="7.5" cy="16.5" r="1.7" fill="#123C32"/>`),
  starO: sv(`<path d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.3 6.4L12 16.9 6.4 20.1l1.3-6.4L2.9 9.4l6.4-.7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`),
  starF: sv(`<path d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.3 6.4L12 16.9 6.4 20.1l1.3-6.4L2.9 9.4l6.4-.7z" fill="#D5B779" stroke="#293B36" stroke-width="2" stroke-linejoin="round"/>`),
  share: sv(`<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`),
  home: sv(`<path d="M3.5 11L12 4l8.5 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 9.5V20h4.5v-5.5h3V20H18V9.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`),
  grid: sv(`<rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2.1"/><rect x="13.5" y="3.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2.1"/><rect x="3.5" y="13.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2.1"/><rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2.1"/>`),
  list: sv(`<path d="M12 3.6l2.3 4.9 5.3.6-4 3.6 1.1 5.3L12 15.3 7.3 18l1.1-5.3-4-3.6 5.3-.6z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/>`),
  bars: sv(`<path d="M3.5 20.5h17" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><rect x="5" y="12" width="3.8" height="8.5" rx="1.3" fill="none" stroke="currentColor" stroke-width="2.1"/><rect x="10.1" y="7.5" width="3.8" height="13" rx="1.3" fill="none" stroke="currentColor" stroke-width="2.1"/><rect x="15.2" y="3.5" width="3.8" height="17" rx="1.3" fill="none" stroke="currentColor" stroke-width="2.1"/>`),
  info: sv(`<circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M12 11v6" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.4" fill="currentColor"/>`),
  search: sv(`<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15.5 15.5L20 20" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`),
  edit: sv(`<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`),
  up: sv(`<path d="M6 14l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  down: sv(`<path d="M6 10l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  x: sv(`<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`),
  next: sv(`<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  prev: sv(`<path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  print: sv(`<path d="M7 9V3.5h10V9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><rect x="3.5" y="9" width="17" height="8" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="7" y="14" width="10" height="6.5" fill="#FFFDF8" stroke="currentColor" stroke-width="2"/>`),
  cap: sv(`<path d="M6 24L32 12l26 12-26 12z" fill="#123C32" stroke="#293B36" stroke-width="3" stroke-linejoin="round"/><path d="M16 29v11c0 4 7 8 16 8s16-4 16-8V29l-16 7z" fill="#7D9B8B" stroke="#293B36" stroke-width="3" stroke-linejoin="round"/><path d="M52 26v14" stroke="#293B36" stroke-width="3" stroke-linecap="round"/><circle cx="52" cy="43" r="3.5" fill="#D5B779" stroke="#293B36" stroke-width="2.5"/>`, "0 0 64 64"),
  chart: sv(`<rect x="6" y="8" width="52" height="46" rx="10" fill="#F3F0E7" stroke="#293B36" stroke-width="3"/><rect x="14" y="34" width="8" height="12" rx="2" fill="#7D9B8B" stroke="#293B36" stroke-width="2.5"/><rect x="28" y="26" width="8" height="20" rx="2" fill="#D5B779" stroke="#293B36" stroke-width="2.5"/><rect x="42" y="16" width="8" height="30" rx="2" fill="#123C32" stroke="#293B36" stroke-width="2.5"/>`, "0 0 64 64"),
};

export function colorFor(p) {
  const stops = [[0, [239, 232, 216]], [0.25, [201, 214, 206]], [0.5, [125, 155, 139]], [0.75, [46, 90, 76]], [1, [18, 60, 50]]];
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i], t = (p - a) / (b - a);
      return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * t)).join(",")})`;
    }
  }
  return "rgb(18,60,50)";
}
// share of simulated cutoffs at or below x (sorted input)
export function chanceSorted(sorted, x) {
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= x) lo = m + 1; else hi = m; }
  return lo / sorted.length;
}

/* ------------------------------------------------------------------ motion */
let io = null;
export function observe(root = document, instant = false) {
  // while the loading screen is up, wait: the page's entrance plays as the tower opens onto it
  const boot = window.__boot;
  if (boot && boot.active && !boot.out) { boot.after(() => observe(root, instant)); return; }
  const els = $$(".reveal:not(.in)", root);
  if (instant || REDUCED || !("IntersectionObserver" in window)) { els.forEach((e) => revealNow(e, instant)); return; }
  if (!io) io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { io.unobserve(en.target); if (!en.target.classList.contains("in")) revealNow(en.target); }
  }), { threshold: 0.1, rootMargin: "0px 0px -4% 0px" });
  els.forEach((e) => io.observe(e));
}
// when a page opens, what is already on screen shows finished (the page transition is its only entrance);
// cards further down still rise in as you scroll to them
export function revealInView(root = document) {
  $$(".reveal:not(.in)", root).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) {
      io?.unobserve(el);
      revealNow(el, true);
      // jump every entrance effect inside (heading ink, card rise, chart draw…) to its end, so nothing replays
      el.getAnimations({ subtree: true }).forEach((a) => {
        try { if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); } catch { /* leave it */ }
      });
    }
  });
}
function revealNow(el, instant) {
  if (instant) el.classList.add("now");
  el.classList.add("in");
  el.querySelectorAll("[data-count]").forEach((n) => countUp(n, instant));
  el.dispatchEvent(new CustomEvent("revealed"));
}
export function countUp(el, instant) {
  const to = +el.dataset.count, dec = +(el.dataset.dec || 0), pre = el.dataset.pre || "", suf = el.dataset.suf || "";
  if (REDUCED || instant) { el.textContent = pre + to.toFixed(dec) + suf; return; }
  tween(0, to, 1500, (v) => { el.textContent = pre + v.toFixed(dec) + suf; });
}
// generic tween; returns a cancel function
export function tween(from, to, dur, onUpdate) {
  if (REDUCED || dur <= 0) { onUpdate(to); return () => {}; }
  const t0 = performance.now();
  let raf = 0;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    onUpdate(from + (to - from) * easeOut(k));
    if (k < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return () => cancelAnimationFrame(raf);
}
// animate a number held in an element from whatever it shows now to a new value
export function setNum(el, to, dec = 0, dur = 700, fmt) {
  if (!el) return;
  const from = parseFloat(el.dataset.v ?? "NaN");
  el.dataset.v = to;
  const show = (v) => { el.textContent = fmt ? fmt(v) : v.toFixed(dec); };
  el._cancel?.();
  if (isNaN(from)) { show(to); return; }
  el._cancel = tween(from, to, dur, show);
}
// FLIP: animate children of a container to their new places after `mutate` reorders/filters them
export function flip(container, mutate, dur = 520) {
  if (REDUCED || !container) { mutate(); return; }
  const kids = [...container.children];
  const first = new Map(kids.map((el) => [el, el.hidden ? null : el.getBoundingClientRect()]));
  mutate();
  for (const el of container.children) {
    if (el.hidden) continue;
    const f = first.get(el), l = el.getBoundingClientRect();
    if (!f) { el.animate([{ opacity: 0, transform: "scale(.92)" }, { opacity: 1, transform: "none" }], { duration: dur, easing: "cubic-bezier(.22,1,.36,1)" }); continue; }
    const dx = f.left - l.left, dy = f.top - l.top;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: dur, easing: "cubic-bezier(.22,1,.36,1)" });
  }
}

let toastT = 0;
export function toast(msg) {
  let t = $("#toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.innerHTML = msg;
  t.classList.remove("on"); void t.offsetWidth; t.classList.add("on");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("on"), 2300);
}
export async function shareLink(title, url) {
  try {
    if (navigator.share) { await navigator.share({ title, url }); return; }
  } catch (e) { if (e?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(url); toast("تم نسخ الرابط ✓"); }
  catch { prompt("انسخ الرابط:", url); }
}

// <details> that open and close smoothly instead of jumping
export function smoothDetails(root = document) {
  root.querySelectorAll("details:not([data-sm])").forEach((d) => {
    d.dataset.sm = "1";
    const sum = d.querySelector("summary");
    if (!sum || REDUCED) return;
    sum.addEventListener("click", (e) => {
      e.preventDefault();
      d._anim?.cancel();
      const cs = getComputedStyle(d);
      const closedH = sum.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
      const start = d.offsetHeight;
      d.style.overflow = "hidden";
      let anim;
      if (!d.open) {
        d.open = true;
        const end = d.offsetHeight;
        anim = d.animate({ height: [start + "px", end + "px"] }, { duration: 360, easing: "cubic-bezier(.22,1,.36,1)" });
      } else {
        d.classList.add("closing");
        anim = d.animate({ height: [start + "px", closedH + "px"] }, { duration: 280, easing: "cubic-bezier(.4,0,.6,1)" });
        anim.onfinish = () => { d.open = false; d.classList.remove("closing"); d.style.overflow = ""; };
      }
      d._anim = anim;
      anim.addEventListener("finish", () => { if (d.open && !d.classList.contains("closing")) d.style.overflow = ""; }, { once: true });
      anim.oncancel = () => { d.classList.remove("closing"); d.style.overflow = ""; };
    });
  });
}

export function footer() {
  return `${countdownHTML()}<footer class="foot"><div class="disc">${DISC}</div>
    <p class="small priv-line">${ICON.lock}<span>درجاتك ورغباتك في جهازك</span><a href="#" data-policy>سياسة الاستخدام</a><span class="dotsep">·</span><span>تحديث ديسمبر 2026</span></p></footer>`;
}

/* ------------------------------------------------------------------ countdown to the primary-track application window */
// registration (apply.kfupm.edu.sa): opens 10 Jan 2027, closes 24 Jan 2027 — Riyadh time
const CD_OPEN = Date.parse("2027-01-10T00:00:00+03:00"), CD_CLOSE = Date.parse("2027-01-25T00:00:00+03:00");
const CD_UNITS = [["d", "يوم"], ["h", "ساعة"], ["m", "دقيقة"], ["s", "ثانية"]];
function cdState(now = Date.now()) {
  if (now < CD_OPEN) return { ph: "pre", left: CD_OPEN - now, t: "باقي على فتح التقديم", d: "المسار الأساسي · يفتح 10 يناير" };
  if (now < CD_CLOSE) return { ph: "open", left: CD_CLOSE - now, t: "التقديم مفتوح · باقي على الإغلاق", d: "المسار الأساسي · يقفل 24 يناير" };
  return { ph: "done", left: 0, t: "انتهى التقديم على المسار الأساسي", d: "" };
}
function cdParts(ms) {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60 };
}
const flapHTML = (ch) => `<span class="fd" data-v="${ch}"><span class="fd-t"><b>${ch}</b></span><span class="fd-b"><b>${ch}</b></span><span class="fd-ft"><b>${ch}</b></span><span class="fd-fb"><b>${ch}</b></span></span>`;
export function countdownHTML() {
  const st = cdState(), p = cdParts(st.left);
  return `<section class="cd ph-${st.ph}" aria-label="${st.t}">
    <div class="cd-h"><i class="cd-dot" aria-hidden="true"></i><b class="cd-t">${st.t}</b><span class="cd-d">${st.d}</span></div>
    ${st.ph === "done" ? "" : `<div class="cd-units" dir="rtl">${CD_UNITS.map(([u, l]) => `<div class="cd-u" data-u="${u}"><div class="cd-fl" dir="ltr">${String(p[u]).padStart(2, "0").split("").map(flapHTML).join("")}</div><span>${l}</span></div>`).join("")}</div>`}
  </section>`;
}
// one shared clock for every countdown on the page; digits flip only when they change
export function startCountdown() {
  const tick = () => {
    const els = document.querySelectorAll(".cd");
    if (!els.length) return;
    const st = cdState(), p = cdParts(st.left);
    els.forEach((el) => {
      if (!el.classList.contains("ph-" + st.ph)) { el.outerHTML = countdownHTML(); return; }
      CD_UNITS.forEach(([u]) => {
        const digits = String(p[u]).padStart(2, "0").split(""), box = el.querySelector(`.cd-u[data-u="${u}"] .cd-fl`);
        if (!box) return;
        while (box.children.length < digits.length) box.insertAdjacentHTML("afterbegin", flapHTML("0"));
        [...box.children].forEach((fd, k) => setFlap(fd, digits[k]));
      });
    });
  };
  const align = () => setTimeout(() => { tick(); setInterval(tick, 1000); }, 1000 - (Date.now() % 1000) + 20);
  align();
}
function setFlap(fd, v) {
  const old = fd.dataset.v;
  if (old === v || v == null) return;
  fd.dataset.v = v;
  const [t, b, ft, fb] = fd.children;
  if (REDUCED || document.hidden) { [t, b, ft, fb].forEach((e) => (e.firstChild.textContent = v)); return; }
  t.firstChild.textContent = v; ft.firstChild.textContent = old; fb.firstChild.textContent = v; b.firstChild.textContent = old;
  fd.classList.remove("flip"); void fd.offsetWidth; fd.classList.add("flip");
  clearTimeout(fd._t);
  fd._t = setTimeout(() => { b.firstChild.textContent = v; ft.firstChild.textContent = v; fd.classList.remove("flip"); }, 620);
}
