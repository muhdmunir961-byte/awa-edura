import React, { useState } from "react";
import AppShell from "../components/AppShell";
import GlassSelect from "../components/GlassSelect";
import { QrSvg } from "../components/QrSvg";
import { RichText } from "../components/RichText";
import { useEdura } from "../store/eduraStore";
import { useT } from "../i18n/translations";

export default function IntegrasiPage({ navigate }) {
  const { lang, school, tvAccounts, createTvAccount, baileys, regeneratePairingCode, askEduraAi, toast, telegram, connectTelegram: connectTelegramStore, reportTelegramDisconnect } = useEdura();
  const t = useT(lang);

  const [botChat, setBotChat] = useState([
    { from: "bot", text: `Halo! Saya Bot Resmi **${school.shortName}** (${school.botUsername}).\nPilih menu keyboard di bawah untuk daftar akun, cek absensi, buat akun TV Sekolah, atau tanya Edura AI:` },
  ]);
  const [tvLabel, setTvLabel] = useState("TV Ruang Guru");
  const [tvUser, setTvUser] = useState("tv.guru09");
  const [waChannel, setWaChannel] = useState(baileys.channels[0]);
  const [tgToken, setTgToken] = useState("");
  const [waMsg, setWaMsg] = useState("Info resmi SDN CB 09 Pagi: Seluruh wali murid mohon memantau notifikasi absensi pagi sebelum 06.30.");

  const tapBotMenu = async (cmd) => {
    setBotChat((c) => [...c, { from: "user", text: cmd }]);
    if (cmd.includes("Buat Akun TV")) {
      const acc = createTvAccount(tvLabel, tvUser);
      setBotChat((c) => [
        ...c,
        {
          from: "bot",
          text: `Akun **TV Bantuan Kerajaan** berhasil dibuat!\n• Username: \`${acc.username}\`\n• Token TV: \`${acc.token}\`\nBuka halaman **/tv** di browser Smart TV untuk menampilkan absensi & statistik live.`,
        },
      ]);
      return;
    }
    if (cmd.includes("Daftar Akun")) {
      setBotChat((c) => [
        ...c,
        {
          from: "bot",
          text: "Masukkan Kode Tautan Siswa dari sekolah (contoh: `/daftar EDURA-9F2K-71A`). Setelah terverifikasi, akun Telegram langsung terhubung ke data anak sendiri saja.",
        },
      ]);
      return;
    }
    if (cmd.includes("Info Channel")) {
      setBotChat((c) => [
        ...c,
        {
          from: "bot",
          text: "Channel Telegram Resmi: **@SDNCB09_Info**\n• Pengambilan Rapor Jumat 08.00 WIB\n• Kerja Bakti Kelas 6A & 6B besok 06.30 WIB",
        },
      ]);
      return;
    }
    const ai = await askEduraAi({ prompt: cmd, mode: "bubble" });
    setBotChat((c) => [...c, { from: "bot", text: ai.text }]);
  };

  const handleCreateTv = (e) => {
    e.preventDefault();
    createTvAccount(tvLabel, tvUser);
  };

  const sendWaBroadcast = (e) => {
    e.preventDefault();
    toast(`Pesan dikirim ke ${waChannel} via antrean Baileys.`);
  };

  const connectTelegram = () => {
    connectTelegramStore(tgToken);
  };

  return (
    <AppShell route="/integrasi" navigate={navigate} title={t("integrasiTitle")} subtitle={t("integrasiSub")}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Telegram Bot OP Keyboard & Account Registration */}
        <section className="lg:col-span-6 glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-extrabold">Bot Telegram</h3>
            <span className="bg-sky-500/20 text-sky-300 text-[10.5px] font-bold px-2.5 py-1 rounded-full">
              {school.botUsername}
            </span>
          </div>

          {/* BotFather token — bot connection and user registration auth */}
          <div className="glass-tile p-3.5 space-y-2">
            <label className="block text-[11.5px] font-bold" htmlFor="tg-token">Token BotFather</label>
            <div className="flex gap-2">
              <input
                id="tg-token"
                type="password"
                value={tgToken}
                onChange={(e) => setTgToken(e.target.value)}
                placeholder="123456789:AA..."
                className="flex-1 glass-input rounded-2xl px-4 py-2.5 text-[12px] font-mono"
              />
              <button
                type="button"
                onClick={connectTelegram}
                className={`px-5 py-2.5 rounded-2xl text-[12px] font-extrabold cursor-pointer ${telegram.connected ? "bg-emerald-500/20 text-emerald-300" : "bg-[var(--accent)] text-[var(--accent-ink)]"}`}
              >
                {telegram.connected ? "Tersambung" : "Sambung"}
              </button>
            </div>
            {telegram.connected && (
              <button type="button" onClick={reportTelegramDisconnect} className="text-[10.5px] font-bold text-rose-300 hover:underline cursor-pointer">
                Simulasi bot terputus (kirim peringatan ke owner)
              </button>
            )}
          </div>

          {/* Bot Chat Screen */}
          <div className="glass-tile p-3.5 space-y-2.5 max-h-[260px] overflow-y-auto">
            {botChat.map((m, i) => (
              <div key={i} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-[12px] whitespace-pre-line ${
                    m.from === "user" ? "bg-[var(--accent)] text-[var(--accent-ink)] font-bold" : "bg-black/25 border border-white/10"
                  }`}
                >
                  <RichText text={m.text} />
                </div>
              </div>
            ))}
          </div>

          {/* OP Inline Keyboard Layout */}
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Keyboard Bot Interaktif (InlineKeyboardMarkup)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                "Cek Absen Anak",
                "Tugas Hari Ini",
                "Daftar Akun Wali / Guru",
                "Buat Akun TV Sekolah",
                "Info Channel Sekolah",
                "Tanya Edura AI",
              ].map((btn) => (
                <button
                  key={btn}
                  type="button"
                  onClick={() => tapBotMenu(btn)}
                  className="glass-tile py-2.5 px-3 rounded-xl text-[11.5px] font-bold flex items-center justify-between gap-2 hover:bg-[var(--accent)] hover:text-[var(--accent-ink)] transition cursor-pointer"
                >
                  <span>{btn}</span>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="opacity-60 shrink-0"><path d="M7 17L17 7M9 7h8v8"/></svg>
                </button>
              ))}
            </div>
          </div>

          {/* Create TV Account via Bot */}
          <form onSubmit={handleCreateTv} className="glass-tile p-3.5 space-y-2.5">
            <div className="text-[12px] font-extrabold">Buat Akun TV Sekolah (via Bot Telegram)</div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={tvLabel}
                onChange={(e) => setTvLabel(e.target.value)}
                placeholder="Nama Display TV"
                className="glass-input rounded-xl px-3 py-2 text-[12px]"
              />
              <input
                type="text"
                value={tvUser}
                onChange={(e) => setTvUser(e.target.value)}
                placeholder="Username TV"
                className="glass-input rounded-xl px-3 py-2 text-[12px] font-mono"
              />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-[var(--accent)] text-[var(--accent-ink)] py-2 rounded-full text-[12px] font-extrabold cursor-pointer">
                + Generate Akun TV
              </button>
              <button type="button" onClick={() => navigate("/tv")} className="glass-tile px-4 py-2 rounded-full text-[12px] font-bold cursor-pointer">
                Buka /tv
              </button>
            </div>
          </form>
        </section>

        {/* Right: WhatsApp Baileys Pairing Code & Channel / GC */}
        <section className="lg:col-span-6 glass-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-extrabold">WhatsApp Baileys (Pairing Code)</h3>
            </div>
            <span className="bg-amber-500/20 text-amber-300 text-[10.5px] font-bold px-2.5 py-1 rounded-full">
              TAHAP INTEGRASI
            </span>
          </div>

          <div className="luminous-hero p-5 flex flex-col sm:flex-row items-center gap-5">
            <div className="bg-white p-3 rounded-2xl shadow-xl shrink-0">
              <QrSvg code={`BAILEYS:${baileys.phone}:${baileys.pairingCode}`} className="w-32 h-32" />
            </div>
            <div className="text-center sm:text-left space-y-2">
              <span className="text-[10.5px] font-extrabold uppercase tracking-widest opacity-75">
                QR Pairing
              </span>
              <div className="text-[27px] font-mono font-extrabold tracking-[0.18em]">{baileys.pairingCode}</div>
              <button type="button" onClick={regeneratePairingCode} className="mt-1 px-4 py-2 rounded-full bg-[#0B0D11] text-white text-[11.5px] font-bold cursor-pointer">
                Refresh
              </button>
            </div>
          </div>

          <form onSubmit={sendWaBroadcast} className="space-y-3">
            <div>
              <label className="block text-[11.5px] font-bold text-[var(--text-muted)] mb-1">
                Target Channel / Grup WA (GC)
              </label>
              <GlassSelect value={waChannel} onChange={setWaChannel} options={baileys.channels} className="w-full" />
            </div>
            <div>
              <label className="block text-[11.5px] font-bold text-[var(--text-muted)] mb-1">Pesan Update Channel / GC</label>
              <textarea
                rows={3}
                value={waMsg}
                onChange={(e) => setWaMsg(e.target.value)}
                className="w-full glass-input rounded-2xl p-3 text-[12.5px]"
              />
            </div>
            <button type="submit" className="w-full bg-[var(--accent)] text-[var(--accent-ink)] py-3 rounded-full text-[12.5px] font-extrabold cursor-pointer">
              Kirim ke Channel / GC (Antrean Baileys)
            </button>
          </form>

          <div className="glass-tile p-3.5 space-y-2">
            <div className="text-[12px] font-extrabold">Daftar Akun TV Terdaftar ({tvAccounts.length})</div>
            {tvAccounts.map((a) => (
              <div key={a.id} className="flex items-center justify-between text-[11.5px] py-1 border-b border-white/5 last:border-none">
                <span>{a.label}</span>
                <span className="font-mono font-bold text-emerald-300">{a.username} · {a.token}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
