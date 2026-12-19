import React, { useEffect, useState } from "react";

/* Full-screen boot loader: an animated SVG mark inside a glass card in the
   middle of the screen, shown once on first entry while everything loads. */

export function LoadingMark({ size = 64, className = "", title = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      fill="none"
    >
      {/* orbit ring */}
      <circle cx="32" cy="32" r="26" stroke="currentColor" strokeOpacity="0.14" strokeWidth="2.5" />
      <path
        d="M32 6a26 26 0 0 1 22.5 13"
        stroke="var(--accent)"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="boot-arc"
      />
      {/* book / canvas mark */}
      <path
        d="M21 25.5c4-2.2 7.6-2.2 11 0 3.4-2.2 7-2.2 11 0v14.2c-4-2.2-7.6-2.2-11 0-3.4-2.2-7-2.2-11 0V25.5Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
        className="boot-book"
      />
      <path d="M32 25.5v14.2" stroke="currentColor" strokeWidth="2" strokeOpacity="0.55" />
      {/* spark */}
      <path
        d="M45.5 15.5l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3 1.3-3.2Z"
        fill="var(--accent)"
        className="boot-spark"
      />
    </svg>
  );
}

export default function BootLoader({ label = "Memuatkan EDURA…", hint = "Menyiapkan data sekolah, absensi, dan halaman Anda." }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(t);
  }, []);
  return (
    <div
      className="fixed inset-0 z-[300] grid place-items-center px-4"
      role="status"
      aria-live="polite"
      aria-label={label}
      style={{ background: "var(--bg-page)" }}
    >
      <div className="glass-card-strong anim-pop-in p-7 sm:p-8 flex flex-col items-center gap-4 text-center max-w-[340px] w-full" style={{ borderRadius: 28 }}>
        <LoadingMark size={72} title="EDURA sedang memuat" />
        <div className="space-y-1.5">
          <p className="t-400 font-extrabold tracking-tight">{label}</p>
          <p className="t-200 text-[var(--text-muted)]">{hint}</p>
          {slow && <p className="t-200 text-[var(--text-muted)]">Masih memuat — koneksi mungkin lambat.</p>}
        </div>
        <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border-soft)" }} aria-hidden="true">
          <div className="boot-bar h-full rounded-full" style={{ background: "var(--accent)" }} />
        </div>
      </div>
    </div>
  );
}
