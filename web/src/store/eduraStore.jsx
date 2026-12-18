import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, settle, tokenStore, directChat, directModels, chatStream } from "../lib/api";

const EduraContext = createContext(null);
const CACHE_KEY = "awa_edura_cache_v3";
const QUEUE_KEY = "awa_edura_queue_v3";
const USER_KEY = "edura_user";
const CHANNEL_NAME = "awa-edura-realtime";

export const THEMES = [
  { id: "obsidian", label: "Obsidian Frost", preview: ["#0B0D11", "#E2F0D6"] },
  { id: "emerald", label: "Emerald Glass", preview: ["#071311", "#5EEAD4"] },
  { id: "sapphire", label: "Sapphire Night", preview: ["#090E1A", "#BFDBFE"] },
  { id: "porcelain", label: "Porcelain Light", preview: ["#E9EEF4", "#0B0F17"] },
];

export const ROLE_ROUTES = {
  owner: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/tv", "/integrasi", "/rekap", "/notifikasi", "/pengaturan"],
  edura_admin: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/tv", "/integrasi", "/rekap", "/notifikasi", "/pengaturan"],
  admin: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/info", "/informasi", "/tv", "/rekap", "/notifikasi"],
  wali: ["/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/info", "/informasi", "/edura-canvas", "/rekap", "/notifikasi"],
  scan: ["/scan", "/aktiviti", "/info", "/informasi", "/notifikasi"],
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

const INITIAL_AI_AGENTS = [
  {
    id: "edura-admin",
    name: "Edura Admin",
    tag: "Operasional sekolah",
    persona:
      "Kamu Edura Admin, asisten operasional sekolah. Jawab ringkas dan berbasis data yang diberikan di konteks. Jangan mengarang angka: jika data tidak ada, katakan belum tersedia dan sebutkan menunya. Sebutkan peran pengguna dan apakah ia punya hak tulis.",
    provider: "OpenAI-compatible",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    token: "",
    enabled: true,
    priority: 1,
    temperature: 0.2,
    supportsVision: true,
    quota: 100000,
    used: 0,
    latencyMs: 0,
    status: "belum diuji",
  },
  {
    id: "edura-tutor",
    name: "Edura Tutor",
    tag: "Socratic, ramah siswa",
    persona:
      "Kamu Edura Tutor untuk siswa sekolah dasar. Bimbing memahami soal langkah demi langkah dengan pertanyaan pancingan, jangan langsung memberi jawaban akhir. Bahasa Indonesia hangat, kalimat pendek, satu langkah per paragraf.",
    provider: "OpenAI-compatible",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    token: "",
    enabled: true,
    priority: 2,
    temperature: 0.4,
    supportsVision: true,
    quota: 100000,
    used: 0,
    latencyMs: 0,
    status: "belum diuji",
  },
  {
    id: "edura-writer",
    name: "Edura Writer",
    tag: "Draft pengumuman",
    persona:
      "Kamu Edura Writer. Ubah instruksi singkat menjadi draft pengumuman sekolah siap kirim ke wali murid: judul jelas, satu kalimat pembuka, poin bila perlu, ajakan tindakan dengan tanggal dan jam. Bahasa Indonesia baku, ramah, tanpa emoji.",
    provider: "OpenAI-compatible",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    token: "",
    enabled: true,
    priority: 3,
    temperature: 0.5,
    supportsVision: false,
    quota: 100000,
    used: 0,
    latencyMs: 0,
    status: "belum diuji",
  },
  {
    id: "edura-research",
    name: "Edura Research",
    tag: "Baca tautan web",
    persona:
      "Kamu Edura Research. Saat pengguna memberi URL, rangkum isinya dalam 5 poin dan sebutkan satu hal yang perlu diverifikasi. Selalu tulis url sumber yang dipakai. Jangan menambah fakta yang tidak ada di sumber.",
    provider: "OpenAI-compatible",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
    token: "",
    enabled: true,
    priority: 4,
    temperature: 0.2,
    supportsVision: false,
    quota: 100000,
    used: 0,
    latencyMs: 0,
    status: "belum diuji",
  },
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

const INITIAL_ANNOUNCEMENTS = [
  { id: "ann-1", kind: "acara", title: "Pengambilan Rapor Tengah Semester", target: "Semua Wali Murid", schedule: "Jumat, 08.00 WIB", body: "Dimohon kehadiran orang tua/wali murid di ruang kelas masing-masing pukul 08.00 WIB.", photoUrl: "", hasPhoto: true, sentCount: 384, totalCount: 390, failedCount: 6, status: "terkirim" },
  { id: "ann-2", kind: "acara", title: "Kerja Bakti & Jumat Bersih", target: "Kelas 6A, 6B", schedule: "Besok, 06.30 WIB", body: "Siswa kelas 6 membawa alat kebersihan ringan dan mengenakan seragam olahraga.", photoUrl: "", hasPhoto: false, sentCount: 64, totalCount: 64, failedCount: 0, status: "terkirim" },
];

const INITIAL_TASKS = [
  { id: "tsk-1", classId: "6A", subject: "Matematika", title: "Latihan Pecahan Campuran Hal. 42", dueDate: "Besok, 06.30 WIB", reminderEnabled: true, reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"] },
  { id: "tsk-2", classId: "6A", subject: "Bahasa Indonesia", title: "Ringkasan Cerita Rakyat Nusantara", dueDate: "Lusa, 06.30 WIB", reminderEnabled: true, reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"] },
  { id: "tsk-3", classId: "5A", subject: "IPA", title: "Pengamatan Siklus Air Sederhana", dueDate: "Kamis, 06.30 WIB", reminderEnabled: true, reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"] },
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

const INITIAL_ACTIVITIES = [
  {
    id: "act-1",
    kind: "pulang",
    title: "Pulang sekolah",
    date: isoDate(),
    startTime: "12.30",
    endTime: "13.30",
    place: "Gerbang sekolah",
    quota: 0,
    classScope: "ALL",
    pic: "Petugas gerbang",
    status: "aktif",
    autoNotify: true,
  },
  {
    id: "act-2",
    kind: "kehadiran",
    title: "Kehadiran Koko (Kegiatan Kokurikuler)",
    date: isoDate(),
    startTime: "14.00",
    endTime: "15.30",
    place: "Aula sekolah",
    quota: 0,
    classScope: "ALL",
    pic: "Bu Ratna Sari",
    status: "aktif",
    autoNotify: false,
  },
  {
    id: "act-3",
    kind: "event",
    title: "Lomba Cerdas Cermat Antar Kelas",
    date: isoDate(),
    startTime: "09.00",
    endTime: "11.30",
    place: "Aula sekolah",
    quota: 30,
    classScope: "ALL",
    pic: "Pak Hendra",
    status: "aktif",
    autoNotify: true,
  },
  {
    id: "act-4",
    kind: "merit",
    title: "Apresiasi Bintang Dedikasi Minggu Ini",
    date: isoDate(),
    startTime: "07.30",
    endTime: "08.00",
    place: "Halaman upacara",
    quota: 0,
    classScope: "ALL",
    pic: "Kepala Sekolah",
    status: "aktif",
    autoNotify: true,
  },
];
const INITIAL_ACTIVITY_SLOTS = [
  { id: "slot-1", activityId: "act-3", startTime: "09.00", endTime: "09.30", title: "Pendaftaran & pembukaan", pic: "Pak Hendra", place: "Aula", sort: 1 },
  { id: "slot-2", activityId: "act-3", startTime: "09.30", endTime: "10.15", title: "Babak penyisihan", pic: "Bu Ratna Sari", place: "Aula", sort: 2 },
  { id: "slot-3", activityId: "act-3", startTime: "10.15", endTime: "11.00", title: "Babak final", pic: "Pak Hendra", place: "Aula", sort: 3 },
  { id: "slot-4", activityId: "act-3", startTime: "11.00", endTime: "11.30", title: "Penutupan & foto bersama", pic: "Kepala Sekolah", place: "Aula", sort: 4 },
];
const INITIAL_SIGNUPS = [
  { id: "sup-1", activityId: "act-4", studentId: "stu-1", status: "hadir", merit: 20, reason: "Aktif membantu teman dan tertib di kelas", badge: "Bintang Dedikasi", scannedAt: "07.40" },
  { id: "sup-2", activityId: "act-3", studentId: "stu-2", status: "hadir", merit: 5, reason: "Hadir di lomba cerdas cermat", badge: "Peserta", scannedAt: "09.05" },
];
const INITIAL_MERITS = [
  { id: "mrt-1", studentId: "stu-1", activityId: "act-4", points: 20, reason: "Aktif membantu teman dan tertib di kelas", badge: "Bintang Dedikasi", createdAt: isoDate() },
];

const toActivity = (r) => ({
  id: r.id,
  kind: r.kind || "kehadiran",
  title: r.title,
  date: r.date || "",
  startTime: r.start_time || "",
  endTime: r.end_time || "",
  place: r.place || "",
  quota: Number(r.quota) || 0,
  classScope: r.class_scope || "ALL",
  pic: r.pic || "",
  status: r.status || "aktif",
  autoNotify: Boolean(Number(r.auto_notify)),
});
const activityRow = (a) => ({
  id: a.id,
  kind: a.kind,
  title: a.title,
  date: a.date || "",
  start_time: a.startTime || "",
  end_time: a.endTime || "",
  place: a.place || "",
  quota: a.quota || 0,
  class_scope: a.classScope || "ALL",
  pic: a.pic || "",
  status: a.status || "aktif",
  auto_notify: a.autoNotify ? 1 : 0,
  created_at: a.createdAt || new Date().toISOString(),
});
const toSlot = (r) => ({
  id: r.id,
  activityId: r.activity_id,
  startTime: r.start_time || "",
  endTime: r.end_time || "",
  title: r.title || "",
  pic: r.pic || "",
  place: r.place || "",
  sort: Number(r.sort) || 0,
});
const slotRow = (x) => ({ id: x.id, activity_id: x.activityId, start_time: x.startTime || "", end_time: x.endTime || "", title: x.title || "", pic: x.pic || "", place: x.place || "", sort: x.sort || 0 });
const toSignup = (r) => ({
  id: r.id,
  activityId: r.activity_id,
  studentId: r.student_id,
  status: r.status || "hadir",
  merit: Number(r.merit) || 0,
  reason: r.reason || "",
  badge: r.badge || "",
  scannedAt: r.scanned_at || "",
  scannedBy: r.scanned_by || "",
  note: r.note || "",
});
const signupRow = (x) => ({
  id: x.id,
  activity_id: x.activityId,
  student_id: x.studentId,
  status: x.status || "hadir",
  merit: x.merit || 0,
  reason: x.reason || "",
  badge: x.badge || "",
  scanned_at: x.scannedAt || "",
  scanned_by: x.scannedBy || "",
  note: x.note || "",
});
const toMerit = (r) => ({ id: r.id, studentId: r.student_id, activityId: r.activity_id || "", points: Number(r.points) || 0, reason: r.reason || "", badge: r.badge || "", createdAt: r.created_at || "" });
const meritRow = (x) => ({ id: x.id, student_id: x.studentId, activity_id: x.activityId || "", points: x.points || 0, reason: x.reason || "", badge: x.badge || "", created_at: x.createdAt || "", created_by: x.createdBy || "" });

const INITIAL_ASSESSMENTS = [
  { id: "as-1", type: "siswa", studentId: "stu-1", subject: "Matematika", score: 95, note: "Sangat teliti" },
  { id: "as-2", type: "siswa", studentId: "stu-2", subject: "Matematika", score: 91, note: "Cepat memahami" },
  { id: "as-3", type: "siswa", studentId: "stu-3", subject: "Bahasa Indonesia", score: 93, note: "Kosakata luas" },
  { id: "as-4", type: "guru", teacherId: "tch-1", score: 4.95, note: "Komunikasi jelas, hadir tepat waktu" },
  { id: "as-5", type: "guru", teacherId: "tch-3", score: 4.9, note: "Disiplin, responsif ke wali murid" },
];

/* ------------------------------------------------------------------ time --- */
export { wibNow, isoDate, hhmm, minutesOfDay, minutesToHHMM, capitalize } from "../lib/time";
import { wibNow, isoDate, hhmm, minutesOfDay, minutesToHHMM, capitalize } from "../lib/time";

const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const DAY_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export { randomQrCode } from "../lib/qr";
import { randomQrCode } from "../lib/qr";

/* ---------------------------------------------------- demo attendance seed */

function seedAttendanceForDemo() {
  const today = wibNow();
  const todayISO = isoDate(today);
  const rows = [
    { id: "att-1", studentId: "stu-1", date: todayISO, timeIn: "06.21", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
    { id: "att-2", studentId: "stu-2", date: todayISO, timeIn: "06.28", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
    { id: "att-3", studentId: "stu-3", date: todayISO, timeIn: "06.34", timeOut: null, status: "terlambat", lateMinutes: 4, note: "" },
    { id: "att-4", studentId: "stu-5", date: todayISO, timeIn: "06.25", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
    { id: "att-5", studentId: "stu-7", date: todayISO, timeIn: null, timeOut: null, status: "sakit", lateMinutes: 0, note: "Demam, surat orang tua via Telegram" },
    { id: "att-6", studentId: "stu-9", date: todayISO, timeIn: "06.19", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
    { id: "att-7", studentId: "stu-10", date: todayISO, timeIn: "06.37", timeOut: null, status: "terlambat", lateMinutes: 7, note: "" },
    { id: "att-8", studentId: "stu-11", date: todayISO, timeIn: "06.24", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
    { id: "att-9", studentId: "stu-12", date: todayISO, timeIn: "06.26", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
    { id: "att-10", studentId: "stu-13", date: todayISO, timeIn: "06.22", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
    { id: "att-11", studentId: "stu-14", date: todayISO, timeIn: "06.18", timeOut: null, status: "hadir", lateMinutes: 0, note: "" },
  ];

  // Six previous school days (Mon–Sat, skip Sunday) so the weekly trend is a real
  // series of stored records instead of a hardcoded array.
  const active = INITIAL_STUDENTS.filter((s) => s.status === "aktif");
  for (let back = 1; back <= 9 && rows.length < 11 + 6 * active.length; back++) {
    const day = wibNow();
    day.setDate(day.getDate() - back);
    if (day.getDay() === 0) continue; // Sunday
    const d = isoDate(day);
    active.forEach((s, i) => {
      // deterministic pseudo-random in [0,1)
      const r = ((i + 3) * 37 + back * 53) % 100 / 100;
      if (r > 0.86) return; // not every child scans every day → real gaps
      const late = r > 0.74;
      const present = late ? 35 + Math.floor(r * 12) : 18 + Math.floor(r * 14);
      rows.push({
        id: `att-${d}-${s.id}`,
        studentId: s.id,
        date: d,
        timeIn: minutesToHHMM(6 * 60 + present),
        timeOut: null,
        status: late ? "terlambat" : "hadir",
        lateMinutes: late ? present : 0,
        note: "",
      });
    });
    if (rows.filter((x) => x.date === d).length) {
      rows.push({
        id: `att-${d}-sakit`,
        studentId: active[(back * 3) % active.length].id,
        date: d,
        timeIn: null,
        timeOut: null,
        status: "sakit",
        lateMinutes: 0,
        note: "Surat dokter",
      });
    }
  }
  return rows;
}

/* ------------------------------------------------------------- row mapping */

const toClass = (r) => ({
  id: r.id,
  name: r.name || `Kelas ${r.id}`,
  grade: Number(r.grade) || parseInt(r.id, 10) || 1,
  wali: r.wali || "Belum ditentukan",
  rating: Number(r.rating) || 0,
  pulangMode: Boolean(Number(r.pulang_mode)),
  pulangTime: r.pulang_time || null,
});
const classRow = (c) => ({ id: c.id, name: c.name, grade: c.grade, wali: c.wali, rating: c.rating ?? 0, pulang_mode: c.pulangMode ? 1 : 0, pulang_time: c.pulangTime || null });

const toStudent = (r, guardians = []) => {
  const g = guardians.find((x) => x.student_id === r.id);
  return {
    id: r.id,
    name: r.name,
    classId: r.class_id,
    dob: r.dob || "",
    status: r.status || "aktif",
    photoUrl: r.photo_url || "",
    inputBy: r.input_by || "",
    qrCode: r.qr_code,
    qrActive: Boolean(Number(r.qr_active)),
    qrIssuedAt: r.qr_issued_at || "",
    scoreAvg: Number(r.score_avg) || 0,
    guardian: {
      name: g?.name || "-",
      relation: g?.relation || "Wali",
      phone: g?.phone || "-",
      telegramLinked: Boolean(Number(g?.telegram_linked)),
      tgHandle: g?.tg_handle || "-",
    },
  };
};
const studentRow = (s) => ({
  id: s.id,
  name: s.name,
  class_id: s.classId,
  dob: s.dob,
  status: s.status,
  photo_url: s.photoUrl || "",
  input_by: s.inputBy || "",
  qr_code: s.qrCode,
  qr_active: s.qrActive ? 1 : 0,
  score_avg: s.scoreAvg ?? 0,
});
const guardianRow = (s) => ({
  id: `gd-${s.id}`,
  student_id: s.id,
  name: s.guardian?.name || "",
  relation: s.guardian?.relation || "",
  phone: s.guardian?.phone || "",
  telegram_linked: s.guardian?.telegramLinked ? 1 : 0,
  tg_handle: s.guardian?.tgHandle || "",
});
const toAttendance = (r) => ({
  id: r.id,
  studentId: r.student_id,
  date: r.date,
  timeIn: r.time_in || null,
  timeOut: r.time_out || null,
  status: r.status,
  lateMinutes: Number(r.late_minutes) || 0,
  note: r.note || "",
});
const attendanceRow = (a) => ({
  id: a.id,
  student_id: a.studentId,
  date: a.date,
  time_in: a.timeIn,
  time_out: a.timeOut,
  status: a.status,
  late_minutes: a.lateMinutes || 0,
  note: a.note || "",
});
const toAnnouncement = (r) => ({
  id: r.id,
  kind: "acara",
  title: r.title,
  target: r.target,
  schedule: r.schedule,
  body: r.body,
  photoUrl: r.photo_url || "",
  hasPhoto: Boolean(r.photo_url),
  sentCount: Number(r.sent_count) || 0,
  totalCount: Number(r.total_count) || 0,
  failedCount: Math.max(0, (Number(r.total_count) || 0) - (Number(r.sent_count) || 0)),
  status: r.status || "terkirim",
});
const toTask = (r) => ({
  id: r.id,
  classId: r.class_id,
  subject: r.subject,
  title: r.title,
  dueDate: r.due_date,
  dueAt: r.due_at || null,
  createdAt: r.created_at || null,
  reminderEnabled: Boolean(Number(r.reminder_enabled)),
  reminders: Number(r.reminder_enabled)
    ? ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"]
    : ["Pengingat dimatikan wali kelas"],
});
const toNotification = (r) => ({
  id: r.id,
  to: r.to_label,
  channel: r.channel,
  message: r.message,
  time: r.time,
  status: r.status,
  error: r.error || null,
  read: Boolean(Number(r.read)),
  day: r.date || "",
});
const toInfo = (r) => ({
  id: r.id,
  title: r.title,
  category: r.category,
  date: r.date,
  time: r.time || "",
  target: r.target,
  channel: r.channel,
  body: r.body,
  sent: Number(r.sent) || 0,
});
const toTeacher = (r) => ({
  id: r.id,
  name: r.name,
  nip: r.nip || "",
  role: r.role || "Guru",
  subject: r.subject || "-",
  classId: r.class_id || "-",
  phone: r.phone || "-",
  status: r.status || "aktif",
});
const toAssessment = (r) => ({
  id: r.id,
  type: r.type,
  studentId: r.student_id || undefined,
  teacherId: r.teacher_id || undefined,
  subject: r.subject || undefined,
  score: Number(r.score),
  note: r.note || "",
});
const toLeave = (r) => ({
  id: r.id,
  studentId: r.student_id,
  type: r.type,
  date: r.date,
  startDate: r.start_date || "",
  endDate: r.end_date || "",
  timeFrom: r.time_from || "",
  timeTo: r.time_to || "",
  classId: r.class_id || "",
  template: r.template || "",
  note: r.note || "",
  reason: r.reason,
  attachment: r.attachment || "",
  evidence: r.evidence || r.attachment_url || "",
  status: r.status,
  reviewedBy: r.reviewed_by || "",
  reviewedAt: r.reviewed_at || "",
});
const leaveRow = (lv) => ({
  id: lv.id,
  student_id: lv.studentId,
  type: lv.type,
  date: lv.date || "Hari ini",
  start_date: lv.startDate || "",
  end_date: lv.endDate || "",
  time_from: lv.timeFrom || "",
  time_to: lv.timeTo || "",
  class_id: lv.classId || "",
  template: lv.template || "",
  note: lv.note || "",
  reason: lv.reason,
  attachment: lv.attachment || "",
  evidence: lv.evidence || "",
  status: lv.status,
  reviewed_by: lv.reviewedBy || "",
  reviewed_at: lv.reviewedAt || "",
});
const toTv = (r) => ({
  id: r.id,
  label: r.label,
  username: r.username,
  token: r.token,
  createdVia: r.created_via || "",
  active: Boolean(Number(r.active)),
});
const toAudit = (r) => ({ id: r.id, time: r.time, actor: r.actor, action: r.action, detail: r.detail });

/* ------------------------------------------------------------------ provider */

export function EduraProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("edura_theme") || "obsidian";
    } catch {
      return "obsidian";
    }
  });
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem("edura_lang") || "id";
    } catch {
      return "id";
    }
  });
  const [user, setUser] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(USER_KEY) || "null");
      if (saved?.role) return saved;
    } catch {}
    return { name: "EDURA Administration", role: "edura_admin", classId: "6A", email: "" };
  });

  const [school, setSchool] = useState(INITIAL_SCHOOL);
  const [classes, setClasses] = useState(INITIAL_CLASSES);
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [history, setHistory] = useState(() => seedAttendanceForDemo());
  const [announcements, setAnnouncements] = useState(INITIAL_ANNOUNCEMENTS);
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [auditLog, setAuditLog] = useState(INITIAL_AUDIT);
  const [tvAccounts, setTvAccounts] = useState(INITIAL_TV_ACCOUNTS);
  const [teachers, setTeachers] = useState(INITIAL_TEACHERS);
  const [infoPosts, setInfoPosts] = useState(INITIAL_INFO);
  const [leaveLetters, setLeaveLetters] = useState(INITIAL_LEAVE);
  const [activities, setActivities] = useState(INITIAL_ACTIVITIES);
  const [activitySlots, setActivitySlots] = useState(INITIAL_ACTIVITY_SLOTS);
  const [activitySignups, setActivitySignups] = useState(INITIAL_SIGNUPS);
  const [merits, setMerits] = useState(INITIAL_MERITS);
  const [assessments, setAssessments] = useState(INITIAL_ASSESSMENTS);
  const [telegram, setTelegram] = useState({ connected: false, token: "", botUsername: INITIAL_SCHOOL.botUsername, chatId: "", webhookUrl: "", ownerCode: "", ownerChats: [], dataChatId: "", lastCheck: null, alertSent: false });

  const [hydrating, setHydrating] = useState(true);
  const [offline, setOffline] = useState(false);
  const [syncPending, setSyncPending] = useState(0);
  const [lastSync, setLastSync] = useState(null);
  const [dataSource, setDataSource] = useState("seed"); // seed | server | cache
  const [authRequired, setAuthRequired] = useState(false);

  const [systemAlert, setSystemAlert] = useState(null);
  const [systemNotice, setSystemNotice] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("edura_system_notice") || "null");
    } catch {
      return null;
    }
  });
  const dismissedNoticeRef = useRef("");
  useEffect(() => {
    try {
      dismissedNoticeRef.current = localStorage.getItem("edura_notice_dismissed") || "";
    } catch {}
  }, []);
  const [maintenance, setMaintenance] = useState(() => {
    try {
      return localStorage.getItem("edura_maintenance") === "1";
    } catch {
      return false;
    }
  });

  const [aiAgents, setAiAgents] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("edura_ai_agents_v3") || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch {}
    return INITIAL_AI_AGENTS;
  });
  const [selectedAgentId, setSelectedAgentId] = useState(() => {
    try {
      return localStorage.getItem("edura_agent_selected") || "edura-admin";
    } catch {
      return "edura-admin";
    }
  });
  const [serverAgents, setServerAgents] = useState({ configured: [], hasServerKey: false, catalog: [], providers: [], custom: [] });
  const [agentModels, setAgentModels] = useState({});
  const [aiChatMessages, setAiChatMessages] = useState([
    {
      id: "m-0",
      sender: "ai",
      text: "Saya **Edura**. Pilih agen di atas, tempel tautan bila perlu saya baca, lalu tanyakan data halaman ini atau minta draft pengumuman.",
      via: "Edura context-aware assistant",
    },
  ]);
  const [aiConfig, setAiConfig] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("edura_ai_cfg") || "null");
      if (saved) return saved;
    } catch {}
    return { baseUrl: "https://api.openai.com/v1", apiKey: "", model: "gpt-4o-mini" };
  });
  const [baileys, setBaileys] = useState({
    status: "siap_pairing",
    pairingCode: "EDUR-8492",
    phone: "6281200090009",
    channels: ["Channel Resmi SDN CB 09 Pagi", "Grup Wali Murid 1A–6B", "Grup Dewan Guru"],
  });
  const [toastMsg, setToastMsg] = useState("");
  const [toastKind, setToastKind] = useState("info");

  const bcRef = useRef(null);
  const queueRef = useRef([]);
  const flushingRef = useRef(false);
  const hydratingRef = useRef(true);
  const authWarnedRef = useRef(false);

  const { ref: userRef, get: getUser } = useRefValue(user);
  const { ref: auditRef, get: getAudit } = useRefValue(auditLog);
  const { ref: assessmentsRef, get: getAssessments } = useRefValue(assessments);
  const { ref: historyRef, get: getHistory } = useRefValue(history);
  const { ref: studentsRef, get: getStudents } = useRefValue(students);
  const { ref: aiAgentsRef, get: getAgents } = useRefValue(aiAgents);
  const { ref: selectedAgentRef, get: getSelectedAgentId } = useRefValue(selectedAgentId);
  const { ref: aiConfigRef, get: getAiConfig } = useRefValue(aiConfig);
  const { ref: schoolRef, get: getSchool } = useRefValue(school);
  const { ref: notificationsRef, get: getNotifications } = useRefValue(notifications);
  const { ref: serverAgentsRef } = useRefValue(serverAgents);

  /* ------------------------------------------------------------ theme, lang */

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("edura_theme", theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem("edura_lang", lang);
    } catch {}
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem("edura_maintenance", maintenance ? "1" : "0");
    } catch {}
  }, [maintenance]);

  useEffect(() => {
    try {
      localStorage.setItem("edura_ai_cfg", JSON.stringify(aiConfig));
      localStorage.setItem("edura_ai_agents_v3", JSON.stringify(aiAgents));
      localStorage.setItem("edura_agent_selected", selectedAgentId);
    } catch {}
  }, [aiConfig, aiAgents, selectedAgentId]);

  useEffect(() => {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {}
  }, [user]);

  /* --------------------------------------------------------------- toast */

  const toastTimer = useRef(null);
  const toast = useCallback((msg, kind = "info") => {
    setToastMsg(msg);
    setToastKind(kind);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg((prev) => (prev === msg ? "" : prev)), 3200);
  }, []);

  /* ------------------------------------------------------------ audit log */

  const addAudit = useCallback(
    (actor, action, detail) => {
      const entry = { id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, time: hhmm(), actor, action, detail };
      setAuditLog((prev) => [entry, ...prev]);
      persist("audit_log", entry);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  /* ------------------------------------------------------- offline queue */

  const readQueue = () => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      return [];
    }
  };
  const writeQueue = () => {
    try {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queueRef.current.slice(0, 200)));
    } catch {}
  };

  const flushQueue = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    try {
      while (queueRef.current.length) {
        const item = queueRef.current[0];
        const res = await settle(api.push(item.table, item.row));
        if (res.ok) {
          queueRef.current.shift();
          setOffline(false);
        } else if (res.error?.status === 401 || res.error?.status === 403) {
          // session expired or not allowed — keep the rows queued, tell the user once
          if (!authWarnedRef.current) {
            authWarnedRef.current = true;
            toast("Sesi berakhir — perubahan menunggu sampai kamu masuk lagi.", "warn");
          }
          break;
        } else {
          setOffline(Boolean(res.error?.isOffline));
          if (res.error?.isOffline) break;
          // permanent error (validation) — drop so the queue never jams
          queueRef.current.shift();
        }
        writeQueue();
        setSyncPending(queueRef.current.length);
      }
      if (!queueRef.current.length) setLastSync(new Date().toISOString());
    } finally {
      flushingRef.current = false;
    }
  }, []);

  const persist = useCallback(
    (table, row) => {
      if (!row?.id) return;
      queueRef.current.push({ table, row, at: Date.now() });
      writeQueue();
      setSyncPending(queueRef.current.length);
      if (!hydratingRef.current) flushQueue();
    },
    [flushQueue]
  );

  /* ------------------------------------------------------------- hydration */

  const applyBundle = useCallback((rows) => {
    const guardians = rows.guardians || [];
    if (rows.classes?.length) {
      const mapped = rows.classes.map(toClass);
      setClasses(mapped);
      setStudents((prev) => (rows.students?.length ? rows.students.map((s) => toStudent(s, guardians)) : prev));
    } else if (rows.students?.length) {
      setStudents(rows.students.map((s) => toStudent(s, guardians)));
    }
    if (rows.students?.length) setStudents(rows.students.map((s) => toStudent(s, guardians)));
    if (rows.attendance?.length) setHistory(rows.attendance.map(toAttendance));
    if (rows.announcements?.length) setAnnouncements(rows.announcements.map(toAnnouncement));
    if (rows.tasks?.length) setTasks(rows.tasks.map(toTask));
    if (rows.notifications?.length) setNotifications(rows.notifications.map(toNotification));
    if (rows.audit_log?.length) setAuditLog(rows.audit_log.map(toAudit));
    if (rows.teachers?.length) setTeachers(rows.teachers.map(toTeacher));
    if (rows.info_posts?.length) setInfoPosts(rows.info_posts.map(toInfo));
    if (rows.assessments?.length) setAssessments(rows.assessments.map(toAssessment));
    if (rows.leave_letters?.length) setLeaveLetters(rows.leave_letters.map(toLeave));
    if (rows.activities?.length) setActivities(rows.activities.map(toActivity));
    if (rows.activity_slots?.length) setActivitySlots(rows.activity_slots.map(toSlot));
    if (rows.activity_signups?.length) setActivitySignups(rows.activity_signups.map(toSignup));
    if (rows.merits?.length) setMerits(rows.merits.map(toMerit));
    if (rows.tv_accounts?.length) setTvAccounts(rows.tv_accounts.map(toTv));
    if (rows.meta) {
      if (rows.meta.maintenance !== undefined) setMaintenance(rows.meta.maintenance === "1");
      if (rows.meta.entry_cutoff) setSchool((s) => ({ ...s, entryCutoff: rows.meta.entry_cutoff }));
    }
  }, []);

  const saveCache = useCallback((payload) => {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), payload }));
    } catch {}
  }, []);

  /** Makes sure we hold a token: reuses the stored one, otherwise asks the
   *  server for a scoped session token for the current role (when allowed). */
  const rememberNotice = useCallback((notice) => {
    setSystemNotice(notice);
    try {
      if (notice) localStorage.setItem("edura_system_notice", JSON.stringify(notice));
      else localStorage.removeItem("edura_system_notice");
    } catch {}
  }, []);

  /** Public status check so the login screen can show maintenance + notice
   *  before anyone signs in. */
  const refreshSystemStatus = useCallback(async () => {
    const res = await settle(api.status());
    if (!res.ok || !res.data) return null;
    if (typeof res.data.maintenance === "boolean") setMaintenance(res.data.maintenance);
    if (res.data.entryCutoff) setSchool((s) => ({ ...s, entryCutoff: res.data.entryCutoff }));
    if (res.data.notice !== undefined) {
      const notice = res.data.notice || null;
      rememberNotice(notice);
      if (notice && (notice.audience === "app" || notice.audience === "all") && notice.id !== dismissedNoticeRef.current) {
        setSystemAlert({ ...notice, timestamp: notice.time || notice.timestamp || "" });
      }
    }
    return res.data;
  }, [rememberNotice]);

  const ensureSession = useCallback(async (role) => {
    if (tokenStore.get()) return true;
    // no token in memory: ask the server for a scoped session. When a valid
    // HttpOnly cookie already exists the server simply rotates it.
    const res = await settle(api.session(role));
    if (res.ok && res.data?.token) {
      tokenStore.set(res.data.token);
      authWarnedRef.current = false;
      return true;
    }
    return false;
  }, []);

  const refresh = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setHydrating(true);
      hydratingRef.current = true;
      await ensureSession(getUser().role);
      const [bundleRes, statusRes, agentsRes, tgRes] = await Promise.all([
        settle(api.bundle()),
        settle(api.status()),
        settle(api.agents()),
        settle(api.telegramStatus()),
      ]);

      if (bundleRes.ok && bundleRes.data?.rows) {
        applyBundle(bundleRes.data.rows);
        setDataSource("server");
        setOffline(false);
        setLastSync(bundleRes.data.at || new Date().toISOString());
        saveCache(bundleRes.data.rows);
      } else if (bundleRes.error?.status === 401) {
        // no valid session: keep whatever we already have, do not pretend the server is offline
        setOffline(false);
        try {
          const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
          if (cached?.payload) {
            applyBundle(cached.payload);
            setDataSource("cache");
          }
        } catch {}
        setAuthRequired(true);
      } else {
        setOffline(true);
        try {
          const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
          if (cached?.payload) {
            applyBundle(cached.payload);
            setDataSource("cache");
          }
        } catch {}
      }

      if (statusRes.ok && statusRes.data) {
        if (typeof statusRes.data.maintenance === "boolean") setMaintenance(statusRes.data.maintenance);
        if (statusRes.data.entryCutoff) setSchool((s) => ({ ...s, entryCutoff: statusRes.data.entryCutoff }));
        if (statusRes.data.notice !== undefined) {
          const notice = statusRes.data.notice || null;
          rememberNotice(notice);
          if (notice && (notice.audience === "app" || notice.audience === "all") && notice.id !== dismissedNoticeRef.current) {
            setSystemAlert({ ...notice, timestamp: notice.time || notice.timestamp || "" });
          }
          if (!notice) setSystemAlert(null);
        }
      }
      if (agentsRes.ok && agentsRes.data) {
        setServerAgents(agentsRes.data);
      }
      if (tgRes.ok && tgRes.data) {
        setTelegram((prev) => ({
          ...prev,
          connected: Boolean(tgRes.data.connected),
          botUsername: tgRes.data.botUsername ? `@${tgRes.data.botUsername}` : prev.botUsername,
          chatId: tgRes.data.chatId || "",
          webhookUrl: tgRes.data.webhookUrl || "",
          ownerCode: tgRes.data.ownerCode || "",
          ownerChats: tgRes.data.ownerChats || [],
          dataChatId: tgRes.data.dataChatId || "",
        }));
      }

      hydratingRef.current = false;
      setHydrating(false);
      flushQueue();
    },
    [applyBundle, flushQueue, getUser, rememberNotice, saveCache]
  );

  useEffect(() => {
    queueRef.current = readQueue();
    setSyncPending(queueRef.current.length);
    refreshSystemStatus();
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setOffline(false);
      flushQueue();
    };
    const onOffline = () => setOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [flushQueue]);

  /* ------------------------------------------------- realtime cross-tab sync */

  useEffect(() => {
    if (!("BroadcastChannel" in window)) return undefined;
    bcRef.current = new BroadcastChannel(CHANNEL_NAME);
    bcRef.current.onmessage = (ev) => {
      const msg = ev.data;
      if (!msg?.type) return;
      if (msg.type === "SYSTEM_ALERT") setSystemAlert(msg.payload);
      if (msg.type === "SYNC_ATTENDANCE") setHistory(msg.payload);
      if (msg.type === "SYNC_CLASSES") setClasses(msg.payload);
      if (msg.type === "SYNC_ANNOUNCEMENTS") setAnnouncements(msg.payload);
      if (msg.type === "SYNC_TASKS") setTasks(msg.payload);
      if (msg.type === "SYNC_NOTIFICATIONS") setNotifications(msg.payload);
      if (msg.type === "SYNC_LEAVE") setLeaveLetters(msg.payload);
    };
    return () => bcRef.current?.close();
  }, []);

  const broadcast = useCallback((type, payload) => {
    try {
      bcRef.current?.postMessage({ type, payload });
    } catch {}
  }, []);

  /* ---------------------------------------------------------------- derived */

  const today = isoDate();
  const attendance = useMemo(() => history.filter((a) => a.date === today), [history, today]);

  /* --------------------------------------------------------------- auth */

  const login = useCallback(
    async ({ role, email, password, username, name }) => {
      const identifier = email || username;

      // 1. configured role → real credential login
      const res = await settle(api.login({ role, email: identifier, password }));
      if (res.ok && res.data?.token) {
        tokenStore.set(res.data.token);
        authWarnedRef.current = false;
        setAuthRequired(false);
        const nextUser = { name: name || res.data.email, role: res.data.role || role, email: res.data.email, classId: res.data.scope?.classId || "6A" };
        setUser(nextUser);
        await refresh({ silent: true });
        return { ok: true };
      }
      if (res.error && res.error.status === 401) return { ok: false, error: "Email atau password salah" };
      if (res.error && res.error.status === 423) return { ok: false, error: res.error.message || "Sistem sedang dalam pemeliharaan. Akses ditutup sementara.", maintenance: true };
      if (res.error && res.error.status === 429) return { ok: false, error: "Terlalu banyak percobaan. Tunggu beberapa menit." };
      if (res.error && res.error.isOffline) {
        tokenStore.set("");
        setUser({ name: name || identifier, role, email: identifier, classId: "6A" });
        toast("Server tidak terjangkau — masuk dengan data lokal.", "warn");
        return { ok: true, offline: true };
      }

      // 2. role not configured → ask the server for a scoped local session token
      const session = await settle(api.session(role));
      if (session.ok && session.data?.token) {
        tokenStore.set(session.data.token);
        authWarnedRef.current = false;
        setAuthRequired(false);
        setUser({ name: name || identifier, role, email: identifier, classId: session.data.scope?.classId || "6A" });
        await refresh({ silent: true });
        return { ok: true, localSession: true };
      }
      if (session.error && session.error.status === 423) {
        return { ok: false, error: "Sistem sedang dalam pemeliharaan. Akses ditutup sementara.", maintenance: true };
      }
      if (session.error && session.error.status === 403) {
        return { ok: false, error: "Sesi lokal dimatikan di server. Hubungi admin untuk akun." };
      }
      if (session.error && session.error.isOffline) {
        tokenStore.set("");
        setUser({ name: name || identifier, role, email: identifier, classId: "6A" });
        toast("Server tidak terjangkau — masuk dengan data lokal.", "warn");
        return { ok: true, offline: true };
      }
      tokenStore.set("");
      setUser({ name: name || identifier, role, email: identifier, classId: "6A" });
      return { ok: true, unconfigured: true };
    },
    [refresh, toast, ensureSession]
  );

  const logout = useCallback(() => {
    tokenStore.set("");
    authWarnedRef.current = false;
    setAuthRequired(false);
    // clear the HttpOnly session cookie + CSRF cookie on the server too
    try {
      api.logout();
    } catch {}
    setUser({ name: "EDURA Administration", role: "edura_admin", classId: "6A", email: "" });
  }, []);

  const saveSchool = useCallback(
    async (patch) => {
      setSchool((s) => ({ ...s, ...patch }));
      if (patch.entryCutoff) await settle(api.saveSettings({ entryCutoff: patch.entryCutoff }));
    },
    []
  );

  /* ----------------------------------------------------------- classes */

  const addClass = useCallback(
    (cls) => {
      const id = String(cls.id || "").toUpperCase().trim();
      if (!id) return false;
      if (classesRef.current.some((c) => c.id === id)) {
        toast(`Kelas ${id} sudah ada.`, "warn");
        return false;
      }
      const item = { id, name: `Kelas ${id}`, grade: parseInt(id, 10) || 1, wali: cls.wali || "Belum ditentukan", pulangMode: false, pulangTime: null, rating: 0 };
      setClasses((prev) => [...prev, item].sort((a, b) => a.id.localeCompare(b.id)));
      persist("classes", classRow(item));
      addAudit(getUser().name, "Tambah Kelas", `${item.name} · Wali: ${item.wali}`);
      toast(`Kelas ${id} ditambahkan.`, "ok");
      return true;
    },
    [addAudit, persist, toast, getUser]
  );
  const { ref: classesRef } = useRefValue(classes);

  const updateTeacher = useCallback(
    (id, patch) => {
      setTeachers((prev) => {
        const next = prev.map((t) => (t.id === id ? { ...t, ...patch } : t));
        const changed = next.find((t) => t.id === id);
        if (changed) {
          persist("teachers", {
            id: changed.id,
            name: changed.name,
            nip: changed.nip,
            role: changed.role,
            subject: changed.subject,
            class_id: changed.classId,
            phone: changed.phone,
            status: changed.status,
          });
        }
        return next;
      });
      addAudit(getUser().name, "Ubah Data Guru", `${patch.name || id}`);
      toast("Data guru diperbarui.", "ok");
    },
    [addAudit, persist, toast, getUser]
  );

  const deleteTeacher = useCallback(
    (id) => {
      const tch = teachersRef.current.find((t) => t.id === id);
      setTeachers((prev) => prev.filter((t) => t.id !== id));
      settle(api.remove("teachers", id));
      if (tch) addAudit(getUser().name, "Hapus Guru", `${tch.name} · ${tch.role}`);
      toast("Guru dihapus.", "ok");
    },
    [addAudit, toast, getUser]
  );
  const { ref: teachersRef } = useRefValue(teachers);

  const updateClassWali = useCallback(
    (classId, wali) => {
      setClasses((prev) => {
        const next = prev.map((c) => (c.id === classId ? { ...c, wali } : c));
        const changed = next.find((c) => c.id === classId);
        if (changed) persist("classes", classRow(changed));
        return next;
      });
      addAudit(getUser().name, "Ubah Wali Kelas", `${classId} → ${wali}`);
      toast(`Wali kelas ${classId} diperbarui.`, "ok");
    },
    [addAudit, persist, toast, getUser]
  );

  const renameClass = useCallback(
    (classId, name) => {
      const clean = String(name || "").trim();
      if (clean.length < 3) return false;
      setClasses((prev) => {
        const next = prev.map((c) => (c.id === classId ? { ...c, name: clean } : c));
        const changed = next.find((c) => c.id === classId);
        if (changed) persist("classes", classRow(changed));
        return next;
      });
      addAudit(getUser().name, "Ubah Nama Kelas", `${classId} → ${clean}`);
      toast(`Nama kelas ${classId} diperbarui.`, "ok");
      return true;
    },
    [addAudit, persist, toast, getUser]
  );

  const deleteClass = useCallback(
    (classId) => {
      if (studentsRef.current.some((s) => s.classId === classId && s.status === "aktif")) {
        toast("Kelas masih punya siswa aktif — pindahkan dulu siswanya.", "warn");
        return false;
      }
      setClasses((prev) => prev.filter((c) => c.id !== classId));
      settle(api.remove("classes", classId));
      addAudit(getUser().name, "Hapus Kelas", classId);
      toast(`Kelas ${classId} dihapus.`, "ok");
      return true;
    },
    [addAudit, toast, getUser]
  );

  const addTeacher = useCallback(
    (tch) => {
      const item = { id: `tch-${Date.now()}`, name: tch.name, nip: tch.nip || "", role: tch.role || "Guru", subject: tch.subject || "-", classId: tch.classId || "-", phone: tch.phone || "-", status: "aktif" };
      setTeachers((prev) => [item, ...prev]);
      persist("teachers", { id: item.id, name: item.name, nip: item.nip, role: item.role, subject: item.subject, class_id: item.classId, phone: item.phone, status: item.status });
      addAudit(getUser().name, "Daftar Guru", `${item.name} · ${item.role}`);
      toast(`Guru ${tch.name} terdaftar.`, "ok");
      return item;
    },
    [addAudit, persist, toast, getUser]
  );

  /* ------------------------------------------------------- announcements */

  const guardianCountForTarget = (target) => {
    const active = studentsRef.current.filter((s) => s.status === "aktif");
    if (!target || target === "Semua Wali Murid") return active.length;
    const clsMatch = target.match(/([1-6][AB])/i);
    if (clsMatch) return active.filter((s) => s.classId.toUpperCase() === clsMatch[1].toUpperCase()).length;
    return active.length;
  };

  const createAnnouncement = useCallback(
    (ann) => {
      const total = Math.max(1, guardianCountForTarget(ann.target));
      const linked = studentsRef.current.filter((s) => s.guardian?.telegramLinked).length;
      const item = {
        id: `ann-${Date.now()}`,
        kind: "acara",
        title: ann.title,
        target: ann.target,
        schedule: ann.schedule || "Kirim Sekarang",
        body: ann.body,
        photoUrl: ann.photoUrl || "",
        hasPhoto: Boolean(ann.hasPhoto || ann.photoUrl),
        sentCount: linked,
        totalCount: total,
        failedCount: Math.max(0, total - linked),
        status: linked >= total ? "terkirim" : "sebagian",
      };
      setAnnouncements((prev) => {
        const next = [item, ...prev];
        broadcast("SYNC_ANNOUNCEMENTS", next);
        return next;
      });
      persist("announcements", {
        id: item.id,
        title: item.title,
        target: item.target,
        schedule: item.schedule,
        body: item.body,
        photo_url: item.photoUrl,
        sent_count: item.sentCount,
        total_count: item.totalCount,
        status: item.status,
      });
      addAudit(getUser().name, "Kirim Pengumuman Sekolah", `${ann.title} (${ann.target})`);
      toast(`Pengumuman "${ann.title}" masuk antrean Telegram.`, "ok");
      return item;
    },
    [addAudit, broadcast, persist, toast, getUser]
  );

  const deleteAnnouncement = useCallback(
    (id) => {
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      settle(api.remove("announcements", id));
      toast("Pengumuman dihapus.", "ok");
    },
    [toast]
  );

  const deleteInfoPost = useCallback(
    (id) => {
      setInfoPosts((prev) => prev.filter((p) => p.id !== id));
      settle(api.remove("info_posts", id));
      toast("Info dihapus.", "ok");
    },
    [toast]
  );

  const createTask = useCallback(
    (tsk) => {
      const item = {
        id: `tsk-${Date.now()}`,
        classId: tsk.classId,
        subject: tsk.subject,
        title: tsk.title,
        dueDate: tsk.dueDate,
        dueAt: tsk.dueAt || null,
        createdAt: new Date().toISOString(),
        reminderEnabled: true,
        reminders: ["Saat dibuat (Terkirim)", "Malam H-1 pukul 19.00 (Terjadwal)", "Pagi 06.00 sebelum masuk (Terjadwal)"],
      };
      setTasks((prev) => {
        const next = [item, ...prev];
        broadcast("SYNC_TASKS", next);
        return next;
      });
      persist("tasks", {
        id: item.id,
        class_id: item.classId,
        subject: item.subject,
        title: item.title,
        due_date: item.dueDate,
        due_at: item.dueAt,
        created_at: item.createdAt,
        reminder_enabled: 1,
      });
      addAudit(getUser().name, "Tambah Tugas Kelas", `${tsk.classId} — ${tsk.subject}: ${tsk.title}`);
      toast(`Tugas ${tsk.subject} dibuat & pengingat Telegram dijadwalkan.`, "ok");
      return item;
    },
    [addAudit, broadcast, persist, toast, getUser]
  );

  const deleteTask = useCallback(
    (taskId) => {
      const task = tasksRef.current.find((t) => t.id === taskId);
      setTasks((prev) => {
        const next = prev.filter((t) => t.id !== taskId);
        broadcast("SYNC_TASKS", next);
        return next;
      });
      settle(api.remove("tasks", taskId));
      if (task) addAudit(getUser().name, "Hapus Tugas", `${task.classId} — ${task.subject}: ${task.title}`);
      toast("Tugas dihapus.", "ok");
    },
    [addAudit, broadcast, toast, getUser]
  );
  const { ref: tasksRef } = useRefValue(tasks);

  const toggleTaskReminder = useCallback(
    (taskId) => {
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
        const changed = next.find((t) => t.id === taskId);
        if (changed) persist("tasks", { id: changed.id, class_id: changed.classId, subject: changed.subject, title: changed.title, due_date: changed.dueDate, due_at: changed.dueAt || null, reminder_enabled: changed.reminderEnabled ? 1 : 0 });
        return next;
      });
      toast("Pengaturan pengingat tugas diperbarui.", "ok");
    },
    [broadcast, persist, toast]
  );

  /* ------------------------------------------------------------ info posts */

  const addInfoPost = useCallback(
    (post) => {
      const item = { id: `info-${Date.now()}`, title: post.title, category: post.category || "Event", date: post.date, time: post.time || "", target: post.target || "Semua Wali Murid", channel: post.channel || "Telegram", body: post.body, sent: guardianCountForTarget(post.target) };
      setInfoPosts((prev) => [item, ...prev]);
      persist("info_posts", { id: item.id, title: item.title, category: item.category, date: item.date, time: item.time, target: item.target, channel: item.channel, body: item.body, created_at: new Date().toISOString() });
      addAudit(getUser().name, "Info Sekolah", `${item.title} (${item.category})`);
      toast(`Info "${item.title}" dipublikasikan.`, "ok");
      return item;
    },
    [addAudit, persist, toast, getUser]
  );

  /* ------------------------------------------------------- leave letters */

  const addLeaveLetter = useCallback(
    (lv) => {
      const stu = studentsRef.current.find((s) => s.id === lv.studentId);
      const item = {
        id: `lv-${Date.now()}`,
        studentId: lv.studentId,
        classId: lv.classId || stu?.classId || "",
        type: lv.type || "Izin",
        date: lv.date || "Hari ini",
        startDate: lv.startDate || "",
        endDate: lv.endDate || lv.startDate || "",
        timeFrom: lv.timeFrom || "",
        timeTo: lv.timeTo || "",
        template: lv.template || "",
        note: lv.note || "",
        reason: lv.reason,
        attachment: lv.attachment || "",
        evidence: lv.evidence || "",
        status: "menunggu",
      };
      setLeaveLetters((prev) => {
        const next = [item, ...prev];
        broadcast("SYNC_LEAVE", next);
        return next;
      });
      persist("leave_letters", leaveRow(item));
      addAudit(getUser().name, "Kirim Surat Izin/Sakit", `${item.type} · ${stu?.name || lv.studentId} · ${item.reason}`);
      toast(`Surat ${item.type} dikirim, menunggu verifikasi wali kelas.`, "ok");
      return item;
    },
    [addAudit, broadcast, persist, toast, getUser]
  );

  const approveLeave = useCallback(
    (id, decision = "disetujui", note = "") => {
      const lv = leaveLettersRef.current.find((l) => l.id === id);
      if (!lv) return;
      const reviewer = getUser().name;
      const at = new Date().toISOString();
      const status = decision === "ditolak" ? "ditolak" : "disetujui";
      setLeaveLetters((prev) => {
        const next = prev.map((l) => (l.id === id ? { ...l, status, reviewedBy: reviewer, reviewedAt: at, note: note || l.note } : l));
        broadcast("SYNC_LEAVE", next);
        return next;
      });
      persist("leave_letters", leaveRow({ ...lv, status, reviewedBy: reviewer, reviewedAt: at, note: note || lv.note }));
      const stu = studentsRef.current.find((s) => s.id === lv.studentId);

      if (status === "disetujui") {
        const attStatus = lv.type.toLowerCase() === "sakit" ? "sakit" : "izin";
        const start = lv.startDate || isoDate();
        const end = lv.endDate || start;
        const days = [];
        const [sy, sm, sd] = start.split("-").map(Number);
        const [ey, em, ed] = end.split("-").map(Number);
        if (sy && ey) {
          const cur = wibNow(new Date(sy, sm - 1, sd));
          const last = wibNow(new Date(ey, em - 1, ed));
          for (let i = 0; i < 60 && cur <= last; i++) {
            days.push(isoDate(cur));
            cur.setDate(cur.getDate() + 1);
          }
        }
        if (!days.length) days.push(isoDate());
        const updatedRows = [];
        setHistory((prev) => {
          let next = [...prev];
          for (const day of days) {
            const existing = next.find((a) => a.studentId === lv.studentId && a.date === day);
            const row = existing
              ? { ...existing, status: attStatus, note: lv.reason }
              : { id: `att-${lv.studentId}-${day}`, studentId: lv.studentId, date: day, timeIn: null, timeOut: null, status: attStatus, lateMinutes: 0, note: lv.reason };
            next = existing ? next.map((a) => (a.id === existing.id ? row : a)) : [...next, row];
            updatedRows.push(row);
          }
          broadcast("SYNC_ATTENDANCE", next);
          return next;
        });
        for (const row of updatedRows) persist("attendance", attendanceRow(row));
        addAudit(reviewer, "Setujui Surat", `${lv.type} · ${stu?.name || lv.studentId} · ${days.length} hari → ${attStatus}`);
        toast(`Surat disetujui — absensi ${stu?.name || "siswa"} ${days.length} hari ditandai ${attStatus}.`, "ok");
      } else {
        addAudit(reviewer, "Tolak Surat", `${lv.type} · ${stu?.name || lv.studentId}${note ? ` · ${note}` : ""}`);
        toast("Surat ditolak.", "warn");
      }
    },
    [addAudit, broadcast, persist, toast, getUser]
  );

  const { ref: leaveLettersRef } = useRefValue(leaveLetters);
  const { ref: activitiesRef } = useRefValue(activities);
  const { ref: activitySignupsRef } = useRefValue(activitySignups);
  const { ref: meritsRef } = useRefValue(merits);

  /* ----------------------------------------------------------- assessments */

  const saveAssessment = useCallback(
    (entry) => {
      const now = Date.now();
      if (entry.type === "siswa") {
        const current = getAssessments();
        const idx = current.findIndex((a) => a.type === "siswa" && a.studentId === entry.studentId && a.subject === entry.subject);
        const item = { id: idx >= 0 ? current[idx].id : `as-${now}`, type: "siswa", studentId: entry.studentId, subject: entry.subject, score: Number(entry.score), note: entry.note || "" };
        const next = idx >= 0 ? current.map((a, i) => (i === idx ? item : a)) : [item, ...current];
        setAssessments(next);
        persist("assessments", { id: item.id, type: "siswa", student_id: item.studentId, teacher_id: null, subject: item.subject, score: item.score, note: item.note, created_at: new Date().toISOString() });

        // Recompute the average from the source of truth (all subjects of this student).
        const scores = next.filter((a) => a.type === "siswa" && a.studentId === entry.studentId).map((a) => Number(a.score)).filter(Number.isFinite);
        const avg = scores.length ? Math.round((scores.reduce((x, y) => x + y, 0) / scores.length) * 10) / 10 : 0;
        setStudents((prev) => prev.map((s) => (s.id === entry.studentId ? { ...s, scoreAvg: avg } : s)));
        const stu = studentsRef.current.find((s) => s.id === entry.studentId);
        if (stu) persist("students", studentRow({ ...stu, scoreAvg: avg }));
        toast("Nilai siswa disimpan.", "ok");
        return item;
      }
      if (entry.type === "guru") {
        const current = getAssessments();
        const idx = current.findIndex((a) => a.type === "guru" && a.teacherId === entry.teacherId);
        const item = { id: idx >= 0 ? current[idx].id : `as-${now}`, type: "guru", teacherId: entry.teacherId, score: Number(entry.score), note: entry.note || "" };
        const next = idx >= 0 ? current.map((a, i) => (i === idx ? item : a)) : [item, ...current];
        setAssessments(next);
        persist("assessments", { id: item.id, type: "guru", student_id: null, teacher_id: item.teacherId, subject: null, score: item.score, note: item.note, created_at: new Date().toISOString() });
        toast("Penilaian guru disimpan.", "ok");
        return item;
      }
      return null;
    },
    [getAssessments, persist, toast]
  );

  /* ------------------------------------------------------------- telegram */

  const connectTelegram = useCallback(
    async (token) => {
      const valid = /^\d{6,12}:[\w-]{20,}$/.test(String(token || "").trim());
      if (!valid) {
        toast("Format token BotFather tidak valid (contoh 123456:AA...).", "warn");
        return false;
      }
      const res = await settle(api.telegramConnect(token.trim()));
      if (res.ok && res.data?.ok) {
        setTelegram({ connected: true, token: token.trim(), botUsername: `@${res.data.botUsername}`, lastCheck: new Date().toISOString(), alertSent: false });
        setSchool((s) => ({ ...s, botUsername: `@${res.data.botUsername}` }));
        toast(`Bot @${res.data.botUsername} tersambung ke Telegram.`, "ok");
        return true;
      }
      // Server unreachable: keep a local session so the UI still works offline.
      if (res.error?.isOffline) {
        setTelegram({ connected: true, token: token.trim(), botUsername: schoolRef.current.botUsername, lastCheck: new Date().toISOString(), alertSent: false });
        toast("Token tersimpan lokal (server offline).", "warn");
        return true;
      }
      toast(res.error?.message || "Telegram menolak token", "danger");
      return false;
    },
    [toast]
  );

  const saveTelegramChatId = useCallback(
    async (chatId) => {
      const clean = String(chatId || "").trim();
      const res = await settle(api.telegramChatId(clean));
      if (res.ok) {
        setTelegram((prev) => ({ ...prev, chatId: clean }));
        toast("Chat ID channel Telegram disimpan.", "ok");
        return true;
      }
      toast(res.error?.message || "Gagal menyimpan chat ID", "danger");
      return false;
    },
    [toast]
  );

  const setupTelegramWebhook = useCallback(
    async (dataChatId) => {
      const res = await settle(api.telegramWebhook(dataChatId));
      if (res.ok && res.data?.ok) {
        setTelegram((prev) => ({ ...prev, webhookUrl: res.data.url || "", ownerCode: res.data.ownerCode || prev.ownerCode, dataChatId: dataChatId || prev.dataChatId }));
        toast("Webhook Telegram aktif. Bot siap menerima data murid.", "ok");
        return res.data;
      }
      toast(res.error?.message || "Gagal mendaftarkan webhook", "danger");
      return null;
    },
    [toast]
  );

  const pollTelegram = useCallback(async () => {
    const res = await settle(api.telegramPoll());
    if (res.ok && res.data?.ok) {
      if (res.data.handled > 0) toast(`${res.data.handled} perintah bot diproses.`, "ok");
      return res.data;
    }
    toast(res.error?.message || "Gagal memeriksa pesan bot", "danger");
    return null;
  }, [toast]);

  const reportTelegramDisconnect = useCallback(() => {
    setTelegram((prev) => ({ ...prev, connected: false, alertSent: true }));
    const n = {
      id: `ntf-${Date.now()}`,
      to: "Owner EDURA & Ketua Sekolah",
      channel: "Sistem",
      message: "Bot Telegram terputus. Pengiriman notifikasi ditahan sementara.",
      time: hhmm(),
      status: "gagal",
      error: "Koneksi bot terputus",
    };
    setNotifications((prev) => [n, ...prev]);
    persist("notifications", { id: n.id, to_label: n.to, channel: n.channel, message: n.message, time: n.time, status: n.status, error: n.error });
    addAudit("Sistem", "Bot Telegram Terputus", "Notifikasi ke owner dikirim");
    toast("Peringatan: bot Telegram terputus.", "warn");
  }, [addAudit, persist, toast]);

  /* -------------------------------------------------------- notifications */

  const queueNotification = useCallback(
    (student, message, timeStr) => {
      const linked = student.guardian?.telegramLinked;
      const n = {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        to: `${student.guardian?.name || "Wali Murid"} (Wali ${student.name.split(" ")[0]} ${student.classId})`,
        channel: "Telegram",
        message,
        time: timeStr,
        status: linked ? "terkirim" : "gagal",
        error: linked ? null : "Akun Telegram belum ditautkan",
        read: false,
        day: isoDate(),
      };
      persist("notifications", { id: n.id, to_label: n.to, channel: n.channel, message: n.message, time: n.time, status: n.status, error: n.error || "", read: 0, date: n.day });
      setNotifications((prev) => {
        const next = [n, ...prev];
        broadcast("SYNC_NOTIFICATIONS", next);
        return next;
      });
    },
    [broadcast, persist]
  );

  const retryNotification = useCallback(
    (id) => {
      const target = notificationsRef.current.find((n) => n.id === id);
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, status: "terkirim", error: null, read: true } : n));
        broadcast("SYNC_NOTIFICATIONS", next);
        return next;
      });
      if (target) persist("notifications", { id: target.id, to_label: target.to, channel: target.channel, message: target.message, time: target.time, status: "terkirim", error: "", read: 1 });
      toast("Notifikasi berhasil dikirim ulang.", "ok");
    },
    [broadcast, persist, toast]
  );

  const markNotificationRead = useCallback(
    (id, read = true) => {
      setNotifications((prev) => {
        const next = prev.map((n) => (n.id === id ? { ...n, read } : n));
        broadcast("SYNC_NOTIFICATIONS", next);
        return next;
      });
      const target = notificationsRef.current.find((n) => n.id === id);
      if (target) persist("notifications", { id: target.id, to_label: target.to, channel: target.channel, message: target.message, time: target.time, status: target.status, error: target.error || "", read: read ? 1 : 0 });
    },
    [broadcast, persist]
  );

  const markAllNotificationsRead = useCallback(() => {
    const unread = notificationsRef.current.filter((n) => !n.read);
    if (!unread.length) return;
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      broadcast("SYNC_NOTIFICATIONS", next);
      return next;
    });
    for (const n of unread) {
      persist("notifications", { id: n.id, to_label: n.to, channel: n.channel, message: n.message, time: n.time, status: n.status, error: n.error || "", read: 1 });
    }
    toast(`${unread.length} notifikasi ditandai sudah dibaca.`, "ok");
  }, [broadcast, persist, toast]);

  /* ---------------------------------------------------------- aktiviti */

  const createActivity = useCallback(
    (input) => {
      const item = {
        id: `act-${Date.now()}`,
        kind: input.kind || "kehadiran",
        title: String(input.title || "").trim() || "Aktiviti baru",
        date: input.date || isoDate(),
        startTime: input.startTime || "",
        endTime: input.endTime || "",
        place: input.place || "",
        quota: Number(input.quota) || 0,
        classScope: input.classScope || "ALL",
        pic: input.pic || "",
        status: input.status || "aktif",
        autoNotify: input.autoNotify !== false,
        createdAt: new Date().toISOString(),
      };
      setActivities((prev) => [item, ...prev]);
      persist("activities", activityRow(item));
      addAudit(getUser().name, "Tambah Aktiviti", `${item.title} (${item.kind})`);
      toast(`Aktiviti "${item.title}" dibuat.`, "ok");
      return item;
    },
    [addAudit, persist, toast, getUser]
  );

  const updateActivity = useCallback(
    (id, patch) => {
      setActivities((prev) => {
        const next = prev.map((a) => (a.id === id ? { ...a, ...patch } : a));
        const changed = next.find((a) => a.id === id);
        if (changed) persist("activities", activityRow(changed));
        return next;
      });
    },
    [persist]
  );

  const deleteActivity = useCallback(
    (id) => {
      setActivities((prev) => prev.filter((a) => a.id !== id));
      setActivitySlots((prev) => prev.filter((s) => s.activityId !== id));
      settle(api.remove("activities", id));
      addAudit(getUser().name, "Hapus Aktiviti", id);
      toast("Aktiviti dihapus.", "ok");
    },
    [addAudit, toast, getUser]
  );

  const addActivitySlot = useCallback(
    (activityId, slot) => {
      const item = {
        id: `slot-${Date.now()}`,
        activityId,
        startTime: slot.startTime || "",
        endTime: slot.endTime || "",
        title: String(slot.title || "").trim(),
        pic: slot.pic || "",
        place: slot.place || "",
        sort: Number(slot.sort) || 0,
      };
      setActivitySlots((prev) => [...prev, item]);
      persist("activity_slots", slotRow(item));
      return item;
    },
    [persist]
  );

  const deleteActivitySlot = useCallback(
    (id) => {
      setActivitySlots((prev) => prev.filter((s) => s.id !== id));
      settle(api.remove("activity_slots", id));
    },
    []
  );

  /** Scan a student into an activity. Quota + duplicate + merit rules live here. */
  const scanActivity = useCallback(
    (activityId, qrCodeOrStudentId, opts = {}) => {
      const activity = activitiesRef.current.find((a) => a.id === activityId);
      const student = studentsRef.current.find((s) => s.qrCode === qrCodeOrStudentId || s.id === qrCodeOrStudentId);
      if (!activity) return { ok: false, reason: "no-activity" };
      if (!student) {
        toast("Kode QR tidak dikenali.", "danger");
        return { ok: false, reason: "unknown" };
      }
      if (!student.qrActive || student.status !== "aktif") {
        toast(`Kartu ${student.name} nonaktif.`, "warn");
        return { ok: false, reason: "inactive", student };
      }
      if (activity.classScope && activity.classScope !== "ALL" && activity.classScope !== student.classId) {
        toast(`${student.name} bukan dari kelas ${activity.classScope}.`, "warn");
        return { ok: false, reason: "wrong-class", student };
      }
      const list = activitySignupsRef.current;
      const already = list.find((x) => x.activityId === activityId && x.studentId === student.id);
      if (already) {
        toast(`${student.name} sudah tercatat di ${activity.title} — anti dobel scan.`, "warn");
        return { ok: false, reason: "duplicate", student, activity, signup: already };
      }
      if (activity.quota > 0) {
        const filled = list.filter((x) => x.activityId === activityId).length;
        if (filled >= activity.quota) {
          toast(`Kuota penuh (${filled}/${activity.quota}) — ${student.name} tidak bisa masuk.`, "danger");
          return { ok: false, reason: "quota-full", student, activity, filled };
        }
      }
      const meritPoints = activity.kind === "merit" ? 20 : activity.kind === "event" ? 5 : activity.kind === "kehadiran" ? 2 : 0;
      const badge = activity.kind === "merit" ? "Bintang Dedikasi" : activity.kind === "event" ? "Peserta" : "";
      const signup = {
        id: `sup-${Date.now()}`,
        activityId,
        studentId: student.id,
        status: "hadir",
        merit: meritPoints,
        reason: activity.kind === "merit" ? String(opts.reason || "Apresiasi dari sekolah") : "",
        badge,
        scannedAt: hhmm(),
        scannedBy: getUser().name,
        note: "",
      };
      setActivitySignups((prev) => [signup, ...prev]);
      persist("activity_signups", signupRow(signup));
      if (meritPoints > 0) {
        const merit = { id: `mrt-${Date.now()}`, studentId: student.id, activityId, points: meritPoints, reason: signup.reason, badge, createdAt: isoDate(), createdBy: getUser().name };
        setMerits((prev) => [merit, ...prev]);
        persist("merits", meritRow(merit));
      }
      const filled = list.filter((x) => x.activityId === activityId).length + 1;
      addAudit(getUser().name, "Scan Aktiviti", `${activity.title} · ${student.name} · +${meritPoints} merit`);
      const msg =
        activity.kind === "merit"
          ? `${student.name} menerima apresiasi "${signup.reason || "Bintang Dedikasi"}" (+${meritPoints} merit).`
          : `${student.name} tercatat hadir di ${activity.title} pukul ${signup.scannedAt}.`;
      queueNotification(student, msg, signup.scannedAt);
      toast(`${student.name} · ${activity.title}${meritPoints ? ` (+${meritPoints} merit)` : ""}`, "ok");
      return { ok: true, student, activity, signup, filled, quota: activity.quota };
    },
    [addAudit, persist, queueNotification, toast, getUser]
  );

  /** Close an activity and (optionally) notify every guardian of participants. */
  const finishActivity = useCallback(
    (activityId) => {
      const activity = activitiesRef.current.find((a) => a.id === activityId);
      if (!activity) return;
      setActivities((prev) => {
        const next = prev.map((a) => (a.id === activityId ? { ...a, status: "selesai" } : a));
        const changed = next.find((a) => a.id === activityId);
        if (changed) persist("activities", activityRow(changed));
        return next;
      });
      if (!activity.autoNotify) {
        addAudit(getUser().name, "Selesai Aktiviti", `${activity.title} (notifikasi manual dimatikan)`);
        toast(`Aktiviti "${activity.title}" ditutup.`, "ok");
        return;
      }
      const signups = activitySignupsRef.current.filter((x) => x.activityId === activityId);
      const seen = new Set();
      for (const su of signups) {
        const stu = studentsRef.current.find((s) => s.id === su.studentId);
        if (!stu || seen.has(stu.id)) continue;
        seen.add(stu.id);
        const meritText = su.merit ? ` Merit +${su.merit}${su.badge ? ` (${su.badge})` : ""}.` : "";
        queueNotification(stu, `Program "${activity.title}" selesai. ${stu.name} tercatat hadir.${meritText}`, hhmm());
      }
      addAudit(getUser().name, "Selesai Aktiviti", `${activity.title} · ${seen.size} wali murid diberi tahu`);
      toast(`Aktiviti "${activity.title}" selesai — ${seen.size} wali murid dinotifikasi.`, "ok");
    },
    [addAudit, persist, queueNotification, toast, getUser]
  );

  const studentMerits = useCallback(
    (studentId) => meritsRef.current.filter((m) => m.studentId === studentId).reduce((sum, m) => sum + (Number(m.points) || 0), 0),
    []
  );

  /* ----------------------------------------------------------- scan & QR */

  const cutoffMinutes = useCallback(() => {
    const [h, m] = String(schoolRef.current.entryCutoff || "06.30").split(/[.:]/).map(Number);
    return (h || 6) * 60 + (m || 30);
  }, [schoolRef]);

  const scanQr = useCallback(
    (qrCodeOrStudentId, timeMins) => {
      const student = studentsRef.current.find((s) => s.qrCode === qrCodeOrStudentId || s.id === qrCodeOrStudentId);
      if (!student) {
        toast("Kode QR tidak dikenali atau sudah dinonaktifkan.", "danger");
        return { ok: false, reason: "unknown" };
      }
      if (!student.qrActive || student.status !== "aktif") {
        toast(`Kartu ${student.name} nonaktif (${student.status}).`, "warn");
        return { ok: false, reason: "inactive", student };
      }
      const day = isoDate();
      const mins = Number.isFinite(Number(timeMins)) ? Number(timeMins) : minutesOfDay();
      const timeStr = minutesToHHMM(mins);
      const list = getHistory();
      const existing = list.find((a) => a.studentId === student.id && a.date === day);
      const cls = classesRef.current.find((c) => c.id === student.classId);

      if (cls?.pulangMode) {
        if (!existing || !existing.timeIn) {
          toast(`${student.name} belum tercatat masuk hari ini.`, "warn");
          return { ok: false, reason: "no-checkin", student };
        }
        if (existing.timeOut) {
          toast(`${student.name} sudah tercatat pulang — anti dobel scan.`, "warn");
          return { ok: false, reason: "duplicate", student };
        }
        const updated = { ...existing, timeOut: timeStr };
        const next = list.map((a) => (a.id === existing.id ? updated : a));
        setHistory(next);
        broadcast("SYNC_ATTENDANCE", next);
        persist("attendance", attendanceRow(updated));
        queueNotification(student, `${student.name} telah pulang dari ${schoolRef.current.shortName} pukul ${timeStr}.`, timeStr);
        toast(`${student.name} tercatat PULANG pukul ${timeStr}`, "ok");
        return { ok: true, mode: "pulang", student, timeStr };
      }

      if (existing) {
        toast(`${student.name} sudah tercatat hari ini — anti dobel scan.`, "warn");
        return { ok: false, reason: "duplicate", student, existing };
      }
      const late = Math.max(0, mins - cutoffMinutes());
      const status = late > 0 ? "terlambat" : "hadir";
      const record = { id: `att-${student.id}-${day}`, studentId: student.id, date: day, timeIn: timeStr, timeOut: null, status, lateMinutes: late, note: "" };
      const next = [record, ...list];
      setHistory(next);
      broadcast("SYNC_ATTENDANCE", next);
      persist("attendance", attendanceRow(record));
      const msg =
        late > 0
          ? `${student.name} tiba di ${schoolRef.current.shortName} pukul ${timeStr} dan tercatat terlambat ${late} menit.`
          : `${student.name} tiba di ${schoolRef.current.shortName} pukul ${timeStr} (Hadir tepat waktu).`;
      queueNotification(student, msg, timeStr);
      toast(late > 0 ? `${student.name} TERLAMBAT ${late} menit` : `${student.name} HADIR pukul ${timeStr}`, late > 0 ? "warn" : "ok");
      return { ok: true, mode: "masuk", student, timeStr, late, status };
    },
    [broadcast, cutoffMinutes, getHistory, persist, queueNotification, toast]
  );

  const togglePulang = useCallback(
    (classId, customTime = null) => {
      const cls = classesRef.current.find((c) => c.id === classId);
      if (!cls) return;
      const nextMode = !cls.pulangMode;
      let updated = null;
      setClasses((prev) => {
        const next = prev.map((c) => {
          if (c.id !== classId) return c;
          updated = { ...c, pulangMode: nextMode, pulangTime: nextMode ? customTime || "Mode Pulang Aktif" : null };
          return updated;
        });
        broadcast("SYNC_CLASSES", next);
        return next;
      });
      if (updated) persist("classes", classRow(updated));
      addAudit(getUser().name, nextMode ? "Mulai Pulang Kelas" : "Tutup Mode Pulang", `${cls.name}${customTime ? ` (${customTime})` : ""}`);
      toast(nextMode ? `Mode Pulang ${cls.name} diaktifkan!` : `Mode Pulang ${cls.name} dimatikan.`, "ok");
    },
    [addAudit, broadcast, persist, toast, getUser]
  );

  const correctAttendance = useCallback(
    (studentId, newStatus, reason) => {
      if (!String(reason || "").trim()) {
        toast("Alasan koreksi wajib diisi.", "warn");
        return false;
      }
      const student = studentsRef.current.find((s) => s.id === studentId);
      const day = isoDate();
      const list = getHistory();
      const existing = list.find((a) => a.studentId === studentId && a.date === day);
      const record = existing
        ? { ...existing, status: newStatus, lateMinutes: 0, note: reason }
        : { id: `att-${studentId}-${day}`, studentId, date: day, timeIn: null, timeOut: null, status: newStatus, lateMinutes: 0, note: reason };
      const next = existing ? list.map((a) => (a.id === existing.id ? record : a)) : [record, ...list];
      setHistory(next);
      broadcast("SYNC_ATTENDANCE", next);
      persist("attendance", attendanceRow(record));
      addAudit(getUser().name, "Koreksi Absensi", `${student?.name} → ${newStatus.toUpperCase()} (Alasan: ${reason})`);
      toast(`Status ${student?.name} diperbarui menjadi ${newStatus}.`, "ok");
      return true;
    },
    [addAudit, broadcast, getHistory, persist, toast, getUser]
  );

  const reissueQr = useCallback(
    (studentId) => {
      const student = studentsRef.current.find((s) => s.id === studentId);
      if (!student) return null;
      const oldCode = student.qrCode;
      const newCode = randomQrCode();
      setStudents((prev) => {
        const next = prev.map((s) => (s.id === studentId ? { ...s, qrCode: newCode, qrActive: true, qrIssuedAt: isoDate() } : s));
        const changed = next.find((s) => s.id === studentId);
        if (changed) persist("students", studentRow(changed));
        return next;
      });
      addAudit(getUser().name, "Terbitkan Ulang Kartu QR", `${student.name}: ${oldCode} dinonaktifkan → terbit ${newCode}`);
      toast(`Kartu lama dinonaktifkan. Kode baru: ${newCode}`, "ok");
      return newCode;
    },
    [addAudit, persist, toast, getUser]
  );

  const deactivateQr = useCallback(
    (studentId) => {
      const student = studentsRef.current.find((s) => s.id === studentId);
      if (!student) return;
      setStudents((prev) => {
        const next = prev.map((s) => (s.id === studentId ? { ...s, qrActive: false } : s));
        const changed = next.find((s) => s.id === studentId);
        if (changed) persist("students", studentRow(changed));
        return next;
      });
      addAudit(getUser().name, "Nonaktifkan Kartu QR", `${student.name} (${student.qrCode})`);
      toast(`Kartu QR ${student.name} dinonaktifkan.`, "ok");
    },
    [addAudit, persist, toast, getUser]
  );

  const activateQr = useCallback(
    (studentId) => {
      const student = studentsRef.current.find((s) => s.id === studentId);
      if (!student) return;
      setStudents((prev) => {
        const next = prev.map((s) => (s.id === studentId ? { ...s, qrActive: true, qrIssuedAt: s.qrIssuedAt || isoDate() } : s));
        const changed = next.find((s) => s.id === studentId);
        if (changed) persist("students", studentRow(changed));
        return next;
      });
      addAudit(getUser().name, "Aktifkan Kartu QR", `${student.name} (${student.qrCode})`);
      toast(`Kartu QR ${student.name} aktif kembali.`, "ok");
    },
    [addAudit, persist, toast, getUser]
  );

  const addStudent = useCallback(
    (payload) => {
      const newStu = {
        id: `stu-${Date.now()}`,
        name: payload.name,
        classId: payload.classId,
        dob: payload.dob,
        status: payload.status || "aktif",
        photoUrl: payload.photoUrl || "",
        inputBy: getUser().name,
        qrCode: randomQrCode(),
        qrActive: true,
        qrIssuedAt: isoDate(),
        scoreAvg: 0,
        guardian: {
          name: payload.guardianName,
          relation: payload.relation || "Ibu",
          phone: payload.phone,
          telegramLinked: Boolean(payload.tgHandle && payload.tgHandle.startsWith("@")),
          tgHandle: payload.tgHandle || "-",
        },
      };
      setStudents((prev) => [newStu, ...prev]);
      persist("students", studentRow(newStu));
      persist("guardians", guardianRow(newStu));
      addAudit(getUser().name, "Tambah Siswa", `${newStu.name} (${newStu.classId}) + QR ${newStu.qrCode}`);
      toast(`Siswa ${newStu.name} ditambahkan dengan QR acak.`, "ok");
      return newStu;
    },
    [addAudit, persist, toast, getUser]
  );

  const updateStudent = useCallback(
    (studentId, patch) => {
      setStudents((prev) => {
        const next = prev.map((s) => {
          if (s.id !== studentId) return s;
          const merged = { ...s, ...patch, guardian: { ...s.guardian, ...(patch.guardian || {}) } };
          return merged;
        });
        const changed = next.find((s) => s.id === studentId);
        if (changed) {
          persist("students", studentRow(changed));
          persist("guardians", guardianRow(changed));
        }
        return next;
      });
      addAudit(getUser().name, "Ubah Data Siswa", `${patch.name || studentId}`);
      toast("Data siswa diperbarui.", "ok");
    },
    [addAudit, persist, toast, getUser]
  );

  const deleteStudent = useCallback(
    (studentId) => {
      const stu = studentsRef.current.find((s) => s.id === studentId);
      setStudents((prev) => prev.filter((s) => s.id !== studentId));
      setHistory((prev) => prev.filter((a) => a.studentId !== studentId));
      settle(api.remove("students", studentId));
      settle(api.remove("guardians", `gd-${studentId}`));
      if (stu) addAudit(getUser().name, "Hapus Siswa", `${stu.name} (${stu.classId})`);
      toast(`${stu?.name || "Siswa"} dihapus.`, "ok");
    },
    [addAudit, toast, getUser]
  );

  const updateStudentStatus = useCallback(
    (studentId, status) => {
      const student = studentsRef.current.find((s) => s.id === studentId);
      if (!student) return;
      const active = status === "aktif";
      setStudents((prev) => {
        const next = prev.map((s) => (s.id === studentId ? { ...s, status, qrActive: active ? s.qrActive : false } : s));
        const changed = next.find((s) => s.id === studentId);
        if (changed) persist("students", studentRow(changed));
        return next;
      });
      addAudit(getUser().name, "Ubah Status Siswa", `${student.name} → ${status}`);
      toast(`Status ${student.name} diubah ke ${status}.`, "ok");
    },
    [addAudit, persist, toast, getUser]
  );

  /* -------------------------------------------------- system alert & TV */

  /** Publishes the system pop-up. `kind` decides where it lands:
   *  kendala/update/darurat → dashboard (+ TV), maintenance → login + block. */
  const triggerSystemAlert = useCallback(
    async ({ severity, title, message, kind = "kendala", audience = "app" }) => {
      const local = {
        id: `sys-${Date.now()}`,
        kind,
        severity: severity || "info",
        audience,
        title,
        message,
        author: `${getUser().name} (Owner / Wakil EDURA)`,
        timestamp: hhmm(),
        at: new Date().toISOString(),
      };
      let saved = local;
      const res = await settle(api.setSystemNotice({ severity: local.severity, title, message, audience, active: true }));
      if (res.ok && res.data?.notice) {
        saved = { ...res.data.notice, kind, timestamp: res.data.notice.time || local.timestamp };
        rememberNotice(saved);
        setOffline(false);
      } else {
        rememberNotice(local);
        if (!res.error?.isOffline) toast("Pengumuman tersimpan lokal — server menolak, cek sesi.", "warn");
      }
      if (audience === "app" || audience === "all") {
        setSystemAlert(saved);
        broadcast("SYSTEM_ALERT", saved);
      } else {
        setSystemAlert(null);
      }
      addAudit(getUser().name, kind === "maintenance" ? "Aktifkan Mode Pemeliharaan" : "Broadcast Pop-up Sistem", `${title}`);
      toast(
        kind === "maintenance"
          ? "Mode pemeliharaan aktif — pop-up tampil di layar login dan akses ditutup."
          : audience === "login"
          ? "Pop-up dipasang di layar login."
          : "Pop-up sistem dikirim ke semua dashboard!",
        "ok"
      );
      return saved;
    },
    [addAudit, broadcast, toast, getUser, rememberNotice]
  );

  const clearSystemNotice = useCallback(async () => {
    const res = await settle(api.setSystemNotice({ active: false }));
    rememberNotice(null);
    setSystemAlert(null);
    broadcast("SYSTEM_ALERT", null);
    if (!res.ok && !res.error?.isOffline) toast("Server tidak bisa dihubungi — pengumuman lokal dihapus.", "warn");
    else toast("Pengumuman sistem dihapus dari semua layar.", "ok");
    addAudit(getUser().name, "Hapus Pengumuman Sistem", "Pengumuman sistem dimatikan");
  }, [addAudit, broadcast, toast, getUser, rememberNotice]);

  const dismissSystemAlert = useCallback(() => {
    const id = systemAlert?.id || "";
    if (id) {
      try {
        dismissedNoticeRef.current = id;
        localStorage.setItem("edura_notice_dismissed", id);
      } catch {}
    }
    setSystemAlert(null);
    broadcast("SYSTEM_ALERT", null);
  }, [broadcast, systemAlert]);

  /** Maintenance is a server flag when an owner/admin session exists, local otherwise. */
  const setMaintenanceMode = useCallback(
    async (enabled, { title = "", message = "" } = {}) => {
      const next = typeof enabled === "function" ? Boolean(enabled(maintenance)) : Boolean(enabled);
      setMaintenance(next);
      const res = await settle(api.setMaintenance(next));
      if (res.ok) {
        setOffline(false);
      } else {
        toast("Gagal mengubah mode pemeliharaan di server — disimpan lokal.", "warn");
      }
      if (next) {
        await triggerSystemAlert({
          kind: "maintenance",
          severity: "danger",
          audience: "login",
          title: title || "Sistem sedang dalam pemeliharaan",
          message:
            message ||
            "Akses sekolah ditutup sementara untuk pemeliharaan. Semua data absensi tersimpan aman. Silakan coba lagi nanti.",
        });
      } else {
        if (systemNotice?.kind === "maintenance") await clearSystemNotice();
        else toast("Mode pemeliharaan dimatikan.", "ok");
      }
      addAudit(getUser().name, next ? "Aktifkan Mode Pemeliharaan" : "Matikan Mode Pemeliharaan", "Status diterapkan ke seluruh perangkat");
    },
    [addAudit, clearSystemNotice, getUser, maintenance, systemNotice, toast, triggerSystemAlert]
  );

  const createTvAccount = useCallback(
    (label, username) => {
      const code = `TV-${Math.floor(1000 + Math.random() * 8999)}`;
      const acc = {
        id: `tv-${Date.now()}`,
        label: label || "TV Bantuan Kerajaan Baru",
        username: username || `tv.ruang${tvAccounts.length + 1}`,
        token: code,
        createdVia: `Telegram ${schoolRef.current.botUsername}`,
        active: true,
      };
      setTvAccounts((prev) => [acc, ...prev]);
      persist("tv_accounts", { id: acc.id, label: acc.label, username: acc.username, token: acc.token, created_via: acc.createdVia, active: 1 });
      addAudit(getUser().name, "Buat Akun TV Sekolah", `${acc.username} (${acc.token}) via Bot Telegram`);
      toast(`Akun TV ${acc.username} dibuat (Token: ${acc.token})`, "ok");
      return acc;
    },
    [addAudit, persist, toast, getUser]
  );

  const updateTvAccount = useCallback(
    (id, patch) => {
      setTvAccounts((prev) => {
        const next = prev.map((a) => (a.id === id ? { ...a, ...patch } : a));
        const changed = next.find((a) => a.id === id);
        if (changed) persist("tv_accounts", { id: changed.id, label: changed.label, username: changed.username, token: changed.token, created_via: changed.createdVia, active: changed.active ? 1 : 0 });
        return next;
      });
    },
    [persist]
  );

  const removeTvAccount = useCallback(
    (id) => {
      setTvAccounts((prev) => prev.filter((a) => a.id !== id));
      settle(api.remove("tv_accounts", id));
      toast("Akun TV dihapus.", "ok");
    },
    [toast]
  );

  const regeneratePairingCode = useCallback(() => {
    const code = `EDUR-${Math.floor(1000 + Math.random() * 8999)}`;
    setBaileys((b) => ({ ...b, pairingCode: code, status: "menunggu_pairing" }));
    toast(`Pairing code baru Baileys: ${code}`, "ok");
    return code;
  }, [toast]);

  /* -------------------------------------------------------------- AI layer */

  const sortedAgents = useMemo(
    () => [...aiAgents].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99)),
    [aiAgents]
  );

  const activeAgent = useMemo(() => {
    const chosen = aiAgents.find((a) => a.id === selectedAgentId);
    if (chosen) return chosen;
    return sortedAgents.find((a) => a.enabled) || sortedAgents[0];
  }, [aiAgents, selectedAgentId, sortedAgents]);

  const agentHasTransport = useCallback(
    (agent) => {
      if (!agent) return false;
      return Boolean(agent.token?.trim() || aiConfigRef.current?.apiKey?.trim() || serverAgentsRef.current?.hasServerKey);
    },
    [aiConfigRef, serverAgentsRef]
  );

  const pushAiMessage = useCallback((message) => {
    setAiChatMessages((prev) => [...prev.slice(-59), { id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ...message }]);
  }, []);

  const clearAiChat = useCallback(() => {
    setAiChatMessages([
      {
        id: `m-${Date.now()}`,
        sender: "ai",
        text: "Chat dibersihkan. Saya tetap mengikuti konteks halaman ini dan hak aksesmu.",
        via: "Edura context-aware assistant",
      },
    ]);
  }, []);

  const recordAiUsage = useCallback((agentId, tokens, latencyMs, model) => {
    setAiAgents((prev) =>
      prev.map((m) =>
        m.id === agentId
          ? { ...m, used: (m.used || 0) + (tokens || 0), latencyMs: latencyMs || m.latencyMs, status: "siap" }
          : m
      )
    );
    if (model) {
      try {
        localStorage.setItem("edura_ai_agents_v3", JSON.stringify(aiAgentsRef.current));
      } catch {}
    }
  }, [aiAgentsRef]);

  const fetchUrlContext = useCallback(async (url) => {
    const res = await settle(api.fetchUrl(url));
    if (res.ok && res.data?.ok) return { ok: true, page: res.data };
    return { ok: false, error: res.error?.message || "Gagal mengambil tautan" };
  }, []);

  const testAgent = useCallback(
    async (agentId) => {
      const agent = aiAgentsRef.current.find((a) => a.id === agentId);
      if (!agent) return { ok: false, detail: "Agen tidak ditemukan" };
      setAiAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, status: "menguji…" } : a)));
      const res = await settle(
        api.aiTest(agent.id, {
          name: agent.name,
          persona: agent.persona,
          baseUrl: agent.baseUrl,
          model: agent.model,
          token: agent.token || aiConfigRef.current?.apiKey || "",
        })
      );
      if (res.ok && res.data) {
        const { ok, latencyMs, detail } = res.data;
        setAiAgents((prev) =>
          prev.map((a) =>
            a.id === agentId
              ? { ...a, status: ok ? "siap" : `gagal: ${shorten(detail) || "error"}`, statusDetail: detail || "", latencyMs: latencyMs || a.latencyMs }
              : a
          )
        );
        return { ok, detail, latencyMs };
      }
      if (agent.token?.trim()) {
        // Direct browser probe when the backend is offline.
        const started = performance.now();
        const direct = await settle(
          directChat({
            baseUrl: agent.baseUrl,
            model: agent.model,
            token: agent.token,
            messages: [{ role: "user", content: "ping" }],
            timeout: 15000,
          })
        );
        const latencyMs = Math.round(performance.now() - started);
        if (direct.ok) {
          setAiAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, status: "siap", latencyMs } : a)));
          return { ok: true, detail: "Langsung dari browser", latencyMs };
        }
        const detail = direct.error?.message || "Gagal";
        setAiAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, status: `gagal: ${shorten(detail)}`, statusDetail: detail } : a)));
        return { ok: false, detail };
      }
      const detail = res.error?.message || "Server tidak menjawab";
      setAiAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, status: `gagal: ${shorten(detail)}`, statusDetail: detail } : a)));
      return { ok: false, detail };
    },
    [aiAgentsRef, aiConfigRef]
  );

  const fetchAgentModels = useCallback(
    async (agentId) => {
      const agent = aiAgentsRef.current.find((a) => a.id === agentId);
      if (!agent) return { ok: false, detail: "Agen tidak ditemukan", models: [] };
      setAgentModels((prev) => ({ ...prev, [agentId]: { ...(prev[agentId] || {}), loading: true } }));
      const cfg = {
        name: agent.name,
        persona: agent.persona,
        baseUrl: agent.baseUrl,
        model: agent.model,
        token: agent.token || aiConfigRef.current?.apiKey || "",
      };
      const res = await settle(api.aiModels(agent.id, cfg));
      let out = null;
      if (res.ok && res.data) {
        out = { ok: Boolean(res.data.ok), detail: res.data.detail || "", models: res.data.models || [], count: res.data.count || (res.data.models || []).length, via: "server" };
      } else if (cfg.token.trim()) {
        const direct = await settle(directModels({ baseUrl: cfg.baseUrl, token: cfg.token }));
        if (direct.ok && direct.data) out = { ok: true, detail: direct.data.detail, models: direct.data.models, count: direct.data.count, via: "browser" };
        else out = { ok: false, detail: direct.error?.message || "Provider tidak menjawab", models: [], count: 0 };
      } else {
        out = { ok: false, detail: res.error?.message || "Server tidak menjawab", models: [], count: 0 };
      }
      setAgentModels((prev) => ({ ...prev, [agentId]: { loading: false, ...out } }));
      return out;
    },
    [aiAgentsRef, aiConfigRef]
  );

  const addAgent = useCallback(() => {
    const id = `agent-${Date.now()}`;
    const item = {
      id,
      name: "Agen Baru",
      tag: "Kustom",
      persona: "Kamu asisten sekolah yang membantu dengan data yang diberikan.",
      provider: "OpenAI-compatible",
      baseUrl: "https://api.openai.com/v1",
      model: "gpt-4o-mini",
      token: "",
      enabled: true,
      priority: (aiAgentsRef.current.length || 0) + 1,
      temperature: 0.3,
      supportsVision: false,
      quota: 50000,
      used: 0,
      latencyMs: 0,
      status: "belum diuji",
    };
    setAiAgents((prev) => [...prev, item]);
    toast("Agen baru ditambahkan — atur model dan tokennya.", "ok");
    return item;
  }, [aiAgentsRef, toast]);

  const updateAgent = useCallback((id, patch) => {
    setAiAgents((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
  }, []);

  const removeAgent = useCallback(
    (id) => {
      setAiAgents((prev) => {
        if (prev.length <= 1) return prev;
        const next = prev.filter((a) => a.id !== id);
        if (selectedAgentRef.current === id) setSelectedAgentId(next[0].id);
        return next;
      });
      toast("Agen dihapus.", "ok");
    },
    [selectedAgentRef, toast]
  );

  const setSelectedAgent = useCallback((id) => {
    setSelectedAgentId(id);
  }, []);

  const askEduraAi = useCallback(
    async ({ prompt, mode = "bubble", photoUrl = "", url = "", pageContext = "Dashboard", agentId, pastMessages = [], onDelta }) => {
      const access = AI_ROLE_ACCESS[getUser().role] || AI_ROLE_ACCESS.wali_murid;
      const canWrite = access.write;
      const agents = aiAgentsRef.current;
      const chosen =
        agents.find((a) => a.id === (agentId || getSelectedAgentId())) || agents.find((a) => a.enabled) || agents[0];
      const schoolCtx = schoolRef.current;
      const todayAtt = getHistory().filter((a) => a.date === isoDate());
      const context = {
        school: schoolCtx.name,
        role: getUser().role,
        roleLabel: access.label,
        canWrite,
        entryCutoff: schoolCtx.entryCutoff,
        activeStudents: getStudents().filter((s) => s.status === "aktif").length,
        hadir: todayAtt.filter((a) => a.status === "hadir").length,
        terlambat: todayAtt.filter((a) => a.status === "terlambat").length,
        izinSakit: todayAtt.filter((a) => ["izin", "sakit", "alpa"].includes(a.status)).length,
        latestAnnouncements: announcements.slice(0, 3).map((a) => `${a.title} (${a.target}, ${a.schedule})`),
        activeTasks: tasks.slice(0, 4).map((t) => `${t.classId} ${t.subject}: ${t.title}`),
        page: pageContext,
        todayISO: isoDate(),
      };

      const persona =
        (mode === "canvas"
          ? "Kamu Edura Tutor untuk siswa SD. Bimbing memahami soal langkah demi langkah dengan pertanyaan pancingan, jangan langsung memberi jawaban akhir. Bahasa Indonesia hangat dan sederhana."
          : chosen?.persona || "Kamu Edura, asisten sekolah.") +
        `\n\nKonteks halaman: ${JSON.stringify(context)}.` +
        (canWrite ? "\nPengguna punya hak tulis penuh." : "\nPengguna hanya bisa membaca.");

      const userContent = photoUrl
        ? [
            { type: "text", text: prompt || "Tolong bantu analisis foto ini." },
            { type: "image_url", image_url: { url: photoUrl } },
          ]
        : prompt || (url ? `Rangkum isi tautan ${url}` : "");

      const messages = [
        ...pastMessages
          .filter((m) => m.text && !m.draftAction)
          .slice(-6)
          .map((m) => ({ role: m.sender === "user" ? "user" : "assistant", content: m.text })),
        { role: "user", content: userContent },
      ];

      const started = performance.now();
      const canTransport = Boolean(chosen && (chosen.token?.trim() || aiConfigRef.current?.apiKey?.trim() || serverAgentsRef.current?.hasServerKey));
      let text = "";
      let error = null;
      let usage = null;
      let latencyMs = 0;
      let via = "";
      let sources = [];

      if (canTransport || url) {
        const payload = {
          agentId: chosen?.id,
          agent: {
            name: chosen?.name,
            persona,
            baseUrl: chosen?.baseUrl || aiConfigRef.current.baseUrl,
            model: chosen?.model || aiConfigRef.current.model,
            token: chosen?.token || aiConfigRef.current.apiKey || "",
            temperature: chosen?.temperature ?? 0.3,
          },
          messages: [{ role: "system", content: persona }, ...messages],
          url: url || undefined,
          maxTokens: 900,
        };

        // Preferred: stream through the backend so text appears as it is generated.
        if (onDelta) {
          try {
            const streamed = await chatStream({
              payload,
              onDelta,
              onMeta: (m) => {
                if (m.sources) sources = m.sources;
              },
            });
            text = streamed.text || "";
            latencyMs = streamed.latencyMs || Math.round(performance.now() - started);
            via = `${streamed.agent?.name || chosen?.name} · ${streamed.agent?.model || chosen?.model}`;
          } catch (streamErr) {
            error = streamErr?.message || "Stream gagal";
          }
        }

        if (!text) {
          const res = await settle(api.aiChat(payload));
          latencyMs = Math.round(performance.now() - started);
          if (res.ok && res.data?.ok && res.data.text) {
            text = res.data.text;
            usage = res.data.usage;
            via = `${res.data.agent?.name || chosen?.name} · ${res.data.agent?.model || chosen?.model}`;
            error = null;
            if (onDelta) onDelta(text);
          } else {
            error = res.error?.message || res.data?.error || "Provider AI gagal menjawab";
            if (chosen?.token?.trim()) {
              const directStart = performance.now();
              const direct = await settle(
                directChat({
                  baseUrl: chosen.baseUrl,
                  model: chosen.model,
                  token: chosen.token,
                  messages: payload.messages,
                  temperature: chosen.temperature,
                })
              );
              if (direct.ok && direct.data.text) {
                text = direct.data.text;
                usage = direct.data.usage;
                latencyMs = Math.round(performance.now() - directStart);
                via = `${chosen.name} · ${chosen.model} (langsung)`;
                error = null;
                if (onDelta) onDelta(text);
              }
            }
          }
        }
      }

      if (!text) {
        const local = localAnswer({ prompt, mode, canWrite, access, context, url, photoUrl, agents });
        text = local.text;
        via = canTransport || url ? "Lokal (provider gagal)" : `Lokal · ${chosen?.name || "Edura"}`;
        if (onDelta) onDelta(text);
      }

      recordAiUsage(chosen?.id, Number(usage?.total_tokens || 0) || Math.round(text.length / 3.5), latencyMs || Math.round(performance.now() - started));
      try {
        api.aiLog({ id: `msg-${Date.now()}`, agentId: chosen?.id, role: "assistant", content: text.slice(0, 2000) });
      } catch {}

      return {
        ok: Boolean(text),
        text,
        error,
        usage,
        latencyMs: latencyMs || Math.round(performance.now() - started),
        via,
        agentId: chosen?.id,
        sources: url ? sources.length ? sources : [url] : [],
        draftAction: canWrite && mode === "bubble" ? parseDraftAction(prompt, photoUrl) : null,
      };
    },
    [announcements, getHistory, getSelectedAgentId, getStudents, getUser, recordAiUsage, tasks, aiAgentsRef, aiConfigRef, serverAgentsRef]
  );

  /* --------------------------------------------------------------- value */

  const value = {
    // config / session
    theme,
    setTheme,
    lang,
    setLang,
    user,
    setUser,
    login,
    logout,
    school,
    setSchool,
    saveSchool,
    hydrating,
    offline,
    authRequired,
    ensureSession,
    refreshSystemStatus,
    syncPending,
    lastSync,
    dataSource,
    refresh,
    // data
    classes,
    students,
    attendance,
    history,
    announcements,
    tasks,
    notifications,
    auditLog,
    tvAccounts,
    teachers,
    infoPosts,
    leaveLetters,
    activities,
    activitySlots,
    activitySignups,
    merits,
    assessments,
    telegram,
    // actions
    addClass,
    updateClassWali,
    renameClass,
    deleteClass,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    addLeaveLetter,
    approveLeave,
    createActivity,
    updateActivity,
    deleteActivity,
    addActivitySlot,
    deleteActivitySlot,
    scanActivity,
    finishActivity,
    studentMerits,
    saveAssessment,
    connectTelegram,
    saveTelegramChatId,
    setupTelegramWebhook,
    pollTelegram,
    reportTelegramDisconnect,
    toast,
    toastMsg,
    toastKind,
    scanQr,
    togglePulang,
    correctAttendance,
    reissueQr,
    deactivateQr,
    activateQr,
    addStudent,
    updateStudent,
    deleteStudent,
    updateStudentStatus,
    createAnnouncement,
    deleteAnnouncement,
    addInfoPost,
    deleteInfoPost,
    createTask,
    deleteTask,
    toggleTaskReminder,
    retryNotification,
    markNotificationRead,
    markAllNotificationsRead,
    createTvAccount,
    updateTvAccount,
    removeTvAccount,
    regeneratePairingCode,
    triggerSystemAlert,
    dismissSystemAlert,
    clearSystemNotice,
    systemNotice,
    maintenanceOn: maintenance,
    addAudit,
    // system
    systemAlert,
    maintenance,
    setMaintenance: setMaintenanceMode,
    // ai
    aiConfig,
    setAiConfig,
    aiAgents,
    aiPool: aiAgents,
    agentModels,
    fetchAgentModels,
    setAiPool: setAiAgents,
    selectedAgentId,
    setSelectedAgentId: setSelectedAgent,
    activeAgent: chosenAgent(aiAgents, selectedAgentId, sortedAgents),
    serverAgents,
    addAgent,
    updateAgent,
    removeAgent,
    testAgent,
    agentHasTransport,
    aiChatMessages,
    setAiChatMessages,
    pushAiMessage,
    clearAiChat,
    recordAiUsage,
    askEduraAi,
    fetchUrlContext,
    aiAccess: AI_ROLE_ACCESS[user.role] || AI_ROLE_ACCESS.wali_murid,
    baileys,
    setBaileys,
  };

  return <EduraContext.Provider value={value}>{children}</EduraContext.Provider>;
}

function shorten(text = "", max = 64) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

function chosenAgent(aiAgents, selectedAgentId, sorted) {
  return aiAgents.find((a) => a.id === selectedAgentId) || sorted.find((a) => a.enabled) || sorted[0];
}

/* local deterministic assistant, used only when no provider answers */
function localAnswer({ prompt, mode, canWrite, access, context, url, photoUrl, agents }) {
  const lower = String(prompt || "").toLowerCase();
  const draft = canWrite ? parseDraftAction(prompt || "", photoUrl) : null;

  if (mode === "canvas") {
    return {
      text: `Mari kita pecah bersama, bukan langsung dijawab.\n\n1. **Apa yang ditanyakan:** dari soal "${String(prompt).slice(0, 64)}", lingkari dulu angka dan kata kuncinya.\n2. **Yang sudah diketahui:** tulis semua angka yang ada di soal.\n3. **Langkah pertama:** pilih satu operasi dan tulis hasilnya di kanvas.\n\nKalau sudah, kirim langkahmu di kolom *coba-coba jawaban* supaya saya beri petunjuk berikutnya.`,
      via: "Edura Tutor (Lokal)",
    };
  }
  if (draft) {
    return {
      text: `Siap, ${context.roleLabel}. Draft pengumuman sudah disusun${photoUrl ? " dengan lampiran foto" : ""}. Periksa lalu tekan **Terbitkan** di kartu bawah.`,
      via: "Edura Writer (Lokal)",
    };
  }
  if (url) {
    return {
      text: `Saya belum bisa membaca tautan ${url} karena provider AI belum tersambung. Isi tautan bisa diambil lewat menu **Pengaturan → Agen AI → Uji koneksi** atau minta admin mengisi kunci provider di server.`,
      via: "Edura (Lokal)",
    };
  }
  if (lower.includes("absen") || lower.includes("hadir") || lower.includes("telat")) {
    return {
      text: `Absensi hari ini (${context.todayISO}): **${context.hadir}** hadir, **${context.terlambat}** terlambat, **${context.izinSakit}** izin/sakit, dari ${context.activeStudents} siswa aktif. Batas masuk ${context.entryCutoff}.`,
      via: "Edura (Lokal)",
    };
  }
  if (lower.includes("tugas") || lower.includes("pr")) {
    return {
      text: `Tugas aktif:\n${context.activeTasks.map((x) => `- ${x}`).join("\n") || "- belum ada"}`,
      via: "Edura (Lokal)",
    };
  }
  if (lower.includes("info") || lower.includes("acara") || lower.includes("event")) {
    return {
      text: `Info terbaru:\n${context.latestAnnouncements.map((x) => `- ${x}`).join("\n") || "- belum ada"}`,
      via: "Edura (Lokal)",
    };
  }
  const enabled = agents.filter((a) => a.enabled).length;
  return {
    text: `Halaman ${context.page}. Hari ini **${context.hadir}** hadir, **${context.terlambat}** terlambat. ${access.write ? 'Tulis misal "Infokan semua ada kerja bakti besok 07.00" untuk membuat draft.' : "Mode baca saja: kamu bisa menanyakan absensi dan info sekolah."}\n\n${enabled} agen aktif — pilih agen di atas, dan hubungkan token provider di Pengaturan bila belum tersambung.`,
    via: "Edura (Lokal)",
  };
}

function parseDraftAction(prompt, photoUrl) {
  const lower = String(prompt || "").toLowerCase();
  const isBroadcast =
    lower.includes("info") ||
    lower.includes("umum") ||
    lower.includes("event") ||
    lower.includes("acara") ||
    lower.includes("kabar") ||
    lower.includes("besok") ||
    lower.includes("tanggal") ||
    lower.includes("pengumuman");
  if (!isBroadcast) return null;
  return {
    type: "announcement",
    title: prompt.length > 54 ? `${prompt.slice(0, 54).trim()}…` : prompt,
    target: lower.includes("6a") ? "Kelas 6A" : lower.includes("6b") ? "Kelas 6B" : "Semua Wali Murid",
    schedule: lower.includes("besok") ? "Besok, 07.00 WIB" : "Kirim Sekarang",
    body: prompt,
    photoUrl,
    hasPhoto: Boolean(photoUrl),
  };
}

function useRefValue(value) {
  const ref = useRef(value);
  ref.current = value;
  const get = useCallback(() => ref.current, [ref]);
  return { ref, get };
}

export const useEdura = () => useContext(EduraContext);
