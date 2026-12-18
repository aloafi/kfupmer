import { S } from "../state.js";
import { gl, STAR, footer, ICON, $, fmtInt } from "../ui.js";

const FAQ = [
  ["هل الأرقام رسمية؟", "لا. الموقع مستقل، والجامعة ما تنشر الحدود."],
  ["كيف تنحسب الموزونة؟", "50% قدرات + 50% اختبار الجامعة. واختبار الجامعة = 75% علمي + 25% مهارات."],
  ["وش يعني «الحد»؟", "أقل موزونة انقبلت في التخصص."],
  ["الحد المتوقع، النطاق، الأمان؟", "الأرجح · المدى المعقول · أعلى من 95% من المحاكاة."],
  ["قوية، على الحد، صعبة؟", "فوق النطاق · داخله · تحته. مقارنة بتوقعات، مو قبول أو رفض."],
  ["فرصتي 7%، يعني ما راح أنقبل؟", "لا. الحد طلع أقل من موزونتك في 7% من المحاكاة. نوّع رغباتك."],
];

export function renderMethod(app, hash = "") {
  const k = S.D.kpi;
  const steps = [
    [ICON.list, "استبيانات", `${fmtInt(S.D.n27all)} متقدم`],
    [ICON.target, "نسبة القبول", "من أعلى المتقدمين"],
    [ICON.dice, "40,000 محاكاة", "لكل تخصص"],
    [ICON.chart, "الحد ونطاقه", "لقبول 2027"],
  ];
  app.innerHTML = `
    <section class="card method reveal">
      <div class="head">${STAR}${gl("method", "", "كيف حسبنا؟")}</div>
      <ol class="pipe">${steps.map(([ic, t, d], i) => `<li style="--i:${i}"><i>${ic}</i><b>${t}</b><span>${d}</span></li>`).join("")}</ol>
      <div class="acc">
        <div><b class="num">${k.maeModel.toFixed(2)}</b><span>خطأ النموذج لما توقعنا 2026</span></div>
        <div class="dim"><b class="num">${k.maeNaive.toFixed(2)}</b><span>لو افترضنا الحد ثابت</span></div>
      </div>
      <ul class="lims"><li>استبيانات غير رسمية</li><li>المقاعد غير منشورة</li><li>سنتين من التاريخ</li></ul>
    </section>
    <section class="card reveal">
      <div class="head">${STAR}${gl("faq", "", "أسئلة شائعة")}</div>
      <div class="faq">${FAQ.map(([q, a]) => `<details><summary>${q}<span class="ch-ic">${ICON.down}</span></summary><p>${a}</p></details>`).join("")}</div>
    </section>
    <section class="card reveal privacy" id="privacy">
      <h3 class="qh" style="margin-top:0">${ICON.lock}<span>بياناتك وخصوصيتك</span></h3>
      <p class="priv">موزونتك وترتيب رغباتك محفوظة في متصفح جهازك. إذا اخترت تشارك موزونتك لتحسين المتوسطات والتوقعات، تُرسل بدون اسمك. ومثل أي موقع، نعالج بيانات تقنية (نوع الجهاز والموقع التقريبي) للأمان وتحسين الجودة.</p>
      <div class="priv-acts">
        <button type="button" class="btn ghost" data-policy>اقرأ سياسة الاستخدام الكاملة</button>
        <button type="button" class="btn ghost" id="wipe">امسح بياناتي من هذا الجهاز</button>
      </div>
    </section>
    ${footer()}`;
  wireWipe();
  if (hash.includes("privacy")) requestAnimationFrame(() => $("#privacy")?.scrollIntoView({ block: "center" }));
}

// removes everything this site keeps in this browser, after a second tap
function wireWipe() {
  const b = $("#wipe");
  if (!b) return;
  let armed = 0;
  b.onclick = () => {
    if (!armed) {
      armed = setTimeout(() => { armed = 0; if (b.isConnected) b.textContent = "امسح بياناتي من هذا الجهاز"; }, 4000);
      b.textContent = "متأكد؟ اضغط مرة ثانية للمسح";
      return;
    }
    clearTimeout(armed);
    try { Object.keys(localStorage).filter((k) => k.startsWith("kfupmer:")).forEach((k) => localStorage.removeItem(k)); } catch { /* storage unavailable */ }
    try { Object.keys(sessionStorage).filter((k) => k.startsWith("kfupmer:")).forEach((k) => sessionStorage.removeItem(k)); } catch { /* storage unavailable */ }
    location.replace(location.pathname + "#/");
    location.reload();
  };
}
