import React, { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { QrSvg } from "../components/QrSvg";
import { RichText } from "../components/RichText";
import { Skeleton } from "../components/Skeleton";
import Icon from "../components/Icon";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";
import { chatKindLabel, normalizeChatId, validateChatId } from "../lib/telegramChat";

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
    baileys,
    regeneratePairingCode,
    askEduraAi,
    toast,
    telegram,
    connectTelegram,
    setupTelegramWebhook,
    pollTelegram,
    saveTelegramChatId,
    reportTelegramDisconnect,
    createAnnouncement,
  } = useEdura();
  const t = useT(lang);

  const [botChat, setBotChat] = useState([
    { from: "bot", text: `Halo! Saya bot resmi **${school.shortName}** (${school.botUsername}).\nPilih menu di bawah untuk cek absensi, buat akun TV, atau tanya Edura.` },
  ]);
  const [botBusy, setBotBusy] = useState(false);
  const [tvLabel, setTvLabel] = useState("TV Ruang Guru");
  const [tvUser, setTvUser] = useState("tv.guru09");
  const [waChannel, setWaChannel] = useState(baileys.channels[0]);
  const [waMsg, setWaMsg] = useState("Info resmi sekolah: seluruh wali murid mohon memantau notifikasi absensi pagi sebelum 06.30.");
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

  const sendWaBroadcast = (e) => {
    e.preventDefault();
    if (waMsg.trim().length < 8) {
      toast("Pesan terlalu pendek.", "warn");
      return;
    }
    createAnnouncement({
      title: `WA · ${waChannel}`,
      target: "Semua Wali Murid",
      schedule: "Kirim Sekarang",
      body: waMsg.trim(),
      photoUrl: "",
    });
    toast(`Dicatat sebagai pengumuman (${waChannel}). WhatsApp belum tersambung — pesan tidak dikirim.`, "warn");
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
          <div className="flex items-center justify-between gap-2">
            <h2 className="t-500 font-extrabold">WhatsApp Baileys</h2>
            <span className="badge badge-warn" title="Belum ada gateway WhatsApp di server">
              belum tersambung · {baileys.status.replace("_", " ")}
            </span>
          </div>

          <div className="luminous-hero p-5 flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-white p-3 rounded-2xl shrink-0" aria-hidden="true">
              <QrSvg code={`BAILEYS:${baileys.phone}:${baileys.pairingCode}`} className="w-28 h-28" />
            </div>
            <div className="text-center sm:text-left space-y-2 min-w-0">
              <span className="t-200 font-extrabold uppercase tracking-widest opacity-75">Contoh pairing (bukan QR asli)</span>
              <div className="mono t-700 font-extrabold tracking-[0.16em]">{baileys.pairingCode}</div>
              <button type="button" onClick={regeneratePairingCode} className="btn btn-primary btn-sm">
                <Icon name="refresh" size={13} /> Refresh
              </button>
            </div>
          </div>

          <form onSubmit={sendWaBroadcast} className="space-y-3">
            <div>
              <label htmlFor="wa-channel" className="t-300 font-bold text-[var(--text-muted)] block mb-1.5">
                Target channel / grup WA
              </label>
              <GlassSelect value={waChannel} onChange={setWaChannel} options={baileys.channels} className="w-full" ariaLabel="Target channel WhatsApp" />
            </div>
            <div>
              <label htmlFor="wa-msg" className="t-300 font-bold text-[var(--text-muted)] block mb-1.5">
                Pesan update channel / grup
              </label>
              <textarea id="wa-msg" rows={3} value={waMsg} onChange={(e) => setWaMsg(e.target.value)} className="w-full glass-input rounded-2xl p-3 t-300" />
            </div>
            <button type="submit" className="btn btn-primary w-full">
              <Icon name="send" size={14} /> Catat sebagai pengumuman
            </button>
            <p className="t-200 text-[var(--text-muted)]">
              Baileys belum tersambung di server. Tombol ini mencatat pesan sebagai pengumuman dan memasukkannya ke riwayat, bukan mengirim WhatsApp sungguhan.
            </p>
          </form>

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
