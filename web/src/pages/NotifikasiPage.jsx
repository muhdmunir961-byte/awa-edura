import React from "react";
import AppShell from "../components/AppShell";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function NotifikasiPage({ navigate }) {
  const { lang, school, notifications, retryNotification } = useEdura();
  const t = useT(lang);
  const sent = notifications.filter((n) => n.status === "terkirim").length;
  const failed = notifications.filter((n) => n.status === "gagal").length;

  return (
    <AppShell route="/notifikasi" navigate={navigate} title={t("notifTitle")} subtitle={t("notifSub")}>
      <section className="glass-card p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="glass-tile p-3.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Bot Resmi</span>
          <b className="text-[17px] font-extrabold">{school.botUsername}</b>
          <span className="text-[10.5px] text-emerald-400 font-semibold block">Token tersimpan di server</span>
        </div>
        <div className="glass-tile p-3.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Terkirim ke Wali</span>
          <b className="text-[22px] font-extrabold text-emerald-400">{sent}</b>
        </div>
        <div className="glass-tile p-3.5">
          <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Gagal / Retry</span>
          <b className="text-[22px] font-extrabold text-rose-400">{failed}</b>
        </div>
      </section>

      <section className="glass-card p-5 space-y-2.5">
        <h3 className="text-[15px] font-extrabold">Antrean &amp; Bukti Kabar Wali Murid</h3>
        {notifications.map((n) => (
          <div key={n.id} className="glass-tile p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-bold">{n.to}</span>
                <span className="text-[11px] text-[var(--text-muted)]">· {n.time}</span>
              </div>
              <p className="text-[12.5px] text-[var(--text-muted)]">{n.message}</p>
              {n.error && <p className="text-[11px] font-semibold text-rose-400">{n.error}</p>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`text-[10.5px] font-bold px-3 py-1 rounded-full ${
                  n.status === "terkirim" ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-300"
                }`}
              >
                {n.status.toUpperCase()}
              </span>
              {n.status === "gagal" && (
                <button
                  type="button"
                  onClick={() => retryNotification(n.id)}
                  className="bg-[var(--accent)] text-[var(--accent-ink)] text-[11.5px] font-extrabold px-3.5 py-1.5 rounded-full cursor-pointer"
                >
                  Kirim Ulang
                </button>
              )}
            </div>
          </div>
        ))}
      </section>
    </AppShell>
  );
}
