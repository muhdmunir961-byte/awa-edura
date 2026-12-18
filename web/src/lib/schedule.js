// Masa operasi sekolah: bila "masuk" bertukar jadi "pulang", tanpa butang manual.
// Tulen — tiada React, tiada DOM (boleh diuji dengan `node --test`).

/** "06.30" / "6:30" / 390 → minit dari tengah malam; null bila tidak sah. */
export function toMins(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const m = String(value ?? "")
    .trim()
    .match(/^(\d{1,2})[.:](\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}

export function toHHMM(mins) {
  if (!Number.isFinite(mins)) return "";
  const m = Math.max(0, Math.round(mins));
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
}

/** Default masa operasi: masuk 06.30 (cutoff), balik 12.30. */
export const DEFAULT_SCHEDULE = {
  entryCutoff: "06.30",
  pulangStart: "12.30",
  pulangEnd: "14.00",
  lateGrace: 0,
};

/**
 * Menentukan mode scan untuk satu murid pada masa tertentu.
 *
 * - Ada aktiviti "pulang" / "kehadiran" / "event" yang aktif hari ini dan
 *   sedang berjalan → itu yang menang (mode: "aktiviti").
 * - Ada aktiviti yang tamat dan murid belum scan masuk → "pulang" awal
 *   (contoh: balik sebelum waktu balik sekolah kerana aktiviti sekolah).
 * - Jam sekarang ≥ pulangStart → "pulang" (auto, tanpa tekan butang).
 * - Selain itu → "masuk".
 *
 * `nowMins` dalam minit WIB; `opts.schedule` boleh ganti default.
 */
export function resolveScanMode({ nowMins, schedule, activities = [], today, classId, manualPulang = false }) {
  const s = { ...DEFAULT_SCHEDULE, ...(schedule || {}) };
  const pulangStart = toMins(s.pulangStart);
  const todayStr = today || "";

  const todays = (activities || []).filter((a) => a && a.date === todayStr && (a.status || "aktif") !== "draf");
  const scoped = (a) => !a.classScope || a.classScope === "ALL" || a.classScope === classId;
  const running = todays.find((a) => {
    if (!scoped(a) || a.kind === "merit") return false;
    const start = toMins(a.startTime);
    const end = toMins(a.endTime);
    if (start === null || end === null) return false;
    return nowMins >= start && nowMins < end;
  });

  // Aktiviti sekolah yang sedang berjalan sentiasa menang: murid yang scan
  // semasa koko/event dicatat sebagai kehadiran aktiviti, bukan pulang.
  if (running && running.kind !== "pulang") {
    return { mode: "aktiviti", activity: running, stage: "masuk" };
  }

  const autoPulang =
    (pulangStart !== null && nowMins >= pulangStart) || manualPulang;

  if (!autoPulang) return { mode: "masuk", stage: "masuk", schedule: s };
  return { mode: "pulang", stage: "pulang", schedule: s };
}

/** Label status ringkas untuk dipaparkan di /scan dan /kelas. */
export function scheduleState({ nowMins, schedule, manualPulang = false }) {
  const s = { ...DEFAULT_SCHEDULE, ...(schedule || {}) };
  const start = toMins(s.pulangStart);
  if (manualPulang) return { id: "pulang-manual", label: "Pulang (manual)", tone: "info" };
  if (start !== null && nowMins >= start) return { id: "pulang-auto", label: "Pulang (auto)", tone: "info" };
  return { id: "belajar", label: "Belajar", tone: "ok" };
}

/** Teks status untuk toast bila scan diproses. */
export function scanModeToast(mode, name, timeStr, late = 0) {
  if (mode === "pulang") return `${name} tercatat PULANG pukul ${timeStr}`;
  if (mode === "aktiviti") return `${name} tercatat hadir aktiviti pukul ${timeStr}`;
  return late > 0 ? `${name} TERLAMBAT ${late} menit` : `${name} HADIR pukul ${timeStr}`;
}
