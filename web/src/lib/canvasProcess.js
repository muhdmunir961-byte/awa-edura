/* Helpers for the Canvas PR page: turning an AI turn into a clean process
   timeline (thinking steps, web sources, evidence) and suggested QnA choices. */

export function extractFirstUrl(text = "") {
  const m = String(text || "").match(/https?:\/\/[^\s<>"')]+/i);
  return m ? m[0] : "";
}

export function hostOf(url = "") {
  try {
    return new URL(String(url)).hostname.replace(/^www\./, "");
  } catch {
    return String(url || "").replace(/^https?:\/\//, "").split("/")[0];
  }
}

/** Builds the filtered thinking steps for one tutor turn.
 *  Each step: { id, label, detail, done } — never exposes raw model output. */
export function buildProcessSteps({ hasPhoto = false, hasTask = false, sources = [] } = {}) {
  const steps = [
    { id: "understand", label: "Memahami soalan", detail: "Mengenal pasti topik, angka, dan apa yang ditanya." },
  ];
  if (hasPhoto) steps.push({ id: "vision", label: "Membaca foto & coretan", detail: "Melihat gambar yang kamu lampirkan sebagai bukti." });
  if (hasTask) steps.push({ id: "task", label: "Menyemak tugasan kelas", detail: "Menyelaraskan dengan tugasan dari wali kelas." });
  if (sources && sources.length) {
    steps.push({ id: "web", label: "Mencari sumber web", detail: `Membaca ${sources.length} sumber sebagai rujukan.` });
  }
  steps.push({ id: "plan", label: "Menyusun langkah bimbingan", detail: "Menapis jawapan supaya satu langkah demi satu langkah." });
  return steps;
}

const QNA_BY_MODE = {
  socratic: [
    "Aku cuba langkah pertama dulu",
    "Beri petunjuk lagi",
    "Contoh yang lebih mudah",
    "Terangkan maksud soalan",
  ],
  direct: [
    "Jelaskan lebih perlahan",
    "Beri contoh lain",
    "Buat 1 soalan latihan",
    "Ringkaskan dalam 3 poin",
  ],
  practice: [
    "Bagi soalan lebih mudah",
    "Bagi soalan lebih susah",
    "Tunjukkan cara semak jawapan",
    "Bincang jawapan bersama",
  ],
};

/** Suggested QnA choice chips for the Bimbingan Edura column. */
export function qnaChoices(mode = "socratic") {
  return QNA_BY_MODE[mode] || QNA_BY_MODE.socratic;
}

export function formatDuration(ms = 0) {
  const sec = Math.max(0, Number(ms) || 0) / 1000;
  if (sec < 10) return `${sec.toFixed(1)} detik`;
  return `${Math.round(sec)} detik`;
}

/** Tasks a wali murid can attach in the chat column (class-scoped when known). */
export function tasksForStudent(tasks = [], classId = "") {
  const list = Array.isArray(tasks) ? tasks : [];
  const inClass = classId ? list.filter((t) => t.classId === classId) : list;
  const pool = inClass.length ? inClass : list;
  return pool.slice(0, 6);
}
