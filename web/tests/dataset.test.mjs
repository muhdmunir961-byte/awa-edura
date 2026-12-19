import test from "node:test";
import assert from "node:assert/strict";
import { buildSchoolCsv, buildSchoolCsvWithHeader, classRoster, gradeClassIds } from "../../backend/src/dataset.js";
import { parseRoster } from "../../backend/src/accounts.js";

test("18 classes: grades 1-6 x A/B/C, 40 students each = 720", () => {
  const classes = gradeClassIds();
  assert.equal(classes.length, 18);
  assert.deepEqual(classes.slice(0, 3).map((c) => c.id), ["1A", "1B", "1C"]);
  assert.deepEqual(classes.slice(-3).map((c) => c.id), ["6A", "6B", "6C"]);
  const csv = buildSchoolCsv();
  assert.equal(csv.lines.length, 720);
  assert.equal(csv.classes.length, 18);
});

test("every generated line parses into a valid student with unique names", () => {
  const csv = buildSchoolCsv();
  const entries = parseRoster(csv.lines.join("\n"));
  assert.equal(entries.length, 720);
  const names = new Set();
  for (const e of entries) {
    assert.ok(!e.error, JSON.stringify(e));
    assert.ok(/^[1-6][ABC]$/.test(e.classId), e.classId);
    assert.ok(e.name.length >= 2);
    assert.ok(e.guardianName.length >= 2);
    assert.ok(["Ayah", "Ibu", "Wali"].includes(e.relation));
    assert.match(e.dob, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(e.phone.startsWith("0812"));
    names.add(`${e.name}|${e.classId}`);
  }
  assert.equal(names.size, 720, "names within each class must be unique");
});

test("roster is deterministic and class ids are unique", () => {
  assert.deepEqual(classRoster("6A", 5, 0), classRoster("6A", 5, 0));
  const csv1 = buildSchoolCsv();
  const csv2 = buildSchoolCsv();
  assert.deepEqual(csv1.lines, csv2.lines);
  const ids = new Set(csv1.lines.map((l) => l.split("|")[1].trim()));
  assert.equal(ids.size, 18);
});

test("CSV export with header is parseable by spreadsheet apps", () => {
  const text = buildSchoolCsvWithHeader();
  const rows = text.split("\n");
  assert.equal(rows.length, 721);
  assert.match(rows[0], /^Nama Siswa,Kelas/);
  assert.equal(rows[1].split(",").length, 6);
});
