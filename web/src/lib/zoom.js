/* Zoom lock: the app opens with pinch-zoom disabled so layouts stay predictable.
   Owner can unlock it in Pengaturan → Sekolah (stored per device). */

const KEY = "edura_allow_zoom";

export function isZoomAllowed() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function applyZoomPref() {
  try {
    const meta = document.querySelector('meta[name="viewport"]');
    if (!meta) return;
    const base = "width=device-width, initial-scale=1.0, viewport-fit=cover";
    meta.setAttribute("content", isZoomAllowed() ? `${base}, maximum-scale=5.0, user-scalable=yes` : `${base}, maximum-scale=1.0, user-scalable=no`);
  } catch {}
}

export function setZoomAllowed(allowed) {
  try {
    localStorage.setItem(KEY, allowed ? "1" : "0");
  } catch {}
  applyZoomPref();
}

export function installZoomLock() {
  applyZoomPref();
  const block = (e) => {
    if (isZoomAllowed()) return;
    if (e.cancelable) e.preventDefault();
  };
  window.addEventListener("wheel", (e) => {
    if (e.ctrlKey) block(e);
  }, { passive: false });
  window.addEventListener("gesturestart", block, { passive: false });
  window.addEventListener("gesturechange", block, { passive: false });
  window.addEventListener("gestureend", block, { passive: false });
  // double-tap zoom
  let lastTouch = 0;
  window.addEventListener("touchend", (e) => {
    if (isZoomAllowed()) return;
    const now = Date.now();
    if (now - lastTouch <= 300 && e.cancelable) e.preventDefault();
    lastTouch = now;
  }, { passive: false });
}
