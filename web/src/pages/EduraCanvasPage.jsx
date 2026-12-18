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
    label: "Bimbing aku (Socratic)",
    desc: "AI bertanya balik, satu langkah per kalimat — tidak langsung memberi jawaban akhir.",
    instruction: "JANGAN langsung memberi jawaban akhir. Bimbing dengan pertanyaan pancingan, satu langkah per paragraf, mulai dari apa yang sudah diketahui siswa.",
  },
  {
    id: "direct",
    label: "Jawab langsung",
    desc: "Penjelasan lengkap dengan langkah pengerjaan, untuk memeriksa setelah mencoba.",
    instruction: "Berikan penjelasan langsung dan lengkap langkah demi langkah, dengan contoh angka yang jelas.",
  },
  {
    id: "practice",
    label: "Buat latihan soal",
    desc: "AI membuat beberapa soal latihan bertingkat dari topik yang ditulis.",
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

export default function EduraCanvasPage({ navigate }) {
  const { lang, askEduraAi, aiAgents, toast } = useEdura();
  const t = useT(lang);
  const canvasRef = useRef(null);
  const [studyMode, setStudyMode] = useState("socratic");
  const [drawing, setDrawing] = useState(false);
  const [penColor, setPenColor] = useState(PEN_COLORS[0]);
  const [question, setQuestion] = useState(SUBJECT_STARTERS[0].prompts[0]);
  const [lastRoute, setLastRoute] = useState(null);
  const [attempt, setAttempt] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [tutorMessages, setTutorMessages] = useState([
    {
      id: "g-0",
      sender: "ai",
      text: "Selamat datang di **Edura Belajar**. Tulis soal PR, tempel tautan, atau unggah foto catatan. Coret-coret langkahmu di kanvas, lalu minta petunjuk — saya membimbing, bukan mengerjakan.",
    },
  ]);

  const tutorAgent = aiAgents.find((a) => a.id === "edura-tutor") || aiAgents[0];

  useEffect(() => {
    paintBackground();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    // faint ruled baseline so the canvas reads as a notebook, not a black box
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

  const askTutor = async (customText) => {
    const text = (customText || question).trim();
    if (!text && !photoUrl && !url.trim()) return;
    const attachedUrl = url.trim();
    setTutorMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: "user", text, photoUrl, url: attachedUrl }]);
    setLoading(true);
    const streamId = `a-${Date.now()}`;
    let started = false;
    const modeDef = STUDY_MODES.find((m) => m.id === studyMode) || STUDY_MODES[0];
    const res = await askEduraAi({
      prompt: `[Mode: ${modeDef.label}] ${modeDef.instruction}\n\nPertanyaan siswa: ${text}${attempt.trim() ? `\nUsaha siswa: ${attempt.trim()}` : ""}`,
      mode: "canvas",
      photoUrl,
      url: attachedUrl || undefined,
      agentId: tutorAgent?.id,
      pageContext: "Canvas PR",
      pastMessages: tutorMessages,
      onDelta: (delta) => {
        if (!started) {
          started = true;
          setTutorMessages((prev) => [...prev, { id: streamId, sender: "ai", text: delta, streaming: true }]);
        } else {
          setTutorMessages((prev) => prev.map((m) => (m.id === streamId ? { ...m, text: m.text + delta } : m)));
        }
      },
    });
    if (started) {
      setTutorMessages((prev) =>
        prev.map((m) =>
          m.id === streamId
            ? { ...m, text: res.text || m.text, streaming: false, via: res.via, error: res.error, latencyMs: res.latencyMs }
            : m
        )
      );
    } else {
      setTutorMessages((prev) => [
        ...prev,
        { id: streamId, sender: "ai", text: res.text, via: res.via, error: res.error, latencyMs: res.latencyMs },
      ]);
    }
    setLastRoute({ via: res.via, latencyMs: res.latencyMs, error: res.error, mode: modeDef.label });
    setLoading(false);
    setPhotoUrl("");
    setUrl("");
    setAttempt("");
  };

  return (
    <AppShell route="/edura-canvas" navigate={navigate} title={t("canvasTitle")} subtitle={t("canvasSub")}>
      <section className="luminous-hero p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="t-200 font-extrabold uppercase tracking-wide opacity-70">Cara kerja Edura Belajar</span>
            <h2 className="t-600 font-extrabold mt-0.5">Pahami soal, tunjukkan usahamu, lalu dapatkan petunjuk.</h2>
            <p className="t-300 fg-hero-muted mt-1 max-w-[64ch]">
              Kanvas ini tempat belajar bersama AI, bukan mesin jawaban. Kamu menulis soal (atau memfoto PR), AI membimbing
              dari apa yang sudah kamu coba.
            </p>
          </div>
          <span className="badge badge-accent shrink-0">
            {tutorAgent?.name || "Edura Tutor"} · {tutorAgent?.model || "model di Pengaturan"}
          </span>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 list-none p-0 m-0">
          {[
            { n: "1", title: "Tulis / foto soal", body: "Ketik soal, tempel tautan materi, atau foto PR lewat tombol Foto PR." },
            { n: "2", title: "Coret di kanvas", body: "Tulis langkah yang sudah kamu coba — dipakai AI untuk menilai bagian mana yang macet." },
            { n: "3", title: "Pilih mode belajar", body: "Socratic (ditanya balik), jawab langsung, atau minta latihan soal." },
            { n: "4", title: "AI menjawab bertahap", body: "Jawaban muncul potongan demi potongan; sumber & waktu tempuhnya tertulis di bawah balasan." },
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

        <p className="t-200 fg-hero-muted">
          <strong>Di mana AI diproses?</strong> Permintaan dikirim ke server sekolah (endpoint <code className="mono">/api/ai/chat/stream</code>),
          lalu server meneruskannya ke provider <em>OpenAI-compatible</em> yang kuncinya tersimpan di Pengaturan (
          <code className="mono">{tutorAgent?.baseUrl || "base URL"}</code>). Kunci tidak pernah dikirim ke browser. Bila server
          tidak menjawab, aplikasi mencoba token di browser, lalu terakhir menjawab lokal dengan penanda “Lokal”.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="t-400 font-extrabold">Kanvas coretan &amp; foto soal</h2>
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

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="t-200 font-bold text-[var(--text-muted)]">Contoh soal cepat</span>
              <div className="flex gap-1.5">
                <label className="btn btn-ghost btn-sm cursor-pointer">
                  <Icon name="image" size={14} /> Foto PR
                  <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
                </label>
              </div>
            </div>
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
                      {sp.slice(0, 46)}{sp.length > 46 ? "…" : ""}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {photoUrl && (
              <div className="flex items-center gap-2">
                <img src={photoUrl} alt="Foto PR" className="w-24 h-16 object-cover rounded-xl" />
                <button type="button" onClick={() => setPhotoUrl("")} className="t-200 font-bold fg-danger cursor-pointer">
                  Hapus foto
                </button>
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-6 glass-card p-5 flex flex-col gap-3 min-h-[480px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-soft)]">
            <h2 className="t-400 font-extrabold">Bimbingan Edura</h2>
            <span className={`badge ${lastRoute?.error && /lokal/i.test(lastRoute.via || "") ? "badge-warn" : "badge-ok"}`}>
              {lastRoute?.via ? `Dijawab: ${lastRoute.via}` : "Siap menjawab"}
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
            <p className="t-200 text-[var(--text-muted)]">{STUDY_MODES.find((m) => m.id === studyMode)?.desc}</p>
          </div>

          <div className="flex-1 space-y-2.5 max-h-[300px] overflow-y-auto pr-1 scroll-thin">
            {tutorMessages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                <div className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 t-300 leading-relaxed ${m.sender === "user" ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold" : "glass-tile"}`}>
                  {m.photoUrl && <img src={m.photoUrl} alt="PR" className="w-full max-h-32 object-cover rounded-xl mb-2" />}
                  {m.url && (
                    <span className="t-200 inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded-full inset">
                      <Icon name="link" size={11} /> {m.url}
                    </span>
                  )}
                  <div className="whitespace-pre-wrap break-words">
                    <RichText text={m.text} />
                  </div>
                  {m.error && <p className="badge badge-warn mt-2">{m.error}</p>}
                  {m.sender === "ai" && m.via && <div className="t-100 text-[var(--text-faint)] mt-2">{m.via}{m.latencyMs ? ` · ${m.latencyMs} ms` : ""}</div>}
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
                placeholder="Tempel tautan materi (opsional, https://…)"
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
              placeholder="Tulis coba-coba jawabanmu dulu (opsional)…"
              aria-label="Usaha siswa"
              className="w-full glass-input rounded-full px-4 py-2 t-200"
            />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
