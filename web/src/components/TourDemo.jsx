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

function Rows({ items }) {
  return (
    <div className="space-y-1.5">
      {items.map(([title, meta, badge], i) => (
        <div key={title} className="tour-tile tour-in flex items-center gap-2" style={{ animationDelay: `${i * 150}ms` }}>
          <span className="w-7 h-7 rounded-full grid place-items-center t-100 font-black shrink-0" style={{ background: "var(--surface-3)" }}>
            {title.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <strong className="t-200 block truncate">{title}</strong>
            <span className="t-100 text-[var(--text-muted)] block truncate">{meta}</span>
          </div>
          {badge && <span className="tour-chip t-100 shrink-0">{badge}</span>}
        </div>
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
              <strong className="t-500 font-extrabold num" style={{ color }}>{val}</strong>
            </div>
          ))}
        </div>
        <Bars />
        <p className="tour-caption">Demo animasi: angka bertambah setiap kali siswa scan; batang tinggi = kehadiran ramai.</p>
      </div>
    );
  }

  if (kind === "class") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-in flex items-center justify-between gap-2">
          <div>
            <span className="t-100 text-[var(--text-muted)] block">Kelas 6A · 28 siswa</span>
            <strong className="t-300">Hadir 26 · Izin 1 · Alpa 1</strong>
          </div>
          <span className="tour-chip tour-chip-active t-100">Mode pulang</span>
        </div>
        <div className="tour-tile tour-in flex items-center justify-between gap-2" style={{ animationDelay: "180ms" }}>
          <span className="t-200">Koreksi absensi</span>
          <span className="t-100 text-[var(--text-muted)]">pilih siswa → status → alasan</span>
        </div>
        <p className="tour-caption">Demo animasi: tombol pulang mengubah semua scan berikutnya menjadi jam pulang.</p>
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
          <span className="tour-scan-ring w-9 h-9 rounded-full grid place-items-center text-xs font-black" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>AR</span>
          <div className="min-w-0">
            <strong className="t-200 block">Aisyah Rahma · 6A</strong>
            <span className="t-100 text-[var(--text-muted)]">Hadir 06.42 · tombol utama: Catat pulang</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["Catat pulang", "Daftar Event", "Apresiasi", "Info Darurat"].map((c, i) => (
            <span key={c} className="tour-chip t-100 tour-in" style={{ animationDelay: `${300 + i * 120}ms` }}>{c}</span>
          ))}
        </div>
        <p className="tour-caption">Demo animasi: selepas scan, satu panel aksi muncul — pilih tombol utama dahulu.</p>
      </div>
    );
  }

  if (kind === "students") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <Rows items={[["Aisyah Rahma", "6A · QR aktif", "Hadir"], ["Bima Putra", "6A · QR aktif", "Terlambat"], ["Citra Lestari", "5A · QR aktif", "Izin"]]} />
        <p className="tour-caption">Demo animasi: baris data masuk satu per satu; ketik pada carian untuk menapis senarai.</p>
      </div>
    );
  }

  if (kind === "classes") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <Rows items={[["Kelas 6A", "Wali: Bu Ratna · 28 siswa", "Aktif"], ["Kelas 5A", "Wali: Pak Hendra · 26 siswa", "Pulang"]]} />
        <p className="tour-caption">Demo animasi: badge berubah bila mode pulang kelas diaktifkan.</p>
      </div>
    );
  }

  if (kind === "teachers") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="grid grid-cols-2 gap-2">
          {[["Bu Ratna", "Guru Kelas", "4.8"], ["Pak Hendra", "IPA", "4.6"]].map(([n, r, s], i) => (
            <div key={n} className="tour-tile tour-in text-center space-y-1" style={{ animationDelay: `${i * 160}ms` }}>
              <span className="mx-auto w-8 h-8 rounded-full grid place-items-center t-100 font-black" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>{n.split(" ").map((x) => x[0]).join("")}</span>
              <strong className="t-200 block truncate">{n}</strong>
              <span className="t-100 text-[var(--text-muted)] block">{r} · ★ {s}</span>
            </div>
          ))}
        </div>
        <p className="tour-caption">Demo animasi: foto guru atau inisial bila foto belum diunggah.</p>
      </div>
    );
  }

  if (kind === "grades") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <Rows items={[["Matematika", "Aisyah · 92", "A"], ["IPA", "Bima · 88", "B"], ["B. Indonesia", "Citra · 95", "A"]]} />
        <p className="tour-caption">Demo animasi: nilai tersimpan per siswa dan mapel, rata-rata ikut diperbarui.</p>
      </div>
    );
  }

  if (kind === "qr") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-in flex items-center gap-3">
          <span className="w-14 h-14 rounded-xl grid place-items-center" style={{ background: "#fff" }}>
            <span className="grid grid-cols-3 gap-0.5">
              {Array.from({ length: 9 }).map((_, i) => <span key={i} className="w-2.5 h-2.5" style={{ background: i % 2 ? "#0b0f17" : "transparent" }} />)}
            </span>
          </span>
          <div className="min-w-0">
            <strong className="t-200 block">Kartu pelajar QR</strong>
            <span className="t-100 text-[var(--text-muted)]">Kode acak · tanpa data pribadi</span>
          </div>
        </div>
        <p className="tour-caption">Demo animasi: satu siswa satu kode QR; tombol cetak mencetak kartu siap potong.</p>
      </div>
    );
  }

  if (kind === "activities") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <Rows items={[["Lomba Pidato", "Sabtu 08.00 · Aula", "Kuota 20"], ["Kerja Bakti", "Jumat 07.30 · Halaman", "Merit"]]} />
        <p className="tour-caption">Demo animasi: pendaftar bertambah; apresiasi/merit masuk ke rapor siswa.</p>
      </div>
    );
  }

  if (kind === "events") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-in space-y-1">
          <span className="t-100 text-[var(--text-muted)]">Acara &amp; pengumuman</span>
          <strong className="t-200 block">Rapat wali murid</strong>
          <span className="t-100 text-[var(--text-muted)]">Target: Semua Wali Murid · terkirim 18/20</span>
        </div>
        <div className="tour-tile tour-in space-y-1" style={{ animationDelay: "180ms" }}>
          <span className="t-100 text-[var(--text-muted)]">Tugas kelas 6A · Matematika</span>
          <strong className="t-200 block">Latihan pecahan · batas Senin</strong>
        </div>
        <p className="tour-caption">Demo animasi: pengumuman dan tugas dikirim ke wali murid, pengingat otomatis H-1 dan pagi.</p>
      </div>
    );
  }

  if (kind === "info") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <Rows items={[["Libur Semester", "20 Des · semua kelas", "Libur"], ["Surat Izin Sakit", "Aisyah · menunggu", "Verifikasi"]]} />
        <p className="tour-caption">Demo animasi: surat izin masuk daftar menunggu lalu disetujui wali kelas.</p>
      </div>
    );
  }

  if (kind === "tasks") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-in space-y-1.5">
          <div className="flex items-center justify-between t-100">
            <span>Latihan pecahan · 6A</span>
            <span className="tour-chip">Dikumpul 24/28</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--border-soft)" }}>
            <div className="tour-progress h-full rounded-full" style={{ background: "var(--ok)" }} />
          </div>
        </div>
        <p className="tour-caption">Demo animasi: jawaban siswa + foto masuk; guru beri nilai dan catatan.</p>
      </div>
    );
  }

  if (kind === "report") {
    return (
      <div className="tour-demo" aria-hidden="true">
        <div className="tour-tile tour-in space-y-1.5">
          <div className="flex items-center justify-between t-100">
            <span>Aisyah Rahma · 6A</span>
            <span className="tour-chip">Kehadiran 96%</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 t-100">
            {[["Matematika", "92"], ["IPA", "88"], ["B. Indonesia", "95"]].map(([s, v]) => (
              <span key={s} className="rounded-lg px-2 py-1" style={{ background: "var(--surface-3)" }}>{s}<br /><strong>{v}</strong></span>
            ))}
          </div>
        </div>
        <p className="tour-caption">Demo animasi: rapor siap dicetak PDF dengan kehadiran, nilai, dan catatan wali kelas.</p>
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
            <span key={tab} className={`tour-chip t-100 tour-in ${i === 1 ? "tour-chip-active" : ""}`} style={{ animationDelay: `${i * 110}ms` }}>{tab}</span>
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
          <span className="tour-bell w-8 h-8 rounded-full grid place-items-center" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>🔔</span>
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

  // default list
  return (
    <div className="tour-demo" aria-hidden="true">
      <Rows items={[["Aisyah Rahma", "6A · hadir", "06.42"], ["Bima Putra", "6A · terlambat", "06.50"], ["Citra Lestari", "5A · izin", "—"]]} />
      <p className="tour-caption">Demo animasi: baris data masuk satu per satu; ketik pada carian untuk menapis senarai.</p>
    </div>
  );
}
