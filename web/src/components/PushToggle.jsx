import React, { useEffect, useState } from "react";
import Icon from "./Icon";
import { api, settle } from "../lib/api";
import { useEdura } from "../store/eduraStore";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/* Tombol aktif/nonaktif Web Push untuk notifikasi PWA di perangkat ini. */
export default function PushToggle({ compact = false }) {
  const { toast } = useEdura();
  const [supported, setSupported] = useState(false);
  const [permission, setPermission] = useState("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cfg, setCfg] = useState({ ok: true });

  useEffect(() => {
    const ok = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupported(ok);
    if (!ok) return;
    setPermission(Notification.permission);
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) setSubscribed(true);
      } catch {
        /* ignore */
      }
      const res = await settle(api.pushStatus());
      if (res.ok && res.data) setCfg({ ok: true, server: res.data.subscribed });
    })();
  }, []);

  const enable = async () => {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== "granted") {
        toast("Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan browser.", "warn");
        return;
      }
      const keyRes = await settle(api.pushPublicKey());
      if (!keyRes.ok || !keyRes.data?.publicKey) {
        toast("Server belum menyiapkan kunci Web Push.", "danger");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (sub) await sub.unsubscribe();
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyRes.data.publicKey),
      });
      const save = await settle(api.pushSubscribe(sub.toJSON()));
      if (!save.ok || !save.data?.ok) {
        toast("Gagal menyimpan langganan push di server.", "danger");
        return;
      }
      setSubscribed(true);
      toast("Notifikasi push aktif di perangkat ini.", "ok");
    } catch (err) {
      toast(`Gagal mengaktifkan notifikasi push: ${err.message || err}`, "danger");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await settle(api.pushUnsubscribe(sub.endpoint));
        await sub.unsubscribe();
      } else {
        await settle(api.pushUnsubscribe(""));
      }
      setSubscribed(false);
      toast("Notifikasi push dimatikan di perangkat ini.", "ok");
    } catch (err) {
      toast(`Gagal mematikan push: ${err.message || err}`, "danger");
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    setBusy(true);
    const res = await settle(api.pushTest());
    setBusy(false);
    if (res.ok && res.data?.ok) toast("Notifikasi uji dikirim. Cek panel notifikasi perangkat.", "ok");
    else toast(res.data?.error || res.error?.message || "Gagal mengirim notifikasi uji.", "danger");
  };

  if (!supported) {
    return (
      <div className="glass-tile p-3 t-200 text-[var(--text-muted)] flex items-center gap-2">
        <Icon name="bell" size={14} /> Browser ini belum mendukung Web Push. Di iPhone, pasang aplikasi ke Home Screen dulu (iOS 16.4+).
      </div>
    );
  }

  return (
    <div className="glass-tile p-3.5 flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="t-300 font-extrabold flex items-center gap-2">
          <Icon name="bell" size={14} /> Notifikasi Push PWA
          <span className={`badge ${subscribed ? "badge-ok" : permission === "denied" ? "badge-danger" : "badge-muted"}`}>
            {subscribed ? "Aktif di perangkat ini" : permission === "denied" ? "Izin ditolak" : "Nonaktif"}
          </span>
        </div>
        {!compact && (
          <p className="t-200 text-[var(--text-muted)] mt-1 max-w-[60ch]">
            Terima pemberitahuan kehadiran, tugas, pengumuman, dan surat izin langsung di perangkat walau aplikasi tertutup.
            Notifikasi push tidak memerlukan bot Telegram.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {subscribed ? (
          <>
            <button type="button" onClick={sendTest} disabled={busy} className="btn btn-ghost btn-sm">
              <Icon name="send" size={13} /> Kirim tes
            </button>
            <button type="button" onClick={disable} disabled={busy} className="btn btn-ghost btn-sm">
              Nonaktifkan
            </button>
          </>
        ) : (
          <button type="button" onClick={enable} disabled={busy || permission === "denied"} className="btn btn-primary btn-sm">
            <Icon name={busy ? "loader" : "bell"} size={13} className={busy ? "animate-spin" : ""} /> Aktifkan Push
          </button>
        )}
      </div>
    </div>
  );
}
