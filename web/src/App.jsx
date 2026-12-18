import React, { useEffect, useState } from "react";
import { EduraProvider } from "./store/eduraStore";
import { NAVIGATE_EVENT } from "./lib/router";
import LoginPage from "./pages/LoginPage";
import ScanPage from "./pages/ScanPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import WaliDashboardPage from "./pages/WaliDashboardPage";
import SiswaPage from "./pages/SiswaPage";
import KartuQrPage from "./pages/KartuQrPage";
import PengumumanPage from "./pages/PengumumanPage";
import EduraCanvasPage from "./pages/EduraCanvasPage";
import TvDisplayPage from "./pages/TvDisplayPage";
import IntegrasiPage from "./pages/IntegrasiPage";
import RekapPage from "./pages/RekapPage";
import NotifikasiPage from "./pages/NotifikasiPage";
import PengaturanPage from "./pages/PengaturanPage";
import KelasPage from "./pages/KelasPage";
import GuruPage from "./pages/GuruPage";
import PenilaianPage from "./pages/PenilaianPage";
import InfoPage from "./pages/InfoPage";
import InformasiPage from "./pages/InformasiPage";

function normalizePath(p) {
  if (!p || p === "/") return "/";
  return p.replace(/\/+$/, "") || "/";
}

function RouterView() {
  const [route, setRoute] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setRoute(normalizePath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (to) => {
    const [rawPath, search] = String(to).split("?");
    const clean = normalizePath(rawPath);
    const full = search ? `${clean}?${search}` : clean;
    if (window.location.pathname !== clean || window.location.search !== (search ? `?${search}` : "")) {
      window.history.pushState({}, "", full);
    }
    setRoute(clean);
    try {
      window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: full }));
    } catch {}
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  switch (route) {
    case "/":
      return <LoginPage navigate={navigate} />;
    case "/scan":
    case "/demo":
      return <ScanPage navigate={navigate} />;
    case "/dashboard":
    case "/dashboard/admin":
      return <AdminDashboardPage navigate={navigate} />;
    case "/dashboard/wali-kelas":
      return <WaliDashboardPage navigate={navigate} />;
    case "/siswa":
      return <SiswaPage navigate={navigate} />;
    case "/kartu-qr":
      return <KartuQrPage navigate={navigate} />;
    case "/pengumuman":
      return <PengumumanPage navigate={navigate} />;
    case "/edura-canvas":
      return <EduraCanvasPage navigate={navigate} />;
    case "/tv":
      return <TvDisplayPage navigate={navigate} />;
    case "/integrasi":
      return <IntegrasiPage navigate={navigate} />;
    case "/rekap":
      return <RekapPage navigate={navigate} />;
    case "/notifikasi":
      return <NotifikasiPage navigate={navigate} />;
    case "/pengaturan":
      return <PengaturanPage navigate={navigate} />;
    case "/kelas":
      return <KelasPage navigate={navigate} />;
    case "/guru":
      return <GuruPage navigate={navigate} />;
    case "/penilaian":
      return <PenilaianPage navigate={navigate} />;
    case "/info":
      return <InfoPage navigate={navigate} />;
    case "/informasi":
      return <InformasiPage navigate={navigate} />;
    default:
      return <LoginPage navigate={navigate} />;
  }
}

export default function App() {
  return (
    <EduraProvider>
      <RouterView />
    </EduraProvider>
  );
}
