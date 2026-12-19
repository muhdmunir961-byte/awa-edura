import React, { useEffect, useMemo, useRef, useState } from "react";
import AppShell from "../components/AppShell";
import { RichText } from "../components/RichText";
import Icon from "../components/Icon";
import { compressImageFile } from "../lib/image";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { buildProcessSteps, extractFirstUrl, formatDuration, hostOf, qnaChoices, tasksForStudent } from "../lib/canvasProcess";

const STUDY_MODES = [
  {
    id: "socratic",
    label: "Bimbing aku",
    short: "Ditanya balik, satu langkah demi satu langkah.",
    instruction: "JANGAN langsung memberi jawaban akhir. Bimbing dengan pertanyaan pancingan, satu langkah per paragraf, mulai dari apa yang sudah diketahui siswa.",
  },
  {
    id: "direct",
    label: "Jawab langsung",
    short: "Penjelasan lengkap dengan langkah pengerjaan.",
    instruction: "Berikan penjelasan langsung dan lengkap langkah demi langkah, dengan contoh angka yang jelas. Tulis pecahan sebagai 1/2 (bukan LaTeX).",
  },
  {
    id: "practice",
    label: "Latihan soal",
    short: "Beberapa soal bertingkat dari topikmu.",
    instruction: "Buat 5 soal latihan bertingkat (mudah → sulit) dari topik yang disebut siswa, lalu tampilkan kunci singkat di bawah setelah dipisah garis.",
  },
];

const PEN_COLORS = ["#E2F0D6", "#93C5FD", "#FDE68A", "#FBCFE8", "#C4B5FD"];

const WELCOME = {
  id: "g-0",
  sender: "ai",
  text: "Halo! Aku **Edura Tutor**. Tulis soalanmu atau foto PR-mu. Aku bimbing langkah demi langkah — proses berfikir dan carianku muncul di panel **Proses AI** sebelah.",
};

export default function EduraCanvasPage({ navigate }) {
  const { lang, askEduraAi, aiAgents, toast, user, tasks } = useEdura();
  const t = useT(lang);
  const canvasRef = useRef(null);
  const scrollerRef = useRef(null);
  const [studyMode, setStudyMode] = useState("socratic");
  const [drawing, setDrawing] = useState(false);
  const [showSketch, setShowSketch] = useState(false);
  const [hasSketch, setHasSketch] = useState(false);
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [question, setQuestion] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [fileInfo, setFileInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState([WELCOME]);
  const [process, setProcess] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [taskId, setTaskId] = useState("");

  const tutorAgent = aiAgents.find((a) => a.id === "edura-tutor") || aiAgents[0];
  const isStudent = user?.role === "wali_murid";

  const classTasks = useMemo(() => tasksForStudent(tasks, user?.classId || ""), [tasks, user?.classId]);
  const selectedTask = classTasks.find((tk) => tk.id === taskId) || null;

  useEffect(() => {
    if (showSketch) paintBackground();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showSketch]);

  useEffect(() => {
    const node = scrollerRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [tutorMessages.length, loading]);

  // Live ticking counter while the process runs.
  useEffect(() => {
    if (!loading) return undefined;
    const startedAt = Date.now();
    setElapsed(0);
    const id = setInterval(() => setElapsed(Date.now() - startedAt), 100);
    return () => clearInterval(id);
  }, [loading]);

  function paintBackground() {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--surface-3").trim() || "#111";
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = bg;
    ctx.globalAlpha = 1;
    ctx.fillRect(0, 0, cvs.width, cvs.height);
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1;
    for (let y = 48; y < cvs.height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(cvs.width, y);
      ctx.stroke();
    }
    ctx.restore();
    setHasSketch(false);
  }

  const getPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) / rect.width) * canvasRef.current.width,
      y: ((clientY - rect.top) / rect.height) * canvasRef.current.height,
    };
  };

  const startDraw = (e) => {
    setDrawing(true);
    const ctx = canvasRef.current.getContext("2d");
    const p = getPos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const moveDraw = (e) => {
    if (!drawing) return;
    if (e.cancelable) e.preventDefault();
    const ctx = canvasRef.current.getContext("2d");
    const p = getPos(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    if (!hasSketch) setHasSketch(true);
  };

  const endDraw = () => setDrawing(false);

  // Send any file: images become a photo attachment, text files (txt/md/csv)
  // are read and sent as material, other documents are sent by name.
  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const maxBytes = 8 * 1024 * 1024;
    if (f.size > maxBytes) {
      toast("File terlalu besar (maks 8 MB).", "warn");
      return;
    }
    const isImage = /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|heic)$/i.test(f.name);
    if (isImage) {
      try {
        const out = await compressImageFile(f, { maxSize: 960, quality: 0.74 });
        setPhotoUrl(out.dataUrl);
        setFileInfo({ name: f.name, kind: "image", size: f.size });
      } catch (err) {
        toast(err.message || "Foto tidak bisa diproses.", "warn");
      }
      return;
    }
    const isText = /^text\//.test(f.type) || /\.(txt|md|csv|json|log)$/i.test(f.name);
    if (isText) {
      try {
        const raw = await f.text();
        setFileInfo({ name: f.name, kind: "text", size: f.size, text: raw.slice(0, 6000) });
        setPhotoUrl("");
      } catch {
        toast("File teks tidak bisa dibaca.", "warn");
      }
      return;
    }
    // PDF / doc / slides: send the name so Edura knows what was attached.
    setFileInfo({ name: f.name, kind: "doc", size: f.size });
    setPhotoUrl("");
  };

  const sketchSnapshot = () => {
    if (!hasSketch || !showSketch || !canvasRef.current) return "";
    try {
      return canvasRef.current.toDataURL("image/webp", 0.72);
    } catch {
      return "";
    }
  };

  const askTutor = async (customText) => {
    const text = (customText || question).trim();
    if (loading) return;
    const sketchUrl = sketchSnapshot();
    if (!text && !photoUrl && !sketchUrl && !fileInfo) {
      toast("Tulis soalan atau lampirkan file dulu.", "warn");
      return;
    }
    const modeDef = STUDY_MODES.find((m) => m.id === studyMode) || STUDY_MODES[0];
    const taskCtx = selectedTask;
    const linkUrl = extractFirstUrl(text);
    const historyForAi = tutorMessages;
    const startedAt = Date.now();

    setTutorMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text, photoUrl, sketchUrl, taskTitle: taskCtx?.title || "", fileName: fileInfo?.name || "" },
    ]);
    setLoading(true);
    setProcess({
      id: `p-${Date.now()}`,
      question: text || "Soalan dari gambar",
      mode: modeDef.label,
      status: "thinking",
      startedAt,
      steps: buildProcessSteps({ hasPhoto: Boolean(photoUrl || sketchUrl), hasTask: Boolean(taskCtx), sources: linkUrl ? [{ url: linkUrl }] : [] }),
      sources: linkUrl ? [{ url: linkUrl }] : [],
      photoUrl,
      sketchUrl,
      taskTitle: taskCtx?.title || "",
      fileName: fileInfo?.name || "",
    });

    const streamId = `a-${Date.now()}`;
    let started = false;
    const res = await askEduraAi({
      prompt:
        `[Mode: ${modeDef.label}] ${modeDef.instruction}\n\n` +
        (taskCtx
          ? `Tugas dari wali kelas — ${taskCtx.subject || "Tugas"}: "${taskCtx.title}"${taskCtx.dueDate ? ` (batas ${taskCtx.dueDate})` : ""}.\nBimbing siswa mengerjakan tugas ini.\n\n`
          : "") +
        (fileInfo?.kind === "text"
          ? `Fail yang dilampirkan siswa (${fileInfo.name}):\n"""\n${fileInfo.text}\n"""\n\n`
          : fileInfo?.kind === "doc"
          ? `Siswa melampirkan fail "${fileInfo.name}" (${Math.max(1, Math.round((fileInfo.size || 0) / 1024))} KB). Minta siswa menyalin bahagian penting jika perlu.\n\n`
          : "") +
        `Pertanyaan siswa: ${text || "(lihat gambar)"}${sketchUrl ? "\nGambar kedua adalah coretan kanvas siswa." : ""}`,
      mode: "canvas",
      photoUrl,
      sketchUrl,
      url: linkUrl || undefined,
      agentId: tutorAgent?.id,
      pageContext: "/edura-canvas",
      pastMessages: historyForAi,
      onDelta: (delta) => {
        if (!started) {
          started = true;
          setTutorMessages((prev) => [...prev, { id: streamId, sender: "ai", text: delta, streaming: true }]);
        } else {
          setTutorMessages((prev) => prev.map((m) => (m.id === streamId ? { ...m, text: m.text + delta } : m)));
        }
      },
    });
    const finalText = res.text || "";
    if (started) {
      setTutorMessages((prev) =>
        prev.map((m) =>
          m.id === streamId ? { ...m, text: finalText || m.text, streaming: false, error: res.error, latencyMs: res.latencyMs } : m
        )
      );
    } else {
      setTutorMessages((prev) => [
        ...prev,
        { id: streamId, sender: "ai", text: finalText, error: res.error, latencyMs: res.latencyMs },
      ]);
    }
    const sources = (res.sources || []).map((s) => (typeof s === "string" ? { url: s } : s)).filter((s) => s && s.url);
    const durationMs = res.latencyMs || Date.now() - startedAt;
    setProcess({
      id: `p-${startedAt}`,
      question: text || "Soalan dari gambar",
      mode: modeDef.label,
      status: res.error ? "error" : "done",
      durationMs,
      steps: buildProcessSteps({ hasPhoto: Boolean(photoUrl || sketchUrl), hasTask: Boolean(taskCtx), sources }),
      sources,
      photoUrl,
      sketchUrl,
      taskTitle: taskCtx?.title || "",
      fileName: fileInfo?.name || "",
    });
    setLoading(false);
    setPhotoUrl("");
    setFileInfo(null);
    setQuestion("");
    setTaskId("");
    if (showSketch) setShowSketch(false);
  };

  const activeMode = STUDY_MODES.find((m) => m.id === studyMode) || STUDY_MODES[0];
  const lastAi = [...tutorMessages].reverse().find((m) => m.sender === "ai" && m.id !== "g-0");
  const choices = qnaChoices(studyMode);
  const elapsedMs = loading ? elapsed : process?.durationMs || 0;

  return (
    <AppShell route="/edura-canvas" navigate={navigate} title="Edura Belajar" subtitle="Tanya soalan atau foto PR-mu — lihat proses carianku di Proses AI dan dapatkan bimbingan langkah demi langkah.">
      <section className="luminous-hero p-4 sm:p-5 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="t-500 font-extrabold">Bimbingan Edura + Proses AI yang telus.</h2>
            <p className="t-300 fg-hero-muted mt-1 max-w-[64ch]">
              {isStudent
                ? "Tulis soalan atau pilih tugasan dari wali kelasmu, lampirkan foto PR, lalu ikuti langkahnya. Proses berfikir dan sumber web muncul di panel Proses AI."
                : "Tulis soalan, pilih tugasan kelas, atau lampirkan foto. Proses berfikir dan sumber web ditapis dan dipaparkan di panel Proses AI."}
            </p>
          </div>
          <span className="badge badge-accent shrink-0">{tutorAgent?.name || "Edura Tutor"}</span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Bimbingan Edura — jawapan + pilihan QnA + hantar soalan/tugas */}
        <section className="lg:col-span-7 glass-card p-5 flex flex-col gap-3 min-h-[520px] order-2 lg:order-1">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-soft)]">
            <h2 className="t-400 font-extrabold">Bimbingan Edura</h2>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mode belajar">
              {STUDY_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setStudyMode(m.id)}
                  aria-pressed={studyMode === m.id}
                  className={`px-3 py-1.5 rounded-full t-200 font-bold cursor-pointer ${
                    studyMode === m.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <p className="t-200 text-[var(--text-muted)] -mt-1">{activeMode.short}</p>

          <div ref={scrollerRef} className="flex-1 space-y-2.5 max-h-[330px] overflow-y-auto pr-1 scroll-thin">
            {tutorMessages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 t-300 leading-relaxed ${m.sender === "user" ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold" : "glass-tile"}`}>
                  {m.fileName && (
                    <span className="t-100 inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded-full inset font-bold">
                      <Icon name="clipboard" size={11} /> {m.fileName}
                    </span>
                  )}
                  {m.taskTitle && (
                    <span className="t-100 inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded-full inset font-bold">
                      <Icon name="clipboard" size={11} /> Tugas: {m.taskTitle}
                    </span>
                  )}
                  {m.photoUrl && <img src={m.photoUrl} alt="Foto PR" className="w-full max-h-36 object-cover rounded-xl mb-2" />}
                  {m.sketchUrl && <img src={m.sketchUrl} alt="Coretan kanvas" className="w-full max-h-28 object-cover rounded-xl mb-2" />}
                  <div className="space-y-1">
                    <RichText text={m.text} />
                  </div>
                  {m.error && <p className="badge badge-warn mt-2">{m.error}</p>}
                </div>
              </div>
            ))}
            {loading && (
              <div className="glass-tile rounded-2xl px-3.5 py-3 flex items-center gap-2" role="status" aria-label="Edura sedang menyusun bimbingan">
                <span className="thinking-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="t-200 text-[var(--text-muted)]">Edura sedang berfikir…</span>
              </div>
            )}
          </div>

          {/* Pilihan QnA — jawapan pantas selepas setiap bimbingan */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilihan soalan seterusnya">
            {choices.map((c) => (
              <button
                key={c}
                type="button"
                disabled={loading}
                onClick={() => askTutor(c)}
                className="px-3 py-2 rounded-full glass-tile t-200 font-semibold cursor-pointer text-left disabled:opacity-50 hover:border-[var(--border-strong)]"
              >
                {c}
              </button>
            ))}
          </div>

          {/* Composer */}
          <div className="space-y-2 pt-2 border-t border-[var(--border-soft)]">
            {isStudent && classTasks.length > 0 && (
              <div className="space-y-1.5">
                <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">Tugasan dari wali kelas — tempel ke AI</span>
                <div className="flex flex-wrap gap-1.5">
                  {classTasks.map((tk) => (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => setTaskId(taskId === tk.id ? "" : tk.id)}
                      aria-pressed={taskId === tk.id}
                      className={`px-3 py-2 rounded-full t-200 font-semibold cursor-pointer text-left max-w-full ${
                        taskId === tk.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                      }`}
                    >
                      <span className="truncate block max-w-[280px]">
                        {tk.subject ? `${tk.subject}: ` : ""}{tk.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) askTutor();
              }}
              placeholder="Tulis soalan atau tempel tugasan di sini…"
              aria-label="Soalan atau pertanyaan"
              className="w-full glass-input rounded-2xl p-3 t-300"
            />

            {(photoUrl || fileInfo) && (
              <div className="glass-tile p-2 flex items-center gap-2">
                {photoUrl ? (
                  <img src={photoUrl} alt="Foto PR" className="w-20 h-14 object-cover rounded-xl" />
                ) : (
                  <span className="w-10 h-10 rounded-xl inset grid place-items-center shrink-0">
                    <Icon name="clipboard" size={16} />
                  </span>
                )}
                <span className="t-200 flex-1 min-w-0">
                  <strong className="block truncate">{fileInfo?.name || "Foto PR"}</strong>
                  <span className="text-[var(--text-muted)] block">
                    {photoUrl ? "Foto siap dihantar ke Edura." : fileInfo?.kind === "text" ? "Fail teks siap dibaca Edura." : "Fail siap dihantar bersama soalan."}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl("");
                    setFileInfo(null);
                  }}
                  className="t-200 font-bold fg-danger cursor-pointer px-2 py-2"
                >
                  Hapus
                </button>
              </div>
            )}

            {showSketch && (
              <div className="space-y-2 glass-tile p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="t-200 font-bold">Coret langkahmu (opsional)</span>
                  <div className="flex flex-wrap items-center gap-1">
                    {PEN_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPenColor(c)}
                        aria-label={`Warna pena ${c}`}
                        aria-pressed={penColor === c}
                        className="w-8 h-8 rounded-full grid place-items-center cursor-pointer"
                      >
                        <span
                          className={`w-5 h-5 rounded-full border-2 transition ${penColor === c ? "scale-110" : "opacity-80"}`}
                          style={{ background: c, borderColor: penColor === c ? "var(--accent)" : "var(--border-soft)" }}
                        />
                      </button>
                    ))}
                    <button type="button" onClick={paintBackground} className="btn btn-ghost btn-sm">
                      <Icon name="trash" size={13} /> Bersihkan
                    </button>
                  </div>
                </div>
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={300}
                  aria-label="Kanvas coretan soal"
                  onMouseDown={startDraw}
                  onMouseMove={moveDraw}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  onTouchStart={startDraw}
                  onTouchMove={moveDraw}
                  onTouchEnd={endDraw}
                  className="w-full rounded-[16px] border border-[var(--border-soft)] touch-none cursor-crosshair"
                  style={{ aspectRatio: "7 / 4", height: "auto" }}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <label className="btn btn-ghost btn-sm cursor-pointer">
                <Icon name="clipboard" size={14} /> Kirim file
                <input
                  type="file"
                  accept="image/*,.txt,.md,.csv,.json,.pdf,.doc,.docx,.ppt,.pptx"
                  onChange={handleFile}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => setShowSketch((v) => !v)}
                aria-pressed={showSketch}
                className={`btn btn-ghost btn-sm ${showSketch ? "ring-1 ring-[var(--accent)]" : ""}`}
              >
                <Icon name="edit" size={14} /> {showSketch ? "Tutup coretan" : "Coret langkah"}
              </button>
              <button type="button" onClick={() => askTutor()} disabled={loading} className="btn btn-primary btn-sm ml-auto">
                {loading ? "Menyusun…" : "Minta bimbingan"}
              </button>
            </div>
          </div>
        </section>

        {/* Proses AI — canvas proses berfikir, carian web, dan bukti */}
        <section className="lg:col-span-5 glass-card p-5 flex flex-col gap-3 order-1 lg:order-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-soft)]">
            <h2 className="t-400 font-extrabold flex items-center gap-2">
              <Icon name="sparkles" size={16} /> Proses AI
            </h2>
            {loading ? (
              <span className="badge badge-accent flex items-center gap-1.5">
                <span className="thinking-dots" aria-hidden="true"><i /><i /><i /></span>
                Berfikir… {(elapsed / 1000).toFixed(1)}s
              </span>
            ) : process?.status === "done" ? (
              <span className="badge badge-ok flex items-center gap-1.5">
                <Icon name="check" size={12} /> Selesai dalam {formatDuration(process.durationMs)}
              </span>
            ) : process?.status === "error" ? (
              <span className="badge badge-warn flex items-center gap-1.5">
                <Icon name="alert" size={12} /> Terhenti {formatDuration(process.durationMs || 0)}
              </span>
            ) : (
              <span className="badge badge-muted">Sedia</span>
            )}
          </div>

          {!process ? (
            <div className="flex-1 grid place-items-center text-center py-10 px-4">
              <div className="space-y-2 max-w-[36ch]">
                <div className="mx-auto w-12 h-12 rounded-2xl glass-tile grid place-items-center">
                  <Icon name="sparkles" size={20} />
                </div>
                <p className="t-300 font-bold">Proses berfikir muncul di sini.</p>
                <p className="t-200 text-[var(--text-muted)]">
                  Bila kamu bertanya, panel ini menunjukkan langkah yang dilalui Edura: memahami soalan, membaca gambar, mencari sumber web, dan menyusun bimbingan — ditapis supaya mudah diikuti.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="glass-tile p-3 space-y-1">
                <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">Soalan · {process.mode}</span>
                <p className="t-300 font-bold break-words">{process.question}</p>
                {process.taskTitle && (
                  <p className="t-100 text-[var(--text-muted)]">Tugas: {process.taskTitle}</p>
                )}
                {process.fileName && (
                  <p className="t-100 text-[var(--text-muted)]">File: {process.fileName}</p>
                )}
              </div>

              {(process.photoUrl || process.sketchUrl) && (
                <div className="space-y-1.5">
                  <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">Bukti gambar</span>
                  <div className="flex flex-wrap gap-2">
                    {process.photoUrl && (
                      <figure className="glass-tile p-1.5 rounded-xl">
                        <img src={process.photoUrl} alt="Bukti foto PR" className="w-28 h-20 object-cover rounded-lg" />
                        <figcaption className="t-100 text-[var(--text-muted)] pt-1">Foto PR</figcaption>
                      </figure>
                    )}
                    {process.sketchUrl && (
                      <figure className="glass-tile p-1.5 rounded-xl">
                        <img src={process.sketchUrl} alt="Bukti coretan" className="w-28 h-20 object-cover rounded-lg" />
                        <figcaption className="t-100 text-[var(--text-muted)] pt-1">Coretan</figcaption>
                      </figure>
                    )}
                  </div>
                </div>
              )}

              <ol className="space-y-1.5 list-none p-0 m-0" aria-label="Langkah proses AI">
                {process.steps.map((st, i) => {
                  const activeIdx = loading ? Math.min(process.steps.length - 1, Math.floor(elapsed / 900)) : process.steps.length;
                  const done = !loading || i < activeIdx;
                  const active = loading && i === activeIdx;
                  return (
                    <li
                      key={st.id}
                      className={`glass-tile p-3 flex items-start gap-2.5 transition ${active ? "ring-1 ring-[var(--accent)]" : ""}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full grid place-items-center shrink-0 t-100 font-extrabold ${
                          done ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "inset text-[var(--text-muted)]"
                        }`}
                      >
                        {done ? (active ? <span className="thinking-dots dots-sm" aria-hidden="true"><i /><i /><i /></span> : <Icon name="check" size={12} />) : i + 1}
                      </span>
                      <div className="min-w-0">
                        <strong className="t-200 block">{st.label}</strong>
                        <span className="t-100 text-[var(--text-muted)] block">{st.detail}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {process.sources && process.sources.length > 0 && (
                <div className="space-y-1.5">
                  <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">Carian web & bukti</span>
                  {process.sources.map((s, i) => (
                    <a
                      key={i}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="glass-tile p-3 flex items-start gap-2.5 hover:border-[var(--border-strong)] block"
                    >
                      <span className="w-7 h-7 rounded-full inset grid place-items-center shrink-0">
                        <Icon name="globe" size={13} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="t-200 block truncate">{s.title || hostOf(s.url)}</strong>
                        <span className="t-100 text-[var(--text-muted)] block truncate">{hostOf(s.url)}</span>
                        {s.excerpt && <span className="t-100 text-[var(--text-muted)] block mt-1 line-clamp-2">{s.excerpt}</span>}
                        {s.error && <span className="t-100 fg-danger block mt-1">{s.error}</span>}
                      </span>
                      <Icon name="arrowUpRight" size={13} className="shrink-0 opacity-60" />
                    </a>
                  ))}
                </div>
              )}

              {process.steps.length > 0 && (
                <p className="t-100 text-[var(--text-muted)]">
                  {loading ? "Proses berjalan…" : `Selesai dalam ${formatDuration(elapsedMs)} · ${process.steps.length} langkah`}
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
