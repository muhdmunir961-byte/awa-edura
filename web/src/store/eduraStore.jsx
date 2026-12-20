import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api, settle, tokenStore, csrfStore, directChat, directModels, chatStream } from "../lib/api";
import { aiRoutesForRole, detectNavIntent, extractAiActions, readPageSnapshot, routeDesc, routeLabel } from "../lib/aiActions";
import { applyDomLanguage, startDomTranslator } from "../i18n/domTranslate";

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
  owner: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/tugas", "/rapor", "/info", "/edura-canvas", "/tv", "/integrasi", "/rekap", "/notifikasi", "/pengaturan", "/mulai"],
  edura_admin: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/tugas", "/rapor", "/info", "/edura-canvas", "/tv", "/integrasi", "/rekap", "/notifikasi", "/pengaturan", "/mulai"],
  admin: ["/dashboard/admin", "/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/guru", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/tugas", "/rapor", "/info", "/tv", "/rekap", "/notifikasi", "/pengaturan"],
  wali: ["/dashboard/wali-kelas", "/scan", "/siswa", "/kelas", "/penilaian", "/kartu-qr", "/aktiviti", "/pengumuman", "/tugas", "/rapor", "/info", "/edura-canvas", "/rekap", "/notifikasi"],
  tutor: ["/dashboard/wali-kelas", "/edura-canvas", "/siswa", "/kelas", "/penilaian", "/aktiviti", "/pengumuman", "/tugas", "/info", "/kartu-qr", "/rekap", "/notifikasi", "/scan"],
  scan: ["/scan", "/aktiviti", "/tugas", "/info", "/notifikasi"],
  wali_murid: ["/info", "/tugas", "/edura-canvas", "/notifikasi", "/kartu-qr"],
};

export const AI_ROLE_ACCESS = {
  owner: { label: "EDURA Owner", read: true, write: true, scope: "Semua sekolah & konfigurasi platform" },
  edura_admin: { label: "EDURA Administration", read: true, write: true, scope: "Sama seperti Ketua Sekolah + seluruh operasional EDURA" },
  admin: { label: "Ketua Sekolah / Admin", read: true, write: true, scope: "Sekolah sendiri" },
  wali: { label: "Wali Kelas", read: true, write: true, scope: "Kelas sendiri" },
  tutor: { label: "Tutor Pendamping", read: true, write: true, scope: "Pendampingan belajar siswa (Canvas, aktiviti, penilaian)" },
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

/* No demo data: the app starts empty and fills from the server bundle (or the
   last cache). School identity is whatever the school saved in Pengaturan. */
const INITIAL_SCHOOL = {
  name: "Sekolah",
  shortName: "Sekolah",
  entryCutoff: DEFAULT_SCHEDULE.entryCutoff,
  pulangStart: DEFAULT_SCHEDULE.pulangStart,
  pulangEnd: DEFAULT_SCHEDULE.pulangEnd,
  lateGrace: DEFAULT_SCHEDULE.lateGrace,
  academicYear: "",
  botUsername: "",
  holidays: [],
  supportEmail: "",
  supportPhone: "",
  supportHours: "",
  schoolCsEmail: "",
  schoolCsPhone: "",
  schoolCsHours: "",
  schoolCsName: "",
  privacyUpdatedAt: "",
  resendFrom: "",
  ticketEmail: "",
  ticketTelegramChat: "",
  hasResendKey: false,
};

const INITIAL_CLASSES = [];
const INITIAL_STUDENTS = [];
const INITIAL_ANNOUNCEMENTS = [];
const INITIAL_TASKS = [];
const INITIAL_NOTIFICATIONS = [];
const INITIAL_AUDIT = [];
const INITIAL_TV_ACCOUNTS = [];
const INITIAL_TEACHERS = [];
const INITIAL_INFO = [];
const INITIAL_LEAVE = [];
const INITIAL_ACTIVITIES = [];
const INITIAL_ACTIVITY_SLOTS = [];
const INITIAL_SIGNUPS = [];
const INITIAL_MERITS = [];
const INITIAL_ASSESSMENTS = [];

/* ------------------------------------------------------------------ time --- */
export { wibNow, isoDate, hhmm, minutesOfDay, minutesToHHMM, capitalize } from "../lib/time";
import { wibNow, isoDate, hhmm, minutesOfDay, minutesToHHMM, capitalize } from "../lib/time";

const DAY_SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const DAY_LONG = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export { randomQrCode } from "../lib/qr";
import { randomQrCode } from "../lib/qr";
import { DEFAULT_SCHEDULE, resolveScanMode, scheduleState, scanModeToast } from "../lib/schedule";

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
const toSubmission = (r) => ({
  id: r.id,
  taskId: r.task_id || "",
  studentId: r.student_id || "",
  classId: r.class_id || "",
  note: r.note || "",
  photoUrl: r.photo_url || "",
  fileName: r.file_name || "",
  status: r.status || "dikumpul",
  score: r.score === null || r.score === undefined ? null : Number(r.score),
  feedback: r.feedback || "",
  submittedAt: r.submitted_at || "",
  reviewedBy: r.reviewed_by || "",
  reviewedAt: r.reviewed_at || "",
});
const submissionRow = (s) => ({
  id: s.id,
  task_id: s.taskId || "",
  student_id: s.studentId || "",
  class_id: s.classId || "",
  note: s.note || "",
  photo_url: s.photoUrl || "",
  file_name: s.fileName || "",
  status: s.status || "dikumpul",
  score: s.score === null || s.score === undefined ? null : s.score,
  feedback: s.feedback || "",
  submitted_at: s.submittedAt || "",
  reviewed_by: s.reviewedBy || "",
  reviewed_at: s.reviewedAt || "",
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
  photoUrl: r.photo_url || "",
});
const teacherRow = (t) => ({
  id: t.id,
  name: t.name,
  nip: t.nip || "",
  role: t.role || "Guru",
  subject: t.subject || "-",
  class_id: t.classId || "-",
  phone: t.phone || "-",
  status: t.status || "aktif",
  photo_url: t.photoUrl || "",
});
const toGallery = (r) => ({
  id: r.id,
  title: r.title || "",
  caption: r.caption || "",
  category: r.category || "Kegiatan",
  photoUrl: r.photo_url || r.photoUrl || "",
  sort: Number(r.sort) || 0,
  active: r.active === undefined ? true : r.active === true || Boolean(Number(r.active)),
  createdAt: r.created_at || r.createdAt || "",
});
const galleryRow = (g) => ({
  id: g.id,
  title: g.title || "",
  caption: g.caption || "",
  category: g.category || "Kegiatan",
  photo_url: g.photoUrl || "",
  sort: Number(g.sort) || 0,
  active: g.active === false ? 0 : 1,
  created_at: g.createdAt || new Date().toISOString(),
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
    return { name: "EDURA Administration", role: "edura_admin", classId: "", email: "" };
  });

  const [school, setSchool] = useState(INITIAL_SCHOOL);
  const [classes, setClasses] = useState(INITIAL_CLASSES);
  const [students, setStudents] = useState(INITIAL_STUDENTS);
  const [history, setHistory] = useState([]);
  const [announcements, setAnnouncements] = useState(INITIAL_ANNOUNCEMENTS);
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [taskSubmissions, setTaskSubmissions] = useState([]);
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
  const [gallery, setGallery] = useState([]);
  const [publicGallery, setPublicGallery] = useState([]);
  const [assessments, setAssessments] = useState(INITIAL_ASSESSMENTS);
  const [telegram, setTelegram] = useState({ connected: false, token: "", botUsername: INITIAL_SCHOOL.botUsername, chatId: "", webhookUrl: "", ownerCode: "", ownerChats: [], dataChatId: "", channel: "", linkStats: { total: 0, byRole: {} }, lastCheck: null, alertSent: false });

  const [hydrating, setHydrating] = useState(true);
  const [offline, setOffline] = useState(false);
  const [syncPending, setSyncPending] = useState(0);
  const [lastSync, setLastSync] = useState(null);
  const [dataSource, setDataSource] = useState("server"); // server | cache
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
  const [serverAiConfig, setServerAiConfig] = useState({ agents: [], defaultAgentId: "", hasKey: false, agentIdsWithKey: [] });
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
    status: "belum_tersambung",
    pairingCode: "EDUR-0000",
    phone: "",
    channels: ["Channel resmi sekolah", "Grup wali murid", "Grup dewan guru"],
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
  const { ref: serverAiConfigRef, get: getServerAiConfig } = useRefValue(serverAiConfig);
  const currentRouteRef = useRef(typeof window !== "undefined" ? window.location.pathname : "/");
  useEffect(() => {
    const onNav = () => {
      currentRouteRef.current = window.location.pathname;
    };
    window.addEventListener("popstate", onNav);
    window.addEventListener("edura:navigate", onNav);
    return () => {
      window.removeEventListener("popstate", onNav);
      window.removeEventListener("edura:navigate", onNav);
    };
  }, []);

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
    startDomTranslator(lang);
    applyDomLanguage(lang);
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
      localStorage.setItem(QUEUE_KEY, JSON.stringify(queueRef.current.slice(-2000)));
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
    const list = (v) => (Array.isArray(v) ? v : []);
    setClasses(list(rows.classes).map(toClass));
    setStudents(list(rows.students).map((s) => toStudent(s, guardians)));
    setHistory(list(rows.attendance).map(toAttendance));
    setAnnouncements(list(rows.announcements).map(toAnnouncement));
    setTasks(list(rows.tasks).map(toTask));
    setTaskSubmissions(list(rows.task_submissions).map(toSubmission));
    setNotifications(list(rows.notifications).map(toNotification));
    setAuditLog(list(rows.audit_log).map(toAudit));
    setTeachers(list(rows.teachers).map(toTeacher));
    setInfoPosts(list(rows.info_posts).map(toInfo));
    setAssessments(list(rows.assessments).map(toAssessment));
    setLeaveLetters(list(rows.leave_letters).map(toLeave));
    setActivities(list(rows.activities).map(toActivity));
    setActivitySlots(list(rows.activity_slots).map(toSlot));
    setActivitySignups(list(rows.activity_signups).map(toSignup));
    setMerits(list(rows.merits).map(toMerit));
    setGallery(list(rows.school_gallery).map(toGallery));
    setTvAccounts(list(rows.tv_accounts).map(toTv));
    if (rows.meta) {
      if (rows.meta.maintenance !== undefined) setMaintenance(rows.meta.maintenance === "1");
      if (rows.meta.entry_cutoff) setSchool((s) => ({ ...s, entryCutoff: rows.meta.entry_cutoff }));
      if (rows.meta.school_name) setSchool((s) => ({ ...s, name: rows.meta.school_name, shortName: rows.meta.school_name }));
      if (rows.meta.pulang_start) setSchool((s) => ({ ...s, pulangStart: rows.meta.pulang_start }));
      if (rows.meta.pulang_end) setSchool((s) => ({ ...s, pulangEnd: rows.meta.pulang_end }));
      if (rows.meta.support_email !== undefined) setSchool((s) => ({ ...s, supportEmail: rows.meta.support_email || "" }));
      if (rows.meta.support_phone !== undefined) setSchool((s) => ({ ...s, supportPhone: rows.meta.support_phone || "" }));
      if (rows.meta.support_hours !== undefined) setSchool((s) => ({ ...s, supportHours: rows.meta.support_hours || "" }));
      if (rows.meta.privacy_updated_at !== undefined) setSchool((s) => ({ ...s, privacyUpdatedAt: rows.meta.privacy_updated_at || "" }));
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
    if (res.data.schoolName) setSchool((s) => ({ ...s, name: res.data.schoolName, shortName: res.data.schoolName }));
    if (res.data.pulangStart) setSchool((s) => ({ ...s, pulangStart: res.data.pulangStart }));
    if (res.data.pulangEnd) setSchool((s) => ({ ...s, pulangEnd: res.data.pulangEnd }));
    if (res.data.supportEmail !== undefined) setSchool((s) => ({ ...s, supportEmail: res.data.supportEmail || "" }));
    if (res.data.supportPhone !== undefined) setSchool((s) => ({ ...s, supportPhone: res.data.supportPhone || "" }));
    if (res.data.supportHours !== undefined) setSchool((s) => ({ ...s, supportHours: res.data.supportHours || "" }));
    if (res.data.schoolCsEmail !== undefined) setSchool((s) => ({ ...s, schoolCsEmail: res.data.schoolCsEmail || "" }));
    if (res.data.schoolCsPhone !== undefined) setSchool((s) => ({ ...s, schoolCsPhone: res.data.schoolCsPhone || "" }));
    if (res.data.schoolCsHours !== undefined) setSchool((s) => ({ ...s, schoolCsHours: res.data.schoolCsHours || "" }));
    if (res.data.schoolCsName !== undefined) setSchool((s) => ({ ...s, schoolCsName: res.data.schoolCsName || "" }));
    if (res.data.privacyUpdatedAt !== undefined) setSchool((s) => ({ ...s, privacyUpdatedAt: res.data.privacyUpdatedAt || "" }));
    if (res.data.resendFrom !== undefined) setSchool((s) => ({ ...s, resendFrom: res.data.resendFrom || "" }));
    if (res.data.ticketEmail !== undefined) setSchool((s) => ({ ...s, ticketEmail: res.data.ticketEmail || "" }));
    if (res.data.ticketTelegramChat !== undefined) setSchool((s) => ({ ...s, ticketTelegramChat: res.data.ticketTelegramChat || "" }));
    if (res.data.hasResendKey !== undefined) setSchool((s) => ({ ...s, hasResendKey: Boolean(res.data.hasResendKey) }));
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
      if (res.data.csrf) csrfStore.set(res.data.csrf);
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
      const cfgRes = bundleRes.ok ? await settle(api.aiConfig()) : { ok: false };
      if (cfgRes.ok && cfgRes.data) {
        setServerAiConfig(cfgRes.data);
        // Sync agent list from the server so every device sees the same agents.
        const cfg = cfgRes.data;
        if (Array.isArray(cfg.agents) && cfg.agents.length) {
          const priv = ["owner", "edura_admin"].includes(getUser().role);
          setAiAgents((prev) => {
            const localById = new Map(prev.map((a) => [a.id, a]));
            const merged = cfg.agents.map((sa) => {
              const local = localById.get(sa.id);
              if (priv && sa.baseUrl !== undefined) {
                return {
                  ...(local || {}),
                  ...sa,
                  token: sa.token || local?.token || "",
                  hasServerKey: Boolean(sa.hasToken),
                };
              }
              // non-owner only gets id/name/supportsVision/hasToken
              return local ? { ...local, name: sa.name || local.name, supportsVision: Boolean(sa.supportsVision) } : null;
            }).filter(Boolean);
            // keep local-only agents when not privileged; for privileged the server is source of truth
            const next = priv ? merged : [...merged, ...prev.filter((a) => !merged.some((m) => m.id === a.id))];
            try {
              localStorage.setItem("edura_ai_agents_v3", JSON.stringify(next));
            } catch {}
            return next;
          });
          if (cfg.defaultAgentId) {
            try {
              localStorage.setItem("edura_agent_selected", cfg.defaultAgentId);
            } catch {}
            setSelectedAgentId(cfg.defaultAgentId);
          }
        }
      }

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
        if (statusRes.data.schoolName) setSchool((s) => ({ ...s, name: statusRes.data.schoolName, shortName: statusRes.data.schoolName }));
        if (statusRes.data.pulangStart) setSchool((s) => ({ ...s, pulangStart: statusRes.data.pulangStart }));
        if (statusRes.data.pulangEnd) setSchool((s) => ({ ...s, pulangEnd: statusRes.data.pulangEnd }));
        if (statusRes.data.supportEmail !== undefined) setSchool((s) => ({ ...s, supportEmail: statusRes.data.supportEmail || "" }));
        if (statusRes.data.supportPhone !== undefined) setSchool((s) => ({ ...s, supportPhone: statusRes.data.supportPhone || "" }));
        if (statusRes.data.supportHours !== undefined) setSchool((s) => ({ ...s, supportHours: statusRes.data.supportHours || "" }));
        if (statusRes.data.schoolCsEmail !== undefined) setSchool((s) => ({ ...s, schoolCsEmail: statusRes.data.schoolCsEmail || "" }));
        if (statusRes.data.schoolCsPhone !== undefined) setSchool((s) => ({ ...s, schoolCsPhone: statusRes.data.schoolCsPhone || "" }));
        if (statusRes.data.schoolCsHours !== undefined) setSchool((s) => ({ ...s, schoolCsHours: statusRes.data.schoolCsHours || "" }));
        if (statusRes.data.schoolCsName !== undefined) setSchool((s) => ({ ...s, schoolCsName: statusRes.data.schoolCsName || "" }));
        if (statusRes.data.privacyUpdatedAt !== undefined) setSchool((s) => ({ ...s, privacyUpdatedAt: statusRes.data.privacyUpdatedAt || "" }));
        if (statusRes.data.resendFrom !== undefined) setSchool((s) => ({ ...s, resendFrom: statusRes.data.resendFrom || "" }));
        if (statusRes.data.ticketEmail !== undefined) setSchool((s) => ({ ...s, ticketEmail: statusRes.data.ticketEmail || "" }));
        if (statusRes.data.ticketTelegramChat !== undefined) setSchool((s) => ({ ...s, ticketTelegramChat: statusRes.data.ticketTelegramChat || "" }));
        if (statusRes.data.hasResendKey !== undefined) setSchool((s) => ({ ...s, hasResendKey: Boolean(statusRes.data.hasResendKey) }));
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
          channel: tgRes.data.channel || prev.channel || "",
          linkStats: tgRes.data.linkStats || prev.linkStats || { total: 0, byRole: {} },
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
    // While offline the queue keeps growing; retry every 20s so scans sync
    // automatically once the school Wi-Fi or mobile data returns.
    const retry = setInterval(() => {
      if (queueRef.current.length && !flushingRef.current) flushQueue();
    }, 20000);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      clearInterval(retry);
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
        if (res.data.csrf) csrfStore.set(res.data.csrf);
        authWarnedRef.current = false;
        setAuthRequired(false);
        const nextUser = { name: name || res.data.email, role: res.data.role || role, email: res.data.email, classId: res.data.scope?.classId || "", studentId: res.data.scope?.studentId || "" };
        setUser(nextUser);
        setHydrating(true);
        hydratingRef.current = true;
        // Load in the background so the boot loader can show on the next screen.
        refresh({ silent: true });
        return { ok: true };
      }
      if (res.error && res.error.status === 401) return { ok: false, error: "Email atau password salah" };
      if (res.error && res.error.status === 423) return { ok: false, error: res.error.message || "Sistem sedang dalam pemeliharaan. Akses ditutup sementara.", maintenance: true };
      if (res.error && res.error.status === 429) return { ok: false, error: "Terlalu banyak percobaan. Tunggu beberapa menit." };
      if (res.error && res.error.isOffline) {
        tokenStore.set("");
        setUser({ name: name || identifier, role, email: identifier, classId: "" });
        toast("Server tidak terjangkau — masuk dengan data lokal.", "warn");
        return { ok: true, offline: true };
      }

      // 2. role not configured → ask the server for a scoped local session token
      const session = await settle(api.session(role));
      if (session.ok && session.data?.token) {
        tokenStore.set(session.data.token);
        if (session.data.csrf) csrfStore.set(session.data.csrf);
        authWarnedRef.current = false;
        setAuthRequired(false);
        setUser({ name: name || identifier, role, email: identifier, classId: session.data.scope?.classId || "", studentId: session.data.scope?.studentId || "" });
        setHydrating(true);
        hydratingRef.current = true;
        refresh({ silent: true });
        return { ok: true, localSession: true };
      }
      if (session.error && session.error.status === 423) {
        return { ok: false, error: "Sistem sedang dalam pemeliharaan. Akses ditutup sementara.", maintenance: true };
      }
      if (session.error && session.error.status === 403) {
        const raw = String(session.error.message || "");
        return {
          ok: false,
          error: /wajib memakai email/i.test(raw)
            ? "Peran ini wajib masuk dengan email & kata sandi akun. Hubungi admin EDURA bila belum punya akun."
            : raw || "Sesi lokal dimatikan di server. Hubungi admin untuk akun.",
        };
      }
      if (session.error && session.error.status === 409) {
        return { ok: false, error: "Peran ini memakai email & kata sandi. Periksa kembali email dan kata sandi akun Anda." };
      }
      if (session.error && session.error.isOffline) {
        tokenStore.set("");
        setUser({ name: name || identifier, role, email: identifier, classId: "" });
        toast("Server tidak terjangkau — masuk dengan data lokal.", "warn");
        return { ok: true, offline: true };
      }
      tokenStore.set("");
      setUser(null);
      return {
        ok: false,
        error:
          res.error?.message ||
          session.error?.message ||
          "Belum bisa masuk. Periksa email dan kata sandi, atau hubungi admin EDURA.",
      };
    },
    [refresh, toast, ensureSession]
  );

  const logout = useCallback(() => {
    tokenStore.set("");
    csrfStore.set("");
    authWarnedRef.current = false;
    setAuthRequired(false);
    // clear the HttpOnly session cookie + CSRF cookie on the server too
    try {
      api.logout();
    } catch {}
    // Never leave cached school data or queued writes behind on a shared device.
    try {
      localStorage.removeItem(CACHE_KEY);
      localStorage.removeItem(QUEUE_KEY);
    } catch {}
    try {
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith("edura_etag_")) localStorage.removeItem(k);
      }
    } catch {}
    queueRef.current = [];
    setSyncPending(0);
    setLastSync(null);
    setUser(null);
  }, []);

  const saveSchool = useCallback(
    async (patch) => {
      setSchool((s) => ({
        ...s,
        ...patch,
        ...(patch.name && !patch.shortName ? { shortName: patch.name } : {}),
      }));
      if (
        patch.entryCutoff || patch.name || patch.pulangStart || patch.pulangEnd ||
        patch.supportEmail !== undefined || patch.supportPhone !== undefined || patch.supportHours !== undefined ||
        patch.schoolCsEmail !== undefined || patch.schoolCsPhone !== undefined || patch.schoolCsHours !== undefined || patch.schoolCsName !== undefined ||
        patch.resendApiKey !== undefined || patch.resendFrom !== undefined || patch.ticketEmail !== undefined || patch.ticketTelegramChat !== undefined
      ) {
        await settle(
          api.saveSettings({
            entryCutoff: patch.entryCutoff,
            ...(patch.name ? { schoolName: patch.name } : {}),
            ...(patch.pulangStart ? { pulangStart: patch.pulangStart } : {}),
            ...(patch.pulangEnd ? { pulangEnd: patch.pulangEnd } : {}),
            ...(patch.supportEmail !== undefined ? { supportEmail: patch.supportEmail } : {}),
            ...(patch.supportPhone !== undefined ? { supportPhone: patch.supportPhone } : {}),
            ...(patch.supportHours !== undefined ? { supportHours: patch.supportHours } : {}),
            ...(patch.schoolCsEmail !== undefined ? { schoolCsEmail: patch.schoolCsEmail } : {}),
            ...(patch.schoolCsPhone !== undefined ? { schoolCsPhone: patch.schoolCsPhone } : {}),
            ...(patch.schoolCsHours !== undefined ? { schoolCsHours: patch.schoolCsHours } : {}),
            ...(patch.schoolCsName !== undefined ? { schoolCsName: patch.schoolCsName } : {}),
            ...(patch.resendApiKey !== undefined ? { resendApiKey: patch.resendApiKey } : {}),
            ...(patch.resendFrom !== undefined ? { resendFrom: patch.resendFrom } : {}),
            ...(patch.ticketEmail !== undefined ? { ticketEmail: patch.ticketEmail } : {}),
            ...(patch.ticketTelegramChat !== undefined ? { ticketTelegramChat: patch.ticketTelegramChat } : {}),
          })
        );
      }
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
        if (changed) persist("teachers", teacherRow(changed));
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
      const item = { id: `tch-${Date.now()}`, name: tch.name, nip: tch.nip || "", role: tch.role || "Guru", subject: tch.subject || "-", classId: tch.classId || "-", phone: tch.phone || "-", status: "aktif", photoUrl: tch.photoUrl || "" };
      setTeachers((prev) => [item, ...prev]);
      persist("teachers", teacherRow(item));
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
    const clsMatch = String(target).match(/([1-6]\s*[ABC])\b/i);
    if (clsMatch) return active.filter((s) => s.classId.toUpperCase() === clsMatch[1].replace(/\s+/g, "").toUpperCase()).length;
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

  /* ------------------------------------------------------------- gallery */

  const loadPublicGallery = useCallback(async () => {
    const res = await settle(api.gallery());
    if (res.ok && res.data?.items) {
      setPublicGallery(res.data.items.map(toGallery));
      return res.data.items;
    }
    return null;
  }, []);

  const addGalleryItem = useCallback(
    (item) => {
      const now = Date.now();
      const row = {
        id: `gal-${now}`,
        title: String(item.title || "").trim(),
        caption: String(item.caption || "").trim(),
        category: item.category || "Kegiatan",
        photoUrl: item.photoUrl || "",
        sort: Number(item.sort) || 0,
        active: item.active !== false,
        createdAt: new Date().toISOString(),
      };
      setGallery((prev) => {
        const next = [...prev, row].sort((a, b) => (a.sort || 0) - (b.sort || 0));
        return next;
      });
      persist("school_gallery", galleryRow(row));
      addAudit(getUser().name, "Tambah Foto Galeri", `${row.title || "(tanpa judul)"} · ${row.category}`);
      toast("Foto galeri ditambahkan.", "ok");
      return row;
    },
    [addAudit, persist, toast, getUser]
  );

  const updateGalleryItem = useCallback(
    (id, patch) => {
      setGallery((prev) => {
        const next = prev
          .map((g) => (g.id === id ? { ...g, ...patch } : g))
          .sort((a, b) => (a.sort || 0) - (b.sort || 0));
        const changed = next.find((g) => g.id === id);
        if (changed) persist("school_gallery", galleryRow(changed));
        return next;
      });
      toast("Foto galeri diperbarui.", "ok");
    },
    [persist, toast]
  );

  const deleteGalleryItem = useCallback(
    (id) => {
      setGallery((prev) => prev.filter((g) => g.id !== id));
      settle(api.remove("school_gallery", id));
      toast("Foto galeri dihapus.", "ok");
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

  const { ref: taskSubmissionsRef } = useRefValue(taskSubmissions);
  const submitTask = useCallback(
    (payload) => {
      const user = getUser();
      const student = studentsRef.current.find((st) => st.id === payload.studentId);
      const item = {
        id: `sub-${payload.taskId}-${payload.studentId}`,
        taskId: payload.taskId,
        studentId: payload.studentId,
        classId: student?.classId || payload.classId || "",
        note: payload.note || "",
        photoUrl: payload.photoUrl || "",
        fileName: payload.fileName || "",
        status: "dikumpul",
        score: null,
        feedback: "",
        submittedAt: new Date().toISOString(),
        reviewedBy: "",
        reviewedAt: "",
      };
      setTaskSubmissions((prev) => {
        const exists = prev.some((x) => x.id === item.id);
        const next = exists ? prev.map((x) => (x.id === item.id ? item : x)) : [item, ...prev];
        return next;
      });
      persist("task_submissions", submissionRow(item));
      addAudit(user?.name || "Wali Murid", "Kumpul Tugas", `${student?.name || item.studentId} · ${item.taskId}`);
      toast("Tugas berhasil dikumpulkan.", "ok");
      return item;
    },
    [addAudit, persist, toast, getUser]
  );

  const reviewTaskSubmission = useCallback(
    (id, { score, feedback, status } = {}) => {
      const user = getUser();
      const target = taskSubmissionsRef.current.find((x) => x.id === id);
      if (!target) return;
      const cleanScore = score === "" || score === null || score === undefined ? null : Number(score);
      const item = {
        ...target,
        score: Number.isFinite(cleanScore) ? cleanScore : target.score,
        feedback: feedback !== undefined ? String(feedback) : target.feedback,
        status: status || (Number.isFinite(cleanScore) && cleanScore !== null ? "dinilai" : target.status),
        reviewedBy: user?.name || user?.role || "",
        reviewedAt: new Date().toISOString(),
      };
      setTaskSubmissions((prev) => prev.map((x) => (x.id === id ? item : x)));
      persist("task_submissions", submissionRow(item));
      addAudit(user?.name || "Guru", "Nilai Tugas", `${item.studentId} · ${item.taskId} → ${item.score ?? "-"}`);
      toast("Penilaian tugas disimpan.", "ok");
    },
    [taskSubmissionsRef, addAudit, persist, toast]
  );

  const deleteTaskSubmission = useCallback(
    (id) => {
      setTaskSubmissions((prev) => prev.filter((x) => x.id !== id));
      settle(api.remove("task_submissions", id));
      toast("Pengumpulan dihapus.", "ok");
    },
    [toast]
  );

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
  const { ref: galleryRef } = useRefValue(gallery);
  const { ref: teachersRef2 } = useRefValue(teachers);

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

  const requestTelegramLink = useCallback(async () => {
    const res = await settle(api.telegramLinkCode());
    if (res.ok && res.data?.ok) return res.data;
    toast(res.data?.error || "Gagal membuat kode tautan Telegram.", "warn");
    return null;
  }, [settle, toast]);

  const fetchTelegramLinkStatus = useCallback(async () => {
    const res = await settle(api.telegramLinkStatus());
    if (res.ok && res.data?.ok) return res.data;
    return null;
  }, [settle]);

  const unlinkTelegram = useCallback(async () => {
    const res = await settle(api.telegramUnlink());
    if (res.ok && res.data?.ok) {
      toast("Akun Telegram dilepas.", "ok");
      return true;
    }
    toast(res.data?.error || "Gagal melepas tautan Telegram.", "warn");
    return false;
  }, [settle, toast]);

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
        if (!opts.silentToast) toast("Kode QR tidak dikenali.", "danger");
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
      if (!opts.silentToast) toast(`${student.name} · ${activity.title}${meritPoints ? ` (+${meritPoints} merit)` : ""}`, "ok");
      return { ok: true, student, activity, signup, filled, quota: activity.quota };
    },
    [addAudit, persist, queueNotification, toast, getUser]
  );

  /** Give a quick appreciation/merit to a student straight from the scan result. */
  const awardMerit = useCallback(
    (studentId, { reason = "Apresiasi dari sekolah", points = 10, badge = "Bintang Apresiasi" } = {}) => {
      const student = studentsRef.current.find((s) => s.id === studentId);
      if (!student) return { ok: false };
      const pts = Number(points) || 10;
      const merit = {
        id: `mrt-${Date.now()}`,
        studentId: student.id,
        activityId: "",
        points: pts,
        reason: String(reason).trim() || "Apresiasi dari sekolah",
        badge,
        createdAt: isoDate(),
        createdBy: getUser().name,
      };
      setMerits((prev) => [merit, ...prev]);
      persist("merits", meritRow(merit));
      addAudit(getUser().name, "Beri Apresiasi", `${student.name} · ${merit.reason} (+${pts} merit)`);
      queueNotification(student, `${student.name} mendapat apresiasi "${merit.reason}" (+${pts} merit).`, hhmm());
      toast(`${student.name} mendapat apresiasi (+${pts} merit).`, "ok");
      return { ok: true, merit };
    },
    [addAudit, persist, queueNotification, toast, getUser]
  );

  /** Send an emergency/urgent info to a student's guardian (and log it). */
  const sendEmergencyAlert = useCallback(
    (studentId, message) => {
      const student = studentsRef.current.find((s) => s.id === studentId);
      if (!student) return { ok: false };
      const clean = String(message || "").trim();
      if (clean.length < 4) {
        toast("Tulis pesan darurat minimal 4 karakter.", "warn");
        return { ok: false };
      }
      queueNotification(student, `DARURAT: ${clean}`, hhmm());
      addAudit(getUser().name, "Info Darurat", `${student.name} · ${clean}`);
      toast(`Info darurat untuk wali ${student.name} dikirim.`, "ok");
      return { ok: true };
    },
    [addAudit, queueNotification, toast, getUser]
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

  /** Mode scan ditentukan oleh jadual (auto pulang) + aktiviti sekolah yang
   *  sedang berjalan; butang "Mulai Pulang" manual masih mengatasi semuanya. */
  const scanModeFor = useCallback(
    (classId, mins) => {
      const school = schoolRef.current;
      const cls = classesRef.current.find((c) => c.id === classId);
      const nowMins = Number.isFinite(Number(mins)) ? Number(mins) : minutesOfDay();
      return resolveScanMode({
        nowMins,
        today: isoDate(),
        classId,
        manualPulang: Boolean(cls?.pulangMode),
        activities: activitiesRef.current,
        schedule: {
          entryCutoff: school.entryCutoff,
          pulangStart: school.pulangStart,
          pulangEnd: school.pulangEnd,
        },
      });
    },
    [schoolRef]
  );

  const scanQr = useCallback(
    (qrCodeOrStudentId, timeMins, opts = {}) => {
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
      const decision = opts.mode === "pulang"
        ? { mode: "pulang", stage: "pulang" }
        : opts.mode === "masuk"
        ? { mode: "masuk", stage: "masuk" }
        : scanModeFor(student.classId, mins);

      // Aktiviti sekolah sedang berjalan → catat kehadiran aktiviti (bukan pulang).
      if (decision.mode === "aktiviti" && decision.activity) {
        const act = decision.activity;
        if (existing?.timeOut) {
          toast(`${student.name} sudah tercatat pulang hari ini — scan aktiviti ditolak.`, "warn");
          return { ok: false, reason: "duplicate", student };
        }
        const res = scanActivity(act.id, student.qrCode || student.id, { timeMins: mins, silentToast: true });
        if (res && res.ok === false) return res;
        toast(`${student.name} hadir aktiviti "${act.title}" pukul ${timeStr}`, "ok");
        return { ok: true, mode: "aktiviti", activity: act, student, timeStr };
      }

      if (decision.mode === "pulang") {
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
        toast(scanModeToast("pulang", student.name, timeStr), "ok");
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
      toast(scanModeToast("masuk", student.name, timeStr, late), late > 0 ? "warn" : "ok");
      return { ok: true, mode: "masuk", student, timeStr, late, status };
    },
    [broadcast, cutoffMinutes, getHistory, persist, queueNotification, toast, scanModeFor, scanActivity]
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
      return Boolean(
        agent.token?.trim() ||
          aiConfigRef.current?.apiKey?.trim() ||
          (serverAiConfigRef.current?.agentIdsWithKey || []).includes(agent.id) ||
          serverAiConfigRef.current?.hasKey
      );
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

  /** Owner / EDURA admin: save agents + keys to the server so every user and
   *  device uses the same AI without re-typing the key. */
  const saveAiConfig = useCallback(
    async (agents, extra = {}) => {
      const payload = {
        agents: (agents || aiAgentsRef.current).map((a) => ({
          id: a.id,
          name: a.name,
          tag: a.tag,
          persona: a.persona,
          baseUrl: a.baseUrl,
          model: a.model,
          token: a.token || "",
          enabled: Boolean(a.enabled),
          priority: a.priority,
          temperature: a.temperature,
          supportsVision: Boolean(a.supportsVision),
          quota: a.quota,
        })),
        defaultAgentId: extra.defaultAgentId || getSelectedAgentId(),
        ...(extra.fallback ? { fallback: extra.fallback } : {}),
      };
      const res = await settle(api.saveAiConfig(payload));
      if (res.ok && res.data?.ok) {
        setServerAiConfig(res.data);
        if (Array.isArray(res.data.agents) && res.data.agents.length) {
          setAiAgents((prev) => {
            const serverById = new Map(res.data.agents.map((a) => [a.id, a]));
            const next = prev.map((a) => {
              const sa = serverById.get(a.id);
              if (!sa) return a;
              return { ...a, ...sa, token: sa.token || a.token || "", hasServerKey: Boolean(sa.hasToken) };
            });
            try {
              localStorage.setItem("edura_ai_agents_v3", JSON.stringify(next));
            } catch {}
            return next;
          });
        }
        if (res.data.defaultAgentId) {
          setSelectedAgentId(res.data.defaultAgentId);
          try {
            localStorage.setItem("edura_agent_selected", res.data.defaultAgentId);
          } catch {}
        }
        toast("Konfigurasi AI disimpan di server — semua perangkat memakai agen yang sama.", "ok");
        return true;
      }
      toast(res.error?.message || "Gagal menyimpan konfigurasi AI", "danger");
      return false;
    },
    [aiAgentsRef, getSelectedAgentId, toast]
  );

  const setSelectedAgent = useCallback((id) => {
    setSelectedAgentId(id);
  }, []);

  const askEduraAi = useCallback(
    async ({ prompt, mode = "bubble", photoUrl = "", sketchUrl = "", url = "", pageContext = "Dashboard", agentId, pastMessages = [], onDelta }) => {
      const access = AI_ROLE_ACCESS[getUser().role] || AI_ROLE_ACCESS.wali_murid;
      const canWrite = access.write;
      const agents = aiAgentsRef.current;
      let chosen =
        agents.find((a) => a.id === (agentId || getSelectedAgentId())) || agents.find((a) => a.enabled) || agents[0];
      if ((photoUrl || sketchUrl) && chosen && chosen.supportsVision === false) {
        const visionAlt = agents.find((a) => a.enabled && a.supportsVision);
        if (visionAlt) chosen = visionAlt;
      }
      const schoolCtx = schoolRef.current;
      const role = getUser().role;
      if (typeof window !== "undefined") currentRouteRef.current = pageContext && pageContext.startsWith("/") ? pageContext : currentRouteRef.current;
      const todayAtt = getHistory().filter((a) => a.date === isoDate());
      const allowedRoutes = ROLE_ROUTES[role] || ROLE_ROUTES.wali_murid;
      const routes = aiRoutesForRole(allowedRoutes);
      const activeStudents = getStudents().filter((s) => s.status === "aktif");
      const classesList = classesRef.current.map((c) => `${c.name} (wali: ${c.wali})`).slice(0, 30);
      const teachersList = teachersRef2.current.slice(0, 30).map((t) => `${t.name} — ${t.role}, ${t.subject}`);
      const galleryList = galleryRef.current.filter((g) => g.active !== false).slice(0, 12).map((g) => `${g.title}${g.caption ? `: ${g.caption}` : ""}`);
      const context = {
        school: schoolCtx.name,
        role,
        roleLabel: access.label,
        scope: access.scope,
        canWrite,
        entryCutoff: schoolCtx.entryCutoff,
        pulangStart: schoolCtx.pulangStart,
        pulangEnd: schoolCtx.pulangEnd,
        activeStudents: activeStudents.length,
        hadir: todayAtt.filter((a) => a.status === "hadir").length,
        terlambat: todayAtt.filter((a) => a.status === "terlambat").length,
        izinSakit: todayAtt.filter((a) => ["izin", "sakit", "alpa"].includes(a.status)).length,
        classes: classesList,
        teachers: teachersList,
        latestAnnouncements: announcements.slice(0, 5).map((a) => `${a.title} (${a.target}, ${a.schedule})`),
        activeTasks: tasks.slice(0, 6).map((t) => `${t.classId} ${t.subject}: ${t.title} (${t.dueDate})`),
        infoPosts: infoPosts.slice(0, 5).map((p) => `${p.title} [${p.category}] ${p.date}`),
        activities: activitiesRef.current.filter((a) => a.status === "aktif").slice(0, 6).map((a) => `${a.title} (${a.kind}, ${a.date} ${a.startTime || ""})`),
        leavePending: leaveLettersRef.current.filter((l) => l.status === "menunggu").length,
        gallery: galleryList,
        page: pageContext,
        pageLabel: routeLabel(currentRouteRef.current || ""),
        pageDescription: routeDesc(currentRouteRef.current || ""),
        pageText: readPageSnapshot(),
        routes,
        todayISO: isoDate(),
      };

      const navHint =
        "\n\nKamu adalah agen EDURA yang punya akses penuh ke aplikasi. Kamu boleh membawa pengguna pindah halaman: " +
        "jika pengguna meminta membuka halaman/menu (mis. 'buka Canvas PR', 'ke Siswa', 'bawa saya ke scan'), tulis di baris terakhir balasan persis: @@NAV:/path — pilih path dari daftar routes yang diizinkan untuk peran ini. " +
        "Jangan pernah bilang kamu tidak bisa pindah halaman. Jangan pernah menyebut nama provider, model, base URL, token, endpoint, atau JSON mentah kepada pengguna. " +
        "Jika diminta membuat pengumuman/acara, tulis draft yang rapi; kartu Terbitkan akan muncul otomatis. " +
        "Untuk siswa SD, gunakan bahasa sederhana, tanpa simbol LaTeX mentah: tulis pecahan sebagai 1/2, bukan \\(\\frac{1}{2}\\).";

      const persona =
        (mode === "canvas"
          ? "Kamu Edura Tutor untuk siswa SD. Bimbing memahami soal langkah demi langkah dengan pertanyaan pancingan, jangan langsung memberi jawaban akhir. Bahasa Indonesia hangat dan sederhana, kalimat pendek, satu langkah per paragraf. Tulis rumus dalam teks biasa (1/2, 2 1/2 kg), jangan memakai LaTeX atau JSON. Format jawapan dengan baris baru yang betul: tajuk markdown (## / ###) mesti di baris sendiri, senarai bernombor satu item satu baris, dan garis pemisah --- di baris sendiri. Jangan gabungkan tajuk atau senarai dalam satu baris."
          : chosen?.persona || "Kamu Edura, asisten sekolah.") +
        `\n\nKonteks halaman: ${JSON.stringify(context)}.` +
        navHint +
        (canWrite ? "\nPengguna punya hak tulis penuh." : "\nPengguna hanya bisa membaca.");

      // History: keep text AND earlier photos so "jelasin fotonya" still sees the photo.
      const historyMessages = [];
      for (const m of pastMessages.filter((x) => (x.text || x.photoUrl) && !x.draftAction).slice(-8)) {
        if (m.sender === "user" && m.photoUrl) {
          historyMessages.push({
            role: "user",
            content: [
              { type: "text", text: m.text || "Foto yang saya unggah." },
              { type: "image_url", image_url: { url: m.photoUrl } },
            ],
          });
        } else {
          historyMessages.push({ role: m.sender === "user" ? "user" : "assistant", content: m.text || "" });
        }
      }

      const images = [photoUrl, sketchUrl].filter(Boolean);
      const userContent = images.length
        ? [
            { type: "text", text: prompt || "Tolong bantu analisis gambar ini." },
            ...images.map((src) => ({ type: "image_url", image_url: { url: src } })),
          ]
        : prompt || (url ? `Rangkum isi tautan ${url}` : "");

      const messages = [...historyMessages, { role: "user", content: userContent }];

      const started = performance.now();
      const serverKeyed = Boolean(
        (serverAiConfigRef.current?.agentIdsWithKey || []).includes(chosen?.id) || serverAiConfigRef.current?.hasKey
      );
      const canTransport = Boolean(chosen && (chosen.token?.trim() || aiConfigRef.current?.apiKey?.trim() || serverKeyed));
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
            via = `${streamed.agent?.name || chosen?.name || "Edura"}`;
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
            via = `${res.data.agent?.name || chosen?.name || "Edura"}`;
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
                via = `${chosen.name || "Edura"}`;
                error = null;
                if (onDelta) onDelta(text);
              }
            }
          }
        }
      }

      if (!text) {
        const localNav = detectNavIntent(prompt, allowedRoutes);
        if (localNav && mode === "bubble") {
          text = `Baik, saya buka **${routeLabel(localNav)}** — ${routeDesc(localNav)}.`;
        } else {
          const local = localAnswer({ prompt, mode, canWrite, access, context, url, photoUrl, agents });
          text = local.text;
        }
        via = canTransport || url ? "Lokal (AI belum menjawab)" : `Lokal · ${chosen?.name || "Edura"}`;
        if (onDelta) onDelta(text);
      }

      recordAiUsage(chosen?.id, Number(usage?.total_tokens || 0) || Math.round(text.length / 3.5), latencyMs || Math.round(performance.now() - started));
      try {
        api.aiLog({ id: `msg-${Date.now()}`, agentId: chosen?.id, role: "assistant", content: text.slice(0, 2000) });
      } catch {}

      // Strip internal directives; pick up navigation (model directive or intent).
      const extracted = extractAiActions(text);
      text = extracted.text;
      const navPath = (extracted.nav && allowedRoutes.includes(extracted.nav) ? extracted.nav : null) || detectNavIntent(prompt, allowedRoutes);
      const draftAction = canWrite && mode === "bubble" ? parseDraftAction(prompt, photoUrl) : null;
      const notice = navPath ? `Membuka ${routeLabel(navPath)}…` : null;

      return {
        ok: Boolean(text) || Boolean(navPath),
        text: text || (navPath ? `Baik, saya buka **${routeLabel(navPath)}**.` : ""),
        error,
        usage,
        latencyMs: latencyMs || Math.round(performance.now() - started),
        via,
        agentId: chosen?.id,
        sources: url ? sources.length ? sources : [url] : [],
        draftAction,
        nav: navPath,
        notice,
        visionFallback: Boolean(photoUrl && chosen && chosen.supportsVision === false),
      };
    },
    [announcements, getHistory, getSelectedAgentId, getStudents, getUser, recordAiUsage, tasks, infoPosts, aiAgentsRef, aiConfigRef, serverAgentsRef]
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
    taskSubmissions,
    notifications,
    auditLog,
    tvAccounts,
    teachers,
    infoPosts,
    gallery,
    publicGallery,
    loadPublicGallery,
    addGalleryItem,
    updateGalleryItem,
    deleteGalleryItem,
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
    awardMerit,
    sendEmergencyAlert,
    finishActivity,
    studentMerits,
    saveAssessment,
    connectTelegram,
    requestTelegramLink,
    fetchTelegramLinkStatus,
    unlinkTelegram,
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
    submitTask,
    reviewTaskSubmission,
    deleteTaskSubmission,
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
    serverAiConfig,
    saveAiConfig,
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
  const asksDraft =
    /(buat|bikin|susun|siapkan|tulis|terbitkan|umumkan|infokan|beritahu|kabari|kirim|broadcast|draft)/.test(lower) &&
    /(pengumuman|info|umum|acara|event|kabar|kegiatan|libur|rapat|kerja bakti|tugas|besok|tanggal|pukul|wib)/.test(lower);
  const clearlyBroadcast = /(pengumuman|umumkan|infokan|beritahu|kabari|terbitkan|broadcast)/.test(lower) && /(buat|bikin|susun|tulis|kirim|umumkan|terbitkan)/.test(lower);
  if (!asksDraft && !clearlyBroadcast) return null;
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
