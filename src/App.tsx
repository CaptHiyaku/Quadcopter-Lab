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
    </div>
  );
}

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
      </div>
    </div>
  );
}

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