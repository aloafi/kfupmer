// The usage & data policy, shown once on first visit and readable any time from the footer. It explains, in plain
// Arabic, what the site is, how the forecast is built, what stays on the device, what the visitor may choose to
// contribute, and the ordinary technical data the site processes for security and quality. Honest by design.
import { store } from "./state.js";
import { $, ICON, REDUCED } from "./ui.js";

export const POLICY_V = 1;
export const policyAccepted = () => store.get("policy_v", 0) >= POLICY_V;

// section title + its paragraphs (and optional bullet list)
const DOC = [
  ["ما هذا الموقع؟", [
    "KFUPMer موقع مستقل وغير رسمي، من إعداد طلاب، ولا يمثّل جامعة الملك فهد للبترول والمعادن ولا أي جهة رسمية. هدفه مساعدتك على تقدير فرصتك في القبول بالمسار الأساسي، وترتيب رغباتك بشكل مدروس.",
    "كل الأرقام في الموقع تقديرية واجتهادية، وليست وعداً بالقبول. القرار الرسمي يرجع للجامعة وأنظمتها المعتمدة وحدها.",
  ]],
  ["كيف نحسب التوقعات؟", [
    "نعتمد على بيانات غير رسمية جمعناها من استبيانات الطلاب في السنوات السابقة، نحلّلها إحصائياً لتقدير أقل موزونة مقبولة في كل تخصص.",
    "ثم نشغّل محاكاة مونت كارلو (حوالي 40,000 سيناريو) لتقدير الحد المتوقع لكل تخصص ونطاقه، واحتمال قبولك بناءً على موزونتك وترتيب رغباتك. كل ما زادت البيانات وتحسّنت، صارت التوقعات أدق — وهنا تأتي أهمية مساهمتك بموزونتك.",
  ]],
  ["بياناتك تبقى على جهازك", [
    "موزونتك وترتيب رغباتك تُحفظ في متصفح جهازك فقط (التخزين المحلي)، ولا تُرسل لأي جهة ما لم تختر مشاركتها بنفسك. تقدر تمسحها في أي وقت من صفحة «كيف حسبنا» ← «بياناتك».",
  ]],
  ["مشاركة موزونتك (اختيارية)", [
    "إذا اخترت المساهمة بموزونتك، تُرسل بشكل مجهول — بدون اسمك أو هويتك أو رقمك أو بريدك — إلى قاعدة بيانات آمنة، وتُستخدم فقط لهذه الأغراض:",
    null,
    [
      "حساب متوسطات الدرجات لكل تخصص.",
      "تحسين جودة التوقعات ودقّة النماذج.",
      "فهم توزّع درجات المتقدمين هذه السنة.",
    ],
    "المشاركة اختيارية بالكامل، والموقع يشتغل كامل بدونها.",
  ]],
  ["البيانات التقنية والأمان", [
    "مثل أي موقع على الإنترنت، نعالج بيانات تقنية عند زيارتك — مثل نوع الجهاز والمتصفح، ولغة الجهاز، والمنطقة الزمنية، ومقاس الشاشة، والموقع التقريبي المستنتج من عنوان الإنترنت (IP). نستخدمها للأمان، ولمنع التلاعب والمساهمات المزيفة أو المكررة التي قد تُفسد المتوسطات، ولتحسين أداء الموقع وجودته.",
    "لا نستخدم هذه البيانات للإعلانات، ولا نبيعها أو نشاركها مع أطراف تجارية.",
  ]],
  ["ما الذي لا نجمعه", [
    "لا نطلب منك اسمك، ولا هويتك الوطنية، ولا رقم جوالك، ولا بريدك الإلكتروني. ولا نربط مساهمتك بهويتك الشخصية.",
  ]],
  ["من يطّلع على البيانات ومدة الحفظ", [
    "يطّلع على البيانات فريق تشغيل الموقع فقط، ولأغراض التشغيل والجودة والأمان المذكورة أعلاه. تُحفظ البيانات للمدة اللازمة للتحليل وتحسين النماذج، ثم يُستغنى عنها عند انتفاء الحاجة.",
  ]],
  ["موافقتك", [
    "باستخدامك الموقع ومتابعتك بعد قراءة هذه الصفحة، فأنت موافق على هذه السياسة. إذا ما كنت موافقاً، تقدر تغادر الموقع، وتقدر تمسح بياناتك المحلية في أي وقت.",
    "قد نحدّث هذه السياسة، وأي تحديث مهم راح يظهر لك عند زيارتك القادمة.",
  ]],
];

export function policyHTML(inModal) {
  const body = DOC.map(([h, parts]) => {
    const inner = parts.map((p) => {
      if (p === null) return "";
      if (Array.isArray(p)) return `<ul class="pol-ul">${p.map((li) => `<li>${li}</li>`).join("")}</ul>`;
      return `<p>${p}</p>`;
    }).join("");
    return `<section class="pol-s"><h3>${h}</h3>${inner}</section>`;
  }).join("");
  return `<div class="pol-doc">
    <div class="pol-top">${ICON.lock}<div><b>سياسة الاستخدام والخصوصية</b><span>اقرأها قبل ما تكمل — مهمة وتوضّح آلية الموقع</span></div></div>
    ${body}
    <p class="pol-foot">آخر تحديث: ديسمبر 2026 · موقع غير رسمي لأغراض إرشادية.</p>
  </div>`;
}

// the first-visit gate (and the "read again" view). Returns nothing; wires itself up.
export function showPolicy(force) {
  if (!force && policyAccepted()) return;
  if (document.querySelector(".pol-modal")) return;
  const scrollLock = document.documentElement.style.overflow;
  document.documentElement.style.overflow = "hidden";
  const m = document.createElement("div");
  m.className = "pol-modal";
  m.innerHTML = `<div class="pol-card" role="dialog" aria-modal="true" aria-label="سياسة الاستخدام والخصوصية">
      <div class="pol-scroll">${policyHTML(true)}</div>
      <div class="pol-acts">
        <span class="pol-note">${force ? "" : "نحفظ موافقتك على هذا الجهاز عشان ما نسألك كل مرة."}</span>
        <button type="button" class="btn" id="polOk">${force ? "تمام" : "أوافق وأتابع"}</button>
      </div>
    </div>`;
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add("on"));
  const close = () => {
    document.documentElement.style.overflow = scrollLock;
    if (!force) store.set("policy_v", POLICY_V);
    m.classList.remove("on");
    document.removeEventListener("keydown", onKey);
    setTimeout(() => m.remove(), REDUCED ? 0 : 280);
  };
  const onKey = (e) => { if (e.key === "Escape" && force) close(); };
  document.addEventListener("keydown", onKey);
  // on first visit the choice is to accept (button) — tapping the backdrop doesn't dismiss the gate; when re-reading, it does
  if (force) m.addEventListener("click", (e) => { if (e.target === m) close(); });
  $("#polOk", m).onclick = close;
  setTimeout(() => $("#polOk", m)?.focus(), 320);
}
