/* AI routing & action helpers (pure, no React) — gives the Edura agent real
   knowledge of every page and lets it navigate the app when asked. */

export const ROUTE_CATALOG = [
  { path: "/dashboard/admin", label: "Dashboard Admin", keywords: ["dashboard admin", "dashboard", "beranda", "halaman utama"], desc: "ringkasan sekolah, kehadiran hari ini, tren, informasi terkini" },
  { path: "/dashboard/wali-kelas", label: "Dashboard Wali Kelas", keywords: ["dashboard wali", "wali kelas"], desc: "mode pulang, koreksi absensi, tugas kelas" },
  { path: "/scan", label: "Scan QR", keywords: ["scan", "scan qr", "gerbang", "absen"], desc: "scan kartu QR siswa untuk masuk, pulang, atau event" },
  { path: "/siswa", label: "Siswa", keywords: ["siswa", "murid", "data siswa"], desc: "daftar siswa, wali murid, foto, QR, import CSV" },
  { path: "/kelas", label: "Kelas", keywords: ["kelas", "rombel"], desc: "kelas, wali kelas, mode pulang kelas" },
  { path: "/guru", label: "Guru", keywords: ["guru", "wali kelas", "guru kelas"], desc: "data guru, foto, NIP, penilaian" },
  { path: "/penilaian", label: "Penilaian", keywords: ["penilaian", "nilai", "rapor"], desc: "nilai siswa per mapel dan penilaian guru" },
  { path: "/info", label: "Info Sekolah", keywords: ["info sekolah", "surat izin", "sakit", "ijin"], desc: "event, libur, surat izin/sakit" },
  { path: "/informasi", label: "Informasi", keywords: ["informasi", "jam sekolah", "kalender"], desc: "jam sekolah, kanal resmi, pengumuman" },
  { path: "/kartu-qr", label: "Kartu QR", keywords: ["kartu qr", "kartu pelajar", "kartu"], desc: "cetak kartu pelajar QR" },
  { path: "/aktiviti", label: "Aktiviti", keywords: ["aktiviti", "kegiatan", "event", "ekstrakurikuler"], desc: "event sekolah, pendaftaran, apresiasi/merit" },
  { path: "/pengumuman", label: "Acara & Tugas", keywords: ["pengumuman", "acara", "tugas", "pr"], desc: "pengumuman ke wali murid dan tugas per kelas" },
  { path: "/edura-canvas", label: "Canvas PR / Edura Belajar", keywords: ["canvas", "canvas pr", "belajar", "pr", "bimbingan", "tutor"], desc: "kanvas coretan, foto soal, bimbingan belajar AI" },
  { path: "/tv", label: "TV Sekolah", keywords: ["tv", "tv sekolah", "display"], desc: "layar besar real-time di sekolah" },
  { path: "/integrasi", label: "Bot & WA", keywords: ["integrasi", "bot", "telegram", "whatsapp", "wa"], desc: "diintegrasikan bot Telegram dan WhatsApp" },
  { path: "/tugas", label: "Tugas Kelas", keywords: ["tugas", "tugas kelas", "kumpul tugas", "pengumpulan", "pr"], desc: "tugas per kelas, pengumpulan jawaban siswa, dan penilaian" },
  { path: "/rapor", label: "Rapor Siswa", keywords: ["rapor", "raport", "laporan siswa", "nilai rapor"], desc: "rapor per siswa: kehadiran, nilai mapel, apresiasi, siap cetak PDF" },
  { path: "/rekap", label: "Rekap", keywords: ["rekap", "laporan", "export", "excel", "csv"], desc: "rekap absensi dan export CSV/Excel/PDF" },
  { path: "/notifikasi", label: "Notifikasi", keywords: ["notifikasi", "notif", "pesan wali"], desc: "notifikasi ke wali murid lewat Telegram" },
  { path: "/mulai", label: "Persediaan Sekolah", keywords: ["mulai", "persediaan", "onboarding", "wizard", "siapkan sekolah"], desc: "wizard 5 langkah menyiapkan sekolah" },
  { path: "/pengaturan", label: "Pengaturan", keywords: ["pengaturan", "setting", "setelan", "tema", "ai", "agen"], desc: "sekolah, akun, agen AI, galeri, audit" },
];

export const routeLabel = (path) => ROUTE_CATALOG.find((r) => r.path === path)?.label || "Halaman";
export const routeDesc = (path) => ROUTE_CATALOG.find((r) => r.path === path)?.desc || "";

/** Routes the agent may send the current role to. */
export function aiRoutesForRole(allowedRoutes = []) {
  return ROUTE_CATALOG.filter((r) => allowedRoutes.includes(r.path)).map((r) => ({
    path: r.path,
    label: r.label,
    desc: r.desc,
  }));
}

/** Removes internal action directives from the visible answer and returns any
 *  navigation target requested by the model (e.g. "@@NAV:/edura-canvas"). */
export function extractAiActions(text = "") {
  let cleaned = String(text || "");
  let nav = null;
  // @@NAV:/path  or  @@NAV: /path
  cleaned = cleaned.replace(/^\s*@@NAV:\s*(\/[a-z0-9\-/]*)\s*$/gim, (_m, path) => {
    if (!nav) nav = path.replace(/\/+$/, "") || "/";
    return "";
  });
  // [[nav:/path]] inline variant
  cleaned = cleaned.replace(/\[\[\s*(?:nav|buka|open)\s*:\s*(\/[a-z0-9\-/]*)\s*\]\]/gi, (_m, path) => {
    if (!nav) nav = path.replace(/\/+$/, "") || "/";
    return "";
  });
  // strip fenced action blocks so students never see JSON plumbing
  cleaned = cleaned.replace(/```(?:edura-action|action)\s*[\s\S]*?```/gi, "");
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n").trim();
  return { text: cleaned, nav };
}

/** Deterministic navigation intent for "bawa saya ke Canvas PR", "buka siswa",
 *  etc. Works offline and as a fallback when the model forgets the directive. */
export function detectNavIntent(prompt = "", allowedRoutes = []) {
  const lower = String(prompt || "").toLowerCase();
  if (!lower.trim()) return null;
  const hasVerb = /(buka|pergi|ke\b|arahkan|bawa|tampilkan|pindah|menuju|go to|open|show)/.test(lower);
  if (!hasVerb) return null;
  let best = null;
  let bestScore = 0;
  for (const r of ROUTE_CATALOG) {
    if (!allowedRoutes.includes(r.path)) continue;
    // explicit path mention wins
    let score = 0;
    if (lower.includes(r.path)) score = 100;
    for (const kw of r.keywords) {
      if (lower.includes(kw)) score = Math.max(score, kw.length + (/\bke\b|\bbuka\b|\bpergi\b/.test(lower) ? 2 : 0));
    }
    if (score > bestScore) {
      bestScore = score;
      best = r.path;
    }
  }
  // require a meaningful keyword match (not just "ke" alone)
  return bestScore >= 4 ? best : null;
}

/** Short text snapshot of what is visible on the current page, so the agent
 *  knows the page content even while the chat stays open across navigation. */
export function readPageSnapshot() {
  try {
    const main = document.querySelector("#edura-main") || document.body;
    if (!main) return "";
    const text = String(main.innerText || main.textContent || "")
      .replace(/\s+/g, " ")
      .trim();
    return text.slice(0, 1400);
  } catch {
    return "";
  }
}
