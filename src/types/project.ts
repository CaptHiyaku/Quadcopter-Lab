export type FrameType = 'x' | 'true-x' | 'deadcat' | 'h-frame' | 'cinewhoop';

export type FrameMaterial =
  | 'carbon-fiber'
  | 'aluminum'
  | 'fiberglass'
  | '3d-printed-pla'
  | 'nylon-composite';

export interface PropellerSpec {
  diameterIn: number;
  pitchIn: number;
  blades: 2 | 3 | 4;
  weightG?: number;
  label?: string;
}

export interface DroneDesign {
  frameType: FrameType;
  frameMaterial: FrameMaterial;
  wheelbaseMm: number;
  frameWeightG: number;
  motorKv: number;
  motorWeightG: number;
  motorCount: number; // 4 untuk konfigurasi quadcopter
  propeller: PropellerSpec;
  escRatingA: number;
  batteryCells: number; // misal 3 untuk 3S, 4 untuk 4S
  batteryCapacityMah: number;
  batteryWeightG: number;
  fcWeightG: number;
  payloadWeightG: number;
  accentColor: string;
}

export interface CalculatedDroneSpecs {
  totalWeightG: number;
  totalMassKg: number;
  batteryVoltageV: number;
  maxThrustPerMotorKg: number;
  totalMaxThrustKg: number;
  thrustToWeightRatio: number;
  hoverThrottlePct: number;
  estimatedHoverCurrentA: number;
  estimatedFlightTimeMin: number;
  inertiaRoll: number;
  inertiaPitch: number;
  inertiaYaw: number;
  isFlyable: boolean;
  warnings: string[];
}

export interface PidGains {
  kp: number;
  ki: number;
  kd: number;
}

export interface DronePidConfig {
  roll: PidGains;
  pitch: PidGains;
  yaw: PidGains;
  altHold: PidGains;
  maxAngleDeg: number;
  maxYawRateDps: number;
  iLimit: number;
}

export type PidAxisGroup = Pick<DronePidConfig, 'roll' | 'pitch' | 'yaw'>;

export type AutoTuneAxis = 'roll' | 'pitch' | 'yaw' | 'all';

export type AutoTuneAggressiveness =
  | 'smooth'
  | 'balanced'
  | 'crisp'
  | 'aggressive';

export interface StepResponsePoint {
  timeS: number;
  setpoint: number;
  response: number;
  error: number;
}

export interface StepMetrics {
  riseTimeMs: number;
  overshootPct: number;
  settlingTimeMs: number;
  steadyStateError: number;
  oscillationScore: number;
}

export interface AutoTuneResult {
  id: string;
  axis: AutoTuneAxis;
  aggressiveness: AutoTuneAggressiveness;
  previousGains: PidAxisGroup;
  tunedGains: PidAxisGroup;
  beforeMetrics: StepMetrics;
  afterMetrics: StepMetrics;
  beforeTrace: StepResponsePoint[];
  afterTrace: StepResponsePoint[];
  completedAt: string;
}

export interface DroneProject {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  design: DroneDesign;
  pid: DronePidConfig;
  autoTuneHistory: AutoTuneResult[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  design?: Partial<DroneDesign>;
  pid?: Partial<DronePidConfig>;
  notes?: string;
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  design?: DroneDesign;
  pid?: DronePidConfig;
  autoTuneHistory?: AutoTuneResult[];
  notes?: string;
}