import React, { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { StudentPortrait } from "../components/StudentPortrait";
import CameraQrScanner from "../components/CameraQrScanner";
import { SkeletonList } from "../components/Skeleton";
import Icon from "../components/Icon";
import { isoDate, minutesOfDay, useEdura, wibNow } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const KINDS = [
  { value: "pulang", label: "Pulang sekolah", hint: "Catat siswa pulang (per kelas / semua)." },
  { value: "kehadiran", label: "Kehadiran aktiviti", hint: "Koko, solat, kelas tambahan, perjumpaan." },
  { value: "event", label: "Event sekolah (berkuota)", hint: "Scan masuk dicek kuota; penuh ditolak." },
  { value: "merit", label: "Merit / badge apresiasi", hint: "Scan → kad apresiasi + merit + badge." },
];
const MERIT_REASONS = [
  "Aktif membantu teman dan tertib di kelas",
  "Berani bertanya dan menjawab di kelas",
  "Menjaga kebersihan kelas tanpa diminta",
  "Hadir tepat waktu sepanjang minggu",
  "Juara lomba sekolah",
];

function toMinutes(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2})[.:](\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function slotState(slot, nowMins) {
  const start = toMinutes(slot.startTime);
  const end = toMinutes(slot.endTime);
  if (start === null || end === null) return "belum";
  if (nowMins < start) return "belum";
  if (nowMins >= start && nowMins < end) return "sekarang";
  return "selesai";
}

function kindBadge(kind) {
  if (kind === "pulang") return "badge-info";
  if (kind === "event") return "badge-accent";
  if (kind === "merit") return "badge-ok";
  return "badge-muted";
}

function kindLabel(kind) {
  return KINDS.find((k) => k.value === kind)?.label || kind;
}

export default function AktivitiPage({ navigate }) {
  const {
    activities,
    activitySlots,
    activitySignups,
    merits,
    students,
    classes,
    createActivity,
    updateActivity,
    deleteActivity,
    addActivitySlot,
    deleteActivitySlot,
    scanActivity,
    finishActivity,
    hydrating,
    lang,
    toast,
    user,
  } = useEdura();
  const t = useT(lang);
  const canManage = ["owner", "edura_admin", "admin", "wali"].includes(user.role);
  const canScan = ["owner", "edura_admin", "admin", "wali", "scan"].includes(user.role);

  const [openId, setOpenId] = useState(activities[0]?.id || "");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ kind: "kehadiran", title: "", date: isoDate(), startTime: "14.00", endTime: "15.30", place: "", quota: 0, classScope: "ALL", pic: "", autoNotify: true });
  const [slotForm, setSlotForm] = useState({ startTime: "", endTime: "", title: "", pic: "", place: "" });
  const [scanCode, setScanCode] = useState("");
  const [meritReason, setMeritReason] = useState(MERIT_REASONS[0]);
  const [lastCard, setLastCard] = useState(null);
  const [camOpen, setCamOpen] = useState(false);
  const [now, setNow] = useState(() => minutesOfDay());

  const active = activities.find((a) => a.id === openId) || activities[0];

  useEffect(() => {
    if (active && active.id !== openId) setOpenId(active.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activities.length]);

  useEffect(() => {
    const timer = setInterval(() => setNow(minutesOfDay()), 30000);
    return () => clearInterval(timer);
  }, []);

  const slots = useMemo(
    () => activitySlots.filter((s) => s.activityId === active?.id).sort((a, b) => (toMinutes(a.startTime) ?? 0) - (toMinutes(b.startTime) ?? 0) || a.sort - b.sort),
    [activitySlots, active?.id]
  );

  const signups = useMemo(() => activitySignups.filter((s) => s.activityId === active?.id), [activitySignups, active?.id]);
  const filled = signups.length;
  const quota = active?.quota || 0;
  const currentSlot = slots.find((s) => slotState(s, now) === "sekarang");
  const nextSlot = slots.find((s) => slotState(s, now) === "belum");

  const leaderboard = useMemo(() => {
    const map = new Map();
    for (const m of merits) {
      map.set(m.studentId, (map.get(m.studentId) || 0) + (Number(m.points) || 0));
    }
    return Array.from(map.entries())
      .map(([studentId, points]) => ({ student: students.find((s) => s.id === studentId), points }))
      .filter((x) => x.student)
      .sort((a, b) => b.points - a.points);
  }, [merits, students]);

  const submitCreate = (e) => {
    e.preventDefault();
    if (form.title.trim().length < 3) return toast("Nama aktiviti minimal 3 karakter.", "warn");
    const created = createActivity(form);
    setOpenId(created.id);
    setShowCreate(false);
    setForm({ ...form, title: "", place: "" });
  };

  const submitSlot = (e) => {
    e.preventDefault();
    if (!active) return;
    if (slotForm.title.trim().length < 2) return toast("Nama slot tentatif wajib diisi.", "warn");
    addActivitySlot(active.id, { ...slotForm, sort: slots.length + 1 });
    setSlotForm({ startTime: "", endTime: "", title: "", pic: "", place: "" });
  };

  const doScan = (e) => {
    e.preventDefault();
    if (!active) return;
    const res = scanActivity(active.id, scanCode.trim(), { reason: meritReason });
    if (res.ok) {
      setScanCode("");
      setLastCard({
        student: res.student,
        activity: res.activity,
        signup: res.signup,
        filled: res.filled,
        quota: res.quota,
      });
    }
  };

  const handleCameraCode = (code) => {
    if (!active || !code) return;
    const res = scanActivity(active.id, String(code).trim(), { reason: meritReason });
    if (res.ok) {
      setLastCard({
        student: res.student,
        activity: res.activity,
        signup: res.signup,
        filled: res.filled,
        quota: res.quota,
      });
    }
  };

  const runFinish = () => {
    if (!active) return;
    finishActivity(active.id);
  };

  return (
    <AppShell route="/aktiviti" navigate={navigate} title="Aktiviti Sekolah" subtitle="Pulang, kehadiran, event berkuota, merit & badge — dengan tentatif hidup dan notifikasi automatik.">
      <section className="flex flex-wrap items-start justify-between gap-3">
        <p className="t-300 text-[var(--text-muted)] max-w-[68ch]">
          Semua kegiatan harian sekolah ada di sini: <strong className="text-[var(--text-main)]">pulang</strong>,{" "}
          <strong className="text-[var(--text-main)]">kehadiran aktiviti</strong>,{" "}
          <strong className="text-[var(--text-main)]">event berkuota</strong>, dan{" "}
          <strong className="text-[var(--text-main)]">merit / badge apresiasi</strong>. Scan QR murid untuk mencatat
          kehadiran, cek baki kuota, dan bila program selesai wali murid otomatis mendapat notifikasi.
        </p>
        {canManage && (
          <button type="button" onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate} className="btn btn-primary btn-sm">
            <Icon name={showCreate ? "close" : "plus"} size={14} /> {showCreate ? "Tutup" : "Aktiviti baru"}
          </button>
        )}
      </section>

      {canManage && showCreate && (
        <form onSubmit={submitCreate} className="glass-card p-4 sm:p-5 space-y-3" aria-label="Buat aktiviti baru">
          <h2 className="t-400 font-extrabold">Buat aktiviti baru</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="act-kind">
                Jenis aktiviti
              </label>
              <GlassSelect id="act-kind" value={form.kind} onChange={(v) => setForm({ ...form, kind: v })} ariaLabel="Jenis aktiviti" className="w-full" options={KINDS.map((k) => ({ value: k.value, label: k.label }))} />
              <p className="t-200 text-[var(--text-muted)] mt-1.5">{KINDS.find((k) => k.value === form.kind)?.hint}</p>
            </div>
            <div>
              <label htmlFor="act-title" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Nama aktiviti
              </label>
              <input id="act-title" type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Mis. Kehadiran Solat Dzuhur" className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300" />
            </div>
            <div>
              <label htmlFor="act-date" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Tarikh
              </label>
              <input id="act-date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300 num" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="act-start" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Mula
                </label>
                <input id="act-start" type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300 num" />
              </div>
              <div>
                <label htmlFor="act-end" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Tamat
                </label>
                <input id="act-end" type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300 num" />
              </div>
            </div>
            <div>
              <label htmlFor="act-place" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                Tempat
              </label>
              <input id="act-place" type="text" value={form.place} onChange={(e) => setForm({ ...form, place: e.target.value })} placeholder="Aula sekolah" className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="act-quota" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">
                  Kuota (0 = tanpa had)
                </label>
                <input id="act-quota" type="number" min="0" value={form.quota} onChange={(e) => setForm({ ...form, quota: Number(e.target.value) })} className="w-full glass-input rounded-xl px-3.5 py-2.5 t-300 num" />
              </div>
              <div>
                <label className="t-200 font-bold text-[var(--text-muted)] block mb-1.5" htmlFor="act-scope">
                  Kelas
                </label>
                <GlassSelect id="act-scope" value={form.classScope} onChange={(v) => setForm({ ...form, classScope: v })} ariaLabel="Kelas aktiviti" className="w-full" options={[{ value: "ALL", label: "Semua kelas" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]} />
              </div>
            </div>
          </div>
          <label className="glass-tile px-3 py-3 rounded-xl t-200 font-bold flex items-center gap-2 cursor-pointer w-fit">
            <input type="checkbox" checked={form.autoNotify} onChange={(e) => setForm({ ...form, autoNotify: e.target.checked })} className="w-4 h-4 accent-[var(--accent)]" />
            Auto-notifikasi wali murid saat program selesai
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary btn-sm">
              <Icon name="plus" size={14} /> Simpan aktiviti
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="btn btn-ghost btn-sm">
              Batal
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-5 glass-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Senarai aktiviti</h2>
            <span className="badge badge-muted num">{activities.length}</span>
          </div>
          {hydrating ? (
            <SkeletonList rows={4} avatar={false} />
          ) : activities.length === 0 ? (
            <p className="glass-tile p-6 text-center t-300 text-[var(--text-muted)]">Belum ada aktiviti.</p>
          ) : (
            <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1 scroll-thin" tabIndex={0} role="region" aria-label="Senarai aktiviti">
              {activities.map((a) => {
                const count = activitySignups.filter((x) => x.activityId === a.id).length;
                const isActive = active?.id === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setOpenId(a.id)}
                    aria-pressed={isActive}
                    className={`w-full p-3.5 rounded-2xl flex items-start justify-between gap-3 text-left cursor-pointer min-h-[64px] ${
                      isActive ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="t-300 font-extrabold block truncate">{a.title}</span>
                      <span className={`t-200 block truncate ${isActive ? "opacity-75" : "text-[var(--text-muted)]"}`}>
                        {a.date} · {a.startTime || "-"}{a.endTime ? `–${a.endTime}` : ""} · {count}
                        {a.quota ? `/${a.quota}` : ""} hadir
                      </span>
                    </span>
                    <span className={`badge shrink-0 ${isActive ? "badge-accent" : kindBadge(a.kind)}`}>{a.status === "selesai" ? "selesai" : a.kind}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 space-y-4">
          {active && (
            <div className="glass-card p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className={`badge ${kindBadge(active.kind)}`}>{kindLabel(active.kind)}</span>
                  <h2 className="t-500 font-extrabold mt-1.5">{active.title}</h2>
                  <p className="t-300 text-[var(--text-muted)]">
                    {active.date} · {active.startTime || "-"}{active.endTime ? `–${active.endTime}` : ""}
                    {active.place ? ` · ${active.place}` : ""}
                    {active.pic ? ` · PIC ${active.pic}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {active.status !== "selesai" && canManage && (
                    <button type="button" onClick={runFinish} className="btn btn-primary btn-sm">
                      <Icon name="check" size={13} /> Selesai &amp; notifikasi
                    </button>
                  )}
                  {canManage && (
                    <button type="button" onClick={() => deleteActivity(active.id)} className="btn btn-ghost btn-sm" aria-label={`Hapus aktiviti ${active.title}`}>
                      <Icon name="trash" size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* quota + live state */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="glass-tile p-3">
                  <span className="t-200 text-[var(--text-muted)] block">Kuota terisi</span>
                  <strong className="t-500 num block">{active.quota > 0 ? `${filled}/${active.quota}` : filled}</strong>
                </div>
                <div className="glass-tile p-3">
                  <span className="t-200 text-[var(--text-muted)] block">Status</span>
                  <strong className="t-400 block capitalize">{active.status}</strong>
                </div>
                <div className="glass-tile p-3 col-span-2">
                  <span className="t-200 text-[var(--text-muted)] block">Slot sekarang (WIB {String(Math.floor(now / 60)).padStart(2, "0")}.{String(now % 60).padStart(2, "0")})</span>
                  <strong className="t-300 block truncate">{currentSlot ? `${currentSlot.title} · ${currentSlot.startTime}–${currentSlot.endTime}` : nextSlot ? `Belum mulai — berikutnya ${nextSlot.title} (${nextSlot.startTime})` : slots.length ? "Semua slot selesai" : "Belum ada tentatif"}</strong>
                </div>
              </div>

              {active.quota > 0 && (
                <div className="space-y-1.5">
                  <div className="h-2.5 rounded-full bg-[var(--surface-2)] overflow-hidden" aria-hidden="true">
                    <span className="block h-full rounded-full bg-[var(--accent)]" style={{ width: `${Math.min(100, (filled / active.quota) * 100)}%` }} />
                  </div>
                  <p className="t-200 text-[var(--text-muted)]">
                    {filled >= active.quota ? "Kuota penuh — scan berikutnya ditolak." : `Sisa ${active.quota - filled} tempat.`}
                  </p>
                </div>
              )}

              {/* scan box */}
              {active.status !== "selesai" && canScan && (
                <form onSubmit={doScan} className="glass-tile p-3.5 space-y-2.5">
                  <span className="t-300 font-extrabold block">Scan QR murid</span>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
                    <input
                      type="text"
                      value={scanCode}
                      onChange={(e) => setScanCode(e.target.value)}
                      placeholder="Tempel / ketik kode QR murid (EDURA-…)"
                      aria-label="Kode QR murid"
                      className="glass-input rounded-xl px-3.5 py-2.5 t-300 mono"
                    />
                    <button type="submit" className="btn btn-primary btn-sm shrink-0">
                      <Icon name="scan" size={13} /> Catat hadir
                    </button>
                    <button
                      type="button"
                      onClick={() => setCamOpen((v) => !v)}
                      aria-expanded={camOpen}
                      className="btn btn-ghost btn-sm shrink-0"
                    >
                      <Icon name="image" size={13} /> {camOpen ? "Tutup kamera" : "Kamera"}
                    </button>
                  </div>
                  {camOpen && (
                    <div className="pt-1">
                      <CameraQrScanner onCode={handleCameraCode} />
                    </div>
                  )}
                  {active.kind === "merit" && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="t-200 font-bold text-[var(--text-muted)]">Sebab apresiasi:</span>
                      {MERIT_REASONS.map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setMeritReason(r)}
                          aria-pressed={meritReason === r}
                          className={`px-2.5 py-1 rounded-full t-200 font-bold cursor-pointer ${meritReason === r ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"}`}
                        >
                          {r.length > 26 ? `${r.slice(0, 26)}…` : r}
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="t-200 text-[var(--text-muted)]">
                    {active.kind === "merit"
                      ? "Setelah scan, kad apresiasi (foto murid + sebab + merit) muncul di sini dan di panel pengumuman."
                      : active.kind === "event"
                      ? `Kuota dicek automatik: ${filled}/${active.quota || "∞"}. Penuh → scan ditolak.`
                      : "Kehadiran dicatat untuk aktiviti ini, terpisah dari absensi harian."}
                  </p>
                </form>
              )}

              {lastCard && (
                <div className="glass-tile p-4 space-y-3 anim-pop-in" role="status" aria-label="Kad apresiasi murid">
                  <div className="flex items-center gap-3">
                    <StudentPortrait
                      index={students.findIndex((s) => s.id === lastCard.student.id)}
                      name={lastCard.student.name}
                      photoUrl={lastCard.student.photoUrl}
                      className="w-16 h-16 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="badge badge-ok">{lastCard.activity.kind === "merit" ? "Kad apresiasi" : "Tercatat"}</span>
                      <strong className="t-400 block truncate">{lastCard.student.name}</strong>
                      <span className="t-200 text-[var(--text-muted)]">
                        Kelas {lastCard.student.classId} · {lastCard.signup.scannedAt} WIB
                      </span>
                    </div>
                  </div>
                  {lastCard.signup.merit > 0 && (
                    <p className="t-300 font-bold fg-ok">
                      +{lastCard.signup.merit} merit{lastCard.signup.badge ? ` · Badge: ${lastCard.signup.badge}` : ""} —{" "}
                      {lastCard.signup.reason || "Apresiasi sekolah"}
                    </p>
                  )}
                  {lastCard.quota > 0 && (
                    <p className="t-200 text-[var(--text-muted)] num">
                      Kuota terisi {lastCard.filled}/{lastCard.quota}
                    </p>
                  )}
                  <button type="button" onClick={() => setLastCard(null)} className="btn btn-ghost btn-sm">
                    Tutup kad
                  </button>
                </div>
              )}
            </div>
          )}

          {/* tentatif */}
          <div className="glass-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="t-400 font-extrabold">Tentatif program</h2>
              <span className="badge badge-muted num">{slots.length} slot</span>
            </div>
            {slots.length === 0 ? (
              <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada tentatif untuk aktiviti ini.</p>
            ) : (
              <>
                <div className="hidden sm:block overflow-x-auto scroll-thin">
                  <table className="data-table min-w-[560px]">
                    <caption className="sr-only">Tentatif program {active?.title || ""}</caption>
                    <thead>
                      <tr>
                        <th scope="col">Masa</th>
                        <th scope="col">Aktiviti</th>
                        <th scope="col">PIC</th>
                        <th scope="col">Tempat</th>
                        <th scope="col">Status</th>
                        {canManage && <th scope="col" className="text-right">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {slots.map((s) => {
                        const st = slotState(s, now);
                        const tone = st === "sekarang" ? "badge-ok" : st === "selesai" ? "badge-muted" : "badge-warn";
                        return (
                          <tr key={s.id} className={st === "sekarang" ? "bg-[var(--surface-2)]" : ""}>
                            <td className="num font-bold whitespace-nowrap">
                              {s.startTime}–{s.endTime}
                            </td>
                            <td className="font-semibold">{s.title}</td>
                            <td className="t-200">{s.pic || "—"}</td>
                            <td className="t-200">{s.place || "—"}</td>
                            <td>
                              <span className={`badge ${tone}`}>{st}</span>
                            </td>
                            {canManage && (
                              <td className="text-right">
                                <button type="button" onClick={() => deleteActivitySlot(s.id)} className="btn btn-ghost btn-sm" aria-label={`Hapus slot ${s.title}`}>
                                  <Icon name="trash" size={13} />
                                </button>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <ul className="sm:hidden space-y-2">
                  {slots.map((s) => {
                    const st = slotState(s, now);
                    const tone = st === "sekarang" ? "badge-ok" : st === "selesai" ? "badge-muted" : "badge-warn";
                    return (
                      <li key={s.id} className="glass-tile p-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <strong className="t-300 block">{s.title}</strong>
                          <span className="t-200 text-[var(--text-muted)] block num">
                            {s.startTime}–{s.endTime}
                            {s.pic ? ` · ${s.pic}` : ""}
                          </span>
                        </div>
                        <span className={`badge shrink-0 ${tone}`}>{st}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}

            {canManage && active && (
              <form onSubmit={submitSlot} className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                <div className="col-span-1 sm:col-span-2">
                  <label htmlFor="slot-start" className="t-200 font-bold text-[var(--text-muted)] block mb-1">
                    Mula
                  </label>
                  <input id="slot-start" type="time" value={slotForm.startTime} onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })} className="w-full glass-input rounded-xl px-2.5 py-2 t-200 num" />
                </div>
                <div className="col-span-1 sm:col-span-2">
                  <label htmlFor="slot-end" className="t-200 font-bold text-[var(--text-muted)] block mb-1">
                    Tamat
                  </label>
                  <input id="slot-end" type="time" value={slotForm.endTime} onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })} className="w-full glass-input rounded-xl px-2.5 py-2 t-200 num" />
                </div>
                <div className="col-span-2 sm:col-span-4">
                  <label htmlFor="slot-title" className="t-200 font-bold text-[var(--text-muted)] block mb-1">
                    Slot tentatif
                  </label>
                  <input id="slot-title" type="text" value={slotForm.title} onChange={(e) => setSlotForm({ ...slotForm, title: e.target.value })} placeholder="Mis. Babak final" className="w-full glass-input rounded-xl px-2.5 py-2 t-200" />
                </div>
                <div className="col-span-2 sm:col-span-3">
                  <label htmlFor="slot-pic" className="t-200 font-bold text-[var(--text-muted)] block mb-1">
                    PIC
                  </label>
                  <input id="slot-pic" type="text" value={slotForm.pic} onChange={(e) => setSlotForm({ ...slotForm, pic: e.target.value })} placeholder="Nama guru" className="w-full glass-input rounded-xl px-2.5 py-2 t-200" />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <button type="submit" className="btn btn-primary btn-sm w-full justify-center" aria-label="Tambah slot tentatif">
                    <Icon name="plus" size={14} />
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* signups + leaderboard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-card p-4 sm:p-5 space-y-3">
              <h2 className="t-400 font-extrabold">Senarai hadir ({signups.length})</h2>
              {signups.length === 0 ? (
                <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada peserta tercatat.</p>
              ) : (
                <ul className="space-y-2 max-h-[320px] overflow-y-auto pr-1 scroll-thin" tabIndex={0} role="region" aria-label="Senarai hadir aktiviti">
                  {signups.map((su) => {
                    const stu = students.find((s) => s.id === su.studentId);
                    if (!stu) return null;
                    return (
                      <li key={su.id} className="glass-tile p-2.5 flex items-center gap-2.5">
                        <StudentPortrait index={students.findIndex((s) => s.id === stu.id)} name={stu.name} photoUrl={stu.photoUrl} className="w-9 h-9 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <strong className="t-300 block truncate">{stu.name}</strong>
                          <span className="t-200 text-[var(--text-muted)]">
                            Kelas {stu.classId} · {su.scannedAt || "-"}
                            {su.merit ? ` · +${su.merit} merit` : ""}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="glass-card p-4 sm:p-5 space-y-3">
              <h2 className="t-400 font-extrabold">Papan merit murid</h2>
              {leaderboard.length === 0 ? (
                <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Belum ada merit direkod.</p>
              ) : (
                <ol className="space-y-2 list-none p-0 m-0" aria-label="Papan merit murid">
                  {leaderboard.slice(0, 8).map((row, i) => (
                    <li key={row.student.id} className="glass-tile p-2.5 flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] grid place-items-center t-200 font-extrabold shrink-0">{i + 1}</span>
                      <StudentPortrait index={students.findIndex((s) => s.id === row.student.id)} name={row.student.name} photoUrl={row.student.photoUrl} className="w-9 h-9 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <strong className="t-300 block truncate">{row.student.name}</strong>
                        <span className="t-200 text-[var(--text-muted)]">Kelas {row.student.classId}</span>
                      </div>
                      <span className="badge badge-ok num shrink-0">{row.points} merit</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
