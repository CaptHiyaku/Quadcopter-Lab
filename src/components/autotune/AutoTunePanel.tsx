import { useEffect, useMemo, useRef, useState } from "react";
import {
  AGGRESSIVENESS_PRESETS,
  runAutoTune,
} from "../../core/autoTuneEngine";
import {
  simulateAxisStepResponse,
  type TunableAxis,
} from "../../core/pidController";
import type {
  AutoTuneAggressiveness,
  AutoTuneAxis,
  AutoTuneResult,
  DroneDesign,
  DronePidConfig,
} from "../../types";
import { StepResponseChart } from "../pid/StepResponseChart";

interface AutoTunePanelProps {
  design: DroneDesign;
  currentPid: DronePidConfig;
  history: AutoTuneResult[];
  onComplete: (result: AutoTuneResult, applyGains: boolean) => void;
  onApplyHistory?: (result: AutoTuneResult) => void;
  disabled?: boolean;
  className?: string;
}

const AXIS_OPTIONS: readonly { value: AutoTuneAxis; label: string; hint: string }[] = [
  { value: "all", label: "Semua Sumbu", hint: "Roll, Pitch & Yaw" },
  { value: "roll", label: "Roll", hint: "Kiri / kanan" },
  { value: "pitch", label: "Pitch", hint: "Depan / belakang" },
  { value: "yaw", label: "Yaw", hint: "Rotasi heading" },
];

const PRESET_ORDER: readonly AutoTuneAggressiveness[] = [
  "smooth",
  "balanced",
  "crisp",
  "aggressive",
];

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function formatAxisLabel(axis: AutoTuneAxis): string {
  if (axis === "all") return "Roll + Pitch + Yaw";
  return axis.charAt(0).toUpperCase() + axis.slice(1);
}

function formatDiff(after: number, before: number, decimals: number): string {
  const diff = after - before;
  if (Math.abs(diff) < 10 ** -(decimals + 1)) return "0";
  return `${diff > 0 ? "+" : ""}${diff.toFixed(decimals)}`;
}

export function AutoTunePanel({
  design,
  currentPid,
  history,
  onComplete,
  onApplyHistory,
  disabled = false,
  className = "",
}: AutoTunePanelProps) {
  const [selectedAxis, setSelectedAxis] = useState<AutoTuneAxis>("all");
  const [aggressiveness, setAggressiveness] =
    useState<AutoTuneAggressiveness>("balanced");
  const [isRunning, setIsRunning] = useState(false);
  const [pendingResult, setPendingResult] = useState<AutoTuneResult | null>(null);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(
    history[0]?.id ?? null,
  );
  const [inspectAxis, setInspectAxis] = useState<TunableAxis>("roll");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const inspectedResult =
    pendingResult ??
    history.find((item) => item.id === selectedHistoryId) ??
    history[0] ??
    null;

  // Pastikan sumbu grafik sesuai dengan sumbu hasil yang sedang dilihat
  const activeInspectAxis: TunableAxis = useMemo(() => {
    if (!inspectedResult) return "roll";
    if (inspectedResult.axis !== "all") return inspectedResult.axis;
    return inspectAxis;
  }, [inspectedResult, inspectAxis]);

  const comparisonView = useMemo(() => {
    if (!inspectedResult) return null;
    const defaultAxis: TunableAxis =
      inspectedResult.axis === "all" ? "roll" : inspectedResult.axis;

    // Jika sedang membuka sumbu default, pakai trace tersimpan langsung
    if (activeInspectAxis === defaultAxis) {
      return {
        beforeTrace: inspectedResult.beforeTrace,
        afterTrace: inspectedResult.afterTrace,
        beforeMetrics: inspectedResult.beforeMetrics,
        afterMetrics: inspectedResult.afterMetrics,
      };
    }

    // Jika user mengganti tab inspeksi ke pitch/yaw pada hasil "all", hitung ulang on-the-fly
    const before = simulateAxisStepResponse(
      inspectedResult.previousGains[activeInspectAxis],
      design,
      activeInspectAxis,
      { iLimit: currentPid.iLimit, durationS: 2.0, dt: 0.004, maxTracePoints: 100 },
    );
    const after = simulateAxisStepResponse(
      inspectedResult.tunedGains[activeInspectAxis],
      design,
      activeInspectAxis,
      { iLimit: currentPid.iLimit, durationS: 2.0, dt: 0.004, maxTracePoints: 100 },
    );
    return {
      beforeTrace: before.trace,
      afterTrace: after.trace,
      beforeMetrics: before.metrics,
      afterMetrics: after.metrics,
    };
  }, [inspectedResult, activeInspectAxis, design, currentPid.iLimit]);

  const handleRun = () => {
    if (isRunning || disabled) return;
    setIsRunning(true);

    // Beri jeda singkat supaya indikator proses tampil sebelum pencarian koordinat sinkron berjalan
    timerRef.current = window.setTimeout(() => {
      try {
        const result = runAutoTune(
          design,
          currentPid,
          selectedAxis,
          aggressiveness,
        );
        setPendingResult(result);
        setInspectAxis(result.axis === "all" ? "roll" : result.axis);
      } finally {
        setIsRunning(false);
        timerRef.current = null;
      }
    }, 220);
  };

  const handleCommitPending = (applyGains: boolean) => {
    if (!pendingResult) return;
    const saved = pendingResult;
    setPendingResult(null);
    setSelectedHistoryId(saved.id);
    onComplete(saved, applyGains);
  };

  const resultAxes: TunableAxis[] = inspectedResult
    ? inspectedResult.axis === "all"
      ? ["roll", "pitch", "yaw"]
      : [inspectedResult.axis]
    : [];

  return (
    <div className={`space-y-5 ${className}`}>
      {/* Konfigurasi AutoTune */}
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              AutoTune Berbasis Simulasi Fisika
            </h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400">
              Mencari kombinasi <span className="font-mono text-slate-300">Kp</span>,{" "}
              <span className="font-mono text-slate-300">Ki</span>, dan{" "}
              <span className="font-mono text-slate-300">Kd</span> optimal dengan
              pencarian koordinat multi-tahap di atas model inersia dan daya dorong
              wahana saat ini.
            </p>
          </div>

          <button
            type="button"
            disabled={isRunning || disabled}
            onClick={handleRun}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-semibold text-slate-950 shadow-sm shadow-sky-900/40 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isRunning ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-950 border-t-transparent" />
                Mengoptimalkan PID...
              </>
            ) : (
              <>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                >
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                Jalankan AutoTune
              </>
            )}
          </button>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-12">
          {/* Pilihan Sumbu */}
          <div className="space-y-2 lg:col-span-4">
            <span className="block text-xs font-medium text-slate-300">
              Target Sumbu
            </span>
            <div className="grid grid-cols-2 gap-2">
              {AXIS_OPTIONS.map((opt) => {
                const active = selectedAxis === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={isRunning || disabled}
                    onClick={() => setSelectedAxis(opt.value)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? "border-sky-500/70 bg-sky-500/15 text-sky-200"
                        : "border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    <span className="block text-xs font-semibold">
                      {opt.label}
                    </span>
                    <span className="mt-0.5 block text-[10px] opacity-80">
                      {opt.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pilihan Profil Agresivitas */}
          <div className="space-y-2 lg:col-span-8">
            <span className="block text-xs font-medium text-slate-300">
              Karakter Respons (Preset)
            </span>
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {PRESET_ORDER.map((key) => {
                const preset = AGGRESSIVENESS_PRESETS[key];
                const active = aggressiveness === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isRunning || disabled}
                    onClick={() => setAggressiveness(key)}
                    className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                      active
                        ? "border-sky-500/70 bg-sky-500/15 text-slate-100"
                        : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div>
                      <span className="block text-xs font-semibold">
                        {preset.label}
                      </span>
                      <p className="mt-1 text-[11px] leading-snug text-slate-400">
                        {preset.description}
                      </p>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono text-[10px] text-slate-400">
                      <span>Rise ~{preset.targetRiseTimeMs}ms</span>
                      <span>OS ≤{preset.targetOvershootPct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Hasil Pratinjau Pending (Belum Disimpan) */}
      {pendingResult && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-5 py-3.5">
          <div>
            <p className="text-xs font-semibold text-emerald-200">
              Hasil AutoTune baru siap ditinjau ({formatAxisLabel(pendingResult.axis)}{" "}
              · {AGGRESSIVENESS_PRESETS[pendingResult.aggressiveness].label})
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-100/80">
              Bandingkan kurva sebelum &amp; sesudah di bawah sebelum menerapkan ke
              proyek.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingResult(null)}
              className="rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-900"
            >
              Buang
            </button>
            <button
              type="button"
              onClick={() => handleCommitPending(false)}
              className="rounded-lg border border-emerald-400/40 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-slate-900"
            >
              Simpan Riwayat Saja
            </button>
            <button
              type="button"
              onClick={() => handleCommitPending(true)}
              className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Simpan &amp; Terapkan Gain
            </button>
          </div>
        </div>
      )}

      {/* Grafik & Tabel Perbandingan */}
      {inspectedResult && comparisonView ? (
        <div className="grid gap-5 xl:grid-cols-12">
          <div className="space-y-3 xl:col-span-7">
            {inspectedResult.axis === "all" && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">Tampilkan kurva sumbu:</span>
                {(["roll", "pitch", "yaw"] as const).map((ax) => (
                  <button
                    key={ax}
                    type="button"
                    onClick={() => setInspectAxis(ax)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium uppercase transition-colors ${
                      activeInspectAxis === ax
                        ? "border-sky-500/60 bg-sky-500/15 text-sky-300"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {ax}
                  </button>
                ))}
              </div>
            )}

            <StepResponseChart
              trace={comparisonView.afterTrace}
              metrics={comparisonView.afterMetrics}
              comparisonTrace={comparisonView.beforeTrace}
              comparisonMetrics={comparisonView.beforeMetrics}
              title={`Perbandingan Step Response — ${activeInspectAxis.toUpperCase()}`}
              subtitle={`${pendingResult ? "Pratinjau baru" : `Riwayat ${formatTimestamp(inspectedResult.completedAt)}`} · Profil ${AGGRESSIVENESS_PRESETS[inspectedResult.aggressiveness].label}`}
              primaryLabel="Sesudah AutoTune"
              comparisonLabel="Gain Sebelumnya"
              accentColor={design.accentColor}
              height={255}
            />
          </div>

          <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5 xl:col-span-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Perbandingan Gain PID
                </h3>
                <p className="text-[11px] text-slate-400">
                  Target: {formatAxisLabel(inspectedResult.axis)}
                </p>
              </div>
              {!pendingResult && onApplyHistory && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onApplyHistory(inspectedResult)}
                  className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20 disabled:opacity-40"
                >
                  Terapkan Ulang
                </button>
              )}
            </div>

            <div className="space-y-3">
              {resultAxes.map((ax) => {
                const prev = inspectedResult.previousGains[ax];
                const next = inspectedResult.tunedGains[ax];
                return (
                  <div
                    key={ax}
                    className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70"
                  >
                    <div className="border-b border-slate-800/80 bg-slate-900/60 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Sumbu {ax}
                    </div>
                    <table className="w-full font-mono text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-800/60 text-left text-[10px] text-slate-500">
                          <th className="px-3 py-1.5 font-medium">Term</th>
                          <th className="px-2 py-1.5 text-right font-medium">Lama</th>
                          <th className="px-2 py-1.5 text-right font-medium">Baru</th>
                          <th className="px-3 py-1.5 text-right font-medium">Δ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/50">
                        <tr>
                          <td className="px-3 py-1.5 text-sky-300">Kp</td>
                          <td className="px-2 py-1.5 text-right text-slate-400">
                            {prev.kp.toFixed(4)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-semibold text-slate-100">
                            {next.kp.toFixed(4)}
                          </td>
                          <td className="px-3 py-1.5 text-right text-slate-300">
                            {formatDiff(next.kp, prev.kp, 4)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1.5 text-emerald-300">Ki</td>
                          <td className="px-2 py-1.5 text-right text-slate-400">
                            {prev.ki.toFixed(4)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-semibold text-slate-100">
                            {next.ki.toFixed(4)}
                          </td>
                          <td className="px-3 py-1.5 text-right text-slate-300">
                            {formatDiff(next.ki, prev.ki, 4)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-3 py-1.5 text-amber-300">Kd</td>
                          <td className="px-2 py-1.5 text-right text-slate-400">
                            {prev.kd.toFixed(5)}
                          </td>
                          <td className="px-2 py-1.5 text-right font-semibold text-slate-100">
                            {next.kd.toFixed(5)}
                          </td>
                          <td className="px-3 py-1.5 text-right text-slate-300">
                            {formatDiff(next.kd, prev.kd, 5)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-200">
            Belum ada hasil AutoTune pada proyek ini
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Pilih sumbu dan karakter respons di atas, lalu tekan{" "}
            <strong className="text-sky-300">Jalankan AutoTune</strong> untuk
            melihat perbandingan grafik sebelum &amp; sesudah.
          </p>
        </div>
      )}

      {/* Riwayat AutoTune */}
      {history.length > 0 && (
        <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-100">
            Riwayat AutoTune ({history.length})
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {history.map((item) => {
              const isActive =
                !pendingResult && inspectedResult?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPendingResult(null);
                    setSelectedHistoryId(item.id);
                    setInspectAxis(item.axis === "all" ? "roll" : item.axis);
                  }}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    isActive
                      ? "border-sky-500/60 bg-sky-500/10"
                      : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100">
                      {formatAxisLabel(item.axis)}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-sky-300">
                      {AGGRESSIVENESS_PRESETS[item.aggressiveness].label}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    {formatTimestamp(item.completedAt)}
                  </p>
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-slate-400">
                    <span>
                      OS {item.beforeMetrics.overshootPct.toFixed(1)}% →{" "}
                      <strong className="text-emerald-400">
                        {item.afterMetrics.overshootPct.toFixed(1)}%
                      </strong>
                    </span>
                    <span>
                      Rise {item.afterMetrics.riseTimeMs.toFixed(0)}ms
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}