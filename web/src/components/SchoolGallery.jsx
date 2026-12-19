import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Icon from "./Icon";

/* School photo gallery: achievements, walkthrough, activities, facilities.
   - Responsive film-strip + focusable cards
   - Lightbox with keyboard (Esc, ←/→), focus trap, body scroll lock
   Items: { id, title, caption, category, photoUrl } */

const CATEGORY_TONE = {
  Pencapaian: "badge-warn",
  Walkthrough: "badge-info",
  Kegiatan: "badge-accent",
  Fasilitas: "badge-ok",
  Pengumuman: "badge-muted",
};

export default function SchoolGallery({ items = [], loading = false, compact = false, title = "Galeri sekolah", subtitle = "" }) {
  const list = useMemo(() => (items || []).filter((g) => g && g.photoUrl), [items]);
  const [index, setIndex] = useState(-1);
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const titleId = useId();

  const close = () => {
    setIndex(-1);
    openerRef.current?.focus?.();
  };
  const step = (dir) => {
    if (!list.length) return;
    setIndex((i) => (i + dir + list.length) % list.length);
  };

  useEffect(() => {
    if (index < 0) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus?.();
    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "Tab") {
        const nodes = dialogRef.current?.querySelectorAll("button:not([disabled])");
        if (!nodes?.length) return;
        const arr = Array.from(nodes);
        const first = arr[0];
        const last = arr[arr.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [index, list.length]);

  if (loading) {
    return (
      <div className="space-y-2" aria-hidden="true">
        <span className="skeleton block" style={{ height: 14, width: "32%" }} />
        <div className="flex gap-2 overflow-hidden">
          {[0, 1, 2].map((i) => (
            <span key={i} className="skeleton block shrink-0" style={{ width: compact ? 140 : 180, height: compact ? 96 : 112, borderRadius: 16 }} />
          ))}
        </div>
      </div>
    );
  }

  if (!list.length) {
    return (
      <div className="glass-tile p-4 text-center space-y-1">
        <Icon name="image" size={20} className="mx-auto opacity-60" />
        <p className="t-300 font-bold">Galeri sekolah belum diisi</p>
        <p className="t-200 text-[var(--text-muted)]">
          Foto pencapaian, walkthrough, dan kegiatan bisa ditambahkan admin lewat <strong>Pengaturan → Galeri sekolah</strong>.
        </p>
      </div>
    );
  }

  const active = index >= 0 ? list[index] : null;

  return (
    <section className="space-y-2.5" aria-label={title}>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h2 className="t-400 font-extrabold flex items-center gap-2">
            <Icon name="image" size={16} /> {title}
          </h2>
          {subtitle && <p className="t-200 text-[var(--text-muted)] mt-0.5">{subtitle}</p>}
        </div>
        <span className="badge badge-muted shrink-0">{list.length} foto</span>
      </div>
      <ul className="flex gap-2.5 overflow-x-auto pb-1.5 scroll-thin snap-x snap-mandatory" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {list.map((g, i) => (
          <li key={g.id} className="snap-start shrink-0" style={{ width: compact ? 164 : 200 }}>
            <button
              type="button"
              onClick={(e) => {
                openerRef.current = e.currentTarget;
                setIndex(i);
              }}
              className="glass-tile w-full text-left overflow-hidden cursor-pointer group"
              style={{ padding: 0 }}
              aria-label={`Lihat foto ${g.title || "galeri"}`}
            >
              <span className="block relative overflow-hidden" style={{ aspectRatio: compact ? "16 / 10" : "16 / 11" }}>
                <img
                  src={g.photoUrl}
                  alt={g.title || "Foto sekolah"}
                  loading="lazy"
                  className="w-full h-full object-cover transition group-hover:scale-[1.04]"
                  style={{ transitionDuration: "220ms", transitionTimingFunction: "var(--ease-out)" }}
                />
                {g.category && (
                  <span className={`badge ${CATEGORY_TONE[g.category] || "badge-muted"} absolute top-2 left-2`} style={{ background: "var(--surface-float)" }}>
                    {g.category}
                  </span>
                )}
              </span>
              <span className="block p-2.5">
                <span className="t-200 font-extrabold block truncate">{g.title || "Tanpa judul"}</span>
                {g.caption && <span className="t-100 text-[var(--text-muted)] block mt-0.5" style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{g.caption}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {active && (
        <div
          className="fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-6"
          style={{ background: "var(--scrim)", backdropFilter: "blur(10px)" }}
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="glass-card-strong w-full max-w-[760px] p-3 sm:p-4 space-y-3 anim-pop-in outline-none"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 id={titleId} className="t-500 font-extrabold truncate">{active.title || "Foto sekolah"}</h3>
                <p className="t-200 text-[var(--text-muted)]">
                  {active.category || "Kegiatan"}
                  {active.caption ? ` · ${active.caption}` : ""}
                </p>
              </div>
              <button type="button" onClick={close} aria-label="Tutup galeri" className="w-10 h-10 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0">
                <Icon name="close" size={16} />
              </button>
            </div>
            <div className="relative rounded-2xl overflow-hidden bg-[var(--surface-3)]">
              <img src={active.photoUrl} alt={active.title || "Foto sekolah"} className="w-full max-h-[62dvh] object-contain" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => step(-1)} className="btn btn-ghost btn-sm" aria-label="Foto sebelumnya">
                <Icon name="chevronRight" size={14} className="rotate-180" /> Sebelumnya
              </button>
              <span className="t-200 num text-[var(--text-muted)]">
                {index + 1} / {list.length}
              </span>
              <button type="button" onClick={() => step(1)} className="btn btn-ghost btn-sm" aria-label="Foto berikutnya">
                Berikutnya <Icon name="chevronRight" size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
