import { useEffect, useState, type FormEvent } from "react";
import { Brand } from "../components/layout/Brand";
import { useAuth } from "../context/AuthContext";
import {
  DEMO_ACCOUNT_EMAIL,
  DEMO_ACCOUNT_PASSWORD,
} from "../services/authService";
import type { UserRole } from "../types";

type AuthMode = "login" | "register";

const ROLE_OPTIONS: readonly {
  value: UserRole;
  label: string;
  description: string;
}[] = [
  {
    value: "pilot",
    label: "Pilot",
    description: "Fokus uji terbang 3D, preset stabil, dan evaluasi respons.",
  },
  {
    value: "engineer",
    label: "Engineer",
    description: "Perancangan hardware, tuning PID manual, dan ekspor .param.",
  },
  {
    value: "admin",
    label: "Admin",
    description: "Akses penuh pengelolaan eksperimen dan konfigurasi proyek.",
  },
];

function getNextRouteFromHash(): string {
  if (typeof window === "undefined") return "/dashboard";
  const rawHash = window.location.hash.replace(/^#/, "");
  const queryIndex = rawHash.indexOf("?");
  if (queryIndex === -1) return "/dashboard";

  const params = new URLSearchParams(rawHash.slice(queryIndex + 1));
  const next = params.get("next");
  if (!next || !next.startsWith("/") || next.startsWith("/login")) {
    return "/dashboard";
  }
  return next;
}

function getFriendlyError(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function LoginPage() {
  const {
    user,
    isAuthenticated,
    error: authError,
    login,
    loginDemo,
    register,
    logout,
    clearError,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [nextRoute, setNextRoute] = useState<string>(getNextRouteFromHash);

  // State form login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // State form register
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [regRole, setRegRole] = useState<UserRole>("engineer");

  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const syncNext = () => setNextRoute(getNextRouteFromHash());
    window.addEventListener("hashchange", syncNext);
    return () => window.removeEventListener("hashchange", syncNext);
  }, []);

  const displayedError = localError ?? authError;

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    clearError();
  };

  const navigateAfterAuth = () => {
    window.location.hash = `#${nextRoute}`;
  };

  const handleLoginSubmit = (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearError();

    const email = loginEmail.trim();
    if (!email || !loginPassword) {
      setLocalError("Mohon isi email dan kata sandi.");
      return;
    }

    setIsSubmitting(true);
    try {
      login({ email, password: loginPassword });
      navigateAfterAuth();
    } catch (err) {
      setLocalError(getFriendlyError(err, "Email atau kata sandi tidak cocok."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = () => {
    setLocalError(null);
    clearError();
    setIsSubmitting(true);
    try {
      loginDemo();
      navigateAfterAuth();
    } catch (err) {
      setLocalError(getFriendlyError(err, "Gagal masuk menggunakan akun demo."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    clearError();

    const name = regName.trim();
    const email = regEmail.trim();

    if (name.length < 2) {
      setLocalError("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (!email || !email.includes("@")) {
      setLocalError("Masukkan alamat email yang valid.");
      return;
    }
    if (regPassword.length < 6) {
      setLocalError("Kata sandi minimal 6 karakter.");
      return;
    }
    if (regPassword !== regConfirm) {
      setLocalError("Konfirmasi kata sandi tidak sama.");
      return;
    }

    setIsSubmitting(true);
    try {
      register({
        name,
        email,
        password: regPassword,
        role: regRole,
      });
      navigateAfterAuth();
    } catch (err) {
      setLocalError(getFriendlyError(err, "Gagal mendaftarkan akun baru."));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isAuthenticated && user) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-lg flex-col items-center justify-center px-4 py-12">
        <div className="w-full rounded-3xl border border-slate-800/90 bg-slate-900/80 p-8 text-center shadow-2xl shadow-slate-950/70">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/20 text-lg font-bold text-sky-300">
            {user.name.trim().charAt(0).toUpperCase() || "U"}
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-100">
            Kamu sudah masuk sebagai {user.name}
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            {user.email} · Peran{" "}
            <span className="font-semibold uppercase text-sky-300">
              {user.role}
            </span>
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <a
              href={`#${nextRoute}`}
              className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
            >
              Lanjut ke Workspace
            </a>
            <a
              href="#/simulation"
              className="rounded-xl border border-slate-700 bg-slate-800/80 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700"
            >
              Simulasi 3D
            </a>
          </div>

          <button
            type="button"
            onClick={logout}
            className="mt-5 text-xs font-medium text-rose-300 underline-offset-4 hover:underline"
          >
            Keluar dari akun ini
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14">
      <div className="grid items-stretch gap-8 lg:grid-cols-12">
        {/* Panel Informasi Kiri */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-800/90 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/35 p-8 lg:col-span-5">
          <div className="space-y-6">
            <Brand size="lg" showSubtitle asLink={false} />

            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
                Ruang Kerja Desain &amp; Tuning PID Multirotor
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                Masuk untuk menyimpan banyak build drone, mengelola riwayat
                AutoTune, dan mengekspor file{" "}
                <span className="font-mono text-slate-200">.param</span>{" "}
                ArduCopter langsung dari browser.
              </p>
            </div>

            <ul className="space-y-3 border-t border-slate-800/80 pt-5 text-xs text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400" />
                <span>
                  Proyek starter siap pakai langsung tersedia di akun demo.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                <span>
                  Seluruh data tersimpan lokal di{" "}
                  <span className="font-mono">localStorage</span> dan dapat
                  dicadangkan kapan saja sebagai JSON.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                <span>
                  Terhubung langsung ke lab step response 250 Hz dan simulasi
                  terbang 3D.
                </span>
              </li>
            </ul>
          </div>

          <div className="mt-8 rounded-2xl border border-sky-500/25 bg-slate-950/75 p-4 text-xs">
            <p className="font-semibold uppercase tracking-[0.12em] text-sky-400">
              Kredensial Akun Demo
            </p>
            <div className="mt-2 space-y-1 font-mono text-[11px] text-slate-300">
              <p>
                Email: <span className="text-slate-100">{DEMO_ACCOUNT_EMAIL}</span>
              </p>
              <p>
                Sandi:{" "}
                <span className="text-slate-100">{DEMO_ACCOUNT_PASSWORD}</span>
              </p>
            </div>
          </div>
        </section>

        {/* Panel Form Kanan */}
        <section className="rounded-3xl border border-slate-800/90 bg-slate-900/75 p-6 sm:p-8 lg:col-span-7">
          {/* Tab Switcher */}
          <div
            role="tablist"
            aria-label="Pilih mode autentikasi"
            className="grid grid-cols-2 rounded-xl border border-slate-800 bg-slate-950/90 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              onClick={() => switchMode("login")}
              className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                mode === "login"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              onClick={() => switchMode("register")}
              className={`rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                mode === "register"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Daftar Akun
            </button>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              {displayedError}
            </div>
          )}

          {mode === "login" ? (
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Email</span>
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="nama@domain.com"
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Kata Sandi
                </span>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 pr-16 text-sm text-slate-100 placeholder:text-slate-600 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                  >
                    {showPassword ? "Sembunyi" : "Lihat"}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Memproses..." : "Masuk ke Workspace"}
              </button>

              <div className="relative my-5 flex items-center justify-center">
                <span className="w-full border-t border-slate-800" />
                <span className="shrink-0 px-3 text-[11px] uppercase tracking-wider text-slate-500">
                  atau
                </span>
                <span className="w-full border-t border-slate-800" />
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleDemoLogin}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-sm font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Masuk Cepat dengan Akun Demo
              </button>

              {nextRoute !== "/dashboard" && (
                <p className="text-center font-mono text-[11px] text-slate-500">
                  Tujuan setelah login: #{nextRoute}
                </p>
              )}
            </form>
          ) : (
            <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">
                    Nama Lengkap
                  </span>
                  <input
                    type="text"
                    autoComplete="name"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Contoh: Hilmi Arya"
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">
                    Email
                  </span>
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="nama@domain.com"
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40"
                  />
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">
                    Kata Sandi
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">
                    Konfirmasi Sandi
                  </span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={regConfirm}
                    onChange={(e) => setRegConfirm(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-300">
                  Pilih Peran Workspace
                </span>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {ROLE_OPTIONS.map((opt) => {
                    const active = regRole === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setRegRole(opt.value)}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? "border-sky-500/70 bg-sky-500/15 text-sky-200"
                            : "border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                        }`}
                      >
                        <span className="block text-xs font-semibold">
                          {opt.label}
                        </span>
                        <span className="mt-1 block text-[10px] leading-snug opacity-80">
                          {opt.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Membuat Akun..." : "Daftar & Buka Workspace"}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}