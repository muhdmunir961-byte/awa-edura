import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import TourDemo from "./TourDemo";

/* Guided tour: a lightweight spotlight + glass tooltip that walks a role through
   the main parts of the app on first login (and can be replayed from the menu). */

function rectOf(selectors) {
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return { rect: r, el };
  }
  return null;
}

export default function GuidedTour({ steps = [], step, onStep, onClose }) {
  const active = step >= 0 && step < steps.length;
  const current = active ? steps[step] : null;
  const tipRef = useRef(null);
  const [target, setTarget] = useState(null);
  const [layoutTick, setLayoutTick] = useState(0);

  const selectors = useMemo(() => {
    if (!current) return [];
    return Array.isArray(current.target) ? current.target : current.target ? [current.target] : [];
  }, [current]);

  const measure = useCallback(() => {
    if (!selectors.length) {
      setTarget(null);
      return;
    }
    const found = rectOf(selectors);
    setTarget(found ? found.rect : null);
  }, [selectors]);

  useLayoutEffect(() => {
    if (!active) return undefined;
    measure();
    const el = rectOf(selectors)?.el;
    el?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
    const id = setTimeout(measure, current?.path ? 650 : 350);
    const id2 = current?.path ? setTimeout(measure, 1100) : null;
    return () => {
      clearTimeout(id);
      if (id2) clearTimeout(id2);
    };
  }, [active, step, measure, selectors]);

  // Lock the page while the tour is open: only the card's buttons are usable.
  useEffect(() => {
    if (!active) return undefined;
    const prevOverflow = document.body.style.overflow;
    const prevTouch = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    const block = (e) => {
      if (e.cancelable) e.preventDefault();
    };
    const onKey = (e) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) {
        // let keyboard users operate buttons inside the card, block page scroll keys
        if (!e.target?.closest?.('[role="dialog"]')) block(e);
      }
    };
    window.addEventListener("wheel", block, { passive: false });
    window.addEventListener("touchmove", block, { passive: false });
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouch;
      window.removeEventListener("wheel", block);
      window.removeEventListener("touchmove", block);
      document.removeEventListener("keydown", onKey);
    };
  }, [active]);

  // Re-measure when the card content changes (demo panel grows) so it never
  // gets cropped off-screen, especially on mobile.
  useEffect(() => {
    if (!active) return undefined;
    const node = tipRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(() => setLayoutTick((n) => n + 1));
    ro.observe(node);
    return () => ro.disconnect();
  }, [active, step]);

  useEffect(() => {
    if (!active) return undefined;
    const onResize = () => measure();
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => tipRef.current?.querySelector("button[data-tour-next]")?.focus?.(), 60);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
      document.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [active, onClose, measure]);

  // Compute the card position on every render (also while hidden) from live
  // measurements, so it is clamped inside the viewport from the first frame.
  const total = steps.length;
  const isLast = step === total - 1;
  const pad = 8;
  const cardW = 380;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const margin = 12;
  const w = Math.min(cardW, vw - margin * 2);
  const cardH = Math.min(tipRef.current?.offsetHeight || 260, vh - margin * 2);
  let tipStyle = { left: Math.round((vw - w) / 2), top: Math.round((vh - cardH) / 2), width: w };
  if (target && current?.target) {
    const below = target.bottom + pad + 8;
    const above = target.top - pad - 8 - cardH;
    let top;
    if (below + cardH <= vh - margin) top = below;
    else if (above >= margin) top = above;
    else top = target.top > vh / 2 ? margin : Math.max(margin, vh - cardH - margin);
    let left = target.left + target.width / 2 - w / 2;
    left = Math.max(margin, Math.min(vw - w - margin, left));
    top = Math.max(margin, Math.min(vh - cardH - margin, top));
    tipStyle = { left: Math.round(left), top: Math.round(top), width: w };
  }
  // Card must always be fully on screen; use max-height instead of overflow.
  const cardMaxH = vh - margin * 2;

  if (!active) return null;

  return (
    <div className="fixed inset-0 z-[200]" aria-live="polite">
      {/* Dim layer blocks every click outside the tour card; only the card's buttons are interactive. */}
      <div className="absolute inset-0 bg-black/55" aria-hidden="true" />
      {target && (
        <div
          className="absolute rounded-2xl pointer-events-none transition-all duration-200"
          style={{
            left: target.left - pad,
            top: target.top - pad,
            width: target.width + pad * 2,
            height: target.height + pad * 2,
            boxShadow: "0 0 0 3px var(--accent), 0 0 0 9999px rgba(0,0,0,0.55)",
            background: "transparent",
          }}
          aria-hidden="true"
        />
      )}

      <div
        ref={tipRef}
        role="dialog"
        aria-modal="false"
        data-tour-root="1"
        aria-label={`Tur aplikasi, langkah ${step + 1} dari ${total}`}
        className="glass-card-strong fixed z-[201] p-4 space-y-3 anim-pop-in overflow-y-auto scroll-thin"
        style={{ ...tipStyle, maxHeight: cardMaxH, borderRadius: 22, boxShadow: "0 24px 70px rgba(0,0,0,0.45)" }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="t-100 font-bold uppercase tracking-[0.12em] text-[var(--text-faint)]">
            Langkah {step + 1} dari {total}
          </div>
          <button type="button" onClick={() => onClose?.()} aria-label="Tutup tur" className="w-8 h-8 -mt-1 -mr-1 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0">
            <span aria-hidden="true" className="t-300 leading-none">×</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <h2 className="t-500 font-extrabold tracking-tight">{current.title}</h2>
          <p className="t-300 text-[var(--text-muted)] leading-relaxed">{current.body}</p>
        </div>

        {current.demo && <TourDemo kind={current.demo} />}

        {/* Progress: dots for short tours, a slim bar for long role tours */}
        {total > 9 ? (
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border-soft)" }} aria-hidden="true">
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.round(((step + 1) / total) * 100)}%`, background: "var(--accent)" }} />
          </div>
        ) : (
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {steps.map((_, i) => (
              <span
                key={i}
                className="h-1 rounded-full transition-all"
                style={{
                  width: i === step ? 22 : 10,
                  background: i === step ? "var(--accent)" : i < step ? "var(--text-muted)" : "var(--border-soft)",
                }}
              />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button type="button" onClick={() => onClose?.()} className="t-200 font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer px-1 py-2">
            Lewati tutorial
          </button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button type="button" onClick={() => onStep?.(step - 1)} className="glass-tile px-3.5 py-2 rounded-full t-200 font-bold cursor-pointer">
                Kembali
              </button>
            )}
            <button
              type="button"
              data-tour-next
              onClick={() => (isLast ? onClose?.() : onStep?.(step + 1))}
              className="btn btn-primary btn-sm rounded-full px-4"
            >
              {isLast ? "Selesai" : "Lanjut"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
