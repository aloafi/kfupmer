/* KFUPMer admin dashboard. Reads everything through the password-protected kf_admin database function; the browser
   never has direct table access. The password is checked server-side (bcrypt) and kept only in this tab's sessionStorage. */
"use strict";
const RPC = "https://lsvzudrcmjxeerarfevw.supabase.co/rest/v1/rpc/kf_admin";
const OP = "https://lsvzudrcmjxeerarfevw.supabase.co/rest/v1/rpc/kf_admin_op";
const KEY = "sb_publishable_z_jlpq7Ox_UXZWcQ0xNE8w_qg19YKP6";
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let DATA = null, NAMES = {}, filterVid = null;

// code → Arabic major name, for readable tables
fetch("/data/data.json").then((r) => r.json()).then((d) => { (d.majors || []).forEach((m) => { NAMES[m.code] = m.name; }); if (DATA) render(); }).catch(() => {});
const mname = (c) => (c ? (NAMES[c] ? `${NAMES[c]} (${c})` : c) : "—");

const DEV = { mobile: "جوال", tablet: "لوحي", desktop: "كمبيوتر" };
const dev = (d) => DEV[d] || d || "؟";
// how the student entered their score
const MTH = { qt: "قدرات + اختبار الجامعة", qsm: "قدرات + علمي + مهارات", w: "موزونة جاهزة" };
const mth = (m) => MTH[m] || m || "—";
function when(t) {
  if (!t) return "—";
  try { return new Date(t).toLocaleString("ar-SA-u-ca-gregory-nu-latn", { timeZone: "Asia/Riyadh", year: "2-digit", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" }); }
  catch { return t; }
}
const n2 = (v) => (v == null || v === "" ? "—" : Number(v).toFixed(2));

/* ---- auth ---- */
async function callAdmin(pw) {
  const r = await fetch(RPC, { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" }, body: JSON.stringify({ pw }) });
  if (r.status === 401 || r.status === 403 || r.status === 400) { const e = new Error("bad"); e.auth = true; throw e; }
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}
async function login(pw, silent) {
  const err = $("#loginErr"), btn = $("#go");
  err.textContent = ""; if (btn) btn.disabled = true;
  try {
    DATA = await callAdmin(pw);
    sessionStorage.setItem("kf_admin_pw", pw);
    $("#login").classList.add("hidden"); $("#dash").classList.remove("hidden");
    render();
  } catch (e) {
    sessionStorage.removeItem("kf_admin_pw");
    if (!silent) err.textContent = e.auth ? "كلمة المرور غير صحيحة." : "تعذّر الاتصال، حاول مرة ثانية.";
  } finally { if (btn) btn.disabled = false; }
}
async function refresh() {
  const pw = sessionStorage.getItem("kf_admin_pw"); if (!pw) return;
  try { DATA = await callAdmin(pw); render(); } catch { /* keep showing last data */ }
}
/* ---- delete (password-checked, server-side) ---- */
async function op(what, id) {
  const pw = sessionStorage.getItem("kf_admin_pw"); if (!pw) return;
  const r = await fetch(OP, { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" }, body: JSON.stringify({ pw, op: what, id: id == null ? null : id }) });
  if (!r.ok) { alert("تعذّر الحذف، حاول مرة ثانية."); return; }
  await refresh();
}
async function delRow(what, id) {
  if (!confirm("حذف هذا الصف نهائياً؟")) return;
  await op(what === "sub" ? "del_sub" : "del_visit", id);
}
async function clearAll(kind) {
  const label = kind === "subs" ? "كل المساهمات بالدرجات" : kind === "visits" ? "كل سجل الزوار" : "كل البيانات";
  if (!confirm(`حذف ${label} نهائياً؟ لا يمكن التراجع.`)) return;
  if (!confirm("تأكيد أخير: هذا الحذف لا رجعة فيه.")) return;
  await op(kind === "subs" ? "clear_subs" : kind === "visits" ? "clear_visits" : "clear_all");
}

/* ---- render ---- */
function render() {
  if (!DATA) return;
  const st = DATA.stats || {}, subs = DATA.submissions || [], visits = DATA.visits || [];
  $("#asOf").textContent = "آخر تحديث: " + when(DATA.now);
  const tiles = [
    [st.visitors_total ?? 0, "زائر (جهاز مختلف)"],
    [st.visits_total ?? 0, "مرة دخول"],
    [st.visits_24h ?? 0, "دخول آخر ٢٤ ساعة"],
    [st.subs_total ?? 0, "مساهمة بالدرجات"],
    [st.subs_avg == null ? "—" : Number(st.subs_avg).toFixed(2), "متوسط الموزونة"],
  ];
  $("#tiles").innerHTML = tiles.map(([v, l]) => `<div class="tile"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("");
  const byDev = st.by_device || {};
  $("#devices").innerHTML = Object.keys(byDev).length ? Object.entries(byDev).map(([d, c]) => `<span class="chip">${esc(dev(d))}: ${esc(c)}</span>`).join("") : '<span class="muted">لا يوجد</span>';
  const bm = st.by_major || [];
  $("#byMajor tbody").innerHTML = bm.length ? bm.map((m) => `<tr><td>${esc(mname(m.major))}</td><td class="num">${esc(m.n)}</td><td class="num">${esc(Number(m.avg).toFixed(2))}</td></tr>`).join("") : '<tr><td colspan="3" class="empty">لا يوجد</td></tr>';

  $("#filterbar").classList.toggle("hidden", !filterVid);
  if (filterVid) $("#filterVid").textContent = filterVid.slice(0, 8);
  const q = ($("#q").value || "").trim().toLowerCase();
  const match = (hay) => (!q || hay.toLowerCase().includes(q)) && (!filterVid || hay.includes(filterVid));

  renderSubs(subs.filter((s) => match([s.score, s.method, s.top_major, mname(s.top_major), (s.majors || []).join(" "), s.note, s.device, s.platform, s.lang, s.tz, s.country, s.ip, s.vid].join(" "))));
  renderVisits(visits.filter((v) => match([v.path, v.ref, v.device, v.platform, v.lang, v.tz, v.country, v.ip, v.vid, v.screen].join(" "))));
}

function vidCell(v) { return v ? `<span class="vid" data-vid="${esc(v)}" title="اعرض هذا الجهاز فقط">${esc(v.slice(0, 8))}</span>` : "—"; }

function renderSubs(rows) {
  $("#subCount").textContent = `(${rows.length})`;
  $("#subsEmpty").classList.toggle("hidden", rows.length > 0);
  const head = ["الوقت", "الموزونة", "الطريقة", "قدرات", "تحصيلي", "مهارات", "المعدل", "التخصص المطلوب", "ترتيب الرغبات", "ملاحظة", "الجهاز", "النظام", "اللغة", "المنطقة", "الشاشة", "الدولة", "IP", "الجهاز (معرّف)", "حذف"];
  const body = rows.map((s) => `<tr>
    <td>${esc(when(s.at))}</td><td class="score">${esc(n2(s.score))}</td><td>${esc(mth(s.method))}</td>
    <td class="num">${esc(n2(s.qudrat))}</td><td class="num">${esc(n2(s.tahsili))}</td><td class="num">${esc(n2(s.skills))}</td><td class="num">${esc(n2(s.gpa))}</td>
    <td>${esc(mname(s.top_major))}</td><td>${esc((s.majors || []).map((c) => NAMES[c] || c).join(" ‹ ") || "—")}</td>
    <td>${esc(s.note || "—")}</td><td>${esc(dev(s.device))}</td><td>${esc(s.platform || "—")}</td><td>${esc(s.lang || "—")}</td>
    <td>${esc(s.tz || "—")}</td><td class="num">${esc(s.screen || "—")}</td><td>${esc(s.country || "—")}</td>
    <td class="ip" title="${esc(s.ip_raw || "")}">${esc(s.ip || "—")}</td><td>${vidCell(s.vid)}</td>
    <td><button class="del" data-del="sub" data-id="${esc(s.id)}" title="حذف">✕</button></td></tr>`).join("");
  $("#subs").innerHTML = `<thead><tr>${head.map((h, i) => `<th${i >= 3 && i <= 6 ? ' class="num"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody>`;
}
function renderVisits(rows) {
  $("#visCount").textContent = `(${rows.length})`;
  $("#visitsEmpty").classList.toggle("hidden", rows.length > 0);
  const head = ["الوقت", "الصفحة", "المصدر", "الجهاز", "النظام", "اللغة", "المنطقة", "الشاشة", "DPR", "الدولة", "IP", "الجهاز (معرّف)", "حذف"];
  const body = rows.map((v) => `<tr>
    <td>${esc(when(v.at))}</td><td>${esc(v.path || "—")}</td><td>${esc(v.ref || "—")}</td>
    <td>${esc(dev(v.device))}</td><td>${esc(v.platform || "—")}</td><td>${esc(v.lang || "—")}</td><td>${esc(v.tz || "—")}</td>
    <td class="num">${esc(v.screen || "—")}</td><td class="num">${esc(v.dpr || "—")}</td><td>${esc(v.country || "—")}</td>
    <td class="ip" title="${esc(v.ip_raw || "")}">${esc(v.ip || "—")}</td><td>${vidCell(v.vid)}</td>
    <td><button class="del" data-del="visit" data-id="${esc(v.id)}" title="حذف">✕</button></td></tr>`).join("");
  $("#visits").innerHTML = `<thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body}</tbody>`;
}

/* ---- CSV ---- */
function csv(rows, cols) {
  const line = (a) => a.map((v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`).join(",");
  const out = [line(cols.map((c) => c[0]))].concat(rows.map((r) => line(cols.map((c) => c[1](r)))));
  const blob = new Blob(["\uFEFF" + out.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `kfupmer-${Date.now()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const SUB_COLS = [["id", (r) => r.id], ["at", (r) => r.at], ["score", (r) => r.score], ["method", (r) => r.method], ["qudrat", (r) => r.qudrat], ["tahsili", (r) => r.tahsili], ["skills", (r) => r.skills], ["gpa", (r) => r.gpa], ["track", (r) => r.track], ["top_major", (r) => r.top_major], ["majors", (r) => (r.majors || []).join(" > ")], ["note", (r) => r.note], ["device", (r) => r.device], ["platform", (r) => r.platform], ["lang", (r) => r.lang], ["tz", (r) => r.tz], ["screen", (r) => r.screen], ["country", (r) => r.country], ["ip", (r) => r.ip], ["ip_raw", (r) => r.ip_raw], ["vid", (r) => r.vid]];
const VIS_COLS = [["id", (r) => r.id], ["at", (r) => r.at], ["path", (r) => r.path], ["ref", (r) => r.ref], ["device", (r) => r.device], ["platform", (r) => r.platform], ["lang", (r) => r.lang], ["tz", (r) => r.tz], ["screen", (r) => r.screen], ["dpr", (r) => r.dpr], ["country", (r) => r.country], ["ip", (r) => r.ip], ["ip_raw", (r) => r.ip_raw], ["vid", (r) => r.vid], ["session", (r) => r.session]];

/* ---- events ---- */
$("#go").addEventListener("click", () => login($("#pw").value, false));
$("#pw").addEventListener("keydown", (e) => { if (e.key === "Enter") login($("#pw").value, false); });
$("#refresh").addEventListener("click", refresh);
$("#logout").addEventListener("click", () => { sessionStorage.removeItem("kf_admin_pw"); location.reload(); });
$("#q").addEventListener("input", () => render());
$("#clearFilter").addEventListener("click", () => { filterVid = null; render(); });
document.addEventListener("click", (e) => {
  const v = e.target.closest(".vid[data-vid]");
  if (v) { filterVid = v.dataset.vid; window.scrollTo({ top: 0, behavior: "smooth" }); render(); return; }
  const d = e.target.closest(".del[data-del]");
  if (d) { delRow(d.dataset.del, Number(d.dataset.id)); }
});
$("#csvSubs").addEventListener("click", () => csv((DATA && DATA.submissions) || [], SUB_COLS));
$("#csvVisits").addEventListener("click", () => csv((DATA && DATA.visits) || [], VIS_COLS));
$("#clearSubs").addEventListener("click", () => clearAll("subs"));
$("#clearVisits").addEventListener("click", () => clearAll("visits"));

// resume a session without asking again
const saved = sessionStorage.getItem("kf_admin_pw");
if (saved) login(saved, true);
