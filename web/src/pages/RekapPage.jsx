import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { isoDate, useEdura, wibNow } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { statusBadge } from "../lib/stats";

const STATUS_OPTIONS = [
  { value: "ALL", label: "Semua status" },
  { value: "hadir", label: "Hadir" },
  { value: "terlambat", label: "Terlambat" },
  { value: "izin", label: "Izin" },
  { value: "sakit", label: "Sakit" },
  { value: "alpa", label: "Alpa" },
  { value: "belum", label: "Belum scan" },
];

export default function RekapPage({ navigate }) {
  const { lang, school, students, classes, history, toast, hydrating, offline, syncPending } = useEdura();
  const t = useT(lang);
  const [scope, setScope] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [date, setDate] = useState(() => isoDate());

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students
      .filter((s) => (scope === "ALL" ? true : s.classId === scope))
      .map((s) => {
        const rec = history.find((a) => a.studentId === s.id && a.date === date) || null;
        return {
          student: s,
          timeIn: rec?.timeIn || "-",
          timeOut: rec?.timeOut || "-",
          status: rec?.status || "belum",
          lateMinutes: rec?.lateMinutes || 0,
          note: rec?.note || "-",
          time: rec?.timeIn ? Number(rec.timeIn.replace(".", "")) : 0,
        };
      })
      .filter((r) => (statusFilter === "ALL" ? true : r.status === statusFilter))
      .filter((r) => (q ? `${r.student.name} ${r.student.classId}`.toLowerCase().includes(q) : true))
      .sort((a, b) => a.student.classId.localeCompare(b.student.classId) || a.student.name.localeCompare(b.student.name));
  }, [students, history, scope, statusFilter, query, date]);

  const counts = useMemo(() => {
    const base = { hadir: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, belum: 0 };
    rows.forEach((r) => {
      base[r.status] = (base[r.status] || 0) + 1;
    });
    return base;
  }, [rows]);

  const exportCsv = () => {
    const header = ["Nama Siswa", "Kelas", "Tanggal", "Jam Masuk", "Jam Pulang", "Status", "Terlambat (Menit)", "Keterangan"];
    const lines = rows.map((r) =>
      [r.student.name, r.student.classId, date, r.timeIn, r.timeOut, r.status, r.lateMinutes, r.note]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    // BOM so Excel reads UTF-8 names correctly
    const csv = `\uFEFF${[header.join(","), ...lines].join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-absensi-${scope.toLowerCase()}-${date}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast(`${rows.length} baris diekspor ke CSV.`, "ok");
  };

  const dateLabel = (() => {
    const [y, m, d] = date.split("-").map(Number);
    if (!y) return date;
    const dt = wibNow(new Date(y, m - 1, d));
    return dt.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  })();

  return (
    <AppShell route="/rekap" navigate={navigate} title={t("rekapTitle")} subtitle={t("rekapSub")}>
      <section className="glass-card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari siswa…"
            aria-label="Cari siswa"
            className="glass-input rounded-2xl px-4 py-2.5 t-300 flex-1 min-w-[160px]"
          />
          <GlassSelect value={scope} onChange={setScope} className="w-52" ariaLabel="Cakupan kelas" options={[{ value: "ALL", label: "Seluruh sekolah" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]} />
          <GlassSelect value={statusFilter} onChange={setStatusFilter} className="w-40" ariaLabel="Filter status" options={STATUS_OPTIONS} />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Tanggal rekap" className="glass-input rounded-2xl px-3.5 py-2.5 t-300" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(counts).map(([k, v]) => (
              <span key={k} className={`badge num ${statusBadge(k)}`}>
                {k} {v}
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={exportCsv} disabled={!rows.length} className="btn btn-primary btn-sm">
              <Icon name="download" size={14} /> Export CSV / Excel
            </button>
            <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm">
              <Icon name="printer" size={14} /> Cetak PDF
            </button>
          </div>
        </div>
      </section>

      <section className="glass-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="t-400 font-extrabold">
            {school.name} — {scope === "ALL" ? "semua kelas" : `kelas ${scope}`}
          </h2>
          <span className="t-200 num text-[var(--text-muted)]">
            {dateLabel} · {rows.length} siswa
          </span>
        </div>

        {hydrating ? (
          <SkeletonList rows={6} />
        ) : rows.length === 0 ? (
          <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Tidak ada baris untuk filter ini.</p>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="data-table min-w-[640px]">
              <caption className="sr-only">Rekap absensi {dateLabel}</caption>
              <thead>
                <tr>
                  <th scope="col">Siswa</th>
                  <th scope="col">Kelas</th>
                  <th scope="col">Masuk</th>
                  <th scope="col">Pulang</th>
                  <th scope="col">Status</th>
                  <th scope="col">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const idx = students.findIndex((s) => s.id === r.student.id);
                  return (
                    <tr key={r.student.id}>
                      <td>
                        <span className="flex items-center gap-2.5">
                          <StudentPortrait index={idx} name={r.student.name} photoUrl={r.student.photoUrl} className="w-9 h-9 shrink-0" />
                          <span className="font-bold">{r.student.name}</span>
                        </span>
                      </td>
                      <td className="font-semibold num">{r.student.classId}</td>
                      <td className="num">{r.timeIn}</td>
                      <td className="num">{r.timeOut}</td>
                      <td>
                        <span className={`badge ${statusBadge(r.status)}`}>
                          {r.status === "terlambat" ? `Terlambat ${r.lateMinutes}m` : r.status}
                        </span>
                      </td>
                      <td className="t-200 text-[var(--text-muted)] max-w-[220px] truncate" title={r.note}>
                        {r.note}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {(offline || syncPending > 0) && (
          <p className="t-200 text-[var(--text-muted)] mt-3">
            {offline ? "Server tidak terjangkau — rekap dari data lokal." : `${syncPending} perubahan belum terkirim ke server.`}
          </p>
        )}
      </section>
    </AppShell>
  );
}
