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

/* ------------------------------------------------------------------ tabs: a glass bubble you can press and drag
   Press anywhere on the bar and the lens blooms; slide your finger and it follows, stretching with your speed and
   lighting up the tab beneath it; let go and it snaps to the nearest tab with a little jelly wobble and opens it.
   A plain tap still works as before. */
function dragLens(tabs) {
  const pill = tabs.querySelector(".pill");
  if (!pill || !window.PointerEvent) return;
  const links = () => [...tabs.querySelectorAll("a[data-t]")];
  const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* no haptics */ } };
  let st = null, suppress = false;
  const centreOf = (a) => a.offsetLeft + a.offsetWidth / 2;
  const nearest = (cx) => links().reduce((best, a) => (Math.abs(centreOf(a) - cx) < Math.abs(centreOf(best) - cx) ? a : best));
  const paint = (x, sx, sy) => { pill.style.transform = `translateX(${x.toFixed(1)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`; };
  const hover = (a) => { links().forEach((l) => l.classList.toggle("hov", l === a)); };

  tabs.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || st) return;
    const on = tabs.querySelector("a.on") || links()[0];
    pill.getAnimations().forEach((an) => an.cancel());
    const r = tabs.getBoundingClientRect(), w = on.offsetWidth;
    st = { id: e.pointerId, sx: e.clientX, sy: e.clientY, left: r.left, max: tabs.clientWidth - w, w,
      x: on.offsetLeft, lastX: e.clientX, lastT: performance.now(), v: 0, dragging: false, over: on, raf: 0 };
    tabs.classList.add("press");
    if (!REDUCED) pill.animate([{ transform: `translateX(${st.x}px) scale(1)` }, { transform: `translateX(${st.x}px) scale(1.34)` }], { duration: 260, easing: "cubic-bezier(.3,1.5,.5,1)", fill: "forwards" });
  });
  const move = (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.sx;
    if (!st.dragging) {
      if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(e.clientY - st.sy)) return;
      st.dragging = true;
      try { tabs.setPointerCapture(st.id); } catch { /* fine */ }
      tabs.classList.add("dragging");
      pill.getAnimations().forEach((an) => an.cancel()); // the bloom hands over to the finger
      buzz(8);
    }
    e.preventDefault();
    const now = performance.now(), dt = Math.max(1, now - st.lastT);
    st.v = st.v * 0.6 + ((e.clientX - st.lastX) / dt) * 0.4;
    st.lastX = e.clientX; st.lastT = now;
    // the bubble's centre follows the finger, with a soft rubber band past the ends
    let x = e.clientX - st.left - st.w / 2;
    if (x < 0) x *= 0.3; else if (x > st.max) x = st.max + (x - st.max) * 0.3;
    st.x = x;
    const stretch = Math.min(Math.abs(st.v) * 0.22, 0.32);
    paint(x, 1.38 + stretch, 1.38 - stretch * 0.55);
    const a = nearest(x + st.w / 2);
    if (a !== st.over) { st.over = a; hover(a); buzz(4); }
  };
  const end = (e) => {
    if (!st || e.pointerId !== st.id) return;
    const s = st;
    st = null;
    tabs.classList.remove("press", "dragging");
    try { tabs.releasePointerCapture(s.id); } catch { /* fine */ }
    hover(null);
    if (!s.dragging) {
      // a tap: the bloom relaxes (the router then glides the bubble if another tab was tapped)
      pill.getAnimations().forEach((an) => an.cancel());
      if (!REDUCED) pill.animate([{ transform: `translateX(${s.x}px) scale(1.34)` }, { transform: `translateX(${s.x}px) scale(1)` }], { duration: 380, easing: "cubic-bezier(.3,1.4,.5,1)" });
      return;
    }
    pill.getAnimations().forEach((an) => an.cancel());
    suppress = true; // the click that follows a drag must not open the tab under the finger a second time
    setTimeout(() => { suppress = false; }, 400);
    const a = e.type === "pointercancel" ? tabs.querySelector("a.on") : nearest(s.x + s.w / 2);
    const tx = a.offsetLeft, tw = a.offsetWidth;
    buzz(10);
    // settle into place with a jelly wobble
    const from = `translateX(${s.x.toFixed(1)}px) scale(1.38, 1.38)`;
    pill.style.width = tw + "px";
    pill.style.transform = `translateX(${tx}px)`;
    if (!REDUCED) pill.animate([
      { transform: from },
      { transform: `translateX(${tx}px) scale(1.12, .92)`, offset: 0.5 },
      { transform: `translateX(${tx}px) scale(.96, 1.05)`, offset: 0.72 },
      { transform: `translateX(${tx}px) scale(1, 1)` },
    ], { duration: 600, easing: "cubic-bezier(.3,1.2,.4,1)" });
    pill._at = { x: tx, w: tw }; // the router starts its own glide from here, so it doesn't jump back
    const href = a.getAttribute("href"), here = location.hash || "#/";
    if (here !== href) location.hash = href;
    else pill._at = null;
  };
  tabs.addEventListener("pointermove", move, { passive: false });
  tabs.addEventListener("pointerup", end);
  tabs.addEventListener("pointercancel", end);
  tabs.addEventListener("click", (e) => { if (suppress) { e.preventDefault(); e.stopImmediatePropagation(); suppress = false; } }, true);
}

/* ------------------------------------------------------------------ tabs: tap the tab you are on to glide back to the top */
export function tabsFx(tabs) {
  if (!tabs) return;
  try { dragLens(tabs); } catch { /* the bar still works by tapping */ }
  tabs.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-t]");
    if (!a || !a.classList.contains("on")) return;
    const here = location.hash || "#/"; // a shared list (#/list?c=…) still goes to your own list
    if (here !== a.getAttribute("href") || window.scrollY < 8) return;
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: REDUCED ? "auto" : "smooth" });
  });
}
