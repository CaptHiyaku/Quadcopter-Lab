import { useEffect, useState } from "react";
import type {
  DroneDesign,
  FrameMaterial,
  FrameType,
  PropellerSpec,
} from "../../types";

interface DesignFormProps {
  design: DroneDesign;
  onChange: (next: DroneDesign) => void;
  onSave?: () => void;
  onReset?: () => void;
  isDirty?: boolean;
  disabled?: boolean;
  className?: string;
}

const FRAME_TYPE_OPTIONS: readonly {
  value: FrameType;
  label: string;
  hint: string;
}[] = [
  { value: "x", label: "Quad X (Standar)", hint: "Seimbang & mudah di-tuning" },
  { value: "true-x", label: "True-X", hint: "Jarak diagonal simetris, lincah" },
  { value: "deadcat", label: "Deadcat", hint: "Lengan depan lebar, bebas prop" },
  { value: "h-frame", label: "H-Frame", hint: "Ruang elektronik panjang di tengah" },
  { value: "cinewhoop", label: "Cinewhoop", hint: "Kompak dengan pelindung baling-baling" },
];

const FRAME_MATERIAL_OPTIONS: readonly {
  value: FrameMaterial;
  label: string;
}[] = [
  { value: "carbon-fiber", label: "Carbon Fiber" },
  { value: "aluminum", label: "Aluminium" },
  { value: "fiberglass", label: "Fiberglass (F450)" },
  { value: "3d-printed-pla", label: "3D Printed PLA" },
  { value: "nylon-composite", label: "Nylon Composite" },
];

const ACCENT_SWATCHES: readonly string[] = [
  "#0ea5e9",
  "#38bdf8",
  "#10b981",
  "#f97316",
  "#8b5cf6",
  "#f43f5e",
  "#eab308",
];

const BATTERY_CELL_OPTIONS: readonly number[] = [2, 3, 4, 5, 6];
const BLADE_OPTIONS: readonly PropellerSpec["blades"][] = [2, 3, 4];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

interface NumberFieldProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  disabled = false,
  onChange,
}: NumberFieldProps) {
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  const commit = (raw: string) => {
    const parsed = Number(raw);
    if (raw.trim() === "" || !Number.isFinite(parsed)) {
      setText(String(value));
      return;
    }
    const clamped = clamp(parsed, min, max);
    setText(String(clamped));
    if (clamped !== value) {
      onChange(clamped);
    }
  };

  return (
    <label htmlFor={id} className="block space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-300">{label}</span>
        {unit && <span className="font-mono text-[11px] text-slate-500">{unit}</span>}
      </div>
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
          const nextRaw = e.target.value;
          setText(nextRaw);
          const parsed = Number(nextRaw);
          if (
            nextRaw.trim() !== "" &&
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
        className="w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-2 font-mono text-sm text-slate-100 outline-none transition-colors focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 disabled:cursor-not-allowed disabled:opacity-50"
      />
    </label>
  );
}

export function DesignForm({
  design,
  onChange,
  onSave,
  onReset,
  isDirty = false,
  disabled = false,
  className = "",
}: DesignFormProps) {
  const update = <K extends keyof DroneDesign>(key: K, value: DroneDesign[K]) => {
    onChange({ ...design, [key]: value });
  };

  const updatePropeller = <K extends keyof PropellerSpec>(
    key: K,
    value: PropellerSpec[K],
  ) => {
    onChange({
      ...design,
      propeller: {
        ...design.propeller,
        [key]: value,
      },
    });
  };

  const handlePropDimensionChange = (
    key: "diameterIn" | "pitchIn",
    value: number,
  ) => {
    const nextDiam = key === "diameterIn" ? value : design.propeller.diameterIn;
    const nextPitch = key === "pitchIn" ? value : design.propeller.pitchIn;
    const pitchCode = Math.round(nextPitch * 10);
    const autoLabel = `${String(Math.round(nextDiam)).padStart(2, "0")}${pitchCode}`;
    onChange({
      ...design,
      propeller: {
        ...design.propeller,
        [key]: value,
        label: autoLabel,
      },
    });
  };

  return (
    <div className={`space-y-5 ${className}`}>
      {/* Bagian 1: Frame & Konfigurasi Rotor */}
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Rangka &amp; Geometri Frame
            </h3>
            <p className="text-xs text-slate-400">
              Menentukan jarak antar motor, clearance baling-baling, dan momen inersia.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-700/80 bg-slate-950 p-0.5 text-xs">
            {[4, 6].map((count) => {
              const active = design.motorCount === count;
              return (
                <button
                  key={count}
                  type="button"
                  disabled={disabled}
                  onClick={() => update("motorCount", count)}
                  className={`rounded-md px-3 py-1 font-medium transition-colors ${
                    active
                      ? "bg-sky-500 text-slate-950"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {count === 4 ? "Quad (4)" : "Hexa (6)"}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Tipe Frame</span>
            <select
              disabled={disabled}
              value={design.frameType}
              onChange={(e) => update("frameType", e.target.value as FrameType)}
              className="w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 disabled:opacity-50"
            >
              {FRAME_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} — {opt.hint}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Material Frame</span>
            <select
              disabled={disabled}
              value={design.frameMaterial}
              onChange={(e) =>
                update("frameMaterial", e.target.value as FrameMaterial)
              }
              className="w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 disabled:opacity-50"
            >
              {FRAME_MATERIAL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="design-wheelbase" className="font-medium text-slate-300">
                Wheelbase (Diagonal Motor-ke-Motor)
              </label>
              <span className="font-mono font-semibold text-sky-400">
                {design.wheelbaseMm} mm
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={100}
                max={1000}
                step={5}
                disabled={disabled}
                value={clamp(design.wheelbaseMm, 100, 1000)}
                onChange={(e) => update("wheelbaseMm", Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 accent-sky-500 disabled:opacity-50"
              />
              <div className="w-24 shrink-0">
                <NumberField
                  id="design-wheelbase"
                  label=""
                  value={design.wheelbaseMm}
                  min={80}
                  max={1200}
                  step={5}
                  disabled={disabled}
                  onChange={(v) => update("wheelbaseMm", v)}
                />
              </div>
            </div>
          </div>

          <NumberField
            id="design-frame-weight"
            label="Berat Frame"
            value={design.frameWeightG}
            min={20}
            max={5000}
            step={5}
            unit="gram"
            disabled={disabled}
            onChange={(v) => update("frameWeightG", v)}
          />

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">
              Warna Aksen Rangka
            </span>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {ACCENT_SWATCHES.map((color) => {
                const selected =
                  design.accentColor.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={color}
                    type="button"
                    disabled={disabled}
                    aria-label={`Pilih warna aksen ${color}`}
                    onClick={() => update("accentColor", color)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-105 ${
                      selected
                        ? "border-white ring-2 ring-sky-400/60"
                        : "border-slate-700"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                );
              })}
              <input
                type="color"
                disabled={disabled}
                value={design.accentColor}
                onChange={(e) => update("accentColor", e.target.value)}
                aria-label="Pilih warna kustom"
                className="h-7 w-9 cursor-pointer rounded border border-slate-700 bg-slate-950 p-0.5"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Bagian 2: Motor, ESC & Propeller */}
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
        <div className="mb-4 border-b border-slate-800/80 pb-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Sistem Propulsi (Motor, ESC &amp; Baling-Baling)
          </h3>
          <p className="text-xs text-slate-400">
            Kombinasi KV, ukuran prop, dan tegangan baterai menentukan gaya dorong statis.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField
            id="design-motor-kv"
            label="Motor KV"
            value={design.motorKv}
            min={100}
            max={6000}
            step={50}
            unit="RPM/V"
            disabled={disabled}
            onChange={(v) => update("motorKv", v)}
          />
          <NumberField
            id="design-motor-weight"
            label="Berat per Motor"
            value={design.motorWeightG}
            min={3}
            max={500}
            step={1}
            unit="gram"
            disabled={disabled}
            onChange={(v) => update("motorWeightG", v)}
          />
          <NumberField
            id="design-esc-rating"
            label="Rating ESC"
            value={design.escRatingA}
            min={5}
            max={150}
            step={5}
            unit="Ampere"
            disabled={disabled}
            onChange={(v) => update("escRatingA", v)}
          />

          <NumberField
            id="design-prop-diam"
            label="Diameter Prop"
            value={design.propeller.diameterIn}
            min={2}
            max={24}
            step={0.5}
            unit="inci"
            disabled={disabled}
            onChange={(v) => handlePropDimensionChange("diameterIn", v)}
          />
          <NumberField
            id="design-prop-pitch"
            label="Pitch Prop"
            value={design.propeller.pitchIn}
            min={1}
            max={12}
            step={0.1}
            unit="inci"
            disabled={disabled}
            onChange={(v) => handlePropDimensionChange("pitchIn", v)}
          />
          <NumberField
            id="design-prop-weight"
            label="Berat per Prop"
            value={design.propeller.weightG ?? 10}
            min={1}
            max={120}
            step={0.5}
            unit="gram"
            disabled={disabled}
            onChange={(v) => updatePropeller("weightG", v)}
          />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">
              Jumlah Bilah Propeller
            </span>
            <div className="grid grid-cols-3 gap-2">
              {BLADE_OPTIONS.map((blades) => {
                const active = design.propeller.blades === blades;
                return (
                  <button
                    key={blades}
                    type="button"
                    disabled={disabled}
                    onClick={() => updatePropeller("blades", blades)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? "border-sky-500/60 bg-sky-500/15 text-sky-300"
                        : "border-slate-700/80 bg-slate-950/70 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                    }`}
                  >
                    {blades} Bilah
                  </button>
                );
              })}
            </div>
          </div>

          <label htmlFor="design-prop-label" className="block space-y-1.5">
            <span className="block text-xs font-medium text-slate-300">
              Label / Kode Prop
            </span>
            <input
              id="design-prop-label"
              type="text"
              maxLength={32}
              disabled={disabled}
              value={design.propeller.label ?? ""}
              placeholder="Mis. 1045 atau 5043 Tri-Blade"
              onChange={(e) => updatePropeller("label", e.target.value)}
              className="w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/40 disabled:opacity-50"
            />
          </label>
        </div>
      </section>

      {/* Bagian 3: Baterai, Avionik & Payload */}
      <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
        <div className="mb-4 border-b border-slate-800/80 pb-3">
          <h3 className="text-sm font-semibold text-slate-100">
            Baterai LiPo &amp; Bobot Tambahan
          </h3>
          <p className="text-xs text-slate-400">
            Tegangan nominal dihitung otomatis 3.7 V per sel (estimasi waktu terbang pakai 80% kapasitas).
          </p>
        </div>

        <div className="mb-4 space-y-1.5">
          <span className="block text-xs font-medium text-slate-300">
            Konfigurasi Sel Baterai ({(design.batteryCells * 3.7).toFixed(1)} V nominal)
          </span>
          <div className="flex flex-wrap gap-2">
            {BATTERY_CELL_OPTIONS.map((cells) => {
              const active = design.batteryCells === cells;
              return (
                <button
                  key={cells}
                  type="button"
                  disabled={disabled}
                  onClick={() => update("batteryCells", cells)}
                  className={`rounded-lg border px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                    active
                      ? "border-sky-500/70 bg-sky-500/20 text-sky-300"
                      : "border-slate-700/80 bg-slate-950/80 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                  }`}
                >
                  {cells}S
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <NumberField
            id="design-bat-cap"
            label="Kapasitas Baterai"
            value={design.batteryCapacityMah}
            min={300}
            max={30000}
            step={100}
            unit="mAh"
            disabled={disabled}
            onChange={(v) => update("batteryCapacityMah", v)}
          />
          <NumberField
            id="design-bat-weight"
            label="Berat Baterai"
            value={design.batteryWeightG}
            min={20}
            max={6000}
            step={5}
            unit="gram"
            disabled={disabled}
            onChange={(v) => update("batteryWeightG", v)}
          />
          <NumberField
            id="design-fc-weight"
            label="Berat FC / Avionik"
            value={design.fcWeightG}
            min={5}
            max={500}
            step={1}
            unit="gram"
            disabled={disabled}
            onChange={(v) => update("fcWeightG", v)}
          />
          <NumberField
            id="design-payload-weight"
            label="Payload / Kamera"
            value={design.payloadWeightG}
            min={0}
            max={10000}
            step={10}
            unit="gram"
            disabled={disabled}
            onChange={(v) => update("payloadWeightG", v)}
          />
        </div>
      </section>

      {/* Bar Aksi Simpan / Reset */}
      {(onSave || onReset) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/70 px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                isDirty ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
            <span className={isDirty ? "text-amber-300" : "text-slate-400"}>
              {isDirty
                ? "Ada perubahan desain belum disimpan"
                : "Desain tersinkron dengan proyek"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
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
                Simpan Desain
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}