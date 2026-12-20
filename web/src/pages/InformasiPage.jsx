import React from "react";
import AppShell from "../components/AppShell";
import Icon from "../components/Icon";
import { SkeletonList } from "../components/Skeleton";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import DashboardHub from "../components/DashboardHub";
import { ROLE_ROUTES } from "../store/eduraStore";

export default function InformasiPage({ navigate }) {
  const { school, classes, students, infoPosts, user, lang, hydrating, telegram } = useEdura();
  const t = useT(lang);
  const active = students.filter((s) => s.status === "aktif").length;

  return (
    <AppShell route="/informasi" navigate={navigate} title={t("informasiTitle")} subtitle={school.name}>
      <section className="glass-card p-5 flex flex-col sm:flex-row items-center gap-5">
        <img src="/assets/sdn-cb-logo.svg" alt="" className="w-20 h-20 shrink-0" />
        <div className="text-center sm:text-left space-y-1.5 min-w-0">
          <h2 className="t-600 font-extrabold tracking-tight">{school.name}</h2>
          <p className="t-300 text-[var(--text-muted)]">
            {school.academicYear ? `Tahun ajaran ${school.academicYear} · ` : ""}{classes.length} kelas · {active} siswa aktif
          </p>
          <div className="flex flex-wrap gap-1.5 justify-center sm:justify-start">
            <span className="badge badge-accent">Masuk {school.entryCutoff}</span>
            <span className="badge badge-muted">Peran: {({ owner: "EDURA", edura_admin: "EDURA", admin: "Kepala Sekolah", wali: "Wali Kelas", tutor: "Tutor", scan: "Petugas Gerbang", wali_murid: "Wali Murid" })[user.role] || user.role}</span>
            <span className={`badge ${telegram.connected ? "badge-ok" : "badge-muted"}`}>
              {telegram.connected ? "Telegram tersambung" : "Telegram belum tertaut"}
            </span>
          </div>
        </div>
      </section>

      <DashboardHub navigate={navigate} allowed={ROLE_ROUTES[user.role] || []} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="glass-card p-5 space-y-2.5">
          <h2 className="t-400 font-extrabold">Jam sekolah</h2>
          <div className="glass-tile p-3 flex justify-between t-300">
            <span className="text-[var(--text-muted)]">Masuk</span>
            <strong className="num">{school.entryCutoff}</strong>
          </div>
          <div className="glass-tile p-3 flex justify-between t-300">
            <span className="text-[var(--text-muted)]">Pulang</span>
            <strong>Diatur wali kelas</strong>
          </div>
          <div className="glass-tile p-3 flex justify-between t-300">
            <span className="text-[var(--text-muted)]">Hari efektif</span>
            <strong>Senin – Jumat</strong>
          </div>
        </section>

        <section className="glass-card p-5 space-y-2.5">
          <h2 className="t-400 font-extrabold">Kontak &amp; kanal</h2>
          <div className="glass-tile p-3 t-300">
            <span className="text-[var(--text-muted)] block t-200">Telegram bot</span>
            <strong>{telegram.botUsername || school.botUsername || "Belum tersambung"}</strong>
          </div>
          <div className="glass-tile p-3 t-300">
            <span className="text-[var(--text-muted)] block t-200">Kanal WhatsApp</span>
            <strong>Channel resmi {school.shortName}</strong>
          </div>
          <div className="glass-tile p-3 t-300">
            <span className="text-[var(--text-muted)] block t-200">Alamat</span>
            <strong>{school.address || "Belum diisi"}</strong>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            <button type="button" onClick={() => navigate("/bantuan")} className="btn btn-ghost btn-sm">
              <Icon name="info" size={13} /> Customer Service &amp; Privasi
            </button>
          </div>
        </section>

        <section className="glass-card p-5 space-y-2.5">
          <h2 className="t-400 font-extrabold">Hari libur</h2>
          {school.holidays?.length ? (
            school.holidays.map((h) => (
              <div key={h} className="glass-tile p-3 t-300">
                {h}
              </div>
            ))
          ) : (
            <p className="glass-tile p-3 t-300 text-[var(--text-muted)]">Belum ada data hari libur.</p>
          )}
        </section>
      </div>

      <section className="glass-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="t-400 font-extrabold">Event &amp; pengumuman</h2>
          <button type="button" onClick={() => navigate("/info")} className="btn btn-ghost btn-sm">
            Buka info sekolah
          </button>
        </div>
        {hydrating ? (
          <SkeletonList rows={2} avatar={false} />
        ) : infoPosts.length === 0 ? (
          <p className="glass-tile p-6 text-center t-300 text-[var(--text-muted)]">Belum ada pengumuman.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 stagger">
            {infoPosts.map((p) => (
              <article key={p.id} className="glass-tile p-3.5 space-y-1">
                <div className="flex items-center justify-between t-200">
                  <span className="font-extrabold uppercase tracking-wide fg-ok">{p.category}</span>
                  <span className="text-[var(--text-muted)]">{p.date}</span>
                </div>
                <h3 className="t-400 font-extrabold">{p.title}</h3>
                <p className="t-300 text-[var(--text-muted)]">{p.body}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="glass-card p-5 space-y-3">
        <h2 className="t-400 font-extrabold">Panduan singkat</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 stagger">
          {[
            { icon: "scan", title: "Scan kartu", body: "Petugas memindai kartu QR siswa di gerbang; jam masuk 06.30." },
            { icon: "users", title: "Mode pulang", body: "Wali kelas menekan mulai pulang; scan berikutnya mencatat jam pulang." },
            { icon: "send", title: "Pengumuman", body: "Admin mengirim info ke semua wali atau satu kelas lewat Telegram." },
            { icon: "clipboard", title: "Rekap", body: "Filter per kelas atau tanggal, lalu ekspor CSV/Excel atau cetak PDF." },
          ].map((item) => (
            <div key={item.title} className="glass-tile p-3.5 space-y-1.5">
              <span className="w-8 h-8 rounded-full inset grid place-items-center">
                <Icon name={item.icon} size={15} />
              </span>
              <div className="t-300 font-bold">{item.title}</div>
              <p className="t-200 text-[var(--text-muted)]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
