import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import { RichText } from "../components/RichText";
import { Skeleton } from "../components/Skeleton";
import Icon from "../components/Icon";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { chatKindLabel, normalizeChatId, validateChatId } from "../lib/telegramChat";
import { BOT_COMMANDS_ROLE, botDeepLink, channelLink } from "../lib/tgLink";
import { api } from "../lib/api";

const BOT_MENU = [
  { label: "Cek Absen Anak", prompt: "Ringkas absensi hari ini" },
  { label: "Tugas Hari Ini", prompt: "Tugas aktif apa saja hari ini?" },
  { label: "Daftar Akun Wali / Guru", prompt: "Bagaimana cara daftar akun wali murid?" },
  { label: "Buat Akun TV Sekolah", action: "tv" },
  { label: "Info Channel Sekolah", prompt: "Info sekolah terbaru apa saja?" },
  { label: "Tanya Edura AI", prompt: "Halo Edura, apa yang bisa kamu bantu?" },
];

export default function IntegrasiPage({ navigate }) {
  const {
    lang,
    school,
    tvAccounts,
    createTvAccount,
    updateTvAccount,
    removeTvAccount,
    askEduraAi,
    toast,
    telegram,
    connectTelegram,
    requestTelegramLink,
    fetchTelegramLinkStatus,
    unlinkTelegram,
    setupTelegramWebhook,
    pollTelegram,
    saveTelegramChatId,
    reportTelegramDisconnect,
    role,
    user,
  } = useEdura();
  const t = useT(lang);

  const [botChat, setBotChat] = useState([
    { from: "bot", text: `Halo! Saya bot resmi **${school.shortName}** (${school.botUsername}).\nPilih menu di bawah untuk cek absensi, buat akun TV, atau tanya Edura.` },
  ]);
  const [botBusy, setBotBusy] = useState(false);
  const [tvLabel, setTvLabel] = useState("TV Ruang Guru");
  const [tvUser, setTvUser] = useState("tv.guru09");
  const [tgToken, setTgToken] = useState("");
  const [tgBusy, setTgBusy] = useState(false);
  const [tgError, setTgError] = useState("");
  const [chatId, setChatId] = useState(telegram.chatId || "");
  const [chatError, setChatError] = useState("");
  const chatCheck = validateChatId(chatId);
  const [hydratedChat, setHydratedChat] = useState(false);
  // Telegram status loads after mount: fill the field once from the server and
  // keep it updated when the primary channel changes from another device.
  useEffect(() => {
    if (!hydratedChat && telegram.chatId) {
      setChatId(telegram.chatId);
      setHydratedChat(true);
    } else if (hydratedChat && telegram.chatId && telegram.chatId !== chatId && !chatId) {
      setChatId(telegram.chatId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [telegram.chatId, hydratedChat]);
  useEffect(() => {
    if (!dataChat && telegram.dataChatId) setDataChat(telegram.dataChatId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [telegram.dataChatId]);
  const [chatBusy, setChatBusy] = useState(false);
  const [dataChat, setDataChat] = useState(telegram.dataChatId || "");
  const [hookBusy, setHookBusy] = useState(false);
  const [pollBusy, setPollBusy] = useState(false);
  const [linkState, setLinkState] = useState({ loading: true, linked: false, link: null, botUsername: telegram.botUsername || "", channel: telegram.channel || "" });
  const [linkTicket, setLinkTicket] = useState(null);
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkCopied, setLinkCopied] = useState("");
  const [channelInput, setChannelInput] = useState(telegram.channel || "");
  const [channelBusy, setChannelBusy] = useState(false);
  const [outbox, setOutbox] = useState([]);
  const [outboxBusy, setOutboxBusy] = useState(false);

  const loadOutbox = async () => {
    setOutboxBusy(true);
    try {
      const res = await api.telegramOutbox(12);
      if (res?.ok && Array.isArray(res.items)) setOutbox(res.items);
    } catch { /* ignore */ }
    setOutboxBusy(false);
  };

  const loadLinkStatus = async () => {
    const data = await fetchTelegramLinkStatus();
    if (data?.ok) {
      setLinkState({
        loading: false,
        linked: Boolean(data.linked),
        link: data.link || null,
        botUsername: data.botUsername || telegram.botUsername || "",
        channel: data.channel || telegram.channel || "",
      });
      if (data.channel && !channelInput) setChannelInput(data.channel);
    } else {
      setLinkState((s) => ({ ...s, loading: false }));
    }
  };

  useEffect(() => {
    loadLinkStatus();
    if (["owner", "edura_admin", "admin"].includes(role)) loadOutbox();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While a link code is open, poll so the button flips to "terkait" as soon as
  // the user presses Start in Telegram.
  useEffect(() => {
    if (!linkTicket) return undefined;
    const timer = setInterval(async () => {
      const data = await fetchTelegramLinkStatus();
      if (data?.ok && data.linked) {
        setLinkState({ loading: false, linked: true, link: data.link, botUsername: data.botUsername || "", channel: data.channel || "" });
        setLinkTicket(null);
        toast("Akun Telegram berhasil dikaitkan!", "ok");
      }
    }, 3000);
    const expiry = setTimeout(() => setLinkTicket(null), Math.max(1000, linkTicket.expiresAt - Date.now()));
    return () => {
      clearInterval(timer);
      clearTimeout(expiry);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkTicket?.code]);

  const startLink = async () => {
    setLinkBusy(true);
    const data = await requestTelegramLink();
    setLinkBusy(false);
    if (data?.ok) {
      setLinkTicket(data);
      setLinkState((s) => ({ ...s, botUsername: data.botUsername || s.botUsername, channel: data.channel || s.channel }));
    }
  };

  const copyText = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      setLinkCopied(label);
      setTimeout(() => setLinkCopied(""), 1800);
    } catch {
      toast("Gagal menyalin. Salin manual: " + value, "warn");
    }
  };

  const saveChannel = async (e) => {
    e.preventDefault();
    setChannelBusy(true);
    const res = await fetch("/api/telegram/channel", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ channel: channelInput }),
    }).catch(() => null);
    setChannelBusy(false);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (data.ok) {
      setLinkState((s) => ({ ...s, channel: data.channel }));
      setChannelInput(data.channel);
      toast(data.channel ? "Channel sekolah disimpan." : "Channel sekolah dikosongkan.", "ok");
    } else {
      toast(data.error || "Gagal menyimpan channel.", "warn");
    }
  };

  const tapBotMenu = async (item) => {
    setBotChat((c) => [...c, { from: "user", text: item.label }]);
    if (item.action === "tv") {
      const acc = createTvAccount(tvLabel, tvUser);
      setBotChat((c) => [
        ...c,
        {
          from: "bot",
          text: `Akun **TV Sekolah** dibuat.\n• Username: \`${acc.username}\`\n• Token: \`${acc.token}\`\nBuka halaman **/tv** di browser Smart TV lalu masukkan token tersebut.`,
        },
      ]);
      return;
    }
    setBotBusy(true);
    const res = await askEduraAi({ prompt: item.prompt, mode: "bubble", pageContext: "Bot Telegram" });
    setBotChat((c) => [...c, { from: "bot", text: res.text, via: res.via }]);
    setBotBusy(false);
  };

  const handleCreateTv = (e) => {
    e.preventDefault();
    if (!tvUser.trim()) {
      toast("Username TV wajib diisi.", "warn");
      return;
    }
    createTvAccount(tvLabel.trim() || "TV Sekolah", tvUser.trim());
  };

  const submitTelegram = async (e) => {
    e.preventDefault();
    setTgError("");
    setTgBusy(true);
    const ok = await connectTelegram(tgToken);
    setTgBusy(false);
    if (ok) {
      setTgToken("");
      setBotChat((c) => [...c, { from: "bot", text: "Bot berhasil tersambung ke Telegram. Notifikasi wali murid sekarang aktif." }]);
    } else {
      setTgError("Token ditolak. Pastikan token BotFather lengkap.");
    }
  };

  return (
    <AppShell route="/integrasi" navigate={navigate} title={t("integrasiTitle")} subtitle={t("integrasiSub")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <section className="lg:col-span-6 glass-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-500 font-extrabold">Bot Telegram</h2>
            <span className={`badge ${telegram.connected ? "badge-ok" : "badge-muted"}`}>
              {telegram.connected ? telegram.botUsername : "belum tersambung"}
            </span>
          </div>

          <form onSubmit={submitTelegram} className="glass-tile p-3.5 space-y-2.5">
            <label htmlFor="tg-token" className="t-300 font-bold block">
              Token BotFather
            </label>
            <div className="flex gap-2">
              <input
                id="tg-token"
                type="password"
                value={tgToken}
                onChange={(e) => setTgToken(e.target.value)}
                placeholder="123456789:AA…"
                className="flex-1 glass-input rounded-2xl px-4 py-2.5 t-300 mono min-w-0"
              />
              <button type="submit" disabled={tgBusy} className="btn btn-primary btn-sm shrink-0">
                {tgBusy ? "Memeriksa…" : telegram.connected ? "Ganti" : "Sambung"}
              </button>
            </div>
            <p className="t-200 text-[var(--text-muted)]">
              Token dikirim ke server dan diverifikasi lewat Telegram <code className="mono">getMe</code> — bot baru dianggap tersambung bila Telegram menerimanya.
            </p>
            {tgError && (
              <p role="alert" className="badge badge-danger">
                {tgError}
              </p>
            )}
            {telegram.connected && (
              <button type="button" onClick={reportTelegramDisconnect} className="t-200 font-bold fg-danger cursor-pointer">
                Simulasi bot terputus (kirim peringatan ke owner)
              </button>
            )}
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const check = validateChatId(chatId);
              if (!check.ok) {
                setChatError(check.error);
                return;
              }
              setChatError("");
              setChatId(check.value);
              setChatBusy(true);
              await saveTelegramChatId(check.value);
              setChatBusy(false);
            }}
            className="glass-tile p-3.5 space-y-2.5"
          >
            <label htmlFor="tg-chat" className="t-300 font-bold block">
              Channel / chat ID penerima pengingat
            </label>
            <div className="flex gap-2">
              <input
                id="tg-chat"
                type="text"
                value={chatId}
                onChange={(e) => {
                  setChatId(e.target.value);
                  setChatError("");
                }}
                onBlur={() => {
                  const check = validateChatId(chatId);
                  if (check.ok && check.value && check.value !== chatId) setChatId(check.value);
                }}
                placeholder="@sdnceng09 atau -1001234567890"
                aria-invalid={chatError ? "true" : undefined}
                aria-describedby="tg-chat-hint"
                className="flex-1 glass-input rounded-2xl px-4 py-2.5 t-300 mono min-w-0"
              />
              <button type="submit" disabled={chatBusy || (chatId.trim() !== "" && !chatCheck.ok)} className="btn btn-primary btn-sm shrink-0">
                {chatBusy ? "Menyimpan…" : "Simpan"}
              </button>
            </div>
            {chatError || (chatId.trim() && !chatCheck.ok) ? (
              <p role="alert" className="badge badge-danger w-full justify-start py-2 px-3 whitespace-normal text-left">
                <Icon name="alert" size={12} className="shrink-0" />
                <span>{chatError || chatCheck.error}</span>
              </p>
            ) : chatId.trim() && chatCheck.ok ? (
              <p className="badge badge-ok">
                {chatCheck.kind === "channel" ? "Channel" : chatCheck.kind === "group" ? "Grup / chatroom" : "Chat pribadi"}: <span className="mono">{chatCheck.value}</span>
              </p>
            ) : null}
            <p id="tg-chat-hint" className="t-200 text-[var(--text-muted)]">
              <strong className="text-[var(--text-main)]">Channel</strong> pakai <code className="mono">@username</code> (contoh <code className="mono">@sdnceng09</code>).{" "}
              <strong className="text-[var(--text-main)]">Grup / chatroom</strong> pakai angka negatif — supergroup <code className="mono">-100…</code> (mis. <code className="mono">-1001234567890</code>),
              grup biasa seperti yang ditunjukkan bot lewat <code className="mono">/id</code> (mis. <code className="mono">-5312180288</code>).{" "}
              Penjadwal mengirim pengingat tugas (H-1 19.00 dan 06.00 WIB) ke channel ini; tanpa chat ID pengingat hanya masuk daftar notifikasi dengan status gagal.
            </p>
          </form>

          <div className="glass-tile p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="t-300 font-extrabold block">Ambil data murid dari grup Telegram</span>
              <span className={`badge ${telegram.webhookUrl ? "badge-ok" : "badge-muted"}`}>{telegram.webhookUrl ? "webhook aktif" : "belum aktif"}</span>
            </div>
            <p className="t-200 text-[var(--text-muted)]">
              Letak bot dalam grup khas (pendiri &amp; petinggi). Dari grup itu kepsek / wakil sekolah taip <code className="mono">/murid</code> dengan satu baris satu murid:
              <br />
              <code className="mono">Nama | Kelas | Nama Wali | Hubungan | No HP | TTL</code>
              <br />
              Bot terus cipta murid, QR acak, dan <strong>akaun wali murid</strong> (email + sandi) yang dihantar balik ke grup.
            </p>
            <ol className="t-200 text-[var(--text-muted)] list-decimal pl-4 space-y-1">
              <li>Buka Telegram, buat grup baru (contoh “Pendiri &amp; Petinggi Sekolah”).</li>
              <li>Tambah bot {telegram.botUsername || "sekolah"} ke grup.</li>
              <li>
                Dari dalam grup, hantar <code className="mono">/owner {telegram.ownerCode || "KODE"}</code> untuk mendaftarkan grup sebagai grup data.
              </li>
              <li>Taip <code className="mono">/murid</code> diikuti senarai murid, atau <code className="mono">/id</code> untuk lihat chat ID.</li>
            </ol>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[160px]">
                <label htmlFor="tg-data-chat" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Chat ID grup data (opsional)</label>
                <input
                  id="tg-data-chat"
                  value={dataChat}
                  onChange={(e) => setDataChat(e.target.value)}
                  onBlur={() => {
                    const check = validateChatId(dataChat);
                    if (check.ok && check.value && check.value !== dataChat) setDataChat(check.value);
                  }}
                  placeholder="-1001234567890 atau -5312180288 (dari /id bot)"
                  className="w-full glass-input rounded-xl px-3.5 py-2.5 t-200 mono"
                />
                {dataChat.trim() && !validateChatId(dataChat).ok && (
                  <p role="alert" className="t-200 fg-danger mt-1.5">{validateChatId(dataChat).error}</p>
                )}
              </div>
              <button
                type="button"
                onClick={async () => {
                  setHookBusy(true);
                  await setupTelegramWebhook(dataChat.trim());
                  setHookBusy(false);
                }}
                disabled={hookBusy || !telegram.connected || (dataChat.trim() !== "" && !validateChatId(dataChat).ok)}
                className="btn btn-primary btn-sm"
              >
                {hookBusy ? "Mendaftar…" : telegram.webhookUrl ? "Perbarui webhook" : "Aktifkan webhook"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  setPollBusy(true);
                  await pollTelegram();
                  setPollBusy(false);
                }}
                disabled={pollBusy || !telegram.connected}
                className="btn btn-ghost btn-sm"
              >
                {pollBusy ? "Memeriksa…" : "Periksa pesan bot"}
              </button>
            </div>
            {telegram.ownerCode && (
              <p className="t-200 text-[var(--text-muted)]">
                Kode owner: <span className="mono font-bold">{telegram.ownerCode}</span>
                {telegram.ownerChats?.length ? ` · grup terdaftar: ${telegram.ownerChats.join(", ")}` : " · belum ada grup terdaftar"}
              </p>
            )}
          </div>

          <div className="glass-tile p-3.5 space-y-2.5 max-h-[260px] overflow-y-auto scroll-thin" aria-live="polite">
            {botChat.map((m, i) => (
              <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-2xl px-3.5 py-2 t-300 whitespace-pre-line ${m.from === "user" ? "bg-[var(--accent)] text-[var(--accent-ink)] font-bold" : "inset"}`}>
                  <RichText text={m.text} />
                  {m.via && <span className="t-100 text-[var(--text-faint)] block mt-1">{m.via}</span>}
                </div>
              </div>
            ))}
            {botBusy && (
              <div className="inset rounded-2xl px-3.5 py-2.5 space-y-1.5" role="status">
                <Skeleton h={9} w="78%" />
                <Skeleton h={9} w="52%" />
              </div>
            )}
          </div>

          <div className="glass-tile p-3.5 space-y-3" data-tour="tg-link">
            <div className="flex items-center justify-between gap-2">
              <span className="t-300 font-extrabold block">Kaitkan akun Telegram</span>
              <span className={`badge ${linkState.linked ? "badge-ok" : "badge-muted"}`}>
                {linkState.linked ? "terkait" : linkState.loading ? "memuat…" : "belum terkait"}
              </span>
            </div>
            <p className="t-200 text-[var(--text-muted)]">
              Setiap akun punya tautan sendiri. Setelah dikaitkan, bot Telegram menampilkan data sesuai peranmu — absensi, tugas, nilai anak, sampai tanya Edura AI — dan kamu bisa memakai perintah yang sama lewat chat pribadi bot.
            </p>

            {linkState.linked ? (
              <div className="space-y-2.5">
                <div className="inset rounded-2xl p-3 space-y-1">
                  <p className="t-200 font-bold">
                    Terkait sebagai <span className="mono">{linkState.link?.username ? `@${linkState.link.username}` : linkState.link?.chatId}</span>
                  </p>
                  <p className="t-100 text-[var(--text-muted)]">
                    {user?.name || user?.email} · {linkState.link?.linkedAt ? new Date(linkState.link.linkedAt).toLocaleString("id-ID") : "-"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {linkState.botUsername && (
                    <a href={botDeepLink(linkState.botUsername)} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                      <Icon name="send" size={13} /> Buka chat bot
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      if (await unlinkTelegram()) {
                        setLinkState((s) => ({ ...s, linked: false, link: null }));
                        setLinkTicket(null);
                      }
                    }}
                    className="btn btn-ghost btn-sm"
                  >
                    Lepas tautan
                  </button>
                </div>
              </div>
            ) : !linkState.botUsername ? (
              <p className="t-200 badge badge-warn w-full justify-start py-2 px-3 whitespace-normal text-left">
                <Icon name="alert" size={12} className="shrink-0" />
                <span>Bot Telegram belum tersambung. Masukkan token BotFather di atas dulu, lalu tombol kaitkan muncul di sini.</span>
              </p>
            ) : linkTicket ? (
              <div className="space-y-2.5">
                <p className="t-200">
                  Tekan tombol di bawah — Telegram terbuka, lalu tekan <strong>Start</strong>. Akunmu langsung terkait.
                </p>
                <a href={linkTicket.deepLink} target="_blank" rel="noreferrer" className="btn btn-primary w-full">
                  <Icon name="send" size={14} /> Buka bot &amp; tekan Start
                </a>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="t-200 text-[var(--text-muted)]">Atau kirim manual:</span>
                  <code className="mono t-200 font-bold">/kaitkan {linkTicket.code}</code>
                  <button type="button" onClick={() => copyText(`/kaitkan ${linkTicket.code}`, "kode")} className="btn btn-ghost btn-sm">
                    {linkCopied === "kode" ? "Tersalin" : "Salin kode"}
                  </button>
                </div>
                <p className="t-100 text-[var(--text-muted)]">
                  Kode berlaku 15 menit · menunggu kamu menekan Start… (halaman ini otomatis berubah begitu terkait)
                </p>
              </div>
            ) : (
              <button type="button" onClick={startLink} disabled={linkBusy} className="btn btn-primary w-full">
                <Icon name="send" size={14} /> {linkBusy ? "Menyiapkan…" : "Kaitkan akun Telegram"}
              </button>
            )}

            <div className="pt-2 border-t border-[var(--border-inset)] space-y-2">
              <p className="t-200 font-bold text-[var(--text-muted)]">Perintah bot untuk peranmu</p>
              <div className="flex flex-wrap gap-1.5">
                {(BOT_COMMANDS_ROLE[role] || BOT_COMMANDS_ROLE.wali_murid).map((c) => (
                  <span key={c} className="badge badge-muted mono t-100">{c}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="glass-tile p-3.5 space-y-2.5">
            <span className="t-300 font-extrabold block">Channel sekolah (pengumuman)</span>
            {linkState.channel ? (
              <div className="flex flex-wrap items-center gap-2">
                <a href={channelLink(linkState.channel)} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                  <Icon name="send" size={13} /> Gabung channel @{linkState.channel}
                </a>
                <span className="t-200 text-[var(--text-muted)]">Pengumuman &amp; info sekolah disiarkan di sini.</span>
              </div>
            ) : (
              <p className="t-200 text-[var(--text-muted)]">
                Belum ada channel. Admin bisa mengisi username channel di bawah (atau isi chat ID <code className="mono">@username</code> di form atas).
              </p>
            )}
            {["owner", "edura_admin", "admin"].includes(role) && (
              <form onSubmit={saveChannel} className="flex gap-2">
                <input
                  type="text"
                  value={channelInput}
                  onChange={(e) => setChannelInput(e.target.value)}
                  placeholder="username channel, contoh sdnceng09"
                  aria-label="Username channel sekolah"
                  className="flex-1 glass-input rounded-2xl px-4 py-2.5 t-300 mono min-w-0"
                />
                <button type="submit" disabled={channelBusy} className="btn btn-ghost btn-sm shrink-0">
                  {channelBusy ? "Menyimpan…" : "Simpan"}
                </button>
              </form>
            )}
          </div>

          <div className="space-y-2">
            <span className="t-200 font-bold uppercase tracking-wide text-[var(--text-muted)]">Keyboard bot interaktif</span>
            <div className="grid grid-cols-2 gap-2">
              {BOT_MENU.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => tapBotMenu(item)}
                  disabled={botBusy}
                  className="glass-tile py-3 px-3 rounded-xl t-200 font-bold flex items-center justify-between gap-2 cursor-pointer text-left min-h-[44px]"
                >
                  <span className="min-w-0 truncate">{item.label}</span>
                  <Icon name="arrowUpRight" size={13} />
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleCreateTv} className="glass-tile p-3.5 space-y-2.5">
            <span className="t-300 font-extrabold block">Buat akun TV sekolah</span>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" value={tvLabel} onChange={(e) => setTvLabel(e.target.value)} placeholder="Nama display" aria-label="Nama display TV" className="glass-input rounded-xl px-3 py-2.5 t-200" />
              <input type="text" value={tvUser} onChange={(e) => setTvUser(e.target.value)} placeholder="username.tv" aria-label="Username TV" className="glass-input rounded-xl px-3 py-2.5 t-200 mono" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary btn-sm flex-1">
                <Icon name="plus" size={14} /> Generate akun TV
              </button>
              <button type="button" onClick={() => navigate("/tv")} className="btn btn-ghost btn-sm">
                Buka /tv
              </button>
            </div>
          </form>
        </section>

        <section className="lg:col-span-6 glass-card p-5 space-y-4">
          {["owner", "edura_admin", "admin"].includes(role) && (
            <div className="glass-tile p-3.5 space-y-2.5" data-tour="tg-outbox">
              <div className="flex items-center justify-between gap-2">
                <span className="t-300 font-extrabold block">Notifikasi Telegram terbaru</span>
                <button type="button" onClick={loadOutbox} disabled={outboxBusy} className="btn btn-ghost btn-sm">
                  {outboxBusy ? "Memuat…" : "Segarkan"}
                </button>
              </div>
              <p className="t-200 text-[var(--text-muted)]">
                Event absensi, pengumuman, nilai, tugas, kegiatan, dan surat izin dikirim otomatis ke chat pribadi akun yang tertaut (sesuai peran). Gagal kirim dicoba ulang otomatis.
              </p>
              {outbox.length === 0 ? (
                <p className="t-200 text-[var(--text-muted)]">Belum ada riwayat pengiriman pribadi.</p>
              ) : (
                <div className="max-h-[200px] overflow-y-auto scroll-thin space-y-1.5">
                  {outbox.map((o) => (
                    <div key={o.id} className="flex items-center justify-between gap-2 inset rounded-xl px-3 py-2">
                      <span className="min-w-0">
                        <span className="t-200 font-bold block truncate">{o.kind} → {o.chatId}</span>
                        <span className="t-100 text-[var(--text-muted)] block truncate">
                          {o.error ? o.error : o.sentAt ? new Date(o.sentAt).toLocaleString("id-ID") : o.createdAt ? new Date(o.createdAt).toLocaleString("id-ID") : "-"}
                        </span>
                      </span>
                      <span className={`badge ${o.status === "terkirim" ? "badge-ok" : o.status === "gagal" ? "badge-danger" : "badge-warn"}`}>
                        {o.status === "terkirim" ? "terkirim" : o.status === "gagal" ? "gagal" : "menunggu"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <h2 className="t-500 font-extrabold">WhatsApp</h2>
            <span className="badge badge-muted">Segera hadir</span>
          </div>

          <div className="luminous-hero p-5 flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-white p-3.5 rounded-3xl shrink-0 grid place-items-center" aria-hidden="true">
              <svg width="84" height="84" viewBox="0 0 84 84" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="waGrad" x1="14" y1="10" x2="70" y2="74" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#25D366" />
                    <stop offset="1" stopColor="#128C7E" />
                  </linearGradient>
                </defs>
                <circle cx="42" cy="42" r="30" fill="url(#waGrad)" />
                <path d="M42 22c-11.046 0-20 8.954-20 20 0 3.526.917 6.837 2.524 9.708L22 62l10.61-2.45A19.9 19.9 0 0 0 42 62c11.046 0 20-8.954 20-20s-8.954-20-20-20Z" fill="#fff" />
                <path d="M35.5 31.8c-.5-1.1-1-1.1-1.5-1.1h-1.3c-.5 0-1.2.2-1.8.9-.6.7-2.4 2.3-2.4 5.6s2.4 6.5 2.8 7c.3.4 4.7 7.2 11.4 10.1 5.6 2.4 6.7 1.9 7.9 1.8 1.2-.1 3.9-1.6 4.5-3.1.6-1.6.6-2.9.4-3.2-.2-.3-.6-.4-1.3-.8-.7-.3-3.9-1.9-4.5-2.2-.6-.2-1-.3-1.5.3-.4.6-1.7 2.1-2.1 2.6-.4.4-.8.5-1.4.2-.7-.3-2.8-1-5.3-3.3-2-1.7-3.3-3.9-3.7-4.6-.4-.6 0-1 .3-1.3.3-.3.7-.8 1-1.2.3-.4.5-.7.7-1.2.2-.5.1-.9-.1-1.3-.1-.3-1.4-3.5-2-4.8Z" fill="#25D366" />
                <circle cx="62" cy="22" r="10" fill="#fff" />
                <path d="M58.5 22.4a3.5 3.5 0 1 1 6.9 1.2l-1.5 4-2.4-1.1a3.5 3.5 0 0 1-3-4.1Z" fill="#128C7E" opacity="0.85" />
              </svg>
            </div>
            <div className="text-center sm:text-left space-y-2 min-w-0">
              <span className="badge badge-warn">Coming soon</span>
              <p className="t-300 font-bold leading-snug">
                Sambungan WhatsApp otomatis sedang disiapkan. Untuk sekarang, gunakan <strong>Bot Telegram</strong> — notifikasi, absensi, tugas, dan tanya Edura AI sudah berjalan per akun.
              </p>
              <p className="t-200 opacity-75">Form broadcast WA akan aktif otomatis setelah gateway tersedia. Tidak ada data yang terkirim sekarang.</p>
            </div>
          </div>

          <div className="glass-tile p-3.5 space-y-2">
            <span className="t-300 font-extrabold block">Sementara itu</span>
            <ul className="t-200 text-[var(--text-muted)] space-y-1.5 list-disc pl-4">
              <li>Kaitkan akun Telegram di kartu <strong>Kaitkan akun Telegram</strong> (kiri) untuk menerima info &amp; event sesuai peran.</li>
              <li>Gabung channel sekolah agar pengumuman masuk ke Telegram.</li>
              <li>Perintah bot: <code className="mono">/absen</code>, <code className="mono">/tugas</code>, <code className="mono">/nilai</code>, <code className="mono">/anak</code>, <code className="mono">/tanya</code>.</li>
            </ul>
          </div>

          <div className="glass-tile p-3.5 space-y-2">
            <span className="t-300 font-extrabold block">Akun TV terdaftar ({tvAccounts.length})</span>
            {tvAccounts.length === 0 && <p className="t-200 text-[var(--text-muted)]">Belum ada akun TV.</p>}
            {tvAccounts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[var(--border-inset)] last:border-none">
                <span className="min-w-0">
                  <span className="t-200 font-bold block truncate">{a.label}</span>
                  <span className="mono t-200 fg-ok">{a.username} · {a.token}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateTvAccount(a.id, { active: !a.active })}
                    aria-pressed={a.active}
                    className={`btn btn-sm cursor-pointer ${a.active ? "btn-primary" : "btn-ghost"}`} style={{ minWidth: 76 }}
                  >
                    {a.active ? "Aktif" : "Nonaktif"}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeTvAccount(a.id)}
                    aria-label={`Hapus akun TV ${a.username}`}
                    className="w-9 h-9 rounded-full glass-tile grid place-items-center cursor-pointer fg-danger"
                  >
                    <Icon name="trash" size={14} />
                  </button>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
