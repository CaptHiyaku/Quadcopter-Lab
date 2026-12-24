import { useAuth } from "../context/AuthContext";

const ARCHITECTURE_LAYERS = [
  {
    layer: "src/types/",
    title: "Kontrak Data",
    detail:
      "Mendefinisikan tipe akun, sesi, desain hardware multirotor, gain PID, hasil AutoTune, dan konfigurasi simulasi 3D.",
  },
  {
    layer: "src/services/",
    title: "Penyimpanan & Autentikasi",
    detail:
      "Mengelola autentikasi demo, CRUD proyek drone, dan impor/ekspor JSON secara persisten melalui localStorage.",
  },
  {
    layer: "src/context/",
    title: "State Global",
    detail:
      "AuthContext dan ProjectContext menyinkronkan sesi aktif lintas tab serta menghubungkan seluruh halaman workspace.",
  },
  {
    layer: "src/core/",
    title: "Engine Fisika & Kontrol",
    detail:
      "Berisi kalkulator spesifikasi drone, kontroler PID 250 Hz, optimasi AutoTune koordinat, serta engine simulasi dan renderer 3D.",
  },
  {
    layer: "src/components/ & src/pages/",
    title: "Antarmuka & Routing",
    detail:
      "Komponen UI modular berbasis React + Tailwind CSS v4 dengan navigasi hash URL yang ringan tanpa ketergantungan backend.",
  },
] as const;

const PHYSICS_MODELS = [
  {
    title: "Gaya Dorong Statis Propeller",
    detail:
      "Menggunakan estimasi proporsional kerapatan udara (1.225 kg/m³), rasio pitch/diameter, jumlah bilah, dan putaran motor terbebani terhadap tegangan nominal LiPo (3.7 V/sel).",
  },
  {
    title: "Daya & Waktu Terbang Hover",
    detail:
      "Dihitung melalui teori momentum (Froude) dari total luas cakram rotor, faktor efisiensi gabungan motor–ESC–propeller, serta batas aman 80% kapasitas baterai.",
  },
  {
    title: "Momen Inersia & Plant Dinamika",
    detail:
      "Massa dipisah antara pusat (baterai, FC, payload) dan bagian terluar (lengan, motor, prop) sehingga perubahan wheelbase atau geometri frame langsung memengaruhi respons PID.",
  },
  {
    title: "Kontroler PID & AutoTune",
    detail:
      "Loop diskret default 250 Hz dengan anti-windup (IMAX), derivative-on-measurement terfilter, dan optimasi koordinat multi-tahap terhadap rise time, overshoot, settling time, serta skor osilasi.",
  },
] as const;

export function AboutPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 pb-20 pt-10 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="space-y-4">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-400">
          Tentang Platform
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl">
          AeroLab Quadcopter
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-slate-400">
          AeroLab adalah laboratorium web untuk merancang konfigurasi
          multirotor, mensimulasikan karakteristik respons kontroler PID,
          menjalankan AutoTune berbasis fisika, dan menguji kestabilan wahana di
          ruang simulasi 3D sebelum parameter dibawa ke flight controller fisik.
        </p>
      </section>

      {/* Model Fisika */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold tracking-tight text-slate-100">
          Dasar Model Fisika &amp; Simulasi
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {PHYSICS_MODELS.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5"
            >
              <h3 className="text-sm font-semibold text-slate-100">
                {item.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {item.detail}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Arsitektur Aplikasi */}
      <section className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65">
        <div className="border-b border-slate-800/80 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-100">
            Arsitektur Kode Sumber
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Dibangun dengan React, TypeScript, Vite, Tailwind CSS v4, dan Canvas 3D.
          </p>
        </div>
        <div className="divide-y divide-slate-800/70">
          {ARCHITECTURE_LAYERS.map((row) => (
            <div
              key={row.layer}
              className="grid gap-2 px-5 py-3.5 sm:grid-cols-12 sm:items-center"
            >
              <code className="font-mono text-xs font-semibold text-sky-300 sm:col-span-4">
                {row.layer}
              </code>
              <div className="sm:col-span-8">
                <p className="text-xs font-semibold text-slate-200">
                  {row.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  {row.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Privasi & Penyimpanan */}
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5">
        <h2 className="text-base font-semibold text-slate-100">
          Penyimpanan Lokal &amp; Portabilitas Data
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Seluruh akun, proyek drone, konfigurasi PID, dan riwayat AutoTune
          disimpan langsung di <span className="font-mono text-slate-200">localStorage</span>{" "}
          browser pengguna sehingga aplikasi dapat dijalankan secara penuh di sisi
          klien. Gunakan fitur ekspor JSON di workspace jika ingin mencadangkan
          atau memindahkan proyek ke perangkat lain.
        </p>
      </section>

      {/* Catatan Keselamatan */}
      <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
        <h2 className="text-sm font-semibold text-amber-200">
          Catatan Keselamatan Penerbangan Fisik
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-amber-100/85">
          Nilai spesifikasi (gaya dorong, arus hover, waktu terbang) dan gain
          PID hasil simulasi bersifat estimasi matematis — belum memperhitungkan
          fleksibilitas mekanis frame nyata, ketidaksinkronan ESC, maupun
          vibrasi baling-baling. Saat menguji file{" "}
          <span className="font-mono">.param</span> di flight controller seperti
          Pixhawk / ArduCopter, pastikan kalibrasi sensor selesai, uji arah
          motor tanpa baling-baling terlebih dahulu, dan lakukan uji hover awal
          di area aman dengan kontrol penuh pilot.
        </p>
      </section>

      {/* Navigasi Cepat */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <a
          href={isAuthenticated ? "#/dashboard" : "#/login"}
          className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
        >
          {isAuthenticated ? "Buka Dashboard" : "Masuk ke AeroLab"}
        </a>
        <a
          href="#/simulation"
          className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-sky-500/50"
        >
          Buka Simulasi 3D
        </a>
        <a
          href="#/theory"
          className="rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-sky-500/50"
        >
          Lab Teori PID
        </a>
      </div>
    </div>
  );
}