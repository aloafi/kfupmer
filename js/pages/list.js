// Preference simulator: the same flow as ordering majors in the application portal (add with +, drag to order,
// up to 30), in the KFUPMer look, then a simulated sorting result from the joint Monte Carlo forecast.
import { S, listen, setList, setScore, onLeave } from "../state.js";
import { $, $$, esc, gl, STAR, ICON, chanceSorted, setNum, toast, shareLink, footer, dcode, CLS, flip, REDUCED, wait, smoothDetails } from "../ui.js";
import { classify } from "../stats.js";
import { jointSim } from "../sim.js";

const MAX = 30;
const SITE = "kfupmer-2027.vercel.app";
const SEG = ["#123C32", "#2E5A4C", "#4F7A69", "#7D9B8B", "#A9BFB3", "#C9D6CE", "#D5B779", "#E2CB98", "#EFE2C2"];
const sv = (b, vb = "0 0 24 24") => `<svg viewBox="${vb}" aria-hidden="true">${b}</svg>`;
const I = {
  move: sv(`<path d="M12 2.5v19M2.5 12h19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M9 5.5L12 2.5l3 3M9 18.5l3 3 3-3M5.5 9L2.5 12l3 3M18.5 9l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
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

let shared = null, jobT = 0, jobN = 0, res = null, resShown = false, scanning = false, drag = null, clearArm = 0, pendingPop = null;
const byCode = (c) => S.D.majors.find((m) => m.code === c);
const idxOf = (c) => S.D.majors.findIndex((m) => m.code === c);
const codes = () => (shared ? shared.codes : S.list);
const score = () => (shared && shared.s != null ? shared.s : S.score);
const norm = (t) => String(t).toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
const chance = (code, s) => (S.home && s != null ? chanceSorted(S.home.cols[idxOf(code)], s) : null);
const pct = (p) => (p >= 0.995 ? "99+%" : p < 0.005 ? "<1%" : Math.round(p * 100) + "%");
const iso = (t) => `\u2066${t}\u2069`;
const countTxt = (n) => (n === 1 ? "تخصص واحد" : n === 2 ? "تخصصين" : `${n} تخصصات`);

export function renderList(app, hash) {
  shared = parseShared(hash);
  res = null; resShown = false; scanning = false; pendingPop = null;
  app.innerHTML = `
    ${shared ? `<div class="banner reveal" id="shBanner">${ICON.list}<p>هذي قائمة رغبات مشتركة${shared.s != null ? ` بموزونة <b class="num">${shared.s.toFixed(2)}</b>` : ""}. تقدر تشوف نتيجتها أو تحفظها كقائمتك.</p>
      <button class="btn sm" id="saveShared">احفظها كقائمتي</button><a class="chip" href="#/list">قائمتي أنا</a></div>` : ""}
    <section class="card ps reveal" id="ps">
      <div class="head">${STAR}${gl("psim", "", "محاكي الرغبات والقبول")}</div>
      <p class="ps-tag"><span class="tag-unoff">محاكاة غير رسمية</span>نفس طريقة ترتيب الرغبات في بوابة التقديم، والنتيجة من توقعات الموقع.</p>
      <nav class="steps" id="steps" aria-label="خطوات المحاكاة">
        <button type="button" data-s="1"><span>1. موزونتك</span></button>
        <button type="button" data-s="2"><span class="lg">2. اختيار التخصصات</span><span class="sh">2. التخصصات</span></button>
        <button type="button" data-s="3"><span class="lg">3. نتيجة الفرز</span><span class="sh">3. النتيجة</span></button>
      </nav>
      <div class="ps-score" id="psScore">
        <label for="psIn">موزونتك</label>
        <div class="score sm"><button type="button" data-d="-0.25" aria-label="أنقص">−</button><input id="psIn" type="number" inputmode="decimal" step="0.01" min="60" max="100" placeholder="85.50" aria-label="موزونتك"><button type="button" data-d="0.25" aria-label="زد">+</button></div>
        <span class="small" id="psScoreHint"></span>
      </div>
      <div class="ps-info">${I.info}<span>${shared ? "هذي القائمة للعرض فقط. احفظها كقائمتك عشان تعدّل عليها." : `رتّب التخصصات حسب رغبتك. اضغط على <i class="mini-plus">${I.plus}</i> أو اسحب التخصص لقائمتك، ورتّبها بالسحب من <i class="mini-move">${I.move}</i>.`}</span></div>
      <div class="ps-cols${shared ? " solo" : ""}">
        ${shared ? "" : `<div class="ps-col" id="availCol">
          <div class="ps-ch">${gl("avail", "", "التخصصات المتاحة")}<span class="ps-cnt" id="avN"></span></div>
          <label class="ps-search">${ICON.search}<input id="avQ" type="search" placeholder="ابحث بالاسم أو الرمز" autocomplete="off" aria-label="ابحث في التخصصات المتاحة"></label>
          <ul class="plist avail" id="avail" aria-label="التخصصات المتاحة"></ul>
        </div>`}
        <div class="ps-col" id="picksCol">
          <div class="ps-ch">${gl("picks", "", "اختياراتك")}<span class="ps-cnt" id="pkN"></span></div>
          <div class="ps-alert" id="pkMax" hidden>${I.bell}<span>وصلت للحد الأعلى من التخصصات المختارة (${MAX}).</span></div>
          <ol class="plist picks" id="picks" aria-label="اختياراتك مرتبة حسب الرغبة"></ol>
          <div class="ps-empty" id="pkEmpty" hidden><b>قائمتك فاضية.</b><br>اضغط <i class="mini-plus">${I.plus}</i> على أي تخصص من التخصصات المتاحة.</div>
          <div class="ps-acts" id="pkActs">
            ${shared ? "" : `<button type="button" class="chip" id="aShare">${ICON.share}<span>شارك الرابط</span></button>`}
            <button type="button" class="chip" id="aShot">${I.camera}<span>صوّرها</span></button>
            <button type="button" class="chip" id="aCopy">${I.copy}<span>انسخ</span></button>
            ${shared ? "" : `<button type="button" class="chip ghost" id="aClear">${I.trash}<span>امسح الكل</span></button>
            <span class="saved" id="saved">${I.check}<span>محفوظة في جهازك</span></span>`}
          </div>
        </div>
      </div>
    </section>
    <section class="card reveal ps-res" id="psRes">
      <div class="head">${STAR}${gl("result", "", "نتيجة المحاكاة")}</div>
      <div id="resBody"></div>
    </section>
    ${footer()}`;

  if (shared) {
    $("#saveShared").onclick = (e) => {
      const b = e.currentTarget;
      if (S.list.length && S.list.join() !== shared.codes.join() && !b.dataset.armed) {
        b.dataset.armed = "1"; b.textContent = "بتنستبدل قائمتك الحالية. اضغط للتأكيد";
        setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = "احفظها كقائمتي"; } }, 3500);
        return;
      }
      setList(shared.codes.slice(0, MAX));
      if (shared.s != null && S.score == null) setScore(shared.s);
      toast("حفظناها كقائمتك ⭐");
      location.hash = "#/list";
    };
  }
  wireScore();
  wireSteps();
  if (!shared) wirePicker();
  wireActions();
  paintAll(true);
  listen("list", () => { paintAll(false); flashSaved(); });
  listen("score", () => { syncScore(); paintAll(false); });
  listen("home", () => paintChips());
  onLeave(() => { clearTimeout(jobT); jobN++; endDrag(true); });
}

function parseShared(hash) {
  const q = hash.split("?")[1];
  if (!q) return null;
  const p = new URLSearchParams(q), list = (p.get("c") || "").split(",").map(decodeURIComponent).filter((c) => S.D.majors.some((m) => m.code === c));
  const uniq = [...new Set(list)].slice(0, MAX);
  if (!uniq.length) return null;
  const s = parseFloat(p.get("s"));
  return { codes: uniq, s: s >= 60 && s <= 100 ? s : null };
}

/* ------------------------------------------------------------------ step 1: score */
function wireScore() {
  const inp = $("#psIn");
  syncScore();
  inp.oninput = () => { const v = parseFloat(inp.value); if (v >= 60 && v <= 100) setScore(v); };
  $$("#psScore button[data-d]").forEach((b) => b.onclick = () => { setScore(Math.min(100, Math.max(60, (S.score ?? 85) + +b.dataset.d))); });
  if (shared && shared.s != null) { inp.disabled = true; $$("#psScore button").forEach((b) => (b.disabled = true)); }
}
function syncScore() {
  const inp = $("#psIn"), s = score();
  if (inp && document.activeElement !== inp) inp.value = s == null ? "" : s.toFixed(2);
  const h = $("#psScoreHint");
  if (h) h.textContent = shared && shared.s != null ? "موزونة صاحب القائمة" : s == null ? "اكتبها عشان تطلع فرصك ونتيجة الفرز" : "تنحفظ في جهازك وتتحدث بها كل الصفحات";
}

/* ------------------------------------------------------------------ steps bar */
function wireSteps() {
  $("#steps").onclick = (e) => {
    const b = e.target.closest("button[data-s]");
    if (!b) return;
    const s = b.dataset.s, beh = REDUCED ? "auto" : "smooth";
    if (s === "1") { $("#psScore").scrollIntoView({ behavior: beh, block: "center" }); setTimeout(() => $("#psIn")?.focus({ preventScroll: true }), 350); }
    if (s === "2") $(shared ? "#picksCol" : ".ps-cols").scrollIntoView({ behavior: beh, block: "start" });
    if (s === "3") { $("#psRes").scrollIntoView({ behavior: beh, block: "start" }); if (canRun() && !resShown) setTimeout(runSort, 450); }
  };
}
function paintSteps() {
  const done = [score() != null, codes().length > 0, resShown];
  const active = done.indexOf(false) === -1 ? 2 : done.indexOf(false);
  $$("#steps button").forEach((b, k) => {
    b.classList.toggle("done", done[k] && k !== active);
    b.classList.toggle("on", k === active);
    if (k === active) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
  });
}

/* ------------------------------------------------------------------ step 2: picker */
function availItems() {
  const q = norm($("#avQ")?.value || ""), picked = new Set(codes());
  return S.D.majors.filter((m) => !picked.has(m.code) && (!q || norm(m.name).includes(q) || norm(m.short).includes(q) || m.code.toLowerCase().includes(q)));
}
function availRow(m) {
  const li = document.createElement("li");
  li.className = "av";
  li.dataset.code = m.code;
  li.innerHTML = `<span class="av-nm">${esc(m.name)}</span><b class="av-code">${esc(dcode(m))}</b><i class="av-dot" aria-hidden="true"></i>
    <button type="button" class="av-add" aria-label="أضف ${esc(m.name)}">${I.plus}</button>`;
  return li;
}
function paintAvail(animate) {
  const ul = $("#avail");
  if (!ul) return;
  const items = availItems(), full = codes().length >= MAX;
  const render = () => {
    const have = new Map($$(".av", ul).map((li) => [li.dataset.code, li]));
    items.forEach((m) => { const li = have.get(m.code) || availRow(m); ul.appendChild(li); have.delete(m.code); });
    have.forEach((li) => li.remove());
    $(".av-none", ul)?.remove();
    if (!items.length) ul.insertAdjacentHTML("beforeend", `<li class="av-none">${$("#avQ").value ? "ما لقينا تخصص بهذا الاسم" : "أضفت كل التخصصات"}</li>`);
  };
  if (animate) flip(ul, render, 360); else render();
  $$(".av-add", ul).forEach((b) => (b.disabled = full));
  $("#avN").textContent = items.length ? `${items.length}` : "";
  paintDots();
}
function paintDots() {
  const s = score();
  $$("#avail .av").forEach((li) => {
    const dot = $(".av-dot", li), m = byCode(li.dataset.code);
    if (s == null) { dot.className = "av-dot"; li.title = ""; return; }
    const c = chance(m.code, s), cls = classify(m, s);
    dot.className = "av-dot cls-" + cls;
    li.title = c == null ? CLS[cls].t : `${CLS[cls].t} · فرصتك ${pct(c)}`;
  });
}
function pickRow(code) {
  const m = byCode(code), li = document.createElement("li");
  li.className = "pk";
  li.dataset.code = code;
  li.innerHTML = `${shared ? `<span class="pk-h ro" aria-hidden="true"></span>` : `<button type="button" class="pk-h" aria-label="رتّب ${esc(m.name)}: اسحب، أو استخدم الأسهم">${I.move}</button>`}
    <span class="pk-n num"></span><span class="pk-nm">${esc(m.name)}</span><b class="pk-code">${esc(dcode(m))}</b><span class="pk-pc" hidden></span>
    ${shared ? "" : `<button type="button" class="pk-rm" aria-label="احذف ${esc(m.name)}">${I.trash}</button>`}`;
  return li;
}
function paintPicks(animate, popCode) {
  const ol = $("#picks"), list = codes();
  const render = () => {
    const have = new Map($$(".pk", ol).map((li) => [li.dataset.code, li]));
    list.forEach((code, k) => {
      let li = have.get(code);
      const fresh = !li;
      if (fresh) li = pickRow(code);
      li.classList.remove("leaving");
      $(".pk-n", li).textContent = `${k + 1}.`;
      ol.appendChild(li);
      have.delete(code);
      if (fresh && code === popCode && !REDUCED) { li.classList.add("pop"); setTimeout(() => li.classList.remove("pop"), 900); }
    });
    have.forEach((li) => li.remove());
  };
  if (animate) flip(ol, render, 420); else render();
  $("#pkN").textContent = list.length ? countTxt(list.length) : "";
  $("#pkEmpty").hidden = list.length > 0;
  ol.hidden = !list.length;
  $("#pkMax").hidden = list.length < MAX;
  $("#pkActs").hidden = !list.length;
  paintChips();
}
function paintChips() {
  const s = score();
  $$("#picks .pk").forEach((li) => {
    const pc = $(".pk-pc", li), m = byCode(li.dataset.code);
    if (s == null) { pc.hidden = true; return; }
    const c = chance(m.code, s), cls = classify(m, s);
    pc.hidden = false;
    pc.className = "pk-pc num cls-" + cls;
    pc.textContent = c == null ? "…" : pct(c);
    pc.title = `فرصتك في هذا التخصص لوحده · ${CLS[cls].t}`;
  });
  paintDots();
}
function paintAll(first) {
  const pop = pendingPop;
  pendingPop = null;
  paintSteps();
  paintAvail(!first);
  paintPicks(!first, pop);
  paintResult();
}

function add(code, srcRow) {
  if (shared || S.list.includes(code)) return;
  if (S.list.length >= MAX) { const a = $("#pkMax"); a.hidden = false; a.classList.remove("shake"); void a.offsetWidth; a.classList.add("shake"); return; }
  if (srcRow && !REDUCED) flyTo(srcRow, code);
  pendingPop = code;
  setList([...S.list, code]);
}
function remove(code) {
  const li = $(`#picks .pk[data-code="${CSS.escape(code)}"]`), m = byCode(code);
  const go = () => setList(S.list.filter((c) => c !== code));
  toast(`انحذف ${esc(dcode(m))} من اختياراتك`);
  if (li && !REDUCED) { li.classList.add("leaving"); setTimeout(go, 190); } else go();
}
function move(code, dir) {
  const arr = [...S.list], k = arr.indexOf(code), j = k + dir;
  if (k < 0 || j < 0 || j >= arr.length) return;
  [arr[k], arr[j]] = [arr[j], arr[k]];
  setList(arr);
  requestAnimationFrame(() => $(`#picks .pk[data-code="${CSS.escape(code)}"] .pk-h`)?.focus());
}
// a small chip glides from the row into the list so the eye follows where it went
function flyTo(srcRow, code) {
  const r = srcRow.getBoundingClientRect(), ol = $("#picks");
  const target = (ol.hidden ? $("#pkEmpty") : ol).getBoundingClientRect();
  const g = document.createElement("div");
  g.className = "fly";
  g.textContent = dcode(byCode(code));
  g.style.left = r.left + r.width / 2 - 30 + "px";
  g.style.top = r.top + r.height / 2 - 14 + "px";
  document.body.appendChild(g);
  const tx = target.left + target.width / 2 - (r.left + r.width / 2);
  const ty = Math.max(60, Math.min(target.bottom - 20, innerHeight - 90)) - (r.top + r.height / 2);
  g.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${tx * 0.5}px, ${ty * 0.5 - 40}px) scale(1.1)`, opacity: 1, offset: 0.5 }, { transform: `translate(${tx}px, ${ty}px) scale(.7)`, opacity: 0 }],
    { duration: 620, easing: "cubic-bezier(.5,0,.3,1)" }).onfinish = () => g.remove();
}

function wirePicker() {
  const ul = $("#avail"), ol = $("#picks");
  $("#avQ").oninput = () => paintAvail(true);
  ul.addEventListener("click", (e) => {
    const b = e.target.closest(".av-add");
    if (b) add(b.closest(".av").dataset.code, b.closest(".av"));
  });
  ul.addEventListener("dblclick", (e) => { const li = e.target.closest(".av"); if (li && !e.target.closest(".av-add")) add(li.dataset.code, li); });
  ol.addEventListener("click", (e) => {
    const rm = e.target.closest(".pk-rm");
    if (rm) remove(rm.closest(".pk").dataset.code);
  });
  ol.addEventListener("keydown", (e) => {
    const h = e.target.closest(".pk-h");
    if (!h) return;
    const code = h.closest(".pk").dataset.code;
    if (e.key === "ArrowUp") { e.preventDefault(); move(code, -1); }
    if (e.key === "ArrowDown") { e.preventDefault(); move(code, 1); }
    if (e.key === "Delete") { e.preventDefault(); remove(code); }
  });
  // drag: by the handle inside the list (touch and mouse); whole rows from the available list (mouse and pen)
  ol.addEventListener("pointerdown", (e) => { const h = e.target.closest(".pk-h"); if (h) pointerDown(e, h.closest(".pk"), "pick"); });
  ul.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.target.closest(".av-add")) return;
    const li = e.target.closest(".av");
    if (li) pointerDown(e, li, "avail");
  });
}

/* ------------------------------------------------------------------ drag and drop */
function pointerDown(e, row, kind) {
  if (e.button > 0 || drag) return;
  if (kind === "avail" && S.list.length >= MAX) return;
  if (kind === "pick") e.preventDefault();
  const sx = e.clientX, sy = e.clientY, id = e.pointerId;
  let started = false;
  const mv = (ev) => {
    if (ev.pointerId !== id) return;
    if (!started) {
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < (kind === "pick" ? 3 : 6)) return;
      started = true;
      startDrag(row, kind, sx, sy);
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
function startDrag(row, kind, sx, sy) {
  const r = row.getBoundingClientRect(), ol = $("#picks");
  const ghost = row.cloneNode(true);
  ghost.classList.add("drag-ghost");
  ghost.classList.remove("pop", "leaving");
  ghost.removeAttribute("title");
  Object.assign(ghost.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
  document.body.appendChild(ghost);
  const ph = document.createElement("li");
  ph.className = "pk-ph";
  ph.setAttribute("aria-hidden", "true");
  ph.style.height = (kind === "pick" ? r.height : ($(".pk", ol)?.offsetHeight || 40)) + "px";
  if (kind === "pick") { row.after(ph); row.classList.add("dragsrc"); }
  drag = { row, kind, ghost, ph, ox: sx - r.left, oy: sy - r.top, x0: r.left, y0: r.top, code: row.dataset.code, lx: sx, ly: sy, raf: 0 };
  document.body.classList.add("dragging");
  if (!REDUCED) ghost.animate([{ transform: "scale(1) rotate(0deg)" }, { transform: "scale(1.03) rotate(-.6deg)" }], { duration: 140, fill: "forwards" });
  const loop = () => {
    if (!drag) return;
    const edge = 90, bottomEdge = innerHeight - (matchMedia("(max-width: 760px)").matches ? 160 : 80);
    let v = 0;
    if (drag.ly < edge) v = -Math.ceil((edge - drag.ly) / 6);
    else if (drag.ly > bottomEdge) v = Math.ceil((drag.ly - bottomEdge) / 6);
    if (v) { window.scrollBy(0, v); dragMove(drag.lx, drag.ly); }
    drag.raf = requestAnimationFrame(loop);
  };
  drag.raf = requestAnimationFrame(loop);
}
function dragMove(x, y) {
  if (!drag) return;
  drag.lx = x; drag.ly = y;
  drag.ghost.style.translate = `${x - drag.ox - drag.x0}px ${y - drag.oy - drag.y0}px`;
  const ol = $("#picks"), col = $("#picksCol"), zone = col.getBoundingClientRect();
  const inside = x > zone.left - 24 && x < zone.right + 24 && y > zone.top - 30 && y < zone.bottom + 50;
  if (drag.kind === "avail" && !inside) {
    if (drag.ph.isConnected) shift(ol, () => drag.ph.remove());
    col.classList.remove("drop");
    ol.hidden = !S.list.length;
    $("#pkEmpty").hidden = S.list.length > 0;
    return;
  }
  if (drag.kind === "avail") { col.classList.add("drop"); ol.hidden = false; $("#pkEmpty").hidden = true; }
  // positions from layout (offsetTop), so rows that are still animating don't make the target jump
  const top = ol.getBoundingClientRect().top + ol.clientTop;
  const seq = [...ol.children].filter((el) => el !== drag.row);
  const rows = seq.filter((el) => el.classList.contains("pk"));
  let idx = rows.length;
  for (let k = 0; k < rows.length; k++) { if (y < top + rows[k].offsetTop + rows[k].offsetHeight / 2) { idx = k; break; } }
  const cur = drag.ph.isConnected ? seq.indexOf(drag.ph) : -1;
  if (cur === idx) return;
  shift(ol, () => ol.insertBefore(drag.ph, rows[idx] || null));
}
// quick FLIP for rows making room for the placeholder
function shift(ol, fn) {
  if (REDUCED) { fn(); return; }
  const els = $$(".pk:not(.dragsrc), .pk-ph", ol), first = new Map(els.map((el) => [el, el.offsetTop]));
  fn();
  els.forEach((el) => {
    if (!el.isConnected) return;
    const dy = first.get(el) - el.offsetTop;
    if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 170, easing: "cubic-bezier(.2,.8,.2,1)" });
  });
}
function endDrag(cancel) {
  if (!drag) return;
  const { row, kind, ghost, ph, code } = drag;
  cancelAnimationFrame(drag.raf);
  drag = null;
  document.body.classList.remove("dragging");
  $("#picksCol")?.classList.remove("drop");
  const ol = $("#picks");
  const placed = !cancel && ph.isConnected && !!ol;
  let order = null;
  if (placed) {
    order = [];
    for (const el of ol.children) {
      if (el === ph) order.push(code);
      else if (el.classList.contains("pk") && el !== row) order.push(el.dataset.code);
    }
  }
  const finish = () => {
    ghost.remove();
    if (kind === "pick") { row.classList.remove("dragsrc"); if (placed) ph.replaceWith(row); else ph.remove(); }
    else ph.remove();
    if (order && order.join() !== S.list.join()) { if (kind === "avail") pendingPop = code; setList(order.slice(0, MAX)); }
    else if (ol) paintPicks(false);
  };
  if (!ol || REDUCED) { finish(); return; }
  const to = (placed ? ph : row).getBoundingClientRect();
  const a = ghost.animate([{ translate: ghost.style.translate || "0px 0px", opacity: 1 }, { translate: `${to.left - parseFloat(ghost.style.left)}px ${to.top - parseFloat(ghost.style.top)}px`, opacity: placed || kind === "pick" ? 1 : 0 }],
    { duration: 160, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" });
  a.onfinish = finish;
}

/* ------------------------------------------------------------------ actions: share, picture, copy, clear */
function wireActions() {
  const share = $("#aShare");
  if (share) share.onclick = () => {
    if (!S.list.length) return toast("أضف رغباتك أول");
    const title = "رغباتي في جامعة البترول — KFUPMer";
    if (S.score == null) return shareLink(title, linkFor(false));
    choose("تضيف موزونتك للرابط؟", [["مع موزونتي", () => shareLink(title, linkFor(true))], ["بدون الموزونة", () => shareLink(title, linkFor(false))]]);
  };
  $("#aShot").onclick = () => snapshot();
  $("#aCopy").onclick = async () => {
    if (!codes().length) return toast("أضف رغباتك أول");
    const s = score(), lines = codes().map((c, k) => { const m = byCode(c), p = chance(c, s); return `${k + 1}. ${m.name} (${dcode(m)})${p != null ? ` — ${iso(pct(p))}` : ""}`; });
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
      clearArm = setTimeout(() => { clearArm = 0; if (clr.isConnected) { clr.classList.remove("armed"); lab.textContent = "امسح الكل"; } }, 3000);
      clr.classList.add("armed"); lab.textContent = "متأكد؟ اضغط مرة ثانية";
      return;
    }
    clearTimeout(clearArm); clearArm = 0;
    clr.classList.remove("armed"); lab.textContent = "امسح الكل";
    setList([]);
    toast("انمسحت القائمة");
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
// small two-choice sheet instead of a browser dialog
function choose(title, opts) {
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab" aria-hidden="true"></div><h3>${esc(title)}</h3>
    <div class="sheet-acts">${opts.map(([t], k) => `<button class="btn${k ? " ghost" : ""}" data-k="${k}">${esc(t)}</button>`).join("")}</div></div>`;
  document.body.appendChild(bg);
  const close = () => { bg.classList.remove("on"); setTimeout(() => bg.remove(), 300); document.removeEventListener("keydown", onKey); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  requestAnimationFrame(() => bg.classList.add("on"));
  bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
  $$("button[data-k]", bg).forEach((b) => b.onclick = () => { close(); opts[+b.dataset.k][1](); });
  setTimeout(() => $("button[data-k]", bg)?.focus(), 200);
}

/* ------------------------------------------------------------------ step 3: simulated sorting result */
const canRun = () => score() != null && codes().length > 0;
const key = () => `${score()}|${codes().join(",")}|${S.homeOpts.comp}|${S.homeOpts.p2}`;
async function compute() {
  const s = score(), list = [...codes()], k0 = key();
  const idxs = list.map(idxOf);
  const { out, M } = await jointSim(idxs, S.homeOpts);
  const runs = out.length / M, land = new Array(M + 1).fill(0), marg = new Array(M).fill(0);
  for (let r = 0; r < runs; r++) {
    let hit = -1;
    for (let k = 0; k < M; k++) {
      if (s >= out[r * M + k]) { marg[k]++; if (hit < 0) hit = k; }
    }
    land[hit < 0 ? M : hit]++;
  }
  const p = land.map((v) => v / runs);
  const best = p.slice(0, M).reduce((b, v, k) => (v > p[b] ? k : b), 0);
  return { s, list, idxs, p, marg: marg.map((v) => v / runs), atLeast: 1 - p[M], best, key: k0 };
}

function paintResult() {
  const box = $("#resBody");
  if (!box) return;
  const s = score(), list = codes();
  if (s == null || !list.length) {
    resShown = false; res = null;
    box.innerHTML = `<div class="ps-need">${s == null ? "<p><b>اكتب موزونتك</b> فوق في الخطوة الأولى.</p>" : ""}${!list.length ? "<p><b>أضف رغباتك</b> ورتّبها، وبعدها شغّل الفرز.</p>" : ""}</div>`;
    paintSteps();
    return;
  }
  if (!box.querySelector(".ps-run")) {
    box.innerHTML = `
      <div class="ps-run"><button type="button" class="btn" id="runSort">${I.play}<span>شغّل الفرز</span></button><p class="small" id="runTxt"></p></div>
      <p class="small scan-cap" id="scanCap" hidden>النسبة جنب كل رغبة = احتمال إن الفرز يوقف عندها.</p>
      <ol class="scan" id="scan" hidden></ol>
      <div id="offer"></div>`;
    $("#runSort").onclick = () => runSort();
  }
  $("#runTxt").innerHTML = `الفرز يمر على رغباتك بالترتيب، وأول رغبة حدّها أقل من موزونتك أو يساويها هي اللي تنقبل فيها. <b>${countTxt(list.length)}</b> · موزونة <span class="num">${s.toFixed(2)}</span>`;
  if (resShown && !scanning) {
    clearTimeout(jobT);
    const n = ++jobN;
    jobT = setTimeout(async () => {
      const r = await compute();
      if (n !== jobN || !$("#scan")) return;
      res = r;
      drawScan(false);
      drawOffer(false);
    }, 260);
  }
}
async function runSort() {
  if (!canRun() || scanning) return;
  scanning = true;
  const btn = $("#runSort");
  btn.disabled = true;
  $("span", btn).textContent = "يفرز…";
  const n = ++jobN;
  let r;
  try { r = await compute(); } catch { r = null; }
  if (!r || n !== jobN || !$("#scan")) { scanning = false; if (btn.isConnected) { btn.disabled = false; $("span", btn).textContent = "شغّل الفرز"; } return; }
  res = r;
  resShown = true;
  paintSteps();
  $("#offer").innerHTML = "";
  await drawScan(true);
  if (!$("#offer")) { scanning = false; return; }
  drawOffer(true);
  scanning = false;
  if (btn.isConnected) { btn.disabled = false; $("span", btn).textContent = "أعد الفرز"; }
  if (res.key !== key()) paintResult();
}
async function drawScan(animate) {
  const ol = $("#scan"), r = res, M = r.list.length;
  ol.hidden = false;
  $("#scanCap").hidden = false;
  ol.innerHTML = r.list.map((c, k) => { const m = byCode(c); return `<li><span class="sn num">${k + 1}</span><span class="sm-n">${esc(m.name)} <b>${esc(dcode(m))}</b></span><span class="bar"><i></i></span><b class="pv num"></b></li>`; }).join("") +
    `<li class="none"><span class="sn">—</span><span class="sm-n">ولا وحدة من رغباتك</span><span class="bar"><i></i></span><b class="pv num"></b></li>`;
  const rows = $$("li", ol);
  const fill = (k) => {
    const li = rows[k], v = r.p[k];
    $(".bar i", li).style.width = (v > 0.0005 ? Math.max(3, v * 100) : 0) + "%";
    $(".pv", li).textContent = v <= 0 ? "0%" : pct(v);
    li.classList.toggle("no", v < 0.005);
    li.classList.toggle("best", k === r.best && k < M && v >= 0.005);
  };
  if (!animate || REDUCED) { rows.forEach((_, k) => fill(k)); return; }
  const per = Math.max(90, Math.min(280, 2400 / (M + 1)));
  if (ol.getBoundingClientRect().top > innerHeight * 0.65) ol.scrollIntoView({ behavior: "smooth", block: "center" });
  for (let k = 0; k <= M; k++) {
    if (!ol.isConnected) return;
    rows.forEach((li) => li.classList.remove("cur"));
    rows[k].classList.add("cur");
    fill(k);
    await wait(per);
  }
  rows.forEach((li) => li.classList.remove("cur"));
}
function drawOffer(animate) {
  const box = $("#offer"), r = res;
  if (!box || !r) return;
  const M = r.list.length, s = r.s, bm = byCode(r.list[r.best]), none = r.p[M], higher = r.p.slice(0, r.best).reduce((a, b) => a + b, 0);
  const weak = r.atLeast < 0.005, anim = animate && !REDUCED;
  const safe = S.home ? S.D.majors.filter((m) => !r.list.includes(m.code) && chanceSorted(S.home.cols[idxOf(m.code)], s) >= 0.9).slice(0, 4) : [];
  box.innerHTML = `
    <div class="offer${anim ? " enter" : ""}">
      <div class="offer-h">${I.bell}<span>العرض المتوقع</span><span class="tag-unoff">محاكاة</span></div>
      <div class="offer-b">
        ${weak ? `<p class="lead-o">بموزونتك <span class="num">${s.toFixed(2)}</span> ما ظهر لك قبول في أغلب السيناريوهات. أضف تخصصات حدها أقل في آخر قائمتك.</p>`
        : `<p class="lead-o">الأرجح يطلع لك عرض قبول في:</p>
           <div class="ob-row"><span class="ob">${esc(bm.name)}</span><span class="ob-meta">رغبتك رقم <b class="num">${r.best + 1}</b> · بنسبة <b class="num" id="obP">0%</b></span></div>`}
        <div class="ofacts">
          <div><b class="num" id="obA">0%</b><span>تنقبل في وحدة من رغباتك</span></div>
          ${r.best > 0 && !weak ? `<div><b class="num">${pct(higher)}</b><span>في رغبة أعلى من هذي</span></div>` : ""}
          <div class="${none >= 0.1 ? "risk" : ""}"><b class="num">${pct(none)}</b><span>ولا وحدة</span></div>
        </div>
        <div class="stack" id="stack" aria-hidden="true">${r.p.map((v, k) => ({ v, k })).filter((o) => o.v > 0.0005).map(({ v, k }) => `<i style="--w:${(v * 100).toFixed(2)}%;background:${k === M ? "repeating-linear-gradient(45deg,#EDEAE2 0 6px,#E0DBD0 6px 12px)" : SEG[k % SEG.length]}" title="${k === M ? "ولا وحدة" : `رغبة ${k + 1}`}: ${pct(v)}"></i>`).join("")}</div>
        ${none >= 0.1 && safe.length ? `<div class="ps-tip">${ICON.warn}<div><b>احتمال ما يطلع لك شي ${pct(none)}.</b> أضف تخصصات أمان في آخر قائمتك، مثل:
          <div class="tip-chips">${safe.map((m) => `<button type="button" class="chip" data-add="${esc(m.code)}">${I.plus}<span>${esc(m.short)}</span><span class="num">${pct(chanceSorted(S.home.cols[idxOf(m.code)], s))}</span></button>`).join("")}</div></div></div>` : ""}
        <details class="opts"><summary>لو طلع لك عرض في البوابة، وش معنى الخيارات الثلاثة؟${ICON.down}</summary>
          <div class="opt ok"><i>${I.check}</i><div><b>أوافق على التخصص</b><p>تثبّت قبولك فيه، ويبقى عندك فرصة تترقّى لرغبة أعلى في قائمتك إذا توفّر مقعد قبل بداية الدراسة.</p></div></div>
          <div class="opt wait"><i>${I.clock}</i><div><b>لا أوافق على التخصص</b><p>ما يُعرض عليك هذا التخصص ولا اللي بعده في قائمتك، وتبقى تنتظر رغبة أعلى. هذا الخيار يقلّل فرصتك في القبول.</p></div></div>
          <div class="opt no"><i>${ICON.x}</i><div><b>لا أريد الالتحاق هذه السنة</b><p>يتوقف طلبك نهائياً، وما تقدر تتراجع عن القرار.</p></div></div>
          <p class="small">شرح مبسّط لخيارات البوابة الرسمية. الرسوم والمواعيد والتفاصيل الدقيقة تجدها في البوابة نفسها.</p>
        </details>
        <p class="small">النسب من محاكاة غير رسمية للحدود النهائية، مو نتيجة حقيقية ولا ضمان. العرض الأول في البوابة ممكن يكون أقل من هذا ويترقّى بعدين.</p>
      </div>
    </div>`;
  smoothDetails(box);
  $$("[data-add]", box).forEach((b) => b.onclick = () => { const c = b.dataset.add; add(c, null); toast(`انضاف ${esc(byCode(c).short)} لآخر قائمتك`); });
  const dur = anim ? 900 : 0;
  if (!weak) { const el = $("#obP"); el.dataset.v = "0"; setNum(el, r.p[r.best] * 100, 0, dur, (v) => Math.round(v) + "%"); }
  const a = $("#obA");
  a.dataset.v = "0";
  setNum(a, r.atLeast * 100, 0, dur, (v) => (r.atLeast >= 0.995 && v >= 99.4 ? "99+%" : Math.round(v) + "%"));
  requestAnimationFrame(() => $$("#stack i").forEach((el, j) => setTimeout(() => el.classList.add("on"), anim ? 200 + j * 70 : 0)));
  if (anim) setTimeout(() => $(".offer", box)?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 250);
}

/* ------------------------------------------------------------------ picture of the list */
async function snapshot() {
  const list = codes();
  if (!list.length) return toast("أضف رغباتك أول");
  const btn = $("#aShot");
  btn.disabled = true;
  try {
    const FONT = '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, sans-serif';
    try { await Promise.all([document.fonts.load(`700 30px ${FONT}`), document.fonts.load(`400 30px ${FONT}`)]); } catch { /* falls back to a system font */ }
    const s = score();
    let r = res && res.key === key() ? res : null;
    if (!r && s != null) { try { r = await compute(); } catch { r = null; } }
    const W = 1080, PAD = 64, ROW = 66, n = list.length;
    const top = 250, resH = r ? 210 : 0, H = top + n * ROW + resH + 190;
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
      const m = byCode(code), isBest = r && k === r.best && r.p[k] >= 0.005, rh = ROW - 10, mid = y + rh / 2;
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
        const p = r ? r.marg[k] : chance(code, s), cls = classify(m, s), t = p == null ? "…" : pct(p);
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
      y += 6;
      rr(x, PAD, y, W - 2 * PAD, resH - 30, 20); x.fillStyle = "#F7F5EE"; x.fill(); x.lineWidth = 3; x.strokeStyle = "#293B36"; x.stroke();
      const bm = byCode(r.list[r.best]);
      rtl(); x.fillStyle = "#123C32"; x.font = `700 28px ${FONT}`;
      x.fillText(r.atLeast < 0.005 ? "النتيجة المتوقعة: ما ظهر قبول في أغلب السيناريوهات" : `النتيجة المتوقعة: ${bm.short} (رغبة ${iso(r.best + 1)}) بنسبة ${iso(pct(r.p[r.best]))}`, R - 14, y + 52);
      x.fillStyle = "#55625C"; x.font = `400 23px ${FONT}`;
      x.fillText(`تنقبل في وحدة من رغباتك: ${iso(pct(r.atLeast))} · ولا وحدة: ${iso(pct(r.p[r.list.length]))}`, R - 14, y + 94);
      const bx = PAD + 24, bw = W - 2 * PAD - 48, by = y + 120, bh = 30;
      x.save(); rr(x, bx, by, bw, bh, 15); x.clip();
      let cx = bx + bw;
      r.p.forEach((v, k) => { const w = v * bw; if (w < 0.5) return; x.fillStyle = k === r.list.length ? "#E0DBD0" : SEG[k % SEG.length]; x.fillRect(cx - w, by, w, bh); cx -= w; });
      x.restore(); rr(x, bx, by, bw, bh, 15); x.lineWidth = 2.5; x.strokeStyle = "#293B36"; x.stroke();
    }
    rtl(); x.fillStyle = "#6E7B74"; x.font = `400 20px ${FONT}`;
    x.fillText("موقع مستقل وغير رسمي، ولا يمثل جامعة الملك فهد للبترول والمعادن. النسب تقديرية وليست ضمان قبول.", R, H - 118);
    ltr(); x.fillStyle = "#123C32"; x.font = `700 24px ${FONT}`; x.fillText(SITE, PAD + 10, H - 80);
    rtl(); x.fillStyle = "#8A958F"; x.font = `400 20px ${FONT}`; x.fillText("الترتيب والنسب من محاكاة مونت كارلو", R, H - 80);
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
    btn.disabled = false;
  }
}
function rr(x, X, Y, w, h, r) {
  x.beginPath();
  x.moveTo(X + r, Y); x.lineTo(X + w - r, Y); x.quadraticCurveTo(X + w, Y, X + w, Y + r);
  x.lineTo(X + w, Y + h - r); x.quadraticCurveTo(X + w, Y + h, X + w - r, Y + h);
  x.lineTo(X + r, Y + h); x.quadraticCurveTo(X, Y + h, X, Y + h - r);
  x.lineTo(X, Y + r); x.quadraticCurveTo(X, Y, X + r, Y);
  x.closePath();
}
