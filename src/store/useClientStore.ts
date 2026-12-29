import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type {
  ClientProfile,
  ConsoleLogEntry,
  CrashAnalysis,
  FpsPreset,
  GraphicsEngine,
  JvmGcPreset,
  LaunchProgressPayload,
  LoaderType,
  MinecraftVersionInfo,
  ServerEntry,
  ServerStatus,
  SystemMetrics,
  ToastMessage,
  ViewId
} from '@/types/client'

export const DEFAULT_VERSIONS: MinecraftVersionInfo[] = [
  {
    id: '26.4',
    label: '26.4 — Ultima Release',
    type: 'release',
    releaseTime: '2026-12-08T09:55:40Z',
    javaMajor: 25,
    fabricSupported: true,
    recommended: true,
    badge: 'ULTIMA • JAVA 25',
    description: 'Ultima release 2026 con Java 25, Generational ZGC, Sodium + C2ME + Krypton + MoreCulling + Self-Host World.'
  },
  {
    id: '26.1.2',
    label: '26.1.2 — Vulkan Ultra-FPS',
    type: 'release',
    releaseTime: '2026-04-20T12:00:00Z',
    javaMajor: 25,
    fabricSupported: true,
    badge: 'VULKAN READY',
    description: 'Release 26.1.2 con supporto nativo VulkanMod 0.6.8 + C2ME + Krypton + e4mc per massimi FPS.'
  },
  {
    id: '26.3',
    label: '26.3 — Wilderness Bound',
    type: 'release',
    releaseTime: '2026-09-15T12:00:00Z',
    javaMajor: 25,
    fabricSupported: true,
    badge: 'JAVA 25',
    description: 'Release 26.3 con Java 25, Generational ZGC ultra-fluido e Fabric 0.19+.'
  },
  {
    id: '26.2',
    label: '26.2 — Game Drop',
    type: 'release',
    releaseTime: '2026-06-18T12:00:00Z',
    javaMajor: 25,
    fabricSupported: true,
    badge: 'JAVA 25',
    description: 'Release 26.2 con supporto completo Sodium e mod FPS Boost.'
  },
  {
    id: '26.1',
    label: '26.1 — Tiny Takeover',
    type: 'release',
    releaseTime: '2026-03-24T12:00:00Z',
    javaMajor: 25,
    fabricSupported: true,
    badge: 'JAVA 25',
    description: 'Prima major drop 2026 basata su Java 25.'
  },
  {
    id: '1.21.4',
    label: '1.21.4 — The Garden Awakens',
    type: 'release',
    releaseTime: '2024-12-03T12:00:00Z',
    javaMajor: 21,
    fabricSupported: true,
    badge: 'STABILE • JAVA 21',
    description: 'Versione molto diffusa sui server SMP e Survival.'
  },
  {
    id: '1.21.1',
    label: '1.21.1 — Tricky Trials',
    type: 'release',
    releaseTime: '2024-08-08T12:00:00Z',
    javaMajor: 21,
    fabricSupported: true,
    badge: 'MODDING',
    description: 'Massima compatibilità per modpack e shader Iris.'
  },
  {
    id: '1.20.4',
    label: '1.20.4 — Trails & Tales',
    type: 'release',
    releaseTime: '2023-12-07T12:00:00Z',
    javaMajor: 17,
    fabricSupported: true,
    badge: 'PVP MODERN',
    description: 'Standard per Crystal PvP, SMP e server competitivi.'
  },
  {
    id: '1.20.1',
    label: '1.20.1 — Classic Modern',
    type: 'release',
    releaseTime: '2023-06-12T12:00:00Z',
    javaMajor: 17,
    fabricSupported: true,
    description: 'Vasto ecosistema di mod Fabric e resource pack.'
  },
  {
    id: '1.19.4',
    label: '1.19.4 — The Wild Update',
    type: 'release',
    releaseTime: '2023-03-14T12:00:00Z',
    javaMajor: 17,
    fabricSupported: true,
    description: 'Ottime prestazioni su hardware leggeri.'
  },
  {
    id: '1.16.5',
    label: '1.16.5 — Nether Update',
    type: 'release',
    releaseTime: '2021-01-15T12:00:00Z',
    javaMajor: 8,
    fabricSupported: true,
    badge: 'SPEEDRUN',
    description: 'Versione leggendaria per speedrun e Bedwars moderni.'
  },
  {
    id: '1.8.9',
    label: '1.8.9 — Legacy PvP',
    type: 'release',
    releaseTime: '2015-12-09T12:00:00Z',
    javaMajor: 8,
    fabricSupported: false,
    badge: '1.8 PVP',
    description: 'Combattimento classico ad alto CPS (Hypixel / Practice).'
  }
]

export const DEFAULT_SERVERS: ServerEntry[] = [
  {
    id: 'srv-coral',
    name: 'CoralMC Italia',
    address: 'play.coralmc.it',
    port: 25565,
    category: 'Minigames',
    crackedFriendly: true,
    featured: true,
    description: 'BedWars, SkyWars, Practice e Roleplay — Accesso SP & Premium'
  },
  {
    id: 'srv-feargames',
    name: 'FearGames Network',
    address: 'mc.feargames.it',
    port: 25565,
    category: 'PvP',
    crackedFriendly: true,
    featured: true,
    description: 'BedWars competitive, KitPvP e Survival italiani — SP & Premium'
  },
  {
    id: 'srv-pika',
    name: 'PikaNetwork',
    address: 'play.pika-network.net',
    port: 25565,
    category: 'Minigames',
    crackedFriendly: true,
    featured: true,
    description: 'Mega network internazionale Cracked con BedWars, Practice e OpPrison'
  },
  {
    id: 'srv-jartex',
    name: 'JartexNetwork',
    address: 'play.jartexnetwork.com',
    port: 25565,
    category: 'Practice',
    crackedFriendly: true,
    description: 'Duels, Lifesteal SMP, Skyblock e BedWars — Supporto SP'
  },
  {
    id: 'srv-hypixel',
    name: 'Hypixel Network',
    address: 'mc.hypixel.net',
    port: 25565,
    category: 'Minigames',
    crackedFriendly: false,
    featured: true,
    description: 'Il più grande server Minecraft al mondo (richiede account Microsoft)'
  },
  {
    id: 'srv-minemen',
    name: 'Minemen Club',
    address: 'eu.minemen.club',
    port: 25565,
    category: 'Practice',
    crackedFriendly: false,
    description: 'Arena PvP competitiva EU a bassissima latenza (Premium)'
  }
]

const DEFAULT_PROFILE: ClientProfile = {
  id: 'obsidian-default',
  name: 'Obsidian HyperFPS 6.0',
  icon: 'flame',
  isolatedDir: false,
  createdAt: Date.now(),
  version: '26.4',
  loader: 'fabric',
  graphicsEngine: 'vulkan',
  enableWorldHost: true,
  ramMB: 4096,
  gcPreset: 'g1gc-lunar',
  fpsPreset: 'ultra-smooth',
  resolutionWidth: 1280,
  resolutionHeight: 720,
  fullscreen: false,
  borderless: true,
  closeOnLaunch: false,
  gameDirectory: '',
  customJvmArgs: '',
  discordRpcEnabled: true,
  autoInjectFpsStack: true,
  autoInjectLunarCore: true,
  ultraFluidUi: true,
  christmasEffects: false,
  skinPriority: 'server',
  autoSyncSkinsRestorer: true,
  autoOptifine: false,
  shaderPotatoBoost: false,
  autoHardwareBoost: true
}

export const PROFILE_TEMPLATES: {
  id: string
  name: string
  description: string
  icon: NonNullable<ClientProfile['icon']>
  patch: Partial<ClientProfile>
}[] = [
  {
    id: 'hyperfps',
    name: 'HyperFPS 6.0',
    description: 'G1GC Zero-Barrier calibrato, grafica bella intatta, Sodium/Vulkan + MoreCulling + Particle Core.',
    icon: 'zap',
    patch: {
      fpsPreset: 'ultra-smooth',
      gcPreset: 'g1gc-lunar',
      graphicsEngine: 'vulkan',
      loader: 'fabric',
      ramMB: 4096,
      autoInjectFpsStack: true,
      autoOptifine: false,
      isolatedDir: true
    }
  },
  {
    id: 'pvp',
    name: 'PvP Competitivo',
    description: 'Frame-time stabile 35ms, input raw immediato e HUD pulito per BedWars / Practice.',
    icon: 'swords',
    patch: {
      fpsPreset: 'competitive-pvp',
      gcPreset: 'g1gc-lunar',
      graphicsEngine: 'opengl-sodium',
      loader: 'fabric',
      ramMB: 4096,
      autoInjectFpsStack: true,
      autoOptifine: false,
      isolatedDir: true
    }
  },
  {
    id: 'shaders',
    name: 'Survival SMP + Shaders',
    description: 'Iris Shaders, Continuity, EMF/ETF e illuminazione dinamica per mondi curati.',
    icon: 'sparkles',
    patch: {
      fpsPreset: 'balanced-shaders',
      gcPreset: 'zgc-ultra',
      graphicsEngine: 'opengl-sodium',
      loader: 'fabric',
      ramMB: 6144,
      autoInjectFpsStack: true,
      autoOptifine: true,
      isolatedDir: true
    }
  },
  {
    id: 'modpack',
    name: 'Modpack Isolato',
    description: 'Cartella mods dedicata completamente isolata per pacchetti Modrinth (.mrpack).',
    icon: 'box',
    patch: {
      fpsPreset: 'ultra-smooth',
      gcPreset: 'g1gc-lunar',
      graphicsEngine: 'opengl-sodium',
      loader: 'fabric',
      ramMB: 6144,
      autoInjectFpsStack: false,
      autoOptifine: false,
      isolatedDir: true
    }
  }
]

const DEFAULT_LAUNCH_PROGRESS: LaunchProgressPayload = {
  stage: 'idle',
  message: 'Pronto al lancio — Minecraft 26.4',
  detail: 'Engine FPS Boost e Auto-Mod pronti',
  percent: 0
}

const DEFAULT_METRICS: SystemMetrics = {
  totalRamMB: 16384,
  freeRamMB: 8192,
  usedRamPercent: 50,
  cpuModel: 'Desktop CPU',
  cpuCores: 8,
  cpuUsagePercent: 12,
  platform: 'win32',
  arch: 'x64',
  gamePid: null,
  liveFps: null,
  bridgeConnected: false,
  bridgePort: 25585,
  skinServerPort: 25586,
  installedJavaVersions: []
}

interface ClientStoreState {
  activeView: ViewId
  profiles: ClientProfile[]
  activeProfileId: string
  profile: ClientProfile
  availableVersions: MinecraftVersionInfo[]
  launchProgress: LaunchProgressPayload
  isLaunching: boolean
  isGameRunning: boolean
  gamePid: number | null
  logs: ConsoleLogEntry[]
  crashReport: CrashAnalysis | null
  metrics: SystemMetrics
  servers: ServerEntry[]
  serverStatuses: Record<string, ServerStatus>
  toasts: ToastMessage[]
  accountModalOpen: boolean
  nametagModalOpen: boolean
  commandPaletteOpen: boolean
  crashDoctorModalOpen: boolean
  profileManagerModalOpen: boolean
  selectedModIdForModal: string | null
  autoCloudSync: boolean
  lastCloudSyncAt: number | null
  hardwareCalibratedSignature: string | null

  setActiveView: (view: ViewId) => void
  updateProfile: (partial: Partial<ClientProfile>) => void
  switchProfile: (id: string) => void
  createProfile: (input: { name: string; version?: string; icon?: ClientProfile['icon']; patch?: Partial<ClientProfile> }) => ClientProfile
  duplicateProfile: (id: string) => ClientProfile | null
  updateProfileMeta: (id: string, patch: Partial<ClientProfile>) => void
  deleteProfile: (id: string) => void
  importProfile: (incoming: ClientProfile) => ClientProfile
  replaceProfilesBundle: (bundle: { profiles: ClientProfile[]; activeProfileId: string }) => void
  setAutoCloudSync: (enabled: boolean) => void
  setLastCloudSyncAt: (ts: number | null) => void
  setHardwareCalibratedSignature: (sig: string | null) => void
  setVersion: (version: string) => void
  setLoader: (loader: LoaderType) => void
  setGraphicsEngine: (engine: GraphicsEngine) => void
  setRamMB: (ramMB: number) => void
  setGcPreset: (preset: JvmGcPreset) => void
  setFpsPreset: (preset: FpsPreset) => void
  setAvailableVersions: (versions: MinecraftVersionInfo[]) => void
  setLaunchProgress: (progress: LaunchProgressPayload) => void
  setGameRunning: (running: boolean, pid?: number | null) => void
  appendLog: (entry: ConsoleLogEntry) => void
  clearLogs: () => void
  setCrashReport: (report: CrashAnalysis | null) => void
  setMetrics: (metrics: SystemMetrics) => void
  patchTelemetry: (data: { fps?: number; bridgeConnected?: boolean }) => void
  addServer: (server: Omit<ServerEntry, 'id'>) => void
  removeServer: (id: string) => void
  setServerStatus: (key: string, status: ServerStatus) => void
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void
  dismissToast: (id: string) => void
  setAccountModalOpen: (open: boolean) => void
  setNametagModalOpen: (open: boolean) => void
  setCommandPaletteOpen: (open: boolean) => void
  setCrashDoctorModalOpen: (open: boolean) => void
  setProfileManagerModalOpen: (open: boolean) => void
  setSelectedModIdForModal: (modId: string | null) => void
}

const MAX_LOGS = 1200

export const useClientStore = create<ClientStoreState>()(
  persist(
    (set, get) => ({
      activeView: 'home',
      profiles: [DEFAULT_PROFILE],
      activeProfileId: DEFAULT_PROFILE.id,
      profile: DEFAULT_PROFILE,
      availableVersions: DEFAULT_VERSIONS,
      launchProgress: DEFAULT_LAUNCH_PROGRESS,
      isLaunching: false,
      isGameRunning: false,
      gamePid: null,
      logs: [
        {
          id: 'boot-1',
          timestamp: new Date().toLocaleTimeString('it-IT'),
          level: 'SYSTEM',
          source: 'ObsidianCore',
          message:
            'Obsidian Client v7.1.0 inizializzato — Ruota della Fortuna CCG completamente rinnovata con veri item Minecraft usabili (niente piu cosmetici del Locker), consegna in Singleplayer, Host World e Server OP (/give) + Deposito Premi.'
        }
      ],
      crashReport: null,
      metrics: DEFAULT_METRICS,
      servers: DEFAULT_SERVERS,
      serverStatuses: {},
      toasts: [],
      accountModalOpen: false,
      nametagModalOpen: false,
      commandPaletteOpen: false,
      crashDoctorModalOpen: false,
      profileManagerModalOpen: false,
      selectedModIdForModal: null,
      autoCloudSync: true,
      lastCloudSyncAt: null,
      hardwareCalibratedSignature: null,

      setActiveView: (activeView) => set({ activeView }),

      updateProfile: (partial) =>
        set((state) => {
          const next = { ...state.profile, ...partial }
          const nextProfiles = state.profiles.map((p) => (p.id === next.id ? next : p))
          if (window.clientAPI) {
            window.clientAPI.configSet('profile', next).catch(() => {})
          }
          return {
            profile: next,
            profiles: nextProfiles.length > 0 ? nextProfiles : [next]
          }
        }),

      switchProfile: (id) =>
        set((state) => {
          const found = state.profiles.find((p) => p.id === id)
          if (!found) return state
          if (window.clientAPI) {
            window.clientAPI.configSet('profile', found).catch(() => {})
          }
          return {
            activeProfileId: found.id,
            profile: found,
            launchProgress:
              state.isLaunching || state.isGameRunning
                ? state.launchProgress
                : {
                    stage: 'idle',
                    message: `Pronto al lancio — ${found.name} (MC ${found.version})`,
                    detail: `${found.loader === 'fabric' ? 'Fabric HyperFPS' : 'Vanilla'} • ${found.ramMB} MB RAM`,
                    percent: 0
                  }
          }
        }),

      createProfile: (input) => {
        const state = get()
        const id = `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
        const created: ClientProfile = {
          ...DEFAULT_PROFILE,
          ...input.patch,
          id,
          name: input.name.trim() || `Profilo ${state.profiles.length + 1}`,
          icon: input.icon ?? input.patch?.icon ?? 'flame',
          version: input.version ?? input.patch?.version ?? state.profile.version,
          gameDirectory: state.profile.gameDirectory,
          isolatedDir: input.patch?.isolatedDir ?? true,
          createdAt: Date.now()
        }
        set({
          profiles: [...state.profiles, created],
          activeProfileId: created.id,
          profile: created
        })
        if (window.clientAPI) {
          window.clientAPI.configSet('profile', created).catch(() => {})
        }
        return created
      },

      duplicateProfile: (id) => {
        const state = get()
        const src = state.profiles.find((p) => p.id === id)
        if (!src) return null
        const dupId = `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`
        const dup: ClientProfile = {
          ...src,
          id: dupId,
          name: `${src.name} (Copia)`,
          isolatedDir: true,
          createdAt: Date.now()
        }
        set({ profiles: [...state.profiles, dup] })
        return dup
      },

      updateProfileMeta: (id, patch) =>
        set((state) => {
          const nextProfiles = state.profiles.map((p) => (p.id === id ? { ...p, ...patch, id: p.id } : p))
          const nextActive = id === state.activeProfileId ? { ...state.profile, ...patch, id: state.profile.id } : state.profile
          if (id === state.activeProfileId && window.clientAPI) {
            window.clientAPI.configSet('profile', nextActive).catch(() => {})
          }
          return { profiles: nextProfiles, profile: nextActive }
        }),

      deleteProfile: (id) =>
        set((state) => {
          if (state.profiles.length <= 1) return state
          const nextProfiles = state.profiles.filter((p) => p.id !== id)
          if (nextProfiles.length === 0) return state
          const nextActive =
            id === state.activeProfileId ? nextProfiles[0] : state.profile
          if (window.clientAPI && id === state.activeProfileId) {
            window.clientAPI.configSet('profile', nextActive).catch(() => {})
          }
          return {
            profiles: nextProfiles,
            activeProfileId: nextActive.id,
            profile: nextActive
          }
        }),

      importProfile: (incoming) => {
        const state = get()
        const id = `prof-imp-${Date.now().toString(36)}`
        const clean: ClientProfile = {
          ...DEFAULT_PROFILE,
          ...incoming,
          id,
          gameDirectory: state.profile.gameDirectory,
          isolatedDir: true,
          createdAt: Date.now()
        }
        set({
          profiles: [...state.profiles, clean],
          activeProfileId: clean.id,
          profile: clean
        })
        if (window.clientAPI) {
          window.clientAPI.configSet('profile', clean).catch(() => {})
        }
        return clean
      },

      replaceProfilesBundle: (bundle) =>
        set((state) => {
          if (!Array.isArray(bundle.profiles) || bundle.profiles.length === 0) return state
          const localDir = state.profile.gameDirectory
          const restored = bundle.profiles.map((p) => ({
            ...DEFAULT_PROFILE,
            ...p,
            gameDirectory: p.gameDirectory || localDir
          }))
          const active =
            restored.find((p) => p.id === bundle.activeProfileId) ?? restored[0]
          if (window.clientAPI) {
            window.clientAPI.configSet('profile', active).catch(() => {})
          }
          return {
            profiles: restored,
            activeProfileId: active.id,
            profile: active
          }
        }),

      setAutoCloudSync: (autoCloudSync) => set({ autoCloudSync }),
      setLastCloudSyncAt: (lastCloudSyncAt) => set({ lastCloudSyncAt }),
      setHardwareCalibratedSignature: (hardwareCalibratedSignature) => set({ hardwareCalibratedSignature }),

      setVersion: (version) =>
        set((state) => {
          const vInfo = state.availableVersions.find((v) => v.id === version)
          const nextLoader: LoaderType =
            vInfo && !vInfo.fabricSupported ? 'vanilla' : state.profile.loader
          const next = { ...state.profile, version, loader: nextLoader }
          const nextProfiles = state.profiles.map((p) => (p.id === next.id ? next : p))
          if (window.clientAPI) {
            window.clientAPI.configSet('profile', next).catch(() => {})
          }
          return {
            profile: next,
            profiles: nextProfiles,
            launchProgress:
              state.isLaunching || state.isGameRunning
                ? state.launchProgress
                : {
                    stage: 'idle',
                    message: `Pronto al lancio — Minecraft ${version}`,
                    detail: `Java ${vInfo?.javaMajor ?? (version.startsWith('26.') ? 25 : 21)} • ${nextLoader === 'fabric' ? 'Fabric + HyperFPS 6.0' : 'Vanilla Ottimizzato'}`,
                    percent: 0
                  }
          }
        }),

      setLoader: (loader) => get().updateProfile({ loader }),
      setGraphicsEngine: (graphicsEngine) => get().updateProfile({ graphicsEngine }),
      setRamMB: (ramMB) => get().updateProfile({ ramMB }),
      setGcPreset: (gcPreset) => get().updateProfile({ gcPreset }),
      setFpsPreset: (fpsPreset) => {
        const gcPreset: JvmGcPreset =
          fpsPreset === 'ultra-smooth'
            ? 'zgc-ultra'
            : fpsPreset === 'competitive-pvp' || fpsPreset === 'low-end-max'
              ? 'g1gc-lunar'
              : 'balanced'
        if (fpsPreset === 'low-end-max') {
          get().updateProfile({ fpsPreset, gcPreset, autoOptifine: false })
        } else {
          get().updateProfile({ fpsPreset, gcPreset })
        }
      },

      setAvailableVersions: (versions) => {
        // Merge live Mojang versions while preserving curated metadata & 26.3 badge
        const curatedMap = new Map(DEFAULT_VERSIONS.map((v) => [v.id, v]))
        const merged: MinecraftVersionInfo[] = []
        const seen = new Set<string>()

        for (const v of versions) {
          if (seen.has(v.id)) continue
          seen.add(v.id)
          const curated = curatedMap.get(v.id)
          merged.push(curated ? { ...v, ...curated } : v)
        }
        for (const c of DEFAULT_VERSIONS) {
          if (!seen.has(c.id)) {
            merged.unshift(c)
          }
        }
        set({ availableVersions: merged })
      },

      setLaunchProgress: (launchProgress) =>
        set({
          launchProgress,
          isLaunching:
            launchProgress.stage !== 'idle' &&
            launchProgress.stage !== 'running' &&
            launchProgress.stage !== 'error',
          isGameRunning: launchProgress.stage === 'running',
          gamePid: launchProgress.pid ?? (launchProgress.stage === 'idle' ? null : get().gamePid)
        }),

      setGameRunning: (running, pid = null) =>
        set((state) => ({
          isGameRunning: running,
          isLaunching: running ? false : state.isLaunching,
          gamePid: running ? pid : null,
          launchProgress: running
            ? {
                stage: 'running',
                message: `IN GIOCO — Minecraft ${state.profile.version}`,
                detail: pid ? `PID ${pid} attivo • Live Bridge connesso` : 'Processo attivo',
                percent: 100,
                pid: pid ?? undefined
              }
            : {
                stage: 'idle',
                message: `Pronto al lancio — Minecraft ${state.profile.version}`,
                detail: 'Sessione terminata correttamente',
                percent: 0
              }
        })),

      appendLog: (entry) =>
        set((state) => {
          const next = [...state.logs, entry]
          if (next.length > MAX_LOGS) {
            next.splice(0, next.length - MAX_LOGS)
          }
          return { logs: next }
        }),

      clearLogs: () =>
        set({
          logs: [
            {
              id: `clear-${Date.now()}`,
              timestamp: new Date().toLocaleTimeString('it-IT'),
              level: 'SYSTEM',
              source: 'Console',
              message: 'Console pulita.'
            }
          ]
        }),

      setCrashReport: (crashReport) => set({ crashReport }),

      setMetrics: (metrics) => set({ metrics }),

      patchTelemetry: (data) =>
        set((state) => ({
          metrics: {
            ...state.metrics,
            liveFps: data.fps !== undefined ? data.fps : state.metrics.liveFps,
            bridgeConnected:
              data.bridgeConnected !== undefined ? data.bridgeConnected : state.metrics.bridgeConnected
          }
        })),

      addServer: (server) =>
        set((state) => ({
          servers: [
            {
              ...server,
              id: `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
            },
            ...state.servers
          ]
        })),

      removeServer: (id) =>
        set((state) => ({
          servers: state.servers.filter((s) => s.id !== id)
        })),

      setServerStatus: (key, status) =>
        set((state) => ({
          serverStatuses: { ...state.serverStatuses, [key]: status }
        })),

      pushToast: (toast) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
        set((state) => ({
          toasts: [...state.toasts.slice(-3), { ...toast, id }]
        }))
        setTimeout(() => {
          get().dismissToast(id)
        }, 4200)
      },

      dismissToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id)
        })),

      setAccountModalOpen: (accountModalOpen) => set({ accountModalOpen }),
      setNametagModalOpen: (nametagModalOpen) => set({ nametagModalOpen }),
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      setCrashDoctorModalOpen: (crashDoctorModalOpen) => set({ crashDoctorModalOpen }),
      setProfileManagerModalOpen: (profileManagerModalOpen) => set({ profileManagerModalOpen }),
      setSelectedModIdForModal: (selectedModIdForModal) => set({ selectedModIdForModal })
    }),
    {
      name: 'obsidian-client-store-v2',
      storage: createJSONStorage(() => localStorage),
      version: 4,
      migrate: (persistedState: unknown, version: number) => {
        const state = (persistedState ?? {}) as Partial<ClientStoreState>
        const baseProfile: ClientProfile = {
          ...DEFAULT_PROFILE,
          ...(state.profile ?? {})
        }
        if (version < 4 && baseProfile.fpsPreset === 'ultra-smooth' && baseProfile.gcPreset === 'zgc-ultra') {
          baseProfile.gcPreset = 'g1gc-lunar'
        } else if (version < 2 && baseProfile.fpsPreset === 'ultra-smooth' && baseProfile.gcPreset === 'balanced') {
          baseProfile.gcPreset = 'g1gc-lunar'
        }
        if (!Array.isArray(state.profiles) || state.profiles.length === 0) {
          return {
            ...state,
            profile: baseProfile,
            profiles: [{ ...baseProfile, id: baseProfile.id || 'obsidian-default', isolatedDir: false }],
            activeProfileId: baseProfile.id || 'obsidian-default',
            autoCloudSync: state.autoCloudSync ?? true
          }
        }
        const migratedProfiles =
          version < 4
            ? state.profiles.map((p) =>
                p.fpsPreset === 'ultra-smooth' && p.gcPreset === 'zgc-ultra'
                  ? { ...p, gcPreset: 'g1gc-lunar' as JvmGcPreset }
                  : p
              )
            : state.profiles
        return {
          ...state,
          profile: baseProfile,
          profiles: migratedProfiles
        }
      },
      partialize: (state) => ({
        profiles: state.profiles,
        activeProfileId: state.activeProfileId,
        profile: state.profile,
        servers: state.servers,
        autoCloudSync: state.autoCloudSync,
        lastCloudSyncAt: state.lastCloudSyncAt,
        hardwareCalibratedSignature: state.hardwareCalibratedSignature
      })
    }
  )
)
