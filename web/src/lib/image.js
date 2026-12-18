/* Client-side photo compression: feeds a file into a small square canvas and
   returns a data URL. Keeps stored photos around 15–40 KB instead of MBs. */

export async function compressImageFile(file, { maxSize = 480, quality = 0.72, square = false } = {}) {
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

  let url = canvas.toDataURL("image/webp", quality);
  if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", quality);
  return { dataUrl: url, width: canvas.width, height: canvas.height, bytes: Math.round((url.length * 3) / 4) };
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
