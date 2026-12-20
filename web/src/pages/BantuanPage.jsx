import React from "react";
import AppShell from "../components/AppShell";
import Icon from "../components/Icon";
import { L, useT } from "../i18n/translations";
import { useEdura } from "../store/eduraStore";

/* Halaman Bantuan, Customer Service AWA & Kebijakan Privasi.
   Dapat dibuka dari layar login, Pengaturan, dan halaman Info. */
export default function BantuanPage({ navigate }) {
  const { lang, school } = useEdura();
  const t = useT(lang);
  const email = school.supportEmail || "";
  const phone = school.supportPhone || "";
  const hours = school.supportHours || "";
  const waDigits = phone.replace(/[^\d+]/g, "").replace(/^\+/, "");
  const updated = school.privacyUpdatedAt || "";

  const sections = [
    {
      title: L(lang, "Data yang kami kumpulkan", "Data we collect"),
      items: [
        L(lang, "Identitas siswa: nama, kelas, tanggal lahir, foto (opsional), status, dan kode QR kartu pelajar.", "Student identity: name, class, date of birth, optional photo, status, and student-card QR code."),
        L(lang, "Data wali murid: nama, hubungan, nomor HP, dan handle Telegram (opsional).", "Guardian data: name, relation, phone number, and optional Telegram handle."),
        L(lang, "Kehadiran: jam masuk, jam pulang, status izin/sakit/alpa, koreksi wali kelas, dan catatan.", "Attendance: check-in/out time, excused/sick/absent status, homeroom corrections, and notes."),
        L(lang, "Akademik: nilai, tugas, pengumpulan tugas, rapor, merit/apresiasi, dan surat izin.", "Academics: grades, assignments, submissions, report cards, merits, and leave letters."),
        L(lang, "Akun & integrasi: email/username akun, peran, audit log, serta chat ID Telegram yang ditautkan.", "Accounts & integrations: account email/username, role, audit log, and linked Telegram chat ID."),
        L(lang, "Dokumentasi sekolah: pengumuman, info, galeri foto, kegiatan, dan data TV sekolah.", "School documentation: announcements, info posts, photo gallery, activities, and school TV data."),
      ],
    },
    {
      title: L(lang, "Tujuan penggunaan", "How we use data"),
      items: [
        L(lang, "Mencatat absensi QR, mengirim notifikasi kehadiran kepada wali murid, dan menampilkan dashboard sekolah.", "Recording QR attendance, sending attendance notifications to guardians, and showing the school dashboard."),
        L(lang, "Mengelola tugas, penilaian, rapor, surat izin, kegiatan, dan merit siswa.", "Managing assignments, grading, report cards, leave letters, activities, and student merits."),
        L(lang, "Menjalankan asisten Edura AI dan perintah bot Telegram sesuai peran akun yang tertaut.", "Running the Edura AI assistant and Telegram bot commands according to the linked account role."),
        L(lang, "Membuat backup berkala untuk pemulihan bencana dan audit perubahan oleh admin.", "Creating periodic backups for disaster recovery and logging changes for admin audit."),
      ],
    },
    {
      title: L(lang, "Akses & keamanan", "Access & security"),
      items: [
        L(lang, "Akses dibatasi per peran: wali murid hanya melihat anaknya, wali kelas hanya kelasnya, petugas gerbang hanya mencatat kehadiran.", "Access is role-scoped: guardians see only their child, homeroom teachers only their class, gate staff only record attendance."),
        L(lang, "Sesi memakai cookie HttpOnly, token CSRF, rate limit login, dan pencatatan percobaan masuk.", "Sessions use HttpOnly cookies, CSRF tokens, login rate limiting, and sign-in attempt auditing."),
        L(lang, "Rahasia integrasi (token bot, kunci AI) disimpan terenkripsi di server dan tidak pernah dikirim ke browser peran non-owner.", "Integration secrets (bot token, AI keys) are encrypted at rest and never sent to non-owner browsers."),
        L(lang, "Data disimpan di database Turso milik sekolah dan dicadangkan otomatis setiap hari (7 snapshot terakhir).", "Data is stored in the school's Turso database and backed up automatically every day (last 7 snapshots)."),
      ],
    },
    {
      title: L(lang, "Berbagi dengan pihak ketiga", "Third-party sharing"),
      items: [
        L(lang, "Kami tidak menjual data siswa. Data hanya diproses oleh layanan infrastruktur yang diperlukan: hosting (Cloudflare/Coolify), database (Turso), dan Telegram bila akun ditautkan atau pengumuman dikirim.", "We never sell student data. Data is processed only by required infrastructure providers: hosting (Cloudflare/Coolify), database (Turso), and Telegram when an account is linked or announcements are sent."),
        L(lang, "Setiap sekolah memakai database dan deployment terpisah sehingga data antar sekolah tidak bercampur.", "Each school uses a separate database and deployment so data never mixes between schools."),
      ],
    },
    {
      title: L(lang, "Data anak & persetujuan orang tua", "Children's data & parental consent"),
      items: [
        L(lang, "Sekolah bertanggung jawab memperoleh persetujuan orang tua/wali sebelum memakai aplikasi untuk data siswa.", "The school is responsible for obtaining parental/guardian consent before using the app with student data."),
        L(lang, "Orang tua dapat meminta salinan, koreksi, atau penghapusan data anak melalui wali kelas atau admin sekolah.", "Parents may request a copy, correction, or deletion of their child's data through the homeroom teacher or school admin."),
      ],
    },
    {
      title: L(lang, "Hak & masa simpan", "Rights & retention"),
      items: [
        L(lang, "Data sekolah disimpan selama tahun ajaran berjalan dan dapat dibersihkan oleh owner sekolah kapan saja melalui Pengaturan → Bersihkan data.", "School data is kept during the academic year and can be cleared by the school owner anytime via Settings → Clear data."),
        L(lang, "Audit log dibatasi 1.500 entri terbaru; backup disimpan maksimal 7 snapshot terakhir.", "The audit log keeps the latest 1,500 entries; backups keep at most the last 7 snapshots."),
        L(lang, "Permintaan akses, koreksi, atau penghapusan dapat dikirim ke kontak customer service di bawah.", "Access, correction, or deletion requests can be sent to the customer service contact below."),
      ],
    },
  ];

  return (
    <AppShell
      route="/bantuan"
      navigate={navigate}
      title={L(lang, "Bantuan, Customer Service & Privasi", "Help, Customer Service & Privacy")}
      subtitle={L(lang, "Kontak tim AWA Teknologi dan kebijakan privasi data sekolah.", "AWA Teknologi team contact and school data privacy policy.")}
      actions={
        <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost btn-sm">
          <Icon name="chevronRight" size={14} style={{ transform: "rotate(180deg)" }} /> {L(lang, "Kembali", "Back")}
        </button>
      }
    >
      <section className="glass-card p-5 space-y-3" aria-label="Customer service AWA">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="t-200 font-extrabold uppercase tracking-wide fg-ok">Customer Service</span>
            <h2 className="t-500 font-extrabold">PT AWA Teknologi Indonesia</h2>
            <p className="t-300 text-[var(--text-muted)] max-w-[60ch]">
              {L(
                lang,
                "Butuh bantuan teknis, kendala akun, atau pertanyaan implementasi? Hubungi tim customer service AWA.",
                "Need technical help, account issues, or implementation questions? Contact the AWA customer service team."
              )}
            </p>
          </div>
          <span className="badge badge-ok">{L(lang, "Bantuan resmi", "Official support")}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 stagger">
          <div className="glass-tile p-3.5 space-y-1">
            <span className="t-200 text-[var(--text-muted)] block">{L(lang, "Email", "Email")}</span>
            {email ? (
              <a href={`mailto:${email}`} className="t-300 font-extrabold fg-accent break-all">{email}</a>
            ) : (
              <strong className="t-300 text-[var(--text-muted)]">{L(lang, "Belum diatur di Pengaturan", "Not set in Settings yet")}</strong>
            )}
          </div>
          <div className="glass-tile p-3.5 space-y-1">
            <span className="t-200 text-[var(--text-muted)] block">{L(lang, "WhatsApp / Telepon", "WhatsApp / Phone")}</span>
            {phone ? (
              <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer" className="t-300 font-extrabold fg-accent break-all">{phone}</a>
            ) : (
              <strong className="t-300 text-[var(--text-muted)]">{L(lang, "Belum diatur", "Not set")}</strong>
            )}
          </div>
          <div className="glass-tile p-3.5 space-y-1">
            <span className="t-200 text-[var(--text-muted)] block">{L(lang, "Jam layanan", "Support hours")}</span>
            <strong className="t-300">{hours || L(lang, "Senin–Jumat, 08.00–17.00 WIB", "Monday–Friday, 08.00–17.00 WIB")}</strong>
          </div>
        </div>
        {email && (
          <a href={`mailto:${email}?subject=EDURA%20-%20Bantuan%20Sekolah`} className="btn btn-primary btn-sm w-fit">
            <Icon name="send" size={14} /> {L(lang, "Kirim email ke CS AWA", "Email AWA support")}
          </a>
        )}
      </section>

      <section className="glass-card p-5 space-y-3" aria-label="Kebijakan privasi">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="t-200 font-extrabold uppercase tracking-wide fg-accent">{L(lang, "Kebijakan Privasi", "Privacy Policy")}</span>
            <h2 className="t-500 font-extrabold">{L(lang, "Perlindungan Data Sekolah & Siswa", "School & Student Data Protection")}</h2>
          </div>
          <span className="badge badge-muted">
            {updated ? `${L(lang, "Diperbarui", "Updated")} ${updated}` : L(lang, "Berlaku sejak 2026", "Effective 2026")}
          </span>
        </div>
        <p className="t-300 text-[var(--text-muted)] max-w-[75ch]">
          {L(
            lang,
            "Kebijakan ini menjelaskan bagaimana aplikasi EDURA (dikelola sekolah bersama PT AWA Teknologi Indonesia) mengumpulkan, memakai, melindungi, dan menyimpan data warga sekolah.",
            "This policy explains how the EDURA app (operated by the school together with PT AWA Teknologi Indonesia) collects, uses, protects, and retains school community data."
          )}
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sections.map((sec) => (
            <article key={sec.title} className="glass-tile p-4 space-y-2">
              <h3 className="t-400 font-extrabold">{sec.title}</h3>
              <ul className="space-y-1.5">
                {sec.items.map((item, i) => (
                  <li key={i} className="t-200 text-[var(--text-muted)] flex gap-2">
                    <span className="fg-accent shrink-0">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <div className="glass-tile p-4 space-y-1.5">
          <h3 className="t-400 font-extrabold">{L(lang, "Kontak privasi", "Privacy contact")}</h3>
          <p className="t-300 text-[var(--text-muted)]">
            {email
              ? L(lang, `Pertanyaan tentang data siswa dapat dikirim ke ${email}.`, `Questions about student data can be sent to ${email}.`)
              : L(lang, "Kontak privasi belum diatur oleh owner sekolah. Silakan hubungi admin sekolah terlebih dahulu.", "The privacy contact has not been set by the school owner yet. Please contact the school admin first.")}
          </p>
        </div>
      </section>
    </AppShell>
  );
}
