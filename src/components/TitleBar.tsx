import React from "react";
import { Minus, Square, X, Maximize2, Download, Gamepad2 } from "lucide-react";
import { useApp } from "../store/AppContext";

const TitleBar: React.FC = () => {
  const { isElectron, canInstallPwa, triggerPwaInstall, launchWebClient } = useApp();

  const handleMinimize = () => {
    try {
      window.electronAPI?.minimize();
    } catch {}
  };
  const handleMaximize = () => {
    try {
      if (window.electronAPI?.maximize) {
        window.electronAPI.maximize();
      } else if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {}
  };
  const handleClose = () => {
    try {
      window.electronAPI?.close();
    } catch {}
  };

  return (
    <div className="titlebar flex items-center justify-between h-10 px-3 md:px-4 bg-black/40 border-b border-white/5 select-none shrink-0">
      {/* Left: Crystal Logo + name */}
      <div className="flex items-center gap-2 no-drag">
        <img src="./logo.png" alt="Obsidian" className="w-6 h-6 object-contain" />
        <span className="text-xs font-bold text-white/80 tracking-widest uppercase">
          Obsidian Client
        </span>
        <span className="text-[10px] text-obsidian-400/80 ml-1 font-mono">26.3 PWA</span>
      </div>

      <div className="flex-1" />

      {/* Right: Controls */}
      <div className="flex items-center gap-1.5 no-drag">
        <button
          onClick={() => launchWebClient()}
          className="px-2.5 py-1 rounded-lg bg-obsidian-500/20 hover:bg-obsidian-500/35 border border-obsidian-500/40 text-obsidian-300 text-[11px] font-bold flex items-center gap-1 transition-all"
          title="Avvia Minecraft 3D Mobile / Web"
        >
          <Gamepad2 size={13} />
          <span className="hidden sm:inline">Gioca 3D</span>
        </button>

        {canInstallPwa && (
          <button
            onClick={triggerPwaInstall}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold flex items-center gap-1 transition-all"
          >
            <Download size={12} />
            <span className="hidden sm:inline">Installa</span>
          </button>
        )}

        <button
          onClick={handleMaximize}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all"
          title="Schermo Intero"
        >
          {isElectron ? <Square size={11} /> : <Maximize2 size={13} />}
        </button>

        {isElectron && (
          <>
            <button
              onClick={handleMinimize}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all"
              aria-label="Minimize"
            >
              <Minus size={13} />
            </button>
            <button
              onClick={handleClose}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-white/40 hover:text-red-400 hover:bg-red-500/15 transition-all"
              aria-label="Close"
            >
              <X size={14} />
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default TitleBar;
