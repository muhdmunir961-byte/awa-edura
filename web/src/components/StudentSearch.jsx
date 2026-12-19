import React, { useMemo, useState } from "react";
import Icon from "./Icon";
import { StudentPortrait } from "./StudentPortrait";
import { filterStudents } from "../lib/studentProfile";

/** Search students by name, class, QR code, guardian name or phone. */
export default function StudentSearch({ students = [], value = "", onPick, placeholder = "Cari nama, kode QR, kelas, atau wali…", ariaLabel = "Cari siswa", autoFocus = false }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const results = useMemo(() => filterStudents(students, query).slice(0, 40), [students, query]);
  const selected = students.find((s) => s.id === value) || null;

  return (
    <div className="relative">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)]" aria-hidden="true">
        <Icon name="search" size={15} />
      </span>
      <input
        type="search"
        value={open ? query : selected ? `${selected.name} · ${selected.classId}` : query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        autoFocus={autoFocus}
        className="glass-input rounded-2xl pl-10 pr-4 py-2.5 t-300 w-full"
      />
      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 glass-card-strong p-1.5 z-50 max-h-[280px] overflow-y-auto scroll-thin" role="listbox">
          {results.length === 0 ? (
            <p className="t-200 text-[var(--text-muted)] p-3">Tidak ada siswa yang cocok.</p>
          ) : (
            results.map((s) => {
              const idx = students.findIndex((x) => x.id === s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="option"
                  aria-selected={s.id === value}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onPick?.(s);
                    setQuery("");
                    setOpen(false);
                  }}
                  className="w-full glass-tile px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <StudentPortrait index={idx} name={s.name} photoUrl={s.photoUrl} className="w-8 h-8 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="t-200 font-bold block truncate">{s.name}</span>
                    <span className="t-100 text-[var(--text-muted)] block truncate">
                      {s.classId} · {s.qrCode || "tanpa QR"}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
