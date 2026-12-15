import React, { useState } from "react";
import {
  Cpu,
  HardDrive,
  FolderOpen,
  Coffee,
  Save,
  CheckCircle2,
  Info,
  Gauge,
  ChevronRight,
} from "lucide-react";
import { useApp } from "../store/AppContext";

const SettingsPage: React.FC = () => {
  const { settings, updateSetting } = useApp();
  const [ram, setRam] = useState(settings.ram || 4);
  const [javaPath, setJavaPath] = useState(settings.javaPath || "");
  const [gameDir, setGameDir] = useState(settings.gameDir || "");
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    await updateSetting("ram", ram);
    await updateSetting("javaPath", javaPath);
    await updateSetting("gameDir", gameDir);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleSelectGameDir = async () => {
    try {
      const dir = await window.electronAPI.selectGameDir();
      if (dir) setGameDir(dir);
    } catch {}
  };

  const handleSelectJava = async () => {
    try {
      const jp = await window.electronAPI.selectJavaPath();
      if (jp) setJavaPath(jp);
    } catch {}
  };

  const ramColor = ram <= 2 ? "text-red-400" : ram <= 4 ? "text-yellow-400" : "text-green-400";
  const ramBg    = ram <= 2
    ? "from-red-500/20 to-red-500/5"
    : ram <= 4
    ? "from-yellow-500/20 to-yellow-500/5"
    : "from-green-500/20 to-green-500/5";

  return (
    <div className="flex flex-col h-full p-6 gap-5 animate-fade-in overflow-y-auto">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight">Impostazioni</h1>
        <p className="text-sm text-white/40 mt-0.5">Configura Java, RAM e percorsi di gioco</p>
      </div>

      {/* RAM slider */}
      <div className="glass-panel p-5">
        <div className="flex items-center gap-2 mb-4">
          <Cpu size={16} className="text-obsidian-400" />
          <h2 className="font-bold text-white">Memoria RAM</h2>
        </div>

        {/* RAM display */}
        <div className={`flex items-center justify-between mb-4 px-4 py-3 rounded-xl bg-gradient-to-r ${ramBg} border border-white/[0.06]`}>
          <div className="flex items-center gap-2">
            <Gauge size={18} className={ramColor} />
            <span className="text-sm text-white/70">Allocazione RAM</span>
          </div>
          <div className="flex items-center gap-1">
            <span className={`text-2xl font-black ${ramColor} font-mono`}>{ram}</span>
            <span className="text-sm text-white/40 font-semibold">GB</span>
          </div>
        </div>

        {/* Slider */}
        <div className="px-1">
          <input
            id="ram-slider"
            type="range"
            min={1}
            max={16}
            step={1}
            value={ram}
            onChange={(e) => setRam(Number(e.target.value))}
            className="range-slider"
            style={{
              background: `linear-gradient(to right, #7c4fff ${((ram - 1) / 15) * 100}%, rgba(255,255,255,0.08) ${((ram - 1) / 15) * 100}%)`,
            }}
          />
          {/* Tick marks */}
          <div className="flex justify-between mt-1.5 px-0.5">
            {[1, 2, 4, 6, 8, 10, 12, 16].map((val) => (
              <span
                key={val}
                className={`text-[9px] font-mono cursor-pointer transition-colors ${
                  ram === val ? "text-obsidian-400" : "text-white/20"
                }`}
                onClick={() => setRam(val)}
              >
                {val}
              </span>
            ))}
          </div>
        </div>

        {/* Warning */}
        {ram > 8 && (
          <div className="mt-3 flex items-start gap-2 px-3 py-2 rounded-lg bg-yellow-500/8 border border-yellow-500/15">
            <Info size={12} className="text-yellow-400 shrink-0 mt-0.5" />
            <p className="text-xs text-yellow-300/70">
              Allocare più RAM del disponibile può causare lag. Lascia almeno 2GB al sistema operativo.
            </p>
          </div>
        )}
      </div>

      {/* Java settings */}
      <div className="glass-panel p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Coffee size={16} className="text-obsidian-400" />
          <h2 className="font-bold text-white">Java</h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-white/40 uppercase tracking-widest mb-2">
            Percorso Java (opzionale)
          </label>
          <div className="flex gap-2">
            <input
              id="java-path-input"
              type="text"
              className="input-field flex-1"
              placeholder="Lascia vuoto per usare Java auto-rilevato"
              value={javaPath}
              onChange={(e) => setJavaPath(e.target.value)}
            />
            <button
              id="browse-java-button"
              onClick={handleSelectJava}
              className="btn-secondary px-3 py-2 shrink-0 flex items-center gap-1.5 text-sm"
            >
              <FolderOpen size={14} />
              Sfoglia
            </button>
          </div>
          <p className="text-xs text-white/30 mt-1.5">
            Obsidian rileverà Java automaticamente. Specifica manualmente per versioni custom (es. Java 8 per 1.8.9).
          </p>
        </div>
      </div>

      {/* Game directory */}
      <div className="glass-panel p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <HardDrive size={16} className="text-obsidian-400" />
          <h2 className="font-bold text-white">Cartella di Gioco</h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-white/40 uppercase tracking-widest mb-2">
            Directory .minecraft
          </label>
          <div className="flex gap-2">
            <input
              id="game-dir-input"
              type="text"
              className="input-field flex-1 font-mono text-xs"
              placeholder="%userprofile%\.obsidian-client"
              value={gameDir}
              onChange={(e) => setGameDir(e.target.value)}
            />
            <button
              id="browse-gamedir-button"
              onClick={handleSelectGameDir}
              className="btn-secondary px-3 py-2 shrink-0 flex items-center gap-1.5 text-sm"
            >
              <FolderOpen size={14} />
              Sfoglia
            </button>
          </div>
        </div>

        {/* Quick links */}
        <button
          onClick={() => { try { window.electronAPI.openGameDir(); } catch {} }}
          className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-obsidian-500/20 hover:bg-obsidian-500/5 transition-all duration-150 group"
        >
          <div className="flex items-center gap-2 text-sm text-white/50 group-hover:text-white/80">
            <FolderOpen size={14} />
            Apri cartella di gioco
          </div>
          <ChevronRight size={14} className="text-white/20 group-hover:text-white/50" />
        </button>
      </div>

      {/* Save button */}
      <button
        id="save-settings-button"
        onClick={handleSave}
        className={`btn-primary flex items-center justify-center gap-2 py-3.5 mt-auto ${
          saved ? "" : ""
        }`}
        style={saved ? { background: "linear-gradient(135deg, #16a34a, #15803d)" } : {}}
      >
        {saved ? (
          <>
            <CheckCircle2 size={18} />
            Impostazioni Salvate!
          </>
        ) : (
          <>
            <Save size={18} />
            Salva Impostazioni
          </>
        )}
      </button>
    </div>
  );
};

export default SettingsPage;
