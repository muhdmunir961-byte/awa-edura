import React, { useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { isoDate, useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import PushToggle from "../components/PushToggle";

const FILTERS = [
  { value: "ALL", label: "Semua" },
  { value: "unread", label: "Belum dibaca" },
  { value: "terkirim", label: "Terkirim" },
  { value: "gagal", label: "Gagal" },
];

const CHANNEL_LABEL = {
  Telegram: "Telegram",
  Sistem: "Sistem",
  "In-app": "Dalam aplikasi",
  WhatsApp: "WhatsApp",
};

export default function NotifikasiPage({ navigate }) {
  const { lang, notifications, retryNotification, markNotificationRead, markAllNotificationsRead, hydrating, offline, user } = useEdura();
  const canRetry = ["owner", "edura_admin", "admin", "wali", "scan"].includes(user?.role);
  const t = useT(lang);
  const [filter, setFilter] = useState("ALL");
  const [query, setQuery] = useState("");

  const unread = notifications.filter((n) => !n.read).length;
  const sent = notifications.filter((n) => n.status === "terkirim").length;
  const failed = notifications.filter((n) => n.status === "gagal").length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications
      .filter((n) => {
        if (filter === "unread") return !n.read;
        if (filter === "terkirim") return n.status === "terkirim";
        if (filter === "gagal") return n.status === "gagal";
        return true;
      })
      .filter((n) => (q ? `${n.to} ${n.message} ${n.channel || ""}`.toLowerCase().includes(q) : true))
      .slice()
      .sort((a, b) => String(b.time || "").localeCompare(String(a.time || "")));
  }, [notifications, filter, query]);

  const groups = useMemo(() => {
    const today = isoDate();
    const map = new Map();
    for (const n of visible) {
      const day = n.day || "";
      const label = !day ? "Sebelumnya" : day === today ? "Hari ini" : day;
      if (!map.has(label)) map.set(label, []);
      map.get(label).push(n);
    }
    return Array.from(map.entries());
  }, [visible]);

  return (
    <AppShell route="/notifikasi" navigate={navigate} title={t("notifTitle")} subtitle={t("notifSub")}>
      <section className="glass-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 max-w-[68ch]">
            <span className="t-200 font-extrabold uppercase tracking-wide fg-ok">Kotak masuk sekolah</span>
            <h2 className="t-500 font-extrabold">Semua kabar ke wali murid tercatat di sini</h2>
            <p className="t-300 text-[var(--text-muted)] mt-1">
              Setiap kehadiran, pulang, surat izin, aktiviti, merit, dan pengumuman menghasilkan satu baris di kotak masuk
              ini. Status jujur: <strong className="text-[var(--text-main)]">terkirim</strong> bila kanal tujuan aktif,{" "}
              <strong className="text-[var(--text-main)]">gagal</strong> dengan sebabnya bila belum.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={markAllNotificationsRead} disabled={!unread} className="btn btn-ghost btn-sm">
              <Icon name="check" size={13} /> Tandai semua dibaca{unread ? ` (${unread})` : ""}
            </button>
          </div>
        </div>

        <PushToggle compact />

        <div className="grid grid-cols-3 gap-2.5">
          <div className="glass-tile p-3">
            <span className="t-200 text-[var(--text-muted)] block">Belum dibaca</span>
            <strong className={`t-600 num block ${unread ? "fg-warn" : ""}`}>{unread}</strong>
          </div>
          <div className="glass-tile p-3">
            <span className="t-200 text-[var(--text-muted)] block">Terkirim</span>
            <strong className="t-600 num fg-ok block">{sent}</strong>
          </div>
          <div className="glass-tile p-3">
            <span className="t-200 text-[var(--text-muted)] block">Gagal</span>
            <strong className={`t-600 num block ${failed ? "fg-danger" : ""}`}>{failed}</strong>
          </div>
        </div>
      </section>

      <section className="glass-card p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="t-400 font-extrabold">Daftar notifikasi</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari wali atau pesan…"
              aria-label="Cari notifikasi"
              className="glass-input rounded-full px-4 py-2 t-200 w-full sm:w-52"
            />
            <GlassSelect value={filter} onChange={setFilter} className="w-40" ariaLabel="Filter status notifikasi" options={FILTERS} />
          </div>
        </div>

        {hydrating ? (
          <SkeletonList rows={4} avatar={false} />
        ) : visible.length === 0 ? (
          <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">
            {notifications.length === 0 ? "Belum ada notifikasi." : "Tidak ada notifikasi untuk filter ini."}
          </p>
        ) : (
          <div className="space-y-4">
            {groups.map(([label, items]) => (
              <div key={label} className="space-y-2">
                <h3 className="t-200 font-extrabold uppercase tracking-wide text-[var(--text-muted)]">{label}</h3>
                <ul className="space-y-2">
                  {items.map((n) => (
                    <li
                      key={n.id}
                      className={`glass-tile p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${n.read ? "" : "border-l-2"}`}
                      style={n.read ? undefined : { borderLeftColor: "var(--accent)" }}
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {!n.read && <span className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0" aria-label="Belum dibaca" />}
                          <span className="t-300 font-bold">{n.to}</span>
                          <span className="t-200 num text-[var(--text-muted)]">· {n.time}</span>
                          <span className="badge badge-muted">{CHANNEL_LABEL[n.channel] || n.channel}</span>
                        </div>
                        <p className="t-300 text-[var(--text-muted)] break-words">{n.message}</p>
                        {n.error && <p className="t-200 font-semibold fg-danger">{n.error}</p>}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`badge ${n.status === "terkirim" ? "badge-ok" : "badge-warn"}`}>{n.status}</span>
                        {n.status === "gagal" && canRetry && (
                          <button type="button" onClick={() => retryNotification(n.id)} disabled={offline} className="btn btn-primary btn-sm">
                            <Icon name="refresh" size={13} /> Kirim ulang
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id, !n.read)}
                          className="btn btn-ghost btn-sm"
                          aria-label={n.read ? `Tandai belum dibaca: ${n.to}` : `Tandai sudah dibaca: ${n.to}`}
                        >
                          <Icon name={n.read ? "bell" : "check"} size={13} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
