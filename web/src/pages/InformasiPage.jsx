import React from "react";
import AppShell from "../components/AppShell";
import { useEdura } from "../store/eduraStore";
import { L } from "../i18n/translations";

export default function InformasiPage({ navigate }) {
  const { school, classes, students, infoPosts, announcements, user, lang } = useEdura();
  const active = students.filter((s) => s.status === "aktif").length;

  return (
    <AppShell route="/informasi" navigate={navigate} title={L(lang, "Informasi Umum", "Public Information")} subtitle={school.name}>
      <section className="glass-card p-5 flex flex-col sm:flex-row items-center gap-5 anim-fade-up">
        <img src="/assets/sdn-cb-logo.svg" alt={school.name} className="w-20 h-20 shrink-0" />
        <div className="text-center sm:text-left space-y-1">
          <h2 className="text-[20px] font-extrabold tracking-tight">{school.name}</h2>
          <p className="text-[12.5px] text-[var(--text-muted)]">
            Tahun ajaran {school.academicYear} · {classes.length} kelas · {active} siswa aktif
          </p>
          <p className="text-[12.5px] text-[var(--text-muted)]">
            Jam masuk {school.entryCutoff} · {user.role}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="glass-card p-5 space-y-2 anim-fade-up">
          <h3 className="text-[14px] font-extrabold">Jam Sekolah</h3>
          <div className="glass-tile p-3 flex justify-between text-[12.5px]"><span>Masuk</span><strong>{school.entryCutoff}</strong></div>
          <div className="glass-tile p-3 flex justify-between text-[12.5px]"><span>Pulang</span><strong>Diatur wali kelas</strong></div>
          <div className="glass-tile p-3 flex justify-between text-[12.5px]"><span>Hari efektif</span><strong>Senin – Jumat</strong></div>
        </section>

        <section className="glass-card p-5 space-y-2 anim-fade-up">
          <h3 className="text-[14px] font-extrabold">Kontak &amp; Kanal</h3>
          <div className="glass-tile p-3 text-[12.5px]"><span className="text-[var(--text-muted)]">Telegram Bot</span><div className="font-bold">{school.botUsername}</div></div>
          <div className="glass-tile p-3 text-[12.5px]"><span className="text-[var(--text-muted)]">Kanal WhatsApp</span><div className="font-bold">Channel Resmi {school.shortName}</div></div>
          <div className="glass-tile p-3 text-[12.5px]"><span className="text-[var(--text-muted)]">Alamat</span><div className="font-bold">Cengkareng Barat, Jakarta Barat</div></div>
        </section>

        <section className="glass-card p-5 space-y-2 anim-fade-up">
          <h3 className="text-[14px] font-extrabold">Hari Libur</h3>
          {school.holidays.map((h) => (
            <div key={h} className="glass-tile p-3 text-[12.5px]">{h}</div>
          ))}
          <div className="glass-tile p-3 text-[12.5px]">29 Des 2026 – 4 Jan 2027 (Libur Semester)</div>
        </section>
      </div>

      <section className="glass-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-extrabold">Event &amp; Pengumuman</h3>
          <button type="button" onClick={() => navigate("/info")} className="glass-tile px-3 py-1.5 rounded-full text-[11.5px] font-bold cursor-pointer btn-slide">
            Buka Info Sekolah
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 stagger">
          {infoPosts.map((p) => (
            <article key={p.id} className="glass-tile p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-extrabold uppercase tracking-wider text-emerald-400">{p.category}</span>
                <span className="text-[var(--text-muted)]">{p.date}</span>
              </div>
              <div className="text-[13.5px] font-extrabold">{p.title}</div>
              <p className="text-[12px] text-[var(--text-muted)]">{p.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="glass-card p-5 space-y-2.5">
        <h3 className="text-[15px] font-extrabold">Panduan Singkat</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 stagger">
          {[
            ["Buka halaman", "Masuk dengan akun sekolah atau Telegram."],
            ["Scan kartu", "Guru memindai kartu QR siswa di gerbang."],
            ["Mode pulang", "Wali kelas menekan Mulai Pulang untuk kelasnya."],
            ["Laporan", "Rekap tersedia di menu Rekap."],
          ].map(([t, d]) => (
            <div key={t} className="glass-tile p-3.5">
              <div className="text-[12.5px] font-bold">{t}</div>
              <div className="text-[11.5px] text-[var(--text-muted)]">{d}</div>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
