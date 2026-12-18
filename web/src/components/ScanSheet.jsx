import React, { useEffect, useId, useRef, useState } from "react";
import GlassSelect from "./GlassSelect";
import CameraQrScanner from "./CameraQrScanner";
import { StudentPortrait } from "./StudentPortrait";
import Icon from "./Icon";
import { isoDate, minutesOfDay, minutesToHHMM, useEdura } from "../store/eduraStore";
import { scheduleState } from "../lib/schedule";
import { useT } from "../i18n/translations";

/* Bottom sheet opened by the centre QR button in the dock.
   Same flow as a mobile-banking "Scan QR": camera viewfinder first, class chip,
   last result card, manual code fallback. */

export default function ScanSheet({ open, onClose, navigate }) {
  const { classes, students, history, scanQr, togglePulang, user, lang, school } = useEdura();
  const t = useT(lang);
  const titleId = useId();
  const panelRef = useRef(null);
  const [classId, setClassId] = useState(() => pickClass(classes, students, history, user));
  const [lastScan, setLastScan] = useState(null);
  const [showManual, setShowManual] = useState(false);
  const [notice, setNotice] = useState("");
  const [code, setCode] = useState("");
  const [clock, setClock] = useState(() => minutesOfDay());

  // Reset the result card only when the sheet opens (not on every parent render).
  useEffect(() => {
    if (open) {
      setLastScan(null);
      setNotice("");
      setCode("");
      setShowManual(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    setClock(minutesOfDay());
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      panelRef.current?.querySelector("button, input, [tabindex]")?.focus?.();
    });
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose?.();
      }
    };
    document.addEventListener("keydown", onKey);
    const tick = setInterval(() => setClock(minutesOfDay()), 20000);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      clearInterval(tick);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!classes.some((c) => c.id === classId)) {
      setClassId(pickClass(classes, students, history, user));
    }
  }, [classes, classId, students, history, user]);

  if (!open) return null;

  const currentClass = classes.find((c) => c.id === classId);
  const canTogglePulang = ["owner", "edura_admin", "admin", "wali"].includes(user?.role);
  const autoState = scheduleState({
    nowMins: clock,
    schedule: { entryCutoff: school.entryCutoff, pulangStart: school.pulangStart, pulangEnd: school.pulangEnd },
    manualPulang: Boolean(currentClass?.pulangMode),
  });
  const pulangActive = autoState.id !== "belajar";
  const classStudents = students.filter((s) => s.status === "aktif" && s.classId === classId);
  const today = isoDate();
  const recorded = classStudents.filter((s) => {
    const rec = history.find((a) => a.studentId === s.id && a.date === today);
    return pulangActive ? Boolean(rec?.timeOut) : Boolean(rec);
  }).length;

  const NOTICE = {
    unknown: t("scanUnknown"),
    inactive: t("scanInactive"),
    duplicate: t("scanDuplicate"),
    "no-checkin": t("scanNoCheckin"),
  };

  const apply = (res) => {
    if (res.ok) {
      setLastScan(res);
      setNotice("");
      return true;
    }
    setNotice(NOTICE[res.reason] || t("scanRetry"));
    return false;
  };

  const handleCode = (raw) => {
    apply(scanQr(String(raw || "").trim().toUpperCase(), minutesOfDay()));
  };

  const handleManual = (e) => {
    e.preventDefault();
    if (!code.trim()) return;
    if (apply(scanQr(code.trim().toUpperCase(), minutesOfDay()))) setCode("");
  };

  const closeAndOpenScan = () => {
    onClose?.();
    navigate?.("/scan");
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center sm:p-4" style={{ background: "var(--scrim)", backdropFilter: "blur(8px)" }}>
      <button type="button" tabIndex={-1} aria-label="Tutup scanner" onClick={onClose} className="absolute inset-0 cursor-default" />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="glass-card-strong relative w-full sm:max-w-[440px] anim-fade-up flex flex-col"
        style={{
          borderRadius: "28px 28px 0 0",
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
          maxHeight: "92dvh",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        {/* grabber */}
        <div className="pt-2.5 grid place-items-center shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full" style={{ background: "var(--border-strong)" }} />
        </div>

        <div className="px-4 pt-2 pb-3 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="t-500 font-extrabold flex items-center gap-2">
              <Icon name="scan" size={17} /> {t("sheetTitle")}
            </h2>
            <p className="t-200 text-[var(--text-muted)] mt-0.5 truncate">
              {currentClass?.name || t("sheetClass")} · {recorded}/{classStudents.length} {t("sheetRecorded")} · {minutesToHHMM(clock)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup scanner"
            className="w-11 h-11 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="px-4 pb-4 space-y-3 overflow-y-auto scroll-thin">
          <div className="flex flex-wrap items-center gap-2">
            <GlassSelect
              value={classId}
              onChange={(v) => {
                setClassId(v);
                setLastScan(null);
              }}
              className="w-40"
              ariaLabel="Kelas"
              options={classes.map((c) => ({ value: c.id, label: c.name }))}
            />
            {canTogglePulang && (
              <button
                type="button"
                onClick={() => togglePulang(classId)}
                className={`btn btn-sm flex-1 ${currentClass?.pulangMode ? "btn-ghost" : "btn-primary"}`}
              >
                <Icon name={currentClass?.pulangMode ? "check" : "logout"} size={14} />
                {currentClass?.pulangMode ? t("sheetEndHome") : t("sheetStartHome")}
              </button>
            )}
          </div>

          {(currentClass?.pulangMode || pulangActive) && (
            <p className="badge badge-info">
              <Icon name="info" size={12} /> Mode pulang aktif — scan berikutnya mencatat jam pulang.
            </p>
          )}

          <CameraQrScanner onCode={handleCode} />

          {notice && (
            <p className="badge badge-warn anim-slide-down" role="status">
              <Icon name="alert" size={12} /> {notice}
            </p>
          )}

          {lastScan && (
            <div
              className="glass-tile p-3 flex items-center gap-3 anim-pop-in"
              role="status"
              style={{ borderColor: lastScan.late > 0 ? "var(--warn)" : "var(--ok)" }}
            >
              <StudentPortrait
                index={students.findIndex((s) => s.id === lastScan.student.id)}
                name={lastScan.student.name}
                photoUrl={lastScan.student.photoUrl}
                className="w-12 h-12 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className={`badge ${lastScan.late > 0 ? "badge-warn" : "badge-ok"}`}>
                  {lastScan.late > 0 ? `${t("lateBadge")} ${lastScan.late} menit` : lastScan.mode === "pulang" ? t("leftBadge") : t("presentBadge")}
                </span>
                <div className="t-400 font-extrabold truncate mt-1">{lastScan.student.name}</div>
                <div className="t-200 num text-[var(--text-muted)]">
                  {lastScan.student.classId} · {lastScan.timeStr}
                </div>
              </div>
              <Icon name="check" size={18} className="shrink-0 fg-ok" />
            </div>
          )}

          {showManual ? (
            <form onSubmit={handleManual} className="flex gap-2 anim-slide-down">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="EDURA-XXXX-XXX"
                aria-label="Kode QR"
                autoCapitalize="characters"
                autoComplete="off"
                className="flex-1 glass-input rounded-full px-4 py-2.5 t-300 mono min-w-0"
              />
              <button type="submit" className="btn btn-primary btn-sm shrink-0">
                Proses
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowManual(true)}
              className="t-200 font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer w-full py-3 text-center min-h-11"
            >
              {t("sheetManual")}
            </button>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-soft)]">
            <button
              type="button"
              onClick={closeAndOpenScan}
              className="t-200 font-bold text-[var(--accent)] cursor-pointer py-3"
            >
              {t("sheetOpenFull")}
            </button>
            <button type="button" onClick={onClose} className="btn btn-ghost btn-sm">
              {t("sheetDone")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function pickClass(classes, students, history, user) {
  if (user?.classId && classes.some((c) => c.id === user.classId)) return user.classId;
  const today = isoDate();
  const pending = classes.find((c) =>
    students.some((s) => s.classId === c.id && s.status === "aktif" && !history.some((a) => a.studentId === s.id && a.date === today))
  );
  return pending?.id || classes[0]?.id || "6A";
}
