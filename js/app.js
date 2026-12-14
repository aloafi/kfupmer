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

let D, role = store.get("role", null), score = store.get("score", null), home = null, homeOpts = { comp: 0, p2: 0.25 }, cur = null, lastLab = null;

function gl(key, cls = "", label = "") {
  const g = GLYPHS[key];
  if (!g) return `<span class="${cls}">${esc(label)}</span>`;
  return `<span class="gl ${cls}" role="img" aria-label="${esc(label)}"><svg viewBox="0 0 ${g.w} ${g.h}" aria-hidden="true"><path d="${g.d}" fill="currentColor"/></svg></span>`;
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
    <a class="brand" href="#/" aria-label="KFUPMer الرئيسية"><img src="/assets/emblem.svg" alt="">${gl("brand", "wm", "KFUPMer")}</a>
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
      ${gl("who", "", "مين أنت؟")}
      <p class="small" style="margin:0">نعرض لك الأرقام نفسها، بس نشرحها بالطريقة اللي تناسبك.</p>
      <div class="who">
        <button data-r="student">${CAP}طالب<span>أبي أعرف وين موزونتي</span></button>
        <button data-r="exec">${CHART}تنفيذي<span>أبي الصورة الكاملة والمخاطر</span></button>
      </div></div>`;
  document.body.appendChild(m);
  m.querySelectorAll("button").forEach((b) => b.onclick = () => {
    role = b.dataset.r; store.set("role", role); m.remove(); renderTop(); route();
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
    <section class="hero rise">
      ${gl("hero", "t", "حدود القبول 2027")}
      <p class="lead">توقعات مستقلة لأقل موزونة مقبولة في كل تخصص بالمسار الأساسي في جامعة الملك فهد للبترول والمعادن، مبنية على استبيانات الطلاب ومحاكاة مونت كارلو.</p>
      <div class="badges"><span class="chip flat">غير رسمي</span><span class="chip flat">34 تخصص</span><span class="chip flat green">دفعة 27</span></div>
      <div class="art" role="img" aria-label="رسم كرتوني لمبانٍ جامعية"></div>
    </section>

    <section class="card rise" id="scoreCard">
      <div class="head">${STAR}${gl("yourscore", "", "موزونتك")}</div>
      <p class="small" style="margin-top:0">${isExec ? "أدخل أي موزونة لترى موقعها من كل تخصص." : "اكتب موزونتك وتتلون التخصصات حسب فرصتك."}</p>
      <div class="score">
        <button type="button" id="minus" aria-label="أنقص">−</button>
        <input id="scoreIn" type="number" inputmode="decimal" step="0.05" min="70" max="100" placeholder="مثال 86.50" value="${score ?? ""}" aria-label="موزونتك">
        <button type="button" id="plus" aria-label="زد">+</button>
      </div>
    </section>

    <section class="kpis rise">
      <div class="kpi"><b>+${k.meanShift.toFixed(1)}</b><span>متوسط ارتفاع الحدود المتوقع عن دفعة 26</span></div>
      <div class="kpi"><b>${Math.round(k.test27)}</b><span>متوسط التحصيلي المبكر هالسنة، مقابل ${Math.round(k.test26)} السنة الماضية</span></div>
      <div class="kpi"><b>±${k.margin}</b><span>هامش الخطأ المعتاد في توقع كل تخصص</span></div>
      <div class="kpi"><b>${k.maeModel.toFixed(2)}</b><span>خطأ النموذج لما توقع 2026، مقابل ${k.maeNaive.toFixed(2)} للطريقة البسيطة</span></div>
    </section>

    <section class="card rise">
      <div class="head">${STAR}${gl("pick", "", "اختر تخصصك")}</div>
      <div class="legend" id="lg" hidden><span><i style="background:#DCE8DF"></i>آمن (90% فأكثر)</span><span><i style="background:#EFE2C2"></i>ممكن (50–90%)</span><span><i style="background:#EDEAE2"></i>صعب (أقل من 50%)</span></div>
      <div class="grid" id="grid">${D.majors.map((m) => `
        <button class="mj" data-code="${esc(m.code)}" aria-label="${esc(m.name)}">
          <span class="pc"></span>${m.c25 == null ? '<span class="new">جديد</span>' : ""}
          <span class="code${dcode(m).length > 5 ? " long" : ""}">${esc(dcode(m))}</span><span class="nm">${esc(m.short)}</span>
          <span class="fc"><span>توقع 27</span><b class="num">${f2(m.central)}</b></span>
        </button>`).join("")}
      </div>
    </section>

    <section class="card rise" id="mxCard">
      <div class="head">${STAR}${gl("matrix", "", "مصفوفة مونت كارلو")}</div>
      <p class="small" style="margin-top:0">كل خانة = فرصة القبول (%) لو كانت الموزونة بالرقم اللي فوقها، من 40,000 محاكاة لكل تخصص. اكتب موزونتك فوق ويطلع لك عمود «أنت». اضغط أي صف يفتح التخصص.</p>
      <div class="controls">
        <div class="ctl"><label>المنافسة على المقعد <span class="num" id="vComp"></span></label>
          <input type="range" id="comp" min="-10" max="20" step="1" value="${Math.round(homeOpts.comp * 100)}"><div class="hint">موجب = متقدمين أكثر أو مقاعد أقل</div></div>
        <div class="ctl"><label>أثر الفترة الثانية <span class="num" id="vP2"></span></label>
          <input type="range" id="p2" min="0" max="1" step="0.05" value="${homeOpts.p2}"><div class="hint">كم ترفع إعادة اختبار الجامعة الحدود (نقطة)</div></div>
      </div>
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
}

async function buildMatrix(recompute) {
  const note = $("#mxNote");
  if (!$("#mx")) return;
  if (recompute || !home) {
    $("#mx").classList.add("busy");
    note.textContent = "جاري تشغيل المحاكاة…";
    await computeHome((p) => { if ($("#mxNote")) $("#mxNote").textContent = `جاري تشغيل المحاكاة… ${Math.round(p * 100)}%`; });
  }
  if (!$("#mx")) return; // navigated away meanwhile
  $("#mx").classList.remove("busy");
  $("#mxNote").textContent = `${fmtInt(home.runs * D.majors.length)} نتيجة محاكاة (${fmtInt(home.runs)} لكل تخصص).`;
  layoutMatrix(true);
  paintGrid();
}

function layoutMatrix(animate) {
  const mx = $("#mx");
  if (!mx || !home) return;
  const compact = ($("#mxCard")?.clientWidth || 400) < 600, you = score != null;
  SCORES = compact ? SCORES_COMPACT : SCORES_FULL;
  mx.classList.toggle("compact", compact);
  mx.dataset.you = you ? "1" : "0";
  mx.style.gridTemplateColumns = `${compact ? 56 : 64}px repeat(${SCORES.length + (you ? 1 : 0)}, minmax(0, 1fr))`;
  mx.innerHTML = `<div class="h"></div>` + (you ? `<div class="h you">أنت</div>` : "") +
    SCORES.map((s) => `<div class="h">${s % 1 ? s.toFixed(1) : s}</div>`).join("") +
    D.majors.map((m, i) => `<div class="rl" data-code="${esc(m.code)}" title="${esc(m.name)}">${esc(dcode(m))}</div>` +
      (you ? `<div class="c yc" data-i="${i}"></div>` : "") +
      SCORES.map((s, j) => `<div class="c" data-i="${i}" data-j="${j}"></div>`).join("")).join("");
  mx.querySelectorAll(".rl, .c").forEach((el) => el.onclick = () => {
    const code = el.dataset.code ?? D.majors[+el.dataset.i].code;
    location.hash = "#/m/" + encodeURIComponent(code);
  });
  mx.querySelectorAll(".c:not(.yc)").forEach((c) => {
    const i = +c.dataset.i, j = +c.dataset.j;
    paintCell(c, chanceSorted(home.cols[i], SCORES[j]), `${dcode(D.majors[i])} عند ${SCORES[j]}`);
    if (animate && !REDUCED) setTimeout(() => c.classList.add("on"), i * 18 + j * 10);
    else c.classList.add("on");
  });
  paintYou(true);
}
function paintCell(c, p, label) {
  c.style.background = colorFor(p);
  c.style.color = p >= 0.5 ? "#F3F0E7" : "#293B36";
  c.textContent = pctTxt(p);
  c.title = `${label}: فرصة ${pctTxt(p)}%`;
}
function paintYou(fromLayout) {
  const mx = $("#mx");
  if (!mx || !home) return;
  if (!fromLayout && mx.dataset.you !== (score != null ? "1" : "0")) { layoutMatrix(false); return; }
  if (score == null) return;
  mx.querySelectorAll(".c.yc").forEach((c) => {
    const i = +c.dataset.i;
    paintCell(c, chanceSorted(home.cols[i], score), `${dcode(D.majors[i])} بموزونتك ${score.toFixed(2)}`);
    c.classList.add("on");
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
  const x27 = X(2), y27 = Y(m.central), len = Math.hypot(X(0) - X(1), 200);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="موزونات السنوات">
    ${grid}
    <rect x="${x27 - 14}" y="${Y(m.upper)}" width="28" height="${Y(m.lower) - Y(m.upper)}" rx="12" fill="#EFE2C2" stroke="#293B36" stroke-width="2.5" class="yfade" style="animation-delay:.7s"/>
    <path d="${line}" fill="none" stroke="#7D9B8B" stroke-width="4" stroke-linecap="round" class="ydraw" style="--len:${len}"/>
    <path d="M${X(1)} ${Y(m.c26)} L${x27} ${y27}" fill="none" stroke="#123C32" stroke-width="4" stroke-dasharray="8 8" stroke-linecap="round" class="yfade" style="animation-delay:.9s"/>
    ${pts.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="8" fill="#7D9B8B" stroke="#293B36" stroke-width="3"/><text x="${X(p.x)}" y="${Y(p.y) - 15}" font-size="15" font-weight="700" fill="#293B36" text-anchor="middle">${f2(p.y)}</text>`).join("")}
    <circle cx="${x27}" cy="${y27}" r="10" fill="#123C32" stroke="#293B36" stroke-width="3" class="yfade" style="animation-delay:1.1s"/>
    <text x="${x27}" y="${Y(m.upper) - 10}" font-size="16" font-weight="700" fill="#123C32" text-anchor="middle" class="yfade" style="animation-delay:1.1s">${f2(m.central)}</text>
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
  lastLab = null;
  app.innerHTML = `
    <a class="chip back" href="#/">→ كل التخصصات</a>
    <section class="card rise">
      <div class="mhead"><div class="codebadge">${esc(dcode(m))}</div><div>${gl("m_" + m.code, "", m.name)}
        ${m.code === "BIOE Pre-Med" ? '<div class="small">الهندسة الحيوية — مسار ما قبل الطب</div>' : ""}</div></div>
      <div class="tags">${tags}</div>
      <div class="big">
        <div class="main"><b>${f2(m.central)}</b><span>توقع دفعة 27</span></div>
        <div><b class="rng">${f2(m.lower)}–${f2(m.upper)}</b><span>النطاق المتوقع</span></div>
        <div><b>${ceil4(base.p95)}</b><span>الموزونة الآمنة (95%)</span></div>
      </div>
    </section>

    <section class="card rise">
      <div class="head">${STAR}${gl("years", "", "موزونات السنوات")}</div>
      <div class="chart" id="yc"></div>
      <p class="small">الأرقام أقل موزونة بلّغ عنها طالب مقبول في استبيانات الطلاب. الشريط الذهبي هو النطاق المتوقع لدفعة 27.</p>
    </section>

    <section class="card rise">
      <div class="head">${STAR}${gl("exec", "", "التحليل التنفيذي")}
        <div class="role-sw" role="group" aria-label="نوع العرض"><button data-r="student" class="${role !== "exec" ? "on" : ""}">طالب</button><button data-r="exec" class="${role === "exec" ? "on" : ""}">تنفيذي</button></div></div>
      <div class="para" id="para">${analysis(m, base)}</div>
    </section>

    <section class="card rise" id="lab">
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
      <div class="stage" id="stage" aria-hidden="true"><canvas id="rain"></canvas><div class="dots" id="dots">${'<div class="dot"></div>'.repeat(500)}</div>
        <div class="hint"><span>كل نقطة = 200 محاكاة<br>شغّل المختبر وشوف كم نقطة تصير ذهبية</span></div></div>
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
  const btn = $("#run"), out = $("#out"), dots = [...document.querySelectorAll("#dots .dot")], cv = $("#rain");
  if (isNaN(myScore)) { out.innerHTML = `<p class="small">اكتب موزونة صحيحة.</p>`; return; }
  btn.disabled = true; btn.textContent = "جاري التشغيل…";
  dots.forEach((d) => d.className = "dot");
  out.innerHTML = "";
  $("#stage").classList.add("ran");
  const N = 100000, chunks = 10, per = N / chunks;
  const all = new Float32Array(N);
  // matrix-rain of simulated cutoffs
  const ctx = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1);
  const resize = () => { cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; };
  resize();
  const colsN = Math.max(8, Math.floor(cv.clientWidth / 46)), drops = Array.from({ length: colsN }, () => Math.random() * -20);
  let feed = [87.42], running = true;
  const draw = () => {
    ctx.fillStyle = "rgba(18,60,50,0.22)"; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.font = `${13 * dpr}px "IBM Plex Sans Arabic", monospace`;
    drops.forEach((y, c) => {
      const v = feed[(Math.random() * feed.length) | 0];
      ctx.fillStyle = v <= myScore ? "#D5B779" : "#C9D6CE";
      ctx.fillText(v.toFixed(2), c * 46 * dpr + 4 * dpr, y * 18 * dpr);
      drops[c] = y * 18 * dpr > cv.height && Math.random() > 0.9 ? 0 : y + 1;
    });
    if (running) requestAnimationFrame(draw);
  };
  if (!REDUCED) draw();
  for (let c = 0; c < chunks; c++) {
    const s = simulate(D, { runs: per, idx: [i], seed: 5000 + c, ...opts });
    const v = column(s, 0);
    all.set(v, c * per);
    feed = Array.from(v.subarray(0, 200));
    btn.textContent = `جاري التشغيل… ${fmtInt((c + 1) * per)}`;
    await new Promise((r) => setTimeout(r, REDUCED ? 0 : 110));
  }
  const sorted = all.slice().sort();
  const p = chanceSorted(sorted, myScore);
  running = false;
  setTimeout(() => ctx.clearRect(0, 0, cv.width, cv.height), REDUCED ? 0 : 600);
  // dot matrix: 500 dots, gold = admitted
  const nIn = Math.round(p * dots.length), order = dots.map((_, k) => k);
  for (let k = order.length - 1; k > 0; k--) { const r = (Math.random() * (k + 1)) | 0; [order[k], order[r]] = [order[r], order[k]]; }
  order.forEach((k, r) => setTimeout(() => dots[k].classList.add(k < nIn ? "in" : "out"), REDUCED ? 0 : 600 + r * 2.4));
  const q = (x) => quantile(sorted, x);
  const m = D.majors[i];
  out.innerHTML = `
    <div class="res"><div class="pct"><span id="pctN">0</span><small>%</small></div>
      <div><b>فرصة القبول بموزونة <span class="num">${myScore.toFixed(2)}</span></b><div class="small">في ${fmtInt(N)} محاكاة، كانت الموزونة أعلى من حد ${esc(m.short)} أو تساويه في <span class="num">${fmtInt(p * N)}</span> منها.</div></div></div>
    <div class="qs">
      <div><b>${f2(q(0.05))}</b><span>أقل الحدود المحتملة (5%)</span></div>
      <div><b>${f2(q(0.5))}</b><span>الحد الأرجح (الوسيط)</span></div>
      <div><b>${f2(q(0.95))}</b><span>الموزونة الآمنة (95%)</span></div>
    </div>
    <div class="hist" id="hist"></div>
    <div class="small">توزيع حد التخصص في المحاكاة. الأخضر الداكن = حدود أقل من موزونتك أو تساويها.</div>
    <p class="small">كل نقطة فوق = 200 محاكاة: الذهبية انقبلت فيها بهذي الموزونة، والفاتحة ما انقبلت. النسب داخل افتراضات المحاكاة، وما هي ضمان.</p>`;
  lastLab = { sorted, myScore };
  drawHist();
  const target = Math.round(p * 1000) / 10, el = $("#pctN"), t0 = performance.now();
  const tick = (t) => {
    const k = Math.min(1, (t - t0) / (REDUCED ? 1 : 1400));
    el.textContent = (target * (1 - Math.pow(1 - k, 3))).toFixed(target >= 10 ? 0 : 1);
    if (k < 1) requestAnimationFrame(tick); else el.textContent = target >= 99.5 ? "99+" : target.toFixed(target >= 10 ? 0 : 1);
  };
  requestAnimationFrame(tick);
  btn.disabled = false; btn.textContent = "شغّل 100,000 محاكاة";
}

function hist(sorted, myScore, width) {
  const W = Math.max(300, Math.min(1100, Math.round(width || 360))), H = W < 480 ? 170 : 200;
  const lo = Math.floor(quantile(sorted, 0.002) * 4) / 4, hi = Math.ceil(quantile(sorted, 0.998) * 4) / 4;
  const step = 0.125, nb = Math.max(1, Math.round((hi - lo) / step)), counts = new Array(nb).fill(0);
  for (const v of sorted) { const b = Math.floor((v - lo) / step); if (b >= 0 && b < nb) counts[b]++; }
  const L = 10, Rr = 10, T = 22, B = 30, mx = Math.max(...counts);
  const X = (v) => W - Rr - (v - lo) / (hi - lo) * (W - L - Rr); // RTL: higher cutoffs to the left
  const bw = (W - L - Rr) / nb, gap = bw > 6 ? 1.5 : 0.5;
  let bars = "";
  counts.forEach((c, b) => {
    const v0 = lo + b * step, h = c / mx * (H - T - B), x = X(v0 + step);
    bars += `<rect x="${x + gap / 2}" y="${H - B - h}" width="${Math.max(1, bw - gap)}" height="${h}" rx="${bw > 6 ? 3 : 1}" fill="${v0 + step / 2 <= myScore ? "#123C32" : "#C9D6CE"}"/>`;
  });
  let ticks = "";
  for (let v = Math.ceil(lo); v <= hi; v++) ticks += `<text x="${X(v)}" y="${H - 10}" font-size="12" fill="#5E6E68" text-anchor="middle">${v}</text>`;
  const xs = Math.max(L + 2, Math.min(W - Rr - 2, X(myScore))), leftRoom = xs - L > 80;
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="توزيع الحدود في المحاكاة">${bars}
    <line x1="${L}" x2="${W - Rr}" y1="${H - B}" y2="${H - B}" stroke="#293B36" stroke-width="2"/>${ticks}
    <line x1="${xs}" x2="${xs}" y1="${T - 8}" y2="${H - B + 4}" stroke="#D5B779" stroke-width="4" stroke-linecap="round"/>
    <text x="${xs + (leftRoom ? -8 : 8)}" y="${T - 2}" font-size="13" font-weight="700" fill="#293B36" text-anchor="${leftRoom ? "end" : "start"}">موزونتك ${myScore.toFixed(2)}</text></svg>`;
}
function drawHist() { const el = $("#hist"); if (el && lastLab) el.innerHTML = hist(lastLab.sorted, lastLab.myScore, el.clientWidth); }

/* ------------------------------------------------------------------ method */
function renderMethod() {
  const k = D.kpi;
  app.innerHTML = `
    <a class="chip back" href="#/">→ الرئيسية</a>
    <section class="card method rise">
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
      if ($("#mx") && home) { const compact = $("#mxCard").clientWidth < 600; if ((SCORES === SCORES_COMPACT) !== compact) layoutMatrix(false); }
      drawYears(); drawHist();
    }, 200);
  });
  askRole();
})();
