<<<<<<< HEAD
import { useEffect, useState } from "react";
import { SiteFooter } from "./components/layout/SiteFooter";
import { SiteHeader } from "./components/layout/SiteHeader";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ProjectProvider } from "./context/ProjectContext";
import { AboutPage } from "./pages/AboutPage";
import { DashboardPage } from "./pages/DashboardPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import {
  ProjectWorkspacePage,
  type WorkspaceTab,
} from "./pages/ProjectWorkspacePage";
import { SimulationPage } from "./pages/SimulationPage";
import { TheoryPage } from "./pages/TheoryPage";

interface ParsedRoute {
  path: string;
  fullPath: string;
  params: URLSearchParams;
}

const VALID_WORKSPACE_TABS = new Set<WorkspaceTab>([
  "design",
  "pid",
  "autotune",
  "settings",
]);

function parseHashRoute(): ParsedRoute {
  if (typeof window === "undefined") {
    return { path: "/", fullPath: "/", params: new URLSearchParams() };
  }
  const raw = window.location.hash.replace(/^#/, "");
  const normalized = raw.startsWith("/") ? raw : raw ? `/${raw}` : "/";
  const queryIndex = normalized.indexOf("?");
  const pathPart = queryIndex === -1 ? normalized : normalized.slice(0, queryIndex);
  const queryPart = queryIndex === -1 ? "" : normalized.slice(queryIndex + 1);
  const cleanPath = pathPart.length > 1 ? pathPart.replace(/\/+$/, "") : pathPart;

  return {
    path: cleanPath || "/",
    fullPath: normalized,
    params: new URLSearchParams(queryPart),
  };
}

function RedirectTo({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(`#${to}`);
  }, [to]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 text-sm text-slate-400">
      <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-slate-700 border-t-sky-400" />
      Mengalihkan halaman...
=======
import { useEffect, useRef, useState } from "react";
import { DroneSimulation } from "./simulator";
import { renderSimulation } from "./simulationRenderer";
import type { CameraView, ControlKey, Telemetry } from "./types";

type Page = "home" | "simulation" | "about" | "theory";

const initialTelemetry: Telemetry = {
  altitude: 0,
  speed: 0,
  roll: 0,
  pitch: 0,
  yaw: 0,
  armed: false,
  crashed: false,
  mode: "alt",
  wind: false,
  environment: "Perkotaan",
  motors: [0, 0, 0, 0],
  message: "Klik area simulator, lalu tekan Spasi untuk menyalakan motor.",
};

const keyboardMap: Record<string, ControlKey> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
  w: "w",
  a: "a",
  s: "s",
  d: "d",
};

const pageWidth =
  "mx-auto w-[calc(100%-96px)] max-w-[1240px] max-[1000px]:w-[calc(100%-56px)] max-[700px]:w-[calc(100%-36px)]";

function getPage(): Page {
  const route = window.location.hash.replace(/^#/, "").split("?")[0];
  if (route.startsWith("/simulasi")) return "simulation";
  if (route.startsWith("/tentang")) return "about";
  if (route.startsWith("/dasar-teori")) return "theory";
  return "home";
}

function Brand() {
  return (
    <a className="brand" href="#/" aria-label="AeroLab, beranda">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none">
          <path d="M7 10.5 16 16l9-5.5M7 21.5 16 16m0 0 9 5.5" />
          <circle cx="7" cy="10.5" r="3" />
          <circle cx="25" cy="10.5" r="3" />
          <circle cx="7" cy="21.5" r="3" />
          <circle cx="25" cy="21.5" r="3" />
          <circle cx="16" cy="16" r="3.2" />
        </svg>
      </span>
      <span>
        <strong>AEROLAB</strong>
        <small>QUADCOPTER SIMULATOR</small>
      </span>
    </a>
  );
}

function SiteHeader({ page }: { page: Page }) {
  return (
    <header
      className={`site-header relative z-[3] flex min-h-[82px] items-center justify-between border-b border-[color:var(--line)] max-[700px]:min-h-[70px] ${pageWidth}`}
    >
      <Brand />
      <nav className="site-nav" aria-label="Navigasi utama">
        <a className={page === "home" ? "active" : ""} href="#/">
          Beranda
        </a>
        <a className={page === "simulation" ? "active" : ""} href="#/simulasi">
          Simulasi
        </a>
        <a className={page === "about" ? "active" : ""} href="#/tentang">
          Tentang
        </a>
        <a className={page === "theory" ? "active" : ""} href="#/dasar-teori">
          Dasar Teori
        </a>
      </nav>
      <a className="header-cta" href="#/simulasi">
        Mulai terbang <span aria-hidden="true">↗</span>
      </a>
    </header>
  );
}

function DroneArtwork() {
  return (
    <div className="artwork" aria-hidden="true">
      <div className="artwork-grid" />
      <div className="artwork-glow" />
      <div className="artwork-label label-alt">
        <span className="live-dot" /> SIMULASI AKTIF
      </div>
      <div className="artwork-label label-coordinates">
        <span>ALTITUDE</span>
        <strong>128.4 <small>m</small></strong>
      </div>
      <svg className="drone-art" viewBox="0 0 620 390" fill="none">
        <defs>
          <linearGradient id="arm" x1="140" y1="88" x2="479" y2="310" gradientUnits="userSpaceOnUse">
            <stop stopColor="#C8D5D2" />
            <stop offset="1" stopColor="#718C8A" />
          </linearGradient>
          <linearGradient id="body" x1="269" y1="155" x2="353" y2="260" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F4F6EC" />
            <stop offset="1" stopColor="#A6B7AE" />
          </linearGradient>
          <filter id="shadow" x="125" y="106" width="370" height="250" colorInterpolationFilters="sRGB">
            <feGaussianBlur stdDeviation="13" />
          </filter>
        </defs>
        <ellipse cx="311" cy="316" rx="166" ry="25" fill="#051014" fillOpacity=".42" filter="url(#shadow)" />
        <path d="m193 129 116 97m118-97-116 97m-94 65 93-65m115 65-115-65" stroke="url(#arm)" strokeWidth="17" strokeLinecap="round" />
        <path d="m193 129 116 97m118-97-116 97m-94 65 93-65m115 65-115-65" stroke="#E9F0E7" strokeOpacity=".42" strokeWidth="2" />
        <path d="m272 192 38-20 39 20v40l-39 21-38-21v-40Z" fill="url(#body)" />
        <path d="m272 192 38 22 39-22m-39 22v39" stroke="#728A83" strokeWidth="2" />
        <path d="M289 195 310 184l21 11-21 12-21-12Z" fill="#FFB56B" />
        <g stroke="#82E2CA" strokeWidth="3">
          <ellipse cx="193" cy="129" rx="54" ry="12" transform="rotate(-18 193 129)" />
          <ellipse cx="427" cy="129" rx="54" ry="12" transform="rotate(18 427 129)" />
          <ellipse cx="217" cy="291" rx="54" ry="12" transform="rotate(18 217 291)" />
          <ellipse cx="403" cy="291" rx="54" ry="12" transform="rotate(-18 403 291)" />
        </g>
        <g fill="#FFB56B" stroke="#122426" strokeWidth="6">
          <circle cx="193" cy="129" r="13" />
          <circle cx="427" cy="129" r="13" />
          <circle cx="217" cy="291" r="13" />
          <circle cx="403" cy="291" r="13" />
        </g>
        <path d="m308 255-10 35 12 11 12-11-10-35h-4Z" fill="#82E2CA" />
      </svg>
      <div className="artwork-label label-wind">
        <span className="wind-icon">↗</span>
        <span>WIND VECTOR <strong>2.4 m/s</strong></span>
      </div>
      <div className="artwork-axis axis-x">X</div>
      <div className="artwork-axis axis-y">Y</div>
      <div className="artwork-axis axis-z">Z</div>
      <span className="artwork-index">01 / FLIGHT LAB</span>
>>>>>>> 9c29eae2a8857ba1fae7f3e139f7ccee66b1f56f
    </div>
  );
}

<<<<<<< HEAD
function NotFoundPage({ path }: { path: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full rounded-3xl border border-slate-800 bg-slate-900/75 p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-amber-400">
          404 · Halaman Tidak Ditemukan
        </p>
        <h1 className="mt-2 text-xl font-bold text-slate-100">
          Rute tidak tersedia
        </h1>
        <p className="mt-2 font-mono text-xs text-slate-400">#{path}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <a
            href="#/"
            className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            Ke Beranda
          </a>
          <a
            href="#/dashboard"
            className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
          >
            Dashboard
          </a>
        </div>
=======
function HomePage() {
  return (
    <>
      <main>
        <section
          className={`relative grid min-h-[650px] grid-cols-[0.93fr_1.07fr] items-center pt-[30px] pb-[54px] max-[1000px]:min-h-[590px] max-[1000px]:grid-cols-2 max-[700px]:min-h-0 max-[700px]:grid-cols-1 max-[700px]:pt-[67px] max-[700px]:pb-[57px] ${pageWidth}`}
        >
          <div className="hero-copy">
            <div className="eyebrow"><span /> LABORATORIUM PENERBANGAN DIGITAL</div>
            <h1>Belajar terbang.<br /><span>Tanpa batas.</span></h1>
            <p className="hero-description">
              Rasakan kendali quadcopter dalam simulasi 3D interaktif. Pahami
              fisika penerbangan, latihan manuver, dan jelajahi berbagai medan
              langsung dari browser.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#/simulasi">
                Coba simulasi <span aria-hidden="true">↗</span>
              </a>
              <a className="text-link" href="#/tentang">
                Kenali simulator <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className="hero-proof">
              <div className="proof-avatars" aria-hidden="true">
                <span>Q</span><span>3D</span><span>PID</span>
              </div>
              <p><strong>Belajar sambil mencoba</strong><br />Eksperimen aman, kapan saja.</p>
            </div>
          </div>
          <DroneArtwork />
          <div className="hero-footnote">
            <span>01</span> KENDALI PENUH, RISIKO NOL
            <span className="footnote-line" />
            DIRANCANG UNTUK BELAJAR
          </div>
        </section>

        <section className="metrics-strip" aria-label="Ringkasan simulator">
          <div className={`metrics-inner ${pageWidth}`}>
            <div><strong>250<span>Hz</span></strong><p>Langkah fisika presisi</p></div>
            <div><strong>03</strong><p>Lingkungan terbang</p></div>
            <div><strong>02</strong><p>Mode kendali</p></div>
            <div className="metrics-note"><span className="live-dot" /> SIAP UNTUK LEPAS LANDAS</div>
          </div>
        </section>

        <section className={`features-section ${pageWidth}`} id="fitur">
          <div className="section-heading">
            <div>
              <div className="eyebrow">LEBIH DARI SEKADAR PERMAINAN</div>
              <h2>Ruang latihan untuk<br />rasa ingin tahu.</h2>
            </div>
            <p>
              Setiap gerakan punya alasan. AeroLab membantu Anda memahami apa
              yang terjadi di balik kendali quadcopter.
            </p>
          </div>
          <div className="feature-cards">
            <article className="feature-card">
              <div className="feature-icon icon-teal" aria-hidden="true">↗</div>
              <span className="card-index">01 / FLIGHT</span>
              <h3>Terbang dengan kendali nyata</h3>
              <p>Gunakan kontrol roll, pitch, yaw, dan throttle untuk mengarahkan drone secara langsung.</p>
              <a href="#/simulasi">Coba kendali <span aria-hidden="true">→</span></a>
            </article>
            <article className="feature-card">
              <div className="feature-icon icon-orange" aria-hidden="true">⌁</div>
              <span className="card-index">02 / PHYSICS</span>
              <h3>Kenali fisika di baliknya</h3>
              <p>Lihat bagaimana dorongan motor, gravitasi, dan angin bekerja pada setiap manuver.</p>
              <a href="#/tentang">Pelajari konsep <span aria-hidden="true">→</span></a>
            </article>
            <article className="feature-card">
              <div className="feature-icon icon-blue" aria-hidden="true">◈</div>
              <span className="card-index">03 / EXPLORE</span>
              <h3>Jelajahi medan berbeda</h3>
              <p>Terbang melewati kota, persawahan, dan pegunungan dengan tantangan masing-masing.</p>
              <a href="#/simulasi">Jelajahi medan <span aria-hidden="true">→</span></a>
            </article>
          </div>
        </section>

        <section className="home-about">
          <div className={`about-band ${pageWidth}`}>
            <div className="about-visual" aria-hidden="true">
              <div className="orbit orbit-one" />
              <div className="orbit orbit-two" />
              <div className="orbit-center">PID</div>
              <span className="orbit-label orbit-label-top">SENSOR</span>
              <span className="orbit-label orbit-label-right">KONTROL</span>
              <span className="orbit-label orbit-label-bottom">MOTOR</span>
            </div>
            <div className="about-band-copy">
              <div className="eyebrow">SIMULASI YANG PUNYA TUJUAN</div>
              <h2>Teknologi penerbangan,<br /><span>dibuat lebih mudah dipahami.</span></h2>
              <p>
                Simulator ini menggabungkan model gerak quadcopter, pengendali
                PID, dan lingkungan 3D agar teori penerbangan terasa nyata.
                Tidak perlu drone fisik untuk mulai belajar.
              </p>
              <a className="button button-outline" href="#/tentang">
                Tentang AeroLab <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </section>

        <section className={`start-section ${pageWidth}`}>
          <div>
            <div className="eyebrow">LANGKAH PERTAMA</div>
            <h2>Siap mengambil<br />kendali?</h2>
          </div>
          <div className="start-right">
            <p>Simulator berjalan langsung di browser. Buka halaman simulasi, nyalakan motor, dan mulai terbang.</p>
            <a className="button button-primary" href="#/simulasi">
              Buka simulator <span aria-hidden="true">↗</span>
            </a>
          </div>
          <span className="start-number" aria-hidden="true">03</span>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function ControlPad({
  title,
  keys,
  onControl,
}: {
  title: string;
  keys: (readonly (readonly [string, ControlKey])[])[];
  onControl: (key: ControlKey, active: boolean) => void;
}) {
  return (
    <div>
      <div className="pad-title">{title}</div>
      <div className="pad-grid">
        {keys.flatMap((row, rowIndex) =>
          row.map(([label, key], columnIndex) => (
            <button
              className="pad-key"
              key={key}
              style={{ gridRow: rowIndex + 1, gridColumn: columnIndex + 1 }}
              aria-label={`Tahan ${label}`}
              onPointerDown={(event) => {
                event.preventDefault();
                event.currentTarget.setPointerCapture(event.pointerId);
                onControl(key, true);
              }}
              onPointerUp={() => onControl(key, false)}
              onPointerCancel={() => onControl(key, false)}
              onLostPointerCapture={() => onControl(key, false)}
            >
              {label}
            </button>
          )),
        )}
>>>>>>> 9c29eae2a8857ba1fae7f3e139f7ccee66b1f56f
      </div>
    </div>
  );
}

<<<<<<< HEAD
function AppRouter() {
  const { isAuthenticated } = useAuth();
  const [route, setRoute] = useState<ParsedRoute>(parseHashRoute);

  useEffect(() => {
    const handleHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [route.path]);

  const renderPage = () => {
    if (route.path === "/") {
      return <HomePage />;
    }
    if (route.path === "/theory") {
      return <TheoryPage />;
    }
    if (route.path === "/about") {
      return <AboutPage />;
    }
    if (route.path === "/login") {
      return <LoginPage />;
    }
    if (route.path === "/simulation") {
      return <SimulationPage />;
    }

    if (route.path === "/dashboard") {
      if (!isAuthenticated) {
        return (
          <RedirectTo
            to={`/login?next=${encodeURIComponent(route.fullPath)}`}
          />
        );
      }
      return <DashboardPage />;
    }

    const projectMatch = route.path.match(/^\/projects\/([^/]+)$/);
    if (projectMatch) {
      if (!isAuthenticated) {
        return (
          <RedirectTo
            to={`/login?next=${encodeURIComponent(route.fullPath)}`}
          />
        );
      }
      let decodedId = projectMatch[1];
      try {
        decodedId = decodeURIComponent(projectMatch[1]);
      } catch {
        // Pertahankan segment asli bila bukan URI encoding valid
      }
      const rawTab = route.params.get("tab") as WorkspaceTab | null;
      const initialTab: WorkspaceTab =
        rawTab && VALID_WORKSPACE_TABS.has(rawTab) ? rawTab : "design";
      return <ProjectWorkspacePage projectId={decodedId} initialTab={initialTab} />;
    }

    return <NotFoundPage path={route.path} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      <SiteHeader />
      <main className="flex-1">{renderPage()}</main>
      <SiteFooter />
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <ProjectProvider>
        <AppRouter />
      </ProjectProvider>
    </AuthProvider>
  );
}

export default App;
=======
function SimulationPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simulationRef = useRef(new DroneSimulation());
  const keysRef = useRef(new Set<ControlKey>());
  const [telemetry, setTelemetry] = useState(initialTelemetry);
  const [cameraView, setCameraView] = useState<CameraView>("vlos");

  useEffect(() => {
    let animationFrame = 0;
    let previousTime = 0;
    let lastUiUpdate = 0;
    const simulation = simulationRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (document.activeElement !== canvas) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const control = keyboardMap[key];
      if (control) {
        keysRef.current.add(control);
        event.preventDefault();
        return;
      }
      if (event.repeat) return;
      if (key === " ") simulation.action("arm");
      else if (key === "m") simulation.action("mode");
      else if (key === "g") simulation.action("wind");
      else if (key === "r") simulation.action("reset");
      else return;
      event.preventDefault();
      setTelemetry(simulation.telemetry());
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const control = keyboardMap[key];
      if (control) keysRef.current.delete(control);
    };
    const onBlur = () => keysRef.current.clear();
    const onCanvasBlur = () => keysRef.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    canvas.addEventListener("blur", onCanvasBlur);

    const draw = (timestamp: number) => {
      const delta = previousTime ? (timestamp - previousTime) / 1000 : 0;
      previousTime = timestamp;
      simulation.advance(delta, keysRef.current);

      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelWidth = Math.round(bounds.width * pixelRatio);
      const pixelHeight = Math.round(bounds.height * pixelRatio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      renderSimulation(context, bounds.width, bounds.height, simulation.snapshot(), cameraView);

      if (timestamp - lastUiUpdate > 100) {
        setTelemetry(simulation.telemetry());
        lastUiUpdate = timestamp;
      }
      animationFrame = window.requestAnimationFrame(draw);
    };
    animationFrame = window.requestAnimationFrame(draw);

    return () => {
      keysRef.current.clear();
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      canvas.removeEventListener("blur", onCanvasBlur);
    };
  }, [cameraView]);

  const action = (name: "arm" | "mode" | "wind" | "reset") => {
    simulationRef.current.action(name);
    setTelemetry(simulationRef.current.telemetry());
  };
  const holdControl = (key: ControlKey, active: boolean) => {
    if (active) keysRef.current.add(key);
    else keysRef.current.delete(key);
  };
  const modeName = telemetry.mode === "alt" ? "ALT HOLD" : "STABILIZE";
  const statusName = telemetry.crashed
    ? "CRASHED"
    : telemetry.armed
      ? "ARMED"
      : "DISARM";

  return (
    <>
      <main
        className={`${pageWidth} pt-[47px] pb-[66px] max-[700px]:pt-[35px] max-[700px]:pb-[48px]`}
      >
        <div className="page-kicker"><span className="live-dot" /> FLIGHT DECK <span>/</span> SIMULASI</div>
        <div className="sim-page-heading">
          <div>
            <h1>Waktunya terbang.</h1>
            <p>Latih kendali dan rasakan respons quadcopter secara langsung.</p>
          </div>
          <div className="sim-heading-tag"><span>MODE</span><strong>{modeName}</strong></div>
        </div>
        <section className="simulator-panel" aria-label="Simulasi quadcopter">
          <div className="sim-panel-top">
            <span><i /> LIVE SIMULATION</span>
            <span>LINGKUNGAN <strong>{telemetry.environment.toUpperCase()}</strong></span>
          </div>
          <canvas
            ref={canvasRef}
            width={960}
            height={540}
            tabIndex={0}
            role="application"
            aria-label="Simulator quadcopter 3D. Fokus lalu gunakan keyboard untuk terbang."
            onPointerDown={() => canvasRef.current?.focus()}
          />
          <div className="hud">
            <div><b>{telemetry.altitude.toFixed(1)} <small>m</small></b><span>Ketinggian</span></div>
            <div><b>{telemetry.speed.toFixed(1)} <small>m/s</small></b><span>Kecepatan</span></div>
            <div><b>{telemetry.roll.toFixed(0)}<small>°</small></b><span>Roll</span></div>
            <div><b>{telemetry.pitch.toFixed(0)}<small>°</small></b><span>Pitch</span></div>
            <div><b>{telemetry.yaw.toFixed(0)}<small>°</small></b><span>Yaw</span></div>
            <div><b className={telemetry.crashed ? "crashed" : ""}>{statusName}</b><span>Status penerbangan</span></div>
            <div>
              <div className="motors" aria-label="Putaran empat motor">
                {telemetry.motors.map((motor, index) => (
                  <div className="motor" key={index}><i style={{ height: `${motor * 100}%` }} /></div>
                ))}
              </div>
              <span>Motor M1—M4</span>
            </div>
          </div>
          <div className={`sim-message ${telemetry.crashed ? "crashed" : ""}`} aria-live="polite">
            <span className="message-symbol" aria-hidden="true">i</span>{telemetry.message}
          </div>
          <div className="camera-view-picker">
            <span>CAMERA VIEW</span>
            <div className="camera-view-options" role="group" aria-label="Mode kamera">
              {([
                ["fpv", "FPV", "Sudut pandang dari drone"],
                ["vlos", "VLOS", "Kamera mengikuti dari belakang"],
                ["top-down", "TOP-DOWN", "Tampilan dari atas"],
              ] as const).map(([view, label, description]) => (
                <button
                  key={view}
                  type="button"
                  className={`button button-quiet ${cameraView === view ? "selected" : ""}`}
                  aria-label={`${label}: ${description}`}
                  aria-pressed={cameraView === view}
                  title={description}
                  onClick={() => setCameraView(view)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="sim-controls">
            <div className="button-row">
              <button
                className={`button ${telemetry.crashed ? "danger" : "button-primary"}`}
                onClick={() => action("arm")}
              >
                {telemetry.crashed
                  ? "Tabrakan — reset dahulu"
                  : telemetry.armed
                    ? "Disarm motor"
                    : "Arm motor"}
              </button>
              <button className="button button-quiet" onClick={() => action("mode")}>Mode: {modeName}</button>
              <button className={`button button-quiet ${telemetry.wind ? "selected" : ""}`} onClick={() => action("wind")}>
                Angin {telemetry.wind ? "On" : "Off"}
              </button>
              <button className="button button-quiet" onClick={() => action("reset")}>Reset</button>
            </div>
            <div className="control-pads">
              <ControlPad
                title="GAS & YAW"
                keys={[[["W", "w"]], [["A", "a"], ["S", "s"], ["D", "d"]]]}
                onControl={holdControl}
              />
              <ControlPad
                title="ROLL & PITCH"
                keys={[[["↑", "up"]], [["←", "left"], ["↓", "down"], ["→", "right"]]]}
                onControl={holdControl}
              />
              <p className="keys"><strong>Keyboard</strong><br />Spasi arm · W/S gas · A/D yaw<br />Panah untuk roll & pitch · M mode · G angin · R reset</p>
            </div>
          </div>
        </section>
        <div className="sim-bottom-note">
          <span>SIMULASI EDUKASI</span>
          <p>Gunakan tombol di atas atau klik layar simulasi untuk mengaktifkan keyboard.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function AboutPage() {
  return (
    <>
      <main className="about-page">
        <section className={`about-hero ${pageWidth}`}>
          <div className="page-kicker"><span className="live-dot" /> TENTANG AEROLAB</div>
          <h1>Memahami penerbangan,<br /><span>satu manuver setiap kali.</span></h1>
          <p>
            AeroLab adalah simulator quadcopter 3D untuk mengeksplorasi cara
            drone bergerak, merespons kendali, dan menjaga kestabilan di udara.
          </p>
          <a className="button button-primary" href="#/simulasi">Jelajahi simulator <span aria-hidden="true">↗</span></a>
        </section>

        <section className="about-story">
          <div className={`${pageWidth} story-grid`}>
            <div className="story-label"><span>01</span> / MISI KAMI</div>
            <div>
              <h2>Belajar konsep teknis seharusnya terasa nyata.</h2>
              <p>
                Quadcopter adalah sistem yang saling terhubung: empat motor
                menghasilkan dorongan, sensor membaca orientasi, dan flight
                controller terus menyesuaikan respons. AeroLab membawa proses
                itu ke ruang belajar yang aman dan mudah dicoba.
              </p>
              <p>
                Terbangkan drone secara langsung, amati telemetri, ubah mode,
                lalu lihat bagaimana lingkungan dan angin memengaruhi geraknya.
                Setiap percobaan membantu menghubungkan teori dengan pengalaman.
              </p>
            </div>
          </div>
        </section>

        <section className={`principles-section ${pageWidth}`}>
          <div className="eyebrow">DI BALIK SETIAP MANUVER</div>
          <h2>Empat bagian. Satu penerbangan.</h2>
          <div className="principle-grid">
            <article><span>01</span><h3>Masukan kendali</h3><p>Roll, pitch, yaw, dan throttle memberi arah serta tenaga yang diinginkan pilot.</p></article>
            <article><span>02</span><h3>Pengendali PID</h3><p>Flight controller menyesuaikan sudut dan laju putar untuk mengikuti perintah.</p></article>
            <article><span>03</span><h3>Empat motor</h3><p>Motor mixing membagi dorongan untuk menghasilkan gerak dan menjaga keseimbangan.</p></article>
            <article><span>04</span><h3>Respons dunia</h3><p>Gravitasi, hambatan, angin, dan objek menentukan bagaimana drone bergerak.</p></article>
          </div>
        </section>

        <section className="about-specs">
          <div className={`${pageWidth} specs-inner`}>
            <div className="eyebrow">FITUR SIMULASI</div>
            <h2>Dibangun untuk bereksperimen.</h2>
            <div className="specs-grid">
              <div><strong>250 Hz</strong><span>Loop fisika untuk perhitungan gerak dan orientasi.</span></div>
              <div><strong>2 mode</strong><span>ALT HOLD untuk kontrol ketinggian dan STABILIZE untuk throttle manual.</span></div>
              <div><strong>3 medan</strong><span>Perkotaan, persawahan, dan pegunungan dalam dunia berulang.</span></div>
              <div><strong>Real-time</strong><span>Telemetri ketinggian, kecepatan, orientasi, dan motor.</span></div>
            </div>
          </div>
        </section>

        <section className={`about-cta ${pageWidth}`}>
          <div><div className="eyebrow">BERAWAL DARI RASA INGIN TAHU</div><h2>Ambil kendali dan<br />temukan sendiri.</h2></div>
          <a className="button button-primary" href="#/simulasi">Mulai simulasi <span aria-hidden="true">↗</span></a>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function TheoryPage() {
  return (
    <>
      <main className="theory-page">
        <section className={`${pageWidth} theory-hero`}>
          <div className="page-kicker"><span className="live-dot" /> PUSAT BELAJAR <span>/</span> DASAR TEORI</div>
          <h1>Memahami cara<br /><span>quadcopter terbang.</span></h1>
          <p>
            Kenali gaya, gerak, motor, dan sistem kendali yang bekerja bersama
            untuk menjaga drone tetap stabil serta merespons perintah pilot.
          </p>
          <a className="button button-primary" href="#/simulasi">
            Coba langsung di simulasi <span aria-hidden="true">↗</span>
          </a>
          <div className="theory-equation" aria-label="Gaya total sama dengan massa dikali percepatan">
            <span>PRINSIP GERAK</span>
            <strong>ΣF = m · a</strong>
            <small>Gaya total menghasilkan percepatan</small>
          </div>
        </section>

        <section className="theory-lessons">
          <div className={`${pageWidth} theory-lessons-inner`}>
            <div className="eyebrow">EMPAT KONSEP UTAMA</div>
            <h2>Dari dorongan menjadi gerakan.</h2>
            <div className="theory-grid">
              <article className="theory-card">
                <span>01 / GAYA & DORONGAN</span>
                <h3>Empat motor mengangkat drone</h3>
                <p>
                  Baling-baling mempercepat udara ke bawah sehingga drone
                  menerima gaya dorong ke atas. Saat melayang stabil, total
                  dorongan kurang lebih menyeimbangkan berat drone.
                </p>
                <div className="theory-formula">ΣT ≈ m · g <small>saat hover</small></div>
              </article>
              <article className="theory-card">
                <span>02 / ORIENTASI</span>
                <h3>Perbedaan dorongan mengubah arah</h3>
                <p>
                  Mengubah dorongan motor di sisi tertentu menghasilkan torsi.
                  Drone dapat miring (roll atau pitch) untuk bergerak mendatar,
                  sementara perbedaan putaran pasangan motor mengubah yaw.
                </p>
                <div className="theory-formula">τ = r × F <small>torsi motor</small></div>
              </article>
              <article className="theory-card">
                <span>03 / STABILISASI</span>
                <h3>PID mengoreksi penyimpangan</h3>
                <p>
                  Pengendali membandingkan orientasi yang diinginkan dengan
                  kondisi drone. Koreksi proporsional, integral, dan derivatif
                  membantu mengurangi error dan meredam perubahan.
                </p>
                <div className="theory-formula">u = Kp·e + Ki·∫e dt + Kd·de/dt</div>
              </article>
              <article className="theory-card">
                <span>04 / GANGGUAN</span>
                <h3>Angin dan gravitasi memengaruhi terbang</h3>
                <p>
                  Gravitasi selalu menarik drone ke bawah. Angin memberi gaya
                  tambahan, sedangkan kendali motor dan koreksi orientasi
                  membantu drone merespons gangguan tersebut.
                </p>
                <div className="theory-formula">ΣF = T + F<sub>angin</sub> + F<sub>gravitasi</sub></div>
              </article>
            </div>
          </div>
        </section>

        <section className="theory-topology">
          <div className={`${pageWidth} theory-topology-inner`}>
            <div className="eyebrow">ARSITEKTUR SISTEM</div>
            <h2>Topologi quadcopter ArduPilot.</h2>
            <p className="theory-section-intro">
              Flight controller menjadi pusat kendali: membaca sensor dan
              perintah pilot, lalu mengirim sinyal ke ESC untuk mengatur motor.
            </p>
            <div
              className="topology-diagram"
              role="img"
              aria-label="Penerima radio, GPS, dan power module terhubung ke flight controller ArduPilot; baterai dan PDB memasok ESC; output controller mengendalikan empat motor; Mission Planner berkomunikasi melalui MAVLink."
            >
              <div className="topology-column">
                <span className="topology-label">MASUKAN & DAYA</span>
                <div className="topology-node">
                  <strong>Radio transmitter</strong>
                  <span>Receiver → input RC</span>
                </div>
                <div className="topology-node">
                  <strong>GPS + kompas</strong>
                  <span>Posisi, arah, navigasi</span>
                </div>
                <div className="topology-node">
                  <strong>Baterai + PDB</strong>
                  <span>Distribusi daya ke ESC</span>
                </div>
                <div className="topology-node">
                  <strong>Power module</strong>
                  <span>Pemantauan daya dan suplai ke autopilot</span>
                </div>
              </div>
              <div className="topology-arrow" aria-hidden="true">→</div>
              <div className="topology-controller">
                <span className="topology-label">PUSAT KENDALI</span>
                <strong>Flight controller</strong>
                <span>ArduCopter · IMU · estimator · mixer</span>
              </div>
              <div className="topology-arrow" aria-hidden="true">→</div>
              <div className="topology-column">
                <span className="topology-label">KELUARAN</span>
                <div className="topology-node">
                  <strong>Output motor 1—4</strong>
                  <span>Sinyal kendali dari autopilot</span>
                </div>
                <div className="topology-node">
                  <strong>ESC 1—4</strong>
                  <span>Menerjemahkan sinyal ke daya motor</span>
                </div>
                <div className="topology-node">
                  <strong>Motor + propeller</strong>
                  <span>Empat gaya dorong dan torsi</span>
                </div>
              </div>
              <div className="topology-ground">
                <span className="topology-label">GROUND CONTROL STATION</span>
                <strong>Laptop + Mission Planner</strong>
                <span>USB atau telemetri ↔ MAVLink ↔ flight controller</span>
              </div>
            </div>
            <p className="topology-caveat">
              Jalur konektor, tegangan, dan nomor pin bergantung pada model
              autopilot, ESC, serta power module. Ikuti diagram pin dari
              produsen perangkat yang digunakan.
            </p>
          </div>
        </section>

        <section className={`${pageWidth} theory-equipment`}>
          <div className="eyebrow">PERSIAPAN PERANGKAT</div>
          <h2>Alat dan komponen yang dibutuhkan.</h2>
          <div className="equipment-grid">
            <article>
              <span>01 / RANGKA & PENGGERAK</span>
              <p>Frame quadcopter, empat motor brushless, ESC 4-in-1 atau empat ESC, serta propeller CW/CCW yang sesuai.</p>
            </article>
            <article>
              <span>02 / KENDALI & SENSOR</span>
              <p>Flight controller yang mendukung ArduPilot, receiver dan radio transmitter, serta GPS/kompas untuk fitur navigasi.</p>
            </article>
            <article>
              <span>03 / DAYA & KOMUNIKASI</span>
              <p>Baterai yang sesuai dengan batas komponen, power module/PDB, kabel USB data, dan radio telemetri opsional.</p>
            </article>
            <article>
              <span>04 / PERAKITAN & KESELAMATAN</span>
              <p>Obeng, solder dan multimeter bila diperlukan, pengikat rangka, charger baterai yang sesuai, serta pelindung mata.</p>
            </article>
          </div>
        </section>

        <section className="theory-integration">
          <div className={`${pageWidth} theory-integration-inner`}>
            <div className="eyebrow">ALUR INTEGRASI</div>
            <h2>Konfigurasi ArduPilot lewat Mission Planner.</h2>
            <p className="theory-section-intro">
              Nama menu dapat sedikit berubah antarversi. Pilih firmware dan
              lakukan kalibrasi sesuai autopilot, receiver, dan ESC yang benar-benar dipakai.
            </p>
            <ol className="integration-steps">
              <li>
                <span>01</span>
                <div>
                  <h3>Rakit dan periksa sambungan</h3>
                  <p>
                    Pasang flight controller dengan orientasi yang benar.
                    Hubungkan receiver, sensor, power module, dan sinyal ESC
                    sesuai dokumentasi board. Cocokkan urutan motor dan arah
                    putar dengan frame yang dipilih.
                  </p>
                </div>
              </li>
              <li>
                <span>02</span>
                <div>
                  <h3>Pasang firmware Copter</h3>
                  <p>
                    Instal Mission Planner dari situs resmi ArduPilot. Sambungkan
                    autopilot melalui kabel USB data, buka Initial Setup →
                    Install Firmware, lalu pilih Copter/ArduCopter yang stabil
                    dan tersedia untuk board tersebut. Tunggu board restart.
                  </p>
                </div>
              </li>
              <li>
                <span>03</span>
                <div>
                  <h3>Hubungkan dan pilih tipe frame</h3>
                  <p>
                    Pilih COM port autopilot dan baud rate yang sesuai di kanan
                    atas Mission Planner, lalu tekan Connect. Pada Initial
                    Setup → Mandatory Hardware → Frame Type, pilih Quad dan
                    tipe X atau Plus sesuai rangka fisik; tulis perubahan dan
                    reboot bila diminta.
                  </p>
                </div>
              </li>
              <li>
                <span>04</span>
                <div>
                  <h3>Kalibrasi sensor dan input</h3>
                  <p>
                    Di Mandatory Hardware, ikuti wizard accelerometer, kompas
                    (jauhkan dari logam dan sumber gangguan), radio/RC, serta
                    ESC bila jenis ESC memerlukannya. Atur flight mode dan
                    failsafe sesuai receiver serta sistem daya.
                  </p>
                </div>
              </li>
              <li>
                <span>05</span>
                <div>
                  <h3>Uji motor tanpa propeller</h3>
                  <p>
                    Lepas semua propeller sebelum memakai Motor Test. Verifikasi
                    nomor motor dan arah putar; koreksi kabel atau konfigurasi
                    sesuai dokumentasi frame. Jangan lanjutkan bila urutan atau
                    arah motor belum benar.
                  </p>
                </div>
              </li>
              <li>
                <span>06</span>
                <div>
                  <h3>Lakukan pemeriksaan sebelum penerbangan</h3>
                  <p>
                    Periksa pesan pre-arm, radio, GPS bila digunakan, tegangan
                    baterai, failsafe, dan kondisi area. Ikuti checklist first
                    flight ArduPilot; lakukan uji terbang awal di tempat terbuka
                    yang aman dan patuhi aturan setempat.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className={`${pageWidth} theory-controls`}>
          <div>
            <div className="eyebrow">KENDALI DI AEROLAB</div>
            <h2>Hubungkan teori dengan praktik.</h2>
            <p>
              Pilih mode penerbangan, amati telemetri, lalu ubah masukan untuk
              melihat bagaimana respons quadcopter berubah.
            </p>
          </div>
          <div className="theory-mode-list">
            <article>
              <span>ALT HOLD</span>
              <p>W/S mengatur gerak naik-turun; sistem membantu mempertahankan ketinggian.</p>
            </article>
            <article>
              <span>STABILIZE</span>
              <p>W/S mengatur gas secara langsung, sementara stabilisasi orientasi tetap bekerja.</p>
            </article>
            <article>
              <span>ARAH TERBANG</span>
              <p>Tombol panah mengatur roll dan pitch; A/D mengatur yaw.</p>
            </article>
          </div>
        </section>

        <section className="theory-note">
          <div className={pageWidth}>
            <span>CATATAN MODEL</span>
            <p>
              Simulasi ini menggunakan model fisika edukasi dengan langkah
              perhitungan tetap 250 Hz. Hasilnya membantu memahami prinsip
              dasar, tetapi bukan pengganti spesifikasi atau flight controller
              drone fisik.
            </p>
          </div>
        </section>

        <section className={`${pageWidth} theory-references`}>
          <div className="eyebrow">DOKUMENTASI RESMI</div>
          <div className="reference-links">
            <a href="https://ardupilot.org/copter/docs/initial-setup.html" target="_blank" rel="noreferrer">First Time Setup ↗</a>
            <a href="https://ardupilot.org/copter/docs/common-connect-mission-planner-autopilot.html" target="_blank" rel="noreferrer">Connect Mission Planner ↗</a>
            <a href="https://ardupilot.org/copter/docs/configuring-hardware.html" target="_blank" rel="noreferrer">Mandatory Hardware Configuration ↗</a>
            <a href="https://ardupilot.org/copter/docs/frame-type-configuration.html" target="_blank" rel="noreferrer">Frame Type Configuration ↗</a>
            <a href="https://ardupilot.org/copter/docs/connect-escs-and-motors.html" target="_blank" rel="noreferrer">Connect ESCs and Motors ↗</a>
            <a href="https://ardupilot.org/copter/docs/flying-arducopter.html" target="_blank" rel="noreferrer">First Flight with Copter ↗</a>
          </div>
        </section>

        <section className={`${pageWidth} theory-cta`}>
          <div>
            <div className="eyebrow">SIAP MENCOBA?</div>
            <h2>Lihat konsepnya bekerja.</h2>
          </div>
          <a className="button button-primary" href="#/simulasi">
            Buka simulasi <span aria-hidden="true">↗</span>
          </a>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className={`${pageWidth} footer-inner`}>
        <Brand />
        <p>Simulasi edukasi penerbangan quadcopter.<br />Terbang dengan rasa ingin tahu.</p>
        <div className="footer-links">
          <a href="#/simulasi">Simulasi</a>
          <a href="#/tentang">Tentang</a>
          <a href="#/dasar-teori">Dasar Teori</a>
          <a href="https://github.com/CaptHiyaku/Quadcopter-Simulation-fix" target="_blank" rel="noreferrer">GitHub ↗</a>
        </div>
        <span className="copyright">© AEROLAB · DIBUAT UNTUK BELAJAR</span>
      </div>
    </footer>
  );
}

function App() {
  const [page, setPage] = useState<Page>(getPage);

  useEffect(() => {
    const updatePage = () => {
      setPage(getPage());
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", updatePage);
    return () => window.removeEventListener("hashchange", updatePage);
  }, []);

  useEffect(() => {
    document.title =
      page === "simulation"
        ? "Simulasi — AeroLab Quadcopter"
        : page === "about"
          ? "Tentang — AeroLab Quadcopter"
          : page === "theory"
            ? "Dasar Teori — AeroLab Quadcopter"
          : "AeroLab — Quadcopter Simulator";
  }, [page]);

  return (
    <>
      <SiteHeader page={page} />
      {page === "simulation" ? (
        <SimulationPage />
      ) : page === "about" ? (
        <AboutPage />
      ) : page === "theory" ? (
        <TheoryPage />
      ) : (
        <HomePage />
      )}
    </>
  );
}

export default App;
>>>>>>> 9c29eae2a8857ba1fae7f3e139f7ccee66b1f56f
