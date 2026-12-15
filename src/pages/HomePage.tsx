import React, { useState } from "react";
import {
  Play,
  ChevronDown,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Search,
  Zap,
  Package,
  Layers,
  RefreshCw,
  Wifi,
  Compass,
  Smartphone,
  Download,
  Gamepad2,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import type { MCVersion } from "../types/electron";

const MODLOADER_OPTIONS = [
  { id: "vanilla", label: "Vanilla", color: "text-sky-400", bg: "bg-sky-400/10  border-sky-400/20" },
  { id: "fabric", label: "Fabric", color: "text-green-400", bg: "bg-green-400/10 border-green-400/20" },
  { id: "forge", label: "Forge", color: "text-orange-400", bg: "bg-orange-400/10 border-orange-400/20" },
  { id: "optifine", label: "OptiFine", color: "text-teal-400", bg: "bg-teal-400/10  border-teal-400/20" },
] as const;

const FEATURED_VERSIONS = ["26.3", "1.21.4", "1.20.4", "1.20.1", "1.19.4", "1.16.5", "1.8.9"];

const HomePage: React.FC = () => {
  const {
    versions,
    loadingVersions,
    selectedVersion,
    setSelectedVersion,
    modloader,
    setModloader,
    gameState,
    launchProgress,
    launchStatus,
    launchGame,
    launchWebClient,
    isElectron,
    canInstallPwa,
    triggerPwaInstall,
    settings,
    setCurrentPage,
    fpsBoost,
    customPingEnabled,
    customPingValue,
    waypoints,
  } = useApp();

  const [versionOpen, setVersionOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showMobileGuide, setShowMobileGuide] = useState(false);

  const filteredVersions = versions.filter((v: MCVersion) => v.id.includes(searchQuery));

  const isLaunching = gameState === "downloading" || gameState === "launching";
  const isRunning = gameState === "running";
  const isError = gameState === "error";

  const selectedML = MODLOADER_OPTIONS.find((m) => m.id === modloader);

  return (
    <div className="flex flex-col h-full p-4 md:p-6 gap-4 md:gap-5 animate-fade-in overflow-y-auto pb-20 md:pb-6">
      {/* Header */}
      <div className="flex items-end justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-white tracking-tight">
            Benvenuto,{" "}
            <span className="bg-gradient-to-r from-obsidian-400 to-obsidian-300 bg-clip-text text-transparent">
              {settings.username || "Player"}
            </span>
          </h1>
          <p className="text-xs md:text-sm text-white/40 mt-0.5">
            Seleziona la versione e avvia Minecraft su PC, iOS o Android
          </p>
        </div>
        <div className="flex items-center gap-2">
          {canInstallPwa && (
            <button
              onClick={triggerPwaInstall}
              className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold hover:bg-emerald-500/30 transition-all"
            >
              <Download size={12} />
              Installa PWA
            </button>
          )}
          <button
            onClick={() => setShowMobileGuide((v) => !v)}
            className="tag-badge flex items-center gap-1 cursor-pointer hover:border-obsidian-400"
          >
            <Smartphone size={11} />
            iOS & Android Ready
          </button>
        </div>
      </div>

      {/* Mobile PWA Installation Guide Banner */}
      {showMobileGuide && (
        <div className="glass-panel p-4 border border-obsidian-500/40 space-y-2 animate-fade-in">
          <p className="text-xs font-bold text-obsidian-300 flex items-center gap-2">
            <Smartphone size={15} />
            Come installare Obsidian Client PWA su iOS (iPhone/iPad) e Android:
          </p>
          <ul className="text-[11px] text-white/70 space-y-1 list-disc list-inside">
            <li>
              <strong>iOS (Safari):</strong> Tocca il pulsante <strong>Condividi</strong> in basso e seleziona{" "}
              <strong>&quot;Aggiungi alla schermata Home&quot;</strong> per giocare a schermo intero.
            </li>
            <li>
              <strong>Android (Chrome):</strong> Tocca <strong>&quot;Installa App&quot;</strong> (o il menu ⋮ →{" "}
              <em>Aggiungi a schermata Home</em>).
            </li>
            <li>
              <strong>Controlli Mobile Inclusi:</strong> Frecce direzionali D-Pad a schermo, puntatore mirino (+)
              centrato e ridimensionamento automatico per qualsiasi telefono o tablet!
            </li>
          </ul>
        </div>
      )}

      {/* Main card */}
      <div className="glass-panel p-4 md:p-5 flex flex-col gap-4 md:gap-5">
        {/* Modloader tabs */}
        <div>
          <p className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-2.5">Modloader</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {MODLOADER_OPTIONS.map((ml) => (
              <button
                key={ml.id}
                onClick={() => setModloader(ml.id)}
                className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold transition-all duration-200 relative
                  ${
                    modloader === ml.id
                      ? `${ml.bg} ${ml.color} shadow-sm scale-[1.02]`
                      : "bg-white/[0.03] border-white/[0.06] text-white/30 hover:bg-white/[0.06] hover:text-white/60"
                  }`}
              >
                {ml.id === "fabric" && (
                  <span className="absolute -top-1.5 -right-1 px-1.5 py-0.2 rounded-full bg-obsidian-500 text-[9px] font-black text-white shadow-glow">
                    OBSIDIAN
                  </span>
                )}
                {ml.id === "vanilla" && <Layers size={16} />}
                {ml.id === "fabric" && <Zap size={16} />}
                {ml.id === "forge" && <Package size={16} />}
                {ml.id === "optifine" && <RefreshCw size={16} />}
                {ml.id === "fabric" ? "Fabric (Obsidian)" : ml.label}
              </button>
            ))}
          </div>

          {modloader === "fabric" ? (
            <p className="text-[11px] text-obsidian-300/80 mt-2 flex items-center gap-1.5 bg-obsidian-500/10 border border-obsidian-500/20 px-3 py-1.5 rounded-lg">
              <Zap size={13} className="text-obsidian-400 shrink-0" />
              <span>
                <strong>Client Custom Attivo:</strong> Menu Obsidian con icone vettoriali, Editor HUD Drag & Drop,{" "}
                <strong>Xaero&apos;s Minimap</strong> e Waypoint 3D abilitati!
              </span>
            </p>
          ) : (
            <p className="text-[11px] text-amber-400/80 mt-2 flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-lg">
              <AlertTriangle size={13} className="text-amber-400 shrink-0" />
              <span>
                Modalità {selectedML?.label}: per l&apos;HUD personalizzato e Xaero&apos;s Minimap seleziona{" "}
                <strong>Fabric (Obsidian)</strong>.
              </span>
            </p>
          )}
        </div>

        {/* Quick version pills */}
        <div>
          <p className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-2.5">
            Versioni in evidenza
          </p>
          <div className="flex flex-wrap gap-2">
            {FEATURED_VERSIONS.map((v) => (
              <button
                key={v}
                onClick={() => {
                  setSelectedVersion(v);
                  setVersionOpen(false);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all duration-150
                  ${
                    selectedVersion === v
                      ? "bg-obsidian-600/40 border-obsidian-500/60 text-obsidian-200 shadow-obsidian-sm"
                      : "bg-white/[0.03] border-white/[0.07] text-white/40 hover:text-white/70 hover:bg-white/[0.06]"
                  }`}
              >
                {v === "26.3" ? "26.3 (Obsidian Mod)" : v}
              </button>
            ))}
          </div>
        </div>

        {/* Version selector dropdown */}
        <div className="relative">
          <p className="text-xs font-semibold text-white/40 uppercase tracking-widest mb-2.5">
            Versione selezionata
          </p>
          <button
            id="version-selector"
            onClick={() => setVersionOpen(!versionOpen)}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-dark-950/80 border border-obsidian-500/25 text-white hover:border-obsidian-500/50 transition-all duration-200 group"
          >
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-obsidian-400 shadow-obsidian-sm" />
              <span className="font-semibold text-sm">Minecraft {selectedVersion}</span>
              {selectedML && (
                <span className={`text-xs px-2 py-0.5 rounded-md border ${selectedML.bg} ${selectedML.color}`}>
                  {selectedML.label}
                </span>
              )}
            </div>
            <ChevronDown
              size={16}
              className={`text-white/30 group-hover:text-white/60 transition-transform duration-200 ${
                versionOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {versionOpen && (
            <div className="absolute top-full left-0 right-0 mt-2 z-50 glass-panel overflow-hidden animate-scale-in max-h-64">
              <div className="p-2 border-b border-white/[0.05]">
                <div className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/[0.04]">
                  <Search size={13} className="text-white/30 shrink-0" />
                  <input
                    type="text"
                    className="bg-transparent outline-none text-sm text-white/80 placeholder:text-white/25 w-full"
                    placeholder="Cerca versione..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              </div>
              <div className="overflow-y-auto max-h-48 p-1.5">
                {loadingVersions ? (
                  <div className="flex items-center justify-center py-6 text-white/30 text-sm gap-2">
                    <Loader2 size={15} className="spin-ring" />
                    Caricamento versioni...
                  </div>
                ) : filteredVersions.length === 0 ? (
                  <p className="text-center py-4 text-white/30 text-xs">Nessuna versione trovata</p>
                ) : (
                  filteredVersions.map((v: MCVersion) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setSelectedVersion(v.id);
                        setVersionOpen(false);
                        setSearchQuery("");
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-all duration-100 flex items-center justify-between
                        ${
                          selectedVersion === v.id
                            ? "bg-obsidian-600/30 text-obsidian-200"
                            : "text-white/60 hover:bg-white/[0.05] hover:text-white/90"
                        }`}
                    >
                      <span className="font-medium">{v.id}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-bold
                        ${v.type === "release" ? "bg-green-500/10 text-green-400" : "bg-yellow-500/10 text-yellow-400"}`}
                      >
                        {v.type}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Client Mod Badges */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <button
          onClick={() => setCurrentPage("client")}
          className="glass-card p-3.5 flex items-center justify-between text-left hover:border-obsidian-500/50 transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-obsidian-500/20 text-obsidian-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Zap size={16} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-white/90">Editor HUD & Xaero</p>
              <p className="text-[10px] text-obsidian-400 font-mono uppercase">Drag & Drop • {fpsBoost.preset}</p>
            </div>
          </div>
          <span className="text-[10px] text-white/30 group-hover:text-obsidian-300 transition-colors">Modifica →</span>
        </button>

        <button
          onClick={() => setCurrentPage("client")}
          className="glass-card p-3.5 flex items-center justify-between text-left hover:border-obsidian-500/50 transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Wifi size={16} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-white/90">Latenza Ping</p>
              <p className="text-[10px] text-sky-400 font-mono">
                {customPingEnabled ? `${customPingValue} ms (Custom)` : "Bassa Latenza"}
              </p>
            </div>
          </div>
          <span className="text-[10px] text-white/30 group-hover:text-sky-300 transition-colors">Test →</span>
        </button>

        <button
          onClick={() => setCurrentPage("waypoints")}
          className="glass-card p-3.5 flex items-center justify-between text-left hover:border-obsidian-500/50 transition-all group"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Compass size={16} />
            </div>
            <div>
              <p className="text-[11px] font-bold text-white/90">Waypoints & Mappa</p>
              <p className="text-[10px] text-purple-400 font-mono">
                {waypoints.filter((w) => w.enabled).length} Attivi su Xaero
              </p>
            </div>
          </div>
          <span className="text-[10px] text-white/30 group-hover:text-purple-300 transition-colors">Radar →</span>
        </button>
      </div>

      {/* Launch section */}
      <div className="glass-panel p-4 md:p-5">
        {(isLaunching || isRunning) && (
          <div className="mb-4 animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-white/50 truncate pr-2">{launchStatus}</p>
              {isLaunching && (
                <span className="text-xs text-obsidian-400 font-mono shrink-0">{launchProgress}%</span>
              )}
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: isRunning ? "100%" : `${launchProgress}%` }}
              />
            </div>
          </div>
        )}

        {isError && (
          <div className="mb-4 px-3 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center gap-2 animate-fade-in">
            <AlertTriangle size={14} className="text-red-400 shrink-0" />
            <p className="text-sm text-red-300/90 truncate">{launchStatus}</p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          {/* Primary Launch Button */}
          <button
            id="launch-button"
            onClick={launchGame}
            disabled={isLaunching || isRunning}
            className="btn-primary flex-1 py-3.5 md:py-4 flex items-center justify-center gap-3 text-sm md:text-base uppercase tracking-wider"
          >
            {isLaunching ? (
              <>
                <Loader2 size={20} className="spin-ring" />
                <span>Preparazione...</span>
              </>
            ) : isRunning ? (
              <>
                <CheckCircle2 size={20} />
                <span>In Esecuzione</span>
              </>
            ) : (
              <>
                <Play size={20} fill="currentColor" />
                <span>{isElectron ? "Gioca (Minecraft Java)" : "Gioca Ora (Client Custom 3D)"}</span>
              </>
            )}
          </button>

          {/* Instant 3D Web/Mobile Client Button (Also available on Desktop!) */}
          {isElectron && (
            <button
              onClick={() => launchWebClient()}
              className="px-4 py-3.5 md:py-4 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-300 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all"
              title="Avvia subito il Client 3D Mobile/Web con Controlli Frecce, Mirino e Xaero Minimap"
            >
              <Gamepad2 size={18} />
              <span>Modalità Mobile / Web 3D</span>
            </button>
          )}
        </div>

        {/* Info strip */}
        <div className="flex items-center justify-between mt-3 px-1 text-[11px] text-white/30">
          <span>{isElectron ? `RAM: ${settings.ram}GB` : "PWA Mobile & Touch Controls"}</span>
          <span>
            {selectedVersion} · {selectedML?.label}
          </span>
          <span>Mirino + Frecce Attivi</span>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
