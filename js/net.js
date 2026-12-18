// Best-effort link to the KFUPMer backend. Everything here is optional and fail-quiet: if the network or the backend
// is unreachable, every call swallows the error and the site keeps working exactly as before. No name, ID, email or
// phone is ever sent — only a score a visitor chooses to contribute, plus the ordinary technical data any website
// processes for security and quality (device kind, language, time zone, screen; the IP is read on the server side).
import { store } from "./state.js";

const BASE = "https://lsvzudrcmjxeerarfevw.supabase.co/rest/v1/rpc/";
const KEY = "sb_publishable_z_jlpq7Ox_UXZWcQ0xNE8w_qg19YKP6";
const HEAD = { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" };

// a random, non-identifying id for this browser, so a person's repeated visits group together
export function vid() {
  let v = store.get("vid", null);
  if (!v) {
    v = (crypto.randomUUID && crypto.randomUUID()) || ("xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    }));
    store.set("vid", v);
  }
  return v;
}
function sid() {
  try {
    let s = sessionStorage.getItem("kfupmer:sid");
    if (!s) { s = Math.random().toString(36).slice(2, 11); sessionStorage.setItem("kfupmer:sid", s); }
    return s;
  } catch { return ""; }
}
function env() {
  const n = navigator, w = window, ua = n.userAgent || "";
  const device = /iPad|Tablet|PlayBook|Silk/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "tablet"
    : /Mobi|Android|iPhone|iPod|Windows Phone/.test(ua) ? "mobile" : "desktop";
  let tz = "";
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* unavailable */ }
  return {
    vid: vid(), session: sid(), ua, device,
    platform: (n.userAgentData && n.userAgentData.platform) || n.platform || "",
    lang: n.language || "", tz,
    screen: w.screen ? `${w.screen.width}x${w.screen.height}` : "",
    dpr: String(w.devicePixelRatio || 1),
  };
}
async function rpc(fn, p, ms = 9000) {
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(BASE + fn, { method: "POST", headers: HEAD, body: JSON.stringify({ p }), signal: ctrl.signal, keepalive: true });
    const txt = await r.text();
    if (!r.ok) { const e = new Error("rpc " + r.status); e.status = r.status; e.body = txt; throw e; }
    return txt ? JSON.parse(txt) : null;
  } finally { clearTimeout(timer); }
}

let didVisit = false;
// one page view per load; never blocks or surfaces anything to the visitor
export function logVisit() {
  if (didVisit) return;
  didVisit = true;
  try { rpc("kf_log_visit", { ...env(), path: location.hash || "#/", ref: document.referrer || "" }).catch(() => {}); } catch { /* ignore */ }
}
// a score the visitor chose to contribute; returns the new row id, or throws so the UI can show a retry
export function submitScore(data) {
  return rpc("kf_submit", { ...env(), ...data });
}
