import test from "node:test";
import assert from "node:assert/strict";
import { buildProcessSteps, extractFirstUrl, formatDuration, hostOf, qnaChoices, tasksForStudent } from "../src/lib/canvasProcess.js";

test("extractFirstUrl finds a link inside a student's question", () => {
  assert.equal(extractFirstUrl("Tolong baca https://contoh.id/materi-pecahan ini"), "https://contoh.id/materi-pecahan");
  assert.equal(extractFirstUrl("tiada tautan di sini"), "");
  assert.equal(hostOf("https://www.contoh.id/a/b"), "contoh.id");
});

test("buildProcessSteps adds web and image steps only when relevant", () => {
  const base = buildProcessSteps();
  assert.deepEqual(base.map((s) => s.id), ["understand", "plan"]);
  const full = buildProcessSteps({ hasPhoto: true, hasTask: true, sources: [{ url: "https://a.id" }] });
  assert.deepEqual(full.map((s) => s.id), ["understand", "vision", "task", "web", "plan"]);
  assert.ok(full.every((s) => s.label && s.detail));
});

test("qnaChoices gives 4 choices per study mode", () => {
  for (const mode of ["socratic", "direct", "practice"]) {
    const c = qnaChoices(mode);
    assert.equal(c.length, 4);
    assert.equal(new Set(c).size, 4);
  }
  assert.equal(qnaChoices("unknown").length, 4);
});

test("formatDuration shows seconds with one decimal below 10s", () => {
  assert.equal(formatDuration(4230), "4.2 detik");
  assert.equal(formatDuration(12000), "12 detik");
  assert.equal(formatDuration(0), "0.0 detik");
});

test("tasksForStudent scopes tasks to the student's class, max 6", () => {
  const tasks = [
    { id: "1", classId: "6A", title: "Pecahan", subject: "Matematika" },
    { id: "2", classId: "6B", title: "Siklus air", subject: "IPA" },
    { id: "3", classId: "6A", title: "Puisi", subject: "B. Indonesia" },
  ];
  const a = tasksForStudent(tasks, "6A");
  assert.deepEqual(a.map((t) => t.id), ["1", "3"]);
  const all = tasksForStudent(tasks, "6Z"); // falls back to all when class has none
  assert.equal(all.length, 3);
  assert.equal(tasksForStudent([], "6A").length, 0);
});
