import React, { useMemo, useRef, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import Dialog from "../components/Dialog";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { compressImageFile } from "../lib/image";
import { isoDate, useEdura, wibNow } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const CATEGORIES = ["Event", "Libur", "Akademik", "Pengumuman"];
const CHANNELS = ["Telegram", "Telegram & WhatsApp", "Channel Sekolah", "Grup Wali Murid"];
const LEAVE_TYPES = [
  { value: "Izin", label: "Izin (keperluan keluarga / lain)" },
  { value: "Sakit", label: "Sakit" },
  { value: "Cuti", label: "Cuti (lebih dari 1 hari)" },
];
const REASON_TEMPLATES = [
  { type: "Sakit", label: "Demam / flu", reason: "Demam dan flu, anak perlu istirahat di rumah." },
  { type: "Sakit", label: "Kontrol dokter", reason: "Kontrol ke dokter sesuai jadwal, surat dokter terlampir." },
  { type: "Sakit", label: "Rawat inap", reason: "Anak dirawat inap di rumah sakit." },
  { type: "Izin", label: "Acara keluarga", reason: "Ada acara keluarga yang tidak bisa ditinggalkan." },
  { type: "Izin", label: "Keperluan dinas orang tua", reason: "Orang tua dinas ke luar kota, anak ikut." },
  { type: "Izin", label: "Urusan administrasi", reason: "Mengurus administrasi kependudukan / surat penting." },
  { type: "Cuti", label: "Cuti keluarga", reason: "Cuti keluarga di luar kota." },
];

const FILTERS = [
  { value: "ALL", label: "Semua" },
  { value: "menunggu", label: "Menunggu" },
  { value: "disetujui", label: "Disetujui" },
  { value: "ditolak", label: "Ditolak" },
];

function addDays(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = wibNow(new Date(y, m - 1, d));
  dt.setDate(dt.getDate() + days);
  return isoDate(dt);
}

function fmtDate(iso) {
  if (!iso) return "-";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y) return iso;
  return wibNow(new Date(y, m - 1, d)).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function statusTone(status) {
  if (status === "disetujui") return "badge-ok";
  if (status === "ditolak") return "badge-danger";
  return "badge-warn";
}

export default function InfoPage({ navigate, route = "/info" }) {
  const { infoPosts, addInfoPost, deleteInfoPost, user, leaveLetters, students, addLeaveLetter, approveLeave, lang, hydrating, toast, school, classes, telegram, tasks } = useEdura();
  const t = useT(lang);
  const canReview = ["owner", "edura_admin", "admin", "wali"].includes(user.role);
  const canPost = ["owner", "edura_admin", "admin"].includes(user.role);

  const [q, setQ] = useState("");
  const [tab, setTab] = useState("info");
  const [form, setForm] = useState({ title: "", category: "Event", date: "", time: "", target: "Semua Wali Murid", channel: "Telegram", body: "" });
  const [error, setError] = useState("");
  const [leaveError, setLeaveError] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [viewEvidence, setViewEvidence] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [rejectNote, setRejectNote] = useState("");
  const [reviewMsg, setReviewMsg] = useState("");

  const today = isoDate();
  const [leave, setLeave] = useState({
    studentId: students[0]?.id || "",
    type: "Izin",
    startDate: today,
    endDate: today,
    timeFrom: "",
    timeTo: "",
    template: "",
    reason: "",
    note: "",
    evidence: "",
    evidenceName: "",
  });
  const fileRef = useRef(null);
  const camRef = useRef(null);

  const targets = useMemo(
    () => ["Semua Wali Murid", "Semua Siswa", "Guru", ...Array.from(new Set(students.map((s) => `Kelas ${s.classId}`))).sort()],
    [students]
  );

  const filteredInfo = infoPosts.filter((p) => {
    const haystack = `${p.title} ${p.category} ${p.body} ${p.target}`.toLowerCase();
    return !q || haystack.includes(q.toLowerCase());
  });

  const filteredLeaves = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return leaveLetters
      .filter((lv) => (filter === "ALL" ? true : lv.status === filter))
      .filter((lv) => {
        if (!needle) return true;
        const stu = students.find((s) => s.id === lv.studentId);
        return `${stu?.name || ""} ${stu?.classId || lv.classId || ""} ${lv.type} ${lv.reason}`.toLowerCase().includes(needle);
      })
      .slice()
      .sort((a, b) => (a.status === "menunggu" ? -1 : 0) - (b.status === "menunggu" ? -1 : 0));
  }, [leaveLetters, filter, q, students]);

  const leaveStats = useMemo(
    () => ({
      menunggu: leaveLetters.filter((l) => l.status === "menunggu").length,
      disetujui: leaveLetters.filter((l) => l.status === "disetujui").length,
      ditolak: leaveLetters.filter((l) => l.status === "ditolak").length,
    }),
    [leaveLetters]
  );

  const submitInfo = (e) => {
    e.preventDefault();
    if (form.title.trim().length < 4) return setError("Judul minimal 4 karakter.");
    if (!form.date.trim()) return setError("Tanggal wajib diisi.");
    if (form.body.trim().length < 8) return setError("Isi info minimal 8 karakter.");
    setError("");
    addInfoPost({ ...form, title: form.title.trim(), body: form.body.trim() });
    setForm({ title: "", category: "Event", date: "", time: "", target: "Semua Wali Murid", channel: "Telegram", body: "" });
  };

  const pickEvidence = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const out = await compressImageFile(file, { maxSize: 960, quality: 0.72 });
      setLeave((f) => ({ ...f, evidence: out.dataUrl, evidenceName: file.name || "foto-bukti.jpg" }));
      setLeaveError("");
    } catch (err) {
      setLeaveError(err.message || "Foto tidak bisa diproses.");
    }
  };

  const applyTemplate = (tpl) => {
    setLeave((f) => ({ ...f, type: tpl.type, template: tpl.label, reason: tpl.reason }));
  };

  const submitLeave = (e) => {
    e.preventDefault();
    if (!leave.studentId) return setLeaveError("Pilih siswa dulu.");
    if (!leave.startDate) return setLeaveError("Tanggal mulai wajib diisi.");
    if (leave.endDate && leave.endDate < leave.startDate) return setLeaveError("Tanggal selesai tidak boleh sebelum tanggal mulai.");
    if (leave.reason.trim().length < 4) return setLeaveError("Alasan minimal 4 karakter.");
    setLeaveError("");
    const stu = students.find((s) => s.id === leave.studentId);
    addLeaveLetter({
      ...leave,
      reason: leave.reason.trim(),
      classId: stu?.classId || "",
      attachment: leave.evidence ? leave.evidenceName || "foto-bukti" : "",
    });
    setLeave((f) => ({ ...f, reason: "", note: "", template: "", evidence: "", evidenceName: "", timeFrom: "", timeTo: "", endDate: f.startDate }));
  };

  const doApprove = (lv) => approveLeave(lv.id, "disetujui");

  const submitReject = () => {
    if (!rejecting) return;
    approveLeave(rejecting.id, "ditolak", rejectNote.trim());
    setRejecting(null);
    setRejectNote("");
  };

  const activeStudents = students.filter((s) => s.status === "aktif").length;

  return (
    <AppShell route={route} navigate={navigate} title={t("infoTitle")} subtitle={t("infoSub")}>
      <section className="glass-card p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/assets/sdn-cb-logo.svg" alt="" className="w-14 h-14 shrink-0" />
          <div className="min-w-0">
            <h2 className="t-400 font-extrabold truncate">{school.name}</h2>
            <p className="t-200 text-[var(--text-muted)]">{school.academicYear ? `TA ${school.academicYear} · ` : ""}{classes.length} kelas · {activeStudents} siswa aktif</p>
          </div>
        </div>
        <div className="glass-tile p-3 space-y-1 t-200">
          <span className="font-bold text-[var(--text-muted)] uppercase tracking-wide block">Jam sekolah</span>
          <p>Masuk <strong className="num">{school.entryCutoff}</strong> · Pulang <strong className="num">{school.pulangStart}–{school.pulangEnd}</strong></p>
          <p className="text-[var(--text-muted)]">Senin – Jumat</p>
        </div>
        <div className="glass-tile p-3 space-y-1 t-200">
          <span className="font-bold text-[var(--text-muted)] uppercase tracking-wide block">Kanal resmi</span>
          <p>Telegram: <strong>{telegram.botUsername || school.botUsername || "Belum tertaut"}</strong></p>
          <p className="text-[var(--text-muted)]">{school.address || `Channel WhatsApp ${school.shortName}`}</p>
        </div>
      </section>

      {/* Purpose strip */}
      <section className="glass-card p-4 sm:p-5 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {[
            { n: "1", title: "Kirim surat", body: "Wali murid / wali kelas mengisi izin, sakit, atau cuti — lengkap dengan tanggal, jam, alasan, dan foto bukti (kamera atau album)." },
            { n: "2", title: "Wali kelas periksa", body: "Setujui atau tolak surat. Bukti foto bisa dibuka langsung untuk dicek." },
            { n: "3", title: "Absensi berubah", body: "Setelah disetujui, status absensi siswa pada tanggal tersebut otomatis jadi izin atau sakit." },
          ].map((s) => (
            <div key={s.n} className="glass-tile p-3.5 flex gap-3">
              <span className="w-7 h-7 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] grid place-items-center t-200 font-extrabold shrink-0">{s.n}</span>
              <div className="min-w-0">
                <strong className="t-300 block">{s.title}</strong>
                <p className="t-200 text-[var(--text-muted)]">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex glass-card p-1.5 rounded-full" role="tablist" aria-label="Bagian info">
          {[
            { id: "info", label: "Info & event" },
            { id: "surat", label: `Surat izin & sakit${leaveStats.menunggu ? ` (${leaveStats.menunggu})` : ""}` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`px-4 sm:px-5 py-2.5 rounded-full t-300 font-bold cursor-pointer transition ${
                tab === item.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--text-muted)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tab === "info" ? "Cari info…" : "Cari nama / kelas / jenis surat…"}
          aria-label={tab === "info" ? "Cari info" : "Cari surat"}
          className="glass-input rounded-full px-4 py-2.5 t-300 w-full sm:w-72"
        />
      </div>

      {tab === "info" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="t-400 font-extrabold">Info sekolah</h2>
              <span className="badge badge-muted num">{filteredInfo.length} info</span>
            </div>
            {hydrating ? (
              <SkeletonList rows={3} avatar={false} />
            ) : filteredInfo.length === 0 ? (
              <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">Belum ada info yang cocok.</p>
            ) : (
              <div className="space-y-2.5 stagger">
                {filteredInfo.map((p) => (
                  <article key={p.id} className="glass-tile p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="t-200 font-extrabold uppercase tracking-wide fg-ok">{p.category}</span>
                      <span className="t-200 text-[var(--text-muted)]">
                        {p.date}
                        {p.time ? ` · ${p.time}` : ""}
                      </span>
                    </div>
                    <h3 className="t-400 font-extrabold">{p.title}</h3>
                    <p className="t-300 text-[var(--text-muted)] whitespace-pre-line">{p.body}</p>
                    <div className="flex items-center justify-between gap-2">
                      <div className="t-200 text-[var(--text-muted)]">
                        {p.target} · {p.channel}
                        {p.sent > 0 ? ` · terkirim ke ${p.sent} wali` : ""}
                      </div>
                      {canPost && (
                        <button type="button" onClick={() => deleteInfoPost(p.id)} className="btn btn-ghost btn-sm" aria-label={`Hapus info ${p.title}`}>
                          <Icon name="trash" size={13} />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {canPost ? (
            <form onSubmit={submitInfo} className="lg:col-span-5 glass-card p-5 space-y-3">
              <h2 className="t-400 font-extrabold">Publikasikan info</h2>
              <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Judul" aria-label="Judul info" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              <div className="grid grid-cols-2 gap-2.5">
                <GlassSelect value={form.category} onChange={(v) => setForm({ ...form, category: v })} ariaLabel="Kategori" options={CATEGORIES} />
                <GlassSelect value={form.target} onChange={(v) => setForm({ ...form, target: v })} ariaLabel="Target" options={targets} />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input type="text" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} placeholder="Tanggal (mis. 22 Des 2026)" aria-label="Tanggal" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
                <input type="text" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="Waktu (mis. 07.00–10.00)" aria-label="Waktu" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
              </div>
              <GlassSelect value={form.channel} onChange={(v) => setForm({ ...form, channel: v })} ariaLabel="Kanal" options={CHANNELS} className="w-full" />
              <textarea rows={3} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Isi info" aria-label="Isi info" className="w-full glass-input rounded-2xl p-3 t-300" />
              {error && (
                <p role="alert" className="badge badge-danger">
                  <Icon name="alert" size={12} /> {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary w-full">
                Publikasikan
              </button>
            </form>
          ) : (
            <div className="lg:col-span-5 glass-tile p-5 text-center t-300 text-[var(--text-muted)]">
              Hanya admin sekolah yang dapat mempublikasikan info baru.
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* list */}
          <section className="lg:col-span-7 glass-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="t-400 font-extrabold">Daftar surat</h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter status surat">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => setFilter(f.value)}
                    aria-pressed={filter === f.value}
                    className={`px-3 py-1.5 rounded-full t-200 font-bold cursor-pointer ${
                      filter === f.value ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"
                    }`}
                  >
                    {f.label}
                    {f.value === "menunggu" && leaveStats.menunggu ? ` · ${leaveStats.menunggu}` : ""}
                  </button>
                ))}
              </div>
            </div>
            <p className="t-200 text-[var(--text-muted)]">
              {leaveStats.menunggu} menunggu · {leaveStats.disetujui} disetujui · {leaveStats.ditolak} ditolak
            </p>

            {hydrating ? (
              <SkeletonList rows={3} avatar={false} />
            ) : filteredLeaves.length === 0 ? (
              <p className="glass-tile p-8 text-center t-300 text-[var(--text-muted)]">
                {leaveLetters.length === 0 ? "Belum ada surat izin atau sakit." : "Tidak ada surat dengan filter ini."}
              </p>
            ) : (
              <>
                {/* table on md+ */}
                <div className="hidden md:block overflow-x-auto scroll-thin">
                  <table className="data-table min-w-[720px]">
                    <caption className="sr-only">Daftar surat izin, sakit dan cuti</caption>
                    <thead>
                      <tr>
                        <th scope="col">Siswa</th>
                        <th scope="col">Jenis</th>
                        <th scope="col">Tanggal</th>
                        <th scope="col">Alasan</th>
                        <th scope="col">Bukti</th>
                        <th scope="col">Status</th>
                        <th scope="col" className="text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLeaves.map((lv) => {
                        const stu = students.find((s) => s.id === lv.studentId);
                        const when = lv.startDate ? (lv.endDate && lv.endDate !== lv.startDate ? `${fmtDate(lv.startDate)} – ${fmtDate(lv.endDate)}` : fmtDate(lv.startDate)) : lv.date || "-";
                        return (
                          <tr key={lv.id}>
                            <td>
                              <div className="font-bold">{stu?.name || "Siswa"}</div>
                              <div className="t-200 text-[var(--text-muted)]">Kelas {stu?.classId || lv.classId || "-"}</div>
                            </td>
                            <td>
                              <span className="badge badge-info">{lv.type}</span>
                            </td>
                            <td className="num t-200">
                              {when}
                              {(lv.timeFrom || lv.timeTo) && (
                                <span className="block t-100 text-[var(--text-muted)]">
                                  {lv.timeFrom || "—"}–{lv.timeTo || "—"}
                                </span>
                              )}
                            </td>
                            <td className="t-200 max-w-[200px]">
                              {lv.template && <span className="block font-bold">{lv.template}</span>}
                              <span className="text-[var(--text-muted)]">{lv.reason}</span>
                            </td>
                            <td>
                              {lv.evidence || (lv.attachment?.startsWith("data:") ? lv.attachment : "") ? (
                                <button
                                  type="button"
                                  onClick={() => setViewEvidence(lv.evidence || lv.attachment)}
                                  className="btn btn-ghost btn-sm"
                                  aria-label={`Lihat bukti surat ${stu?.name || ""}`}
                                >
                                  <Icon name="image" size={14} /> Lihat
                                </button>
                              ) : (
                                <span className="t-200 text-[var(--text-muted)]">{lv.attachment || "—"}</span>
                              )}
                            </td>
                            <td>
                              <span className={`badge ${statusTone(lv.status)}`}>{lv.status}</span>
                            </td>
                            <td className="text-right">
                              {lv.status === "menunggu" && canReview ? (
                                <span className="inline-flex gap-1.5">
                                  <button type="button" onClick={() => doApprove(lv)} className="btn btn-primary btn-sm">
                                    Setujui
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejecting(lv);
                                      setRejectNote("");
                                    }}
                                    className="btn btn-ghost btn-sm"
                                  >
                                    Tolak
                                  </button>
                                </span>
                              ) : (
                                <span className="t-200 text-[var(--text-muted)]">{lv.reviewedBy || "—"}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* cards on mobile */}
                <ul className="md:hidden space-y-2.5">
                  {filteredLeaves.map((lv) => {
                    const stu = students.find((s) => s.id === lv.studentId);
                    const when = lv.startDate ? (lv.endDate && lv.endDate !== lv.startDate ? `${fmtDate(lv.startDate)} – ${fmtDate(lv.endDate)}` : fmtDate(lv.startDate)) : lv.date || "-";
                    const evidence = lv.evidence || (lv.attachment?.startsWith("data:") ? lv.attachment : "");
                    return (
                      <li key={lv.id} className="glass-tile p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <strong className="t-300 block truncate">{stu?.name || "Siswa"}</strong>
                            <span className="t-200 text-[var(--text-muted)]">
                              Kelas {stu?.classId || lv.classId || "-"} · {lv.type}
                            </span>
                          </div>
                          <span className={`badge shrink-0 ${statusTone(lv.status)}`}>{lv.status}</span>
                        </div>
                        <p className="t-200 text-[var(--text-muted)]">
                          {when}
                          {(lv.timeFrom || lv.timeTo) && ` · ${lv.timeFrom || "—"}–${lv.timeTo || "—"}`}
                        </p>
                        <p className="t-200 text-[var(--text-muted)]">
                          {lv.template ? `${lv.template} — ` : ""}
                          {lv.reason}
                        </p>
                        {evidence && (
                          <img src={evidence} alt={`Bukti surat ${stu?.name || ""}`} className="w-full max-h-40 object-cover rounded-xl border border-[var(--border-soft)]" />
                        )}
                        {lv.status === "menunggu" && canReview && (
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => doApprove(lv)} className="btn btn-primary btn-sm flex-1 justify-center">
                              Setujui
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejecting(lv);
                                setRejectNote("");
                              }}
                              className="btn btn-ghost btn-sm flex-1 justify-center"
                            >
                              Tolak
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          {/* form */}
          <form onSubmit={submitLeave} className="lg:col-span-5 glass-card p-5 space-y-3" aria-label="Kirim surat izin atau sakit">
            <h2 className="t-400 font-extrabold">Kirim surat</h2>
            <div>
              <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="leave-student">
                Siswa
              </label>
              <GlassSelect
                id="leave-student"
                value={leave.studentId}
                onChange={(v) => setLeave({ ...leave, studentId: v })}
                ariaLabel="Pilih siswa"
                placeholder="Pilih siswa"
                options={students.filter((s) => s.status === "aktif").map((s) => ({ value: s.id, label: `${s.name} · ${s.classId}` }))}
                className="w-full"
              />
            </div>

            <div>
              <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="leave-type">
                Jenis
              </label>
              <GlassSelect
                id="leave-type"
                value={leave.type}
                onChange={(v) => setLeave({ ...leave, type: v })}
                ariaLabel="Jenis surat"
                className="w-full"
                options={LEAVE_TYPES}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="leave-start" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Mulai
                </label>
                <input id="leave-start" type="date" value={leave.startDate} onChange={(e) => setLeave({ ...leave, startDate: e.target.value, endDate: leave.endDate && leave.endDate < e.target.value ? e.target.value : leave.endDate })} className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300 num" />
              </div>
              <div>
                <label htmlFor="leave-end" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Selesai
                </label>
                <input id="leave-end" type="date" value={leave.endDate} min={leave.startDate || undefined} onChange={(e) => setLeave({ ...leave, endDate: e.target.value })} className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300 num" />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Hari ini", from: today, to: today },
                { label: "Besok", from: addDays(today, 1), to: addDays(today, 1) },
                { label: "3 hari", from: today, to: addDays(today, 2) },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setLeave({ ...leave, startDate: s.from, endDate: s.to })}
                  className="px-3 py-1.5 rounded-full t-200 font-bold glass-tile text-[var(--text-muted)] cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="leave-from" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Jam keluar (opsional)
                </label>
                <input id="leave-from" type="time" value={leave.timeFrom} onChange={(e) => setLeave({ ...leave, timeFrom: e.target.value })} className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300 num" />
              </div>
              <div>
                <label htmlFor="leave-to" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Jam kembali (opsional)
                </label>
                <input id="leave-to" type="time" value={leave.timeTo} onChange={(e) => setLeave({ ...leave, timeTo: e.target.value })} className="w-full glass-input rounded-2xl px-3.5 py-2.5 t-300 num" />
              </div>
            </div>

            <div>
              <span className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Template alasan</span>
              <div className="flex flex-wrap gap-1.5">
                {REASON_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    aria-pressed={leave.template === tpl.label}
                    className={`px-3 py-1.5 rounded-full t-200 font-bold cursor-pointer ${
                      leave.template === tpl.label ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"
                    }`}
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="leave-reason" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Alasan
              </label>
              <textarea
                id="leave-reason"
                rows={3}
                required
                value={leave.reason}
                onChange={(e) => setLeave({ ...leave, reason: e.target.value })}
                placeholder="Tulis alasan izin / sakit / cuti…"
                className="w-full glass-input rounded-2xl p-3 t-300"
              />
            </div>

            <div>
              <span className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Foto bukti (opsional)</span>
              {leave.evidence ? (
                <div className="glass-tile p-2.5 flex items-center gap-3">
                  <img src={leave.evidence} alt="Pratinjau bukti" className="w-16 h-16 rounded-xl object-cover border border-[var(--border-soft)]" />
                  <div className="min-w-0 flex-1">
                    <strong className="t-200 block truncate">{leave.evidenceName || "foto-bukti.jpg"}</strong>
                    <span className="t-100 text-[var(--text-muted)]">Foto terkompresi otomatis</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLeave({ ...leave, evidence: "", evidenceName: "" })}
                    className="btn btn-ghost btn-sm"
                    aria-label="Hapus foto bukti"
                  >
                    <Icon name="close" size={13} />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => camRef.current?.click()} className="btn btn-ghost btn-sm justify-center min-h-[44px]">
                    <Icon name="image" size={14} /> Kamera
                  </button>
                  <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-ghost btn-sm justify-center min-h-[44px]">
                    <Icon name="image" size={14} /> Album / file
                  </button>
                </div>
              )}
              <input ref={camRef} type="file" accept="image/*" capture="environment" onChange={pickEvidence} className="sr-only" aria-label="Ambil foto bukti dengan kamera" />
              <input ref={fileRef} type="file" accept="image/*" onChange={pickEvidence} className="sr-only" aria-label="Pilih foto bukti dari album atau file" />
            </div>

            {leaveError && (
              <p role="alert" className="badge badge-danger">
                <Icon name="alert" size={12} /> {leaveError}
              </p>
            )}
            <button type="submit" className="btn btn-primary w-full">
              Kirim surat
            </button>
            <p className="t-200 text-[var(--text-muted)]">
              Setelah disetujui wali kelas, status absensi siswa pada tanggal tersebut otomatis berubah menjadi izin atau
              sakit.
            </p>
          </form>
        </div>
      )}

      {viewEvidence && (
        <Dialog open onClose={() => setViewEvidence(null)} title="Bukti surat">
          <img src={viewEvidence} alt="Bukti surat" className="w-full max-h-[60vh] object-contain rounded-xl" />
        </Dialog>
      )}

      {rejecting && (
        <Dialog open onClose={() => setRejecting(null)} title="Tolak surat">
          <div className="space-y-3">
            <p className="t-300 text-[var(--text-muted)]">
              Tulis alasan penolakan (opsional) supaya wali murid tahu apa yang perlu diperbaiki.
            </p>
            <textarea
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Mis. bukti tidak jelas / tanggal tidak sesuai"
              aria-label="Alasan penolakan"
              className="w-full glass-input rounded-2xl p-3 t-300"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={submitReject} className="btn btn-danger btn-sm">
                Tolak surat
              </button>
              <button type="button" onClick={() => setRejecting(null)} className="btn btn-ghost btn-sm">
                Batal
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </AppShell>
  );
}
