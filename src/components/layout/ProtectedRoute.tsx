import { useEffect, type ReactNode } from "react";
import { useAuth } from "../../context/AuthContext";
import type { UserRole } from "../../types";

interface ProtectedRouteProps {
  children: ReactNode;
  redirectTo?: string;
  allowedRoles?: readonly UserRole[];
  fallback?: ReactNode;
}

export function ProtectedRoute({
  children,
  redirectTo = "#/login",
  allowedRoles,
  fallback,
}: ProtectedRouteProps) {
  const { user, isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading || isAuthenticated) return;
    const currentHash = window.location.hash || "#/";
    const nextPath = currentHash.replace(/^#/, "") || "/dashboard";
    const target =
      redirectTo.includes("?") || nextPath === "/login"
        ? redirectTo
        : `${redirectTo}?next=${encodeURIComponent(nextPath)}`;

    if (window.location.hash !== target) {
      window.location.hash = target;
    }
  }, [isAuthenticated, isLoading, redirectTo]);

  if (isLoading) {
    return (
      fallback ?? (
        <div className="flex min-h-[50vh] items-center justify-center px-4">
          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 px-5 py-4 text-sm text-slate-300">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" />
            Memeriksa sesi pengguna...
          </div>
        </div>
      )
    );
  }

  if (!isAuthenticated || !user) {
    return (
      fallback ?? (
        <div className="mx-auto flex min-h-[55vh] max-w-md flex-col items-center justify-center px-4 text-center">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8">
            <h1 className="text-lg font-semibold text-slate-100">
              Akses Memerlukan Login
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Mengalihkan ke halaman masuk agar kamu dapat mengelola proyek dan
              parameter PID.
            </p>
            <a
              href={redirectTo}
              className="mt-5 inline-flex rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 transition-colors hover:bg-sky-400"
            >
              Ke Halaman Masuk
            </a>
          </div>
        </div>
      )
    );
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto flex min-h-[55vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-8">
          <h1 className="text-lg font-semibold text-amber-200">
            Akses Dibatasi
          </h1>
          <p className="mt-2 text-sm text-amber-100/80">
            Akun dengan peran <span className="font-semibold">{user.role}</span>{" "}
            tidak memiliki izin untuk membuka halaman ini.
          </p>
          <a
            href="#/dashboard"
            className="mt-5 inline-flex rounded-lg border border-amber-400/40 bg-slate-950/60 px-4 py-2 text-sm font-medium text-amber-200 transition-colors hover:bg-slate-900"
          >
            Kembali ke Dashboard
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}