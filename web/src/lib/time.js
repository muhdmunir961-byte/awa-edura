/* Time helpers — WIB (UTC+7) wall clock, pure and testable. */

/** A Date whose local getters read as Asia/Jakarta (WIB, UTC+7). */
export function wibNow(base = new Date()) {
  const utc = base.getTime() + base.getTimezoneOffset() * 60000;
  return new Date(utc + 7 * 3600000);
}
export function isoDate(d = wibNow()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function hhmm(d = wibNow()) {
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}
export function minutesOfDay(d = wibNow()) {
  return d.getHours() * 60 + d.getMinutes();
}
export function minutesToHHMM(mins) {
  const m = Math.max(0, Math.round(mins));
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
}
export function capitalize(str = "") {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
