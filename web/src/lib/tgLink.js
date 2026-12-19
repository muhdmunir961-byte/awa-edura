/* Telegram account linking + bot command catalogue (pure, testable). */

export const BOT_COMMANDS = [
  { cmd: "/start", desc: "Mulai & lihat menu" },
  { cmd: "/kaitkan KODE", desc: "Kaitkan akun web ke Telegram" },
  { cmd: "/anak", desc: "Data anak (wali murid)" },
  { cmd: "/absen", desc: "Absensi hari ini" },
  { cmd: "/tugas", desc: "Tugas aktif" },
  { cmd: "/nilai", desc: "Nilai anak / siswa" },
  { cmd: "/tanya", desc: "Tanya Edura AI" },
  { cmd: "/lepas", desc: "Lepas tautan akun" },
  { cmd: "/id", desc: "Lihat chat ID" },
];

export const BOT_COMMANDS_ROLE = {
  owner: ["/start", "/kaitkan KODE", "/absen", "/tugas", "/akun", "/murid", "/owner KODE", "/tanya", "/id"],
  edura_admin: ["/start", "/kaitkan KODE", "/absen", "/tugas", "/akun", "/murid", "/tanya", "/id"],
  admin: ["/start", "/kaitkan KODE", "/absen", "/tugas", "/tanya", "/id"],
  wali: ["/start", "/kaitkan KODE", "/absen", "/tugas", "/nilai", "/tanya", "/id"],
  tutor: ["/start", "/kaitkan KODE", "/tugas", "/tanya", "/id"],
  scan: ["/start", "/kaitkan KODE", "/absen", "/id"],
  wali_murid: ["/start", "/kaitkan KODE", "/anak", "/absen", "/tugas", "/nilai", "/tanya", "/id"],
};

export function normalizeLinkCode(raw = "") {
  return String(raw || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

export function botDeepLink(botUsername = "", startPayload = "") {
  const user = String(botUsername || "").replace(/^@/, "");
  if (!user) return "";
  const payload = encodeURIComponent(String(startPayload || "").slice(0, 60));
  return `https://t.me/${user}${payload ? `?start=${payload}` : ""}`;
}

export function channelLink(username = "") {
  const user = String(username || "").trim().replace(/^@/, "");
  return user ? `https://t.me/${user}` : "";
}
