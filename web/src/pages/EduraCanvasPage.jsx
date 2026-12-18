import React, { useEffect, useRef, useState } from "react";
import AppShell from "../components/AppShell";
import { RichText } from "../components/RichText";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

const SAMPLE_PROMPTS = [
  "Ibu membeli 2 1/2 kg gula lalu dipakai 3/4 kg. Berapa sisa gula Ibu? (Bantu aku cara berpikirnya, jangan langsung jawabannya!)",
  "Jelaskan proses siklus air (penguapan dan hujan) dengan perumpamaan sederhana untuk anak kelas 5 SD.",
  "Bantu aku membuat kerangka paragraf tentang kerja bakti di sekolah.",
];

export default function EduraCanvasPage({ navigate }) {
  const { lang, aiConfig, askEduraAi } = useEdura();
  const t = useT(lang);
  const canvasRef = useRef(null);
  const [drawing, setDrawing] = useState(false);
  const [penColor, setPenColor] = useState("#E2F0D6");
  const [question, setQuestion] = useState(SAMPLE_PROMPTS[0]);
  const [attempt, setAttempt] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [guideMessages, setGuideMessages] = useState([
    {
      id: "g-0",
      sender: "ai",
      text: "Selamat datang di **Edura Belajar**! Tulis soal PR, foto buku catatan, atau coret-coret langkahmu di kanvas sebelah kiri. Edura akan membimbing cara berpikirnya langkah demi langkah — **bukan mengerjakan langsung**.",
    },
  ]);

  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "rgba(11, 13, 17, 0.9)";
    ctx.fillRect(0, 0, cvs.width, cvs.height);
  }, []);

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
    const ctx = canvasRef.current.getContext("2d");
    const p = getPos(e);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const endDraw = () => setDrawing(false);

  const clearCanvas = () => {
    const cvs = canvasRef.current;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "rgba(11, 13, 17, 0.9)";
    ctx.fillRect(0, 0, cvs.width, cvs.height);
  };

  const handlePhoto = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setPhotoUrl(String(r.result || ""));
    r.readAsDataURL(f);
  };

  const askTutor = async (customText) => {
    const text = (customText || question).trim();
    if (!text && !photoUrl) return;
    setGuideMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: "user", text, photoUrl }]);
    setLoading(true);
    const res = await askEduraAi({ prompt: `${text}${attempt ? `\nUsaha siswa: ${attempt}` : ""}`, mode: "canvas", photoUrl });
    setGuideMessages((prev) => [...prev, { id: `a-${Date.now()}`, sender: "ai", text: res.text, via: res.via }]);
    setLoading(false);
    setPhotoUrl("");
  };

  return (
    <AppShell route="/edura-canvas" navigate={navigate} title={t("canvasTitle")} subtitle={t("canvasSub")}>
      <section className="luminous-hero p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider opacity-70">Tujuan Canvas</span>
          <h2 className="text-[18px] font-extrabold mt-0.5">Pahami soal, tunjukkan usahamu, lalu dapatkan petunjuk.</h2>
          <p className="text-[12px] opacity-80 mt-1">Edura tidak menyalin jawaban. Ia membantu siswa memecah soal, menguji langkah, dan memperbaiki cara berpikir.</p>
        </div>
        <span className="bg-black/15 px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0">Socratic Tutor · Safe for students</span>
      </section>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Interactive Scratchpad Canvas */}
        <section className="lg:col-span-6 glass-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-extrabold">Kanvas Coretan &amp; Foto Soal</h3>
            </div>
            <div className="flex items-center gap-1.5">
              {["#E2F0D6", "#93C5FD", "#FDE68A", "#FBCFE8"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPenColor(c)}
                  className={`w-5 h-5 rounded-full border cursor-pointer ${penColor === c ? "scale-125 border-white" : "border-white/25"}`}
                  style={{ background: c }}
                />
              ))}
              <button type="button" onClick={clearCanvas} className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer">
                Bersihkan
              </button>
            </div>
          </div>

          <canvas
            ref={canvasRef}
            width={560}
            height={320}
            onMouseDown={startDraw}
            onMouseMove={moveDraw}
            onMouseUp={endDraw}
            onMouseLeave={endDraw}
            onTouchStart={startDraw}
            onTouchMove={moveDraw}
            onTouchEnd={endDraw}
            className="w-full rounded-[20px] border border-[var(--glass-border)] touch-none cursor-crosshair"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-bold text-[var(--text-muted)]">Contoh Soal Cepat</span>
              <label className="glass-tile px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <circle cx="8.5" cy="10.5" r="1.5" />
                  <path d="M21 15l-5-5L5 19" />
                </svg>
                Upload Foto PR
                <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
              </label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((sp, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setQuestion(sp)}
                  className="glass-tile px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer truncate max-w-full"
                >
                  Soal #{i + 1}
                </button>
              ))}
            </div>
            {photoUrl && <img src={photoUrl} alt="Foto PR" className="w-full max-h-36 object-cover rounded-xl" />}
          </div>
        </section>

        {/* Right: Socratic Edura AI Tutor */}
        <section className="lg:col-span-6 glass-card p-5 flex flex-col gap-3 min-h-[500px]">
          <div className="flex items-center justify-between pb-2 border-b border-[var(--glass-border)]">
            <div>
              <h3 className="text-[15px] font-extrabold">Bimbingan Edura AI (Socratic Mode)</h3>
            </div>
            <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-bold px-2.5 py-1 rounded-full">
              TUTOR AKTIF
            </span>
          </div>

          <div className="flex-1 space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
            {guideMessages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed whitespace-pre-line ${
                    m.sender === "user" ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold" : "glass-tile"
                  }`}
                >
                  {m.photoUrl && <img src={m.photoUrl} alt="PR" className="w-full max-h-32 object-cover rounded-xl mb-2" />}
                  <RichText text={m.text} />
                </div>
              </div>
            ))}
            {loading && <div className="text-[12px] text-[var(--text-muted)]">Edura sedang menyiapkan petunjuk...</div>}
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--glass-border)]">
            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Tulis soal atau pertanyaan..."
              className="w-full glass-input rounded-2xl p-3 text-[12.5px]"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={attempt}
                onChange={(e) => setAttempt(e.target.value)}
                placeholder="Tulis coba-coba jawabanmu dulu (opsional)..."
                className="flex-1 glass-input rounded-full px-4 py-2 text-[12px]"
              />
              <button
                type="button"
                onClick={() => askTutor()}
                className="bg-[var(--accent)] text-[var(--accent-ink)] rounded-full px-5 py-2 text-[12px] font-extrabold cursor-pointer shrink-0"
              >
                Minta Petunjuk
              </button>
            </div>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
