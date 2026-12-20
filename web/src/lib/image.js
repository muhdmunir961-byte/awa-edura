/* Client-side photo compression: feeds a file into a small square canvas and
   returns a data URL. Keeps stored photos around 15–40 KB instead of MBs. */

export async function compressImageFile(file, { maxSize = 480, quality = 0.72, square = false, maxBytes = 110000 } = {}) {
  if (!file) throw new Error("File kosong");
  if (!/^image\//.test(file.type)) throw new Error("Bukan file gambar");
  if (file.size > 12 * 1024 * 1024) throw new Error("Foto lebih dari 12 MB");

  const bitmap = await loadBitmap(file);
  const ratio = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * ratio));
  const h = Math.max(1, Math.round(bitmap.height * ratio));
  const canvas = document.createElement("canvas");
  canvas.width = square ? Math.max(w, h) : w;
  canvas.height = square ? Math.max(w, h) : h;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const dx = square ? (canvas.width - w) / 2 : 0;
  const dy = square ? (canvas.height - h) / 2 : 0;
  ctx.drawImage(bitmap, dx, dy, w, h);
  bitmap.close?.();

  const encode = (q) => {
    let u = canvas.toDataURL("image/webp", q);
    if (!u.startsWith("data:image/webp")) u = canvas.toDataURL("image/jpeg", q);
    return u;
  };
  let url = encode(quality);
  let bytes = Math.round((url.length * 3) / 4);
  // Keep every stored image small (default ~110 KB) so the state bundle stays
  // light even with hundreds of student/gallery photos: step quality down, and
  // if still too large, downscale the canvas once and retry.
  let q = quality;
  let guard = 0;
  while (bytes > maxBytes && q > 0.42 && guard < 5) {
    q = Math.max(0.42, q - 0.1);
    url = encode(q);
    bytes = Math.round((url.length * 3) / 4);
    guard += 1;
  }
  if (bytes > maxBytes && Math.max(canvas.width, canvas.height) > 240) {
    const shrink = document.createElement("canvas");
    shrink.width = Math.max(1, Math.round(canvas.width * 0.76));
    shrink.height = Math.max(1, Math.round(canvas.height * 0.76));
    const sctx = shrink.getContext("2d");
    sctx.fillStyle = "#ffffff";
    sctx.fillRect(0, 0, shrink.width, shrink.height);
    sctx.drawImage(canvas, 0, 0, shrink.width, shrink.height);
    let u2 = shrink.toDataURL("image/webp", 0.55);
    if (!u2.startsWith("data:image/webp")) u2 = shrink.toDataURL("image/jpeg", 0.55);
    if (Math.round((u2.length * 3) / 4) < bytes) {
      canvas.width = shrink.width;
      canvas.height = shrink.height;
      url = u2;
      bytes = Math.round((u2.length * 3) / 4);
    }
  }
  return { dataUrl: url, width: canvas.width, height: canvas.height, bytes };
}

function loadBitmap(file) {
  if (typeof createImageBitmap === "function") {
    return createImageBitmap(file);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Gagal membaca gambar"));
      img.src = String(reader.result || "");
    };
    reader.onerror = () => reject(new Error("Gagal membaca file"));
    reader.readAsDataURL(file);
  });
}
