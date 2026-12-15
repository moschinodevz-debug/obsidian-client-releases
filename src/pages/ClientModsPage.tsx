import React, { useState, useRef } from "react";
import {
  Zap,
  Wifi,
  Sliders,
  CheckCircle2,
  RefreshCw,
  Activity,
  Flame,
  Compass,
  Move,
  RotateCcw,
  Plus,
  Minus,
  Map as MapIcon,
} from "lucide-react";
import { useApp } from "../store/AppContext";
import type { HudSettings } from "../types/electron";

const DEFAULT_SERVERS = [
  { name: "CoralMC", host: "mc.coralmc.it", port: 25565, tag: "ITA" },
  { name: "Hypixel", host: "mc.hypixel.net", port: 25565, tag: "GLOBAL" },
  { name: "MinemenClub", host: "na.minemen.club", port: 25565, tag: "PVP" },
  { name: "PikaNetwork", host: "play.pikanetwork.net", port: 25565, tag: "CRACKED" },
];

const ClientModsPage: React.FC = () => {
  const {
    fpsBoost,
    updateFpsBoost,
    setFpsPreset,
    customPingEnabled,
    customPingValue,
    setCustomPing,
    hud,
    updateHud,
    resetHudLayout,
    pingServer,
    waypointKey,
    setWaypointKey,
    toggleHudKey,
    setToggleHudKey,
  } = useApp();

  const [activeTab, setActiveTab] = useState<"hud" | "fps" | "ping">("hud");
  const [serverPings, setServerPings] = useState<
    Record<string, { latency: number; testing: boolean; error?: string }>
  >({});
  const [customHost, setCustomHost] = useState("");
  const [customHostResult, setCustomHostResult] = useState<{ latency: number; error?: string } | null>(null);
  const [isTestingCustom, setIsTestingCustom] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Interactive HUD Editor state inside preview
  const [selectedModule, setSelectedModule] = useState<
    "info" | "keystrokes" | "minimap" | "compass" | "durability" | "effects"
  >("minimap");
  const [draggingModule, setDraggingModule] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ mx: number; my: number; ox: number; oy: number }>({
    mx: 0,
    my: 0,
    ox: 0,
    oy: 0,
  });

  const triggerSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleTestServer = async (host: string, port = 25565) => {
    setServerPings((prev) => ({ ...prev, [host]: { latency: -1, testing: true } }));
    const res = await pingServer(host, port);
    setServerPings((prev) => ({
      ...prev,
      [host]: { latency: res.latency, testing: false, error: res.success ? undefined : res.error },
    }));
  };

  const handleTestAllServers = async () => {
    for (const s of DEFAULT_SERVERS) {
      handleTestServer(s.host, s.port);
    }
  };

  const handleTestCustomHost = async () => {
    if (!customHost.trim()) return;
    setIsTestingCustom(true);
    setCustomHostResult(null);
    const parts = customHost.trim().split(":");
    const host = parts[0];
    const port = parts[1] ? parseInt(parts[1], 10) : 25565;
    const res = await pingServer(host, port);
    setCustomHostResult({ latency: res.latency, error: res.success ? undefined : res.error });
    setIsTestingCustom(false);
  };

  // Dragging logic for the interactive HUD preview canvas
  const startDrag = (
    mod: "info" | "keystrokes" | "minimap" | "compass" | "durability" | "effects",
    clientX: number,
    clientY: number,
    ox: number,
    oy: number
  ) => {
    setSelectedModule(mod);
    setDraggingModule(mod);
    dragStartRef.current = { mx: clientX, my: clientY, ox, oy };
  };

  const onDragMove = (clientX: number, clientY: number) => {
    if (!draggingModule || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const dx = (clientX - dragStartRef.current.mx) / rect.width;
    const dy = (clientY - dragStartRef.current.my) / rect.height;
    const nx = Math.max(0.01, Math.min(0.86, Math.round((dragStartRef.current.ox + dx) * 1000) / 1000));
    const ny = Math.max(0.01, Math.min(0.82, Math.round((dragStartRef.current.oy + dy) * 1000) / 1000));

    if (draggingModule === "info") {
      updateHud("infoX", nx);
      updateHud("infoY", ny);
    } else if (draggingModule === "keystrokes") {
      updateHud("keystrokesX", nx);
      updateHud("keystrokesY", ny);
    } else if (draggingModule === "minimap") {
      updateHud("minimapX", nx);
      updateHud("minimapY", ny);
    } else if (draggingModule === "compass") {
      updateHud("compassX", nx);
      updateHud("compassY", ny);
    } else if (draggingModule === "durability") {
      updateHud("durabilityX", nx);
      updateHud("durabilityY", ny);
    } else if (draggingModule === "effects") {
      updateHud("effectsX", nx);
      updateHud("effectsY", ny);
    }
  };

  const stopDrag = () => {
    if (draggingModule) {
      setDraggingModule(null);
      triggerSaved();
    }
  };

  const scaleKeyMap: Record<typeof selectedModule, keyof HudSettings> = {
    info: "infoScale",
    keystrokes: "keystrokesScale",
    minimap: "minimapScale",
    compass: "compassScale",
    durability: "durabilityScale",
    effects: "effectsScale",
  };

  const currentSelectedScale = (hud[scaleKeyMap[selectedModule]] as number) ?? 1.0;

  const changeSelectedScale = (delta: number) => {
    const k = scaleKeyMap[selectedModule];
    const next = Math.max(0.5, Math.min(2.0, Math.round((currentSelectedScale + delta) * 10) / 10));
    updateHud(k, next as never);
    triggerSaved();
  };

  const effectivePing = customPingEnabled ? customPingValue : 24;

  return (
    <div className="flex flex-col h-full p-4 md:p-6 gap-5 animate-fade-in overflow-y-auto pb-20 md:pb-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Zap className="text-obsidian-400" size={22} />
            Editor HUD, Xaero Minimap & Mod PvP
          </h1>
          <p className="text-xs md:text-sm text-white/40 mt-0.5">
            Trascina e ridimensiona l&apos;HUD, personalizza Xaero&apos;s Minimap e ottimizza gli FPS
          </p>
        </div>
        {savedNotice && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 text-xs font-semibold animate-fade-in">
            <CheckCircle2 size={14} /> Salvato in Gioco
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/[0.06] pb-3">
        <button
          onClick={() => setActiveTab("hud")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "hud"
              ? "bg-obsidian-500/20 text-obsidian-300 border border-obsidian-500/40 shadow-glow"
              : "text-white/40 hover:text-white/70 hover:bg-white/[0.03]"
          }`}
        >
          <Sliders size={15} />
          Editor HUD & Xaero Minimap
        </button>

        <button
          onClick={() => setActiveTab("fps")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "fps"
              ? "bg-obsidian-500/20 text-obsidian-300 border border-obsidian-500/40 shadow-glow"
              : "text-white/40 hover:text-white/70 hover:bg-white/[0.03]"
          }`}
        >
          <Flame size={15} />
          FPS Booster & JVM
        </button>

        <button
          onClick={() => setActiveTab("ping")}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "ping"
              ? "bg-obsidian-500/20 text-obsidian-300 border border-obsidian-500/40 shadow-glow"
              : "text-white/40 hover:text-white/70 hover:bg-white/[0.03]"
          }`}
        >
          <Wifi size={15} />
          Ping & Server Tester
        </button>
      </div>

      {/* TAB 1: INTERACTIVE HUD EDITOR & XAERO MINIMAP */}
      {activeTab === "hud" && (
        <div className="space-y-5 animate-fade-in">
          {/* Interactive Drag-and-Drop HUD Canvas */}
          <div className="glass-panel p-4 md:p-5 relative overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Move size={15} className="text-obsidian-400" />
                <p className="text-xs font-bold text-white uppercase tracking-wider">
                  Editor Layout HUD Interattivo (Trascina col Mouse o Touch)
                </p>
              </div>

              {/* Scale & Reset Controls for Selected HUD Element */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-white/50 font-mono">
                  Elemento: <strong className="text-obsidian-300 uppercase">{selectedModule}</strong> (
                  {currentSelectedScale.toFixed(1)}x)
                </span>
                <button
                  onClick={() => changeSelectedScale(-0.1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white border border-white/10"
                  title="Riduci grandezza"
                >
                  <Minus size={13} />
                </button>
                <button
                  onClick={() => changeSelectedScale(0.1)}
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-white border border-white/10"
                  title="Aumenta grandezza"
                >
                  <Plus size={13} />
                </button>
                <button
                  onClick={() => {
                    resetHudLayout();
                    triggerSaved();
                  }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold hover:bg-amber-500/25 transition-all"
                >
                  <RotateCcw size={12} />
                  Reset Layout
                </button>
              </div>
            </div>

            {/* Interactive Screen Canvas */}
            <div
              ref={previewRef}
              onMouseMove={(e) => draggingModule && onDragMove(e.clientX, e.clientY)}
              onMouseUp={stopDrag}
              onMouseLeave={stopDrag}
              onTouchMove={(e) => {
                if (draggingModule && e.touches[0]) {
                  onDragMove(e.touches[0].clientX, e.touches[0].clientY);
                }
              }}
              onTouchEnd={stopDrag}
              className="w-full h-64 md:h-72 rounded-xl bg-[#090b14] border border-obsidian-500/30 relative font-mono select-none overflow-hidden touch-none"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(168,85,247,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(168,85,247,0.06) 1px, transparent 1px)",
                backgroundSize: "24px 24px",
              }}
            >
              {/* Center snap guides */}
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-obsidian-500/20 pointer-events-none" />
              <div className="absolute top-1/2 left-0 right-0 h-px bg-obsidian-500/20 pointer-events-none" />

              {/* 1. Draggable Info Panel */}
              <div
                onMouseDown={(e) =>
                  startDrag("info", e.clientX, e.clientY, hud.infoX ?? 0.008, hud.infoY ?? 0.015)
                }
                onTouchStart={(e) =>
                  e.touches[0] &&
                  startDrag(
                    "info",
                    e.touches[0].clientX,
                    e.touches[0].clientY,
                    hud.infoX ?? 0.008,
                    hud.infoY ?? 0.015
                  )
                }
                style={{
                  left: `${(hud.infoX ?? 0.008) * 100}%`,
                  top: `${(hud.infoY ?? 0.015) * 100}%`,
                  transform: `scale(${hud.infoScale ?? 1.0})`,
                  transformOrigin: "top left",
                }}
                className={`absolute cursor-move rounded bg-[#0d0d16]/90 border-l-2 border-obsidian-500 px-2.5 py-1.5 text-[10px] space-y-0.5 transition-shadow ${
                  selectedModule === "info"
                    ? "ring-2 ring-obsidian-400 shadow-glow"
                    : "hover:ring-1 hover:ring-white/40"
                }`}
              >
                <p className="text-[9px] font-black text-obsidian-400">OBSIDIAN</p>
                {hud.showFps && (
                  <div className="flex justify-between gap-3">
                    <span className="text-white/50">FPS</span>
                    <span className="text-emerald-400 font-bold">240</span>
                  </div>
                )}
                {hud.showPing && (
                  <div className="flex justify-between gap-3">
                    <span className="text-white/50">Ping</span>
                    <span className="text-sky-400 font-bold">{effectivePing} ms</span>
                  </div>
                )}
                {hud.showCps && (
                  <div className="flex justify-between gap-3">
                    <span className="text-white/50">CPS</span>
                    <span className="text-white font-bold">12 | 14</span>
                  </div>
                )}
                {hud.showCoords && (
                  <div className="flex justify-between gap-3">
                    <span className="text-white/50">XYZ</span>
                    <span className="text-white">142 68 -210</span>
                  </div>
                )}
              </div>

              {/* 2. Draggable Keystrokes */}
              {hud.showKeystrokes && (
                <div
                  onMouseDown={(e) =>
                    startDrag(
                      "keystrokes",
                      e.clientX,
                      e.clientY,
                      hud.keystrokesX ?? 0.008,
                      hud.keystrokesY ?? 0.34
                    )
                  }
                  onTouchStart={(e) =>
                    e.touches[0] &&
                    startDrag(
                      "keystrokes",
                      e.touches[0].clientX,
                      e.touches[0].clientY,
                      hud.keystrokesX ?? 0.008,
                      hud.keystrokesY ?? 0.34
                    )
                  }
                  style={{
                    left: `${(hud.keystrokesX ?? 0.008) * 100}%`,
                    top: `${(hud.keystrokesY ?? 0.34) * 100}%`,
                    transform: `scale(${hud.keystrokesScale ?? 1.0})`,
                    transformOrigin: "top left",
                  }}
                  className={`absolute cursor-move p-1 rounded ${
                    selectedModule === "keystrokes"
                      ? "ring-2 ring-obsidian-400 shadow-glow"
                      : "hover:ring-1 hover:ring-white/40"
                  }`}
                >
                  <div className="grid grid-cols-3 gap-1 w-20 text-center text-[9px] font-bold">
                    <div />
                    <div className="bg-obsidian-500/80 text-white rounded py-0.5 border border-white/20">W</div>
                    <div />
                    <div className="bg-white/10 text-white rounded py-0.5 border border-white/10">A</div>
                    <div className="bg-white/10 text-white rounded py-0.5 border border-white/10">S</div>
                    <div className="bg-white/10 text-white rounded py-0.5 border border-white/10">D</div>
                  </div>
                </div>
              )}

              {/* 3. Draggable Top Compass */}
              {hud.showActiveWaypoint && (
                <div
                  onMouseDown={(e) =>
                    startDrag("compass", e.clientX, e.clientY, hud.compassX ?? 0.36, hud.compassY ?? 0.012)
                  }
                  onTouchStart={(e) =>
                    e.touches[0] &&
                    startDrag(
                      "compass",
                      e.touches[0].clientX,
                      e.touches[0].clientY,
                      hud.compassX ?? 0.36,
                      hud.compassY ?? 0.012
                    )
                  }
                  style={{
                    left: `${(hud.compassX ?? 0.36) * 100}%`,
                    top: `${(hud.compassY ?? 0.012) * 100}%`,
                    transform: `scale(${hud.compassScale ?? 1.0})`,
                    transformOrigin: "top left",
                  }}
                  className={`absolute cursor-move w-44 h-5 bg-[#0d0d16]/90 border-b-2 border-obsidian-500 flex items-center justify-between px-3 text-[9px] font-bold ${
                    selectedModule === "compass"
                      ? "ring-2 ring-obsidian-400 shadow-glow"
                      : "hover:ring-1 hover:ring-white/40"
                  }`}
                >
                  <span className="text-white/50">O</span>
                  <span className="text-white/70">NO</span>
                  <span className="text-red-400 font-black">N</span>
                  <span className="text-white/70">NE</span>
                  <span className="text-white/50">E</span>
                </div>
              )}

              {/* 4. Draggable Xaero's Minimap Preview */}
              {hud.showMinimap && (
                <div
                  onMouseDown={(e) =>
                    startDrag("minimap", e.clientX, e.clientY, hud.minimapX ?? 0.84, hud.minimapY ?? 0.02)
                  }
                  onTouchStart={(e) =>
                    e.touches[0] &&
                    startDrag(
                      "minimap",
                      e.touches[0].clientX,
                      e.touches[0].clientY,
                      hud.minimapX ?? 0.84,
                      hud.minimapY ?? 0.02
                    )
                  }
                  style={{
                    left: `${(hud.minimapX ?? 0.84) * 100}%`,
                    top: `${(hud.minimapY ?? 0.02) * 100}%`,
                    transform: `scale(${hud.minimapScale ?? 1.0})`,
                    transformOrigin: "top left",
                  }}
                  className={`absolute cursor-move flex flex-col items-center p-1 rounded ${
                    selectedModule === "minimap"
                      ? "ring-2 ring-obsidian-400 shadow-glow"
                      : "hover:ring-1 hover:ring-white/40"
                  }`}
                >
                  <div
                    className={`w-20 h-20 relative border-2 border-[#4a4e5d] shadow-[0_0_0_1px_#000] overflow-hidden ${
                      hud.minimapShape === "circle" ? "rounded-full" : ""
                    }`}
                    style={{
                      background:
                        "radial-gradient(circle at 30% 35%, #5b9e38 0%, #47752d 55%, #2a68c4 56%, #224e99 100%)",
                    }}
                  >
                    {/* Entity radar dots */}
                    {hud.minimapEntities !== false && (
                      <>
                        <span className="absolute top-4 left-5 w-1.5 h-1.5 bg-red-500 border border-black" />
                        <span className="absolute bottom-5 right-4 w-1.5 h-1.5 bg-green-400 border border-black" />
                      </>
                    )}
                    {/* Center player arrow */}
                    <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] text-white drop-shadow">
                      ▲
                    </span>
                    {/* Cardinal N */}
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 px-1 bg-black/80 text-[8px] font-black text-red-400">
                      N
                    </span>
                  </div>
                  <span className="text-[8px] text-white font-bold mt-1">142, 68, -210</span>
                  {hud.minimapBiome !== false && (
                    <span className="text-[7px] text-white/60">Plains</span>
                  )}
                </div>
              )}

              {/* 5. Draggable Durability HUD */}
              {hud.showDurability && (
                <div
                  onMouseDown={(e) =>
                    startDrag(
                      "durability",
                      e.clientX,
                      e.clientY,
                      hud.durabilityX ?? 0.92,
                      hud.durabilityY ?? 0.42
                    )
                  }
                  onTouchStart={(e) =>
                    e.touches[0] &&
                    startDrag(
                      "durability",
                      e.touches[0].clientX,
                      e.touches[0].clientY,
                      hud.durabilityX ?? 0.92,
                      hud.durabilityY ?? 0.42
                    )
                  }
                  style={{
                    left: `${(hud.durabilityX ?? 0.92) * 100}%`,
                    top: `${(hud.durabilityY ?? 0.42) * 100}%`,
                    transform: `scale(${hud.durabilityScale ?? 1.0})`,
                    transformOrigin: "top left",
                  }}
                  className={`absolute cursor-move bg-[#0d0d16]/85 px-2 py-1 rounded border border-white/10 text-[9px] space-y-0.5 ${
                    selectedModule === "durability"
                      ? "ring-2 ring-obsidian-400 shadow-glow"
                      : "hover:ring-1 hover:ring-white/40"
                  }`}
                >
                  <div className="text-emerald-400 font-bold">2031 ⚔️</div>
                  <div className="text-emerald-400 font-bold">407 🪖</div>
                </div>
              )}

              {/* 6. Draggable Potion Effects HUD */}
              {hud.showEffects && (
                <div
                  onMouseDown={(e) =>
                    startDrag("effects", e.clientX, e.clientY, hud.effectsX ?? 0.78, hud.effectsY ?? 0.42)
                  }
                  onTouchStart={(e) =>
                    e.touches[0] &&
                    startDrag(
                      "effects",
                      e.touches[0].clientX,
                      e.touches[0].clientY,
                      hud.effectsX ?? 0.78,
                      hud.effectsY ?? 0.42
                    )
                  }
                  style={{
                    left: `${(hud.effectsX ?? 0.78) * 100}%`,
                    top: `${(hud.effectsY ?? 0.42) * 100}%`,
                    transform: `scale(${hud.effectsScale ?? 1.0})`,
                    transformOrigin: "top left",
                  }}
                  className={`absolute cursor-move bg-[#0d0d16]/85 border-l-2 border-sky-400 px-2 py-1 rounded text-[9px] ${
                    selectedModule === "effects"
                      ? "ring-2 ring-obsidian-400 shadow-glow"
                      : "hover:ring-1 hover:ring-white/40"
                  }`}
                >
                  <p className="text-white font-bold leading-none">Speed II</p>
                  <p className="text-white/50 text-[8px]">01:45</p>
                </div>
              )}
            </div>
          </div>

          {/* Xaero's Minimap Dedicated Settings Panel */}
          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapIcon size={18} className="text-obsidian-400" />
                <div>
                  <p className="text-sm font-bold text-white">Impostazioni Xaero&apos;s Minimap</p>
                  <p className="text-xs text-white/40">
                    Configura rilievo 3D topografico, forma cornice, rotazione, zoom ed Entity Radar
                  </p>
                </div>
              </div>
              <span className="tag-badge text-emerald-300 border-emerald-500/30">Xaero Engine 26.3</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Shape: Square vs Circle */}
              <div className="p-3.5 glass-card flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">Forma Cornice</p>
                  <p className="text-[11px] text-white/40">Quadrata classica o Circolare</p>
                </div>
                <button
                  onClick={() => {
                    updateHud("minimapShape", hud.minimapShape === "circle" ? "square" : "circle");
                    triggerSaved();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-obsidian-500/20 border border-obsidian-500/40 text-obsidian-200 text-xs font-bold"
                >
                  {hud.minimapShape === "circle" ? "Circolare" : "Quadrata"}
                </button>
              </div>

              {/* Rotate vs North Locked */}
              <div className="p-3.5 glass-card flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">Rotazione Bussola</p>
                  <p className="text-[11px] text-white/40">Ruota col Player o Nord Fisso</p>
                </div>
                <button
                  onClick={() => {
                    updateHud("minimapRotate", !(hud.minimapRotate ?? true));
                    triggerSaved();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-obsidian-500/20 border border-obsidian-500/40 text-obsidian-200 text-xs font-bold"
                >
                  {(hud.minimapRotate ?? true) ? "Ruota col Player" : "Lock North"}
                </button>
              </div>

              {/* Zoom Level */}
              <div className="p-3.5 glass-card flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">Livello Zoom</p>
                  <p className="text-[11px] text-white/40">Ingrandimento terreno Xaero</p>
                </div>
                <select
                  value={hud.minimapZoom ?? 2}
                  onChange={(e) => {
                    updateHud("minimapZoom", parseInt(e.target.value, 10));
                    triggerSaved();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-dark-900 border border-obsidian-500/40 text-obsidian-200 text-xs font-bold"
                >
                  <option value={1}>1x (Ampio 128b)</option>
                  <option value={2}>2x (Standard Xaero)</option>
                  <option value={3}>3x (Ravvicinato)</option>
                  <option value={4}>4x (Dettaglio Max)</option>
                </select>
              </div>

              {/* Entity Radar */}
              <div className="p-3.5 glass-card flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">Entity Radar (Mob & Player)</p>
                  <p className="text-[11px] text-white/40">Puntini rossi ostili, verdi animali, ciano player</p>
                </div>
                <input
                  type="checkbox"
                  checked={hud.minimapEntities ?? true}
                  onChange={(e) => {
                    updateHud("minimapEntities", e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>

              {/* Cave Mode */}
              <div className="p-3.5 glass-card flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">Cave Mode Automatico</p>
                  <p className="text-[11px] text-white/40">Mostra tunnel sotterranei e Nether</p>
                </div>
                <input
                  type="checkbox"
                  checked={hud.minimapCaveMode ?? true}
                  onChange={(e) => {
                    updateHud("minimapCaveMode", e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>

              {/* Chunk Grid */}
              <div className="p-3.5 glass-card flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">Griglia Chunk 16x16</p>
                  <p className="text-[11px] text-white/40">Evidenzia i confini dei chunk sulla mappa</p>
                </div>
                <input
                  type="checkbox"
                  checked={hud.minimapChunkGrid ?? false}
                  onChange={(e) => {
                    updateHud("minimapChunkGrid", e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Toggle Switches */}
          <div className="glass-panel p-5 space-y-3">
            <p className="text-sm font-bold text-white mb-2">Moduli HUD da Mostrare</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { key: "showFps", label: "Contatore FPS", desc: "Mostra il frame rate in tempo reale" },
                { key: "showPing", label: "Display Ping Latenza", desc: "Mostra il ping attuale o personalizzato" },
                { key: "showCps", label: "Contatore CPS (Click per secondo)", desc: "Traccia i click sinistro e destro" },
                { key: "showCoords", label: "Coordinate & Direzione", desc: "Mostra posizione X Y Z in gioco" },
                { key: "showKeystrokes", label: "Keystrokes W-A-S-D / Frecce", desc: "Visualizzatore tasti di movimento" },
                { key: "showActiveWaypoint", label: "Bussola & Waypoint Radar", desc: "Mostra la bussola superiore e i waypoint" },
                { key: "showDurability", label: "Durabilità Equipaggiamento", desc: "Numeri e barre durabilità ad ogni oggetto" },
                { key: "showEffects", label: "Effetti Pozioni", desc: "Elenco effetti attivi con timer" },
                { key: "showMinimap", label: "Xaero's Minimap", desc: "Minimappa topografica 3D con radar entità e waypoint" },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between p-3.5 glass-card">
                  <div>
                    <p className="text-xs font-semibold text-white">{item.label}</p>
                    <p className="text-[11px] text-white/40">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(hud[item.key as keyof typeof hud])}
                    onChange={(e) => {
                      updateHud(item.key as keyof typeof hud, e.target.checked);
                      triggerSaved();
                    }}
                    className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* In-Game Hotkeys */}
          <div className="glass-panel p-5 space-y-4">
            <p className="text-sm font-bold text-white mb-2">Tasti Rapidi In-Gioco (Scorciatoie Client)</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="flex items-center justify-between p-3.5 glass-card">
                <div>
                  <p className="text-xs font-semibold text-white">Tasto Creazione Waypoint</p>
                  <p className="text-[11px] text-white/40">Apre il menu Waypoint in gioco</p>
                </div>
                <select
                  value={waypointKey}
                  onChange={(e) => {
                    setWaypointKey(e.target.value);
                    triggerSaved();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-dark-900 border border-obsidian-500/40 text-obsidian-200 text-xs font-bold focus:outline-none focus:border-obsidian-400 cursor-pointer"
                >
                  {["B", "V", "C", "N", "M", "X", "Z", "P", "K", "G", "J", "F7", "R", "U", "Y", "O"].map((k) => (
                    <option key={k} value={k}>
                      Tasto [{k}] {k === "B" ? "(Predefinito)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between p-3.5 glass-card">
                <div>
                  <p className="text-xs font-semibold text-white">Tasto Editor & Configurazione HUD</p>
                  <p className="text-[11px] text-white/40">Apre l&apos;editor trascinabile e impostazioni HUD in gioco</p>
                </div>
                <select
                  value={toggleHudKey}
                  onChange={(e) => {
                    setToggleHudKey(e.target.value);
                    triggerSaved();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-dark-900 border border-obsidian-500/40 text-obsidian-200 text-xs font-bold focus:outline-none focus:border-obsidian-400 cursor-pointer"
                >
                  {["H", "K", "L", "U", "I", "O", "P", "Y", "F6", "F7"].map((k) => (
                    <option key={k} value={k}>
                      Tasto [{k}] {k === "H" ? "(Predefinito)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FPS BOOSTER */}
      {activeTab === "fps" && (
        <div className="space-y-5 animate-fade-in">
          <div className="glass-panel p-5">
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-bold text-white">Preset Prestazioni FPS</p>
                <p className="text-xs text-white/40">Seleziona una configurazione rapida ottimizzata</p>
              </div>
              <span className="tag-badge text-obsidian-300 border-obsidian-500/30">
                Preset Attivo: {fpsBoost.preset.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <button
                onClick={() => {
                  setFpsPreset("pvp_max");
                  triggerSaved();
                }}
                className={`p-4 rounded-xl border text-left transition-all relative overflow-hidden ${
                  fpsBoost.preset === "pvp_max"
                    ? "bg-gradient-to-br from-obsidian-600/30 to-obsidian-900/40 border-obsidian-500 shadow-glow"
                    : "glass-card hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black tracking-wider uppercase text-obsidian-400">PvP Max FPS</span>
                  {fpsBoost.preset === "pvp_max" && <CheckCircle2 size={16} className="text-obsidian-400" />}
                </div>
                <p className="text-xs text-white/70 font-semibold">1280x720 • Zero Lag Spikes</p>
                <p className="text-[11px] text-white/40 mt-1">
                  Aikit G1GC, Pre-Touch RAM e ottimizzazione rendering PvP
                </p>
              </button>

              <button
                onClick={() => {
                  setFpsPreset("balanced");
                  triggerSaved();
                }}
                className={`p-4 rounded-xl border text-left transition-all ${
                  fpsBoost.preset === "balanced"
                    ? "bg-gradient-to-br from-obsidian-600/30 to-obsidian-900/40 border-obsidian-500 shadow-glow"
                    : "glass-card hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black tracking-wider uppercase text-blue-400">Bilanciato</span>
                  {fpsBoost.preset === "balanced" && <CheckCircle2 size={16} className="text-blue-400" />}
                </div>
                <p className="text-xs text-white/70 font-semibold">1080p • Qualità & Stabilità</p>
                <p className="text-[11px] text-white/40 mt-1">
                  Ottimale per monitor 1080p, modpack leggeri e texture pack
                </p>
              </button>

              <button
                onClick={() => {
                  setFpsPreset("potato");
                  triggerSaved();
                }}
                className={`p-4 rounded-xl border text-left transition-all ${
                  fpsBoost.preset === "potato"
                    ? "bg-gradient-to-br from-obsidian-600/30 to-obsidian-900/40 border-obsidian-500 shadow-glow"
                    : "glass-card hover:border-white/20"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black tracking-wider uppercase text-emerald-400">Potato PC / Mobile</span>
                  {fpsBoost.preset === "potato" && <CheckCircle2 size={16} className="text-emerald-400" />}
                </div>
                <p className="text-xs text-white/70 font-semibold">854x480 • Max Leggerezza</p>
                <p className="text-[11px] text-white/40 mt-1">
                  Adatto a dispositivi mobili, portatili leggeri o 2-4GB RAM
                </p>
              </button>
            </div>
          </div>

          <div className="glass-panel p-5 space-y-4">
            <p className="text-sm font-bold text-white">Opzioni Avanzate Garbage Collector & JVM</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-3.5 glass-card">
                <div>
                  <p className="text-xs font-semibold text-white">Algoritmo Aikit G1GC</p>
                  <p className="text-[11px] text-white/40">Elimina i micro-blocchi e cali improvvisi di frame rate</p>
                </div>
                <input
                  type="checkbox"
                  checked={fpsBoost.aikitG1GC}
                  onChange={(e) => {
                    updateFpsBoost("aikitG1GC", e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 glass-card">
                <div>
                  <p className="text-xs font-semibold text-white">Always Pre-Touch RAM</p>
                  <p className="text-[11px] text-white/40">Alloca subito la RAM per evitare stutter durante il gioco</p>
                </div>
                <input
                  type="checkbox"
                  checked={fpsBoost.alwaysPreTouch}
                  onChange={(e) => {
                    updateFpsBoost("alwaysPreTouch", e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 glass-card">
                <div>
                  <p className="text-xs font-semibold text-white">Disabilita Explicit GC</p>
                  <p className="text-[11px] text-white/40">Blocca chiamate forzate a System.gc() da parte delle mod</p>
                </div>
                <input
                  type="checkbox"
                  checked={fpsBoost.noExplicitGC}
                  onChange={(e) => {
                    updateFpsBoost("noExplicitGC", e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 glass-card">
                <div>
                  <p className="text-xs font-semibold text-white">Priorità Stack IPv4</p>
                  <p className="text-[11px] text-white/40">Risoluzione server più veloce e riduzione latenza socket</p>
                </div>
                <input
                  type="checkbox"
                  checked={fpsBoost.preferIPv4}
                  onChange={(e) => {
                    updateFpsBoost("preferIPv4", e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PING & SERVER TESTER */}
      {activeTab === "ping" && (
        <div className="space-y-5 animate-fade-in">
          <div className="glass-panel p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-bold text-white flex items-center gap-2">
                  <Wifi className="text-emerald-400" size={18} />
                  Ping Personalizzato / HUD Spoof
                </p>
                <p className="text-xs text-white/40 mt-0.5">
                  Imposta un valore di latenza fisso o personalizzato per display HUD e test
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/50">{customPingEnabled ? "Attivo" : "Disattivato"}</span>
                <input
                  type="checkbox"
                  checked={customPingEnabled}
                  onChange={(e) => {
                    setCustomPing(e.target.checked);
                    triggerSaved();
                  }}
                  className="w-4 h-4 accent-obsidian-500 cursor-pointer"
                />
              </div>
            </div>

            {customPingEnabled && (
              <div className="mt-4 pt-4 border-t border-white/[0.06] space-y-3 animate-fade-in">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/70">Valore Ping Mostrato:</span>
                  <span className="text-base font-black font-mono text-emerald-400">{customPingValue} ms</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="200"
                  value={customPingValue}
                  onChange={(e) => setCustomPing(true, parseInt(e.target.value, 10))}
                  className="w-full accent-obsidian-500 h-1.5 bg-white/10 rounded-lg cursor-pointer"
                />
              </div>
            )}
          </div>

          <div className="glass-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-white">Test Latenza Server Minecraft in Tempo Reale</p>
                <p className="text-xs text-white/40">Misura la connessione effettiva verso i server più popolari</p>
              </div>
              <button
                onClick={handleTestAllServers}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-obsidian-600/30 border border-obsidian-500/40 text-obsidian-300 text-xs font-semibold hover:bg-obsidian-600/50 transition-all"
              >
                <RefreshCw size={13} />
                Testa Tutti
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {DEFAULT_SERVERS.map((server) => {
                const info = serverPings[server.host];
                const isTesting = info?.testing;
                const latency = info?.latency;

                return (
                  <div key={server.host} className="p-3.5 glass-card flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">{server.name}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-white/40 border border-white/5">
                          {server.tag}
                        </span>
                      </div>
                      <p className="text-[11px] font-mono text-white/30">{server.host}</p>
                    </div>

                    <div className="flex items-center gap-3">
                      {isTesting ? (
                        <span className="text-xs text-white/40 animate-pulse">Ping...</span>
                      ) : latency !== undefined && latency >= 0 ? (
                        <div className="text-right">
                          <span
                            className={`text-xs font-black font-mono ${
                              latency < 45 ? "text-emerald-400" : latency < 90 ? "text-yellow-400" : "text-rose-400"
                            }`}
                          >
                            {latency} ms
                          </span>
                        </div>
                      ) : info?.error ? (
                        <span className="text-[11px] text-rose-400">Offline</span>
                      ) : null}

                      <button
                        onClick={() => handleTestServer(server.host, server.port)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition-all"
                      >
                        <RefreshCw size={13} className={isTesting ? "animate-spin" : ""} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center gap-2">
              <input
                type="text"
                placeholder="Inserisci IP server (es: mc.coralmc.it)"
                value={customHost}
                onChange={(e) => setCustomHost(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleTestCustomHost()}
                className="input-field text-xs flex-1"
              />
              <button
                onClick={handleTestCustomHost}
                disabled={isTestingCustom || !customHost.trim()}
                className="btn-primary text-xs px-4 py-2 shrink-0 flex items-center gap-1.5"
              >
                {isTestingCustom ? <RefreshCw size={13} className="animate-spin" /> : <Wifi size={13} />}
                Testa
              </button>
            </div>

            {customHostResult && (
              <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] flex items-center justify-between text-xs">
                <span className="text-white/60 font-mono">{customHost}</span>
                {customHostResult.latency >= 0 ? (
                  <span className="font-bold font-mono text-emerald-400">Risposta: {customHostResult.latency} ms</span>
                ) : (
                  <span className="font-bold text-rose-400">Errore: {customHostResult.error}</span>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientModsPage;
