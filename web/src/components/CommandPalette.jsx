import React, { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import { StudentPortrait } from "./StudentPortrait";
import { ROUTE_CATALOG, routeLabel, routeDesc } from "../lib/aiActions";
import { quickActionsForRole, searchQuickActions } from "../lib/quickActions";
import { filterStudents } from "../lib/studentProfile";
import { ROLE_ROUTES, THEMES, useEdura } from "../store/eduraStore";
import { OPEN_STUDENT_EVENT } from "../lib/studentEvents";

/** Global command palette: pages, quick actions and student lookup (name/QR/class). */
export default function CommandPalette({ open, onClose, navigate, onStartTour }) {
  const { user, students, setTheme, theme, setLang, lang, logout } = useEdura();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const role = user?.role || "wali_murid";
  const allowed = ROLE_ROUTES[role] || ROLE_ROUTES.wali_murid;
  const actions = useMemo(() => quickActionsForRole(role, allowed), [role, allowed]);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setQuery("");
    setActive(0);
    const t = setTimeout(() => inputRef.current?.focus?.(), 30);
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
    // Only on open — re-running on every parent render would wipe the query.
  }, [open]);

  const q = query.trim();

  const results = useMemo(() => {
    const items = [];
    if (!q) {
      // Default: most useful actions first, then pages.
      for (const a of actions.slice(0, 8)) items.push({ kind: "action", key: `a:${a.id}`, action: a });
      return items;
    }
    for (const a of searchQuickActions(actions, q).slice(0, 6)) items.push({ kind: "action", key: `a:${a.id}`, action: a });
    const pages = ROUTE_CATALOG.filter((r) => allowed.includes(r.path)).filter((r) => {
      const hay = `${r.label} ${r.desc} ${(r.keywords || []).join(" ")}`.toLowerCase();
      return q.toLowerCase().split(/\s+/).every((t) => hay.includes(t));
    });
    for (const p of pages.slice(0, 6)) items.push({ kind: "page", key: `p:${p.path}`, page: p });
    const stu = filterStudents(students, q).slice(0, 8);
    for (const s of stu) items.push({ kind: "student", key: `s:${s.id}`, student: s });
    return items;
  }, [q, actions, allowed, students]);

  useEffect(() => {
    setActive(0);
  }, [q]);

  const run = (item) => {
    if (!item) return;
    onClose();
    if (item.kind === "page") {
      navigate(item.page.path);
      return;
    }
    if (item.kind === "student") {
      try {
        window.dispatchEvent(new CustomEvent(OPEN_STUDENT_EVENT, { detail: item.student }));
      } catch {}
      return;
    }
    const a = item.action;
    if (a.path) {
      navigate(a.path);
      return;
    }
    if (a.action === "theme") {
      const idx = THEMES.findIndex((x) => x.id === theme);
      setTheme(THEMES[(idx + 1) % THEMES.length].id);
    } else if (a.action === "lang") {
      setLang(lang === "id" ? "en" : "id");
    } else if (a.action === "tour") {
      onStartTour?.();
    } else if (a.action === "logout") {
      logout();
      navigate("/");
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(results.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(results[active]);
    }
  };

  useEffect(() => {
    if (!open) return;
    const node = listRef.current?.querySelector(`[data-idx="${active}"]`);
    node?.scrollIntoView?.({ block: "nearest" });
  }, [active, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[140] flex items-start justify-center px-3 pt-[8vh]"
      role="presentation"
      style={{ background: "var(--scrim)", backdropFilter: "blur(6px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label="Cari cepat" className="glass-card-strong w-full max-w-[560px] p-3 space-y-2 anim-pop-in">
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" aria-hidden="true">
            <Icon name="search" size={16} />
          </span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Cari halaman, aksi, siswa, kode QR…"
            aria-label="Cari cepat"
            className="glass-input rounded-2xl pl-10 pr-16 py-3 t-400 w-full"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 t-100 mono glass-tile px-2 py-1 rounded-lg">Esc</kbd>
        </div>

        <div ref={listRef} className="max-h-[min(56vh,420px)] overflow-y-auto scroll-thin space-y-1" role="listbox" aria-label="Hasil pencarian">
          {results.length === 0 ? (
            <p className="t-300 text-[var(--text-muted)] text-center p-5">Tidak ada hasil untuk “{q}”.</p>
          ) : (
            results.map((item, idx) => {
              const isActive = idx === active;
              const base = `w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-left cursor-pointer ${isActive ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"}`;
              if (item.kind === "student") {
                const s = item.student;
                const sidx = students.findIndex((x) => x.id === s.id);
                return (
                  <button key={item.key} type="button" role="option" aria-selected={isActive} data-idx={idx} onMouseEnter={() => setActive(idx)} onClick={() => run(item)} className={base}>
                    <StudentPortrait index={sidx} name={s.name} photoUrl={s.photoUrl} className="w-8 h-8 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="t-300 font-bold block truncate">{s.name}</span>
                      <span className={`t-100 block truncate ${isActive ? "opacity-75" : "text-[var(--text-muted)]"}`}>{s.classId} · {s.qrCode || "tanpa QR"} · {s.guardian?.name || "-"}</span>
                    </span>
                    <span className={`badge shrink-0 ${isActive ? "badge-muted" : "badge-ok"}`}>profil</span>
                  </button>
                );
              }
              if (item.kind === "page") {
                return (
                  <button key={item.key} type="button" role="option" aria-selected={isActive} data-idx={idx} onMouseEnter={() => setActive(idx)} onClick={() => run(item)} className={base}>
                    <span className="w-8 h-8 rounded-full inset grid place-items-center shrink-0"><Icon name="book" size={14} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="t-300 font-bold block truncate">{routeLabel(item.page.path)}</span>
                      <span className={`t-100 block truncate ${isActive ? "opacity-75" : "text-[var(--text-muted)]"}`}>{routeDesc(item.page.path)}</span>
                    </span>
                    <span className={`badge shrink-0 ${isActive ? "badge-muted" : "badge-muted"}`}>halaman</span>
                  </button>
                );
              }
              const a = item.action;
              return (
                <button key={item.key} type="button" role="option" aria-selected={isActive} data-idx={idx} onMouseEnter={() => setActive(idx)} onClick={() => run(item)} className={base}>
                  <span className="w-8 h-8 rounded-full inset grid place-items-center shrink-0"><Icon name={a.icon} size={14} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="t-300 font-bold block truncate">{a.label}</span>
                    <span className={`t-100 block truncate ${isActive ? "opacity-75" : "text-[var(--text-muted)]"}`}>{a.hint}</span>
                  </span>
                  <span className={`badge shrink-0 ${isActive ? "badge-muted" : "badge-accent"}`}>aksi</span>
                </button>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between gap-2 px-1 t-100 text-[var(--text-faint)]">
          <span>↑↓ pilih · Enter buka · Esc tutup</span>
          <span>Ctrl / ⌘ + K</span>
        </div>
      </div>
    </div>
  );
}
