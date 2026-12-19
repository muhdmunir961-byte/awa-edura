/* Soft auto-update: when a new build is deployed the service worker activates
   a new cache version. The page then asks the user (or refreshes by itself
   when idle) instead of staying on an old bundle for days. */
const CHECK_MS = 5 * 60 * 1000; // check every 5 minutes
const IDLE_MS = 45 * 1000; // refresh when the tab has been untouched this long

function isBusy() {
  const el = document.activeElement;
  if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return true;
  if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return true;
  return false;
}

function softReload() {
  // keep the current route; a plain reload is the safest way to swap the bundle
  window.location.reload();
}

/** Registers the SW, listens for a new version and refreshes softly. Returns a
 *  cleanup function (for tests/HMR). */
export function installAutoUpdate({ onUpdateReady } = {}) {
  if (typeof window === "undefined") return () => {};
  const timers = [];
  let refreshing = false;

  const promptOrReload = (manual) => {
    if (refreshing) return;
    refreshing = true;
    try {
      onUpdateReady?.();
    } catch {}
    if (manual) {
      softReload();
      return;
    }
    const attempt = () => {
      if (isBusy()) {
        // wait until the user finishes typing / closes the dialog
        timers.push(setTimeout(attempt, 5000));
        return;
      }
      softReload();
    };
    timers.push(setTimeout(attempt, IDLE_MS));
  };

  // 1) Service worker updates
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (event) => {
      if (event.data?.type === "EDURA_UPDATE_READY") promptOrReload(false);
    });
    navigator.serviceWorker.ready.then((reg) => {
      const check = () => reg.update().catch(() => {});
      const timer = setInterval(check, CHECK_MS);
      timers.push(timer);
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") check();
      });
    });
  }

  // 2) Build id check (works even without a service worker): the server writes
  //    /version.json on every deploy; when it differs, refresh softly.
  const current = window.__EDURA_BUILD__ || "";
  const checkVersion = async () => {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.build && current && data.build !== current) promptOrReload(false);
    } catch {
      /* offline — try again next tick */
    }
  };
  if (current) {
    timers.push(setInterval(checkVersion, CHECK_MS));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") checkVersion();
    });
  }

  // 3) Manual escape hatch: callable from the console or a button.
  window.__eduraForceUpdate = () => {
    refreshing = false;
    promptOrReload(true);
  };

  return () => {
    for (const t of timers) clearTimeout(t), clearInterval(t);
  };
}
