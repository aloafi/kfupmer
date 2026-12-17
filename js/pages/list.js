// Preference simulator, step by step like the admission application: your weighted score, then your choices ranked
// from the first (most wanted) to the last, as the university's form asks (every major may be ranked), then where you
// would likely be admitted (the admission machine: every dot is one simulated season). A first-visit question picks the
// display: with admission odds, or the ranking alone like the portal, ending with an approval.
import { S, listen, setList, onLeave, store } from "../state.js";
import { mountStudio } from "../score.js";
import { $, $$, esc, gl, STAR, ICON, chanceSorted, toast, shareLink, footer, dcode, CLS, flip, REDUCED, smoothDetails, setNum } from "../ui.js";
import { classify } from "../stats.js";
import { landing } from "../sim.js";
import { createMachine, DOTS } from "../machine.js";
const SITE = "kfupm.site";
const maxN = () => S.D.majors.length; // the application lets you rank every major
const SEG = ["#123C32", "#2E5A4C", "#4F7A69", "#7D9B8B", "#A9BFB3", "#C9D6CE", "#D5B779", "#E2CB98", "#EFE2C2"];
const sv = (b, vb = "0 0 24 24") => `<svg viewBox="${vb}" aria-hidden="true">${b}</svg>`;
const I = {
  grip: sv(`<g fill="currentColor"><circle cx="9" cy="6" r="1.9"/><circle cx="15" cy="6" r="1.9"/><circle cx="9" cy="12" r="1.9"/><circle cx="15" cy="12" r="1.9"/><circle cx="9" cy="18" r="1.9"/><circle cx="15" cy="18" r="1.9"/></g>`),
  up: sv(`<path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  down: sv(`<path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  hash: sv(`<path d="M9.5 4l-2 16M16.5 4l-2 16M4.5 9h16M3.5 15h16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`),
  swap: sv(`<path d="M7 7h11l-3.5-3.5M17 17H6l3.5 3.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`),
  trash: sv(`<path d="M4 6.5h16M9.5 6.5V4.2h5v2.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 6.5l1 13.3h10l1-13.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 10v6.5M14 10v6.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`),
  plus: sv(`<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>`),
  camera: sv(`<path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3v11H4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13.6" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/>`),
  copy: sv(`<rect x="8" y="8" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" fill="none" stroke="currentColor" stroke-width="2"/>`),
  bell: sv(`<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 2H4.2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`),
  check: sv(`<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`),
  clock: sv(`<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  play: sv(`<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`),
  info: sv(`<circle cx="12" cy="12" r="9.5" fill="#FFFDF8" stroke="#293B36" stroke-width="2"/><path d="M12 11v6" stroke="#293B36" stroke-width="2.3" stroke-linecap="round"/><circle cx="12" cy="7.6" r="1.4" fill="#293B36"/>`),
};

let shared = null, drag = null, clearArm = 0, pendingPop = null, step = null, studio = null, sel = null, pick = null, offOutside = null;
const byCode = (c) => S.D.majors.find((m) => m.code === c);
const idxOf = (c) => S.D.majors.findIndex((m) => m.code === c);
const codes = () => (shared ? shared.codes : S.list);
const score = () => (shared && shared.s != null ? shared.s : S.score);
const norm = (t) => String(t).toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
const chance = (code, s) => (S.home && s != null ? chanceSorted(S.home.cols[idxOf(code)], s) : null);
const pct = (p) => (p >= 0.995 ? "99+%" : p < 0.005 ? "<1%" : Math.round(p * 100) + "%");
const iso = (t) => `\u2066${t}\u2069`;
const pctOf = (v) => (v >= 99.5 ? "99+%" : v < 0.05 ? "0%" : v < 0.5 ? "<1%" : Math.round(v) + "%"); // v in percent
const buzz = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* no haptics here */ } };
const countTxt = (n) => (n === 1 ? "تخصص واحد" : n === 2 ? "تخصصين" : n <= 10 ? `${n} تخصصات` : `${n} تخصص`);
const rowOf = (code) => $(`#picks .ch[data-code="${CSS.escape(code)}"]`);
// "the first choice … the thirty-fourth choice", the way the form numbers them
const UNITS = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع"];
const TENS = { 2: "العشرون", 3: "الثلاثون", 4: "الأربعون", 5: "الخمسون" };
function ord(n) {
  if (n < 10) return UNITS[n];
  if (n === 10) return "العاشر";
  if (n === 11) return "الحادي عشر";
  if (n < 20) return `${UNITS[n - 10]} عشر`;
  const t = Math.floor(n / 10), u = n % 10;
  return u ? `${u === 1 ? "الحادي" : UNITS[u]} و${TENS[t]}` : TENS[t];
}
const choiceName = (n) => `الخيار ${ord(n)}`;
// display: "odds" (chances and the machine) or "plain" (the ranking alone, like the portal)
const mode = () => store.get("listMode", null) || "odds";
const odds = () => mode() === "odds";
const STEPS = () => (odds() ? [["score", "الموزونة"], ["picks", "الرغبات"], ["admit", "النتيجة"]] : [["picks", "الرغبات"], ["review", "الاعتماد"]]);
let lastStep = null;

export function renderList(app, hash) {
  shared = parseShared(hash);
  pendingPop = null; mc = null; poured = false; pouring = false; wif = null; laneN = 0; studio = null; sel = null; pick = null;
  const steps = STEPS(), ids = steps.map(([id]) => id);
  step = ids.includes(lastStep) ? lastStep : odds() && score() == null ? "score" : "picks";
  app.innerHTML = `
    ${shared ? `<div class="banner reveal" id="shBanner">${ICON.list}<p>قائمة مشتركة${shared.s != null && odds() ? ` · موزونة <b class="num">${shared.s.toFixed(2)}</b>` : ""}</p>
      <button class="btn sm" id="saveShared">احفظها كقائمتي</button><a class="chip" href="#/list">قائمتي</a></div>` : ""}
    <section class="card ps reveal" id="ps">
      <div class="head">${STAR}${gl("psim", "", "محاكي الرغبات والقبول")}
        <div class="seg mode-sw" id="modeSw" role="group" aria-label="طريقة العرض"><button type="button" data-m="odds" class="${odds() ? "on" : ""}">مع النسب</button><button type="button" data-m="plain" class="${odds() ? "" : "on"}">بدون</button></div></div>
      <nav class="steps" id="steps" aria-label="الخطوات" style="--n:${steps.length}"><i class="st-track" aria-hidden="true"><i class="st-fill"></i></i>${steps.map(([id, t], k) => `<button type="button" data-s="${id}"><b class="st-n num">${k + 1}</b><span>${t}</span></button>`).join("")}</nav>
      <div class="panes" id="panes">
        ${odds() ? `<div class="pane" data-p="score">
          <div class="pane-h">${gl("s_score", "", "موزونتك")}</div>
          ${shared && shared.s != null ? `<div class="ps-score"><span class="pss-l">موزونة صاحب القائمة</span><b class="num">${shared.s.toFixed(2)}</b></div>` : `<div id="psStudio"></div>`}
        </div>` : ""}
        <div class="pane" data-p="picks">
          <div class="pane-h">${gl("s_picks", "", "رتّب رغباتك")}<span class="ch-cnt" id="chCnt"></span></div>
          ${shared ? "" : `<p class="ch-hint" id="chHint">الخيار الأول هو أعلى رغبة. تقدر ترتّب كل التخصصات.</p>`}
          ${odds() ? `<p class="ps-leg-row" id="pkLegRow" hidden><span class="ps-leg">النسبة = احتمال تنقبل في هذا الخيار</span></p>` : ""}
          <ol class="chl" id="picks" aria-label="رغباتك من الأعلى إلى الأقل"></ol>
          ${shared ? "" : `<button type="button" class="ch-add" id="chAdd"><b class="ch-add-n num"></b><span class="ch-add-t"><small></small><span>اختر تخصص</span></span><i class="ch-add-i">${I.plus}</i></button>
          <p class="ch-full" id="chFull" hidden>${I.check}<span>رتّبت كل التخصصات</span></p>`}
          <div class="ps-acts" id="pkActs">
            ${shared ? "" : `<button type="button" class="chip" id="aShare">${ICON.share}<span>شارك</span></button>`}
            <button type="button" class="chip" id="aShot">${I.camera}<span>صورة</span></button>
            <button type="button" class="chip" id="aCopy">${I.copy}<span>نسخ</span></button>
            ${shared ? "" : `<button type="button" class="chip ghost" id="aClear">${I.trash}<span>امسح</span></button>
            <span class="saved" id="saved">${I.check}<span>محفوظة</span></span>`}
          </div>
        </div>
        ${odds() ? `<div class="pane" data-p="admit" id="psRes">
          <div class="pane-h">${gl("s_admit", "", "وين تنقبل؟")}<span class="tag-unoff">محاكاة</span></div>
          <div id="resBody"></div>
        </div>` : `<div class="pane" data-p="review">
          <div class="pane-h">${gl("review", "", "رغباتك جاهزة")}</div>
          <ol class="rv" id="rvList"></ol>
          ${shared ? "" : `<button type="button" class="btn rv-go" id="rvGo">${I.check}<span>اعتماد الرغبات</span></button>`}
          <p class="rv-note" id="rvNote"></p>
          <div class="ps-acts rv-acts">${shared ? "" : `<button type="button" class="chip" id="rShare">${ICON.share}<span>شارك</span></button>`}<button type="button" class="chip" id="rShot">${I.camera}<span>صورة</span></button><button type="button" class="chip" id="rCopy">${I.copy}<span>نسخ</span></button></div>
          <button type="button" class="btn ghost sm rv-odds" id="toOdds">${ICON.target}<span>شوف احتمال قبولك</span></button>
        </div>`}
      </div>
      <div class="pnav" id="pnav"><button type="button" class="btn ghost" id="pPrev">${ICON.next}<span>السابق</span></button><button type="button" class="btn" id="pNext"><span></span>${ICON.next}</button></div>
    </section>
    ${footer()}`;

  if (shared) {
    $("#saveShared").onclick = (e) => {
      const b = e.currentTarget;
      if (S.list.length && S.list.join() !== shared.codes.join() && !b.dataset.armed) {
        b.dataset.armed = "1"; b.textContent = "بتستبدل قائمتك؟ اضغط مرة ثانية";
        setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "احفظها كقائمتي"; } }, 3500);
        return;
      }
      setList(shared.codes.slice(0, maxN())); // the list only: someone else's score never becomes yours
      toast("حفظناها كقائمتك ⭐");
      location.hash = "#/list";
    };
  }
  if ($("#psStudio")) { studio = mountStudio($("#psStudio"), { variant: "sheet" }); }
  wireModeSwitch();
  wireSteps();
  if (!shared) wireChoices();
  wireActions();
  showStep(step, 0);
  paintAll(true);
  listen("list", () => { paintAll(false); flashSaved(); });
  listen("score", () => { wif = null; paintAll(false); });
  listen("home", () => { paintChips(); paintSheet(); paintResult(); });
  onLeave(() => { endDrag(true); closePick(true); offOutside?.(); offOutside = null; mc?.destroy(); mc = null; studio?.destroy(); studio = null; lastStep = step; });
  if (!shared && store.get("listMode", null) == null) setTimeout(askMode, REDUCED ? 0 : 450);
}
function parseShared(hash) {
  const q = hash.split("?")[1];
  if (!q) return null;
  const p = new URLSearchParams(q), list = (p.get("c") || "").split(",").map(decodeURIComponent).filter((c) => S.D.majors.some((m) => m.code === c));
  const uniq = [...new Set(list)].slice(0, maxN());
  if (!uniq.length) return null;
  const s = parseFloat(p.get("s"));
  return { codes: uniq, s: s >= 60 && s <= 100 ? s : null };
}

/* ------------------------------------------------------------------ the display question (same look as the first question of the site) */
function askMode() {
  if (document.querySelector(".modal")) return;
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="طريقة العرض">
      ${gl("mode", "in", "كيف تشوف رغباتك؟")}
      <div class="who">
        <button data-m="odds" class="on">${ICON.target}مع احتمال القبول<span>نسبة لكل رغبة، ووين تنقبل</span></button>
        <button data-m="plain">${ICON.list}بدون احتمالات<span>ترتيب فقط، مثل بوابة الجامعة</span></button>
      </div></div>`;
  document.body.appendChild(m);
  onLeave(() => { if (m.isConnected) { document.removeEventListener("keydown", onKey); m.remove(); } });
  const choose1 = (v) => {
    document.removeEventListener("keydown", onKey);
    const changed = v !== mode();
    store.set("listMode", v);
    m.style.transition = "opacity .3s ease"; m.style.opacity = "0";
    setTimeout(() => { m.remove(); if (changed) rerender(); paintSteps(); }, REDUCED ? 0 : 300);
  };
  const onKey = (e) => { if (e.key === "Escape") choose1(mode()); };
  document.addEventListener("keydown", onKey);
  m.addEventListener("click", (e) => { if (e.target === m) choose1(mode()); });
  m.querySelectorAll("button").forEach((b) => b.onclick = () => choose1(b.dataset.m));
  setTimeout(() => m.querySelector("button.on")?.focus(), 300);
}
// redraw this page in the other display (the router handles the transition)
function rerender() { lastStep = step === "admit" || step === "review" ? "picks" : step; window.dispatchEvent(new HashChangeEvent("hashchange")); }
function wireModeSwitch() {
  $$("#modeSw button").forEach((b) => b.onclick = () => {
    if (b.dataset.m === mode()) return;
    store.set("listMode", b.dataset.m);
    toast(b.dataset.m === "odds" ? "صارت تظهر النسب" : "صار الترتيب بدون نسب");
    rerender();
  });
}

/* ------------------------------------------------------------------ steps: one pane at a time, like the application form */
function canEnter(id) {
  if (id === "score" || id === "picks") return true;
  if (!codes().length) return "اختر الخيار الأول على الأقل";
  if (id === "admit" && score() == null) return "أدخل موزونتك أول";
  return true;
}
function showStep(id, dir) {
  const ids = STEPS().map(([s]) => s);
  if (!ids.includes(id)) id = ids[0];
  const ok = canEnter(id);
  if (ok !== true) { nudge(ok); return false; }
  const from = step, panes = $$("#panes .pane"), next = panes.find((p) => p.dataset.p === id), prev = panes.find((p) => p.dataset.p === from);
  step = id;
  if (id !== "picks" && sel) { sel = null; paintPicks(false); }
  panes.forEach((p) => { p.hidden = p !== next && !(dir && p === prev); });
  if (dir && prev && prev !== next && !REDUCED) {
    // forward moves leftwards in Arabic: the new pane comes in from the left, the old one leaves to the right
    const s = dir > 0 ? -1 : 1;
    prev.style.position = "absolute"; prev.style.inset = "0 0 auto 0";
    prev.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-s * 40}px)` }], { duration: 260, easing: "ease-in" }).onfinish = () => { prev.hidden = true; prev.style.position = ""; prev.style.inset = ""; };
    next.animate([{ opacity: 0, transform: `translateX(${s * 48}px)` }, { opacity: 1, transform: "none" }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" });
  } else if (prev && prev !== next) prev.hidden = true;
  if (dir) {
    const top = $("#ps").getBoundingClientRect().top + scrollY - 76;
    if (scrollY > top) window.scrollTo({ top, behavior: REDUCED ? "auto" : "smooth" });
  }
  paintSteps();
  if (id === "admit") { paintResult(); if (canRun() && !poured && !pouring) setTimeout(() => runSort(), REDUCED ? 0 : 520); }
  if (id === "review") paintReview(true);
  if (id === "score") setTimeout(() => studio?.focus(), 450);
  return true;
}
function go(delta) {
  const ids = STEPS().map(([s]) => s), k = ids.indexOf(step) + delta;
  if (k < 0 || k >= ids.length) return;
  if (delta > 0 && step === "score" && score() == null) { nudge("أدخل موزونتك أول"); return; }
  showStep(ids[k], delta);
}
function nudge(msg) {
  toast(msg);
  const b = $("#pNext");
  if (b && !REDUCED) b.animate([{ transform: "translateX(0)" }, { transform: "translateX(-6px)" }, { transform: "translateX(6px)" }, { transform: "translateX(0)" }], { duration: 300 });
  if (msg.startsWith("اختر") && !REDUCED) $("#chAdd")?.animate([{ transform: "none" }, { transform: "scale(1.03)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.22,1,.36,1)" });
}
function wireSteps() {
  $("#steps").onclick = (e) => {
    const b = e.target.closest("button[data-s]");
    if (!b || b.dataset.s === step) return;
    const ids = STEPS().map(([s]) => s);
    showStep(b.dataset.s, Math.sign(ids.indexOf(b.dataset.s) - ids.indexOf(step)));
  };
  $("#pPrev").onclick = () => go(-1);
  $("#pNext").onclick = () => go(1);
}
function paintSteps() {
  const ids = STEPS().map(([s]) => s), k = ids.indexOf(step);
  const done = { score: score() != null, picks: codes().length > 0, admit: poured, review: !!approved() };
  $$("#steps button").forEach((b) => {
    const id = b.dataset.s, on = id === step;
    b.classList.toggle("on", on);
    b.classList.toggle("done", !on && !!done[id]);
    if (on) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
  });
  $("#steps")?.style.setProperty("--p", ids.length > 1 ? Math.max(0, k) / (ids.length - 1) : 0);
  const prev = $("#pPrev"), next = $("#pNext");
  if (!prev || !next) return;
  prev.hidden = k <= 0;
  const last = k >= ids.length - 1;
  next.hidden = last;
  const label = { score: "التالي: الرغبات", picks: odds() ? "شوف النتيجة" : "التالي: الاعتماد" }[step] || "التالي";
  $("span", next).textContent = label;
  next.classList.toggle("dim", (step === "score" && score() == null) || (step === "picks" && !codes().length));
  $("#pnav").classList.toggle("solo", prev.hidden || next.hidden);
}

/* ------------------------------------------------------------------ the review and the approval (no odds), like submitting the form */
function approved() { const a = store.get("approved", null); return !shared && a && a.k === codes().join() ? a : null; }
const when = (t) => { try { return new Date(t).toLocaleString("ar-SA-u-ca-gregory-nu-latn", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }); } catch { return ""; } };
function paintReview(animate) {
  const ol = $("#rvList");
  if (!ol) return;
  ol.innerHTML = codes().map((c, k) => { const m = byCode(c); return `<li style="--i:${Math.min(k, 14)}"><b class="rv-n num">${k + 1}</b><span class="rv-t"><small>${choiceName(k + 1)}</small><span class="rv-nm">${esc(m.name)}</span></span><b class="rv-c">${esc(dcode(m))}</b></li>`; }).join("");
  ol.classList.toggle("enter", !!animate && !REDUCED);
  paintApproval(false);
}
function paintApproval(justNow) {
  const pane = $("#panes .pane[data-p=review]"), b = $("#rvGo"), note = $("#rvNote");
  if (!pane) return;
  const a = approved();
  pane.classList.toggle("approved", !!a);
  pane.classList.remove("stamped");
  if (justNow && a && !REDUCED) { void pane.offsetWidth; pane.classList.add("stamped"); }
  if (b) { b.classList.toggle("done", !!a); $("span", b).textContent = a ? "رغباتك معتمدة" : "اعتماد الرغبات"; }
  if (note) note.textContent = a ? `اعتمدتها ${when(a.t)} · محاكاة على جهازك بس` : "محاكاة على جهازك · ما تنرسل لأي جهة";
  paintSteps();
}
function approve() {
  if (!codes().length) return;
  if (approved()) { toast("رغباتك معتمدة ✓"); return; }
  choose(`تعتمد ترتيب ${countTxt(codes().length)}؟`, [["اعتماد", () => {
    store.set("approved", { k: codes().join(), t: Date.now() });
    paintApproval(true);
    buzz([12, 50, 22]);
    setTimeout(() => confetti($("#rvGo")), REDUCED ? 0 : 380);
  }], ["رجوع", () => {}]]);
}
// a short burst of paper in the site's colours
function confetti(from) {
  if (REDUCED || !from) return;
  const r = from.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const cols = ["#123C32", "#D5B779", "#7D9B8B", "#EFE2C2", "#2E5A4C", "#FFFDF8"];
  for (let i = 0; i < 34; i++) {
    const p = document.createElement("i");
    p.className = "cf";
    p.style.background = cols[i % cols.length];
    if (i % cols.length === 5) p.style.boxShadow = "inset 0 0 0 1.5px #293B36";
    document.body.appendChild(p);
    const a = (-90 + (Math.random() - 0.5) * 150) * Math.PI / 180, v = 150 + Math.random() * 190;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v, rot = (Math.random() - 0.5) * 900, d = 1300 + Math.random() * 700;
    p.animate([
      { transform: `translate(${cx}px, ${cy}px) rotate(0deg) scale(1)`, opacity: 1 },
      { transform: `translate(${cx + dx * 0.75}px, ${cy + dy}px) rotate(${rot * 0.5}deg) scale(1)`, opacity: 1, offset: 0.42 },
      { transform: `translate(${cx + dx}px, ${cy + dy + 320}px) rotate(${rot}deg) scale(.8)`, opacity: 0 },
    ], { duration: d, easing: "cubic-bezier(.15,.7,.35,1)" }).onfinish = () => p.remove();
  }
}

/* ------------------------------------------------------------------ the choices: numbered fields, first to last */
function chRow(code) {
  const m = byCode(code), li = document.createElement("li");
  li.className = "ch";
  li.dataset.code = code;
  const f = `<span class="ch-l"><span class="ch-o"></span><b class="ch-code">${esc(dcode(m))}</b></span><span class="ch-nm">${esc(m.name)}</span>`;
  li.innerHTML = `<div class="ch-row"><b class="ch-n num"></b>${shared ? `<div class="ch-f">${f}</div>` : `<button type="button" class="ch-f" aria-expanded="false">${f}</button>`}
    <i class="ch-dot" aria-hidden="true"></i><span class="ch-pc num" hidden></span>
    ${shared ? "" : `<button type="button" class="ch-h" aria-label="اسحب لترتيب ${esc(m.name)}، أو استخدم الأسهم">${I.grip}</button>`}</div>`;
  return li;
}
function barHTML() {
  return `<div class="ch-bar" role="group" aria-label="ترتيب هذا الخيار">
    <button type="button" data-a="up">${I.up}<span>لفوق</span></button>
    <button type="button" data-a="down">${I.down}<span>لتحت</span></button>
    <button type="button" data-a="to">${I.hash}<span>نقل إلى</span></button>
    <button type="button" data-a="swap">${I.swap}<span>تغيير</span></button>
    <button type="button" data-a="rm" class="rm">${I.trash}<span>حذف</span></button></div>`;
}
function paintPicks(animate, popCode) {
  const ol = $("#picks"), list = codes(), n = list.length;
  if (!ol) return;
  if (sel && !list.includes(sel)) sel = null;
  const render = () => {
    const have = new Map($$(".ch", ol).map((li) => [li.dataset.code, li]));
    list.forEach((code, k) => {
      let li = have.get(code);
      const fresh = !li;
      if (fresh) li = chRow(code);
      li.classList.remove("leaving");
      $(".ch-n", li).textContent = k + 1;
      $(".ch-o", li).textContent = choiceName(k + 1);
      const on = code === sel;
      li.classList.toggle("sel", on);
      $("button.ch-f", li)?.setAttribute("aria-expanded", on);
      let bar = $(".ch-bar", li);
      if (on && !bar) {
        li.insertAdjacentHTML("beforeend", barHTML());
        bar = $(".ch-bar", li);
        if (!REDUCED && !animate) bar.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.22,1,.36,1)" });
      } else if (!on && bar) bar.remove();
      if (bar) {
        $('[data-a="up"]', bar).disabled = k === 0;
        $('[data-a="down"]', bar).disabled = k === n - 1;
        $('[data-a="to"]', bar).disabled = n < 2;
      }
      if (ol.children[k] !== li) ol.insertBefore(li, ol.children[k] || null);
      have.delete(code);
      if (fresh && code === popCode && !REDUCED) { li.classList.add("pop"); setTimeout(() => li.classList.remove("pop"), 900); }
    });
    have.forEach((li) => li.remove());
  };
  if (animate) flip(ol, render, 420); else render();
  const cnt = $("#chCnt");
  if (cnt) cnt.innerHTML = n ? `<b class="num">${n}</b> من <span class="num">${maxN()}</span>` : "";
  const add = $("#chAdd"), full = n >= maxN();
  if (add) {
    add.hidden = full;
    add.classList.toggle("first", !n);
    $(".ch-add-n", add).textContent = n + 1;
    $("small", add).textContent = choiceName(n + 1);
    add.setAttribute("aria-label", `${choiceName(n + 1)}: اختر تخصص`);
  }
  const fl = $("#chFull");
  if (fl) fl.hidden = !full;
  const hint = $("#chHint");
  if (hint) hint.hidden = n > 0;
  ol.hidden = !n;
  $("#pkActs").hidden = !n;
  paintChips();
  paintSheet();
}
// each choice: colour = the major on its own (strong / borderline / hard); number and bar = how often the sort stops here
function paintChips() {
  const s = odds() ? score() : null, list = codes(), land = s != null && list.length ? landing(list.map(idxOf), s) : null;
  let best = -1;
  if (land) for (let k = 0; k < list.length; k++) if (land[k] >= 0.005 && (best < 0 || land[k] > land[best])) best = k;
  $$("#picks .ch").forEach((li) => {
    const pc = $(".ch-pc", li), dot = $(".ch-dot", li), m = byCode(li.dataset.code), k = list.indexOf(li.dataset.code);
    if (s == null) { pc.hidden = true; dot.className = "ch-dot"; li.style.removeProperty("--lp"); li.classList.remove("lp-best"); return; }
    const cls = classify(m, s), v = land && k >= 0 ? land[k] : null;
    dot.className = "ch-dot cls-" + cls;
    pc.hidden = v == null;
    if (v == null) { pc.textContent = ""; delete pc.dataset.v; } else setNum(pc, v * 100, 0, 520, pctOf);
    pc.title = "احتمال تنقبل في هذا الخيار";
    li.style.setProperty("--lp", v == null ? "0%" : (v * 100).toFixed(1) + "%");
    li.classList.toggle("lp-best", k === best);
  });
  const leg = $("#pkLegRow");
  if (leg) leg.hidden = !(s != null && land && list.length);
}
function paintAll(first) {
  const pop = pendingPop;
  pendingPop = null;
  paintSteps();
  paintPicks(!first, pop);
  if (odds()) paintResult();
  else if (step === "review") paintReview(false);
  if (!codes().length && (step === "admit" || step === "review")) showStep("picks", -1);
}

function add(code, src) {
  if (shared || S.list.includes(code) || S.list.length >= maxN()) return false;
  if (src && !REDUCED) flyFrom(src, code);
  if (pick) pick.added.add(code); else pendingPop = code;
  buzz(8);
  setList([...S.list, code]);
  return true;
}
function remove(code, quiet) {
  const before = [...S.list], li = rowOf(code), m = byCode(code);
  if (sel === code) sel = null;
  if (pick) pick.added.delete(code);
  const drop = () => setList(S.list.filter((c) => c !== code));
  if (li && !REDUCED && !pick) { li.classList.add("leaving"); setTimeout(drop, 190); } else drop();
  if (quiet) return;
  toast(`انحذف ${esc(dcode(m))} <button type="button" class="undo">تراجع</button>`);
  const u = $("#toast .undo");
  if (u) u.onclick = () => { setList(before); $("#toast")?.classList.remove("on"); };
}
function moveTo(code, j) {
  const arr = S.list.filter((c) => c !== code);
  arr.splice(Math.max(0, Math.min(arr.length, j)), 0, code);
  if (arr.join() === S.list.join()) return false;
  buzz(6);
  setList(arr);
  return true;
}
// after a move the choice stays selected and in view, so it can be moved again straight away
function reveal(code, focusSel) {
  requestAnimationFrame(() => {
    const li = rowOf(code);
    if (!li) return;
    const r = li.getBoundingClientRect();
    if (r.top < 70 || r.bottom > innerHeight - 110) window.scrollBy({ top: r.top < 70 ? r.top - 90 : r.bottom - innerHeight + 130, behavior: REDUCED ? "auto" : "smooth" });
    if (focusSel) $(focusSel, li)?.focus({ preventScroll: true });
  });
}
function move(code, dir, focusSel) {
  const k = S.list.indexOf(code);
  if (k < 0 || k + dir < 0 || k + dir >= S.list.length) return;
  moveTo(code, k + dir);
  reveal(code, focusSel);
}
function replaceAt(k, code) {
  const arr = [...S.list], j = arr.indexOf(code);
  if (k < 0 || k >= arr.length || arr[k] === code) return;
  if (j >= 0) [arr[k], arr[j]] = [arr[j], arr[k]]; else arr[k] = code;
  buzz(8);
  sel = code;
  setList(arr);
  toast(j >= 0 ? `تبادل ${esc(dcode(byCode(code)))} مكانه مع ${esc(dcode(byCode(arr[j])))}` : `صار ${choiceName(k + 1)}: ${esc(dcode(byCode(code)))}`);
}

function wireChoices() {
  const ol = $("#picks");
  $("#chAdd").onclick = () => openPick(null);
  ol.addEventListener("click", (e) => {
    const a = e.target.closest(".ch-bar button[data-a]");
    if (a) {
      const code = a.closest(".ch").dataset.code, act = a.dataset.a;
      if (act === "up") move(code, -1, '[data-a="up"]');
      else if (act === "down") move(code, 1, '[data-a="down"]');
      else if (act === "to") askPosition(code);
      else if (act === "swap") openPick(S.list.indexOf(code));
      else if (act === "rm") remove(code);
      return;
    }
    const f = e.target.closest("button.ch-f");
    if (f) { const code = f.closest(".ch").dataset.code; sel = sel === code ? null : code; buzz(4); paintPicks(false); if (sel) reveal(sel); }
  });
  ol.addEventListener("keydown", (e) => {
    const t = e.target.closest(".ch-h, button.ch-f");
    if (!t) return;
    const code = t.closest(".ch").dataset.code, keep = t.classList.contains("ch-h") ? ".ch-h" : "button.ch-f";
    if (e.key === "ArrowUp") { e.preventDefault(); move(code, -1, keep); }
    if (e.key === "ArrowDown") { e.preventDefault(); move(code, 1, keep); }
    if (e.key === "Delete") { e.preventDefault(); remove(code); }
    if (e.key === "Escape" && sel) { sel = null; paintPicks(false); }
  });
  // drag by the handle (touch and mouse)
  ol.addEventListener("pointerdown", (e) => { const h = e.target.closest(".ch-h"); if (h) pointerDown(e, h.closest(".ch")); });
  // a tap anywhere else closes the tools of the selected choice
  const outside = (e) => {
    if (!sel || e.target.closest("#picks, .sheet-bg, #toast, .modal")) return;
    sel = null;
    paintPicks(false);
  };
  document.addEventListener("pointerdown", outside);
  offOutside = () => document.removeEventListener("pointerdown", outside);
}

/* ------------------------------------------------------------------ sheets */
function sheet(inner, label, cls = "") {
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab" aria-hidden="true"></div>${inner}</div>`;
  document.body.appendChild(bg);
  let done = false;
  const close = (now) => {
    if (done) return;
    done = true;
    document.removeEventListener("keydown", onKey);
    bg.classList.remove("on");
    if (now) bg.remove(); else setTimeout(() => bg.remove(), 320);
  };
  const onKey = (e) => { if (e.key === "Escape") { e.preventDefault(); close(); bg.dispatchEvent(new Event("closed")); } };
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => bg.classList.add("on"));
  bg.addEventListener("click", (e) => { if (e.target === bg) { close(); bg.dispatchEvent(new Event("closed")); } });
  return { bg, close };
}
// small two-choice sheet instead of a browser dialog
function choose(title, opts) {
  const sh = sheet(`<h3>${esc(title)}</h3><div class="sheet-acts">${opts.map(([t], k) => `<button class="btn${k ? " ghost" : ""}" data-k="${k}">${esc(t)}</button>`).join("")}</div>`, title);
  $$("button[data-k]", sh.bg).forEach((b) => b.onclick = () => { sh.close(); opts[+b.dataset.k][1](); });
  setTimeout(() => $("button[data-k]", sh.bg)?.focus(), 200);
}
// move a choice to any number at once (handy in a long list)
function askPosition(code) {
  const n = S.list.length, k = S.list.indexOf(code), m = byCode(code);
  const sh = sheet(`<h3>انقل ${esc(dcode(m))} إلى</h3><div class="pos-g">${Array.from({ length: n }, (_, j) => `<button type="button" class="num${j === k ? " cur" : ""}" data-j="${j}" aria-label="${choiceName(j + 1)}">${j + 1}</button>`).join("")}</div>`, `نقل ${m.name}`);
  $(".pos-g", sh.bg).onclick = (e) => {
    const b = e.target.closest("button[data-j]");
    if (!b) return;
    sh.close();
    if (moveTo(code, +b.dataset.j)) { toast(`صار ${choiceName(+b.dataset.j + 1)}`); reveal(code); }
  };
  setTimeout(() => $(".pos-g button.cur", sh.bg)?.focus(), 220);
}
// the major picker: tap majors in order and each one takes the next choice; in "change" mode it replaces one choice
function openPick(slot) {
  if (shared || pick) return;
  const sh = sheet(`<div class="sk-head"><div class="sk-ti"><small id="skS"></small><b id="skT"></b></div><button type="button" class="btn sm" id="skDone">تم</button></div>
      <label class="ps-search">${ICON.search}<input id="skQ" type="search" placeholder="ابحث باسم التخصص أو رمزه" autocomplete="off" aria-label="ابحث في التخصصات"></label>
      <ul class="sk-l" id="skL"></ul>`, "اختيار التخصص", "pick");
  const html = document.documentElement, overflow = html.style.overflow;
  html.style.overflow = "hidden";
  pick = { ...sh, slot, added: new Set(), overflow };
  sh.bg.addEventListener("closed", () => closePick());
  $("#skDone", sh.bg).onclick = () => closePick();
  $("#skQ", sh.bg).oninput = () => paintSheet();
  $("#skL", sh.bg).addEventListener("click", (e) => {
    const li = e.target.closest(".sk");
    if (!li || !pick) return;
    const code = li.dataset.code, k = S.list.indexOf(code);
    if (pick.slot != null) { if (S.list[pick.slot] !== code) replaceAt(pick.slot, code); closePick(); return; }
    if (k >= 0) { remove(code, true); toast(`شلت ${esc(dcode(byCode(code)))} من رغباتك`); return; }
    if (S.list.length >= maxN()) return;
    add(code, $(".sk-st", li));
    if (S.list.length >= maxN()) setTimeout(() => closePick(), 500);
  });
  paintSheet();
  if (!REDUCED) { const ul = $("#skL", sh.bg); ul.classList.add("in"); setTimeout(() => ul.classList.remove("in"), 1100); }
  // the current choice in view when changing one
  if (slot != null) requestAnimationFrame(() => $(".sk.cur", sh.bg)?.scrollIntoView({ block: "center" }));
}
function closePick(now) {
  if (!pick) return;
  const p = pick;
  pick = null;
  p.close(now);
  document.documentElement.style.overflow = p.overflow;
  if (now || !p.added.size) return;
  // the newly added choices settle into place one after the other
  const rows = [...p.added].map(rowOf).filter(Boolean);
  if (!REDUCED) rows.forEach((li, i) => { li.style.animationDelay = `${120 + i * 70}ms`; li.classList.add("pop"); setTimeout(() => { li.classList.remove("pop"); li.style.animationDelay = ""; }, 1100 + i * 70); });
  const target = $("#chAdd:not([hidden])") || rows[rows.length - 1];
  if (target) setTimeout(() => {
    const r = target.getBoundingClientRect();
    if (r.bottom > innerHeight - 110 || r.top < 70) window.scrollBy({ top: r.bottom - innerHeight + 150, behavior: REDUCED ? "auto" : "smooth" });
  }, 200);
}
function paintSheet() {
  if (!pick) return;
  const bg = pick.bg, ul = $("#skL", bg), list = codes(), n = list.length, s = odds() ? score() : null, slot = pick.slot;
  const T = $("#skT", bg), Sm = $("#skS", bg);
  if (slot != null) { Sm.textContent = "غيّر التخصص في"; T.textContent = choiceName(slot + 1); }
  else if (n >= maxN()) { Sm.textContent = `${n} من ${maxN()}`; T.textContent = "رتّبت كل التخصصات"; }
  else { Sm.textContent = n ? `اخترت ${countTxt(n)} · التالي` : "اختر تخصصاتك بالترتيب"; T.textContent = choiceName(n + 1); }
  const q = norm($("#skQ", bg).value || "");
  const items = S.D.majors.filter((m) => !q || norm(m.name).includes(q) || norm(m.short).includes(q) || norm(m.code).includes(q));
  const have = new Map($$(".sk", ul).map((li) => [li.dataset.code, li]));
  items.forEach((m, i) => {
    let li = have.get(m.code);
    if (!li) {
      li = document.createElement("li");
      li.className = "sk";
      li.dataset.code = m.code;
      li.innerHTML = `<button type="button" class="sk-b"><span class="sk-t"><b>${esc(m.name)}</b><small>${esc(dcode(m))}</small></span><b class="sk-pc num" hidden></b><i class="sk-st" aria-hidden="true"></i></button>`;
    }
    const k = list.indexOf(m.code), on = k >= 0, b = $("button", li), st = $(".sk-st", li), want = on ? `<span class="num">${k + 1}</span>` : I.plus;
    li.classList.toggle("on", on);
    li.classList.toggle("cur", slot != null && list[slot] === m.code);
    if (st.dataset.v !== String(on ? k + 1 : 0)) { st.dataset.v = on ? k + 1 : 0; st.innerHTML = want; }
    b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", `${m.name}${on ? ` — ${choiceName(k + 1)}` : ""}`);
    const pc = $(".sk-pc", li);
    if (s != null) {
      const c = chance(m.code, s), cls = classify(m, s);
      pc.hidden = c == null;
      pc.className = "sk-pc num cls-" + cls;
      pc.textContent = c == null ? "" : pct(c);
      pc.title = `${CLS[cls].t} · فرصتك لو كان لوحده`;
    } else pc.hidden = true;
    li.style.setProperty("--i", Math.min(i, 14));
    if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
    have.delete(m.code);
  });
  have.forEach((li) => li.remove());
  $(".sk-none", ul)?.remove();
  if (!items.length) ul.insertAdjacentHTML("beforeend", `<li class="sk-none">ما لقينا تخصص بهذا الاسم</li>`);
}
// a small chip glides from where you tapped to where it went, so the eye follows
function flyFrom(src, code) {
  const tEl = pick ? $(".sk-ti", pick.bg) : $("#chAdd:not([hidden])") || $("#picks");
  if (!tEl) return;
  const r = src.getBoundingClientRect(), t = tEl.getBoundingClientRect();
  const g = document.createElement("div");
  g.className = "fly";
  g.textContent = dcode(byCode(code));
  g.style.left = r.left + r.width / 2 - 30 + "px";
  g.style.top = r.top + r.height / 2 - 14 + "px";
  document.body.appendChild(g);
  const tx = t.left + Math.min(t.width / 2, 90) - (r.left + r.width / 2), ty = t.top + t.height / 2 - (r.top + r.height / 2);
  g.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${tx * 0.45}px, ${ty * 0.5 - 30}px) scale(1.12)`, opacity: 1, offset: 0.5 }, { transform: `translate(${tx}px, ${ty}px) scale(.7)`, opacity: 0 }],
    { duration: 560, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => {
    g.remove();
    tEl.animate?.([{ transform: "none" }, { transform: "scale(1.05)" }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(.22,1,.36,1)" });
  };
}

/* ------------------------------------------------------------------ drag and drop (the handle) */
function pointerDown(e, row) {
  if (e.button > 0 || drag) return;
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY, id = e.pointerId;
  let started = false;
  const mv = (ev) => {
    if (ev.pointerId !== id) return;
    if (!started) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return;
      started = true;
      startDrag(row, sx, sy);
    }
    ev.preventDefault();
    dragMove(ev.clientX, ev.clientY);
  };
  const up = (ev) => {
    if (ev.pointerId !== id) return;
    window.removeEventListener("pointermove", mv);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    if (started) endDrag(ev.type === "pointercancel");
  };
  window.addEventListener("pointermove", mv, { passive: false });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
function startDrag(row, sx, sy) {
  if (sel) { sel = null; $$(".ch-bar", row.parentNode).forEach((b) => b.remove()); $$(".ch.sel", row.parentNode).forEach((li) => li.classList.remove("sel")); }
  const r = row.getBoundingClientRect(), ol = $("#picks");
  const ghost = row.cloneNode(true);
  ghost.classList.add("drag-ghost");
  ghost.classList.remove("pop", "leaving");
  Object.assign(ghost.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", animationDelay: "" });
  document.body.appendChild(ghost);
  const ph = document.createElement("li");
  ph.className = "ch-ph";
  ph.setAttribute("aria-hidden", "true");
  ph.style.height = r.height + "px";
  row.after(ph);
  row.classList.add("dragsrc");
  const k0 = codes().indexOf(row.dataset.code);
  ph.dataset.n = choiceName(k0 + 1);
  drag = { row, ghost, ph, ox: sx - r.left, oy: sy - r.top, x0: r.left, y0: r.top, code: row.dataset.code, lx: sx, ly: sy, raf: 0, k: k0 };
  document.body.classList.add("dragging");
  buzz(6);
  if (!REDUCED) ghost.animate([{ transform: "scale(1) rotate(0deg)" }, { transform: "scale(1.03) rotate(-.6deg)" }], { duration: 140, fill: "forwards" });
  const loop = () => {
    if (!drag) return;
    const edge = 90, bottomEdge = innerHeight - 160;
    let v = 0;
    if (drag.ly < edge) v = -Math.ceil((edge - drag.ly) / 6);
    else if (drag.ly > bottomEdge) v = Math.ceil((drag.ly - bottomEdge) / 6);
    if (v) { window.scrollBy(0, v); dragMove(drag.lx, drag.ly); }
    drag.raf = requestAnimationFrame(loop);
  };
  drag.raf = requestAnimationFrame(loop);
  void ol;
}
function dragMove(x, y) {
  if (!drag) return;
  drag.lx = x; drag.ly = y;
  drag.ghost.style.translate = `0px ${y - drag.oy - drag.y0}px`;
  const ol = $("#picks");
  // positions from layout (offsetTop), so rows that are still animating don't make the target jump
  const top = ol.getBoundingClientRect().top + ol.clientTop;
  const seq = [...ol.children].filter((el) => el !== drag.row);
  const rows = seq.filter((el) => el.classList.contains("ch"));
  let idx = rows.length;
  for (let k = 0; k < rows.length; k++) { if (y < top + rows[k].offsetTop + rows[k].offsetHeight / 2) { idx = k; break; } }
  const cur = seq.indexOf(drag.ph);
  if (cur === idx) return;
  shift(ol, () => ol.insertBefore(drag.ph, rows[idx] || null));
  // the ghost, the gap and every other choice already show the numbers they will have
  drag.k = idx;
  drag.ph.dataset.n = choiceName(idx + 1);
  $(".ch-n", drag.ghost).textContent = idx + 1;
  $(".ch-o", drag.ghost).textContent = choiceName(idx + 1);
  let n = 0;
  for (const el of ol.children) {
    if (el === drag.row) continue;
    n++;
    if (el.classList.contains("ch")) { $(".ch-n", el).textContent = n; $(".ch-o", el).textContent = choiceName(n); }
  }
  buzz(3);
}
// quick FLIP for rows making room for the placeholder
function shift(ol, fn) {
  if (REDUCED) { fn(); return; }
  const els = $$(".ch:not(.dragsrc), .ch-ph", ol), first = new Map(els.map((el) => [el, el.offsetTop]));
  fn();
  els.forEach((el) => {
    if (!el.isConnected) return;
    const dy = first.get(el) - el.offsetTop;
    if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 170, easing: "cubic-bezier(.2,.8,.2,1)" });
  });
}
function endDrag(cancel) {
  if (!drag) return;
  const { row, ghost, ph, code } = drag;
  cancelAnimationFrame(drag.raf);
  drag = null;
  document.body.classList.remove("dragging");
  const ol = $("#picks");
  const placed = !cancel && ph.isConnected && !!ol;
  let order = null;
  if (placed) {
    order = [];
    for (const el of ol.children) {
      if (el === ph) order.push(code);
      else if (el.classList.contains("ch") && el !== row) order.push(el.dataset.code);
    }
  }
  const finish = () => {
    ghost.remove();
    row.classList.remove("dragsrc");
    if (placed) ph.replaceWith(row); else ph.remove();
    if (order && order.join() !== S.list.join()) { buzz(10); setList(order); }
    else if (ol) paintPicks(false);
  };
  if (!ol || REDUCED) { finish(); return; }
  const to = (placed ? ph : row).getBoundingClientRect();
  ghost.animate([{ translate: ghost.style.translate || "0px 0px" }, { translate: `${to.left - parseFloat(ghost.style.left)}px ${to.top - parseFloat(ghost.style.top)}px` }],
    { duration: 170, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }).onfinish = finish;
}

/* ------------------------------------------------------------------ actions: share, picture, copy, clear */
function wireActions() {
  const share = $("#aShare");
  if (share) share.onclick = () => {
    if (!S.list.length) return toast("اختر رغباتك أول");
    const title = "رغباتي في جامعة البترول — KFUPMer";
    if (S.score == null) return shareLink(title, linkFor(false));
    choose("تضيف موزونتك للرابط؟", [["بدون الموزونة", () => shareLink(title, linkFor(false))], ["مع موزونتي", () => shareLink(title, linkFor(true))]]);
  };
  $("#aShot").onclick = () => snapshot();
  // the review step offers the same actions
  if ($("#rShare")) $("#rShare").onclick = () => $("#aShare")?.click();
  if ($("#rShot")) $("#rShot").onclick = () => snapshot($("#rShot"));
  if ($("#rCopy")) $("#rCopy").onclick = () => $("#aCopy")?.click();
  if ($("#rvGo")) $("#rvGo").onclick = approve;
  if ($("#toOdds")) $("#toOdds").onclick = () => { store.set("listMode", "odds"); lastStep = "picks"; window.dispatchEvent(new HashChangeEvent("hashchange")); };
  $("#aCopy").onclick = async () => {
    if (!codes().length) return toast("اختر رغباتك أول");
    const s = odds() ? score() : null, land = s != null ? landing(codes().map(idxOf), s) : null;
    const lines = codes().map((c, k) => { const m = byCode(c), p = land ? land[k] : null; return `${k + 1}. ${m.name} (${dcode(m)})${p != null ? ` — ${iso(p < 0.0005 ? "0%" : pct(p))}` : ""}`; });
    const text = ["رغباتي — محاكي KFUPMer (غير رسمي)", ...(s != null ? [`الموزونة: ${iso(s.toFixed(2))}`] : []), ...lines, "", linkFor(s != null)].join("\n");
    try { await navigator.clipboard.writeText(text); toast("انسخت القائمة ✓"); }
    catch {
      const t = document.createElement("textarea");
      t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); toast("انسخت القائمة ✓"); } catch { /* nothing to do */ }
      t.remove();
    }
  };
  const clr = $("#aClear");
  if (clr) clr.onclick = () => {
    if (!S.list.length) return;
    const lab = $("span", clr);
    if (!clearArm) {
      clearArm = setTimeout(() => { clearArm = 0; if (clr.isConnected) { clr.classList.remove("armed"); lab.textContent = "امسح"; } }, 3000);
      clr.classList.add("armed"); lab.textContent = "متأكد؟ اضغط مرة ثانية";
      return;
    }
    clearTimeout(clearArm); clearArm = 0;
    clr.classList.remove("armed"); lab.textContent = "امسح";
    const before = [...S.list];
    sel = null;
    setList([]);
    toast(`انمسحت القائمة <button type="button" class="undo">تراجع</button>`);
    const u = $("#toast .undo");
    if (u) u.onclick = () => { setList(before); $("#toast")?.classList.remove("on"); };
  };
}
function linkFor(withScore) {
  const list = codes(), s = score();
  return `${location.origin}/#/list?c=${list.map(encodeURIComponent).join(",")}${withScore && s != null ? `&s=${s.toFixed(2)}` : ""}`;
}
function flashSaved() {
  const el = $("#saved");
  if (!el) return;
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}

/* ------------------------------------------------------------------ step 3: the admission machine */
let mc = null, poured = false, pouring = false, wif = null, laneN = 0, raf3 = 0;
const LANES_MAX = 12;
const canRun = () => score() != null && codes().length > 0;
// where the sort stops for the current list at a given score; the last slot is "no offer"
function outcome(s = score()) {
  const list = [...codes()], idxs = list.map(idxOf), land = landing(idxs, s);
  if (!land) return null;
  const K = list.length, p = [...land];
  let best = 0;
  for (let k = 1; k < K; k++) if (p[k] > p[best]) best = k;
  return { s, list, idxs, p, K, best, atLeast: 1 - p[K], none: p[K], weak: p[best] < 0.005 };
}
// lanes in the machine: up to 12 preferences (the rest share one lane), then "no offer"
function lanesOf(o) {
  if (o.K <= LANES_MAX) return { probs: o.p.slice(), head: o.K, grouped: false };
  const head = LANES_MAX - 1, tail = o.p.slice(head, o.K).reduce((a, b) => a + b, 0);
  return { probs: [...o.p.slice(0, head), tail, o.p[o.K]], head, grouped: true };
}
const laneOfPref = (o, L, k) => (k < L.head ? k : L.head);

function paintResult() {
  const box = $("#resBody");
  if (!box) return;
  const s = score(), list = codes();
  if (s == null || !list.length) {
    teardown();
    box.innerHTML = `<div class="ps-need">${s == null ? `<button type="button" class="need" id="needS">${ICON.edit}<span>أدخل موزونتك</span></button>` : ""}${!list.length ? `<button type="button" class="need" id="needL">${I.plus}<span>أضف رغباتك</span></button>` : ""}</div>`;
    $("#needS")?.addEventListener("click", () => showStep("score", -1));
    $("#needL")?.addEventListener("click", () => { showStep("picks", -1); setTimeout(() => openPick(null), REDUCED ? 0 : 380); });
    paintSteps();
    return;
  }
  const o = S.home?.joint ? outcome(wif ?? s) : null;
  if (!o) { teardown(); box.innerHTML = `<div class="ps-wait"><i class="spin" aria-hidden="true"></i><span>نحسب…</span></div>`; return; }
  const L = lanesOf(o), n = L.probs.length;
  if (!mc || !$("#mc")) buildMachine(box);
  const changed = n !== laneN;
  paintLanes(o, L, poured);
  if (changed) { laneN = n; mc.layout(); }
  if (poured && !pouring) {
    if (changed) mc.pour(L.probs, { fast: true }).then(() => afterPour(false)); else { mc.shift(L.probs); afterPour(false); }
  } else if (!pouring) mc.reset();
  paintSteps();
}
function teardown() { mc?.destroy(); mc = null; poured = false; pouring = false; laneN = 0; }

function buildMachine(box) {
  box.innerHTML = `
    <div class="mc idle" id="mc">
      <div class="mc-top"><span class="mc-hop" aria-hidden="true"></span><span class="mc-cap">كل نقطة = نسخة منك</span><button type="button" class="chip sm mc-again" id="again" hidden>${I.play}<span>أعد</span></button></div>
      <ol class="mc-lanes" id="mcLanes"></ol>
      <canvas class="mc-cv" aria-hidden="true"></canvas>
      <button type="button" class="btn mc-go" id="runSort">${I.play}<span>شغّل الفرز</span></button>
    </div>
    <div class="wf" id="wf" hidden>
      <span class="wf-l">لو موزونتك</span>
      <input type="range" id="wfIn" aria-label="جرّب موزونة ثانية">
      <b class="wf-v num" id="wfV"></b>
      <button type="button" class="chip sm" id="wfR" hidden>رجّع</button>
    </div>
    <div id="offer"></div>`;
  mc = createMachine($("#mc"), { onCount: (k, n, fin) => { const el = $(`#mcLanes .ml[data-k="${k}"] .ml-p`); if (el && !fin) el.textContent = Math.round((n / DOTS) * 100) + "%"; } });
  laneN = 0;
  $("#runSort").onclick = () => runSort();
  $("#again").onclick = () => runSort(true);
  const inp = $("#wfIn");
  inp.addEventListener("input", () => {
    const v = +inp.value, s = score();
    wif = Math.abs(v - s) < 0.001 ? null : v;
    cancelAnimationFrame(raf3);
    raf3 = requestAnimationFrame(liveUpdate);
  });
  $("#wfR").onclick = () => { wif = null; liveUpdate(); };
}
function paintLanes(o, L, exact) {
  const ol = $("#mcLanes");
  if (!ol) return;
  const n = L.probs.length, lh = n <= 6 ? 42 : n <= 9 ? 37 : 33;
  $("#mc").style.setProperty("--lh", lh + "px");
  const rows = [];
  for (let k = 0; k < n - 1; k++) {
    if (L.grouped && k === L.head) rows.push(`<li class="ml grp" data-k="${k}"><span class="ml-l"><b class="ml-r num">+</b><span class="ml-n"><b>${L.head + 1}–${o.K}</b><small>باقي رغباتك</small></span></span><span class="ml-ch"></span><span class="ml-tr"></span><b class="ml-p num"></b></li>`);
    else { const m = byCode(o.list[k]); rows.push(`<li class="ml" data-k="${k}"><span class="ml-l"><b class="ml-r num">${k + 1}</b><span class="ml-n"><b>${esc(dcode(m))}</b><small>${esc(m.short)}</small></span></span><span class="ml-ch"></span><span class="ml-tr"></span><b class="ml-p num"></b></li>`); }
  }
  rows.push(`<li class="ml none" data-k="${n - 1}"><span class="ml-l"><b class="ml-r">×</b><span class="ml-n"><b>بدون قبول</b></span></span><span class="ml-ch"></span><span class="ml-tr"></span><b class="ml-p num"></b></li>`);
  const sig = rows.join("");
  if (ol.dataset.sig !== sig) { ol.innerHTML = sig; ol.dataset.sig = sig; }
  const bl = o.weak ? -1 : laneOfPref(o, L, o.best);
  $$(".ml", ol).forEach((li, k) => {
    const v = L.probs[k];
    $(".ml-p", li).textContent = exact ? (v < 0.0005 ? "0%" : pct(v)) : "—";
    li.classList.toggle("zero", exact && v < 0.005);
    li.classList.toggle("best", exact && k === bl);
  });
  if (exact) mc?.highlight(bl);
}
async function runSort(again = false) {
  if (!canRun() || pouring || !mc) return;
  const o = outcome(wif ?? score());
  if (!o) return;
  pouring = true;
  const L = lanesOf(o), box = $("#mc");
  box.classList.remove("idle");
  box.classList.add("on");
  $("#again").hidden = true;
  $("#offer").innerHTML = "";
  $$("#mcLanes .ml").forEach((li) => { li.classList.remove("best", "zero"); $(".ml-p", li).textContent = "0%"; });
  if (again) mc.reset();
  mc.highlight(-1);
  if (box.getBoundingClientRect().top > innerHeight * 0.5 || box.getBoundingClientRect().top < 0) box.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  await mc.pour(L.probs);
  if (!mc) return;
  poured = true; pouring = false;
  afterPour(true);
  buzz([14, 60, 18]);
  const o2 = outcome(wif ?? score());
  if (o2 && !o2.weak) mc?.burst(laneOfPref(o2, lanesOf(o2), o2.best));
  // the list or score may have changed while dots were falling
  paintResult();
}
function afterPour(anim) {
  const s = score(), o = outcome(wif ?? s);
  if (!o || !mc) return;
  const L = lanesOf(o);
  paintLanes(o, L, true);
  $("#again").hidden = false;
  $("#wf").hidden = false;
  paintWhatIf();
  drawOffer(o, anim);
  paintSteps();
}
function liveUpdate() {
  if (!mc || !poured || pouring) { paintWhatIf(); return; }
  const o = outcome(wif ?? score());
  if (!o) return;
  const L = lanesOf(o);
  if (L.probs.length !== laneN) { paintResult(); return; }
  mc.shift(L.probs);
  paintLanes(o, L, true);
  drawOffer(o, false);
  paintWhatIf();
}
function paintWhatIf() {
  const w = $("#wf"), inp = $("#wfIn"), s = score();
  if (!w || !inp || s == null) return;
  inp.min = Math.max(50, Math.floor((s - 2) * 4) / 4);
  inp.max = Math.min(100, Math.ceil((s + 2) * 4) / 4);
  inp.step = 0.05;
  if (wif == null) inp.value = s;
  $("#wfV").textContent = (wif ?? s).toFixed(2);
  w.classList.toggle("on", wif != null);
  $("#wfR").hidden = wif == null;
  const lo = +inp.min, hi = +inp.max;
  w.style.setProperty("--wp", (((wif ?? s) - lo) / (hi - lo || 1) * 100).toFixed(1) + "%");
}
function drawOffer(o, anim) {
  const box = $("#offer");
  if (!box || !o) return;
  const bm = byCode(o.list[o.best]), s = o.s, play = anim && !REDUCED;
  const safe = S.home ? S.D.majors.filter((m) => !o.list.includes(m.code) && chanceSorted(S.home.cols[idxOf(m.code)], s) >= 0.9).slice(0, 4) : [];
  box.innerHTML = `
    <div class="of${play ? " enter" : ""}${o.weak ? " weak" : ""}">
      <div class="of-top"><span class="of-k">${o.weak ? "النتيجة" : "الأرجح"}</span>${wif != null ? `<span class="of-what">بموزونة ${s.toFixed(2)}</span>` : ""}<span class="tag-unoff">محاكاة</span></div>
      ${o.weak ? `<div class="of-main"><b class="of-name">ما طلع قبول في أغلب السيناريوهات</b></div>`
      : `<div class="of-main"><span class="of-code">${esc(dcode(bm))}</span><b class="of-name">${esc(bm.name)}</b><span class="of-rank">${choiceName(o.best + 1)}</span></div>`}
      <div class="of-nums">
        ${o.weak ? "" : `<div><b class="num" id="ofP">${pct(o.p[o.best])}</b><span>يوقف عندها</span></div>`}
        <div><b class="num" id="ofA">${pct(o.atLeast)}</b><span>تنقبل في وحدة</span></div>
        <div class="${o.none >= 0.1 ? "risk" : ""}"><b class="num">${o.none < 0.0005 ? "0%" : pct(o.none)}</b><span>بدون قبول</span></div>
      </div>
      ${o.none >= 0.1 && safe.length ? `<div class="of-tip">${ICON.warn}<span>أضف أمان:</span><div class="tip-chips">${safe.map((m) => `<button type="button" class="chip sm" data-add="${esc(m.code)}">${I.plus}<span>${esc(m.short)}</span><b class="num">${pct(chanceSorted(S.home.cols[idxOf(m.code)], s))}</b></button>`).join("")}</div></div>` : ""}
      <details class="opts"><summary>لو طلع لك عرض في البوابة${ICON.down}</summary>
        <div class="opt ok"><i>${I.check}</i><div><b>أوافق</b><p>تثبّت مقعدك، وتبقى تنتظر رغباتك الأعلى.</p></div></div>
        <div class="opt wait"><i>${I.clock}</i><div><b>لا أوافق</b><p>تنتظر رغبة أعلى بس. مخاطرة.</p></div></div>
        <div class="opt no"><i>${ICON.x}</i><div><b>لا أريد الالتحاق</b><p>ينسحب طلبك نهائياً.</p></div></div>
      </details>
      <div class="of-acts"><button type="button" class="chip" id="ofShot">${I.camera}<span>صوّر نتيجتك</span></button></div>
      <p class="of-note">محاكاة غير رسمية، مو نتيجة القبول.</p>
    </div>`;
  smoothDetails(box);
  $("#ofShot", box).onclick = () => snapshot($("#ofShot", box));
  $$("[data-add]", box).forEach((b) => b.onclick = () => { const c = b.dataset.add; add(c, null); toast(`انضاف ${esc(byCode(c).short)} لآخر قائمتك`); });
  if (play) {
    const p1 = $("#ofP"), p2 = $("#ofA");
    if (p1) { p1.dataset.v = "0"; setNum(p1, o.p[o.best] * 100, 0, 900, (v) => (o.p[o.best] >= 0.995 && v >= 99.4 ? "99+%" : Math.round(v) + "%")); }
    if (p2) { p2.dataset.v = "0"; setNum(p2, o.atLeast * 100, 0, 900, (v) => (o.atLeast >= 0.995 && v >= 99.4 ? "99+%" : Math.round(v) + "%")); }
    setTimeout(() => $(".of", box)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 260);
  }
}
/* ------------------------------------------------------------------ picture of the list */
async function snapshot(trigger) {
  const list = codes();
  if (!list.length) return toast("أضف رغباتك أول");
  const btn = trigger || $("#aShot");
  if (btn) btn.disabled = true;
  try {
    const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';
    try { await Promise.all([document.fonts.load(`700 30px ${FONT}`), document.fonts.load(`400 30px ${FONT}`)]); } catch { /* falls back to a system font */ }
    const s = odds() ? score() : null;
    const r = s != null && S.home?.joint ? outcome(s) : null;
    const W = 1080, PAD = 64, ROW = 66, n = list.length;
    const Ls = r ? lanesOf(r) : null, resH = r ? 150 + Ls.probs.length * 46 : 0;
    const top = 250, H = top + n * ROW + resH + 190;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    x.fillStyle = "#F3F0E7"; x.fillRect(0, 0, W, H);
    // card with the cartoon offset shadow
    rr(x, 40, 40, W - 72, H - 72, 36); x.fillStyle = "#293B36"; x.fill();
    rr(x, 30, 30, W - 72, H - 72, 36); x.fillStyle = "#FFFDF8"; x.fill(); x.lineWidth = 5; x.strokeStyle = "#293B36"; x.stroke();
    // faint watermark so the picture always reads as a simulation
    x.save(); x.translate(W / 2, H / 2); x.rotate(-0.42); x.fillStyle = "rgba(18,60,50,.05)"; x.font = `700 56px ${FONT}`; x.textAlign = "center"; x.direction = "rtl";
    for (let yy = -H; yy < H; yy += 190) x.fillText("محاكاة غير رسمية · KFUPMer", 0, yy);
    x.restore();
    const R = W - PAD - 10;
    const rtl = (align = "right") => { x.direction = "rtl"; x.textAlign = align; };
    const ltr = (align = "left") => { x.direction = "ltr"; x.textAlign = align; };
    rtl(); x.fillStyle = "#123C32"; x.font = `700 50px ${FONT}`; x.fillText("رغباتي في جامعة البترول", R, 128);
    x.fillStyle = "#6E7B74"; x.font = `400 25px ${FONT}`; x.fillText("محاكي الرغبات والقبول من KFUPMer · محاكاة غير رسمية", R, 172);
    if (s != null) {
      ltr(); x.font = `700 30px ${FONT}`;
      const t = s.toFixed(2), tw = x.measureText(t).width;
      rr(x, PAD + 10, 92, tw + 150, 56, 28); x.fillStyle = "#D5B779"; x.fill(); x.lineWidth = 3.5; x.strokeStyle = "#293B36"; x.stroke();
      x.fillStyle = "#293B36"; x.fillText(t, PAD + 30, 131);
      rtl(); x.font = `700 22px ${FONT}`; x.fillText("الموزونة", PAD + 148 + tw, 128);
    }
    ltr(); x.fillStyle = "#8A958F"; x.font = `400 20px ${FONT}`; x.fillText(new Date().toLocaleDateString("en-GB"), PAD + 14, 184);
    let y = top - 30;
    list.forEach((code, k) => {
      const m = byCode(code), isBest = r && k === r.best && !r.weak, rh = ROW - 10, mid = y + rh / 2;
      rr(x, PAD, y, W - 2 * PAD, rh, 16);
      x.fillStyle = isBest ? "#F4E7C5" : k % 2 ? "#F7F5EE" : "#EEF3EF"; x.fill();
      if (isBest) { x.lineWidth = 3; x.strokeStyle = "#B8975A"; x.stroke(); }
      x.beginPath(); x.arc(R - 18, mid, 20, 0, Math.PI * 2); x.fillStyle = "#123C32"; x.fill();
      ltr("center"); x.fillStyle = "#FFFDF8"; x.font = `700 22px ${FONT}`; x.fillText(String(k + 1), R - 18, mid + 8);
      rtl(); x.fillStyle = "#293B36";
      let fs = 28; x.font = `700 ${fs}px ${FONT}`;
      const maxW = W - 2 * PAD - 320;
      while (x.measureText(m.name).width > maxW && fs > 18) { fs -= 1; x.font = `700 ${fs}px ${FONT}`; }
      x.fillText(m.name, R - 54, mid + 10);
      const nw = x.measureText(m.name).width;
      ltr("right"); x.fillStyle = "#8A958F"; x.font = `700 18px ${FONT}`; x.fillText(dcode(m), R - 68 - nw, mid + 7);
      if (s != null) {
        const p = r ? r.p[k] : chance(code, s), cls = classify(m, s), t = p == null ? "…" : p < 0.0005 ? "0%" : pct(p);
        ltr(); x.font = `700 22px ${FONT}`;
        const tw = x.measureText(t).width;
        rr(x, PAD + 14, y + 11, tw + 28, rh - 22, 14);
        x.fillStyle = cls === "above" ? "#123C32" : cls === "within" ? "#D5B779" : "#EFEBE1"; x.fill(); x.lineWidth = 2; x.strokeStyle = "#293B36"; x.stroke();
        x.fillStyle = cls === "above" ? "#F3F0E7" : "#293B36"; x.fillText(t, PAD + 28, mid + 8);
        if (isBest) { rtl("left"); x.fillStyle = "#8C6E33"; x.font = `700 19px ${FONT}`; x.fillText("الأرجح", PAD + 58 + tw, mid + 7); }
      }
      y += ROW;
    });
    if (r) {
      // the admission machine, as on the page: every dot is a simulated season
      const L = Ls, nl = L.probs.length, ph = resH - 26, py = y + 10, bm = byCode(r.list[r.best]);
      rr(x, PAD + 8, py + 8, W - 2 * PAD, ph, 26); x.fillStyle = "#293B36"; x.fill();
      rr(x, PAD, py, W - 2 * PAD, ph, 26); x.fillStyle = "#123C32"; x.fill(); x.lineWidth = 4; x.strokeStyle = "#293B36"; x.stroke();
      // Arabic label right-aligned, then the number drawn left-to-right beside it (canvas ignores bidi isolates)
      const pair = (label, value, yy, font, col) => {
        rtl(); x.font = font; x.fillStyle = col; x.fillText(label, R - 20, yy);
        if (value) { const w = x.measureText(label).width; ltr("right"); x.fillText(value, R - 20 - w - 10, yy); }
      };
      if (r.weak) pair("ما طلع قبول في أغلب السيناريوهات", "", py + 54, `700 31px ${FONT}`, "#F3F0E7");
      else pair(`الأرجح: ${bm.short} · الخيار ${r.best + 1} ·`, pct(r.p[r.best]), py + 54, `700 31px ${FONT}`, "#F3F0E7");
      pair("كل نقطة = نسخة منك · تنقبل في وحدة من رغباتك:", pct(r.atLeast), py + 92, `400 21px ${FONT}`, "rgba(243,240,231,.72)");
      const dots = allocDots(L.probs), bl = r.weak ? -1 : laneOfPref(r, L, r.best);
      const ly0 = py + 116, lh = 46, trayR = R - 190, trayL = PAD + 96, rows = 4, pitch = Math.min(9, (trayR - trayL) / 50), dr = pitch * 0.36;
      for (let k = 0; k < nl; k++) {
        const cy = ly0 + k * lh + lh / 2, none = k === nl - 1, grp = L.grouped && k === L.head, best = k === bl;
        if (best) { rr(x, PAD + 14, cy - lh / 2 + 3, W - 2 * PAD - 28, lh - 6, 12); x.fillStyle = "rgba(213,183,121,.18)"; x.fill(); x.lineWidth = 2; x.strokeStyle = "rgba(213,183,121,.8)"; x.stroke(); }
        x.beginPath(); x.arc(R - 34, cy, 15, 0, Math.PI * 2); x.fillStyle = best ? "#D5B779" : "rgba(243,240,231,.15)"; x.fill();
        ltr("center"); x.fillStyle = best ? "#293B36" : "#F3F0E7"; x.font = `700 17px ${FONT}`; x.fillText(none ? "×" : grp ? "+" : String(k + 1), R - 34, cy + 6);
        const label = none ? "بدون قبول" : grp ? `${L.head + 1}–${r.K}` : dcode(byCode(r.list[k]));
        if (none || grp) rtl(); else ltr("right");
        x.fillStyle = "#F3F0E7"; x.font = `700 20px ${FONT}`; x.fillText(label, R - 60, cy + 7);
        rr(x, trayL, cy - 19, trayR - trayL, 38, 9); x.fillStyle = "rgba(243,240,231,.06)"; x.fill();
        x.fillStyle = none ? "#9DB1A6" : best ? "#FFE4A3" : "#D6B877";
        const y0 = cy - (rows * pitch) / 2;
        for (let d = 0; d < dots[k]; d++) { x.beginPath(); x.arc(trayR - (Math.floor(d / rows) + 0.5) * pitch, y0 + ((d % rows) + 0.5) * pitch, dr, 0, Math.PI * 2); x.fill(); }
        const v = L.probs[k];
        ltr("left"); x.fillStyle = best ? "#FFE4A3" : "rgba(243,240,231,.85)"; x.font = `700 21px ${FONT}`; x.fillText(v < 0.0005 ? "0%" : pct(v), PAD + 22, cy + 7);
      }
    }
    rtl(); x.fillStyle = "#6E7B74"; x.font = `400 20px ${FONT}`;
    x.fillText("موقع مستقل وغير رسمي، ولا يمثل جامعة الملك فهد للبترول والمعادن. النسب تقديرية وليست ضمان قبول.", R, H - 118);
    ltr(); x.fillStyle = "#123C32"; x.font = `700 24px ${FONT}`; x.fillText(SITE, PAD + 10, H - 80);
    rtl(); x.fillStyle = "#8A958F"; x.font = `400 20px ${FONT}`; x.fillText(s != null ? "الترتيب والنسب من محاكاة مونت كارلو" : "ترتيب رغباتك", R, H - 80);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
    if (!blob) throw new Error("toBlob");
    const file = new File([blob], "KFUPMer-raghabati.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia("(pointer: coarse)").matches) {
      try { await navigator.share({ files: [file], title: "رغباتي — KFUPMer" }); return; }
      catch (e) { if (e?.name === "AbortError") return; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "KFUPMer-raghabati.png";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    toast("انحفظت صورة القائمة ✓");
  } catch {
    toast("ما قدرنا نجهز الصورة، جرّب مرة ثانية");
  } finally {
    if (btn) btn.disabled = false;
  }
}
function allocDots(ps) {
  const raw = ps.map((p) => p * DOTS), out = raw.map(Math.floor);
  let left = DOTS - out.reduce((a, b) => a + b, 0);
  raw.map((v, k) => ({ k, f: v - Math.floor(v) })).sort((a, b) => b.f - a.f).forEach(({ k }) => { if (left > 0) { out[k]++; left--; } });
  return out;
}
function rr(x, X, Y, w, h, r) {
  x.beginPath();
  x.moveTo(X + r, Y); x.lineTo(X + w - r, Y); x.quadraticCurveTo(X + w, Y, X + w, Y + r);
  x.lineTo(X + w, Y + h - r); x.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h);
  x.lineTo(X + r, Y + h); x.quadraticCurveTo(X, Y + h, X, Y + h - r);
  x.lineTo(X, Y + r); x.quadraticCurveTo(X, Y, X + r, Y);
  x.closePath();
}
