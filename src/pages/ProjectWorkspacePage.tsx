import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AutoTunePanel } from "../components/autotune/AutoTunePanel";
import { ConfirmModal } from "../components/common/ConfirmModal";
import { DesignForm } from "../components/designer/DesignForm";
import { DronePreviewSvg } from "../components/designer/DronePreviewSvg";
import { SpecsSummaryCard } from "../components/designer/SpecsSummaryCard";
import { PidTunerPanel } from "../components/pid/PidTunerPanel";
import { useProjects } from "../context/ProjectContext";
import { calculateDroneSpecs } from "../core/pidController";
import type { AutoTuneResult, DroneDesign, DronePidConfig } from "../types";

export type WorkspaceTab = "design" | "pid" | "autotune" | "settings";

interface ProjectWorkspacePageProps {
  projectId: string;
  initialTab?: WorkspaceTab;
}

const WORKSPACE_TABS: readonly {
  id: WorkspaceTab;
  label: string;
  shortHint: string;
}[] = [
  { id: "design", label: "Desain & Fisika", shortHint: "Frame, motor, prop, baterai" },
  { id: "pid", label: "Tuning PID", shortHint: "Slider Kp/Ki/Kd & grafik" },
  { id: "autotune", label: "AutoTune", shortHint: "Optimasi otomatis & riwayat" },
  { id: "settings", label: "Info & Ekspor", shortHint: "Catatan, JSON, duplikasi" },
];

function getFriendlyError(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

function areEqualJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function ProjectWorkspacePage({
  projectId,
  initialTab = "design",
}: ProjectWorkspacePageProps) {
  const {
    getProject,
    selectProject,
    saveDesign,
    savePid,
    updateProjectMeta,
    addAutoTuneResult,
    duplicateProject,
    deleteProject,
    exportJson,
    downloadProjectJson,
    downloadArduPilotParams,
  } = useProjects();

  const project = getProject(projectId);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);
  const [designDraft, setDesignDraft] = useState<DroneDesign | null>(
    project ? structuredClone(project.design) : null,
  );
  const [pidDraft, setPidDraft] = useState<DronePidConfig | null>(
    project ? structuredClone(project.pid) : null,
  );
  const [metaName, setMetaName] = useState(project?.name ?? "");
  const [metaDescription, setMetaDescription] = useState(
    project?.description ?? "",
  );
  const [metaNotes, setMetaNotes] = useState(project?.notes ?? "");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [showJsonPreview, setShowJsonPreview] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [pendingApplyHistory, setPendingApplyHistory] =
    useState<AutoTuneResult | null>(null);
  const [unsavedSimModalOpen, setUnsavedSimModalOpen] = useState(false);

  // Sinkronkan activeProjectId dan reset draft saat berpindah proyek
  useEffect(() => {
    selectProject(projectId);
    const loaded = getProject(projectId);
    if (loaded) {
      setDesignDraft(structuredClone(loaded.design));
      setPidDraft(structuredClone(loaded.pid));
      setMetaName(loaded.name);
      setMetaDescription(loaded.description ?? "");
      setMetaNotes(loaded.notes ?? "");
    } else {
      setDesignDraft(null);
      setPidDraft(null);
    }
    setActiveTab(initialTab);
    setFeedback(null);
    setShowJsonPreview(false);
  }, [projectId, initialTab, selectProject, getProject]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 3500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const isDesignDirty = useMemo(() => {
    if (!project || !designDraft) return false;
    return !areEqualJson(designDraft, project.design);
  }, [project, designDraft]);

  const isPidDirty = useMemo(() => {
    if (!project || !pidDraft) return false;
    return !areEqualJson(pidDraft, project.pid);
  }, [project, pidDraft]);

  const isMetaDirty = useMemo(() => {
    if (!project) return false;
    return (
      metaName !== project.name ||
      metaDescription !== (project.description ?? "") ||
      metaNotes !== (project.notes ?? "")
    );
  }, [project, metaName, metaDescription, metaNotes]);

  const liveSpecs = useMemo(() => {
    if (!designDraft) return null;
    return calculateDroneSpecs(designDraft);
  }, [designDraft]);

  const jsonPreviewText = useMemo(() => {
    if (!showJsonPreview || !project) return "";
    try {
      return exportJson(project.id);
    } catch {
      return "";
    }
  }, [showJsonPreview, project, exportJson]);

  if (!project || !designDraft || !pidDraft || !liveSpecs) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 py-12 text-center">
        <div className="w-full rounded-3xl border border-slate-800 bg-slate-900/75 p-8">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-rose-400">
            404 · Proyek Tidak Ditemukan
          </p>
          <h1 className="mt-2 text-xl font-bold text-slate-100">
            Proyek tidak tersedia di akun ini
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Proyek mungkin sudah dihapus atau tautan ID sudah tidak berlaku.
          </p>
          <a
            href="#/dashboard"
            className="mt-6 inline-flex rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            Kembali ke Dashboard
          </a>
        </div>
      </div>
    );
  }

  const handleSaveDesign = () => {
    try {
      const updated = saveDesign(project.id, structuredClone(designDraft));
      setDesignDraft(structuredClone(updated.design));
      setFeedback({
        type: "success",
        message: "Desain hardware berhasil disimpan.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menyimpan desain."),
      });
    }
  };

  const handleResetDesign = () => {
    setDesignDraft(structuredClone(project.design));
    setFeedback({ type: "success", message: "Perubahan desain dibatalkan." });
  };

  const handleSavePid = () => {
    try {
      const updated = savePid(project.id, structuredClone(pidDraft));
      setPidDraft(structuredClone(updated.pid));
      setFeedback({
        type: "success",
        message: "Konfigurasi gain PID berhasil disimpan.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menyimpan konfigurasi PID."),
      });
    }
  };

  const handleResetPid = () => {
    setPidDraft(structuredClone(project.pid));
    setFeedback({ type: "success", message: "Perubahan PID dibatalkan." });
  };

  const handleAutoTuneComplete = (
    result: AutoTuneResult,
    applyGains: boolean,
  ) => {
    try {
      const updated = addAutoTuneResult(project.id, result, applyGains);
      if (applyGains) {
        setPidDraft(structuredClone(updated.pid));
      }
      setFeedback({
        type: "success",
        message: applyGains
          ? "Hasil AutoTune disimpan dan langsung diterapkan ke gain PID proyek."
          : "Hasil AutoTune berhasil disimpan ke riwayat proyek.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menyimpan hasil AutoTune."),
      });
    }
  };

  const handleConfirmApplyHistory = () => {
    if (!pendingApplyHistory) return;
    const item = pendingApplyHistory;
    const nextPid: DronePidConfig = {
      ...pidDraft,
      roll:
        item.axis === "roll" || item.axis === "all"
          ? { ...item.tunedGains.roll }
          : pidDraft.roll,
      pitch:
        item.axis === "pitch" || item.axis === "all"
          ? { ...item.tunedGains.pitch }
          : pidDraft.pitch,
      yaw:
        item.axis === "yaw" || item.axis === "all"
          ? { ...item.tunedGains.yaw }
          : pidDraft.yaw,
    };

    try {
      const updated = savePid(project.id, nextPid);
      setPidDraft(structuredClone(updated.pid));
      setFeedback({
        type: "success",
        message: "Gain dari riwayat AutoTune berhasil diterapkan.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menerapkan riwayat AutoTune."),
      });
    } finally {
      setPendingApplyHistory(null);
    }
  };

  const handleSaveMeta = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = metaName.trim();
    if (trimmed.length < 2) {
      setFeedback({
        type: "error",
        message: "Nama proyek minimal 2 karakter.",
      });
      return;
    }
    try {
      const updated = updateProjectMeta(project.id, {
        name: trimmed,
        description: metaDescription.trim(),
        notes: metaNotes.trim(),
      });
      setMetaName(updated.name);
      setMetaDescription(updated.description ?? "");
      setMetaNotes(updated.notes ?? "");
      setFeedback({
        type: "success",
        message: "Informasi & catatan proyek berhasil diperbarui.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal memperbarui informasi proyek."),
      });
    }
  };

  const handleDuplicate = () => {
    try {
      const copy = duplicateProject(project.id);
      window.location.hash = `#/projects/${encodeURIComponent(copy.id)}`;
    } catch (err) {
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menduplikasi proyek."),
      });
    }
  };

  const handleDelete = () => {
    try {
      deleteProject(project.id);
      setDeleteModalOpen(false);
      window.location.hash = "#/dashboard";
    } catch (err) {
      setDeleteModalOpen(false);
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menghapus proyek."),
      });
    }
  };

  const handleCopyJson = async () => {
    try {
      const jsonText = exportJson(project.id);
      await navigator.clipboard.writeText(jsonText);
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      setShowJsonPreview(true);
    }
  };

  const goToSimulation = () => {
    selectProject(project.id);
    window.location.hash = "#/simulation";
  };

  const handleLaunchSimulation = () => {
    if (isDesignDirty || isPidDirty) {
      setUnsavedSimModalOpen(true);
      return;
    }
    goToSimulation();
  };

  const handleSaveAllAndSimulate = () => {
    try {
      if (isDesignDirty) {
        saveDesign(project.id, structuredClone(designDraft));
      }
      if (isPidDirty) {
        savePid(project.id, structuredClone(pidDraft));
      }
      setUnsavedSimModalOpen(false);
      goToSimulation();
    } catch (err) {
      setUnsavedSimModalOpen(false);
      setFeedback({
        type: "error",
        message: getFriendlyError(err, "Gagal menyimpan perubahan sebelum simulasi."),
      });
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      {/* Header Workspace */}
      <section className="rounded-3xl border border-slate-800/90 bg-slate-900/75 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="min-w-0 space-y-1.5">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs text-slate-400"
            >
              <a
                href="#/dashboard"
                className="transition-colors hover:text-sky-300"
              >
                Dashboard
              </a>
              <span className="text-slate-600">/</span>
              <span className="truncate text-slate-200">{project.name}</span>
            </nav>

            <div className="flex flex-wrap items-center gap-3">
              <span
                className="h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-slate-800"
                style={{ backgroundColor: designDraft.accentColor }}
              />
              <h1 className="truncate text-2xl font-bold tracking-tight text-slate-100">
                {project.name}
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  !liveSpecs.isFlyable
                    ? "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                    : liveSpecs.warnings.length > 0
                      ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                      : "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                }`}
              >
                {!liveSpecs.isFlyable
                  ? "Perlu Revisi"
                  : liveSpecs.warnings.length > 0
                    ? "Layak + Catatan"
                    : "Siap Terbang"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-400">
              <span>AUW {Math.round(liveSpecs.totalWeightG)}g</span>
              <span>TWR {liveSpecs.thrustToWeightRatio.toFixed(2)}:1</span>
              <span className="text-sky-300">
                Est. {liveSpecs.estimatedFlightTimeMin.toFixed(1)} mnt
              </span>
              <span>
                {designDraft.motorCount}× {designDraft.motorKv}KV ·{" "}
                {designDraft.batteryCells}S
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadProjectJson(project.id)}
              className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600"
            >
              Ekspor JSON
            </button>
            <button
              type="button"
              onClick={() => downloadArduPilotParams(project.id)}
              className="rounded-xl border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-sky-500/40"
            >
              Unduh .param
            </button>
            <button
              type="button"
              onClick={handleLaunchSimulation}
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-sm shadow-sky-900/40 transition-colors hover:bg-sky-400"
            >
              Uji di Simulasi 3D
            </button>
          </div>
        </div>

        {/* Navigasi Tab Workspace */}
        <div
          role="tablist"
          aria-label="Tab workspace proyek"
          className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-4 sm:grid-cols-4"
        >
          {WORKSPACE_TABS.map((tab) => {
            const active = activeTab === tab.id;
            const hasDirtyDot =
              (tab.id === "design" && isDesignDirty) ||
              (tab.id === "pid" && isPidDirty) ||
              (tab.id === "settings" && isMetaDirty);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  active
                    ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                    : "border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                }`}
              >
                <span className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span>{tab.label}</span>
                  {hasDirtyDot && (
                    <span
                      title="Ada perubahan belum disimpan"
                      className="h-2 w-2 rounded-full bg-amber-400"
                    />
                  )}
                </span>
                <span className="mt-0.5 block text-[10px] opacity-75">
                  {tab.shortHint}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Notifikasi Status */}
      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            feedback.type === "success"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded px-2 py-0.5 text-[11px] hover:bg-slate-950/40"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Konten Tab Aktif */}
      {activeTab === "design" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <DesignForm
              design={designDraft}
              onChange={setDesignDraft}
              onSave={handleSaveDesign}
              onReset={handleResetDesign}
              isDirty={isDesignDirty}
            />
          </div>

          <div className="space-y-5 lg:col-span-5">
            <DronePreviewSvg design={designDraft} animated showDimensions />
            <SpecsSummaryCard
              design={designDraft}
              specs={liveSpecs}
              onGoToPid={() => setActiveTab("pid")}
              onLaunchSimulation={handleLaunchSimulation}
            />
          </div>
        </div>
      )}

      {activeTab === "pid" && (
        <PidTunerPanel
          projectName={project.name}
          design={designDraft}
          pid={pidDraft}
          onChange={setPidDraft}
          onSave={handleSavePid}
          onReset={handleResetPid}
          onExportParams={() => downloadArduPilotParams(project.id)}
          onGoToAutoTune={() => setActiveTab("autotune")}
          onLaunchSimulation={handleLaunchSimulation}
          isDirty={isPidDirty}
        />
      )}

      {activeTab === "autotune" && (
        <AutoTunePanel
          design={designDraft}
          currentPid={pidDraft}
          history={project.autoTuneHistory}
          onComplete={handleAutoTuneComplete}
          onApplyHistory={(result) => setPendingApplyHistory(result)}
        />
      )}

      {activeTab === "settings" && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Edit Metadata */}
          <form
            onSubmit={handleSaveMeta}
            className="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 lg:col-span-7"
          >
            <div className="border-b border-slate-800/80 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Informasi &amp; Catatan Proyek
              </h2>
              <p className="text-xs text-slate-400">
                Dokumentasikan tujuan build, hasil uji hover, atau catatan revisi.
              </p>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                Nama Proyek
              </span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={metaName}
                onChange={(e) => setMetaName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-sky-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                Deskripsi
              </span>
              <input
                type="text"
                maxLength={180}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="Ringkasan singkat konfigurasi dan tujuan drone"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-slate-300">
                Catatan Eksperimen
              </span>
              <textarea
                rows={5}
                maxLength={1200}
                value={metaNotes}
                onChange={(e) => setMetaNotes(e.target.value)}
                placeholder="Contoh: Motor M1 terasa sedikit hangat setelah 3 menit, turunkan Kd roll 0.001."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 outline-none focus:border-sky-500"
              />
            </label>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-800/80 pt-3">
              <button
                type="button"
                disabled={!isMetaDirty}
                onClick={() => {
                  setMetaName(project.name);
                  setMetaDescription(project.description ?? "");
                  setMetaNotes(project.notes ?? "");
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                Batalkan
              </button>
              <button
                type="submit"
                disabled={!isMetaDirty}
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
              >
                Simpan Informasi
              </button>
            </div>
          </form>

          {/* Portabilitas & Zona Berbahaya */}
          <div className="space-y-5 lg:col-span-5">
            <section className="space-y-3 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
              <h2 className="text-sm font-semibold text-slate-100">
                Cadangan &amp; Duplikasi
              </h2>
              <p className="text-xs leading-relaxed text-slate-400">
                Simpan snapshot proyek dalam format JSON untuk dipindahkan ke
                perangkat lain atau duplikat sebagai cabang eksperimen baru.
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDuplicate}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/40"
                >
                  Duplikasi Proyek
                </button>
                <button
                  type="button"
                  onClick={() => downloadProjectJson(project.id)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
                >
                  Unduh JSON
                </button>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
                >
                  {copiedJson ? "Tersalin!" : "Salin JSON"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowJsonPreview((prev) => !prev)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-slate-600"
                >
                  {showJsonPreview ? "Tutup Pratinjau" : "Lihat JSON"}
                </button>
              </div>

              {showJsonPreview && (
                <pre className="max-h-56 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[10px] leading-relaxed text-slate-300">
                  {jsonPreviewText}
                </pre>
              )}
            </section>

            <section className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5">
              <h2 className="text-sm font-semibold text-rose-200">
                Zona Berbahaya
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-rose-100/80">
                Menghapus proyek akan menghilangkan desain hardware, gain PID,
                dan seluruh riwayat AutoTune secara permanen dari browser ini.
              </p>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="mt-4 rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-400"
              >
                Hapus Proyek Ini
              </button>
            </section>
          </div>
        </div>
      )}

      {/* Konfirmasi Hapus Proyek */}
      <ConfirmModal
        open={deleteModalOpen}
        title="Hapus Proyek Ini?"
        description={`Proyek "${project.name}" beserta seluruh riwayat AutoTune akan dihapus permanen.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteModalOpen(false)}
      />

      {/* Konfirmasi Terapkan Riwayat AutoTune */}
      <ConfirmModal
        open={pendingApplyHistory !== null}
        title="Terapkan Gain dari Riwayat?"
        description="Gain PID pada sumbu terkait akan ditimpa dengan hasil eksperimen AutoTune yang dipilih dan langsung disimpan ke proyek."
        confirmLabel="Terapkan Sekarang"
        cancelLabel="Batal"
        variant="warning"
        onConfirm={handleConfirmApplyHistory}
        onCancel={() => setPendingApplyHistory(null)}
      />

      {/* Konfirmasi Perubahan Belum Disimpan Sebelum Simulasi */}
      <ConfirmModal
        open={unsavedSimModalOpen}
        title="Simpan Perubahan Sebelum Simulasi?"
        description="Masih ada perubahan desain atau gain PID yang belum disimpan. Simpan terlebih dahulu agar Simulasi 3D memakai konfigurasi terbaru?"
        confirmLabel="Simpan & Buka Simulasi"
        cancelLabel="Tutup"
        variant="primary"
        onConfirm={handleSaveAllAndSimulate}
        onCancel={() => setUnsavedSimModalOpen(false)}
      />
    </div>
  );
}