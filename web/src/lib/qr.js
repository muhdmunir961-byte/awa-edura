/* QR code generation helpers (pure). */
export function randomQrCode(rand = Math.random) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const seg = (n) => Array.from({ length: n }, () => chars[Math.floor(rand() * chars.length)]).join("");
  return `EDURA-${seg(4)}-${seg(3)}`;
}

export const QR_PATTERN = /^EDURA-[A-Z2-9]{4}-[A-Z2-9]{3}$/;
