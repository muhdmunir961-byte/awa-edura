import React, { useEffect, useRef, useState } from "react";

/* Onboarding-style welcome tour: bright glass card in the middle of the screen
   with an animated illustration, progress dots, "Lewati tutorial", "Kembali",
   and "Lanjut". Locked: background cannot scroll or be clicked while open. */

function Illustration({ kind = "welcome" }) {
  const common = { width: 132, height: 96, viewBox: "0 0 132 96", fill: "none", "aria-hidden": "true" };
  if (kind === "ai") {
    return (
      <svg {...common}>
        <rect x="10" y="14" width="112" height="68" rx="18" fill="var(--surface-2)" stroke="var(--border-strong)" />
        <path d="M40 30h52M40 42h38M40 54h46" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
        <path d="M98 20l3.4 8.6L110 32l-8.6 3.4L98 44l-3.4-8.6L86 32l8.6-3.4L98 20Z" fill="var(--accent)" className="wt-spark" />
      </svg>
    );
  }
  if (kind === "scan") {
    return (
      <svg {...common}>
        <rect x="16" y="10" width="100" height="76" rx="16" fill="var(--surface-2)" stroke="var(--border-strong)" />
        <path d="M34 30V24h10M88 30V24H78M34 66v6h10M88 66v6H78" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" />
        <path d="M40 48h52" stroke="var(--accent)" strokeWidth="5" strokeLinecap="round" className="wt-scan" />
      </svg>
    );
  }
  if (kind === "data") {
    return (
      <svg {...common}>
        <rect x="14" y="16" width="104" height="64" rx="14" fill="var(--surface-2)" stroke="var(--border-strong)" />
        <rect x="28" y="30" width="28" height="36" rx="6" fill="var(--accent)" opacity="0.9" />
        <rect x="62" y="42" width="18" height="24" rx="5" fill="var(--accent)" opacity="0.6" />
        <rect x="86" y="24" width="18" height="42" rx="5" fill="var(--accent)" opacity="0.8" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="66" cy="48" r="34" fill="var(--surface-2)" stroke="var(--border-strong)" />
      <path d="M50 38c6-4 11-4 16 0 5-4 10-4 16 0v20c-6-4-11-4-16 0-5-4-10-4-16 0V38Z" stroke="var(--accent)" strokeWidth="5" strokeLinejoin="round" />
      <path d="M98 18l2.6 6.4L107 27l-6.4 2.6L98 36l-2.6-6.4L89 27l6.4-2.6L98 18Z" fill="var(--accent)" className="wt-spark" />
    </svg>
  );
}

export default function WelcomeTour({ onFinish }) {
  const [step, setStep] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const nextRef = useRef(null);

  const steps = [
    { kind: "welcome", title: "Selamat datang di EDURA", body: "Aplikasi sekolah untuk absensi QR, tugas, rapor, dan bimbingan belajar. Tur singkat ini menunjukkan ke mana harus pergi — bisa dilewati kapan saja.", hint: "Gunakan tombol di bawah untuk lanjut." },
    { kind: "scan", title: "Scan kartu QR", body: "Petugas gerbang memindai kartu siswa: masuk, pulang, daftar event, apresiasi, dan info darurat. Mode pulang otomatis mengikuti jam sekolah.", hint: "Di ponsel, tombol tengah dock untuk Edura AI." },
    { kind: "data", title: "Data sekolah", body: "Siswa, kelas, guru, nilai, dan rekap ada di rel kiri (desktop) atau tombol menu di kanan atas (ponsel). Setiap halaman punya panduan singkat.", hint: "Ketuk logo sekolah untuk membuka menu lengkap." },
    { kind: "ai", title: "Edura AI", body: "Tombol bintang di tengah dock (ponsel) atau tombol 'Edura AI' di kanan atas (desktop) membuka asisten yang bisa menjelaskan halaman dan membawa Anda ke menu lain.", hint: "Di Canvas PR, gunakan Bimbingan Edura langsung di halaman." },
    { kind: "welcome", title: "Siap mulai", body: "Tur lengkap per halaman tersedia dari tombol menu → Putar ulang tur / Tur lengkap semua halaman. Selamat bekerja!", hint: "Tekan Selesai untuk masuk." },
  ];

  const total = steps.length;
  const cur = steps[step];

  useEffect(() => {
    nextRef.current?.focus?.();
  }, [step]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevTouch = document.body.style.touchAction;
    document.body.style.overflow = "hidden";
    document.body.style.touchAction = "none";
    const block = (e) => {
      if (e.cancelable) e.preventDefault();
    };
    window.addEventListener("wheel", block, { passive: false });
    window.addEventListener("touchmove", block, { passive: false });
    const onKey = (e) => {
      if (e.key === "Escape") finish();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouch;
      window.removeEventListener("wheel", block);
      window.removeEventListener("touchmove", block);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = () => {
    setLeaving(true);
    setTimeout(() => onFinish?.(), 220);
  };

  return (
    <div
      className={`fixed inset-0 z-[220] grid place-items-center px-4 ${leaving ? "wt-out" : ""}`}
      style={{ background: "var(--scrim)", backdropFilter: "blur(6px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={`Tur aplikasi, langkah ${step + 1} dari ${total}`}
    >
      <div className="wt-card w-full max-w-[420px] p-5 sm:p-6 space-y-4" style={{ borderRadius: 28 }}>
        <div className="flex items-start justify-between gap-2">
          <span className="t-100 font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Langkah {step + 1} dari {total}
          </span>
          <button type="button" onClick={finish} aria-label="Tutup tur" className="w-9 h-9 -mt-1 -mr-1 rounded-full grid place-items-center cursor-pointer wt-close">
            <span aria-hidden="true" className="t-300 leading-none">×</span>
          </button>
        </div>

        <div className="grid place-items-center py-1">
          <Illustration kind={cur.kind} />
        </div>

        <div className="space-y-1.5 text-center">
          <h2 className="t-500 font-extrabold tracking-tight">{cur.title}</h2>
          <p className="t-300 leading-relaxed" style={{ color: "var(--text-muted)" }}>{cur.body}</p>
          {cur.hint && <p className="t-200 font-semibold" style={{ color: "var(--accent)" }}>{cur.hint}</p>}
        </div>

        <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
          {steps.map((_, i) => (
            <span
              key={i}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: i === step ? 26 : 9,
                background: i === step ? "var(--accent)" : i < step ? "var(--text-muted)" : "var(--border-strong)",
              }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button type="button" onClick={finish} className="t-200 font-semibold cursor-pointer px-1 py-2" style={{ color: "var(--text-muted)" }}>
            Lewati tutorial
          </button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <button type="button" onClick={() => setStep((s) => s - 1)} className="wt-ghost px-4 py-2.5 rounded-full t-200 font-bold cursor-pointer">
                Kembali
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() => (step === total - 1 ? finish() : setStep((s) => s + 1))}
              className="wt-next px-5 py-2.5 rounded-full t-200 font-extrabold cursor-pointer"
            >
              {step === total - 1 ? "Selesai" : "Lanjut"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
