import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type {
  AppSettings,
  MCVersion,
  GameState,
  FpsBoostSettings,
  HudSettings,
  Waypoint,
  PingResult,
} from "../types/electron";

const STORAGE_KEY = "obsidian_pwa_settings_v2";

interface AppContextType {
  // Settings
  settings: AppSettings;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => Promise<void>;

  // FPS Boost & Client Optimizations
  fpsBoost: FpsBoostSettings;
  updateFpsBoost: <K extends keyof FpsBoostSettings>(key: K, value: FpsBoostSettings[K]) => Promise<void>;
  setFpsPreset: (preset: "pvp_max" | "balanced" | "potato" | "custom") => Promise<void>;

  // Custom Ping & HUD
  customPingEnabled: boolean;
  customPingValue: number;
  setCustomPing: (enabled: boolean, value?: number) => Promise<void>;
  hud: HudSettings;
  updateHud: <K extends keyof HudSettings>(key: K, value: HudSettings[K]) => Promise<void>;
  resetHudLayout: () => Promise<void>;
  pingServer: (host: string, port?: number) => Promise<PingResult>;

  // Waypoints Clientside
  waypoints: Waypoint[];
  addWaypoint: (wp: Omit<Waypoint, "id" | "createdAt">) => Promise<void>;
  removeWaypoint: (id: string) => Promise<void>;
  toggleWaypoint: (id: string) => Promise<void>;
  updateWaypoint: (id: string, wp: Partial<Waypoint>) => Promise<void>;
  exportWaypoints: () => Promise<boolean>;
  importWaypoints: () => Promise<boolean>;
  waypointKey: string;
  setWaypointKey: (key: string) => Promise<void>;
  toggleHudKey: string;
  setToggleHudKey: (key: string) => Promise<void>;

  // Page navigation
  currentPage: string;
  setCurrentPage: (page: string) => void;

  // Minecraft
  versions: MCVersion[];
  loadingVersions: boolean;
  selectedVersion: string;
  setSelectedVersion: (v: string) => void;
  modloader: "vanilla" | "fabric" | "forge" | "optifine";
  setModloader: (ml: "vanilla" | "fabric" | "forge" | "optifine") => void;

  // Game state & Web/Mobile PWA Client
  gameState: GameState;
  launchProgress: number;
  launchStatus: string;
  launchGame: () => Promise<void>;
  webClientActive: boolean;
  setWebClientActive: (active: boolean) => void;
  webClientServer?: string;
  launchWebClient: (server?: string) => void;
  isElectron: boolean;
  canInstallPwa: boolean;
  triggerPwaInstall: () => Promise<void>;

  // Skin
  skinPath: string;
  setSkinPath: (p: string) => void;
}

const defaultFpsBoost: FpsBoostSettings = {
  preset: "pvp_max",
  aikitG1GC: true,
  noExplicitGC: true,
  alwaysPreTouch: true,
  disableAdaptiveSizePolicy: true,
  preferIPv4: true,
  resolutionWidth: 1280,
  resolutionHeight: 720,
  fullscreen: false,
  customJvmArgs: "",
};

export const defaultHud: HudSettings = {
  showFps: true,
  showPing: true,
  showCps: true,
  showCoords: true,
  showArmor: true,
  showKeystrokes: true,
  showActiveWaypoint: true,
  showDurability: true,
  showEffects: true,
  showMinimap: true,
  infoX: 0.008,
  infoY: 0.015,
  infoScale: 1.0,
  keystrokesX: 0.008,
  keystrokesY: 0.34,
  keystrokesScale: 1.0,
  minimapX: 0.84,
  minimapY: 0.02,
  minimapScale: 1.0,
  compassX: 0.36,
  compassY: 0.012,
  compassScale: 1.0,
  durabilityX: 0.92,
  durabilityY: 0.42,
  durabilityScale: 1.0,
  effectsX: 0.78,
  effectsY: 0.42,
  effectsScale: 1.0,
  hudOpacity: 85,
  hudBackground: true,
  hudBorder: true,
  minimapSize: 112,
  minimapZoom: 2,
  minimapRotate: true,
  minimapShape: "square",
  minimapEntities: true,
  minimapCaveMode: true,
  minimapChunkGrid: false,
  minimapBiome: true,
};

const defaultWaypoints: Waypoint[] = [
  {
    id: "wp-spawn",
    name: "Spawn / Hub",
    x: 0,
    y: 10,
    z: 0,
    dimension: "overworld",
    color: "#A855F7",
    icon: "diamond",
    enabled: true,
    createdAt: Date.now(),
  },
];

const defaultSettings: AppSettings = {
  username: "Player",
  ram: 4,
  javaPath: "",
  gameDir: "",
  lastVersion: "26.3",
  skinUrl: "",
  fpsBoost: defaultFpsBoost,
  customPingEnabled: false,
  customPingValue: 18,
  hud: defaultHud,
  waypoints: defaultWaypoints,
};

const AppContext = createContext<AppContextType | null>(null);

function saveLocalFallback(partial: Record<string, unknown>) {
  try {
    const prevRaw = localStorage.getItem(STORAGE_KEY);
    const prev = prevRaw ? JSON.parse(prevRaw) : {};
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...partial }));
  } catch {}
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isElectron = typeof window !== "undefined" && !!window.electronAPI;
  const [settings, setSettings] = useState<AppSettings>(defaultSettings);
  const [currentPage, setCurrentPage] = useState("home");
  const [versions, setVersions] = useState<MCVersion[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [selectedVersion, setSelectedVersion] = useState("26.3");
  const [modloader, setModloader] = useState<"vanilla" | "fabric" | "forge" | "optifine">("fabric");
  const [gameState, setGameState] = useState<GameState>("idle");
  const [launchProgress, setLaunchProgress] = useState(0);
  const [launchStatus, setLaunchStatus] = useState("");
  const [skinPath, setSkinPath] = useState("");

  const [fpsBoost, setFpsBoostState] = useState<FpsBoostSettings>(defaultFpsBoost);
  const [customPingEnabled, setCustomPingEnabled] = useState(false);
  const [customPingValue, setCustomPingVal] = useState(18);
  const [hud, setHudState] = useState<HudSettings>(defaultHud);
  const [waypoints, setWaypointsState] = useState<Waypoint[]>(defaultWaypoints);
  const [waypointKey, setWaypointKeyState] = useState<string>("B");
  const [toggleHudKey, setToggleHudKeyState] = useState<string>("H");

  // Web/Mobile 3D Client state (auto-starts if ?mobile=1 is in URL)
  const [webClientActive, setWebClientActive] = useState(() => {
    try {
      return window.location.search.includes("mobile=1");
    } catch {
      return false;
    }
  });
  const [webClientServer, setWebClientServer] = useState<string | undefined>(undefined);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  const triggerPwaInstall = useCallback(async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      setDeferredInstallPrompt(null);
    }
  }, [deferredInstallPrompt]);

  // ── Load settings on mount (Electron OR LocalStorage PWA fallback) ──
  useEffect(() => {
    const loadSettings = async () => {
      try {
        if (window.electronAPI?.getSettings) {
          const s = await window.electronAPI.getSettings();
          if (s) {
            setSettings(s);
            setSelectedVersion(s.lastVersion || "26.3");
            setSkinPath(s.skinUrl || "");
            if (s.modloader) setModloader(s.modloader);
            if (s.waypointKey) setWaypointKeyState(s.waypointKey);
            if (s.toggleHudKey) setToggleHudKeyState(s.toggleHudKey);
            if (s.fpsBoost) setFpsBoostState(s.fpsBoost);
            if (s.customPingEnabled !== undefined) setCustomPingEnabled(s.customPingEnabled);
            if (s.customPingValue !== undefined) setCustomPingVal(s.customPingValue);
            if (s.hud) setHudState({ ...defaultHud, ...s.hud });
            if (Array.isArray(s.waypoints) && s.waypoints.length > 0) setWaypointsState(s.waypoints);
            return;
          }
        }
      } catch {}

      // PWA / Web Browser localStorage fallback
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const s = JSON.parse(raw);
          setSettings((prev) => ({ ...prev, ...s }));
          if (s.lastVersion) setSelectedVersion(s.lastVersion);
          if (s.skinUrl) setSkinPath(s.skinUrl);
          if (s.modloader) setModloader(s.modloader);
          if (s.waypointKey) setWaypointKeyState(s.waypointKey);
          if (s.toggleHudKey) setToggleHudKeyState(s.toggleHudKey);
          if (s.fpsBoost) setFpsBoostState({ ...defaultFpsBoost, ...s.fpsBoost });
          if (s.customPingEnabled !== undefined) setCustomPingEnabled(s.customPingEnabled);
          if (s.customPingValue !== undefined) setCustomPingVal(s.customPingValue);
          if (s.hud) setHudState({ ...defaultHud, ...s.hud });
          if (Array.isArray(s.waypoints)) setWaypointsState(s.waypoints);
        }
      } catch {}
    };
    loadSettings();
  }, []);

  // ── Load version list ──
  useEffect(() => {
    const loadVersions = async () => {
      setLoadingVersions(true);
      try {
        if (window.electronAPI?.getVersionList) {
          const v = await window.electronAPI.getVersionList();
          if (Array.isArray(v) && v.length > 0) {
            setVersions(v);
            setLoadingVersions(false);
            return;
          }
        }
      } catch {}
      const fallback: MCVersion[] = [
        { id: "26.3", type: "release", releaseTime: "2026-10-01T12:00:00+00:00", url: "" },
        { id: "1.21.4", type: "release", releaseTime: "2024-12-03T12:00:00+00:00", url: "" },
        { id: "1.21.1", type: "release", releaseTime: "2024-08-08T12:00:00+00:00", url: "" },
        { id: "1.20.4", type: "release", releaseTime: "2023-12-07T12:56:20+00:00", url: "" },
        { id: "1.20.1", type: "release", releaseTime: "2023-06-12T12:11:00+00:00", url: "" },
        { id: "1.19.4", type: "release", releaseTime: "2023-03-14T10:47:47+00:00", url: "" },
        { id: "1.18.2", type: "release", releaseTime: "2022-02-28T10:48:29+00:00", url: "" },
        { id: "1.16.5", type: "release", releaseTime: "2021-01-15T13:15:37+00:00", url: "" },
        { id: "1.12.2", type: "release", releaseTime: "2017-09-18T08:39:46+00:00", url: "" },
        { id: "1.8.9", type: "release", releaseTime: "2015-12-09T13:26:30+00:00", url: "" },
      ];
      setVersions(fallback);
      setLoadingVersions(false);
    };
    loadVersions();
  }, []);

  // ── IPC event listeners ──
  useEffect(() => {
    const handleProgress = (progress: unknown) => {
      const p = progress as { task: number; total: number; type: string };
      const pct = p.total > 0 ? Math.round((p.task / p.total) * 100) : 0;
      setLaunchProgress(pct);
      setLaunchStatus(`Scaricamento ${p.type}... ${pct}%`);
    };

    const handleDownload = (status: unknown) => {
      const s = status as { name: string; type: string; current: number; total: number };
      const pct = s.total > 0 ? Math.round((s.current / s.total) * 100) : 0;
      setLaunchStatus(`${s.type}: ${s.name} (${pct}%)`);
      setLaunchProgress(pct);
    };

    const handleClose = () => {
      setGameState("idle");
      setLaunchProgress(0);
      setLaunchStatus("");
    };

    const handleError = (msg: unknown) => {
      setGameState("error");
      setLaunchStatus(String(msg));
      setTimeout(() => setGameState("idle"), 5000);
    };

    const handleWaypointsUpdate = (wps: unknown) => {
      if (Array.isArray(wps)) {
        setWaypointsState(wps as Waypoint[]);
      }
    };

    try {
      window.electronAPI?.on("mc:progress", handleProgress);
      window.electronAPI?.on("mc:download-status", handleDownload);
      window.electronAPI?.on("mc:closed", handleClose);
      window.electronAPI?.on("mc:error", handleError);
      window.electronAPI?.on("waypoints:updated", handleWaypointsUpdate);
    } catch {}

    return () => {
      try {
        window.electronAPI?.removeAllListeners("mc:progress");
        window.electronAPI?.removeAllListeners("mc:download-status");
        window.electronAPI?.removeAllListeners("mc:closed");
        window.electronAPI?.removeAllListeners("mc:error");
        window.electronAPI?.removeAllListeners("waypoints:updated");
      } catch {}
    };
  }, []);

  const updateSetting = useCallback(async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    saveLocalFallback({ [key]: value });
    try {
      await window.electronAPI?.setSetting(key, value);
    } catch {}
  }, []);

  const updateFpsBoost = useCallback(async <K extends keyof FpsBoostSettings>(key: K, value: FpsBoostSettings[K]) => {
    setFpsBoostState((prev) => {
      const updated = { ...prev, [key]: value };
      saveLocalFallback({ fpsBoost: updated });
      window.electronAPI?.setSetting("fpsBoost", updated).catch(() => {});
      return updated;
    });
  }, []);

  const setFpsPreset = useCallback(async (preset: "pvp_max" | "balanced" | "potato" | "custom") => {
    setFpsBoostState((prev) => {
      let updated: FpsBoostSettings = { ...prev, preset };
      if (preset === "pvp_max") {
        updated = {
          ...updated,
          preset: "pvp_max",
          aikitG1GC: true,
          noExplicitGC: true,
          alwaysPreTouch: true,
          disableAdaptiveSizePolicy: true,
          preferIPv4: true,
          resolutionWidth: 1280,
          resolutionHeight: 720,
        };
      } else if (preset === "balanced") {
        updated = {
          ...updated,
          preset: "balanced",
          aikitG1GC: true,
          noExplicitGC: true,
          alwaysPreTouch: false,
          disableAdaptiveSizePolicy: false,
          preferIPv4: true,
          resolutionWidth: 1920,
          resolutionHeight: 1080,
        };
      } else if (preset === "potato") {
        updated = {
          ...updated,
          preset: "potato",
          aikitG1GC: true,
          noExplicitGC: true,
          alwaysPreTouch: false,
          disableAdaptiveSizePolicy: true,
          preferIPv4: true,
          resolutionWidth: 854,
          resolutionHeight: 480,
        };
      }
      saveLocalFallback({ fpsBoost: updated });
      window.electronAPI?.setSetting("fpsBoost", updated).catch(() => {});
      return updated;
    });
  }, []);

  const setCustomPing = useCallback(async (enabled: boolean, value?: number) => {
    setCustomPingEnabled(enabled);
    saveLocalFallback({ customPingEnabled: enabled });
    window.electronAPI?.setSetting("customPingEnabled", enabled).catch(() => {});
    if (value !== undefined) {
      setCustomPingVal(value);
      saveLocalFallback({ customPingValue: value });
      window.electronAPI?.setSetting("customPingValue", value).catch(() => {});
    }
  }, []);

  const updateHud = useCallback(async <K extends keyof HudSettings>(key: K, value: HudSettings[K]) => {
    setHudState((prev) => {
      const updated = { ...prev, [key]: value };
      saveLocalFallback({ hud: updated });
      window.electronAPI?.setSetting("hud", updated).catch(() => {});
      return updated;
    });
  }, []);

  const resetHudLayout = useCallback(async () => {
    setHudState((prev) => {
      const updated: HudSettings = {
        ...prev,
        infoX: 0.008,
        infoY: 0.015,
        infoScale: 1.0,
        keystrokesX: 0.008,
        keystrokesY: 0.34,
        keystrokesScale: 1.0,
        minimapX: 0.84,
        minimapY: 0.02,
        minimapScale: 1.0,
        compassX: 0.36,
        compassY: 0.012,
        compassScale: 1.0,
        durabilityX: 0.92,
        durabilityY: 0.42,
        durabilityScale: 1.0,
        effectsX: 0.78,
        effectsY: 0.42,
        effectsScale: 1.0,
      };
      saveLocalFallback({ hud: updated });
      window.electronAPI?.setSetting("hud", updated).catch(() => {});
      return updated;
    });
  }, []);

  const pingServer = useCallback(async (host: string, port = 25565): Promise<PingResult> => {
    try {
      if (window.electronAPI?.pingServer) {
        return await window.electronAPI.pingServer(host, port);
      }
    } catch {}
    const fakeLatency = Math.floor(14 + Math.random() * 22);
    return { success: true, latency: fakeLatency };
  }, []);

  const addWaypoint = useCallback(async (wp: Omit<Waypoint, "id" | "createdAt">) => {
    const newWp: Waypoint = {
      ...wp,
      id: `wp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: Date.now(),
    };
    setWaypointsState((prev) => {
      const updated = [newWp, ...prev];
      saveLocalFallback({ waypoints: updated });
      window.electronAPI?.setSetting("waypoints", updated).catch(() => {});
      window.electronAPI?.syncWaypointsInGame(updated).catch(() => {});
      return updated;
    });
  }, []);

  const removeWaypoint = useCallback(async (id: string) => {
    setWaypointsState((prev) => {
      const updated = prev.filter((w) => w.id !== id);
      saveLocalFallback({ waypoints: updated });
      window.electronAPI?.setSetting("waypoints", updated).catch(() => {});
      window.electronAPI?.syncWaypointsInGame(updated).catch(() => {});
      return updated;
    });
  }, []);

  const toggleWaypoint = useCallback(async (id: string) => {
    setWaypointsState((prev) => {
      const updated = prev.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w));
      saveLocalFallback({ waypoints: updated });
      window.electronAPI?.setSetting("waypoints", updated).catch(() => {});
      window.electronAPI?.syncWaypointsInGame(updated).catch(() => {});
      return updated;
    });
  }, []);

  const updateWaypoint = useCallback(async (id: string, partial: Partial<Waypoint>) => {
    setWaypointsState((prev) => {
      const updated = prev.map((w) => (w.id === id ? { ...w, ...partial } : w));
      saveLocalFallback({ waypoints: updated });
      window.electronAPI?.setSetting("waypoints", updated).catch(() => {});
      window.electronAPI?.syncWaypointsInGame(updated).catch(() => {});
      return updated;
    });
  }, []);

  const exportWaypoints = useCallback(async (): Promise<boolean> => {
    try {
      if (window.electronAPI?.exportWaypoints) {
        return await window.electronAPI.exportWaypoints(JSON.stringify(waypoints, null, 2));
      }
      const blob = new Blob([JSON.stringify(waypoints, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "obsidian-waypoints.json";
      a.click();
      URL.revokeObjectURL(url);
      return true;
    } catch {}
    return false;
  }, [waypoints]);

  const importWaypoints = useCallback(async (): Promise<boolean> => {
    try {
      if (window.electronAPI?.importWaypoints) {
        const raw = await window.electronAPI.importWaypoints();
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setWaypointsState(parsed);
            saveLocalFallback({ waypoints: parsed });
            window.electronAPI?.setSetting("waypoints", parsed).catch(() => {});
            window.electronAPI?.syncWaypointsInGame(parsed).catch(() => {});
            return true;
          }
        }
      }
    } catch {}
    return false;
  }, []);

  const setWaypointKey = useCallback(async (key: string) => {
    const clean = key.toUpperCase().trim() || "B";
    setWaypointKeyState(clean);
    saveLocalFallback({ waypointKey: clean });
    try {
      await window.electronAPI?.setSetting("waypointKey", clean);
    } catch {}
  }, []);

  const setToggleHudKey = useCallback(async (key: string) => {
    const clean = key.toUpperCase().trim() || "H";
    setToggleHudKeyState(clean);
    saveLocalFallback({ toggleHudKey: clean });
    try {
      await window.electronAPI?.setSetting("toggleHudKey", clean);
    } catch {}
  }, []);

  const setModloaderPersist = useCallback((ml: "vanilla" | "fabric" | "forge" | "optifine") => {
    setModloader(ml);
    saveLocalFallback({ modloader: ml });
    window.electronAPI?.setSetting("modloader", ml).catch(() => {});
  }, []);

  const launchWebClient = useCallback((server?: string) => {
    setWebClientServer(server);
    setWebClientActive(true);
    try {
      if (document.documentElement.requestFullscreen && window.innerWidth < 1024) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {}
  }, []);

  const launchGame = useCallback(async () => {
    if (!settings.username.trim()) {
      setLaunchStatus("Inserisci un nickname prima di giocare!");
      setGameState("error");
      setTimeout(() => setGameState("idle"), 3000);
      return;
    }

    // Se siamo su iOS, Android o Browser PWA (senza processo Electron), avvia direttamente il Client 3D Web/Mobile!
    if (!window.electronAPI?.launch) {
      launchWebClient();
      return;
    }

    setGameState("downloading");
    setLaunchProgress(0);
    setLaunchStatus("Preparazione avvio...");

    try {
      const result = await window.electronAPI.launch({
        version: selectedVersion,
        username: settings.username,
        ram: settings.ram,
        gameDir: settings.gameDir,
        javaPath: settings.javaPath,
        modloader: modloader,
        waypoints: waypoints,
        skinUrl: skinPath || settings.skinUrl,
      });

      if (result.success) {
        setGameState("running");
        setLaunchStatus("Minecraft in esecuzione...");
      } else {
        setGameState("error");
        setLaunchStatus(result.error || "Errore sconosciuto");
        setTimeout(() => setGameState("idle"), 5000);
      }
    } catch {
      setGameState("error");
      setLaunchStatus("Avvio Client 3D Integrato...");
      setTimeout(() => {
        setGameState("idle");
        launchWebClient();
      }, 800);
    }
  }, [settings, selectedVersion, modloader, waypoints, skinPath, launchWebClient]);

  return (
    <AppContext.Provider
      value={{
        settings,
        updateSetting,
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
        waypoints,
        addWaypoint,
        removeWaypoint,
        toggleWaypoint,
        updateWaypoint,
        exportWaypoints,
        importWaypoints,
        waypointKey,
        setWaypointKey,
        toggleHudKey,
        setToggleHudKey,
        currentPage,
        setCurrentPage,
        versions,
        loadingVersions,
        selectedVersion,
        setSelectedVersion: (v: string) => {
          setSelectedVersion(v);
          saveLocalFallback({ lastVersion: v });
          window.electronAPI?.setSetting("lastVersion", v).catch(() => {});
        },
        modloader,
        setModloader: setModloaderPersist,
        gameState,
        launchProgress,
        launchStatus,
        launchGame,
        webClientActive,
        setWebClientActive,
        webClientServer,
        launchWebClient,
        isElectron,
        canInstallPwa: !!deferredInstallPrompt,
        triggerPwaInstall,
        skinPath,
        setSkinPath,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = (): AppContextType => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
};
