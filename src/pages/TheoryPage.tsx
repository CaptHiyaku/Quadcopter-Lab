import { useMemo, useState } from "react";
import { StepResponseChart } from "../components/pid/StepResponseChart";
import { simulateAxisStepResponse } from "../core/pidController";
import type { DroneDesign, PidGains } from "../types";

// Desain referensi 450 mm untuk demonstrasi interaktif Teori PID
const DEMO_DESIGN: DroneDesign = {
  frameType: "x",
  frameMaterial: "fiberglass",
  wheelbaseMm: 450,
  frameWeightG: 280,
  motorCount: 4,
  motorKv: 1000,
  motorWeightG: 52,
  escRatingA: 30,
  propeller: {
    diameterIn: 10,
    pitchIn: 4.5,
    blades: 2,
    weightG: 12,
    label: "1045",
  },
  batteryCells: 3,
  batteryCapacityMah: 3300,
  batteryWeightG: 265,
  fcWeightG: 48,
  payloadWeightG: 0,
  accentColor: "#38bdf8",
};

interface SandboxPreset {
  id: string;
  label: string;
  description: string;
  gains: PidGains;
  windOn: boolean;
}

const SANDBOX_PRESETS: readonly SandboxPreset[] = [
  {
    id: "balanced",
    label: "Ideal / Teredam",
    description: "Cepat mencapai setpoint dengan overshoot kecil dan tenang.",
    gains: { kp: 0.15, ki: 0.08, kd: 0.012 },
    windOn: false,
  },
  {
    id: "underdamped",
    label: "Osilasi Tinggi",
    description: "Kp terlalu besar sementara redaman Kd sangat kecil.",
    gains: { kp: 0.38, ki: 0.12, kd: 0.001 },
    windOn: false,
  },
  {
    id: "sluggish",
    label: "Respons Lambat",
    description: "Kp kecil dan Kd terlalu besar membuat koreksi terasa berat.",
    gains: { kp: 0.045, ki: 0.015, kd: 0.028 },
    windOn: false,
  },
  {
    id: "steady-error",
    label: "Error Statis (Ki = 0)",
    description: "Dengan gangguan angin aktif, tanpa Ki sudut tak pernah mencapai 1.0.",
    gains: { kp: 0.12, ki: 0, kd: 0.012 },
    windOn: true,
  },
];

const PID_COMPONENTS = [
  {
    symbol: "P",
    name: "Proportional (Kp)",
    accent: "text-sky-300 border-sky-500/30 bg-sky-500/10",
    formula: "Kp × e(t)",
    role: "Bereaksi terhadap selisih sudut saat ini antara setpoint dan pembacaan IMU.",
    tooLow: "Drone terasa lembek, lambat merespons perintah stik, dan mudah terbawa angin.",
    tooHigh: "Gerakan melesat melewati target (overshoot) lalu bergetar/osilasi cepat.",
  },
  {
    symbol: "I",
    name: "Integral (Ki)",
    accent: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10",
    formula: "Ki × ∫ e(t) dt",
    role: "Mengakumulasi error dari waktu ke waktu untuk menutup celah error statis akibat CG miring atau angin.",
    tooLow: "Sulit mempertahankan posisi rata sempurna saat ada beban tak seimbang.",
    tooHigh: "Respons lambat memantul (osilasi pelan) dan rawan integral windup bila tanpa IMAX.",
  },
  {
    symbol: "D",
    name: "Derivative (Kd)",
    accent: "text-amber-300 border-amber-500/30 bg-amber-500/10",
    formula: "-Kd × d(y)/dt",
    role: "Berfungsi sebagai peredam (rem) terhadap laju perubahan sudut untuk menekan overshoot.",
    tooLow: "Pantulan tajam setelah manuver cepat (propwash/bounceback).",
    tooHigh: "Memperkuat noise getaran rangka sehingga motor panas dan respon terasa kaku.",
  },
] as const;

const EFFECT_MATRIX = [
  {
    gain: "Kp dinaikkan",
    riseTime: "Turun (lebih cepat)",
    overshoot: "Naik",
    settling: "Perubahan kecil / naik",
    ssError: "Turun",
  },
  {
    gain: "Ki dinaikkan",
    riseTime: "Turun sedikit",
    overshoot: "Naik",
    settling: "Naik",
    ssError: "Hilang (menuju 0)",
  },
  {
    gain: "Kd dinaikkan",
    riseTime: "Perubahan kecil",
    overshoot: "Turun",
    settling: "Turun (lebih cepat tenang)",
    ssError: "Tidak berpengaruh",
  },
] as const;

const ARDUCOPTER_MAP = [
  {
    aeroLab: "pid.roll.kp / ki / kd",
    param: "ATC_RAT_RLL_P / I / D",
    note: "Rate loop sumbu Roll (kiri–kanan).",
  },
  {
    aeroLab: "pid.pitch.kp / ki / kd",
    param: "ATC_RAT_PIT_P / I / D",
    note: "Rate loop sumbu Pitch (depan–belakang).",
  },
  {
    aeroLab: "pid.yaw.kp / ki / kd",
    param: "ATC_RAT_YAW_P / I / D",
    note: "Rate loop sumbu Yaw (rotasi heading).",
  },
  {
    aeroLab: "pid.iLimit",
    param: "ATC_RAT_*_IMAX",
    note: "Batas akumulasi term Integral (anti-windup).",
  },
  {
    aeroLab: "pid.altHold.kp",
    param: "PSC_POSZ_P",
    note: "Penguatan kontrol posisi vertikal (Altitude Hold).",
  },
  {
    aeroLab: "pid.maxAngleDeg",
    param: "ANGLE_MAX (×100)",
    note: "Batas kemiringan maksimum dalam centi-degree.",
  },
  {
    aeroLab: "pid.maxYawRateDps",
    param: "PILOT_Y_RATE",
    note: "Laju putar yaw maksimum dari input stik pilot (°/s).",
  },
] as const;

const TUNING_ORDER = [
  {
    step: "1",
    title: "Mulai dari nilai aman & Ki kecil",
    detail:
      "Pastikan rasio dorong (TWR) minimal 1.8:1 dan tidak ada getaran mekanis berlebihan. Mulai dengan Kp sedang, Kd ringan, dan Ki rendah.",
  },
  {
    step: "2",
    title: "Cari respons dasar dengan Kp",
    detail:
      "Naikkan Kp bertahap sampai respon terasa tegas mengikuti setpoint namun belum mengalami osilasi berkelanjutan.",
  },
  {
    step: "3",
    title: "Redam overshoot dengan Kd",
    detail:
      "Tambahkan Kd secukupnya agar pantulan setelah perubahan sudut menghilang. Hindari nilai Kd berlebihan pada frame lentur.",
  },
  {
    step: "4",
    title: "Kunci stabilitas dengan Ki & IMAX",
    detail:
      "Naikkan Ki perlahan sambil menguji gangguan angin konstan agar error statis turun ke nol tanpa memicu osilasi lambat.",
  },
] as const;

export function TheoryPage() {
  const [gains, setGains] = useState<PidGains>({
    kp: 0.15,
    ki: 0.08,
    kd: 0.012,
  });
  const [windOn, setWindOn] = useState(false);
  const [activePresetId, setActivePresetId] = useState<string>("balanced");

  const simulation = useMemo(
    () =>
      simulateAxisStepResponse(gains, DEMO_DESIGN, "roll", {
        durationS: 2.0,
        dt: 0.004,
        iLimit: 0.35,
        disturbance: windOn ? 0.04 : 0,
        maxTracePoints: 100,
      }),
    [gains, windOn],
  );

  const applyPreset = (preset: SandboxPreset) => {
    setActivePresetId(preset.id);
    setGains({ ...preset.gains });
    setWindOn(preset.windOn);
  };

  const updateSlider = (term: keyof PidGains, value: number) => {
    setActivePresetId("custom");
    setGains((prev) => ({ ...prev, [term]: value }));
  };

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 pb-20 pt-10 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="max-w-3xl space-y-4">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-400">
          Referensi &amp; Eksperimen
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-100 sm:text-4xl">
          Memahami Kontroler PID pada Quadcopter
        </h1>
        <p className="text-base leading-relaxed text-slate-400">
          Quadcopter secara alami tidak stabil tanpa koreksi kontinu. Kontroler
          PID membaca error antara sudut target dan sensor gyro/IMU ratusan kali
          per detik, lalu menghitung koreksi torsi ke masing-masing motor.
        </p>

        {/* Persamaan PID Paralel */}
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            Persamaan Kontrol Paralel (AeroLab menggunakan Derivative-on-Measurement)
          </p>
          <p className="overflow-x-auto font-mono text-sm text-sky-200 sm:text-base">
            u(t) = <span className="text-sky-400">Kp</span> · e(t) +{" "}
            <span className="text-emerald-400">Ki</span> · ∫ e(t) dt −{" "}
            <span className="text-amber-400">Kd</span> · dy(t)/dt
          </p>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
            Turunan dihitung dari perubahan pengukuran{" "}
            <span className="font-mono text-slate-300">-dy/dt</span> (bukan{" "}
            <span className="font-mono text-slate-300">de/dt</span>) agar tidak
            terjadi lonjakan impuls (<em>derivative kick</em>) ketika setpoint
            stik berubah mendadak, lengkap dengan <em>low-pass filter</em> dan{" "}
            <em>anti-windup</em> pada integrator.
          </p>
        </div>
      </section>

      {/* Lab Interaktif PID */}
      <section id="lab-interaktif" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-400">
              Sandbox Langsung
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-100">
              Lab Interaktif Step Response (Frame Referensi 450 mm)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setWindOn((prev) => !prev)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
              windOn
                ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600"
            }`}
          >
            {windOn ? "Gangguan Angin: Aktif" : "Aktifkan Gangguan Angin"}
          </button>
        </div>

        {/* Preset Skenario */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {SANDBOX_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  active
                    ? "border-sky-500/70 bg-sky-500/15 text-slate-100"
                    : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"
                }`}
              >
                <span className="block text-xs font-semibold">
                  {preset.label}
                </span>
                <span className="mt-1 block text-[11px] leading-snug text-slate-400">
                  {preset.description}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Slider Panel */}
          <div className="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 lg:col-span-4">
            <h3 className="text-sm font-semibold text-slate-100">
              Ubah Gain &amp; Amati Kurva
            </h3>

            <label className="block space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-sky-300">Kp (Proportional)</span>
                <span className="font-mono font-semibold text-slate-100">
                  {gains.kp.toFixed(3)}
                </span>
              </div>
              <input
                type="range"
                min={0.01}
                max={0.5}
                step={0.005}
                value={gains.kp}
                onChange={(e) => updateSlider("kp", Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-sky-500"
              />
            </label>

            <label className="block space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-emerald-300">Ki (Integral)</span>
                <span className="font-mono font-semibold text-slate-100">
                  {gains.ki.toFixed(3)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.35}
                step={0.005}
                value={gains.ki}
                onChange={(e) => updateSlider("ki", Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-emerald-500"
              />
            </label>

            <label className="block space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-amber-300">Kd (Derivative)</span>
                <span className="font-mono font-semibold text-slate-100">
                  {gains.kd.toFixed(4)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={0.035}
                step={0.0005}
                value={gains.kd}
                onChange={(e) => updateSlider("kd", Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-amber-500"
              />
            </label>

            <p className="border-t border-slate-800/80 pt-3 text-[11px] leading-relaxed text-slate-400">
              Coba klik preset{" "}
              <strong className="text-slate-200">Error Statis (Ki = 0)</strong>,
              lalu naikkan slider <strong className="text-emerald-300">Ki</strong>{" "}
              sedikit demi sedikit untuk melihat kurva kembali tepat ke target{" "}
              <span className="font-mono">1.00</span>.
            </p>
          </div>

          <div className="lg:col-span-8">
            <StepResponseChart
              trace={simulation.trace}
              metrics={simulation.metrics}
              title="Simulasi Step Response — Sumbu Roll"
              subtitle={
                windOn
                  ? "Quad X 450 mm · 3S 1000KV · Prop 10×4.5 · Gangguan angin konstan aktif"
                  : "Quad X 450 mm · 3S 1000KV · Prop 10×4.5 · Tanpa gangguan eksternal"
              }
              accentColor="#38bdf8"
              height={260}
            />
          </div>
        </div>
      </section>

      {/* Penjelasan P / I / D */}
      <section className="space-y-4">
        <h2 className="text-2xl font-bold tracking-tight text-slate-100">
          Peran Masing-Masing Komponen PID
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          {PID_COMPONENTS.map((comp) => (
            <article
              key={comp.symbol}
              className="flex flex-col rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border font-mono text-base font-bold ${comp.accent}`}
                >
                  {comp.symbol}
                </span>
                <span className="rounded bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-slate-300">
                  {comp.formula}
                </span>
              </div>
              <h3 className="mt-3 text-base font-semibold text-slate-100">
                {comp.name}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                {comp.role}
              </p>

              <dl className="mt-4 space-y-2 border-t border-slate-800/80 pt-3 text-xs">
                <div>
                  <dt className="font-semibold text-slate-300">Bila terlalu kecil:</dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-400">
                    {comp.tooLow}
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-slate-300">Bila terlalu besar:</dt>
                  <dd className="mt-0.5 leading-relaxed text-slate-400">
                    {comp.tooHigh}
                  </dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      </section>

      {/* Tabel Dampak & Urutan Tuning */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 lg:col-span-7">
          <div className="border-b border-slate-800/80 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-100">
              Ringkasan Dampak Kenaikan Gain
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                  <th className="px-4 py-3 font-medium">Aksi</th>
                  <th className="px-4 py-3 font-medium">Rise Time</th>
                  <th className="px-4 py-3 font-medium">Overshoot</th>
                  <th className="px-4 py-3 font-medium">Settling Time</th>
                  <th className="px-4 py-3 font-medium">SS Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                {EFFECT_MATRIX.map((row) => (
                  <tr key={row.gain}>
                    <td className="px-4 py-3 font-mono font-semibold text-sky-300">
                      {row.gain}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{row.riseTime}</td>
                    <td className="px-4 py-3 text-slate-300">{row.overshoot}</td>
                    <td className="px-4 py-3 text-slate-300">{row.settling}</td>
                    <td className="px-4 py-3 text-slate-300">{row.ssError}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-100">
            Urutan Tuning Praktis
          </h2>
          <ol className="mt-4 space-y-3">
            {TUNING_ORDER.map((item) => (
              <li key={item.step} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/15 font-mono text-xs font-semibold text-sky-300">
                  {item.step}
                </span>
                <div>
                  <h3 className="text-xs font-semibold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pemetaan ArduCopter */}
      <section className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              Pemetaan Parameter ke ArduCopter (.param)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Digunakan saat mengekspor file konfigurasi dari workspace proyek.
            </p>
          </div>
          <a
            href="#/dashboard"
            className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
          >
            Buka Workspace &rarr;
          </a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                <th className="px-4 py-2.5 font-medium">Properti AeroLab</th>
                <th className="px-4 py-2.5 font-medium">Parameter ArduCopter</th>
                <th className="px-4 py-2.5 font-medium">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {ARDUCOPTER_MAP.map((row) => (
                <tr key={row.param}>
                  <td className="px-4 py-2.5 font-mono text-slate-300">
                    {row.aeroLab}
                  </td>
                  <td className="px-4 py-2.5 font-mono font-semibold text-sky-300">
                    {row.param}
                  </td>
                  <td className="px-4 py-2.5 text-slate-400">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}