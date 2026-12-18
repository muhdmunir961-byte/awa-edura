import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const FILTERS = [
  { value: "ALL", label: "Semua" },
  { value: "terkirim", label: "Terkirim" },
  { value: "gagal", label: "Gagal" },
];

export default function NotifikasiPage({ navigate }) {
  const { lang, school, notifications, retryNotification, hydrating, telegram, offline } = useEdura();
  const t = useT(lang);
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications.filter((n) => {
      if (filter !== "ALL" && n.status !== filter) return false;
      if (q && !`${n.to} ${n.message}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notifications, filter, query]);

  const sent = notifications.filter((n) => n.status === "terkirim").length;
  const failed = notifications.filter((n) => n.status === "gagal").length;

  return (
    <AppShell route="/notifikasi" navigate={navigate} title={t("notifTitle")} subtitle={t("notifSub")}>
      <section className="glass-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="glass-tile p-4">
          <span className="t-200 font-semibold text-[var(--text-muted)] block">Bot resmi</span>
          <b className="t-500 font-extrabold block mt-0.5">{school.botUsername}</b>
          <span className={`badge mt-1.5 ${telegram.connected ? "badge-ok" : "badge-muted"}`}>
            {telegram.connected ? "Tersambung ke Telegram" : "Belum tersambung"}
          </span>
        </div>
        <div className="glass-tile p-4">
          <span className="t-200 font-semibold text-[var(--text-muted)] block">Terkirim ke wali</span>
          <b className="num t-700 font-extrabold fg-ok block mt-0.5">{sent}</b>
        </div>
        <div className="glass-tile p-4">
          <span className="t-200 font-semibold text-[var(--text-muted)] block">Gagal / perlu kirim ulang</span>
          <b className="num t-700 font-extrabold fg-danger block mt-0.5">{failed}</b>
        </div>
      </section>

      <section className="glass-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="t-400 font-extrabold">Antrean &amp; bukti kabar wali murid</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari wali atau pesan…"
              aria-label="Cari notifikasi"
              className="glass-input rounded-full px-4 py-2 t-200 w-44"
            />
            <GlassSelect value={filter} onChange={setFilter} className="w-36" ariaLabel="Filter status notifikasi" options={FILTERS} />
          </div>
        </div>

        {hydrating ? (
          <SkeletonList rows={4} avatar={false} />
        ) : visible.length === 0 ? (
          <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Belum ada notifikasi untuk filter ini.</p>
        ) : (
          <ul className="space-y-2">
            {visible.map((n) => (
              <li key={n.id} className="glass-tile p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="t-300 font-bold">{n.to}</span>
                    <span className="t-200 num text-[var(--text-muted)]">· {n.time}</span>
                    <span className="badge badge-muted">{n.channel}</span>
                  </div>
                  <p className="t-300 text-[var(--text-muted)] break-words">{n.message}</p>
                  {n.error && <p className="t-200 font-semibold fg-danger">{n.error}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`badge ${n.status === "terkirim" ? "badge-ok" : "badge-danger"}`}>{n.status}</span>
                  {n.status === "gagal" && (
                    <button type="button" onClick={() => retryNotification(n.id)} disabled={offline} className="btn btn-primary btn-sm">
                      <Icon name="refresh" size={13} /> Kirim ulang
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
