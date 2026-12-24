import { useState } from "react";
import { DroneArtwork } from "../components/home/DroneArtwork";
import { useAuth } from "../context/AuthContext";

const ACCENT_PREVIEW_OPTIONS: readonly { label: string; color: string }[] = [
  { label: "Cyan", color: "#38bdf8" },
  { label: "Emerald", color: "#10b981" },
  { label: "Amber", color: "#f59e0b" },
  { label: "Orange", color: "#f97316" },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Rancang Hardware",
    description:
      "Atur geometri frame Quad/Hexa, wheelbase, motor KV, ukuran baling-baling, ESC, dan baterai LiPo dengan validasi clearance otomatis.",
  },
  {
    step: "02",
    title: "Tuning PID Manual",
    description:
      "Geser Kp, Ki, dan Kd untuk sumbu Roll, Pitch, dan Yaw sambil memantau grafik step response 250 Hz dan uji gangguan angin.",
  },
  {
    step: "03",
    title: "AutoTune Multi-Tahap",
    description:
      "Jalankan pencarian koordinat otomatis dengan profil Smooth, Balanced, Crisp, atau Aggressive lalu bandingkan kurva before/after.",
  },
  {
    step: "04",
    title: "Simulasi 3D & Ekspor",
    description:
      "Uji kendali wahana langsung di simulasi penerbangan 3D, simpan cadangan proyek sebagai JSON, atau unduh file .param ArduCopter.",
  },
] as const;

const FEATURE_CARDS = [
  {
    title: "Kalkulator Fisika & Clearance",
    description:
      "Menghitung berat total (AUW), thrust-to-weight ratio, throttle hover, estimasi arus, waktu terbang (80% kapasitas), dan momen inersia 3 sumbu.",
    tag: "Designer",
  },
  {
    title: "Grafik Step Response Interaktif",
    description:
      "Visualisasi kurva SVG lengkap dengan band settling ±2%, pembacaan hover presisi, skor osilasi, dan indikator stabilitas otomatis.",
    tag: "PID Lab",
  },
  {
    title: "AutoTune Berbasis Simulasi",
    description:
      "Optimasi gain per sumbu maupun serentak untuk Roll, Pitch, dan Yaw dengan riwayat eksperimen yang dapat diterapkan ulang kapan saja.",
    tag: "AutoTune",
  },
  {
    title: "Ruang Uji Terbang 3D",
    description:
      "Uji respons drone dari konfigurasi proyekmu di lingkungan Canvas 3D lengkap dengan telemetri sikap, ketinggian, dan throttle.",
    tag: "Simulasi",
  },
  {
    title: "Ekspor ArduCopter (.param)",
    description:
      "Konversi konfigurasi rate PID, AltHold, batas sudut, dan laju yaw ke format parameter ArduCopter siap salin maupun unduh.",
    tag: "ArduPilot",
  },
  {
    title: "Manajemen Proyek Lokal",
    description:
      "Kelola banyak build sekaligus dengan duplikasi, impor/ekspor JSON, dan akun demo bawaan langsung di browser tanpa setup server.",
    tag: "Workspace",
  },
] as const;

export function HomePage() {
  const { isAuthenticated } = useAuth();
  const [previewAccent, setPreviewAccent] = useState("#38bdf8");

  const primaryHref = isAuthenticated ? "#/dashboard" : "#/login";
  const primaryLabel = isAuthenticated ? "Buka Dashboard Proyek" : "Mulai & Masuk Workspace";

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-10 sm:px-6 lg:px-8 lg:pt-14">
      {/* Hero Section */}
      <section className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 text-xs font-medium text-sky-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Lab Desain, PID Tuning &amp; Simulasi Quadcopter
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-100 sm:text-5xl sm:leading-[1.12]">
            Rancang, Uji, dan Tuning{" "}
            <span className="text-sky-400">Kontroler PID</span> Drone Sebelum
            Terbang
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-400">
            AeroLab menyatukan perancangan hardware multirotor, analisis gaya
            dorong &amp; inersia, grafik step response real-time, AutoTune
            otomatis, hingga simulasi terbang 3D dalam satu antarmuka web.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href={primaryHref}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-950/50 transition-colors hover:bg-sky-400"
            >
              {primaryLabel}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4"
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </a>

            <a
              href="#/simulation"
              className="rounded-xl border border-slate-700 bg-slate-900/90 px-5 py-3 text-sm font-medium text-slate-100 transition-colors hover:border-sky-500/50 hover:bg-slate-800"
            >
              Coba Simulasi 3D
            </a>

            <a
              href="#/theory"
              className="rounded-xl px-4 py-3 text-sm font-medium text-slate-300 transition-colors hover:text-sky-300"
            >
              Pelajari Teori PID
            </a>
          </div>

          {/* Ringkasan Telemetri Singkat */}
          <dl className="grid grid-cols-3 gap-4 border-t border-slate-800/80 pt-6 font-mono">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">
                Control Loop
              </dt>
              <dd className="mt-1 text-lg font-semibold text-slate-100">
                250 Hz
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">
                Konfigurasi
              </dt>
              <dd className="mt-1 text-lg font-semibold text-slate-100">
                Quad / Hexa
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-slate-500">
                Ekspor FC
              </dt>
              <dd className="mt-1 text-lg font-semibold text-sky-300">
                .param / JSON
              </dd>
            </div>
          </dl>
        </div>

        <div className="space-y-3 lg:col-span-6">
          <DroneArtwork accentColor={previewAccent} animated showTelemetryBadges />

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-400">
            <span className="font-mono text-[11px]">
              Pratinjau aksen frame ArduCopter Quad X
            </span>
            <div className="flex items-center gap-2">
              {ACCENT_PREVIEW_OPTIONS.map((opt) => {
                const active = previewAccent === opt.color;
                return (
                  <button
                    key={opt.color}
                    type="button"
                    aria-label={`Ubah warna aksen ke ${opt.label}`}
                    onClick={() => setPreviewAccent(opt.color)}
                    className={`h-5 w-5 rounded-full border-2 transition-transform hover:scale-110 ${
                      active ? "border-white ring-2 ring-sky-400/50" : "border-slate-700"
                    }`}
                    style={{ backgroundColor: opt.color }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Alur Kerja */}
      <section className="mt-20">
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-400">
              Alur Kerja
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-100">
              Empat Langkah dari Konsep ke Parameter Terbang
            </h2>
          </div>
          <a
            href="#/about"
            className="text-sm font-medium text-sky-400 transition-colors hover:text-sky-300"
          >
            Lihat detail model fisika &rarr;
          </a>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => (
            <article
              key={item.step}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5"
            >
              <span className="font-mono text-xs font-semibold text-sky-400">
                STEP {item.step}
              </span>
              <h3 className="mt-2 text-base font-semibold text-slate-100">
                {item.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Fitur Utama */}
      <section className="mt-20">
        <div className="mb-8">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-400">
            Kemampuan Platform
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-100">
            Semua Perangkat Tuning dalam Satu Ruang Kerja
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURE_CARDS.map((feature) => (
            <article
              key={feature.title}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-5 transition-colors hover:border-slate-700"
            >
              <span className="inline-block rounded-md border border-slate-700/80 bg-slate-950 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-sky-300">
                {feature.tag}
              </span>
              <h3 className="mt-3 text-base font-semibold text-slate-100">
                {feature.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {feature.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* CTA Bawah */}
      <section className="mt-20 overflow-hidden rounded-3xl border border-sky-500/25 bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/40 p-8 sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-100">
              Siap bereksperimen dengan karakter terbang quadcopter kamu?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Masuk dengan akun demo untuk langsung membuka proyek contoh, atau
              pelajari dulu pengaruh Kp, Ki, dan Kd lewat laboratorium interaktif
              di halaman Teori PID.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={primaryHref}
              className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
            >
              {isAuthenticated ? "Ke Dashboard" : "Coba Akun Demo"}
            </a>
            <a
              href="#/theory"
              className="rounded-xl border border-slate-700 bg-slate-950/70 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600"
            >
              Buka Lab Teori PID
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}