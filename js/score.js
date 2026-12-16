// Score entry for the primary track: weighted score = 50% Qudrat + 50% university test.
// Three ways in: Qudrat + university test total, Qudrat + science + skills sections, or the weighted score itself.
import { S, bus, setScore, setInputs } from "./state.js";
import { $, $$, esc, REDUCED, tween, ICON } from "./ui.js";

export const SKILLS_SHARE = 0.25; // skills = a quarter of the university test score, science = three quarters
const MODES = [
  { id: "qt", label: "قدرات + اختبار الجامعة", short: "قدرات + الجامعة" },
  { id: "qsm", label: "قدرات + علمي + مهارات", short: "علمي + مهارات" },
  { id: "w", label: "أعرف موزونتي", short: "موزونتي" },
];
const F = {
  q: { label: "القدرات", max: 100, ph: "", unit: "من 100" },
  t: { label: "اختبار الجامعة", max: 1000, ph: "", unit: "من 1000", big: true },
  sci: { label: "القسم العلمي", max: 1000, ph: "", unit: "من 1000", big: true },
  sk: { label: "المهارات", max: 1000, ph: "", unit: "من 1000", big: true },
  w: { label: "الموزونة", max: 100, min: 50, ph: "", unit: "من 100" },
};
const MODE_FIELDS = { qt: ["q", "t"], qsm: ["q", "sci", "sk"], w: ["w"] };
const NOTE = {
  qt: "الموزونة = 50% قدرات + 50% اختبار الجامعة",
  qsm: "اختبار الجامعة = 75% علمي + 25% مهارات",
  w: "اكتبها مثل ما طلعت لك",
};
const round2 = (v) => Math.round(v * 100) / 100;
const fmt = (v, d = 2) => (v == null ? "—" : (+v).toFixed(d));
const trimNum = (v) => (v == null ? "" : String(+(+v).toFixed(2)));
let uid = 0;

// accepts Arabic-Indic digits and the Arabic decimal comma
export function parseNum(raw) {
  if (raw == null) return null;
  const s = String(raw).trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[٫,]/g, ".").replace(/[^\d.]/g, "");
  if (!s || s === ".") return null;
  const v = parseFloat(s);
  return isNaN(v) ? null : v;
}

// field problems: hard errors block the result, soft ones (a test score typed out of 100) ask to confirm
function check(k, v) {
  if (v == null) return null;
  const f = F[k], min = f.min ?? 0;
  if (v < min || v > f.max) return { err: k === "w" ? "الموزونة بين 50 و100" : `الدرجة ${f.unit}` };
  if (f.big && v > 0 && v <= 100) return { warn: `الدرجة ${f.unit}. تقصد ${trimNum(v * 10)}؟`, fix: round2(v * 10) };
  return null;
}

export function compute(inp = S.inputs) {
  const v = (k) => (typeof inp[k] === "number" ? inp[k] : null);
  const fields = MODE_FIELDS[inp.mode] || MODE_FIELDS.qt;
  for (const k of fields) { if (v(k) == null || check(k, v(k))) return null; }
  if (inp.mode === "w") return { W: round2(v("w")) };
  const T = inp.mode === "qsm" ? (1 - SKILLS_SHARE) * v("sci") + SKILLS_SHARE * v("sk") : v("t");
  const pq = v("q") * 0.5, pt = (T / 10) * 0.5;
  return { W: round2(pq + pt), T: round2(T), pq: round2(pq), pt: round2(pt) };
}

// one line that says how the score was built, for the compact summary
export function summaryText() {
  const i = S.inputs, r = compute(i);
  if (!r || S.score == null || Math.abs(r.W - S.score) > 0.005) return "";
  if (i.mode === "qt") return `قدرات ${trimNum(i.q)} · اختبار الجامعة ${trimNum(i.t)}`;
  if (i.mode === "qsm") return `قدرات ${trimNum(i.q)} · علمي ${trimNum(i.sci)} · مهارات ${trimNum(i.sk)}`;
  return "";
}

/* ------------------------------------------------------------------ the studio */
export function mountStudio(root, { variant = "hero", goLabel = "شوف نتيجتي", onGo } = {}) {
  const id = ++uid;
  let commitT = 0, shownW = null, cancelTween = null;
  root.innerHTML = `
    <div class="studio v-${variant}">
      <div class="st-modes" role="tablist" aria-label="طريقة إدخال الدرجات">
        ${MODES.map((m) => `<button type="button" role="tab" data-m="${m.id}" aria-selected="false"><span class="l-long">${m.label}</span><span class="l-short">${m.short}</span></button>`).join("")}
        <i class="st-pill" aria-hidden="true"></i>
      </div>
      <div class="st-grid">
        <div class="st-fields" role="tabpanel"></div>
        <div class="st-out" aria-live="polite">
          <span class="st-ol">موزونتك</span>
          <b class="st-w num">—</b>
          <span class="st-break"></span>
        </div>
      </div>
      <p class="st-note"></p>
      <div class="st-acts">
        ${onGo ? `<button type="button" class="btn st-go" disabled>${esc(goLabel)}${variant === "hero" ? ICON.next : ""}</button>` : ""}
        <button type="button" class="lnk st-clr">مسح</button>
      </div>
    </div>`;
  const box = $(".studio", root), fieldsEl = $(".st-fields", box), wEl = $(".st-w", box), brEl = $(".st-break", box);
  const goBtn = $(".st-go", box);

  const drawFields = (animate) => {
    const mode = S.inputs.mode;
    $$(".st-modes button", box).forEach((b) => { const on = b.dataset.m === mode; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
    movePill(animate);
    fieldsEl.dataset.m = mode;
    fieldsEl.innerHTML = MODE_FIELDS[mode].map((k) => {
      const f = F[k], val = S.inputs[k];
      return `<div class="st-f" data-k="${k}">
        <label for="st-${k}-${id}">${f.label}</label>
        <div class="st-box"><input id="st-${k}-${id}" type="text" inputmode="decimal" autocomplete="off" enterkeyhint="${k === MODE_FIELDS[mode].at(-1) ? "done" : "next"}" placeholder="${f.ph}" value="${val == null ? "" : trimNum(val)}" aria-describedby="st-${k}-${id}-m"><span class="st-u">${f.unit}</span></div>
        <p class="st-msg" id="st-${k}-${id}-m"></p>
      </div>`;
    }).join("");
    $(".st-note", box).textContent = NOTE[mode];
    MODE_FIELDS[mode].forEach((k) => showMsg(k));
    if (animate && !REDUCED) fieldsEl.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 280, easing: "cubic-bezier(.22,1,.36,1)" });
    paintOut(false);
  };
  const movePill = (animate) => {
    const on = $(`.st-modes button[aria-selected="true"]`, box), pill = $(".st-pill", box);
    if (!on || !pill) return;
    if (!animate) pill.style.transition = "none";
    pill.style.width = on.offsetWidth + "px";
    pill.style.transform = `translateX(${on.offsetLeft}px)`;
    if (!animate) { void pill.offsetWidth; pill.style.transition = ""; }
  };
  const showMsg = (k) => {
    const el = $(`.st-f[data-k="${k}"]`, box);
    if (!el) return;
    const c = check(k, S.inputs[k]), msg = $(".st-msg", el);
    el.classList.toggle("err", !!c?.err);
    el.classList.toggle("warn", !!c?.warn);
    msg.innerHTML = c?.err ? esc(c.err) : c?.warn ? `${esc(c.warn)} <button type="button" class="st-fix" data-k="${k}" data-v="${c.fix}">نعم</button>` : "";
  };
  const paintOut = (animate) => {
    const r = compute();
    const low = r && r.W < 50;
    const W = r && !low ? r.W : null;
    if (goBtn) goBtn.disabled = W == null && S.score == null;
    box.classList.toggle("has-w", W != null);
    if (W == null) {
      cancelTween?.(); shownW = null;
      wEl.textContent = "—";
      brEl.textContent = low ? "الموزونة الناتجة أقل من 50، راجع الدرجات" : S.inputs.mode === "w" ? "" : "اكتب درجاتك وتطلع لك";
      return;
    }
    const from = shownW;
    shownW = W;
    cancelTween?.();
    if (from == null || !animate || REDUCED) wEl.textContent = W.toFixed(2);
    else cancelTween = tween(from, W, 450, (v) => { wEl.textContent = v.toFixed(2); });
    brEl.innerHTML = S.inputs.mode === "w" ? "" : S.inputs.mode === "qsm"
      ? `اختبار الجامعة <b class="num">${fmt(r.T, 1)}</b> · قدرات <b class="num">${fmt(r.pq)}</b> + الجامعة <b class="num">${fmt(r.pt)}</b>`
      : `قدرات <b class="num">${fmt(r.pq)}</b> + الجامعة <b class="num">${fmt(r.pt)}</b>`;
    if (animate && !REDUCED) wEl.animate([{ transform: "scale(1.06)" }, { transform: "none" }], { duration: 300, easing: "ease-out" });
  };
  // the result goes to the whole site a moment after typing stops, so half-typed numbers never flash through
  const commit = (now) => {
    clearTimeout(commitT);
    const go = () => { const r = compute(); if (r && r.W >= 50) setScore(r.W); };
    if (now) go(); else commitT = setTimeout(go, 420);
  };

  box.addEventListener("click", (e) => {
    const tab = e.target.closest(".st-modes button");
    if (tab && tab.dataset.m !== S.inputs.mode) {
      setInputs({ mode: tab.dataset.m });
      drawFields(true);
      commit(true);
      $(".st-f input", fieldsEl)?.focus({ preventScroll: true });
      return;
    }
    const fix = e.target.closest(".st-fix");
    if (fix) {
      const k = fix.dataset.k;
      setInputs({ [k]: +fix.dataset.v });
      const inp = $(`.st-f[data-k="${k}"] input`, box);
      if (inp) inp.value = trimNum(+fix.dataset.v);
      showMsg(k); paintOut(true); commit(true);
      return;
    }
    if (e.target.closest(".st-clr")) {
      clearTimeout(commitT);
      setInputs({ q: null, t: null, sci: null, sk: null, w: null });
      setScore(null);
      drawFields(false);
      $(".st-f input", fieldsEl)?.focus({ preventScroll: true });
      return;
    }
    if (e.target.closest(".st-go")) { commit(true); onGo?.(); }
  });
  // arrow keys move between the tabs
  $(".st-modes", box).addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const ids = MODES.map((m) => m.id), k = ids.indexOf(S.inputs.mode);
    const next = ids[(k + (e.key === "ArrowLeft" ? 1 : -1) + ids.length) % ids.length];
    setInputs({ mode: next }); drawFields(true); commit(true);
    $(`.st-modes button[data-m="${next}"]`, box)?.focus();
  });
  fieldsEl.addEventListener("input", (e) => {
    const inp = e.target.closest("input");
    if (!inp) return;
    const k = inp.closest(".st-f").dataset.k;
    setInputs({ [k]: parseNum(inp.value) });
    showMsg(k);
    paintOut(true);
    commit(false);
  });
  fieldsEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const inputs = $$("input", fieldsEl), k = inputs.indexOf(e.target);
    e.preventDefault();
    if (k < inputs.length - 1) inputs[k + 1].focus();
    else { commit(true); e.target.blur(); if (compute()) onGo?.(); }
  });
  fieldsEl.addEventListener("focusout", () => commit(true));

  // stay in step when the score changes somewhere else (the sheet, a shared link, another tab of the studio)
  const offs = [
    bus.on("inputs", () => { if (!box.contains(document.activeElement)) drawFields(false); }),
    bus.on("score", () => { if (!box.contains(document.activeElement)) paintOut(false); }),
  ];
  const onResize = () => movePill(false);
  window.addEventListener("resize", onResize);
  drawFields(false);
  requestAnimationFrame(() => movePill(false));
  return {
    el: box,
    focus: () => $(".st-f input", fieldsEl)?.focus({ preventScroll: true }),
    destroy: () => { clearTimeout(commitT); offs.forEach((f) => f()); window.removeEventListener("resize", onResize); },
  };
}

/* ------------------------------------------------------------------ sheet used from the top bar and other pages */
export function openScoreSheet({ title = "موزونتك" } = {}) {
  const bg = document.createElement("div");
  bg.className = "sheet-bg";
  bg.innerHTML = `<div class="sheet st-sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="grab" aria-hidden="true"></div>
      <h3>${esc(title)}</h3>
      <div class="st-mount"></div>
      <p class="small st-priv">تنحفظ في جهازك بس.</p>
    </div>`;
  document.body.appendChild(bg);
  const studio = mountStudio($(".st-mount", bg), { variant: "sheet", goLabel: "تم", onGo: () => close() });
  const prevFocus = document.activeElement;
  const close = () => {
    studio.destroy();
    bg.classList.remove("on");
    setTimeout(() => bg.remove(), 320);
    document.removeEventListener("keydown", onKey);
    prevFocus?.focus?.({ preventScroll: true });
  };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
  requestAnimationFrame(() => { bg.classList.add("on"); setTimeout(() => studio.focus(), 280); });
  return close;
}
