import { S, store, listen, setScore, toggleList, inList, onLeave } from "../state.js";
import { $, $$, esc, f2, fmtInt, pctTxt, pctChip, gl, STAR, ICON, colorFor, chanceSorted, setNum, flip, toast, footer, dcode, CLS, REDUCED } from "../ui.js";
import { position, equivalents, bandShares, classify, counts, nearest } from "../stats.js";
import { homeSim } from "../sim.js";

const SCORES_FULL = Array.from({ length: 15 }, (_, i) => 83 + i * 0.5);
const SCORES_COMPACT = Array.from({ length: 8 }, (_, i) => 83 + i);
let SCORES = SCORES_FULL;
let whatIf = null;          // hypothetical score shown in the dashboard (null = the real score)
let filter = "all", sortKey = "forecast", query = "";
let tableSort = { key: "central", dir: -1 };
let posReady = false;

const norm = (t) => String(t).toLowerCase().replace(/[ً-ٰٟ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
const chanceOf = (i, s) => (S.home ? chanceSorted(S.home.cols[i], s) : null);

/* ------------------------------------------------------------------ page */
export function renderHome(app) {
  const isExec = S.role === "exec";
  const view = S.view || (isExec ? "table" : "cards");
  whatIf = null; posReady = false; eqState = null; distBuilt = 0;
  app.innerHTML = `
    ${heroHTML()}
    ${isExec ? kpisHTML() + execHTML() : ""}
    <section class="card reveal" id="pos"></section>
    ${majorsHTML(view)}
    ${matrixHTML()}
    ${isExec ? "" : kpisHTML()}
    ${footer()}`;
  wireHero();
  buildPos();
  wireMajors(view);
  wireMatrix();
  insertHeroArt();
  listen("score", onScore);
  listen("list", onList);
  ensureHomeSim();
}

function onScore() {
  const inp = $("#scoreIn");
  if (inp && document.activeElement !== inp) inp.value = S.score == null ? "" : S.score.toFixed(2);
  whatIf = null;
  buildPos();
  paintGrid(); applyGrid(true);
  if (!$("#tblWrap")?.hidden) renderTable();
  paintYou();
}
function onList(ev) {
  $$(".mjw").forEach((w) => {
    const on = inList(w.dataset.code), b = w.querySelector(".star");
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    b.setAttribute("aria-label", on ? "شيل من رغباتي" : "أضف لرغباتي");
  });
  $$("#tblWrap .tstar").forEach((b) => { const on = inList(b.dataset.code); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
}

/* ------------------------------------------------------------------ hero */
function heroHTML() {
  return `
  <section class="hero reveal">
    ${gl("hero", "t", "حدود القبول 2027")}
    <p class="lead">توقعات مستقلة لأقل موزونة مقبولة في كل تخصص بالمسار الأساسي، من استبيانات الطلاب ومحاكاة مونت كارلو.</p>
    <div class="hscore">
      <label for="scoreIn" class="hs-l">${gl("yourscore", "", "موزونتك")}</label>
      <div class="score jumbo">
        <button type="button" class="pm" data-d="-0.25" aria-label="أنقص ربع درجة">−</button>
        <input id="scoreIn" type="number" inputmode="decimal" step="0.01" min="60" max="100" placeholder="مثال 85.50" value="${S.score == null ? "" : S.score.toFixed(2)}" aria-describedby="scoreHint">
        <button type="button" class="pm" data-d="0.25" aria-label="زد ربع درجة">+</button>
      </div>
      <p class="small" id="scoreHint">اكتبها وتطلع لك فرصتك في كل تخصص وموقعك بين المتقدمين.</p>
      <details class="calc"><summary>ما تعرف موزونتك؟ احسبها</summary>
        <div class="calc-row">
          <label>القدرات (من 100)<input id="cQ" type="number" inputmode="decimal" min="0" max="100" step="0.01" placeholder="مثال 96"></label>
          <label>اختبار الجامعة التحصيلي (من 1000)<input id="cT" type="number" inputmode="decimal" min="0" max="1000" step="0.1" placeholder="مثال 720"></label>
        </div>
        <p class="small">حسب المعادلة المعلنة للمسار: 50% قدرات + 50% اختبار الجامعة. <b id="cOut"></b></p>
        <button class="btn sm" id="cUse" disabled>استخدم هذي الموزونة</button>
      </details>
    </div>
    <div class="art" id="heroArt"></div>
  </section>`;
}

function wireHero() {
  const inp = $("#scoreIn");
  const commit = () => {
    const raw = inp.value.trim(), v = parseFloat(raw);
    $("#scoreHint").classList.remove("err");
    if (raw === "") { setScore(null); return; }
    if (v >= 60 && v <= 100) setScore(v);
  };
  inp.addEventListener("input", commit);
  inp.addEventListener("blur", () => {
    const raw = inp.value.trim(), v = parseFloat(raw);
    if (raw !== "" && !(v >= 60 && v <= 100)) { $("#scoreHint").textContent = "الموزونة لازم تكون بين 60 و100."; $("#scoreHint").classList.add("err"); }
    else if (S.score != null) inp.value = S.score.toFixed(2);
  });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { inp.blur(); $("#pos")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" }); } });
  $$(".hscore .pm").forEach((b) => b.onclick = () => {
    const base = S.score ?? 85;
    setScore(Math.min(100, Math.max(60, base + +b.dataset.d)));
    inp.value = S.score.toFixed(2);
    inp.classList.remove("bump"); void inp.offsetWidth; inp.classList.add("bump");
  });
  // weighted score calculator: 50% Qudrat + 50% KFUPM achievement test (out of 1000)
  const q = $("#cQ"), t = $("#cT"), out = $("#cOut"), use = $("#cUse");
  const calc = () => {
    const Q = parseFloat(q.value), T = parseFloat(t.value);
    const ok = Q >= 0 && Q <= 100 && T >= 0 && T <= 1000;
    const w = ok ? Math.round((Q * 0.5 + T * 0.05) * 100) / 100 : null;
    out.textContent = ok ? `موزونتك = ${w.toFixed(2)}` : "";
    use.disabled = !ok || w < 60;
    use.dataset.w = w ?? "";
  };
  q.oninput = calc; t.oninput = calc;
  use.onclick = () => { setScore(+use.dataset.w); inp.value = S.score.toFixed(2); $("#pos")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" }); };
}

async function insertHeroArt() {
  const svg = await S.heroSvg;
  const el = $("#heroArt");
  if (!el || !svg) return;
  el.innerHTML = svg;
  const root = el.firstElementChild;
  if (S.heroDrawn || REDUCED) root?.classList.add("kc-static");
  S.heroDrawn = true;
  parallax(el, root);
}
// gentle depth: the sky layer lags behind the campus as the hero scrolls away
function parallax(box, root) {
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

/* ------------------------------------------------------------------ KPIs + executive summary */
function kpisHTML() {
  const k = S.D.kpi;
  return `
  <section class="kpis reveal">
    <div class="kpi"><b data-count="${k.meanShift.toFixed(1)}" data-dec="1" data-pre="+">+${k.meanShift.toFixed(1)}</b><span>متوسط ارتفاع الحدود المتوقع عن دفعة 26</span></div>
    <div class="kpi"><b data-count="${Math.round(k.test27)}">${Math.round(k.test27)}</b><span>متوسط التحصيلي المبكر هالسنة، مقابل ${Math.round(k.test26)} السنة الماضية</span></div>
    <div class="kpi"><b data-count="${k.margin}" data-dec="1" data-pre="±">±${k.margin}</b><span>هامش الخطأ المعتاد في توقع كل تخصص</span></div>
    <div class="kpi"><b data-count="${k.maeModel.toFixed(2)}" data-dec="2">${k.maeModel.toFixed(2)}</b><span>خطأ النموذج لما توقع 2026، مقابل ${k.maeNaive.toFixed(2)} للطريقة البسيطة</span></div>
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
      ${pt("trend", `<b>الاتجاه:</b> الحدود بترتفع هالسنة بمتوسط <span class="num">+${k.meanShift.toFixed(1)}</span> نقطة، ومتوسط الحدود ينتقل من <span class="num">${k.cut26mean}</span> إلى <span class="num">${k.cut27mean}</span>.`)}
      ${pt("gear", `<b>السبب:</b> متوسط التحصيلي المبكر <span class="num">${Math.round(k.test27)}</span> مقابل <span class="num">${Math.round(k.test26)}</span>، ونسبة اللي فوق 85 بين أصحاب 80 فأكثر صارت <span class="num">${Math.round(k.share85_27)}%</span> بدل <span class="num">${Math.round(k.share85_26)}%</span>.`)}
      ${pt("target", `<b>القمة والقاع:</b> أعلى حد متوقع ${names(ms.filter((m) => m.central === topV))} عند <span class="num">${f2(topV)}</span>، وأقله ${names(ms.filter((m) => m.central === lowV))} عند <span class="num">${f2(lowV)}</span>.`)}
      ${pt("warn", `<b>المخاطر:</b> ممكن يطلع أعلى من التوقع: ${names(ms.filter((m) => m.tilt === "up"))}. وممكن ينزل عنه: ${names(ms.filter((m) => m.tilt === "down"))}.`)}
      ${pt("shield", `<b>الدقة:</b> خطأ النموذج <span class="num">${k.maeModel.toFixed(2)}</span> نقطة لما توقع 2026، مقابل <span class="num">${k.maeNaive.toFixed(2)}</span> للطريقة البسيطة. وهامش الخطأ المعتاد <span class="num">±${k.margin}</span>.`)}
    </div>
  </section>`;
}

/* ------------------------------------------------------------------ "where do I stand?" dashboard */
function buildPos() {
  const box = $("#pos");
  if (!box) return;
  if (S.score == null) {
    posReady = false;
    box.dataset.mode = "empty";
    box.innerHTML = `
      <div class="head">${STAR}${gl("pos", "", "وين أقف بين المتقدمين؟")}</div>
      <div class="empty-pos">
        <div class="gauge ghost">${gaugeSVG()}<div class="g-num"><b>؟</b></div></div>
        <p>اكتب موزونتك فوق، وتطلع لك هنا: موقعك بين المتقدمين، وكم تعادل في الدفعات السابقة، وكم بينك وبين حدود كل تخصص.</p>
        <button class="btn" id="tryEx">جرّب بمثال: 85.00</button>
      </div>`;
    $("#tryEx").onclick = () => { setScore(85); $("#scoreIn").value = "85.00"; };
    return;
  }
  if (box.dataset.mode !== "full") {
    box.dataset.mode = "full";
    box.innerHTML = posHTML();
    wirePos();
    if (box.classList.contains("in")) { posReady = true; updatePos(); }
    else box.addEventListener("revealed", () => { posReady = true; updatePos(); }, { once: true });
  } else updatePos();
}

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

function posHTML() {
  return `
    <div class="head">${STAR}${gl("pos", "", "وين أقف بين المتقدمين؟")}</div>
    <p class="small sub">مقارنة مع عينة غير رسمية: ${fmtInt(S.D.n27all)} متقدم سعودي في الفترة الأولى من دفعة 27.</p>
    <div class="pos-top">
      <div class="gauge">${gaugeSVG()}<div class="g-num"><b id="gNum">0</b><span>موقعك المئوي</span></div></div>
      <div class="ab">
        <p class="ab-line" id="abLine"></p>
        <div class="abbar" aria-hidden="true"><i id="abBelow"></i><span class="pin" id="abPin">أنت</span></div>
        <div class="ab-l"><span>أقل منك <b id="abB">0%</b></span><span>أعلى منك <b id="abA">0%</b></span></div>
        <p class="small" id="abRange"></p>
      </div>
    </div>
    <div class="whatif">
      <label for="wi">ماذا لو صارت موزونتك <b id="wiV" class="num"></b>؟</label>
      <input type="range" id="wi" min="80" max="92" step="0.05">
      <div class="wi-row"><span class="tag" id="wiTag">موزونتك الحالية</span><button class="chip" id="wiReset" hidden>رجّع لموزونتي</button></div>
    </div>
    <h3 class="qh">كم تعادل موزونتك في الدفعات السابقة؟</h3>
    <div class="eqc" id="eqc"></div>
    <p class="small" id="eqTxt"></p>
    <h3 class="qh">كيف تغيّرت المنافسة؟</h3>
    <div class="distc" id="distc"></div>
    <p class="small">الأعمدة: نسبة كل فئة من المتقدمين اللي موزونتهم 80 فأكثر في 2027. الخط: نفس النسبة في 2026. الخط الذهبي: موزونتك.</p>
    <h3 class="qh">كم بينك وبين حدود التخصصات؟</h3>
    <div class="cls3" id="cls3">
      <button data-f="above" class="c-above"><b id="nAbove">0</b><span>فوق النطاق</span></button>
      <button data-f="within" class="c-within"><b id="nWithin">0</b><span>داخل النطاق</span></button>
      <button data-f="below" class="c-below"><b id="nBelow">0</b><span>تحت النطاق</span></button>
    </div>
    <div class="gaps" id="gaps"></div>
    <p class="small">أقرب التخصصات لموزونتك. العمود يوضح الفرق بين موزونتك والحد المتوقع (يسار = أعلى من التوقع). اضغط أي تخصص لتفاصيله.</p>
    <details class="dq"><summary>${ICON.info}<span>حدود هذي الأرقام</span></summary>
      <ul>
        <li>العينة استبيان غير رسمي، مو كل المتقدمين.</li>
        <li>فئات 2026 و2027 بنقطة وحدة، فالموقع داخل الفئة تقديري. فئات 2025 عريضة (5 نقاط)، فمكافئها تقريبي أكثر.</li>
        <li>التكافؤ هنا في الموقع النسبي داخل شريحة 80 فأكثر، مو في فرصة القبول.</li>
        <li>«فوق النطاق» يعني موزونتك أعلى من أعلى تقدير للحد، مو ضمان قبول. و«تحت النطاق» مو رفض.</li>
      </ul>
    </details>`;
}

function wirePos() {
  const wi = $("#wi");
  wi.oninput = () => { whatIf = +wi.value; if (Math.abs(whatIf - S.score) < 0.001) whatIf = null; updatePos(true); };
  $("#wiReset").onclick = () => { whatIf = null; updatePos(); };
  $$("#cls3 button").forEach((b) => b.onclick = () => {
    setFilter(b.dataset.f);
    $("#majors")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  });
}

function updatePos(fromSlider = false) {
  if (!posReady || S.score == null || !$("#gVal")) return;
  const D = S.D, s = whatIf ?? S.score, p = position(D, s), e = equivalents(D, s);
  const dur = fromSlider ? 250 : 900;
  // gauge
  const pr = p.known ? p.below : 0;
  $("#gVal").style.strokeDashoffset = 1 - Math.max(0.004, pr);
  const band = $("#gBand");
  if (p.known) { band.style.strokeDasharray = `${Math.max(0.003, p.hi - p.lo)} 3`; band.style.strokeDashoffset = -p.lo; band.style.opacity = 1; }
  else band.style.opacity = 0;
  $("#gNeedle").style.transform = `rotate(${-180 * pr}deg)`;
  const gNum = $("#gNum");
  if (p.known) setNum(gNum, Math.round(pr * 100), 0, dur); else { gNum.dataset.v = "NaN"; gNum.textContent = "—"; }
  // above / below
  const B = p.known ? Math.round(p.below * 100) : null, A = p.known ? 100 - B : null;
  $("#abLine").innerHTML = !p.known
    ? `موزونتك تحت 78: من ضمن أقل <b>${Math.round(p.maxBelow * 100)}%</b> من العينة تقريباً، وما عندنا تفصيل أدق تحت 78.`
    : p.top ? `موزونتك أعلى من كل العينة تقريباً.` : `موزونتك أعلى من نحو <b>${B}%</b> من العينة، ونحو <b>${A}%</b> أعلى منك.`;
  $("#abBelow").style.width = (p.known ? p.below * 100 : 0) + "%";
  $("#abPin").style.right = (p.known ? p.below * 100 : 0) + "%";
  setNum($("#abB"), B ?? 0, 0, dur, (v) => (B == null ? "—" : Math.round(v) + "%"));
  setNum($("#abA"), A ?? 0, 0, dur, (v) => (A == null ? "—" : Math.round(v) + "%"));
  $("#abRange").textContent = p.known && !p.top ? `الفئات بنقطة وحدة، فموقعك الفعلي بين ${Math.round(p.lo * 100)}% و${Math.round(p.hi * 100)}% حسب مكانك داخل فئتك.` : "";
  // what-if controls
  const wi = $("#wi");
  if (document.activeElement !== wi) wi.value = s;
  $("#wiV").textContent = s.toFixed(2);
  $("#wiTag").textContent = whatIf == null ? "موزونتك الحالية" : `افتراضي (${(s - S.score >= 0 ? "+" : "") + (s - S.score).toFixed(2)})`;
  $("#wiTag").classList.toggle("hyp", whatIf != null);
  $("#wiReset").hidden = whatIf == null;
  // equivalents, distribution, gaps
  eqUpdate(s, e, fromSlider);
  distUpdate(s);
  const c = counts(D, s);
  setNum($("#nAbove"), c.above, 0, dur); setNum($("#nWithin"), c.within, 0, dur); setNum($("#nBelow"), c.below, 0, dur);
  gapsUpdate(s);
}

/* equivalence slope chart: 2025 (right) → 2026 → 2027 (left) */
let eqState = null;
function eqUpdate(s, e, fast) {
  const box = $("#eqc"), txt = $("#eqTxt");
  if (!e) {
    box.innerHTML = `<div class="na">لا تتوفر بيانات كافية للمقارنة تحت 80.</div>`; eqState = null;
    txt.textContent = "المقارنة بين الدفعات تتم داخل شريحة 80 فأكثر فقط، لأن بيانات 2026 ما فيها تفصيل تحت 79.";
    return;
  }
  const y25top = e.y25 == null || e.y25 >= 90, v25 = y25top ? 90 : e.y25, v26 = e.y26;
  const vals = [v25, v26, s];
  const W = Math.max(280, Math.min(900, box.clientWidth || 320)), H = 170, padX = 46, T = 30, B = 34;
  const lo = Math.floor(Math.min(...vals) - 0.6), hi = Math.ceil(Math.max(...vals) + 0.6);
  const X = (i) => W - padX - i * ((W - 2 * padX) / 2);
  const Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  if (!eqState || eqState.W !== W || !box.querySelector("svg")) {
    box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="المكافئ في الدفعات السابقة">
      <g class="eq-grid"></g>
      <path class="eq-line" pathLength="1"/>
      ${[0, 1, 2].map((i) => `<g class="eq-pt" data-i="${i}"><circle r="${i === 2 ? 10 : 8}"/><text text-anchor="middle" class="eq-v"></text></g>`).join("")}
      ${["2025", "2026", "2027"].map((y, i) => `<text x="${X(i)}" y="${H - 10}" text-anchor="middle" class="eq-y">${y}${i === 2 ? " (أنت)" : ""}</text>`).join("")}
    </svg>`;
    eqState = { W, cur: vals.slice(), lo, hi };
  }
  const st = eqState, from = st.cur.slice(), fromLo = st.lo, fromHi = st.hi, t0 = performance.now(), dur = fast || REDUCED ? 0 : 700;
  const svg = box.querySelector("svg"), line = svg.querySelector(".eq-line"), pts = [...svg.querySelectorAll(".eq-pt")], grid = svg.querySelector(".eq-grid");
  cancelAnimationFrame(st.raf);
  const frame = (t) => {
    const k = dur ? Math.min(1, (t - t0) / dur) : 1, q = 1 - Math.pow(1 - k, 3);
    const cur = vals.map((v, i) => from[i] + (v - from[i]) * q);
    const L = fromLo + (lo - fromLo) * q, Hh = fromHi + (hi - fromHi) * q;
    const Yk = (v) => T + ((Hh - v) / (Hh - L)) * (H - T - B);
    let g = "";
    for (let v = Math.ceil(L); v <= Math.floor(Hh); v++) g += `<line x1="22" x2="${W - 10}" y1="${Yk(v)}" y2="${Yk(v)}"/><text x="18" y="${Yk(v) + 4}" text-anchor="end">${v}</text>`;
    grid.innerHTML = g;
    line.setAttribute("d", cur.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Yk(v).toFixed(1)}`).join(""));
    pts.forEach((p, i) => {
      p.querySelector("circle").setAttribute("cx", X(i)); p.querySelector("circle").setAttribute("cy", Yk(cur[i]));
      const tx = p.querySelector("text"); tx.setAttribute("x", X(i)); tx.setAttribute("y", Yk(cur[i]) - 15);
      tx.textContent = i === 0 && y25top ? "90+" : (i === 0 ? "~" : "") + cur[i].toFixed(2);
    });
    st.cur = cur; st.lo = L; st.hi = Hh;
    if (k < 1) st.raf = requestAnimationFrame(frame);
  };
  st.raf = requestAnimationFrame(frame);
  txt.innerHTML = e.beyond
    ? "موزونتك أعلى من كل المتقدمين في العينة، فما فيه مكافئ دقيق في الدفعات السابقة."
    : `موزونتك <span class="num">${s.toFixed(2)}</span> تعادل تقريباً <span class="num">${e.y26.toFixed(2)}</span> في دفعة 26 و<span class="num">${y25top ? "90+" : e.y25.toFixed(2)}</span> في دفعة 25، بنفس موقعك داخل شريحة 80 فأكثر. هذا تكافؤ في الموقع النسبي، مو في فرصة القبول.`;
}

/* cohort comparison: 2027 bars vs 2026 line, share of the 80+ band per bin */
let distBuilt = 0;
function distUpdate(s) {
  const box = $("#distc"), sh = bandShares(S.D);
  const W = Math.max(280, Math.min(900, box.clientWidth || 320)), H = 180, P = 14, T = 26, B = 28;
  const k0 = sh[0].k, k1 = sh.at(-1).k + 1, mx = Math.max(...sh.map((r) => Math.max(r.y27, r.y26))) * 1.12;
  const X = (v) => W - P - ((v - k0) / (k1 - k0)) * (W - 2 * P);
  const Y = (v) => H - B - (v / mx) * (H - T - B);
  const bw = (W - 2 * P) / (k1 - k0);
  if (distBuilt !== W || !box.querySelector("svg")) {
    distBuilt = W;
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

function gapsUpdate(s) {
  const box = $("#gaps"), rows = nearest(S.D, s, 6), scale = 3;
  const key = rows.map((r) => r.i).join(",");
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    box.innerHTML = rows.map((r) => `
      <a class="gap" href="#/m/${encodeURIComponent(r.m.code)}" data-i="${r.i}">
        <span class="g-code">${esc(dcode(r.m))}</span>
        <span class="g-track"><i class="g-mid"></i><i class="g-bar"></i></span>
        <span class="g-val num"></span>
      </a>`).join("");
  }
  rows.forEach((r) => {
    const el = box.querySelector(`.gap[data-i="${r.i}"]`), cls = classify(r.m, s);
    const w = Math.min(1, Math.abs(r.gap) / scale) * 50;
    const bar = el.querySelector(".g-bar");
    bar.style.width = w + "%";
    bar.style.right = r.gap >= 0 ? "50%" : 50 - w + "%";
    el.className = `gap g-${cls}`;
    el.querySelector(".g-val").textContent = (r.gap >= 0 ? "+" : "−") + Math.abs(r.gap).toFixed(2);
    el.title = `${r.m.name}: التوقع ${f2(r.m.central)} (${f2(r.m.lower)}–${f2(r.m.upper)}) · ${CLS[cls].t}`;
  });
}

/* ------------------------------------------------------------------ majors: filters, search, sort, cards/table */
function majorsHTML(view) {
  const D = S.D;
  return `
  <section class="card reveal" id="majors">
    <div class="head">${STAR}${gl("pick", "", "اختر تخصصك")}
      <div class="seg view" role="group" aria-label="طريقة العرض"><button data-v="cards" class="${view === "cards" ? "on" : ""}">بطاقات</button><button data-v="table" class="${view === "table" ? "on" : ""}">جدول</button></div></div>
    <div class="tools">
      <label class="search">${ICON.search}<input type="search" id="q" placeholder="ابحث بالرمز أو الاسم" autocomplete="off" aria-label="ابحث عن تخصص"></label>
      <div class="seg" id="sort" role="group" aria-label="الترتيب">
        <button data-s="forecast" class="on">الأعلى حداً</button><button data-s="chance">فرصتي</button><button data-s="code">الرمز</button></div>
    </div>
    <div class="fchips" id="fchips"></div>
    <div class="grid" id="grid">${D.majors.map(card).join("")}</div>
    <div class="tbl-wrap" id="tblWrap" ${view === "table" ? "" : "hidden"}></div>
    <p class="empty" id="noRes" hidden>ما لقينا تخصص بهذا البحث.</p>
  </section>`;
}
function card(m, i) {
  const on = inList(m.code);
  return `<div class="mjw" data-i="${i}" data-code="${esc(m.code)}" style="--dl:${(i * 0.03).toFixed(3)}s">
    <a class="mj" href="#/m/${encodeURIComponent(m.code)}" aria-label="${esc(m.name)}">
      <span class="r1"><span class="code${dcode(m).length > 5 ? " long" : ""}">${esc(dcode(m))}</span>${m.c25 == null ? '<span class="new">جديد</span>' : ""}</span>
      <span class="nm">${esc(m.short)}</span>
      <span class="fc"><span>توقع 27</span><b class="num">${f2(m.central)}</b></span>
      <span class="pc"></span>
    </a>
    <button class="star${on ? " on" : ""}" aria-pressed="${on}" aria-label="${on ? "شيل من رغباتي" : "أضف لرغباتي"}">${ICON.starO}${ICON.starF}</button>
  </div>`;
}

function wireMajors(view) {
  const grid = $("#grid");
  grid.hidden = view === "table";
  grid.addEventListener("click", (e) => {
    const st = e.target.closest(".star");
    if (st) { e.preventDefault(); starToggle(st.closest(".mjw").dataset.code, st); return; }
    const a = e.target.closest("a.mj");
    if (a) nameBadge(a.querySelector(".code"));
  });
  $("#q").addEventListener("input", (e) => { query = norm(e.target.value); applyGrid(); });
  $$("#sort button").forEach((b) => b.onclick = () => {
    if (b.dataset.s === "chance" && S.score == null) { toast("اكتب موزونتك أول عشان نرتّب حسب فرصتك"); $("#scoreIn")?.focus(); return; }
    sortKey = b.dataset.s;
    $$("#sort button").forEach((x) => x.classList.toggle("on", x === b));
    applyGrid();
  });
  $$(".seg.view button").forEach((b) => b.onclick = () => setView(b.dataset.v));
  if (view === "table") renderTable();
  paintGrid();
  applyGrid(true);
}
function starToggle(code, btn) {
  const on = toggleList(code);
  if (on === null) { toast(`وصلت للحد الأعلى (30 رغبة). <a href="#/list">رتّب رغباتك</a>`); return; }
  if (btn) { btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop"); }
  const m = S.D.majors.find((x) => x.code === code);
  toast(on ? `انضاف ${esc(dcode(m))} لرغباتك ⭐ <a href="#/list">افتح رغباتي</a>` : `انشال ${esc(dcode(m))} من رغباتك`);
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
  if (v === "table") { renderTable(); grid.hidden = true; tbl.hidden = false; tbl.animate?.([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 380, easing: "ease-out" }); }
  else { tbl.hidden = true; grid.hidden = false; applyGrid(true); grid.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" }); }
}
function setFilter(f) {
  filter = filter === f ? "all" : f;
  applyGrid();
  if (!$("#tblWrap").hidden) renderTable();
}

function paintGrid() {
  const s = S.score;
  $$(".mjw").forEach((w) => {
    const i = +w.dataset.i, m = S.D.majors[i], a = w.querySelector(".mj");
    a.classList.remove("cls-above", "cls-within", "cls-below");
    const pc = a.querySelector(".pc");
    if (s == null) { pc.textContent = ""; return; }
    a.classList.add("cls-" + classify(m, s));
    const c = chanceOf(i, s);
    pc.textContent = c == null ? "…" : pctChip(c);
  });
  renderChips();
}
function renderChips() {
  const box = $("#fchips");
  if (!box) return;
  if (S.score == null) { box.innerHTML = `<p class="small">اكتب موزونتك وتتلوّن التخصصات: <span class="lg l-above"></span> فوق نطاق التوقع · <span class="lg l-within"></span> داخل النطاق · <span class="lg l-below"></span> تحت النطاق.</p>`; filter = "all"; return; }
  const c = counts(S.D, S.score);
  const chip = (f, label, n) => `<button class="fchip f-${f}${filter === f ? " on" : ""}" data-f="${f}" aria-pressed="${filter === f}"><span class="lg l-${f}"></span>${label} <b>${n}</b></button>`;
  box.innerHTML = chip("all", "الكل", S.D.majors.length) + chip("above", "فوق النطاق", c.above) + chip("within", "داخل النطاق", c.within) + chip("below", "تحت النطاق", c.below);
  box.querySelectorAll(".fchip").forEach((b) => b.onclick = () => { filter = b.dataset.f === "all" ? "all" : (filter === b.dataset.f ? "all" : b.dataset.f); applyGrid(); if (!$("#tblWrap").hidden) renderTable(); });
}
function visibleList() {
  const D = S.D, s = S.score;
  let idx = D.majors.map((_, i) => i);
  if (query) idx = idx.filter((i) => norm(D.majors[i].code + " " + D.majors[i].name + " " + D.majors[i].short + " " + dcode(D.majors[i])).includes(query));
  if (filter !== "all" && s != null) idx = idx.filter((i) => classify(D.majors[i], s) === filter);
  if (sortKey === "code") idx.sort((a, b) => dcode(D.majors[a]).localeCompare(dcode(D.majors[b])));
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
  $$("#fchips .fchip").forEach((b) => { b.classList.toggle("on", b.dataset.f === filter); b.setAttribute("aria-pressed", b.dataset.f === filter); });
  $$("#cls3 button").forEach((b) => b.classList.toggle("on", b.dataset.f === filter));
}

function renderTable() {
  const box = $("#tblWrap");
  if (!box) return;
  const D = S.D, s = S.score;
  let idx = visibleList();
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
      return (typeof va === "string" ? va.localeCompare(vb) : va - vb) * tableSort.dir;
    });
  }
  const th = (k, label, cls = "") => `<th class="${cls}" data-k="${k}" aria-sort="${tableSort.key === k ? (tableSort.dir > 0 ? "ascending" : "descending") : "none"}"><button>${label}${tableSort.key === k ? (tableSort.dir > 0 ? " ▲" : " ▼") : ""}</button></th>`;
  box.innerHTML = `
    <div class="tbl-tools"><span class="small">${idx.length} تخصص · اضغط عنوان العمود للترتيب</span>
      <button class="chip" id="printTbl">${ICON.print} اطبع أو احفظ PDF</button></div>
    <div class="tbl-scroll"><table class="tbl">
      <thead><tr><th class="ts"><span class="sr">رغباتي</span></th>${th("code", "الرمز")}${th("short", "التخصص", "hide-s")}${th("c25", "2025", "hide-s")}${th("c26", "2026", "hide-s")}${th("central", "توقع 27")}<th>النطاق</th>${th("chg", "التغير", "hide-s")}
        ${s != null ? th("chance", "فرصتك") + th("gap", "الفرق", "hide-s") : ""}<th class="hide-s">الثقة</th></tr></thead>
      <tbody>${idx.map((i) => {
        const m = D.majors[i], c = s == null ? null : chanceOf(i, s), cls = s == null ? "" : classify(m, s), d = m.central - m.c26, on = inList(m.code);
        return `<tr class="${cls ? "r-" + cls : ""}" data-code="${esc(m.code)}">
          <td class="ts"><button class="tstar${on ? " on" : ""}" data-code="${esc(m.code)}" aria-pressed="${on}" aria-label="رغباتي">${ICON.starO}${ICON.starF}</button></td>
          <td><a href="#/m/${encodeURIComponent(m.code)}" class="t-code">${esc(dcode(m))}</a></td>
          <td class="hide-s">${esc(m.short)}</td>
          <td class="num hide-s">${m.c25 == null ? "—" : f2(m.c25)}</td>
          <td class="num hide-s">${f2(m.c26)}</td>
          <td class="num b">${f2(m.central)}</td>
          <td class="num rng">${f2(m.lower)}–${f2(m.upper)}</td>
          <td class="num hide-s">+${d.toFixed(2)}</td>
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
function matrixHTML() {
  return `
  <section class="card reveal" id="mxCard">
    <div class="head">${STAR}${gl("matrix", "", "مصفوفة مونت كارلو")}</div>
    <p class="small" style="margin-top:0">كل خانة = فرصة القبول (%) لو كانت الموزونة بالرقم اللي فوقها، من 40,000 محاكاة لكل تخصص. عمود «أنت» يطلع لما تكتب موزونتك. اضغط أي صف يفتح التخصص.</p>
    <div class="controls">
      <div class="ctl"><label for="comp">المنافسة على المقعد <span class="num" id="vComp"></span></label>
        <input type="range" id="comp" min="-10" max="20" step="1" value="${Math.round(S.homeOpts.comp * 100)}"><div class="hint">موجب = متقدمين أكثر أو مقاعد أقل</div></div>
      <div class="ctl"><label for="p2">أثر الفترة الثانية <span class="num" id="vP2"></span></label>
        <input type="range" id="p2" min="0" max="1" step="0.05" value="${S.homeOpts.p2}"><div class="hint">كم ترفع إعادة اختبار الجامعة الحدود (نقطة)</div></div>
    </div>
    <div class="mprog" id="mprog"><i></i></div>
    <div class="mx-wrap"><div class="mx" id="mx"></div></div>
    <div style="max-width:340px;margin-top:12px"><div class="grad"></div><div class="grad-l"><span>فرصة ضعيفة</span><span>فرصة عالية</span></div></div>
    <p class="small" id="mxNote"></p>
  </section>`;
}
function wireMatrix() {
  const show = () => {
    const c = +$("#comp").value;
    $("#vComp").textContent = (c > 0 ? "+" : "") + c + "%";
    $("#vP2").textContent = (+$("#p2").value).toFixed(2);
  };
  show();
  let t = null;
  const rerun = () => { show(); clearTimeout(t); t = setTimeout(() => { S.homeOpts = { comp: +$("#comp").value / 100, p2: +$("#p2").value }; ensureHomeSim(); }, 260); };
  $("#comp").oninput = rerun; $("#p2").oninput = rerun;
  $("#mxCard").addEventListener("revealed", showMatrix, { once: true });
  // crosshair: highlight the row label and the column header of the hovered cell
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

async function ensureHomeSim() {
  const opts = { ...S.homeOpts };
  if (S.home && S.home.opts.comp === opts.comp && S.home.opts.p2 === opts.p2) { afterSim(false); return; }
  const prog = $("#mprog");
  prog?.classList.add("on"); prog?.style.setProperty("--p", 0.04);
  $("#mx")?.classList.add("busy");
  if ($("#mxNote")) $("#mxNote").textContent = "جاري تشغيل المحاكاة…";
  const cols = await homeSim(opts, (p) => $("#mprog")?.style.setProperty("--p", p));
  if (opts.comp !== S.homeOpts.comp || opts.p2 !== S.homeOpts.p2) return; // a newer request replaced this one
  S.home = { cols, opts };
  afterSim(true);
}
function afterSim(fresh) {
  setTimeout(() => $("#mprog")?.classList.remove("on"), 300);
  $("#mx")?.classList.remove("busy");
  if ($("#mxNote")) $("#mxNote").textContent = `${fmtInt(S.home.cols[0].length * S.D.majors.length)} نتيجة محاكاة (${fmtInt(S.home.cols[0].length)} لكل تخصص).`;
  const mx = $("#mx");
  if (mx) {
    const compact = ($("#mxCard")?.clientWidth || 400) < 600;
    if (fresh && mx.dataset.ready === "1" && mx.classList.contains("compact") === compact && mx.dataset.you === (S.score != null ? "1" : "0")) repaintMatrix();
    else layoutMatrix();
  }
  paintGrid();
  if (sortKey === "chance") applyGrid();
  if (!$("#tblWrap")?.hidden) renderTable();
}
export function layoutMatrix() {
  const mx = $("#mx");
  if (!mx || !S.home) return;
  const compact = ($("#mxCard")?.clientWidth || 400) < 600, you = S.score != null, shown = mx.classList.contains("shown");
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
  repaintMatrix();
  mx.dataset.ready = "1";
  if (shown) { mx.classList.remove("shown"); void mx.offsetWidth; }
  showMatrix();
}
function showMatrix() {
  const mx = $("#mx");
  if (mx && mx.dataset.ready === "1" && $("#mxCard")?.classList.contains("in")) requestAnimationFrame(() => mx.classList.add("shown"));
}
function repaintMatrix() {
  const mx = $("#mx");
  if (!mx || !S.home) return;
  $$(".c:not(.yc)", mx).forEach((c) => {
    const i = +c.dataset.i, j = +c.dataset.j;
    paintCell(c, chanceSorted(S.home.cols[i], SCORES[j]), `${dcode(S.D.majors[i])} عند ${SCORES[j]}`);
  });
  paintYou(true);
}
function paintCell(c, p, label) {
  c.style.backgroundColor = colorFor(p);
  c.style.color = p >= 0.5 ? "#F3F0E7" : "#293B36";
  c.textContent = pctTxt(p);
  c.title = `${label}: فرصة ${pctTxt(p)}%`;
}
function paintYou(fromLayout) {
  const mx = $("#mx");
  if (!mx || !S.home || (mx.dataset.ready !== "1" && !fromLayout)) return;
  if (!fromLayout && mx.dataset.you !== (S.score != null ? "1" : "0")) { layoutMatrix(); return; }
  if (S.score == null) return;
  $$(".c.yc", mx).forEach((c) => {
    const i = +c.dataset.i;
    paintCell(c, chanceSorted(S.home.cols[i], S.score), `${dcode(S.D.majors[i])} بموزونتك ${S.score.toFixed(2)}`);
  });
}

export function onHomeResize() {
  if ($("#mx") && S.home) { const compact = $("#mxCard").clientWidth < 600; if ((SCORES === SCORES_COMPACT) !== compact) layoutMatrix(); }
  if ($("#eqc") && S.score != null) { eqState = null; distBuilt = 0; updatePos(true); }
}
