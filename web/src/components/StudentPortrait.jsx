// Clean illustrated Indonesian SD student portraits (SVG data URIs) so student cards look crisp & centered
const PALETTES = [
  { bg: "#EEF4FF", skin: "#F3C6A5", hair: "#1F2430", shirt: "#FFFFFF", tie: "#DC2626", hijab: true },
  { bg: "#ECFDF5", skin: "#E7B48E", hair: "#181B24", shirt: "#FFFFFF", tie: "#DC2626", hijab: false },
  { bg: "#FEF3C7", skin: "#F4C9A8", hair: "#262B38", shirt: "#FFFFFF", tie: "#DC2626", hijab: true },
  { bg: "#F1F5F9", skin: "#D9A47E", hair: "#171A22", shirt: "#FFFFFF", tie: "#DC2626", hijab: false },
  { bg: "#EFF6FF", skin: "#F2C5A2", hair: "#1E222C", shirt: "#FFFFFF", tie: "#DC2626", hijab: false },
  { bg: "#F5F3FF", skin: "#E8B692", hair: "#212531", shirt: "#FFFFFF", tie: "#DC2626", hijab: true },
];

export function StudentPortrait({ index = 0, name = "", photoUrl = "", className = "w-20 h-20" }) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${className} object-cover rounded-2xl bg-[#F6F7FA]`}
      />
    );
  }
  const p = PALETTES[index % PALETTES.length];
  const isGirl = index % 2 === 0;
  return (
    <svg viewBox="0 0 120 120" className={`${className} rounded-2xl`} aria-label={name}>
      <rect width="120" height="120" rx="22" fill={p.bg} />
      {/* SD Uniform shoulders (white shirt + red tie/collar) */}
      <path d="M22 120 C24 92 40 84 60 84 C80 84 96 92 98 120 Z" fill={p.shirt} stroke="#E2E8F0" strokeWidth="1.5" />
      <path d="M51 84 L60 98 L69 84 Z" fill={p.tie} />
      <rect x="57" y="95" width="6" height="25" rx="2" fill={p.tie} />
      {/* Neck */}
      <rect x="53" y="72" width="14" height="15" rx="6" fill={p.skin} />
      {/* Back hijab or hair */}
      {isGirl && p.hijab ? (
        <path d="M31 54 C31 32 43 22 60 22 C77 22 89 32 89 54 C91 74 87 92 78 96 L42 96 C33 92 29 74 31 54 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.6" />
      ) : (
        <path d="M34 52 C34 31 45 22 60 22 C75 22 86 31 86 52 C86 58 84 64 81 67 L39 67 C36 64 34 58 34 52 Z" fill={p.hair} />
      )}
      {/* Face */}
      <ellipse cx="60" cy="54" rx="19" ry="22" fill={p.skin} />
      {/* Hair front if not hijab */}
      {!(isGirl && p.hijab) && (
        <path d="M41 48 C43 34 52 29 60 29 C69 29 77 34 79 48 C73 40 65 39 59 41 C52 43 46 41 41 48 Z" fill={p.hair} />
      )}
      {/* Eyes & friendly smile */}
      <circle cx="53" cy="53" r="2.2" fill="#1E293B" />
      <circle cx="67" cy="53" r="2.2" fill="#1E293B" />
      <circle cx="48" cy="59" r="3" fill="#FDA4AF" opacity="0.45" />
      <circle cx="72" cy="59" r="3" fill="#FDA4AF" opacity="0.45" />
      <path d="M54 63 Q60 67.5 66 63" fill="none" stroke="#8C4A3A" strokeWidth="2" strokeLinecap="round" />
      {/* Badge SD */}
      <rect x="70" y="99" width="11" height="8" rx="1.5" fill="#DC2626" opacity="0.85" />
    </svg>
  );
}
