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

/* ------------------------------------------------------------------ tabs: a living glass bubble
   The lens is driven by a small spring simulation rather than fixed animations, so it always answers the hand:
   it swells when touched, trails the finger with a soft lag, leans and stretches with the speed of the swipe, follows
   the finger a little up and down, and carries a highlight where the finger is. On release a flick carries it on to the
   next tab and it settles there by itself, with a natural overshoot. A plain tap works the same way. */
function dragLens(tabs) {
  const pill = tabs.querySelector(".pill");
  if (!pill || !window.PointerEvent) return;
  const links = () => [...tabs.querySelectorAll("a[data-t]")];
  const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* no haptics */ } };
  const centre = (a) => a.offsetLeft + a.offsetWidth / 2;
  const nearest = (cx) => links().reduce((b, a) => (Math.abs(centre(a) - cx) < Math.abs(centre(b) - cx) ? a : b));
  const hover = (a) => links().forEach((l) => l.classList.toggle("hov", l === a));
  // physics state: position, scale and vertical drift, each a damped spring towards its target
  const P = { x: 0, vx: 0, tx: 0, s: 1, vs: 0, ts: 1, y: 0, vy: 0, ty: 0, w: 0, raf: 0, last: 0, live: false };
  let down = null, suppress = false, over = null;

  const sync = () => {
    const on = tabs.querySelector("a.on") || links()[0];
    P.x = P.tx = on.offsetLeft; P.w = on.offsetWidth; P.vx = P.vs = P.vy = 0; P.s = P.ts = 1; P.y = P.ty = 0;
  };
  const draw = () => {
    const sp = Math.min(Math.abs(P.vx) / 2600, 0.3); // speed → stretch along the motion, squash across it
    const sx = P.s * (1 + sp), sy = P.s * (1 - sp * 0.55);
    const lean = Math.max(-7, Math.min(7, -P.vx / 260)); // the top leans back a touch, like a drop of liquid
    pill.style.width = P.w + "px";
    pill.style.transform = `translate(${P.x.toFixed(2)}px, ${P.y.toFixed(2)}px) skewX(${lean.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    pill.style.setProperty("--clear", Math.min(1, Math.abs(P.vx) / 900 + (P.s - 1) * 1.6).toFixed(3));
  };
  const step = (t) => {
    const dt = Math.min(0.032, (t - (P.last || t)) / 1000) || 0.016;
    P.last = t;
    const held = !!(down && down.drag);
    // position: a little softer while held (the lens trails the finger), firmer when settling onto a tab
    const kx = held ? 520 : 300, cx = held ? 34 : 22;
    P.vx += ((P.tx - P.x) * kx - P.vx * cx) * dt; P.x += P.vx * dt;
    P.vs += ((P.ts - P.s) * 460 - P.vs * 20) * dt; P.s += P.vs * dt;
    P.vy += ((P.ty - P.y) * 380 - P.vy * 26) * dt; P.y += P.vy * dt;
    draw();
    if (held) { const a = nearest(P.x + P.w / 2); if (a !== over) { over = a; hover(a); buzz(4); } }
    const settled = !down && Math.abs(P.tx - P.x) < 0.25 && Math.abs(P.vx) < 4 && Math.abs(P.ts - P.s) < 0.002 && Math.abs(P.vs) < 0.02 && Math.abs(P.y) < 0.2;
    if (settled) {
      P.x = P.tx; P.s = 1; P.y = 0; P.vx = 0;
      pill.style.transform = `translateX(${P.tx}px)`;
      pill.style.removeProperty("--clear");
      P.live = false; P.raf = 0; P.last = 0; pill._owned = false;
      tabs.classList.remove("live");
      return;
    }
    P.raf = requestAnimationFrame(step);
  };
  const run = () => {
    pill._owned = true; // the router leaves the lens alone while the physics has it
    tabs.classList.add("live");
    if (!P.live) { P.live = true; P.last = 0; pill.getAnimations().forEach((an) => an.cancel()); P.raf = requestAnimationFrame(step); }
  };
  // where the finger is inside the lens: a highlight follows it
  const light = (cx, cy) => {
    const r = pill.getBoundingClientRect();
    pill.style.setProperty("--lx", Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100)).toFixed(1) + "%");
    pill.style.setProperty("--ly", Math.max(0, Math.min(100, ((cy - r.top) / r.height) * 100)).toFixed(1) + "%");
  };

  tabs.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || down) return;
    if (!P.live) sync();
    const r = tabs.getBoundingClientRect();
    down = { id: e.pointerId, sx: e.clientX, sy: e.clientY, left: r.left, top: r.top, h: r.height, drag: false, samples: [[e.clientX, performance.now()]] };
    over = null;
    tabs.classList.add("press");
    light(e.clientX, e.clientY);
    if (REDUCED) return;
    P.ts = 1.34; P.vs += 1.2; // a soft bloom, with a little kick
    run();
  });
  tabs.addEventListener("pointermove", (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.sx;
    if (!down.drag) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - down.sy)) return;
      down.drag = true;
      try { tabs.setPointerCapture(down.id); } catch { /* fine */ }
      tabs.classList.add("dragging");
      buzz(8);
    }
    e.preventDefault();
    const now = performance.now();
    down.samples.push([e.clientX, now]);
    while (down.samples.length > 2 && now - down.samples[0][1] > 90) down.samples.shift();
    const max = tabs.clientWidth - P.w;
    let tx = e.clientX - down.left - P.w / 2;
    if (tx < 0) tx *= 0.28; else if (tx > max) tx = max + (tx - max) * 0.28; // rubber band at the ends
    P.tx = tx;
    P.ts = 1.38;
    P.ty = Math.max(-7, Math.min(5, (e.clientY - (down.top + down.h / 2)) * 0.18)); // follows the hand up and down a little
    light(e.clientX, e.clientY);
    if (REDUCED) { P.x = P.tx; P.s = 1; draw(); const a = nearest(P.x + P.w / 2); if (a !== over) { over = a; hover(a); } }
    else run();
  }, { passive: false });
  const end = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const d = down;
    down = null;
    tabs.classList.remove("press", "dragging");
    try { tabs.releasePointerCapture(d.id); } catch { /* fine */ }
    hover(null); over = null;
    let target;
    if (e.type === "pointercancel") target = tabs.querySelector("a.on");
    else if (d.drag) {
      // a flick carries on: project where the finger was heading
      const [a0, b0] = [d.samples[0], d.samples[d.samples.length - 1]];
      const v = b0[1] > a0[1] ? ((b0[0] - a0[0]) / (b0[1] - a0[1])) * 1000 : 0; // px/s
      target = nearest(P.x + P.w / 2 + Math.max(-58, Math.min(58, v * 0.06))); // a gentle carry: at most one tab further
      P.vx += v * 0.25;
      suppress = true;
      setTimeout(() => { suppress = false; }, 400);
    } else target = nearest(d.sx - d.left); // a tap: the lens travels to the tapped tab
    P.tx = target.offsetLeft; P.w = target.offsetWidth; P.ts = 1; P.ty = 0;
    buzz(d.drag ? 10 : 0);
    if (REDUCED) { P.x = P.tx; P.s = 1; P.y = 0; pill.style.transform = `translateX(${P.tx}px)`; pill._owned = false; }
    else run();
    if (d.drag) {
      const href = target.getAttribute("href"), here = location.hash || "#/";
      if (here !== href) location.hash = href;
    }
  };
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
