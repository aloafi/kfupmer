// Past cutoffs at a glance: the lowest admitted weighted score in every major for cohort 2024 (admitted 2025), cohort
// 2025 (admitted 2026) and our forecast for cohort 2026 (admitted 2027), each with a small trend line. With a score,
// the cells it clears turn green. Rows open the major's page.
import { S, store } from "../state.js";
import { $, $$, esc, gl, STAR, ICON, footer, dcode, REDUCED, flip } from "../ui.js";
import { classify } from "../stats.js";

const f2 = (v) => v.toFixed(2);
const norm = (t) => String(t).toLowerCase().replace(/[ً-ْـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/\s+/g, " ").trim();
const SORTS = { hi: "الأعلى", name: "الاسم" };
let sortKey = "hi", query = "";

export function renderYears(app) {
  sortKey = SORTS[store.get("yearsSort", "hi")] ? store.get("yearsSort", "hi") : "hi";
  query = "";
  const s = S.score;
  app.innerHTML = `
    <section class="card reveal yrs" id="years">
      <div class="head">${STAR}${gl("cohorts", "", "حدود الدفعات")}</div>
      <p class="yr-sub">أقل موزونة انقبلت في كل تخصص. دفعة 26 هي توقعنا لدفعتك.</p>
      <div class="tools">
        <label class="search">${ICON.search}<input type="search" id="yrQ" placeholder="ابحث بالاسم أو الرمز" autocomplete="off" aria-label="ابحث عن تخصص"></label>
        <div class="seg" id="yrSort" role="group" aria-label="الترتيب">${Object.entries(SORTS).map(([k, t]) => `<button type="button" data-s="${k}" class="${k === sortKey ? "on" : ""}">${t}</button>`).join("")}</div>
      </div>
      ${s != null ? `<p class="yr-leg"><span>موزونتك <b class="num">${f2(s)}</b></span><span><i class="yl ok"></i>فوق الحد</span><span><i class="yl mid"></i>على الحد</span></p>` : ""}
      <div class="yr-tbl" role="table" aria-label="حدود القبول في كل تخصص حسب الدفعة">
        <div class="yr-h" role="row">
          <span role="columnheader">التخصص</span>
          <span role="columnheader"><b>دفعة 24</b><small>قبول 2025</small></span>
          <span role="columnheader"><b>دفعة 25</b><small>قبول 2026</small></span>
          <span role="columnheader" class="fc"><b>دفعة 26</b><small>توقع 2027</small></span>
        </div>
        <div class="yr-rows" id="yrRows" role="rowgroup">${S.D.majors.map(row).join("")}</div>
        <p class="empty" id="yrNone" hidden>ما لقينا تخصص بهذا الاسم.</p>
      </div>
      <p class="yr-note">أرقام غير رسمية من استبيانات الطلاب، ودفعة 26 توقّع.</p>
    </section>
    ${footer()}`;
  apply(true);
  $("#yrQ").oninput = (e) => { query = norm(e.target.value); apply(false); };
  $("#yrSort").onclick = (e) => {
    const b = e.target.closest("button[data-s]");
    if (!b || b.dataset.s === sortKey) return;
    sortKey = b.dataset.s;
    store.set("yearsSort", sortKey);
    $$("#yrSort button").forEach((x) => x.classList.toggle("on", x === b));
    apply(false);
  };
}

// one major: name and code, a tiny trend line, then the three years
function row(m, i) {
  const s = S.score, v = [m.c25, m.c26, m.central];
  const cell = (x, k) => {
    if (x == null) return `<span class="yr-v none" role="cell"><b>—</b><small>جديد</small></span>`;
    let cls = "";
    if (s != null) cls = k < 2 ? (s >= x ? " ok" : "") : { above: " ok", within: " mid" }[classify(m, s)] || "";
    const tip = k === 2 ? ` title="النطاق المتوقع ${f2(m.lower)}–${f2(m.upper)}"` : "";
    return `<span class="yr-v${k === 2 ? " fc" : ""}${cls}" role="cell"${tip}><b class="num">${f2(x)}</b></span>`;
  };
  return `<a class="yr-r" role="row" href="#/m/${encodeURIComponent(m.code)}" data-code="${esc(m.code)}" style="--i:${Math.min(i, 16)}">
      <span class="yr-m" role="cell"><b><span class="yn-s">${esc(m.short || m.name)}</span><span class="yn-f">${esc(m.name)}</span></b><span class="yr-mc"><i>${esc(dcode(m))}</i>${spark(v)}</span></span>
      ${v.map(cell).join("")}</a>`;
}
// the trend across the three years; the forecast leg is dashed
function spark(v) {
  const pts = v.map((y, k) => (y == null ? null : [k, y])).filter(Boolean);
  if (pts.length < 2) return "";
  const ys = pts.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), mid = (lo + hi) / 2, span = Math.max(hi - lo, 2.5);
  const W = 54, H = 16, X = (k) => 4 + (k / 2) * (W - 8), Y = (y) => H / 2 - ((y - mid) / span) * (H - 6);
  const P = pts.map(([k, y]) => [X(k), Y(y)]), last = P.length - 1;
  const solid = P.slice(0, last).map(([x, y], j) => `${j ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const dash = `M${P[last - 1][0].toFixed(1)} ${P[last - 1][1].toFixed(1)} L${P[last][0].toFixed(1)} ${P[last][1].toFixed(1)}`;
  return `<svg class="yr-sp" viewBox="0 0 ${W} ${H}" aria-hidden="true">${P.length > 2 ? `<path class="sp-l" pathLength="1" d="${solid}"/>` : ""}<path class="sp-f" d="${dash}"/>` +
    P.map(([x, y], j) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${j === last ? 2.6 : 2.1}" class="${j === last ? "sp-e" : "sp-p"}"/>`).join("") + `</svg>`;
}
function apply(first) {
  const rows = $("#yrRows");
  if (!rows) return;
  const els = new Map($$(".yr-r", rows).map((el) => [el.dataset.code, el]));
  const list = S.D.majors.filter((m) => !query || norm(m.name).includes(query) || norm(m.short || "").includes(query) || norm(m.code).includes(query));
  // by name the leading "ال" is ignored, so «الهندسة …» and «هندسة …» sit together
  const key = (m) => m.name.replace(/^ال/, "");
  list.sort(sortKey === "name" ? (a, b) => key(a).localeCompare(key(b), "ar") : (a, b) => b.central - a.central || b.c26 - a.c26);
  const keep = new Set(list.map((m) => m.code));
  const mutate = () => {
    els.forEach((el, code) => { el.hidden = !keep.has(code); });
    list.forEach((m) => rows.appendChild(els.get(m.code)));
  };
  if (first || REDUCED) mutate(); else flip(rows, mutate, 460);
  $("#yrNone").hidden = list.length > 0;
}
