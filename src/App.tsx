import React, { useEffect } from 'react'
import { MotionConfig, AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useCcgStore } from '@/store/useCcgStore'
import { Titlebar } from '@/components/layout/Titlebar'
import { UpdateBanner } from '@/components/layout/UpdateBanner'
import { Sidebar } from '@/components/layout/Sidebar'
import { StatusFooter } from '@/components/layout/StatusFooter'
import { HomeView } from '@/components/views/HomeView'
import { LunarModsView } from '@/components/views/LunarModsView'
import { HudEditorView } from '@/components/views/HudEditorView'
import { AutoModFactoryView } from '@/components/views/AutoModFactoryView'
import { SchematicsView } from '@/components/views/SchematicsView'
import { CosmeticsSkinView } from '@/components/views/CosmeticsSkinView'
import { ModrinthBrowserView } from '@/components/views/ModrinthBrowserView'
import { MediaGalleryView } from '@/components/views/MediaGalleryView'
import { ServersView } from '@/components/views/ServersView'
import { FriendsHostView } from '@/components/views/FriendsHostView'
import { CcgView } from '@/components/views/CcgView'
import { ConsoleLogsView } from '@/components/views/ConsoleLogsView'
import { SettingsView } from '@/components/views/SettingsView'
import { ModSettingsModal } from '@/components/modals/ModSettingsModal'
import { AccountManagerModal } from '@/components/modals/AccountManagerModal'
import { EditNametagModal } from '@/components/modals/EditNametagModal'
import { CommandPaletteModal } from '@/components/modals/CommandPaletteModal'
import { CrashDoctorModal } from '@/components/modals/CrashDoctorModal'
import { ProfileManagerModal } from '@/components/modals/ProfileManagerModal'
import { ChristmasEffects } from '@/components/effects/ChristmasEffects'
import bgObsImg from '@/assets/brand/background-obs.png'

export const App: React.FC = () => {
  const activeView = useClientStore((s) => s.activeView)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const christmasEnabled = useClientStore((s) => s.profile.christmasEffects === true)
  const toasts = useClientStore((s) => s.toasts)
  const dismissToast = useClientStore((s) => s.dismissToast)
  const setLaunchProgress = useClientStore((s) => s.setLaunchProgress)
  const appendLog = useClientStore((s) => s.appendLog)
  const setCrashReport = useClientStore((s) => s.setCrashReport)
  const setGameRunning = useClientStore((s) => s.setGameRunning)
  const setMetrics = useClientStore((s) => s.setMetrics)
  const patchTelemetry = useClientStore((s) => s.patchTelemetry)
  const setAvailableVersions = useClientStore((s) => s.setAvailableVersions)
  const pushToast = useClientStore((s) => s.pushToast)

  // Wire all Electron Main -> Renderer real-time streams once on boot
  useEffect(() => {
    const api = window.clientAPI
    if (!api) return

    // Sync renderer persisted accounts to Electron main on boot so MQTT presence & inbox subscriptions are live before launching MC
    const { accounts, activeAccountId } = useAuthStore.getState()
    if (accounts.length > 0) {
      api.configSet('accounts', accounts).catch(() => {})
      if (activeAccountId) {
        api.configSet('activeAccountId', activeAccountId).catch(() => {})
      }
    }

    // Sync the persisted profile (including migrated GC preset) to Electron main on boot
    api.configSet('profile', useClientStore.getState().profile).catch(() => {})

    const unsubProgress = api.onLaunchProgress((payload) => setLaunchProgress(payload))
    const unsubLogs = api.onConsoleLog((entry) => appendLog(entry))
    const unsubCrash = api.onCrashReport((report) => {
      setCrashReport(report)
      if (report.doctorReport?.hasIssue) {
        useClientStore.getState().setCrashDoctorModalOpen(true)
      }
      pushToast({
        type: 'error',
        title: 'Crash rilevato — Smart Crash Doctor pronto',
        description: report.summary
      })
    })
    const unsubExit = api.onGameExit(() => setGameRunning(false))
    const unsubTelemetry = api.onLiveTelemetry((data) => patchTelemetry(data))
    const unsubLockerSync = api.onIngameCosmeticsSync((data) => {
      if (data?.cosmetics) {
        useAuthStore.getState().applyIngameCosmeticsSync(data.cosmetics, data.skinModel)
      }
    })
    const unsubHudSync = api.onIngameHudSync((data) => {
      if (data?.overrides) {
        useLunarModsStore.getState().applyIngameHudOverrides(data.overrides)
      }
    })
    const unsubCcgSync = api.onCcgStateUpdated((snap) => {
      if (snap) {
        useCcgStore.getState().applySnapshot(snap)
      }
    })

    let lastNotifiedUpdate = ''
    const handleUpdateToast = (st: { state: string; newVersion?: string; releaseNotes?: string; message: string }) => {
      if (st.state !== 'available' && st.state !== 'downloaded') return
      const key = `${st.state}:${st.newVersion ?? ''}`
      if (lastNotifiedUpdate === key) return
      lastNotifiedUpdate = key
      pushToast({
        type: st.state === 'downloaded' ? 'success' : 'info',
        title:
          st.state === 'downloaded'
            ? `Aggiornamento v${st.newVersion ?? ''} pronto`
            : `Nuovo aggiornamento v${st.newVersion ?? ''} disponibile`,
        description: st.releaseNotes || st.message
      })
    }
    api.updaterGetStatus().then(handleUpdateToast).catch(() => {})
    const unsubUpdate = api.onUpdateStatus(handleUpdateToast)

    // Fetch live Mojang release versions (keeping 26.4 highlighted)
    api
      .fetchMinecraftVersions()
      .then((versions) => {
        if (versions && versions.length > 0) {
          setAvailableVersions(versions)
        }
      })
      .catch(() => {})

    // Poll lightweight system telemetry every 3s (throttled to 15s while Minecraft runs, paused when hidden)
    const refreshMetrics = () => {
      if (document.hidden) return
      api
        .getSystemMetrics()
        .then((m) => {
          setMetrics(m)
          if (m.hardware && m.boostPlan) {
            const store = useClientStore.getState()
            if (
              store.profile.autoHardwareBoost !== false &&
              store.hardwareCalibratedSignature !== m.hardware.signature
            ) {
              const targetRam =
                store.profile.fpsPreset === 'balanced-shaders'
                  ? m.boostPlan.recommendedShaderRamMB
                  : m.boostPlan.recommendedRamMB
              const patch: Partial<typeof store.profile> = {
                ramMB: targetRam,
                gcPreset: m.boostPlan.recommendedGcPreset
              }
              if (m.hardware.deviceClass === 'potato') {
                patch.fpsPreset = 'low-end-max'
              }
              if (m.boostPlan.forceOpenGlOn264) {
                patch.graphicsEngine = 'opengl-sodium'
              }
              store.updateProfile(patch)
              store.setHardwareCalibratedSignature(m.hardware.signature)
              pushToast({
                type: 'success',
                title: `Smart Hardware Boost calibrato (${m.hardware.deviceClassLabel})`,
                description: `${m.hardware.cpuShortName} (${m.hardware.logicalThreads}T) • ${Math.round(m.hardware.totalRamMB / 1024)} GB RAM → ${targetRam} MB & ${m.boostPlan.activeBoostBadges.slice(1, 4).join(' • ')}.`
              })
            }
          }
        })
        .catch(() => {})
    }
    refreshMetrics()
    let tickCount = 0
    const timer = setInterval(() => {
      if (document.hidden) return
      tickCount++
      if (useClientStore.getState().isGameRunning && tickCount % 5 !== 0) {
        return
      }
      refreshMetrics()
    }, 3000)
    const onVisibilityChange = () => {
      if (!document.hidden) refreshMetrics()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      unsubProgress()
      unsubLogs()
      unsubCrash()
      unsubExit()
      unsubTelemetry()
      unsubLockerSync()
      unsubHudSync()
      unsubCcgSync()
      unsubUpdate()
    }
  }, [
    setLaunchProgress,
    appendLog,
    setCrashReport,
    setGameRunning,
    setMetrics,
    patchTelemetry,
    setAvailableVersions,
    pushToast
  ])

  // Debounced 4s Auto Cloud Sync (HUD, keybinds, Locker outfits, profiles & portable video settings)
  useEffect(() => {
    const api = window.clientAPI
    if (!api) return
    let syncTimer: ReturnType<typeof setTimeout> | null = null
    let disposed = false

    const scheduleSync = () => {
      if (disposed || !useClientStore.getState().autoCloudSync) return
      if (syncTimer) clearTimeout(syncTimer)
      syncTimer = setTimeout(() => {
        if (disposed) return
        const client = useClientStore.getState()
        if (!client.autoCloudSync || client.isGameRunning) return
        const auth = useAuthStore.getState()
        const active = auth.getActiveAccount()
        const mods = useLunarModsStore.getState().mods
        api
          .cloudSyncPush({
            bundle: {
              accountUsername: active.username,
              hudAndMods: mods,
              locker: {
                savedOutfits: auth.savedOutfits,
                activeCosmetics: active.cosmetics,
                skinModel: active.skinModel,
                skinSourceName: active.skinSourceName
              },
              profiles: {
                profiles: client.profiles,
                activeProfileId: client.activeProfileId
              }
            },
            account: active,
            gameDirectory: client.profile.gameDirectory,
            mcVersion: client.profile.version,
            profileId: client.profile.isolatedDir ? client.profile.id : undefined
          })
          .then((res) => {
            if (!disposed && res.ok) {
              useClientStore.getState().setLastCloudSyncAt(res.updatedAt)
            }
          })
          .catch(() => {})
      }, 4000)
    }

    const unsubMods = useLunarModsStore.subscribe((state, prev) => {
      if (state.mods !== prev.mods) scheduleSync()
    })
    const unsubAuth = useAuthStore.subscribe((state, prev) => {
      if (state.savedOutfits !== prev.savedOutfits || state.accounts !== prev.accounts || state.activeAccountId !== prev.activeAccountId) {
        scheduleSync()
      }
    })
    const unsubClient = useClientStore.subscribe((state, prev) => {
      if (state.profiles !== prev.profiles || state.activeProfileId !== prev.activeProfileId) {
        scheduleSync()
      }
    })

    return () => {
      disposed = true
      if (syncTimer) clearTimeout(syncTimer)
      unsubMods()
      unsubAuth()
      unsubClient()
    }
  }, [])

  const renderView = () => {
    switch (activeView) {
      case 'home':
        return <HomeView />
      case 'mods':
        return <LunarModsView />
      case 'hud':
        return <HudEditorView />
      case 'automod':
        return <AutoModFactoryView />
      case 'schematics':
        return <SchematicsView />
      case 'cosmetics':
        return <CosmeticsSkinView />
      case 'modrinth':
        return <ModrinthBrowserView />
      case 'gallery':
        return <MediaGalleryView />
      case 'servers':
        return <ServersView />
      case 'social':
        return <FriendsHostView />
      case 'ccg':
        return <CcgView />
      case 'console':
        return <ConsoleLogsView />
      case 'settings':
        return <SettingsView />
      default:
        return <HomeView />
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative h-screen w-screen flex flex-col bg-[#0B0C10] text-zinc-100 ring-1 ring-inset ring-white/[0.08] overflow-hidden"
        data-game-running={isGameRunning ? 'true' : 'false'}
      >
        {/* Clean matte obsidian surface with restrained top ambient lighting (Lunar Client style) */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0B0C10]">
          <img
            src={bgObsImg}
            alt=""
            className="w-full h-full object-cover opacity-[0.05] blur-2xl select-none"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 60% 32% at 50% 0%, rgba(124, 58, 237, 0.09) 0%, transparent 70%), linear-gradient(180deg, rgba(11, 12, 16, 0.72) 0%, rgba(11, 12, 16, 0.96) 100%)'
            }}
          />
        </div>

        <div className="relative z-10 h-full w-full flex flex-col overflow-hidden">
          <Titlebar />
          <UpdateBanner />

          <div className="flex-1 flex min-h-0 overflow-hidden">
            <Sidebar />

            <main
              className={`flex-1 min-w-0 h-full relative bg-[#0B0C10] ${
                activeView === 'cosmetics' ? 'overflow-hidden' : 'smooth-scroll'
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeView}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
                  className={activeView === 'cosmetics' ? 'h-full overflow-hidden' : 'min-h-full'}
                >
                  {renderView()}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>

          <StatusFooter />
        </div>

        {christmasEnabled && !isGameRunning && <ChristmasEffects />}

        {/* Global Modals */}
        <ModSettingsModal />
        <AccountManagerModal />
        <EditNametagModal />
        <CommandPaletteModal />
        <CrashDoctorModal />
        <ProfileManagerModal />

        {/* Global Floating Toast Stack */}
        <div className="fixed bottom-[70px] right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, x: 24, scale: 0.96 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 24, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                className="pointer-events-auto p-3.5 rounded-2xl liquid-glass-elevated flex items-start gap-3"
              >
                {toast.type === 'success' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                {toast.type === 'error' && (
                  <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                {toast.type === 'warning' && (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                {toast.type === 'info' && (
                  <Info className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">{toast.title}</div>
                  {toast.description && (
                    <div className="text-[11px] text-zinc-400 mt-0.5 leading-snug">
                      {toast.description}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => dismissToast(toast.id)}
                  className="text-zinc-500 hover:text-white shrink-0 transition-colors"
                  aria-label="Chiudi notifica"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  )
}

export default App
