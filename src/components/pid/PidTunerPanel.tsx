import { useEffect, useMemo, useState } from "react";
import {
  clampPidGains,
  formatArduPilotParamFile,
  simulateAxisStepResponse,
  type TunableAxis,
} from "../../core/pidController";
import type { DroneDesign, DronePidConfig, PidGains } from "../../types";
import { StepResponseChart } from "./StepResponseChart";

interface PidTunerPanelProps {
  projectName: string;
  design: DroneDesign;
  pid: DronePidConfig;
  onChange: (next: DronePidConfig) => void;
  onSave?: () => void;
  onReset?: () => void;
  onExportParams?: () => void;
  onGoToAutoTune?: () => void;
  onLaunchSimulation?: () => void;
  isDirty?: boolean;
  disabled?: boolean;
  className?: string;
}

const AXIS_META: Record<
  TunableAxis,
  {
    label: string;
    subtitle: string;
    ranges: {
      kp: [number, number, number];
      ki: [number, number, number];
      kd: [number, number, number];
    };
  }
> = {
  roll: {
    label: "Roll",
    subtitle: "Keseimbangan miring kiri / kanan (sumbu X).",
    ranges: {
      kp: [0.01, 0.6, 0.001],
      ki: [0, 0.4, 0.001],
      kd: [0, 0.04, 0.0005],
    },
  },
  pitch: {
    label: "Pitch",
    subtitle: "Keseimbangan menukik depan / belakang (sumbu Y).",
    ranges: {
      kp: [0.01, 0.6, 0.001],
      ki: [0, 0.4, 0.001],
      kd: [0, 0.04, 0.0005],
    },
  },
  yaw: {
    label: "Yaw",
    subtitle: "Rotasi heading searah / berlawanan jarum jam (sumbu Z).",
    ranges: {
      kp: [0.02, 0.8, 0.001],
      ki: [0, 0.3, 0.001],
      kd: [0, 0.02, 0.0005],
    },
  },
};

const DURATION_OPTIONS = [1.0, 2.0, 3.0] as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface GainSliderProps {
  id: string;
  label: string;
  code: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  decimals: number;
  accentClass: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function GainSlider({
  id,
  label,
  code,
  description,
  value,
  min,
  max,
  step,
  decimals,
  accentClass,
  disabled = false,
  onChange,
}: GainSliderProps) {
  const [text, setText] = useState(value.toFixed(decimals));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(value.toFixed(decimals));
    }
  }, [value, decimals, focused]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(parsed)) {
      setText(value.toFixed(decimals));
      return;
    }
    const clamped = clamp(parsed, min, max);
    setText(clamped.toFixed(decimals));
    onChange(clamped);
  };

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <label htmlFor={id} className="min-w-0">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <span>{label}</span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {code}
            </span>
          </span>
          <span className="mt-0.5 block text-[11px] leading-snug text-slate-400">
            {description}
          </span>
        </label>

        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={text}
          onFocus={() => setFocused(true)}
          onChange={(e) => {
            const raw = e.target.value;
            setText(raw);
            const parsed = Number(raw);
            if (
              raw.trim() !== "" &&
              Number.isFinite(parsed) &&
              parsed >= min &&
              parsed <= max
            ) {
              onChange(parsed);
            }
          }}
          onBlur={(e) => {
            setFocused(false);
            commit(e.target.value);
          }}
          className="w-24 shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-right font-mono text-xs font-semibold text-slate-100 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 disabled:opacity-50"
        />
      </div>

      <div className="mt-3 flex items-center gap-2.5">
        <span className="w-9 font-mono text-[10px] text-slate-500">
          {min.toFixed(decimals === 5 ? 3 : 2)}
        </span>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          value={clamp(value, min, max)}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 disabled:opacity-50 ${accentClass}`}
        />
        <span className="w-9 text-right font-mono text-[10px] text-slate-500">
          {max.toFixed(2)}
        </span>
      </div>
    </div>
  );
}

function areGainsEqual(a: PidGains, b: PidGains): boolean {
  return (
    Math.abs(a.kp - b.kp) < 1e-6 &&
    Math.abs(a.ki - b.ki) < 1e-6 &&
    Math.abs(a.kd - b.kd) < 1e-6
  );
}

export function PidTunerPanel({
  projectName,
  design,
  pid,
  onChange,
  onSave,
  onReset,
  onExportParams,
  onGoToAutoTune,
  onLaunchSimulation,
  isDirty = false,
  disabled = false,
  className = "",
}: PidTunerPanelProps) {
  const [activeAxis, setActiveAxis] = useState<TunableAxis>("roll");
  const [linkRollPitch, setLinkRollPitch] = useState<boolean>(() =>
    areGainsEqual(pid.roll, pid.pitch),
  );
  const [durationS, setDurationS] = useState<number>(2.0);
  const [windDisturbance, setWindDisturbance] = useState<boolean>(false);
  const [showParamPreview, setShowParamPreview] = useState<boolean>(false);
  const [copiedParam, setCopiedParam] = useState<boolean>(false);

  const axisMeta = AXIS_META[activeAxis];
  const currentGains = pid[activeAxis];

  const disturbanceValue = windDisturbance
    ? activeAxis === "yaw"
      ? 0.03
      : 0.04
    : 0;

  const stepOutput = useMemo(
    () =>
      simulateAxisStepResponse(currentGains, design, activeAxis, {
        iLimit: pid.iLimit,
        durationS,
        disturbance: disturbanceValue,
        dt: 0.004,
        maxTracePoints: 110,
      }),
    [currentGains, design, activeAxis, pid.iLimit, durationS, disturbanceValue],
  );

  const paramFilePreview = useMemo(
    () => (showParamPreview ? formatArduPilotParamFile(projectName, pid) : ""),
    [showParamPreview, projectName, pid],
  );

  const updateGain = (term: keyof PidGains, rawValue: number) => {
    const nextAxisGains = clampPidGains(
      { ...pid[activeAxis], [term]: rawValue },
      activeAxis,
    );

    if (linkRollPitch && (activeAxis === "roll" || activeAxis === "pitch")) {
      onChange({
        ...pid,
        roll: { ...nextAxisGains },
        pitch: { ...nextAxisGains },
      });
      return;
    }

    onChange({
      ...pid,
      [activeAxis]: nextAxisGains,
    });
  };

  const handleToggleLink = () => {
    const nextLinked = !linkRollPitch;
    setLinkRollPitch(nextLinked);
    if (nextLinked) {
      const source = activeAxis === "pitch" ? pid.pitch : pid.roll;
      onChange({
        ...pid,
        roll: { ...source },
        pitch: { ...source },
      });
    }
  };

  const handleCopyParams = async () => {
    const content = formatArduPilotParamFile(projectName, pid);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedParam(true);
      window.setTimeout(() => setCopiedParam(false), 1800);
    } catch {
      setShowParamPreview(true);
    }
  };

  return (
    <div className={`space-y-5 ${className}`}>
      <div className="grid gap-5 xl:grid-cols-12">
        {/* Kolom Kiri: Pemilihan Axis & Slider PID */}
        <div className="space-y-4 xl:col-span-5">
          <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
            {/* Tab Axis */}
            <div className="grid grid-cols-3 gap-2">
              {(["roll", "pitch", "yaw"] as const).map((axis) => {
                const active = activeAxis === axis;
                const g = pid[axis];
                return (
                  <button
                    key={axis}
                    type="button"
                    onClick={() => setActiveAxis(axis)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-sky-500/70 bg-sky-500/15 text-sky-200"
                        : "border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    <span className="block text-xs font-semibold">
                      {AXIS_META[axis].label}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] opacity-80">
                      P {g.kp.toFixed(3)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Gain PID Sumbu {axisMeta.label}
                </h3>
                <p className="text-[11px] text-slate-400">{axisMeta.subtitle}</p>
              </div>

              {(activeAxis === "roll" || activeAxis === "pitch") && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleToggleLink}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    linkRollPitch
                      ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                      : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {linkRollPitch ? "Roll = Pitch: Aktif" : "Sinkronkan R/P"}
                </button>
              )}
            </div>

            <div className="mt-4 space-y-3">
              <GainSlider
                id={`pid-${activeAxis}-kp`}
                label="Proportional"
                code="Kp"
                description="Menentukan seberapa agresif motor mengejar target sudut awal."
                value={currentGains.kp}
                min={axisMeta.ranges.kp[0]}
                max={axisMeta.ranges.kp[1]}
                step={axisMeta.ranges.kp[2]}
                decimals={4}
                accentClass="accent-sky-500"
                disabled={disabled}
                onChange={(v) => updateGain("kp", v)}
              />

              <GainSlider
                id={`pid-${activeAxis}-ki`}
                label="Integral"
                code="Ki"
                description="Menghilangkan steady-state error akibat ketidakseimbangan berat atau angin."
                value={currentGains.ki}
                min={axisMeta.ranges.ki[0]}
                max={axisMeta.ranges.ki[1]}
                step={axisMeta.ranges.ki[2]}
                decimals={4}
                accentClass="accent-emerald-500"
                disabled={disabled}
                onChange={(v) => updateGain("ki", v)}
              />

              <GainSlider
                id={`pid-${activeAxis}-kd`}
                label="Derivative"
                code="Kd"
                description="Meredam overshoot dan getaran saat mendekati posisi setpoint."
                value={currentGains.kd}
                min={axisMeta.ranges.kd[0]}
                max={axisMeta.ranges.kd[1]}
                step={axisMeta.ranges.kd[2]}
                decimals={5}
                accentClass="accent-amber-500"
                disabled={disabled}
                onChange={(v) => updateGain("kd", v)}
              />
            </div>

            {onGoToAutoTune && (
              <button
                type="button"
                onClick={onGoToAutoTune}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                >
                  <path d="M12 3l1.9 5.8H20l-4.9 3.6 1.9 5.8L12 14.6 7 18.2l1.9-5.8L4 8.8h6.1L12 3z" />
                </svg>
                Optimasi Otomatis di Tab AutoTune
              </button>
            )}
          </section>

          {/* AltHold & Batas Penerbangan */}
          <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
            <h3 className="text-sm font-semibold text-slate-100">
              AltHold &amp; Batas Penerbangan
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Digunakan untuk pembatasan integrator (anti-windup) dan ekspor parameter ArduCopter.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-300">
                  AltHold P (PSC_POSZ_P)
                </span>
                <input
                  type="number"
                  min={0.2}
                  max={3}
                  step={0.05}
                  disabled={disabled}
                  value={pid.altHold.kp}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      onChange({
                        ...pid,
                        altHold: { ...pid.altHold, kp: clamp(v, 0.2, 3) },
                      });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500 disabled:opacity-50"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-300">
                  Batas Integrator (IMAX)
                </span>
                <input
                  type="number"
                  min={0.05}
                  max={1}
                  step={0.05}
                  disabled={disabled}
                  value={pid.iLimit}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      onChange({ ...pid, iLimit: clamp(v, 0.05, 1) });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500 disabled:opacity-50"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-300">
                  Sudut Maks (°)
                </span>
                <input
                  type="number"
                  min={10}
                  max={65}
                  step={1}
                  disabled={disabled}
                  value={pid.maxAngleDeg}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      onChange({ ...pid, maxAngleDeg: clamp(v, 10, 65) });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500 disabled:opacity-50"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-300">
                  Laju Yaw Maks (°/s)
                </span>
                <input
                  type="number"
                  min={45}
                  max={450}
                  step={5}
                  disabled={disabled}
                  value={pid.maxYawRateDps}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      onChange({ ...pid, maxYawRateDps: clamp(v, 45, 450) });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500 disabled:opacity-50"
                />
              </label>
            </div>
          </section>
        </div>

        {/* Kolom Kanan: Grafik Step Response & Kontrol Uji */}
        <div className="space-y-4 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/70 px-4 py-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Durasi uji:</span>
              <div className="inline-flex rounded-lg border border-slate-700/80 bg-slate-950 p-0.5">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setDurationS(opt)}
                    className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                      durationS === opt
                        ? "bg-sky-500 text-slate-950"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {opt.toFixed(0)}s
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setWindDisturbance((prev) => !prev)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                windDisturbance
                  ? "border-amber-500/60 bg-amber-500/15 text-amber-300"
                  : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
              }`}
            >
              {windDisturbance ? "Gangguan Angin: Aktif" : "Uji Gangguan Angin"}
            </button>
          </div>

          <StepResponseChart
            trace={stepOutput.trace}
            metrics={stepOutput.metrics}
            title={`Step Response — Sumbu ${axisMeta.label}`}
            subtitle={
              windDisturbance
                ? "Simulasi dengan beban gangguan konstan untuk menguji kekuatan koreksi Integral (Ki)."
                : "Simulasi 250 Hz berdasarkan momen inersia dan rasio dorong desain drone saat ini."
            }
            accentColor={design.accentColor}
            height={270}
          />

          {/* Pratinjau Export Parameter ArduPilot */}
          <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Parameter ArduCopter (.param)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Siap disalin atau diunduh untuk diuji lebih lanjut di Mission Planner / QGroundControl.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowParamPreview((prev) => !prev)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-slate-100"
                >
                  {showParamPreview ? "Tutup Pratinjau" : "Lihat Isi File"}
                </button>
                <button
                  type="button"
                  onClick={handleCopyParams}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  {copiedParam ? "Tersalin!" : "Salin"}
                </button>
                {onExportParams && (
                  <button
                    type="button"
                    onClick={onExportParams}
                    className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-white"
                  >
                    Unduh .param
                  </button>
                )}
              </div>
            </div>

            {showParamPreview && (
              <pre className="mt-3 max-h-56 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-sky-200">
                {paramFilePreview}
              </pre>
            )}
          </section>
        </div>
      </div>

      {/* Bar Aksi Simpan / Reset / Simulasi */}
      {(onSave || onReset || onLaunchSimulation) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/70 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                isDirty ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
            <span className={isDirty ? "text-amber-300" : "text-slate-400"}>
              {isDirty
                ? "Ada perubahan gain PID belum disimpan"
                : "Konfigurasi PID tersinkron dengan proyek"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onLaunchSimulation && (
              <button
                type="button"
                onClick={onLaunchSimulation}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-sky-500/50 hover:bg-slate-800"
              >
                Uji di Simulasi 3D
              </button>
            )}
            {onReset && (
              <button
                type="button"
                disabled={disabled || !isDirty}
                onClick={onReset}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Batalkan
              </button>
            )}
            {onSave && (
              <button
                type="button"
                disabled={disabled || !isDirty}
                onClick={onSave}
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Simpan PID
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}