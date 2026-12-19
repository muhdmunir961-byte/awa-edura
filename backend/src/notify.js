/* Pure helpers for personal Telegram event notifications (tested in web/tests). */

export const EVENT_KINDS = ["attendance", "assessment", "task_submission", "announcement", "info", "task", "leave"];

/** Which linked chat rows should receive an event. */
export function resolveRecipients(links, event = {}) {
  const list = Array.isArray(links) ? links : [];
  const role = String(event.role || "").toLowerCase();
  const studentId = String(event.studentId || "");
  const classId = String(event.classId || "");
  const out = [];
  const seen = new Set();
  for (const l of list) {
    if (!l?.chat_id) continue;
    let hit = false;
    if (event.all || role === "broadcast") hit = true;
    else if (role === "student") {
      const lr = String(l.role || "");
      if (studentId && String(l.student_id || "") === studentId) hit = true;
      if (classId && lr === "wali" && String(l.class_id || "") === classId) hit = true;
    } else if (role === "class") {
      if (classId && String(l.class_id || "") === classId && ["wali", "tutor", "wali_murid"].includes(String(l.role || ""))) hit = true;
    } else if (role === "staff") {
      if (["owner", "edura_admin", "admin", "wali", "tutor", "scan"].includes(String(l.role || ""))) hit = true;
    } else if (role) {
      if (String(l.role || "") === role) hit = true;
    }
    if (!hit && Array.isArray(event.roles) && event.roles.includes(String(l.role || ""))) hit = true;
    const chat = String(l.chat_id);
    if (hit && !seen.has(chat)) {
      seen.add(chat);
      out.push(chat);
    }
  }
  return out;
}

/** Escapes Telegram HTML special characters. */
export function tgEscape(value = "") {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Builds the Telegram HTML message for an event. */
export function buildEventText(event = {}, schoolName = "Sekolah") {
  const title = tgEscape(event.title || "");
  const body = tgEscape(event.message || "");
  const icon = {
    attendance: "🚪",
    assessment: "📊",
    task_submission: "📚",
    announcement: "📢",
    info: "ℹ️",
    task: "📝",
    leave: "📄",
  }[event.kind] || "🔔";
  const lines = [];
  if (title) lines.push(`${icon} <b>${title}</b>`);
  if (body) lines.push(body);
  lines.push("");
  lines.push(`<i>${tgEscape(schoolName)} · EDURA</i>`);
  return lines.join("\n");
}

/** Retry policy for the outbox. */
export function nextAttempt(attempts, errorText = "") {
  const n = Number(attempts || 0) + 1;
  const permanent = /chat not found|blocked|bot was blocked|user is deactivated|forbidden/i.test(String(errorText));
  return {
    attempts: n,
    done: permanent || n >= 3,
    delayMs: n === 1 ? 60_000 : n === 2 ? 5 * 60_000 : 0,
  };
}
