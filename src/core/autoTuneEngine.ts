import type {
  AutoTuneAggressiveness,
  AutoTuneAxis,
  AutoTuneResult,
  DroneDesign,
  DronePidConfig,
  PidAxisGroup,
  PidGains,
  StepMetrics,
} from "../types";
import {
  calculateDroneSpecs,
  clampPidGains,
  simulateAxisStepResponse,
  type TunableAxis,
} from "./pidController";

export interface AggressivenessPresetMeta {
  key: AutoTuneAggressiveness;
  label: string;
  description: string;
  targetOvershootPct: number;
  targetRiseTimeMs: number;
  riseWeight: number;
  overshootWeight: number;
  settlingWeight: number;
  oscillationWeight: number;
  errorWeight: number;
}

export const AGGRESSIVENESS_PRESETS: Record<
  AutoTuneAggressiveness,
  AggressivenessPresetMeta
> = {
  smooth: {
    key: "smooth",
    label: "Smooth",
    description:
      "Gerakan lembut tanpa overshoot berlebih — cocok untuk fotografi udara dan latihan hover.",
    targetOvershootPct: 1.5,
    targetRiseTimeMs: 220,
    riseWeight: 0.08,
    overshootWeight: 5.0,
    settlingWeight: 0.07,
    oscillationWeight: 1.6,
    errorWeight: 420,
  },
  balanced: {
    key: "balanced",
    label: "Balanced",
    description:
      "Keseimbangan ideal antara kecepatan respons, redaman osilasi, dan kestabilan harian.",
    targetOvershootPct: 4.0,
    targetRiseTimeMs: 155,
    riseWeight: 0.14,
    overshootWeight: 3.1,
    settlingWeight: 0.08,
    oscillationWeight: 1.15,
    errorWeight: 400,
  },
  crisp: {
    key: "crisp",
    label: "Crisp",
    description:
      "Respons cepat dan mengunci sudut dengan tegas — cocok untuk manuver aktif & inspeksi.",
    targetOvershootPct: 7.0,
    targetRiseTimeMs: 115,
    riseWeight: 0.22,
    overshootWeight: 1.9,
    settlingWeight: 0.09,
    oscillationWeight: 0.9,
    errorWeight: 360,
  },
  aggressive: {
    key: "aggressive",
    label: "Aggressive",
    description:
      "Akselerasi sudut maksimum untuk freestyle ringan sambil tetap menekan osilasi berkelanjutan.",
    targetOvershootPct: 10.5,
    targetRiseTimeMs: 85,
    riseWeight: 0.3,
    overshootWeight: 1.25,
    settlingWeight: 0.08,
    oscillationWeight: 0.85,
    errorWeight: 330,
  },
};

function generateTuneId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `at_${crypto.randomUUID()}`;
  }
  return `at_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function cloneAxisGroup(pid: DronePidConfig): PidAxisGroup {
  return {
    roll: { ...pid.roll },
    pitch: { ...pid.pitch },
    yaw: { ...pid.yaw },
  };
}

function scoreMetrics(
  metrics: StepMetrics,
  preset: AggressivenessPresetMeta,
): number {
  const excessOvershoot = Math.max(
    0,
    metrics.overshootPct - preset.targetOvershootPct,
  );
  const risePenalty = Math.max(0, metrics.riseTimeMs - preset.targetRiseTimeMs);

  return (
    risePenalty * preset.riseWeight +
    metrics.riseTimeMs * (preset.riseWeight * 0.25) +
    excessOvershoot * excessOvershoot * preset.overshootWeight * 0.35 +
    metrics.overshootPct * preset.overshootWeight * 0.45 +
    metrics.settlingTimeMs * preset.settlingWeight +
    metrics.oscillationScore * preset.oscillationWeight +
    metrics.steadyStateError * preset.errorWeight
  );
}

function getInitialSeedGains(
  axis: TunableAxis,
  design: DroneDesign,
  aggressiveness: AutoTuneAggressiveness,
): PidGains {
  const specs = calculateDroneSpecs(design);
  // Drone ringan dengan TWR tinggi cenderung butuh gain relatif lebih konservatif agar tidak osilasi
  const agilityScale = Math.min(1.4, Math.max(0.7, 3.5 / Math.max(1.2, specs.thrustToWeightRatio)));

  const profileFactor =
    aggressiveness === "smooth"
      ? 0.78
      : aggressiveness === "balanced"
        ? 1.0
        : aggressiveness === "crisp"
          ? 1.24
          : 1.48;

  if (axis === "yaw") {
    return clampPidGains(
      {
        kp: 0.16 * profileFactor * agilityScale,
        ki: 0.025 * profileFactor,
        kd: 0.002 * Math.min(1.2, profileFactor),
      },
      "yaw",
    );
  }

  return clampPidGains(
    {
      kp: 0.145 * profileFactor * agilityScale,
      ki: 0.075 * Math.sqrt(profileFactor),
      kd: 0.0115 * Math.sqrt(profileFactor) * agilityScale,
    },
    axis,
  );
}

function optimizeSingleAxis(
  axis: TunableAxis,
  design: DroneDesign,
  iLimit: number,
  aggressiveness: AutoTuneAggressiveness,
): PidGains {
  const preset = AGGRESSIVENESS_PRESETS[aggressiveness];

  let bestGains = getInitialSeedGains(axis, design, aggressiveness);
  const evaluate = (gains: PidGains): number => {
    const { metrics } = simulateAxisStepResponse(gains, design, axis, {
      iLimit,
      durationS: 2.0,
      dt: 0.005,
      maxTracePoints: 60,
    });
    return scoreMetrics(metrics, preset);
  };

  let bestScore = evaluate(bestGains);

  // Pencarian koordinat multi-tahap (kasar -> sedang -> halus)
  const stages =
    axis === "yaw"
      ? [
          { kpStep: 0.05, kiStep: 0.015, kdStep: 0.0015 },
          { kpStep: 0.02, kiStep: 0.006, kdStep: 0.0006 },
          { kpStep: 0.008, kiStep: 0.0025, kdStep: 0.00025 },
        ]
      : [
          { kpStep: 0.045, kiStep: 0.03, kdStep: 0.0045 },
          { kpStep: 0.018, kiStep: 0.012, kdStep: 0.002 },
          { kpStep: 0.007, kiStep: 0.005, kdStep: 0.0008 },
        ];

  const multipliers = [-2, -1, 1, 2];

  for (const stage of stages) {
    let improved = true;
    let passes = 0;

    while (improved && passes < 4) {
      improved = false;
      passes++;

      // Optimalkan KP
      for (const m of multipliers) {
        const candidate = clampPidGains(
          { ...bestGains, kp: bestGains.kp + m * stage.kpStep },
          axis,
        );
        const s = evaluate(candidate);
        if (s < bestScore - 1e-4) {
          bestScore = s;
          bestGains = candidate;
          improved = true;
        }
      }

      // Optimalkan KD
      for (const m of multipliers) {
        const candidate = clampPidGains(
          { ...bestGains, kd: bestGains.kd + m * stage.kdStep },
          axis,
        );
        const s = evaluate(candidate);
        if (s < bestScore - 1e-4) {
          bestScore = s;
          bestGains = candidate;
          improved = true;
        }
      }

      // Optimalkan KI
      for (const m of multipliers) {
        const candidate = clampPidGains(
          { ...bestGains, ki: bestGains.ki + m * stage.kiStep },
          axis,
        );
        const s = evaluate(candidate);
        if (s < bestScore - 1e-4) {
          bestScore = s;
          bestGains = candidate;
          improved = true;
        }
      }
    }
  }

  return bestGains;
}

export function runAutoTune(
  design: DroneDesign,
  currentPid: DronePidConfig,
  axis: AutoTuneAxis = "all",
  aggressiveness: AutoTuneAggressiveness = "balanced",
): AutoTuneResult {
  const previousGains = cloneAxisGroup(currentPid);
  const tunedGains: PidAxisGroup = {
    roll: { ...previousGains.roll },
    pitch: { ...previousGains.pitch },
    yaw: { ...previousGains.yaw },
  };

  const targetAxes: TunableAxis[] =
    axis === "all" ? ["roll", "pitch", "yaw"] : [axis];

  for (const targetAxis of targetAxes) {
    tunedGains[targetAxis] = optimizeSingleAxis(
      targetAxis,
      design,
      currentPid.iLimit,
      aggressiveness,
    );
  }

  // Axis pembanding untuk grafik before/after
  const compareAxis: TunableAxis = axis === "all" ? "roll" : axis;
  const before = simulateAxisStepResponse(
    previousGains[compareAxis],
    design,
    compareAxis,
    { iLimit: currentPid.iLimit, durationS: 2.0, dt: 0.004, maxTracePoints: 100 },
  );
  const after = simulateAxisStepResponse(
    tunedGains[compareAxis],
    design,
    compareAxis,
    { iLimit: currentPid.iLimit, durationS: 2.0, dt: 0.004, maxTracePoints: 100 },
  );

  return {
    id: generateTuneId(),
    axis,
    aggressiveness,
    previousGains,
    tunedGains,
    beforeMetrics: before.metrics,
    afterMetrics: after.metrics,
    beforeTrace: before.trace,
    afterTrace: after.trace,
    completedAt: new Date().toISOString(),
  };
}