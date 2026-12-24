import { useCallback, useEffect, useMemo, useRef, useState } from "react";

// ============================================================================
// Tipe Data
// ============================================================================

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

type FlightMode = "STABILIZE" | "ALTHOLD" | "ACRO";
type CameraMode = "chase" | "orbit" | "fpv" | "top";
type FrameType = "quad-x" | "hexa-x" | "cinewhoop";

interface PidAxis {
  kp: number;
  ki: number;
  kd: number;
}

interface PidSet {
  roll: PidAxis;
  pitch: PidAxis;
  yaw: PidAxis;
}

interface MotorSpec {
  id: number;
  x: number;
  z: number;
  dir: 1 | -1; // 1 = CW, -1 = CCW
  isFront: boolean;
}

interface DronePreset {
  id: string;
  name: string;
  sourceLabel: string;
  frameType: FrameType;
  massKg: number;
  twr: number;
  armLengthM: number;
  propDiameterIn: number;
  propBlades: 2 | 3;
  accentColor: string;
  inertiaFactor: number;
  pid: PidSet;
}

interface WorldRoad {
  axis: "ew" | "ns";
  pos: number;
  width: number;
  halfLen: number;
}

interface WorldBuilding {
  cx: number;
  cz: number;
  w: number;
  d: number;
  h: number;
  color: string;
  windowColor: string;
}

interface WorldHouse {
  cx: number;
  cz: number;
  w: number;
  d: number;
  wallH: number;
  roofH: number;
  wallColor: string;
  roofColor: string;
  doorFace: "front" | "back" | "left" | "right";
}

interface WorldTree {
  x: number;
  z: number;
  kind: "pine" | "round";
  scale: number;
}

interface WorldMountain {
  x: number;
  z: number;
  hw: number;
  hd: number;
  h: number;
  color: string;
  snowRatio: number;
}

interface WorldCloud {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  speed: number;
}

interface ColliderBox {
  cx: number;
  cz: number;
  w: number;
  d: number;
  h: number;
}

interface SimState {
  armed: boolean;
  crashed: boolean;
  simTimeS: number;
  pos: Vec3;
  vel: Vec3;
  roll: number;
  pitch: number;
  yaw: number;
  angVel: Vec3; // x = pitchRate, y = yawRate, z = rollRate
  pidInt: Vec3; // x = pitchInt, y = yawInt, z = rollInt
  prevRate: Vec3; // x = pitchRate, y = yawRate, z = rollRate
  rateFiltD: Vec3;
  altIntegral: number;
  targetAlt: number;
  motors: number[];
  propPhases: number[];
  trail: Vec3[];
  trailTimer: number;
  camPos: Vec3;
  camTarget: Vec3;
  windPhase: number;
}

interface TelemetrySnapshot {
  armed: boolean;
  crashed: boolean;
  fps: number;
  altitudeM: number;
  speedMs: number;
  rollDeg: number;
  pitchDeg: number;
  yawDeg: number;
  targetAltM: number;
  motors: number[];
  distFromPadM: number;
}

interface ProjectedPoint {
  sx: number;
  sy: number;
  depth: number;
}

interface CameraHelper {
  project: (pt: Vec3) => ProjectedPoint | null;
  drawPoly: (verts: Vec3[], fill: string, stroke?: string, lineWidth?: number) => void;
  drawLine: (a: Vec3, b: Vec3, stroke: string, lineWidth?: number, dashed?: boolean) => void;
}

// ============================================================================
// Konstanta Fisika & Preset Drone
// ============================================================================

const GRAVITY = 9.81;
const FIXED_DT = 1 / 250;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const NEAR_PLANE = 0.2;
const WORLD_BOUND = 70;
const MAX_TRAIL_POINTS = 140;

const BUILTIN_PRESETS: readonly DronePreset[] = [
  {
    id: "trainer-450",
    name: "Trainer 450",
    sourceLabel: "Preset",
    frameType: "quad-x",
    massKg: 1.35,
    twr: 2.35,
    armLengthM: 0.34,
    propDiameterIn: 10,
    propBlades: 2,
    accentColor: "#38bdf8",
    inertiaFactor: 1.0,
    pid: {
      roll: { kp: 0.16, ki: 0.11, kd: 0.007 },
      pitch: { kp: 0.16, ki: 0.11, kd: 0.007 },
      yaw: { kp: 0.22, ki: 0.06, kd: 0.003 },
    },
  },
  {
    id: "freestyle-5",
    name: 'Freestyle 5"',
    sourceLabel: "Preset",
    frameType: "quad-x",
    massKg: 0.68,
    twr: 4.4,
    armLengthM: 0.27,
    propDiameterIn: 5,
    propBlades: 3,
    accentColor: "#f59e0b",
    inertiaFactor: 0.62,
    pid: {
      roll: { kp: 0.13, ki: 0.1, kd: 0.006 },
      pitch: { kp: 0.13, ki: 0.1, kd: 0.006 },
      yaw: { kp: 0.19, ki: 0.05, kd: 0.002 },
    },
  },
  {
    id: "heavy-hexa-680",
    name: "Heavy Hexa 680",
    sourceLabel: "Preset",
    frameType: "hexa-x",
    massKg: 3.1,
    twr: 2.15,
    armLengthM: 0.42,
    propDiameterIn: 13,
    propBlades: 2,
    accentColor: "#34d399",
    inertiaFactor: 1.55,
    pid: {
      roll: { kp: 0.22, ki: 0.13, kd: 0.011 },
      pitch: { kp: 0.22, ki: 0.13, kd: 0.011 },
      yaw: { kp: 0.26, ki: 0.08, kd: 0.004 },
    },
  },
  {
    id: "research-380",
    name: "Research 380",
    sourceLabel: "Preset",
    frameType: "cinewhoop",
    massKg: 1.05,
    twr: 2.6,
    armLengthM: 0.31,
    propDiameterIn: 7,
    propBlades: 3,
    accentColor: "#a78bfa",
    inertiaFactor: 0.88,
    pid: {
      roll: { kp: 0.18, ki: 0.12, kd: 0.008 },
      pitch: { kp: 0.18, ki: 0.12, kd: 0.008 },
      yaw: { kp: 0.21, ki: 0.06, kd: 0.003 },
    },
  },
];

// ============================================================================
// Data Dunia 3D Outdoor (Gunung, Gedung, Rumah, Pohon, Lapangan, Jalan, Awan)
// ============================================================================

const WORLD_ROADS: readonly WorldRoad[] = [
  { axis: "ew", pos: 14, width: 5.2, halfLen: 120 },
  { axis: "ew", pos: -20, width: 5.2, halfLen: 120 },
  { axis: "ns", pos: -18, width: 5.2, halfLen: 120 },
  { axis: "ns", pos: 18, width: 5.2, halfLen: 120 },
];

const WORLD_BUILDINGS: readonly WorldBuilding[] = [
  { cx: -32, cz: 36, w: 9, d: 9, h: 24, color: "#64748b", windowColor: "#bae6fd" },
  { cx: -46, cz: 46, w: 11, d: 10, h: 32, color: "#475569", windowColor: "#93c5fd" },
  { cx: -30, cz: 58, w: 10, d: 9, h: 20, color: "#94a3b8", windowColor: "#e0f2fe" },
  { cx: -8, cz: 52, w: 10, d: 9, h: 27, color: "#5b6b7f", windowColor: "#bae6fd" },
  { cx: 7, cz: 58, w: 12, d: 10, h: 35, color: "#3b5169", windowColor: "#7dd3fc" },
  { cx: 31, cz: 34, w: 9, d: 9, h: 22, color: "#6c7a89", windowColor: "#dbeafe" },
  { cx: 46, cz: 44, w: 10, d: 10, h: 30, color: "#475569", windowColor: "#bae6fd" },
  { cx: 34, cz: 58, w: 11, d: 9, h: 26, color: "#5f7386", windowColor: "#e0f2fe" },
  { cx: 34, cz: -38, w: 9, d: 9, h: 19, color: "#64748b", windowColor: "#bae6fd" },
  { cx: -35, cz: -38, w: 10, d: 9, h: 21, color: "#56687a", windowColor: "#93c5fd" },
];

const WORLD_HOUSES: readonly WorldHouse[] = [
  { cx: -10, cz: 25, w: 6.2, d: 5.2, wallH: 3.4, roofH: 2.3, wallColor: "#f5e6d3", roofColor: "#b45339", doorFace: "front" },
  { cx: -1, cz: 26, w: 5.8, d: 5.0, wallH: 3.2, roofH: 2.1, wallColor: "#e2e8f0", roofColor: "#475569", doorFace: "front" },
  { cx: 8, cz: 25, w: 6.4, d: 5.2, wallH: 3.5, roofH: 2.4, wallColor: "#fef3c7", roofColor: "#9a3412", doorFace: "front" },
  { cx: -27, cz: 6, w: 6.0, d: 5.2, wallH: 3.3, roofH: 2.2, wallColor: "#f1f5f9", roofColor: "#b45339", doorFace: "right" },
  { cx: -27, cz: -4, w: 5.8, d: 5.4, wallH: 3.2, roofH: 2.1, wallColor: "#fde68a", roofColor: "#7c2d12", doorFace: "right" },
  { cx: 27, cz: 5, w: 6.2, d: 5.2, wallH: 3.4, roofH: 2.3, wallColor: "#dbeafe", roofColor: "#334155", doorFace: "left" },
  { cx: 27, cz: -6, w: 5.8, d: 5.2, wallH: 3.2, roofH: 2.1, wallColor: "#f5e6d3", roofColor: "#b45339", doorFace: "left" },
  { cx: -8, cz: -31, w: 6.0, d: 5.2, wallH: 3.2, roofH: 2.2, wallColor: "#e7e5e4", roofColor: "#9a3412", doorFace: "back" },
  { cx: 8, cz: -31, w: 6.2, d: 5.0, wallH: 3.4, roofH: 2.2, wallColor: "#e0f2fe", roofColor: "#475569", doorFace: "back" },
];

const WORLD_TREES: readonly WorldTree[] = [
  { x: -12, z: 8, kind: "round", scale: 1.15 },
  { x: -12, z: -2, kind: "pine", scale: 1.2 },
  { x: -12, z: -12, kind: "round", scale: 1.0 },
  { x: 12, z: 8, kind: "pine", scale: 1.15 },
  { x: 12, z: -3, kind: "round", scale: 1.1 },
  { x: 12, z: -12, kind: "pine", scale: 1.05 },
  { x: -6, z: 9, kind: "round", scale: 0.9 },
  { x: 6, z: 9, kind: "pine", scale: 0.95 },
  { x: -24, z: 22, kind: "pine", scale: 1.25 },
  { x: -14, z: 26, kind: "round", scale: 1.1 },
  { x: 14, z: 26, kind: "pine", scale: 1.2 },
  { x: 24, z: 22, kind: "round", scale: 1.15 },
  { x: -34, z: 1, kind: "pine", scale: 1.35 },
  { x: -24, z: -12, kind: "round", scale: 1.05 },
  { x: 34, z: -1, kind: "round", scale: 1.2 },
  { x: 24, z: -13, kind: "pine", scale: 1.15 },
  { x: -40, z: 24, kind: "pine", scale: 1.4 },
  { x: 40, z: 24, kind: "pine", scale: 1.35 },
  { x: -22, z: 42, kind: "round", scale: 1.3 },
  { x: 21, z: 44, kind: "pine", scale: 1.4 },
  { x: -18, z: -32, kind: "round", scale: 1.25 },
  { x: 18, z: -33, kind: "pine", scale: 1.2 },
  { x: -48, z: -24, kind: "pine", scale: 1.5 },
  { x: 48, z: -22, kind: "pine", scale: 1.45 },
  { x: -62, z: 74, kind: "pine", scale: 1.8 },
  { x: -28, z: 78, kind: "pine", scale: 1.7 },
  { x: 0, z: 76, kind: "round", scale: 1.6 },
  { x: 24, z: 80, kind: "pine", scale: 1.85 },
  { x: 58, z: 75, kind: "pine", scale: 1.75 },
];

const WORLD_MOUNTAINS: readonly WorldMountain[] = [
  { x: -95, z: 118, hw: 38, hd: 32, h: 48, color: "#4d6b7d", snowRatio: 0.34 },
  { x: -42, z: 128, hw: 44, hd: 34, h: 64, color: "#476577", snowRatio: 0.38 },
  { x: 18, z: 122, hw: 42, hd: 34, h: 58, color: "#527182", snowRatio: 0.36 },
  { x: 82, z: 115, hw: 40, hd: 32, h: 50, color: "#4a6678", snowRatio: 0.32 },
  { x: 122, z: 42, hw: 34, hd: 38, h: 44, color: "#506e7f", snowRatio: 0.28 },
  { x: 126, z: -48, hw: 36, hd: 36, h: 40, color: "#4f6d7c", snowRatio: 0.22 },
  { x: -124, z: 36, hw: 34, hd: 38, h: 46, color: "#4c6a7a", snowRatio: 0.3 },
  { x: -122, z: -56, hw: 38, hd: 34, h: 42, color: "#517080", snowRatio: 0.25 },
  { x: -48, z: -126, hw: 40, hd: 32, h: 52, color: "#4c6a7b", snowRatio: 0.32 },
  { x: 38, z: -124, hw: 42, hd: 34, h: 56, color: "#4a6879", snowRatio: 0.34 },
];

const WORLD_CLOUDS: readonly WorldCloud[] = [
  { x: -65, y: 48, z: 96, w: 26, d: 12, speed: 1.4 },
  { x: 8, y: 54, z: 108, w: 32, d: 14, speed: 1.1 },
  { x: 74, y: 46, z: 92, w: 24, d: 11, speed: 1.6 },
  { x: -88, y: 52, z: -42, w: 28, d: 12, speed: 0.9 },
  { x: 64, y: 50, z: -68, w: 26, d: 13, speed: 1.3 },
];

const WORLD_COLLIDERS: readonly ColliderBox[] = [
  ...WORLD_BUILDINGS.map((b) => ({ cx: b.cx, cz: b.cz, w: b.w, d: b.d, h: b.h })),
  ...WORLD_HOUSES.map((h) => ({
    cx: h.cx,
    cz: h.cz,
    w: h.w,
    d: h.d,
    h: h.wallH + h.roofH * 0.65,
  })),
];

// ============================================================================
// Fungsi Utilitas Matematika & Warna
// ============================================================================

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z);
  if (len < 1e-6) return { x: 0, y: 0, z: 1 };
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function localToWorld(
  lx: number,
  ly: number,
  lz: number,
  roll: number,
  pitch: number,
  yaw: number,
): Vec3 {
  const cosR = Math.cos(roll);
  const sinR = Math.sin(roll);
  const x1 = lx * cosR + ly * sinR;
  const y1 = -lx * sinR + ly * cosR;
  const z1 = lz;

  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const x2 = x1;
  const y2 = y1 * cosP + z1 * sinP;
  const z2 = -y1 * sinP + z1 * cosP;

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  return {
    x: x2 * cosY + z2 * sinY,
    y: y2,
    z: -x2 * sinY + z2 * cosY,
  };
}

function shadeHex(hex: string, factor: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = clamp(Math.round(((num >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((num >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((num & 255) * factor), 0, 255);
  return `rgb(${r}, ${g}, ${b})`;
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const k = clamp(t, 0, 1);
  const a = parseInt(hexA.replace("#", ""), 16);
  const b = parseInt(hexB.replace("#", ""), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return `rgb(${Math.round(ar + (br - ar) * k)}, ${Math.round(ag + (bg - ag) * k)}, ${Math.round(ab + (bb - ab) * k)})`;
}

function buildMotors(preset: DronePreset): MotorSpec[] {
  const r = clamp(preset.armLengthM * 1.15, 0.28, 0.56);
  if (preset.frameType === "hexa-x") {
    const anglesDeg = [30, 90, 150, 210, 270, 330];
    return anglesDeg.map((deg, idx) => {
      const rad = deg * DEG_TO_RAD;
      const x = Math.sin(rad) * r;
      const z = Math.cos(rad) * r;
      return {
        id: idx + 1,
        x,
        z,
        dir: idx % 2 === 0 ? -1 : 1,
        isFront: z > 0.1,
      };
    });
  }
  const diag = r * Math.SQRT1_2;
  return [
    { id: 1, x: diag, z: diag, dir: -1, isFront: true },
    { id: 2, x: -diag, z: -diag, dir: -1, isFront: false },
    { id: 3, x: -diag, z: diag, dir: 1, isFront: true },
    { id: 4, x: diag, z: -diag, dir: 1, isFront: false },
  ];
}

function getGroundHeightUnder(x: number, z: number, currentY: number): number {
  let maxGround = 0;
  for (const box of WORLD_COLLIDERS) {
    if (
      currentY >= box.h - 0.12 &&
      Math.abs(x - box.cx) <= box.w / 2 + 0.35 &&
      Math.abs(z - box.cz) <= box.d / 2 + 0.35
    ) {
      if (box.h > maxGround) maxGround = box.h;
    }
  }
  return maxGround;
}

function createInitialSimState(motorCount: number): SimState {
  return {
    armed: true,
    crashed: false,
    simTimeS: 0,
    pos: { x: 0, y: 0, z: 0 },
    vel: { x: 0, y: 0, z: 0 },
    roll: 0,
    pitch: 0,
    yaw: 0,
    angVel: { x: 0, y: 0, z: 0 },
    pidInt: { x: 0, y: 0, z: 0 },
    prevRate: { x: 0, y: 0, z: 0 },
    rateFiltD: { x: 0, y: 0, z: 0 },
    altIntegral: 0,
    targetAlt: 2.8,
    motors: Array.from({ length: motorCount }, () => 0),
    propPhases: Array.from({ length: motorCount }, (_, i) => i * 0.9),
    trail: [],
    trailTimer: 0,
    camPos: { x: 0, y: 2.2, z: -5.4 },
    camTarget: { x: 0, y: 0.4, z: 1.4 },
    windPhase: 0,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readNum(obj: Record<string, unknown>, key: string, fallback: number): number {
  const v = obj[key];
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function loadSavedProjectsAsPresets(): DronePreset[] {
  if (typeof window === "undefined") return [];
  const found: DronePreset[] = [];
  const seen = new Set<string>();

  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const lower = key.toLowerCase();
      if (!lower.includes("project") && !lower.includes("aerolab") && !lower.includes("drone")) {
        continue;
      }
      const raw = window.localStorage.getItem(key);
      if (!raw || raw.length < 10) continue;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) continue;

      for (const item of parsed) {
        if (!isRecord(item)) continue;
        const name = typeof item.name === "string" ? item.name.trim() : "";
        const design = isRecord(item.design) ? item.design : null;
        if (!name || !design) continue;

        const id = typeof item.id === "string" ? `saved-${item.id}` : `saved-${found.length}`;
        if (seen.has(id)) continue;
        seen.add(id);

        const rawFrame = typeof design.frameType === "string" ? design.frameType : "quad-x";
        const frameType: FrameType =
          rawFrame === "hexa-x" || rawFrame === "hexa"
            ? "hexa-x"
            : rawFrame === "cinewhoop"
              ? "cinewhoop"
              : "quad-x";

        const prop = isRecord(design.propeller) ? design.propeller : {};
        const pidObj = isRecord(item.pid) ? item.pid : {};
        const rollObj = isRecord(pidObj.roll) ? pidObj.roll : {};
        const pitchObj = isRecord(pidObj.pitch) ? pidObj.pitch : {};
        const yawObj = isRecord(pidObj.yaw) ? pidObj.yaw : {};

        const propDia = clamp(readNum(prop, "diameterIn", 10), 3, 18);
        const propBlades: 2 | 3 = readNum(prop, "blades", 2) >= 3 ? 3 : 2;
        const accentColor =
          typeof design.accentColor === "string" && design.accentColor.startsWith("#")
            ? design.accentColor
            : "#38bdf8";

        found.push({
          id,
          name,
          sourceLabel: "Proyek",
          frameType,
          massKg: frameType === "hexa-x" ? 2.8 : frameType === "cinewhoop" ? 1.05 : 1.35,
          twr: frameType === "hexa-x" ? 2.2 : propDia <= 6 ? 3.8 : 2.4,
          armLengthM: frameType === "hexa-x" ? 0.42 : clamp(propDia * 0.032, 0.25, 0.44),
          propDiameterIn: propDia,
          propBlades,
          accentColor,
          inertiaFactor: frameType === "hexa-x" ? 1.45 : clamp(propDia / 9.5, 0.6, 1.5),
          pid: {
            roll: {
              kp: clamp(readNum(rollObj, "kp", 0.16), 0.01, 0.6),
              ki: clamp(readNum(rollObj, "ki", 0.11), 0, 0.6),
              kd: clamp(readNum(rollObj, "kd", 0.007), 0, 0.05),
            },
            pitch: {
              kp: clamp(readNum(pitchObj, "kp", 0.16), 0.01, 0.6),
              ki: clamp(readNum(pitchObj, "ki", 0.11), 0, 0.6),
              kd: clamp(readNum(pitchObj, "kd", 0.007), 0, 0.05),
            },
            yaw: {
              kp: clamp(readNum(yawObj, "kp", 0.22), 0.01, 0.6),
              ki: clamp(readNum(yawObj, "ki", 0.06), 0, 0.6),
              kd: clamp(readNum(yawObj, "kd", 0.003), 0, 0.05),
            },
          },
        });
      }
    }
  } catch {
    return [];
  }

  return found;
}

// ============================================================================
// Helper Rendering 3D (Canvas 2D dengan Near-Plane Clipping & Painter's Order)
// ============================================================================

function createCamera(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  camPos: Vec3,
  camTarget: Vec3,
  camUpHint: Vec3,
  fovDeg: number,
): CameraHelper {
  const fwd = normalize({
    x: camTarget.x - camPos.x,
    y: camTarget.y - camPos.y,
    z: camTarget.z - camPos.z,
  });
  const right = normalize(cross(camUpHint, fwd));
  const trueUp = cross(fwd, right);
  const focal = (height / 2) / Math.tan((fovDeg * DEG_TO_RAD) / 2);

  const toCam = (pt: Vec3): Vec3 => {
    const vx = pt.x - camPos.x;
    const vy = pt.y - camPos.y;
    const vz = pt.z - camPos.z;
    return {
      x: vx * right.x + vy * right.y + vz * right.z,
      y: vx * trueUp.x + vy * trueUp.y + vz * trueUp.z,
      z: vx * fwd.x + vy * fwd.y + vz * fwd.z,
    };
  };

  const project = (pt: Vec3): ProjectedPoint | null => {
    const c = toCam(pt);
    if (c.z <= NEAR_PLANE) return null;
    return {
      sx: width / 2 + (c.x / c.z) * focal,
      sy: height / 2 - (c.y / c.z) * focal,
      depth: c.z,
    };
  };

  const drawPoly = (verts: Vec3[], fill: string, stroke?: string, lineWidth = 1) => {
    const camVerts = verts.map(toCam);
    const clipped: Vec3[] = [];
    for (let i = 0; i < camVerts.length; i++) {
      const a = camVerts[i];
      const b = camVerts[(i + 1) % camVerts.length];
      if (!a || !b) continue;
      const aIn = a.z >= NEAR_PLANE;
      const bIn = b.z >= NEAR_PLANE;
      if (aIn && bIn) {
        clipped.push(b);
      } else if (aIn && !bIn) {
        const t = (NEAR_PLANE - a.z) / (b.z - a.z);
        clipped.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR_PLANE });
      } else if (!aIn && bIn) {
        const t = (NEAR_PLANE - a.z) / (b.z - a.z);
        clipped.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: NEAR_PLANE });
        clipped.push(b);
      }
    }
    if (clipped.length < 3) return;
    ctx.beginPath();
    for (let i = 0; i < clipped.length; i++) {
      const p = clipped[i];
      if (!p) continue;
      const sx = width / 2 + (p.x / p.z) * focal;
      const sy = height / 2 - (p.y / p.z) * focal;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  };

  const drawLine = (a: Vec3, b: Vec3, stroke: string, lineWidth = 1, dashed = false) => {
    let ca = toCam(a);
    let cb = toCam(b);
    if (ca.z < NEAR_PLANE && cb.z < NEAR_PLANE) return;
    if (ca.z < NEAR_PLANE) {
      const t = (NEAR_PLANE - ca.z) / (cb.z - ca.z);
      ca = { x: ca.x + (cb.x - ca.x) * t, y: ca.y + (cb.y - ca.y) * t, z: NEAR_PLANE };
    } else if (cb.z < NEAR_PLANE) {
      const t = (NEAR_PLANE - cb.z) / (ca.z - cb.z);
      cb = { x: cb.x + (ca.x - cb.x) * t, y: cb.y + (ca.y - cb.y) * t, z: NEAR_PLANE };
    }
    ctx.save();
    if (dashed) ctx.setLineDash([4, 4]);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    ctx.moveTo(width / 2 + (ca.x / ca.z) * focal, height / 2 - (ca.y / ca.z) * focal);
    ctx.lineTo(width / 2 + (cb.x / cb.z) * focal, height / 2 - (cb.y / cb.z) * focal);
    ctx.stroke();
    ctx.restore();
  };

  return { project, drawPoly, drawLine };
}

function drawBox3D(
  cam: CameraHelper,
  camPos: Vec3,
  cx: number,
  baseY: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  color: string,
  stroke?: string,
) {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const y0 = baseY;
  const y1 = baseY + h;
  const z0 = cz - d / 2;
  const z1 = cz + d / 2;

  if (camPos.z < z0) {
    cam.drawPoly(
      [{ x: x0, y: y0, z: z0 }, { x: x1, y: y0, z: z0 }, { x: x1, y: y1, z: z0 }, { x: x0, y: y1, z: z0 }],
      shadeHex(color, 0.96),
      stroke,
    );
  }
  if (camPos.z > z1) {
    cam.drawPoly(
      [{ x: x1, y: y0, z: z1 }, { x: x0, y: y0, z: z1 }, { x: x0, y: y1, z: z1 }, { x: x1, y: y1, z: z1 }],
      shadeHex(color, 0.78),
      stroke,
    );
  }
  if (camPos.x > x1) {
    cam.drawPoly(
      [{ x: x1, y: y0, z: z0 }, { x: x1, y: y0, z: z1 }, { x: x1, y: y1, z: z1 }, { x: x1, y: y1, z: z0 }],
      shadeHex(color, 1.04),
      stroke,
    );
  }
  if (camPos.x < x0) {
    cam.drawPoly(
      [{ x: x0, y: y0, z: z1 }, { x: x0, y: y0, z: z0 }, { x: x0, y: y1, z: z0 }, { x: x0, y: y1, z: z1 }],
      shadeHex(color, 0.72),
      stroke,
    );
  }
  if (camPos.y > y1) {
    cam.drawPoly(
      [{ x: x0, y: y1, z: z0 }, { x: x1, y: y1, z: z0 }, { x: x1, y: y1, z: z1 }, { x: x0, y: y1, z: z1 }],
      shadeHex(color, 1.12),
      stroke,
    );
  }
}

function drawWallRect(
  cam: CameraHelper,
  face: "front" | "back" | "left" | "right",
  cx: number,
  cz: number,
  w: number,
  d: number,
  uOffset: number,
  yBottom: number,
  spanW: number,
  spanH: number,
  fill: string,
) {
  const eps = 0.05;
  const hw = spanW / 2;
  if (face === "front") {
    const z = cz - d / 2 - eps;
    cam.drawPoly(
      [
        { x: cx + uOffset - hw, y: yBottom, z },
        { x: cx + uOffset + hw, y: yBottom, z },
        { x: cx + uOffset + hw, y: yBottom + spanH, z },
        { x: cx + uOffset - hw, y: yBottom + spanH, z },
      ],
      fill,
    );
  } else if (face === "back") {
    const z = cz + d / 2 + eps;
    cam.drawPoly(
      [
        { x: cx + uOffset + hw, y: yBottom, z },
        { x: cx + uOffset - hw, y: yBottom, z },
        { x: cx + uOffset - hw, y: yBottom + spanH, z },
        { x: cx + uOffset + hw, y: yBottom + spanH, z },
      ],
      fill,
    );
  } else if (face === "left") {
    const x = cx - w / 2 - eps;
    cam.drawPoly(
      [
        { x, y: yBottom, z: cz + uOffset + hw },
        { x, y: yBottom, z: cz + uOffset - hw },
        { x, y: yBottom + spanH, z: cz + uOffset - hw },
        { x, y: yBottom + spanH, z: cz + uOffset + hw },
      ],
      fill,
    );
  } else {
    const x = cx + w / 2 + eps;
    cam.drawPoly(
      [
        { x, y: yBottom, z: cz + uOffset - hw },
        { x, y: yBottom, z: cz + uOffset + hw },
        { x, y: yBottom + spanH, z: cz + uOffset + hw },
        { x, y: yBottom + spanH, z: cz + uOffset - hw },
      ],
      fill,
    );
  }
}

function drawPyramid3D(
  cam: CameraHelper,
  camPos: Vec3,
  cx: number,
  baseY: number,
  cz: number,
  hw: number,
  hd: number,
  h: number,
  color: string,
  snowRatio = 0,
) {
  const top: Vec3 = { x: cx, y: baseY + h, z: cz };
  const fl: Vec3 = { x: cx - hw, y: baseY, z: cz - hd };
  const fr: Vec3 = { x: cx + hw, y: baseY, z: cz - hd };
  const br: Vec3 = { x: cx + hw, y: baseY, z: cz + hd };
  const bl: Vec3 = { x: cx - hw, y: baseY, z: cz + hd };

  const faces = [
    { verts: [fl, fr, top], mid: { x: cx, y: baseY + h * 0.35, z: cz - hd * 0.6 }, shade: 0.98 },
    { verts: [fr, br, top], mid: { x: cx + hw * 0.6, y: baseY + h * 0.35, z: cz }, shade: 1.08 },
    { verts: [br, bl, top], mid: { x: cx, y: baseY + h * 0.35, z: cz + hd * 0.6 }, shade: 0.78 },
    { verts: [bl, fl, top], mid: { x: cx - hw * 0.6, y: baseY + h * 0.35, z: cz }, shade: 0.72 },
  ].sort((a, b) => {
    const da = (a.mid.x - camPos.x) ** 2 + (a.mid.y - camPos.y) ** 2 + (a.mid.z - camPos.z) ** 2;
    const db = (b.mid.x - camPos.x) ** 2 + (b.mid.y - camPos.y) ** 2 + (b.mid.z - camPos.z) ** 2;
    return db - da;
  });

  for (const face of faces) {
    cam.drawPoly(face.verts, shadeHex(color, face.shade));
  }

  if (snowRatio > 0) {
    const capY = baseY + h * (1 - snowRatio);
    const capH = h * snowRatio;
    const capW = hw * snowRatio * 1.02;
    const capD = hd * snowRatio * 1.02;
    drawPyramid3D(cam, camPos, cx, capY, cz, capW, capD, capH, "#e2edf7", 0);
  }
}

function drawBuilding3D(cam: CameraHelper, camPos: Vec3, b: WorldBuilding) {
  const dist = Math.hypot(b.cx - camPos.x, b.cz - camPos.z);
  const haze = clamp((dist - 55) / 110, 0, 0.32);
  const shadedBase = haze > 0.01 ? mixHex(b.color, "#cbd5e1", haze) : b.color;
  drawBox3D(
    cam,
    camPos,
    b.cx,
    0,
    b.cz,
    b.w,
    b.h,
    b.d,
    haze > 0.15 ? "#7a8da3" : b.color,
    "rgba(15, 23, 42, 0.24)",
  );
  drawBox3D(cam, camPos, b.cx, b.h, b.cz, b.w * 0.42, 1.3, b.d * 0.42, shadeHex(b.color, 0.85));

  if (dist > 105) return;

  const winColor = haze > 0.18 ? shadedBase : b.windowColor;
  const rows = clamp(Math.floor((b.h - 2.2) / 3.0), 2, 9);
  const drawFaceWindows = (face: "front" | "back" | "left" | "right", span: number) => {
    const cols = clamp(Math.floor((span - 1.2) / 2.2), 2, 4);
    const step = (span - 1.8) / cols;
    for (let r = 0; r < rows; r++) {
      const y = 2.0 + r * 3.0;
      if (y + 1.5 > b.h) break;
      for (let c = 0; c < cols; c++) {
        const u = -((cols - 1) * step) / 2 + c * step;
        drawWallRect(cam, face, b.cx, b.cz, b.w, b.d, u, y, 1.15, 1.45, haze > 0.18 ? b.windowColor : winColor);
      }
    }
  };

  if (camPos.z < b.cz - b.d / 2) drawFaceWindows("front", b.w);
  if (camPos.z > b.cz + b.d / 2) drawFaceWindows("back", b.w);
  if (camPos.x < b.cx - b.w / 2) drawFaceWindows("left", b.d);
  if (camPos.x > b.cx + b.w / 2) drawFaceWindows("right", b.d);
}

function drawHouse3D(cam: CameraHelper, camPos: Vec3, h: WorldHouse) {
  drawBox3D(cam, camPos, h.cx, 0, h.cz, h.w, h.wallH, h.d, h.wallColor, "rgba(15, 23, 42, 0.18)");

  const dist = Math.hypot(h.cx - camPos.x, h.cz - camPos.z);
  if (dist < 90) {
    const visibleFaces: { face: "front" | "back" | "left" | "right"; span: number }[] = [];
    if (camPos.z < h.cz - h.d / 2) visibleFaces.push({ face: "front", span: h.w });
    if (camPos.z > h.cz + h.d / 2) visibleFaces.push({ face: "back", span: h.w });
    if (camPos.x < h.cx - h.w / 2) visibleFaces.push({ face: "left", span: h.d });
    if (camPos.x > h.cx + h.w / 2) visibleFaces.push({ face: "right", span: h.d });

    for (const vf of visibleFaces) {
      if (vf.face === h.doorFace) {
        drawWallRect(cam, vf.face, h.cx, h.cz, h.w, h.d, 0, 0.02, 1.0, 1.9, "#5c3d2e");
        drawWallRect(cam, vf.face, h.cx, h.cz, h.w, h.d, -vf.span * 0.28, 1.2, 1.1, 1.0, "#93c5fd");
        drawWallRect(cam, vf.face, h.cx, h.cz, h.w, h.d, vf.span * 0.28, 1.2, 1.1, 1.0, "#93c5fd");
      } else {
        drawWallRect(cam, vf.face, h.cx, h.cz, h.w, h.d, -vf.span * 0.22, 1.25, 1.1, 1.0, "#93c5fd");
        drawWallRect(cam, vf.face, h.cx, h.cz, h.w, h.d, vf.span * 0.22, 1.25, 1.1, 1.0, "#93c5fd");
      }
    }
  }

  drawPyramid3D(
    cam,
    camPos,
    h.cx,
    h.wallH - 0.05,
    h.cz,
    h.w * 0.58,
    h.d * 0.58,
    h.roofH,
    h.roofColor,
    0,
  );
}

function drawTree3D(cam: CameraHelper, camPos: Vec3, t: WorldTree) {
  const s = t.scale;
  const trunkH = 1.6 * s;
  drawBox3D(cam, camPos, t.x, 0, t.z, 0.42 * s, trunkH, 0.42 * s, "#6b4423");

  if (t.kind === "pine") {
    drawPyramid3D(cam, camPos, t.x, trunkH * 0.72, t.z, 1.55 * s, 1.55 * s, 2.5 * s, "#1e6b3a", 0);
    drawPyramid3D(cam, camPos, t.x, trunkH * 1.48, t.z, 1.15 * s, 1.15 * s, 2.2 * s, "#28884b", 0);
  } else {
    drawBox3D(cam, camPos, t.x, trunkH * 0.85, t.z, 2.2 * s, 1.75 * s, 2.2 * s, "#2f8545");
    drawBox3D(cam, camPos, t.x, trunkH * 0.85 + 1.65 * s, t.z, 1.45 * s, 0.75 * s, 1.45 * s, "#3ca155");
  }
}

// ============================================================================
// Komponen Utama SimulationPage
// ============================================================================

export function SimulationPage() {
  const allPresets = useMemo<DronePreset[]>(() => {
    const saved = loadSavedProjectsAsPresets();
    return [...saved, ...BUILTIN_PRESETS];
  }, []);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => allPresets[0]?.id ?? "trainer-450");
  const activePreset = useMemo(
    () => allPresets.find((p) => p.id === selectedPresetId) ?? BUILTIN_PRESETS[0]!,
    [allPresets, selectedPresetId],
  );

  const motors = useMemo(() => buildMotors(activePreset), [activePreset]);

  const [flightMode, setFlightMode] = useState<FlightMode>("STABILIZE");
  const [cameraMode, setCameraMode] = useState<CameraMode>("chase");
  const [showTrail, setShowTrail] = useState<boolean>(true);
  const [windEnabled, setWindEnabled] = useState<boolean>(false);
  const [showPidPanel, setShowPidPanel] = useState<boolean>(false);
  const [syncRollPitch, setSyncRollPitch] = useState<boolean>(true);
  const [throttlePct, setThrottlePct] = useState<number>(0);
  const [pidGains, setPidGains] = useState<PidSet>(() => ({
    roll: { ...activePreset.pid.roll },
    pitch: { ...activePreset.pid.pitch },
    yaw: { ...activePreset.pid.yaw },
  }));

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>({
    armed: true,
    crashed: false,
    fps: 60,
    altitudeM: 0,
    speedMs: 0,
    rollDeg: 0,
    pitchDeg: 0,
    yawDeg: 0,
    targetAltM: 2.8,
    motors: Array.from({ length: motors.length }, () => 0),
    distFromPadM: 0,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<SimState>(createInitialSimState(motors.length));
  const keysRef = useRef<Set<string>>(new Set());
  const uiStickRef = useRef({ left: false, right: false, up: false, down: false });
  const throttleRef = useRef<number>(0);
  const orbitRef = useRef({ yaw: 0.45, pitch: 0.34, distance: 4.5, dragging: false, lastX: 0, lastY: 0 });

  const paramsRef = useRef({
    preset: activePreset,
    motors,
    flightMode,
    cameraMode,
    showTrail,
    windEnabled,
    pidGains,
  });

  useEffect(() => {
    paramsRef.current = {
      preset: activePreset,
      motors,
      flightMode,
      cameraMode,
      showTrail,
      windEnabled,
      pidGains,
    };
  }, [activePreset, motors, flightMode, cameraMode, showTrail, windEnabled, pidGains]);

  useEffect(() => {
    const s = simRef.current;
    if (s.motors.length !== motors.length) {
      s.motors = Array.from({ length: motors.length }, () => 0);
      s.propPhases = Array.from({ length: motors.length }, (_, i) => i * 0.9);
    }
  }, [motors.length]);

  const handleSelectPreset = (nextId: string) => {
    setSelectedPresetId(nextId);
    const next = allPresets.find((p) => p.id === nextId);
    if (next) {
      setPidGains({
        roll: { ...next.pid.roll },
        pitch: { ...next.pid.pitch },
        yaw: { ...next.pid.yaw },
      });
    }
  };

  const resetSimulation = useCallback(() => {
    const motorLen = paramsRef.current.motors.length;
    simRef.current = createInitialSimState(motorLen);
    throttleRef.current = 0;
    setThrottlePct(0);
    setFlightMode("STABILIZE");
    setTelemetry((prev) => ({
      ...prev,
      armed: true,
      crashed: false,
      altitudeM: 0,
      speedMs: 0,
      rollDeg: 0,
      pitchDeg: 0,
      yawDeg: 0,
      targetAltM: 2.8,
      motors: Array.from({ length: motorLen }, () => 0),
      distFromPadM: 0,
    }));
  }, []);

  const toggleArm = useCallback(() => {
    const s = simRef.current;
    if (s.crashed) {
      resetSimulation();
      return;
    }
    s.armed = !s.armed;
    if (!s.armed) {
      throttleRef.current = 0;
      setThrottlePct(0);
      s.motors = s.motors.map(() => 0);
      s.pidInt = { x: 0, y: 0, z: 0 };
      s.altIntegral = 0;
    }
  }, [resetSimulation]);

  const triggerHover28 = useCallback(() => {
    const s = simRef.current;
    if (s.crashed) {
      simRef.current = createInitialSimState(paramsRef.current.motors.length);
    }
    const active = simRef.current;
    active.armed = true;
    active.targetAlt = 2.8;
    const hoverPct = Math.round(clamp(100 / paramsRef.current.preset.twr, 22, 82));
    throttleRef.current = hoverPct / 100;
    setThrottlePct(hoverPct);
    setFlightMode("ALTHOLD");
  }, []);

  const triggerRollDisturbance = useCallback(() => {
    const s = simRef.current;
    if (s.crashed) {
      resetSimulation();
      return;
    }
    if (!s.armed || s.pos.y < 0.4) {
      s.armed = true;
      s.pos.y = Math.max(s.pos.y, 2.6);
      s.targetAlt = 2.8;
      const hoverPct = Math.round(clamp(100 / paramsRef.current.preset.twr, 22, 82));
      throttleRef.current = hoverPct / 100;
      setThrottlePct(hoverPct);
      setFlightMode("ALTHOLD");
    }
    s.roll = clamp(s.roll + 22 * DEG_TO_RAD, -1.05, 1.05);
    s.angVel.z += 0.85;
    s.vel.x += 0.65;
  }, [resetSimulation]);

  const updatePidAxis = (axis: keyof PidSet, param: keyof PidAxis, value: number) => {
    setPidGains((prev) => {
      const nextAxis = { ...prev[axis], [param]: value };
      if (syncRollPitch && (axis === "roll" || axis === "pitch")) {
        return {
          ...prev,
          roll: { ...nextAxis },
          pitch: { ...nextAxis },
        };
      }
      return { ...prev, [axis]: nextAxis };
    });
  };

  useEffect(() => {
    const isFormTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isFormTarget(e.target)) return;
      const code = e.code;

      if (
        code === "ArrowUp" ||
        code === "ArrowDown" ||
        code === "ArrowLeft" ||
        code === "ArrowRight" ||
        code === "Space"
      ) {
        e.preventDefault();
      }

      if (code === "Space" && !e.repeat) {
        triggerHover28();
        return;
      }
      if (code === "KeyC" && !e.repeat) {
        setCameraMode((prev) =>
          prev === "chase" ? "orbit" : prev === "orbit" ? "fpv" : prev === "fpv" ? "top" : "chase",
        );
        return;
      }
      if (code === "KeyR" && !e.repeat) {
        resetSimulation();
        return;
      }
      if (code === "Digit1" && !e.repeat) {
        setFlightMode("STABILIZE");
        return;
      }
      if (code === "Digit2" && !e.repeat) {
        simRef.current.targetAlt = Math.max(0.8, simRef.current.pos.y);
        setFlightMode("ALTHOLD");
        return;
      }
      if (code === "Digit3" && !e.repeat) {
        setFlightMode("ACRO");
        return;
      }

      keysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    const onBlur = () => {
      keysRef.current.clear();
      uiStickRef.current = { left: false, right: false, up: false, down: false };
      orbitRef.current.dragging = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [resetSimulation, triggerHover28]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const onPointerDown = (e: PointerEvent) => {
      if (paramsRef.current.cameraMode !== "orbit") return;
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.yaw += dx * 0.007;
      orbitRef.current.pitch = clamp(orbitRef.current.pitch + dy * 0.006, 0.08, 1.32);
    };

    const onPointerUp = () => {
      orbitRef.current.dragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      if (paramsRef.current.cameraMode !== "orbit") return;
      e.preventDefault();
      orbitRef.current.distance = clamp(orbitRef.current.distance + e.deltaY * 0.008, 1.6, 48);
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = container.clientWidth || 960;
    let height = container.clientHeight || 520;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(320, Math.round(rect.width));
      height = Math.max(260, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let fpsFrames = 0;
    let fpsTimer = 0;
    let currentFps = 60;
    let telemetryTimer = 0;

    const stepPhysics = (dt: number) => {
      const s = simRef.current;
      const cfg = paramsRef.current;
      const keys = keysRef.current;
      const ui = uiStickRef.current;

      s.simTimeS += dt;
      s.windPhase += dt;

      const rollInput =
        (keys.has("ArrowRight") || ui.right ? 1 : 0) -
        (keys.has("ArrowLeft") || ui.left ? 1 : 0);
      const pitchInput =
        (keys.has("ArrowDown") || ui.down ? 1 : 0) -
        (keys.has("ArrowUp") || ui.up ? 1 : 0);
      const yawInput = (keys.has("KeyD") ? 1 : 0) - (keys.has("KeyA") ? 1 : 0);
      const gasInput = (keys.has("KeyW") ? 1 : 0) - (keys.has("KeyS") ? 1 : 0);

      const hoverThrottle = clamp(1 / cfg.preset.twr, 0.2, 0.85);
      const groundUnder = getGroundHeightUnder(s.pos.x, s.pos.z, s.pos.y);
      const onGround = s.pos.y <= groundUnder + 0.015;

      if (s.armed && !s.crashed) {
        if (cfg.flightMode === "ALTHOLD") {
          if (gasInput !== 0) {
            s.targetAlt = clamp(s.targetAlt + gasInput * 2.4 * dt, groundUnder, 45);
          }
          const displayPct = Math.round(clamp(hoverThrottle * 100 + gasInput * 12, 0, 100));
          throttleRef.current = displayPct / 100;
        } else if (gasInput !== 0) {
          throttleRef.current = clamp(throttleRef.current + gasInput * 0.65 * dt, 0, 1);
        }
      }

      const throttle = s.armed && !s.crashed ? throttleRef.current : 0;

      let baseThrust = 0;
      let rollTorque = 0;
      let pitchTorque = 0;
      let yawTorque = 0;

      if (s.armed && !s.crashed) {
        const tiltCos = Math.max(0.45, Math.cos(s.roll) * Math.cos(s.pitch));

        if (cfg.flightMode === "ALTHOLD") {
          const altErr = s.targetAlt - s.pos.y;
          const desiredVy = clamp(altErr * 1.65, -3.5, 4.2) + gasInput * 0.9;
          const vyErr = desiredVy - s.vel.y;
          s.altIntegral = clamp(s.altIntegral + vyErr * dt, -0.35, 0.35);
          const altCmd = hoverThrottle + vyErr * 0.14 + s.altIntegral * 0.08;
          baseThrust = clamp(altCmd / tiltCos, 0, 1);
        } else {
          s.altIntegral = 0;
          baseThrust = throttle;
        }

        const maxTilt = 32 * DEG_TO_RAD;
        let targetRollRate: number;
        let targetPitchRate: number;
        const targetYawRate = yawInput * 2.2;

        if (cfg.flightMode === "ACRO") {
          targetRollRate = rollInput * 4.5;
          targetPitchRate = pitchInput * 4.5;
        } else {
          const targetRoll = rollInput * maxTilt;
          const targetPitch = pitchInput * maxTilt;
          targetRollRate = clamp((targetRoll - s.roll) * 4.8, -4.5, 4.5);
          targetPitchRate = clamp((targetPitch - s.pitch) * 4.8, -4.5, 4.5);
        }

        const activeAirborne = !onGround || baseThrust > hoverThrottle * 0.65;
        const invInertia = 1 / cfg.preset.inertiaFactor;
        const actGain = 26 * invInertia;
        const alphaD = clamp(dt / (dt + 0.02), 0, 1);

        const dPitchMeas = (s.angVel.x - s.prevRate.x) / dt;
        const dYawMeas = (s.angVel.y - s.prevRate.y) / dt;
        const dRollMeas = (s.angVel.z - s.prevRate.z) / dt;
        s.prevRate = { x: s.angVel.x, y: s.angVel.y, z: s.angVel.z };

        s.rateFiltD.x += (dPitchMeas - s.rateFiltD.x) * alphaD;
        s.rateFiltD.y += (dYawMeas - s.rateFiltD.y) * alphaD;
        s.rateFiltD.z += (dRollMeas - s.rateFiltD.z) * alphaD;

        const errP = targetPitchRate - s.angVel.x;
        const errY = targetYawRate - s.angVel.y;
        const errR = targetRollRate - s.angVel.z;

        if (activeAirborne) {
          s.pidInt.x = clamp(s.pidInt.x + errP * dt, -0.8, 0.8);
          s.pidInt.y = clamp(s.pidInt.y + errY * dt, -0.8, 0.8);
          s.pidInt.z = clamp(s.pidInt.z + errR * dt, -0.8, 0.8);
        } else {
          s.pidInt = { x: 0, y: 0, z: 0 };
        }

        const pOut =
          cfg.pidGains.pitch.kp * errP +
          cfg.pidGains.pitch.ki * s.pidInt.x -
          cfg.pidGains.pitch.kd * s.rateFiltD.x;
        const yOut =
          cfg.pidGains.yaw.kp * errY +
          cfg.pidGains.yaw.ki * s.pidInt.y -
          cfg.pidGains.yaw.kd * s.rateFiltD.y;
        const rOut =
          cfg.pidGains.roll.kp * errR +
          cfg.pidGains.roll.ki * s.pidInt.z -
          cfg.pidGains.roll.kd * s.rateFiltD.z;

        pitchTorque = clamp(pOut, -1, 1) * actGain;
        yawTorque = clamp(yOut, -1, 1) * actGain * 0.65;
        rollTorque = clamp(rOut, -1, 1) * actGain;

        const normScale = Math.max(0.28, cfg.preset.armLengthM * 1.15);
        for (let i = 0; i < cfg.motors.length; i++) {
          const m = cfg.motors[i];
          if (!m) continue;
          const rMix = -(m.x / normScale) * rOut * 0.45;
          const pMix = (m.z / normScale) * pOut * 0.45;
          const yMix = (m.dir === -1 ? 1 : -1) * yOut * 0.3;
          const targetPower = clamp(baseThrust + rMix + pMix + yMix, s.armed ? 0.06 : 0, 1);
          const prevM = s.motors[i] ?? 0;
          s.motors[i] = prevM + (targetPower - prevM) * clamp(dt / 0.032, 0, 1);
        }
      } else {
        for (let i = 0; i < s.motors.length; i++) {
          const prevM = s.motors[i] ?? 0;
          s.motors[i] = prevM * (1 - clamp(dt / 0.09, 0, 1));
        }
      }

      for (let i = 0; i < s.propPhases.length; i++) {
        const m = cfg.motors[i];
        const power = s.motors[i] ?? 0;
        const spinDir = m ? m.dir : 1;
        s.propPhases[i] = (s.propPhases[i] ?? 0) + spinDir * (power * 52 + (s.armed ? 4 : 0)) * dt;
      }

      const windAx = cfg.windEnabled && !onGround
        ? (Math.sin(s.windPhase * 0.9) * 1.4 + Math.cos(s.windPhase * 2.1) * 0.6) / cfg.preset.massKg
        : 0;
      const windAz = cfg.windEnabled && !onGround
        ? (Math.cos(s.windPhase * 0.7) * 1.1 + Math.sin(s.windPhase * 1.7) * 0.5) / cfg.preset.massKg
        : 0;
      const windRollTorque = cfg.windEnabled && !onGround
        ? Math.sin(s.windPhase * 1.3) * 0.85
        : 0;

      if (!onGround || baseThrust > hoverThrottle * 0.45) {
        s.angVel.x += (pitchTorque - s.angVel.x * 2.1) * dt;
        s.angVel.y += (yawTorque - s.angVel.y * 2.6) * dt;
        s.angVel.z += (rollTorque + windRollTorque - s.angVel.z * 2.1) * dt;

        s.pitch = clamp(s.pitch + s.angVel.x * dt, -1.45, 1.45);
        s.yaw += s.angVel.y * dt;
        s.roll = clamp(s.roll + s.angVel.z * dt, -1.45, 1.45);
      } else {
        s.angVel.x *= 0.82;
        s.angVel.y *= 0.82;
        s.angVel.z *= 0.82;
        s.pitch *= 0.86;
        s.roll *= 0.86;
      }

      const thrustMag = baseThrust * cfg.preset.twr * GRAVITY;
      const thrustDir = localToWorld(0, 1, 0, s.roll, s.pitch, s.yaw);
      const dragLin = 0.48;
      const dragQuad = 0.08;
      const speed = Math.hypot(s.vel.x, s.vel.y, s.vel.z);

      const ax = thrustDir.x * thrustMag + windAx - s.vel.x * (dragLin + dragQuad * speed);
      const ay = thrustDir.y * thrustMag - GRAVITY - s.vel.y * (0.35 + dragQuad * speed);
      const az = thrustDir.z * thrustMag + windAz - s.vel.z * (dragLin + dragQuad * speed);

      s.vel.x += ax * dt;
      s.vel.y += ay * dt;
      s.vel.z += az * dt;

      s.pos.x = clamp(s.pos.x + s.vel.x * dt, -WORLD_BOUND, WORLD_BOUND);
      s.pos.y += s.vel.y * dt;
      s.pos.z = clamp(s.pos.z + s.vel.z * dt, -WORLD_BOUND, WORLD_BOUND);

      for (const box of WORLD_COLLIDERS) {
        const halfW = box.w / 2 + 0.45;
        const halfD = box.d / 2 + 0.45;
        if (s.pos.y < box.h + 0.02) {
          const dx = s.pos.x - box.cx;
          const dz = s.pos.z - box.cz;
          if (Math.abs(dx) < halfW && Math.abs(dz) < halfD) {
            const penX = halfW - Math.abs(dx);
            const penZ = halfD - Math.abs(dz);
            const penY = box.h - s.pos.y;
            if (penY < penX && penY < penZ && s.vel.y <= 0.6) {
              if (s.vel.y < -7.5) {
                s.crashed = true;
                s.armed = false;
              }
              s.pos.y = box.h;
              s.vel.y = 0;
              s.vel.x *= 0.85;
              s.vel.z *= 0.85;
            } else if (penX < penZ) {
              s.pos.x = box.cx + (dx >= 0 ? halfW : -halfW);
              s.vel.x *= -0.25;
            } else {
              s.pos.z = box.cz + (dz >= 0 ? halfD : -halfD);
              s.vel.z *= -0.25;
            }
          }
        }
      }

      if (s.pos.y <= 0) {
        if (s.vel.y < -7.5 || Math.abs(s.roll) > 1.2 || Math.abs(s.pitch) > 1.2) {
          s.crashed = true;
          s.armed = false;
        }
        s.pos.y = 0;
        if (s.vel.y < 0) s.vel.y = 0;
        s.vel.x *= 0.86;
        s.vel.z *= 0.86;
      }

      if (s.pos.y > 55) {
        s.pos.y = 55;
        if (s.vel.y > 0) s.vel.y = 0;
      }

      s.trailTimer += dt;
      if (s.trailTimer >= 0.08 && s.pos.y > 0.15) {
        s.trailTimer = 0;
        const last = s.trail[s.trail.length - 1];
        if (!last || Math.hypot(s.pos.x - last.x, s.pos.y - last.y, s.pos.z - last.z) > 0.18) {
          s.trail.push({ x: s.pos.x, y: s.pos.y, z: s.pos.z });
          if (s.trail.length > MAX_TRAIL_POINTS) s.trail.shift();
        }
      }
    };

    const renderScene = () => {
      const s = simRef.current;
      const cfg = paramsRef.current;

      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, "#1e6bb8");
      skyGrad.addColorStop(0.45, "#60a5fa");
      skyGrad.addColorStop(0.75, "#dbeafe");
      skyGrad.addColorStop(1, "#e8f3ff");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      let targetCamPos: Vec3 = { x: 0, y: 3, z: -6 };
      let targetLookAt: Vec3 = { x: s.pos.x, y: s.pos.y + 0.35, z: s.pos.z };
      let camUpHint: Vec3 = { x: 0, y: 1, z: 0 };
      let fov = 56;

      if (cfg.cameraMode === "chase") {
        const backDist = 4.6;
        const sinY = Math.sin(s.yaw);
        const cosY = Math.cos(s.yaw);
        targetCamPos = {
          x: s.pos.x - sinY * backDist,
          y: Math.max(1.3, s.pos.y + 1.85),
          z: s.pos.z - cosY * backDist,
        };
        targetLookAt = {
          x: s.pos.x + sinY * 1.4,
          y: s.pos.y + 0.25,
          z: s.pos.z + cosY * 1.4,
        };
      } else if (cfg.cameraMode === "orbit") {
        const orb = orbitRef.current;
        const horiz = Math.cos(orb.pitch) * orb.distance;
        targetCamPos = {
          x: s.pos.x + Math.sin(orb.yaw) * horiz,
          y: Math.max(0.45, s.pos.y + Math.sin(orb.pitch) * orb.distance + 0.25),
          z: s.pos.z - Math.cos(orb.yaw) * horiz,
        };
      } else if (cfg.cameraMode === "top") {
        targetCamPos = { x: s.pos.x, y: Math.max(14, s.pos.y + 12), z: s.pos.z - 0.9 };
        targetLookAt = { x: s.pos.x, y: s.pos.y, z: s.pos.z };
        fov = 52;
      } else {
        const fwdVec = localToWorld(0, 0, 1, s.roll, s.pitch, s.yaw);
        const upVec = localToWorld(0, 1, 0, s.roll, s.pitch, s.yaw);
        const noseOffset = localToWorld(0, 0.08, 0.35, s.roll, s.pitch, s.yaw);
        targetCamPos = {
          x: s.pos.x + noseOffset.x,
          y: Math.max(0.18, s.pos.y + noseOffset.y),
          z: s.pos.z + noseOffset.z,
        };
        targetLookAt = {
          x: targetCamPos.x + fwdVec.x * 10,
          y: targetCamPos.y + fwdVec.y * 10,
          z: targetCamPos.z + fwdVec.z * 10,
        };
        camUpHint = upVec;
        fov = 68;
      }

      const smoothFactor = cfg.cameraMode === "fpv" || cfg.cameraMode === "orbit" ? 1 : 0.14;
      s.camPos.x += (targetCamPos.x - s.camPos.x) * smoothFactor;
      s.camPos.y += (targetCamPos.y - s.camPos.y) * smoothFactor;
      s.camPos.z += (targetCamPos.z - s.camPos.z) * smoothFactor;
      s.camTarget.x += (targetLookAt.x - s.camTarget.x) * smoothFactor;
      s.camTarget.y += (targetLookAt.y - s.camTarget.y) * smoothFactor;
      s.camTarget.z += (targetLookAt.z - s.camTarget.z) * smoothFactor;

      const cam = createCamera(ctx, width, height, s.camPos, s.camTarget, camUpHint, fov);

      const sunPt = cam.project({
        x: s.camPos.x + 110,
        y: s.camPos.y + 82,
        z: s.camPos.z + 145,
      });
      if (sunPt) {
        const sunGrad = ctx.createRadialGradient(sunPt.sx, sunPt.sy, 4, sunPt.sx, sunPt.sy, 44);
        sunGrad.addColorStop(0, "rgba(255, 251, 235, 0.98)");
        sunGrad.addColorStop(0.35, "rgba(254, 240, 138, 0.55)");
        sunGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
        ctx.fillStyle = sunGrad;
        ctx.beginPath();
        ctx.arc(sunPt.sx, sunPt.sy, 44, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const c of WORLD_CLOUDS) {
        const cx = ((c.x + s.simTimeS * c.speed + 160) % 320) - 160;
        cam.drawPoly(
          [
            { x: cx - c.w / 2, y: c.y, z: c.z - c.d / 2 },
            { x: cx + c.w / 2, y: c.y, z: c.z - c.d / 2 },
            { x: cx + c.w / 2, y: c.y, z: c.z + c.d / 2 },
            { x: cx - c.w / 2, y: c.y, z: c.z + c.d / 2 },
          ],
          "rgba(255, 255, 255, 0.72)",
        );
        cam.drawPoly(
          [
            { x: cx - c.w * 0.3, y: c.y + 2.4, z: c.z - c.d * 0.35 },
            { x: cx + c.w * 0.3, y: c.y + 2.4, z: c.z - c.d * 0.35 },
            { x: cx + c.w * 0.3, y: c.y + 2.4, z: c.z + c.d * 0.35 },
            { x: cx - c.w * 0.3, y: c.y + 2.4, z: c.z + c.d * 0.35 },
          ],
          "rgba(255, 255, 255, 0.85)",
        );
      }

      cam.drawPoly(
        [
          { x: -280, y: 0, z: -280 },
          { x: 280, y: 0, z: -280 },
          { x: 280, y: 0, z: 280 },
          { x: -280, y: 0, z: 280 },
        ],
        "#4b873d",
      );

      cam.drawPoly(
        [
          { x: -15.4, y: 0.005, z: -17.4 },
          { x: 15.4, y: 0.005, z: -17.4 },
          { x: 15.4, y: 0.005, z: 11.4 },
          { x: -15.4, y: 0.005, z: 11.4 },
        ],
        "#579947",
      );

      cam.drawPoly(
        [
          { x: 4.75, y: 0.01, z: 0.75 },
          { x: 10.25, y: 0.01, z: 0.75 },
          { x: 10.25, y: 0.01, z: 8.25 },
          { x: 4.75, y: 0.01, z: 8.25 },
        ],
        "#3d7d38",
        "#f8fafc",
        1.4,
      );
      cam.drawLine({ x: 4.75, y: 0.013, z: 4.5 }, { x: 10.25, y: 0.013, z: 4.5 }, "#f8fafc", 1.2);
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2;
        const a1 = ((i + 1) / 16) * Math.PI * 2;
        cam.drawLine(
          { x: 7.5 + Math.cos(a0) * 0.9, y: 0.013, z: 4.5 + Math.sin(a0) * 0.9 },
          { x: 7.5 + Math.cos(a1) * 0.9, y: 0.013, z: 4.5 + Math.sin(a1) * 0.9 },
          "#f8fafc",
          1.1,
        );
      }

      for (const r of WORLD_ROADS) {
        const hw = r.width / 2;
        const sw = hw + 0.75;
        if (r.axis === "ew") {
          cam.drawPoly(
            [
              { x: -r.halfLen, y: 0.012, z: r.pos - sw },
              { x: r.halfLen, y: 0.012, z: r.pos - sw },
              { x: r.halfLen, y: 0.012, z: r.pos + sw },
              { x: -r.halfLen, y: 0.012, z: r.pos + sw },
            ],
            "#9ca3af",
          );
          cam.drawPoly(
            [
              { x: -r.halfLen, y: 0.018, z: r.pos - hw },
              { x: r.halfLen, y: 0.018, z: r.pos - hw },
              { x: r.halfLen, y: 0.018, z: r.pos + hw },
              { x: -r.halfLen, y: 0.018, z: r.pos + hw },
            ],
            "#3f4752",
          );
          for (let x = -72; x < 72; x += 6) {
            if (Math.abs(x + 1.5 - 18) < 3.4 || Math.abs(x + 1.5 + 18) < 3.4) continue;
            cam.drawLine({ x, y: 0.024, z: r.pos }, { x: x + 2.8, y: 0.024, z: r.pos }, "#f8fafc", 1.4);
          }
        } else {
          cam.drawPoly(
            [
              { x: r.pos - sw, y: 0.012, z: -r.halfLen },
              { x: r.pos + sw, y: 0.012, z: -r.halfLen },
              { x: r.pos + sw, y: 0.012, z: r.halfLen },
              { x: r.pos - sw, y: 0.012, z: r.halfLen },
            ],
            "#9ca3af",
          );
          cam.drawPoly(
            [
              { x: r.pos - hw, y: 0.018, z: -r.halfLen },
              { x: r.pos + hw, y: 0.018, z: -r.halfLen },
              { x: r.pos + hw, y: 0.018, z: r.halfLen },
              { x: r.pos - hw, y: 0.018, z: r.halfLen },
            ],
            "#3f4752",
          );
          for (let z = -72; z < 72; z += 6) {
            if (Math.abs(z + 1.5 - 14) < 3.4 || Math.abs(z + 1.5 + 20) < 3.4) continue;
            cam.drawLine({ x: r.pos, y: 0.024, z }, { x: r.pos, y: 0.024, z: z + 2.8 }, "#f8fafc", 1.4);
          }
        }
      }

      const padPts: Vec3[] = [];
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        padPts.push({ x: Math.cos(a) * 1.9, y: 0.028, z: Math.sin(a) * 1.9 });
      }
      cam.drawPoly(padPts, "#475569", "#f59e0b", 2.4);
      cam.drawLine({ x: -0.5, y: 0.034, z: -0.62 }, { x: -0.5, y: 0.034, z: 0.62 }, "#f8fafc", 2.4);
      cam.drawLine({ x: 0.5, y: 0.034, z: -0.62 }, { x: 0.5, y: 0.034, z: 0.62 }, "#f8fafc", 2.4);
      cam.drawLine({ x: -0.5, y: 0.034, z: 0 }, { x: 0.5, y: 0.034, z: 0 }, "#f8fafc", 2.4);

      const markers: { pos: Vec3; text: string; color: string }[] = [
        { pos: { x: 0, y: 0.08, z: 3.1 }, text: "N", color: "#fef08a" },
        { pos: { x: 3.1, y: 0.08, z: 0 }, text: "E", color: "#f8fafc" },
        { pos: { x: 0, y: 0.08, z: -3.1 }, text: "S", color: "#f8fafc" },
        { pos: { x: -3.1, y: 0.08, z: 0 }, text: "W", color: "#f8fafc" },
      ];
      ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "center";
      for (const mk of markers) {
        const p = cam.project(mk.pos);
        if (p) {
          ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
          ctx.fillText(mk.text, p.sx + 1, p.sy + 1);
          ctx.fillStyle = mk.color;
          ctx.fillText(mk.text, p.sx, p.sy);
        }
      }

      const sortedMountains = [...WORLD_MOUNTAINS].sort((a, b) => {
        const da = (a.x - s.camPos.x) ** 2 + (a.z - s.camPos.z) ** 2;
        const db = (b.x - s.camPos.x) ** 2 + (b.z - s.camPos.z) ** 2;
        return db - da;
      });
      for (const mt of sortedMountains) {
        drawPyramid3D(cam, s.camPos, mt.x, 0, mt.z, mt.hw, mt.hd, mt.h, mt.color, mt.snowRatio);
      }

      const surfaceY = getGroundHeightUnder(s.pos.x, s.pos.z, s.pos.y);
      const heightAboveSurface = Math.max(0, s.pos.y - surfaceY);
      const shadowPt = cam.project({ x: s.pos.x, y: surfaceY + 0.036, z: s.pos.z });
      if (shadowPt) {
        const sRadius =
          clamp(42 / Math.max(1.8, shadowPt.depth), 5, 28) *
          clamp(1 - heightAboveSurface * 0.035, 0.35, 1);
        ctx.save();
        ctx.fillStyle = `rgba(15, 23, 42, ${clamp(0.45 - heightAboveSurface * 0.02, 0.14, 0.45)})`;
        ctx.beginPath();
        ctx.ellipse(shadowPt.sx, shadowPt.sy, sRadius, sRadius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (cfg.cameraMode !== "fpv" && heightAboveSurface > 0.25) {
        cam.drawLine(
          { x: s.pos.x, y: surfaceY + 0.036, z: s.pos.z },
          { x: s.pos.x, y: s.pos.y, z: s.pos.z },
          "rgba(248, 250, 252, 0.6)",
          1.2,
          true,
        );
      }

      if (cfg.showTrail && s.trail.length > 1) {
        for (let i = 1; i < s.trail.length; i++) {
          const prev = s.trail[i - 1];
          const curr = s.trail[i];
          if (!prev || !curr) continue;
          const ratio = i / s.trail.length;
          cam.drawLine(
            prev,
            curr,
            `rgba(14, 165, 233, ${(0.25 + ratio * 0.65).toFixed(2)})`,
            1.2 + ratio * 1.5,
          );
        }
      }

      const drawDroneModel = () => {
        const droneCenterPt = cam.project({ x: s.pos.x, y: s.pos.y, z: s.pos.z });
        if (!droneCenterPt) return;

        const toWorld = (lx: number, ly: number, lz: number): Vec3 => {
          const r = localToWorld(lx, ly, lz, s.roll, s.pitch, s.yaw);
          return { x: s.pos.x + r.x, y: s.pos.y + r.y, z: s.pos.z + r.z };
        };

        const drawLocalBox = (
          cx: number,
          cy: number,
          cz: number,
          bw: number,
          bh: number,
          bd: number,
          color: string,
          stroke?: string,
        ) => {
          const hw = bw / 2;
          const hh = bh / 2;
          const hd = bd / 2;
          const pts: Vec3[] = [
            toWorld(cx - hw, cy - hh, cz - hd),
            toWorld(cx + hw, cy - hh, cz - hd),
            toWorld(cx + hw, cy + hh, cz - hd),
            toWorld(cx - hw, cy + hh, cz - hd),
            toWorld(cx - hw, cy - hh, cz + hd),
            toWorld(cx + hw, cy - hh, cz + hd),
            toWorld(cx + hw, cy + hh, cz + hd),
            toWorld(cx - hw, cy + hh, cz + hd),
          ];

          const faces = [
            { idx: [0, 1, 2, 3], shade: 0.86 },
            { idx: [5, 4, 7, 6], shade: 0.98 },
            { idx: [4, 0, 3, 7], shade: 0.78 },
            { idx: [1, 5, 6, 2], shade: 1.04 },
            { idx: [3, 2, 6, 7], shade: 1.15 },
            { idx: [4, 5, 1, 0], shade: 0.65 },
          ]
            .map((f) => {
              const verts = f.idx.map((i) => pts[i]!);
              const mx = (verts[0]!.x + verts[1]!.x + verts[2]!.x + verts[3]!.x) / 4;
              const my = (verts[0]!.y + verts[1]!.y + verts[2]!.y + verts[3]!.y) / 4;
              const mz = (verts[0]!.z + verts[1]!.z + verts[2]!.z + verts[3]!.z) / 4;
              const distSq =
                (mx - s.camPos.x) ** 2 + (my - s.camPos.y) ** 2 + (mz - s.camPos.z) ** 2;
              return { verts, shade: f.shade, distSq };
            })
            .sort((a, b) => b.distSq - a.distSq);

          for (const f of faces) {
            cam.drawPoly(f.verts, shadeHex(color, f.shade), stroke, 0.8);
          }
        };

        const drawLocalCylinder = (
          cx: number,
          cyBase: number,
          cz: number,
          radius: number,
          heightCyl: number,
          color: string,
          topColor?: string,
          segments = 12,
          phaseOffset = 0,
          stripeColor?: string,
        ) => {
          const bottomRing: Vec3[] = [];
          const topRing: Vec3[] = [];
          for (let i = 0; i < segments; i++) {
            const ang = phaseOffset + (i / segments) * Math.PI * 2;
            const ox = Math.cos(ang) * radius;
            const oz = Math.sin(ang) * radius;
            bottomRing.push(toWorld(cx + ox, cyBase, cz + oz));
            topRing.push(toWorld(cx + ox, cyBase + heightCyl, cz + oz));
          }

          const sides = Array.from({ length: segments }, (_, i) => {
            const next = (i + 1) % segments;
            const b0 = bottomRing[i]!;
            const b1 = bottomRing[next]!;
            const t1 = topRing[next]!;
            const t0 = topRing[i]!;
            const mx = (b0.x + b1.x + t1.x + t0.x) / 4;
            const my = (b0.y + b1.y + t1.y + t0.y) / 4;
            const mz = (b0.z + b1.z + t1.z + t0.z) / 4;
            const distSq = (mx - s.camPos.x) ** 2 + (my - s.camPos.y) ** 2 + (mz - s.camPos.z) ** 2;
            const shade = 0.7 + 0.38 * Math.max(0, Math.cos((i / segments) * Math.PI * 2 - 0.6));
            const isStripe = stripeColor !== undefined && i % 3 === 0;
            return {
              verts: [b0, b1, t1, t0],
              distSq,
              fill: isStripe ? stripeColor : shadeHex(color, shade),
            };
          }).sort((a, b) => b.distSq - a.distSq);

          for (const side of sides) {
            cam.drawPoly(side.verts, side.fill);
          }

          cam.drawPoly(topRing, topColor ?? shadeHex(color, 1.15), "rgba(15, 23, 42, 0.3)", 0.7);
        };

        const propRadius = clamp(cfg.preset.propDiameterIn / 26, 0.16, 0.44);
        const bodyScale = clamp(cfg.preset.armLengthM / 0.34, 0.75, 1.3);
        const deckY = 0.06 * bodyScale;
        const topY = 0.115 * bodyScale;

        // 1. Landing Skid / Kaki Pendaratan
        const skidX = 0.15 * bodyScale;
        const skidZ = 0.19 * bodyScale;
        const footY = -0.095 * bodyScale;
        for (const side of [-1, 1] as const) {
          const sx = side * skidX;
          cam.drawLine(toWorld(sx, footY, -skidZ), toWorld(sx, footY, skidZ), "#1e293b", 4);
          cam.drawLine(
            toWorld(sx, footY, -skidZ - 0.02),
            toWorld(sx, footY, -skidZ + 0.02),
            cfg.preset.accentColor,
            4.5,
          );
          cam.drawLine(
            toWorld(sx, footY, skidZ - 0.02),
            toWorld(sx, footY, skidZ + 0.02),
            cfg.preset.accentColor,
            4.5,
          );
          cam.drawLine(
            toWorld(sx * 0.65, deckY, -0.08 * bodyScale),
            toWorld(sx, footY, -0.1 * bodyScale),
            "#334155",
            3,
          );
          cam.drawLine(
            toWorld(sx * 0.65, deckY, 0.08 * bodyScale),
            toWorld(sx, footY, 0.1 * bodyScale),
            "#334155",
            3,
          );
        }

        // 2. Bottom Plate
        drawLocalBox(
          0,
          deckY - 0.01,
          0,
          0.16 * bodyScale,
          0.018 * bodyScale,
          0.26 * bodyScale,
          "#1e293b",
          "rgba(148, 163, 184, 0.35)",
        );

        // 3. Lengan Karbon + Strip LED + Motor Brushless Silinder + Baling-baling Airfoil 3D
        const armEntries = cfg.motors
          .map((m, idx) => {
            const worldMotor = toWorld(m.x, deckY + 0.02, m.z);
            const pMotor = cam.project(worldMotor);
            return { m, idx, worldMotor, depth: pMotor?.depth ?? 999 };
          })
          .sort((a, b) => b.depth - a.depth);

        for (const entry of armEntries) {
          const { m, idx } = entry;
          const armDirLen = Math.hypot(m.x, m.z) || 1;
          const ux = m.x / armDirLen;
          const uz = m.z / armDirLen;
          const start = toWorld(ux * 0.07 * bodyScale, deckY + 0.005, uz * 0.07 * bodyScale);
          const end = toWorld(m.x, deckY + 0.01, m.z);

          cam.drawLine(start, end, "#0f172a", 6.5);
          cam.drawLine(start, end, "#334155", 3.6);

          const ledStart = toWorld(m.x * 0.48, deckY + 0.014, m.z * 0.48);
          const ledEnd = toWorld(m.x * 0.82, deckY + 0.014, m.z * 0.82);
          cam.drawLine(ledStart, ledEnd, m.isFront ? "#34d399" : "#fb7185", 2.2);

          if (cfg.preset.frameType === "cinewhoop") {
            const pMotor = cam.project(toWorld(m.x, deckY + 0.035, m.z));
            if (pMotor) {
              const guardR = clamp((propRadius / pMotor.depth) * height * 0.96, 8, 92);
              ctx.save();
              ctx.strokeStyle = cfg.preset.accentColor;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(pMotor.sx, pMotor.sy, guardR, guardR * 0.44, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          const motorPower = s.motors[idx] ?? 0;
          const phase = s.propPhases[idx] ?? 0;
          const mRadius = 0.03 * bodyScale;

          // Base mounting motor (stator seat)
          drawLocalCylinder(
            m.x,
            deckY + 0.012,
            m.z,
            mRadius * 0.96,
            0.012 * bodyScale,
            "#111827",
            "#1f2937",
            10,
          );

          // Gulungan tembaga stator
          drawLocalCylinder(
            m.x,
            deckY + 0.024 * bodyScale,
            m.z,
            mRadius * 0.78,
            0.012 * bodyScale,
            "#b45309",
            "#92400e",
            10,
          );

          // Bell motor brushless (outer rotor) yang ikut berputar
          drawLocalCylinder(
            m.x,
            deckY + 0.028 * bodyScale,
            m.z,
            mRadius * 1.02,
            0.026 * bodyScale,
            m.isFront ? "#0f766e" : "#334155",
            m.isFront ? "#10b981" : "#64748b",
            12,
            phase,
            m.isFront ? "#34d399" : "#f59e0b",
          );

          // Baling-baling airfoil 3D + motion blur berlapis
          const hubY = deckY + 0.058 * bodyScale;
          const hubPos = toWorld(m.x, hubY, m.z);
          const pHub = cam.project(hubPos);

          if (pHub) {
            const screenR = clamp((propRadius / pHub.depth) * height * 0.9, 6, 90);
            const isSpinningFast = motorPower > 0.25;
            const bladeCount = cfg.preset.propBlades === 3 ? 3 : 2;

            if (motorPower > 0.06) {
              ctx.save();
              const tiltRatio = clamp(0.38 + Math.abs(Math.sin(s.camPos.y * 0.04)) * 0.14, 0.34, 0.68);
              const outerAlpha = clamp(0.12 + motorPower * 0.24, 0.12, 0.36);

              ctx.fillStyle = `rgba(226, 232, 240, ${outerAlpha * 0.65})`;
              ctx.beginPath();
              ctx.ellipse(pHub.sx, pHub.sy, screenR, screenR * tiltRatio, 0, 0, Math.PI * 2);
              ctx.fill();

              ctx.strokeStyle = m.isFront
                ? `rgba(52, 211, 153, ${clamp(0.28 + motorPower * 0.42, 0.28, 0.72)})`
                : `rgba(251, 191, 36, ${clamp(0.28 + motorPower * 0.42, 0.28, 0.72)})`;
              ctx.lineWidth = clamp(screenR * 0.08, 1.4, 3.2);
              ctx.beginPath();
              ctx.ellipse(pHub.sx, pHub.sy, screenR * 0.94, screenR * 0.94 * tiltRatio, 0, 0, Math.PI * 2);
              ctx.stroke();

              ctx.strokeStyle = `rgba(148, 163, 184, ${outerAlpha * 0.9})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.ellipse(pHub.sx, pHub.sy, screenR * 0.56, screenR * 0.56 * tiltRatio, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            const bladeOpacity = isSpinningFast ? 0.42 : 0.94;
            const bladeFill = `rgba(15, 23, 42, ${bladeOpacity})`;
            const tipFill = m.isFront
              ? `rgba(52, 211, 153, ${isSpinningFast ? 0.48 : 0.95})`
              : `rgba(245, 158, 11, ${isSpinningFast ? 0.48 : 0.95})`;

            for (let b = 0; b < bladeCount; b++) {
              const ang = phase + (b * Math.PI * 2) / bladeCount;
              const cosA = Math.cos(ang);
              const sinA = Math.sin(ang);
              const perpX = -sinA * 0.028 * bodyScale;
              const perpZ = cosA * 0.028 * bodyScale;
              const dirSign = m.dir;

              const root1 = toWorld(m.x + cosA * 0.018 + perpX * 0.35, hubY, m.z + sinA * 0.018 + perpZ * 0.35);
              const root2 = toWorld(m.x + cosA * 0.018 - perpX * 0.35, hubY, m.z + sinA * 0.018 - perpZ * 0.35);
              const midLead = toWorld(
                m.x + cosA * propRadius * 0.55 + perpX * 1.15,
                hubY + 0.006 * dirSign,
                m.z + sinA * propRadius * 0.55 + perpZ * 1.15,
              );
              const midTrail = toWorld(
                m.x + cosA * propRadius * 0.55 - perpX * 0.65,
                hubY - 0.003 * dirSign,
                m.z + sinA * propRadius * 0.55 - perpZ * 0.65,
              );
              const tipStartLead = toWorld(
                m.x + cosA * propRadius * 0.84 + perpX * 0.72,
                hubY + 0.004 * dirSign,
                m.z + sinA * propRadius * 0.84 + perpZ * 0.72,
              );
              const tipStartTrail = toWorld(
                m.x + cosA * propRadius * 0.84 - perpX * 0.48,
                hubY - 0.002 * dirSign,
                m.z + sinA * propRadius * 0.84 - perpZ * 0.48,
              );
              const tipEnd = toWorld(
                m.x + cosA * propRadius + perpX * 0.12,
                hubY + 0.001,
                m.z + sinA * propRadius + perpZ * 0.12,
              );

              cam.drawPoly([root1, midLead, tipStartLead, tipStartTrail, midTrail, root2], bladeFill);
              cam.drawPoly([tipStartLead, tipEnd, tipStartTrail], tipFill);
            }

            // Hub propeler & lock nut / spinner perak
            drawLocalCylinder(
              m.x,
              hubY - 0.004 * bodyScale,
              m.z,
              0.014 * bodyScale,
              0.012 * bodyScale,
              "#334155",
              "#e2e8f0",
              8,
            );
            drawLocalCylinder(
              m.x,
              hubY + 0.008 * bodyScale,
              m.z,
              0.008 * bodyScale,
              0.01 * bodyScale,
              "#94a3b8",
              "#f8fafc",
              8,
            );
          }
        }

        // 4. Standoff Aluminium
        const sx = 0.062 * bodyScale;
        const sz = 0.095 * bodyScale;
        for (const px of [-sx, sx]) {
          for (const pz of [-sz, sz]) {
            cam.drawLine(toWorld(px, deckY, pz), toWorld(px, topY, pz), "#94a3b8", 1.8);
          }
        }

        // 5. Top Plate & Baterai LiPo + Strap
        drawLocalBox(
          0,
          topY,
          0,
          0.145 * bodyScale,
          0.014 * bodyScale,
          0.22 * bodyScale,
          "#0f172a",
          cfg.preset.accentColor,
        );
        drawLocalBox(
          0,
          topY + 0.036 * bodyScale,
          -0.015 * bodyScale,
          0.088 * bodyScale,
          0.056 * bodyScale,
          0.145 * bodyScale,
          s.crashed ? "#ef4444" : cfg.preset.accentColor,
          "rgba(15, 23, 42, 0.35)",
        );
        drawLocalBox(
          0,
          topY + 0.037 * bodyScale,
          -0.015 * bodyScale,
          0.094 * bodyScale,
          0.06 * bodyScale,
          0.026 * bodyScale,
          "#1e293b",
        );

        // 6. Modul GPS Puck
        const gpsBase = toWorld(0, topY + 0.01, -0.09 * bodyScale);
        const gpsTop = toWorld(0, topY + 0.125 * bodyScale, -0.09 * bodyScale);
        cam.drawLine(gpsBase, gpsTop, "#cbd5e1", 1.6);
        drawLocalBox(
          0,
          topY + 0.13 * bodyScale,
          -0.09 * bodyScale,
          0.062 * bodyScale,
          0.016 * bodyScale,
          0.062 * bodyScale,
          "#1e293b",
          "#64748b",
        );

        // 7. Kamera Gimbal / FPV di moncong depan
        drawLocalBox(
          0,
          deckY + 0.028 * bodyScale,
          0.145 * bodyScale,
          0.068 * bodyScale,
          0.05 * bodyScale,
          0.048 * bodyScale,
          "#334155",
          "#0f172a",
        );
        const lensPt = cam.project(toWorld(0, deckY + 0.028 * bodyScale, 0.174 * bodyScale));
        if (lensPt) {
          const lensR = clamp((0.024 / lensPt.depth) * height, 2, 7);
          ctx.save();
          ctx.fillStyle = "#0284c7";
          ctx.strokeStyle = "#e2e8f0";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(lensPt.sx, lensPt.sy, lensR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      };

      type RenderEntry =
        | { kind: "building"; distSq: number; data: WorldBuilding }
        | { kind: "house"; distSq: number; data: WorldHouse }
        | { kind: "tree"; distSq: number; data: WorldTree }
        | { kind: "drone"; distSq: number };

      const queue: RenderEntry[] = [];
      for (const b of WORLD_BUILDINGS) {
        queue.push({
          kind: "building",
          distSq: (b.cx - s.camPos.x) ** 2 + (b.h * 0.5 - s.camPos.y) ** 2 + (b.cz - s.camPos.z) ** 2,
          data: b,
        });
      }
      for (const h of WORLD_HOUSES) {
        queue.push({
          kind: "house",
          distSq: (h.cx - s.camPos.x) ** 2 + (h.wallH * 0.5 - s.camPos.y) ** 2 + (h.cz - s.camPos.z) ** 2,
          data: h,
        });
      }
      for (const t of WORLD_TREES) {
        queue.push({
          kind: "tree",
          distSq: (t.x - s.camPos.x) ** 2 + (1.5 - s.camPos.y) ** 2 + (t.z - s.camPos.z) ** 2,
          data: t,
        });
      }
      if (cfg.cameraMode !== "fpv") {
        queue.push({
          kind: "drone",
          distSq: (s.pos.x - s.camPos.x) ** 2 + (s.pos.y - s.camPos.y) ** 2 + (s.pos.z - s.camPos.z) ** 2,
        });
      }

      queue.sort((a, b) => b.distSq - a.distSq);

      for (const item of queue) {
        if (item.kind === "building") drawBuilding3D(cam, s.camPos, item.data);
        else if (item.kind === "house") drawHouse3D(cam, s.camPos, item.data);
        else if (item.kind === "tree") drawTree3D(cam, s.camPos, item.data);
        else drawDroneModel();
      }

      if (cfg.cameraMode === "fpv") {
        ctx.save();
        ctx.translate(width / 2, height / 2);
        ctx.rotate(-s.roll);
        const pitchOffset = s.pitch * RAD_TO_DEG * 3.2;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
        ctx.beginPath();
        ctx.moveTo(-110, pitchOffset);
        ctx.lineTo(-26, pitchOffset);
        ctx.moveTo(26, pitchOffset);
        ctx.lineTo(110, pitchOffset);
        ctx.stroke();

        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "#f8fafc";
        ctx.beginPath();
        ctx.moveTo(-110, pitchOffset);
        ctx.lineTo(-26, pitchOffset);
        ctx.moveTo(26, pitchOffset);
        ctx.lineTo(110, pitchOffset);
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = "#10b981";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(width / 2 - 14, height / 2);
        ctx.lineTo(width / 2 - 4, height / 2);
        ctx.moveTo(width / 2 + 4, height / 2);
        ctx.lineTo(width / 2 + 14, height / 2);
        ctx.arc(width / 2, height / 2, 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      accumulator += rawDt;

      while (accumulator >= FIXED_DT) {
        stepPhysics(FIXED_DT);
        accumulator -= FIXED_DT;
      }

      renderScene();

      fpsFrames += 1;
      fpsTimer += rawDt;
      if (fpsTimer >= 0.4) {
        currentFps = Math.round(fpsFrames / fpsTimer);
        fpsFrames = 0;
        fpsTimer = 0;
      }

      telemetryTimer += rawDt;
      if (telemetryTimer >= 0.065) {
        telemetryTimer = 0;
        const s = simRef.current;
        const normYaw = (((s.yaw * RAD_TO_DEG) % 360) + 360) % 360;
        setThrottlePct(Math.round(throttleRef.current * 100));
        setTelemetry({
          armed: s.armed,
          crashed: s.crashed,
          fps: currentFps,
          altitudeM: s.pos.y,
          speedMs: Math.hypot(s.vel.x, s.vel.y, s.vel.z),
          rollDeg: s.roll * RAD_TO_DEG,
          pitchDeg: s.pitch * RAD_TO_DEG,
          yawDeg: normYaw,
          targetAltM: s.targetAlt,
          motors: s.motors.slice(),
          distFromPadM: Math.hypot(s.pos.x, s.pos.z),
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleThrottleSlider = (value: number) => {
    const pct = clamp(value, 0, 100);
    throttleRef.current = pct / 100;
    setThrottlePct(pct);
    if (flightMode === "ALTHOLD") {
      simRef.current.targetAlt = (pct / 100) * 18;
    }
  };

  const setStick = (dir: "left" | "right" | "up" | "down", pressed: boolean) => {
    uiStickRef.current[dir] = pressed;
  };

  const cameraButtons: { mode: CameraMode; label: string }[] = [
    { mode: "chase", label: "Chase" },
    { mode: "orbit", label: "Orbit" },
    { mode: "fpv", label: "FPV" },
    { mode: "top", label: "Atas" },
  ];

  const flightModes: FlightMode[] = ["STABILIZE", "ALTHOLD", "ACRO"];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-4 text-slate-100 sm:px-6">
      {/* Bar Atas */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/90 px-3 py-2.5 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Pilih wahana"
            value={activePreset.id}
            onChange={(e) => handleSelectPreset(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-100 outline-none focus:border-sky-500"
          >
            {allPresets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sourceLabel})
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/90 p-0.5">
            {flightModes.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (mode === "ALTHOLD") {
                    simRef.current.targetAlt = Math.max(0.8, simRef.current.pos.y);
                  }
                  setFlightMode(mode);
                }}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold tracking-wide transition ${
                  flightMode === mode
                    ? "bg-sky-500 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowTrail((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showTrail
                ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            Jejak: {showTrail ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={() => setWindEnabled((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              windEnabled
                ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            Angin: {windEnabled ? "On" : "Off"}
          </button>

          <button
            type="button"
            onClick={() => setShowPidPanel((v) => !v)}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showPidPanel
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
            }`}
          >
            Tuning PID Langsung
          </button>

          <button
            type="button"
            onClick={resetSimulation}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
          >
            Reset (R)
          </button>
        </div>
      </div>

      {/* Viewport Utama + Panel PID Opsional */}
      <div className="flex flex-col gap-3 lg:flex-row">
        <div
          ref={containerRef}
          className={`relative h-[440px] w-full flex-1 overflow-hidden rounded-2xl border border-slate-700/80 bg-sky-900 shadow-2xl sm:h-[520px] ${
            cameraMode === "orbit" ? "cursor-grab active:cursor-grabbing" : ""
          }`}
        >
          <canvas ref={canvasRef} className="block h-full w-full" />

          <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md border px-2.5 py-1 text-[11px] font-bold tracking-wider backdrop-blur ${
                telemetry.crashed
                  ? "border-rose-400/60 bg-rose-950/80 text-rose-200"
                  : telemetry.armed
                    ? "border-emerald-400/60 bg-emerald-950/75 text-emerald-200"
                    : "border-slate-500/60 bg-slate-950/75 text-slate-200"
              }`}
            >
              {telemetry.crashed ? "CRASHED" : telemetry.armed ? "ARMED" : "DISARMED"}
            </span>
            <span className="rounded-md border border-slate-500/50 bg-slate-950/70 px-2.5 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur">
              {flightMode}
            </span>
            <span className="rounded-md border border-slate-500/50 bg-slate-950/70 px-2.5 py-1 font-mono text-[11px] text-slate-200 backdrop-blur">
              {telemetry.fps} FPS
            </span>
          </div>

          <div className="absolute right-3 top-3 flex items-center gap-0.5 rounded-xl border border-slate-600/60 bg-slate-950/75 p-1 backdrop-blur">
            {cameraButtons.map((btn) => (
              <button
                key={btn.mode}
                type="button"
                onClick={() => setCameraMode(btn.mode)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  cameraMode === btn.mode
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-200 hover:bg-slate-800/80"
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>

          {telemetry.crashed && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 backdrop-blur-[2px]">
              <div className="flex flex-col items-center gap-2 rounded-2xl border border-rose-500/60 bg-slate-950/90 px-6 py-4 text-center shadow-xl">
                <p className="text-sm font-bold text-rose-300">Benturan Keras Terdeteksi</p>
                <p className="text-xs text-slate-300">Tekan tombol di bawah atau huruf R untuk kembali ke helipad.</p>
                <button
                  type="button"
                  onClick={resetSimulation}
                  className="mt-1 rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  Reset ke Helipad
                </button>
              </div>
            </div>
          )}

          <div className="pointer-events-none absolute bottom-3 left-3 max-w-[65%] rounded-lg border border-slate-500/50 bg-slate-950/75 px-3 py-1.5 font-mono text-[11px] text-slate-100 backdrop-blur">
            W/S: Gas · A/D: Yaw · Panah: Pitch/Roll · Space: Hover 2.8m · C: Kamera
          </div>

          <div className="pointer-events-none absolute bottom-3 right-3 hidden items-center gap-3 rounded-lg border border-slate-500/50 bg-slate-950/75 px-3 py-1.5 font-mono text-[11px] text-slate-100 backdrop-blur sm:flex">
            <span>ALT {telemetry.altitudeM.toFixed(1)}m</span>
            <span>SPD {telemetry.speedMs.toFixed(1)}m/s</span>
            <span>R {telemetry.rollDeg.toFixed(0)}°</span>
            <span>P {telemetry.pitchDeg.toFixed(0)}°</span>
            <span>Y {telemetry.yawDeg.toFixed(0)}°</span>
          </div>
        </div>

        {showPidPanel && (
          <aside className="flex w-full flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-900/95 p-4 lg:w-72">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Tuning PID Langsung</h2>
              <button
                type="button"
                onClick={() =>
                  setPidGains({
                    roll: { ...activePreset.pid.roll },
                    pitch: { ...activePreset.pid.pitch },
                    yaw: { ...activePreset.pid.yaw },
                  })
                }
                className="text-[11px] font-medium text-sky-400 hover:text-sky-300"
              >
                Default
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={syncRollPitch}
                onChange={(e) => setSyncRollPitch(e.target.checked)}
                className="h-3.5 w-3.5 accent-sky-500"
              />
              Sinkronkan Roll &amp; Pitch
            </label>

            {(["roll", "pitch", "yaw"] as const).map((axis) => (
              <div key={axis} className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">{axis}</p>
                {(
                  [
                    { key: "kp", label: "Kp", min: 0.01, max: 0.5, step: 0.005 },
                    { key: "ki", label: "Ki", min: 0, max: 0.4, step: 0.005 },
                    { key: "kd", label: "Kd", min: 0, max: 0.03, step: 0.001 },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="flex items-center gap-2">
                    <span className="w-6 font-mono text-[11px] text-slate-400">{item.label}</span>
                    <input
                      type="range"
                      min={item.min}
                      max={item.max}
                      step={item.step}
                      value={pidGains[axis][item.key]}
                      onChange={(e) => updatePidAxis(axis, item.key, parseFloat(e.target.value))}
                      className="h-1.5 flex-1 cursor-pointer accent-sky-500"
                    />
                    <span className="w-11 text-right font-mono text-[11px] text-slate-200">
                      {pidGains[axis][item.key].toFixed(3)}
                    </span>
                  </div>
                ))}
              </div>
            ))}

            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-300">Output Motor</span>
                <span className="font-mono text-slate-400">
                  Jarak {telemetry.distFromPadM.toFixed(1)}m
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {telemetry.motors.map((mVal, idx) => (
                  <div key={idx} className="flex flex-col gap-0.5">
                    <div className="flex justify-between font-mono text-[10px] text-slate-400">
                      <span>M{idx + 1}</span>
                      <span>{Math.round(mVal * 100)}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-all duration-75"
                        style={{ width: `${Math.round(clamp(mVal * 100, 0, 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Bar Kontrol Bawah */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 px-4 py-3 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleArm}
            className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
              telemetry.crashed
                ? "border-sky-500/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30"
                : telemetry.armed
                  ? "border-rose-500/60 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30"
                  : "border-emerald-500/60 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30"
            }`}
          >
            {telemetry.crashed ? "Pulihkan & Arm" : telemetry.armed ? "Disarm Motor" : "Arm Motor"}
          </button>

          <button
            type="button"
            onClick={triggerRollDisturbance}
            className="rounded-xl border border-amber-500/60 bg-amber-500/15 px-4 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
          >
            Uji Gangguan Roll (+22°)
          </button>
        </div>

        <div className="flex min-w-[210px] flex-1 items-center gap-3 sm:max-w-xs">
          <span className="text-xs font-medium text-slate-300">
            {flightMode === "ALTHOLD" ? "Target" : "Gas"}
          </span>
          <input
            aria-label="Slider Gas"
            type="range"
            min={0}
            max={100}
            step={1}
            value={throttlePct}
            onChange={(e) => handleThrottleSlider(parseInt(e.target.value, 10))}
            className="h-1.5 flex-1 cursor-pointer accent-sky-500"
          />
          <span className="w-14 text-right font-mono text-xs text-slate-200">
            {flightMode === "ALTHOLD" ? `${telemetry.targetAltM.toFixed(1)}m` : `${throttlePct}%`}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {(
            [
              { dir: "left", symbol: "←", label: "Bank Kiri" },
              { dir: "up", symbol: "↑", label: "Maju" },
              { dir: "down", symbol: "↓", label: "Mundur" },
              { dir: "right", symbol: "→", label: "Bank Kanan" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.dir}
              type="button"
              aria-label={btn.label}
              onPointerDown={() => setStick(btn.dir, true)}
              onPointerUp={() => setStick(btn.dir, false)}
              onPointerLeave={() => setStick(btn.dir, false)}
              onPointerCancel={() => setStick(btn.dir, false)}
              className="flex h-9 w-9 select-none items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-sm text-slate-200 transition hover:bg-slate-800 active:border-sky-400 active:bg-sky-500/20"
            >
              {btn.symbol}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default SimulationPage;