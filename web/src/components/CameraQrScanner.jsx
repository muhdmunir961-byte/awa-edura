import React, { useCallback, useEffect, useRef, useState } from "react";

export default function CameraQrScanner({ onCode }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const onCodeRef = useRef(onCode);
  const [state, setState] = useState("idle"); // idle | requesting | running | denied | unsupported
  const [lastCode, setLastCode] = useState("");

  useEffect(() => { onCodeRef.current = onCode; }, [onCode]);

  const stop = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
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
      if (codes[0]?.rawValue) {
        setLastCode(codes[0].rawValue);
        onCodeRef.current(codes[0].rawValue);
        setState("running");
      }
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
    }, 5000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      clearTimeout(guard);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setState("running");
      timerRef.current = setInterval(readLoop, 350);
    } catch {
      clearTimeout(guard);
      setState("denied");
    }
  }, [readLoop]);

  useEffect(() => stop, [stop]);

  useEffect(() => {
    let cancelled = false;
    const boot = async () => {
      if (cancelled) return;
      await startCamera();
    };
    boot();
    return () => { cancelled = true; };
  }, [startCamera]);

  const label = {
    idle: "Kamera siap",
    requesting: "Meminta izin kamera",
    running: lastCode ? `Terekam: ${lastCode}` : "Arahkan kartu QR",
    denied: "Izin kamera ditolak",
    unsupported: "Browser tanpa pemindai QR otomatis",
  }[state];

  return (
    <div className="relative overflow-hidden rounded-2xl bg-black border border-[var(--glass-border)] aspect-video min-h-44">
      <video ref={videoRef} muted playsInline className={`absolute inset-0 w-full h-full object-cover ${state === "running" || state === "unsupported" ? "opacity-80" : "opacity-0"}`} />

      {(state === "running" || state === "unsupported") && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-40 h-40 sm:w-48 sm:h-48 border-2 border-emerald-300/90 rounded-2xl shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" />
        </div>
      )}

      <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[10.5px] font-bold">
        <span className="bg-black/60 text-white px-2.5 py-1 rounded-full">
          {state === "running" || state === "unsupported" ? "Kamera aktif" : state === "denied" ? "Kamera manual" : "Kamera"}
        </span>
        {state === "running" && (
          <button
            type="button"
            onClick={() => { stop(); setState("idle"); }}
            className="pointer-events-auto bg-black/60 text-white px-2.5 py-1 rounded-full cursor-pointer"
          >
            Hentikan
          </button>
        )}
      </div>

      {(state === "idle" || state === "denied" || state === "unsupported" || state === "requesting") && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-4 text-center">
          <p className="text-[12px] text-white/85">{state === "idle" ? "Kamera siap dipakai" : label}</p>
          {state !== "unsupported" && (
            <button
              type="button"
              onClick={startCamera}
              className="px-5 py-2.5 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-[12px] font-extrabold cursor-pointer btn-slide"
            >
              {state === "requesting" ? "Coba lagi" : state === "denied" ? "Izinkan kamera" : "Mulai kamera"}
            </button>
          )}
        </div>
      )}

      {(state === "running" || state === "unsupported" || state === "requesting") && (
        <div className="absolute bottom-3 left-3 right-3 text-center text-[11px] font-semibold text-white/90 bg-black/60 rounded-full px-3 py-1.5 truncate">
          {label}
        </div>
      )}
    </div>
  );
}
