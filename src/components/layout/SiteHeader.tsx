import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import type { UserRole } from "../../types";
import { Brand } from "./Brand";

interface SiteHeaderProps {
  currentPath?: string;
  onNavigate?: (hashPath: string) => void;
}

interface NavItem {
  label: string;
  path: string;
  href: string;
  requiresAuth?: boolean;
}

const ROLE_LABELS: Record<UserRole, string> = {
  pilot: "Pilot",
  engineer: "Engineer",
  admin: "Admin",
};

const NAV_ITEMS: readonly NavItem[] = [
  { label: "Beranda", path: "/", href: "#/" },
  { label: "Simulasi", path: "/simulation", href: "#/simulation" },
  { label: "Teori PID", path: "/theory", href: "#/theory" },
  { label: "Tentang", path: "/about", href: "#/about" },
  {
    label: "Dashboard",
    path: "/dashboard",
    href: "#/dashboard",
    requiresAuth: true,
  },
];

function normalizeHashPath(rawHash: string): string {
  const withoutHash = rawHash.replace(/^#/, "");
  const [pathOnly] = withoutHash.split("?");
  if (!pathOnly || pathOnly === "/") return "/";
  return pathOnly.startsWith("/") ? pathOnly : `/${pathOnly}`;
}

function isRouteActive(currentPath: string, itemPath: string): boolean {
  if (itemPath === "/") {
    return currentPath === "/";
  }
  if (itemPath === "/dashboard") {
    return (
      currentPath === "/dashboard" ||
      currentPath.startsWith("/dashboard/") ||
      currentPath.startsWith("/projects/")
    );
  }
  return currentPath === itemPath || currentPath.startsWith(`${itemPath}/`);
}

export function SiteHeader({ currentPath, onNavigate }: SiteHeaderProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const [internalPath, setInternalPath] = useState<string>(() =>
    typeof window !== "undefined" ? normalizeHashPath(window.location.hash) : "/",
  );
  const [menuOpen, setMenuOpen] = useState(false);

  const activePath =
    currentPath !== undefined ? normalizeHashPath(currentPath) : internalPath;

  useEffect(() => {
    if (currentPath !== undefined) return;
    const handleHashChange = () => {
      setInternalPath(normalizeHashPath(window.location.hash));
      setMenuOpen(false);
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, [currentPath]);

  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.requiresAuth || isAuthenticated,
  );

  const navigate = (href: string) => {
    setMenuOpen(false);
    if (onNavigate) {
      onNavigate(href);
    } else {
      window.location.hash = href;
    }
  };

  const handleLogout = () => {
    logout();
    navigate("#/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Brand size="md" showSubtitle href="#/" />

        {/* Navigasi desktop */}
        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {visibleItems.map((item) => {
            const active = isRouteActive(activePath, item.path);
            return (
              <a
                key={item.path}
                href={item.href}
                onClick={(e) => {
                  if (onNavigate) {
                    e.preventDefault();
                    navigate(item.href);
                  }
                }}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-sky-500/15 text-sky-300 ring-1 ring-inset ring-sky-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-slate-100"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Aksi akun desktop */}
        <div className="hidden items-center gap-3 md:flex">
          {isAuthenticated && user ? (
            <>
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/20 text-xs font-semibold text-sky-300">
                  {user.name.trim().charAt(0).toUpperCase() || "U"}
                </div>
                <div className="leading-tight">
                  <p className="max-w-[140px] truncate text-xs font-medium text-slate-100">
                    {user.name}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-sky-400">
                    {ROLE_LABELS[user.role]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
              >
                Keluar
              </button>
            </>
          ) : (
            <a
              href="#/login"
              onClick={(e) => {
                if (onNavigate) {
                  e.preventDefault();
                  navigate("#/login");
                }
              }}
              className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 shadow-sm shadow-sky-900/40 transition-colors hover:bg-sky-400"
            >
              Masuk
            </a>
          )}
        </div>

        {/* Tombol menu mobile */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900/80 text-slate-200 hover:bg-slate-800 md:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className="h-5 w-5"
          >
            {menuOpen ? (
              <path d="M6 6l12 12M18 6L6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Drawer mobile */}
      {menuOpen && (
        <div className="border-t border-slate-800/80 bg-slate-950/95 px-4 pb-4 pt-3 md:hidden">
          <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
            {visibleItems.map((item) => {
              const active = isRouteActive(activePath, item.path);
              return (
                <a
                  key={item.path}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.href);
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-sky-500/15 text-sky-300"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-slate-100"
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-slate-800 pt-3">
            {isAuthenticated && user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-100">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-slate-400">
                    {ROLE_LABELS[user.role]} · {user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <a
                href="#/login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate("#/login");
                }}
                className="block w-full rounded-lg bg-sky-500 px-4 py-2.5 text-center text-sm font-medium text-slate-950 hover:bg-sky-400"
              >
                Masuk ke AeroLab
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}