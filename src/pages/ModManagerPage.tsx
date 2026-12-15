import React, { useState, useEffect, useCallback } from "react";
import {
  Package,
  Layers,
  Sparkles,
  Download,
  Check,
  Trash2,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  Search,
  Filter,
  FolderOpen,
  ExternalLink,
  Info,
  ShieldAlert,
  RefreshCw,
  Loader2,
  X,
  FileCode,
  HardDrive,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import type {
  ModrinthProject,
  ModrinthVersion,
  InstalledItem,
} from "../types/electron";

type TabType = "mod" | "resourcepack" | "shader" | "installed";

const ModManagerPage: React.FC = () => {
  const { selectedVersion, versions } = useApp();

  const [activeTab, setActiveTab] = useState<TabType>("mod");
  const [searchQuery, setSearchQuery] = useState("");
  const [targetVersion, setTargetVersion] = useState(selectedVersion || "1.20.4");
  const [loading, setLoading] = useState(false);
  const [projects, setProjects] = useState<ModrinthProject[]>([]);
  const [installedItems, setInstalledItems] = useState<InstalledItem[]>([]);
  const [loadingInstalled, setLoadingInstalled] = useState(false);

  // Modal State
  const [selectedProject, setSelectedProject] = useState<ModrinthProject | null>(null);
  const [projectVersions, setProjectVersions] = useState<ModrinthVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [selectedVersionId, setSelectedVersionId] = useState<string>("");
  const [installing, setInstalling] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);

  // Load Installed Items
  const loadInstalled = useCallback(async () => {
    setLoadingInstalled(true);
    try {
      if (window.electronAPI.listInstalledItems) {
        const items = await window.electronAPI.listInstalledItems();
        setInstalledItems(items);
      }
    } catch {
      setInstalledItems([]);
    } finally {
      setLoadingInstalled(false);
    }
  }, []);

  // Search Projects
  const searchProjects = useCallback(async () => {
    if (activeTab === "installed") {
      loadInstalled();
      return;
    }

    setLoading(true);
    try {
      if (window.electronAPI.searchModrinth) {
        const results = await window.electronAPI.searchModrinth(
          searchQuery,
          activeTab,
          targetVersion === "all" ? undefined : targetVersion
        );
        setProjects(results);
      }
    } catch {
      setProjects([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, searchQuery, targetVersion, loadInstalled]);

  // Initial load and tab switch
  useEffect(() => {
    searchProjects();
  }, [activeTab, targetVersion]);

  // Open Project Details Modal
  const openProjectModal = async (project: ModrinthProject) => {
    setSelectedProject(project);
    setInstallSuccess(false);
    setInstallError(null);
    setLoadingVersions(true);
    setProjectVersions([]);

    try {
      if (window.electronAPI.getModrinthVersions) {
        const vList = await window.electronAPI.getModrinthVersions(
          project.project_id || project.slug,
          targetVersion === "all" ? undefined : targetVersion,
          project.project_type === "mod" ? "fabric" : undefined
        );
        setProjectVersions(vList);
        if (vList.length > 0) {
          setSelectedVersionId(vList[0].id);
        }
      }
    } catch {
      setProjectVersions([]);
    } finally {
      setLoadingVersions(false);
    }
  };

  const closeModal = () => {
    setSelectedProject(null);
    setProjectVersions([]);
    setSelectedVersionId("");
    setInstalling(false);
    setInstallSuccess(false);
    setInstallError(null);
  };

  // Selected Version Object
  const currentSelectedVersion = projectVersions.find((v) => v.id === selectedVersionId);
  const requiredDependencies = currentSelectedVersion?.dependencies?.filter(
    (d) => d.dependency_type === "required"
  ) || [];

  // Install Action
  const handleInstall = async (versionObj?: ModrinthVersion, customType?: "mod" | "resourcepack" | "shader") => {
    const targetVer = versionObj || currentSelectedVersion;
    if (!targetVer || !targetVer.files || targetVer.files.length === 0) return;

    const file = targetVer.files.find((f) => f.primary) || targetVer.files[0];
    if (!file) return;

    const itemType = customType || selectedProject?.project_type || "mod";

    setInstalling(true);
    setInstallError(null);
    try {
      const res = await window.electronAPI.installModrinthFile(file.url, file.filename, itemType);
      if (res.success) {
        setInstallSuccess(true);
        loadInstalled();
        setTimeout(() => setInstallSuccess(false), 4000);
      } else {
        setInstallError(res.error || "Errore durante il download del file.");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setInstallError(msg);
    } finally {
      setInstalling(false);
    }
  };

  // One-click install dependency
  const handleInstallDependency = async (depProjectId: string) => {
    setInstalling(true);
    try {
      const vList = await window.electronAPI.getModrinthVersions(
        depProjectId,
        targetVersion === "all" ? undefined : targetVersion,
        "fabric"
      );
      if (vList && vList.length > 0) {
        const depFile = vList[0].files.find((f) => f.primary) || vList[0].files[0];
        if (depFile) {
          await window.electronAPI.installModrinthFile(depFile.url, depFile.filename, "mod");
          loadInstalled();
        }
      }
    } catch {}
    setInstalling(false);
  };

  // Install Iris Shaders shortcut
  const handleInstallIris = async () => {
    setInstalling(true);
    try {
      const vList = await window.electronAPI.getModrinthVersions(
        "iris",
        targetVersion === "all" ? undefined : targetVersion,
        "fabric"
      );
      if (vList && vList.length > 0) {
        const file = vList[0].files[0];
        if (file) {
          await window.electronAPI.installModrinthFile(file.url, file.filename, "mod");
          loadInstalled();
        }
      }
    } catch {}
    setInstalling(false);
  };

  // Delete Installed Item
  const handleDeleteInstalled = async (item: InstalledItem) => {
    try {
      await window.electronAPI.deleteInstalledItem(item.name, item.type);
      loadInstalled();
    } catch {}
  };

  // Toggle Mod (.jar <-> .jar.disabled)
  const handleToggleMod = async (item: InstalledItem) => {
    try {
      await window.electronAPI.toggleInstalledMod(item.name);
      loadInstalled();
    } catch {}
  };

  return (
    <div className="flex flex-col h-full p-6 gap-5 animate-fade-in overflow-y-auto">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Package size={24} className="text-obsidian-400" />
            Mod & Risorse
          </h1>
          <p className="text-sm text-white/40 mt-0.5">
            Esplora, scarica e gestisci Mod, Resource Pack e Shader direttamente da Modrinth
          </p>
        </div>
        <button
          onClick={() => {
            try {
              window.electronAPI.openGameDir();
            } catch {}
          }}
          className="btn-secondary px-3 py-2 text-xs flex items-center gap-2"
        >
          <FolderOpen size={14} />
          Cartella Gioco
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-white/[0.06] pb-3">
        <button
          onClick={() => setActiveTab("mod")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 ${
            activeTab === "mod"
              ? "bg-obsidian-600/40 border border-obsidian-500/60 text-obsidian-200 shadow-obsidian-sm"
              : "bg-white/[0.03] border border-white/[0.06] text-white/40 hover:text-white/80"
          }`}
        >
          <Package size={15} />
          Mod Fabric
        </button>
        <button
          onClick={() => setActiveTab("resourcepack")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 ${
            activeTab === "resourcepack"
              ? "bg-obsidian-600/40 border border-obsidian-500/60 text-obsidian-200 shadow-obsidian-sm"
              : "bg-white/[0.03] border border-white/[0.06] text-white/40 hover:text-white/80"
          }`}
        >
          <Layers size={15} />
          Resource Pack
        </button>
        <button
          onClick={() => setActiveTab("shader")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 ${
            activeTab === "shader"
              ? "bg-obsidian-600/40 border border-obsidian-500/60 text-obsidian-200 shadow-obsidian-sm"
              : "bg-white/[0.03] border border-white/[0.06] text-white/40 hover:text-white/80"
          }`}
        >
          <Sparkles size={15} />
          Shader
        </button>
        <button
          onClick={() => setActiveTab("installed")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-150 ${
            activeTab === "installed"
              ? "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 shadow-sm"
              : "bg-white/[0.03] border border-white/[0.06] text-white/40 hover:text-white/80"
          }`}
        >
          <HardDrive size={15} />
          Elementi Installati ({installedItems.length})
        </button>
      </div>

      {/* Search and Filters Bar (Only for remote tabs) */}
      {activeTab !== "installed" && (
        <div className="flex gap-3 items-center">
          <div className="flex-1 flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-dark-950/80 border border-white/[0.08] focus-within:border-obsidian-500/60 transition-colors">
            <Search size={15} className="text-white/30 shrink-0" />
            <input
              type="text"
              className="bg-transparent outline-none text-sm text-white/90 placeholder:text-white/25 w-full"
              placeholder={`Cerca ${
                activeTab === "mod" ? "mod (es. Sodium, Iris, Waystones)..." : activeTab === "resourcepack" ? "resource pack..." : "shader..."
              }`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchProjects()}
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery("")} className="text-white/30 hover:text-white">
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Filter size={14} className="text-white/30" />
            <select
              value={targetVersion}
              onChange={(e) => setTargetVersion(e.target.value)}
              className="bg-dark-950/80 border border-white/[0.08] text-white/80 text-xs rounded-xl px-3 py-2.5 outline-none cursor-pointer focus:border-obsidian-500/60"
            >
              <option value="all">Tutte le versioni</option>
              {versions.slice(0, 15).map((v) => (
                <option key={v.id} value={v.id}>
                  Minecraft {v.id}
                </option>
              ))}
            </select>
            <button
              onClick={searchProjects}
              className="btn-primary px-4 py-2.5 text-xs flex items-center gap-1.5"
            >
              <RefreshCw size={13} className={loading ? "spin-ring" : ""} />
              Cerca
            </button>
          </div>
        </div>
      )}

      {/* Content Area */}
      {activeTab === "installed" ? (
        /* Installed Items List */
        <div className="glass-panel p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white/90 uppercase tracking-wider">
              File Installati nella cartella di gioco
            </h2>
            <button
              onClick={loadInstalled}
              className="text-xs text-obsidian-400 hover:text-obsidian-300 flex items-center gap-1"
            >
              <RefreshCw size={12} className={loadingInstalled ? "spin-ring" : ""} />
              Ricarica
            </button>
          </div>

          {loadingInstalled ? (
            <div className="flex items-center justify-center py-12 text-white/30 gap-2">
              <Loader2 size={18} className="spin-ring" />
              Caricamento elementi installati...
            </div>
          ) : installedItems.length === 0 ? (
            <div className="text-center py-12 text-white/30 flex flex-col items-center gap-2">
              <HardDrive size={32} className="opacity-20" />
              <p className="text-sm">Nessuna mod, resource pack o shader installato.</p>
              <p className="text-xs text-white/20">Esplora le sezioni sopra per installarne con un click.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              {installedItems.map((item) => (
                <div
                  key={`${item.type}-${item.name}`}
                  className="glass-card p-3.5 flex items-center justify-between border border-white/[0.04] hover:border-white/[0.08] transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        item.type === "mod"
                          ? "bg-purple-500/20 text-purple-400"
                          : item.type === "resourcepack"
                          ? "bg-blue-500/20 text-blue-400"
                          : "bg-amber-500/20 text-amber-400"
                      }`}
                    >
                      {item.type === "mod" ? (
                        <Package size={16} />
                      ) : item.type === "resourcepack" ? (
                        <Layers size={16} />
                      ) : (
                        <Sparkles size={16} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${item.enabled ? "text-white/90" : "text-white/30 line-through"}`}>
                        {item.name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span
                          className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded border ${
                            item.type === "mod"
                              ? "bg-purple-500/10 border-purple-500/30 text-purple-300"
                              : item.type === "resourcepack"
                              ? "bg-blue-500/10 border-blue-500/30 text-blue-300"
                              : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                          }`}
                        >
                          {item.type}
                        </span>
                        <span className="text-[11px] text-white/30">
                          {(item.size / (1024 * 1024)).toFixed(2)} MB
                        </span>
                        {!item.enabled && (
                          <span className="text-[10px] text-red-400 font-mono">DISATTIVATO</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.type === "mod" && (
                      <button
                        onClick={() => handleToggleMod(item)}
                        title={item.enabled ? "Disattiva mod" : "Attiva mod"}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          item.enabled
                            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20"
                            : "bg-white/[0.04] border-white/[0.08] text-white/40 hover:text-white"
                        }`}
                      >
                        {item.enabled ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteInstalled(item)}
                      title="Elimina file"
                      className="p-1.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Remote Modrinth Projects Grid */
        <div className="flex-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-white/40 gap-3">
              <Loader2 size={24} className="spin-ring text-obsidian-400" />
              <p className="text-sm">Ricerca risorse su Modrinth in corso...</p>
            </div>
          ) : projects.length === 0 ? (
            <div className="glass-panel p-12 text-center text-white/30 flex flex-col items-center gap-2">
              <Search size={32} className="opacity-20" />
              <p className="text-sm font-semibold">Nessun risultato trovato</p>
              <p className="text-xs text-white/20">Prova a modificare i termini di ricerca o la versione di Minecraft.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {projects.map((proj) => (
                <div
                  key={proj.project_id || proj.slug}
                  className="glass-card p-4 flex flex-col justify-between border border-white/[0.05] hover:border-obsidian-500/40 transition-all duration-200 group"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      {proj.icon_url ? (
                        <img
                          src={proj.icon_url}
                          alt={proj.title}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 bg-dark-900 border border-white/[0.06]"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-obsidian-600/30 border border-obsidian-500/30 flex items-center justify-center text-obsidian-300 shrink-0">
                          <Package size={20} />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-bold text-white/90 group-hover:text-obsidian-200 transition-colors truncate">
                          {proj.title}
                        </h3>
                        <p className="text-[11px] text-white/40">di {proj.author}</p>
                      </div>
                    </div>

                    <p className="text-xs text-white/50 line-clamp-2 mt-2.5 leading-relaxed">
                      {proj.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/[0.04] flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-[11px] text-white/35 font-mono">
                      <Download size={12} />
                      <span>{proj.downloads ? (proj.downloads >= 1000000 ? `${(proj.downloads / 1000000).toFixed(1)}M` : `${(proj.downloads / 1000).toFixed(0)}k`) : 0}</span>
                    </div>

                    <button
                      onClick={() => openProjectModal(proj)}
                      className="btn-primary px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Download size={13} />
                      Installa
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Project Details & Dependency Resolution Modal */}
      {selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
          <div className="glass-panel w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden border border-obsidian-500/40 shadow-2xl">
            {/* Modal Header */}
            <div className="p-5 border-b border-white/[0.06] flex items-center justify-between bg-dark-950/60">
              <div className="flex items-center gap-3">
                {selectedProject.icon_url ? (
                  <img
                    src={selectedProject.icon_url}
                    alt={selectedProject.title}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/[0.08]"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl bg-obsidian-600/30 border border-obsidian-500/30 flex items-center justify-center text-obsidian-300">
                    <Package size={24} />
                  </div>
                )}
                <div>
                  <h2 className="text-lg font-bold text-white tracking-tight">{selectedProject.title}</h2>
                  <p className="text-xs text-white/40">Autore: {selectedProject.author} · Tipo: {selectedProject.project_type}</p>
                </div>
              </div>
              <button
                onClick={closeModal}
                className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-white/60 hover:text-white flex items-center justify-center transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
              <p className="text-sm text-white/70 leading-relaxed bg-white/[0.02] p-3.5 rounded-xl border border-white/[0.04]">
                {selectedProject.description}
              </p>

              {/* Special Warning for Shaders */}
              {selectedProject.project_type === "shader" && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
                  <Info size={18} className="text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex-1 text-xs text-amber-200/90 leading-relaxed">
                    <p className="font-bold text-amber-300 mb-0.5">Nota importante per gli Shader</p>
                    Gli shader richiedono un motore di render come <strong>Iris Shaders</strong> (su Fabric) o OptiFine per funzionare in-game.
                    <div className="mt-2">
                      <button
                        onClick={handleInstallIris}
                        disabled={installing}
                        className="btn-secondary px-2.5 py-1 text-[11px] font-semibold text-amber-300 border-amber-500/40 hover:bg-amber-500/20"
                      >
                        Installa Iris Shaders per Fabric
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Version Selector */}
              <div>
                <label className="text-xs font-semibold text-white/50 uppercase tracking-wider block mb-2">
                  Versione del file
                </label>
                {loadingVersions ? (
                  <div className="flex items-center justify-center py-4 text-white/30 text-xs gap-2">
                    <Loader2 size={14} className="spin-ring" />
                    Recupero versioni compatibili...
                  </div>
                ) : projectVersions.length === 0 ? (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300">
                    Nessun file compatibile trovato per la versione Minecraft selezionata.
                  </div>
                ) : (
                  <select
                    value={selectedVersionId}
                    onChange={(e) => setSelectedVersionId(e.target.value)}
                    className="w-full bg-dark-950 border border-white/[0.1] text-white text-xs rounded-xl p-3 outline-none focus:border-obsidian-500/60"
                  >
                    {projectVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} ({v.version_number}) · {v.game_versions.join(", ")}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* CRITICAL: Explicit Dependency Warning Box */}
              {requiredDependencies.length > 0 && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-red-400 font-bold text-xs uppercase tracking-wide">
                    <ShieldAlert size={16} />
                    Dipendenze Obbligatorie Rilevate
                  </div>
                  <p className="text-xs text-red-200/90 leading-relaxed">
                    Questa risorsa ha bisogno dei seguenti componenti per poter funzionare correttamente in Minecraft:
                  </p>

                  <div className="flex flex-col gap-2 mt-1">
                    {requiredDependencies.map((dep, idx) => (
                      <div
                        key={dep.project_id || idx}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-black/40 border border-red-500/20 text-xs"
                      >
                        <span className="font-semibold text-white/90">
                          {dep.project_name || dep.project_id || "Dipendenza Mod"}
                        </span>
                        {dep.project_id && (
                          <button
                            onClick={() => handleInstallDependency(dep.project_id!)}
                            disabled={installing}
                            className="btn-secondary px-2.5 py-1 text-[11px] font-semibold text-red-300 border-red-500/40 hover:bg-red-500/20"
                          >
                            Installa Dipendenza
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Status alerts */}
              {installSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-300">
                  <Check size={16} className="shrink-0" />
                  Installato con successo nella cartella di gioco!
                </div>
              )}

              {installError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2 text-xs text-red-300">
                  <AlertTriangle size={16} className="shrink-0" />
                  {installError}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-white/[0.06] flex items-center justify-end gap-3 bg-dark-950/60">
              <button onClick={closeModal} className="btn-secondary px-4 py-2.5 text-xs">
                Chiudi
              </button>
              <button
                onClick={() => handleInstall()}
                disabled={installing || !currentSelectedVersion}
                className="btn-primary px-5 py-2.5 text-xs font-bold flex items-center gap-2"
              >
                {installing ? (
                  <>
                    <Loader2 size={14} className="spin-ring" />
                    Installazione in corso...
                  </>
                ) : installSuccess ? (
                  <>
                    <Check size={14} />
                    Installato
                  </>
                ) : (
                  <>
                    <Download size={14} />
                    Installa nel Launcher
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModManagerPage;
