import React from "react";

/* Teacher portrait: uploaded photo when available, otherwise a tidy initials
   avatar in the same shape so lists stay aligned. */
export function TeacherPortrait({ name = "", photoUrl = "", className = "w-11 h-11" }) {
  if (photoUrl) {
    return <img src={photoUrl} alt={name || "Guru"} className={`${className} object-cover rounded-2xl bg-[var(--surface-3)] shrink-0`} />;
  }
  const initials = String(name || "G")
    .replace(/[^\p{L}\s]/gu, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "G";
  return (
    <span
      className={`${className} rounded-2xl grid place-items-center t-300 font-extrabold shrink-0`}
      style={{ background: "var(--accent-soft)", color: "var(--accent)", border: "1px solid var(--accent-line)" }}
      aria-label={name}
      role="img"
    >
      {initials}
    </span>
  );
}

export default TeacherPortrait;
