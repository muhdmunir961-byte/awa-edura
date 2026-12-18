import React, { useEffect, useId, useRef } from "react";
import { useEdura } from "../store/eduraStore";
import Icon from "./Icon";

export default function SystemBroadcastModal() {
  const { systemAlert, dismissSystemAlert } = useEdura();
  const btnRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!systemAlert) return undefined;
    btnRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && dismissSystemAlert();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [systemAlert, dismissSystemAlert]);

  if (!systemAlert) return null;

  const tone =
    systemAlert.severity === "danger"
      ? { badge: "badge-danger", icon: "alert", accent: "var(--danger)" }
      : systemAlert.severity === "warning"
      ? { badge: "badge-warn", icon: "alert", accent: "var(--warn)" }
      : { badge: "badge-accent", icon: "info", accent: "var(--ok)" };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-4"
      style={{ background: "var(--scrim)", backdropFilter: "blur(10px)" }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby="sys-broadcast-body"
        className="glass-card-strong w-full max-w-[620px] p-6 sm:p-7 space-y-5 anim-pop-in"
        style={{ borderTopColor: tone.accent, borderTopWidth: 3 }}
      >
        <div className="flex items-start justify-between gap-3">
          <span className={`${tone.badge} badge`}>
            <Icon name={tone.icon} size={12} /> Pengumuman sistem · live
          </span>
          <span className="t-200 num text-[var(--text-muted)]">{systemAlert.timestamp} WIB</span>
        </div>

        <div className="flex items-start gap-4">
          <img src="/assets/sdn-cb-logo.svg" alt="" className="w-12 h-12 shrink-0" />
          <div className="min-w-0">
            <h2 id={titleId} className="t-700 font-extrabold tracking-tight">
              {systemAlert.title}
            </h2>
            <p id="sys-broadcast-body" className="t-400 leading-relaxed text-[var(--text-muted)] mt-2">
              {systemAlert.message}
            </p>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--border-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="t-200 text-[var(--text-muted)]">
            Dikirim oleh <strong className="text-[var(--text-main)]">{systemAlert.author}</strong> · sinkron ke semua layar
          </div>
          <button ref={btnRef} type="button" onClick={dismissSystemAlert} className="btn btn-primary">
            Mengerti &amp; tutup
          </button>
        </div>
      </div>
    </div>
  );
}
