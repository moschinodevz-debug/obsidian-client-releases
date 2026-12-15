import { app, BrowserWindow, ipcMain, dialog, shell, desktopCapturer } from "electron";
import path from "path";
import fs from "fs";
import os from "os";
import net from "net";
import http from "http";
import { spawn, exec, type ChildProcessWithoutNullStreams } from "child_process";
import axios from "axios";
import { Client, Authenticator } from "minecraft-launcher-core";
import Store from "electron-store";

// ─── Types ──────────────────────────────────────────────────────────────────
interface LaunchOptions {
  version: string;
  username: string;
  ram: number; // in GB
  gameDir?: string;
  javaPath?: string;
  modloader?: "vanilla" | "fabric" | "forge" | "optifine";
  waypoints?: Waypoint[];
  skinUrl?: string;
}

interface Waypoint {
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

interface FpsBoostSettings {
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

interface HudSettings {
  showFps: boolean;
  showPing: boolean;
  showCps: boolean;
  showCoords: boolean;
  showArmor: boolean;
  showKeystrokes: boolean;
  showActiveWaypoint: boolean;
  showDurability?: boolean;
  showEffects?: boolean;
  showMinimap?: boolean;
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

interface AppSettings {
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
  fpsBoost: FpsBoostSettings;
  customPingEnabled: boolean;
  customPingValue: number;
  hud: HudSettings;
  waypoints: Waypoint[];
}

// ─── Store ───────────────────────────────────────────────────────────────────
const store = new Store<AppSettings>({
  defaults: {
    username: "Player",
    ram: 4,
    javaPath: "",
    gameDir: path.join(os.homedir(), ".obsidian-client"),
    lastVersion: "1.20.4",
    skinUrl: "",
    modloader: "fabric",
    waypointKey: "B",
    toggleHudKey: "H",
    toggleWaypointsKey: "J",
    fpsBoost: {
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
    },
    customPingEnabled: false,
    customPingValue: 18,
    hud: {
      showFps: true,
      showPing: true,
      showCps: true,
      showCoords: true,
      showArmor: true,
      showKeystrokes: true,
      showActiveWaypoint: true,
    },
    waypoints: [],
  },
});

// ─── Globals ─────────────────────────────────────────────────────────────────
let mainWindow: BrowserWindow | null = null;
const isDev = !app.isPackaged && !!process.env.VITE_DEV_SERVER_URL;
const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
const MODRINTH_USER_AGENT = "ObsidianClient/1.0.0 (contact@obsidian.local)";
const projectTitleCache = new Map<string, string>();

// ─── Window Creation ─────────────────────────────────────────────────────────
function createWindow() {
  const iconPath = path.join(__dirname, "..", "public", "icon.ico");

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 780,
    minWidth: 960,
    minHeight: 620,
    frame: false,
    titleBarStyle: "hidden",
    backgroundColor: "#0d0d16",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    show: false,
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  if (isDev) {
    mainWindow.loadURL(VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

// ─── App Events ──────────────────────────────────────────────────────────────
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// ─── Window Controls IPC ─────────────────────────────────────────────────────
ipcMain.on("window:minimize", () => mainWindow?.minimize());
ipcMain.on("window:maximize", () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on("window:close", () => mainWindow?.close());

// ─── Settings IPC ────────────────────────────────────────────────────────────
ipcMain.handle("settings:get", () => store.store);
ipcMain.handle("settings:set", (_e, key: keyof AppSettings, value: unknown) => {
  store.set(key, value as any);
  try {
    const gameDir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
    syncObsidianModConfig(gameDir, (store.get("waypoints") as Waypoint[]) || []);
  } catch {}
  return true;
});
ipcMain.handle("settings:setAll", (_e, settings: Partial<AppSettings>) => {
  Object.entries(settings).forEach(([k, v]) => store.set(k as keyof AppSettings, v as any));
  try {
    const gameDir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
    syncObsidianModConfig(gameDir, (store.get("waypoints") as Waypoint[]) || []);
  } catch {}
  return true;
});
ipcMain.handle("settings:syncModConfig", async () => {
  try {
    const gameDir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
    syncObsidianModConfig(gameDir, (store.get("waypoints") as Waypoint[]) || []);
    return true;
  } catch {
    return false;
  }
});

// ─── File Dialogs IPC ────────────────────────────────────────────────────────
ipcMain.handle("dialog:selectGameDir", async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ["openDirectory"],
    title: "Seleziona cartella di gioco",
  });
  if (!result.canceled && result.filePaths.length > 0) {
    store.set("gameDir", result.filePaths[0]);
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle("dialog:selectJavaPath", async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ["openFile"],
    title: "Seleziona eseguibile Java",
    filters: [{ name: "Java Executable", extensions: ["exe", ""] }],
  });
  if (!result.canceled && result.filePaths.length > 0) {
    store.set("javaPath", result.filePaths[0]);
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle("dialog:selectSkin", async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    properties: ["openFile"],
    title: "Seleziona skin Minecraft",
    filters: [{ name: "PNG Image", extensions: ["png"] }],
  });
  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// ─── Asset Path Helper ────────────────────────────────────────────────────────
function getAssetPath(...parts: string[]): string {
  const devPath = path.join(__dirname, "..", ...parts);
  if (fs.existsSync(devPath)) return devPath;

  try {
    const appPath = path.join(app.getAppPath(), ...parts);
    if (fs.existsSync(appPath)) return appPath;
  } catch {}

  try {
    const resPath = path.join(process.resourcesPath, ...parts);
    if (fs.existsSync(resPath)) return resPath;
  } catch {}

  return devPath;
}

// ─── Skin Local Sync IPC ─────────────────────────────────────────────────────
async function applyLocalSkin(skinSource: string, username: string, gameDir?: string): Promise<{ success: boolean; path?: string }> {
  try {
    const resolvedGameDir = gameDir || (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
    const safeUsername = (username || "Player").trim();
    const cslDir = path.join(resolvedGameDir, "CustomSkinLoader");
    fs.mkdirSync(cslDir, { recursive: true });

    // Target locations for skin sync:
    const targetLocations = [
      path.join(resolvedGameDir, "config", "obsidian", "skin.png"),
      path.join(resolvedGameDir, "skins", `${safeUsername}.png`),
      path.join(cslDir, "LocalSkin", "skins", `${safeUsername}.png`),
      path.join(cslDir, "skins", `${safeUsername}.png`),
      path.join(resolvedGameDir, "LocalSkin", "skins", `${safeUsername}.png`),
    ];

    let imageBuffer: Buffer | null = null;
    if (skinSource.startsWith("data:image")) {
      const base64Data = skinSource.split(";base64,").pop();
      if (base64Data) imageBuffer = Buffer.from(base64Data, "base64");
    } else if (skinSource.startsWith("http://") || skinSource.startsWith("https://")) {
      const resp = await axios.get(skinSource, { responseType: "arraybuffer", timeout: 8000 });
      imageBuffer = Buffer.from(resp.data);
    } else {
      let localPath = skinSource.replace(/^file:\/\/\/?/, "");
      if (process.platform === "win32" && /^[a-zA-Z]:/.test(localPath)) {
        // Windows absolute path
      }
      if (fs.existsSync(localPath)) {
        imageBuffer = fs.readFileSync(localPath);
      }
    }

    if (imageBuffer) {
      for (const loc of targetLocations) {
        fs.mkdirSync(path.dirname(loc), { recursive: true });
        fs.writeFileSync(loc, imageBuffer);
      }
    }

    // Write CustomSkinLoader.json with LocalSkin priority
    const configPath = path.join(cslDir, "CustomSkinLoader.json");
    const cslConfig = {
      version: "15.1",
      buildNumber: 41,
      loadlist: [
        {
          name: "LocalSkin",
          type: "Legacy",
          checkPNG: false,
          skin: "LocalSkin/skins/{USERNAME}.png",
          model: "auto",
        },
        {
          name: "LocalSkinDirect",
          type: "Legacy",
          checkPNG: false,
          skin: "skins/{USERNAME}.png",
          model: "auto",
        },
        {
          name: "Mojang",
          type: "MojangAPI",
          apiRoot: "https://api.mojang.com/",
          sessionRoot: "https://sessionserver.mojang.com/",
        },
        {
          name: "ElyBy",
          type: "ElyByAPI",
          root: "http://skinsystem.ely.by/textures/",
          skin: "https://skinsystem.ely.by/skins/{USERNAME}.png",
          cape: "https://skinsystem.ely.by/cloaks/{USERNAME}.png",
        },
      ],
      enableTransparentSkin: true,
      forceLoadAllTextures: true,
      enableCape: true,
    };
    fs.writeFileSync(configPath, JSON.stringify(cslConfig, null, 2), "utf8");

    store.set("skinUrl", skinSource);
    return { success: true, path: targetLocations[0] };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, path: msg };
  }
}

ipcMain.handle("skin:saveSkin", async (_e, skinPathOrDataUrl: string, username: string) => {
  return await applyLocalSkin(skinPathOrDataUrl, username);
});

// ─── Waypoints In-Game Sync IPC ───────────────────────────────────────────────
function formatXaeroWaypoint(wp: Waypoint): string {
  const initial = (wp.name.trim().charAt(0) || "W").toUpperCase();
  const colorMap: Record<string, number> = {
    "#a855f7": 5,  // Dark Purple (Obsidian)
    "#3b82f6": 9,  // Blue
    "#10b981": 10, // Emerald
    "#ef4444": 12, // Red
    "#f59e0b": 6,  // Gold
    "#ec4899": 13, // Pink
    "#06b6d4": 11, // Aqua
  };
  const colorIndex = colorMap[wp.color.toLowerCase()] ?? 5;
  const disabled = !wp.enabled;
  const safeName = wp.name.replace(/:/g, "_").trim();
  return `waypoint:${safeName}:${initial}:${Math.floor(wp.x)}:${Math.floor(wp.y)}:${Math.floor(wp.z)}:${colorIndex}:${disabled}:0:gui.xaero_default:false:0:0:false`;
}

function syncWaypointsToDisk(waypoints: Waypoint[], gameDir?: string) {
  try {
    const resolvedGameDir = gameDir || (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");

    let effectiveWaypoints = Array.isArray(waypoints) ? waypoints : [];

    const header = "#\n#waypoint:name:initials:x:y:z:color:disabled:type:set:rotate_on_tp:custom_color:visibility_type:destination\n";

    const overworldLines: string[] = [];
    const netherLines: string[] = [];
    const endLines: string[] = [];
    const allLines: string[] = [];

    for (const wp of effectiveWaypoints) {
      const line = formatXaeroWaypoint(wp);
      allLines.push(line);
      if (wp.dimension === "nether") netherLines.push(line);
      else if (wp.dimension === "end") endLines.push(line);
      else overworldLines.push(line);
    }

    const targetFolders: string[] = [];

    // 1. Modern Xaero Minimap directory (xaero/minimap/)
    const modernXaeroDir = path.join(resolvedGameDir, "xaero", "minimap");
    fs.mkdirSync(modernXaeroDir, { recursive: true });
    targetFolders.push(path.join(modernXaeroDir, "Multiplayer_default"));

    try {
      const entries = fs.readdirSync(modernXaeroDir, { withFileTypes: true });
      for (const ent of entries) {
        if (ent.isDirectory() && ent.name !== "backup") {
          const fullDir = path.join(modernXaeroDir, ent.name);
          if (!targetFolders.includes(fullDir)) {
            targetFolders.push(fullDir);
          }
        }
      }
    } catch {}

    // 2. Legacy XaeroWaypoints directory
    const legacyXaeroDir = path.join(resolvedGameDir, "XaeroWaypoints");
    fs.mkdirSync(legacyXaeroDir, { recursive: true });
    targetFolders.push(path.join(legacyXaeroDir, "Multiplayer_default"));

    try {
      const entries = fs.readdirSync(legacyXaeroDir, { withFileTypes: true });
      for (const ent of entries) {
        if (ent.isDirectory() && ent.name !== "backup") {
          const fullDir = path.join(legacyXaeroDir, ent.name);
          if (!targetFolders.includes(fullDir)) {
            targetFolders.push(fullDir);
          }
        }
      }
    } catch {}

    // Write waypoint files into each target folder
    for (const folder of targetFolders) {
      fs.mkdirSync(folder, { recursive: true });
      const filesToWrite: Record<string, string> = {
        "mw$default_3.txt": header + allLines.join("\n") + "\n",
        "mw$default_2.txt": header + overworldLines.join("\n") + "\n",
        "mw$default_0.txt": header + netherLines.join("\n") + "\n",
        "mw$default_1.txt": header + endLines.join("\n") + "\n",
        "mw0,1,3_3.txt": header + allLines.join("\n") + "\n",
        "mw0,1,3_2.txt": header + overworldLines.join("\n") + "\n",
        "mw0,1,3_0.txt": header + netherLines.join("\n") + "\n",
        "mw0,1,3_1.txt": header + endLines.join("\n") + "\n",
        "mw$default.txt": header + allLines.join("\n") + "\n",
        "mw0,1,3.txt": header + allLines.join("\n") + "\n",
        "mw.txt": header + allLines.join("\n") + "\n",
      };
      for (const [fname, fcontent] of Object.entries(filesToWrite)) {
        fs.writeFileSync(path.join(folder, fname), fcontent, "utf8");
      }
    }

    return true;
  } catch {
    return false;
  }
}

ipcMain.handle("waypoints:syncInGame", async (_e, waypoints: Waypoint[]) => {
  return syncWaypointsToDisk(waypoints);
});

// ─── Custom Splash Screen & Obsidian Settings Pack ────────────────────────────
function ensureCustomSplashAndSettings(gameDir: string) {
  try {
    const packDir = path.join(gameDir, "resourcepacks", "ObsidianClient");
    const titleTexDir = path.join(packDir, "assets", "minecraft", "textures", "gui", "title");
    const mcLangDir = path.join(packDir, "assets", "minecraft", "lang");
    const modmenuLangDir = path.join(packDir, "assets", "modmenu", "lang");

    fs.mkdirSync(titleTexDir, { recursive: true });
    fs.mkdirSync(mcLangDir, { recursive: true });
    fs.mkdirSync(modmenuLangDir, { recursive: true });

    // 1. pack.mcmeta with universal supported_formats
    // min_format/max_format are mandatory on MC 26.x (pack format > 64); older versions use pack_format/supported_formats
    const mcmeta = {
      pack: {
        pack_format: 48,
        supported_formats: { min_inclusive: 1, max_inclusive: 999 },
        min_format: 1,
        max_format: 999,
        description: "Obsidian Client - Splash Custom e Obsidian Settings",
      },
    };
    fs.writeFileSync(path.join(packDir, "pack.mcmeta"), JSON.stringify(mcmeta, null, 2), "utf8");

    // 2. Custom splash texture mojangstudios.png & title screen logo
    const iconSrc = getAssetPath("public", "icon.png");
    const targetMojang = path.join(titleTexDir, "mojangstudios.png");
    const targetTitle = path.join(titleTexDir, "minecraft.png");
    if (fs.existsSync(iconSrc)) {
      fs.copyFileSync(iconSrc, targetMojang);
      fs.copyFileSync(iconSrc, targetTitle);
    }

    // 3. In-game menu button translation: Obsidian Settings
    const modmenuLang = {
      "modmenu.title": "Obsidian Settings",
      "modmenu.name": "Obsidian Settings",
      "modmenu.mods.all": "Obsidian Client - Mod & Prestazioni",
      "modmenu.description.translation.modmenu": "Client Obsidian - Gestione Mod, Impostazioni e HUD",
    };
    fs.writeFileSync(path.join(modmenuLangDir, "en_us.json"), JSON.stringify(modmenuLang, null, 2), "utf8");
    fs.writeFileSync(path.join(modmenuLangDir, "it_it.json"), JSON.stringify(modmenuLang, null, 2), "utf8");

    const mcLang = {
      "menu.options": "Obsidian Settings",
    };
    fs.writeFileSync(path.join(mcLangDir, "en_us.json"), JSON.stringify(mcLang, null, 2), "utf8");
    fs.writeFileSync(path.join(mcLangDir, "it_it.json"), JSON.stringify(mcLang, null, 2), "utf8");

    // 4. options.txt injection
    const optionsPath = path.join(gameDir, "options.txt");
    if (fs.existsSync(optionsPath)) {
      let content = fs.readFileSync(optionsPath, "utf8");
      if (content.includes("resourcePacks:")) {
        if (!content.includes('"file/ObsidianClient"')) {
          content = content.replace(/resourcePacks:\[(.*?)\]/, (_match, inner) => {
            const list = inner ? `${inner},"file/ObsidianClient"` : '"vanilla","file/ObsidianClient"';
            return `resourcePacks:[${list}]`;
          });
        }
      }
      content = content.replace('incompatibleResourcePacks:["file/ObsidianClient"]', "incompatibleResourcePacks:[]");
      fs.writeFileSync(optionsPath, content, "utf8");
    } else {
      fs.writeFileSync(
        optionsPath,
        'version:3465\nresourcePacks:["vanilla","file/ObsidianClient"]\nincompatibleResourcePacks:[]\n',
        "utf8"
      );
    }
  } catch {}
}

// ─── Fabric & Essential Client Mods Setup ─────────────────────────────────────
async function downloadFile(url: string, destPath: string): Promise<void> {
  const resp = await axios({
    url,
    method: "GET",
    responseType: "stream",
    headers: { "User-Agent": MODRINTH_USER_AGENT },
  });
  const writer = fs.createWriteStream(destPath);
  resp.data.pipe(writer);
  return new Promise((resolve, reject) => {
    writer.on("finish", resolve);
    writer.on("error", reject);
  });
}

async function ensureBaseVersionJson(gameDir: string, gameVersion: string): Promise<any> {
  const versionDir = path.join(gameDir, "versions", gameVersion);
  const versionJsonPath = path.join(versionDir, `${gameVersion}.json`);
  if (fs.existsSync(versionJsonPath)) {
    try {
      const data = JSON.parse(fs.readFileSync(versionJsonPath, "utf8"));
      if (Array.isArray(data.libraries) && data.libraries.length > 0) {
        return data;
      }
    } catch {}
  }

  fs.mkdirSync(versionDir, { recursive: true });
  const manifestResp = await axios.get("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json", {
    headers: { "User-Agent": MODRINTH_USER_AGENT },
  });
  const versionEntry = manifestResp.data.versions.find((v: any) => v.id === gameVersion);
  if (!versionEntry?.url) {
    throw new Error(`Impossibile trovare la versione Minecraft ${gameVersion} nel manifest Mojang`);
  }

  const vResp = await axios.get(versionEntry.url, { headers: { "User-Agent": MODRINTH_USER_AGENT } });
  fs.writeFileSync(versionJsonPath, JSON.stringify(vResp.data, null, 2), "utf8");
  return vResp.data;
}

async function ensureFabricProfile(
  gameDir: string,
  gameVersion: string
): Promise<{ customVersionId: string; jvmArgs: string[]; assetIndexId?: string }> {
  // 1. Ensure base Minecraft version JSON is available (contains all 100+ vanilla libraries including slf4j-api)
  const baseVersionJson = await ensureBaseVersionJson(gameDir, gameVersion);

  // 2. Query Fabric Meta API for loader version
  const metaUrl = `https://meta.fabricmc.net/v2/versions/loader/${gameVersion}`;
  const metaResp = await axios.get(metaUrl, { headers: { "User-Agent": MODRINTH_USER_AGENT } });
  const loaders = metaResp.data;
  if (!Array.isArray(loaders) || loaders.length === 0) {
    throw new Error(`Nessun Fabric loader trovato per la versione Minecraft ${gameVersion}`);
  }

  const loaderVersion = loaders[0].loader.version;
  const customVersionId = `fabric-loader-${loaderVersion}-${gameVersion}`;

  const versionDir = path.join(gameDir, "versions", customVersionId);
  fs.mkdirSync(versionDir, { recursive: true });

  const profileJsonPath = path.join(versionDir, `${customVersionId}.json`);

  // 3. Fetch Fabric profile
  const profileUrl = `https://meta.fabricmc.net/v2/versions/loader/${gameVersion}/${loaderVersion}/profile/json`;
  const profileResp = await axios.get(profileUrl, { headers: { "User-Agent": MODRINTH_USER_AGENT } });
  const fabricProfile = profileResp.data;

  // 4. Merge base Minecraft libraries + Fabric libraries
  // MCLC does NOT automatically merge 'inheritsFrom'. Without merging, core libraries
  // (org.slf4j.LoggerFactory, log4j, etc.) are omitted from the classpath, crashing Sodium on startup.
  const fabricLibs: any[] = Array.isArray(fabricProfile.libraries) ? fabricProfile.libraries : [];
  const baseLibs: any[] = Array.isArray(baseVersionJson.libraries) ? baseVersionJson.libraries : [];

  const seenLibNames = new Set(fabricLibs.map((l: any) => l.name));
  const mergedLibraries = [
    ...fabricLibs,
    ...baseLibs.filter((l: any) => !seenLibNames.has(l.name)),
  ];

  const fabricJvmRaw = fabricProfile.arguments?.jvm;
  const fabricJvmArgs: string[] = [];
  if (Array.isArray(fabricJvmRaw)) {
    for (const item of fabricJvmRaw) {
      if (typeof item === "string" && item.trim()) {
        fabricJvmArgs.push(item.trim());
      }
    }
  }

  const mergedArguments = {
    game: [
      ...(Array.isArray(baseVersionJson.arguments?.game) ? baseVersionJson.arguments.game : []),
      ...(Array.isArray(fabricProfile.arguments?.game) ? fabricProfile.arguments.game : []),
    ],
    jvm: [
      ...(Array.isArray(baseVersionJson.arguments?.jvm) ? baseVersionJson.arguments.jvm : []),
      ...fabricJvmArgs,
    ],
  };

  const merged = {
    ...baseVersionJson,
    id: customVersionId,
    inheritsFrom: gameVersion,
    releaseTime: fabricProfile.releaseTime || baseVersionJson.releaseTime,
    time: fabricProfile.time || baseVersionJson.time,
    type: fabricProfile.type || baseVersionJson.type || "release",
    mainClass: fabricProfile.mainClass || "net.fabricmc.loader.impl.launch.knot.KnotClient",
    arguments: mergedArguments,
    libraries: mergedLibraries,
    assetIndex: baseVersionJson.assetIndex,
    assets: baseVersionJson.assets,
    downloads: baseVersionJson.downloads,
    javaVersion: baseVersionJson.javaVersion,
    complianceLevel: baseVersionJson.complianceLevel,
    logging: baseVersionJson.logging,
  };

  fs.writeFileSync(profileJsonPath, JSON.stringify(merged, null, 2), "utf8");

  return {
    customVersionId,
    jvmArgs: fabricJvmArgs,
    assetIndexId: baseVersionJson.assetIndex?.id,
  };
}

// MC 26.x uses the new year-based versioning (26.1, 26.3, ...)
function isModernVersion(gameVersion: string): boolean {
  const major = parseInt(gameVersion.split(".")[0], 10);
  return !isNaN(major) && major >= 26;
}

// ─── Obsidian Mod (our own mod: waypoints, HUD, keystrokes) ───────────────────
const OBSIDIAN_MOD_FILENAME = "obsidian-client.jar";

function ensureObsidianMod(gameDir: string, gameVersion: string): boolean {
  const modsDir = path.join(gameDir, "mods");
  fs.mkdirSync(modsDir, { recursive: true });
  const target = path.join(modsDir, OBSIDIAN_MOD_FILENAME);

  // The mod is compiled against MC 26.3: never put it on other versions
  if (!isModernVersion(gameVersion)) {
    if (fs.existsSync(target)) fs.unlinkSync(target);
    return false;
  }

  const bundled = getAssetPath("resources", "mods", OBSIDIAN_MOD_FILENAME);
  if (!fs.existsSync(bundled)) {
    mainWindow?.webContents.send("mc:debug", `[Obsidian]: Mod Obsidian non trovata in ${bundled} (esegui 'gradlew copyToLauncher' in /mod)`);
    return false;
  }

  // Always overwrite so a launcher update also updates the mod
  const needsCopy = !fs.existsSync(target) || fs.statSync(target).size !== fs.statSync(bundled).size
    || fs.statSync(target).mtimeMs < fs.statSync(bundled).mtimeMs;
  if (needsCopy) fs.copyFileSync(bundled, target);
  return true;
}

/**
 * Shared config with the mod: config/obsidian/obsidian.json
 * - imports waypoints created in-game (pendingImport) into the launcher store
 * - writes HUD settings + waypoints for the mod
 */
function syncObsidianModConfig(gameDir: string, waypoints: Waypoint[]): Waypoint[] {
  const cfgPath = path.join(gameDir, "config", "obsidian", "obsidian.json");
  let merged = (Array.isArray(waypoints) ? waypoints : []).filter(
    (w) => !["wp-1", "wp-2", "wp-3"].includes(w.id)
  );

  let existing: any = null;
  try {
    if (fs.existsSync(cfgPath)) {
      existing = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      const fromGame: Array<Waypoint & { pendingImport?: boolean }> = (Array.isArray(existing?.waypoints) ? existing.waypoints : [])
        .filter((w: Waypoint) => !["wp-1", "wp-2", "wp-3"].includes(w.id));
      for (const wp of fromGame) {
        if (wp.pendingImport && !merged.some((m) => m.id === wp.id)) {
          const { pendingImport: _p, ...clean } = wp;
          merged.push(clean as Waypoint);
        }
      }
    }
  } catch {}

  try {
    fs.mkdirSync(path.dirname(cfgPath), { recursive: true });
    const existingHud = existing?.hud || {};
    const storeHud = (store.get("hud") as HudSettings) || {};
    const hud = {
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
      ...existingHud,
      ...storeHud,
    };
    const waypointKey = (store.get("waypointKey") as string) || existing?.waypointKey || "B";
    const toggleHudKey = (store.get("toggleHudKey") as string) || existing?.toggleHudKey || "H";
    const toggleWaypointsKey = (store.get("toggleWaypointsKey") as string) || existing?.toggleWaypointsKey || "J";
    const zoomKey = (store.get("zoomKey") as string) || existing?.zoomKey || "C";
    const accentColor = existing?.accentColor || "#a855f7";

    fs.writeFileSync(
      cfgPath,
      JSON.stringify(
        {
          hud,
          waypoints: merged.map((w) => ({ ...w, pendingImport: false })),
          accentColor,
          waypointKey,
          toggleHudKey,
          toggleWaypointsKey,
          zoomKey,
        },
        null,
        2
      ),
      "utf8"
    );
  } catch {}

  return merged;
}

function applyInGameFpsOptimizations(gameDir: string, fpsSettings: Partial<FpsBoostSettings>) {
  try {
    const optionsPath = path.join(gameDir, "options.txt");
    if (fs.existsSync(optionsPath)) {
      let content = fs.readFileSync(optionsPath, "utf8");
      content = content.replace(/enableVsync:\s*\w+/, "enableVsync:false");
      content = content.replace(/maxFps:\s*\d+/, "maxFps:260");
      if (fpsSettings.preset === "pvp_max" || fpsSettings.preset === "potato") {
        content = content.replace(/renderDistance:\s*\d+/, "renderDistance:8");
        content = content.replace(/simulationDistance:\s*\d+/, "simulationDistance:6");
        content = content.replace(/particles:\s*\d+/, "particles:2");
      }
      fs.writeFileSync(optionsPath, content, "utf8");
    }

    const sodiumPath = path.join(gameDir, "config", "sodium-options.json");
    if (fs.existsSync(sodiumPath)) {
      try {
        const sod = JSON.parse(fs.readFileSync(sodiumPath, "utf8"));
        if (sod.performance) {
          sod.performance.use_entity_culling = true;
          sod.performance.chunk_build_defer_mode = "ALWAYS";
          sod.performance.animate_only_visible_textures = true;
          sod.performance.use_fog_occlusion = true;
          sod.performance.use_block_face_culling = true;
        }
        fs.writeFileSync(sodiumPath, JSON.stringify(sod, null, 2), "utf8");
      } catch {}
    }
  } catch {}
}

async function ensureEssentialClientMods(gameDir: string, gameVersion: string) {
  const modsDir = path.join(gameDir, "mods");
  fs.mkdirSync(modsDir, { recursive: true });

  // 1. Remove duplicate/bloated mods (simple-hud, clean-keystrokes, xaerominimap, etc.)
  // Obsidian Client has its OWN native implementation of HUD, Keystrokes, Waypoints, and Skin!
  // Running duplicate mods causes UI overlap, memory leaks, and severe FPS lag.
  const redundantPatterns = [
    /simple-hud/i,
    /keystrokes/i,
    /xaerominimap/i,
    /balm/i,
    /waystones/i,
    /shogi/i,
    /controlling/i,
    /searchables/i,
    /customskinloader/i,
    /yet_another_config_lib/i,
  ];

  try {
    const existing = fs.readdirSync(modsDir);
    for (const f of existing) {
      if (redundantPatterns.some((pattern) => pattern.test(f))) {
        try {
          fs.unlinkSync(path.join(modsDir, f));
        } catch {
          try {
            if (!f.endsWith(".disabled")) {
              fs.renameSync(path.join(modsDir, f), path.join(modsDir, `${f}.disabled`));
            }
          } catch {}
        }
      }
    }
  } catch {}

  // 2. High Performance & Visual Essentials: Fabric API, ModMenu, Sodium (FPS Boost), Iris (Shaders)
  const essentialMods: Array<{ slug: string; namePattern: RegExp }> = [
    { slug: "fabric-api", namePattern: /fabric-api/i },
    { slug: "modmenu", namePattern: /modmenu/i },
    { slug: "sodium", namePattern: /sodium/i },
    { slug: "iris", namePattern: /iris/i },
  ];

  const existingModFiles = fs.readdirSync(modsDir);

  for (const mod of essentialMods) {
    const alreadyInstalled = existingModFiles.some((f) => mod.namePattern.test(f) && !f.endsWith(".disabled"));
    if (!alreadyInstalled) {
      try {
        const u = `https://api.modrinth.com/v2/project/${mod.slug}/version?` + new URLSearchParams({
          game_versions: JSON.stringify([gameVersion]),
          loaders: JSON.stringify(["fabric"]),
        });
        const vResp = await axios.get(u, { headers: { "User-Agent": MODRINTH_USER_AGENT } });
        if (Array.isArray(vResp.data) && vResp.data.length > 0) {
          const file = vResp.data[0].files.find((f: any) => f.primary) || vResp.data[0].files[0];
          if (file?.url && file?.filename) {
            await downloadFile(file.url, path.join(modsDir, file.filename));
          }
        }
      } catch {}
    }
  }
}

// ─── Version List IPC ────────────────────────────────────────────────────────
ipcMain.handle("mc:getVersionList", async () => {
  try {
    const response = await fetch("https://launchermeta.mojang.com/mc/game/version_manifest_v2.json");
    const data = (await response.json()) as { versions: Array<{ id: string; type: string; releaseTime: string }> };
    return data.versions.filter((v) => v.type === "release" || v.type === "snapshot");
  } catch {
    return [];
  }
});

// ─── Minecraft Launch IPC ─────────────────────────────────────────────────────
ipcMain.handle("mc:launch", async (_e, options: LaunchOptions) => {
  const { version, username, ram, gameDir, javaPath, modloader } = options;

  const resolvedGameDir = gameDir || (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
  fs.mkdirSync(resolvedGameDir, { recursive: true });

  const launcher = new Client();

  // Gather FPS Boost & JVM Optimizations
  const fpsSettings: Partial<FpsBoostSettings> = (store.get("fpsBoost") as FpsBoostSettings) || {};
  const customArgs: string[] = [];

  if (fpsSettings.aikitG1GC !== false) {
    customArgs.push(
      "-XX:+UseG1GC",
      "-XX:+ParallelRefProcEnabled",
      "-XX:MaxGCPauseMillis=200",
      "-XX:+UnlockExperimentalVMOptions",
      "-XX:+DisableExplicitGC",
      "-XX:+AlwaysPreTouch",
      "-XX:G1NewSizePercent=30",
      "-XX:G1MaxNewSizePercent=40",
      "-XX:G1ReservePercent=20"
    );
  }

  if (fpsSettings.preferIPv4 !== false) {
    customArgs.push("-Djava.net.preferIPv4Stack=true");
  }

  if (fpsSettings.customJvmArgs && fpsSettings.customJvmArgs.trim()) {
    const userArgs = fpsSettings.customJvmArgs.trim().split(/\s+/);
    customArgs.push(...userArgs);
  }

  let customVersionId: string | undefined = undefined;
  let fabricAssetIndexId: string | undefined = undefined;

  // Handle Fabric / Client Modded mode
  if (modloader === "fabric") {
    try {
      mainWindow?.webContents.send("mc:debug", "[Obsidian]: Preparazione Fabric Loader genuino...");
      const fabricRes = await ensureFabricProfile(resolvedGameDir, version);
      customVersionId = fabricRes.customVersionId;
      fabricAssetIndexId = fabricRes.assetIndexId;

      if (fabricRes.jvmArgs && fabricRes.jvmArgs.length > 0) {
        for (const arg of fabricRes.jvmArgs) {
          if (!customArgs.includes(arg)) customArgs.push(arg);
        }
      }

      mainWindow?.webContents.send("mc:debug", "[Obsidian]: Verifica mod essenziali (Skin, Minimap, Obsidian Settings)...");
      await ensureEssentialClientMods(resolvedGameDir, version);

      if (ensureObsidianMod(resolvedGameDir, version)) {
        mainWindow?.webContents.send("mc:debug", "[Obsidian]: Mod Obsidian installata (waypoint, HUD, keystrokes)");
      }
    } catch (fabricErr: unknown) {
      const errTxt = fabricErr instanceof Error ? fabricErr.message : String(fabricErr);
      mainWindow?.webContents.send("mc:error", `Errore Fabric: ${errTxt}`);
      return { success: false, error: `Errore caricamento Fabric: ${errTxt}` };
    }
  }

  // Always sync local custom skin
  const skinSource = options.skinUrl || (store.get("skinUrl") as string);
  if (skinSource) {
    await applyLocalSkin(skinSource, username, resolvedGameDir);
  } else {
    const userSkinFile = path.join(resolvedGameDir, "skins", `${username}.png`);
    const obsidianSkinTarget = path.join(resolvedGameDir, "config", "obsidian", "skin.png");
    if (fs.existsSync(userSkinFile) && !fs.existsSync(obsidianSkinTarget)) {
      try {
        fs.mkdirSync(path.dirname(obsidianSkinTarget), { recursive: true });
        fs.copyFileSync(userSkinFile, obsidianSkinTarget);
      } catch {}
    }
  }

  // Always sync waypoints into game
  let currentWaypoints = (options.waypoints && options.waypoints.length > 0)
    ? options.waypoints
    : (store.get("waypoints") as Waypoint[]) || [];

  // Shared config for our Obsidian mod (also imports waypoints created in-game with B)
  currentWaypoints = syncObsidianModConfig(resolvedGameDir, currentWaypoints);
  store.set("waypoints", currentWaypoints);
  mainWindow?.webContents.send("waypoints:updated", currentWaypoints);

  syncWaypointsToDisk(currentWaypoints, resolvedGameDir);

  // Always ensure custom Obsidian splash screen & "Obsidian Settings"
  ensureCustomSplashAndSettings(resolvedGameDir);

  // Apply in-game graphics & sodium optimizations for FPS boost
  applyInGameFpsOptimizations(resolvedGameDir, fpsSettings);

  const baseJar = path.join(resolvedGameDir, "versions", version, `${version}.jar`);
  const customJar = customVersionId ? path.join(resolvedGameDir, "versions", customVersionId, `${customVersionId}.jar`) : undefined;
  const resolvedMinecraftJar = fs.existsSync(baseJar) ? baseJar : (customJar && fs.existsSync(customJar) ? customJar : undefined);

  const launchConfig: any = {
    authorization: Authenticator.getAuth(username),
    root: resolvedGameDir,
    version: {
      number: version,
      type: "release",
      custom: customVersionId,
    },
    overrides: {
      versionJson: customVersionId
        ? path.join(resolvedGameDir, "versions", customVersionId, `${customVersionId}.json`)
        : undefined,
      assetIndex: fabricAssetIndexId || undefined,
      minecraftJar: resolvedMinecraftJar,
    },
    memory: {
      max: `${ram * 1024}M`,
      min: `${Math.min(512, ram * 512)}M`,
    },
    javaPath: javaPath || undefined,
    customArgs: customArgs.length > 0 ? customArgs : undefined,
    window: {
      width: fpsSettings.resolutionWidth || 1280,
      height: fpsSettings.resolutionHeight || 720,
      fullscreen: !!fpsSettings.fullscreen,
    },
  };

  try {
    launcher.on("debug", (msg: string) => {
      mainWindow?.webContents.send("mc:debug", msg);
    });

    launcher.on("data", (dt: { type?: string; data?: unknown }) => {
      mainWindow?.webContents.send("mc:data", dt);
    });

    launcher.on("progress", (progress: { type: string; task: number; total: number }) => {
      mainWindow?.webContents.send("mc:progress", progress);
    });

    launcher.on("download-status", (status: { name: string; type: string; current: number; total: number }) => {
      mainWindow?.webContents.send("mc:download-status", status);
    });

    launcher.on("close", (code: number) => {
      mainWindow?.webContents.send("mc:closed", code);
    });

    launcher.on("package-extract", (status: { type: string; path: string }) => {
      mainWindow?.webContents.send("mc:extract", status);
    });

    await launcher.launch(launchConfig);

    store.set("lastVersion", version);
    store.set("username", username);

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    mainWindow?.webContents.send("mc:error", message);
    return { success: false, error: message };
  }
});

// ─── Network & Ping IPC ───────────────────────────────────────────────────────
ipcMain.handle("net:pingServer", async (_e, host: string, port = 25565) => {
  return new Promise<{ success: boolean; latency: number; error?: string }>((resolve) => {
    const startTime = Date.now();
    const socket = new net.Socket();
    let resolved = false;

    const cleanup = () => {
      if (!socket.destroyed) socket.destroy();
    };

    socket.setTimeout(2500);

    socket.connect(port, host, () => {
      if (resolved) return;
      resolved = true;
      const latency = Date.now() - startTime;
      cleanup();
      resolve({ success: true, latency });
    });

    socket.on("error", (err) => {
      if (resolved) return;
      resolved = true;
      cleanup();
      resolve({ success: false, latency: -1, error: err.message });
    });

    socket.on("timeout", () => {
      if (resolved) return;
      resolved = true;
      cleanup();
      resolve({ success: false, latency: -1, error: "Timeout (2.5s)" });
    });
  });
});

// ─── Waypoints Export / Import IPC ────────────────────────────────────────────
ipcMain.handle("waypoints:export", async (_e, waypointsJson: string) => {
  const result = await dialog.showSaveDialog(mainWindow!, {
    title: "Esporta Waypoint",
    defaultPath: "obsidian-waypoints.json",
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, waypointsJson, "utf8");
    return true;
  }
  return false;
});

ipcMain.handle("waypoints:import", async () => {
  const result = await dialog.showOpenDialog(mainWindow!, {
    title: "Importa Waypoint",
    properties: ["openFile"],
    filters: [{ name: "JSON", extensions: ["json"] }],
  });
  if (!result.canceled && result.filePaths.length > 0) {
    try {
      const content = fs.readFileSync(result.filePaths[0], "utf8");
      return content;
    } catch {
      return null;
    }
  }
  return null;
});

// ─── Modrinth & Mods Management IPC ───────────────────────────────────────────
ipcMain.handle("mod:search", async (_e, query: string, type: "mod" | "resourcepack" | "shader", gameVersion?: string) => {
  try {
    const facets: string[][] = [[`project_type:${type}`]];
    if (gameVersion) {
      facets.push([`versions:${gameVersion}`]);
    }
    if (type === "mod") {
      facets.push(["categories:fabric"]);
    }

    const searchUrl = `https://api.modrinth.com/v2/search?query=${encodeURIComponent(query || "")}&facets=${encodeURIComponent(JSON.stringify(facets))}&limit=25`;
    const resp = await axios.get(searchUrl, { headers: { "User-Agent": MODRINTH_USER_AGENT } });
    return resp.data.hits || [];
  } catch (err) {
    return [];
  }
});

ipcMain.handle("mod:getProject", async (_e, projectIdOrSlug: string) => {
  try {
    const url = `https://api.modrinth.com/v2/project/${projectIdOrSlug}`;
    const resp = await axios.get(url, { headers: { "User-Agent": MODRINTH_USER_AGENT } });
    return resp.data;
  } catch {
    return null;
  }
});

ipcMain.handle("mod:getVersions", async (_e, projectIdOrSlug: string, gameVersion?: string, loader = "fabric") => {
  try {
    const params: Record<string, string> = {};
    if (gameVersion) params.game_versions = JSON.stringify([gameVersion]);
    if (loader) params.loaders = JSON.stringify([loader]);

    const url = `https://api.modrinth.com/v2/project/${projectIdOrSlug}/version?` + new URLSearchParams(params);
    const resp = await axios.get(url, { headers: { "User-Agent": MODRINTH_USER_AGENT } });
    const versions = resp.data;

    // Resolve required dependency project names
    if (Array.isArray(versions)) {
      for (const v of versions) {
        if (Array.isArray(v.dependencies)) {
          for (const dep of v.dependencies) {
            if (dep.dependency_type === "required" && dep.project_id && !dep.project_name) {
              if (projectTitleCache.has(dep.project_id)) {
                dep.project_name = projectTitleCache.get(dep.project_id);
              } else {
                try {
                  const pResp = await axios.get(`https://api.modrinth.com/v2/project/${dep.project_id}`, {
                    headers: { "User-Agent": MODRINTH_USER_AGENT },
                  });
                  const title = pResp.data.title || dep.project_id;
                  projectTitleCache.set(dep.project_id, title);
                  dep.project_name = title;
                } catch {
                  dep.project_name = dep.project_id;
                }
              }
            }
          }
        }
      }
    }

    return versions;
  } catch {
    return [];
  }
});

ipcMain.handle("mod:install", async (_e, url: string, filename: string, type: "mod" | "resourcepack" | "shader") => {
  try {
    const gameDir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
    let targetSubfolder = "mods";
    if (type === "resourcepack") targetSubfolder = "resourcepacks";
    if (type === "shader") targetSubfolder = "shaderpacks";

    const targetDir = path.join(gameDir, targetSubfolder);
    fs.mkdirSync(targetDir, { recursive: true });

    const destPath = path.join(targetDir, filename);
    await downloadFile(url, destPath);

    return { success: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: msg };
  }
});

ipcMain.handle("mod:listInstalled", async () => {
  const gameDir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
  const result: Array<{ name: string; type: "mod" | "resourcepack" | "shader"; size: number; enabled: boolean; mtime: number }> = [];

  const folders: Array<{ sub: string; type: "mod" | "resourcepack" | "shader" }> = [
    { sub: "mods", type: "mod" },
    { sub: "resourcepacks", type: "resourcepack" },
    { sub: "shaderpacks", type: "shader" },
  ];

  for (const { sub, type } of folders) {
    const dirPath = path.join(gameDir, sub);
    if (fs.existsSync(dirPath)) {
      try {
        const files = fs.readdirSync(dirPath);
        for (const file of files) {
          const filePath = path.join(dirPath, file);
          const stat = fs.statSync(filePath);
          const isEnabled = !file.endsWith(".disabled");
          result.push({
            name: file,
            type,
            size: stat.size,
            enabled: isEnabled,
            mtime: stat.mtimeMs,
          });
        }
      } catch {}
    }
  }

  return result;
});

ipcMain.handle("mod:delete", async (_e, name: string, type: "mod" | "resourcepack" | "shader") => {
  try {
    const gameDir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
    let targetSubfolder = "mods";
    if (type === "resourcepack") targetSubfolder = "resourcepacks";
    if (type === "shader") targetSubfolder = "shaderpacks";

    const filePath = path.join(gameDir, targetSubfolder, name);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
    return false;
  } catch {
    return false;
  }
});

ipcMain.handle("mod:toggle", async (_e, name: string) => {
  try {
    const gameDir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
    const modsDir = path.join(gameDir, "mods");
    const oldPath = path.join(modsDir, name);

    if (!fs.existsSync(oldPath)) return false;

    let newName: string;
    if (name.endsWith(".disabled")) {
      newName = name.replace(/\.disabled$/, "");
    } else {
      newName = `${name}.disabled`;
    }

    fs.renameSync(oldPath, path.join(modsDir, newName));
    return true;
  } catch {
    return false;
  }
});

// ─── Open external link ───────────────────────────────────────────────────────
ipcMain.on("shell:openExternal", (_e, url: string) => {
  shell.openExternal(url);
});

// ─── Open game folder ────────────────────────────────────────────────────────
ipcMain.on("shell:openGameDir", () => {
  const dir = (store.get("gameDir") as string) || path.join(os.homedir(), ".obsidian-client");
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  shell.openPath(dir);
});

// ─── Embedded Mobile PWA Server & Real Minecraft Bedrock (1.26.5203.0) Streamer ─
const MOBILE_PWA_PORT = 25580;
let nativeInputProc: ChildProcessWithoutNullStreams | null = null;

function ensureNativeInputDaemon() {
  if (nativeInputProc && !nativeInputProc.killed) return;
  try {
    const psScript = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class ObsidianInput {
    [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
    [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, uint dwData, UIntPtr dwExtraInfo);
    [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
    [DllImport("user32.dll")] public static extern byte MapVirtualKey(uint uCode, uint uMapType);
    [DllImport("user32.dll")] public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
}
"@
while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    try {
        $cmd = $line | ConvertFrom-Json
        if ($cmd.type -eq "KEY") {
            $vk = [byte]$cmd.which
            $scan = [ObsidianInput]::MapVirtualKey($vk, 0)
            $flags = if ($cmd.down) { 0 } else { 2 }
            [ObsidianInput]::keybd_event($vk, $scan, $flags, [UIntPtr]::Zero)
        } elseif ($cmd.type -eq "LOOK") {
            [ObsidianInput]::mouse_event(0x0001, [int]$cmd.dx, [int]$cmd.dy, 0, [UIntPtr]::Zero)
        } elseif ($cmd.type -eq "MOUSE_BTN") {
            if ($null -ne $cmd.nx -and $null -ne $cmd.ny) {
                $hwnd = [ObsidianInput]::FindWindow("ApplicationFrameWindow", "Minecraft")
                if ($hwnd -ne [IntPtr]::Zero) {
                    $r = New-Object ObsidianInput+RECT
                    if ([ObsidianInput]::GetWindowRect($hwnd, [ref]$r)) {
                        $cx = $r.Left + [int](($r.Right - $r.Left) * [double]$cmd.nx)
                        $cy = $r.Top + [int](($r.Bottom - $r.Top) * [double]$cmd.ny)
                        [ObsidianInput]::SetCursorPos($cx, $cy) | Out-Null
                    }
                }
            }
            $flag = if ($cmd.button -eq 2) {
                if ($cmd.down) { 0x0008 } else { 0x0010 }
            } else {
                if ($cmd.down) { 0x0002 } else { 0x0004 }
            }
            [ObsidianInput]::mouse_event($flag, 0, 0, 0, [UIntPtr]::Zero)
        } elseif ($cmd.type -eq "FOCUS") {
            $hwnd = [ObsidianInput]::FindWindow("ApplicationFrameWindow", "Minecraft")
            if ($hwnd -ne [IntPtr]::Zero) {
                [ObsidianInput]::SetForegroundWindow($hwnd) | Out-Null
            }
        }
    } catch {}
}
`;
    nativeInputProc = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", psScript], {
      stdio: ["pipe", "ignore", "ignore"],
      windowsHide: true,
    });
    nativeInputProc.on("exit", () => {
      nativeInputProc = null;
    });
  } catch {}
}

function sendNativeBedrockInput(cmd: Record<string, unknown>) {
  ensureNativeInputDaemon();
  if (nativeInputProc && nativeInputProc.stdin.writable) {
    try {
      nativeInputProc.stdin.write(JSON.stringify(cmd) + "\n");
    } catch {}
  }
}

function launchBedrockEdition() {
  try {
    exec("explorer.exe shell:AppsFolder\\Microsoft.MinecraftUWP_8wekyb3d8bbwe!App");
    setTimeout(() => sendNativeBedrockInput({ type: "FOCUS" }), 1800);
    return true;
  } catch {
    return false;
  }
}

async function captureBedrockFrame(): Promise<{ running: boolean; jpeg: Buffer | null }> {
  try {
    const sources = await desktopCapturer.getSources({
      types: ["window", "screen"],
      thumbnailSize: { width: 1280, height: 720 },
    });
    const mcWin = sources.find(
      (s) =>
        s.name === "Minecraft" ||
        s.name.startsWith("Minecraft ") ||
        s.name.includes("Minecraft:")
    );
    if (mcWin && !mcWin.thumbnail.isEmpty()) {
      return { running: true, jpeg: mcWin.thumbnail.toJPEG(78) };
    }
    const screenSource = sources.find((s) => s.id.startsWith("screen:"));
    if (screenSource && !screenSource.thumbnail.isEmpty()) {
      return { running: false, jpeg: screenSource.thumbnail.toJPEG(72) };
    }
    return { running: false, jpeg: null };
  } catch {
    return { running: false, jpeg: null };
  }
}

function getLocalLanUrls(): string[] {
  const urls: string[] = [];
  try {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
      for (const iface of nets[name] || []) {
        if (iface.family === "IPv4" && !iface.internal) {
          urls.push(`http://${iface.address}:${MOBILE_PWA_PORT}/?mobile=1`);
        }
      }
    }
  } catch {}
  if (urls.length === 0) {
    urls.push(`http://localhost:${MOBILE_PWA_PORT}/?mobile=1`);
  }
  return urls;
}

function startMobilePwaServer() {
  try {
    ensureNativeInputDaemon();
    const distDir = path.join(__dirname, "../dist");
    const publicDir = path.join(__dirname, "../public");

    const mimeMap: Record<string, string> = {
      ".html": "text/html; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".json": "application/json; charset=utf-8",
      ".webmanifest": "application/manifest+json; charset=utf-8",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".ico": "image/x-icon",
      ".svg": "image/svg+xml",
      ".mcpack": "application/octet-stream",
    };

    const server = http.createServer(async (req, res) => {
      try {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        if (req.method === "OPTIONS") {
          res.writeHead(204);
          res.end();
          return;
        }

        const rawUrl = (req.url || "/").split("?")[0];

        if (rawUrl === "/api/lan-urls") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ urls: getLocalLanUrls(), bedrockVersion: "1.26.5203.0" }));
          return;
        }

        if (rawUrl === "/api/bedrock/launch" && req.method === "POST") {
          const ok = launchBedrockEdition();
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: ok, version: "1.26.5203.0" }));
          return;
        }

        if (rawUrl === "/api/bedrock/frame") {
          const { running, jpeg } = await captureBedrockFrame();
          if (!jpeg) {
            res.writeHead(204, { "X-Bedrock-Running": running ? "1" : "0" });
            res.end();
            return;
          }
          res.writeHead(200, {
            "Content-Type": "image/jpeg",
            "Cache-Control": "no-store",
            "X-Bedrock-Running": running ? "1" : "0",
          });
          res.end(jpeg);
          return;
        }

        if (rawUrl === "/api/bedrock/input" && req.method === "POST") {
          let body = "";
          req.on("data", (chunk) => {
            body += chunk;
          });
          req.on("end", () => {
            try {
              const cmd = JSON.parse(body);
              sendNativeBedrockInput(cmd);
            } catch {}
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true }));
          });
          return;
        }

        const relPath = decodeURIComponent(rawUrl === "/" ? "/index.html" : rawUrl).replace(/\.\./g, "");
        let filePath = path.join(distDir, relPath);
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          const pubCandidate = path.join(publicDir, relPath);
          if (fs.existsSync(pubCandidate) && !fs.statSync(pubCandidate).isDirectory()) {
            filePath = pubCandidate;
          } else {
            filePath = path.join(distDir, "index.html");
          }
        }
        if (!fs.existsSync(filePath)) {
          res.writeHead(404);
          res.end("Not found");
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const headers: Record<string, string> = {
          "Content-Type": mimeMap[ext] || "application/octet-stream",
          "Cache-Control": "no-cache",
        };
        if (ext === ".mcpack") {
          headers["Content-Disposition"] = 'attachment; filename="Obsidian-Client-Bedrock-1.26.mcpack"';
        }
        res.writeHead(200, headers);
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.writeHead(500);
        res.end("Internal Server Error");
      }
    });

    server.on("error", () => {});
    server.listen(MOBILE_PWA_PORT, "0.0.0.0");
  } catch {}
}

app.whenReady().then(() => {
  startMobilePwaServer();
});

ipcMain.handle("mobile:getLanUrls", async () => {
  return getLocalLanUrls();
});

ipcMain.handle("bedrock:launch", async () => {
  return launchBedrockEdition();
});
