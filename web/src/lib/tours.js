/* Role-aware guided tour. Every allowed page gets its own stop: the tour
   navigates there, highlights the page, and explains what the role can do. */

import { ROUTE_CATALOG, routeLabel, routeDesc } from "./aiActions.js";

const RAIL = 'aside[aria-label="Navigasi samping"]';
const WORDMARK = 'header button[aria-label="Buka menu navigasi"]';
const NOTIF = 'header button[aria-label^="Notifikasi"]';
const PAGE_HEADING = "#edura-main h1";

/* What each role is expected to do on a page (short, second person). */
const ROLE_PAGE_NOTES = {
  owner: {
    "/dashboard/admin": "Pantau kesehatan sekolah: kehadiran hari ini, tren, dan informasi terkini.",
    "/dashboard/wali-kelas": "Lihat sudut pandang wali kelas: mode pulang, koreksi absensi, tugas kelas.",
    "/scan": "Coba alur scan QR: masuk, pulang, event, apresiasi, dan info darurat.",
    "/edura-canvas": "Ruang belajar AI: coret di kanvas, foto soal, dan terbitkan jadi tugas.",
    "/siswa": "Tambah siswa satu per satu atau Import CSV beserta akun wali murid.",
    "/kelas": "Atur kelas, wali kelas, dan mode pulang otomatis per kelas.",
    "/guru": "Kelola data guru, unggah foto, dan lihat penilaian.",
    "/penilaian": "Isi dan tinjau nilai siswa serta penilaian guru.",
    "/kartu-qr": "Cetak kartu pelajar QR untuk semua siswa.",
    "/aktiviti": "Buat event sekolah, buka pendaftaran, dan beri apresiasi/merit.",
    "/pengumuman": "Kirim pengumuman ke wali murid dan tugaskan PR per kelas.",
    "/info": "Kelola info sekolah, libur, dan surat izin/sakit.",
    "/informasi": "Atur jam sekolah, kanal resmi, dan baca informasi terkini.",
    "/rekap": "Rekap absensi dan ekspor CSV/Excel/PDF.",
    "/notifikasi": "Pantau notifikasi terkirim ke wali murid.",
    "/tv": "Atur layar TV sekolah untuk tampilan real-time di gerbang/kelas.",
    "/integrasi": "Hubungkan bot Telegram/WhatsApp untuk notifikasi otomatis.",
    "/pengaturan": "Pengaturan sekolah, akun login semua peran, agen AI, galeri login, dan audit.",
  },
  admin: {
    "/dashboard/admin": "Ringkasan sekolah: kehadiran, tren, dan informasi terkini.",
    "/dashboard/wali-kelas": "Lihat tampilan wali kelas untuk memantau kelas.",
    "/scan": "Coba scan QR untuk absensi dan kegiatan.",
    "/siswa": "Kelola data siswa, wali murid, foto, dan QR.",
    "/kelas": "Atur kelas, wali kelas, dan mode pulang.",
    "/guru": "Kelola data guru dan foto.",
    "/penilaian": "Tinjau nilai siswa dan penilaian guru.",
    "/kartu-qr": "Cetak kartu pelajar QR.",
    "/aktiviti": "Buat kegiatan sekolah dan pendaftaran.",
    "/pengumuman": "Kirim pengumuman dan tugas ke wali murid.",
    "/info": "Info sekolah, libur, dan surat izin.",
    "/informasi": "Jam sekolah dan informasi terkini.",
    "/rekap": "Rekap absensi dan ekspor laporan.",
    "/notifikasi": "Notifikasi terkirim ke wali murid.",
    "/tv": "Layar TV sekolah real-time.",
    "/pengaturan": "Pengaturan sekolah, galeri login, dan audit.",
  },
  wali: {
    "/dashboard/wali-kelas": "Pusat kelas Anda: mode pulang, koreksi absensi, dan tugas.",
    "/scan": "Scan QR siswa untuk absensi atau kegiatan kelas.",
    "/siswa": "Lihat dan kelola siswa di kelas Anda.",
    "/kelas": "Lihat kelas yang Anda ampu.",
    "/penilaian": "Isi nilai siswa kelas Anda.",
    "/kartu-qr": "Cetak kartu QR siswa kelas Anda.",
    "/aktiviti": "Daftarkan siswa ke kegiatan dan beri apresiasi.",
    "/pengumuman": "Kirim pengumuman dan tugas ke wali murid kelas Anda.",
    "/info": "Info sekolah dan surat izin/sakit siswa.",
    "/informasi": "Jam sekolah dan kabar terbaru.",
    "/edura-canvas": "Buat bahan belajar atau soal dengan bantuan AI.",
    "/rekap": "Rekap absensi kelas Anda.",
    "/notifikasi": "Notifikasi untuk wali murid kelas Anda.",
  },
  tutor: {
    "/dashboard/wali-kelas": "Ringkasan pendampingan: siswa, tugas, dan kegiatan.",
    "/edura-canvas": "Canvas PR: coret, foto soal, bimbing siswa langkah demi langkah, terbitkan tugas.",
    "/scan": "Scan QR untuk absensi kegiatan dan beri apresiasi/merit.",
    "/siswa": "Kenali siswa yang Anda dampingi.",
    "/kelas": "Lihat daftar kelas dan wali kelasnya.",
    "/penilaian": "Catat penilaian pendampingan belajar.",
    "/aktiviti": "Daftarkan siswa ke kegiatan pendampingan dan apresiasi.",
    "/pengumuman": "Kirim tugas atau pengumuman pendampingan.",
    "/info": "Info sekolah dan surat izin.",
    "/informasi": "Jam sekolah dan informasi terkini.",
    "/kartu-qr": "Cetak kartu QR siswa.",
    "/rekap": "Rekap absensi untuk pendampingan.",
    "/notifikasi": "Notifikasi terkait siswa dampingan.",
  },
  scan: {
    "/scan": "Layar utama Anda: scan QR untuk masuk, pulang, event, apresiasi, dan info darurat.",
    "/aktiviti": "Lihat kegiatan yang sedang dibuka untuk pendaftaran.",
    "/info": "Info sekolah, libur, dan surat izin.",
    "/informasi": "Jam sekolah dan informasi terkini.",
    "/notifikasi": "Pemberitahuan penting di gerbang.",
  },
  wali_murid: {
    "/info": "Info sekolah, libur, dan ajukan surat izin/sakit anak.",
    "/informasi": "Informasi terkini: pengumuman, absensi anak, dan panduan singkat.",
    "/edura-canvas": "Belajar bersama anak di Canvas PR dengan bantuan Edura.",
    "/notifikasi": "Kabar sekolah dan aktivitas anak.",
    "/kartu-qr": "Kartu QR anak untuk absensi dan kegiatan.",
  },
};

const ROLE_INTRO = {
  owner: ["Selamat datang, Pemilik EDURA", "Tur ini mengelilingi seluruh halaman sesuai peran Owner: setiap halaman akan dibuka satu per satu dan dijelaskan fungsinya."],
  edura_admin: ["Selamat datang, EDURA Admin", "Tur ini mengelilingi seluruh halaman sesuai peran EDURA Admin: setiap halaman dibuka satu per satu dan dijelaskan fungsinya."],
  admin: ["Selamat datang, Kepala Sekolah", "Tur ini mengelilingi seluruh halaman yang boleh Anda buka, satu per satu, lengkap dengan fungsinya."],
  wali: ["Selamat datang, Wali Kelas", "Tur ini membawa Anda mengelilingi halaman kelas Anda satu per satu."],
  tutor: ["Selamat datang, Tutor", "Tur ini membawa Anda mengelilingi halaman pendampingan belajar satu per satu."],
  scan: ["Selamat datang, Petugas Gerbang", "Tur ini membawa Anda mengelilingi halaman petugas gerbang satu per satu."],
  wali_murid: ["Selamat datang, Wali Murid", "Tur ini membawa Anda mengelilingi halaman yang bisa dibuka wali murid satu per satu."],
};

/** Builds the ordered tour for a role. Every allowed route becomes a stop. */
export function buildTour(role, allowedRoutes = []) {
  const notes = ROLE_PAGE_NOTES[role] || {};
  const [welcomeTitle, welcomeBody] = ROLE_INTRO[role] || ROLE_INTRO.wali_murid;
  const steps = [
    { title: welcomeTitle, body: welcomeBody, target: WORDMARK },
    {
      title: "Navigasi utama",
      body: "Di layar lebar semua menu ada di rel kiri; di ponsel gunakan tombol tengah dock dan tombol menu kanan atas. Tur ini akan membuka tiap halaman untuk Anda.",
      target: RAIL,
    },
    { title: "Notifikasi", body: "Lonceng di kanan atas menampilkan pengumuman, tugas, dan aktivitas terbaru. Angka kecil berarti belum dibaca.", target: NOTIF },
  ];

  // TV and Bot screens have their own full-screen layouts without the app
  // shell, so the guided tour skips them (users open them from the menu).
  const skip = new Set(["/tv", "/integrasi"]);
  for (const path of allowedRoutes.filter((p) => !skip.has(p))) {
    const meta = ROUTE_CATALOG.find((r) => r.path === path);
    const label = meta?.label || routeLabel(path);
    const desc = notes[path] || meta?.desc || routeDesc(path);
    steps.push({
      title: label,
      body: `${desc}${desc && !/[.!?]$/.test(desc) ? "." : ""}`,
      target: PAGE_HEADING,
      path,
    });
  }

  steps.push(
    {
      title: "Edura AI",
      body: "Tombol Edura di kanan bawah (atau tombol tengah dock di ponsel) membuka asisten. Ia tahu halaman yang sedang terbuka dan bisa membawa Anda ke menu lain.",
      target: ['button[aria-label^="Buka chat Edura AI"]', 'button[aria-label="Buka Edura AI"]'],
    },
    {
      title: "Menu lengkap & preferensi",
      body: "Ketuk logo sekolah untuk membuka drawer: navigasi berkelompok, pilihan tema, bahasa, putar ulang tur, dan tombol keluar.",
      target: WORDMARK,
    },
    { title: "Selesai", body: "Tur ini bisa diulang kapan saja dari logo sekolah → Panduan singkat → Putar ulang tur aplikasi. Selamat bekerja!", target: null }
  );
  return steps;
}
