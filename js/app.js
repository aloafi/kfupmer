import { S, bus, setRole, clearScope } from "./state.js";
import { $, $$, gl, ICON, REDUCED, observe, revealInView, smoothDetails, toast, startCountdown } from "./ui.js";
import { initSim, ensureHome } from "./sim.js";
import { openScoreSheet } from "./score.js";
import { renderHome, onHomeResize } from "./pages/home.js";
import { renderMajors, nameBadge, onMajorsResize } from "./pages/majors.js";
import { renderMajor, drawYears } from "./pages/major.js";
import { renderList } from "./pages/list.js";
import { renderMethod } from "./pages/method.js";
import { renderYears } from "./pages/years.js";
import { enhanceSegs, topFx, tabsFx } from "./fx.js";
import { logVisit } from "./net.js";
import { showPolicy, policyAccepted } from "./policy.js";

const app = $("#app"), top = $("#top"), tabs = $("#tabs");
let topUpd = () => {};
S.heroSvg = fetch("/assets/campus.svg").then((r) => (r.ok ? r.text() : "")).catch(() => "");
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

/* ------------------------------------------------------------------ shell */
function renderTop() {
  top.innerHTML = `
    <a class="brand" href="#/" aria-label="KFUPMer الرئيسية"><img class="brand-logo" src="/assets/logo.png" alt="" width="126" height="40"></a>
    <nav class="dnav" aria-label="الأقسام">
      <a href="#/" data-t="home">الرئيسية</a>
      <a href="#/majors" data-t="majors">التخصصات</a>
      <a href="#/years" data-t="years">حدود الدفعات</a>
      <a href="#/list" data-t="list">محاكي الرغبات <b class="badge" data-badge></b></a>
      <a href="#/method" data-t="method">كيف حسبنا؟</a>
    </nav>
    <button type="button" class="chip schip" id="sChip" aria-haspopup="dialog"></button>
    <button type="button" class="chip gold role" id="roleBtn" aria-label="غيّر نوع العرض"></button>`;
  $("#sChip").onclick = () => openScoreSheet();
  $("#roleBtn").onclick = () => askRole();
  updateChips();
}
function renderTabs() {
  tabs.innerHTML = `
    <a href="#/" data-t="home">${ICON.home}<span>الرئيسية</span></a>
    <a href="#/majors" data-t="majors">${ICON.grid}<span>التخصصات</span></a>
    <a href="#/years" data-t="years">${ICON.bars}<span>الحدود</span></a>
    <a href="#/list" data-t="list">${ICON.list}<span>الرغبات</span><b class="badge" data-badge></b></a>
    <a href="#/method" data-t="method">${ICON.info}<span>كيف حسبنا</span></a>
    <i class="pill" aria-hidden="true"><i class="lens-glint"></i></i>`;
}
let lastScore;
function updateChips() {
  const sc = $("#sChip");
  if (sc) {
    if (lastScore !== undefined && lastScore !== S.score && !REDUCED) { sc.classList.remove("flash"); void sc.offsetWidth; sc.classList.add("flash"); }
    lastScore = S.score;
    sc.innerHTML = S.score == null ? `${ICON.edit}<span>أدخل موزونتك</span>` : `<span class="sc-l">موزونتك</span><span class="num">${S.score.toFixed(2)}</span>${ICON.edit}`;
    sc.classList.toggle("empty", S.score == null);
    sc.setAttribute("aria-label", S.score == null ? "أدخل موزونتك" : `موزونتك ${S.score.toFixed(2)}، اضغط للتعديل`);
  }
  const rb = $("#roleBtn");
  if (rb) rb.textContent = S.role === "exec" ? "تنفيذي" : "طالب";
  $$("[data-badge]").forEach((b) => {
    const v = String(S.list.length || "");
    if (b.textContent !== v && b.textContent !== "" && v !== "" && !REDUCED) { b.classList.remove("bpop"); void b.offsetWidth; b.classList.add("bpop"); }
    b.textContent = v; b.hidden = !S.list.length;
  });
}
let pillAt = null;
function setActive(t, instant = false) {
  if (t === "major") t = "majors";
  $$("[data-t]").forEach((a) => { const on = a.dataset.t === t; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const on = tabs.querySelector(".on"), pill = tabs.querySelector(".pill");
  if (!on || !pill) return;
  // the drag lens (fx.js) may already have carried the bubble here: start from where it really is
  const x = on.offsetLeft, w = on.offsetWidth, from = pill._at || pillAt;
  pill._at = null;
  if (pill._owned) { pillAt = { x, w }; return; } // the finger-driven lens (fx.js) is settling it right now
  pill.style.width = w + "px"; pill.style.transform = `translateX(${x}px)`; pill.style.opacity = 1;
  pillAt = { x, w };
  if (instant || REDUCED || !from || (from.x === x && from.w === w) || !pill.animate) return;
  const dx = x - from.x, wm = Math.max(w, from.w) + Math.abs(dx) * 0.45, cm = from.x + from.w / 2 + dx * 0.55;
  pill.animate([
    { transform: `translateX(${from.x}px) scaleY(1)`, width: `${from.w}px`, easing: "cubic-bezier(.45,0,.55,1)" },
    { transform: `translateX(${cm - wm / 2}px) scaleY(.88)`, width: `${wm}px`, offset: 0.42, easing: "cubic-bezier(.2,1.4,.4,1)" },
    { transform: `translateX(${x}px) scaleY(1)`, width: `${w}px` },
  ], { duration: 660 });
}

// student or executive view; switching only changes how the same numbers are explained
function askRole() {
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="نوع العرض">
      ${gl("who", "in", "مين أنت؟")}
      <p class="small" style="margin:0">نفس الأرقام، بس نرتّبها ونشرحها بالطريقة اللي تناسبك.</p>
      <div class="who">
        <button data-r="student" class="${S.role !== "exec" ? "on" : ""}">${ICON.cap}طالب<span>وين موزونتي وفرصتي</span></button>
        <button data-r="exec" class="${S.role === "exec" ? "on" : ""}">${ICON.chart}تنفيذي<span>الصورة الكاملة والمخاطر</span></button>
      </div></div>`;
  document.body.appendChild(m);
  const choose = (r) => {
    document.removeEventListener("keydown", onKey);
    const changed = r !== S.role;
    setRole(r); updateChips();
    m.style.transition = "opacity .3s ease"; m.style.opacity = "0";
    setTimeout(() => { m.remove(); if (changed) { route(true); toast(r === "exec" ? "صار العرض تنفيذي" : "صار العرض للطالب"); } }, REDUCED ? 0 : 300);
  };
  const onKey = (e) => { if (e.key === "Escape") choose(S.role); };
  document.addEventListener("keydown", onKey);
  m.addEventListener("click", (e) => { if (e.target === m) choose(S.role); });
  m.querySelectorAll("button").forEach((b) => b.onclick = () => choose(b.dataset.r));
  setTimeout(() => m.querySelector("button.on")?.focus(), 300);
}

/* ------------------------------------------------------------------ router */
let current = null;
const TITLES = { home: "KFUPMer — حدود القبول 2027", majors: "التخصصات — KFUPMer", list: "محاكي الرغبات والقبول — KFUPMer", years: "حدود الدفعات — KFUPMer", method: "كيف حسبنا؟ — KFUPMer" };
function route(sameView = false) {
  const h = decodeURIComponent(location.hash || "#/");
  const next = h.startsWith("#/m/") ? "major" : h.startsWith("#/majors") ? "majors" : h.startsWith("#/list") ? "list" : h.startsWith("#/years") ? "years" : h.startsWith("#/method") ? "method" : "home";
  const from = current;
  if (from && from !== "major") S.scrollMem[from] = window.scrollY;
  if (next === "major" && !sameView) S.from = from && from !== "major" ? from : S.from;
  const restore = (next === "home" || next === "majors") && from === "major" && S.scrollMem[next] > 0 && !sameView;
  const update = () => {
    clearScope();
    document.body.dataset.page = next; // set before drawing, so charts measure the page's own layout on a computer
    if (next === "major") renderMajor(app, h.slice(4).split("?")[0]);
    else if (next === "majors") renderMajors(app, h);
    else if (next === "list") renderList(app, h);
    else if (next === "years") renderYears(app);
    else if (next === "method") renderMethod(app, h);
    else renderHome(app);
    if (next === "majors" && from === "major" && S.lastMajor) nameBadge($(`.mjw[data-code="${CSS.escape(S.lastMajor)}"] .code`));
    current = next;
    setActive(next);
    observe(app, restore);
    smoothDetails(app);
    enhanceSegs(app);
    topUpd();
    window.scrollTo(0, restore ? S.scrollMem[next] : 0);
    if (from && !restore) revealInView(app); // no second entrance after the page transition: on-screen cards start finished
  };
  const vt = from && document.startViewTransition && !REDUCED;
  if (vt) document.startViewTransition(update);
  else { update(); if (!restore && !REDUCED) { app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter"); } }
  document.title = next === "major" ? `${S.D.majors.find((m) => m.code === h.slice(4).split("?")[0])?.name ?? "تخصص"} — KFUPMer` : TITLES[next];
}

/* ------------------------------------------------------------------ steady screen: no zoom, no text selection, no context menu or dev shortcuts */
const editable = (t) => t instanceof Element && !!t.closest("input, textarea, [contenteditable]");
document.addEventListener("contextmenu", (e) => { if (!editable(e.target)) e.preventDefault(); });
document.addEventListener("selectstart", (e) => { if (!editable(e.target)) e.preventDefault(); });
document.addEventListener("dragstart", (e) => { if (!editable(e.target)) e.preventDefault(); });
document.addEventListener("keydown", (e) => {
  const k = (e.key || "").toLowerCase(), mod = e.ctrlKey || e.metaKey;
  const dev = k === "f12" || (mod && e.shiftKey && ["i", "j", "c", "k"].includes(k)) || (mod && e.altKey && ["i", "j", "c", "u"].includes(k)) || (mod && !e.shiftKey && ["u", "s"].includes(k));
  const zoom = mod && ["+", "=", "-", "_", "0"].includes(k);
  if (dev || zoom) { e.preventDefault(); e.stopPropagation(); }
}, true);
["gesturestart", "gesturechange", "gestureend"].forEach((t) => document.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
document.addEventListener("touchmove", (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
document.addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });

/* ------------------------------------------------------------------ boot */
// the loading screen (inline in index.html) fills the tower as the data arrive and the shared run progresses
const boot = window.__boot;
// the main stylesheet arrives without blocking the first paint; make sure it is on even if the loader script could not run
{ const mcss = document.getElementById("mcss"); if (mcss && mcss.media !== "all") mcss.media = "all"; }
(async function start() {
  try {
    const r = await fetch("/data/data.json");
    if (!r.ok) throw new Error(r.status);
    S.D = await r.json();
  } catch {
    app.innerHTML = `<section class="card err-card"><h2>ما قدرنا نحمّل البيانات</h2><p>تأكد من الاتصال بالإنترنت وجرّب مرة ثانية.</p><button class="btn" type="button" id="retry">إعادة المحاولة</button></section>`;
    $("#retry").addEventListener("click", () => location.reload());
    boot?.done();
    return;
  }
  boot?.set(0.14);
  boot?.msg("نحسب الاحتمالات");
  initSim(S.D);
  // warm the shared simulation whatever the first page is; the tower follows its progress
  const warm = ensureHome((p) => boot?.set(0.2 + 0.8 * p));
  renderTop();
  renderTabs();
  topUpd = topFx($(".top"));
  tabsFx(tabs);
  updateChips();
  route();
  boot?.set(0.2);
  warm.then(() => boot?.done(), () => boot?.done());
  startCountdown();
  // offline copy, registered once the page is up so it never competes with the first load
  if ("serviceWorker" in navigator) warm.finally(() => setTimeout(() => navigator.serviceWorker.register("/sw.js").catch(() => {}), 1500));
  warm.finally(() => { try { logVisit(); } catch { /* best effort */ } setTimeout(() => { if (!policyAccepted()) showPolicy(); }, 500); });
  window.addEventListener("hashchange", () => route());
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-policy]"); if (a) { e.preventDefault(); showPolicy(true); } });
  bus.on("score", updateChips);
  bus.on("list", updateChips);
  // only react to width changes: phones fire resize when the address bar hides on scroll
  let rz = 0, lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rz);
    rz = setTimeout(() => { if (current === "home") onHomeResize(); if (current === "majors") onMajorsResize(); if (current === "major") drawYears(); setActive(current, true); }, 200);
  });
})();
