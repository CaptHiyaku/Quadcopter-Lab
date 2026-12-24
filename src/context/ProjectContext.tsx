import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as projectStorage from "../services/projectStorage";
import type {
  AutoTuneResult,
  CreateProjectInput,
  DroneDesign,
  DronePidConfig,
  DroneProject,
  UpdateProjectInput,
} from "../types";
import { useAuth } from "./AuthContext";

export interface ProjectContextValue {
  projects: DroneProject[];
  activeProjectId: string | null;
  activeProject: DroneProject | null;
  isLoading: boolean;
  error: string | null;
  refreshProjects: () => DroneProject[];
  selectProject: (projectId: string | null) => void;
  getProject: (projectId: string) => DroneProject | null;
  createProject: (input: CreateProjectInput) => DroneProject;
  updateProject: (projectId: string, input: UpdateProjectInput) => DroneProject;
  updateProjectMeta: (
    projectId: string,
    input: Pick<UpdateProjectInput, "name" | "description" | "notes">,
  ) => DroneProject;
  saveDesign: (projectId: string, design: DroneDesign) => DroneProject;
  savePid: (projectId: string, pid: DronePidConfig) => DroneProject;
  addAutoTuneResult: (
    projectId: string,
    result: AutoTuneResult,
    applyGains?: boolean,
  ) => DroneProject;
  duplicateProject: (projectId: string, newName?: string) => DroneProject;
  deleteProject: (projectId: string) => boolean;
  exportJson: (projectId: string) => string;
  downloadProjectJson: (projectId: string) => void;
  importJson: (jsonText: string) => DroneProject;
  exportArduPilotParams: (projectId: string) => string;
  downloadArduPilotParams: (projectId: string) => void;
  clearError: () => void;
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined);

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

function slugifyFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "aerolab-project";
}

function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/**
 * Formatter .param ArduCopter ringan (estimasi berbasis simulasi AeroLab).
 * Verifikasi ulang sebelum dipakai di flight controller fisik.
 */
function formatArduPilotParams(project: DroneProject): string {
  const { pid } = project;
  const lines = [
    `# AeroLab ArduCopter Parameter Export`,
    `# Project: ${project.name}`,
    `# ExportedAt: ${new Date().toISOString()}`,
    `# Note: Nilai hasil simulasi — lakukan pengujian aman di wahana fisik.`,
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
  ];
  return lines.join("\n");
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const [projects, setProjects] = useState<DroneProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ownerId) {
      setProjects([]);
      setActiveProjectId(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const loaded = projectStorage.ensureStarterProjects(ownerId);
      setProjects(loaded);
      setActiveProjectId((prev) =>
        prev && loaded.some((p) => p.id === prev)
          ? prev
          : (loaded[0]?.id ?? null),
      );
    } catch (err) {
      setError(getErrorMessage(err, "Gagal memuat daftar proyek drone."));
    } finally {
      setIsLoading(false);
    }
  }, [ownerId]);

  const requireOwnerId = useCallback((): string => {
    if (!ownerId) {
      const msg = "Kamu harus login terlebih dahulu untuk mengelola proyek.";
      setError(msg);
      throw new Error(msg);
    }
    return ownerId;
  }, [ownerId]);

  const syncOwnerProjects = useCallback((uid: string): DroneProject[] => {
    const nextList = projectStorage.listProjectsByOwner(uid);
    setProjects(nextList);
    return nextList;
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const refreshProjects = useCallback((): DroneProject[] => {
    if (!ownerId) {
      setProjects([]);
      return [];
    }
    setError(null);
    try {
      const nextList = syncOwnerProjects(ownerId);
      setActiveProjectId((prev) =>
        prev && nextList.some((p) => p.id === prev)
          ? prev
          : (nextList[0]?.id ?? null),
      );
      return nextList;
    } catch (err) {
      setError(getErrorMessage(err, "Gagal menyegarkan daftar proyek."));
      return [];
    }
  }, [ownerId, syncOwnerProjects]);

  const selectProject = useCallback((projectId: string | null) => {
    setActiveProjectId(projectId);
  }, []);

  const getProject = useCallback(
    (projectId: string): DroneProject | null => {
      const inMemory = projects.find((p) => p.id === projectId);
      if (inMemory) return inMemory;
      if (!ownerId) return null;
      return projectStorage.getProjectById(projectId, ownerId);
    },
    [ownerId, projects],
  );

  const requireOwnedProject = useCallback(
    (projectId: string): DroneProject => {
      const uid = requireOwnerId();
      const found =
        projects.find((p) => p.id === projectId) ??
        projectStorage.getProjectById(projectId, uid);
      if (!found) {
        const msg = "Proyek tidak ditemukan.";
        setError(msg);
        throw new Error(msg);
      }
      return found;
    },
    [projects, requireOwnerId],
  );

  const createProject = useCallback(
    (input: CreateProjectInput): DroneProject => {
      setError(null);
      try {
        const uid = requireOwnerId();
        const created = projectStorage.createProject(uid, input);
        syncOwnerProjects(uid);
        setActiveProjectId(created.id);
        return created;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal membuat proyek baru."));
        throw err;
      }
    },
    [requireOwnerId, syncOwnerProjects],
  );

  const updateProject = useCallback(
    (projectId: string, input: UpdateProjectInput): DroneProject => {
      setError(null);
      try {
        const uid = requireOwnerId();
        const updated = projectStorage.updateProject(uid, projectId, input);
        syncOwnerProjects(uid);
        return updated;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal memperbarui proyek."));
        throw err;
      }
    },
    [requireOwnerId, syncOwnerProjects],
  );

  const updateProjectMeta = useCallback(
    (
      projectId: string,
      input: Pick<UpdateProjectInput, "name" | "description" | "notes">,
    ): DroneProject => {
      return updateProject(projectId, input);
    },
    [updateProject],
  );

  const saveDesign = useCallback(
    (projectId: string, design: DroneDesign): DroneProject => {
      setError(null);
      try {
        const uid = requireOwnerId();
        const updated = projectStorage.saveProjectDesign(uid, projectId, design);
        syncOwnerProjects(uid);
        return updated;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal menyimpan desain drone."));
        throw err;
      }
    },
    [requireOwnerId, syncOwnerProjects],
  );

  const savePid = useCallback(
    (projectId: string, pid: DronePidConfig): DroneProject => {
      setError(null);
      try {
        const uid = requireOwnerId();
        const updated = projectStorage.saveProjectPid(uid, projectId, pid);
        syncOwnerProjects(uid);
        return updated;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal menyimpan konfigurasi PID."));
        throw err;
      }
    },
    [requireOwnerId, syncOwnerProjects],
  );

  const addAutoTuneResult = useCallback(
    (
      projectId: string,
      result: AutoTuneResult,
      applyGains = true,
    ): DroneProject => {
      setError(null);
      try {
        const target = requireOwnedProject(projectId);
        const nextPid: DronePidConfig = applyGains
          ? {
              ...target.pid,
              roll:
                result.axis === "roll" || result.axis === "all"
                  ? { ...result.tunedGains.roll }
                  : target.pid.roll,
              pitch:
                result.axis === "pitch" || result.axis === "all"
                  ? { ...result.tunedGains.pitch }
                  : target.pid.pitch,
              yaw:
                result.axis === "yaw" || result.axis === "all"
                  ? { ...result.tunedGains.yaw }
                  : target.pid.yaw,
            }
          : target.pid;

        return updateProject(projectId, {
          pid: nextPid,
          autoTuneHistory: [result, ...target.autoTuneHistory],
        });
      } catch (err) {
        setError(getErrorMessage(err, "Gagal menyimpan hasil AutoTune."));
        throw err;
      }
    },
    [requireOwnedProject, updateProject],
  );

  const duplicateProject = useCallback(
    (projectId: string, newName?: string): DroneProject => {
      setError(null);
      try {
        const uid = requireOwnerId();
        const duplicated = projectStorage.duplicateProject(
          uid,
          projectId,
          newName,
        );
        syncOwnerProjects(uid);
        setActiveProjectId(duplicated.id);
        return duplicated;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal menduplikasi proyek."));
        throw err;
      }
    },
    [requireOwnerId, syncOwnerProjects],
  );

  const deleteProject = useCallback(
    (projectId: string): boolean => {
      setError(null);
      try {
        const uid = requireOwnerId();
        const deleted = projectStorage.deleteProject(uid, projectId);
        if (deleted) {
          const nextList = syncOwnerProjects(uid);
          setActiveProjectId((prev) =>
            prev === projectId ? (nextList[0]?.id ?? null) : prev,
          );
        }
        return deleted;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal menghapus proyek."));
        throw err;
      }
    },
    [requireOwnerId, syncOwnerProjects],
  );

  const exportJson = useCallback(
    (projectId: string): string => {
      const target = requireOwnedProject(projectId);
      return projectStorage.exportProjectAsJson(target);
    },
    [requireOwnedProject],
  );

  const downloadProjectJson = useCallback(
    (projectId: string): void => {
      const target = requireOwnedProject(projectId);
      const content = projectStorage.exportProjectAsJson(target);
      downloadTextFile(
        `${slugifyFilename(target.name)}.aerolab.json`,
        content,
        "application/json;charset=utf-8",
      );
    },
    [requireOwnedProject],
  );

  const importJson = useCallback(
    (jsonText: string): DroneProject => {
      setError(null);
      try {
        const uid = requireOwnerId();
        const imported = projectStorage.importProjectFromJson(uid, jsonText);
        syncOwnerProjects(uid);
        setActiveProjectId(imported.id);
        return imported;
      } catch (err) {
        setError(getErrorMessage(err, "Gagal mengimpor file proyek JSON."));
        throw err;
      }
    },
    [requireOwnerId, syncOwnerProjects],
  );

  const exportArduPilotParams = useCallback(
    (projectId: string): string => {
      const target = requireOwnedProject(projectId);
      return formatArduPilotParams(target);
    },
    [requireOwnedProject],
  );

  const downloadArduPilotParams = useCallback(
    (projectId: string): void => {
      const target = requireOwnedProject(projectId);
      const content = formatArduPilotParams(target);
      downloadTextFile(
        `${slugifyFilename(target.name)}.param`,
        content,
        "text/plain;charset=utf-8",
      );
    },
    [requireOwnedProject],
  );

  const activeProject = useMemo(
    () =>
      activeProjectId
        ? (projects.find((p) => p.id === activeProjectId) ?? null)
        : null,
    [projects, activeProjectId],
  );

  const value = useMemo<ProjectContextValue>(
    () => ({
      projects,
      activeProjectId,
      activeProject,
      isLoading,
      error,
      refreshProjects,
      selectProject,
      getProject,
      createProject,
      updateProject,
      updateProjectMeta,
      saveDesign,
      savePid,
      addAutoTuneResult,
      duplicateProject,
      deleteProject,
      exportJson,
      downloadProjectJson,
      importJson,
      exportArduPilotParams,
      downloadArduPilotParams,
      clearError,
    }),
    [
      projects,
      activeProjectId,
      activeProject,
      isLoading,
      error,
      refreshProjects,
      selectProject,
      getProject,
      createProject,
      updateProject,
      updateProjectMeta,
      saveDesign,
      savePid,
      addAutoTuneResult,
      duplicateProject,
      deleteProject,
      exportJson,
      downloadProjectJson,
      importJson,
      exportArduPilotParams,
      downloadArduPilotParams,
      clearError,
    ],
  );

  return (
    <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
  );
}

export function useProjects(): ProjectContextValue {
  const ctx = useContext(ProjectContext);
  if (!ctx) {
    throw new Error("useProjects harus digunakan di dalam <ProjectProvider>.");
  }
  return ctx;
}