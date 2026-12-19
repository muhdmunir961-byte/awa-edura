/* Pure generator for a full sample school dataset (classes + CSV students). */

const FIRST = ["Aisyah", "Budi", "Citra", "Dimas", "Eka", "Fajar", "Gita", "Hana", "Irfan", "Jihan", "Kiran", "Lala", "Miko", "Nadia", "Oki", "Putri", "Qori", "Raka", "Sari", "Tegar", "Umi", "Vino", "Wulan", "Yoga", "Zahra", "Alya", "Bagas", "Dewi", "Erlangga", "Farah", "Gilang", "Indah", "Joko", "Kayla", "Lutfi", "Maya", "Naufal", "Olivia", "Panji", "Rina"];
const LAST = ["Pratama", "Lestari", "Saputra", "Wijaya", "Kusuma", "Hidayat", "Ramadhan", "Anggraini", "Maulana", "Safitri", "Nugroho", "Purnama", "Setiawan", "Wibowo", "Handayani", "Firmansyah", "Azzahra", "Gunawan", "Maharani", "Santoso"];
const RELATIONS = ["Ibu", "Ayah", "Wali"];

/** 18 classes: grade 1-6 × A/B/C, 40 students per class = 720 students. */
export function gradeClassIds({ grades = [1, 2, 3, 4, 5, 6], sections = ["A", "B", "C"], perClass = 40 } = {}) {
  const classes = [];
  for (const g of grades) for (const s of sections) classes.push({ id: `${g}${s}`, name: `Kelas ${g}${s}`, grade: g });
  return classes;
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic CSV rows for one class. `start` shifts the name offset. */
export function classRoster(classId, count = 40, start = 0) {
  const rows = [];
  const grade = parseInt(classId, 10) || 1;
  for (let i = 0; i < count; i++) {
    const n = start + i;
    const first = FIRST[(n * 7 + grade * 3) % FIRST.length];
    const last = LAST[(n * 11 + grade * 5) % LAST.length];
    const name = `${first} ${last} ${classId}`;
    const relation = RELATIONS[(n + grade) % RELATIONS.length];
    const guardian = `${relation === "Ayah" ? "Pak" : relation === "Ibu" ? "Bu" : "Wali"} ${LAST[(n * 5 + 2) % LAST.length]}`;
    const phone = `0812${String(30000000 + grade * 1000000 + n * 137).slice(-8)}`;
    const year = 2026 - 6 - grade;
    const month = String((n % 12) + 1).padStart(2, "0");
    const day = String(((n * 3) % 27) + 1).padStart(2, "0");
    rows.push(`${name} | ${classId} | ${guardian} | ${relation} | ${phone} | ${year}-${month}-${day}`);
  }
  return rows;
}

/** Full CSV (all classes, one student per line). */
export function buildSchoolCsv({ grades = [1, 2, 3, 4, 5, 6], sections = ["A", "B", "C"], perClass = 40 } = {}) {
  const classes = gradeClassIds({ grades, sections, perClass });
  const lines = [];
  let n = 0;
  for (const c of classes) {
    lines.push(...classRoster(c.id, perClass, n));
    n += perClass;
  }
  return { classes, lines, total: lines.length };
}

/** CSV with a header row for spreadsheet apps. */
export function buildSchoolCsvWithHeader(opts = {}) {
  const { lines } = buildSchoolCsv(opts);
  return ["Nama Siswa,Kelas,Nama Wali,Hubungan,No HP,TTL", ...lines.map((l) => l.replace(/\s*\|\s*/g, ","))].join("\n");
}
