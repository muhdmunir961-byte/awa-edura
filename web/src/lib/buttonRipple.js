/* Global pointer ripple for .btn elements — one listener for the whole app.
   Spawns a <span class="btn-ripple"> at the click point (pure CSS animates it).
   Skipped when the user prefers reduced motion or the button is disabled. */
const REDUCED =
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function spawn(button, x, y) {
  if (REDUCED) return;
  const rect = button.getBoundingClientRect();
  const span = document.createElement("span");
  span.className = "btn-ripple";
  span.setAttribute("aria-hidden", "true");
  span.style.left = `${x - rect.left}px`;
  span.style.top = `${y - rect.top}px`;
  button.appendChild(span);
  span.addEventListener("animationend", () => span.remove(), { once: true });
  // safety net when animations are throttled in a background tab
  setTimeout(() => span.remove(), 900);
}

export function installButtonRipple() {
  if (typeof document === "undefined" || REDUCED) return () => {};
  const onPointerDown = (event) => {
    // composedPath survives shadow DOM and text nodes inside the button
    const path = typeof event.composedPath === "function" ? event.composedPath() : [];
    let target = path.find((n) => n instanceof Element && n.classList?.contains("btn")) || null;
    if (!target && event.target instanceof Element) target = event.target.closest(".btn");
    if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;
    if (event.button !== undefined && event.button !== 0) return; // left click / touch only
    const rect = target.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    spawn(target, x, y);
  };
  const onMouseDown = (event) => {
    if (event.button !== 0) return;
    const target = event.target instanceof Element ? event.target.closest(".btn") : null;
    if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return;
    if (target.querySelector(":scope > .btn-ripple")) return;
    const rect = target.getBoundingClientRect();
    spawn(target, event.clientX || rect.left + rect.width / 2, event.clientY || rect.top + rect.height / 2);
  };
  document.addEventListener("pointerdown", onPointerDown, { passive: true, capture: true });
  document.addEventListener("mousedown", onMouseDown, { passive: true, capture: true });
  return () => {
    document.removeEventListener("pointerdown", onPointerDown, true);
    document.removeEventListener("mousedown", onMouseDown, true);
  };
}
