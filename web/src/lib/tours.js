/* Role-aware guided tour. Every allowed page becomes a stop: the tour opens
   that page, highlights it, and explains both the page and what is inside it
   for the signed-in role. Targets adapt to desktop rail vs mobile dock. */

import { ROUTE_CATALOG, routeLabel, routeDesc } from "./aiActions.js";

const DESKTOP = {
  rail: 'aside[aria-label="Navigasi samping"]',
  dock: 'aside[aria-label="Navigasi samping"]',
  ai: 'header button[aria-label="Buka Edura AI"]',
  menu: 'header button[aria-label="Buka menu navigasi"]',
  notif: 'header button[aria-label^="Notifikasi"]',
};
const MOBILE = {
  rail: 'nav[aria-label="Navigasi utama"]',
  dock: 'nav[aria-label="Navigasi utama"]',
  ai: 'nav[aria-label="Navigasi utama"] button[aria-label="Buka Edura AI"]',
  menu: 'header button[aria-label="Buka menu navigasi"]',
  notif: 'header button[aria-label^="Notifikasi"]',
};
const PAGE_HEADING = "#edura-main h1";

/* Animated fake demo kind per page (see TourDemo.jsx). */
const DEMO_BY_PATH = {
  "/dashboard/admin": "stats",
  "/dashboard/wali-kelas": "class",
  "/scan": "scan",
  "/edura-canvas": "process",
  "/siswa": "students",
  "/kelas": "classes",
  "/guru": "teachers",
  "/penilaian": "grades",
  "/kartu-qr": "qr",
  "/aktiviti": "activities",
  "/pengumuman": "events",
  "/info": "info",
  "/tugas": "tasks",
  "/rapor": "report",
  "/rekap": "recap",
  "/mulai": "settings",
  "/pengaturan": "settings",
  "/notifikasi": "notif",
  "/tv": "screen",
  "/integrasi": "screen",
};

/* Page purpose AND what's inside, written per role. Two short sentences. */
const ROLE_PAGE_NOTES = {
  owner: {
    "/dashboard/admin": ["Pantau kesehatan sekolah: kehadiran hari ini, tren 7 hari, dan ringkasan siswa.", "Isi: kartu kehadiran, grafik tren, notifikasi terbaru, pengumuman, tugas, dan panduan singkat."],
    "/dashboard/wali-kelas": ["Lihat sudut pandang wali kelas untuk memeriksa alur kelas.", "Isi: tombol mode pulang, koreksi absensi, daftar tugas kelas, dan ringkasan siswa."],
    "/scan": ["Coba alur scan QR gerbang: masuk, pulang, event, apresiasi, info darurat.", "Isi: kamera QR, input manual, ringkasan kelas hari ini, dan panel aksi hasil scan."],
    "/edura-canvas": ["Ruang belajar AI: coret, kirim file/foto soal, dan lihat proses berfikir.", "Isi: Bimbingan Edura dengan pilihan QnA, panel Proses AI (langkah, carian web, bukti), dan lampiran tugas."],
    "/siswa": ["Kelola data siswa dan wali murid.", "Isi: pencarian, filter kelas/status, Tambah siswa, Import CSV, kartu siswa dengan QR dan foto."],
    "/kelas": ["Atur kelas, wali kelas, dan mode pulang per kelas.", "Isi: daftar kelas, tombol Kelas baru, ubah nama/wali, toggle pulang otomatis, hapus kelas kosong."],
    "/guru": ["Kelola data guru dan foto profil.", "Isi: daftar guru dengan potret, tambah/ubah guru, unggah foto, dan ringkasan penilaian."],
    "/penilaian": ["Isi dan tinjau nilai siswa serta penilaian guru.", "Isi: tab penilaian siswa dan guru, input nilai per mapel, catatan, dan rekap."],
    "/kartu-qr": ["Cetak kartu pelajar QR.", "Isi: pemilih siswa, pratinjau kartu, cetak, serta aktif/nonaktif QR."],
    "/aktiviti": ["Buat event sekolah, buka pendaftaran, beri apresiasi/merit.", "Isi: daftar kegiatan, slot/pendaftar, tombol apresiasi, dan status kegiatan."],
    "/pengumuman": ["Kirim pengumuman ke wali murid dan tugaskan PR per kelas.", "Isi: form pengumuman (semua/kelas), jadwal, dan form tugas dengan mata pelajaran serta batas waktu."],
    "/info": ["Pusat info sekolah: profil, jam, kanal resmi, info & event, serta surat izin/sakit.", "Isi: kartu profil sekolah, tab Info & event (daftar + form), tab Surat izin & sakit dengan persetujuan."],
    "/rekap": ["Rekap absensi dan ekspor laporan.", "Isi: filter rentang tanggal/kelas, tabel rekap, persentase kehadiran, tombol ekspor CSV/Excel/PDF."],
    "/notifikasi": ["Pantau notifikasi terkirim ke wali murid.", "Isi: daftar notifikasi dengan status terkirim/gagal, filter, dan tombol kirim ulang."],
    "/tv": ["Atur layar TV sekolah real-time di gerbang/kelas.", "Isi: akun TV, token, pratinjau tampilan, dan kontrol layar."],
    "/integrasi": ["Hubungkan bot Telegram dan kaitkan akun web ke Telegram.", "Isi: kaitkan akun (tekan Start di bot), gabung channel sekolah, perintah bot per peran, tv sekolah, dan WhatsApp segera hadir."],
    "/tugas": ["Pantau tugas per kelas dan nilai pengumpulan siswa.", "Isi: daftar tugas, jumlah dikumpul/belum, jawaban + foto siswa, input nilai dan catatan, tombol minta perbaiki."],
    "/rapor": ["Lihat dan cetak rapor singkat per siswa.", "Isi: identitas siswa, ringkasan kehadiran, nilai per mapel, tugas, apresiasi/merit, catatan wali kelas, tombol Cetak/PDF."],
    "/mulai": ["Wizard persediaan sekolah 5 langkah.", "Isi: identitas & jam, kelas + wali, import siswa + akun wali, akun staf, galeri login."],
    "/pengaturan": ["Pengaturan sekolah, akun semua peran, agen AI, galeri login, audit.", "Isi: tab Sekolah, Akun login (buat akun peran DB), Agen AI, Galeri sekolah, dan Audit."],
  },
  admin: {
    "/dashboard/admin": ["Ringkasan sekolah: kehadiran hari ini, tren, informasi terkini.", "Isi: kartu kehadiran, grafik tren, notifikasi, pengumuman, tugas, dan panduan peran."],
    "/dashboard/wali-kelas": ["Lihat tampilan wali kelas untuk memantau kelas.", "Isi: mode pulang, koreksi absensi, tugas kelas, dan ringkasan siswa."],
    "/scan": ["Coba scan QR untuk absensi dan kegiatan.", "Isi: kamera QR, input manual, ringkasan kelas, dan panel aksi hasil scan."],
    "/siswa": ["Kelola data siswa, wali murid, foto, dan QR.", "Isi: pencarian, filter, Tambah siswa, Import CSV, kartu siswa dengan QR."],
    "/kelas": ["Atur kelas, wali kelas, dan mode pulang.", "Isi: daftar kelas, tombol Kelas baru, ubah nama/wali, auto pulang."],
    "/guru": ["Kelola data guru dan foto.", "Isi: daftar guru, tambah/ubah, unggah foto, dan ringkasan penilaian."],
    "/penilaian": ["Tinjau nilai siswa dan penilaian guru.", "Isi: tab siswa/guru, input nilai, catatan, rekap."],
    "/kartu-qr": ["Cetak kartu pelajar QR.", "Isi: pemilih siswa, pratinjau kartu, cetak, kelola aktif QR."],
    "/aktiviti": ["Buat kegiatan sekolah dan pendaftaran.", "Isi: daftar kegiatan, pendaftar, apresiasi/merit."],
    "/pengumuman": ["Kirim pengumuman dan tugas ke wali murid.", "Isi: form pengumuman, jadwal, dan form tugas per kelas."],
    "/tugas": ["Pantau tugas per kelas dan nilai pengumpulan siswa.", "Isi: daftar tugas, jumlah dikumpul/belum, jawaban + foto siswa, input nilai dan catatan."],
    "/rapor": ["Lihat dan cetak rapor singkat per siswa.", "Isi: kehadiran, nilai mapel, tugas, apresiasi, catatan wali kelas, Cetak/PDF."],
    "/info": ["Pusat info sekolah: profil, jam, info & event, surat izin.", "Isi: profil sekolah, tab Info & event, tab Surat izin & sakit."],
    "/rekap": ["Rekap absensi dan ekspor laporan.", "Isi: filter tanggal/kelas, tabel rekap, persentase, tombol ekspor."],
    "/notifikasi": ["Notifikasi terkirim ke wali murid.", "Isi: daftar notifikasi, status kirim, kirim ulang."],
    "/tv": ["Layar TV sekolah real-time.", "Isi: akun TV, token, pratinjau, kontrol layar."],
    "/pengaturan": ["Pengaturan sekolah, galeri login, dan audit.", "Isi: tab Sekolah, Galeri sekolah, dan Audit."],
  },
  wali: {
    "/dashboard/wali-kelas": ["Pusat kelas Anda: mode pulang, koreksi absensi, tugas.", "Isi: ringkasan kehadiran kelas, toggle pulang, koreksi absensi, daftar tugas."],
    "/scan": ["Scan QR siswa untuk absensi atau kegiatan kelas.", "Isi: kamera QR, input manual, ringkasan kelas, panel aksi hasil scan."],
    "/siswa": ["Lihat dan kelola siswa di kelas Anda.", "Isi: pencarian, filter, data siswa, QR, dan kontak wali."],
    "/kelas": ["Lihat kelas yang Anda ampu.", "Isi: informasi kelas, jumlah siswa, wali kelas, mode pulang."],
    "/penilaian": ["Isi nilai siswa kelas Anda.", "Isi: input nilai per siswa/mapel, catatan, tab penilaian guru."],
    "/kartu-qr": ["Cetak kartu QR siswa kelas Anda.", "Isi: pemilih siswa, pratinjau kartu, cetak."],
    "/aktiviti": ["Daftarkan siswa ke kegiatan dan beri apresiasi.", "Isi: daftar kegiatan, pendaftar, tombol apresiasi/merit."],
    "/pengumuman": ["Kirim pengumuman dan tugas ke wali murid kelas Anda.", "Isi: form pengumuman dan tugas dengan batas waktu."],
    "/tugas": ["Nilai pengumpulan tugas siswa kelas Anda.", "Isi: daftar tugas, jawaban + foto siswa, input nilai, catatan, minta perbaiki, daftar belum mengumpul."],
    "/rapor": ["Lihat dan cetak rapor siswa kelas Anda.", "Isi: kehadiran, nilai mapel, tugas, apresiasi, catatan wali kelas, Cetak/PDF."],
    "/info": ["Pusat info sekolah dan surat izin/sakit siswa.", "Isi: profil sekolah, tab Info & event, tab Surat izin & sakit."],
    "/edura-canvas": ["Buat bahan belajar atau soal dengan bantuan AI.", "Isi: Bimbingan Edura, pilihan QnA, panel Proses AI, kirim file."],
    "/rekap": ["Rekap absensi kelas Anda.", "Isi: filter tanggal, tabel rekap, persentase, ekspor."],
    "/notifikasi": ["Notifikasi untuk wali murid kelas Anda.", "Isi: daftar notifikasi dan status kirim."],
  },
  tutor: {
    "/dashboard/wali-kelas": ["Ringkasan pendampingan: siswa, tugas, kegiatan.", "Isi: kehadiran kelas, daftar tugas, tombol cepat, dan panduan."],
    "/edura-canvas": ["Canvas PR: coret, kirim file/foto, bimbing siswa, terbitkan tugas.", "Isi: Bimbingan Edura + pilihan QnA, Proses AI dengan langkah/carian/bukti, lampiran tugas."],
    "/scan": ["Scan QR untuk absensi kegiatan dan apresiasi/merit.", "Isi: kamera QR, input manual, panel aksi hasil scan."],
    "/siswa": ["Kenali siswa yang Anda dampingi.", "Isi: daftar siswa, pencarian, kelas, kontak wali."],
    "/kelas": ["Lihat daftar kelas dan wali kelasnya.", "Isi: daftar kelas, jumlah siswa, wali kelas."],
    "/penilaian": ["Catat penilaian pendampingan belajar.", "Isi: input nilai siswa, catatan, tab penilaian guru."],
    "/aktiviti": ["Daftarkan siswa ke kegiatan dan apresiasi.", "Isi: daftar kegiatan, pendaftar, tombol apresiasi/merit."],
    "/pengumuman": ["Kirim tugas atau pengumuman pendampingan.", "Isi: form pengumuman dan tugas per kelas."],
    "/tugas": ["Pantau dan nilai pengumpulan tugas siswa dampingan.", "Isi: daftar tugas, jawaban + foto siswa, input nilai dan catatan."],
    "/info": ["Info sekolah dan surat izin.", "Isi: profil sekolah, Info & event, surat izin."],
    "/kartu-qr": ["Cetak kartu QR siswa.", "Isi: pemilih siswa, pratinjau kartu, cetak."],
    "/rekap": ["Rekap absensi untuk pendampingan.", "Isi: filter tanggal, tabel rekap, ekspor."],
    "/notifikasi": ["Notifikasi terkait siswa dampingan.", "Isi: daftar notifikasi dan status kirim."],
  },
  scan: {
    "/scan": ["Layar utama: scan QR masuk, pulang, event, apresiasi, info darurat.", "Isi: kamera QR, input manual, ringkasan kelas hari ini, dan panel aksi hasil scan."],
    "/aktiviti": ["Lihat kegiatan yang dibuka untuk pendaftaran.", "Isi: daftar kegiatan aktif dan pendaftar."],
    "/tugas": ["Lihat tugas kelas untuk membantu siswa.", "Isi: daftar tugas, jawaban siswa, status pengumpulan."],
    "/info": ["Info sekolah, libur, dan surat izin.", "Isi: profil sekolah, Info & event, surat izin."],
    "/notifikasi": ["Pemberitahuan penting di gerbang.", "Isi: daftar notifikasi dan status kirim."],
  },
  wali_murid: {
    "/info": ["Pusat info sekolah dan ajukan surat izin/sakit anak.", "Isi: profil sekolah + jam, Info & event, dan form surat izin/sakit + status."],
    "/tugas": ["Lihat tugas dari wali kelas dan kumpulkan jawaban anak.", "Isi: daftar tugas + status, form jawaban, Foto jawaban, nilai dan catatan guru."],
    "/edura-canvas": ["Belajar bersama anak di Canvas PR dengan bimbingan Edura.", "Isi: Bimbingan Edura + pilihan QnA, Proses AI (langkah, carian web, bukti), tugasan wali kelas, kirim file."],
    "/notifikasi": ["Kabar sekolah dan aktivitas anak.", "Isi: daftar notifikasi dan status baca."],
    "/kartu-qr": ["Kartu QR anak untuk absensi dan kegiatan.", "Isi: kartu QR anak dan tombol cetak."],
  },
};

const ROLE_INTRO = {
  owner: ["Selamat datang, Pemilik EDURA", "Tur ini membawa Anda ke semua halaman sesuai peran Anda. Di setiap halaman Anda akan melihat fungsinya dan apa saja isi di dalamnya."],
  edura_admin: ["Selamat datang, EDURA Admin", "Tur ini membawa Anda ke semua halaman sesuai peran Anda. Di setiap halaman Anda akan melihat fungsinya dan apa saja isi di dalamnya."],
  admin: ["Selamat datang, Kepala Sekolah", "Tur ini membawa Anda ke semua halaman sesuai peran Anda. Di setiap halaman Anda akan melihat fungsinya dan apa saja isi di dalamnya."],
  wali: ["Selamat datang, Wali Kelas", "Tur ini membawa Anda ke halaman kelas Anda satu per satu, lengkap dengan isi dan fungsinya."],
  tutor: ["Selamat datang, Tutor", "Tur ini membawa Anda ke halaman pendampingan belajar satu per satu, lengkap dengan isi dan fungsinya."],
  scan: ["Selamat datang, Petugas Gerbang", "Tur ini membawa Anda ke halaman petugas gerbang satu per satu, lengkap dengan isi dan fungsinya."],
  wali_murid: ["Selamat datang, Wali Murid", "Tur ini membawa Anda ke halaman wali murid satu per satu, lengkap dengan isi dan fungsinya."],
};

/** Builds the ordered, device-aware tour for a role. */
export function buildTour(role, allowedRoutes = [], { mobile = false } = {}) {
  const T = mobile ? MOBILE : DESKTOP;
  const notes = ROLE_PAGE_NOTES[role] || ROLE_PAGE_NOTES[role === "edura_admin" ? "owner" : "wali_murid"];
  const [welcomeTitle, welcomeBody] = ROLE_INTRO[role] || ROLE_INTRO.wali_murid;
  const navBody = mobile
    ? "Di ponsel, empat pintasan utama ada di dock bawah bersama tombol tengah Edura AI. Tombol menu di kanan atas membuka semua halaman lain."
    : "Di layar lebar, semua halaman ada di rel ikon kiri: Utama, Data sekolah, Kegiatan & info, dan Laporan & pengaturan. Tur ini membuka tiap halaman untuk Anda.";
  const steps = [
    { title: welcomeTitle, body: welcomeBody, target: T.menu },
    { title: "Navigasi utama", body: navBody, target: T.rail },
    { title: "Panduan singkat per peran", body: "Setiap dashboard punya kartu Panduan singkat berisi langkah utama peran Anda, plus kartu Perlu perhatian untuk siswa yang sering terlambat atau alpa.", target: '[data-tour="hub-guide"]', demo: "notif" },
    { title: "Cari cepat (Ctrl K)", body: "Tekan tombol cari di kepala halaman atau Ctrl/Cmd+K untuk mencari halaman, aksi, dan siswa (nama, kelas, atau kode QR) lalu langsung membuka profilnya.", target: '[data-tour="quick-search"], [data-tour="quick-search-mobile"]', demo: "students" },
  ];

  // /tv and /integrasi use full-screen/tab layouts without the app shell.
  const skipRoutes = new Set(["/tv"]);
  for (const path of allowedRoutes.filter((p) => !skipRoutes.has(p))) {
    const meta = ROUTE_CATALOG.find((r) => r.path === path);
    const label = meta?.label || routeLabel(path);
    const note = notes[path];
    const body = Array.isArray(note)
      ? note.join(" ")
      : `${note || meta?.desc || routeDesc(path)}${note || meta?.desc ? "." : ""}`;
    steps.push({ title: label, body, target: PAGE_HEADING, path, demo: DEMO_BY_PATH[path] || "list" });
  }

  if (allowedRoutes.includes("/integrasi")) {
    steps.push(
      {
        title: "Kaitkan akun Telegram",
        body: "Tekan 'Kaitkan akun Telegram' lalu tekan Start di bot. Setelah terkait, bot mengirim absensi, pengumuman, nilai, tugas, kegiatan, dan surat izin ke chat pribadimu sesuai peran — dan kamu bisa bertanya lewat /tanya.",
        target: '[data-tour="tg-link"]',
        demo: "notif",
      },
      {
        title: "Channel sekolah & riwayat kirim",
        body: "Tombol 'Gabung channel' membuka channel pengumuman sekolah. Admin juga melihat riwayat Notifikasi Telegram terbaru beserta status terkirim, menunggu, atau gagal.",
        target: '[data-tour="tg-outbox"]',
        demo: "notif",
      }
    );
  }

  steps.push(
    {
      title: "Edura AI",
      body: mobile
        ? "Tombol bintang di tengah dock membuka Edura AI. Di halaman Canvas PR, gunakan Bimbingan Edura; di halaman lain, Edura AI bisa membuka halaman untuk Anda."
        : "Tombol 'Edura AI' di kanan atas membuka asisten. Ia tahu halaman yang sedang terbuka dan bisa membawa Anda ke menu lain.",
      target: T.ai,
    },
    {
      title: "Menu lengkap & preferensi",
      body: "Ketuk tombol menu (☰) atau foto profil di kanan atas untuk membuka drawer: navigasi berkelompok, tema, bahasa, putar ulang tur, izin zoom di Pengaturan, dan tombol keluar.",
      target: T.menu,
    },
    { title: "Selesai", body: "Tur ini bisa diulang kapan saja dari tombol menu → Putar ulang tur. Selamat bekerja!", target: null }
  );
  return steps;
}
