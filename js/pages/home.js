// Home: one clear path. Enter your score, see where you stand, get suggestions, move on to majors and the simulator.
import { S, listen, onLeave, toggleList, inList, setList, MAX_LIST } from "../state.js";
import { $, $$, esc, f2, fmtInt, pctChip, gl, STAR, ICON, chanceSorted, setNum, toast, footer, dcode, REDUCED, observe, smoothDetails } from "../ui.js";
import { position, equivalents, bandShares, counts } from "../stats.js";
import { mountStudio, summaryText } from "../score.js";
import { rangeChart } from "../ranges.js";
import { ensureHome } from "../sim.js";

let studio = null, chart = null, whatIf = null, editing = false, mode = null, distW = 0, bestKey = "", booting = false;
const sNow = () => whatIf ?? S.score;
const chanceOf = (i, s) => (S.home ? chanceSorted(S.home.cols[i], s) : null);

/* ------------------------------------------------------------------ page */
export function renderHome(app) {
  whatIf = null; editing = S.score == null; mode = null; chart = null; distW = 0; bestKey = "";
  const exec = S.role === "exec";
  app.innerHTML = `
    <section class="hero reveal">
      <div class="hero-in">
        <div class="hero-txt">
          ${gl("hero", "t", "حدود القبول 2027")}
          <p class="lead">توقعات أقل موزونة تنقبل في كل تخصص بالمسار الأساسي، وفرصتك أنت في كل واحد.</p>
          <ul class="trust"><li>${S.D.majors.length} تخصص</li><li>40,000 محاكاة لكل تخصص</li><li>مستقل وغير رسمي</li></ul>
        </div>
        <div class="hero-score" id="scoreArea"></div>
      </div>
      <div class="art" id="heroArt"></div>
    </section>
    ${exec ? execHTML() : ""}
    <div id="resultsArea"></div>
    ${numbersHTML()}
    ${footer()}`;
  booting = true;
  paintScoreArea(false);
  paintResults();
  booting = false;
  insertHeroArt();
  listen("score", onScore);
  listen("home", () => update({ animate: false }));
  listen("list", paintStars);
  ensureHome();
  onLeave(() => { studio?.destroy(); studio = null; });
}

function onScore() {
  whatIf = null;
  if (S.score == null) editing = true;
  paintScoreArea(true);
  paintResults();
}

/* ------------------------------------------------------------------ score area: full entry, or a compact summary once there is a score */
function paintScoreArea(animate) {
  const box = $("#scoreArea");
  if (!box) return;
  const want = editing || S.score == null ? "studio" : "summary";
  if (box.dataset.v === want) { if (want === "summary") fillSummary(); return; }
  box.dataset.v = want;
  studio?.destroy(); studio = null;
  if (want === "studio") {
    box.innerHTML = `<div class="sa-card"></div>`;
    studio = mountStudio($(".sa-card", box), { variant: "hero", goLabel: "شوف نتيجتي", onGo: goResults });
  } else {
    box.innerHTML = `<div class="sa-card sa-sum">
        <div class="ss-v"><span>موزونتك</span><b class="num" id="ssW"></b></div>
        <p class="ss-d" id="ssD"></p>
        <div class="ss-acts"><a class="btn sm" href="#results" id="ssGo">نتيجتك${ICON.next}</a><button type="button" class="btn ghost sm" id="ssEdit">${ICON.edit}<span>عدّل درجاتك</span></button></div>
      </div>`;
    fillSummary();
    $("#ssEdit").onclick = () => { editing = true; paintScoreArea(true); studio?.focus(); };
    $("#ssGo").onclick = (e) => { e.preventDefault(); goResults(); };
  }
  if (animate && !REDUCED) box.firstElementChild.animate([{ opacity: 0, transform: "translateY(8px) scale(.99)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "cubic-bezier(.22,1,.36,1)" });
}
function fillSummary() {
  if (!$("#ssW")) return;
  $("#ssW").textContent = S.score.toFixed(2);
  $("#ssD").textContent = summaryText() || "اضغط «عدّل درجاتك» لو تبي تحسبها من القدرات واختبار الجامعة";
}
function goResults() {
  if (S.score == null) return;
  editing = false;
  paintScoreArea(true);
  requestAnimationFrame(() => {
    const r = $("#results");
    if (!r) return;
    r.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    r.focus({ preventScroll: true });
  });
}

/* ------------------------------------------------------------------ results (or the forecast overview before a score) */
function paintResults() {
  const area = $("#resultsArea");
  if (!area) return;
  const want = S.score == null ? "empty" : "full";
  if (mode !== want) {
    mode = want;
    distW = 0; bestKey = "";
    area.innerHTML = want === "empty" ? emptyHTML() : resultsHTML();
    chart = rangeChart($("#rc"), { onToggle: (all) => { $("#rcMore").innerHTML = all ? `أقل${ICON.up}` : `كل التخصصات (${S.D.majors.length})${ICON.down}`; } });
    $("#rcMore").onclick = () => chart.toggleAll();
    const rc = $("#ranges");
    const reveal = () => chart.reveal();
    if (rc.classList.contains("in")) reveal(); else rc.addEventListener("revealed", reveal, { once: true });
    if (want === "full") wireResults();
    if (!booting) { observe(area); smoothDetails(area); } // the router observes the first render itself
  }
  update({ animate: true });
}

function emptyHTML() {
  return `
  <section class="card reveal" id="ranges">
    <div class="head">${STAR}${gl("ranges0", "", "توقعات حدود 2027")}</div>
    <p class="sub">النطاق المتوقع لحد كل تخصص، والنقطة هي الحد الأرجح. أدخل موزونتك فوق وتشوف موقعك منها.</p>
    <div class="rc" id="rc"></div>
    <button type="button" class="btn ghost sm rc-more" id="rcMore">كل التخصصات (${S.D.majors.length})${ICON.down}</button>
  </section>`;
}

function resultsHTML() {
  return `
  <section class="card resc reveal" id="results" tabindex="-1">
    <div class="head">${STAR}${gl("res", "", "نتيجتك")}<span class="hyp" id="hyp" hidden>افتراضي</span>
      <button type="button" class="chip wi-tg" id="wiTg" aria-expanded="false" aria-controls="wi">${ICON.edit}<span>جرّب موزونة ثانية</span></button></div>
    <div class="wi" id="wi" hidden>
      <div class="wi-top"><label for="wiR">لو موزونتك <b class="num" id="wiV"></b></label><button type="button" class="lnk" id="wiReset" hidden>رجّع لموزونتي</button></div>
      <input type="range" id="wiR" min="80" max="92" step="0.05" aria-label="موزونة افتراضية">
      <div class="wi-scale" aria-hidden="true"><span>80</span><span>86</span><span>92</span></div>
    </div>
    <div class="res-grid">
      <div class="pctl">
        <div class="gauge">${gaugeSVG()}<div class="g-num"><b id="gNum">0</b><small>%</small></div></div>
        <p class="pctl-t" id="pctT"></p>
      </div>
      <div class="tiles">
        <a class="tile t-above" href="#/majors?f=above"><b class="num" id="nAbove">0</b><span>فرصتك قوية</span><small>موزونتك فوق نطاق الحد</small></a>
        <a class="tile t-within" href="#/majors?f=within"><b class="num" id="nWithin">0</b><span>على الحد</span><small>موزونتك داخل النطاق</small></a>
        <a class="tile t-below" href="#/majors?f=below"><b class="num" id="nBelow">0</b><span>صعبة</span><small>موزونتك تحت النطاق</small></a>
      </div>
    </div>
    <p class="insight" id="insight"></p>
  </section>

  <section class="card reveal" id="ranges">
    <div class="head">${STAR}${gl("ranges", "", "موزونتك مقابل الحدود")}</div>
    <p class="sub">كل شريط هو النطاق المتوقع لحد التخصص. الخط الذهبي موزونتك، والرقم على اليسار فرصتك.</p>
    <div class="rc" id="rc"></div>
    <button type="button" class="btn ghost sm rc-more" id="rcMore">كل التخصصات (${S.D.majors.length})${ICON.down}</button>
  </section>

  <section class="card reveal" id="best">
    <div class="head">${STAR}${gl("best", "", "أفضل خياراتك")}</div>
    <p class="sub">مقسومة حسب فرصتك. الاهتمام أهم من الرقم، فاختر اللي يناسبك.</p>
    <div class="bgrid" id="bgrid"></div>
    <div class="best-cta"><button type="button" class="btn" id="bestAdd">${ICON.list}<span>ابدأ قائمتي بهذي الاقتراحات</span></button></div>
  </section>

  <section class="card reveal" id="standing">
    <div class="head">${STAR}${gl("standing", "", "كيف المنافسة هالسنة؟")}</div>
    <div class="eqt" id="eqt"></div>
    <div class="distc" id="distc"></div>
    <p class="small">الأعمدة: توزيع المتقدمين في 2027 (من 80 وفوق). الخط: 2026. الخط الذهبي: موزونتك.</p>
    <details class="dq"><summary>${ICON.info}<span>حدود هذي الأرقام</span></summary>
      <ul>
        <li>العينة استبيان غير رسمي (${fmtInt(S.D.n27all)} متقدم سعودي)، مو كل المتقدمين.</li>
        <li>الموقع داخل كل فئة تقديري لأن الفئات بنقطة وحدة.</li>
        <li>«قوية» يعني موزونتك فوق أعلى تقدير للحد، مو ضمان. و«صعبة» مو رفض.</li>
      </ul>
    </details>
  </section>

  <section class="nextband reveal">
    <div>${gl("nextstep", "", "الخطوة الجاية")}<p>اختر تخصصاتك ورتّبها، وشوف وين غالباً بتنقبل.</p></div>
    <div class="nb-acts"><a class="btn" href="#/list">محاكي الرغبات${ICON.next}</a><a class="btn ghost" href="#/majors">تصفح التخصصات</a></div>
  </section>`;
}

function wireResults() {
  const tg = $("#wiTg"), wi = $("#wi"), r = $("#wiR");
  tg.onclick = () => {
    const open = wi.hidden;
    wi.hidden = !open;
    tg.setAttribute("aria-expanded", open);
    tg.classList.toggle("on", open);
    if (open) { r.value = sNow(); $("#wiV").textContent = sNow().toFixed(2); if (!REDUCED) wi.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" }); r.focus(); }
    else if (whatIf != null) { whatIf = null; update({ animate: true }); }
  };
  r.oninput = () => { whatIf = +r.value; if (Math.abs(whatIf - S.score) < 0.001) whatIf = null; update({ animate: false, slider: true }); };
  r.onchange = () => update({ animate: true }); // when the thumb is released, the chart re-centres on the new score
  $("#wiReset").onclick = () => { whatIf = null; r.value = S.score; update({ animate: true }); };
  $("#bestAdd").onclick = addSuggestions;
  $("#bgrid").addEventListener("click", (e) => {
    const b = e.target.closest(".bstar");
    if (!b) return;
    e.preventDefault();
    const on = toggleList(b.dataset.code);
    if (on === null) { toast(`وصلت للحد الأعلى (${MAX_LIST} رغبة).`); return; }
    toast(on ? `انضاف ${esc(dcode(S.D.majors.find((m) => m.code === b.dataset.code)))} لرغباتك <a href="#/list">رتّبها</a>` : "انشال من رغباتك");
  });
}

/* ------------------------------------------------------------------ one update for everything that depends on the score */
function update({ animate = true, slider = false } = {}) {
  const s = sNow();
  if (chart) chart.update(s, { animate: !slider, keepWindow: slider });
  if (mode !== "full" || s == null) return;
  const D = S.D, dur = slider || !animate ? 200 : 900;
  // percentile among applicants
  const p = position(D, s), pr = p.known ? p.below : 0;
  const gv = $("#gVal");
  if (gv) {
    gv.style.strokeDashoffset = 1 - Math.max(0.004, pr);
    const band = $("#gBand");
    if (p.known) { band.style.strokeDasharray = `${Math.max(0.003, p.hi - p.lo)} 3`; band.style.strokeDashoffset = -p.lo; band.style.opacity = 1; } else band.style.opacity = 0;
    $("#gNeedle").style.transform = `rotate(${-180 * pr}deg)`;
    if (p.known) setNum($("#gNum"), Math.round(pr * 100), 0, dur); else { $("#gNum").dataset.v = "NaN"; $("#gNum").textContent = "—"; }
  }
  $("#pctT").innerHTML = !p.known
    ? `موزونتك تحت 78، يعني ضمن أقل <b class="num">${Math.round(p.maxBelow * 100)}%</b> من المتقدمين تقريباً.`
    : p.top ? `موزونتك أعلى من كل المتقدمين في العينة تقريباً.` : `أعلى من <b class="num">${Math.round(pr * 100)}%</b> من المتقدمين`;
  // counts
  const c = counts(D, s);
  setNum($("#nAbove"), c.above, 0, dur); setNum($("#nWithin"), c.within, 0, dur); setNum($("#nBelow"), c.below, 0, dur);
  // what-if state
  const hyp = whatIf != null;
  $("#hyp").hidden = !hyp;
  $("#wiReset").hidden = !hyp;
  if ($("#wiV")) $("#wiV").textContent = s.toFixed(2);
  $("#results").classList.toggle("is-hyp", hyp);
  // suggestions, insight, standing
  paintBest(s, animate && !slider);
  paintInsight(s);
  paintStanding(s);
}

function groups(s) {
  if (!S.home) return null;
  const arr = S.D.majors.map((m, i) => ({ m, i, c: chanceOf(i, s) }));
  return {
    reach: arr.filter((x) => x.c >= 0.15 && x.c < 0.5).slice(0, 3),
    match: arr.filter((x) => x.c >= 0.5 && x.c < 0.9).slice(0, 3),
    safe: arr.filter((x) => x.c >= 0.9).slice(0, 3),
  };
}
function paintBest(s, animate) {
  const box = $("#bgrid");
  if (!box) return;
  const g = groups(s);
  if (!g) { box.innerHTML = `<div class="b-load">${"<i></i>".repeat(3)}</div>`; return; }
  const key = ["reach", "match", "safe"].map((k) => g[k].map((x) => x.m.code).join(",")).join("|");
  const col = (k, title, sub) => `
    <div class="bcol b-${k}"><div class="bh"><b>${title}</b><small>${sub}</small></div>
      ${g[k].length ? g[k].map((x) => `<a class="bitem" href="#/m/${encodeURIComponent(x.m.code)}">
          <span class="bi-c">${esc(dcode(x.m))}</span><span class="bi-n">${esc(x.m.short)}</span>
          <b class="bi-p num" data-i="${x.i}">${pctChip(x.c)}</b>
          <button type="button" class="bstar${inList(x.m.code) ? " on" : ""}" data-code="${esc(x.m.code)}" aria-pressed="${inList(x.m.code)}" aria-label="أضف ${esc(x.m.short)} لرغباتي">${ICON.starO}${ICON.starF}</button>
        </a>`).join("") : `<p class="bnone">ما فيه تخصص بهذي الفئة</p>`}
    </div>`;
  if (key !== bestKey) {
    bestKey = key;
    box.innerHTML = col("reach", "طموح", "فرصتك 15–50%") + col("match", "مناسبة", "فرصتك 50–90%") + col("safe", "أمان", "فرصتك فوق 90%");
    if (animate && !REDUCED) $$(".bitem", box).forEach((el, j) => el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 360, delay: j * 40, easing: "cubic-bezier(.22,1,.36,1)", fill: "backwards" }));
  } else {
    $$(".bi-p", box).forEach((el) => { el.textContent = pctChip(chanceOf(+el.dataset.i, s)); });
  }
  $("#bestAdd").disabled = !(g.reach.length + g.match.length + g.safe.length) || whatIf != null;
}
function paintStars() {
  $$("#bgrid .bstar").forEach((b) => { const on = inList(b.dataset.code); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}
function addSuggestions() {
  const g = groups(S.score);
  if (!g) return;
  const codes = [...g.reach, ...g.match, ...g.safe].sort((a, b) => a.i - b.i).map((x) => x.m.code);
  const merged = [...S.list, ...codes.filter((c) => !S.list.includes(c))].slice(0, MAX_LIST);
  const added = merged.length - S.list.length;
  setList(merged);
  toast(added ? `انضاف ${added} ${added > 2 && added < 11 ? "تخصصات" : "تخصص"} لقائمتك، رتّبها على راحتك` : "كلها موجودة في قائمتك");
  location.hash = "#/list";
}
function paintInsight(s) {
  const el = $("#insight");
  if (!el) return;
  const g = groups(s);
  if (!g) { el.textContent = ""; return; }
  const link = (x) => `<a href="#/m/${encodeURIComponent(x.m.code)}"><bdi>${esc(x.m.short)}</bdi></a> <span class="num">(${pctChip(x.c)})</span>`;
  const top = g.safe[0], reach = g.reach[0] || g.match[0];
  el.innerHTML = !top && !reach ? "فرصتك ضعيفة في أغلب التخصصات بهذي الموزونة. ركّز على التخصصات الأقل حداً."
    : !top ? `ما فيه تخصص فرصتك فيه فوق 90%. أقرب خيار: ${link(reach)}.`
    : g.reach.length === 0 && g.match.length === 0 ? `فرصتك قوية في أغلب التخصصات. أعلاها حداً: ${link(top)}.`
    : `أعلى تخصص فرصتك فيه عالية: ${link(top)}. وأقرب طموح: ${link(reach)}.`;
}

function paintStanding(s) {
  const eq = $("#eqt");
  if (!eq) return;
  const e = equivalents(S.D, s), k = S.D.kpi;
  eq.innerHTML = `
    <div class="eq"><b class="num">${e && !e.beyond ? e.y26.toFixed(2) : "—"}</b><span>تعادل موزونتك في دفعة 26</span></div>
    <div class="eq"><b class="num">${e && !e.beyond ? (e.y25 == null || e.y25 >= 90 ? "90+" : "~" + e.y25.toFixed(2)) : "—"}</b><span>وفي دفعة 25</span></div>
    <div class="eq"><b class="num">${Math.round(k.share85_27)}%</b><span>من أصحاب 80+ فوق 85 (كانوا ${Math.round(k.share85_26)}%)</span></div>`;
  eq.title = "التعادل هنا بنفس ترتيبك بين المتقدمين، مو بنفس فرصة القبول";
  distUpdate(s);
}

/* ------------------------------------------------------------------ small charts */
function gaugeSVG() {
  const arc = "M220 124A100 100 0 0 0 20 124";
  return `<svg class="gsvg" viewBox="0 0 240 146" aria-hidden="true">
    <path d="${arc}" pathLength="1" class="g-track"/>
    <path d="${arc}" pathLength="1" class="g-band" id="gBand"/>
    <path d="${arc}" pathLength="1" class="g-val" id="gVal"/>
    <g class="g-needle" id="gNeedle"><circle cx="220" cy="124" r="12"/><circle cx="220" cy="124" r="4" class="g-dot"/></g>
    <text x="222" y="144" class="g-t" text-anchor="middle">0</text><text x="18" y="144" class="g-t" text-anchor="middle">100</text>
  </svg>`;
}
// cohort comparison: 2027 bars vs 2026 line, share of the 80+ band per one-point bin
function distUpdate(s) {
  const box = $("#distc");
  if (!box) return;
  const sh = bandShares(S.D);
  const W = Math.max(280, Math.min(900, box.clientWidth || 320)), H = 170, P = 14, T = 26, B = 28;
  const k0 = sh[0].k, k1 = sh.at(-1).k + 1, mx = Math.max(...sh.map((r) => Math.max(r.y27, r.y26))) * 1.12;
  const X = (v) => W - P - ((v - k0) / (k1 - k0)) * (W - 2 * P);
  const Y = (v) => H - B - (v / mx) * (H - T - B);
  const bw = (W - 2 * P) / (k1 - k0);
  if (distW !== W || !box.querySelector("svg")) {
    distW = W;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="توزيع المتقدمين 2027 مقابل 2026">
      ${sh.map((r, i) => `<rect class="d-bar" data-k="${r.k}" x="${(X(r.k + 1) + 2).toFixed(1)}" y="${Y(r.y27).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${(H - B - Y(r.y27)).toFixed(1)}" rx="4" style="--dl:${(i * 0.04).toFixed(2)}s"/>`).join("")}
      <path class="d-line" pathLength="1" d="${sh.map((r, i) => `${i ? "L" : "M"}${(X(r.k + 0.5)).toFixed(1)} ${Y(r.y26).toFixed(1)}`).join("")}"/>
      ${sh.map((r) => `<circle class="d-dot" cx="${X(r.k + 0.5).toFixed(1)}" cy="${Y(r.y26).toFixed(1)}" r="3.5"/>`).join("")}
      <line x1="${P}" x2="${W - P}" y1="${H - B}" y2="${H - B}" class="d-axis"/>
      ${sh.filter((r) => r.k % 2 === 0).map((r) => `<text x="${X(r.k + 0.5).toFixed(1)}" y="${H - 9}" text-anchor="middle" class="d-tick">${r.k}</text>`).join("")}
      <g class="d-you" id="dYou"><line y1="${T - 12}" y2="${H - B + 4}"/><text y="${T - 14}" text-anchor="middle">أنت</text></g>
      <g class="d-leg" transform="translate(${W - P - 4} 14)"><rect x="-12" y="-9" width="12" height="10" rx="2" class="d-bar"/><text x="-18" y="0" text-anchor="end">2027</text>
        <path d="M-74 -4H-58" class="d-line"/><circle cx="-66" cy="-4" r="3" class="d-dot"/><text x="-80" y="0" text-anchor="end">2026</text></g>
    </svg>`;
  }
  box.querySelectorAll(".d-bar[data-k]").forEach((r) => r.classList.toggle("le", +r.dataset.k + 0.5 <= s));
  const xs = Math.max(P, Math.min(W - P, X(Math.max(k0, Math.min(k1, s)))));
  $("#dYou").style.transform = `translateX(${xs.toFixed(1)}px)`;
}

/* ------------------------------------------------------------------ hero art */
async function insertHeroArt() {
  const svg = await S.heroSvg;
  const el = $("#heroArt");
  if (!el || !svg) return;
  el.innerHTML = svg;
  const root = el.firstElementChild;
  if (S.heroDrawn || REDUCED) root?.classList.add("kc-static");
  S.heroDrawn = true;
  parallax(root);
}
// gentle depth: the sky layer lags behind the campus as the hero scrolls away
function parallax(root) {
  if (REDUCED || !root) return;
  const sky = root.querySelector(".kc-sky"), land = root.querySelector(".kc-land");
  if (!sky || !land) return;
  let raf = 0;
  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const y = Math.min(600, Math.max(0, window.scrollY));
      sky.style.transform = `translateY(${(y * 0.34).toFixed(1)}px)`;
      land.style.transform = `translateY(${(y * 0.12).toFixed(1)}px)`;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onLeave(() => window.removeEventListener("scroll", onScroll));
}

/* ------------------------------------------------------------------ numbers and the executive summary */
function numbersHTML() {
  const k = S.D.kpi;
  return `
  <section class="numbers reveal">
    <div class="head">${gl("numbers", "", "2027 بالأرقام")}</div>
    <div class="kpis">
      <div class="kpi"><b data-count="${k.meanShift.toFixed(1)}" data-dec="1" data-pre="+">+${k.meanShift.toFixed(1)}</b><span>متوسط ارتفاع الحدود عن 2026</span></div>
      <div class="kpi"><b data-count="${Math.round(k.test27)}">${Math.round(k.test27)}</b><span>متوسط اختبار الجامعة (كان ${Math.round(k.test26)})</span></div>
      <div class="kpi"><b data-count="${Math.round(k.share85_27)}" data-suf="%">${Math.round(k.share85_27)}%</b><span>من أصحاب 80+ فوق 85 (كانوا ${Math.round(k.share85_26)}%)</span></div>
      <div class="kpi"><b data-count="${k.margin}" data-dec="1" data-pre="±">±${k.margin}</b><span>هامش الخطأ المعتاد للتوقع</span></div>
    </div>
  </section>`;
}
const pt = (icon, html) => `<div class="pt">${ICON[icon]}<p>${html}</p></div>`;
function execHTML() {
  const D = S.D, k = D.kpi, ms = D.majors;
  const names = (arr) => arr.map((m) => `<bdi><a href="#/m/${encodeURIComponent(m.code)}">${esc(dcode(m))}</a></bdi>`).join("، ");
  const topV = ms[0].central, lowV = ms.at(-1).central;
  return `
  <section class="card reveal" id="execSum">
    <div class="head">${STAR}${gl("execsum", "", "الخلاصة التنفيذية")}</div>
    <div class="para">
      ${pt("trend", `<b>الاتجاه:</b> الحدود ترتفع بمتوسط <span class="num">+${k.meanShift.toFixed(1)}</span>، من <span class="num">${k.cut26mean}</span> إلى <span class="num">${k.cut27mean}</span>.`)}
      ${pt("gear", `<b>السبب:</b> متوسط اختبار الجامعة <span class="num">${Math.round(k.test27)}</span> مقابل <span class="num">${Math.round(k.test26)}</span>، واللي فوق 85 من أصحاب 80+ صاروا <span class="num">${Math.round(k.share85_27)}%</span> بدل <span class="num">${Math.round(k.share85_26)}%</span>.`)}
      ${pt("target", `<b>القمة والقاع:</b> أعلى حد متوقع ${names(ms.filter((m) => m.central === topV))} عند <span class="num">${f2(topV)}</span>، وأقله ${names(ms.filter((m) => m.central === lowV))} عند <span class="num">${f2(lowV)}</span>.`)}
      ${pt("warn", `<b>المخاطر:</b> ممكن يطلع أعلى من التوقع: ${names(ms.filter((m) => m.tilt === "up"))}. وممكن ينزل: ${names(ms.filter((m) => m.tilt === "down"))}.`)}
      ${pt("shield", `<b>الدقة:</b> خطأ النموذج <span class="num">${k.maeModel.toFixed(2)}</span> لما توقع 2026، مقابل <span class="num">${k.maeNaive.toFixed(2)}</span> للطريقة البسيطة. هامش الخطأ <span class="num">±${k.margin}</span>.`)}
    </div>
  </section>`;
}

export function onHomeResize() {
  if ($("#distc") && sNow() != null) { distW = 0; distUpdate(sNow()); }
}
