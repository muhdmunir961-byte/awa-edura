/* Role-aware quick actions for the command palette (Ctrl/Cmd+K). Pure + testable. */

const ALL = [
  { id: "scan", label: "Scan kartu QR", hint: "Buka kamera scan di gerbang", icon: "scan", path: "/scan", keywords: "scan qr absen gerbang", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"] },
  { id: "siswa", label: "Cari / tambah siswa", hint: "Data siswa, wali, QR, import CSV", icon: "users", path: "/siswa", keywords: "siswa murid wali qr import", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"] },
  { id: "penilaian", label: "Input nilai siswa", hint: "Cari siswa lalu isi nilai", icon: "chart", path: "/penilaian", keywords: "nilai penilaian rapor skor", roles: ["owner", "edura_admin", "admin", "wali", "tutor"] },
  { id: "tugas", label: "Tugas & pengumpulan", hint: "Pantau dan nilai tugas kelas", icon: "clipboard", path: "/tugas", keywords: "tugas pr pengumpulan", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"] },
  { id: "pengumuman", label: "Kirim pengumuman", hint: "Ke wali murid, guru, staf, atau kelas", icon: "send", path: "/pengumuman", keywords: "pengumuman info broadcast kirim", roles: ["owner", "edura_admin", "admin", "wali", "tutor"] },
  { id: "aktiviti", label: "Buat kegiatan / acara", hint: "Event, pendaftaran, merit", icon: "sparkles", path: "/aktiviti", keywords: "aktiviti kegiatan acara event merit", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"] },
  { id: "rapor", label: "Lihat / cetak rapor", hint: "Rapor siswa siap PDF", icon: "book", path: "/rapor", keywords: "rapor cetak pdf", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "wali_murid"] },
  { id: "rekap", label: "Rekap absensi", hint: "Filter tanggal, ekspor CSV/Excel", icon: "clipboard", path: "/rekap", keywords: "rekap laporan export excel absensi", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan"] },
  { id: "canvas", label: "Canvas PR — belajar dengan Edura", hint: "Bimbingan AI, kirim foto soal", icon: "edit", path: "/edura-canvas", keywords: "canvas pr belajar ai bimbingan", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "wali_murid"] },
  { id: "integrasi", label: "Kaitkan akun Telegram", hint: "Bot, channel, notifikasi otomatis", icon: "bot", path: "/integrasi", keywords: "telegram bot kaitkan channel notifikasi", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"] },
  { id: "kartu", label: "Cetak kartu QR", hint: "Kartu pelajar dengan kode QR", icon: "scan", path: "/kartu-qr", keywords: "kartu qr cetak pelajar", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "wali_murid"] },
  { id: "pengaturan", label: "Pengaturan", hint: "Sekolah, akun, agen AI, galeri, bersihkan data", icon: "settings", path: "/pengaturan", keywords: "pengaturan setting akun ai galeri hapus data", roles: ["owner", "edura_admin", "admin"] },
  { id: "notifikasi", label: "Notifikasi", hint: "Status kirim ke wali murid", icon: "bell", path: "/notifikasi", keywords: "notifikasi notif gagal kirim ulang", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"] },
  { id: "tema", label: "Ganti tema terang / gelap", hint: "Siklus tema tampilan", icon: "palette", action: "theme", keywords: "tema gelap terang dark light", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"] },
  { id: "bahasa", label: "Ganti bahasa ID / EN", hint: "Bahasa antarmuka", icon: "globe", action: "lang", keywords: "bahasa language en id english", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"] },
  { id: "tour", label: "Putar ulang tur halaman", hint: "Panduan semua halaman", icon: "book", action: "tour", keywords: "tur tour panduan bantuan help", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"] },
  { id: "logout", label: "Keluar", hint: "Akhiri sesi di perangkat ini", icon: "logout", action: "logout", keywords: "keluar logout signout", roles: ["owner", "edura_admin", "admin", "wali", "tutor", "scan", "wali_murid"] },
];

/** Actions available to a role. */
export function quickActionsForRole(role, allowedRoutes = null) {
  return ALL.filter((a) => {
    if (!a.roles.includes(role)) return false;
    if (a.path && Array.isArray(allowedRoutes) && allowedRoutes.length) return allowedRoutes.includes(a.path);
    return true;
  });
}

/** Fuzzy-ish search over label, hint and keywords. */
export function searchQuickActions(actions = [], query = "") {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return actions;
  const terms = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const a of actions) {
    const label = a.label.toLowerCase();
    const hay = `${label} ${a.hint} ${a.keywords}`.toLowerCase();
    if (!terms.every((t) => hay.includes(t))) continue;
    let score = 0;
    if (label.startsWith(terms[0])) score += 5;
    else if (label.includes(terms[0])) score += 3;
    for (const t of terms) if (label.includes(t)) score += 1;
    scored.push({ action: a, score });
  }
  return scored.sort((x, y) => y.score - x.score).map((x) => x.action);
}
