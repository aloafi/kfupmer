// All majors: search, subject and chance filters, sorting, cards or a printable table, and the Monte Carlo matrix for deep dives.
import { S, store, listen, toggleList, inList, onLeave, MAX_LIST } from "../state.js";
import { $, $$, esc, f2, fmtInt, pctTxt, pctChip, gl, STAR, ICON, colorFor, chanceSorted, flip, toast, footer, dcode, CLS, REDUCED } from "../ui.js";
import { classify, counts } from "../stats.js";
import { ensureHome } from "../sim.js";
import { FIELDS, fieldOf } from "../meta.js";
import { openScoreSheet } from "../score.js";

const SCORES_FULL = Array.from({ length: 15 }, (_, i) => 83 + i * 0.5);
const SCORES_COMPACT = Array.from({ length: 8 }, (_, i) => 83 + i);
let SCORES = SCORES_FULL;
let filter = "all", field = "all", sortKey = "forecast", query = "";
let tableSort = { key: "central", dir: -1 };
const norm = (t) => String(t).toLowerCase().replace(/[ً-ٰٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
const chanceOf = (i, s) => (S.home ? chanceSorted(S.home.cols[i], s) : null);

export function renderMajors(app, hash) {
  const q = new URLSearchParams(hash.split("?")[1] || "");
  filter = ["above", "within", "below"].includes(q.get("f")) && S.score != null ? q.get("f") : "all";
  field = FIELDS.some((f) => f.id === q.get("g")) ? q.get("g") : "all";
  query = "";
  if (sortKey === "chance" && S.score == null) sortKey = "forecast";
  const view = S.view || (S.role === "exec" ? "table" : "cards");
  app.innerHTML = `
    <section class="card reveal" id="majors">
      <div class="head">${STAR}${gl("pick", "", "اختر تخصصك")}
        <div class="seg view" role="group" aria-label="طريقة العرض"><button data-v="cards" class="${view === "cards" ? "on" : ""}">بطاقات</button><button data-v="table" class="${view === "table" ? "on" : ""}">جدول</button></div></div>
      <div class="m-score" id="mScore"></div>
      <div class="tools">
        <label class="search">${ICON.search}<input type="search" id="q" placeholder="ابحث بالاسم أو الرمز" autocomplete="off" aria-label="ابحث عن تخصص"></label>
        <div class="seg" id="sort" role="group" aria-label="الترتيب">
          <button data-s="forecast">الأعلى حداً</button><button data-s="chance">فرصتي</button><button data-s="name">الاسم</button></div>
      </div>
      <div class="fchips" id="fields" role="group" aria-label="المجال"></div>
      <div class="fchips" id="fchips" role="group" aria-label="فرصتك"></div>
      <p class="mcount small" id="mcount" aria-live="polite"></p>
      <div class="grid" id="grid">${S.D.majors.map(card).join("")}</div>
      <div class="tbl-wrap" id="tblWrap" hidden></div>
      <p class="empty" id="noRes" hidden>ما لقينا تخصص بهذا البحث. <button type="button" class="lnk" id="clearF">امسح البحث والفلاتر</button></p>
    </section>
    <details class="card reveal adv-card" id="mxCard">
      <summary><span class="adv-t">${STAR}${gl("matrix", "", "مصفوفة مونت كارلو")}</span><span class="adv-s">فرصة القبول عند كل موزونة · للمتعمقين ${ICON.down}</span></summary>
      ${matrixInner()}
    </details>
    ${footer()}
    <a class="fpill" id="fpill" href="#/list" hidden>${ICON.list}<span>رغباتك</span><b class="num" id="fpN">0</b><span class="fp-go">رتّبها${ICON.next}</span></a>`;
  // the floating pill lives on the page body: the app column contains its own layout, which would pin it inside the column
  const fp = $("#fpill");
  if (fp) { document.body.appendChild(fp); onLeave(() => fp.remove()); }
  wireMajors(view);
  wireMatrix();
  paintScoreLine();
  paintPill(false);
  listen("score", () => { if (S.score == null) { filter = "all"; if (sortKey === "chance") sortKey = "forecast"; } paintScoreLine(); paintGrid(); applyGrid(true); if (!$("#tblWrap").hidden) renderTable(); paintYou(); });
  listen("home", afterSim);
  listen("list", () => { onList(); paintPill(true); });
  ensureHome((p) => $("#mprog")?.style.setProperty("--p", p));
}

/* ------------------------------------------------------------------ score line and the floating list pill */
function paintScoreLine() {
  const el = $("#mScore");
  if (!el) return;
  el.innerHTML = S.score == null
    ? `<button type="button" class="btn sm" id="msIn">${ICON.edit}<span>أدخل موزونتك</span></button><span class="small">عشان تشوف فرصتك في كل تخصص.</span>`
    : `<span class="small">موزونتك</span> <b class="num">${S.score.toFixed(2)}</b> <button type="button" class="lnk" id="msIn">عدّل</button>`;
  $("#msIn").onclick = () => openScoreSheet();
}
function paintPill(bump) {
  const p = $("#fpill");
  if (!p) return;
  const n = S.list.length;
  p.hidden = !n;
  $("#fpN").textContent = n;
  if (bump && n && !REDUCED) p.animate([{ transform: "translateX(-50%) scale(1)" }, { transform: "translateX(-50%) scale(1.08)" }, { transform: "translateX(-50%) scale(1)" }], { duration: 360, easing: "ease-out" });
}

/* ------------------------------------------------------------------ cards */
function card(m, i) {
  const on = inList(m.code), d = m.central - m.c26;
  const a = m.lower - 1, b = m.upper + 1, P = (v) => ((v - a) / (b - a)).toFixed(4);
  return `<div class="mjw" data-i="${i}" data-code="${esc(m.code)}" style="--dl:${(i * 0.02).toFixed(3)}s">
    <a class="mj" href="#/m/${encodeURIComponent(m.code)}">
      <span class="r1"><span class="code${dcode(m).length > 5 ? " long" : ""}">${esc(dcode(m))}</span>${m.c25 == null ? '<span class="new">جديد</span>' : ""}</span>
      <span class="nm">${esc(m.name)}</span>
      <span class="fc"><span>الحد المتوقع</span><b class="num">${f2(m.central)}</b><small class="num up">${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}</small></span>
      <span class="mbar" style="--lo:${P(m.lower)};--c:${P(m.central)};--hi:${P(m.upper)}" aria-hidden="true"><i class="mb-band"></i><i class="mb-dot"></i><i class="mb-you"></i></span>
      <span class="pc"></span>
    </a>
    <button type="button" class="star${on ? " on" : ""}" aria-pressed="${on}" aria-label="${on ? "شيل من رغباتي" : "أضف لرغباتي"}">${ICON.starO}${ICON.starF}</button>
  </div>`;
}
function wireMajors(view) {
  const grid = $("#grid");
  grid.hidden = view === "table";
  if (view === "table") $("#tblWrap").hidden = false;
  grid.addEventListener("click", (e) => {
    const st = e.target.closest(".star");
    if (st) { e.preventDefault(); starToggle(st.closest(".mjw").dataset.code, st); return; }
    const a = e.target.closest("a.mj");
    if (a) nameBadge(a.querySelector(".code"));
  });
  $("#q").addEventListener("input", (e) => { query = norm(e.target.value); applyGrid(); if (!$("#tblWrap").hidden) renderTable(); });
  $$("#sort button").forEach((b) => {
    b.classList.toggle("on", b.dataset.s === sortKey);
    b.onclick = () => {
      if (b.dataset.s === "chance" && S.score == null) { toast("أدخل موزونتك أول عشان نرتّب حسب فرصتك"); openScoreSheet(); return; }
      sortKey = b.dataset.s;
      $$("#sort button").forEach((x) => x.classList.toggle("on", x === b));
      applyGrid();
      if (!$("#tblWrap").hidden) renderTable();
    };
  });
  $$(".seg.view button").forEach((b) => b.onclick = () => setView(b.dataset.v));
  $("#clearF").onclick = () => { query = ""; $("#q").value = ""; filter = "all"; field = "all"; renderChips(); applyGrid(); if (!$("#tblWrap").hidden) renderTable(); };
  if (view === "table") renderTable();
  paintGrid();
  applyGrid(true);
}
function onList() {
  $$(".mjw").forEach((w) => {
    const on = inList(w.dataset.code), b = w.querySelector(".star");
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", on ? "شيل من رغباتي" : "أضف لرغباتي");
  });
  $$("#tblWrap .tstar").forEach((b) => { const on = inList(b.dataset.code); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
function starToggle(code, btn) {
  const on = toggleList(code);
  if (on === null) { toast(`وصلت للحد الأعلى (${MAX_LIST} رغبة). <a href="#/list">رتّب رغباتك</a>`); return; }
  if (btn) { btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop"); }
  const m = S.D.majors.find((x) => x.code === code);
  toast(on ? `انضاف ${esc(dcode(m))} لرغباتك ⭐` : `انشال ${esc(dcode(m))} من رغباتك`);
}
// the clicked code badge morphs into the major page header (View Transitions, where supported)
export function nameBadge(el) {
  $$("[data-vt]").forEach((n) => { n.style.viewTransitionName = ""; delete n.dataset.vt; });
  if (el) { el.style.viewTransitionName = "badge"; el.dataset.vt = "1"; }
}
function setView(v) {
  S.view = v; store.set("view", v);
  $$(".seg.view button").forEach((x) => x.classList.toggle("on", x.dataset.v === v));
  const grid = $("#grid"), tbl = $("#tblWrap");
  if (v === "table") { renderTable(); grid.hidden = true; tbl.hidden = false; if (!REDUCED) tbl.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "ease-out" }); }
  else { tbl.hidden = true; grid.hidden = false; applyGrid(true); if (!REDUCED) grid.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" }); }
}

function paintGrid() {
  const s = S.score;
  $$(".mjw").forEach((w) => {
    const i = +w.dataset.i, m = S.D.majors[i], a = w.querySelector(".mj"), bar = a.querySelector(".mbar");
    a.classList.remove("cls-above", "cls-within", "cls-below");
    const pc = a.querySelector(".pc");
    if (s == null) { pc.innerHTML = ""; bar.classList.remove("has-you"); return; }
    const cls = classify(m, s), c = chanceOf(i, s);
    a.classList.add("cls-" + cls);
    pc.innerHTML = `<b class="num">${c == null ? "…" : pctChip(c)}</b><span class="ptag">${CLS[cls].s}</span>`;
    const lo = m.lower - 1, hi = m.upper + 1, y = (s - lo) / (hi - lo);
    bar.classList.add("has-you");
    bar.style.setProperty("--y", Math.max(0, Math.min(1, y)).toFixed(4));
    bar.dataset.out = y < 0 ? "low" : y > 1 ? "high" : "";
  });
  renderChips();
}
function renderChips() {
  const fb = $("#fields"), cb = $("#fchips");
  if (!fb) return;
  const D = S.D, nField = (id) => D.majors.filter((m) => fieldOf(m.code) === id).length;
  const chip = (cls, key, val, label, n, on) => `<button type="button" class="fchip ${cls}${on ? " on" : ""}" data-${key}="${val}" aria-pressed="${on}">${label}${n != null ? ` <b>${n}</b>` : ""}</button>`;
  fb.innerHTML = chip("", "g", "all", "كل المجالات", null, field === "all") + FIELDS.map((f) => chip("", "g", f.id, f.label, nField(f.id), field === f.id)).join("");
  if (S.score == null) {
    cb.innerHTML = `<p class="small legend-p"><span class="lg l-above"></span> قوية · <span class="lg l-within"></span> على الحد · <span class="lg l-below"></span> صعبة (تظهر بعد ما تدخل موزونتك)</p>`;
    filter = "all";
  } else {
    const c = counts(D, S.score);
    cb.innerHTML = chip("f-all", "f", "all", "كل الفرص", null, filter === "all") + chip("f-above", "f", "above", `<span class="lg l-above"></span>قوية`, c.above, filter === "above") +
      chip("f-within", "f", "within", `<span class="lg l-within"></span>على الحد`, c.within, filter === "within") + chip("f-below", "f", "below", `<span class="lg l-below"></span>صعبة`, c.below, filter === "below");
  }
  fb.querySelectorAll(".fchip").forEach((b) => b.onclick = () => { field = b.dataset.g === field ? "all" : b.dataset.g; renderChips(); applyGrid(); if (!$("#tblWrap").hidden) renderTable(); });
  cb.querySelectorAll(".fchip").forEach((b) => b.onclick = () => { filter = b.dataset.f === filter ? "all" : b.dataset.f; renderChips(); applyGrid(); if (!$("#tblWrap").hidden) renderTable(); });
}
function visibleList() {
  const D = S.D, s = S.score;
  let idx = D.majors.map((_, i) => i);
  if (query) idx = idx.filter((i) => norm(D.majors[i].code + " " + D.majors[i].name + " " + D.majors[i].short + " " + dcode(D.majors[i])).includes(query));
  if (field !== "all") idx = idx.filter((i) => fieldOf(D.majors[i].code) === field);
  if (filter !== "all" && s != null) idx = idx.filter((i) => classify(D.majors[i], s) === filter);
  if (sortKey === "name") idx.sort((a, b) => D.majors[a].name.localeCompare(D.majors[b].name, "ar"));
  else if (sortKey === "chance" && s != null) idx.sort((a, b) => ((chanceOf(b, s) ?? 0) - (chanceOf(a, s) ?? 0)) || (D.majors[b].central - D.majors[a].central));
  return idx;
}
function applyGrid(instant) {
  const grid = $("#grid");
  if (!grid) return;
  const order = visibleList(), set = new Set(order);
  const mutate = () => {
    const nodes = new Map($$(".mjw", grid).map((w) => [+w.dataset.i, w]));
    order.forEach((i) => grid.appendChild(nodes.get(i)));
    nodes.forEach((w, i) => { w.hidden = !set.has(i); });
  };
  if (instant || grid.hidden) mutate(); else flip(grid, mutate);
  $("#noRes").hidden = order.length > 0;
  $("#mcount").textContent = order.length === S.D.majors.length ? `${order.length} تخصص` : `${order.length} من ${S.D.majors.length} تخصص`;
}

function renderTable() {
  const box = $("#tblWrap");
  if (!box) return;
  const D = S.D, s = S.score;
  const idx = visibleList();
  const val = (i, k) => {
    const m = D.majors[i];
    if (k === "code") return dcode(m);
    if (k === "chg") return m.central - m.c26;
    if (k === "chance") return s == null ? 0 : chanceOf(i, s) ?? 0;
    if (k === "gap") return s == null ? 0 : s - m.central;
    return m[k] ?? -1;
  };
  if (tableSort.key !== "default") {
    idx.sort((a, b) => {
      const va = val(a, tableSort.key), vb = val(b, tableSort.key);
      return (typeof va === "string" ? va.localeCompare(vb, "ar") : va - vb) * tableSort.dir;
    });
  }
  const th = (k, label, cls = "") => `<th class="${cls}" data-k="${k}" aria-sort="${tableSort.key === k ? (tableSort.dir > 0 ? "ascending" : "descending") : "none"}"><button>${label}${tableSort.key === k ? (tableSort.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`;
  box.innerHTML = `
    <div class="tbl-tools"><span class="small">${idx.length} تخصص · اضغط عنوان العمود للترتيب</span>
      <button type="button" class="chip" id="printTbl">${ICON.print} اطبع أو احفظ PDF</button></div>
    <div class="tbl-scroll"><table class="tbl">
      <thead><tr><th class="ts"><span class="sr">رغباتي</span></th>${th("code", "الرمز")}${th("short", "التخصص", "hide-s")}${th("c25", "2025", "hide-s")}${th("c26", "2026", "hide-s")}${th("central", "توقع 27")}<th>النطاق</th>${th("chg", "التغير", "hide-s")}
        ${s != null ? th("chance", "فرصتك") + th("gap", "الفرق", "hide-s") : ""}<th class="hide-s">الثقة</th></tr></thead>
      <tbody>${idx.map((i) => {
        const m = D.majors[i], c = s == null ? null : chanceOf(i, s), cls = s == null ? "" : classify(m, s), d = m.central - m.c26, on = inList(m.code);
        return `<tr class="${cls ? "r-" + cls : ""}" data-code="${esc(m.code)}">
          <td class="ts"><button type="button" class="tstar${on ? " on" : ""}" data-code="${esc(m.code)}" aria-pressed="${on}" aria-label="رغباتي">${ICON.starO}${ICON.starF}</button></td>
          <td><a href="#/m/${encodeURIComponent(m.code)}" class="t-code">${esc(dcode(m))}</a></td>
          <td class="hide-s">${esc(m.short)}</td>
          <td class="num hide-s">${m.c25 == null ? "—" : f2(m.c25)}</td>
          <td class="num hide-s">${f2(m.c26)}</td>
          <td class="num b">${f2(m.central)}</td>
          <td class="num rng">${f2(m.lower)}–${f2(m.upper)}</td>
          <td class="num hide-s">${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}</td>
          ${s != null ? `<td class="num"><span class="dot" style="background:${c == null ? "#ddd" : colorFor(c)}"></span>${c == null ? "…" : pctChip(c)}</td><td class="num hide-s">${(s - m.central >= 0 ? "+" : "−") + Math.abs(s - m.central).toFixed(2)}</td>` : ""}
          <td class="hide-s">${m.fcConf === "Low" ? "منخفضة" : "متوسطة"}</td></tr>`;
      }).join("")}</tbody></table></div>
    <p class="small print-only">${esc("KFUPMer — جدول توقعات حدود القبول 2027. موقع مستقل وغير رسمي، والأرقام تقديرية من استبيانات طلابية.")}</p>`;
  box.querySelectorAll("th[data-k] button").forEach((b) => b.onclick = () => {
    const k = b.parentElement.dataset.k;
    tableSort = tableSort.key === k ? { key: k, dir: -tableSort.dir } : { key: k, dir: k === "code" || k === "short" ? 1 : -1 };
    renderTable();
  });
  box.querySelectorAll(".tstar").forEach((b) => b.onclick = () => starToggle(b.dataset.code, b));
  box.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", (e) => {
    if (e.target.closest("button, a")) return;
    location.hash = "#/m/" + encodeURIComponent(tr.dataset.code);
  }));
  $("#printTbl").onclick = () => window.print();
}

/* ------------------------------------------------------------------ Monte Carlo matrix */
function matrixInner() {
  return `<div class="adv-body">
    <p class="small" style="margin-top:0">كل خانة = فرصة القبول (%) لو كانت موزونتك بالرقم اللي فوقها، من 40,000 محاكاة لكل تخصص. اضغط أي صف يفتح التخصص.</p>
    <div class="controls">
      <div class="ctl"><label for="comp">المنافسة على المقعد <span class="num" id="vComp"></span></label>
        <input type="range" id="comp" min="-10" max="20" step="1" value="${Math.round(S.homeOpts.comp * 100)}"><div class="hint">موجب = متقدمين أكثر أو مقاعد أقل</div></div>
      <div class="ctl"><label for="p2">أثر الفترة الثانية <span class="num" id="vP2"></span></label>
        <input type="range" id="p2" min="0" max="1" step="0.05" value="${S.homeOpts.p2}"><div class="hint">كم ترفع إعادة اختبار الجامعة الحدود (نقطة)</div></div>
    </div>
    <div class="mprog" id="mprog"><i></i></div>
    <div class="mx-wrap"><div class="mx" id="mx"></div></div>
    <div class="grad-w"><div class="grad"></div><div class="grad-l"><span>فرصة ضعيفة</span><span>فرصة عالية</span></div></div>
    <p class="small" id="mxNote"></p>
  </div>`;
}
function wireMatrix() {
  const show = () => {
    const c = +$("#comp").value;
    $("#vComp").textContent = (c > 0 ? "+" : "") + c + "%";
    $("#vP2").textContent = (+$("#p2").value).toFixed(2);
  };
  show();
  let t = null;
  const rerun = () => {
    show(); clearTimeout(t);
    t = setTimeout(async () => {
      S.homeOpts = { comp: +$("#comp").value / 100, p2: +$("#p2").value };
      $("#mprog")?.classList.add("on"); $("#mx")?.classList.add("busy");
      if ($("#mxNote")) $("#mxNote").textContent = "جاري تشغيل المحاكاة…";
      await ensureHome((p) => $("#mprog")?.style.setProperty("--p", p));
    }, 260);
  };
  $("#comp").oninput = rerun; $("#p2").oninput = rerun;
  const card = $("#mxCard");
  card.addEventListener("toggle", () => { if (card.open) { layoutMatrix(); } });
  const mx = $("#mx");
  mx.addEventListener("pointerover", (e) => {
    const c = e.target.closest(".c");
    $$(".hl", mx).forEach((n) => n.classList.remove("hl"));
    if (!c) return;
    mx.querySelector(`.rl[data-i="${c.dataset.i}"]`)?.classList.add("hl");
    mx.querySelector(c.classList.contains("yc") ? ".h.you" : `.h[data-j="${c.dataset.j}"]`)?.classList.add("hl");
  });
  mx.addEventListener("pointerleave", () => $$(".hl", mx).forEach((n) => n.classList.remove("hl")));
  mx.addEventListener("click", (e) => {
    const c = e.target.closest(".c");
    if (c) location.hash = "#/m/" + encodeURIComponent(S.D.majors[+c.dataset.i].code);
  });
  onLeave(() => clearTimeout(t));
}
function afterSim() {
  setTimeout(() => $("#mprog")?.classList.remove("on"), 300);
  $("#mx")?.classList.remove("busy");
  if ($("#mxNote") && S.home) $("#mxNote").textContent = `${fmtInt(S.home.cols[0].length * S.D.majors.length)} نتيجة محاكاة (${fmtInt(S.home.cols[0].length)} لكل تخصص).`;
  if ($("#mxCard")?.open) layoutMatrix();
  paintGrid();
  if (sortKey === "chance") applyGrid();
  if (!$("#tblWrap")?.hidden) renderTable();
}
export function layoutMatrix() {
  const mx = $("#mx");
  if (!mx || !S.home) return;
  const compact = ($("#mxCard")?.clientWidth || 400) < 600, you = S.score != null;
  SCORES = compact ? SCORES_COMPACT : SCORES_FULL;
  mx.classList.toggle("compact", compact);
  mx.dataset.you = you ? "1" : "0";
  mx.style.gridTemplateColumns = `${compact ? 58 : 66}px repeat(${SCORES.length + (you ? 1 : 0)}, minmax(0, 1fr))`;
  const dl = (i, j) => `--dl:${(i * 0.024 + j * 0.04).toFixed(3)}s`;
  mx.innerHTML = `<div class="h hc"></div>` + (you ? `<div class="h you">أنت</div>` : "") +
    SCORES.map((s, j) => `<div class="h" data-j="${j}" style="${dl(0, j)}">${s % 1 ? s.toFixed(1) : s}</div>`).join("") +
    S.D.majors.map((m, i) => `<a class="rl" href="#/m/${encodeURIComponent(m.code)}" data-i="${i}" style="${dl(i, 0)}" title="${esc(m.name)}">${esc(dcode(m))}</a>` +
      (you ? `<div class="c yc" style="${dl(i, 0)}" data-i="${i}"></div>` : "") +
      SCORES.map((s, j) => `<div class="c" style="${dl(i, j + 1)}" data-i="${i}" data-j="${j}"></div>`).join("")).join("");
  $$(".c:not(.yc)", mx).forEach((c) => {
    const i = +c.dataset.i, j = +c.dataset.j;
    paintCell(c, chanceSorted(S.home.cols[i], SCORES[j]), `${dcode(S.D.majors[i])} عند ${SCORES[j]}`);
  });
  paintYou();
  mx.classList.remove("shown"); void mx.offsetWidth;
  requestAnimationFrame(() => mx.classList.add("shown"));
}
function paintCell(c, p, label) {
  c.style.backgroundColor = colorFor(p);
  c.style.color = p >= 0.5 ? "#F3F0E7" : "#293B36";
  c.textContent = pctTxt(p);
  c.title = `${label}: فرصة ${pctTxt(p)}%`;
}
function paintYou() {
  const mx = $("#mx");
  if (!mx || !S.home || !$("#mxCard")?.open) return;
  if (mx.dataset.you !== (S.score != null ? "1" : "0")) { layoutMatrix(); return; }
  if (S.score == null) return;
  $$(".c.yc", mx).forEach((c) => {
    const i = +c.dataset.i;
    paintCell(c, chanceSorted(S.home.cols[i], S.score), `${dcode(S.D.majors[i])} بموزونتك ${S.score.toFixed(2)}`);
  });
}
export function onMajorsResize() {
  if ($("#mx") && S.home && $("#mxCard")?.open) { const compact = $("#mxCard").clientWidth < 600; if ((SCORES === SCORES_COMPACT) !== compact) layoutMatrix(); }
}
