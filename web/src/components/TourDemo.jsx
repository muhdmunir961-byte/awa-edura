import React from "react";

/* Small, fake, self-running demo shown inside the tour card so people learn
   how to read each screen without touching real data. Pure CSS animation. */

function Bars() {
  return (
    <div className="flex items-end gap-1.5 h-14" aria-hidden="true">
      {[42, 68, 54, 86, 62, 92, 74].map((h, i) => (
        <span
          key={i}
          className="tour-bar flex-1 rounded-t-md"
          style={{ height: `${h}%`, animationDelay: `${i * 90}ms`, background: "var(--accent)", opacity: 0.85 }}
        />
      ))}
    </div>
  );
}

export default function TourDemo({ kind = "list" }) {
  if (kind === "stats") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="grid grid-cols-3 gap-2">
          {[
            ["Hadir", "28", "var(--ok)"],
            ["Terlambat", "2", "var(--warn)"],
            ["Belum scan", "3", "var(--text-muted)"],
          ].map(([label, val, color], i) => (
            <div key={label} className="tour-tile tour-in" style={{ animationDelay: `${i * 140}ms` }}>
              <span className="t-100 text-[var(--text-muted)]">{label}</span>
              <strong className="t-500 font-extrabold num tour-count" style={{ color }}>
                {val}
              </strong>
            </div>
          ))}
        </div>
        <Bars />
        <p className="tour-caption">Demo animasi: angka bertambah setiap kali siswa scan; batang tinggi = kehadiran ramai.</p>
      </div>
    );
  }

  if (kind === "process") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile space-y-1.5">
          {["Memahami soalan", "Membaca foto & coretan", "Mencari sumber web", "Menyusun bimbingan"].map((t, i) => (
            <div key={t} className="flex items-center gap-2 t-100 tour-in" style={{ animationDelay: `${i * 260}ms` }}>
              <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] grid place-items-center text-[9px] font-black">✓</span>
              {t}
            </div>
          ))}
          <div className="flex items-center gap-2 pt-1">
            <span className="tour-link w-4 h-4 rounded-full grid place-items-center text-[9px]" style={{ background: "var(--surface-3)" }}>↗</span>
            <span className="t-100 truncate">contoh.id/materi-pecahan</span>
          </div>
        </div>
        <p className="tour-caption">Demo animasi: langkah muncul satu per satu, lalu sumber web sebagai bukti.</p>
      </div>
    );
  }

  if (kind === "scan") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-in flex items-center gap-2.5">
          <span className="tour-scan-ring w-9 h-9 rounded-full grid place-items-center text-xs font-black" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
            AR
          </span>
          <div className="min-w-0">
            <strong className="t-200 block">Aisyah Rahma · 6A</strong>
            <span className="t-100 text-[var(--text-muted)]">Hadir 06.42 · tombol utama: Catat pulang</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["Catat pulang", "Daftar Event", "Apresiasi", "Info Darurat"].map((c, i) => (
            <span key={c} className="tour-chip t-100 tour-in" style={{ animationDelay: `${300 + i * 120}ms` }}>
              {c}
            </span>
          ))}
        </div>
        <p className="tour-caption">Demo animasi: selepas scan, satu panel aksi muncul — pilih tombol utama dahulu.</p>
      </div>
    );
  }

  if (kind === "recap") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile space-y-2">
          <div className="flex justify-between t-100">
            <span>Kehadiran kelas 6A</span>
            <strong className="num">92%</strong>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--border-soft)" }}>
            <div className="tour-progress h-full rounded-full" style={{ background: "var(--ok)" }} />
          </div>
          <div className="grid grid-cols-3 gap-2 t-100 text-[var(--text-muted)]">
            <span>Hadir 23</span>
            <span>Izin 1</span>
            <span>Alpa 0</span>
          </div>
        </div>
        <p className="tour-caption">Demo animasi: bar menunjukkan peratus kehadiran; angka kecil = jumlah siswa.</p>
      </div>
    );
  }

  if (kind === "settings") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="flex flex-wrap gap-1.5">
          {["Sekolah", "Akun login", "Agen AI", "Galeri sekolah", "Audit"].map((tab, i) => (
            <span
              key={tab}
              className={`tour-chip t-100 tour-in ${i === 1 ? "tour-chip-active" : ""}`}
              style={{ animationDelay: `${i * 110}ms` }}
            >
              {tab}
            </span>
          ))}
        </div>
        <p className="tour-caption">Demo animasi: tab bergilir; pilih tab untuk melihat isinya. Data sebenar tidak diubah.</p>
      </div>
    );
  }

  if (kind === "notif") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-in flex items-center gap-2">
          <span className="tour-bell w-8 h-8 rounded-full grid place-items-center" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
            🔔
          </span>
          <div className="min-w-0">
            <strong className="t-200 block">Aisyah hadir di sekolah</strong>
            <span className="t-100 text-[var(--text-muted)]">06.42 · terkirim ke wali murid</span>
          </div>
        </div>
        <p className="tour-caption">Demo animasi: loceng berdenyut bila ada notifikasi baharu.</p>
      </div>
    );
  }

  if (kind === "screen") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-screen p-3 space-y-1.5">
          <span className="t-100 text-[var(--text-muted)]">TV Sekolah · langsung</span>
          <strong className="t-400 font-extrabold num">Hadir 28 / 33</strong>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--border-soft)" }}>
            <div className="tour-progress h-full rounded-full" style={{ background: "var(--accent)" }} />
          </div>
        </div>
        <p className="tour-caption">Demo animasi: paparan TV dikemas kini automatik setiap kali ada scan.</p>
      </div>
    );
  }

  // default: list of records
  return (
    <div className="tour-demo" aria-hidden="true">
      <div className="space-y-1.5">
        {[
          ["Aisyah Rahma", "6A · hadir"],
          ["Bima Putra", "6A · terlambat"],
          ["Citra Lestari", "5A · izin"],
        ].map(([name, meta], i) => (
          <div key={name} className="tour-tile tour-in flex items-center gap-2" style={{ animationDelay: `${i * 180}ms` }}>
            <span className="w-7 h-7 rounded-full grid place-items-center t-100 font-black" style={{ background: "var(--surface-3)" }}>
              {name.slice(0, 1)}
            </span>
            <div className="min-w-0">
              <strong className="t-200 block truncate">{name}</strong>
              <span className="t-100 text-[var(--text-muted)]">{meta}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="tour-caption">Demo animasi: baris data masuk satu per satu; ketik pada carian untuk menapis senarai.</p>
    </div>
  );
}
