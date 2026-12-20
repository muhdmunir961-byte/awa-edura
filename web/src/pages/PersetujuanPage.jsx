import React from "react";
import AppShell from "../components/AppShell";
import Icon from "../components/Icon";
import { L } from "../i18n/translations";
import { useEdura } from "../store/eduraStore";

/* Surat persetujuan orang tua/wali untuk penggunaan aplikasi EDURA di sekolah.
   Bisa dicetak / disimpan PDF lewat dialog cetak browser. */
export default function PersetujuanPage({ navigate }) {
  const { lang, school } = useEdura();
  const today = new Date().toLocaleDateString(lang === "en" ? "en-GB" : "id-ID", { day: "numeric", month: "long", year: "numeric" });

  const points = [
    L(lang, "Saya memberikan izin kepada sekolah untuk menggunakan aplikasi EDURA guna mencatat kehadiran anak saya melalui kartu QR.", "I give the school permission to use the EDURA app to record my child's attendance via QR card."),
    L(lang, "Data akademik (nilai, tugas, rapor), catatan merit/apresiasi, surat izin, dan foto kegiatan anak dapat disimpan dan ditampilkan kepada saya sebagai wali murid.", "My child's academic data (grades, assignments, report cards), merit notes, leave letters, and activity photos may be stored and shown to me as guardian."),
    L(lang, "Saya memahami data dapat dikirim melalui Telegram atau WhatsApp ke akun yang saya tautkan, dan saya dapat memutus tautan tersebut kapan saja.", "I understand data may be sent via Telegram or WhatsApp to the account I link, and I can unlink it at any time."),
    L(lang, "Saya dapat meminta salinan, koreksi, atau penghapusan data anak saya melalui wali kelas atau admin sekolah.", "I may request a copy, correction, or deletion of my child's data through the homeroom teacher or school admin."),
    L(lang, "Saya memahami kebijakan privasi aplikasi EDURA yang dikelola sekolah bersama PT AWA Teknologi Indonesia.", "I understand the EDURA privacy policy operated by the school together with PT AWA Teknologi Indonesia."),
  ];

  return (
    <AppShell
      route="/persetujuan"
      navigate={navigate}
      title={L(lang, "Surat Persetujuan Orang Tua / Wali", "Parent / Guardian Consent Letter")}
      subtitle={L(lang, "Template resmi sekolah untuk penggunaan aplikasi EDURA.", "Official school template for using the EDURA app.")}
      actions={
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => navigate("/bantuan")} className="btn btn-ghost btn-sm">
            <Icon name="chevronRight" size={14} style={{ transform: "rotate(180deg)" }} /> {L(lang, "Bantuan", "Help")}
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
            <Icon name="printer" size={14} /> {L(lang, "Cetak / Simpan PDF", "Print / Save PDF")}
          </button>
        </div>
      }
    >
      <article className="glass-card p-6 sm:p-8 space-y-5 max-w-[820px] mx-auto leading-relaxed">
        <header className="text-center border-b border-[var(--border-soft)] pb-4 space-y-1">
          <h2 className="t-600 font-extrabold tracking-tight uppercase">{school.name || "Sekolah"}</h2>
          <p className="t-200 text-[var(--text-muted)]">PT AWA Teknologi Indonesia · Aplikasi EDURA</p>
          <h3 className="t-500 font-extrabold pt-2">{L(lang, "SURAT PERSETUJUAN ORANG TUA / WALI MURID", "PARENT / GUARDIAN CONSENT LETTER")}</h3>
          <p className="t-200 text-[var(--text-muted)]">{L(lang, "Nomor: ......../EDURA/......../20....", "No.: ......../EDURA/......../20....")}</p>
        </header>

        <p className="t-300">
          {L(
            lang,
            `Yang bertanda tangan di bawah ini, orang tua/wali dari siswa di ${school.name || "sekolah ini"}, dengan ini menyatakan persetujuan penggunaan aplikasi EDURA untuk tahun ajaran berjalan (${today}).`,
            `The undersigned, parent/guardian of a student at ${school.name || "this school"}, hereby consents to the use of the EDURA application for the current academic year (${today}).`
          )}
        </p>

        <section className="glass-tile p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 t-300">
          <div><span className="t-200 text-[var(--text-muted)] block">{L(lang, "Nama Siswa", "Student Name")}</span><span className="border-b border-dashed border-[var(--border-strong)] block h-7" /></div>
          <div><span className="t-200 text-[var(--text-muted)] block">{L(lang, "Kelas", "Class")}</span><span className="border-b border-dashed border-[var(--border-strong)] block h-7" /></div>
          <div><span className="t-200 text-[var(--text-muted)] block">{L(lang, "Nama Orang Tua / Wali", "Parent / Guardian Name")}</span><span className="border-b border-dashed border-[var(--border-strong)] block h-7" /></div>
          <div><span className="t-200 text-[var(--text-muted)] block">{L(lang, "Hubungan dengan Siswa", "Relationship")}</span><span className="border-b border-dashed border-[var(--border-strong)] block h-7" /></div>
          <div><span className="t-200 text-[var(--text-muted)] block">{L(lang, "Nomor HP / WhatsApp", "Phone / WhatsApp")}</span><span className="border-b border-dashed border-[var(--border-strong)] block h-7" /></div>
          <div><span className="t-200 text-[var(--text-muted)] block">{L(lang, "Alamat Email", "Email Address")}</span><span className="border-b border-dashed border-[var(--border-strong)] block h-7" /></div>
        </section>

        <section className="space-y-2">
          <h4 className="t-400 font-extrabold">{L(lang, "Ketentuan yang disetujui:", "Terms agreed:")}</h4>
          <ol className="space-y-2 list-decimal pl-5 t-300">
            {points.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ol>
        </section>

        <p className="t-200 text-[var(--text-muted)]">
          {L(
            lang,
            "Persetujuan ini bersifat sukarela dan dapat dicabut sewaktu-waktu secara tertulis kepada sekolah. Data anak akan dijaga kerahasiaannya dan hanya digunakan untuk kepentingan pendidikan.",
            "This consent is voluntary and may be withdrawn at any time in writing to the school. The child's data will be kept confidential and used only for educational purposes."
          )}
        </p>

        <section className="grid grid-cols-2 gap-6 pt-4 t-300">
          <div className="space-y-1 text-center">
            <p>{L(lang, "Orang Tua / Wali", "Parent / Guardian")}</p>
            <div className="h-20" />
            <p className="border-t border-[var(--border-strong)] pt-1 font-bold">(.............................................)</p>
          </div>
          <div className="space-y-1 text-center">
            <p>{school.name || "Sekolah"}, {today}</p>
            <p>{L(lang, "Kepala Sekolah / Wali Kelas", "Principal / Homeroom Teacher")}</p>
            <div className="h-16" />
            <p className="border-t border-[var(--border-strong)] pt-1 font-bold">(.............................................)</p>
          </div>
        </section>
      </article>
    </AppShell>
  );
}
