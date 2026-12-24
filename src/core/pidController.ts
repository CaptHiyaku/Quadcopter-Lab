import type {
  CalculatedDroneSpecs,
  DroneDesign,
  DronePidConfig,
  DroneProject,
  PidGains,
  SimulationConfig,
  StepMetrics,
  StepResponsePoint,
} from "../types";

export type TunableAxis = "roll" | "pitch" | "yaw";

export interface StepSimulationOptions {
  setpoint?: number;
  durationS?: number;
  dt?: number;
  iLimit?: number;
  disturbance?: number;
  maxTracePoints?: number;
}

export interface StepSimulationOutput {
  trace: StepResponsePoint[];
  metrics: StepMetrics;
}

export interface AxisPlantParams {
  plantGain: number;
  damping: number;
  motorTauS: number;
  accelRatio: number;
}

const AIR_DENSITY = 1.225; // kg/m³ (permukaan laut)
const GRAVITY = 9.80665; // m/s²
const INCH_TO_METER = 0.0254;
const USABLE_BATTERY_FRACTION = 0.8; // Aturan aman 80% kapasitas LiPo
const DEFAULT_PROP_WEIGHT_G = 10;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function clampPidGains(gains: PidGains, axis: TunableAxis): PidGains {
  if (axis === "yaw") {
    return {
      kp: round(clamp(gains.kp, 0.02, 0.8), 4),
      ki: round(clamp(gains.ki, 0, 0.3), 4),
      kd: round(clamp(gains.kd, 0, 0.02), 5),
    };
  }
  return {
    kp: round(clamp(gains.kp, 0.01, 0.6), 4),
    ki: round(clamp(gains.ki, 0, 0.4), 4),
    kd: round(clamp(gains.kd, 0, 0.04), 5),
  };
}

export function calculateDroneSpecs(design: DroneDesign): CalculatedDroneSpecs {
  const warnings: string[] = [];

  const motorCount = Math.max(3, Math.round(design.motorCount || 4));
  const wheelbaseMm = Math.max(60, design.wheelbaseMm);
  const batteryCells = Math.max(1, Math.round(design.batteryCells));
  const batteryVoltageV = batteryCells * 3.7;
  const batteryCapacityMah = Math.max(100, design.batteryCapacityMah);
  const motorKv = Math.max(100, design.motorKv);

  const diameterIn = Math.max(1, design.propeller.diameterIn);
  const pitchIn = Math.max(0.5, design.propeller.pitchIn);
  const blades = design.propeller.blades;
  const propWeightG = Math.max(0, design.propeller.weightG ?? DEFAULT_PROP_WEIGHT_G);

  const totalWeightG =
    Math.max(0, design.frameWeightG) +
    motorCount * (Math.max(0, design.motorWeightG) + propWeightG) +
    Math.max(0, design.batteryWeightG) +
    Math.max(0, design.fcWeightG) +
    Math.max(0, design.payloadWeightG);

  const totalMassKg = Math.max(0.05, totalWeightG / 1000);
  const weightN = totalMassKg * GRAVITY;

  // Estimasi gaya dorong statis per motor: T = Ct * rho * n² * D⁴
  const propDiameterM = diameterIn * INCH_TO_METER;
  const loadedRpmFactor = 0.75 / Math.pow(blades / 2, 0.15);
  const rpsLoaded = (motorKv * batteryVoltageV * loadedRpmFactor) / 60;
  const pitchRatio = clamp(pitchIn / diameterIn, 0.2, 1.3);
  const thrustCoeff = 0.185 * pitchRatio * Math.pow(blades / 2, 0.35);

  const maxThrustPerMotorN =
    thrustCoeff * AIR_DENSITY * rpsLoaded ** 2 * propDiameterM ** 4;
  const maxThrustPerMotorKg = maxThrustPerMotorN / GRAVITY;
  const totalMaxThrustKg = maxThrustPerMotorKg * motorCount;
  const thrustToWeightRatio = totalMaxThrustKg / totalMassKg;

  // Karena gaya dorong proporsional dengan kuadrat RPM/throttle
  const hoverThrottlePct =
    thrustToWeightRatio > 0
      ? clamp((1 / Math.sqrt(thrustToWeightRatio)) * 100, 10, 100)
      : 100;

  // Estimasi daya hover dari teori momentum (Froude) + efisiensi prop/motor/ESC
  const singleDiskAreaM2 = Math.PI * (propDiameterM / 2) ** 2;
  const totalDiskAreaM2 = motorCount * singleDiskAreaM2;
  const idealHoverPowerW =
    weightN ** 1.5 / Math.sqrt(Math.max(0.001, 2 * AIR_DENSITY * totalDiskAreaM2));
  const combinedEfficiency = 0.44;
  const avionicsPowerW = motorCount > 4 ? 6 : 4;
  const estimatedHoverPowerW = idealHoverPowerW / combinedEfficiency + avionicsPowerW;
  const estimatedHoverCurrentA = estimatedHoverPowerW / batteryVoltageV;

  const usableCapacityAh = (batteryCapacityMah / 1000) * USABLE_BATTERY_FRACTION;
  const estimatedFlightTimeMin =
    estimatedHoverCurrentA > 0
      ? clamp((usableCapacityAh / estimatedHoverCurrentA) * 60, 0, 180)
      : 0;

  // Estimasi momen inersia (kg·m²): massa pusat + massa lengan/motor/prop
  const armLengthM = wheelbaseMm / 2 / 1000;
  const centralMassKg =
    (Math.max(0, design.frameWeightG) * 0.55 +
      Math.max(0, design.batteryWeightG) +
      Math.max(0, design.fcWeightG) +
      Math.max(0, design.payloadWeightG)) /
    1000;
  const outerMassKg =
    (Math.max(0, design.frameWeightG) * 0.45 +
      motorCount * (Math.max(0, design.motorWeightG) + propWeightG)) /
    1000;

  const centralRadiusM = armLengthM * 0.32;
  const centralIxy = 0.4 * centralMassKg * centralRadiusM ** 2;
  const centralIz = 0.6 * centralMassKg * centralRadiusM ** 2;

  let rollFactor = 0.5;
  let pitchFactor = 0.5;
  if (design.frameType === "h-frame" || design.frameType === "deadcat") {
    rollFactor = 0.46;
    pitchFactor = 0.56;
  } else if (design.frameType === "cinewhoop") {
    rollFactor = 0.54;
    pitchFactor = 0.54;
  }

  const inertiaRoll = Math.max(0.0005, centralIxy + rollFactor * outerMassKg * armLengthM ** 2);
  const inertiaPitch = Math.max(0.0005, centralIxy + pitchFactor * outerMassKg * armLengthM ** 2);
  const inertiaYaw = Math.max(0.0008, centralIz + outerMassKg * armLengthM ** 2);

  // Validasi kelayakan terbang & clearance baling-baling
  let isFlyable = true;

  if (thrustToWeightRatio < 1.3) {
    isFlyable = false;
    warnings.push(
      `Thrust-to-weight terlalu rendah (${round(thrustToWeightRatio, 2)}:1). Minimal disarankan 1.8:1 agar aman lepas landas.`,
    );
  } else if (thrustToWeightRatio < 1.8) {
    warnings.push(
      `Thrust-to-weight terbatas (${round(thrustToWeightRatio, 2)}:1). Margin pemulihan saat angin kencang kecil.`,
    );
  }

  if (hoverThrottlePct > 75) {
    warnings.push(
      `Throttle hover tinggi (${round(hoverThrottlePct, 1)}%). Pertimbangkan menurunkan berat atau menaikkan prop/baterai.`,
    );
  }

  const motorSpacingMm = wheelbaseMm * Math.sin(Math.PI / motorCount);
  const propDiameterMm = diameterIn * 25.4;
  if (propDiameterMm >= motorSpacingMm) {
    isFlyable = false;
    warnings.push(
      `Baling-baling ${diameterIn}" berisiko bertabrakan (jarak antar motor ~${Math.round(motorSpacingMm)} mm).`,
    );
  } else if (propDiameterMm > motorSpacingMm * 0.94) {
    warnings.push(
      `Clearance baling-baling sangat tipis (~${Math.round(motorSpacingMm - propDiameterMm)} mm).`,
    );
  }

  // Estimasi arus puncak kasar per motor dibanding rating ESC
  const estimatedMaxMotorPowerW = maxThrustPerMotorN * Math.max(4, Math.sqrt(maxThrustPerMotorN / (2 * AIR_DENSITY * singleDiskAreaM2))) / 0.52;
  const estimatedPeakCurrentPerMotorA = estimatedMaxMotorPowerW / batteryVoltageV;
  if (estimatedPeakCurrentPerMotorA > design.escRatingA * 1.15) {
    warnings.push(
      `Estimasi arus puncak motor (~${round(estimatedPeakCurrentPerMotorA, 1)} A) melebihi rating ESC ${design.escRatingA} A.`,
    );
  }

  if (estimatedFlightTimeMin < 4) {
    warnings.push(
      `Estimasi waktu terbang sangat singkat (~${round(estimatedFlightTimeMin, 1)} menit).`,
    );
  }

  if (design.frameMaterial === "3d-printed-pla" && wheelbaseMm >= 350) {
    warnings.push(
      "Frame PLA ukuran besar rentan lentur dan vibrasi; lebih aman memakai carbon fiber atau fiberglass.",
    );
  }

  return {
    totalWeightG: round(totalWeightG, 1),
    totalMassKg: round(totalMassKg, 3),
    batteryVoltageV: round(batteryVoltageV, 2),
    maxThrustPerMotorKg: round(maxThrustPerMotorKg, 3),
    totalMaxThrustKg: round(totalMaxThrustKg, 3),
    thrustToWeightRatio: round(thrustToWeightRatio, 2),
    hoverThrottlePct: round(hoverThrottlePct, 1),
    estimatedHoverCurrentA: round(estimatedHoverCurrentA, 2),
    estimatedFlightTimeMin: round(estimatedFlightTimeMin, 1),
    inertiaRoll: round(inertiaRoll, 5),
    inertiaPitch: round(inertiaPitch, 5),
    inertiaYaw: round(inertiaYaw, 5),
    isFlyable,
    warnings,
  };
}

export function buildSimulationConfigFromProject(
  project: DroneProject,
): SimulationConfig {
  const specs = calculateDroneSpecs(project.design);
  return {
    massKg: specs.totalMassKg,
    maxThrustKg: specs.totalMaxThrustKg,
    hoverThrottle: clamp(specs.hoverThrottlePct / 100, 0.1, 1),
    inertia: [specs.inertiaRoll, specs.inertiaPitch, specs.inertiaYaw],
    pid: project.pid,
  };
}

export class PidAxisController {
  private gains: PidGains;
  private iLimit: number;
  private integral = 0;
  private prevMeasurement: number | null = null;
  private filteredDerivative = 0;
  private dFilterAlpha: number;

  constructor(gains: PidGains, iLimit = 0.35, dFilterAlpha = 0.35) {
    this.gains = { ...gains };
    this.iLimit = Math.max(0, iLimit);
    this.dFilterAlpha = clamp(dFilterAlpha, 0.05, 1);
  }

  setGains(gains: PidGains, iLimit?: number): void {
    this.gains = { ...gains };
    if (iLimit !== undefined) {
      this.iLimit = Math.max(0, iLimit);
    }
  }

  reset(): void {
    this.integral = 0;
    this.prevMeasurement = null;
    this.filteredDerivative = 0;
  }

  update(setpoint: number, measurement: number, dt: number): number {
    if (dt <= 0) return 0;

    const error = setpoint - measurement;
    const pTerm = this.gains.kp * error;

    // Anti-windup dengan pembatasan kontribusi komponen I
    if (this.gains.ki > 0 && this.iLimit > 0) {
      this.integral += error * dt;
      const maxIntegral = this.iLimit / this.gains.ki;
      this.integral = clamp(this.integral, -maxIntegral, maxIntegral);
    } else {
      this.integral = 0;
    }
    const iTerm = this.gains.ki * this.integral;

    // Derivative-on-measurement untuk menghindari derivative kick saat step berubah
    let rawDerivative = 0;
    if (this.prevMeasurement !== null) {
      rawDerivative = -(measurement - this.prevMeasurement) / dt;
    }
    this.prevMeasurement = measurement;

    this.filteredDerivative =
      this.dFilterAlpha * rawDerivative +
      (1 - this.dFilterAlpha) * this.filteredDerivative;
    const dTerm = this.gains.kd * this.filteredDerivative;

    return clamp(pTerm + iTerm + dTerm, -1, 1);
  }
}

export function getAxisPlantParams(
  design: DroneDesign,
  axis: TunableAxis,
): AxisPlantParams {
  const specs = calculateDroneSpecs(design);
  const armM = Math.max(0.03, design.wheelbaseMm / 2 / 1000);
  const maxThrustN = Math.max(1, specs.totalMaxThrustKg * GRAVITY);

  // Acuan trainer-450 (~231 rad/s²) untuk menormalkan respons terhadap skala gain PID ArduCopter
  const inertia =
    axis === "roll"
      ? specs.inertiaRoll
      : axis === "pitch"
        ? specs.inertiaPitch
        : specs.inertiaYaw;
  const torqueArmFactor = axis === "yaw" ? 0.14 : 0.35;
  const availableTorque = torqueArmFactor * maxThrustN * armM;
  const rawAccel = availableTorque / Math.max(0.0005, inertia);

  const referenceAccel = axis === "yaw" ? 65 : 231;
  const accelRatio = clamp(rawAccel / referenceAccel, 0.35, 4.5);
  const scaledFactor = clamp(Math.pow(accelRatio, 0.45), 0.55, 1.85);

  const motorTauS = clamp(
    0.018 + design.propeller.diameterIn * 0.0018,
    0.022,
    0.055,
  );

  if (axis === "yaw") {
    return {
      plantGain: 420 * scaledFactor,
      damping: 9.8,
      motorTauS: motorTauS * 1.15,
      accelRatio,
    };
  }

  return {
    plantGain: 750 * scaledFactor,
    damping: 6.5,
    motorTauS,
    accelRatio,
  };
}

function computeStepMetrics(
  fullTrace: StepResponsePoint[],
  setpoint: number,
  durationS: number,
): StepMetrics {
  if (fullTrace.length === 0) {
    return {
      riseTimeMs: round(durationS * 1000, 1),
      overshootPct: 0,
      settlingTimeMs: round(durationS * 1000, 1),
      steadyStateError: round(Math.abs(setpoint), 4),
      oscillationScore: 0,
    };
  }

  const target = setpoint === 0 ? 1 : setpoint;
  const y10 = 0.1 * target;
  const y90 = 0.9 * target;

  let t10: number | null = null;
  let t90: number | null = null;
  let peak = -Infinity;

  for (const pt of fullTrace) {
    if (t10 === null && pt.response >= y10) t10 = pt.timeS;
    if (t90 === null && pt.response >= y90) t90 = pt.timeS;
    if (pt.response > peak) peak = pt.response;
  }

  const riseTimeMs =
    t10 !== null && t90 !== null
      ? Math.max(0, (t90 - t10) * 1000)
      : durationS * 1000;

  const overshootPct = Math.max(0, ((peak - target) / Math.abs(target)) * 100);

  // Band settling standar ±2%
  const band = 0.02 * Math.abs(target);
  let lastOutsideIndex = -1;
  for (let i = fullTrace.length - 1; i >= 0; i--) {
    if (Math.abs(fullTrace[i].response - target) > band) {
      lastOutsideIndex = i;
      break;
    }
  }
  const settlingTimeMs =
    lastOutsideIndex === -1
      ? 0
      : lastOutsideIndex >= fullTrace.length - 1
        ? durationS * 1000
        : fullTrace[lastOutsideIndex + 1].timeS * 1000;

  // Steady-state error dirata-rata pada 10% akhir durasi
  const tailStart = Math.max(0, Math.floor(fullTrace.length * 0.9));
  let errSum = 0;
  for (let i = tailStart; i < fullTrace.length; i++) {
    errSum += Math.abs(target - fullTrace[i].response);
  }
  const steadyStateError = errSum / (fullTrace.length - tailStart);

  // Skor osilasi (0–100) dari perubahan arah setelah crossing dan total variation berlebih
  let zeroCrossings = 0;
  let prevSign = Math.sign(fullTrace[0].response - target);
  let totalVariation = 0;
  for (let i = 1; i < fullTrace.length; i++) {
    const errDiff = fullTrace[i].response - target;
    const sign = Math.abs(errDiff) > 0.01 * Math.abs(target) ? Math.sign(errDiff) : 0;
    if (sign !== 0 && prevSign !== 0 && sign !== prevSign) {
      zeroCrossings++;
    }
    if (sign !== 0) prevSign = sign;
    totalVariation += Math.abs(fullTrace[i].response - fullTrace[i - 1].response);
  }

  const excessVariation = Math.max(0, totalVariation - Math.abs(target));
  const oscillationScore = clamp(
    zeroCrossings * 12 + (excessVariation / Math.abs(target)) * 32,
    0,
    100,
  );

  return {
    riseTimeMs: round(riseTimeMs, 1),
    overshootPct: round(overshootPct, 2),
    settlingTimeMs: round(settlingTimeMs, 1),
    steadyStateError: round(steadyStateError, 4),
    oscillationScore: round(oscillationScore, 1),
  };
}

export function simulateAxisStepResponse(
  gains: PidGains,
  design: DroneDesign,
  axis: TunableAxis,
  options: StepSimulationOptions = {},
): StepSimulationOutput {
  const setpoint = options.setpoint ?? 1;
  const durationS = clamp(options.durationS ?? 2.0, 0.5, 6.0);
  const dt = clamp(options.dt ?? 0.004, 0.001, 0.02); // Default 250 Hz
  const iLimit = options.iLimit ?? 0.35;
  const disturbance = options.disturbance ?? 0;
  const maxTracePoints = Math.max(30, Math.round(options.maxTracePoints ?? 100));

  const plant = getAxisPlantParams(design, axis);
  const controller = new PidAxisController(gains, iLimit, 0.35);

  const steps = Math.max(10, Math.round(durationS / dt));
  const fullTrace: StepResponsePoint[] = [];

  let position = 0;
  let velocity = 0;
  let motorOutput = 0;

  for (let i = 0; i <= steps; i++) {
    const timeS = i * dt;
    const error = setpoint - position;
    fullTrace.push({
      timeS: round(timeS, 4),
      setpoint: round(setpoint, 4),
      response: round(position, 4),
      error: round(error, 4),
    });

    if (i === steps) break;

    const command = controller.update(setpoint, position, dt);
    motorOutput += ((command - motorOutput) / plant.motorTauS) * dt;

    const accel =
      plant.plantGain * (motorOutput - disturbance) - plant.damping * velocity;
    velocity += accel * dt;
    position += velocity * dt;
    position = clamp(position, -2.5 * Math.abs(setpoint || 1), 2.5 * Math.abs(setpoint || 1));
  }

  const metrics = computeStepMetrics(fullTrace, setpoint, durationS);

  // Downsample untuk kebutuhan render SVG/Canvas agar tetap ringan
  const stride = Math.max(1, Math.floor((fullTrace.length - 1) / (maxTracePoints - 1)));
  const trace: StepResponsePoint[] = [];
  for (let i = 0; i < fullTrace.length; i += stride) {
    trace.push(fullTrace[i]);
  }
  const lastPoint = fullTrace[fullTrace.length - 1];
  if (trace[trace.length - 1]?.timeS !== lastPoint.timeS) {
    trace.push(lastPoint);
  }

  return { trace, metrics };
}

export function formatArduPilotParamFile(
  name: string,
  pid: DronePidConfig,
): string {
  return [
    "# AeroLab ArduCopter Parameter Export",
    `# Project: ${name}`,
    `# ExportedAt: ${new Date().toISOString()}`,
    "# Note: Nilai hasil simulasi — lakukan pengujian aman di wahana fisik.",
    `ATC_RAT_RLL_P,${pid.roll.kp.toFixed(6)}`,
    `ATC_RAT_RLL_I,${pid.roll.ki.toFixed(6)}`,
    `ATC_RAT_RLL_D,${pid.roll.kd.toFixed(6)}`,
    `ATC_RAT_RLL_IMAX,${pid.iLimit.toFixed(4)}`,
    `ATC_RAT_PIT_P,${pid.pitch.kp.toFixed(6)}`,
    `ATC_RAT_PIT_I,${pid.pitch.ki.toFixed(6)}`,
    `ATC_RAT_PIT_D,${pid.pitch.kd.toFixed(6)}`,
    `ATC_RAT_PIT_IMAX,${pid.iLimit.toFixed(4)}`,
    `ATC_RAT_YAW_P,${pid.yaw.kp.toFixed(6)}`,
    `ATC_RAT_YAW_I,${pid.yaw.ki.toFixed(6)}`,
    `ATC_RAT_YAW_D,${pid.yaw.kd.toFixed(6)}`,
    `ATC_RAT_YAW_IMAX,${pid.iLimit.toFixed(4)}`,
    `PSC_POSZ_P,${pid.altHold.kp.toFixed(4)}`,
    `PSC_VELZ_P,${Math.max(1.0, pid.altHold.kp * 5).toFixed(4)}`,
    `ANGLE_MAX,${Math.round(pid.maxAngleDeg * 100)}`,
    `PILOT_Y_RATE,${Math.round(pid.maxYawRateDps)}`,
  ].join("\n");
}