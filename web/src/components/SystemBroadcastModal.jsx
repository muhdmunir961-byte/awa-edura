import React from "react";
import { useEdura } from "../store/eduraStore";

export default function SystemBroadcastModal() {
  const { systemAlert, dismissSystemAlert } = useEdura();
  if (!systemAlert) return null;

  const palette =
    systemAlert.severity === "danger"
      ? "border-rose-400/40 bg-rose-950/85 text-rose-50"
      : systemAlert.severity === "warning"
      ? "border-amber-400/40 bg-amber-950/85 text-amber-50"
      : "border-emerald-400/40 bg-slate-900/90 text-white";

  const badge =
    systemAlert.severity === "danger"
      ? "bg-rose-500 text-white"
      : systemAlert.severity === "warning"
      ? "bg-amber-400 text-slate-950"
      : "bg-emerald-400 text-slate-950";

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        className={`w-full max-w-[640px] rounded-[34px] p-7 sm:p-9 border shadow-2xl space-y-5 ${palette}`}
      >
        <div className="flex items-center justify-between gap-3">
          <span className={`text-[11px] font-extrabold uppercase tracking-widest px-3.5 py-1.5 rounded-full ${badge}`}>
            PENGUMUMAN SISTEM EDURA · LIVE
          </span>
          <span className="text-[12px] opacity-75 font-semibold">{systemAlert.timestamp} WIB</span>
        </div>

        <div className="flex items-start gap-4">
          <img src="/assets/sdn-cb-logo.svg" alt="SDN CB 09" className="w-14 h-14 shrink-0 drop-shadow-lg" />
          <div>
            <h2 className="text-[22px] sm:text-[26px] font-extrabold tracking-tight leading-tight">
              {systemAlert.title}
            </h2>
            <p className="text-[14.5px] sm:text-[15.5px] leading-relaxed opacity-90 mt-2.5">
              {systemAlert.message}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[12px] opacity-80">
            Dikirim oleh: <strong>{systemAlert.author}</strong> · Sinkron ke semua layar
          </div>
          <button
            type="button"
            onClick={dismissSystemAlert}
            className="px-6 py-3 rounded-full bg-white text-slate-950 text-[13.5px] font-extrabold hover:bg-slate-100 transition cursor-pointer"
          >
            Mengerti &amp; Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
