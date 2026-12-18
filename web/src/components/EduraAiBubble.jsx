import React, { useState } from "react";
import { useEdura } from "../store/eduraStore";
import { RichText } from "./RichText";

export default function EduraAiBubble({ navigate, route = "/", pageTitle = "Halaman" }) {
  const { aiConfig, aiAccess, aiChatMessages, pushAiMessage, clearAiChat, askEduraAi, createAnnouncement } = useEdura();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const messages = aiChatMessages;
  const canWrite = aiAccess.write;
  /* One shared chatroom lives in the store; every page only changes the context label. */
  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoUrl(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const send = async (e) => {
    e.preventDefault();
    if (!input.trim() && !photoUrl) return;
    const userMsg = { id: `u-${Date.now()}`, sender: "user", text: input.trim(), photoUrl };
    pushAiMessage(userMsg);
    const currentPrompt = input.trim();
    const currentPhoto = photoUrl;
    setInput("");
    setPhotoUrl("");
    setLoading(true);

    const res = await askEduraAi({ prompt: currentPrompt, mode: "bubble", photoUrl: currentPhoto, pageContext: `${pageTitle} (${route})` });
    pushAiMessage({ sender: "ai", text: res.text, via: res.via, draftAction: res.draftAction, published: false });
    setLoading(false);
  };

  const publishDraft = (_msgId, draft) => {
    createAnnouncement(draft);
    pushAiMessage({ sender: "ai", text: `Draft diterbitkan dari ${pageTitle}.`, via: "Edura action log", published: true });
  };

  return (
    <>
      {/* Floating Edura Bubble Button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Edura AI Chat"
        className="fixed bottom-24 right-4 sm:bottom-6 sm:right-6 z-40 flex items-center gap-2.5 px-4 py-3 rounded-full glass-card-strong hover:scale-105 transition cursor-pointer shadow-2xl"
      >
        <span className="w-2 h-2 rounded-full bg-emerald-400" />
        <span className="text-[12px] font-bold tracking-tight">Edura</span>
      </button>

      {open && (
        <div className="fixed bottom-36 right-4 sm:bottom-22 sm:right-6 w-[min(395px,calc(100vw-28px))] h-[min(560px,76dvh)] glass-card-strong z-50 flex flex-col overflow-hidden shadow-2xl">
          {/* Header */}
          <div className="px-4 py-3 border-b border-[var(--glass-border)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[13.5px] font-extrabold truncate">Edura</div>
              <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                {pageTitle} · {aiAccess.label}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={clearAiChat}
                className="text-[10.5px] font-bold px-2.5 py-1 rounded-full glass-tile cursor-pointer"
              >
                Bersihkan
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-full glass-tile flex items-center justify-center text-[13px] font-bold cursor-pointer"
                aria-label="Tutup"
              >
                x
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((m) => (
              <div key={m.id} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed whitespace-pre-line ${
                    m.sender === "user"
                      ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold"
                      : "glass-tile text-[var(--text-main)]"
                  }`}
                >
                  {m.photoUrl && (
                    <img src={m.photoUrl} alt="Lampiran" className="w-full max-h-36 object-cover rounded-xl mb-2" />
                  )}
                  <div><RichText text={m.text} /></div>

                  {/* Interactive Write Template Card inside Bubble */}
                  {m.draftAction && (
                    <div className="mt-2.5 p-3 rounded-xl bg-black/25 border border-white/15 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Draft</div>
                      <div className="text-[12.5px] font-bold">{m.draftAction.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        Target: {m.draftAction.target} · {m.draftAction.schedule}
                      </div>
                      {m.draftAction.photoUrl && (
                        <img
                          src={m.draftAction.photoUrl}
                          alt="Draft"
                          className="w-full h-24 object-cover rounded-lg"
                        />
                      )}
                      <button
                        type="button"
                        disabled={m.published}
                        onClick={() => publishDraft(m.id, m.draftAction)}
                        className={`w-full mt-1 py-2 rounded-full text-[11.5px] font-bold transition cursor-pointer ${
                          m.published
                            ? "bg-emerald-500/25 text-emerald-200 cursor-default"
                            : "bg-emerald-400 text-[#06231F] hover:bg-emerald-300"
                        }`}
                      >
                        {m.published ? "Diterbitkan" : "Terbitkan"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-[11.5px] text-[var(--text-muted)] px-2">Memproses...</div>
            )}
          </div>

          {/* Photo preview + Input */}
          <form onSubmit={send} className="p-3 border-t border-[var(--glass-border)] space-y-2">
            {photoUrl && (
              <div className="flex items-center justify-between gap-2 glass-tile px-2.5 py-1.5">
                <div className="flex items-center gap-2">
                  <img src={photoUrl} alt="Preview" className="w-8 h-8 rounded-lg object-cover" />
                  <span className="text-[11px]">Foto siap dilampirkan</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPhotoUrl("")}
                  className="text-[11px] font-bold text-rose-400"
                >
                  Hapus
                </button>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <label className="w-9 h-9 rounded-full glass-tile flex items-center justify-center cursor-pointer shrink-0" title="Lampirkan foto">
                <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <circle cx="8.5" cy="10.5" r="1.5" />
                  <path d="M21 15l-5-5L5 19" />
                </svg>
              </label>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={canWrite ? "Tulis pesan atau perintah" : "Tulis pertanyaan"}
                className="flex-1 glass-input rounded-full px-3.5 py-2 text-[12.5px]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[12px] font-bold shrink-0 cursor-pointer"
              >
                Kirim
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
