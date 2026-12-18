import React, { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./Icon";

/* Camera QR scanner with a banking-app viewfinder: dark mask outside the frame,
   corner brackets, animated scan line, torch toggle when the device supports it,
   and a debounce so one card is only reported once. */

const DEBOUNCE_MS = 2600;

export default function CameraQrScanner({ onCode, className = "", hint = true }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const onCodeRef = useRef(onCode);
  const lastEmitRef = useRef({ code: "", at: 0 });
  const [state, setState] = useState("idle"); // idle | requesting | running | denied | unsupported
  const [lastCode, setLastCode] = useState("");
  const [torch, setTorch] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);

  useEffect(() => {
    onCodeRef.current = onCode;
  }, [onCode]);

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setTorch(false);
  }, []);

  const readLoop = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    if (!("BarcodeDetector" in window)) {
      setState("unsupported");
      return;
    }
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const codes = await detector.detect(video);
      const raw = codes[0]?.rawValue;
      if (!raw) return;
      const now = Date.now();
      const prev = lastEmitRef.current;
      if (prev.code === raw && now - prev.at < DEBOUNCE_MS) return; // same card held in frame
      lastEmitRef.current = { code: raw, at: now };
      setLastCode(raw);
      onCodeRef.current(raw);
    } catch {
      // frame busy — keep scanning
    }
  }, []);

  const startCamera = useCallback(async () => {
    setState("requesting");
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");
      return;
    }
    const guard = setTimeout(() => {
      setState((cur) => (cur === "requesting" ? "denied" : cur));
    }, 6000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      clearTimeout(guard);
      streamRef.current = stream;
      const track = stream.getVideoTracks?.()[0];
      const caps = track?.getCapabilities?.() || {};
      setHasTorch(Boolean(caps.torch));
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState("running");
      timerRef.current = setInterval(readLoop, 320);
    } catch {
      clearTimeout(guard);
      setState("denied");
    }
  }, [readLoop]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch }] });
      setTorch((v) => !v);
    } catch {
      setHasTorch(false);
    }
  }, [torch]);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (cancelled) return;
      await startCamera();
    })();
    return () => {
      cancelled = true;
    };
  }, [startCamera]);

  const label = {
    idle: "Kamera siap",
    requesting: "Meminta izin kamera…",
    running: lastCode ? `Terbaca: ${lastCode}` : "Arahkan kartu ke dalam kotak",
    denied: "Izin kamera ditolak",
    unsupported: "Browser ini tidak punya pemindai QR otomatis",
  }[state];

  const active = state === "running" || state === "unsupported";

  return (
    <div className={`relative overflow-hidden rounded-[22px] bg-black border border-[var(--border-soft)] ${className}`} style={{ minHeight: 220 }}>
      <video
        ref={videoRef}
        muted
        playsInline
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${active ? "opacity-100" : "opacity-0"}`}
      />

      {/* Banking viewfinder: mask outside the frame + corner brackets + scan line */}
      {active && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.42)" }} />
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-[26px]"
            style={{
              width: "min(62%, 250px)",
              aspectRatio: "1 / 1",
              boxShadow: "0 0 0 200vmax rgba(0,0,0,0.42)",
              background: "transparent",
              overflow: "hidden",
            }}
          >
            <span className="absolute inset-0 rounded-[26px]" style={{ border: "1px solid rgba(255,255,255,0.28)" }} />
            <span className="corner top-0 left-0" />
            <span className="corner top-0 right-0" />
            <span className="corner bottom-0 left-0" />
            <span className="corner bottom-0 right-0" />
            {state === "running" && <span className="scanline" />}
          </div>
        </div>
      )}

      {/* Top controls */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
        <span className="badge badge-muted" style={{ background: "rgba(0,0,0,0.55)", color: "#fff", borderColor: "rgba(255,255,255,0.14)" }}>
          <span className={`w-1.5 h-1.5 rounded-full ${state === "running" ? "bg-[var(--ok)] live-dot" : "bg-[var(--warn)]"}`} aria-hidden="true" />
          {state === "running" ? "Kamera aktif" : state === "denied" ? "Kamera manual" : state === "unsupported" ? "Input manual" : "Kamera"}
        </span>
        <div className="flex items-center gap-1.5">
          {hasTorch && state === "running" && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-pressed={torch}
              aria-label={torch ? "Matikan lampu" : "Nyalakan lampu"}
              className="w-10 h-10 rounded-full grid place-items-center cursor-pointer"
              style={{ background: torch ? "var(--accent)" : "rgba(0,0,0,0.55)", color: torch ? "var(--accent-ink)" : "#fff" }}
            >
              <Icon name="sparkles" size={15} />
            </button>
          )}
          {state === "running" && (
            <button
              type="button"
              onClick={() => {
                stop();
                setState("idle");
              }}
              className="h-10 px-3.5 rounded-full cursor-pointer t-200 font-bold"
              style={{ background: "rgba(0,0,0,0.55)", color: "#fff" }}
            >
              Hentikan
            </button>
          )}
        </div>
      </div>

      {/* Idle / denied / unsupported state */}
      {(state === "idle" || state === "denied" || state === "unsupported" || state === "requesting") && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
          <div className="w-11 h-11 rounded-full grid place-items-center" style={{ background: "rgba(255,255,255,0.1)", color: "#fff" }}>
            <Icon name="camera" size={20} />
          </div>
          <p className="t-300 text-white/85 max-w-[26ch]">
            {state === "idle"
              ? "Kamera siap dipakai"
              : state === "requesting"
              ? "Meminta izin kamera…"
              : state === "denied"
              ? "Izin kamera ditolak. Aktifkan izin, atau pakai kode manual di bawah."
              : "Browser ini belum bisa memindai QR otomatis. Pakai kode manual di bawah."}
          </p>
          {state !== "unsupported" && state !== "requesting" && (
            <button type="button" onClick={startCamera} className="btn btn-primary btn-sm">
              {state === "denied" ? "Izinkan kamera" : "Mulai kamera"}
            </button>
          )}
          {state === "requesting" && (
            <span className="t-200 text-white/70 flex items-center gap-2">
              <Icon name="loader" size={13} className="animate-spin" /> menunggu izin browser
            </span>
          )}
        </div>
      )}

      {/* Bottom status bar */}
      {hint && active && (
        <div className="absolute bottom-3 left-3 right-3 text-center">
          <span
            className="inline-block t-200 font-semibold px-3 py-1.5 rounded-full max-w-full truncate"
            style={{ background: "rgba(0,0,0,0.58)", color: "rgba(255,255,255,0.92)" }}
          >
            {label}
          </span>
        </div>
      )}
    </div>
  );
}
