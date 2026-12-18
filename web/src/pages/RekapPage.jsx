import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { isoDate, useEdura, wibNow } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { recapRows, tallyStatuses } from "../lib/stats";

const RANGES = [
  { value: "today", label: "Hari ini" },
  { value: "7d", label: "7 hari" },
  { value: "30d", label: "30 hari" },
  { value: "month", label: "Bulan ini" },
  { value: "custom", label: "Rentang pilihan" },
];

const SORTS = [
  { value: "class", label: "Urut kelas & nama" },
  { value: "lowest", label: "Kehadiran terendah dulu" },
  { value: "highest", label: "Kehadiran tertinggi dulu" },
  { value: "alpa", label: "Alpa terbanyak dulu" },
];

function shiftDate(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = wibNow(new Date(y, m - 1, d));
  dt.setDate(dt.getDate() + days);
  return isoDate(dt);
}

function fmtDate(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y) return iso;
  return wibNow(new Date(y, m - 1, d)).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function pctBadge(pct) {
  if (pct === null) return "badge-muted";
  if (pct >= 90) return "badge-ok";
  if (pct >= 75) return "badge-warn";
  return "badge-danger";
}

export default function RekapPage({ navigate }) {
  const { lang, school, students, classes, history, toast, hydrating, offline, syncPending } = useEdura();
  const t = useT(lang);

  const today = isoDate();
  const [rangeKey, setRangeKey] = useState("today");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [scope, setScope] = useState("ALL");
  const [sortBy, setSortBy] = useState("class");
  const [query, setQuery] = useState("");

  // keep the explicit dates in sync with the shortcut until the user edits them
  const applyRange = (key) => {
    setRangeKey(key);
    if (key === "today") {
      setFrom(today);
      setTo(today);
    } else if (key === "7d") {
      setFrom(shiftDate(today, -6));
      setTo(today);
    } else if (key === "30d") {
      setFrom(shiftDate(today, -29));
      setTo(today);
    } else if (key === "month") {
      setFrom(`${today.slice(0, 7)}-01`);
      setTo(today);
    }
  };

  const setCustom = (patch) => {
    setRangeKey("custom");
    if (patch.from !== undefined) setFrom(patch.from);
    if (patch.to !== undefined) setTo(patch.to);
  };

  const safeFrom = from && to && from > to ? to : from;
  const safeTo = from && to && from > to ? from : to;

  const allRows = useMemo(() => recapRows(students, history, { from: safeFrom, to: safeTo, classId: scope === "ALL" ? "" : scope }), [students, history, safeFrom, safeTo, scope]);

  const totals = useMemo(() => tallyStatuses(allRows), [allRows]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = allRows.filter((r) => (q ? `${r.student.name} ${r.student.classId}`.toLowerCase().includes(q) : true));
    const sorted = [...filtered];
    if (sortBy === "lowest") sorted.sort((a, b) => (a.percent ?? 101) - (b.percent ?? 101) || a.student.name.localeCompare(b.student.name));
    else if (sortBy === "highest") sorted.sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1) || a.student.name.localeCompare(b.student.name));
    else if (sortBy === "alpa") sorted.sort((a, b) => b.alpa - a.alpa || (a.percent ?? 101) - (b.percent ?? 101));
    else sorted.sort((a, b) => a.student.classId.localeCompare(b.student.classId) || a.student.name.localeCompare(b.student.name));
    return sorted;
  }, [allRows, query, sortBy]);

  const classRows = useMemo(() => {
    const ids = Array.from(new Set(allRows.map((r) => r.student.classId))).sort();
    return ids.map((id) => {
      const list = allRows.filter((r) => r.student.classId === id);
      return { classId: id, count: list.length, ...tallyStatuses(list) };
    });
  }, [allRows]);

  const rangeLabel = safeFrom === safeTo ? fmtDate(safeFrom) : `${fmtDate(safeFrom)} – ${fmtDate(safeTo)}`;
  const scopeLabel = scope === "ALL" ? "semua kelas" : `kelas ${scope}`;
  const hasData = totals.total > 0;

  const exportCsv = () => {
    const header = ["Nama Siswa", "Kelas", "Rentang", "Hadir", "Terlambat", "Izin", "Sakit", "Alpa", "Total Catatan", "% Hadir"];
    const lines = rows.map((r) =>
      [r.student.name, r.student.classId, rangeLabel, r.hadir, r.terlambat, r.izin, r.sakit, r.alpa, r.total, r.percent === null ? "" : r.percent]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(",")
    );
    const csv = `\uFEFF${[header.join(","), ...lines].join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rekap-absensi-${scope.toLowerCase()}-${safeFrom}_${safeTo}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast(`${rows.length} baris diekspor ke CSV (${rangeLabel}).`, "ok");
  };

  return (
    <AppShell route="/rekap" navigate={navigate} title={t("rekapTitle")} subtitle={t("rekapSub")}>
      {/* What this page is for */}
      <section className="glass-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-[70ch]">
            <span className="t-200 font-extrabold uppercase tracking-wide fg-ok">Laporan kehadiran siap pakai</span>
            <h2 className="t-500 font-extrabold">Pilih rentang tanggal → lihat rekap → ekspor atau cetak</h2>
            <p className="t-300 text-[var(--text-muted)] mt-1">
              Rekap dipakai untuk rapat guru, laporan dinas, dan arsip wali kelas. Semua angka dihitung dari catatan
              absensi nyata; hari tanpa catatan tidak dihitung (persentase kosong, bukan 0%).
            </p>
          </div>
          <div className="flex flex-wrap gap-2 no-print">
            <button type="button" onClick={exportCsv} disabled={!rows.length} className="btn btn-primary btn-sm">
              <Icon name="download" size={14} /> Export CSV / Excel
            </button>
            <button type="button" onClick={() => window.print()} disabled={!rows.length} className="btn btn-ghost btn-sm">
              <Icon name="printer" size={14} /> Cetak / PDF
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 no-print" role="group" aria-label="Pintasan rentang tanggal">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => applyRange(r.value)}
              aria-pressed={rangeKey === r.value}
              className={`px-3 py-2 rounded-full t-200 font-bold cursor-pointer transition ${
                rangeKey === r.value ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 no-print">
          <div>
            <label htmlFor="rekap-from" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Dari tanggal
            </label>
            <input id="rekap-from" type="date" value={from} max={to || undefined} onChange={(e) => setCustom({ from: e.target.value })} className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300 num" />
          </div>
          <div>
            <label htmlFor="rekap-to" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Sampai tanggal
            </label>
            <input id="rekap-to" type="date" value={to} min={from || undefined} onChange={(e) => setCustom({ to: e.target.value })} className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300 num" />
          </div>
          <div>
            <label htmlFor="rekap-scope" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Kelas
            </label>
            <GlassSelect
              id="rekap-scope"
              value={scope}
              onChange={setScope}
              className="w-full"
              ariaLabel="Cakupan kelas"
              options={[{ value: "ALL", label: "Seluruh sekolah" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]}
            />
          </div>
          <div>
            <label htmlFor="rekap-sort" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
              Urutkan siswa
            </label>
            <GlassSelect id="rekap-sort" value={sortBy} onChange={setSortBy} className="w-full" ariaLabel="Urutkan" options={SORTS} />
          </div>
        </div>

        {from && to && from > to && (
          <p role="alert" className="badge badge-warn w-full justify-start py-2 px-3">
            <Icon name="alert" size={12} /> Tanggal "dari" lebih besar dari "sampai" — urutannya ditukar otomatis.
          </p>
        )}

        {/* Print-only heading */}
        <div className="hidden print:block">
          <h1 className="t-600 font-extrabold">{school.name}</h1>
          <p className="t-300">
            Rekap kehadiran · {scopeLabel} · {rangeLabel}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { key: "hadir", label: "Hadir", value: totals.hadir, cls: "fg-ok" },
            { key: "terlambat", label: "Terlambat", value: totals.terlambat, cls: "fg-warn" },
            { key: "izin", label: "Izin", value: totals.izin, cls: "" },
            { key: "sakit", label: "Sakit", value: totals.sakit, cls: "" },
            { key: "alpa", label: "Alpa", value: totals.alpa, cls: "fg-danger" },
          ].map((s) => (
            <div key={s.key} className="glass-tile p-3">
              <span className="t-200 text-[var(--text-muted)] block">{s.label}</span>
              <strong className={`t-500 num block ${s.cls}`}>{s.value}</strong>
            </div>
          ))}
        </div>

        <p className="t-200 text-[var(--text-muted)]">
          {hasData
            ? `${rangeLabel} · ${scopeLabel} · ${allRows.length} siswa · ${totals.total} catatan absensi · kehadiran keseluruhan ${totals.percent}%`
            : `${rangeLabel} · ${scopeLabel} · belum ada catatan absensi pada rentang ini.`}
        </p>
      </section>

      {/* Per class */}
      <section className="glass-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="t-400 font-extrabold">Rekap per kelas</h2>
          <span className="t-200 num text-[var(--text-muted)]">{classRows.length} kelas</span>
        </div>
        {hydrating ? (
          <SkeletonList rows={4} avatar={false} />
        ) : classRows.length === 0 ? (
          <p className="glass-tile p-6 text-center t-300 text-[var(--text-muted)]">Belum ada siswa aktif pada cakupan ini.</p>
        ) : (
          <>
            <div className="overflow-x-auto scroll-thin hidden sm:block">
              <table className="data-table min-w-[720px]">
                <caption className="sr-only">Rekap kehadiran per kelas, {rangeLabel}</caption>
                <thead>
                  <tr>
                    <th scope="col">Kelas</th>
                    <th scope="col" className="text-right">Siswa</th>
                    <th scope="col" className="text-right">Hadir</th>
                    <th scope="col" className="text-right">Terlambat</th>
                    <th scope="col" className="text-right">Izin</th>
                    <th scope="col" className="text-right">Sakit</th>
                    <th scope="col" className="text-right">Alpa</th>
                    <th scope="col">Kehadiran</th>
                  </tr>
                </thead>
                <tbody>
                  {classRows.map((c) => (
                    <tr key={c.classId}>
                      <td className="font-bold">Kelas {c.classId}</td>
                      <td className="num text-right">{c.count}</td>
                      <td className="num text-right">{c.hadir}</td>
                      <td className="num text-right">{c.terlambat}</td>
                      <td className="num text-right">{c.izin}</td>
                      <td className="num text-right">{c.sakit}</td>
                      <td className="num text-right">{c.alpa}</td>
                      <td>
                        <span className="flex items-center gap-2 min-w-[120px]">
                          <span className="flex-1 h-2 rounded-full bg-[var(--surface-2)] overflow-hidden" aria-hidden="true">
                            <span className="block h-full rounded-full bg-[var(--ok)]" style={{ width: `${c.percent ?? 0}%` }} />
                          </span>
                          <span className={`badge num ${pctBadge(c.percent)}`}>{c.percent === null ? "—" : `${c.percent}%`}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="sm:hidden space-y-2">
              {classRows.map((c) => (
                <li key={c.classId} className="glass-tile p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="t-300">Kelas {c.classId}</strong>
                    <span className={`badge num ${pctBadge(c.percent)}`}>{c.percent === null ? "—" : `${c.percent}%`}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 t-200 text-[var(--text-muted)]">
                    <span className="num">{c.count} siswa</span>
                    <span>· Hadir {c.hadir}</span>
                    <span>· Terlambat {c.terlambat}</span>
                    <span>· Izin {c.izin}</span>
                    <span>· Sakit {c.sakit}</span>
                    <span>· Alpa {c.alpa}</span>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* Per student */}
      <section className="glass-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="t-400 font-extrabold">Rekap per siswa</h2>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama siswa…"
            aria-label="Cari siswa"
            className="glass-input rounded-full px-4 py-2 t-200 w-full sm:w-56 no-print"
          />
        </div>

        {hydrating ? (
          <SkeletonList rows={6} />
        ) : rows.length === 0 ? (
          <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">
            Tidak ada siswa yang cocok dengan filter ini.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto scroll-thin hidden md:block">
              <table className="data-table min-w-[780px]">
                <caption className="sr-only">
                  Rekap kehadiran per siswa, {scopeLabel}, {rangeLabel}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Siswa</th>
                    <th scope="col">Kelas</th>
                    <th scope="col" className="text-right">Hadir</th>
                    <th scope="col" className="text-right">Terlambat</th>
                    <th scope="col" className="text-right">Izin</th>
                    <th scope="col" className="text-right">Sakit</th>
                    <th scope="col" className="text-right">Alpa</th>
                    <th scope="col">Kehadiran</th>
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
                        <td className="num font-semibold">{r.student.classId}</td>
                        <td className="num text-right">{r.hadir}</td>
                        <td className="num text-right">{r.terlambat}</td>
                        <td className="num text-right">{r.izin}</td>
                        <td className="num text-right">{r.sakit}</td>
                        <td className={`num text-right ${r.alpa > 0 ? "fg-danger font-bold" : ""}`}>{r.alpa}</td>
                        <td>
                          <span className={`badge num ${pctBadge(r.percent)}`}>{r.percent === null ? "belum ada data" : `${r.percent}%`}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="md:hidden space-y-2">
              {rows.map((r) => {
                const idx = students.findIndex((s) => s.id === r.student.id);
                return (
                  <li key={r.student.id} className="glass-tile p-3 flex items-center gap-3">
                    <StudentPortrait index={idx} name={r.student.name} photoUrl={r.student.photoUrl} className="w-10 h-10 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="t-300 truncate">{r.student.name}</strong>
                        <span className={`badge num shrink-0 ${pctBadge(r.percent)}`}>{r.percent === null ? "—" : `${r.percent}%`}</span>
                      </div>
                      <p className="t-200 text-[var(--text-muted)] mt-0.5">
                        Kelas {r.student.classId} · H {r.hadir} · T {r.terlambat} · I {r.izin} · S {r.sakit} · A {r.alpa}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {(offline || syncPending > 0) && (
          <p className="t-200 text-[var(--text-muted)] no-print">
            {offline ? "Server tidak terjangkau — rekap dari data lokal." : `${syncPending} perubahan belum terkirim ke server.`}
          </p>
        )}
      </section>

      {/* Print signature */}
      <div className="hidden print:block t-200 mt-8">
        <div className="flex justify-between gap-8">
          <div>
            <p>Mengetahui,</p>
            <p>Kepala Sekolah</p>
            <div style={{ height: 56 }} />
            <p>__________________________</p>
          </div>
          <div>
            <p>Dibuat oleh,</p>
            <p>Wali Kelas</p>
            <div style={{ height: 56 }} />
            <p>__________________________</p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
