// An opt-in card on the home page: a visitor may contribute their weighted score (anonymously) to improve the
// averages and the forecast. Collapsed by default so it never gets in the way; sends only what the person types.
import { S, store } from "./state.js";
import { $, $$, esc, ICON, STAR, toast, REDUCED } from "./ui.js";
import { submitScore } from "./net.js";
import { showPolicy } from "./policy.js";

const PLUS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const f2 = (v) => (v == null ? "" : (Math.round(v * 100) / 100).toFixed(2));

export function contributeCard() {
  const done = store.get("contributed", false);
  return `<section class="card reveal contrib" id="contrib" data-state="${done ? "done" : "idle"}">
    <div class="head">${STAR}<h3 class="cx-h">ساهم في تحسين التوقعات</h3></div>
    <div class="cx-idle">
      <p class="cx-lead">${done ? "شكراً، سبق وساهمت ⭐ تقدر تضيف موزونة ثانية لو حاب." : "شارك موزونتك عشان نحسّن المتوسطات والتوقعات لكل الطلاب. تُرسل <b>بدون اسمك</b> ولأغراض التحليل فقط."}</p>
      <button type="button" class="btn ghost" id="cxOpen">${PLUS}<span>${done ? "أضف موزونة" : "شارك موزونتك"}</span></button>
    </div>
    <form class="cx-form" id="cxForm" hidden novalidate>
      <label class="cx-field">
        <span>موزونتك <i>(من 100)</i></span>
        <input id="cxScore" type="text" inputmode="decimal" autocomplete="off" placeholder="مثال: 86.75" value="${f2(S.score)}">
      </label>
      <label class="cx-field">
        <span>التخصص اللي تبيه <i>(اختياري)</i></span>
        <select id="cxMajor">
          <option value="">— لا شيء —</option>
          ${S.D.majors.map((m) => `<option value="${esc(m.code)}">${esc(m.name)}</option>`).join("")}
        </select>
      </label>
      <label class="cx-field">
        <span>ملاحظة <i>(اختياري)</i></span>
        <input id="cxNote" type="text" maxlength="140" autocomplete="off" placeholder="أي شي حاب تضيفه">
      </label>
      <p class="cx-priv">${ICON.lock}<span>بدون اسم أو هوية.</span> <a href="#" id="cxPol">سياسة الاستخدام</a></p>
      <div class="cx-acts">
        <button type="submit" class="btn" id="cxSend"><span>أرسل مساهمتي</span></button>
        <button type="button" class="btn ghost" id="cxCancel">إلغاء</button>
      </div>
      <p class="cx-msg" id="cxMsg" hidden></p>
    </form>
    <div class="cx-thanks" id="cxThanks" hidden>
      ${CHECK}<p><b>شكراً!</b> انضافت موزونتك، وبتساعد في تحسين التوقعات لغيرك.</p>
    </div>
  </section>`;
}

export function wireContribute(root) {
  const card = $("#contrib", root);
  if (!card || card.dataset.wired) return;
  card.dataset.wired = "1";
  const idle = $(".cx-idle", card), form = $("#cxForm", card), thanks = $("#cxThanks", card);
  const open = () => { idle.hidden = true; form.hidden = false; setTimeout(() => $("#cxScore", card)?.focus(), REDUCED ? 0 : 120); };
  const reset = () => { form.hidden = true; thanks.hidden = true; idle.hidden = false; };
  $("#cxOpen", card).onclick = open;
  $("#cxCancel", card).onclick = reset;
  $("#cxPol", card).onclick = (e) => { e.preventDefault(); showPolicy(true); };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const msg = $("#cxMsg", card), send = $("#cxSend", card);
    const raw = ($("#cxScore", card).value || "").trim().replace("٫", ".").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
    const score = parseFloat(raw);
    if (isNaN(score) || score < 50 || score > 100) {
      msg.hidden = false; msg.className = "cx-msg bad"; msg.textContent = "اكتب موزونة صحيحة بين 50 و 100.";
      $("#cxScore", card).focus();
      return;
    }
    const top = $("#cxMajor", card).value || null;
    const note = ($("#cxNote", card).value || "").trim().slice(0, 140) || null;
    const inp = S.inputs || {};
    const payload = {
      score, method: inp.mode || "w", top_major: top, note, cohort: "2027", track: S.role || "student",
      qudrat: inp.q ?? null, tahsili: inp.sci ?? null, skills: inp.sk ?? null,
      majors: S.list && S.list.length ? S.list : null,
    };
    send.disabled = true; msg.hidden = false; msg.className = "cx-msg"; msg.textContent = "نرسل…";
    try {
      await submitScore(payload);
      store.set("contributed", true);
      form.hidden = true; thanks.hidden = false;
      card.dataset.state = "done";
      toast("شكراً لمساهمتك ⭐");
    } catch {
      send.disabled = false;
      msg.className = "cx-msg bad";
      msg.textContent = "ما وصلت المساهمة، تأكد من الاتصال وجرّب مرة ثانية.";
    }
  };
}
