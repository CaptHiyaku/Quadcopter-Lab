import type { CalculatedDroneSpecs, DroneDesign } from "../../types";

interface SpecsSummaryCardProps {
  design: DroneDesign;
  specs: CalculatedDroneSpecs;
  onGoToPid?: () => void;
  onLaunchSimulation?: () => void;
  className?: string;
}

function getTwrBadge(twr: number): { label: string; colorClass: string } {
  if (twr < 1.3) return { label: "Tidak Cukup", colorClass: "text-rose-400" };
  if (twr < 1.8) return { label: "Terbatas", colorClass: "text-amber-300" };
  if (twr < 3.0) return { label: "Stabil / Ideal", colorClass: "text-emerald-400" };
  if (twr < 5.0) return { label: "Responsif", colorClass: "text-sky-300" };
  return { label: "Agresif", colorClass: "text-orange-300" };
}

export function SpecsSummaryCard({
  design,
  specs,
  onGoToPid,
  onLaunchSimulation,
  className = "",
}: SpecsSummaryCardProps) {
  const twrBadge = getTwrBadge(specs.thrustToWeightRatio);
  const twrFillPct = Math.min(100, Math.max(0, (specs.thrustToWeightRatio / 6) * 100));
  const hoverFillPct = Math.min(100, Math.max(0, specs.hoverThrottlePct));

  const hasWarnings = specs.warnings.length > 0;

  return (
    <section
      className={`rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 ${className}`}
    >
      {/* Header status */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">
            Ringkasan Performa &amp; Fisika
          </h3>
          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
            {design.motorCount}× {design.motorKv}KV · {design.batteryCells}S{" "}
            {design.batteryCapacityMah}mAh · ESC {design.escRatingA}A
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
            !specs.isFlyable
              ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
              : hasWarnings
                ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                : "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              !specs.isFlyable
                ? "bg-rose-400"
                : hasWarnings
                  ? "bg-amber-400"
                  : "bg-emerald-400"
            }`}
          />
          {!specs.isFlyable
            ? "Perlu Revisi"
            : hasWarnings
              ? "Layak + Catatan"
              : "Siap Terbang"}
        </span>
      </div>

      {/* Grid KPI Utama */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <p className="text-[11px] font-medium text-slate-400">Berat Total (AUW)</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-100">
            {specs.totalWeightG.toFixed(0)} <span className="text-xs text-slate-400">g</span>
          </p>
          <p className="font-mono text-[11px] text-slate-500">
            {specs.totalMassKg.toFixed(3)} kg
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <p className="text-[11px] font-medium text-slate-400">Total Gaya Dorong</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-100">
            {specs.totalMaxThrustKg.toFixed(2)}{" "}
            <span className="text-xs text-slate-400">kg</span>
          </p>
          <p className="font-mono text-[11px] text-slate-500">
            {specs.maxThrustPerMotorKg.toFixed(2)} kg / motor
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <p className="text-[11px] font-medium text-slate-400">Waktu Terbang (Est.)</p>
          <p className="mt-1 font-mono text-lg font-semibold text-sky-300">
            {specs.estimatedFlightTimeMin.toFixed(1)}{" "}
            <span className="text-xs text-slate-400">mnt</span>
          </p>
          <p className="font-mono text-[11px] text-slate-500">
            Hover {specs.estimatedHoverCurrentA.toFixed(1)} A @ {specs.batteryVoltageV.toFixed(1)} V
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
          <p className="text-[11px] font-medium text-slate-400">Thrust-to-Weight</p>
          <p className="mt-1 font-mono text-lg font-semibold text-slate-100">
            {specs.thrustToWeightRatio.toFixed(2)}
            <span className="text-xs text-slate-400"> : 1</span>
          </p>
          <p className={`text-[11px] font-medium ${twrBadge.colorClass}`}>
            {twrBadge.label}
          </p>
        </div>
      </div>

      {/* Bar Indikator TWR & Hover Throttle */}
      <div className="mt-4 space-y-3 rounded-xl border border-slate-800 bg-slate-950/50 p-3.5">
        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-400">Rasio Daya Dorong (skala 0–6:1)</span>
            <span className="font-mono text-slate-200">
              {specs.thrustToWeightRatio.toFixed(2)}:1
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                specs.thrustToWeightRatio < 1.3
                  ? "bg-rose-500"
                  : specs.thrustToWeightRatio < 1.8
                    ? "bg-amber-400"
                    : "bg-emerald-400"
              }`}
              style={{ width: `${twrFillPct}%` }}
            />
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs">
            <span className="text-slate-400">Estimasi Hover Throttle</span>
            <span className="font-mono text-slate-200">
              {specs.hoverThrottlePct.toFixed(1)}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                specs.hoverThrottlePct > 75
                  ? "bg-rose-500"
                  : specs.hoverThrottlePct > 60
                    ? "bg-amber-400"
                    : "bg-sky-400"
              }`}
              style={{ width: `${hoverFillPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Momen Inersia */}
      <div className="mt-4">
        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-slate-400">
          Estimasi Momen Inersia (kg·m²)
        </p>
        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-center">
            <span className="block text-[10px] text-slate-500">Ixx · Roll</span>
            <span className="text-slate-200">{specs.inertiaRoll.toFixed(4)}</span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-center">
            <span className="block text-[10px] text-slate-500">Iyy · Pitch</span>
            <span className="text-slate-200">{specs.inertiaPitch.toFixed(4)}</span>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-center">
            <span className="block text-[10px] text-slate-500">Izz · Yaw</span>
            <span className="text-slate-200">{specs.inertiaYaw.toFixed(4)}</span>
          </div>
        </div>
      </div>

      {/* Peringatan teknis */}
      {hasWarnings && (
        <div
          className={`mt-4 rounded-xl border p-3.5 text-xs ${
            !specs.isFlyable
              ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
              : "border-amber-500/30 bg-amber-500/10 text-amber-200"
          }`}
        >
          <p className="mb-1.5 font-semibold">
            {!specs.isFlyable
              ? "Peringatan Kelayakan Terbang"
              : "Catatan Optimasi Desain"}
          </p>
          <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed opacity-90">
            {specs.warnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Aksi cepat */}
      {(onGoToPid || onLaunchSimulation) && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {onGoToPid && (
            <button
              type="button"
              onClick={onGoToPid}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-sky-500/50 hover:bg-slate-800"
            >
              Lanjut ke Tuning PID
            </button>
          )}
          {onLaunchSimulation && (
            <button
              type="button"
              disabled={!specs.isFlyable}
              onClick={onLaunchSimulation}
              className="flex-1 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Uji di Simulasi 3D
            </button>
          )}
        </div>
      )}
    </section>
  );
}