import React, { useEffect, useMemo, useRef, useState } from "react";
import { useEdura } from "../store/eduraStore";
import { NAVIGATE_EVENT } from "../lib/router";
import { routeDesc, routeLabel } from "../lib/aiActions";
import { RichText } from "./RichText";
import Icon from "./Icon";
import { Skeleton } from "./Skeleton";
import { compressImageFile } from "../lib/image";

export default function EduraAiBubble({ navigate, route = "/", pageTitle = "Halaman", openTick = 0, open: controlledOpen, onOpenChange }) {
  const {
    aiAgents,
    selectedAgentId,
    setSelectedAgentId,
    activeAgent,
    aiChatMessages,
    pushAiMessage,
    setAiChatMessages,
    clearAiChat,
    askEduraAi,
    createAnnouncement,
    fetchUrlContext,
    agentHasTransport,
    aiAccess,
    toast,
    offline,
    user,
    school,
    students,
    classes,
    history,
    notifications,
    gallery,
  } = useEdura();

  const [internalOpen, setInternalOpen] = useState(false);
  const controlled = controlledOpen !== undefined;
  const open = controlled ? controlledOpen : internalOpen;
  const setOpen = (v) => {
    if (controlled) onOpenChange?.(Boolean(v));
    else setInternalOpen(Boolean(v));
  };
  // Bottom sheet: tap = slide up compact, drag/hold up = expand, drag down = close.
  const [expanded, setExpanded] = useState(false);
  const [dragH, setDragH] = useState(null);
  const dragRef = useRef(null);
  const sheetRef = useRef(null);
  const [input, setInput] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [url, setUrl] = useState("");
  const [urlOpen, setUrlOpen] = useState(false);
  const [pendingUrl, setPendingUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastPrompt, setLastPrompt] = useState(null);
  const [showAgents, setShowAgents] = useState(false);
  const [pageNotice, setPageNotice] = useState("");
  const [liveRoute, setLiveRoute] = useState(route);
  const scrollerRef = useRef(null);
  const canWrite = aiAccess.write;
  const ready = agentHasTransport(activeAgent) || offline;
  const isPrivileged = ["owner", "edura_admin"].includes(user?.role);

  // Detect page changes without resetting the chat: keep the conversation,
  // tell the user which page Edura now sees, and let the agent read its content.
  useEffect(() => {
    const current = route || "/";
    setLiveRoute(current);
    setPageNotice(`Halaman sekarang: ${routeLabel(current)}`);
  }, [route]);

  useEffect(() => {
    const onNav = () => {
      setLiveRoute(window.location.pathname);
      setPageNotice(`Halaman sekarang: ${routeLabel(window.location.pathname)}`);
    };
    window.addEventListener(NAVIGATE_EVENT, onNav);
    window.addEventListener("popstate", onNav);
    return () => {
      window.removeEventListener(NAVIGATE_EVENT, onNav);
      window.removeEventListener("popstate", onNav);
    };
  }, []);

  // agent list (hide provider details from non-privileged users)
  const agentOptions = useMemo(
    () => aiAgents.map((a) => ({ value: a.id, label: `${a.enabled ? "" : "○ "}${a.name}` })),
    [aiAgents]
  );

  useEffect(() => {
    const node = scrollerRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [aiChatMessages.length, loading, pendingUrl]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const handlePhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const out = await compressImageFile(file, { maxSize: 720, quality: 0.75 });
      setPhotoUrl(out.dataUrl);
    } catch (err) {
      toast(err.message || "Foto tidak bisa diproses.", "warn");
    }
  };

  const attachUrl = async () => {
    const clean = url.trim();
    if (!/^https?:\/\/\S+$/i.test(clean)) {
      toast("Tulis URL lengkap, contoh https://…", "warn");
      return;
    }
    setPendingUrl({ url: clean, loading: true });
    const res = await fetchUrlContext(clean);
    if (res.ok) {
      setPendingUrl({ url: res.page.url, title: res.page.title, length: res.page.length, loading: false });
      setUrlOpen(false);
      toast(`Tautan diambil: ${res.page.length.toLocaleString("id-ID")} karakter.`, "ok");
    } else {
      setPendingUrl({ url: clean, error: res.error, loading: false });
    }
    setUrl("");
  };

  const ask = async (payload) => {
    setLoading(true);
    const streamId = `ai-stream-${Date.now()}`;
    let started = false;
    const res = await askEduraAi({
      ...payload,
      pageContext: liveRoute,
      pastMessages: aiChatMessages,
      onDelta: (delta) => {
        if (!started) {
          started = true;
          pushAiMessage({ id: streamId, sender: "ai", text: delta, streaming: true });
        } else {
          setAiChatMessages((prev) => prev.map((m) => (m.id === streamId ? { ...m, text: m.text + delta } : m)));
        }
      },
    });
    const finished = {
      text: res.text || "",
      streaming: false,
      error: res.error,
      latencyMs: res.latencyMs,
      usage: res.usage,
      sources: res.sources,
      draftAction: res.draftAction,
      nav: res.nav,
      published: false,
      notice: res.visionFallback ? "Agen ini belum bisa membaca foto — mencoba agen yang mendukung foto bila tersedia." : null,
    };
    if (started) {
      setAiChatMessages((prev) => prev.map((m) => (m.id === streamId ? { ...m, ...finished } : m)));
    } else {
      pushAiMessage({ sender: "ai", ...finished });
    }
    setLoading(false);
    if (res.nav) {
      toast(`Membuka ${routeLabel(res.nav)}…`, "ok");
      navigate?.(res.nav);
    }
  };

  const send = async (e) => {
    e?.preventDefault?.();
    const text = input.trim();
    if (!text && !photoUrl && !pendingUrl) return;
    pushAiMessage({ id: `u-${Date.now()}`, sender: "user", text, photoUrl, url: pendingUrl?.url });
    setLastPrompt({ text, photoUrl, url: pendingUrl?.url });
    setInput("");
    setPhotoUrl("");
    const attached = pendingUrl;
    setPendingUrl(null);
    await ask({ prompt: text, photoUrl, url: attached?.url });
  };

  const retryLast = async () => {
    if (!lastPrompt) return;
    await ask(lastPrompt);
  };

  const publishDraft = (msgId, draft) => {
    createAnnouncement(draft);
    // mark as published AND toast so the user sees the result immediately
    setAiChatMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, published: true } : m)));
    pushAiMessage({ sender: "ai", text: `Pengumuman **${draft.title}** sudah diterbitkan.`, via: "Edura", published: true });
    toast(`Pengumuman "${draft.title}" diterbitkan.`, "ok");
  };

  useEffect(() => {
    if (openTick > 0) setOpen(true);
  }, [openTick]);

  // Reset sheet size each time it opens.
  useEffect(() => {
    if (open) {
      setExpanded(false);
      setDragH(null);
    }
  }, [open]);

  const onSheetDown = (e) => {
    if (e.button && e.button !== 0) return;
    const el = sheetRef.current;
    if (!el) return;
    dragRef.current = { startY: e.clientY, startH: el.getBoundingClientRect().height, moved: false };
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {}
  };
  const onSheetMove = (e) => {
    const d = dragRef.current;
    if (!d) return;
    const delta = d.startY - e.clientY;
    if (Math.abs(delta) > 4) d.moved = true;
    const vh = window.innerHeight;
    const next = Math.max(110, Math.min(vh * 0.94, d.startH + delta));
    d.lastH = next;
    setDragH(next);
  };
  const onSheetUp = () => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    const current = d.lastH ?? d.startH;
    const vh = window.innerHeight;
    if (!d.moved) {
      setDragH(null);
      return;
    }
    if (current < Math.min(d.startH * 0.62, vh * 0.5)) {
      setOpen(false);
      setDragH(null);
      return;
    }
    setExpanded(current > vh * 0.72);
    setDragH(null);
  };

  if (!open) {
    // Controlled by AppShell (header button + centre dock button). No floating
    // launcher so it never duplicates the dock / canvas shortcuts.
    if (controlled) return null;
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Buka chat Edura AI${activeAgent ? ` — ${activeAgent.name}` : ""}`}
        className="fixed right-4 z-40 flex items-center justify-center gap-2 h-12 w-12 sm:w-auto sm:px-4 rounded-full glass-card-strong hover:scale-[1.02] transition cursor-pointer shadow-2xl"
        style={{ bottom: `calc(84px + env(safe-area-inset-bottom))` }}
      >
        <span className={`absolute sm:static top-1.5 right-1.5 w-2 h-2 rounded-full ${ready ? "bg-[var(--ok)]" : "bg-[var(--warn)]"} live-dot`} aria-hidden="true" />
        <Icon name="sparkles" size={18} />
        <span className="t-300 font-extrabold tracking-tight hidden sm:inline">Edura</span>
      </button>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 anim-fade-in"
        style={{ background: "var(--scrim)", backdropFilter: "blur(3px)" }}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        ref={sheetRef}
        role="dialog"
        aria-label="Edura AI"
        className={`fixed left-0 right-0 mx-auto bottom-0 z-50 flex flex-col overflow-hidden ai-sheet ${dragH === null ? "ai-sheet-anim" : ""}`}
        style={{
          width: "min(560px, 100vw)",
          height: dragH === null ? (expanded ? "92dvh" : "min(74dvh, 620px)") : `${dragH}px`,
          borderRadius: "28px 28px 0 0",
          background: "var(--surface-1-solid)",
          border: "1px solid var(--border-strong)",
          borderBottom: "none",
          boxShadow: "0 -20px 60px rgba(0,0,0,0.35)",
        }}
      >
        {/* Grab bar — tap toggles size, hold + drag up expands, drag down closes */}
        <div
          role="separator"
          aria-label="Tarik ke atas untuk besarkan, tarik ke bawah untuk tutup"
          onPointerDown={onSheetDown}
          onPointerMove={onSheetMove}
          onPointerUp={onSheetUp}
          onPointerCancel={onSheetUp}
          onDoubleClick={() => setExpanded((v) => !v)}
          className="shrink-0 pt-2.5 pb-1 px-4 flex flex-col items-center gap-1 cursor-grab active:cursor-grabbing touch-none select-none"
          style={{ paddingTop: "calc(10px + env(safe-area-inset-top) * 0.15)" }}
        >
          <span className="w-11 h-1.5 rounded-full" style={{ background: "var(--border-strong)" }} aria-hidden="true" />
          <span className="t-100 text-[var(--text-muted)]">
            {expanded ? "Tarik ke bawah untuk tutup" : "Tahan & tarik ke atas untuk besarkan"}
          </span>
        </div>

        <header className="px-4 pb-3 pt-1 border-b border-[var(--border-soft)] flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full grid place-items-center shrink-0 ai-spark-dot">
              <Icon name="sparkles" size={16} />
            </span>
            <div className="min-w-0">
              <div className="t-400 font-extrabold truncate flex items-center gap-2">
                Edura AI
                <span className={`w-2 h-2 rounded-full shrink-0 ${ready ? "bg-[var(--ok)]" : "bg-[var(--warn)]"}`} aria-hidden="true" />
              </div>
              <div className="t-200 text-[var(--text-muted)] truncate">
                {activeAgent ? activeAgent.name : "Asisten sekolah"} · {aiAccess.label}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isPrivileged && (
              <button type="button" onClick={() => setShowAgents((v) => !v)} aria-expanded={showAgents} className="glass-tile px-3 py-2 rounded-full t-200 font-bold cursor-pointer flex items-center gap-1 min-h-[40px]">
                <Icon name="bot" size={14} /> Agen
              </button>
            )}
            <button type="button" onClick={clearAiChat} className="glass-tile px-3 py-2 rounded-full t-200 font-bold cursor-pointer min-h-[40px]">
              Bersihkan
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Tutup chat" className="w-10 h-10 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0">
              <Icon name="close" size={15} />
            </button>
          </div>
        </header>

      {isPrivileged && showAgents && (
        <div className="px-4 py-3 border-b border-[var(--border-soft)] space-y-2 bg-[var(--surface-3)]">
          <label className="t-200 font-bold text-[var(--text-muted)] block" htmlFor="agent-select">
            Pilih agen
          </label>
          <div id="agent-select" className="space-y-1.5">
            {agentOptions.map((opt) => {
              const agent = aiAgents.find((a) => a.id === opt.value);
              const chosen = agent.id === selectedAgentId;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => setSelectedAgentId(agent.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl t-300 flex items-center justify-between gap-2 cursor-pointer ${
                    chosen ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "glass-tile"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="font-extrabold block truncate">{agent.name}</span>
                    <span className={`t-200 block truncate ${chosen ? "" : "text-[var(--text-muted)]"}`}>{agent.tag || "Agen sekolah"}</span>
                  </span>
                  {chosen && <Icon name="check" size={14} />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div ref={scrollerRef} className="flex-1 overflow-y-auto p-4 space-y-3 scroll-thin overscroll-contain">
        <p className="t-200 text-[var(--text-muted)] px-1" role="status">
          {pageNotice || `Halaman sekarang: ${routeLabel(liveRoute)}`}
          {routeDesc(liveRoute) ? ` · ${routeDesc(liveRoute)}` : ""}
        </p>
        {aiChatMessages.map((m) => (
          <div key={m.id} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 t-300 leading-relaxed ${
                m.sender === "user" ? "bg-[var(--accent)] text-[var(--accent-ink)] font-semibold" : "ai-bubble"
              }`}
            >
              {m.photoUrl && <img src={m.photoUrl} alt="Lampiran" className="w-full max-h-36 object-cover rounded-xl mb-2" />}
              {m.url && (
                <span className={`t-200 inline-flex items-center gap-1 mb-1.5 px-2 py-0.5 rounded-full ${m.sender === "user" ? "bg-black/15" : "glass-tile"}`}>
                  <Icon name="link" size={11} /> {m.url}
                </span>
              )}
              <div className="space-y-1">
                <RichText text={m.text || ""} />
              </div>

              {m.error && (
                <p className="mt-2 badge badge-warn">
                  <Icon name="alert" size={12} /> {m.error}
                </p>
              )}
              {m.notice && <p className="mt-2 t-200 text-[var(--text-muted)]">{m.notice}</p>}

              {m.nav && (
                <button
                  type="button"
                  onClick={() => navigate?.(m.nav)}
                  className="btn btn-ghost btn-sm mt-2"
                >
                  <Icon name="arrowUpRight" size={13} /> {routeLabel(m.nav)}
                </button>
              )}

              {m.draftAction && (
                <div className="mt-2.5 p-3 rounded-xl inset space-y-1.5">
                  <div className="t-200 font-extrabold uppercase tracking-wide fg-ok">Draft pengumuman</div>
                  <div className="t-300 font-extrabold">{m.draftAction.title}</div>
                  <div className="t-200 text-[var(--text-muted)]">
                    Target: {m.draftAction.target} · {m.draftAction.schedule}
                  </div>
                  {m.draftAction.photoUrl && <img src={m.draftAction.photoUrl} alt="Draft" className="w-full h-24 object-cover rounded-lg" />}
                  <button
                    type="button"
                    disabled={m.published}
                    onClick={() => publishDraft(m.id, m.draftAction)}
                    className="btn btn-primary w-full mt-1 btn-sm"
                  >
                    {m.published ? "Sudah diterbitkan" : "Terbitkan"}
                  </button>
                  {m.published && (
                    <button type="button" onClick={() => navigate?.("/pengumuman")} className="t-200 font-bold text-[var(--accent)] cursor-pointer">
                      Lihat di Acara &amp; Pengumuman →
                    </button>
                  )}
                </div>
              )}

              {m.sender === "ai" && m.latencyMs > 0 && (
                <div className="t-100 text-[var(--text-faint)] mt-2">Edura · {m.latencyMs} ms</div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="glass-tile rounded-2xl px-3.5 py-3 space-y-2" role="status" aria-live="polite" aria-label="Edura sedang menjawab">
            <div className="flex gap-1 mb-1" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] typing-dot" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
            <Skeleton h={10} w="88%" />
            <Skeleton h={10} w="72%" />
            <Skeleton h={10} w="45%" />
          </div>
        )}
      </div>

      <form onSubmit={send} className="p-3.5 border-t border-[var(--border-soft)] space-y-2.5" style={{ paddingBottom: "calc(14px + env(safe-area-inset-bottom))" }}>
        {urlOpen && (
          <div className="flex gap-2 anim-slide-down">
            <input
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  attachUrl();
                }
              }}
              placeholder="https://contoh.sch.id/berita"
              aria-label="URL tautan"
              data-autofocus
              className="flex-1 glass-input rounded-full px-4 py-2.5 t-300 min-w-0"
            />
            <button type="button" onClick={attachUrl} className="btn btn-primary btn-sm shrink-0">
              Ambil
            </button>
          </div>
        )}

        {pendingUrl && (
          <div className="flex items-center justify-between gap-2 glass-tile px-2.5 py-2">
            <span className="t-300 truncate flex items-center gap-1.5 min-w-0">
              <Icon name={pendingUrl.loading ? "loader" : pendingUrl.error ? "alert" : "link"} size={12} />
              <span className="truncate">{pendingUrl.loading ? "Mengambil tautan…" : pendingUrl.error ? `${pendingUrl.url} — ${pendingUrl.error}` : `${pendingUrl.title} (${pendingUrl.length} karakter)`}</span>
            </span>
            {!pendingUrl.loading && (
              <button type="button" onClick={() => setPendingUrl(null)} className="t-200 font-bold fg-danger cursor-pointer shrink-0">
                Hapus
              </button>
            )}
          </div>
        )}
        {photoUrl && (
          <div className="flex items-center justify-between gap-2 glass-tile px-2.5 py-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <img src={photoUrl} alt="Preview" className="w-8 h-8 rounded-lg object-cover shrink-0" />
              <span className="t-200 truncate">Foto siap dilampirkan</span>
            </div>
            <button type="button" onClick={() => setPhotoUrl("")} className="t-200 font-bold fg-danger cursor-pointer">
              Hapus
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <label className="w-10 h-10 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0" title="Lampirkan foto">
            <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
            <Icon name="image" size={16} />
          </label>
          <button
            type="button"
            onClick={() => setUrlOpen((v) => !v)}
            aria-expanded={urlOpen}
            className={`w-10 h-10 rounded-full glass-tile grid place-items-center cursor-pointer shrink-0 ${pendingUrl?.url ? "fg-ok" : ""}`}
            title="Ambil isi tautan"
            aria-label="Ambil isi tautan"
          >
            <Icon name="link" size={16} />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={canWrite ? "Tulis pesan atau perintah" : "Tulis pertanyaan"}
            aria-label="Pesan untuk Edura"
            className="flex-1 glass-input rounded-full px-4 py-2.5 t-300 min-w-0"
          />
          <button type="submit" disabled={loading} className="btn btn-primary btn-sm px-4 shrink-0">
            {loading ? "…" : "Kirim"}
          </button>
        </div>
        {lastPrompt && (
          <button type="button" onClick={retryLast} className="t-200 font-bold text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer">
            Ulangi pertanyaan terakhir
          </button>
        )}
      </form>
    </div>
    </>
  );
}
