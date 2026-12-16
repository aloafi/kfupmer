import { S, listen, setList, setScore, onLeave } from "../state.js";
import { $, $$, esc, f2, pctChip, gl, STAR, ICON, chanceSorted, setNum, toast, shareLink, footer, dcode, CLS, flip, REDUCED, colorFor } from "../ui.js";
import { classify } from "../stats.js";
import { jointSim } from "../sim.js";

const SEG = ["#123C32", "#2E5A4C", "#4F7A69", "#7D9B8B", "#A9BFB3", "#C9D6CE", "#D5B779", "#E2CB98", "#EFE2C2"];
let shared = null, jobT = 0, jobN = 0;

export function renderList(app, hash) {
  shared = parseShared(hash);
  app.innerHTML = `
    ${shared ? `<div class="banner reveal">${ICON.list}<p>هذي قائمة رغبات مشتركة${shared.s != null ? ` بموزونة <b class="num">${shared.s.toFixed(2)}</b>` : ""}.</p>
      <button class="btn sm" id="saveShared">احفظها كرغباتي</button></div>` : ""}
    <section class="card reveal" id="listCard">
      <div class="head">${STAR}${gl("list", "", "رغباتي")} <span class="cnt" id="lcnt"></span></div>
      <p class="small" style="margin-top:0">رتّب التخصصات من الأحب لك للأقل. تطلع لك فرصتك في كل وحدة، ووين غالباً بتنقبل حسب ترتيبك.</p>
      <ol class="choices" id="choices"></ol>
      <div class="list-acts" id="listActs"></div>
    </section>
    <section class="card reveal" id="outcome">
      <div class="head">${STAR}${gl("next", "", "وين غالباً بتنقبل؟")}</div>
      <div id="outBody"></div>
    </section>
    ${footer()}`;
  if (shared) $("#saveShared").onclick = () => {
    setList(shared.codes);
    if (shared.s != null && S.score == null) setScore(shared.s);
    toast("حفظناها كرغباتك ⭐");
    location.hash = "#/list";
  };
  paint(true);
  listen("list", () => paint(false));
  listen("score", () => paint(false));
  listen("home", () => paint(false));
  onLeave(() => clearTimeout(jobT));
}

function parseShared(hash) {
  const q = hash.split("?")[1];
  if (!q) return null;
  const p = new URLSearchParams(q), codes = (p.get("c") || "").split(",").map(decodeURIComponent).filter((c) => S.D.majors.some((m) => m.code === c));
  if (!codes.length) return null;
  const s = parseFloat(p.get("s"));
  return { codes, s: s >= 60 && s <= 100 ? s : null };
}
const codes = () => (shared ? shared.codes : S.list);
const score = () => (shared && shared.s != null ? shared.s : S.score);

function paint(first) {
  const list = codes(), s = score(), D = S.D;
  $("#lcnt").textContent = list.length ? list.length : "";
  const ol = $("#choices");
  if (!list.length) {
    ol.innerHTML = "";
    $("#listActs").innerHTML = "";
    $("#outBody").innerHTML = "";
    $("#outcome").hidden = true;
    ol.insertAdjacentHTML("afterend", $("#emptyList") ? "" : `<div class="empty-list" id="emptyList">
      <div class="el-star">${ICON.starF}</div>
      <p><b>قائمتك فاضية.</b> اضغط ☆ على أي تخصص في الرئيسية أو في صفحته عشان تضيفه هنا.</p>
      <a class="btn" href="#/">تصفّح التخصصات</a></div>`);
    return;
  }
  $("#emptyList")?.remove();
  $("#outcome").hidden = false;
  const render = () => {
    const existing = new Map($$(".ch", ol).map((li) => [li.dataset.code, li]));
    list.forEach((code, k) => {
      const i = D.majors.findIndex((m) => m.code === code), m = D.majors[i];
      let li = existing.get(code);
      if (!li) {
        li = document.createElement("li");
        li.className = "ch";
        li.dataset.code = code;
        li.innerHTML = `
          <span class="rank"></span>
          <a class="ch-main" href="#/m/${encodeURIComponent(code)}"><b class="code">${esc(dcode(m))}</b><span class="nm">${esc(m.short)}</span>
            <span class="small">توقع <span class="num">${f2(m.central)}</span> · <span class="num">${f2(m.lower)}–${f2(m.upper)}</span></span></a>
          <span class="ch-pc"></span>
          <span class="ch-ctl">${shared ? "" : `<button data-a="up" aria-label="ارفعه">${ICON.up}</button><button data-a="down" aria-label="نزّله">${ICON.down}</button><button data-a="rm" aria-label="شيله">${ICON.x}</button>`}</span>`;
      }
      li.querySelector(".rank").textContent = k + 1;
      const pc = li.querySelector(".ch-pc");
      if (s == null) { pc.textContent = ""; li.className = "ch"; }
      else {
        const c = S.home ? chanceSorted(S.home.cols[i], s) : null, cls = classify(m, s);
        li.className = "ch cls-" + cls;
        pc.innerHTML = `<b>${c == null ? "…" : pctChip(c)}</b><small>${CLS[cls].s}</small>`;
      }
      ol.appendChild(li);
      existing.delete(code);
    });
    existing.forEach((li) => li.remove());
  };
  if (first) render(); else flip(ol, render);
  ol.onclick = (e) => {
    const b = e.target.closest("button[data-a]");
    if (!b) return;
    const code = b.closest(".ch").dataset.code, arr = [...S.list], k = arr.indexOf(code);
    if (b.dataset.a === "rm") { arr.splice(k, 1); toast(`انشال ${esc(dcode(D.majors.find((m) => m.code === code)))} من رغباتك`); }
    if (b.dataset.a === "up" && k > 0) [arr[k - 1], arr[k]] = [arr[k], arr[k - 1]];
    if (b.dataset.a === "down" && k < arr.length - 1) [arr[k + 1], arr[k]] = [arr[k], arr[k + 1]];
    setList(arr);
  };
  $("#listActs").innerHTML = shared ? "" : `<button class="chip" id="shareList">${ICON.share} شارك قائمتي</button><a class="chip" href="#/">${ICON.list} أضف تخصصات</a>`;
  if (!shared) $("#shareList").onclick = () => {
    const withScore = S.score != null && confirm("تبي تضيف موزونتك للرابط؟ (اضغط «إلغاء» عشان ترسل القائمة بدونها)");
    const url = `${location.origin}/#/list?c=${S.list.map(encodeURIComponent).join(",")}${withScore ? `&s=${S.score.toFixed(2)}` : ""}`;
    shareLink("رغباتي في جامعة البترول — KFUPMer", url);
  };
  outcome();
}

function outcome() {
  const box = $("#outBody"), s = score(), list = codes();
  if (s == null) {
    box.innerHTML = `<div class="you-cta"><p><b>اكتب موزونتك</b> ونحسب لك فرصتك تنقبل في وحدة على الأقل من رغباتك، والرغبة اللي غالباً بتنقبل فيها.</p>
      <div class="score sm"><button type="button" data-d="-0.25" aria-label="أنقص">−</button><input id="oIn" type="number" inputmode="decimal" step="0.01" placeholder="85.50" aria-label="موزونتك"><button type="button" data-d="0.25" aria-label="زد">+</button></div></div>`;
    const inp = $("#oIn");
    inp.oninput = () => { const v = parseFloat(inp.value); if (v >= 60 && v <= 100) setScore(v); };
    box.querySelectorAll("button[data-d]").forEach((b) => b.onclick = () => setScore((S.score ?? 85) + +b.dataset.d));
    return;
  }
  if (!box.querySelector(".atl")) {
    box.innerHTML = `
      <div class="atl">
        <div class="you-ring xl"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="48" class="r-track"/><circle cx="60" cy="60" r="48" class="r-val" id="aVal" pathLength="1"/></svg>
          <div class="r-num"><b id="aNum">…</b><span>وحدة على الأقل</span></div></div>
        <p id="aTxt" class="small">نحسبها من محاكاة مشتركة لكل رغباتك…</p>
      </div>
      <div class="stack" id="stack" aria-hidden="true"></div>
      <ul class="stack-l" id="stackL"></ul>
      <p class="small">نفترض إن التوزيع يمشي حسب الموزونة من الأعلى للأقل، وكل طالب ياخذ أعلى رغبة عنده حدها أقل من موزونته أو يساويها. والنسب من محاكاة غير رسمية، مو ضمان.</p>`;
  }
  clearTimeout(jobT);
  const n = ++jobN;
  jobT = setTimeout(async () => {
    const idxs = list.map((c) => S.D.majors.findIndex((m) => m.code === c));
    const { out, M } = await jointSim(idxs, S.homeOpts);
    if (n !== jobN || !$("#stack")) return;
    const runs = out.length / M, first = new Array(M + 1).fill(0);
    for (let r = 0; r < runs; r++) {
      let k = 0;
      for (; k < M; k++) if (s >= out[r * M + k]) break;
      first[k]++;
    }
    const p = first.map((v) => v / runs), atLeast = 1 - p[M];
    const aVal = $("#aVal");
    requestAnimationFrame(() => { aVal.style.strokeDashoffset = 1 - Math.max(0.003, atLeast); aVal.style.stroke = atLeast >= 0.5 ? "#123C32" : atLeast >= 0.15 ? "#B8975A" : "#7D9B8B"; });
    setNum($("#aNum"), atLeast * 100, 0, 1000, (v) => (atLeast >= 0.995 && v >= 99.4 ? "99+%" : (atLeast < 0.1 ? v.toFixed(1) : Math.round(v)) + "%"));
    const best = p.slice(0, M).reduce((b, v, k) => (v > p[b] ? k : b), 0);
    const bestName = `<b>رغبتك رقم ${best + 1} (${esc(dcode(S.D.majors[idxs[best]]))})</b>`;
    $("#aTxt").innerHTML = atLeast < 0.005
      ? `بموزونتك <span class="num">${s.toFixed(2)}</span> فرصتك ضعيفة جداً في كل رغباتك الحالية. أضف تخصصات حدها أقل عشان يكون عندك خيار مضمون أكثر.`
      : atLeast < 0.5
        ? `بموزونتك <span class="num">${s.toFixed(2)}</span> فرصتك تنقبل في وحدة من رغباتك الحالية <span class="num">${Math.round(atLeast * 100)}%</span> تقريباً، وأقربها ${bestName}. أضف تخصصات حدها أقل عشان ترفع فرصتك.`
        : `بموزونتك <span class="num">${s.toFixed(2)}</span>، الأرجح تنقبل في ${bestName} بنسبة <span class="num">${Math.round(p[best] * 100)}%</span>.`;
    const segs = p.map((v, k) => ({ v, k })).filter((x) => x.v > 0.0005);
    $("#stack").innerHTML = segs.map(({ v, k }) => `<i style="--w:${(v * 100).toFixed(2)}%;background:${k === M ? "repeating-linear-gradient(45deg,#EDEAE2 0 6px,#E0DBD0 6px 12px)" : SEG[k % SEG.length]}" title="${k === M ? "ولا وحدة" : `رغبة ${k + 1}`}: ${Math.round(v * 100)}%"></i>`).join("");
    requestAnimationFrame(() => $$("#stack i").forEach((el, j) => setTimeout(() => el.classList.add("on"), REDUCED ? 0 : j * 70)));
    $("#stackL").innerHTML = p.map((v, k) => ({ v, k })).filter((x) => x.v > 0.0005 || x.k === M).map(({ v, k }) => `<li><span class="sw" style="background:${k === M ? "#E0DBD0" : SEG[k % SEG.length]}"></span>${k === M ? "ولا وحدة من رغباتك" : `رغبة ${k + 1}: ${esc(dcode(S.D.majors[idxs[k]]))}`}<b class="num">${v < 0.01 ? "<1" : Math.round(v * 100)}%</b></li>`).join("");
  }, 220);
}
