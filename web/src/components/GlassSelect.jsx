import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Icon from "./Icon";

/* Custom dropdown (replaces native <select>). Keyboard: Enter/Space opens,
   ArrowUp/Down moves, Home/End jump, Enter selects, Escape closes, typing
   jumps to a matching option. The panel flips up when there is no room below. */

export default function GlassSelect({
  value,
  onChange,
  options = [],
  placeholder = "Pilih…",
  className = "",
  buttonClassName = "",
  ariaLabel,
  disabled = false,
  id,
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [flipUp, setFlipUp] = useState(false);
  const autoId = useId().replace(/[:]/g, "");
  const listId = id ? `${id}-list` : `gs-${autoId}-list`;
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);

  const normalized = options.map((opt) => (typeof opt === "string" ? { value: opt, label: opt } : opt));
  const selectedIndex = normalized.findIndex((o) => o.value === value);
  const selected = normalized[selectedIndex];

  useLayoutEffect(() => {
    if (!open || !buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    setFlipUp(window.innerHeight - rect.bottom < 260 && rect.top > 300);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onDocDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [open]);

  useEffect(() => {
    if (open) setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = listRef.current?.querySelector(`[data-index="${activeIndex}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const commit = (idx) => {
    const opt = normalized[idx];
    if (!opt) return;
    onChange(opt.value);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onKeyDown = (e) => {
    if (disabled) return;
    if (!open) {
      if (["Enter", " ", "ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(normalized.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveIndex(normalized.length - 1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      commit(activeIndex);
    } else if (e.key.length === 1) {
      const needle = e.key.toLowerCase();
      const idx = normalized.findIndex((o, i) => i >= activeIndex && String(o.label).toLowerCase().startsWith(needle));
      if (idx >= 0) setActiveIndex(idx);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id || "gs"}-list` : undefined}
        aria-label={ariaLabel}
        aria-activedescendant={open && activeIndex >= 0 ? `${id || "gs"}-opt-${activeIndex}` : undefined}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={onKeyDown}
        className={`w-full flex items-center justify-between gap-2 px-3.5 t-300 font-semibold glass-input cursor-pointer select-none text-left disabled:opacity-50 disabled:cursor-not-allowed ${buttonClassName}`}
      >
        <span className={`truncate ${selected ? "" : "text-[var(--text-faint)]"}`}>{selected ? selected.label : placeholder}</span>
        <Icon name="chevronDown" size={14} className={`shrink-0 opacity-70 transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel || placeholder}
          tabIndex={-1}
          className={`absolute left-0 right-0 min-w-[170px] max-h-64 overflow-auto rounded-2xl p-1.5 glass-card-strong z-50 space-y-0.5 shadow-2xl anim-pop-in scroll-thin ${
            flipUp ? "bottom-full mb-1.5" : "top-full mt-1.5"
          }`}
        >
          {normalized.length === 0 && <div className="px-3 py-2 t-300 text-[var(--text-muted)]">Tidak ada pilihan</div>}
          {normalized.map((opt, i) => {
            const active = opt.value === value;
            const hovered = i === activeIndex;
            return (
              <button
                key={`${opt.value}-${i}`}
                id={`${listId}-opt-${i}`}
                data-index={i}
                type="button"
                role="option"
                aria-selected={active}
                onMouseEnter={() => setActiveIndex(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commit(i)}
                className={`w-full text-left px-3 py-2.5 rounded-xl t-300 font-semibold flex items-center justify-between gap-2 transition cursor-pointer ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : hovered
                    ? "bg-[var(--surface-2-hover)] text-[var(--text-main)]"
                    : "text-[var(--text-main)]"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Icon name="check" size={13} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
