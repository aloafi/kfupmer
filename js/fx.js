// Finishing touches that only change how things move: a thumb that glides inside two-way switches, a top bar that
// lifts once the page scrolls with a thin reading line under it, and app-like tab behaviour (tap the active tab to go
// back to the top). Each one is optional: if anything here fails, the page keeps working exactly as before.
import { REDUCED } from "./ui.js";

/* ------------------------------------------------------------------ switches (.seg): the active option is a gliding thumb */
const sized = typeof ResizeObserver === "function" ? new ResizeObserver((es) => es.forEach((e) => place(e.target, false))) : null;
function place(seg, animate) {
  const th = seg.querySelector(":scope > .seg-th"), on = seg.querySelector(":scope > button.on");
  if (!th) return;
  // hidden or nothing chosen: fall back to the plain look until it can be measured
  if (!on || !on.offsetWidth) { if (seg.classList.contains("th-ready")) seg.classList.remove("th-ready"); return; }
  const jump = !animate || REDUCED || !seg.classList.contains("th-ready");
  if (jump) th.style.transition = "none";
  th.style.width = on.offsetWidth + "px";
  th.style.transform = `translateX(${on.offsetLeft}px)`;
  if (jump) { void th.offsetWidth; th.style.transition = ""; }
  if (!seg.classList.contains("th-ready")) seg.classList.add("th-ready");
}
function enhance(seg) {
  if (seg.dataset.th) return;
  seg.dataset.th = "1";
  const ensure = () => {
    let th = seg.querySelector(":scope > .seg-th");
    if (!th) { th = document.createElement("i"); th.className = "seg-th"; th.setAttribute("aria-hidden", "true"); seg.prepend(th); }
    return th;
  };
  ensure();
  // react to the options changing (their class, or new ones), never to the switch's own class, which place() sets
  new MutationObserver((ms) => {
    if (!ms.some((m) => m.type === "childList" || m.target !== seg)) return;
    ensure();
    place(seg, true);
  }).observe(seg, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  sized?.observe(seg);
  requestAnimationFrame(() => place(seg, false));
}
let watching = false;
export function enhanceSegs(root) {
  try {
    root.querySelectorAll(".seg").forEach(enhance);
    if (!watching) {
      watching = true;
      // switches drawn later on the same page get the thumb too
      new MutationObserver((ms) => {
        for (const m of ms) for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches?.(".seg")) enhance(n);
          n.querySelectorAll?.(".seg").forEach(enhance);
        }
      }).observe(root, { childList: true, subtree: true });
    }
  } catch { /* the plain switches stay as they are */ }
}

/* ------------------------------------------------------------------ top bar: lifts when the page scrolls, with a reading line */
export function topFx(bar) {
  if (!bar) return () => {};
  const line = document.createElement("i");
  line.className = "top-prog";
  line.setAttribute("aria-hidden", "true");
  bar.appendChild(line);
  let raf = 0, lifted = null;
  const upd = () => {
    raf = 0;
    const y = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
    const l = y > 6;
    if (l !== lifted) { lifted = l; bar.classList.toggle("lifted", l); }
    const p = h > 240 ? Math.min(1, Math.max(0, y / h)) : 0;
    line.style.transform = `scaleX(${p.toFixed(4)})`;
    line.style.opacity = p > 0.01 ? "1" : "0";
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(upd); };
  // sticky headers inside pages sit right under the bar
  const tall = () => document.documentElement.style.setProperty("--top-h", Math.round(bar.getBoundingClientRect().height) + "px");
  tall();
  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", () => { ask(); tall(); }, { passive: true });
  upd();
  return () => { ask(); setTimeout(ask, 400); };
}

/* ------------------------------------------------------------------ tabs: tap the tab you are on to glide back to the top */
export function tabsFx(tabs) {
  if (!tabs) return;
  tabs.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-t]");
    if (!a || !a.classList.contains("on")) return;
    const here = location.hash || "#/"; // a shared list (#/list?c=…) still goes to your own list
    if (here !== a.getAttribute("href") || window.scrollY < 8) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  });
}
