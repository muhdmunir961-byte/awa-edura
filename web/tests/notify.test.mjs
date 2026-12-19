import test from "node:test";
import assert from "node:assert/strict";
import { buildEventText, nextAttempt, resolveRecipients, tgEscape } from "../../backend/src/notify.js";

const links = [
  { chat_id: "1", role: "wali_murid", student_id: "s1", class_id: "6A", email: "ibu@x" },
  { chat_id: "2", role: "wali_murid", student_id: "s2", class_id: "6A", email: "ayah@x" },
  { chat_id: "3", role: "wali", class_id: "6A", email: "guru@x" },
  { chat_id: "4", role: "admin", email: "admin@x" },
  { chat_id: "5", role: "tutor", class_id: "5B", email: "tutor@x" },
];

test("student event reaches the child's guardian and the class teacher only", () => {
  assert.deepEqual(resolveRecipients(links, { role: "student", studentId: "s1", classId: "6A" }).sort(), ["1", "3"]);
  assert.deepEqual(resolveRecipients(links, { role: "student", studentId: "s2", classId: "6A" }).sort(), ["2", "3"]);
});

test("class event reaches teachers and guardians of that class", () => {
  assert.deepEqual(resolveRecipients(links, { role: "class", classId: "6A" }).sort(), ["1", "2", "3"]);
  assert.deepEqual(resolveRecipients(links, { role: "class", classId: "5B" }).sort(), ["5"]);
});

test("broadcast reaches staff only when asked, everyone when all", () => {
  assert.deepEqual(resolveRecipients(links, { role: "staff" }).sort(), ["3", "4", "5"]);
  assert.deepEqual(resolveRecipients(links, { role: "broadcast" }).sort(), ["1", "2", "3", "4", "5"]);
  assert.deepEqual(resolveRecipients(links, { role: "admin" }), ["4"]);
  assert.deepEqual(resolveRecipients(links, { role: "student", studentId: "zzz" }), []);
});

test("duplicate chats are removed", () => {
  const dup = [...links, { chat_id: "1", role: "wali_murid", student_id: "s1" }];
  assert.deepEqual(resolveRecipients(dup, { role: "student", studentId: "s1", classId: "6A" }).sort(), ["1", "3"]);
});

test("event text escapes HTML and includes school footer", () => {
  const text = buildEventText({ kind: "attendance", title: "A <b>", message: "Budi & Ani" }, "SDN 09");
  assert.match(text, /A &lt;b&gt;/);
  assert.match(text, /Budi &amp; Ani/);
  assert.match(text, /SDN 09/);
  assert.equal(tgEscape("<x>"), "&lt;x&gt;");
});

test("retry policy stops on permanent errors or after 3 attempts", () => {
  assert.deepEqual(nextAttempt(0, "timeout").done, false);
  assert.equal(nextAttempt(0, "timeout").attempts, 1);
  assert.equal(nextAttempt(1, "timeout").delayMs, 5 * 60_000);
  assert.equal(nextAttempt(2, "timeout").done, true);
  assert.equal(nextAttempt(0, "Bad Request: chat not found").done, true);
  assert.equal(nextAttempt(0, "Forbidden: bot was blocked by the user").done, true);
});

test("roles array targets multiple roles (wali kelas & tutor)", () => {
  assert.deepEqual(resolveRecipients(links, { roles: ["wali", "tutor"] }).sort(), ["3", "5"]);
  assert.deepEqual(resolveRecipients(links, { role: "wali_murid" }).sort(), ["1", "2"]);
});
