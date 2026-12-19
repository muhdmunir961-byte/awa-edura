/* Data groups that the owner can clear from Pengaturan → Bersihkan data. */
export const CLEAR_GROUPS = [
  { id: "students", label: "Siswa, wali & absensi", hint: "Siswa, wali murid, absensi, tugas terkumpul, merit, surat izin, nilai siswa." },
  { id: "classes", label: "Kelas", hint: "Semua kelas beserta wali kelas dan pengaturan pulang." },
  { id: "tasks", label: "Tugas", hint: "Daftar tugas per kelas." },
  { id: "assessments", label: "Penilaian", hint: "Nilai siswa dan penilaian guru." },
  { id: "activities", label: "Kegiatan & pendaftaran", hint: "Event, slot, dan pendaftaran siswa." },
  { id: "announcements", label: "Pengumuman, info & notifikasi", hint: "Pengumuman, info sekolah, dan daftar notifikasi." },
  { id: "teachers", label: "Guru", hint: "Data guru dan foto." },
  { id: "gallery", label: "Galeri sekolah", hint: "Foto galeri di halaman login." },
  { id: "tv", label: "Akun TV", hint: "Akun layar TV sekolah." },
  { id: "telegram", label: "Tautan & antrean Telegram", hint: "Tautan akun Telegram dan riwayat kirim." },
  { id: "audit", label: "Audit log", hint: "Catatan aktivitas." },
  { id: "ai", label: "Riwayat AI", hint: "Riwayat chat dan pemakaian AI." },
  { id: "accounts", label: "Akun login staf & wali murid", hint: "Semua akun kecuali owner dan EDURA admin." },
];
