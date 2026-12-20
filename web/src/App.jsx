import React, { Suspense, lazy, useEffect, useState } from "react";
import { EduraProvider } from "./store/eduraStore";
import { NAVIGATE_EVENT } from "./lib/router";
import LoginPage from "./pages/LoginPage";
import BootLoader from "./components/BootLoader";
import ErrorBoundary from "./components/ErrorBoundary";

/* Route-level code splitting: the login page ships in the main chunk, every
   other page is loaded on first visit with a skeleton fallback. */
const ScanPage = lazy(() => import("./pages/ScanPage"));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage"));
const WaliDashboardPage = lazy(() => import("./pages/WaliDashboardPage"));
const SiswaPage = lazy(() => import("./pages/SiswaPage"));
const KartuQrPage = lazy(() => import("./pages/KartuQrPage"));
const PengumumanPage = lazy(() => import("./pages/PengumumanPage"));
const EduraCanvasPage = lazy(() => import("./pages/EduraCanvasPage"));
const TvDisplayPage = lazy(() => import("./pages/TvDisplayPage"));
const IntegrasiPage = lazy(() => import("./pages/IntegrasiPage"));
const RekapPage = lazy(() => import("./pages/RekapPage"));
const NotifikasiPage = lazy(() => import("./pages/NotifikasiPage"));
const PengaturanPage = lazy(() => import("./pages/PengaturanPage"));
const KelasPage = lazy(() => import("./pages/KelasPage"));
const GuruPage = lazy(() => import("./pages/GuruPage"));
const PenilaianPage = lazy(() => import("./pages/PenilaianPage"));
const InfoPage = lazy(() => import("./pages/InfoPage"));
const InformasiPage = lazy(() => import("./pages/InformasiPage"));
const AktivitiPage = lazy(() => import("./pages/AktivitiPage"));
const TugasPage = lazy(() => import("./pages/TugasPage"));
const RaporPage = lazy(() => import("./pages/RaporPage"));
const OnboardingPage = lazy(() => import("./pages/OnboardingPage"));
const BantuanPage = lazy(() => import("./pages/BantuanPage"));
const PersetujuanPage = lazy(() => import("./pages/PersetujuanPage"));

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

  let element;
  switch (route) {
    case "/":
      element = <LoginPage navigate={navigate} />;
      break;
    case "/scan":
      element = <ScanPage navigate={navigate} />;
      break;
    case "/dashboard":
    case "/dashboard/admin":
      element = <AdminDashboardPage navigate={navigate} />;
      break;
    case "/dashboard/wali-kelas":
      element = <WaliDashboardPage navigate={navigate} />;
      break;
    case "/siswa":
      element = <SiswaPage navigate={navigate} />;
      break;
    case "/kartu-qr":
      element = <KartuQrPage navigate={navigate} />;
      break;
    case "/pengumuman":
      element = <PengumumanPage navigate={navigate} />;
      break;
    case "/edura-canvas":
      element = <EduraCanvasPage navigate={navigate} />;
      break;
    case "/tv":
      element = <TvDisplayPage navigate={navigate} />;
      break;
    case "/integrasi":
      element = <IntegrasiPage navigate={navigate} />;
      break;
    case "/rekap":
      element = <RekapPage navigate={navigate} />;
      break;
    case "/notifikasi":
      element = <NotifikasiPage navigate={navigate} />;
      break;
    case "/pengaturan":
      element = <PengaturanPage navigate={navigate} />;
      break;
    case "/kelas":
      element = <KelasPage navigate={navigate} />;
      break;
    case "/guru":
      element = <GuruPage navigate={navigate} />;
      break;
    case "/penilaian":
      element = <PenilaianPage navigate={navigate} />;
      break;
    case "/info":
    case "/informasi":
      element = <InfoPage navigate={navigate} />;
      break;
    case "/aktiviti":
      element = <AktivitiPage navigate={navigate} />;
      break;
    case "/tugas":
      element = <TugasPage navigate={navigate} />;
      break;
    case "/rapor":
      element = <RaporPage navigate={navigate} />;
      break;
    case "/mulai":
      element = <OnboardingPage navigate={navigate} />;
      break;
    case "/privasi":
    case "/bantuan":
      element = <BantuanPage navigate={navigate} />;
      break;
    case "/persetujuan":
      element = <PersetujuanPage navigate={navigate} />;
      break;
    default:
      element = <LoginPage navigate={navigate} />;
  }

  if (route === "/") return element;
  return (
    <ErrorBoundary resetKey={route}>
      <Suspense fallback={<BootLoader label="Memuatkan halaman…" hint="Menyiapkan tampilan dan data." />}>{element}</Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <EduraProvider>
      <RouterView />
    </EduraProvider>
  );
}
