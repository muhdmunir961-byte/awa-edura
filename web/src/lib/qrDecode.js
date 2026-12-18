/* QR decoding helper.

   Primary path: the browser's BarcodeDetector (Chrome/Android).
   Fallback: jsQR (MIT, vendored at /vendor-jsQR.js — loaded lazily only when
   BarcodeDetector is missing, e.g. iOS Safari / Firefox), decoded off a canvas
   that matches the viewfinder square. */

let jsQrPromise = null;

export function hasNativeDetector() {
  return typeof window !== "undefined" && "BarcodeDetector" in window;
}

function loadJsQr() {
  if (window.jsQR) return Promise.resolve(window.jsQR);
  if (!jsQrPromise) {
    jsQrPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "/vendor-jsQR.js";
      script.async = true;
      script.onload = () => (window.jsQR ? resolve(window.jsQR) : reject(new Error("jsQR tidak termuat")));
      script.onerror = () => reject(new Error("jsQR gagal dimuat"));
      document.head.appendChild(script);
    });
  }
  return jsQrPromise;
}

let work = null;

/** Decodes a QR from the current video frame. Returns the raw string or null. */
export async function decodeFrame(video) {
  if (!video || video.readyState < 2) return null;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;

  const side = Math.min(vw, vh);
  const out = 420;
  if (!work) {
    work = document.createElement("canvas");
    work.width = out;
    work.height = out;
  }
  const ctx = work.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(video, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, out, out);
  const image = ctx.getImageData(0, 0, out, out);

  if (hasNativeDetector()) {
    try {
      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const codes = await detector.detect(work);
      if (codes[0]?.rawValue) return codes[0].rawValue;
    } catch {
      // fall through to jsQR
    }
  }

  try {
    const jsQR = await loadJsQr();
    const decoded = jsQR(image.data, out, out, { inversionAttempts: "dontInvert" });
    return decoded?.data || null;
  } catch {
    return null;
  }
}
