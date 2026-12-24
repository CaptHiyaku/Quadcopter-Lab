import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { useAuth } from "../context/AuthContext";
import { useProjects } from "../context/ProjectContext";
import { calculateDroneSpecs } from "../core/pidController";
import type {
  DroneDesign,
  DronePidConfig,
  DroneProject,
  FrameType,
  UserRole,
} from "../types";

type SortMode = "updated" | "name" | "twr" | "flightTime";
type RotorFilter = "all" | "quad" | "hexa";

interface StarterPreset {
  id: "trainer-450" | "freestyle-5" | "heavy-hexa-680" | "research-plus-380";
  label: string;
  tag: string;
  description: string;
  design: DroneDesign;
  pid: DronePidConfig;
}

const STARTER_PRESETS: readonly StarterPreset[] = [
  {
    id: "trainer-450",
    label: "Trainer 450",
    tag: "Quad X · 3S",
    description:
      "Quadcopter latih F450 seimbang untuk eksplorasi dasar PID dan AutoTune.",
    design: {
      frameType: "x",
      frameMaterial: "fiberglass",
      wheelbaseMm: 450,
      frameWeightG: 280,
      motorCount: 4,
      motorKv: 1000,
      motorWeightG: 52,
      escRatingA: 30,
      propeller: {
        diameterIn: 10,
        pitchIn: 4.5,
        blades: 2,
        weightG: 12,
        label: "1045",
      },
      batteryCells: 3,
      batteryCapacityMah: 3300,
      batteryWeightG: 265,
      fcWeightG: 48,
      payloadWeightG: 0,
      accentColor: "#38bdf8",
    },
    pid: {
      roll: { kp: 0.145, ki: 0.08, kd: 0.0115 },
      pitch: { kp: 0.145, ki: 0.08, kd: 0.0115 },
      yaw: { kp: 0.16, ki: 0.025, kd: 0.002 },
      altHold: { kp: 1.0, ki: 0.0, kd: 0.0 },
      iLimit: 0.35,
      maxAngleDeg: 35,
      maxYawRateDps: 180,
    },
  },
  {
    id: "freestyle-5",
    label: "Freestyle 5\"",
    tag: "True-X · 4S",
    description:
      "Frame karbon kompak 220 mm responsif dengan prop tri-blade 5 inci.",
    design: {
      frameType: "true-x",
      frameMaterial: "carbon-fiber",
      wheelbaseMm: 220,
      frameWeightG: 110,
      motorCount: 4,
      motorKv: 1950,
      motorWeightG: 30,
      escRatingA: 45,
      propeller: {
        diameterIn: 5,
        pitchIn: 4.3,
        blades: 3,
        weightG: 4,
        label: "5043",
      },
      batteryCells: 4,
      batteryCapacityMah: 1500,
      batteryWeightG: 185,
      fcWeightG: 25,
      payloadWeightG: 120,
      accentColor: "#f97316",
    },
    pid: {
      roll: { kp: 0.115, ki: 0.095, kd: 0.0095 },
      pitch: { kp: 0.12, ki: 0.095, kd: 0.01 },
      yaw: { kp: 0.14, ki: 0.03, kd: 0.0018 },
      altHold: { kp: 1.1, ki: 0.0, kd: 0.0 },
      iLimit: 0.4,
      maxAngleDeg: 50,
      maxYawRateDps: 270,
    },
  },
  {
    id: "heavy-hexa-680",
    label: "Heavy Hexa 680",
    tag: "Hexa · 6S",
    description:
      "Platform angkat beban 6 motor stabil dengan kapasitas baterai 6S besar.",
    design: {
      frameType: "x",
      frameMaterial: "carbon-fiber",
      wheelbaseMm: 680,
      frameWeightG: 720,
      motorCount: 6,
      motorKv: 480,
      motorWeightG: 95,
      escRatingA: 40,
      propeller: {
        diameterIn: 12,
        pitchIn: 4.5,
        blades: 2,
        weightG: 18,
        label: "1245",
      },
      batteryCells: 6,
      batteryCapacityMah: 6000,
      batteryWeightG: 820,
      fcWeightG: 70,
      payloadWeightG: 800,
      accentColor: "#10b981",
    },
    pid: {
      roll: { kp: 0.18, ki: 0.065, kd: 0.015 },
      pitch: { kp: 0.18, ki: 0.065, kd: 0.015 },
      yaw: { kp: 0.2, ki: 0.02, kd: 0.0025 },
      altHold: { kp: 0.9, ki: 0.0, kd: 0.0 },
      iLimit: 0.3,
      maxAngleDeg: 25,
      maxYawRateDps: 120,
    },
  },
  {
    id: "research-plus-380",
    label: "Research 380",
    tag: "Quad X · 4S",
    description:
      "Wahana riset avionik 380 mm dengan ruang sensor & efisiensi hover baik.",
    design: {
      frameType: "x",
      frameMaterial: "carbon-fiber",
      wheelbaseMm: 380,
      frameWeightG: 210,
      motorCount: 4,
      motorKv: 920,
      motorWeightG: 48,
      escRatingA: 35,
      propeller: {
        diameterIn: 9,
        pitchIn: 4.5,
        blades: 2,
        weightG: 10,
        label: "0945",
      },
      batteryCells: 4,
      batteryCapacityMah: 4000,
      batteryWeightG: 390,
      fcWeightG: 65,
      payloadWeightG: 120,
      accentColor: "#8b5cf6",
    },
    pid: {
      roll: { kp: 0.155, ki: 0.075, kd: 0.0125 },
      pitch: { kp: 0.155, ki: 0.075, kd: 0.0125 },
      yaw: { kp: 0.175, ki: 0.025, kd: 0.002 },
      altHold: { kp: 1.05, ki: 0.0, kd: 0.0 },
      iLimit: 0.35,
      maxAngleDeg: 30,
      maxYawRateDps: 150,
    },
  },
];

const FRAME_LABELS: Record<FrameType, string> = {
  x: "Quad X",
  "true-x": "True-X",
  deadcat: "Deadcat",
  "h-frame": "H-Frame",
  cinewhoop: "Cinewhoop",
};

const ROLE_LABELS: Record<UserRole, string> = {
  pilot: "Pilot",
  engineer: "Engineer",
  admin: "Admin",
};

function getProjectTimestamp(project: DroneProject): string | null {
  const candidate = project as DroneProject & {
    updatedAt?: string;
    createdAt?: string;
  };
  return candidate.updatedAt ?? candidate.createdAt ?? null;
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "Tersimpan lokal";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Tersimpan lokal";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getFriendlyError(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function DashboardPage() {
  const { user, updateProfile } = useAuth();
  const {
    projects,
    isLoading,
    error,
    selectProject,
    createProject,
    duplicateProject,
    deleteProject,
    downloadProjectJson,
    downloadArduPilotParams,
    importJson,
    refreshProjects,
    clearError,
  } = useProjects();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [rotorFilter, setRotorFilter] = useState<RotorFilter>("all");
  const [sortMode, setSortMode] = useState<SortMode>("updated");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // State modal buat proyek baru
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedPresetId, setSelectedPresetId] =
    useState<StarterPreset["id"]>("trainer-450");
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newNotes, setNewNotes] = useState("");

  // State modal hapus
  const [deleteTarget, setDeleteTarget] = useState<DroneProject | null>(null);

  // State edit profil ringkas
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState(user?.name ?? "");
  const [profileRole, setProfileRole] = useState<UserRole>(
    user?.role ?? "engineer",
  );

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setProfileRole(user.role);
    }
  }, [user]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const enrichedProjects = useMemo(
    () =>
      projects.map((project) => ({
        project,
        specs: calculateDroneSpecs(project.design),
        updatedAt: getProjectTimestamp(project),
      })),
    [projects],
  );

  const summary = useMemo(() => {
    const total = enrichedProjects.length;
    const flyableCount = enrichedProjects.filter((item) => item.specs.isFlyable).length;
    const totalTunes = enrichedProjects.reduce(
      (sum, item) => sum + item.project.autoTuneHistory.length,
      0,
    );
    const avgFlightTime =
      total > 0
        ? enrichedProjects.reduce(
            (sum, item) => sum + item.specs.estimatedFlightTimeMin,
            0,
          ) / total
        : 0;
    return { total, flyableCount, totalTunes, avgFlightTime };
  }, [enrichedProjects]);

  const visibleProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = enrichedProjects.filter(({ project }) => {
      if (rotorFilter === "quad" && project.design.motorCount !== 4) {
        return false;
      }
      if (rotorFilter === "hexa" && project.design.motorCount < 6) {
        return false;
      }
      if (!q) return true;
      const haystack = `${project.name} ${project.description ?? ""} ${project.design.frameType} ${project.design.propeller.label ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === "name") {
        return a.project.name.localeCompare(b.project.name, "id");
      }
      if (sortMode === "twr") {
        return b.specs.thrustToWeightRatio - a.specs.thrustToWeightRatio;
      }
      if (sortMode === "flightTime") {
        return b.specs.estimatedFlightTimeMin - a.specs.estimatedFlightTimeMin;
      }
      const timeA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const timeB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [enrichedProjects, searchQuery, rotorFilter, sortMode]);

  const selectedPreset =
    STARTER_PRESETS.find((item) => item.id === selectedPresetId) ??
    STARTER_PRESETS[0];

  const handleOpenCreate = () => {
    setSelectedPresetId("trainer-450");
    setNewName("");
    setNewDescription("");
    setNewNotes("");
    setCreateOpen(true);
  };

  const handleCreateSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = newName.trim() || `${selectedPreset.label} Build`;

    try {
      const created = createProject({
        name: trimmedName,
        description: newDescription.trim() || selectedPreset.description,
        notes: newNotes.trim(),
        design: structuredClone(selectedPreset.design),
        pid: structuredClone(selectedPreset.pid),
      });
      setCreateOpen(false);
      window.location.hash = `#/projects/${encodeURIComponent(created.id)}`;
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal membuat proyek baru."),
      });
    }
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    try {
      const content = await file.text();
      const imported = importJson(content);
      setFeedback({
        type: "success",
        message: `Proyek "${imported.name}" berhasil diimpor.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Format file JSON proyek tidak valid."),
      });
    }
  };

  const handleDuplicate = (project: DroneProject) => {
    try {
      const copy = duplicateProject(project.id);
      setFeedback({
        type: "success",
        message: `Berhasil menduplikasi menjadi "${copy.name}".`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menduplikasi proyek."),
      });
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    const targetName = deleteTarget.name;
    try {
      deleteProject(deleteTarget.id);
      setFeedback({
        type: "success",
        message: `Proyek "${targetName}" telah dihapus.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menghapus proyek."),
      });
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleLaunchSimulation = (projectId: string) => {
    selectProject(projectId);
    window.location.hash = "#/simulation";
  };

  const handleProfileSave = (event: FormEvent) => {
    event.preventDefault();
    const cleanedName = profileName.trim();
    if (cleanedName.length < 2) {
      setFeedback({ type: "error", message: "Nama minimal 2 karakter." });
      return;
    }
    try {
      updateProfile({ name: cleanedName, role: profileRole });
      setProfileOpen(false);
      setFeedback({ type: "success", message: "Profil berhasil diperbarui." });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal memperbarui profil."),
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Header Dashboard */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-800/90 bg-slate-900/70 p-6 lg:flex-row lg:items-center">
        <div className="space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-400">
            Dashboard Proyek
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100 sm:text-3xl">
            Halo, {user?.name ?? "Pilot"}
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold uppercase tracking-wider text-sky-300">
              {user ? ROLE_LABELS[user.role] : "Pilot"}
            </span>
            <span>{user?.email}</span>
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              className="font-medium text-sky-400 underline-offset-4 hover:underline"
            >
              {profileOpen ? "Tutup Edit Profil" : "Edit Profil"}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => refreshProjects()}
            className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-slate-100"
          >
            Muat Ulang
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/40 hover:bg-slate-800"
          >
            Impor JSON
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-sm shadow-sky-900/40 transition-colors hover:bg-sky-400"
          >
            <span className="text-sm leading-none">+</span>
            Proyek Baru
          </button>
        </div>
      </section>

      {/* Form Edit Profil Ringkas */}
      {profileOpen && (
        <form
          onSubmit={handleProfileSave}
          className="grid items-end gap-4 rounded-2xl border border-sky-500/25 bg-slate-900/80 p-5 sm:grid-cols-12"
        >
          <label className="block space-y-1.5 sm:col-span-5">
            <span className="text-xs font-medium text-slate-300">
              Nama Tampilan
            </span>
            <input
              type="text"
              required
              minLength={2}
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
            />
          </label>

          <label className="block space-y-1.5 sm:col-span-4">
            <span className="text-xs font-medium text-slate-300">Peran</span>
            <select
              value={profileRole}
              onChange={(e) => setProfileRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 outline-none focus:border-sky-500"
            >
              <option value="pilot">Pilot</option>
              <option value="engineer">Engineer</option>
              <option value="admin">Admin</option>
            </select>
          </label>

          <div className="flex items-center gap-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => setProfileOpen(false)}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              className="flex-1 rounded-lg bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Simpan
            </button>
          </div>
        </form>
      )}

      {/* Notifikasi Feedback / Error */}
      {(feedback || error) && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            feedback?.type === "success"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{feedback?.message ?? error}</span>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              clearError();
            }}
            className="rounded px-2 py-0.5 text-[11px] font-medium hover:bg-slate-950/40"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Ringkasan KPI */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4">
          <p className="text-[11px] font-medium text-slate-400">Total Proyek</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-100">
            {summary.total}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4">
          <p className="text-[11px] font-medium text-slate-400">Layak Terbang</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-400">
            {summary.flyableCount}
            <span className="text-sm font-normal text-slate-500">
              {" "}
              / {summary.total}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4">
          <p className="text-[11px] font-medium text-slate-400">
            Rata-rata Waktu Terbang
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-sky-300">
            {summary.avgFlightTime.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-slate-400">mnt</span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4">
          <p className="text-[11px] font-medium text-slate-400">
            Total Riwayat AutoTune
          </p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-100">
            {summary.totalTunes}
          </p>
        </div>
      </section>

      {/* Toolbar Pencarian & Filter */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-800/90 bg-slate-900/65 p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama proyek, frame, atau prop..."
            className="w-full rounded-lg border border-slate-700/90 bg-slate-950/90 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-sky-500 sm:max-w-xs"
          />

          <div className="inline-flex rounded-lg border border-slate-700/80 bg-slate-950 p-0.5 text-[11px]">
            {(
              [
                { key: "all", label: "Semua" },
                { key: "quad", label: "Quad (4)" },
                { key: "hexa", label: "Hexa (6)" },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setRotorFilter(item.key)}
                className={`rounded-md px-3 py-1 font-medium transition-colors ${
                  rotorFilter === item.key
                    ? "bg-sky-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-400">
          <span>Urutkan:</span>
          <select
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="rounded-lg border border-slate-700/90 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
          >
            <option value="updated">Terbaru</option>
            <option value="name">Nama (A–Z)</option>
            <option value="twr">TWR Tertinggi</option>
            <option value="flightTime">Waktu Terbang Terlama</option>
          </select>
        </label>
      </section>

      {/* Daftar Kartu Proyek */}
      {isLoading ? (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/40 text-sm text-slate-400">
          <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" />
          Memuat daftar proyek...
        </div>
      ) : visibleProjects.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center">
          <h2 className="text-base font-semibold text-slate-200">
            {projects.length === 0
              ? "Belum ada proyek drone tersimpan"
              : "Tidak ada proyek yang cocok dengan filter"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            {projects.length === 0
              ? "Buat proyek baru dari preset starter seperti Trainer 450 atau impor file cadangan JSON."
              : "Ubah kata kunci pencarian atau reset filter untuk melihat seluruh proyekmu."}
          </p>
          <div className="mt-5 flex justify-center gap-2.5">
            {projects.length === 0 ? (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                + Buat Proyek Pertama
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setRotorFilter("all");
                }}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleProjects.map(({ project, specs, updatedAt }) => {
            const hasWarnings = specs.warnings.length > 0;
            const frameBadge =
              project.design.motorCount >= 6
                ? `Hexa ${project.design.wheelbaseMm}mm`
                : `${FRAME_LABELS[project.design.frameType]} ${project.design.wheelbaseMm}mm`;

            return (
              <article
                key={project.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 transition-colors hover:border-slate-700"
              >
                {/* Strip Warna Aksen */}
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: project.design.accentColor }}
                />

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <a
                        href={`#/projects/${encodeURIComponent(project.id)}`}
                        className="block truncate text-base font-semibold text-slate-100 transition-colors group-hover:text-sky-300"
                      >
                        {project.name}
                      </a>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                        {frameBadge} · {project.design.motorCount}×{" "}
                        {project.design.motorKv}KV · {project.design.batteryCells}S
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        !specs.isFlyable
                          ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                          : hasWarnings
                            ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                            : "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                      }`}
                    >
                      {!specs.isFlyable
                        ? "Revisi"
                        : hasWarnings
                          ? "Catatan"
                          : "Siap"}
                    </span>
                  </div>

                  {project.description && (
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {project.description}
                    </p>
                  )}

                  {/* Grid Metrik Mini */}
                  <div className="mt-4 grid grid-cols-3 gap-2 font-mono text-[11px]">
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2">
                      <span className="block text-[9px] uppercase text-slate-500">
                        AUW
                      </span>
                      <span className="font-semibold text-slate-200">
                        {Math.round(specs.totalWeightG)}g
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2">
                      <span className="block text-[9px] uppercase text-slate-500">
                        TWR
                      </span>
                      <span className="font-semibold text-slate-200">
                        {specs.thrustToWeightRatio.toFixed(2)}:1
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2">
                      <span className="block text-[9px] uppercase text-slate-500">
                        Terbang
                      </span>
                      <span className="font-semibold text-sky-300">
                        {specs.estimatedFlightTimeMin.toFixed(1)}m
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                    <span className="font-mono">
                      Roll P/I/D: {project.pid.roll.kp.toFixed(3)} /{" "}
                      {project.pid.roll.ki.toFixed(3)} /{" "}
                      {project.pid.roll.kd.toFixed(4)}
                    </span>
                    <span>
                      {project.autoTuneHistory.length} AutoTune ·{" "}
                      {formatShortDate(updatedAt)}
                    </span>
                  </div>

                  {/* Aksi Utama */}
                  <div className="mt-4 flex gap-2 border-t border-slate-800/80 pt-3.5">
                    <a
                      href={`#/projects/${encodeURIComponent(project.id)}`}
                      className="flex-1 rounded-lg bg-sky-500 px-3 py-2 text-center text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400"
                    >
                      Buka Workspace
                    </a>
                    <button
                      type="button"
                      onClick={() => handleLaunchSimulation(project.id)}
                      className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:bg-slate-800"
                    >
                      Sim 3D
                    </button>
                  </div>

                  {/* Aksi Sekunder */}
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleDuplicate(project)}
                        className="rounded-md px-2 py-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                      >
                        Duplikasi
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadProjectJson(project.id)}
                        className="rounded-md px-2 py-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                      >
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadArduPilotParams(project.id)}
                        className="rounded-md px-2 py-1 text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
                      >
                        .param
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(project)}
                      className="rounded-md px-2 py-1 text-rose-400/90 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Buat Proyek Baru */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-project-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Tutup modal buat proyek"
            onClick={() => setCreateOpen(false)}
            className="absolute inset-0 cursor-default bg-slate-950/80 backdrop-blur-sm"
          />

          <form
            onSubmit={handleCreateSubmit}
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-700/80 bg-slate-900 p-6 shadow-2xl shadow-slate-950/80"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2
                  id="create-project-title"
                  className="text-lg font-bold text-slate-100"
                >
                  Buat Proyek Drone Baru
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Pilih template starter agar konfigurasi awal propulsi dan PID
                  sudah proporsional.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg px-2 py-1 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                Tutup
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-300">
                  Template Hardware
                </span>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {STARTER_PRESETS.map((preset) => {
                    const active = selectedPresetId === preset.id;
                    const pSpecs = calculateDroneSpecs(preset.design);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setSelectedPresetId(preset.id)}
                        className={`rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? "border-sky-500/70 bg-sky-500/15"
                            : "border-slate-800 bg-slate-950/70 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor: preset.design.accentColor,
                              }}
                            />
                            {preset.label}
                          </span>
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                            {preset.tag}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
                          {preset.description}
                        </p>
                        <p className="mt-2 font-mono text-[10px] text-slate-500">
                          {Math.round(pSpecs.totalWeightG)}g · TWR{" "}
                          {pSpecs.thrustToWeightRatio.toFixed(2)}:1 · ~
                          {pSpecs.estimatedFlightTimeMin.toFixed(1)} mnt
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Nama Proyek
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={`Contoh: ${selectedPreset.label} Lab`}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Deskripsi Singkat (Opsional)
                </span>
                <input
                  type="text"
                  maxLength={180}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder={selectedPreset.description}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">
                  Catatan Eksperimen (Opsional)
                </span>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Mis. Target uji hover 3 menit, cek overshoot Roll < 5%."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-slate-800 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Buat &amp; Buka Workspace
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      <ConfirmModal
        open={deleteTarget !== null}
        title="Hapus Proyek Drone?"
        description={
          deleteTarget
            ? `Proyek "${deleteTarget.name}" beserta seluruh konfigurasi desain, gain PID, dan riwayat AutoTune akan dihapus permanen dari penyimpanan browser ini.`
            : ""
        }
        confirmLabel="Ya, Hapus Proyek"
        cancelLabel="Batal"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}