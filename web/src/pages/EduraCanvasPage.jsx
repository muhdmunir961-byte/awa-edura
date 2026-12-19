import React, { useEffect, useRef, useState } from "react";
import AppShell from "../components/AppShell";
import { RichText } from "../components/RichText";
import { Skeleton } from "../components/Skeleton";
import Icon from "../components/Icon";
import { compressImageFile } from "../lib/image";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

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

const SUBJECT_STARTERS = [
  {
    subject: "Matematika",
    prompts: [
      "Ibu membeli 2 1/2 kg gula lalu dipakai 3/4 kg. Bantu aku cara berpikirnya, jangan langsung jawabannya.",
      "Jelaskan cara mengubah pecahan 3/4 jadi desimal dan persen.",
    ],
  },
  {
    subject: "IPA",
    prompts: [
      "Jelaskan proses siklus air (penguapan dan hujan) dengan perumpamaan sederhana untuk anak kelas 5 SD.",
      "Apa bedanya perubahan wujud mencair dan menguap? Beri contoh di dapur.",
    ],
  },
  {
    subject: "Bahasa Indonesia",
    prompts: [
      "Bantu aku membuat kerangka paragraf tentang kerja bakti di sekolah.",
      "Periksa kalimat ini: 'Saya pergi ke sekolah pagi sekali.' Apa yang bisa diperbaiki?",
    ],
  },
];

const PEN_COLORS = ["#E2F0D6", "#93C5FD", "#FDE68A", "#FBCFE8", "#C4B5FD"];

const WELCOME = {
  id: "g-0",
  sender: "ai",
  text: "Halo! Aku **Edura Tutor**. Tulis soalmu, foto PR-mu, atau coret langkahmu di kanvas. Aku bantu dengan pertanyaan pemandu — bukan langsung memberi jawaban, supaya kamu makin paham.",
};

export default function EduraCanvasPage({ navigate }) {
  const { lang, askEduraAi, aiAgents, toast, user } = useEdura();
  const t = useT(lang);
  const canvasRef = useRef(null);
  const scrollerRef = useRef(null);
  const [studyMode, setStudyMode] = useState("socratic");
  const [drawing, setDrawing] = useState(false);
  const [hasSketch, setHasSketch] = useState(false);
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [question, setQuestion] = useState(SUBJECT_STARTERS[0].prompts[0]);
  const [lastRoute, setLastRoute] = useState(null);
  const [attempt, setAttempt] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState([WELCOME]);

  const tutorAgent = aiAgents.find((a) => a.id === "edura-tutor") || aiAgents[0];
  const isStudent = user?.role === "wali_murid";

  useEffect(() => {
    paintBackground();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const node = scrollerRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [tutorMessages.length, loading]);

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

  const handlePhoto = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      const out = await compressImageFile(f, { maxSize: 960, quality: 0.74 });
      setPhotoUrl(out.dataUrl);
    } catch (err) {
      toast(err.message || "Foto tidak bisa diproses.", "warn");
    }
  };

  const sketchSnapshot = () => {
    if (!hasSketch || !canvasRef.current) return "";
    try {
      return canvasRef.current.toDataURL("image/webp", 0.72);
    } catch {
      return "";
    }
  };

  const askTutor = async (customText) => {
    const text = (customText || question).trim();
    const sketchUrl = sketchSnapshot();
    if (!text && !photoUrl && !url.trim() && !sketchUrl) return;
    const attachedUrl = url.trim();
    const historyForAi = tutorMessages;
    setTutorMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: "user", text, photoUrl, sketchUrl, url: attachedUrl }]);
    setLoading(true);
    const streamId = `a-${Date.now()}`;
    let started = false;
    const modeDef = STUDY_MODES.find((m) => m.id === studyMode) || STUDY_MODES[0];
    const res = await askEduraAi({
      prompt: `[Mode: ${modeDef.label}] ${modeDef.instruction}\n\nPertanyaan siswa: ${text || "(lihat gambar)"}${attempt.trim() ? `\nUsaha siswa: ${attempt.trim()}` : ""}${sketchUrl ? "\nGambar kedua adalah coretan kanvas siswa." : ""}`,
      mode: "canvas",
      photoUrl,
      sketchUrl,
      url: attachedUrl || undefined,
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
          m.id === streamId
            ? { ...m, text: finalText || m.text, streaming: false, via: res.via, error: res.error, latencyMs: res.latencyMs }
            : m
        )
      );
    } else {
      setTutorMessages((prev) => [
        ...prev,
        { id: streamId, sender: "ai", text: finalText, via: res.via, error: res.error, latencyMs: res.latencyMs },
      ]);
    }
    setLastRoute({ via: res.via, latencyMs: res.latencyMs, error: res.error, mode: modeDef.label });
    setLoading(false);
    setPhotoUrl("");
    setUrl("");
    setAttempt("");
  };

  const activeMode = STUDY_MODES.find((m) => m.id === studyMode) || STUDY_MODES[0];

  return (
    <AppShell route="/edura-canvas" navigate={navigate} title="Edura Belajar" subtitle="Tempat belajar bersama AI: tulis soal, foto PR, coret langkahmu, lalu minta petunjuk.">
      {/* Simple, student-friendly guide — no technical/provider details */}
      <section className="luminous-hero p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="t-600 font-extrabold">Pahami soal, tunjukkan usahamu, lalu dapatkan petunjuk.</h2>
            <p className="t-300 fg-hero-muted mt-1 max-w-[64ch]">
              {isStudent
                ? "Kamu bisa menulis soal, memfoto PR, atau mencoret di kanvas. Edura akan menuntun langkah demi langkah, bukan langsung memberi jawaban."
                : "Halaman ini bisa dipakai siswa untuk belajar mandiri: tulis soal, foto PR, atau coret di kanvas lalu minta petunjuk."}
            </p>
          </div>
          <span className="badge badge-accent shrink-0">{tutorAgent?.name || "Edura Tutor"}</span>
        </div>
        <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 list-none p-0 m-0">
          {[
            { n: "1", title: "Tulis atau foto soal", body: "Ketik soal, tempel tautan materi, atau tekan Foto PR." },
            { n: "2", title: "Coret langkahmu", body: "Tulis yang sudah kamu coba di kanvas — ikut terkirim ke Edura." },
            { n: "3", title: "Pilih cara belajar", body: "Ditanya balik, dijelaskan langsung, atau minta latihan soal." },
          ].map((st) => (
            <li key={st.n} className="glass-tile p-3 flex gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] grid place-items-center t-200 font-extrabold shrink-0">{st.n}</span>
              <div className="min-w-0">
                <strong className="t-200 block">{st.title}</strong>
                <span className="t-100 fg-hero-muted block">{st.body}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Kanvas &amp; foto soal</h2>
            <div className="flex flex-wrap items-center gap-1">
              {PEN_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPenColor(c)}
                  aria-label={`Warna pena ${c}`}
                  aria-pressed={penColor === c}
                  className="w-10 h-10 rounded-full grid place-items-center cursor-pointer"
                >
                  <span
                    className={`w-6 h-6 rounded-full border-2 transition ${penColor === c ? "scale-110" : "opacity-80"}`}
                    style={{ background: c, borderColor: penColor === c ? "var(--accent)" : "var(--border-soft)" }}
                  />
                </button>
              ))}
              <button type="button" onClick={paintBackground} className="btn btn-ghost btn-sm">
                <Icon name="trash" size={14} /> Bersihkan
              </button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={560}
            height={320}
            aria-label="Kanvas coretan soal"
            onMouseDown={startDraw}
            onMouseMove={moveDraw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={moveDraw}
            onTouchEnd={endDraw}
            className="w-full rounded-[18px] border border-[var(--border-soft)] touch-none cursor-crosshair"
            style={{ aspectRatio: "7 / 4", height: "auto" }}
          />
          {hasSketch && <p className="t-200 text-[var(--text-muted)]">Coretan kanvas akan ikut terkirim ke Edura saat kamu minta petunjuk.</p>}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="t-200 font-bold text-[var(--text-muted)]">Contoh soal cepat</span>
              <label className="btn btn-ghost btn-sm cursor-pointer">
                <Icon name="image" size={14} /> Foto PR
                <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
              </label>
            </div>
            {photoUrl && (
              <div className="glass-tile p-2 flex items-center gap-2">
                <img src={photoUrl} alt="Foto PR" className="w-20 h-14 object-cover rounded-xl" />
                <span className="t-200 flex-1 min-w-0">Foto siap dikirim ke Edura.</span>
                <button type="button" onClick={() => setPhotoUrl("")} className="t-200 font-bold fg-danger cursor-pointer px-2 py-2">
                  Hapus
                </button>
              </div>
            )}
            {SUBJECT_STARTERS.map((group) => (
              <div key={group.subject} className="space-y-1">
                <span className="t-100 font-bold uppercase tracking-wide text-[var(--text-muted)]">{group.subject}</span>
                <div className="flex flex-wrap gap-1.5">
                  {group.prompts.map((sp, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setQuestion(sp)}
                      aria-pressed={question === sp}
                      className={`px-3 py-2 rounded-full t-200 font-semibold cursor-pointer text-left max-w-full truncate ${
                        question === sp ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                      }`}
                      title={sp}
                    >
                      {sp.slice(0, 44)}{sp.length > 44 ? "…" : ""}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 glass-card p-5 flex flex-col gap-3 min-h-[480px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-soft)]">
            <h2 className="t-400 font-extrabold">Bimbingan Edura</h2>
            <span className={`badge ${lastRoute?.via && /lokal/i.test(lastRoute.via) ? "badge-warn" : "badge-ok"}`}>
              {lastRoute?.via ? "Edura siap" : "Siap membantu"}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mode belajar">
              {STUDY_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setStudyMode(m.id)}
                  aria-pressed={studyMode === m.id}
                  className={`px-3 py-2 rounded-full t-200 font-bold cursor-pointer ${
                    studyMode === m.id ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile text-[var(--text-muted)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <p className="t-200 text-[var(--text-muted)]">{activeMode.short}</p>
          </div>

          <div ref={scrollerRef} className="flex-1 space-y-2.5 max-h-[320px] overflow-y-auto pr-1 scroll-thin">
            {tutorMessages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 t-300 leading-relaxed ${m.sender === "user" ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold" : "glass-tile"}`}>
                  {m.photoUrl && <img src={m.photoUrl} alt="Foto PR" className="w-full max-h-36 object-cover rounded-xl mb-2" />}
                  {m.sketchUrl && <img src={m.sketchUrl} alt="Coretan kanvas" className="w-full max-h-28 object-cover rounded-xl mb-2" />}
                  {m.url && (
                    <span className="t-200 inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded-full inset">
                      <Icon name="link" size={11} /> {m.url}
                    </span>
                  )}
                  <div className="space-y-1">
                    <RichText text={m.text} />
                  </div>
                  {m.error && <p className="badge badge-warn mt-2">{m.error}</p>}
                </div>
              </div>
            ))}
            {loading && (
              <div className="glass-tile rounded-2xl px-3.5 py-3 space-y-2" role="status" aria-label="Edura sedang menyiapkan petunjuk">
                <Skeleton h={10} w="85%" />
                <Skeleton h={10} w="70%" />
                <Skeleton h={10} w="40%" />
              </div>
            )}
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--border-soft)]">
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Tulis soal atau pertanyaan…"
              aria-label="Soal atau pertanyaan"
              className="w-full glass-input rounded-2xl p-3 t-300"
            />
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Tempel tautan materi (opsional)"
                aria-label="Tautan materi"
                className="flex-1 glass-input rounded-full px-4 py-2 t-300 min-w-0"
              />
              <button type="button" onClick={() => askTutor()} disabled={loading} className="btn btn-primary btn-sm shrink-0">
                {loading ? "Menyusun…" : "Minta petunjuk"}
              </button>
            </div>
            <input
              type="text"
              value={attempt}
              onChange={(e) => setAttempt(e.target.value)}
              placeholder="Tulis jawabanmu dulu (opsional)…"
              aria-label="Usaha siswa"
              className="w-full glass-input rounded-full px-4 py-2 t-200"
            />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
