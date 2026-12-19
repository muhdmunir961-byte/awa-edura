import React, { useState } from "react";
import Icon from "./Icon";
import { compressImageFile } from "../lib/image";
import { useEdura } from "../store/eduraStore";

const CATEGORIES = ["Pencapaian", "Walkthrough", "Kegiatan", "Fasilitas", "Pengumuman"];

/* Manage the public gallery shown on the login screen (achievements,
   walkthrough, activities, facilities). Photos are compressed before saving. */
export default function GalleryManager() {
  const { gallery, addGalleryItem, updateGalleryItem, deleteGalleryItem, toast, user } = useEdura();
  const canManage = ["owner", "edura_admin", "admin"].includes(user?.role);
  const [form, setForm] = useState({ title: "", caption: "", category: "Pencapaian", sort: 0, photoUrl: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState(null);

  const items = [...(gallery || [])].sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0));

  const pickPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const out = await compressImageFile(file, { maxSize: 1080, quality: 0.74 });
      setForm((f) => ({ ...f, photoUrl: out.dataUrl }));
    } catch (err) {
      setError(err.message || "Foto tidak bisa diproses.");
    } finally {
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!form.photoUrl) return setError("Pilih foto terlebih dahulu.");
    if (form.title.trim().length < 2) return setError("Judul foto minimal 2 karakter.");
    setError("");
    addGalleryItem({
      title: form.title.trim(),
      caption: form.caption.trim(),
      category: form.category,
      sort: Number(form.sort) || 0,
      photoUrl: form.photoUrl,
      active: true,
    });
    setForm({ title: "", caption: "", category: form.category, sort: (Number(form.sort) || 0) + 1, photoUrl: "" });
  };

  if (!canManage) {
    return <p className="glass-tile p-5 text-center t-300 text-[var(--text-muted)]">Hanya admin sekolah / EDURA yang bisa mengelola galeri.</p>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <form onSubmit={submit} className="lg:col-span-5 glass-card p-5 space-y-3">
        <div>
          <h2 className="t-500 font-extrabold">Tambah foto galeri</h2>
          <p className="t-300 text-[var(--text-muted)] max-w-[48ch]">
            Foto ini tampil di halaman login di bagian bawah (galeri sekolah): pencapaian, walkthrough, kegiatan, atau fasilitas.
          </p>
        </div>

        <label className="glass-tile p-3 flex items-center gap-3 cursor-pointer">
          <span className="w-14 h-14 rounded-xl inset grid place-items-center shrink-0 overflow-hidden">
            {form.photoUrl ? (
              <img src={form.photoUrl} alt="Pratinjau galeri" className="w-full h-full object-cover" />
            ) : (
              <Icon name="image" size={18} />
            )}
          </span>
          <span className="min-w-0">
            <span className="t-300 font-bold block">{form.photoUrl ? "Ganti foto" : "Pilih foto"}</span>
            <span className="t-200 text-[var(--text-muted)] block">JPG / PNG / WebP — otomatis dikompres</span>
          </span>
          <input type="file" accept="image/*" onChange={pickPhoto} className="sr-only" />
        </label>

        <div>
          <label htmlFor="gal-title" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Judul</label>
          <input id="gal-title" type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Juara 1 Lomba Pidato" className="w-full glass-input rounded-2xl px-4 py-2.5 t-300" />
        </div>
        <div>
          <label htmlFor="gal-caption" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Caption / keterangan</label>
          <textarea id="gal-caption" rows={2} value={form.caption} onChange={(e) => setForm({ ...form, caption: e.target.value })} placeholder="Tingkat kecamatan, tahun 2026" className="w-full glass-input rounded-2xl p-3 t-300" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label htmlFor="gal-category" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Kategori</label>
            <select id="gal-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full glass-input rounded-xl px-3 py-2.5 t-300">
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gal-sort" className="t-200 font-bold text-[var(--text-muted)] block mb-1.5">Urutan</label>
            <input id="gal-sort" type="number" value={form.sort} onChange={(e) => setForm({ ...form, sort: e.target.value })} className="w-full glass-input rounded-xl px-3 py-2.5 t-300 num" />
          </div>
        </div>
        {error && (
          <p role="alert" className="badge badge-danger">
            <Icon name="alert" size={12} /> {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          <Icon name={busy ? "loader" : "plus"} size={14} className={busy ? "animate-spin" : ""} /> Tambah ke galeri
        </button>
      </form>

      <section className="lg:col-span-7 glass-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="t-500 font-extrabold">Foto galeri ({items.length})</h2>
          <span className="badge badge-muted">Tampil di login</span>
        </div>
        {items.length === 0 ? (
          <p className="glass-tile p-6 text-center t-300 text-[var(--text-muted)]">Belum ada foto. Tambahkan lewat formulir di samping.</p>
        ) : (
          <ul className="space-y-2.5">
            {items.map((g) => {
              const open = editing === g.id;
              return (
                <li key={g.id} className="glass-tile p-3 space-y-2.5">
                  <div className="flex items-start gap-3">
                    <img src={g.photoUrl} alt={g.title || "Foto galeri"} className="w-24 h-16 object-cover rounded-xl shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="badge badge-accent">{g.category}</span>
                        <span className="t-100 text-[var(--text-faint)] num">urutan {g.sort || 0}</span>
                        <span className={`badge ${g.active === false ? "badge-muted" : "badge-ok"}`}>{g.active === false ? "nonaktif" : "tampil"}</span>
                      </div>
                      <p className="t-300 font-extrabold truncate mt-1">{g.title || "Tanpa judul"}</p>
                      {g.caption && <p className="t-200 text-[var(--text-muted)] truncate">{g.caption}</p>}
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (open) {
                            setEditing(null);
                            setDraft(null);
                          } else {
                            setEditing(g.id);
                            setDraft({ title: g.title || "", caption: g.caption || "", category: g.category || "Kegiatan", sort: g.sort || 0, active: g.active !== false });
                          }
                        }}
                        className="btn btn-ghost btn-sm"
                        aria-label={`Ubah ${g.title || "foto"}`}
                      >
                        <Icon name="edit" size={13} />
                      </button>
                      <button type="button" onClick={() => deleteGalleryItem(g.id)} className="btn btn-danger btn-sm" aria-label={`Hapus ${g.title || "foto"}`}>
                        <Icon name="trash" size={13} />
                      </button>
                    </div>
                  </div>
                  {open && draft && (
                    <div className="space-y-2.5 pt-2 border-t border-[var(--border-soft)]">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input type="text" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="Judul foto" className="glass-input rounded-xl px-3 py-2 t-200" />
                        <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} aria-label="Kategori foto" className="glass-input rounded-xl px-3 py-2 t-200">
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <input type="text" value={draft.caption} onChange={(e) => setDraft({ ...draft, caption: e.target.value })} aria-label="Caption foto" placeholder="Caption" className="w-full glass-input rounded-xl px-3 py-2 t-200" />
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="glass-tile px-3 py-2 rounded-xl t-200 font-bold flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.checked })} className="w-4 h-4 accent-[var(--accent)]" />
                          Tampil di login
                        </label>
                        <input type="number" value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: Number(e.target.value) || 0 })} aria-label="Urutan" className="w-20 glass-input rounded-xl px-3 py-2 t-200 num" />
                        <button
                          type="button"
                          onClick={() => {
                            updateGalleryItem(g.id, { ...draft, title: draft.title.trim(), caption: draft.caption.trim() });
                            setEditing(null);
                            setDraft(null);
                          }}
                          className="btn btn-primary btn-sm ml-auto"
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <p className="t-200 text-[var(--text-muted)]">
          Perubahan langsung tersimpan ke server. Muat ulang halaman login untuk melihat galeri terbaru.
        </p>
      </section>
    </div>
  );
}
