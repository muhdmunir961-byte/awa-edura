import React, { useEffect, useId, useRef } from "react";
import { useEdura } from "../store/eduraStore";
import Icon from "./Icon";

/** System notice pop-up. Two audiences:
 *  - "login" / "all"  → rendered by LoginPage (maintenance also blocks sign-in)
 *  - "app"   / "all"  → rendered by AppShell + TV display
 *  A maintenance notice is never dismissable on the login screen. */
export default function SystemBroadcastModal({ notice: noticeProp, blocking = false, onDismiss, allowOwnerBypass = false, onOwnerBypass }) {
  const { systemAlert, dismissSystemAlert } = useEdura();
  const btnRef = useRef(null);
  const titleId = useId();

  // Only the live alert renders here; a stored notice is surfaced by the login
  // page (and re-raised as an alert by refreshSystemStatus) so dismissing the
  // pop-up actually keeps it closed for that device.
  const notice = noticeProp !== undefined ? noticeProp : systemAlert;
  const isBlocking = blocking || notice?.kind === "maintenance";
  const canDismiss = !isBlocking;

  useEffect(() => {
    if (!notice) return undefined;
    btnRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape" && canDismiss) (onDismiss || dismissSystemAlert)();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [notice, canDismiss, onDismiss, dismissSystemAlert]);

  if (!notice) return null;

  const tone =
    notice.severity === "danger"
      ? { badge: "badge-danger", icon: "alert", accent: "var(--danger)", label: isBlocking ? "Pemeliharaan · akses ditutup" : "Darurat · live" }
      : notice.severity === "warning"
      ? { badge: "badge-warn", icon: "alert", accent: "var(--warn)", label: "Kendala sistem · live" }
      : { badge: "badge-accent", icon: "info", accent: "var(--ok)", label: "Pembaruan · live" };

  const stamp = notice.timestamp || notice.time || "";

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center p-4"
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
            <Icon name={tone.icon} size={12} /> {tone.label}
          </span>
          {stamp && <span className="t-200 num text-[var(--text-muted)] shrink-0">{stamp} WIB</span>}
        </div>

        <div className="flex items-start gap-4">
          <img src="/assets/sdn-cb-logo.svg" alt="" className="w-12 h-12 shrink-0" />
          <div className="min-w-0">
            <h2 id={titleId} className="t-700 font-extrabold tracking-tight">
              {notice.title}
            </h2>
            <p id="sys-broadcast-body" className="t-400 leading-relaxed text-[var(--text-muted)] mt-2 whitespace-pre-line">
              {notice.message}
            </p>
          </div>
        </div>

        {isBlocking && (
          <p className="glass-tile p-3 t-300 flex items-start gap-2">
            <Icon name="alert" size={15} className="shrink-0 mt-0.5" />
            <span>
              Selama pemeliharaan berlangsung, peran sekolah tidak bisa masuk. Owner dan EDURA Admin tetap bisa membuka
              aplikasi untuk mematikan mode ini.
            </span>
          </p>
        )}

        <div className="pt-3 border-t border-[var(--border-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="t-200 text-[var(--text-muted)]">
            Dikirim oleh <strong className="text-[var(--text-main)]">{notice.author || "Owner EDURA"}</strong> · sinkron ke semua layar
          </div>
          {canDismiss ? (
            <button ref={btnRef} type="button" onClick={onDismiss || dismissSystemAlert} className="btn btn-primary">
              Mengerti &amp; tutup
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <span className="badge badge-danger">
                <Icon name="alert" size={12} /> Akses ditutup sementara
              </span>
              {allowOwnerBypass && (
                <button ref={btnRef} type="button" onClick={onOwnerBypass} className="btn btn-ghost btn-sm">
                  Masuk sebagai Owner / EDURA
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
