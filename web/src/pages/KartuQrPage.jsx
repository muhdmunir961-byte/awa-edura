import React, { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import { StudentPortrait } from "../components/StudentPortrait";
import { QrSvg } from "../components/QrSvg";
import { SkeletonGrid } from "../components/Skeleton";
import Icon from "../components/Icon";
import GlassSelect from "../components/GlassSelect";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { useRouteSearch } from "../lib/router";

export default function KartuQrPage({ navigate }) {
  const { lang, school, students, classes, reissueQr, deactivateQr, activateQr, hydrating } = useEdura();
  const t = useT(lang);
  const search = useRouteSearch();
  const requestedId = search.get("student");
  const [selectedId, setSelectedId] = useState(requestedId || students[0]?.id || "");

  useEffect(() => {
    if (requestedId && students.some((s) => s.id === requestedId)) setSelectedId(requestedId);
  }, [requestedId, students]);

  useEffect(() => {
    if (!selectedId && students[0]) setSelectedId(students[0].id);
  }, [students, selectedId]);

  const selected = students.find((s) => s.id === selectedId) || students[0];
  const selIdx = students.findIndex((s) => s.id === selected?.id);
  const activeCount = students.filter((s) => s.qrActive).length;
  const [batchClass, setBatchClass] = useState(() => students[0]?.classId || classes[0]?.id || "6A");
  const [printMode, setPrintMode] = useState("single");

  useEffect(() => {
    if (!classes.some((c) => c.id === batchClass) && classes[0]) setBatchClass(classes[0].id);
  }, [classes, batchClass]);

  useEffect(() => {
    const reset = () => setPrintMode("single");
    window.addEventListener("afterprint", reset);
    return () => window.removeEventListener("afterprint", reset);
  }, []);

  const batchStudents = useMemo(
    () => students.filter((s) => s.classId === batchClass && s.status === "aktif"),
    [students, batchClass]
  );

  const printBatch = () => {
    if (!batchStudents.length) return;
    setPrintMode("batch");
    // wait one paint so the grid is laid out before the print dialog snapshots it
    setTimeout(() => window.print(), 60);
  };

  return (
    <AppShell route="/kartu-qr" navigate={navigate} title={t("cardTitle")} subtitle={t("cardSub")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-5 glass-card p-5 sm:p-6 flex flex-col items-center">
          <div className="w-full flex items-center justify-between gap-2 mb-4">
            <span className="t-200 font-extrabold uppercase tracking-wide text-[var(--text-muted)]">Pratinjau kartu</span>
            {selected && (
              <span className={`badge ${selected.qrActive ? "badge-ok" : "badge-danger"}`}>
                {selected.qrActive ? "Kartu aktif" : "Nonaktif"}
              </span>
            )}
          </div>

          {hydrating && !selected ? (
            <SkeletonGrid count={1} className="w-full" />
          ) : selected ? (
            <>
              {printMode === "single" && (
              <div className="print-area">
                <div className="print-card w-full max-w-[300px] bg-white text-[#0B0F17] rounded-[24px] overflow-hidden border border-black/10">
                  <div className="bg-[#0B0D11] text-white px-4 py-3.5 flex items-center gap-2.5">
                    <img src="/assets/sdn-cb-logo.svg" alt="" className="w-8 h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="t-200 font-extrabold tracking-tight truncate">{school.name}</div>
                      <div className="t-100 text-slate-300 uppercase tracking-wide">Kartu absensi siswa</div>
                    </div>
                  </div>

                  <div className="p-5 flex flex-col items-center text-center bg-gradient-to-b from-[#F8FAFC] to-white">
                    <div className="w-28 h-28 rounded-[24px] p-1 bg-white border border-black/10 mb-3">
                      <StudentPortrait index={selIdx} name={selected.name} photoUrl={selected.photoUrl} className="w-full h-full" />
                    </div>
                    <h2 className="t-500 font-extrabold tracking-tight leading-tight">{selected.name}</h2>
                    <div className="flex items-center gap-2 mt-1.5 t-200 font-semibold text-slate-600">
                      <span className="bg-slate-200 text-slate-900 px-2.5 py-0.5 rounded-full font-bold">Kelas {selected.classId}</span>
                      <span>Lahir {selected.dob || "-"}</span>
                    </div>
                    <div className="mt-4 p-3 bg-white rounded-2xl border border-black/10">
                      <QrSvg code={selected.qrCode} dark={selected.qrActive ? "#0B0F17" : "#CBD5E1"} className="w-28 h-28 mx-auto" />
                    </div>
                    <div className="mt-2 mono t-200 font-bold">{selected.qrCode}</div>
                    <div className="t-100 text-slate-500">Kode acak · tanpa data pribadi</div>
                  </div>

                  <div className="bg-slate-100 px-4 py-2 text-center t-100 font-semibold text-slate-600 border-t border-black/5">
                    Terbit {selected.qrIssuedAt || "-"} · Powered by EDURA
                  </div>
                </div>
              </div>
              )}

              {printMode === "batch" && (
                <div className="print-area print-grid-area">
                  <div className="print-grid">
                    {batchStudents.map((stu, i) => (
                      <div key={stu.id} className="print-card bg-white text-[#0B0F17] rounded-[18px] overflow-hidden border border-black/10">
                        <div className="bg-[#0B0D11] text-white px-3 py-2 flex items-center gap-2">
                          <img src="/assets/sdn-cb-logo.svg" alt="" className="w-6 h-6 shrink-0" />
                          <div className="min-w-0">
                            <div className="t-100 font-extrabold truncate">{school.name}</div>
                            <div className="t-100 text-slate-300 uppercase">Kartu absensi</div>
                          </div>
                        </div>
                        <div className="p-3 flex flex-col items-center text-center">
                          <div className="w-16 h-16 rounded-[14px] overflow-hidden border border-black/10 mb-1.5">
                            <StudentPortrait index={i} name={stu.name} photoUrl={stu.photoUrl} className="w-full h-full" />
                          </div>
                          <div className="t-200 font-extrabold leading-tight">{stu.name}</div>
                          <div className="t-100 text-slate-600 mb-1.5">Kelas {stu.classId}</div>
                          <div className="p-1.5 bg-white rounded-lg border border-black/10">
                            <QrSvg code={stu.qrCode} dark={stu.qrActive ? "#0B0F17" : "#CBD5E1"} className="w-20 h-20" />
                          </div>
                          <div className="mono t-100 font-bold mt-1">{stu.qrCode}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="no-print w-full max-w-[300px] grid grid-cols-2 gap-2 mt-5">
                <button type="button" onClick={() => reissueQr(selected.id)} className="btn btn-primary btn-sm">
                  <Icon name="refresh" size={14} /> Terbitkan ulang
                </button>
                <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm">
                  <Icon name="printer" size={14} /> Cetak kartu
                </button>
              </div>
              <button
                type="button"
                onClick={() => (selected.qrActive ? deactivateQr(selected.id) : activateQr(selected.id))}
                className={`no-print btn btn-sm mt-2.5 ${selected.qrActive ? "btn-danger" : "btn-ghost"}`}
              >
                <Icon name={selected.qrActive ? "close" : "check"} size={14} />
                {selected.qrActive ? "Kartu hilang? Nonaktifkan" : "Aktifkan kembali kartu ini"}
              </button>

              <div className="no-print w-full max-w-[300px] glass-tile p-3 mt-4 space-y-2">
                <span className="t-200 font-bold text-[var(--text-muted)] block">Cetak massal satu kelas</span>
                <div className="flex gap-2">
                  <GlassSelect
                    value={batchClass}
                    onChange={setBatchClass}
                    className="flex-1 min-w-0"
                    ariaLabel="Kelas untuk cetak massal"
                    options={classes.map((c) => ({ value: c.id, label: `${c.name} (${students.filter((s) => s.classId === c.id && s.status === "aktif").length})` }))}
                  />
                  <button type="button" onClick={printBatch} disabled={!batchStudents.length} className="btn btn-ghost btn-sm shrink-0">
                    <Icon name="printer" size={13} /> Cetak
                  </button>
                </div>
                <p className="t-200 text-[var(--text-muted)]">{batchStudents.length} kartu aktif · 2 kolom per lembar A4</p>
              </div>
            </>
          ) : (
            <p className="t-300 text-[var(--text-muted)] py-10">Belum ada siswa untuk dibuatkan kartu.</p>
          )}
        </section>

        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Daftar kartu siswa</h2>
            <span className="glass-tile px-3 py-1.5 rounded-full t-200 num font-bold">{activeCount} aktif</span>
          </div>

          {hydrating ? (
            <SkeletonGrid count={6} className="lg:grid-cols-2" />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {students.map((stu, idx) => {
                const isSel = stu.id === selected?.id;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedId(stu.id)}
                    aria-pressed={isSel}
                    className={`p-3 rounded-[18px] flex items-center gap-3 text-left transition cursor-pointer min-h-[64px] ${
                      isSel ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                    }`}
                  >
                    <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-12 h-12 shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="t-300 font-bold truncate block">{stu.name}</span>
                      <span className={`mono t-200 block truncate ${isSel ? "opacity-75" : "text-[var(--text-muted)]"}`}>
                        {stu.classId} · {stu.qrCode}
                      </span>
                    </span>
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${stu.qrActive ? "bg-[var(--ok)]" : "bg-[var(--danger)]"}`} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
