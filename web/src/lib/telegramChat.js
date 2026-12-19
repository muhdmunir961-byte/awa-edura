/* Telegram chat ID rules:
   - Channel publik      → @username (contoh @SDNCB09_Info)
   - Grup / chatroom     → angka negatif: supergroup diawali -100 (mis. -1001234567890),
                           grup biasa juga negatif (mis. -5312180288, sama seperti /id bot)
   - Chat pribadi        → angka positif */

export function normalizeChatId(raw = "") {
  let s = String(raw || "").trim();
  if (!s) return "";
  // t.me/username or https://t.me/username → @username
  const link = s.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})\/?$/i);
  if (link) return `@${link[1]}`;
  // username without @ → add @
  if (/^[A-Za-z][A-Za-z0-9_]{3,}$/.test(s)) return `@${s}`;
  return s;
}

export function validateChatId(raw = "") {
  const s = normalizeChatId(raw);
  if (!s) return { ok: true, value: "", kind: "empty" };
  if (/^@[A-Za-z0-9_]{4,}$/.test(s)) return { ok: true, value: s, kind: "channel" };
  if (/^-\d{5,20}$/.test(s)) return { ok: true, value: s, kind: "group" };
  if (/^\d{5,15}$/.test(s)) return { ok: true, value: s, kind: "private" };
  return { ok: false, value: s, kind: "unknown", error: "Format salah: pakai @username untuk channel, atau angka negatif grup/chatroom (mis. -1001234567890 / -5312180288)." };
}

export function chatKindLabel(kind = "") {
  return { channel: "Channel", group: "Grup / chatroom", private: "Chat pribadi", empty: "Belum diisi" }[kind] || "Chat";
}
