import { S, bus, setScore, setRole, clearScope } from "./state.js";
import { $, $$, esc, gl, ICON, REDUCED, observe, smoothDetails } from "./ui.js";
import { initSim, homeSim } from "./sim.js";
import { renderHome, nameBadge, onHomeResize } from "./pages/home.js";
import { renderMajor, drawYears } from "./pages/major.js";
import { renderList } from "./pages/list.js";
import { renderMethod } from "./pages/method.js";

const app = $("#app"), top = $("#top"), tabs = $("#tabs");
S.heroSvg = fetch("/assets/campus.svg").then((r) => (r.ok ? r.text() : "")).catch(() => "");
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

/* ------------------------------------------------------------------ shell */
function renderTop() {
  top.innerHTML = `
    <a class="brand" href="#/" aria-label="KFUPMer الرئيسية"><img src="/assets/emblem.svg" alt="" width="34" height="34">${gl("brand", "wm", "KFUPMer", false)}</a>
    <nav class="dnav" aria-label="الأقسام">
      <a href="#/" data-t="home">الرئيسية</a>
      <a href="#/list" data-t="list">محاكي الرغبات <b class="badge" data-badge></b></a>
      <a href="#/method" data-t="method">كيف حسبنا؟</a>
    </nav>
    <button class="chip schip" id="sChip" aria-haspopup="dialog"></button>
    <button class="chip gold" id="roleBtn" aria-label="غيّر نوع العرض"></button>`;
  $("#sChip").onclick = scoreSheet;
  $("#roleBtn").onclick = () => askRole(true);
  updateChips();
}
function renderTabs() {
  tabs.innerHTML = `
    <a href="#/" data-t="home">${ICON.home}<span>الرئيسية</span></a>
    <a href="#/list" data-t="list">${ICON.list}<span>الرغبات</span><b class="badge" data-badge></b></a>
    <a href="#/method" data-t="method">${ICON.info}<span>كيف حسبنا</span></a>
    <i class="pill" aria-hidden="true"></i>`;
}
function updateChips() {
  const sc = $("#sChip");
  if (sc) sc.innerHTML = S.score == null ? `${ICON.edit}<span>موزونتك</span>` : `<span class="num">${S.score.toFixed(2)}</span>${ICON.edit}`;
  if (sc) sc.setAttribute("aria-label", S.score == null ? "اكتب موزونتك" : `موزونتك ${S.score.toFixed(2)}، اضغط للتعديل`);
  const rb = $("#roleBtn");
  if (rb) rb.textContent = S.role === "exec" ? "تنفيذي" : "طالب";
  $$("[data-badge]").forEach((b) => { b.textContent = S.list.length || ""; b.hidden = !S.list.length; });
}
function setActive(t) {
  if (t === "major") t = "home";
  $$("[data-t]").forEach((a) => { const on = a.dataset.t === t; a.classList.toggle("on", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  const on = tabs.querySelector(".on"), pill = tabs.querySelector(".pill");
  if (on && pill) { pill.style.width = on.offsetWidth + "px"; pill.style.transform = `translateX(${on.offsetLeft}px)`; pill.style.opacity = 1; }
}

function scoreSheet() {
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="shT">
      <div class="grab" aria-hidden="true"></div>
      <h3 id="shT">موزونتك</h3>
      <div class="score jumbo"><button type="button" data-d="-0.25" aria-label="أنقص">−</button>
        <input id="shIn" type="number" inputmode="decimal" step="0.01" min="60" max="100" placeholder="مثال 85.50" value="${S.score == null ? "" : S.score.toFixed(2)}" aria-label="موزونتك">
        <button type="button" data-d="0.25" aria-label="زد">+</button></div>
      <p class="small">تنحفظ في جهازك بس، وتتحدث بها كل الصفحات.</p>
      <div class="sheet-acts"><button class="btn" id="shOk">تم</button><button class="btn ghost" id="shClr">امسح موزونتي</button></div>
    </div>`;
  document.body.appendChild(bg);
  const inp = $("#shIn", bg), close = () => { bg.classList.remove("on"); setTimeout(() => bg.remove(), 320); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => { bg.classList.add("on"); setTimeout(() => inp.focus(), 250); });
  bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
  $$("button[data-d]", bg).forEach((b) => b.onclick = () => { setScore(Math.min(100, Math.max(60, (S.score ?? 85) + +b.dataset.d))); inp.value = S.score.toFixed(2); });
  inp.oninput = () => { const v = parseFloat(inp.value); if (v >= 60 && v <= 100) setScore(v); };
  inp.onkeydown = (e) => { if (e.key === "Enter") close(); };
  $("#shOk", bg).onclick = close;
  $("#shClr", bg).onclick = () => { setScore(null); inp.value = ""; close(); };
}

function askRole(force = false) {
  if (S.role && !force) return;
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="مين أنت؟">
      ${gl("who", "in", "مين أنت؟")}
      <p class="small" style="margin:0">نعرض لك الأرقام نفسها، بس نرتّبها ونشرحها بالطريقة اللي تناسبك. تقدر تغيّرها بعدين من فوق.</p>
      <div class="who">
        <button data-r="student">${ICON.cap}طالب<span>أبي أعرف وين موزونتي وفرصتي</span></button>
        <button data-r="exec">${ICON.chart}تنفيذي<span>أبي الصورة الكاملة والمخاطر</span></button>
      </div></div>`;
  document.body.appendChild(m);
  const choose = (r) => {
    document.removeEventListener("keydown", onKey);
    const changed = r !== S.role;
    setRole(r); updateChips();
    m.style.transition = "opacity .35s ease"; m.style.opacity = "0";
    setTimeout(() => { m.remove(); if (changed) route(true); }, REDUCED ? 0 : 320);
  };
  const onKey = (e) => { if (e.key === "Escape") choose(S.role || "student"); };
  document.addEventListener("keydown", onKey);
  m.addEventListener("click", (e) => { if (e.target === m) choose(S.role || "student"); });
  m.querySelectorAll("button").forEach((b) => b.onclick = () => choose(b.dataset.r));
  setTimeout(() => m.querySelector("button")?.focus(), 400);
}

/* ------------------------------------------------------------------ router */
let current = null;
function route(sameView = false) {
  const h = decodeURIComponent(location.hash || "#/");
  const next = h.startsWith("#/m/") ? "major" : h.startsWith("#/list") ? "list" : h.startsWith("#/method") ? "method" : "home";
  const from = current;
  if (from === "home") S.homeScroll = window.scrollY;
  const restore = next === "home" && from === "major" && S.homeScroll > 0 && !sameView;
  const update = () => {
    clearScope();
    if (next === "major") renderMajor(app, h.slice(4).split("?")[0]);
    else if (next === "list") renderList(app, h);
    else if (next === "method") renderMethod(app);
    else renderHome(app);
    if (next === "home" && from === "major" && S.lastMajor) nameBadge($(`.mjw[data-code="${CSS.escape(S.lastMajor)}"] .code`));
    current = next;
    setActive(next);
    observe(app, restore);
    smoothDetails(app);
    window.scrollTo(0, restore ? S.homeScroll : 0);
  };
  const vt = from && document.startViewTransition && !REDUCED;
  if (vt) document.startViewTransition(update);
  else { update(); if (!restore && !REDUCED) { app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter"); } }
  document.title = next === "major" ? `${S.D.majors.find((m) => m.code === h.slice(4).split("?")[0])?.name ?? "تخصص"} — KFUPMer` :
    next === "list" ? "محاكي الرغبات والقبول — KFUPMer" : next === "method" ? "كيف حسبنا؟ — KFUPMer" : "KFUPMer — حدود القبول 2027";
}

/* ------------------------------------------------------------------ boot */
(async function start() {
  try {
    const r = await fetch("/data/data.json");
    if (!r.ok) throw new Error(r.status);
    S.D = await r.json();
  } catch {
    app.innerHTML = `<section class="card err-card"><h2>ما قدرنا نحمّل البيانات</h2><p>تأكد من الاتصال بالإنترنت وجرّب مرة ثانية.</p><button class="btn" onclick="location.reload()">إعادة المحاولة</button></section>`;
    return;
  }
  initSim(S.D);
  renderTop();
  renderTabs();
  updateChips();
  route();
  window.addEventListener("hashchange", () => route());
  bus.on("score", updateChips);
  bus.on("list", updateChips);
  // warm the shared simulation even when the first page is not home
  homeSim(S.homeOpts).then((cols) => {
    if (!S.home && S.homeOpts.comp === 0 && S.homeOpts.p2 === 0.25) { S.home = { cols, opts: { comp: 0, p2: 0.25 } }; bus.emit("home"); }
  });
  // only react to width changes: phones fire resize when the address bar hides on scroll
  let rz = 0, lastW = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rz);
    rz = setTimeout(() => { if (current === "home") onHomeResize(); if (current === "major") drawYears(); setActive(current); }, 200);
  });
  askRole();
})();
