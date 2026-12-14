import { GLYPHS } from "./glyphs.js";
import { simulate, column, quantile } from "./engine.js";

const $ = (s, el = document) => el.querySelector(s);
const app = $("#app"), top = $("#top");
const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem("kfupmer:" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("kfupmer:" + k, JSON.stringify(v)); } catch { /* storage unavailable */ } },
};
const f2 = (v) => Number(v).toFixed(2);
const ceil4 = (v) => (Math.ceil(v * 4 - 1e-9) / 4).toFixed(2);
const fmtInt = (v) => Math.round(v).toLocaleString("en-US");
const pctTxt = (p) => (p >= 0.995 ? "99+" : p < 0.005 ? "0" : Math.round(p * 100).toString());
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const DISC = "موقع مستقل وغير رسمي. التوقعات مبنية على استبيانات طلابية غير رسمية، ولا تمثل جامعة الملك فهد للبترول والمعادن ولا أي أرقام معتمدة منها.";
const SCORES_FULL = Array.from({ length: 15 }, (_, i) => 83 + i * 0.5);
const SCORES_COMPACT = Array.from({ length: 8 }, (_, i) => 83 + i);
let SCORES = SCORES_FULL;
const dcode = (m) => (m.code === "BIOE Pre-Med" ? "Pre-Med" : m.code);

let D, role = store.get("role", null), score = store.get("score", null), home = null, homeOpts = { comp: 0, p2: 0.25 }, cur = null;
let heroDrawn = false;
const heroSvg = fetch("/assets/campus.svg").then((r) => (r.ok ? r.text() : "")).catch(() => "");
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// headings are drawn from Thmanyah outlines; with draw=true they sketch themselves in, right to left
function gl(key, cls = "", label = "", draw = true) {
  const g = GLYPHS[key];
  if (!g) return `<span class="${cls}">${esc(label)}</span>`;
  return `<span class="gl${draw ? " draw" : ""} ${cls}" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 ${g.w} ${g.h}" aria-hidden="true">` +
    `<path class="gp" pathLength="1" d="${g.d}" fill="currentColor"/></svg></span>`;
}

/* ------------------------------------------------------------------ calm motion */
let io = null;
function observe(root = document) {
  const els = [...root.querySelectorAll(".reveal:not(.in)")];
  if (REDUCED || !("IntersectionObserver" in window)) { els.forEach(revealNow); return; }
  if (!io) io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { io.unobserve(en.target); revealNow(en.target); }
  }), { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
  els.forEach((e) => io.observe(e));
}
function revealNow(el) {
  el.classList.add("in");
  el.querySelectorAll("[data-count]").forEach(countUp);
  if (el.id === "mxCard") showMatrix();
}
function countUp(el) {
  const to = +el.dataset.count, dec = +(el.dataset.dec || 0), pre = el.dataset.pre || "";
  if (REDUCED) { el.textContent = pre + to.toFixed(dec); return; }
  const t0 = performance.now(), dur = 1500;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = pre + (to * easeOut(k)).toFixed(dec);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const STAR = `<svg class="star" viewBox="0 0 40 40" aria-hidden="true"><polygon points="20,3 24.6,14.3 36.8,14.7 27.2,22.3 30.6,34 20,27.2 9.4,34 12.8,22.3 3.2,14.7 15.4,14.3" fill="#D5B779" stroke="#293B36" stroke-width="3" stroke-linejoin="round"/></svg>`;
const ICON = {
  target: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#D5B779" stroke="#293B36" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="#F3F0E7" stroke="#293B36" stroke-width="2"/><circle cx="12" cy="12" r="2" fill="#123C32"/></svg>`,
  trend: `<svg viewBox="0 0 24 24"><rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="#C9D6CE" stroke="#293B36" stroke-width="2"/><path d="M5 16l4.5-4.5 3 3L19 8" fill="none" stroke="#123C32" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  gear: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#7D9B8B" stroke="#293B36" stroke-width="2"/><path d="M12 6v3M12 15v3M6 12h3M15 12h3" stroke="#F3F0E7" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="2.6" fill="#F3F0E7" stroke="#293B36" stroke-width="1.6"/></svg>`,
  shield: `<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 6-8 11-8 11S4 17 4 11V5z" fill="#123C32" stroke="#293B36" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="#D5B779" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  warn: `<svg viewBox="0 0 24 24"><path d="M12 2.5L22 20.5H2z" fill="#EFE2C2" stroke="#293B36" stroke-width="2" stroke-linejoin="round"/><path d="M12 9v5" stroke="#293B36" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17" r="1.4" fill="#293B36"/></svg>`,
  dice: `<svg viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" fill="#F3F0E7" stroke="#293B36" stroke-width="2"/><circle cx="7.5" cy="7.5" r="1.7" fill="#123C32"/><circle cx="16.5" cy="16.5" r="1.7" fill="#123C32"/><circle cx="12" cy="12" r="1.7" fill="#D5B779"/><circle cx="16.5" cy="7.5" r="1.7" fill="#123C32"/><circle cx="7.5" cy="16.5" r="1.7" fill="#123C32"/></svg>`,
};
const CAP = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 24L32 12l26 12-26 12z" fill="#123C32" stroke="#293B36" stroke-width="3" stroke-linejoin="round"/><path d="M16 29v11c0 4 7 8 16 8s16-4 16-8V29l-16 7z" fill="#7D9B8B" stroke="#293B36" stroke-width="3" stroke-linejoin="round"/><path d="M52 26v14" stroke="#293B36" stroke-width="3" stroke-linecap="round"/><circle cx="52" cy="43" r="3.5" fill="#D5B779" stroke="#293B36" stroke-width="2.5"/></svg>`;
const CHART = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="8" width="52" height="46" rx="10" fill="#F3F0E7" stroke="#293B36" stroke-width="3"/><rect x="14" y="34" width="8" height="12" rx="2" fill="#7D9B8B" stroke="#293B36" stroke-width="2.5"/><rect x="28" y="26" width="8" height="20" rx="2" fill="#D5B779" stroke="#293B36" stroke-width="2.5"/><rect x="42" y="16" width="8" height="30" rx="2" fill="#123C32" stroke="#293B36" stroke-width="2.5"/></svg>`;

function colorFor(p) {
  const stops = [[0, [239, 232, 216]], [0.25, [201, 214, 206]], [0.5, [125, 155, 139]], [0.75, [46, 90, 76]], [1, [18, 60, 50]]];
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const [a, ca] = stops[i - 1], [b, cb] = stops[i], t = (p - a) / (b - a);
      return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * t)).join(",")})`;
    }
  }
  return "rgb(18,60,50)";
}
function upper(sorted, x) { // count of values <= x
  let lo = 0, hi = sorted.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m] <= x) lo = m + 1; else hi = m; }
  return lo;
}
const chanceSorted = (sorted, x) => upper(sorted, x) / sorted.length;
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

/* ------------------------------------------------------------------ shell */
function renderTop() {
  top.innerHTML = `
    <a class="brand" href="#/" aria-label="KFUPMer الرئيسية"><img src="/assets/emblem.svg" alt="">${gl("brand", "wm", "KFUPMer", false)}</a>
    <a class="chip" href="#/method">كيف حسبنا؟</a>
    <button class="chip gold" id="roleBtn" aria-label="غيّر نوع العرض">${role === "exec" ? "تنفيذي" : "طالب"}</button>`;
  $("#roleBtn").onclick = () => askRole(true);
}
function footer() {
  return `<footer class="foot"><div class="disc">${DISC}</div>
    <p class="small">الأرقام توقعات تقديرية وليست ضمان قبول ولا رفض. آخر تحديث: ديسمبر 2026 (بيانات دفعة 27 من الفترة الأولى).</p></footer>`;
}
function askRole(force = false) {
  if (role && !force) return;
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `<div class="card" role="dialog" aria-modal="true" aria-label="مين أنت؟">
      ${gl("who", "in", "مين أنت؟")}
      <p class="small" style="margin:0">نعرض لك الأرقام نفسها، بس نشرحها بالطريقة اللي تناسبك.</p>
      <div class="who">
        <button data-r="student">${CAP}طالب<span>أبي أعرف وين موزونتي</span></button>
        <button data-r="exec">${CHART}تنفيذي<span>أبي الصورة الكاملة والمخاطر</span></button>
      </div></div>`;
  document.body.appendChild(m);
  m.querySelectorAll("button").forEach((b) => b.onclick = () => {
    role = b.dataset.r; store.set("role", role);
    m.style.transition = "opacity .35s ease"; m.style.opacity = "0";
    setTimeout(() => { m.remove(); renderTop(); route(); }, REDUCED ? 0 : 320);
  });
}

/* ------------------------------------------------------------------ home */
async function computeHome(progress) {
  const runs = 40000, chunks = 4, per = runs / chunks, M = D.majors.length;
  const cols = D.majors.map(() => new Float32Array(runs));
  for (let c = 0; c < chunks; c++) {
    const s = simulate(D, { runs: per, seed: 1000 + c, ...homeOpts });
    for (let i = 0; i < M; i++) cols[i].set(column(s, i), c * per);
    progress?.((c + 1) / chunks);
    await nextFrame();
  }
  cols.forEach((v) => v.sort());
  home = { cols, runs, opts: { ...homeOpts } };
  return home;
}

function renderHome() {
  const k = D.kpi;
  const isExec = role === "exec";
  app.innerHTML = `
    <section class="hero reveal">
      ${gl("hero", "t", "حدود القبول 2027")}
      <p class="lead">توقعات مستقلة لأقل موزونة مقبولة في كل تخصص بالمسار الأساسي في جامعة الملك فهد للبترول والمعادن، مبنية على استبيانات الطلاب ومحاكاة مونت كارلو.</p>
      <div class="badges"><span class="chip flat">غير رسمي</span><span class="chip flat">34 تخصص</span><span class="chip flat green">دفعة 27</span></div>
      <div class="art" id="heroArt"></div>
    </section>

    <section class="card reveal" id="scoreCard">
      <div class="head">${STAR}${gl("yourscore", "", "موزونتك")}</div>
      <p class="small" style="margin-top:0">${isExec ? "أدخل أي موزونة لترى موقعها من كل تخصص." : "اكتب موزونتك وتتلون التخصصات حسب فرصتك."}</p>
      <div class="score">
        <button type="button" id="minus" aria-label="أنقص">−</button>
        <input id="scoreIn" type="number" inputmode="decimal" step="0.05" min="70" max="100" placeholder="مثال 86.50" value="${score ?? ""}" aria-label="موزونتك">
        <button type="button" id="plus" aria-label="زد">+</button>
      </div>
    </section>

    <section class="kpis reveal">
      <div class="kpi"><b data-count="${k.meanShift.toFixed(1)}" data-dec="1" data-pre="+">+${k.meanShift.toFixed(1)}</b><span>متوسط ارتفاع الحدود المتوقع عن دفعة 26</span></div>
      <div class="kpi"><b data-count="${Math.round(k.test27)}">${Math.round(k.test27)}</b><span>متوسط التحصيلي المبكر هالسنة، مقابل ${Math.round(k.test26)} السنة الماضية</span></div>
      <div class="kpi"><b data-count="${k.margin}" data-dec="1" data-pre="±">±${k.margin}</b><span>هامش الخطأ المعتاد في توقع كل تخصص</span></div>
      <div class="kpi"><b data-count="${k.maeModel.toFixed(2)}" data-dec="2">${k.maeModel.toFixed(2)}</b><span>خطأ النموذج لما توقع 2026، مقابل ${k.maeNaive.toFixed(2)} للطريقة البسيطة</span></div>
    </section>

    <section class="card reveal">
      <div class="head">${STAR}${gl("pick", "", "اختر تخصصك")}</div>
      <div class="legend" id="lg" hidden><span><i style="background:#DCE8DF"></i>آمن (90% فأكثر)</span><span><i style="background:#EFE2C2"></i>ممكن (50–90%)</span><span><i style="background:#EDEAE2"></i>صعب (أقل من 50%)</span></div>
      <div class="grid" id="grid">${D.majors.map((m, i) => `
        <button class="mj" style="--dl:${(i * 0.035).toFixed(3)}s" data-code="${esc(m.code)}" aria-label="${esc(m.name)}">
          <span class="pc"></span>${m.c25 == null ? '<span class="new">جديد</span>' : ""}
          <span class="code${dcode(m).length > 5 ? " long" : ""}">${esc(dcode(m))}</span><span class="nm">${esc(m.short)}</span>
          <span class="fc"><span>توقع 27</span><b class="num">${f2(m.central)}</b></span>
        </button>`).join("")}
      </div>
    </section>

    <section class="card reveal" id="mxCard">
      <div class="head">${STAR}${gl("matrix", "", "مصفوفة مونت كارلو")}</div>
      <p class="small" style="margin-top:0">كل خانة = فرصة القبول (%) لو كانت الموزونة بالرقم اللي فوقها، من 40,000 محاكاة لكل تخصص. اكتب موزونتك فوق ويطلع لك عمود «أنت». اضغط أي صف يفتح التخصص.</p>
      <div class="controls">
        <div class="ctl"><label>المنافسة على المقعد <span class="num" id="vComp"></span></label>
          <input type="range" id="comp" min="-10" max="20" step="1" value="${Math.round(homeOpts.comp * 100)}"><div class="hint">موجب = متقدمين أكثر أو مقاعد أقل</div></div>
        <div class="ctl"><label>أثر الفترة الثانية <span class="num" id="vP2"></span></label>
          <input type="range" id="p2" min="0" max="1" step="0.05" value="${homeOpts.p2}"><div class="hint">كم ترفع إعادة اختبار الجامعة الحدود (نقطة)</div></div>
      </div>
      <div class="mprog" id="mprog"><i></i></div>
      <div class="mx-wrap"><div class="mx" id="mx"></div></div>
      <div style="max-width:340px;margin-top:12px"><div class="grad"></div><div class="grad-l"><span>فرصة ضعيفة</span><span>فرصة عالية</span></div></div>
      <p class="small" id="mxNote"></p>
    </section>
    ${footer()}`;

  const grid = $("#grid");
  grid.querySelectorAll(".mj").forEach((b) => b.onclick = () => { location.hash = "#/m/" + encodeURIComponent(b.dataset.code); });
  const inp = $("#scoreIn");
  const setScore = (v, fromBtn) => {
    score = v == null || isNaN(v) || v < 50 || v > 100 ? null : Math.round(v * 100) / 100;
    store.set("score", score);
    if (fromBtn && score != null) inp.value = score.toFixed(2);
    paintGrid(); paintYou();
  };
  inp.oninput = () => setScore(parseFloat(inp.value), false);
  $("#minus").onclick = () => setScore((score ?? 86.25) - 0.25, true);
  $("#plus").onclick = () => setScore((score ?? 85.75) + 0.25, true);

  const vComp = $("#vComp"), vP2 = $("#vP2");
  const showVals = () => {
    const c = +$("#comp").value;
    vComp.textContent = (c > 0 ? "+" : "") + c + "%";
    vP2.textContent = (+$("#p2").value).toFixed(2);
  };
  showVals();
  let t = null;
  const rerun = () => {
    showVals();
    clearTimeout(t);
    t = setTimeout(() => { homeOpts = { comp: +$("#comp").value / 100, p2: +$("#p2").value }; buildMatrix(true); }, 250);
  };
  $("#comp").oninput = rerun; $("#p2").oninput = rerun;
  buildMatrix(!home || home.opts.comp !== homeOpts.comp || home.opts.p2 !== homeOpts.p2);
  heroSvg.then((svg) => {
    const el = $("#heroArt");
    if (!el || !svg) return;
    el.innerHTML = svg;
    if (heroDrawn || REDUCED) el.firstElementChild?.classList.add("kc-static");
    heroDrawn = true;
  });
}

async function buildMatrix(recompute) {
  if (!$("#mx")) return;
  const prog = $("#mprog");
  if (recompute || !home) {
    $("#mx").classList.add("busy");
    prog.classList.add("on"); prog.style.setProperty("--p", 0.04);
    $("#mxNote").textContent = "جاري تشغيل المحاكاة…";
    await computeHome((p) => { $("#mprog")?.style.setProperty("--p", p); });
  }
  if (!$("#mx")) return; // navigated away meanwhile
  setTimeout(() => $("#mprog")?.classList.remove("on"), 350);
  $("#mx").classList.remove("busy");
  $("#mxNote").textContent = `${fmtInt(home.runs * D.majors.length)} نتيجة محاكاة (${fmtInt(home.runs)} لكل تخصص).`;
  const mx = $("#mx"), compact = ($("#mxCard")?.clientWidth || 400) < 600;
  if (mx.dataset.ready === "1" && mx.classList.contains("compact") === compact && mx.dataset.you === (score != null ? "1" : "0")) repaintMatrix();
  else layoutMatrix();
  paintGrid();
}

function layoutMatrix() {
  const mx = $("#mx");
  if (!mx || !home) return;
  const compact = ($("#mxCard")?.clientWidth || 400) < 600, you = score != null, shown = mx.classList.contains("shown");
  SCORES = compact ? SCORES_COMPACT : SCORES_FULL;
  mx.classList.toggle("compact", compact);
  mx.dataset.you = you ? "1" : "0";
  mx.style.gridTemplateColumns = `${compact ? 56 : 64}px repeat(${SCORES.length + (you ? 1 : 0)}, minmax(0, 1fr))`;
  const dl = (i, j) => `--dl:${(i * 0.026 + j * 0.04).toFixed(3)}s`;
  mx.innerHTML = `<div class="h"></div>` + (you ? `<div class="h you">أنت</div>` : "") +
    SCORES.map((s, j) => `<div class="h" style="${dl(0, j)}">${s % 1 ? s.toFixed(1) : s}</div>`).join("") +
    D.majors.map((m, i) => `<div class="rl" style="${dl(i, 0)}" data-code="${esc(m.code)}" title="${esc(m.name)}">${esc(dcode(m))}</div>` +
      (you ? `<div class="c yc" style="${dl(i, 0)}" data-i="${i}"></div>` : "") +
      SCORES.map((s, j) => `<div class="c" style="${dl(i, j + 1)}" data-i="${i}" data-j="${j}"></div>`).join("")).join("");
  mx.querySelectorAll(".rl, .c").forEach((el) => el.onclick = () => {
    const code = el.dataset.code ?? D.majors[+el.dataset.i].code;
    location.hash = "#/m/" + encodeURIComponent(code);
  });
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
  if (!mx || !home) return;
  mx.querySelectorAll(".c:not(.yc)").forEach((c) => {
    const i = +c.dataset.i, j = +c.dataset.j;
    paintCell(c, chanceSorted(home.cols[i], SCORES[j]), `${dcode(D.majors[i])} عند ${SCORES[j]}`);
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
  if (!mx || !home || mx.dataset.ready !== "1" && !fromLayout) return;
  if (!fromLayout && mx.dataset.you !== (score != null ? "1" : "0")) { layoutMatrix(); return; }
  if (score == null) return;
  mx.querySelectorAll(".c.yc").forEach((c) => {
    const i = +c.dataset.i;
    paintCell(c, chanceSorted(home.cols[i], score), `${dcode(D.majors[i])} بموزونتك ${score.toFixed(2)}`);
  });
}

function paintGrid() {
  const lg = $("#lg");
  if (!lg) return;
  lg.hidden = score == null || !home;
  document.querySelectorAll(".mj").forEach((b, i) => {
    b.classList.remove("safe", "maybe", "hard");
    if (score == null || !home) return;
    const p = chanceSorted(home.cols[i], score);
    b.classList.add(p >= 0.9 ? "safe" : p >= 0.5 ? "maybe" : "hard");
    b.querySelector(".pc").textContent = p >= 0.995 ? ">99%" : p < 0.005 ? "<1%" : Math.round(p * 100) + "%";
  });
}

/* ------------------------------------------------------------------ major page */
function yearsChart(m, width) {
  const W = Math.max(300, Math.min(1100, Math.round(width || 360))), H = W < 480 ? 240 : 280;
  const pts = [];
  if (m.c25 != null) pts.push({ x: 0, y: m.c25 });
  pts.push({ x: 1, y: m.c26 });
  const lo = Math.min(m.lower, m.c26, m.c25 ?? 99) - 0.5, hi = Math.max(m.upper, m.c25 ?? 0) + 0.7;
  const L = 44, Rr = 14, T = 30, B = 40, pad = 30;
  const X = (i) => W - Rr - pad - i * ((W - L - Rr - 2 * pad) / 2); // RTL: earliest on the right
  const Y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  let grid = "";
  for (let v = Math.ceil(lo); v <= Math.floor(hi); v++) grid += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E6DCC6" stroke-width="1.5"/><text x="${L - 10}" y="${Y(v) + 4}" font-size="11" fill="#8A9993" text-anchor="end">${v}</text>`;
  const line = pts.map((p, i) => `${i ? "L" : "M"}${X(p.x)} ${Y(p.y)}`).join(" ");
  const x27 = X(2), y27 = Y(m.central);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="موزونات السنوات">
    ${grid}
    <rect x="${x27 - 14}" y="${Y(m.upper)}" width="28" height="${Y(m.lower) - Y(m.upper)}" rx="12" fill="#EFE2C2" stroke="#293B36" stroke-width="2.5" class="ygrow" style="--dl:1.45s"/>
    <path d="${line}" pathLength="1" fill="none" stroke="#7D9B8B" stroke-width="4" stroke-linecap="round" class="ydraw"/>
    <path d="M${X(1)} ${Y(m.c26)} L${x27} ${y27}" fill="none" stroke="#123C32" stroke-width="4" stroke-dasharray="8 8" stroke-linecap="round" class="yfade" style="--dl:1.7s"/>
    ${pts.map((p, k) => `<g class="yfade" style="--dl:${(0.25 + (pts.length === 1 ? 0.6 : k * 1.2)).toFixed(2)}s"><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="8" fill="#7D9B8B" stroke="#293B36" stroke-width="3"/><text x="${X(p.x)}" y="${Y(p.y) - 15}" font-size="15" font-weight="700" fill="#293B36" text-anchor="middle">${f2(p.y)}</text></g>`).join("")}
    <g class="yfade" style="--dl:2.1s"><circle cx="${x27}" cy="${y27}" r="10" fill="#123C32" stroke="#293B36" stroke-width="3"/>
    <text x="${x27}" y="${Y(m.upper) - 10}" font-size="16" font-weight="700" fill="#123C32" text-anchor="middle">${f2(m.central)}</text></g>
    ${[["دفعة 25", 0], ["دفعة 26", 1], ["دفعة 27 (توقع)", 2]].map(([l, i]) => `<text x="${X(i)}" y="${H - 12}" font-size="13" fill="#293B36" text-anchor="middle" font-weight="${i === 2 ? 700 : 500}">${l}</text>`).join("")}
  </svg>`;
}
function drawYears() { const el = $("#yc"); if (el && cur) el.innerHTML = yearsChart(cur.m, el.clientWidth); }

function reasons(m) {
  const r = [];
  if (m.c25 == null) r.push("له سنة بيانات وحدة");
  if (m.code === "CHEM") r.push("حركته في 2026 كانت شاذة");
  if (m.mult === 1.2) r.push("حده مرتفع، وأخطاء التوقع في الحدود العليا أكبر");
  if (m.resid != null && Math.abs(m.resid) > 0.5 && m.code !== "CHEM") r.push(`النموذج أخطأ فيه ${Math.abs(m.resid).toFixed(2)} نقطة لما توقع 2026`);
  return r;
}

function analysis(m, base) {
  const k = D.kpi, d = m.central - m.c26, safe = ceil4(base.p95);
  const pt = (icon, html) => `<div class="pt">${ICON[icon]}<p>${html}</p></div>`;
  const trend = m.c25 == null
    ? `تخصص ما عنده إلا بيانات سنة وحدة (دفعة 26: <span class="num">${f2(m.c26)}</span>)، فالتوقع فيه أقل ثقة.`
    : (() => { const dd = m.c26 - m.c25; const w = Math.abs(dd) < 0.03 ? "ثبت تقريباً" : dd < 0 ? `نزل <span class="num">${Math.abs(dd).toFixed(2)}</span>` : `ارتفع <span class="num">${dd.toFixed(2)}</span>`;
      return `دفعة 25: <span class="num">${f2(m.c25)}</span>، ثم دفعة 26: <span class="num">${f2(m.c26)}</span> (${w}).`; })();
  let risk = "";
  if (m.tilt === "up") risk = "حدود دفعة 25 تقول إنه ممكن يطلع أعلى من التوقع، لأنه نزل في 2026 أكثر من المعتاد.";
  else if (m.tilt === "down") risk = "ارتفع في 2026 عكس أغلب التخصصات، فممكن يرجع ينزل شوي عن التوقع.";
  else if (m.c25 == null) risk = "ما له تاريخ كافي، فالخطأ فيه أكبر من غيره.";
  if (m.resid != null && m.resid <= -0.5) risk += (risk ? " " : "") + `النموذج قلّل تقديره في 2026 بـ <span class="num">${Math.abs(m.resid).toFixed(2)}</span>، فلو زاد الإقبال عليه ممكن يتجاوز التوقع.`;
  if (!risk) risk = "ما فيه إشارة واضحة إنه بيطلع أعلى أو أقل من التوقع.";
  const why = reasons(m);
  if (role === "exec") {
    const conf = m.supported ? "متوسطة، والتوقع مدعوم بالأدلة بدرجة معقولة." : `${m.fcConf === "Low" ? "منخفضة" : "متوسطة"}، والتوقع مشروط لأن ${why.join("، و")}.`;
    return [
      pt("target", `<b>الخلاصة:</b> نتوقع أقل موزونة مقبولة في ${esc(m.name)} لدفعة 27 عند <span class="num">${f2(m.central)}</span>، ونطاقه المتوقع بين <span class="num">${f2(m.lower)}</span> و<span class="num">${f2(m.upper)}</span>. يعني ارتفاع بنحو <span class="num">${d.toFixed(2)}</span> نقطة عن دفعة 26.`),
      pt("trend", `<b>المسار:</b> ${trend}`),
      pt("gear", `<b>المحرك:</b> مستوى المتقدمين هالسنة أعلى بوضوح. متوسط التحصيلي المبكر <span class="num">${Math.round(k.test27)}</span> مقابل <span class="num">${Math.round(k.test26)}</span> في الفترة الثانية السنة الماضية، والقدرات شبه ثابتة. ونسبة اللي فوق 85 بين أصحاب 80 فأكثر ارتفعت من <span class="num">${Math.round(k.share85_26)}%</span> إلى <span class="num">${Math.round(k.share85_27)}%</span>.`),
      pt("shield", `<b>الثقة:</b> ${conf}`),
      pt("warn", `<b>المخاطر:</b> ${risk} زيادة المتقدمين 10% ترفع حده نحو <span class="num">${(m.sens10 ?? 0).toFixed(2)}</span> نقطة.`),
      pt("dice", `<b>المحاكاة:</b> في ${fmtInt(base.n)} محاكاة، 80% من النتائج بين <span class="num">${f2(base.p10)}</span> و<span class="num">${f2(base.p90)}</span>، و95% منها تحت <span class="num">${f2(base.p95)}</span>.`),
    ].join("");
  }
  return [
    pt("target", `<b>التوقع:</b> أقل موزونة تنقبل في ${esc(m.name)} هالسنة غالباً حول <span class="num">${f2(m.central)}</span>.`),
    pt("shield", `<b>عشان تكون مطمئن:</b> موزونة <span class="num">${safe}</span> أو أكثر. هذي أعلى من 95% من نتائج المحاكاة.`),
    pt("trend", `<b>وش يعني لموزونتك:</b> فوق <span class="num">${safe}</span> أنت في الأمان. بين <span class="num">${f2(m.central)}</span> و<span class="num">${safe}</span> فرصتك جيدة بس مو مضمونة. وأقل من <span class="num">${f2(m.lower)}</span> صعب، فخل في رغباتك خيارات ثانية.`),
    pt("gear", `<b>ليش يرتفع؟</b> السنة الماضية كان حده <span class="num">${f2(m.c26)}</span>. هالسنة الطلاب جابوا درجات أعلى في التحصيلي المبكر، فالمنافسة أقوى والحد يرتفع.`),
    pt("warn", `<b>انتبه:</b> ${risk}`),
    pt("dice", `جرّب موزونتك في مختبر الاحتمالات تحت، وشوف فرصتك في ${fmtInt(100000)} محاكاة.`),
  ].join("");
}

function renderMajor(code) {
  const i = D.majors.findIndex((m) => m.code === code);
  if (i < 0) { location.hash = "#/"; return; }
  const m = D.majors[i];
  const why = reasons(m);
  const s0 = Array.from(column(simulate(D, { runs: 30000, idx: [i], seed: 77 }), 0)).sort((a, b) => a - b);
  const base = { n: s0.length, p10: quantile(s0, 0.1), p50: quantile(s0, 0.5), p90: quantile(s0, 0.9), p95: quantile(s0, 0.95) };
  const demand = m.resid != null && m.resid < 0 ? Math.min(1.5, -m.resid) : m.c25 == null ? 0.5 : 0.4;
  const tags = [
    `<span class="chip flat">ثقة ${m.fcConf === "Low" ? "منخفضة" : "متوسطة"}</span>`,
    m.supported ? `<span class="chip flat green">مدعوم بالأدلة</span>` : `<span class="chip flat">توقع مشروط</span>`,
    m.c25 == null ? `<span class="chip flat gold">تخصص جديد</span>` : "",
    m.tilt === "up" ? `<span class="chip flat gold">يميل للأعلى</span>` : m.tilt === "down" ? `<span class="chip flat">يميل للأقل</span>` : "",
  ].join("");
  const myScore = score ?? +ceil4(m.central);
  cur = { m, i };
  app.innerHTML = `
    <a class="chip back" href="#/">→ كل التخصصات</a>
    <section class="card reveal">
      <div class="mhead"><div class="codebadge">${esc(dcode(m))}</div><div>${gl("m_" + m.code, "", m.name)}
        ${m.code === "BIOE Pre-Med" ? '<div class="small">الهندسة الحيوية — مسار ما قبل الطب</div>' : ""}</div></div>
      <div class="tags">${tags}</div>
      <div class="big">
        <div class="main"><b>${f2(m.central)}</b><span>توقع دفعة 27</span></div>
        <div><b class="rng">${f2(m.lower)}–${f2(m.upper)}</b><span>النطاق المتوقع</span></div>
        <div><b>${ceil4(base.p95)}</b><span>الموزونة الآمنة (95%)</span></div>
      </div>
    </section>

    <section class="card reveal">
      <div class="head">${STAR}${gl("years", "", "موزونات السنوات")}</div>
      <div class="chart" id="yc"></div>
      <p class="small">الأرقام أقل موزونة بلّغ عنها طالب مقبول في استبيانات الطلاب. الشريط الذهبي هو النطاق المتوقع لدفعة 27.</p>
    </section>

    <section class="card reveal">
      <div class="head">${STAR}${gl("exec", "", "التحليل التنفيذي")}
        <div class="role-sw" role="group" aria-label="نوع العرض"><button data-r="student" class="${role !== "exec" ? "on" : ""}">طالب</button><button data-r="exec" class="${role === "exec" ? "on" : ""}">تنفيذي</button></div></div>
      <div class="para" id="para">${analysis(m, base)}</div>
    </section>

    <section class="card reveal" id="lab">
      <div class="head">${STAR}${gl("lab", "", "مختبر الاحتمالات")}</div>
      <p class="small" style="margin-top:0">اكتب الموزونة، غيّر الظروف، وشغّل 100,000 محاكاة. كل محاكاة تسحب عشوائياً: عينة جديدة من البيانات، والمنافسة، وأثر الفترة الثانية، وإعادة القدرات، وانحياز الاستبيانات، وخطأ النموذج.</p>
      <div class="score" style="margin-bottom:14px">
        <button type="button" id="lMinus" aria-label="أنقص">−</button>
        <input id="lScore" type="number" inputmode="decimal" step="0.05" value="${myScore.toFixed(2)}" aria-label="الموزونة">
        <button type="button" id="lPlus" aria-label="زد">+</button>
      </div>
      <div class="presets" id="presets">
        <button class="chip on" data-p="normal">الظروف العادية</button>
        <button class="chip" data-p="demand">لو زاد الإقبال على التخصص</button>
        <button class="chip" data-p="worst">أسوأ حالة</button>
      </div>
      <div class="controls">
        <div class="ctl"><label>المنافسة على المقعد <span class="num" id="lvComp"></span></label><input type="range" id="lComp" min="-10" max="20" step="1" value="0"><div class="hint">موجب = متقدمين أكثر أو مقاعد أقل</div></div>
        <div class="ctl"><label>أثر الفترة الثانية <span class="num" id="lvP2"></span></label><input type="range" id="lP2" min="0" max="1" step="0.05" value="0.25"><div class="hint">بالنقاط الموزونة</div></div>
        <div class="ctl"><label>ارتفاع عام إضافي <span class="num" id="lvEx"></span></label><input type="range" id="lEx" min="0" max="1.5" step="0.05" value="0"><div class="hint">لو كل المتقدمين ارتفعوا أكثر مما في البيانات</div></div>
        <div class="ctl"><label>إقبال زائد على التخصص <span class="num" id="lvBias"></span></label><input type="range" id="lBias" min="0" max="1.5" step="0.05" value="0"><div class="hint">ارتفاع خاص بهذا التخصص</div></div>
      </div>
      <label class="toggle"><input type="checkbox" id="lFull"> الاستبيانات تمثل كل المتقدمين (أشد)</label>
      <div style="margin-top:14px"><button class="btn" id="run">شغّل 100,000 محاكاة</button></div>
      <div class="stage" id="stage" aria-hidden="true"><div class="prog"><i id="progBar"></i></div><div class="dots" id="dots">${'<div class="dot"></div>'.repeat(500)}</div>
        <div class="hint"><span>كل نقطة = 200 محاكاة<br>شغّل المختبر وشوف كم نقطة تصير ذهبية</span></div><div class="count" id="simCount"></div></div>
      <div id="out"></div>
    </section>
    ${footer()}`;

  app.querySelectorAll(".role-sw button").forEach((b) => b.onclick = () => {
    role = b.dataset.r; store.set("role", role); renderTop();
    app.querySelectorAll(".role-sw button").forEach((x) => x.classList.toggle("on", x === b));
    $("#para").innerHTML = analysis(m, base);
  });

  const el = (id) => $("#" + id);
  const vals = () => ({ comp: +el("lComp").value / 100, p2: +el("lP2").value, extra: +el("lEx").value, bias: +el("lBias").value, full: el("lFull").checked });
  const show = () => {
    const v = vals();
    el("lvComp").textContent = (v.comp > 0 ? "+" : "") + Math.round(v.comp * 100) + "%";
    el("lvP2").textContent = v.p2.toFixed(2); el("lvEx").textContent = "+" + v.extra.toFixed(2); el("lvBias").textContent = "+" + v.bias.toFixed(2);
  };
  ["lComp", "lP2", "lEx", "lBias", "lFull"].forEach((id) => el(id).addEventListener("input", () => { show(); app.querySelectorAll("#presets .chip").forEach((c) => c.classList.remove("on")); }));
  show();
  const preset = (p) => {
    const set = (id, v) => { el(id).value = v; };
    if (p === "normal") { set("lComp", 0); set("lP2", 0.25); set("lEx", 0); set("lBias", 0); el("lFull").checked = false; }
    if (p === "demand") { set("lComp", 0); set("lP2", 0.25); set("lEx", 0); set("lBias", demand.toFixed(2)); el("lFull").checked = false; }
    if (p === "worst") { set("lComp", 10); set("lP2", 0.5); set("lEx", 0); set("lBias", demand.toFixed(2)); el("lFull").checked = true; }
    show();
    app.querySelectorAll("#presets .chip").forEach((c) => c.classList.toggle("on", c.dataset.p === p));
  };
  app.querySelectorAll("#presets .chip").forEach((c) => c.onclick = () => preset(c.dataset.p));
  const sIn = el("lScore");
  el("lMinus").onclick = () => { sIn.value = (+sIn.value - 0.25).toFixed(2); };
  el("lPlus").onclick = () => { sIn.value = (+sIn.value + 0.25).toFixed(2); };
  el("run").onclick = () => runLab(i, +sIn.value, vals());
  drawYears();
}

async function runLab(i, myScore, opts) {
  const btn = $("#run"), out = $("#out"), stage = $("#stage"), dotsEl = $("#dots"), dots = [...dotsEl.children];
  if (isNaN(myScore)) { out.innerHTML = `<p class="small">اكتب موزونة صحيحة.</p>`; return; }
  const m = D.majors[i], N = 100000, chunks = 10, per = N / chunks, all = new Float32Array(N);
  btn.disabled = true; btn.textContent = "جاري التشغيل…";
  // reset the dot field and let a soft wave run across it while we compute
  const cols = getComputedStyle(dotsEl).gridTemplateColumns.split(" ").filter(Boolean).length || 25;
  dots.forEach((d, k) => { d.className = "dot"; d.style.setProperty("--c", k % cols); d.style.setProperty("--wd", "0s"); });
  stage.classList.add("ran", "running");
  const bar = $("#progBar"), counter = $("#simCount");
  bar.style.transition = "none"; bar.style.setProperty("--p", 0); void bar.offsetWidth; bar.style.transition = "";

  // first chunk fixes the histogram range; later chunks only add to it
  const first = column(simulate(D, { runs: per, idx: [i], seed: 5000, ...opts }), 0);
  all.set(first, 0);
  const s1 = Float32Array.from(first).sort();
  const lo = Math.floor((quantile(s1, 0.002) - 0.25) * 4) / 4, hi = Math.ceil((quantile(s1, 0.998) + 0.25) * 4) / 4;
  const step = 0.125, nb = Math.max(8, Math.round((hi - lo) / step)), counts = new Array(nb).fill(0);
  const pos = (v) => `${(((v - lo) / (hi - lo)) * 100).toFixed(3)}%`;
  let ticks = "";
  for (let v = Math.ceil(lo); v <= hi; v++) ticks += `<span style="right:${pos(v)}">${v}</span>`;
  const xs = Math.min(Math.max(myScore, lo), hi), flip = (xs - lo) / (hi - lo) > 0.72;
  out.innerHTML = `
    <div class="res wait"><div class="pct"><span id="pctN">…</span><small>%</small></div>
      <div><b>فرصة القبول بموزونة <span class="num">${myScore.toFixed(2)}</span></b><div class="small" id="resTxt">النسبة تتحدث مع كل دفعة محاكاة لين تستقر.</div></div></div>
    <div class="qs wait" id="qs"><div><b>…</b><span>أقل الحدود المحتملة (5%)</span></div><div><b>…</b><span>الحد الأرجح (الوسيط)</span></div><div><b>…</b><span>الموزونة الآمنة (95%)</span></div></div>
    <div class="hbox" id="hbox">
      <div class="hbars" id="hbars">${Array.from({ length: nb }, (_, b) => `<i class="${lo + (b + 0.5) * step <= myScore ? "le" : ""}" style="--wd:${(b * 0.02).toFixed(2)}s"></i>`).join("")}</div>
      <div class="hline${flip ? " flip" : ""}" style="right:${pos(xs)}"><span>موزونتك ${myScore.toFixed(2)}</span></div>
      <div class="hticks">${ticks}</div>
    </div>
    <div class="small">توزيع حد التخصص في المحاكاة، يتكوّن قدامك وهي تشتغل. الأخضر الداكن = حدود أقل من موزونتك أو تساويها.</div>
    <p class="small">كل نقطة فوق = 200 محاكاة: الذهبية انقبلت فيها بهذي الموزونة، والفاتحة ما انقبلت. النسب داخل افتراضات المحاكاة، وما هي ضمان.</p>`;
  const bars = [...$("#hbars").children];
  let le = 0, seen = 0;
  const pctEl = $("#pctN");
  const addCounts = (v) => { for (const x of v) { const b = Math.floor((x - lo) / step); if (b >= 0 && b < nb) counts[b]++; if (x <= myScore) le++; } seen += v.length; };
  const paintBars = () => { const mx = Math.max(1, ...counts); bars.forEach((el, b) => el.style.setProperty("--h", (counts[b] / mx).toFixed(4))); };
  addCounts(first);
  for (let c = 0; c < chunks; c++) {
    if (c > 0) {
      const v = column(simulate(D, { runs: per, idx: [i], seed: 5000 + c, ...opts }), 0);
      all.set(v, c * per); addCounts(v);
    }
    paintBars();
    pctEl.textContent = (le / seen * 100).toFixed(1);
    bar.style.setProperty("--p", (c + 1) / chunks);
    counter.textContent = `${fmtInt((c + 1) * per)} / ${fmtInt(N)}`;
    btn.textContent = `جاري التشغيل… ${fmtInt((c + 1) * per)}`;
    await wait(REDUCED ? 0 : 150);
    if (!document.body.contains(btn)) return; // left the page
  }
  const sorted = all.slice().sort();
  const p = chanceSorted(sorted, myScore), q = (x) => quantile(sorted, x);
  stage.classList.remove("running");
  // fill the dots in one calm diagonal wave: gold first (admitted), then the rest
  const nIn = Math.round(p * dots.length);
  dots.forEach((d, k) => {
    const r = Math.floor(k / cols), cc = k % cols;
    d.style.setProperty("--wd", `${((r + cc) * (cols > 30 ? 0.012 : 0.022)).toFixed(3)}s`);
  });
  requestAnimationFrame(() => dots.forEach((d, k) => d.classList.add(k < nIn ? "in" : "out")));
  $("#hbox").classList.add("final");
  $("#resTxt").innerHTML = `في ${fmtInt(N)} محاكاة، كانت الموزونة أعلى من حد ${esc(m.short)} أو تساويه في <span class="num">${fmtInt(p * N)}</span> منها.`;
  $("#qs").innerHTML = `<div><b>${f2(q(0.05))}</b><span>أقل الحدود المحتملة (5%)</span></div>
      <div><b>${f2(q(0.5))}</b><span>الحد الأرجح (الوسيط)</span></div>
      <div><b>${f2(q(0.95))}</b><span>الموزونة الآمنة (95%)</span></div>`;
  await wait(REDUCED ? 0 : 250);
  out.querySelectorAll(".wait").forEach((e) => e.classList.remove("wait"));
  // settle from the last live estimate to the final figure
  const target = Math.round(p * 1000) / 10, el = pctEl, from = le / seen * 100, t0 = performance.now();
  const fmt = (v) => (target >= 99.5 && v === target ? "99+" : v.toFixed(target >= 10 ? 0 : 1));
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / (REDUCED ? 1 : 900));
    el.textContent = fmt(k < 1 ? from + (target - from) * easeOut(k) : target);
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  btn.disabled = false; btn.textContent = "شغّل 100,000 محاكاة مرة ثانية";
}

/* ------------------------------------------------------------------ method */
function renderMethod() {
  const k = D.kpi;
  app.innerHTML = `
    <a class="chip back" href="#/">→ الرئيسية</a>
    <section class="card method reveal">
      <div class="head">${STAR}${gl("method", "", "كيف حسبنا؟")}</div>
      <h3>البيانات</h3>
      <p>حدود دفعتي 25 و26 هي أقل موزونة بلّغ عنها طالب مقبول في استبيانات الطلاب. وتوزيع موزونات المتقدمين من استبيانات 2026 و2027، وبيانات 2027 من الفترة الأولى فقط.</p>
      <h3>الفكرة</h3>
      <p>كل تخصص يقبل تقريباً نفس النسبة من أعلى المتقدمين كل سنة. فنحسب كم نسبة اللي كانوا فوق حد التخصص في 2026 بين أصحاب 80 فأكثر، وندوّر في توزيع 2027 على الموزونة اللي فوقها نفس النسبة، ونضيف أثر الفترة الثانية.</p>
      <h3>هل جربناه؟</h3>
      <p>توقعنا حدود 2026 من بيانات 2025 وقارنّاها بالواقع: متوسط الخطأ <span class="num">${k.maeModel.toFixed(2)}</span> نقطة، مقابل <span class="num">${k.maeNaive.toFixed(2)}</span> لو افترضنا إن الحد ما يتغير. وحسبنا 2027 مرة ثانية من أساس 2025 بدل 2026، وطلع نفس المتوسط تقريباً.</p>
      <h3>المحاكاة</h3>
      <p>كل محاكاة تسحب عشوائياً: عينة جديدة من بيانات 2026 و2027، والمنافسة على المقعد (±5% تقريباً)، وأثر الفترة الثانية (من صفر إلى 0.75)، وإعادة القدرات (حتى 0.2)، وانحياز المشاركين في الاستبيانات، وخطأ النموذج من أخطائه الحقيقية لما توقع 2026. المحرك في الموقع يطابق حسابات التقرير؛ مثلاً احتمال تعدي الصناعية 88.8 يطلع نحو 6% في الاثنين.</p>
      <h3>الحدود</h3>
      <ul><li>البيانات استبيانات غير رسمية، والمشارك ممكن يكون في أكثر من استبيان.</li><li>الحد المرصود هو أقل رقم بلّغ عنه مقبول، مو الحد الرسمي.</li>
        <li>الجامعة ما تنشر عدد المقاعد، وتغيّرها يحرك الحدود بشكل ما يتوقعه أي نموذج.</li><li>سنتان فقط من البيانات التاريخية.</li></ul>
    </section>
    ${footer()}`;
}

/* ------------------------------------------------------------------ router */
function route() {
  const h = decodeURIComponent(location.hash || "#/");
  window.scrollTo(0, 0);
  if (h.startsWith("#/m/")) renderMajor(h.slice(4));
  else if (h.startsWith("#/method")) renderMethod();
  else renderHome();
  app.classList.remove("enter"); void app.offsetWidth; app.classList.add("enter");
  observe(app);
}

(async function start() {
  D = await (await fetch("/data/data.json")).json();
  renderTop();
  route();
  window.addEventListener("hashchange", route);
  let rz = null;
  window.addEventListener("resize", () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      if ($("#mx") && home) { const compact = $("#mxCard").clientWidth < 600; if ((SCORES === SCORES_COMPACT) !== compact) layoutMatrix(); }
      drawYears();
    }, 200);
  });
  askRole();
})();
