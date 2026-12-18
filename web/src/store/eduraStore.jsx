import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { api } from "../lib/api";

const EduraContext = createContext(null);
const SYNC_KEY = "awa_edura_live_v2";
const CHANNEL_NAME = "awa-edura-realtime";

export const THEMES = [
  { id: "obsidian", label: "Obsidian Frost", preview: ["#0B0D11", "#E2F0D6"] },
  { id: "emerald", label: "Emerald Glass", preview: ["#071311", "#5EEAD4"] },
  { id: "sapphire", label: "Sapphire Night", preview: ["#090E1A", "#BFDBFE"] },
  { id: "porcelain", label: "Porcelain Light", preview: ["#E9EEF4", "#0B0F17"] },
];

export const ROLE_ROUTES = {
  owner: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/tv", "/integrasi", "/rekap", "/notifikasi", "/pengaturan"],
  edura_admin: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/tv", "/integrasi", "/rekap", "/notifikasi", "/pengaturan"],
  admin: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/pengumuman", "/info", "/informasi", "/tv", "/rekap", "/notifikasi"],
  wali: ["/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/penilaian", "/kartu-qr", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/rekap", "/notifikasi"],
  scan: ["/scan", "/info", "/informasi", "/notifikasi"],
  wali_murid: ["/info", "/informasi", "/edura-canvas", "/notifikasi", "/kartu-qr"],
};

export const AI_ROLE_ACCESS = {
  owner: { label: "EDURA Owner", read: true, write: true, scope: "Semua sekolah & konfigurasi platform" },
  edura_admin: { label: "EDURA Administration", read: true, write: true, scope: "Sama seperti Ketua Sekolah + seluruh operasional EDURA" },
  admin: { label: "Ketua Sekolah / Admin", read: true, write: true, scope: "Sekolah sendiri" },
  wali: { label: "Wali Kelas", read: true, write: true, scope: "Kelas sendiri" },
  scan: { label: "Petugas Scan", read: true, write: false, scope: "Scan & status hari ini" },
  wali_murid: { label: "Wali Murid", read: true, write: false, scope: "Anak yang ditautkan saja" },
};

const INITIAL_AI_POOL = [
  { id: "edura-primary", provider: "OpenAI-compatible", label: "Primary reasoning", model: "gpt-4o-mini", baseUrl: "https://api.openai.com/v1", token: "", enabled: true, priority: 1, quota: 100000, used: 18420, latencyMs: 780, status: "ready" },
  { id: "edura-fast", provider: "OpenAI-compatible", label: "Fast fallback", model: "gpt-4.1-mini", baseUrl: "https://api.openai.com/v1", token: "", enabled: true, priority: 2, quota: 100000, used: 9210, latencyMs: 420, status: "ready" },
  { id: "edura-local", provider: "Self-hosted / compatible", label: "Privacy fallback", model: "school-assistant", baseUrl: "http://localhost:11434/v1", token: "", enabled: false, priority: 3, quota: 50000, used: 0, latencyMs: 0, status: "standby" },
];

export const SYSTEM_TEMPLATES = [
  {
    id: "kendala",
    severity: "warning",
    title: "Pemberitahuan Kendala Sistem Sementara",
    message:
      "Saat ini sedang terjadi penyesuaian jalur notifikasi Telegram. Proses scan QR di gerbang tetap berjalan normal & data tersimpan aman di antrean.",
  },
  {
    id: "perbaikan",
    severity: "info",
    title: "Pembaruan & Peningkatan Performa EDURA",
    message:
      "Pembaruan sistem selesai diterapkan. Pengiriman laporan absensi, canvas tugas Edura, dan sinkronisasi TV Sekolah kini berjalan lebih cepat.",
  },
  {
    id: "darurat",
    severity: "danger",
    title: "Instruksi Penting Sekolah — Harap Diperhatikan",
    message:
      "Mohon seluruh wali kelas memantau mode pulang kelas masing-masing dan memastikan seluruh kartu QR siswa aktif.",
  },
];

const INITIAL_SCHOOL = {
  name: "SDN Cengkareng Barat 09 Pagi",
  shortName: "SDN CB 09 Pagi",
  entryCutoff: "06.30",
  academicYear: "2025/2026",
  botUsername: "@EduraCB09Bot",
  holidays: ["2025-05-01 (Hari Buruh)", "2025-05-29 (Kenaikan Isa Almasih)"],
};

const INITIAL_CLASSES = [
  { id: "1A", name: "Kelas 1A", grade: 1, wali: "Ibu Nia Kurnia, S.Pd", pulangMode: false, pulangTime: null, rating: 4.9 },
  { id: "1B", name: "Kelas 1B", grade: 1, wali: "Ibu Maya Putri, S.Pd", pulangMode: false, pulangTime: null, rating: 4.8 },
  { id: "2A", name: "Kelas 2A", grade: 2, wali: "Bapak Teguh Santoso, S.Pd", pulangMode: false, pulangTime: null, rating: 4.7 },
  { id: "2B", name: "Kelas 2B", grade: 2, wali: "Ibu Rini Anggraini, S.Pd", pulangMode: false, pulangTime: null, rating: 4.8 },
  { id: "3A", name: "Kelas 3A", grade: 3, wali: "Ibu Lina Marlina, S.Pd", pulangMode: false, pulangTime: null, rating: 4.9 },
  { id: "3B", name: "Kelas 3B", grade: 3, wali: "Bapak Agus Salim, S.Pd", pulangMode: false, pulangTime: null, rating: 4.7 },
  { id: "4A", name: "Kelas 4A", grade: 4, wali: "Ibu Sinta Dewi, S.Pd", pulangMode: false, pulangTime: null, rating: 4.8 },
  { id: "4B", name: "Kelas 4B", grade: 4, wali: "Bapak Dedi Pratama, S.Pd", pulangMode: false, pulangTime: null, rating: 4.6 },
  { id: "5A", name: "Kelas 5A", grade: 5, wali: "Ibu Dewi Lestari, S.Pd", pulangMode: false, pulangTime: null, rating: 4.9 },
  { id: "5B", name: "Kelas 5B", grade: 5, wali: "Bapak Arif Budiman, S.Pd", pulangMode: false, pulangTime: null, rating: 4.8 },
  { id: "6A", name: "Kelas 6A", grade: 6, wali: "Ibu Ratna Sari, S.Pd", pulangMode: false, pulangTime: null, rating: 4.95 },
  { id: "6B", name: "Kelas 6B", grade: 6, wali: "Bapak Hendra Wijaya, S.Pd", pulangMode: false, pulangTime: null, rating: 4.85 },
];

const INITIAL_STUDENTS = [
  { id: "stu-1", name: "Aisyah Rahma Putri", classId: "6A", dob: "2013-04-12", status: "aktif", inputBy: "Ibu Ratna Sari", qrCode: "EDURA-9F2K-71A", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 94.5, guardian: { name: "Bapak Ahmad Fauzi", relation: "Ayah", phone: "0812-8810-4412", telegramLinked: true, tgHandle: "@ahmadfauzi" } },
  { id: "stu-2", name: "Bima Pratama Putra", classId: "6A", dob: "2013-08-19", status: "aktif", inputBy: "Ibu Ratna Sari", qrCode: "EDURA-4X8P-23C", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 91.2, guardian: { name: "Ibu Sari Wulandari", relation: "Ibu", phone: "0813-9021-1180", telegramLinked: true, tgHandle: "@sariwulan" } },
  { id: "stu-3", name: "Citra Nabila Azhari", classId: "6A", dob: "2013-11-03", status: "aktif", inputBy: "Ibu Ratna Sari", qrCode: "EDURA-7M1D-56B", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 92.8, guardian: { name: "Ibu Nurhayati", relation: "Ibu", phone: "0857-7741-9902", telegramLinked: true, tgHandle: "@nurhayati_cb" } },
  { id: "stu-4", name: "Dimas Fauzan Hakim", classId: "6A", dob: "2013-02-25", status: "aktif", inputBy: "Ibu Ratna Sari", qrCode: "EDURA-2L6T-08E", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 88.4, guardian: { name: "Bapak Rudi Hakim", relation: "Ayah", phone: "0811-2234-8710", telegramLinked: true, tgHandle: "@rudihakim" } },
  { id: "stu-5", name: "Elsa Kartika Sari", classId: "6B", dob: "2013-06-14", status: "aktif", inputBy: "Bapak Hendra Wijaya", qrCode: "EDURA-5R0V-77G", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 93.7, guardian: { name: "Ibu Mega Kartika", relation: "Ibu", phone: "0819-4421-3005", telegramLinked: true, tgHandle: "@megakartika" } },
  { id: "stu-6", name: "Fajar Nugroho", classId: "6B", dob: "2013-09-30", status: "aktif", inputBy: "Bapak Hendra Wijaya", qrCode: "EDURA-8Q3W-14H", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 86.0, guardian: { name: "Bapak Agus Nugroho", relation: "Ayah", phone: "0812-3319-7024", telegramLinked: false, tgHandle: "-" } },
  { id: "stu-7", name: "Gendis Ayu Kinanti", classId: "5A", dob: "2014-05-08", status: "aktif", inputBy: "Ibu Dewi Lestari", qrCode: "EDURA-1Z9C-62K", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 95.1, guardian: { name: "Ibu Rina Kinanti", relation: "Ibu", phone: "0856-8812-5591", telegramLinked: true, tgHandle: "@rinakinanti" } },
  { id: "stu-8", name: "Hafiz Alfarizi", classId: "5A", dob: "2014-01-21", status: "pindah", inputBy: "Ibu Dewi Lestari", qrCode: "EDURA-6N4J-35P", qrActive: false, qrIssuedAt: "2024-07-15", scoreAvg: 84.0, guardian: { name: "Bapak Irfan Alfarizi", relation: "Ayah", phone: "0812-6612-0934", telegramLinked: false, tgHandle: "-" } },
  { id: "stu-9", name: "Intan Permata Sari", classId: "5B", dob: "2014-07-18", status: "aktif", inputBy: "Bapak Arif Budiman", qrCode: "EDURA-3H8L-19M", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 90.3, guardian: { name: "Ibu Yuniarti", relation: "Ibu", phone: "0813-7712-9081", telegramLinked: true, tgHandle: "@yuniarti_cb" } },
  { id: "stu-10", name: "Jovan Aditya", classId: "4A", dob: "2015-03-09", status: "aktif", inputBy: "Ibu Sinta Dewi", qrCode: "EDURA-7P5N-42Q", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 89.6, guardian: { name: "Bapak Hendro", relation: "Ayah", phone: "0812-9045-3321", telegramLinked: true, tgHandle: "@hendro_4a" } },
  { id: "stu-11", name: "Kayla Azkia", classId: "4B", dob: "2015-10-11", status: "aktif", inputBy: "Bapak Dedi Pratama", qrCode: "EDURA-2W4K-88R", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 92.1, guardian: { name: "Ibu Fitriani", relation: "Ibu", phone: "0858-1123-4490", telegramLinked: true, tgHandle: "@fitriani_4b" } },
  { id: "stu-12", name: "Lutfi Ramadhan", classId: "3A", dob: "2016-06-22", status: "aktif", inputBy: "Ibu Lina Marlina", qrCode: "EDURA-9C1B-54S", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 87.9, guardian: { name: "Ibu Rahmawati", relation: "Ibu", phone: "0812-7743-1280", telegramLinked: true, tgHandle: "@rahma_3a" } },
  { id: "stu-13", name: "Nadia Syifa", classId: "2A", dob: "2017-02-14", status: "aktif", inputBy: "Bapak Teguh Santoso", qrCode: "EDURA-4T6Y-73U", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 93.0, guardian: { name: "Bapak Surya", relation: "Ayah", phone: "0815-9910-6532", telegramLinked: true, tgHandle: "@surya_2a" } },
  { id: "stu-14", name: "Raka Mahardika", classId: "1A", dob: "2018-09-05", status: "aktif", inputBy: "Ibu Nia Kurnia", qrCode: "EDURA-8M2V-31W", qrActive: true, qrIssuedAt: "2025-01-10", scoreAvg: 91.5, guardian: { name: "Ibu Diah", relation: "Ibu", phone: "0812-5541-8890", telegramLinked: true, tgHandle: "@diah_1a" } },
];

const INITIAL_ATTENDANCE = [
  { id: "att-1", studentId: "stu-1", timeIn: "06.21", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  { id: "att-2", studentId: "stu-2", timeIn: "06.28", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  { id: "att-3", studentId: "stu-3", timeIn: "06.34", timeOut: null, status: "terlambat", lateMinutes: 4, note: "" },
  { id: "att-4", studentId: "stu-5", timeIn: "06.25", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  { id: "att-5", studentId: "stu-7", timeIn: null, timeOut: null, status: "sakit", lateMinutes: 0, note: "Demam, surat orang tua via Telegram" },
  { id: "att-6", studentId: "stu-9", timeIn: "06.19", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  { id: "att-7", studentId: "stu-10", timeIn: "06.37", timeOut: null, status: "terlambat", lateMinutes: 7, note: "" },
  { id: "att-8", studentId: "stu-11", timeIn: "06.24", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  { id: "att-9", studentId: "stu-12", timeIn: "06.26", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  { id: "att-10", studentId: "stu-13", timeIn: "06.22", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  { id: "att-11", studentId: "stu-14", timeIn: "06.18", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
];

const INITIAL_ANNOUNCEMENTS = [
  {
    id: "ann-1",
    kind: "acara",
    title: "Pengambilan Rapor Tengah Semester",
    target: "Semua Wali Murid",
    schedule: "Jumat, 08.00 WIB",
    body: "Dimohon kehadiran orang tua/wali murid di ruang kelas masing-masing pukul 08.00 WIB.",
    photoUrl: "",
    hasPhoto: true,
    sentCount: 384,
    totalCount: 390,
    failedCount: 6,
    status: "terkirim",
  },
  {
    id: "ann-2",
    kind: "acara",
    title: "Kerja Bakti & Jumat Bersih",
    target: "Kelas 6A, 6B",
    schedule: "Besok, 06.30 WIB",
    body: "Siswa kelas 6 membawa alat kebersihan ringan dan mengenakan seragam olahraga.",
    photoUrl: "",
    hasPhoto: false,
    sentCount: 64,
    totalCount: 64,
    failedCount: 0,
    status: "terkirim",
  },
];

const INITIAL_TASKS = [
  {
    id: "tsk-1",
    classId: "6A",
    subject: "Matematika",
    title: "Latihan Pecahan Campuran Hal. 42",
    dueDate: "Besok, 06.30 WIB",
    reminderEnabled: true,
    reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"],
  },
  {
    id: "tsk-2",
    classId: "6A",
    subject: "Bahasa Indonesia",
    title: "Ringkasan Cerita Rakyat Nusantara",
    dueDate: "Lusa, 06.30 WIB",
    reminderEnabled: true,
    reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"],
  },
  {
    id: "tsk-3",
    classId: "5A",
    subject: "IPA",
    title: "Pengamatan Siklus Air Sederhana",
    dueDate: "Kamis, 06.30 WIB",
    reminderEnabled: true,
    reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"],
  },
];

const INITIAL_NOTIFICATIONS = [
  { id: "ntf-1", to: "Bapak Ahmad Fauzi (Wali Aisyah 6A)", channel: "Telegram", message: "Aisyah Rahma Putri tiba di SDN CB 09 Pagi pukul 06.21 (Hadir tepat waktu).", time: "06.21", status: "terkirim" },
  { id: "ntf-2", to: "Ibu Sari Wulandari (Wali Bima 6A)", channel: "Telegram", message: "Bima Pratama Putra tiba pukul 06.28 (Hadir tepat waktu).", time: "06.28", status: "terkirim" },
  { id: "ntf-3", to: "Ibu Nurhayati (Wali Citra 6A)", channel: "Telegram", message: "Citra Nabila Azhari tiba pukul 06.34 — tercatat terlambat 4 menit.", time: "06.34", status: "terkirim" },
  { id: "ntf-4", to: "Bapak Hendro (Wali Jovan 4A)", channel: "Telegram", message: "Jovan Aditya tiba pukul 06.37 — tercatat terlambat 7 menit.", time: "06.37", status: "terkirim" },
  { id: "ntf-5", to: "Bapak Agus Nugroho (Wali Fajar 6B)", channel: "Telegram", message: "Pengumuman: Pengambilan Rapor Tengah Semester.", time: "07.10", status: "gagal", error: "Akun Telegram belum ditautkan" },
];

const INITIAL_AUDIT = [
  { id: "aud-1", time: "06.45", actor: "Ibu Dewi Lestari (Wali 5A)", action: "Koreksi Absensi", detail: "Gendis Ayu Kinanti → Sakit (Alasan: Demam, surat orang tua via Telegram)" },
  { id: "aud-2", time: "Kemarin", actor: "Admin Sekolah", action: "Nonaktifkan Kartu QR", detail: "Hafiz Alfarizi (5A) — Status siswa berubah menjadi Pindah" },
];

const INITIAL_TV_ACCOUNTS = [
  { id: "tv-1", label: "TV Bantuan Kerajaan — Lobby Utama", username: "tv.lobby09", token: "TV-CB09-8812", createdVia: "Telegram @EduraCB09Bot", active: true },
  { id: "tv-2", label: "TV Kelas 6A", username: "tv.kelas6a", token: "TV-6A-4409", createdVia: "Telegram @EduraCB09Bot", active: true },
];

const INITIAL_TEACHERS = [
  { id: "tch-1", name: "Ibu Ratna Sari, S.Pd", nip: "198704122010012", role: "Wali Kelas 6A", subject: "Matematika", classId: "6A", phone: "0812-8810-2211", status: "aktif" },
  { id: "tch-2", name: "Bapak Hendra Wijaya, S.Pd", nip: "198906152011011", role: "Wali Kelas 6B", subject: "IPA", classId: "6B", phone: "0813-9921-0044", status: "aktif" },
  { id: "tch-3", name: "Ibu Dewi Lestari, S.Pd", nip: "199002202012022", role: "Wali Kelas 5A", subject: "Bahasa Indonesia", classId: "5A", phone: "0856-7712-3320", status: "aktif" },
  { id: "tch-4", name: "Ibu Nia Kurnia, S.Pd", nip: "199204302014032", role: "Wali Kelas 1A", subject: "Guru Kelas", classId: "1A", phone: "0812-5541-8890", status: "aktif" },
];

const INITIAL_INFO = [
  { id: "info-1", title: "Pekan Olahraga Antar Kelas", category: "Event", date: "22 Des 2026", time: "07.00 - 10.00", target: "Semua Siswa", channel: "Telegram & WhatsApp", body: "Lapangan sekolah. Siswa memakai seragam olahraga dan membawa botol minum.", sent: 390 },
  { id: "info-2", title: "Libur Akhir Semester 1", category: "Libur", date: "29 Des 2026 - 4 Jan 2027", time: "Sepanjang hari", target: "Semua Wali Murid", channel: "Telegram", body: "Masuk kembali Senin, 5 Januari 2027 pukul 06.30.", sent: 390 },
  { id: "info-3", title: "Pengambilan Rapor Tengah Semester", category: "Akademik", date: "Jumat, 19 Des 2026", time: "08.00 - 10.00", target: "Semua Wali Murid", channel: "Telegram & WhatsApp", body: "Orang tua mengambil rapor di ruang kelas masing-masing.", sent: 384 },
];

const INITIAL_LEAVE = [
  { id: "lv-1", studentId: "stu-7", type: "Sakit", date: "Hari ini", reason: "Demam, surat orang tua via Telegram", attachment: "surat-dokter.jpg", status: "disetujui" },
  { id: "lv-2", studentId: "stu-6", type: "Izin", date: "Besok", reason: "Acara keluarga", attachment: "", status: "menunggu" },
];

const INITIAL_ASSESSMENTS = [
  { id: "as-1", type: "siswa", studentId: "stu-1", subject: "Matematika", score: 95, note: "Sangat teliti" },
  { id: "as-2", type: "siswa", studentId: "stu-2", subject: "Matematika", score: 91, note: "Cepat memahami" },
  { id: "as-3", type: "siswa", studentId: "stu-3", subject: "Bahasa Indonesia", score: 93, note: "Kosakata luas" },
  { id: "as-4", type: "guru", teacherId: "tch-1", score: 4.95, note: "Komunikasi jelas, hadir tepat waktu" },
  { id: "as-5", type: "guru", teacherId: "tch-3", score: 4.9, note: "Disiplin, responsif ke wali murid" },
];

export function randomQrCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const seg = (n) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `EDURA-${seg(4)}-${seg(3)}`;
}

export function EduraProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem("edura_theme") || "obsidian");
  const [lang, setLang] = useState(() => localStorage.getItem("edura_lang") || "id");
  const [user, setUser] = useState({ name: "EDURA Administration", role: "edura_admin", classId: "6A" });
  const [school, setSchool] = useState(INITIAL_SCHOOL);
  const [classes, setClasses] = useState(INITIAL_CLASSES);
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [attendance, setAttendance] = useState(INITIAL_ATTENDANCE);
  const [announcements, setAnnouncements] = useState(INITIAL_ANNOUNCEMENTS);
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [auditLog, setAuditLog] = useState(INITIAL_AUDIT);
  const [tvAccounts, setTvAccounts] = useState(INITIAL_TV_ACCOUNTS);
  const [teachers, setTeachers] = useState(INITIAL_TEACHERS);
  const [infoPosts, setInfoPosts] = useState(INITIAL_INFO);
  const [leaveLetters, setLeaveLetters] = useState(INITIAL_LEAVE);
  const [assessments, setAssessments] = useState(INITIAL_ASSESSMENTS);
  const [telegram, setTelegram] = useState({ connected: false, token: "", botUsername: "@EduraCB09Bot", lastCheck: null, alertSent: false });

  const addClass = (cls) => {
    const id = cls.id.toUpperCase().trim();
    if (!id) return false;
    if (classes.some((c) => c.id === id)) {
      toast(`Kelas ${id} sudah ada.`);
      return false;
    }
    const item = { id, name: `Kelas ${id}`, grade: parseInt(id, 10) || 1, wali: cls.wali || "Belum ditentukan", pulangMode: false, pulangTime: null, rating: 0 };
    setClasses((prev) => [...prev, item]);
    addAudit(user.name, "Tambah Kelas", `${item.name} · Wali: ${item.wali}`);
    toast(`Kelas ${id} ditambahkan.`);
    return true;
  };

  const addTeacher = (tch) => {
    const item = { id: `tch-${Date.now()}`, name: tch.name, nip: tch.nip, role: tch.role || "Guru", subject: tch.subject || "-", classId: tch.classId || "-", phone: tch.phone || "-", status: "aktif" };
    setTeachers((prev) => [item, ...prev]);
    addAudit(user.name, "Daftar Guru", `${item.name} · ${item.role}`);
    toast(`Guru ${tch.name} terdaftar.`);
    return item;
  };

  const addInfoPost = (post) => {
    const item = { id: `info-${Date.now()}`, title: post.title, category: post.category || "Event", date: post.date, time: post.time || "", target: post.target || "Semua Wali Murid", channel: post.channel || "Telegram", body: post.body, sent: 0 };
    setInfoPosts((prev) => [item, ...prev]);
    api.push("info_posts", { id: item.id, title: item.title, category: item.category, date: item.date, time: item.time, target: item.target, channel: item.channel, body: item.body, created_at: new Date().toISOString() });
    addAudit(user.name, "Info Sekolah", `${item.title} (${item.category})`);
    toast(`Info "${item.title}" dipublikasikan.`);
    return item;
  };

  const addLeaveLetter = (lv) => {
    const item = { id: `lv-${Date.now()}`, studentId: lv.studentId, type: lv.type, date: lv.date || "Hari ini", reason: lv.reason, attachment: lv.attachment || "", status: "menunggu" };
    setLeaveLetters((prev) => [item, ...prev]);
    addAudit(user.name, "Surat Izin/Sakit", `${lv.type} · ${lv.reason}`);
    toast(`Surat ${lv.type} dikirim, menunggu verifikasi.`);
    return item;
  };

  const approveLeave = (id) => {
    setLeaveLetters((prev) => prev.map((l) => (l.id === id ? { ...l, status: "disetujui" } : l)));
    const lv = leaveLetters.find((l) => l.id === id);
    if (lv) {
      setAttendance((prev) => {
        const exists = prev.find((a) => a.studentId === lv.studentId);
        const status = lv.type.toLowerCase() === "sakit" ? "sakit" : "izin";
        return exists
          ? prev.map((a) => (a.studentId === lv.studentId ? { ...a, status, note: lv.reason } : a))
          : [{ id: `att-${Date.now()}`, studentId: lv.studentId, timeIn: null, timeOut: null, status, lateMinutes: 0, note: lv.reason }, ...prev];
      });
    }
    toast("Surat disetujui dan status absensi diperbarui.");
  };

  const saveAssessment = (entry) => {
    const item = { id: `as-${Date.now()}`, ...entry };
    setAssessments((prev) => {
      if (entry.type === "siswa") {
        const idx = prev.findIndex((a) => a.type === "siswa" && a.studentId === entry.studentId && a.subject === entry.subject);
        if (idx >= 0) return prev.map((a, i) => (i === idx ? { ...a, ...item, id: a.id } : a));
      }
      if (entry.type === "guru") {
        const idx = prev.findIndex((a) => a.type === "guru" && a.teacherId === entry.teacherId);
        if (idx >= 0) return prev.map((a, i) => (i === idx ? { ...a, ...item, id: a.id } : a));
      }
      return [item, ...prev];
    });
    if (entry.type === "siswa") {
      setStudents((prev) => prev.map((s) => {
        if (s.id !== entry.studentId) return s;
        const all = assessments.filter((a) => a.type === "siswa" && a.studentId === s.id);
        const scores = [...all.map((a) => a.score), Number(entry.score)];
        const avg = scores.reduce((x, y) => x + y, 0) / scores.length;
        return { ...s, scoreAvg: Math.round(avg * 10) / 10 };
      }));
    }
    toast("Penilaian disimpan.");
    return item;
  };

  const connectTelegram = (token) => {
    const valid = /^\d{6,12}:[\w-]{20,}$/.test(token.trim());
    if (!valid) {
      toast("Format token BotFather tidak valid.");
      return false;
    }
    setTelegram({ connected: true, token: token.trim(), botUsername: school.botUsername, lastCheck: new Date().toISOString(), alertSent: false });
    toast("Bot Telegram tersambung.");
    return true;
  };

  const reportTelegramDisconnect = () => {
    setTelegram((prev) => ({ ...prev, connected: false, alertSent: true }));
    const n = { id: `ntf-${Date.now()}`, to: "Owner EDURA & Ketua Sekolah", channel: "Sistem", message: "Bot Telegram terputus. Pengiriman notifikasi ditahan sementara.", time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }), status: "gagal", error: "Koneksi bot terputus" };
    setNotifications((prev) => [n, ...prev]);
    addAudit("Sistem", "Bot Telegram Terputus", "Notifikasi ke owner dikirim");
    toast("Peringatan: bot Telegram terputus.");
  };
  const [systemAlert, setSystemAlert] = useState(null);
  const [maintenance, setMaintenance] = useState(() => localStorage.getItem("edura_maintenance") === "1");
  const [aiPool, setAiPool] = useState(() => {
    try {
      const saved = localStorage.getItem("edura_ai_pool");
      return saved ? JSON.parse(saved) : INITIAL_AI_POOL;
    } catch {
      return INITIAL_AI_POOL;
    }
  });
  const [aiChatMessages, setAiChatMessages] = useState([
    {
      id: "m-0",
      sender: "ai",
      text: "Saya Edura. Tanyakan data di halaman ini atau minta draft pengumuman.",
      via: "Edura context-aware assistant",
    },
  ]);
  const [aiConfig, setAiConfig] = useState(() => {
    try {
      const saved = localStorage.getItem("edura_ai_cfg");
      return saved ? JSON.parse(saved) : { baseUrl: "https://api.openai.com/v1", apiKey: "", model: "gpt-4o-mini" };
    } catch {
      return { baseUrl: "https://api.openai.com/v1", apiKey: "", model: "gpt-4o-mini" };
    }
  });
  const [baileys, setBaileys] = useState({
    status: "siap_pairing",
    pairingCode: "EDUR-8492",
    phone: "6281200090009",
    channels: ["Channel Resmi SDN CB 09 Pagi", "Grup Wali Murid 1A–6B", "Grup Dewan Guru"],
  });
  const [toastMsg, setToastMsg] = useState("");
  const bcRef = useRef(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("edura_theme", theme);
  }, [theme]);

  // Only EDURA administration and Owner may open the sample workspace. School roles start clean.
  useEffect(() => {
    const canUseDemoData = user.role === "edura_admin" || user.role === "owner";
    if (canUseDemoData) {
      setClasses((prev) => (prev.length ? prev : INITIAL_CLASSES));
      setStudents((prev) => (prev.length ? prev : INITIAL_STUDENTS));
      setAttendance((prev) => (prev.length ? prev : INITIAL_ATTENDANCE));
      setAnnouncements((prev) => (prev.length ? prev : INITIAL_ANNOUNCEMENTS));
      setTasks((prev) => (prev.length ? prev : INITIAL_TASKS));
      setNotifications((prev) => (prev.length ? prev : INITIAL_NOTIFICATIONS));
    } else {
      setAttendance([]);
      setAnnouncements([]);
      setTasks([]);
      setNotifications([]);
    }
  }, [user.role]);

  useEffect(() => {
    localStorage.setItem("edura_lang", lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem("edura_maintenance", maintenance ? "1" : "0");
  }, [maintenance]);

  useEffect(() => {
    try {
      localStorage.setItem("edura_ai_cfg", JSON.stringify(aiConfig));
      localStorage.setItem("edura_ai_pool", JSON.stringify(aiPool));
    } catch {}
  }, [aiConfig, aiPool]);

  // Real-time low-latency cross-tab sync via BroadcastChannel + storage fallback
  useEffect(() => {
    if ("BroadcastChannel" in window) {
      bcRef.current = new BroadcastChannel(CHANNEL_NAME);
      bcRef.current.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || !msg.type) return;
        if (msg.type === "SYSTEM_ALERT") setSystemAlert(msg.payload);
        if (msg.type === "SYNC_ATTENDANCE") setAttendance(msg.payload);
        if (msg.type === "SYNC_CLASSES") setClasses(msg.payload);
        if (msg.type === "SYNC_ANNOUNCEMENTS") setAnnouncements(msg.payload);
        if (msg.type === "SYNC_TASKS") setTasks(msg.payload);
        if (msg.type === "SYNC_NOTIFICATIONS") setNotifications(msg.payload);
      };
    }
    return () => bcRef.current?.close();
  }, []);

  const broadcast = (type, payload) => {
    try {
      bcRef.current?.postMessage({ type, payload });
      localStorage.setItem(SYNC_KEY, JSON.stringify({ type, ts: Date.now() }));
    } catch {}
  };

  const toast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? "" : prev)), 2800);
  };

  const addAudit = (actor, action, detail) => {
    const now = new Date();
    const t = `${String(now.getHours()).padStart(2, "0")}.${String(now.getMinutes()).padStart(2, "0")}`;
    const entry = { id: `aud-${Date.now()}`, time: t, actor, action, detail };
    setAuditLog((prev) => [entry, ...prev]);
    api.push("audit_log", entry);
  };

  const queueNotification = (student, message, timeStr) => {
    const linked = student.guardian?.telegramLinked;
    const n = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      to: `${student.guardian?.name || "Wali Murid"} (Wali ${student.name.split(" ")[0]} ${student.classId})`,
      channel: "Telegram",
      message,
      time: timeStr,
      status: linked ? "terkirim" : "gagal",
      error: linked ? null : "Akun Telegram belum ditautkan",
    };
    api.push("notifications", { id: n.id, to_label: n.to, channel: n.channel, message: n.message, time: n.time, status: n.status, error: n.error || "" });
    setNotifications((prev) => {
      const next = [n, ...prev];
      broadcast("SYNC_NOTIFICATIONS", next);
      return next;
    });
  };

  const scanQr = (qrCodeOrStudentId, timeMins) => {
    api.scan(qrCodeOrStudentId, timeMins);
    const student = students.find((s) => s.qrCode === qrCodeOrStudentId || s.id === qrCodeOrStudentId);
    if (!student) {
      toast("Kode QR tidak dikenali atau sudah dinonaktifkan.");
      return { ok: false };
    }
    if (!student.qrActive || student.status !== "aktif") {
      toast(`Kartu ${student.name} nonaktif (${student.status}).`);
      return { ok: false };
    }
    const cls = classes.find((c) => c.id === student.classId);
    const timeStr = `${String(Math.floor(timeMins / 60)).padStart(2, "0")}.${String(timeMins % 60).padStart(2, "0")}`;
    const existing = attendance.find((a) => a.studentId === student.id);

    if (cls?.pulangMode) {
      if (!existing || !existing.timeIn) {
        toast(`${student.name} belum tercatat masuk hari ini.`);
        return { ok: false };
      }
      if (existing.timeOut) {
        toast(`${student.name} sudah tercatat pulang — anti dobel scan.`);
        return { ok: false };
      }
      setAttendance((prev) => {
        const next = prev.map((a) => (a.studentId === student.id ? { ...a, timeOut: timeStr } : a));
        broadcast("SYNC_ATTENDANCE", next);
        return next;
      });
      queueNotification(student, `${student.name} telah pulang dari ${school.shortName} pukul ${timeStr}.`, timeStr);
      toast(`${student.name} tercatat PULANG pukul ${timeStr}`);
      return { ok: true, mode: "pulang", student, timeStr };
    } else {
      if (existing) {
        toast(`${student.name} sudah tercatat hari ini — anti dobel scan.`);
        return { ok: false };
      }
      const cutoff = 6 * 60 + 30;
      const late = Math.max(0, timeMins - cutoff);
      const status = late > 0 ? "terlambat" : "hadir";
      setAttendance((prev) => {
        const next = [
          { id: `att-${Date.now()}`, studentId: student.id, timeIn: timeStr, timeOut: null, status, lateMinutes: late, note: "" },
          ...prev,
        ];
        broadcast("SYNC_ATTENDANCE", next);
        return next;
      });
      const msg =
        late > 0
          ? `${student.name} tiba di ${school.shortName} pukul ${timeStr} dan tercatat terlambat ${late} menit.`
          : `${student.name} tiba di ${school.shortName} pukul ${timeStr} (Hadir tepat waktu).`;
      queueNotification(student, msg, timeStr);
      toast(late > 0 ? `${student.name} TERLAMBAT ${late} menit` : `${student.name} HADIR pukul ${timeStr}`);
      return { ok: true, mode: "masuk", student, timeStr, late };
    }
  };

  const togglePulang = (classId, customTime = null) => {
    const cls = classes.find((c) => c.id === classId);
    const nextMode = !cls.pulangMode;
    setClasses((prev) => {
      const next = prev.map((c) =>
        c.id === classId ? { ...c, pulangMode: nextMode, pulangTime: nextMode ? customTime || "Mode Pulang Aktif" : null } : c
      );
      broadcast("SYNC_CLASSES", next);
      return next;
    });
    addAudit(user.name, nextMode ? "Mulai Pulang Kelas" : "Tutup Mode Pulang", `${cls.name}${customTime ? ` (${customTime})` : ""}`);
    toast(nextMode ? `Mode Pulang ${cls.name} diaktifkan!` : `Mode Pulang ${cls.name} dimatikan.`);
  };

  const correctAttendance = (studentId, newStatus, reason) => {
    if (!reason.trim()) {
      toast("Alasan koreksi wajib diisi.");
      return false;
    }
    const student = students.find((s) => s.id === studentId);
    setAttendance((prev) => {
      const exists = prev.find((a) => a.studentId === studentId);
      const next = exists
        ? prev.map((a) => (a.studentId === studentId ? { ...a, status: newStatus, lateMinutes: 0, note: reason } : a))
        : [{ id: `att-${Date.now()}`, studentId, timeIn: null, timeOut: null, status: newStatus, lateMinutes: 0, note: reason }, ...prev];
      broadcast("SYNC_ATTENDANCE", next);
      return next;
    });
    addAudit(user.name, "Koreksi Absensi", `${student?.name} → ${newStatus.toUpperCase()} (Alasan: ${reason})`);
    toast(`Status ${student?.name} diperbarui menjadi ${newStatus}.`);
    return true;
  };

  const reissueQr = (studentId) => {
    const student = students.find((s) => s.id === studentId);
    const oldCode = student?.qrCode;
    const newCode = randomQrCode();
    setStudents((prev) =>
      prev.map((s) => (s.id === studentId ? { ...s, qrCode: newCode, qrActive: true, qrIssuedAt: new Date().toISOString().slice(0, 10) } : s))
    );
    addAudit(user.name, "Terbitkan Ulang Kartu QR", `${student?.name}: ${oldCode} dinonaktifkan → terbit ${newCode}`);
    toast(`Kartu lama dinonaktifkan. Kode baru: ${newCode}`);
    return newCode;
  };

  const deactivateQr = (studentId) => {
    const student = students.find((s) => s.id === studentId);
    setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, qrActive: false } : s)));
    addAudit(user.name, "Nonaktifkan Kartu QR", `${student?.name} (${student?.qrCode})`);
    toast(`Kartu QR ${student?.name} dinonaktifkan.`);
  };

  const addStudent = (payload) => {
    const newStu = {
      id: `stu-${Date.now()}`,
      name: payload.name,
      classId: payload.classId,
      dob: payload.dob,
      status: payload.status || "aktif",
      photoUrl: payload.photoUrl || "",
      inputBy: user.name,
      qrCode: randomQrCode(),
      qrActive: true,
      qrIssuedAt: new Date().toISOString().slice(0, 10),
      scoreAvg: 90.0,
      guardian: {
        name: payload.guardianName,
        relation: payload.relation || "Ibu",
        phone: payload.phone,
        telegramLinked: true,
        tgHandle: payload.tgHandle || "@wali_terhubung",
      },
    };
    setStudents((prev) => [newStu, ...prev]);
    addAudit(user.name, "Tambah Siswa", `${newStu.name} (${newStu.classId}) + QR ${newStu.qrCode}`);
    toast(`Siswa ${newStu.name} ditambahkan dengan QR acak.`);
  };

  const updateStudentStatus = (studentId, status) => {
    const student = students.find((s) => s.id === studentId);
    const active = status === "aktif";
    setStudents((prev) => prev.map((s) => (s.id === studentId ? { ...s, status, qrActive: active ? s.qrActive : false } : s)));
    addAudit(user.name, "Ubah Status Siswa", `${student?.name} → ${status}`);
    toast(`Status ${student?.name} diubah ke ${status}.`);
  };

  const createAnnouncement = (ann) => {
    const item = {
      id: `ann-${Date.now()}`,
      kind: "acara",
      title: ann.title,
      target: ann.target,
      schedule: ann.schedule || "Kirim Sekarang",
      body: ann.body,
      photoUrl: ann.photoUrl || "",
      hasPhoto: Boolean(ann.hasPhoto || ann.photoUrl),
      sentCount: ann.target === "Semua Wali Murid" ? 390 : 32,
      totalCount: ann.target === "Semua Wali Murid" ? 390 : 32,
      failedCount: 0,
      status: "terkirim",
    };
    setAnnouncements((prev) => {
      const next = [item, ...prev];
      broadcast("SYNC_ANNOUNCEMENTS", next);
      return next;
    });
    api.push("announcements", { id: item.id, title: item.title, target: item.target, schedule: item.schedule, body: item.body, photo_url: item.photoUrl, sent_count: item.sentCount, total_count: item.totalCount, status: item.status });
    addAudit(user.name, "Kirim Pengumuman Sekolah", `${ann.title} (${ann.target})`);
    toast(`Pengumuman "${ann.title}" masuk antrean Telegram.`);
    return item;
  };

  const createTask = (tsk) => {
    const item = {
      id: `tsk-${Date.now()}`,
      classId: tsk.classId,
      subject: tsk.subject,
      title: tsk.title,
      dueDate: tsk.dueDate,
      reminderEnabled: true,
      reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"],
    };
    setTasks((prev) => {
      const next = [item, ...prev];
      broadcast("SYNC_TASKS", next);
      return next;
    });
    api.push("tasks", { id: item.id, class_id: item.classId, subject: item.subject, title: item.title, due_date: item.dueDate, reminder_enabled: 1 });
    addAudit(user.name, "Tambah Tugas Kelas", `${tsk.classId} — ${tsk.subject}: ${tsk.title}`);
    toast(`Tugas ${tsk.subject} dibuat & pengingat Telegram dijadwalkan.`);
    return item;
  };

  const toggleTaskReminder = (taskId) => {
    setTasks((prev) => {
      const next = prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              reminderEnabled: !t.reminderEnabled,
              reminders: !t.reminderEnabled
                ? ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"]
                : ["Pengingat dimatikan wali kelas"],
            }
          : t
      );
      broadcast("SYNC_TASKS", next);
      return next;
    });
    toast("Pengaturan pengingat tugas diperbarui.");
  };

  const retryNotification = (id) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, status: "terkirim", error: null } : n));
      broadcast("SYNC_NOTIFICATIONS", next);
      return next;
    });
    toast("Notifikasi Telegram berhasil dikirim ulang.");
  };

  const triggerSystemAlert = ({ severity, title, message }) => {
    const payload = {
      id: `sys-${Date.now()}`,
      severity: severity || "info",
      title,
      message,
      author: `${user.name} (Owner / Wakil EDURA)`,
      timestamp: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
    };
    setSystemAlert(payload);
    broadcast("SYSTEM_ALERT", payload);
    addAudit(user.name, "Broadcast Pop-up Sistem", `${title}`);
    toast("Pop-up sistem dikirim live ke semua layar!");
  };

  const dismissSystemAlert = () => {
    setSystemAlert(null);
    broadcast("SYSTEM_ALERT", null);
  };

  const createTvAccount = (label, username) => {
    const code = `TV-${Math.floor(1000 + Math.random() * 8999)}`;
    const acc = {
      id: `tv-${Date.now()}`,
      label: label || "TV Bantuan Kerajaan Baru",
      username: username || `tv.ruang${tvAccounts.length + 1}`,
      token: code,
      createdVia: `Telegram ${school.botUsername}`,
      active: true,
    };
    setTvAccounts((prev) => [acc, ...prev]);
    addAudit(user.name, "Buat Akun TV Sekolah", `${acc.username} (${acc.token}) via Bot Telegram`);
    toast(`Akun TV ${acc.username} dibuat (Token: ${acc.token})`);
    return acc;
  };

  const regeneratePairingCode = () => {
    const code = `EDUR-${Math.floor(1000 + Math.random() * 8999)}`;
    setBaileys((b) => ({ ...b, pairingCode: code, status: "menunggu_pairing" }));
    toast(`Pairing code baru Baileys: ${code}`);
    return code;
  };

  const pushAiMessage = (message) => setAiChatMessages((prev) => [...prev.slice(-39), { id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, ...message }]);
  const clearAiChat = () => setAiChatMessages([{ id: `m-${Date.now()}`, sender: "ai", text: "Chat dibersihkan. Saya tetap mengikuti konteks halaman ini dan hak aksesmu.", via: "Edura context-aware assistant" }]);
  const recordAiUsage = (modelId, tokens, latencyMs) => {
    setAiPool((prev) => prev.map((m) => m.id === modelId ? { ...m, used: m.used + tokens, latencyMs: latencyMs || m.latencyMs } : m));
  };

  // OpenAI-compatible AI request with context-aware routing and model-pool fallback.
  const askEduraAi = async ({ prompt, mode = "bubble", photoUrl = "", pageContext = "Dashboard" }) => {
    const access = AI_ROLE_ACCESS[user.role] || AI_ROLE_ACCESS.wali_murid;
    const canWrite = access.write;
    const summaryContext = {
      school: school.name,
      role: user.role,
      canWrite,
      totalStudentsSample: students.filter((s) => s.status === "aktif").length,
      hadir: attendance.filter((a) => a.status === "hadir").length,
      terlambat: attendance.filter((a) => a.status === "terlambat").length,
      latestAnnouncements: announcements.slice(0, 3).map((a) => `${a.title} (${a.target}, ${a.schedule})`),
      activeTasks: tasks.slice(0, 4).map((t) => `${t.classId} ${t.subject}: ${t.title}`),
    };

    const hasConfiguredProvider = aiPool.some((model) => model.enabled && model.token?.trim()) || aiConfig.apiKey?.trim();
    if (hasConfiguredProvider) {
      try {
        const sysPrompt =
          mode === "canvas"
            ? "Kamu adalah Edura, tutor belajar ramah untuk siswa SD. BANTU memahami soal/PR langkah demi langkah dengan pertanyaan pancingan. JANGAN langsung memberikan jawaban akhir jadi. Jelaskan tujuan sesi, langkah berikutnya, dan minta siswa mencoba."
            : `Kamu adalah Edura AI untuk ${school.name}. Halaman saat ini: ${pageContext}. Peran user: ${access.label}. Hak tulis: ${canWrite ? "FULL WRITE" : "READ ONLY"}. Scope: ${access.scope}. Konteks sekolah: ${JSON.stringify(summaryContext)}. Jangan mengarang data. Jika diminta menulis, buat draft terstruktur dan tunggu konfirmasi.`;

        const userContent = photoUrl
          ? [
              { type: "text", text: prompt || "Tolong bantu analisis foto ini." },
              { type: "image_url", image_url: { url: photoUrl } },
            ]
          : prompt;

        const activeModel = aiPool.find((m) => m.enabled) || aiPool[0];
        const started = performance.now();
        const resp = await fetch(`${(activeModel?.baseUrl || aiConfig.baseUrl).replace(/\/+$/, "")}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(activeModel?.token || aiConfig.apiKey || "").trim()}`,
          },
          body: JSON.stringify({
            model: activeModel?.model || aiConfig.model || "gpt-4o-mini",
            messages: [
              { role: "system", content: sysPrompt },
              { role: "user", content: userContent },
            ],
            temperature: 0.4,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          const text = data.choices?.[0]?.message?.content;
          if (text) {
            recordAiUsage(activeModel?.id || "edura-primary", Math.max(120, Math.round(text.length / 3.5)), Math.round(performance.now() - started));
            return { text, draftAction: canWrite ? parseDraftAction(prompt, photoUrl) : null, via: `${activeModel?.label || activeModel?.model} · ${pageContext}` };
          }
        }
      } catch {
        // fallback cleanly to local intelligent assistant
      }
    }

    // Local deterministic intelligent assistant
    if (mode === "canvas") {
      return {
        text: `Bagus, mari kita pelajari bersama (bukan langsung jawabannya ya!).\n\n1. **Pahami yang ditanyakan:** Dari soal "${prompt.slice(0, 70)}", coba lingkari angka atau kata kunci utamanya dulu.\n2. **Langkah awal:** Pecah menjadi bagian kecil — apa yang sudah diketahui di soal?\n3. **Coba tulis langkahmu di kanvas sebelah**, lalu klik *Cek Langkahku* supaya Edura bisa memberi petunjuk berikutnya!`,
        via: "Edura Tutor (Lokal)",
      };
    }

    const lower = prompt.toLowerCase();
    const draft = canWrite ? parseDraftAction(prompt, photoUrl) : null;
    if (draft) {
      return {
        text: `Siap! Karena kamu masuk sebagai **${user.role.toUpperCase()}** (akses tulis penuh), Edura sudah menyiapkan template pengumuman siap kirim${photoUrl ? " beserta lampiran fotonya" : ""}. Klik **Terbitkan ke Semua** di bawah kalau sudah pas:`,
        draftAction: draft,
        via: "Edura Write Assistant",
      };
    }

    if (lower.includes("absen") || lower.includes("hadir") || lower.includes("telat")) {
      const hadirList = attendance
        .map((a) => {
          const st = students.find((s) => s.id === a.studentId);
          return `• ${st?.name} (${st?.classId}): ${a.status.toUpperCase()} ${a.timeIn || ""}`;
        })
        .slice(0, 5)
        .join("\n");
      return {
        text: `Absensi saat ini: ${summaryContext.hadir} hadir, ${summaryContext.terlambat} terlambat.\n${hadirList}`,
        via: "Edura Read Engine",
      };
    }

    if (lower.includes("acara") || lower.includes("event") || lower.includes("info") || lower.includes("tugas") || lower.includes("pr")) {
      return {
        text: `Info terbaru ${school.shortName}:\n${summaryContext.latestAnnouncements.map((x) => `- ${x}`).join("\n")}\n\nTugas:\n${summaryContext.activeTasks.map((x) => `- ${x}`).join("\n")}${
          !canWrite ? "\n\n*(Mode Wali Murid: hanya akses baca & terima notifikasi)*" : "\n\n*(Tip: ketik 'Infokan semua ada event ... tanggal ...' untuk membuat draft pengumuman otomatis)*"
        }`,
        via: "Edura Read Engine",
      };
    }

    recordAiUsage("edura-local", 80, 0);
    return {
      text: canWrite
        ? `Halaman ${pageContext}. Data hari ini: ${summaryContext.hadir} hadir, ${summaryContext.terlambat} terlambat. Tulis perintah seperti "Infokan semua ada kerja bakti besok 07.00" untuk membuat draft.`
        : `Halaman ${pageContext}. Data hari ini: ${summaryContext.hadir} hadir, ${summaryContext.terlambat} terlambat. Tanyakan absensi atau info sekolah.`,
      via: "Edura",
    };
  };

  return (
    <EduraContext.Provider
      value={{
        theme,
        setTheme,
        lang,
        setLang,
        user,
        setUser,
        school,
        setSchool,
        classes,
        students,
        attendance,
        announcements,
        tasks,
        notifications,
        auditLog,
        tvAccounts,
        teachers,
        infoPosts,
        leaveLetters,
        assessments,
        telegram,
        addClass,
        addTeacher,
        addInfoPost,
        addLeaveLetter,
        approveLeave,
        saveAssessment,
        connectTelegram,
        reportTelegramDisconnect,
        systemAlert,
        maintenance,
        setMaintenance,
        aiConfig,
        setAiConfig,
        aiPool,
        setAiPool,
        aiChatMessages,
        pushAiMessage,
        clearAiChat,
        recordAiUsage,
        aiAccess: AI_ROLE_ACCESS[user.role] || AI_ROLE_ACCESS.wali_murid,
        baileys,
        setBaileys,
        toastMsg,
        toast,
        scanQr,
        togglePulang,
        correctAttendance,
        reissueQr,
        deactivateQr,
        addStudent,
        updateStudentStatus,
        createAnnouncement,
        createTask,
        toggleTaskReminder,
        retryNotification,
        triggerSystemAlert,
        dismissSystemAlert,
        createTvAccount,
        regeneratePairingCode,
        askEduraAi,
        addAudit,
      }}
    >
      {children}
    </EduraContext.Provider>
  );
}

function parseDraftAction(prompt, photoUrl) {
  const lower = prompt.toLowerCase();
  const isBroadcast =
    lower.includes("info") ||
    lower.includes("umum") ||
    lower.includes("event") ||
    lower.includes("acara") ||
    lower.includes("kabar") ||
    lower.includes("besok") ||
    lower.includes("tanggal");
  if (!isBroadcast) return null;
  return {
    type: "announcement",
    title: prompt.length > 48 ? `${prompt.slice(0, 48).trim()}...` : prompt,
    target: lower.includes("6a") ? "Kelas 6A" : lower.includes("6b") ? "Kelas 6B" : "Semua Wali Murid",
    schedule: lower.includes("besok") ? "Besok, 07.00 WIB" : "Kirim Sekarang",
    body: prompt,
    photoUrl,
    hasPhoto: Boolean(photoUrl),
  };
}

export const useEdura = () => useContext(EduraContext);
