// Pure account helpers shared by the API and the tests (no DB, no Express).
import crypto from "node:crypto";

export const ROLES = ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"];

/** scrypt:salt:key — colon form survives Coolify/docker env interpolation. */
export function hashPassword(pw) {
  const salt = crypto.randomBytes(12).toString("hex");
  const key = crypto.scryptSync(String(pw), salt, 32).toString("hex");
  return `scrypt:${salt}:${key}`;
}

export function verifyPassword(input, stored) {
  if (!input || !stored) return false;
  const s = String(stored);
  if (s.startsWith("scrypt:") || s.startsWith("scrypt$")) {
    const [, salt, key] = s.split(/[$:]/);
    if (!salt || !key) return false;
    try {
      const got = crypto.scryptSync(String(input), salt, 32).toString("hex");
      const a = Buffer.from(got);
      const b = Buffer.from(key);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }
  const a = Buffer.from(String(input));
  const b = Buffer.from(s);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const PW_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export function generatePassword(len = 8) {
  const bytes = crypto.randomBytes(len);
  return Array.from(bytes, (b) => PW_ALPHABET[b % PW_ALPHABET.length]).join("");
}

const QR_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randomQr() {
  const seg = (n) => Array.from(crypto.randomBytes(n), (b) => QR_ALPHABET[b % QR_ALPHABET.length]).join("");
  return `EDURA-${seg(4)}-${seg(3)}`;
}

/** "Aisyah Rahma Putri" → "aisyah.rahma"; safe base for a login email. */
export function slugName(name) {
  const parts = String(name || "")
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9 ]+/g, " ")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "siswa";
  return parts.slice(0, 2).join(".").slice(0, 22);
}

/** Parent login email derived from the student name, e.g. wali.aisyah.rahma */
export function parentEmail(studentName, taken = new Set()) {
  const base = `wali.${slugName(studentName)}`;
  if (!taken.has(base)) return `${base}@wali.edura`;
  for (let i = 2; i < 1000; i += 1) {
    const next = `${base}${i}`;
    if (!taken.has(next)) return `${next}@wali.edura`;
  }
  return `${base}.${Date.now().toString(36)}@wali.edura`;
}

/** Turns "6a" → "6A"; returns "" when it does not look like a class id. */
export function normalizeClassId(value) {
  const clean = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  return /^[A-Z0-9]{1,5}$/.test(clean) ? clean : "";
}

/** Splits one roster line into student + guardian fields.
 *  Accepted: "Nama | Kelas | Nama Wali | Hubungan | 08xx | 2014-05-01" (only
 *  name + class are required). Also accepts commas, semicolons or tabs. */
export function parseStudentLine(line) {
  const raw = String(line || "")
    .trim()
    .replace(/^[-•*]\s*/, "")
    .replace(/^\d+[.)]\s*/, "");
  if (!raw) return { error: "Baris kosong" };
  const cells = raw
    .split(/\s*[|;\t]\s*|\s+-\s+|,\s*/)
    .map((s) => s.trim())
    .filter((s, i, arr) => s.length > 0 || i < arr.length);
  const [name, classRaw, guardianName = "", relation = "Wali", phone = "", dob = ""] = cells;
  if (/^(nama(\s+siswa)?|name)$/i.test(name || "") && /^(kelas|class)$/i.test(classRaw || "")) {
    return { error: "Baris judul CSV diabaikan" };
  }
  if (!name || name.length < 2) return { error: "Nama siswa tidak valid" };
  const classId = normalizeClassId(classRaw);
  if (!classId) return { error: `Kelas tidak valid: "${classRaw || ""}"` };
  return {
    name: name.slice(0, 80),
    classId,
    guardianName: String(guardianName || "").slice(0, 80) || `Wali ${name.split(/\s+/)[0]}`,
    relation: ["Ayah", "Ibu", "Wali", "Kakek", "Nenek", "Saudara"].find((r) => r.toLowerCase() === String(relation || "").toLowerCase()) || (relation || "Wali"),
    phone: /^[+\d][\d\s-]{7,19}$/.test(String(phone || "").trim()) ? String(phone).trim() : "",
    dob: /^\d{4}-\d{2}-\d{2}$/.test(String(dob || "").trim()) ? String(dob).trim() : "",
  };
}

/** Splits a "/murid" message body into individual roster lines. */
export function parseRoster(text) {
  const body = String(text || "").replace(/^\/\w+(?:@\w+)?\s*/i, "");
  const lines = body
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  return lines.map(parseStudentLine);
}

export function escapeTg(str = "") {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
