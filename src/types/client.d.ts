/// <reference types="vite/client" />

export type ViewId =
  | 'home'
  | 'mods'
  | 'hud'
  | 'automod'
  | 'schematics'
  | 'cosmetics'
  | 'modrinth'
  | 'gallery'
  | 'servers'
  | 'social'
  | 'ccg'
  | 'console'
  | 'settings'

export type ModCategory = 'hud' | 'pvp' | 'world' | 'performance'

export type ModSettingType =
  | 'boolean'
  | 'slider'
  | 'color'
  | 'select'
  | 'keybind'
  | 'text'
  | 'crosshair'
  | 'macros'

export interface ModSettingSchema {
  key: string
  label: string
  description?: string
  type: ModSettingType
  min?: number
  max?: number
  step?: number
  unit?: string
  options?: { label: string; value: string }[]
}

export interface HudPosition {
  x: number // 0..100 percentage of screen width
  y: number // 0..100 percentage of screen height
  scale: number // 0.5..2.5
  anchor: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right'
}

export interface ModConfig {
  id: string
  name: string
  description: string
  category: ModCategory
  icon: string
  enabled: boolean
  isHud: boolean
  hud?: HudPosition
  color: string
  backgroundColor: string
  backgroundOpacity: number
  borderEnabled: boolean
  textShadow: boolean
  chroma: boolean
  keybind: string
  tags: string[]
  badge?: string
  favorite?: boolean
  settings: Record<string, string | number | boolean | number[] | string[]>
  schema: ModSettingSchema[]
}

export interface HudElement {
  modId: string
  name: string
  x: number
  y: number
  scale: number
  width: number
  height: number
  color: string
  chroma: boolean
  backgroundColor: string
  backgroundOpacity: number
  borderEnabled: boolean
  textShadow: boolean
  previewText: string
}

export type AccountType = 'cracked' | 'microsoft'
export type SkinModel = 'classic' | 'slim'

export interface CosmeticEquip {
  capeId: string | null
  wingsId: string | null
  haloId: string | null
  bandanaId: string | null
  petId?: string | null
  auraId?: string | null
  backId?: string | null
  suitId?: string | null
  companionId?: string | null
  trailId?: string | null
  killEffectId?: string | null
  emoteWheel?: string[]
  animationPack?: 'default' | 'mage' | 'ninja' | 'knight' | 'cyber' | 'phantom'
  auraColor: string
  logoColor?: string
  badgeId?: string | null
  nametagStyle?: 'minimal' | 'pill' | 'clean'
}

export interface SavedOutfit {
  id: string
  name: string
  createdAt: number
  skinDataUrl: string | null
  skinModel: SkinModel
  skinSourceName?: string
  cosmetics: CosmeticEquip
}

export interface Account {
  id: string
  username: string
  uuid: string
  type: AccountType
  accessToken: string
  msRefreshToken?: string
  tokenExpiresAt?: number
  xuid?: string
  skinUrl: string | null
  skinDataUrl: string | null
  skinModel: SkinModel
  skinSourceName?: string
  cosmetics: CosmeticEquip
  /** Obsidian ID Cracked Account Protection (salted scrypt hash, never plaintext) */
  protected?: boolean
  passwordSalt?: string
  passwordHash?: string
  ownerDeviceId?: string
  requirePasswordOnLaunch?: boolean
  autoServerLogin?: boolean
  cloudToken?: string
  email?: string
  createdAt: number
  lastUsedAt: number
}

export interface CrackedAccountProtectionOptions {
  password: string
  requirePasswordOnLaunch?: boolean
  autoServerLogin?: boolean
}

export interface CrackedAccountSecurityStatus {
  locked: boolean
  claimedByOther: boolean
  hasGlobalClaim: boolean
  unlockedInSession: boolean
}

export interface MinecraftVersionInfo {
  id: string
  label: string
  type: 'release' | 'snapshot'
  releaseTime: string
  javaMajor: number
  fabricSupported: boolean
  recommended?: boolean
  badge?: string
  description?: string
}

export type JvmGcPreset = 'zgc-ultra' | 'g1gc-lunar' | 'shenandoah' | 'balanced'
export type FpsPreset = 'ultra-smooth' | 'competitive-pvp' | 'balanced-shaders' | 'low-end-max'
export type LoaderType = 'fabric' | 'vanilla'
export type GraphicsEngine = 'opengl-sodium' | 'vulkan'

export type ProfileIconId = 'flame' | 'swords' | 'sparkles' | 'zap' | 'box' | 'shield'

export interface ClientProfile {
  id: string
  name: string
  icon?: ProfileIconId
  isolatedDir?: boolean
  notes?: string
  createdAt?: number
  version: string
  loader: LoaderType
  graphicsEngine?: GraphicsEngine
  enableWorldHost?: boolean
  ramMB: number
  gcPreset: JvmGcPreset
  fpsPreset: FpsPreset
  resolutionWidth: number
  resolutionHeight: number
  fullscreen: boolean
  borderless: boolean
  closeOnLaunch: boolean
  gameDirectory: string
  customJvmArgs: string
  discordRpcEnabled: boolean
  autoInjectFpsStack: boolean
  autoInjectLunarCore: boolean
  ultraFluidUi: boolean
  christmasEffects?: boolean
  skinPriority?: 'server' | 'obsidian'
  autoSyncSkinsRestorer?: boolean
  autoOptifine?: boolean
  shaderPotatoBoost?: boolean
  autoHardwareBoost?: boolean
}

export interface ObsidianSchematic {
  id: string
  name: string
  category: 'farm' | 'build' | 'image' | 'imported'
  difficulty?: 'Facile' | 'Media' | 'Avanzata'
  description: string
  guide?: string[]
  width: number
  height: number
  length: number
  palette: string[]
  paletteColors: string[]
  blocks: [number, number, number, number][]
  updatedAt: number
}

export interface PartyMember {
  username: string
  role: 'leader' | 'member'
  hp: number
  maxHp: number
  server: string | null
  speaking: boolean
  muted: boolean
  updatedAt: number
}

export interface PartyInvite {
  id: string
  partyId: string
  from: string
  timestamp: number
}

export interface VoiceSettings {
  enabled: boolean
  muted: boolean
  pushToTalk: boolean
  volume: number
  maxRange: number
  partyGlobalVoice?: boolean
  inputDevice?: string
  vadThreshold?: number
  echoCancellation?: boolean
  loopback?: boolean
}

export interface VoiceTelemetryStats {
  micStatus: string
  micName: string
  availableMics: string[]
  micLevel: number
  loopback: boolean
  txFrames: number
  rxFrames: number
  connected: boolean
  channel: string
}

export interface PartySnapshot {
  inParty: boolean
  partyId: string | null
  leader: string | null
  maxSize: number
  members: PartyMember[]
  pendingInvites: PartyInvite[]
  sentInvites?: Array<{ username: string; timestamp: number }>
  voiceSettings: VoiceSettings
  voiceStats?: VoiceTelemetryStats
}

export interface HostedWorldInfo {
  roomCode: string
  worldName: string
  hostUsername: string
  mcVersion: string
  directAddress: string | null
  visibility: 'friends' | 'public'
  lanPort?: number
  connectedPeers?: number
  startedAt: number
}

export interface FriendEntry {
  username: string
  online: boolean
  activity: string
  mcVersion?: string
  currentServer?: string | null
  hostingWorld?: HostedWorldInfo | null
  skinB64?: string | null
  logoColor?: string
  addedAt: number
}

export interface FriendRequestEntry {
  username: string
  direction: 'incoming' | 'outgoing'
  createdAt: number
}

export interface DirectMessageEntry {
  id: string
  from: string
  to: string
  text: string
  timestamp: number
}

export interface WorldInviteEntry {
  id: string
  from: string
  worldName: string
  roomCode: string
  directAddress: string | null
  mcVersion: string
  timestamp: number
}

export interface SocialSnapshot {
  selfUsername: string
  mqttConnected: boolean
  onlineTotal: number
  friends: FriendEntry[]
  incomingRequests: FriendRequestEntry[]
  outgoingRequests: FriendRequestEntry[]
  hostedWorlds: HostedWorldInfo[]
  recentInvites: WorldInviteEntry[]
  messagesByFriend: Record<string, DirectMessageEntry[]>
  activeHost: HostedWorldInfo | null
}

export type LaunchStage =
  | 'idle'
  | 'checking-java'
  | 'downloading-java'
  | 'verifying-assets'
  | 'installing-fabric'
  | 'injecting-fps'
  | 'building-automods'
  | 'launching'
  | 'running'
  | 'error'

export interface LaunchProgressPayload {
  stage: LaunchStage
  message: string
  detail?: string
  percent: number
  speedMBps?: number
  currentFile?: string
  completedFiles?: number
  totalFiles?: number
  pid?: number
}

export interface ConsoleLogEntry {
  id: string
  timestamp: string
  level: 'INFO' | 'WARN' | 'ERROR' | 'FATAL' | 'SYSTEM' | 'BRIDGE' | 'SUCCESS'
  source: string
  message: string
}

export type CrashDoctorFixId =
  | 'quarantine-mod'
  | 'remove-viafabricplus'
  | 'switch-opengl'
  | 'tune-ram'
  | 'clean-natives'
  | 'reset-fps-configs'
  | 'repair-fabric-java'

export interface CrashDoctorFixAction {
  id: CrashDoctorFixId
  label: string
  description: string
  recommended?: boolean
  targetFilePath?: string
}

export interface CrashDoctorReport {
  scannedAt: number
  hasIssue: boolean
  category:
    | 'healthy'
    | 'mod-conflict'
    | 'network-protocol'
    | 'gpu-vulkan'
    | 'memory-jvm'
    | 'java-mismatch'
    | 'natives-assets'
    | 'unknown'
  severity: 'ok' | 'warning' | 'critical'
  title: string
  summary: string
  probableCause: string
  sourceFile?: string
  excerpt: string
  offendingMod?: {
    modId: string
    fileName: string
    filePath: string
    version?: string
  }
  fixes: CrashDoctorFixAction[]
}

export interface CrashAnalysis {
  exitCode: number
  summary: string
  probableCause: string
  suggestedFix: string
  canAutoFix: boolean
  fixAction?: 'reinstall-java' | 'reset-fps-mods' | 'lower-ram' | 'clean-natives' | 'switch-vanilla'
  rawSnippet: string
  doctorReport?: CrashDoctorReport
}

export interface ServerEntry {
  id: string
  name: string
  address: string
  port: number
  category: 'PvP' | 'Minigames' | 'SMP' | 'Practice' | 'Custom'
  crackedFriendly: boolean
  featured?: boolean
  description?: string
}

export interface ServerStatus {
  address: string
  port: number
  online: boolean
  latencyMs: number
  playersOnline: number
  playersMax: number
  versionName: string
  protocol: number
  motdClean: string
  motdHtml: string
  favicon: string | null
  checkedAt: number
  error?: string
}

export type AutoModKind = 'hud' | 'macro' | 'visual' | 'mechanics' | 'tweaks' | 'pack'

export interface AutoHudCondition {
  variable: string
  operator: '<' | '>' | '<=' | '>=' | '=='
  threshold: number
  alertColor: string
}

export interface AutoMacroStep {
  command: string
  delayMs: number
}

export interface AutoModRecipe {
  id: string
  modId: string
  name: string
  version: string
  mcVersion: string
  kind: AutoModKind
  description: string
  enabled: boolean
  jarPath?: string
  jarSizeBytes?: number
  builtAt?: number
  accentColor: string
  // Kind-specific payload
  hudConfig?: {
    template: string
    variables: string[]
    posX: number
    posY: number
    scale: number
    color: string
    chroma: boolean
    conditions: AutoHudCondition[]
  }
  macroConfig?: {
    triggerType: 'keybind' | 'low-health' | 'inventory-full' | 'on-join' | 'on-kill'
    triggerKey: string
    healthThreshold: number
    playSoundAlert: boolean
    highlightBorder: boolean
    steps: AutoMacroStep[]
  }
  visualConfig?: {
    skyColor: string
    fogDensity: number
    waterColor: string
    particleScale: number
    animationSpeed: number
    removeNausea: boolean
    removeDarkness: boolean
    removeBlindness: boolean
    removePumpkinBlur: boolean
    customHitSound: 'none' | 'orb' | 'anvil' | 'bell' | 'arrow'
    hitSoundPitch: number
  }
  packConfig?: {
    presetId: 'bedwars-pvp' | 'smp-redstone' | 'ultra-low-end'
    includedSlugs: string[]
    optionsOverrides: Record<string, string>
  }
}

export type ModrinthProjectType = 'mod' | 'shader' | 'resourcepack' | 'modpack'
export type ModrinthSortIndex = 'relevance' | 'downloads' | 'follows' | 'newest' | 'updated'

export interface ModrinthSearchResult {
  project_id: string
  slug: string
  title: string
  description: string
  author: string
  downloads: number
  follows: number
  icon_url: string | null
  categories: string[]
  versions: string[]
  project_type: ModrinthProjectType
  date_modified: string
}

export interface ModrinthProjectDetails {
  id: string
  slug: string
  title: string
  description: string
  body: string
  icon_url?: string
  downloads: number
  followers: number
  categories: string[]
  project_type: ModrinthProjectType
  license?: string
  source_url?: string
  gallery: { url: string; title?: string; description?: string }[]
  versions: {
    id: string
    name: string
    version_number: string
    version_type: string
    game_versions: string[]
    loaders: string[]
    requiredDepsCount: number
  }[]
}

export interface ModrinthUpdateInfo {
  filePath: string
  fileName: string
  projectId: string
  currentVersion: string
  latestVersion: string
  latestVersionId: string
  title: string
}

export interface InstalledAddon {
  id: string
  slug: string
  title: string
  versionNumber: string
  fileName: string
  filePath: string
  mcVersion: string
  type: 'mod' | 'shader' | 'resourcepack' | 'modpack' | 'fps-core' | 'automod'
  enabled: boolean
  sha512?: string
  sizeBytes: number
  installedAt: number
}

export interface CloudSyncBundle {
  schemaVersion: number
  updatedAt: number
  deviceLabel: string
  accountUsername?: string
  hudAndMods?: ModConfig[]
  locker?: {
    savedOutfits: SavedOutfit[]
    activeCosmetics: CosmeticEquip
    skinModel: SkinModel
    skinSourceName?: string
  }
  profiles?: {
    profiles: ClientProfile[]
    activeProfileId: string
  }
  videoAndKeybinds?: Record<string, string>
}

export interface CloudSyncSnapshotInfo {
  id: string
  createdAt: number
  deviceLabel: string
  sizeBytes: number
  source: 'local' | 'cloud' | 'mqtt' | 'code'
}

export interface MediaItem {
  id: string
  fileName: string
  filePath: string
  type: 'screenshot' | 'clip'
  sizeBytes: number
  createdAt: number
  mediaUrl: string
  profileTag: string
}

export type HardwareDeviceClass =
  | 'potato'
  | 'budget-laptop'
  | 'midrange-gaming'
  | 'high-end-gaming'
  | 'workstation'

export interface HardwareProfile {
  signature: string
  cpuModel: string
  cpuShortName: string
  logicalThreads: number
  estimatedPhysicalCores: number
  cpuBaseMhz: number
  isHybridIntelCpu: boolean
  isLaptop: boolean
  cpuTier: 'low' | 'mid' | 'high' | 'enthusiast'
  totalRamMB: number
  freeRamMB: number
  ramTier: 'constrained' | 'standard' | 'abundant'
  gpuNames: string[]
  primaryGpu: string
  gpuVendor: 'nvidia' | 'amd' | 'intel' | 'unknown'
  gpuTier: 'integrated' | 'entry' | 'mid-dedicated' | 'high-dedicated'
  primaryVramMB: number | null
  hasStrongDedicatedGpu: boolean
  isIntegratedOnlyGpu: boolean
  hasNvidiaMeshShaders: boolean
  isOptimusDualGpu: boolean
  deviceClass: HardwareDeviceClass
  deviceClassLabel: string
  hardwareScore: number
}

export interface HardwareBoostPlan {
  hardware: HardwareProfile
  recommendedRamMB: number
  recommendedShaderRamMB: number
  recommendedGcPreset: JvmGcPreset
  recommendedGraphicsEngine: GraphicsEngine
  recommendedFpsPreset: FpsPreset
  sodiumChunkThreads: number
  c2meParallelism: number
  enableC2me: boolean
  mcBgThreads: number
  parallelGcThreads: number
  concGcThreads: number
  g1HeapRegionSizeMB: 4 | 8 | 16
  entityCullingDistance: number
  entityHitboxLimit: number
  fontAtlasSize: 512 | 1024
  mapAtlasSize: 1024 | 2048
  processPriority: 'NORMAL' | 'ABOVE_NORMAL'
  enableNvidiumOnOpenGl: boolean
  forceOpenGlOn264: boolean
  activeBoostBadges: string[]
  activeBoostReasons: string[]
}

export interface SystemMetrics {
  totalRamMB: number
  freeRamMB: number
  usedRamPercent: number
  cpuModel: string
  cpuCores: number
  cpuUsagePercent: number
  platform: string
  arch: string
  gamePid: number | null
  liveFps: number | null
  bridgeConnected: boolean
  bridgePort: number
  skinServerPort: number
  installedJavaVersions: number[]
  onlinePeersCount?: number
  hardware?: HardwareProfile
  boostPlan?: HardwareBoostPlan
}

export interface ToastMessage {
  id: string
  type: 'info' | 'success' | 'warning' | 'error'
  title: string
  description?: string
}

export interface LaunchRequestPayload {
  profile: ClientProfile
  account: Account
  mods: ModConfig[]
  autoMods: AutoModRecipe[]
  quickJoinServer?: { address: string; port: number }
}

export type UpdateState =
  | 'idle'
  | 'dev-mode'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'error'

export interface UpdateStatusPayload {
  state: UpdateState
  currentVersion: string
  newVersion?: string
  percent?: number
  speedMBps?: number
  releaseUrl?: string
  releaseNotes?: string
  message: string
}

export interface ClientAPI {
  // Auto-Updater
  getAppVersion: () => Promise<string>
  updaterGetStatus: () => Promise<UpdateStatusPayload>
  updaterCheck: () => Promise<UpdateStatusPayload>
  updaterInstall: () => Promise<boolean>
  onUpdateStatus: (callback: (status: UpdateStatusPayload) => void) => () => void

  // Window Controls
  windowMinimize: () => Promise<void>
  windowMaximize: () => Promise<boolean>
  windowClose: () => Promise<void>
  windowIsMaximized: () => Promise<boolean>

  // Config & Persistence
  configGetAll: () => Promise<Record<string, unknown>>
  configSet: (key: string, value: unknown) => Promise<boolean>
  openDirectory: (dirPath?: string) => Promise<void>
  selectDirectory: () => Promise<string | null>
  selectSkinFile: () => Promise<{ dataUrl: string; fileName: string } | null>
  clearCache: (mcVersion?: string) => Promise<{ freedMB: number }>

  // System & Diagnostics
  getSystemMetrics: () => Promise<SystemMetrics>
  getHardwareBoostPlan: (mcVersion?: string, fpsPreset?: FpsPreset) => Promise<HardwareBoostPlan>
  fetchMinecraftVersions: () => Promise<MinecraftVersionInfo[]>
  checkJavaStatus: (majorVersion: number) => Promise<{ installed: boolean; path: string | null; version: string | null }>
  installJava: (majorVersion: number) => Promise<{ success: boolean; path?: string; error?: string }>
  autoFixDependencies: (mcVersion: string, loader: LoaderType) => Promise<{ success: boolean; actions: string[] }>

  // Smart Crash Doctor
  crashDoctorScan: (params: {
    mcVersion: string
    loader: LoaderType
    gameDirectory: string
    profileId?: string
    ramMB: number
    graphicsEngine?: GraphicsEngine
    tailLogs?: string[]
    exitCode?: number
  }) => Promise<CrashDoctorReport>
  crashDoctorApplyFix: (params: {
    fixId: CrashDoctorFixId
    mcVersion: string
    loader: LoaderType
    gameDirectory: string
    profileId?: string
    offendingFilePath?: string
  }) => Promise<{ success: boolean; actions: string[]; profilePatch?: Partial<ClientProfile> }>

  // Auth & Skins/Cosmetics
  createCrackedAccount: (
    username: string,
    skinSource?: string,
    options?: CrackedAccountProtectionOptions
  ) => Promise<Account>
  protectCrackedAccount: (
    account: Account,
    options: CrackedAccountProtectionOptions
  ) => Promise<Account>
  unlockCrackedAccount: (
    account: Account,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>
  lockCrackedAccount: (username: string) => Promise<boolean>
  checkCrackedAccountStatus: (account: Account) => Promise<CrackedAccountSecurityStatus>
  registerObsidianAccount: (params: {
    username: string
    password: string
    email?: string
    skinSource?: string
    autoServerLogin?: boolean
    requirePasswordOnLaunch?: boolean
  }) => Promise<{ ok: boolean; account?: Account; error?: string }>
  loginObsidianAccount: (params: {
    username: string
    password: string
    skinSource?: string
    autoServerLogin?: boolean
    requirePasswordOnLaunch?: boolean
  }) => Promise<{ ok: boolean; account?: Account; error?: string }>
  changeObsidianPassword: (params: {
    username: string
    currentPassword: string
    newPassword: string
    token?: string
  }) => Promise<{ ok: boolean; token?: string; message?: string; error?: string }>
  checkUsernameRegistered: (username: string) => Promise<{ ok: boolean; exists: boolean; username?: string }>
  fetchSkinByUsername: (username: string) => Promise<{ dataUrl: string; model: SkinModel; resolvedName: string } | null>
  startMicrosoftLogin: () => Promise<{ success: boolean; account?: Account; error?: string }>
  syncSkinAndCosmetics: (account: Account, mcVersion: string, gameDirectory: string) => Promise<{ skinUrl: string; capeUrl: string | null }>
  getPublicSkinCommand: (account: Account) => Promise<{
    command: string | null
    sourceType: 'mojang' | 'url' | 'none'
    url?: string | null
    hash?: string | null
  }>

  // Launcher Execution
  launchGame: (payload: LaunchRequestPayload) => Promise<{ success: boolean; pid?: number; error?: string }>
  killGame: () => Promise<boolean>

  // Auto-Mod Factory & Live Bridge
  buildProceduralMod: (recipe: AutoModRecipe, gameDirectory: string) => Promise<{ success: boolean; recipe?: AutoModRecipe; error?: string }>
  buildAutoPack: (
    presetId: 'bedwars-pvp' | 'smp-redstone' | 'ultra-low-end',
    mcVersion: string,
    gameDirectory: string
  ) => Promise<{ success: boolean; installedCount: number; recipe?: AutoModRecipe; error?: string }>
  deleteAutoMod: (jarPath: string) => Promise<boolean>
  exportAutoModJar: (jarPath: string, suggestedName: string) => Promise<{ exported: boolean; destination?: string }>
  syncLiveBridge: (type: string, payload: unknown) => Promise<{ connectedClients: number }>
  writeLunarModsConfig: (mods: ModConfig[], mcVersion: string, gameDirectory: string) => Promise<boolean>

  // Modrinth Browser
  modrinthSearch: (params: {
    query: string
    projectType: ModrinthProjectType
    mcVersion: string
    limit?: number
    sortIndex?: ModrinthSortIndex
    category?: string
  }) => Promise<ModrinthSearchResult[]>
  modrinthDetails: (slug: string, mcVersion: string) => Promise<ModrinthProjectDetails | null>
  modrinthInstall: (params: {
    slug: string
    title: string
    projectType: ModrinthProjectType
    mcVersion: string
    gameDirectory: string
    profileId?: string
    versionId?: string
    installDependencies?: boolean
  }) => Promise<{ success: boolean; addon?: InstalledAddon; installedDependencies?: string[]; error?: string }>
  modrinthCheckUpdates: (
    mcVersion: string,
    gameDirectory: string,
    profileId?: string
  ) => Promise<ModrinthUpdateInfo[]>
  listInstalledAddons: (mcVersion: string, gameDirectory: string, profileId?: string) => Promise<InstalledAddon[]>
  toggleAddon: (filePath: string, enable: boolean) => Promise<{ success: boolean; newPath: string }>
  deleteAddon: (filePath: string) => Promise<boolean>

  // Cloud Sync 6.0
  cloudSyncPush: (params: {
    bundle: Omit<CloudSyncBundle, 'schemaVersion' | 'updatedAt' | 'deviceLabel' | 'videoAndKeybinds'>
    account?: Account | null
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }) => Promise<{ ok: boolean; updatedAt: number; channels: string[]; error?: string }>
  cloudSyncPull: (params: {
    account?: Account | null
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }) => Promise<{ ok: boolean; source?: 'cloud' | 'mqtt' | 'local'; bundle?: CloudSyncBundle; error?: string }>
  cloudSyncStatus: (account?: Account | null) => Promise<{
    snapshots: CloudSyncSnapshotInfo[]
    lastSyncAt: number | null
    hasCloudToken: boolean
  }>
  cloudSyncExportCode: (params: {
    bundle: Omit<CloudSyncBundle, 'schemaVersion' | 'updatedAt' | 'deviceLabel' | 'videoAndKeybinds'>
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }) => Promise<{ ok: boolean; code?: string; error?: string }>
  cloudSyncImportCode: (params: {
    code: string
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }) => Promise<{ ok: boolean; bundle?: CloudSyncBundle; error?: string }>
  cloudSyncRestoreSnapshot: (params: {
    snapshotId: string
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }) => Promise<{ ok: boolean; bundle?: CloudSyncBundle; error?: string }>

  // Galleria Screenshot F2 & Clip
  mediaList: (gameDirectory: string) => Promise<MediaItem[]>
  mediaCopyToClipboard: (filePath: string) => Promise<{ ok: boolean; error?: string }>
  mediaDelete: (filePath: string) => Promise<{ ok: boolean; error?: string }>
  mediaReveal: (filePath: string) => Promise<void>
  mediaShareToFriend: (params: {
    friendUsername: string
    filePath: string
    caption?: string
  }) => Promise<{ ok: boolean; error?: string }>

  // Server Pinger
  pingServer: (address: string, port: number) => Promise<ServerStatus>

  // Discord RPC
  updateDiscordPresence: (state: string, details: string, version?: string) => Promise<boolean>

  // Social, Friends & Self-Host World
  socialGetSnapshot: () => Promise<SocialSnapshot>
  socialSendFriendRequest: (username: string) => Promise<{ ok: boolean; error?: string }>
  socialAcceptFriendRequest: (username: string) => Promise<{ ok: boolean }>
  socialDeclineFriendRequest: (username: string) => Promise<{ ok: boolean }>
  socialRemoveFriend: (username: string) => Promise<{ ok: boolean }>
  socialSendDM: (toUsername: string, text: string) => Promise<{ ok: boolean; error?: string }>
  socialSendWorldInvite: (toUsername?: string) => Promise<{ ok: boolean; sentCount: number; error?: string }>
  worldHostStart: (params: {
    lanPort: number
    worldName: string
    visibility: 'friends' | 'public'
    mcVersion: string
  }) => Promise<{ ok: boolean; host?: HostedWorldInfo; error?: string }>
  worldHostStop: () => Promise<{ ok: boolean }>
  worldHostPrepareJoin: (params: {
    roomCode: string
    directAddress?: string | null
  }) => Promise<{ ok: boolean; connectAddress?: string; mode?: 'direct' | 'obsidian-relay'; error?: string }>

  // Party Mode & Proximity Voice Chat
  socialGetPartySnapshot: () => Promise<PartySnapshot>
  socialCreateParty: () => Promise<{ ok: boolean; snapshot?: PartySnapshot; error?: string }>
  socialInviteParty: (username: string) => Promise<{ ok: boolean; error?: string }>
  socialAcceptPartyInvite: (partyId: string, from: string) => Promise<{ ok: boolean; snapshot?: PartySnapshot; error?: string }>
  socialDeclinePartyInvite: (partyId: string) => Promise<{ ok: boolean }>
  socialLeaveParty: () => Promise<{ ok: boolean }>
  socialKickPartyMember: (username: string) => Promise<{ ok: boolean }>
  socialWarpParty: () => Promise<{ ok: boolean; error?: string }>
  socialSetVoiceSettings: (patch: Partial<VoiceSettings>) => Promise<{ ok: boolean; voiceSettings?: VoiceSettings }>

  // Obsidian Schematics Studio
  schematicsSaveActive: (
    schematic: ObsidianSchematic,
    mcVersion: string,
    gameDirectory: string,
    profileId?: string
  ) => Promise<{ ok: boolean; path?: string; error?: string }>
  schematicsGetActive: (
    mcVersion: string,
    gameDirectory: string,
    profileId?: string
  ) => Promise<ObsidianSchematic | null>
  schematicsClearActive: (mcVersion: string, gameDirectory: string, profileId?: string) => Promise<{ ok: boolean }>
  schematicsImportFile: () => Promise<{ ok: boolean; schematic?: ObsidianSchematic; error?: string }>

  // Obsidian Figurine CCG (Cards, Packs, Missions, Trading Posts & P2P Trades)
  ccgGetState: () => Promise<CcgProfileSnapshot>
  ccgOpenPack: (packId: string, freeDaily?: boolean) => Promise<CcgOpenPackResult>
  ccgClaimMission: (missionId: string) => Promise<{ ok: boolean; coins?: number; reward?: number; error?: string }>
  ccgSalvage: (cardId: string) => Promise<{ ok: boolean; coins?: number; error?: string }>
  ccgNpcTrade: (dealId: string, atTradingSpot: boolean) => Promise<{ ok: boolean; cardId?: string; coins?: number; error?: string }>
  ccgDeleteSpot: (spotId: string) => Promise<{ ok: boolean; error?: string }>
  ccgSpinWheel: (setId: CcgSetId) => Promise<CcgWheelSpinResult>

  // Real-time Event Listeners (Main -> Renderer)
  onLaunchProgress: (callback: (payload: LaunchProgressPayload) => void) => () => void
  onConsoleLog: (callback: (entry: ConsoleLogEntry) => void) => () => void
  onCrashReport: (callback: (report: CrashAnalysis) => void) => () => void
  onGameExit: (callback: (data: { code: number | null; signal: string | null }) => void) => () => void
  onLiveTelemetry: (callback: (data: { fps?: number; server?: string; bridgeConnected?: boolean }) => void) => () => void
  onIngameCosmeticsSync: (
    callback: (data: { cosmetics: Record<string, string | null>; skinModel?: SkinModel }) => void
  ) => () => void
  onIngameHudSync: (
    callback: (data: { overrides: Record<string, Record<string, unknown>>; updatedAt?: number }) => void
  ) => () => void
  onCcgStateUpdated: (callback: (snapshot: CcgProfileSnapshot) => void) => () => void
}

export type CcgRarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic'
export type CcgSetId = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'complete'
export type CcgWheelPrizeKind = 'item' | 'kit'

export interface CcgMinecraftItemDrop {
  itemId: string
  count: number
  label?: string
  enchantments?: Record<string, number>
  potionId?: string
}

export interface CcgWheelPrizePreview {
  id: string
  title: string
  subtitle: string
  category: string
  rarity: CcgRarity
  accentHex: string
  kind: CcgWheelPrizeKind
  displayItemId: string
  displayCount?: number
  items: CcgMinecraftItemDrop[]
}

export interface CcgPendingItemReward {
  rewardId: string
  setId: CcgSetId
  prizeId: string
  prizeTitle: string
  rarity: CcgRarity
  accentHex: string
  items: CcgMinecraftItemDrop[]
  createdAt: number
}

export interface CcgSetProgress {
  id: CcgSetId
  name: string
  subtitle: string
  rarity: CcgRarity
  accentHex: string
  ownedCount: number
  totalCount: number
  completed: boolean
  freeSpinAvailable: boolean
  spinsCount: number
  reSpinCost: number
  prizePool: CcgWheelPrizePreview[]
}

export interface CcgWheelHistoryEntry {
  id: string
  setId: CcgSetId
  prizeId: string
  prizeTitle: string
  prizeSubtitle: string
  rarity: CcgRarity
  accentHex: string
  timestamp: number
}

export interface CcgWheelSpinResult {
  ok: boolean
  error?: string
  setId?: CcgSetId
  setName?: string
  wasFree?: boolean
  costCoins?: number
  coins?: number
  winnerIndex?: number
  reel?: CcgWheelPrizePreview[]
  prize?: CcgWheelPrizePreview
  rewardId?: string
  items?: CcgMinecraftItemDrop[]
  summaryText?: string
}

export interface CcgCardDef {
  id: string
  number: number
  name: string
  rarity: CcgRarity
  biome: string
  atk: number
  def: number
  salvageCoins: number
  lore: string
  accentHex: string
}

export interface CcgPackDef {
  id: string
  name: string
  subtitle: string
  costCoins: number
  cardCount: number
  coverFile: string
  oddsLabel: string
  accentHex: string
}

export interface CcgMissionState {
  id: string
  title: string
  description: string
  metric: string
  progress: number
  target: number
  rewardCoins: number
  daily: boolean
  claimed: boolean
}

export interface CcgTradingSpot {
  id: string
  name: string
  owner: string
  worldKey: string
  dimension: string
  x: number
  y: number
  z: number
  radius: number
  createdAt: number
  distance?: number
  inRange?: boolean
}

export interface CcgSpotPlayer {
  username: string
  spotId: string
  worldKey: string
  updatedAt: number
}

export interface CcgNpcDeal {
  id: string
  title: string
  wantCardId: string
  wantCount: number
  wantCoins: number
  giveCardId: string
  completed: boolean
}

export interface CcgTradeOffer {
  cards: string[]
  coins: number
  ready: boolean
}

export interface CcgTradeInvite {
  tradeId: string
  from: string
  spotId: string
  spotName: string
  createdAt: number
}

export interface CcgTradeSession {
  tradeId: string
  partner: string
  spotId: string
  spotName: string
  mine: CcgTradeOffer
  theirs: CcgTradeOffer
  status: 'active' | 'completed' | 'cancelled'
  updatedAt: number
}

export interface CcgOpenPackResult {
  ok: boolean
  error?: string
  coins?: number
  cards?: Array<{ cardId: string; isNew: boolean; rarity: CcgRarity }>
}

export interface CcgProfileSnapshot {
  username: string
  coins: number
  owned: Record<string, number>
  uniqueCount: number
  totalCards: number
  canClaimDailyPack: boolean
  missions: CcgMissionState[]
  tradingSpots: CcgTradingSpot[]
  nearbySpotPlayers: CcgSpotPlayer[]
  incomingTradeInvites: CcgTradeInvite[]
  activeTrade: CcgTradeSession | null
  npcDailyDeals: CcgNpcDeal[]
  inTradingSpot: boolean
  activeSpotId: string | null
  activeSpotName: string | null
  pendingItemRewards: CcgPendingItemReward[]
  isHostingWorld: boolean
  hostingRoomCode: string | null
  joinedHostRoomCode: string | null
  sets: CcgSetProgress[]
  availableFreeWheels: number
  wheelHistory: CcgWheelHistoryEntry[]
  updatedAt: number
}

declare global {
  interface Window {
    clientAPI?: ClientAPI
  }
}
