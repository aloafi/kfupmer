import { S, listen, setScore, toggleList, inList, setRole } from "../state.js";
import { $, $$, esc, f2, ceil4, fmtInt, pctChip, gl, STAR, ICON, chanceSorted, setNum, toast, shareLink, footer, dcode, CLS, REDUCED, wait, easeOut, colorFor, tween } from "../ui.js";
import { classify } from "../stats.js";
import { majorSim } from "../sim.js";
import { quantile } from "../engine.js";

let cur = null; // { m, i, base }

export function renderMajor(app, code) {
  const D = S.D, i = D.majors.findIndex((m) => m.code === code);
  if (i < 0) { location.hash = "#/"; return; }
  const m = D.majors[i];
  S.lastMajor = code;
  cur = { m, i, base: null };
  const on = inList(m.code);
  const tags = [
    `<span class="chip flat">ثقة ${m.fcConf === "Low" ? "منخفضة" : "متوسطة"}</span>`,
    m.supported ? `<span class="chip flat green">مدعوم بالأدلة</span>` : `<span class="chip flat">توقع مشروط</span>`,
    m.c25 == null ? `<span class="chip flat gold">تخصص جديد</span>` : "",
    m.tilt === "up" ? `<span class="chip flat gold">يميل للأعلى</span>` : m.tilt === "down" ? `<span class="chip flat">يميل للأقل</span>` : "",
  ].join("");
  const prev = D.majors[i - 1], next = D.majors[i + 1];
  const myScore = S.score ?? +ceil4(m.central);
  const exec = S.role === "exec";
  app.innerHTML = `
    <a class="chip back" href="#/">${ICON.prev} كل التخصصات</a>
    <section class="card reveal mcard">
      <div class="mtop">
        <div class="codebadge" style="view-transition-name:badge">${esc(dcode(m))}</div>
        <div class="macts">
          <button class="iconbtn star${on ? " on" : ""}" id="mStar" aria-pressed="${on}" aria-label="${on ? "شيل من رغباتي" : "أضف لرغباتي"}">${ICON.starO}${ICON.starF}</button>
          <button class="iconbtn" id="mShare" aria-label="شارك التخصص">${ICON.share}</button>
        </div>
      </div>
      <div class="mname">${gl("m_" + m.code, "", m.name)}${m.code === "BIOE Pre-Med" ? '<div class="small">الهندسة الحيوية — مسار ما قبل الطب</div>' : ""}</div>
      <div class="tags">${tags}</div>
      <div class="you-box" id="youBox"></div>
      <div class="big">
        <div class="main"><b>${f2(m.central)}</b><span>توقع دفعة 27</span></div>
        <div><b class="rng">${f2(m.lower)}–${f2(m.upper)}</b><span>النطاق المتوقع</span></div>
        <div><b id="safeV" class="skel">00.00</b><span>موزونة الأمان (95%)</span></div>
      </div>
    </section>

    <section class="card reveal">
      <div class="head">${STAR}${gl("years", "", "موزونات السنوات")}</div>
      <div class="chart" id="yc"></div>
      <p class="small">الأرقام أقل موزونة بلّغ عنها طالب مقبول في استبيانات الطلاب. الشريط الذهبي هو النطاق المتوقع لدفعة 27.</p>
    </section>

    <section class="card reveal">
      <div class="head">${STAR}${gl("exec", "", "التحليل التنفيذي")}
        <div class="seg role-seg" role="group" aria-label="نوع العرض"><button data-r="student" class="${!exec ? "on" : ""}">طالب</button><button data-r="exec" class="${exec ? "on" : ""}">تنفيذي</button></div></div>
      <div class="para" id="para"><div class="skel-lines"><i></i><i></i><i></i><i></i></div></div>
    </section>

    <section class="card reveal" id="lab">
      <div class="head">${STAR}${gl("lab", "", "مختبر الاحتمالات")}</div>
      <p class="small" style="margin-top:0">اكتب الموزونة، اختر الظروف، وشغّل 100,000 محاكاة. كل محاكاة تسحب عشوائياً: عينة جديدة من البيانات، والمنافسة، وأثر الفترة الثانية، وإعادة القدرات، وانحياز الاستبيانات، وخطأ النموذج.</p>
      <div class="score" style="margin-bottom:14px">
        <button type="button" id="lMinus" aria-label="أنقص">−</button>
        <input id="lScore" type="number" inputmode="decimal" step="0.05" value="${myScore.toFixed(2)}" aria-label="الموزونة في المختبر">
        <button type="button" id="lPlus" aria-label="زد">+</button>
      </div>
      <div class="presets" id="presets" role="group" aria-label="سيناريو">
        <button class="chip on" data-p="normal">الظروف العادية</button>
        <button class="chip" data-p="demand">لو زاد الإقبال على التخصص</button>
        <button class="chip" data-p="worst">أسوأ حالة</button>
      </div>
      <details class="adv"${exec ? " open" : ""}><summary>إعدادات متقدمة</summary>
        <div class="controls">
          <div class="ctl"><label for="lComp">المنافسة على المقعد <span class="num" id="lvComp"></span></label><input type="range" id="lComp" min="-10" max="20" step="1" value="0"><div class="hint">موجب = متقدمين أكثر أو مقاعد أقل</div></div>
          <div class="ctl"><label for="lP2">أثر الفترة الثانية <span class="num" id="lvP2"></span></label><input type="range" id="lP2" min="0" max="1" step="0.05" value="0.25"><div class="hint">بالنقاط الموزونة</div></div>
          <div class="ctl"><label for="lEx">ارتفاع عام إضافي <span class="num" id="lvEx"></span></label><input type="range" id="lEx" min="0" max="1.5" step="0.05" value="0"><div class="hint">لو كل المتقدمين ارتفعوا أكثر مما في البيانات</div></div>
          <div class="ctl"><label for="lBias">إقبال زائد على التخصص <span class="num" id="lvBias"></span></label><input type="range" id="lBias" min="0" max="1.5" step="0.05" value="0"><div class="hint">ارتفاع خاص بهذا التخصص</div></div>
        </div>
        <label class="toggle"><input type="checkbox" id="lFull"> الاستبيانات تمثل كل المتقدمين (أشد)</label>
      </details>
      <div style="margin-top:14px"><button class="btn" id="run">شغّل 100,000 محاكاة</button></div>
      <div class="stage" id="stage" aria-hidden="true"><div class="prog"><i id="progBar"></i></div><div class="dots" id="dots">${'<div class="dot"></div>'.repeat(500)}</div>
        <div class="hint"><span>كل نقطة = 200 محاكاة<br>شغّل المختبر وشوف كم نقطة تصير ذهبية</span></div><div class="count" id="simCount"></div></div>
      <div id="out" aria-live="polite"></div>
    </section>

    <section class="card reveal" id="alts">
      <div class="head">${STAR}${gl("alts", "", "بدائل قريبة")}</div>
      <div class="alts" id="altGrid"></div>
    </section>

    <nav class="pn" aria-label="التخصصات المجاورة">
      ${prev ? `<a class="pn-a" href="#/m/${encodeURIComponent(prev.code)}">${ICON.prev}<span><small>حده أعلى</small><b>${esc(dcode(prev))}</b></span></a>` : "<span></span>"}
      ${next ? `<a class="pn-a nx" href="#/m/${encodeURIComponent(next.code)}"><span><small>حده أقل</small><b>${esc(dcode(next))}</b></span>${ICON.next}</a>` : "<span></span>"}
    </nav>
    ${footer()}`;

  // header actions
  $("#mStar").onclick = (e) => {
    const b = e.currentTarget, onNow = toggleList(m.code);
    if (onNow === null) { toast(`وصلت للحد الأعلى (30 رغبة). <a href="#/list">رتّب رغباتك</a>`); return; }
    b.classList.toggle("on", onNow); b.setAttribute("aria-pressed", onNow);
    b.setAttribute("aria-label", onNow ? "شيل من رغباتي" : "أضف لرغباتي");
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop");
    toast(onNow ? `انضاف ${esc(dcode(m))} لرغباتك ⭐ <a href="#/list">افتح رغباتي</a>` : `انشال ${esc(dcode(m))} من رغباتك`);
  };
  $("#mShare").onclick = () => shareLink(`${m.name} — توقع حدود القبول 2027`, location.origin + "/#/m/" + encodeURIComponent(m.code));
  $$(".role-seg button").forEach((b) => b.onclick = () => {
    setRole(b.dataset.r);
    $$(".role-seg button").forEach((x) => x.classList.toggle("on", x === b));
    if (cur.base) $("#para").innerHTML = analysis(m, cur.base);
    const adv = $(".adv"); if (adv) adv.open = b.dataset.r === "exec";
  });
  wireLab(i, m);
  drawYears();
  renderAlts();
  renderYou();
  listen("score", () => { renderYou(); renderAlts(); drawYears(); });
  listen("home", () => { renderYou(); renderAlts(); });

  // baseline distribution: reuse the home simulation when it has default settings, otherwise ask the worker
  const useHome = S.home && S.home.opts.comp === 0 && S.home.opts.p2 === 0.25;
  const ready = useHome ? Promise.resolve(S.home.cols[i]) : majorSim(i, 30000).then((v) => v.sort());
  ready.then((sorted) => {
    if (cur?.m !== m) return;
    cur.base = { sorted, n: sorted.length, p10: quantile(sorted, 0.1), p50: quantile(sorted, 0.5), p90: quantile(sorted, 0.9), p95: quantile(sorted, 0.95) };
    const sv = $("#safeV"); sv.classList.remove("skel"); sv.textContent = ceil4(cur.base.p95);
    const para = $("#para"); para.innerHTML = analysis(m, cur.base); para.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
    renderYou();
  });
}

/* ------------------------------------------------------------------ your chance */
function renderYou() {
  const box = $("#youBox");
  if (!box || !cur) return;
  const { m, i } = cur, s = S.score;
  if (s == null) {
    box.innerHTML = `<div class="you-cta"><p><b>وش فرصتك أنت؟</b> اكتب موزونتك وتطلع لك هنا.</p>
      <div class="score sm"><button type="button" data-d="-0.25" aria-label="أنقص">−</button><input id="yIn" type="number" inputmode="decimal" step="0.01" placeholder="85.50" aria-label="موزونتك"><button type="button" data-d="0.25" aria-label="زد">+</button></div></div>`;
    const inp = $("#yIn");
    inp.oninput = () => { const v = parseFloat(inp.value); if (v >= 60 && v <= 100) setScore(v); };
    box.querySelectorAll("button[data-d]").forEach((b) => b.onclick = () => setScore((S.score ?? 85) + +b.dataset.d));
    return;
  }
  const sorted = cur.base?.sorted ?? (S.home ? S.home.cols[i] : null);
  const c = sorted ? chanceSorted(sorted, s) : null, cls = classify(m, s);
  const safe = cur.base ? +ceil4(cur.base.p95) : null;
  const safeTxt = safe == null ? "" : s >= safe ? ` وموزونتك فوق موزونة الأمان (${safe.toFixed(2)}).` : ` ولموزونة الأمان (<span class="num">${safe.toFixed(2)}</span>) تحتاج <b class="num">+${(safe - s).toFixed(2)}</b>.`;
  const tip = cls === "above"
    ? `موزونتك أعلى من أعلى تقدير للحد بـ <b class="num">+${(s - m.upper).toFixed(2)}</b>.${safeTxt}`
    : `عشان تصير فوق النطاق لازم تتعدى <span class="num">${f2(m.upper)}</span> (أكثر من <b class="num">+${(m.upper - s).toFixed(2)}</b>).${safeTxt}`;
  const had = box.querySelector(".you-ring");
  if (!had) {
    box.innerHTML = `<div class="you">
      <div class="you-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="48" class="r-track"/><circle cx="60" cy="60" r="48" class="r-val" id="rVal" pathLength="1"/></svg>
        <div class="r-num"><b id="rNum">…</b><span>فرصتك</span></div></div>
      <div class="you-txt"><p class="you-h"><b>بموزونتك <span id="yS" class="num"></span></b> <span class="cls-tag" id="yCls"></span></p><p class="small" id="yTip"></p>
        <button class="lnk small" id="toLab">جرّب ظروف ثانية في المختبر ↓</button></div></div>`;
    $("#toLab").onclick = () => $("#lab")?.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
  }
  $("#yS").textContent = s.toFixed(2);
  const yc = $("#yCls"); yc.className = "cls-tag c-" + cls; yc.textContent = CLS[cls].t;
  $("#yTip").innerHTML = tip;
  if (c != null) {
    requestAnimationFrame(() => { $("#rVal").style.strokeDashoffset = 1 - Math.max(0.003, c); $("#rVal").style.stroke = c >= 0.5 ? "#123C32" : c >= 0.15 ? "#B8975A" : "#7D9B8B"; });
    setNum($("#rNum"), Math.round(c * 1000) / 10, 0, 1100, (v) => (c >= 0.995 && v >= 99.4 ? "99+%" : (c < 0.1 ? v.toFixed(1) : Math.round(v)) + "%"));
  }
}

/* ------------------------------------------------------------------ alternatives */
function renderAlts() {
  const box = $("#altGrid");
  if (!box || !cur) return;
  const D = S.D, { i } = cur, s = S.score;
  const up = D.majors.slice(Math.max(0, i - 2), i), down = D.majors.slice(i + 1, i + 4);
  const mini = (m, dir) => {
    const j = D.majors.indexOf(m), c = s != null && S.home ? chanceSorted(S.home.cols[j], s) : null;
    const cls = s != null ? classify(m, s) : "";
    return `<a class="alt ${cls ? "cls-" + cls : ""}" href="#/m/${encodeURIComponent(m.code)}"><span class="a-dir">${dir}</span><b>${esc(dcode(m))}</b><span class="a-nm">${esc(m.short)}</span>
      <span class="a-fc num">${f2(m.central)}</span>${c != null ? `<span class="a-pc">${pctChip(c)}</span>` : ""}</a>`;
  };
  box.innerHTML = (up.length ? `<p class="small">حدها أعلى بشوي:</p><div class="alt-row">${up.map((m) => mini(m, "أصعب")).join("")}</div>` : "") +
    (down.length ? `<p class="small">حدها أقل بشوي (فرصتك فيها أعلى):</p><div class="alt-row">${down.map((m) => mini(m, "أسهل")).join("")}</div>` : "");
}

/* ------------------------------------------------------------------ years chart */
function yearsChart(m, width) {
  const W = Math.max(300, Math.min(1100, Math.round(width || 360))), H = W < 480 ? 240 : 280;
  const pts = [];
  if (m.c25 != null) pts.push({ x: 0, y: m.c25 });
  pts.push({ x: 1, y: m.c26 });
  const lo = Math.min(m.lower, m.c26, m.c25 ?? 99) - 0.5, hi = Math.max(m.upper, m.c25 ?? 0) + 0.7;
  const L = 44, Rr = 14, T = 30, B = 40, pad = 30;
  const X = (i) => W - Rr - pad - i * ((W - L - Rr - 2 * pad) / 2);
  const Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
  let grid = "";
  for (let v = Math.ceil(lo); v <= Math.floor(hi); v++) grid += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E6DCC6" stroke-width="1.5"/><text x="${L - 10}" y="${Y(v) + 4}" font-size="11" fill="#8A9993" text-anchor="end">${v}</text>`;
  const line = pts.map((p, k) => `${k ? "L" : "M"}${X(p.x)} ${Y(p.y)}`).join(" ");
  const x27 = X(2), y27 = Y(m.central);
  const sLine = S.score != null && S.score > lo && S.score < hi
    ? `<g class="yfade" style="--dl:2.4s"><line x1="${L}" x2="${W - Rr}" y1="${Y(S.score)}" y2="${Y(S.score)}" stroke="#D5B779" stroke-width="2.5" stroke-dasharray="6 6"/><text x="${W - Rr - 4}" y="${Y(S.score) - 6}" font-size="12" font-weight="700" fill="#8E7346" text-anchor="start">موزونتك ${S.score.toFixed(2)}</text></g>` : "";
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="موزونات السنوات">
    ${grid}${sLine}
    <rect x="${x27 - 14}" y="${Y(m.upper)}" width="28" height="${Y(m.lower) - Y(m.upper)}" rx="12" fill="#EFE2C2" stroke="#293B36" stroke-width="2.5" class="ygrow" style="--dl:1.45s"/>
    <path d="${line}" pathLength="1" fill="none" stroke="#7D9B8B" stroke-width="4" stroke-linecap="round" class="ydraw"/>
    <path d="M${X(1)} ${Y(m.c26)} L${x27} ${y27}" fill="none" stroke="#123C32" stroke-width="4" stroke-dasharray="8 8" stroke-linecap="round" class="yfade" style="--dl:1.7s"/>
    ${pts.map((p, k) => `<g class="yfade" style="--dl:${(0.25 + (pts.length === 1 ? 0.6 : k * 1.2)).toFixed(2)}s"><circle cx="${X(p.x)}" cy="${Y(p.y)}" r="8" fill="#7D9B8B" stroke="#293B36" stroke-width="3"/><text x="${X(p.x)}" y="${Y(p.y) - 15}" font-size="15" font-weight="700" fill="#293B36" text-anchor="middle">${f2(p.y)}</text></g>`).join("")}
    <g class="yfade" style="--dl:2.1s"><circle cx="${x27}" cy="${y27}" r="10" fill="#123C32" stroke="#293B36" stroke-width="3"/>
    <text x="${x27}" y="${Y(m.upper) - 10}" font-size="16" font-weight="700" fill="#123C32" text-anchor="middle">${f2(m.central)}</text></g>
    ${[["دفعة 25", 0], ["دفعة 26", 1], ["دفعة 27 (توقع)", 2]].map(([l, k]) => `<text x="${X(k)}" y="${H - 12}" font-size="13" fill="#293B36" text-anchor="middle" font-weight="${k === 2 ? 700 : 500}">${l}</text>`).join("")}
  </svg>`;
}
export function drawYears() { const el = $("#yc"); if (el && cur) el.innerHTML = yearsChart(cur.m, el.clientWidth); }

/* ------------------------------------------------------------------ analysis text */
function reasons(m) {
  const r = [];
  if (m.c25 == null) r.push("له سنة بيانات وحدة");
  if (m.code === "CHEM") r.push("حركته في 2026 كانت شاذة");
  if (m.mult === 1.2) r.push("حده مرتفع، وأخطاء التوقع في الحدود العليا أكبر");
  if (m.resid != null && Math.abs(m.resid) > 0.5 && m.code !== "CHEM") r.push(`النموذج أخطأ فيه ${Math.abs(m.resid).toFixed(2)} نقطة لما توقع 2026`);
  return r;
}
function analysis(m, base) {
  const k = S.D.kpi, d = m.central - m.c26, safe = ceil4(base.p95);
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
  if (S.role === "exec") {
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
    pt("shield", `<b>عشان تكون مطمئن:</b> موزونة <span class="num">${safe}</span> أو أكثر. هذي أعلى من 95% من نتائج المحاكاة، بس مو ضمان.`),
    pt("trend", `<b>وش يعني لموزونتك:</b> فوق <span class="num">${safe}</span> وضعك مريح. بين <span class="num">${f2(m.central)}</span> و<span class="num">${safe}</span> فرصتك جيدة بس مو مضمونة. وأقل من <span class="num">${f2(m.lower)}</span> صعب، فخل في رغباتك خيارات ثانية.`),
    pt("gear", `<b>ليش يرتفع؟</b> السنة الماضية كان حده <span class="num">${f2(m.c26)}</span>. هالسنة الطلاب جابوا درجات أعلى في التحصيلي المبكر، فالمنافسة أقوى والحد يرتفع.`),
    pt("warn", `<b>انتبه:</b> ${risk}`),
    pt("dice", `جرّب موزونتك في مختبر الاحتمالات تحت، وشوف فرصتك في ${fmtInt(100000)} محاكاة.`),
  ].join("");
}

/* ------------------------------------------------------------------ probability lab */
function wireLab(i, m) {
  const el = (id) => $("#" + id);
  const demand = m.resid != null && m.resid < 0 ? Math.min(1.5, -m.resid) : m.c25 == null ? 0.5 : 0.4;
  const vals = () => ({ comp: +el("lComp").value / 100, p2: +el("lP2").value, extra: +el("lEx").value, bias: +el("lBias").value, full: el("lFull").checked });
  const show = () => {
    const v = vals();
    el("lvComp").textContent = (v.comp > 0 ? "+" : "") + Math.round(v.comp * 100) + "%";
    el("lvP2").textContent = v.p2.toFixed(2); el("lvEx").textContent = "+" + v.extra.toFixed(2); el("lvBias").textContent = "+" + v.bias.toFixed(2);
  };
  ["lComp", "lP2", "lEx", "lBias", "lFull"].forEach((id) => el(id).addEventListener("input", () => { show(); $$("#presets .chip").forEach((c) => c.classList.remove("on")); }));
  show();
  const preset = (p) => {
    const set = (id, v) => { el(id).value = v; };
    if (p === "normal") { set("lComp", 0); set("lP2", 0.25); set("lEx", 0); set("lBias", 0); el("lFull").checked = false; }
    if (p === "demand") { set("lComp", 0); set("lP2", 0.25); set("lEx", 0); set("lBias", demand.toFixed(2)); el("lFull").checked = false; }
    if (p === "worst") { set("lComp", 10); set("lP2", 0.5); set("lEx", 0); set("lBias", demand.toFixed(2)); el("lFull").checked = true; }
    show();
    $$("#presets .chip").forEach((c) => c.classList.toggle("on", c.dataset.p === p));
  };
  $$("#presets .chip").forEach((c) => c.onclick = () => preset(c.dataset.p));
  const sIn = el("lScore");
  el("lMinus").onclick = () => { sIn.value = (+sIn.value - 0.25).toFixed(2); };
  el("lPlus").onclick = () => { sIn.value = (+sIn.value + 0.25).toFixed(2); };
  el("run").onclick = () => runLab(i, m, +sIn.value, vals());
}

async function runLab(i, m, myScore, opts) {
  const btn = $("#run"), out = $("#out"), stage = $("#stage"), dotsEl = $("#dots"), dots = [...dotsEl.children];
  if (isNaN(myScore) || myScore < 50 || myScore > 100) { out.innerHTML = `<p class="small err">اكتب موزونة صحيحة بين 50 و100.</p>`; return; }
  const N = 100000, chunks = 10, per = N / chunks, all = new Float32Array(N);
  btn.disabled = true; btn.textContent = "جاري التشغيل…";
  const cols = getComputedStyle(dotsEl).gridTemplateColumns.split(" ").filter(Boolean).length || 25;
  dots.forEach((d, k) => { d.className = "dot"; d.style.setProperty("--c", k % cols); d.style.setProperty("--wd", "0s"); });
  stage.classList.add("ran", "running");
  const bar = $("#progBar"), counter = $("#simCount");
  bar.style.transition = "none"; bar.style.setProperty("--p", 0); void bar.offsetWidth; bar.style.transition = "";

  const first = await majorSim(i, per, opts, 5000);
  if (!document.body.contains(btn)) return;
  all.set(first, 0);
  const s1 = Float32Array.from(first).sort();
  const lo = Math.floor((quantile(s1, 0.002) - 0.25) * 4) / 4, hi = Math.ceil((quantile(s1, 0.998) + 0.25) * 4) / 4;
  const step = 0.125, nb = Math.max(8, Math.round((hi - lo) / step)), cnt = new Array(nb).fill(0);
  const pos = (v) => `${(((v - lo) / (hi - lo)) * 100).toFixed(3)}%`;
  let ticks = "";
  for (let v = Math.ceil(lo); v <= hi; v++) ticks += `<span style="right:${pos(v)}">${v}</span>`;
  const xs = Math.min(Math.max(myScore, lo), hi), flipLbl = (xs - lo) / (hi - lo) > 0.72;
  out.innerHTML = `
    <div class="res wait"><div class="pct"><span id="pctN">…</span><small>%</small></div>
      <div><b>فرصة القبول بموزونة <span class="num">${myScore.toFixed(2)}</span></b><div class="small" id="resTxt">النسبة تتحدث مع كل دفعة محاكاة لين تستقر.</div></div></div>
    <div class="qs wait" id="qs"><div><b>…</b><span>أقل الحدود المحتملة (5%)</span></div><div><b>…</b><span>الحد الأرجح (الوسيط)</span></div><div><b>…</b><span>موزونة الأمان (95%)</span></div></div>
    <div class="hbox" id="hbox">
      <div class="hbars" id="hbars">${Array.from({ length: nb }, (_, b) => `<i class="${lo + (b + 0.5) * step <= myScore ? "le" : ""}" style="--wd:${(b * 0.02).toFixed(2)}s"></i>`).join("")}</div>
      <div class="hline${flipLbl ? " flip" : ""}" style="right:${pos(xs)}"><span>موزونتك ${myScore.toFixed(2)}</span></div>
      <div class="hticks">${ticks}</div>
    </div>
    <div class="small">توزيع حد التخصص في المحاكاة، يتكوّن قدامك وهي تشتغل. الأخضر الداكن = حدود أقل من موزونتك أو تساويها.</div>
    <p class="small">كل نقطة فوق = 200 محاكاة: الذهبية انقبلت فيها بهذي الموزونة، والفاتحة ما انقبلت. النسب داخل افتراضات المحاكاة، وما هي ضمان.</p>`;
  const bars = [...$("#hbars").children], pctEl = $("#pctN");
  let le = 0, seen = 0;
  const add = (v) => { for (const x of v) { const b = Math.floor((x - lo) / step); if (b >= 0 && b < nb) cnt[b]++; if (x <= myScore) le++; } seen += v.length; };
  const paint = () => { const mx = Math.max(1, ...cnt); bars.forEach((el, b) => el.style.setProperty("--h", (cnt[b] / mx).toFixed(4))); };
  add(first);
  for (let c = 0; c < chunks; c++) {
    if (c > 0) {
      const [v] = await Promise.all([majorSim(i, per, opts, 5000 + c), wait(REDUCED ? 0 : 130)]);
      if (!document.body.contains(btn)) return;
      all.set(v, c * per); add(v);
    }
    paint();
    pctEl.textContent = ((le / seen) * 100).toFixed(1);
    bar.style.setProperty("--p", (c + 1) / chunks);
    counter.textContent = `${fmtInt((c + 1) * per)} / ${fmtInt(N)}`;
    btn.textContent = `جاري التشغيل… ${fmtInt((c + 1) * per)}`;
  }
  const sorted = all.slice().sort();
  const p = chanceSorted(sorted, myScore), q = (x) => quantile(sorted, x);
  stage.classList.remove("running");
  const nIn = Math.round(p * dots.length);
  dots.forEach((d, k) => { const r = Math.floor(k / cols), cc = k % cols; d.style.setProperty("--wd", `${((r + cc) * (cols > 30 ? 0.012 : 0.022)).toFixed(3)}s`); });
  requestAnimationFrame(() => dots.forEach((d, k) => d.classList.add(k < nIn ? "in" : "out")));
  $("#hbox").classList.add("final");
  $("#resTxt").innerHTML = `في ${fmtInt(N)} محاكاة، كانت الموزونة أعلى من حد ${esc(m.short)} أو تساويه في <span class="num">${fmtInt(p * N)}</span> منها.`;
  $("#qs").innerHTML = `<div><b>${f2(q(0.05))}</b><span>أقل الحدود المحتملة (5%)</span></div>
      <div><b>${f2(q(0.5))}</b><span>الحد الأرجح (الوسيط)</span></div>
      <div><b>${f2(q(0.95))}</b><span>موزونة الأمان (95%)</span></div>`;
  await wait(REDUCED ? 0 : 250);
  out.querySelectorAll(".wait").forEach((e) => e.classList.remove("wait"));
  const target = Math.round(p * 1000) / 10, from = (le / seen) * 100;
  const fmt = (v, done) => (target >= 99.5 && done ? "99+" : v.toFixed(target >= 10 ? 0 : 1));
  tween(from, target, 900, (v) => { pctEl.textContent = fmt(v, v === target); });
  btn.disabled = false; btn.textContent = "شغّل 100,000 محاكاة مرة ثانية";
}
