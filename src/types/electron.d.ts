export interface Waypoint {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  dimension: "overworld" | "nether" | "end";
  color: string;
  icon: string;
  enabled: boolean;
  createdAt: number;
}

export interface FpsBoostSettings {
  preset: "pvp_max" | "balanced" | "potato" | "custom";
  aikitG1GC: boolean;
  noExplicitGC: boolean;
  alwaysPreTouch: boolean;
  disableAdaptiveSizePolicy: boolean;
  preferIPv4: boolean;
  resolutionWidth: number;
  resolutionHeight: number;
  fullscreen: boolean;
  customJvmArgs: string;
}

export interface HudSettings {
  showFps: boolean;
  showPing: boolean;
  showCps: boolean;
  showCoords: boolean;
  showArmor: boolean;
  showKeystrokes: boolean;
  showActiveWaypoint: boolean;
  showDurability: boolean;
  showEffects: boolean;
  showMinimap: boolean;

  // Posizioni (normalizzate 0.0 -> 1.0) e scale (0.5 -> 2.2)
  infoX?: number;
  infoY?: number;
  infoScale?: number;
  keystrokesX?: number;
  keystrokesY?: number;
  keystrokesScale?: number;
  minimapX?: number;
  minimapY?: number;
  minimapScale?: number;
  compassX?: number;
  compassY?: number;
  compassScale?: number;
  durabilityX?: number;
  durabilityY?: number;
  durabilityScale?: number;
  effectsX?: number;
  effectsY?: number;
  effectsScale?: number;

  // Stile e Xaero Minimap
  hudOpacity?: number;
  hudBackground?: boolean;
  hudBorder?: boolean;
  minimapSize?: number;
  minimapZoom?: number;
  minimapRotate?: boolean;
  minimapShape?: "square" | "circle";
  minimapEntities?: boolean;
  minimapCaveMode?: boolean;
  minimapChunkGrid?: boolean;
  minimapBiome?: boolean;
}

export interface AppSettings {
  username: string;
  ram: number;
  javaPath: string;
  gameDir: string;
  lastVersion: string;
  skinUrl: string;
  modloader?: "vanilla" | "fabric" | "forge" | "optifine";
  waypointKey?: string;
  toggleHudKey?: string;
  toggleWaypointsKey?: string;
  zoomKey?: string;
  // Client Features
  fpsBoost?: FpsBoostSettings;
  customPingEnabled?: boolean;
  customPingValue?: number;
  hud?: HudSettings;
  waypoints?: Waypoint[];
}

export interface MCVersion {
  id: string;
  type: "release" | "snapshot" | "old_beta" | "old_alpha";
  releaseTime: string;
  url: string;
}

export interface LaunchProgress {
  type: string;
  task: number;
  total: number;
}

export interface DownloadStatus {
  name: string;
  type: string;
  current: number;
  total: number;
}

export interface ModrinthProject {
  project_id: string;
  project_type: "mod" | "resourcepack" | "shader";
  slug: string;
  author: string;
  title: string;
  description: string;
  categories: string[];
  display_categories?: string[];
  versions: string[];
  downloads: number;
  follows: number;
  icon_url: string;
  client_side: string;
  server_side: string;
}

export interface ModrinthVersionFile {
  hashes: { sha1: string; sha512: string };
  url: string;
  filename: string;
  primary: boolean;
  size: number;
}

export interface ModrinthDependency {
  version_id: string | null;
  project_id: string | null;
  file_name: string | null;
  dependency_type: "required" | "optional" | "incompatible" | "embedded";
  project_name?: string;
}

export interface ModrinthVersion {
  id: string;
  project_id: string;
  author_id: string;
  name: string;
  version_number: string;
  game_versions: string[];
  loaders: string[];
  version_type: "release" | "beta" | "alpha";
  files: ModrinthVersionFile[];
  dependencies: ModrinthDependency[];
}

export interface InstalledItem {
  name: string;
  type: "mod" | "resourcepack" | "shader";
  size: number;
  enabled: boolean;
  mtime: number;
}

export interface LaunchOptions {
  version: string;
  username: string;
  ram: number;
  gameDir?: string;
  javaPath?: string;
  modloader?: "vanilla" | "fabric" | "forge" | "optifine";
  waypoints?: Waypoint[];
  skinUrl?: string;
}

export interface LaunchResult {
  success: boolean;
  error?: string;
}

export interface PingResult {
  success: boolean;
  latency: number;
  error?: string;
}

export type GameState =
  | "idle"
  | "downloading"
  | "launching"
  | "running"
  | "error";

export interface ElectronAPI {
  minimize: () => void;
  maximize: () => void;
  close: () => void;
  getSettings: () => Promise<AppSettings>;
  setSetting: (key: keyof AppSettings, value: unknown) => Promise<boolean>;
  setSettings: (settings: Partial<AppSettings>) => Promise<boolean>;
  selectGameDir: () => Promise<string | null>;
  selectJavaPath: () => Promise<string | null>;
  selectSkin: () => Promise<string | null>;
  getVersionList: () => Promise<MCVersion[]>;
  launch: (options: LaunchOptions) => Promise<LaunchResult>;
  pingServer: (host: string, port?: number) => Promise<PingResult>;
  exportWaypoints: (data: string) => Promise<boolean>;
  importWaypoints: () => Promise<string | null>;

  // Modrinth & Mods Management
  searchModrinth: (query: string, type: "mod" | "resourcepack" | "shader", gameVersion?: string) => Promise<ModrinthProject[]>;
  getModrinthVersions: (projectIdOrSlug: string, gameVersion?: string, loader?: string) => Promise<ModrinthVersion[]>;
  getModrinthProject: (projectIdOrSlug: string) => Promise<ModrinthProject | null>;
  listInstalledItems: () => Promise<InstalledItem[]>;
  installModrinthFile: (url: string, filename: string, type: "mod" | "resourcepack" | "shader") => Promise<{ success: boolean; error?: string }>;
  deleteInstalledItem: (name: string, type: "mod" | "resourcepack" | "shader") => Promise<boolean>;
  toggleInstalledMod: (name: string) => Promise<boolean>;

  // Skin local sync
  saveSkinFile: (skinPathOrDataUrl: string, username: string) => Promise<{ success: boolean; path?: string }>;

  // Waypoints in-game sync
  syncWaypointsInGame: (waypoints: Waypoint[]) => Promise<boolean>;

  openExternal: (url: string) => void;
  openGameDir: () => void;
  on: (channel: string, callback: (...args: unknown[]) => void) => void;
  off: (channel: string, callback: (...args: unknown[]) => void) => void;
  removeAllListeners: (channel: string) => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}
