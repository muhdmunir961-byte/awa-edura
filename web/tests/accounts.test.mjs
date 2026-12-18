import test from "node:test";
import assert from "node:assert/strict";
import {
  generatePassword,
  hashPassword,
  normalizeClassId,
  parentEmail,
  parseRoster,
  parseStudentLine,
  randomQr,
  slugName,
  verifyPassword,
} from "../../backend/src/accounts.js";

test("password hash verifies only the right password", () => {
  const hash = hashPassword("rahasia123");
  assert.match(hash, /^scrypt:[0-9a-f]{24}:[0-9a-f]{64}$/);
  assert.equal(hash.includes("$"), false);
  assert.equal(verifyPassword("rahasia123", hash), true);
  assert.equal(verifyPassword("rahasia124", hash), false);
  assert.equal(verifyPassword("", hash), false);
  // legacy plaintext env values still work
  assert.equal(verifyPassword("plain", "plain"), true);
  assert.equal(verifyPassword("plain", "other"), false);
});

test("generated passwords and QR codes are unique and well-formed", () => {
  const pws = new Set(Array.from({ length: 50 }, () => generatePassword()));
  assert.equal(pws.size, 50);
  for (const pw of pws) assert.match(pw, /^[a-z2-9]{8}$/);

  const qrs = new Set(Array.from({ length: 50 }, () => randomQr()));
  assert.equal(qrs.size, 50);
  for (const qr of qrs) assert.match(qr, /^EDURA-[A-Z2-9]{4}-[A-Z2-9]{3}$/);
});

test("parent email is derived from student name and stays unique", () => {
  assert.equal(slugName("Aisyah Rahma Putri"), "aisyah.rahma");
  assert.equal(parentEmail("Aisyah Rahma Putri"), "wali.aisyah.rahma@wali.edura");
  const taken = new Set(["wali.aisyah.rahma", "wali.aisyah.rahma2"]);
  assert.equal(parentEmail("Aisyah Rahma Putri", taken), "wali.aisyah.rahma3@wali.edura");
  assert.equal(parentEmail("!!!"), "wali.siswa@wali.edura");
});

test("class ids normalize to upper case and reject junk", () => {
  assert.equal(normalizeClassId("6a"), "6A");
  assert.equal(normalizeClassId(" 6 a "), "6A");
  assert.equal(normalizeClassId(""), "");
  assert.equal(normalizeClassId("kelas enam"), "");
});

test("parseStudentLine accepts pipe, comma and tab formats", () => {
  const a = parseStudentLine("Aisyah Rahma | 6a | Bu Ratna | Ibu | 0812-3456-7890 | 2014-05-01");
  assert.equal(a.name, "Aisyah Rahma");
  assert.equal(a.classId, "6A");
  assert.equal(a.guardianName, "Bu Ratna");
  assert.equal(a.relation, "Ibu");
  assert.equal(a.phone, "0812-3456-7890");
  assert.equal(a.dob, "2014-05-01");

  const b = parseStudentLine("Bima, 6B, Pak Hendra");
  assert.equal(b.name, "Bima");
  assert.equal(b.classId, "6B");
  assert.equal(b.guardianName, "Pak Hendra");
  assert.equal(b.relation, "Wali");
  assert.equal(b.phone, "");

  const c = parseStudentLine("- 1. Citra\t5A\tWali Citra");
  assert.equal(c.name, "Citra");
  assert.equal(c.classId, "5A");

  assert.ok(parseStudentLine("").error);
  assert.ok(parseStudentLine("Hanya Nama").error);
});

test("parseRoster splits a /murid message into rows", () => {
  const rows = parseRoster("/murid@edura_bot\nAisyah | 6A | Bu Ratna\nBima | 6B\n\n");
  assert.equal(rows.length, 2);
  assert.equal(rows[0].name, "Aisyah");
  assert.equal(rows[1].classId, "6B");
});
