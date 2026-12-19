import React, { useEffect, useId, useRef } from "react";

/* Accessible modal: role=dialog, aria-modal, labelled title, focus moved into
   the dialog on open, focus trapped, Escape closes, body scroll locked, and
   focus restored to the trigger on close. */

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export default function Dialog({ open, onClose, title, description, children, width = 460, footer, className = "", sheet = false }) {
  const panelRef = useRef(null);
  const previouslyFocused = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return undefined;
    previouslyFocused.current = document.activeElement;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    body.style.overflow = "hidden";

    const focusFirst = () => {
      const node = panelRef.current?.querySelector("[data-autofocus]") || panelRef.current?.querySelector(FOCUSABLE);
      node?.focus?.();
    };
    const raf = requestAnimationFrame(focusFirst);

    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (e.key !== "Tab") return;
      const nodes = Array.from(panelRef.current?.querySelectorAll(FOCUSABLE) || []).filter(
        (n) => n.offsetParent !== null || n === document.activeElement
      );
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    // Keep the focused field visible when the mobile keyboard opens.
    const onFocusIn = (e) => {
      const panel = panelRef.current;
      if (!panel || !panel.contains(e.target)) return;
      const tag = e.target.tagName;
      if (!["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      setTimeout(() => {
        try {
          e.target.scrollIntoView({ block: "center", behavior: "smooth" });
        } catch {}
      }, 320);
    };
    document.addEventListener("focusin", onFocusIn);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocusIn);
      body.style.overflow = prevOverflow;
      previouslyFocused.current?.focus?.();
    };
    // Only depends on `open` — re-running on every keystroke would refocus the
    // trigger outside the dialog and close the mobile keyboard after 1 letter.
  }, [open]);

  if (!open) return null;

  return (
    <div className={`fixed inset-0 z-[100] flex justify-center ${sheet ? "items-end p-0 sm:items-center sm:p-4" : "items-center p-4"}`} style={{ background: "var(--scrim)" }}>
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={`glass-card-strong relative w-full p-5 sm:p-6 space-y-4 ${className}`}
        style={{
          maxWidth: width,
          maxHeight: sheet ? "min(92dvh, 860px)" : "min(90dvh, 760px)",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          overscrollBehavior: "contain",
          touchAction: "pan-y",
          ...(sheet ? { alignSelf: "flex-end", borderRadius: "24px 24px 0 0", paddingBottom: "calc(20px + env(safe-area-inset-bottom))" } : {}),
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id={titleId} className="t-600 font-extrabold">
              {title}
            </h2>
            {description && (
              <p id={descId} className="t-300 text-[var(--text-muted)] mt-1">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="shrink-0 w-9 h-9 rounded-full glass-tile grid place-items-center cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        {children}
        {footer}
      </div>
    </div>
  );
}
