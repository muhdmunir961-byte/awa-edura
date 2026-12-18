import React from "react";
import qrcode from "qrcode-generator";

// Renders a genuine, scannable QR code as crisp SVG modules.
export function QrSvg({ code, className = "w-28 h-28", dark = "#0B0F17" }) {
  const qr = qrcode(0, "M");
  qr.addData(code || "EDURA-0000");
  qr.make();
  const count = qr.getModuleCount();
  const cells = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        cells.push(
          <rect key={`${r}-${c}`} x={c} y={r} width={1.02} height={1.02} rx={0.16} fill={dark} />
        );
      }
    }
  }
  return (
    <svg
      viewBox={`-1 -1 ${count + 2} ${count + 2}`}
      className={className}
      shapeRendering="crispEdges"
      role="img"
      aria-label={`QR ${code}`}
    >
      <rect x={-1} y={-1} width={count + 2} height={count + 2} rx={1.5} fill="#FFFFFF" />
      {cells}
    </svg>
  );
}
