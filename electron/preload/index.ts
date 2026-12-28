import { contextBridge, ipcRenderer } from 'electron'
import type {
  Account,
  AutoModRecipe,
  CcgProfileSnapshot,
  ClientAPI,
  ConsoleLogEntry,
  CrashAnalysis,
  LaunchProgressPayload,
  LaunchRequestPayload,
  LoaderType,
  ModConfig,
  UpdateStatusPayload
} from '../../src/types/client'

const clientAPI: ClientAPI = {
  // Auto-Updater
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  updaterGetStatus: () => ipcRenderer.invoke('updater:getStatus'),
  updaterCheck: () => ipcRenderer.invoke('updater:check'),
  updaterInstall: () => ipcRenderer.invoke('updater:install'),
  onUpdateStatus: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, status: UpdateStatusPayload) =>
      callback(status)
    ipcRenderer.on('updater:status', listener)
    return () => ipcRenderer.removeListener('updater:status', listener)
  },

  // Window Controls
  windowMinimize: () => ipcRenderer.invoke('window:minimize'),
  windowMaximize: () => ipcRenderer.invoke('window:maximize'),
  windowClose: () => ipcRenderer.invoke('window:close'),
  windowIsMaximized: () => ipcRenderer.invoke('window:isMaximized'),

  // Config & Filesystem
  configGetAll: () => ipcRenderer.invoke('config:getAll'),
  configSet: (key, value) => ipcRenderer.invoke('config:set', key, value),
  openDirectory: (dirPath) => ipcRenderer.invoke('fs:openDirectory', dirPath),
  selectDirectory: () => ipcRenderer.invoke('fs:selectDirectory'),
  selectSkinFile: () => ipcRenderer.invoke('fs:selectSkinFile'),
  clearCache: (mcVersion) => ipcRenderer.invoke('fs:clearCache', mcVersion),

  // System & Diagnostics
  getSystemMetrics: () => ipcRenderer.invoke('system:metrics'),
  getHardwareBoostPlan: (mcVersion, fpsPreset) =>
    ipcRenderer.invoke('system:hardwareBoost', mcVersion, fpsPreset),
  fetchMinecraftVersions: () => ipcRenderer.invoke('mc:fetchVersions'),
  checkJavaStatus: (majorVersion) => ipcRenderer.invoke('java:check', majorVersion),
  installJava: (majorVersion) => ipcRenderer.invoke('java:install', majorVersion),
  autoFixDependencies: (mcVersion: string, loader: LoaderType) =>
    ipcRenderer.invoke('system:autoFix', mcVersion, loader),

  // Smart Crash Doctor
  crashDoctorScan: (params) => ipcRenderer.invoke('crashDoctor:scan', params),
  crashDoctorApplyFix: (params) => ipcRenderer.invoke('crashDoctor:applyFix', params),

  // Auth & Skins/Cosmetics
  createCrackedAccount: (username, skinSource, options) =>
    ipcRenderer.invoke('auth:createCracked', username, skinSource, options),
  protectCrackedAccount: (account, options) =>
    ipcRenderer.invoke('auth:protectCracked', account, options),
  unlockCrackedAccount: (account, password) =>
    ipcRenderer.invoke('auth:unlockCracked', account, password),
  lockCrackedAccount: (username) => ipcRenderer.invoke('auth:lockCracked', username),
  checkCrackedAccountStatus: (account) => ipcRenderer.invoke('auth:checkCrackedStatus', account),
  registerObsidianAccount: (params) => ipcRenderer.invoke('auth:registerCloud', params),
  loginObsidianAccount: (params) => ipcRenderer.invoke('auth:loginCloud', params),
  changeObsidianPassword: (params) => ipcRenderer.invoke('auth:changePassword', params),
  checkUsernameRegistered: (username) => ipcRenderer.invoke('auth:checkUsername', username),
  fetchSkinByUsername: (username) => ipcRenderer.invoke('auth:fetchSkin', username),
  startMicrosoftLogin: () => ipcRenderer.invoke('auth:microsoftLogin'),
  syncSkinAndCosmetics: (account: Account, mcVersion: string, gameDirectory: string) =>
    ipcRenderer.invoke('auth:syncSkinCosmetics', account, mcVersion, gameDirectory),
  getPublicSkinCommand: (account: Account) =>
    ipcRenderer.invoke('auth:getPublicSkinCommand', account),

  // Launcher Execution
  launchGame: (payload: LaunchRequestPayload) => ipcRenderer.invoke('launcher:launch', payload),
  killGame: () => ipcRenderer.invoke('launcher:kill'),

  // Auto-Mod Factory & Live Bridge
  buildProceduralMod: (recipe: AutoModRecipe, gameDirectory: string) =>
    ipcRenderer.invoke('automod:buildProcedural', recipe, gameDirectory),
  buildAutoPack: (presetId, mcVersion, gameDirectory) =>
    ipcRenderer.invoke('automod:buildPack', presetId, mcVersion, gameDirectory),
  deleteAutoMod: (jarPath) => ipcRenderer.invoke('automod:delete', jarPath),
  exportAutoModJar: (jarPath, suggestedName) =>
    ipcRenderer.invoke('automod:exportJar', jarPath, suggestedName),
  syncLiveBridge: (type, payload) => ipcRenderer.invoke('bridge:sync', type, payload),
  writeLunarModsConfig: (mods: ModConfig[], mcVersion: string, gameDirectory: string) =>
    ipcRenderer.invoke('lunar:writeConfig', mods, mcVersion, gameDirectory),

  // Modrinth Browser
  modrinthSearch: (params) => ipcRenderer.invoke('modrinth:search', params),
  modrinthDetails: (slug, mcVersion) => ipcRenderer.invoke('modrinth:details', slug, mcVersion),
  modrinthInstall: (params) => ipcRenderer.invoke('modrinth:install', params),
  modrinthCheckUpdates: (mcVersion, gameDirectory, profileId) =>
    ipcRenderer.invoke('modrinth:checkUpdates', mcVersion, gameDirectory, profileId),
  listInstalledAddons: (mcVersion, gameDirectory, profileId) =>
    ipcRenderer.invoke('addons:list', mcVersion, gameDirectory, profileId),
  toggleAddon: (filePath, enable) => ipcRenderer.invoke('addons:toggle', filePath, enable),
  deleteAddon: (filePath) => ipcRenderer.invoke('addons:delete', filePath),

  // Cloud Sync 6.0
  cloudSyncPush: (params) => ipcRenderer.invoke('cloudSync:push', params),
  cloudSyncPull: (params) => ipcRenderer.invoke('cloudSync:pull', params),
  cloudSyncStatus: (account) => ipcRenderer.invoke('cloudSync:status', account),
  cloudSyncExportCode: (params) => ipcRenderer.invoke('cloudSync:exportCode', params),
  cloudSyncImportCode: (params) => ipcRenderer.invoke('cloudSync:importCode', params),
  cloudSyncRestoreSnapshot: (params) => ipcRenderer.invoke('cloudSync:restoreSnapshot', params),

  // Galleria Screenshot F2 & Clip
  mediaList: (gameDirectory) => ipcRenderer.invoke('media:list', gameDirectory),
  mediaCopyToClipboard: (filePath) => ipcRenderer.invoke('media:copyToClipboard', filePath),
  mediaDelete: (filePath) => ipcRenderer.invoke('media:delete', filePath),
  mediaReveal: (filePath) => ipcRenderer.invoke('media:reveal', filePath),
  mediaShareToFriend: (params) => ipcRenderer.invoke('media:shareToFriend', params),

  // Server Pinger
  pingServer: (address, port) => ipcRenderer.invoke('server:ping', address, port),

  // Discord RPC
  updateDiscordPresence: (state, details, version) =>
    ipcRenderer.invoke('discord:update', state, details, version),

  // Social, Friends & Self-Host World
  socialGetSnapshot: () => ipcRenderer.invoke('social:getSnapshot'),
  socialSendFriendRequest: (username) => ipcRenderer.invoke('social:sendFriendRequest', username),
  socialAcceptFriendRequest: (username) => ipcRenderer.invoke('social:acceptFriendRequest', username),
  socialDeclineFriendRequest: (username) =>
    ipcRenderer.invoke('social:declineFriendRequest', username),
  socialRemoveFriend: (username) => ipcRenderer.invoke('social:removeFriend', username),
  socialSendDM: (toUsername, text) => ipcRenderer.invoke('social:sendDM', toUsername, text),
  socialSendWorldInvite: (toUsername) => ipcRenderer.invoke('social:sendWorldInvite', toUsername),
  worldHostStart: (params) => ipcRenderer.invoke('worldHost:start', params),
  worldHostStop: () => ipcRenderer.invoke('worldHost:stop'),
  worldHostPrepareJoin: (params) => ipcRenderer.invoke('worldHost:prepareJoin', params),

  // Party Mode & Proximity Voice Chat
  socialGetPartySnapshot: () => ipcRenderer.invoke('social:getPartySnapshot'),
  socialCreateParty: () => ipcRenderer.invoke('social:createParty'),
  socialInviteParty: (username) => ipcRenderer.invoke('social:inviteParty', username),
  socialAcceptPartyInvite: (partyId, from) =>
    ipcRenderer.invoke('social:acceptPartyInvite', partyId, from),
  socialDeclinePartyInvite: (partyId) => ipcRenderer.invoke('social:declinePartyInvite', partyId),
  socialLeaveParty: () => ipcRenderer.invoke('social:leaveParty'),
  socialKickPartyMember: (username) => ipcRenderer.invoke('social:kickPartyMember', username),
  socialWarpParty: () => ipcRenderer.invoke('social:warpParty'),
  socialSetVoiceSettings: (patch) => ipcRenderer.invoke('social:setVoiceSettings', patch),

  // Obsidian Schematics Studio
  schematicsSaveActive: (schematic, mcVersion, gameDirectory, profileId) =>
    ipcRenderer.invoke('schematics:saveActive', schematic, mcVersion, gameDirectory, profileId),
  schematicsGetActive: (mcVersion, gameDirectory, profileId) =>
    ipcRenderer.invoke('schematics:getActive', mcVersion, gameDirectory, profileId),
  schematicsClearActive: (mcVersion, gameDirectory, profileId) =>
    ipcRenderer.invoke('schematics:clearActive', mcVersion, gameDirectory, profileId),
  schematicsImportFile: () => ipcRenderer.invoke('schematics:importFile'),

  // Real-time Event Listeners
  onLaunchProgress: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: LaunchProgressPayload) =>
      callback(payload)
    ipcRenderer.on('launch:progress', listener)
    return () => ipcRenderer.removeListener('launch:progress', listener)
  },
  onConsoleLog: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, entry: ConsoleLogEntry) => callback(entry)
    ipcRenderer.on('console:log', listener)
    return () => ipcRenderer.removeListener('console:log', listener)
  },
  onCrashReport: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, report: CrashAnalysis) => callback(report)
    ipcRenderer.on('launcher:crash', listener)
    return () => ipcRenderer.removeListener('launcher:crash', listener)
  },
  onGameExit: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      data: { code: number | null; signal: string | null }
    ) => callback(data)
    ipcRenderer.on('launcher:exit', listener)
    return () => ipcRenderer.removeListener('launcher:exit', listener)
  },
  onLiveTelemetry: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      data: { fps?: number; server?: string; bridgeConnected?: boolean }
    ) => callback(data)
    ipcRenderer.on('telemetry:update', listener)
    return () => ipcRenderer.removeListener('telemetry:update', listener)
  },
  onIngameCosmeticsSync: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      data: { cosmetics: Record<string, string | null>; skinModel?: 'classic' | 'slim' }
    ) => callback(data)
    ipcRenderer.on('locker:ingame-sync', listener)
    return () => ipcRenderer.removeListener('locker:ingame-sync', listener)
  },
  // Obsidian Figurine CCG
  ccgGetState: () => ipcRenderer.invoke('ccg:getState'),
  ccgOpenPack: (packId: string, freeDaily?: boolean) =>
    ipcRenderer.invoke('ccg:openPack', packId, freeDaily),
  ccgClaimMission: (missionId: string) => ipcRenderer.invoke('ccg:claimMission', missionId),
  ccgSalvage: (cardId: string) => ipcRenderer.invoke('ccg:salvage', cardId),
  ccgNpcTrade: (dealId: string, atTradingSpot: boolean) =>
    ipcRenderer.invoke('ccg:npcTrade', dealId, atTradingSpot),
  ccgDeleteSpot: (spotId: string) => ipcRenderer.invoke('ccg:deleteSpot', spotId),
  ccgSpinWheel: (setId) => ipcRenderer.invoke('ccg:spinWheel', setId),

  onIngameHudSync: (callback) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      data: { overrides: Record<string, Record<string, unknown>>; updatedAt?: number }
    ) => callback(data)
    ipcRenderer.on('hud:ingame-sync', listener)
    return () => ipcRenderer.removeListener('hud:ingame-sync', listener)
  },
  onCcgStateUpdated: (callback) => {
    const listener = (_event: Electron.IpcRendererEvent, snapshot: CcgProfileSnapshot) =>
      callback(snapshot)
    ipcRenderer.on('ccg:state-updated', listener)
    return () => ipcRenderer.removeListener('ccg:state-updated', listener)
  }
}

contextBridge.exposeInMainWorld('clientAPI', clientAPI)
