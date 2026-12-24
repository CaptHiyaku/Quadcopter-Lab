import { Brand } from "./Brand";

const FOOTER_LINKS = [
  { label: "Beranda", href: "#/" },
  { label: "Simulasi 3D", href: "#/simulation" },
  { label: "Teori PID", href: "#/theory" },
  { label: "Dashboard", href: "#/dashboard" },
  { label: "Tentang", href: "#/about" },
] as const;

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-800/80 bg-slate-950">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <Brand size="md" showSubtitle href="#/" />
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Ruang kerja desain quadcopter, simulasi respons PID, AutoTune, dan
              uji terbang 3D berbasis web untuk eksperimen kontrol penerbangan.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:gap-12">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                Navigasi
              </h2>
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-400 sm:flex-col">
                {FOOTER_LINKS.map((link) => (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      className="transition-colors hover:text-sky-300"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-300">
                Teknologi
              </h2>
              <ul className="mt-3 space-y-2 text-sm text-slate-400">
                <li>React 19 · TypeScript · Vite</li>
                <li>Tailwind CSS v4 · Canvas 3D</li>
                <li>Kontroler PID &amp; Fisika 250 Hz</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-800/70 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>&copy; {year} AeroLab Quadcopter. Mode penyimpanan lokal aktif.</p>
          <p>
            Nilai PID hasil simulasi bersifat estimasi — verifikasi ulang pada
            wahana fisik.
          </p>
        </div>
      </div>
    </footer>
  );
}