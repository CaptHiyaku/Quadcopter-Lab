import type {
  AutoTuneResult,
  CreateProjectInput,
  DroneDesign,
  DronePidConfig,
  DroneProject,
  FrameMaterial,
  FrameType,
  PidGains,
  UpdateProjectInput,
} from "../types";

const PROJECTS_KEY = "aerolab_projects_v1";
const SEEDED_OWNERS_KEY = "aerolab_seeded_owners_v1";
const EXPORT_SCHEMA = "aerolab-project-v1";

const VALID_FRAME_TYPES: readonly FrameType[] = [
  "x",
  "true-x",
  "deadcat",
  "h-frame",
  "cinewhoop",
];

const VALID_FRAME_MATERIALS: readonly FrameMaterial[] = [
  "carbon-fiber",
  "aluminum",
  "fiberglass",
  "3d-printed-pla",
  "nylon-composite",
];

interface StarterPreset {
  key: "trainer-450" | "freestyle-5" | "heavy-hexa-680" | "research-plus-380";
  name: string;
  description: string;
  notes: string;
  design: DroneDesign;
  pid: DronePidConfig;
}

interface ExportEnvelope {
  schema: typeof EXPORT_SCHEMA;
  exportedAt: string;
  project: {
    name: string;
    description: string;
    design: DroneDesign;
    pid: DronePidConfig;
    autoTuneHistory: AutoTuneResult[];
    notes: string;
  };
}

export const DEFAULT_DESIGN: DroneDesign = {
  frameType: "x",
  frameMaterial: "fiberglass",
  wheelbaseMm: 450,
  frameWeightG: 280,
  motorKv: 1000,
  motorWeightG: 55,
  motorCount: 4,
  propeller: {
    diameterIn: 10,
    pitchIn: 4.5,
    blades: 2,
    weightG: 14,
    label: "1045",
  },
  escRatingA: 30,
  batteryCells: 3,
  batteryCapacityMah: 3300,
  batteryWeightG: 265,
  fcWeightG: 38,
  payloadWeightG: 0,
  accentColor: "#0ea5e9",
};

export const DEFAULT_PID_CONFIG: DronePidConfig = {
  roll: { kp: 0.135, ki: 0.09, kd: 0.0036 },
  pitch: { kp: 0.135, ki: 0.09, kd: 0.0036 },
  yaw: { kp: 0.18, ki: 0.02, kd: 0.0 },
  altHold: { kp: 1.0, ki: 0.12, kd: 0.08 },
  maxAngleDeg: 35,
  maxYawRateDps: 150,
  iLimit: 0.35,
};

export const STARTER_PROJECT_PRESETS: readonly StarterPreset[] = [
  {
    key: "trainer-450",
    name: "AeroLab Trainer 450",
    description:
      "Quadcopter latih X-frame 450mm dengan karakter stabil untuk uji hover, alt-hold, dan kalibrasi dasar.",
    notes:
      "Konfigurasi ideal untuk latihan pertama dengan baterai 3S 3300mAh dan baling-baling 1045.",
    design: { ...DEFAULT_DESIGN, propeller: { ...DEFAULT_DESIGN.propeller } },
    pid: {
      roll: { kp: 0.135, ki: 0.09, kd: 0.0036 },
      pitch: { kp: 0.135, ki: 0.09, kd: 0.0036 },
      yaw: { kp: 0.18, ki: 0.02, kd: 0.0 },
      altHold: { kp: 1.0, ki: 0.12, kd: 0.08 },
      maxAngleDeg: 35,
      maxYawRateDps: 150,
      iLimit: 0.35,
    },
  },
  {
    key: "freestyle-5",
    name: "Valkyrie Freestyle 5\"",
    description:
      "Quadcopter 5 inci True-X carbon fiber berdaya dorong tinggi untuk manuver cepat dan tuning responsif.",
    notes:
      "Preset agresif dengan payload action cam 110g. Disarankan aktifkan mode STAB atau uji di ruang terbuka.",
    design: {
      frameType: "true-x",
      frameMaterial: "carbon-fiber",
      wheelbaseMm: 225,
      frameWeightG: 115,
      motorKv: 2400,
      motorWeightG: 32,
      motorCount: 4,
      propeller: {
        diameterIn: 5,
        pitchIn: 4.3,
        blades: 3,
        weightG: 4.2,
        label: "5043 Tri-Blade",
      },
      escRatingA: 45,
      batteryCells: 4,
      batteryCapacityMah: 1500,
      batteryWeightG: 175,
      fcWeightG: 22,
      payloadWeightG: 110,
      accentColor: "#f97316",
    },
    pid: {
      roll: { kp: 0.185, ki: 0.11, kd: 0.0052 },
      pitch: { kp: 0.19, ki: 0.115, kd: 0.0054 },
      yaw: { kp: 0.22, ki: 0.035, kd: 0.001 },
      altHold: { kp: 1.15, ki: 0.14, kd: 0.09 },
      maxAngleDeg: 45,
      maxYawRateDps: 260,
      iLimit: 0.4,
    },
  },
  {
    key: "heavy-hexa-680",
    name: "Atlas Heavy Hexa 680",
    description:
      "Platform heavy-lift 6 motor 680mm (baterai 6S) untuk pengujian beban payload dan efisiensi angkat.",
    notes:
      "Menggunakan motorCount: 6. Disimpan dengan frameType 'x' sesuai tipe FrameType saat ini.",
    design: {
      frameType: "x",
      frameMaterial: "carbon-fiber",
      wheelbaseMm: 680,
      frameWeightG: 620,
      motorKv: 400,
      motorWeightG: 110,
      motorCount: 6,
      propeller: {
        diameterIn: 13,
        pitchIn: 5.5,
        blades: 2,
        weightG: 26,
        label: "1355 Carbon",
      },
      escRatingA: 40,
      batteryCells: 6,
      batteryCapacityMah: 10000,
      batteryWeightG: 1150,
      fcWeightG: 52,
      payloadWeightG: 800,
      accentColor: "#10b981",
    },
    pid: {
      roll: { kp: 0.115, ki: 0.075, kd: 0.0028 },
      pitch: { kp: 0.115, ki: 0.075, kd: 0.0028 },
      yaw: { kp: 0.15, ki: 0.018, kd: 0.0 },
      altHold: { kp: 0.9, ki: 0.1, kd: 0.11 },
      maxAngleDeg: 25,
      maxYawRateDps: 100,
      iLimit: 0.3,
    },
  },
  {
    key: "research-plus-380",
    name: "Kestrel Research 380 (+)",
    description:
      "Rig riset ringkas 380mm berangka aluminium untuk eksperimen identifikasi sistem dan komparasi AutoTune.",
    notes:
      "Preset konsep '+' 380mm (disimpan dengan frameType 'x' mengikuti union FrameType di src/types/project.ts).",
    design: {
      frameType: "x",
      frameMaterial: "aluminum",
      wheelbaseMm: 380,
      frameWeightG: 210,
      motorKv: 1100,
      motorWeightG: 48,
      motorCount: 4,
      propeller: {
        diameterIn: 8,
        pitchIn: 4.5,
        blades: 2,
        weightG: 9,
        label: "8045",
      },
      escRatingA: 30,
      batteryCells: 3,
      batteryCapacityMah: 2600,
      batteryWeightG: 210,
      fcWeightG: 42,
      payloadWeightG: 120,
      accentColor: "#8b5cf6",
    },
    pid: {
      roll: { kp: 0.145, ki: 0.095, kd: 0.004 },
      pitch: { kp: 0.145, ki: 0.095, kd: 0.004 },
      yaw: { kp: 0.19, ki: 0.025, kd: 0.0005 },
      altHold: { kp: 1.05, ki: 0.13, kd: 0.085 },
      maxAngleDeg: 30,
      maxYawRateDps: 165,
      iLimit: 0.35,
    },
  },
];

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error("Gagal menyimpan proyek ke localStorage. Periksa ruang penyimpanan browser.");
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function cloneGains(gains: PidGains): PidGains {
  return { kp: gains.kp, ki: gains.ki, kd: gains.kd };
}

function cloneDesign(design: DroneDesign): DroneDesign {
  return {
    ...design,
    propeller: { ...design.propeller },
  };
}

function clonePid(pid: DronePidConfig): DronePidConfig {
  return {
    roll: cloneGains(pid.roll),
    pitch: cloneGains(pid.pitch),
    yaw: cloneGains(pid.yaw),
    altHold: cloneGains(pid.altHold),
    maxAngleDeg: pid.maxAngleDeg,
    maxYawRateDps: pid.maxYawRateDps,
    iLimit: pid.iLimit,
  };
}

function mergeDesign(base: DroneDesign, patch?: Partial<DroneDesign>): DroneDesign {
  if (!patch) return cloneDesign(base);
  return {
    ...base,
    ...patch,
    propeller: {
      ...base.propeller,
      ...(patch.propeller ?? {}),
    },
  };
}

function mergePid(base: DronePidConfig, patch?: Partial<DronePidConfig>): DronePidConfig {
  if (!patch) return clonePid(base);
  return {
    roll: patch.roll ? cloneGains(patch.roll) : cloneGains(base.roll),
    pitch: patch.pitch ? cloneGains(patch.pitch) : cloneGains(base.pitch),
    yaw: patch.yaw ? cloneGains(patch.yaw) : cloneGains(base.yaw),
    altHold: patch.altHold ? cloneGains(patch.altHold) : cloneGains(base.altHold),
    maxAngleDeg: patch.maxAngleDeg ?? base.maxAngleDeg,
    maxYawRateDps: patch.maxYawRateDps ?? base.maxYawRateDps,
    iLimit: patch.iLimit ?? base.iLimit,
  };
}

function readAllProjects(): DroneProject[] {
  const data = readJson<unknown>(PROJECTS_KEY, []);
  return Array.isArray(data) ? (data as DroneProject[]) : [];
}

function writeAllProjects(projects: DroneProject[]): void {
  writeJson(PROJECTS_KEY, projects);
}

function readSeededOwners(): string[] {
  const data = readJson<unknown>(SEEDED_OWNERS_KEY, []);
  return Array.isArray(data) ? (data as string[]) : [];
}

function writeSeededOwners(owners: string[]): void {
  writeJson(SEEDED_OWNERS_KEY, owners);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidPidGains(value: unknown): value is PidGains {
  return (
    isRecord(value) &&
    isFiniteNumber(value.kp) &&
    isFiniteNumber(value.ki) &&
    isFiniteNumber(value.kd)
  );
}

function isValidDesign(value: unknown): value is DroneDesign {
  if (!isRecord(value) || !isRecord(value.propeller)) return false;
  const blades = value.propeller.blades;
  return (
    VALID_FRAME_TYPES.includes(value.frameType as FrameType) &&
    VALID_FRAME_MATERIALS.includes(value.frameMaterial as FrameMaterial) &&
    isFiniteNumber(value.wheelbaseMm) &&
    isFiniteNumber(value.frameWeightG) &&
    isFiniteNumber(value.motorKv) &&
    isFiniteNumber(value.motorWeightG) &&
    isFiniteNumber(value.motorCount) &&
    isFiniteNumber(value.propeller.diameterIn) &&
    isFiniteNumber(value.propeller.pitchIn) &&
    (blades === 2 || blades === 3 || blades === 4) &&
    isFiniteNumber(value.escRatingA) &&
    isFiniteNumber(value.batteryCells) &&
    isFiniteNumber(value.batteryCapacityMah) &&
    isFiniteNumber(value.batteryWeightG) &&
    isFiniteNumber(value.fcWeightG) &&
    isFiniteNumber(value.payloadWeightG) &&
    typeof value.accentColor === "string"
  );
}

function isValidPid(value: unknown): value is DronePidConfig {
  return (
    isRecord(value) &&
    isValidPidGains(value.roll) &&
    isValidPidGains(value.pitch) &&
    isValidPidGains(value.yaw) &&
    isValidPidGains(value.altHold) &&
    isFiniteNumber(value.maxAngleDeg) &&
    isFiniteNumber(value.maxYawRateDps) &&
    isFiniteNumber(value.iLimit)
  );
}

function normalizeAutoTuneHistory(value: unknown): AutoTuneResult[] {
  return Array.isArray(value) ? (value as AutoTuneResult[]) : [];
}

export function listProjectsByOwner(ownerId: string): DroneProject[] {
  return readAllProjects()
    .filter((p) => p.ownerId === ownerId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function getProjectById(
  projectId: string,
  ownerId?: string,
): DroneProject | null {
  const found = readAllProjects().find((p) => p.id === projectId);
  if (!found) return null;
  if (ownerId && found.ownerId !== ownerId) return null;
  return found;
}

export function createProject(
  ownerId: string,
  input: CreateProjectInput,
): DroneProject {
  const name = input.name.trim();
  if (!name) {
    throw new Error("Nama proyek wajib diisi.");
  }

  const now = new Date().toISOString();
  const project: DroneProject = {
    id: generateId("prj"),
    ownerId,
    name,
    description: input.description?.trim() ?? "",
    design: mergeDesign(DEFAULT_DESIGN, input.design),
    pid: mergePid(DEFAULT_PID_CONFIG, input.pid),
    autoTuneHistory: [],
    notes: input.notes?.trim() ?? "",
    createdAt: now,
    updatedAt: now,
  };

  const all = readAllProjects();
  writeAllProjects([project, ...all]);
  return project;
}

export function updateProject(
  ownerId: string,
  projectId: string,
  input: UpdateProjectInput,
): DroneProject {
  const all = readAllProjects();
  const idx = all.findIndex((p) => p.id === projectId && p.ownerId === ownerId);

  if (idx === -1) {
    throw new Error("Proyek tidak ditemukan atau kamu tidak memiliki akses.");
  }

  const current = all[idx];
  const nextName = input.name !== undefined ? input.name.trim() : current.name;
  if (!nextName) {
    throw new Error("Nama proyek tidak boleh kosong.");
  }

  const updated: DroneProject = {
    ...current,
    name: nextName,
    description:
      input.description !== undefined
        ? input.description.trim()
        : current.description,
    design: input.design ? cloneDesign(input.design) : current.design,
    pid: input.pid ? clonePid(input.pid) : current.pid,
    autoTuneHistory: input.autoTuneHistory ?? current.autoTuneHistory,
    notes: input.notes !== undefined ? input.notes : current.notes,
    updatedAt: new Date().toISOString(),
  };

  all[idx] = updated;
  writeAllProjects(all);
  return updated;
}

export function saveProjectDesign(
  ownerId: string,
  projectId: string,
  design: DroneDesign,
): DroneProject {
  return updateProject(ownerId, projectId, { design });
}

export function saveProjectPid(
  ownerId: string,
  projectId: string,
  pid: DronePidConfig,
): DroneProject {
  return updateProject(ownerId, projectId, { pid });
}

export function duplicateProject(
  ownerId: string,
  projectId: string,
  newName?: string,
): DroneProject {
  const source = getProjectById(projectId, ownerId);
  if (!source) {
    throw new Error("Proyek sumber tidak ditemukan.");
  }

  const now = new Date().toISOString();
  const duplicated: DroneProject = {
    id: generateId("prj"),
    ownerId,
    name: newName?.trim() || `${source.name} (Salinan)`,
    description: source.description,
    design: cloneDesign(source.design),
    pid: clonePid(source.pid),
    autoTuneHistory: source.autoTuneHistory.map((item) => ({ ...item })),
    notes: source.notes,
    createdAt: now,
    updatedAt: now,
  };

  const all = readAllProjects();
  writeAllProjects([duplicated, ...all]);
  return duplicated;
}

export function deleteProject(ownerId: string, projectId: string): boolean {
  const all = readAllProjects();
  const next = all.filter((p) => !(p.id === projectId && p.ownerId === ownerId));
  if (next.length === all.length) {
    return false;
  }
  writeAllProjects(next);
  return true;
}

export function ensureStarterProjects(ownerId: string): DroneProject[] {
  const seededOwners = readSeededOwners();
  if (seededOwners.includes(ownerId)) {
    return listProjectsByOwner(ownerId);
  }

  const existing = listProjectsByOwner(ownerId);
  if (existing.length > 0) {
    writeSeededOwners([...seededOwners, ownerId]);
    return existing;
  }

  const baseTime = Date.now();
  const seededProjects: DroneProject[] = STARTER_PROJECT_PRESETS.map(
    (preset, index) => {
      // Beri jeda timestamp agar urutan tampil konsisten dari trainer-450 ke bawah
      const timestamp = new Date(baseTime - index * 1000).toISOString();
      return {
        id: generateId(`prj_${preset.key}`),
        ownerId,
        name: preset.name,
        description: preset.description,
        design: cloneDesign(preset.design),
        pid: clonePid(preset.pid),
        autoTuneHistory: [],
        notes: preset.notes,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    },
  );

  const all = readAllProjects();
  writeAllProjects([...seededProjects, ...all]);
  writeSeededOwners([...seededOwners, ownerId]);

  return listProjectsByOwner(ownerId);
}

export function exportProjectAsJson(project: DroneProject): string {
  const envelope: ExportEnvelope = {
    schema: EXPORT_SCHEMA,
    exportedAt: new Date().toISOString(),
    project: {
      name: project.name,
      description: project.description,
      design: cloneDesign(project.design),
      pid: clonePid(project.pid),
      autoTuneHistory: project.autoTuneHistory,
      notes: project.notes,
    },
  };
  return JSON.stringify(envelope, null, 2);
}

export function importProjectFromJson(
  ownerId: string,
  jsonText: string,
): DroneProject {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("File JSON tidak valid atau formatnya rusak.");
  }

  if (!isRecord(parsed)) {
    throw new Error("Struktur file proyek tidak dikenali.");
  }

  // Mendukung format envelope ekspor AeroLab maupun objek DroneProject mentah
  const candidate =
    parsed.schema === EXPORT_SCHEMA && isRecord(parsed.project)
      ? parsed.project
      : parsed;

  if (typeof candidate.name !== "string" || !candidate.name.trim()) {
    throw new Error("Proyek impor harus memiliki nama yang valid.");
  }
  if (!isValidDesign(candidate.design)) {
    throw new Error("Spesifikasi desain drone pada file JSON tidak valid.");
  }
  if (!isValidPid(candidate.pid)) {
    throw new Error("Konfigurasi PID pada file JSON tidak valid.");
  }

  const now = new Date().toISOString();
  const imported: DroneProject = {
    id: generateId("prj"),
    ownerId,
    name: candidate.name.trim(),
    description:
      typeof candidate.description === "string"
        ? candidate.description.trim()
        : "",
    design: cloneDesign(candidate.design),
    pid: clonePid(candidate.pid),
    autoTuneHistory: normalizeAutoTuneHistory(candidate.autoTuneHistory),
    notes: typeof candidate.notes === "string" ? candidate.notes : "",
    createdAt: now,
    updatedAt: now,
  };

  const all = readAllProjects();
  writeAllProjects([imported, ...all]);
  return imported;
}