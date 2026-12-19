import React from "react";

/** Catches render errors per page so one broken view never blanks the app. */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    try {
      console.error("EDURA page error", error, info?.componentStack);
    } catch {}
  }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="glass-card p-6 space-y-3 text-center" role="alert">
        <div className="mx-auto w-11 h-11 rounded-full badge-danger grid place-items-center t-400 font-extrabold">!</div>
        <h2 className="t-500 font-extrabold">Halaman ini gagal dimuat</h2>
        <p className="t-300 text-[var(--text-muted)] max-w-md mx-auto">
          Terjadi kesalahan saat menampilkan halaman. Data kamu aman — coba muat ulang halaman ini atau kembali ke beranda.
        </p>
        <p className="t-100 mono text-[var(--text-faint)] break-words max-w-md mx-auto">{String(this.state.error?.message || this.state.error || "").slice(0, 160)}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => this.setState({ error: null })} className="btn btn-primary btn-sm">
            Coba lagi
          </button>
          <button type="button" onClick={() => window.location.reload()} className="btn btn-ghost btn-sm">
            Muat ulang
          </button>
        </div>
      </div>
    );
  }
}
