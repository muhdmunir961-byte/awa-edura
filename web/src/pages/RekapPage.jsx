import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function RekapPage({ navigate }) {
  const { lang, school, students, classes, attendance, toast } = useEdura();
  const t = useT(lang);
  const [scope, setScope] = useState("ALL");

  const rows = students
    .filter((s) => (scope === "ALL" ? true : s.classId === scope))
    .map((s) => {
      const att = attendance.find((a) => a.studentId === s.id);
      return {
        student: s,
        timeIn: att?.timeIn || "-",
        timeOut: att?.timeOut || "-",
        status: att?.status || "belum scan",
        lateMinutes: att?.lateMinutes || 0,
        note: att?.note || "-",
      };
    });

  const exportCsv = () => {
    const header = ["Nama Siswa", "Kelas", "Jam Masuk", "Jam Pulang", "Status", "Terlambat (Menit)", "Keterangan"];
    const lines = rows.map((r) =>
      [r.student.name, r.student.classId, r.timeIn, r.timeOut, r.status, r.lateMinutes, r.note]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = [header.join(","), ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-absensi-${scope.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("File CSV rekap diunduh.");
  };

  return (
    <AppShell route="/rekap" navigate={navigate} title={t("rekapTitle")} subtitle={t("rekapSub")}>
      <section className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <GlassSelect
          value={scope}
          onChange={setScope}
          className="w-52"
          options={[{ value: "ALL", label: "Seluruh Sekolah (1A–6B)" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
        />
        <div className="flex gap-2">
          <button type="button" onClick={exportCsv} className="bg-[var(--accent)] text-[var(--accent-ink)] rounded-full px-4 py-2 text-[12px] font-extrabold cursor-pointer">
            Export CSV / Excel
          </button>
          <button type="button" onClick={() => window.print()} className="glass-tile rounded-full px-4 py-2 text-[12px] font-bold cursor-pointer">
            Cetak PDF
          </button>
        </div>
      </section>

      <section className="glass-card p-5 overflow-x-auto">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[15px] font-extrabold">
            {school.name} — {scope === "ALL" ? "Semua Kelas" : `Kelas ${scope}`}
          </h3>
          <span className="text-[11.5px] font-semibold text-[var(--text-muted)]">{rows.length} siswa</span>
        </div>

        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-[var(--glass-border)] text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
              <th className="py-2.5 pr-3">Siswa</th>
              <th className="py-2.5 px-3">Kelas</th>
              <th className="py-2.5 px-3">Masuk</th>
              <th className="py-2.5 px-3">Pulang</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 pl-3">Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const idx = students.findIndex((s) => s.id === r.student.id);
              return (
                <tr key={r.student.id} className="border-b border-white/5 last:border-none">
                  <td className="py-3 pr-3">
                    <div className="flex items-center gap-2.5">
                      <StudentPortrait index={idx} name={r.student.name} photoUrl={r.student.photoUrl} className="w-9 h-9 shrink-0" />
                      <span className="font-bold">{r.student.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-3 font-semibold">{r.student.classId}</td>
                  <td className="py-3 px-3 tabular-nums">{r.timeIn}</td>
                  <td className="py-3 px-3 tabular-nums">{r.timeOut}</td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                        r.status === "hadir"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : r.status === "terlambat"
                          ? "bg-amber-500/20 text-amber-300"
                          : "glass-tile"
                      }`}
                    >
                      {r.status === "terlambat" ? `Terlambat ${r.lateMinutes}m` : r.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 pl-3 text-[12px] text-[var(--text-muted)]">{r.note}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </AppShell>
  );
}
