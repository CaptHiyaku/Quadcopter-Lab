import type {
  ControlKey,
  FlightMode,
  SimulationAction,
  SimulationSnapshot,
  Telemetry,
} from "../types";

const GRAVITY = 9.81;
const MASS = 1.2;
const ARM = 0.6;
const MOTOR_THRUST = 7;
const YAW_COEFFICIENT = 0.03;
const MOTOR_LAG = 0.045;
const GROUND_HEIGHT = 0.08;
const FIXED_STEP = 0.004;
const MAX_FRAME_DELTA = 0.25;
const MAX_SUBSTEPS = 20;
const MOTOR_POSITIONS = [
  [ARM / Math.SQRT2, -ARM / Math.SQRT2],
  [ARM / Math.SQRT2, ARM / Math.SQRT2],
  [-ARM / Math.SQRT2, ARM / Math.SQRT2],
  [-ARM / Math.SQRT2, -ARM / Math.SQRT2],
];
const MOTOR_SPIN = [-1, 1, -1, 1];
const ENVIRONMENTS = ["Perkotaan", "Persawahan", "Pegunungan"];
const ENVIRONMENT_LENGTH = 100;
const WORLD_SIZE = ENVIRONMENT_LENGTH * ENVIRONMENTS.length;
const DRONE_RADIUS = 0.65;
const OBJECT_LABELS = {
  building: "gedung",
  house: "rumah",
  tree: "pohon",
  mountain: "gunung",
  field: "teras sawah",
} as const;

type Vector = [number, number, number];
type EnvironmentObject =
  | {
      kind: "building";
      x: number;
      y: number;
      width: number;
      depth: number;
      height: number;
    }
  | {
      kind: "house";
      x: number;
      y: number;
      width: number;
      depth: number;
      height: number;
      roof: number;
    }
  | { kind: "tree"; x: number; y: number; height: number; crown: number }
  | {
      kind: "mountain";
      x: number;
      y: number;
      width: number;
      depth: number;
      height: number;
      radius: number;
    }
  | { kind: "field"; x: number; y: number };
type Contact = { normal: Vector; penetration: number };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
const dot = (a: number[], b: number[]) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const normalize = (vector: number[]): Vector => {
  const length = Math.hypot(...vector) || 1;
  return [vector[0] / length, vector[1] / length, vector[2] / length];
};
const subtract = (a: number[], b: number[]): Vector => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];

function getEnvironmentObject(x: number, y: number): EnvironmentObject | null {
  const normX = ((x % WORLD_SIZE) + WORLD_SIZE) % WORLD_SIZE;
  const environment = ENVIRONMENTS[Math.floor(normX / ENVIRONMENT_LENGTH)];
  const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233)) * 10000;
  const random = seed - Math.floor(seed);
  const objectX = x + (random - 0.5) * 4;
  const objectY = y + (random - 0.5) * 4;
  const roadSide = random < 0.5 ? -1 : 1;
  const roadsideY = roadSide * (8 + random * 1.5);

  if (environment === "Perkotaan" && normX % 30 === 0) return null;
  if (
    environment === "Perkotaan" &&
    Math.abs(y) >= 15 &&
    Math.abs(y) <= 25 &&
    random < 0.78
  ) {
    return { kind: "tree", x: objectX, y: objectY, height: 4, crown: 1.6 };
  }

  if (Math.abs(y) < 5) {
    if (environment === "Perkotaan") {
      if (normX === 0 && x === 0 && y === 0) return null;
      if (normX === 10 || normX === 40) {
        return {
          kind: "building",
          x: objectX,
          y: roadsideY,
          width: 5,
          depth: 5,
          height: 9 + random * 5,
        };
      }
      if (normX === 70) {
        return {
          kind: "house",
          x: objectX,
          y: roadsideY,
          width: 5,
          depth: 5,
          height: 3.2,
          roof: 2,
        };
      }
      return random < 0.2
        ? { kind: "tree", x: objectX, y: roadsideY, height: 4, crown: 1.6 }
        : null;
    }
    if (environment === "Persawahan") {
      if (normX === 110 || normX === 150) {
        return {
          kind: "house",
          x: objectX,
          y: roadsideY,
          width: 5,
          depth: 5,
          height: 3.2,
          roof: 2,
        };
      }
      if (normX === 120 || normX === 160 || random < 0.12) {
        return { kind: "tree", x: objectX, y: roadsideY, height: 4, crown: 1.7 };
      }
      return null;
    }
    if (normX === 210 || normX === 250) {
      const radius = normX === 210 ? 8 : 10;
      const mountainCenterY = roadSide * (radius + 6.5);
      return {
        kind: "mountain",
        x: objectX - radius,
        y: mountainCenterY - radius,
        width: radius * 2,
        depth: radius * 2,
        height: 18 + random * 8,
        radius,
      };
    }
    return random < 0.16
      ? { kind: "tree", x: objectX, y: roadsideY, height: 4, crown: 1.8 }
      : null;
  }

  if (environment === "Perkotaan") {
    if (random < 0.13) {
      return {
        kind: "house",
        x: objectX,
        y: objectY,
        width: 4.5,
        depth: 4.5,
        height: 3.2,
        roof: 1.8,
      };
    }
    if (random < 0.56) {
      return { kind: "tree", x: objectX, y: objectY, height: 4, crown: 1.5 };
    }
    return {
      kind: "building",
      x: objectX,
      y: objectY,
      width: 4,
      depth: 4,
      height: 4 + random * 12,
    };
  }
  if (environment === "Persawahan") {
    if (random < 0.28) {
      return {
        kind: "house",
        x: objectX,
        y: objectY,
        width: 4.5,
        depth: 4.5,
        height: 3,
        roof: 1.8,
      };
    }
    if (random < 0.62) {
      return {
        kind: "tree",
        x: objectX,
        y: objectY,
        height: 4 + random,
        crown: 1.5 + random * 0.4,
      };
    }
    return { kind: "field", x: objectX, y: objectY };
  }
  if (random < 0.3) {
    return {
      kind: "tree",
      x: objectX,
      y: objectY,
      height: 4 + random,
      crown: 1.6 + random * 0.5,
    };
  }
  const radius = 5 + random * 3;
  const mountainCenterY =
    Math.sign(y) * Math.max(Math.abs(objectY), radius + 6.5);
  return {
    kind: "mountain",
    x: objectX - radius,
    y: mountainCenterY - radius,
    width: radius * 2,
    depth: radius * 2,
    height: 8 + random * 10,
    radius,
  };
}

function boxContact(position: Vector, min: Vector, max: Vector): Contact | null {
  const closest: Vector = [
    clamp(position[0], min[0], max[0]),
    clamp(position[1], min[1], max[1]),
    clamp(position[2], min[2], max[2]),
  ];
  const offset = subtract(position, closest);
  const distance = Math.hypot(...offset);
  if (distance >= DRONE_RADIUS) return null;
  if (distance > 1e-6) {
    return {
      normal: [offset[0] / distance, offset[1] / distance, offset[2] / distance],
      penetration: DRONE_RADIUS - distance,
    };
  }
  const faces: { distance: number; normal: Vector }[] = [
    { distance: position[0] - min[0], normal: [-1, 0, 0] },
    { distance: max[0] - position[0], normal: [1, 0, 0] },
    { distance: position[1] - min[1], normal: [0, -1, 0] },
    { distance: max[1] - position[1], normal: [0, 1, 0] },
    { distance: position[2] - min[2], normal: [0, 0, -1] },
    { distance: max[2] - position[2], normal: [0, 0, 1] },
  ];
  const face = faces.reduce((nearest, item) =>
    item.distance < nearest.distance ? item : nearest,
  );
  return { normal: face.normal, penetration: face.distance + DRONE_RADIUS };
}

function closestPointOnTriangle(
  point: Vector,
  a: Vector,
  b: Vector,
  c: Vector,
): Vector {
  const ab = subtract(b, a);
  const ac = subtract(c, a);
  const ap = subtract(point, a);
  const d1 = dot(ab, ap);
  const d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = subtract(point, b);
  const d3 = dot(ab, bp);
  const d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const scale = d1 / (d1 - d3);
    return [a[0] + ab[0] * scale, a[1] + ab[1] * scale, a[2] + ab[2] * scale];
  }
  const cp = subtract(point, c);
  const d5 = dot(ab, cp);
  const d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const scale = d2 / (d2 - d6);
    return [a[0] + ac[0] * scale, a[1] + ac[1] * scale, a[2] + ac[2] * scale];
  }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const edge = subtract(c, b);
    const scale = (d4 - d3) / (d4 - d3 + d5 - d6);
    return [b[0] + edge[0] * scale, b[1] + edge[1] * scale, b[2] + edge[2] * scale];
  }
  const inverse = 1 / (va + vb + vc);
  const v = vb * inverse;
  const w = vc * inverse;
  return [
    a[0] + ab[0] * v + ac[0] * w,
    a[1] + ab[1] * v + ac[1] * w,
    a[2] + ab[2] * v + ac[2] * w,
  ];
}

function pyramidContact(
  position: Vector,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  height: number,
): Contact | null {
  const a: Vector = [x, y, z];
  const b: Vector = [x + width, y, z];
  const c: Vector = [x + width, y + depth, z];
  const d: Vector = [x, y + depth, z];
  const peak: Vector = [x + width / 2, y + depth / 2, z + height];
  const interior: Vector = [x + width / 2, y + depth / 2, z + height * 0.25];
  const faces: [Vector, Vector, Vector][] = [
    [a, b, peak],
    [b, c, peak],
    [c, d, peak],
    [d, a, peak],
    [a, c, b],
    [a, d, c],
  ];
  const normals = faces.map(([first, second, third]) => {
    let normal = normalize(cross(subtract(second, first), subtract(third, first)));
    if (dot(subtract(interior, first), normal) > 0) {
      normal = [-normal[0], -normal[1], -normal[2]];
    }
    return normal;
  });
  const distances = faces.map(([first], index) =>
    dot(subtract(position, first), normals[index]),
  );
  if (distances.every((distance) => distance <= 0)) {
    const nearest = distances.reduce(
      (selected, distance, index) =>
        -distance < -distances[selected] ? index : selected,
      0,
    );
    return {
      normal: normals[nearest],
      penetration: -distances[nearest] + DRONE_RADIUS,
    };
  }
  const contacts = faces
    .map(([first, second, third], index) => {
      const closest = closestPointOnTriangle(position, first, second, third);
      const offset = subtract(position, closest);
      const distance = Math.hypot(...offset);
      if (distance >= DRONE_RADIUS) return null;
      return {
        normal: distance > 1e-6
          ? [offset[0] / distance, offset[1] / distance, offset[2] / distance] as Vector
          : normals[index],
        penetration: DRONE_RADIUS - distance,
      };
    })
    .filter((contact): contact is Contact => contact !== null)
    .sort((left, right) => right.penetration - left.penetration);
  return contacts[0] ?? null;
}

function objectContact(position: Vector, object: EnvironmentObject): Contact | null {
  if (object.kind === "building") {
    return boxContact(
      position,
      [object.x, object.y, 0],
      [object.x + object.width, object.y + object.depth, object.height],
    );
  }
  if (object.kind === "house") {
    const body = boxContact(
      position,
      [object.x, object.y, 0],
      [object.x + object.width, object.y + object.depth, object.height],
    );
    return body ?? pyramidContact(
      position,
      object.x - 0.35,
      object.y - 0.3,
      object.height,
      object.width + 0.7,
      object.depth + 0.6,
      object.roof ?? 1.8,
    );
  }
  if (object.kind === "tree") {
    return (
      boxContact(
        position,
        [object.x - 0.22, object.y - 0.22, 0],
        [object.x + 0.22, object.y + 0.22, object.height],
      ) ??
      pyramidContact(
        position,
        object.x - object.crown,
        object.y - object.crown,
        object.height * 0.48,
        object.crown * 2,
        object.crown * 2,
        object.crown * 1.35,
      ) ??
      pyramidContact(
        position,
        object.x - object.crown * 0.72,
        object.y - object.crown * 0.72,
        object.height * 0.83,
        object.crown * 1.44,
        object.crown * 1.44,
        object.crown * 1.15,
      )
    );
  }
  if (object.kind === "mountain") {
    return pyramidContact(
      position,
      object.x,
      object.y,
      0,
      object.width,
      object.depth,
      object.height,
    );
  }
  const tiers = [
    boxContact(position, [object.x, object.y, 0], [object.x + 6, object.y + 6, 0.4]),
    boxContact(
      position,
      [object.x + 0.8, object.y + 0.8, 0.4],
      [object.x + 5.2, object.y + 5.2, 0.8],
    ),
    boxContact(
      position,
      [object.x + 1.6, object.y + 1.6, 0.8],
      [object.x + 4.4, object.y + 4.4, 1.2],
    ),
  ].filter((contact): contact is Contact => contact !== null);
  tiers.sort((left, right) => right.penetration - left.penetration);
  return tiers[0] ?? null;
}

const column = (matrix: number[][], index: number): Vector => [
  matrix[0][index],
  matrix[1][index],
  matrix[2][index],
];

class PID {
  private integral = 0;
  private previousMeasurement: number | null = null;
  private derivative = 0;

  constructor(
    private readonly kp: number,
    private readonly ki: number,
    private readonly kd: number,
    private readonly limit: number,
    private readonly integralLimit: number,
  ) {}

  reset() {
    this.integral = 0;
    this.previousMeasurement = null;
    this.derivative = 0;
  }

  update(error: number, measurement: number, dt: number) {
    this.integral = clamp(
      this.integral + error * dt,
      -this.integralLimit,
      this.integralLimit,
    );
    if (this.previousMeasurement === null) {
      this.previousMeasurement = measurement;
    }
    this.derivative +=
      (-(measurement - this.previousMeasurement) / dt - this.derivative) * 0.2;
    this.previousMeasurement = measurement;
    return clamp(
      this.kp * error + this.ki * this.integral + this.kd * this.derivative,
      -this.limit,
      this.limit,
    );
  }
}

export class DroneSimulation {
  position: Vector = [0, 0, GROUND_HEIGHT];
  velocity: Vector = [0, 0, 0];
  rotation: number[][] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  angularVelocity: Vector = [0, 0, 0];
  motors = [0, 0, 0, 0];
  armed = false;
  crashed = false;
  mode: FlightMode = "alt";
  wind = false;
  time = 0;
  message = "";

  private accumulator = 0;
  private throttle = 0;
  private targetAltitude = GROUND_HEIGHT;
  private altitudeIntegral = 0;
  private control = { roll: 0, pitch: 0, yaw: 0, throttle: 0 };
  private readonly rollPid = new PID(0.8, 0.5, 0.008, 3, 1.5);
  private readonly pitchPid = new PID(0.8, 0.5, 0.008, 3, 1.5);
  private readonly yawPid = new PID(0.18, 0.12, 0, 0.3, 1);

  reset() {
    this.position = [0, 0, GROUND_HEIGHT];
    this.velocity = [0, 0, 0];
    this.rotation = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    this.angularVelocity = [0, 0, 0];
    this.motors = [0, 0, 0, 0];
    this.armed = false;
    this.crashed = false;
    this.mode = "alt";
    this.wind = false;
    this.time = 0;
    this.accumulator = 0;
    this.throttle = 0;
    this.targetAltitude = GROUND_HEIGHT;
    this.altitudeIntegral = 0;
    this.control = { roll: 0, pitch: 0, yaw: 0, throttle: 0 };
    this.resetPids();
    this.message = "Simulasi di-reset";
  }

  action(action: SimulationAction) {
    if (action === "reset") {
      this.reset();
      return;
    }
    if (action === "arm") {
      if (this.crashed) {
        this.message = "Drone mengalami tabrakan. Tekan reset sebelum terbang lagi.";
        return;
      }
      this.armed = !this.armed;
      if (this.armed) {
        this.throttle = 0;
        this.targetAltitude = this.position[2];
        this.altitudeIntegral = 0;
        this.message = "ARMED — tahan W untuk mulai terbang.";
      } else {
        this.message =
          this.position[2] > GROUND_HEIGHT + 0.1
            ? "DISARM — motor mati, drone jatuh bebas."
            : "DISARM — motor dimatikan.";
      }
      return;
    }
    if (action === "mode") {
      this.mode = this.mode === "alt" ? "stab" : "alt";
      this.throttle = 0;
      this.message =
        this.mode === "alt"
          ? "ALT HOLD — W/S mengatur laju naik-turun."
          : "STABILIZE — W/S mengatur gas langsung.";
      return;
    }
    this.wind = !this.wind;
    this.message = this.wind ? "Angin aktif." : "Angin dimatikan.";
  }

  advance(frameSeconds: number, keys: ReadonlySet<ControlKey>) {
    this.accumulator += Math.min(Math.max(frameSeconds, 0), MAX_FRAME_DELTA);
    let count = 0;
    while (this.accumulator >= FIXED_STEP && count < MAX_SUBSTEPS) {
      this.step(FIXED_STEP, keys);
      this.accumulator -= FIXED_STEP;
      count += 1;
    }
    if (count === MAX_SUBSTEPS) {
      this.accumulator = Math.min(this.accumulator, MAX_FRAME_DELTA);
    }
  }

  snapshot(): SimulationSnapshot {
    return {
      position: [...this.position],
      velocity: [...this.velocity],
      rotation: this.rotation.map((row) => [...row]),
      motors: [...this.motors],
      armed: this.armed,
      crashed: this.crashed,
      mode: this.mode,
      wind: this.wind,
      time: this.time,
      message: this.message,
    };
  }

  telemetry(): Telemetry {
    const [roll, pitch, yaw] = this.euler();
    const environmentIndex = Math.floor(
      (((this.position[0] % 300) + 300) % 300) / 100,
    );
    return {
      altitude: Math.max(0, this.position[2] - GROUND_HEIGHT),
      speed: Math.hypot(...this.velocity),
      roll: (roll * 180) / Math.PI,
      pitch: (-pitch * 180) / Math.PI,
      yaw: (yaw * 180) / Math.PI,
      armed: this.armed,
      crashed: this.crashed,
      mode: this.mode,
      wind: this.wind,
      environment: ENVIRONMENTS[environmentIndex],
      motors: [...this.motors],
      message: this.message,
    };
  }

  private resetPids() {
    this.rollPid.reset();
    this.pitchPid.reset();
    this.yawPid.reset();
  }

  private euler(): [number, number, number] {
    const r = this.rotation;
    return [
      Math.atan2(r[2][1], r[2][2]),
      Math.asin(clamp(-r[2][0], -1, 1)),
      Math.atan2(r[1][0], r[0][0]),
    ];
  }

  private windVelocity(): Vector {
    if (!this.wind) return [0, 0, 0];
    const t = this.time;
    return [
      2.2 * (Math.sin(t * 0.31) + 0.5 * Math.sin(t * 1.1 + 1)),
      2.2 * (Math.cos(t * 0.23) + 0.5 * Math.sin(t * 0.9)),
      0.4 * Math.sin(t * 0.7),
    ];
  }

  private step(dt: number, keys: ReadonlySet<ControlKey>) {
    this.time += dt;
    const target = {
      roll: Number(keys.has("right")) - Number(keys.has("left")),
      pitch: Number(keys.has("up")) - Number(keys.has("down")),
      yaw: Number(keys.has("a")) - Number(keys.has("d")),
      throttle: Number(keys.has("w")) - Number(keys.has("s")),
    };
    const smoothing = 1 - Math.exp(-dt * 8);
    for (const axis of Object.keys(target) as (keyof typeof target)[]) {
      this.control[axis] += (target[axis] - this.control[axis]) * smoothing;
    }

    const [roll, pitch] = this.euler();
    const [p, q, r] = this.angularVelocity;
    let collective = 0;
    let torqueX = 0;
    let torqueY = 0;
    let torqueZ = 0;
    if (this.armed) {
      const maxTilt = (32 * Math.PI) / 180;
      const rollSetpoint = clamp(7 * (this.control.roll * maxTilt - roll), -4, 4);
      const pitchSetpoint = clamp(
        7 * (this.control.pitch * maxTilt - pitch),
        -4,
        4,
      );
      torqueX = this.rollPid.update(rollSetpoint - p, p, dt);
      torqueY = this.pitchPid.update(pitchSetpoint - q, q, dt);
      torqueZ = this.yawPid.update(
        this.control.yaw * ((80 * Math.PI) / 180) - r,
        r,
        dt,
      );

      if (this.mode === "stab") {
        this.throttle = clamp(
          this.throttle + this.control.throttle * 0.35 * dt,
          0,
          1,
        );
        collective = this.throttle * 4 * MOTOR_THRUST;
      } else if (
        this.position[2] <= GROUND_HEIGHT + 0.01 &&
        this.control.throttle <= 0.05
      ) {
        this.targetAltitude = this.position[2];
        this.altitudeIntegral = 0;
      } else {
        let verticalSpeed: number;
        if (Math.abs(this.control.throttle) > 0.05) {
          verticalSpeed = this.control.throttle * 3;
          this.targetAltitude = this.position[2];
        } else {
          verticalSpeed = clamp(
            1.5 * (this.targetAltitude - this.position[2]),
            -1.5,
            1.5,
          );
        }
        const error = verticalSpeed - this.velocity[2];
        this.altitudeIntegral = clamp(
          this.altitudeIntegral + error * dt * 2,
          -4,
          4,
        );
        collective = clamp(
          (MASS * (GRAVITY + 3.5 * error + this.altitudeIntegral)) /
            Math.max(0.6, this.rotation[2][2]),
          0,
          4 * MOTOR_THRUST,
        );
      }
    }

    const motorLag = 1 - Math.exp(-dt / MOTOR_LAG);
    const armSquared = 4 * (ARM / Math.SQRT2) ** 2;
    this.motors = this.motors.map((motor, index) => {
      const thrust = this.armed
        ? clamp(
            collective / 4 +
              (MOTOR_POSITIONS[index][1] * torqueX) / armSquared -
              (MOTOR_POSITIONS[index][0] * torqueY) / armSquared +
              (MOTOR_SPIN[index] * torqueZ) / (4 * YAW_COEFFICIENT),
            MOTOR_THRUST * 0.01,
            MOTOR_THRUST,
          )
        : 0;
      const targetMotor = Math.sqrt(thrust / MOTOR_THRUST);
      return motor + (targetMotor - motor) * motorLag;
    });

    const motorForces = this.motors.map(
      (motor) => MOTOR_THRUST * motor * motor,
    );
    const totalThrust = motorForces.reduce((sum, force) => sum + force, 0);
    const torque: Vector = [0, 0, 0];
    motorForces.forEach((force, index) => {
      torque[0] += MOTOR_POSITIONS[index][1] * force;
      torque[1] -= MOTOR_POSITIONS[index][0] * force;
      torque[2] += MOTOR_SPIN[index] * YAW_COEFFICIENT * force;
    });

    if (
      this.position[2] <= GROUND_HEIGHT + 0.003 &&
      this.velocity[2] <= 0.05 &&
      totalThrust < MASS * GRAVITY
    ) {
      if (this.resolveObjectCollisions()) return;
      this.position[2] = GROUND_HEIGHT;
      this.velocity[2] = 0;
      this.velocity[0] *= Math.exp(-6 * dt);
      this.velocity[1] *= Math.exp(-6 * dt);
      const yaw = Math.atan2(this.rotation[1][0], this.rotation[0][0]);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      this.rotation = [
        [c, -s, 0],
        [s, c, 0],
        [0, 0, 1],
      ];
      this.angularVelocity = [0, 0, 0];
      this.resetPids();
      return;
    }

    const wind = this.windVelocity();
    const relativeVelocity = this.velocity.map(
      (speed, index) => speed - wind[index],
    );
    const drag = 0.25 + 0.04 * Math.hypot(...relativeVelocity);
    for (let index = 0; index < 3; index += 1) {
      this.velocity[index] +=
        ((totalThrust * this.rotation[index][2] -
          drag * relativeVelocity[index]) /
          MASS -
          (index === 2 ? GRAVITY : 0)) *
        dt;
      this.position[index] += this.velocity[index] * dt;
    }
    this.position[0] = ((this.position[0] % 300) + 300) % 300;

    const inertia = [0.05, 0.05, 0.09];
    const [wx, wy, wz] = this.angularVelocity;
    this.angularVelocity = [
      wx +
        ((torque[0] - 0.01 * wx - (inertia[2] - inertia[1]) * wy * wz) /
          inertia[0]) *
          dt,
      wy +
        ((torque[1] - 0.01 * wy - (inertia[0] - inertia[2]) * wz * wx) /
          inertia[1]) *
          dt,
      wz +
        ((torque[2] - 0.01 * wz - (inertia[1] - inertia[0]) * wx * wy) /
          inertia[2]) *
          dt,
    ];
    const worldAngularVelocity: Vector = [
      this.rotation[0][0] * wx +
        this.rotation[0][1] * wy +
        this.rotation[0][2] * wz,
      this.rotation[1][0] * wx +
        this.rotation[1][1] * wy +
        this.rotation[1][2] * wz,
      this.rotation[2][0] * wx +
        this.rotation[2][1] * wy +
        this.rotation[2][2] * wz,
    ];
    const nextColumns = [0, 1, 2].map((index) => {
      const current = column(this.rotation, index);
      const delta = cross(worldAngularVelocity, current);
      return current.map((value, row) => value + delta[row] * dt);
    });
    const c0 = normalize(nextColumns[0]);
    const projection = dot(nextColumns[1], c0);
    const c1 = normalize(
      nextColumns[1].map((value, index) => value - projection * c0[index]),
    );
    const c2 = cross(c0, c1);
    this.rotation = [
      [c0[0], c1[0], c2[0]],
      [c0[1], c1[1], c2[1]],
      [c0[2], c1[2], c2[2]],
    ];

    if (this.position[2] < GROUND_HEIGHT) {
      if (this.velocity[2] < -3.5 && this.armed) {
        this.armed = false;
        this.message = "Pendaratan terlalu keras — motor dimatikan.";
      }
      this.position[2] = GROUND_HEIGHT;
      this.velocity[2] =
        this.velocity[2] < -0.5 ? -this.velocity[2] * 0.15 : 0;
    }
    this.resolveObjectCollisions();
  }

  private resolveObjectCollisions() {
    const position: Vector = [...this.position];
    const startX = Math.floor((position[0] - 18) / 10) * 10;
    const startY = Math.floor((position[1] - 18) / 10) * 10;
    for (let x = startX; x <= position[0] + 18; x += 10) {
      for (let y = startY; y <= position[1] + 18; y += 10) {
        const object = getEnvironmentObject(x, y);
        if (!object) continue;
        const contact = objectContact(position, object);
        if (!contact) continue;

        for (let axis = 0; axis < 3; axis += 1) {
          this.position[axis] += contact.normal[axis] * (contact.penetration + 0.002);
        }
        const normalSpeed = dot(this.velocity, contact.normal);
        const impactSpeed = Math.hypot(...this.velocity);
        if (normalSpeed < 0) {
          this.velocity = this.velocity.map(
            (value, axis) => value - contact.normal[axis] * normalSpeed * 1.18,
          ) as Vector;
          const reflectedNormal = dot(this.velocity, contact.normal);
          this.velocity = this.velocity.map((value, axis) => {
            const normalPart = contact.normal[axis] * reflectedNormal;
            return normalPart + (value - normalPart) * 0.55;
          }) as Vector;
        }

        const label = OBJECT_LABELS[object.kind];
        if (impactSpeed > 1.3) {
          this.crashed = true;
          this.armed = false;
          this.throttle = 0;
          this.motors = [0, 0, 0, 0];
          this.message = `TABRAKAN KERAS — drone menabrak ${label}. Tekan reset untuk terbang lagi.`;
        } else {
          this.message = `Drone menyentuh ${label}; kurangi kecepatan dan menjauh.`;
        }
        return true;
      }
    }
    return false;
  }
}
