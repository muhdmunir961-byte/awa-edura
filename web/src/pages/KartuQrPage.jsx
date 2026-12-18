import React, { useState } from "react";
import AppShell from "../components/AppShell";
import { StudentPortrait } from "../components/StudentPortrait";
import { QrSvg } from "../components/QrSvg";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function KartuQrPage({ navigate }) {
  const { lang, school, students, reissueQr, deactivateQr } = useEdura();
  const t = useT(lang);
  const params = new URLSearchParams(window.location.search);
  const initialId = params.get("student") || students[0]?.id;
  const [selectedId, setSelectedId] = useState(initialId);

  const selected = students.find((s) => s.id === selectedId) || students[0];
  const selIdx = students.findIndex((s) => s.id === selected?.id);

  return (
    <AppShell route="/kartu-qr" navigate={navigate} title={t("cardTitle")} subtitle={t("cardSub")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Featured Centerpiece Student ID Card */}
        <section className="lg:col-span-5 glass-card p-6 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-4">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">
              PREVIEW KARTU FISIK &amp; DIGITAL
            </span>
            <span
              className={`text-[10.5px] font-bold px-2.5 py-1 rounded-full ${
                selected?.qrActive ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
              }`}
            >
              {selected?.qrActive ? "KARTU AKTIF" : "NONAKTIF"}
            </span>
          </div>

          <div className="print-area">
          <div className="print-card w-full max-w-[300px] bg-white text-[#0B0F17] rounded-[28px] border border-white/20 shadow-2xl overflow-hidden">
            <div className="bg-[#0B0D11] text-white px-4 py-3.5 flex items-center gap-2.5">
              <img src="/assets/sdn-cb-logo.svg" alt={school.shortName} className="w-8 h-8 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold tracking-tight truncate">{school.name}</div>
                <div className="text-[9.5px] text-slate-300 uppercase tracking-wider">Kartu Absensi Siswa</div>
              </div>
            </div>

            <div className="p-5 flex flex-col items-center text-center bg-gradient-to-b from-[#F8FAFC] to-white">
              <div className="w-28 h-28 rounded-[24px] p-1 bg-white border border-black/10 shadow-md mb-3">
                <StudentPortrait index={selIdx} name={selected?.name} photoUrl={selected?.photoUrl} className="w-full h-full" />
              </div>

              <h2 className="text-[17px] font-extrabold tracking-tight leading-tight">{selected?.name}</h2>
              <div className="flex items-center gap-2 mt-1.5 text-[11.5px] font-semibold text-slate-600">
                <span className="bg-slate-200/80 text-slate-900 px-2.5 py-0.5 rounded-full font-bold">
                  Kelas {selected?.classId}
                </span>
                <span>Lahir {selected?.dob}</span>
              </div>

              <div className="mt-4 p-3 bg-white rounded-2xl border border-black/10 shadow-xs">
                <QrSvg code={selected?.qrCode} dark={selected?.qrActive ? "#0B0F17" : "#CBD5E1"} className="w-28 h-28 mx-auto" />
              </div>
              <div className="mt-2 font-mono text-[11px] font-bold tracking-wider">{selected?.qrCode}</div>
              <div className="text-[9.5px] text-slate-500">Kode acak · tanpa data pribadi</div>
            </div>

            <div className="bg-slate-100 px-4 py-2 text-center text-[9.5px] font-semibold text-slate-600 border-t border-black/5">
              Terbit: {selected?.qrIssuedAt} · Powered by EDURA
            </div>
          </div>
          </div>

          <div className="no-print w-full max-w-[300px] grid grid-cols-2 gap-2 mt-5">
            <button
              type="button"
              onClick={() => reissueQr(selected.id)}
              className="bg-[var(--accent)] text-[var(--accent-ink)] rounded-full py-2.5 px-3 text-[12px] font-extrabold cursor-pointer"
            >
              Terbitkan Ulang
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="glass-tile rounded-full py-2.5 px-3 text-[12px] font-bold cursor-pointer btn-slide"
            >
              Cetak Kartu
            </button>
          </div>
          {selected?.qrActive && (
            <button
              type="button"
              onClick={() => deactivateQr(selected.id)}
              className="no-print mt-2.5 text-[11.5px] font-bold text-rose-400 hover:underline cursor-pointer"
            >
              Kartu hilang? Nonaktifkan kartu ini
            </button>
          )}
        </section>

        {/* Right Directory */}
        <section className="lg:col-span-7 glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-extrabold">Daftar Kartu Siswa (1A–6B)</h3>
            </div>
            <span className="glass-tile px-3 py-1 rounded-full text-[11.5px] font-bold">
              {students.filter((s) => s.qrActive).length} Aktif
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {students.map((stu, idx) => {
              const isSel = stu.id === selected?.id;
              return (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => setSelectedId(stu.id)}
                  className={`p-3 rounded-[20px] flex items-center gap-3 text-left transition cursor-pointer ${
                    isSel
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "glass-tile"
                  }`}
                >
                  <StudentPortrait index={idx} name={stu.name} photoUrl={stu.photoUrl} className="w-12 h-12 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">{stu.name}</div>
                    <div className="text-[10.5px] font-mono opacity-75">
                      {stu.classId} · {stu.qrCode}
                    </div>
                  </div>
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${stu.qrActive ? "bg-emerald-400" : "bg-rose-400"}`} />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
