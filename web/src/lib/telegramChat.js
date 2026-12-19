/* Telegram chat ID rules:
   - Channel publik  → @username (contoh @SDNCB09_Info)
   - Grup / chatroom → angka diawali -100 (contoh -1001234567890)
   - Chat pribadi    → angka biasa (contoh 123456789) */

export function normalizeChatId(raw = "") {
  let s = String(raw || "").trim();
  if (!s) return "";
  // t.me/username or https://t.me/username → @username
  const link = s.match(/^(?:https?:\/\/)?(?:t\.me|telegram\.me)\/([A-Za-z0-9_]{4,})\/?$/i);
  if (link) return `@${link[1]}`;
  // username without @ → add @
  if (/^[A-Za-z][A-Za-z0-9_]{3,}$/.test(s)) return `@${s}`;
  // -100… supergroup/chatroom; keep as is
  if (/^-100\d{6,}$/.test(s)) return s;
  // other negative numbers → reject (usually a group id without -100 prefix)
  return s;
}

export function validateChatId(raw = "") {
  const s = normalizeChatId(raw);
  if (!s) return { ok: true, value: "", kind: "empty" };
  if (/^@[A-Za-z0-9_]{4,}$/.test(s)) return { ok: true, value: s, kind: "channel" };
  if (/^-100\d{6,}$/.test(s)) return { ok: true, value: s, kind: "group" };
  if (/^\d{5,15}$/.test(s)) return { ok: true, value: s, kind: "private" };
  if (/^-\d+$/.test(s)) {
    return { ok: false, value: s, kind: "group", error: "Chatroom/grup perlu awalan -100 (contoh -1001234567890). Channel publik pakai @username." };
  }
  return { ok: false, value: s, kind: "unknown", error: "Format salah: pakai @username untuk channel, atau -100… untuk grup/chatroom." };
}

export function chatKindLabel(kind = "") {
  return { channel: "Channel", group: "Grup / chatroom", private: "Chat pribadi", empty: "Belum diisi" }[kind] || "Chat";
}
