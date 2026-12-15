import { contextBridge, ipcRenderer } from "electron";

// ─── Exposed API ─────────────────────────────────────────────────────────────
contextBridge.exposeInMainWorld("electronAPI", {
  // Window controls
  minimize:   () => ipcRenderer.send("window:minimize"),
  maximize:   () => ipcRenderer.send("window:maximize"),
  close:      () => ipcRenderer.send("window:close"),

  // Settings
  getSettings:  () => ipcRenderer.invoke("settings:get"),
  setSetting:   (key: string, value: unknown) => ipcRenderer.invoke("settings:set", key, value),
  setSettings:  (settings: Record<string, unknown>) => ipcRenderer.invoke("settings:setAll", settings),

  // Dialogs
  selectGameDir:  () => ipcRenderer.invoke("dialog:selectGameDir"),
  selectJavaPath: () => ipcRenderer.invoke("dialog:selectJavaPath"),
  selectSkin:     () => ipcRenderer.invoke("dialog:selectSkin"),

  // Minecraft
  getVersionList: () => ipcRenderer.invoke("mc:getVersionList"),
  launch:         (options: unknown) => ipcRenderer.invoke("mc:launch", options),
  pingServer:     (host: string, port?: number) => ipcRenderer.invoke("net:pingServer", host, port),

  // Waypoints management & in-game sync
  exportWaypoints:     (data: string) => ipcRenderer.invoke("waypoints:export", data),
  importWaypoints:     () => ipcRenderer.invoke("waypoints:import"),
  syncWaypointsInGame: (waypoints: unknown) => ipcRenderer.invoke("waypoints:syncInGame", waypoints),

  // Skin local sync
  saveSkinFile: (skinPathOrDataUrl: string, username: string) =>
    ipcRenderer.invoke("skin:saveSkin", skinPathOrDataUrl, username),

  // Modrinth & Mods Management
  searchModrinth: (query: string, type: "mod" | "resourcepack" | "shader", gameVersion?: string) =>
    ipcRenderer.invoke("mod:search", query, type, gameVersion),
  getModrinthVersions: (projectIdOrSlug: string, gameVersion?: string, loader?: string) =>
    ipcRenderer.invoke("mod:getVersions", projectIdOrSlug, gameVersion, loader),
  getModrinthProject: (projectIdOrSlug: string) =>
    ipcRenderer.invoke("mod:getProject", projectIdOrSlug),
  listInstalledItems: () => ipcRenderer.invoke("mod:listInstalled"),
  installModrinthFile: (url: string, filename: string, type: "mod" | "resourcepack" | "shader") =>
    ipcRenderer.invoke("mod:install", url, filename, type),
  deleteInstalledItem: (name: string, type: "mod" | "resourcepack" | "shader") =>
    ipcRenderer.invoke("mod:delete", name, type),
  toggleInstalledMod: (name: string) =>
    ipcRenderer.invoke("mod:toggle", name),

  // Shell
  openExternal: (url: string) => ipcRenderer.send("shell:openExternal", url),
  openGameDir:  () => ipcRenderer.send("shell:openGameDir"),

  // Event listeners
  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const validChannels = [
      "mc:progress",
      "mc:download-status",
      "mc:debug",
      "mc:data",
      "mc:closed",
      "mc:error",
      "mc:extract",
      "mod:download-progress",
    ];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (_event, ...args) => callback(...args));
    }
  },
  off: (channel: string, callback: (...args: unknown[]) => void) => {
    ipcRenderer.removeListener(channel, callback as any);
  },
  removeAllListeners: (channel: string) => {
    ipcRenderer.removeAllListeners(channel);
  },
});
