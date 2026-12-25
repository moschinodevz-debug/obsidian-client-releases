import React, { useState, useEffect } from 'react'
import {
  Settings,
  MemoryStick,
  Monitor,
  FolderOpen,
  Trash2,
  Cpu,
  Download,
  CheckCircle2,
  Loader2,
  Radio,
  Zap,
  RefreshCw,
  Cloud,
  Upload,
  Copy,
  History
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import type { CloudSyncBundle, CloudSyncSnapshotInfo, JvmGcPreset, UpdateStatusPayload } from '@/types/client'

const RESOLUTION_PRESETS = [
  { label: '1280 × 720 (HD)', w: 1280, h: 720 },
  { label: '1600 × 900 (HD+)', w: 1600, h: 900 },
  { label: '1920 × 1080 (Full HD)', w: 1920, h: 1080 },
  { label: '2560 × 1440 (2K QHD)', w: 2560, h: 1440 }
]

const JAVA_TARGETS = [
  { major: 25, label: 'Java 25 LTS/GA', usage: 'Obbligatorio per Minecraft 26.4 / 26.3 / 26.2 / 26.1' },
  { major: 21, label: 'Java 21 LTS', usage: 'Per Minecraft 1.21.x e 1.20.5+' },
  { major: 17, label: 'Java 17 LTS', usage: 'Per Minecraft 1.17 – 1.20.4' },
  { major: 8, label: 'Java 8 Legacy', usage: 'Per Minecraft 1.16.5 e 1.8.9 PvP' }
]

export const SettingsView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const profiles = useClientStore((s) => s.profiles)
  const activeProfileId = useClientStore((s) => s.activeProfileId)
  const autoCloudSync = useClientStore((s) => s.autoCloudSync)
  const lastCloudSyncAt = useClientStore((s) => s.lastCloudSyncAt)
  const setAutoCloudSync = useClientStore((s) => s.setAutoCloudSync)
  const setLastCloudSyncAt = useClientStore((s) => s.setLastCloudSyncAt)
  const replaceProfilesBundle = useClientStore((s) => s.replaceProfilesBundle)
  const metrics = useClientStore((s) => s.metrics)
  const updateProfile = useClientStore((s) => s.updateProfile)
  const setHardwareCalibratedSignature = useClientStore((s) => s.setHardwareCalibratedSignature)
  const pushToast = useClientStore((s) => s.pushToast)

  const [javaStatus, setJavaStatus] = useState<Record<number, { installed: boolean; version: string | null }>>({})
  const [installingJava, setInstallingJava] = useState<number | null>(null)
  const [cleaningCache, setCleaningCache] = useState(false)
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload | null>(null)
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [snapshots, setSnapshots] = useState<CloudSyncSnapshotInfo[]>([])
  const [importCode, setImportCode] = useState('')

  const buildClientBundle = () => {
    const auth = useAuthStore.getState()
    const active = auth.getActiveAccount()
    const mods = useLunarModsStore.getState().mods
    return {
      accountUsername: active.username,
      hudAndMods: mods,
      locker: {
        savedOutfits: auth.savedOutfits,
        activeCosmetics: active.cosmetics,
        skinModel: active.skinModel,
        skinSourceName: active.skinSourceName
      },
      profiles: {
        profiles,
        activeProfileId
      }
    }
  }

  const applyRestoredBundle = (bundle: CloudSyncBundle) => {
    if (bundle.hudAndMods) {
      useLunarModsStore.getState().replaceAllMods(bundle.hudAndMods)
    }
    if (bundle.locker) {
      useAuthStore.getState().importLockerBundle(bundle.locker)
    }
    if (bundle.profiles) {
      replaceProfilesBundle(bundle.profiles)
    }
    setLastCloudSyncAt(bundle.updatedAt || Date.now())
  }

  const refreshSyncStatus = async () => {
    if (!window.clientAPI) return
    const active = useAuthStore.getState().getActiveAccount()
    const st = await window.clientAPI.cloudSyncStatus(active)
    setSnapshots(st.snapshots)
    if (st.lastSyncAt) setLastCloudSyncAt(st.lastSyncAt)
  }

  useEffect(() => {
    void refreshSyncStatus()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSyncPush = async () => {
    if (!window.clientAPI) return
    setSyncing(true)
    try {
      const active = useAuthStore.getState().getActiveAccount()
      const res = await window.clientAPI.cloudSyncPush({
        bundle: buildClientBundle(),
        account: active,
        gameDirectory: profile.gameDirectory,
        mcVersion: profile.version,
        profileId: profile.isolatedDir ? profile.id : undefined
      })
      if (res.ok) {
        setLastCloudSyncAt(res.updatedAt)
        await refreshSyncStatus()
        pushToast({
          type: 'success',
          title: 'Cloud Sync completato',
          description: `Salvato su: ${res.channels.join(' • ')}`
        })
      } else {
        pushToast({ type: 'error', title: 'Sync fallito', description: res.error })
      }
    } finally {
      setSyncing(false)
    }
  }

  const handleSyncPull = async () => {
    if (!window.clientAPI) return
    setSyncing(true)
    try {
      const active = useAuthStore.getState().getActiveAccount()
      const res = await window.clientAPI.cloudSyncPull({
        account: active,
        gameDirectory: profile.gameDirectory,
        mcVersion: profile.version,
        profileId: profile.isolatedDir ? profile.id : undefined
      })
      if (res.ok && res.bundle) {
        applyRestoredBundle(res.bundle)
        pushToast({
          type: 'success',
          title: 'Backup ripristinato',
          description: `Ripristinato da ${res.source === 'cloud' ? 'Obsidian Cloud' : res.source === 'mqtt' ? 'Rete Cifrata WSS' : 'Vault Locale'}.`
        })
      } else {
        pushToast({ type: 'warning', title: 'Nessun backup trovato', description: res.error })
      }
    } finally {
      setSyncing(false)
    }
  }

  const handleExportSyncCode = async () => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.cloudSyncExportCode({
      bundle: buildClientBundle(),
      gameDirectory: profile.gameDirectory,
      mcVersion: profile.version,
      profileId: profile.isolatedDir ? profile.id : undefined
    })
    if (res.ok && res.code) {
      await navigator.clipboard.writeText(res.code).catch(() => {})
      pushToast({
        type: 'success',
        title: 'Codice Sync copiato',
        description: 'Incollalo su un altro PC per trasferire HUD, outfit, profili e impostazioni video.'
      })
    }
  }

  const handleImportSyncCode = async () => {
    if (!window.clientAPI || !importCode.trim()) return
    const res = await window.clientAPI.cloudSyncImportCode({
      code: importCode.trim(),
      gameDirectory: profile.gameDirectory,
      mcVersion: profile.version,
      profileId: profile.isolatedDir ? profile.id : undefined
    })
    if (res.ok && res.bundle) {
      applyRestoredBundle(res.bundle)
      setImportCode('')
      await refreshSyncStatus()
      pushToast({
        type: 'success',
        title: 'Codice Sync importato!',
        description: 'HUD, keybind, outfit del Locker e impostazioni video applicati.'
      })
    } else {
      pushToast({ type: 'error', title: 'Codice non valido', description: res.error })
    }
  }

  useEffect(() => {
    const api = window.clientAPI
    if (!api) return
    api.updaterGetStatus().then(setUpdateStatus).catch(() => {})
    return api.onUpdateStatus(setUpdateStatus)
  }, [])

  const handleCheckUpdate = async () => {
    if (!window.clientAPI) return
    setCheckingUpdate(true)
    try {
      setUpdateStatus(await window.clientAPI.updaterCheck())
    } finally {
      setCheckingUpdate(false)
    }
  }

  const maxRecommendedRam = Math.max(2048, Math.min(16384, metrics.totalRamMB - 2048))

  const refreshJavaStatuses = async () => {
    if (!window.clientAPI) return
    const next: Record<number, { installed: boolean; version: string | null }> = {}
    for (const t of JAVA_TARGETS) {
      const res = await window.clientAPI.checkJavaStatus(t.major)
      next[t.major] = { installed: res.installed, version: res.version }
    }
    setJavaStatus(next)
  }

  useEffect(() => {
    refreshJavaStatuses()
  }, [])

  const handleInstallJava = async (major: number) => {
    if (!window.clientAPI) {
      pushToast({ type: 'info', title: 'Download Java disponibile nell’app desktop Electron.' })
      return
    }
    setInstallingJava(major)
    try {
      const res = await window.clientAPI.installJava(major)
      if (res.success) {
        pushToast({
          type: 'success',
          title: `Java ${major} installato`,
          description: 'Runtime portatile Eclipse Temurin configurato automaticamente.'
        })
        await refreshJavaStatuses()
      } else {
        pushToast({ type: 'error', title: `Errore Java ${major}`, description: res.error })
      }
    } finally {
      setInstallingJava(null)
    }
  }

  const handleClearCache = async () => {
    if (!window.clientAPI) return
    setCleaningCache(true)
    try {
      const res = await window.clientAPI.clearCache()
      pushToast({
        type: 'success',
        title: 'Cache & Log puliti',
        description: `Spazio liberato su disco: ${res.freedMB} MB.`
      })
    } finally {
      setCleaningCache(false)
    }
  }

  const handleBrowseDir = async () => {
    if (!window.clientAPI) return
    const selected = await window.clientAPI.selectDirectory()
    if (selected) {
      updateProfile({ gameDirectory: selected })
      pushToast({ type: 'info', title: 'Cartella di gioco aggiornata', description: selected })
    }
  }

  const gcOptions: { id: JvmGcPreset; name: string; desc: string; tag: string }[] = [
    {
      id: 'g1gc-lunar',
      name: 'G1GC HyperFPS Zero-Barrier',
      desc: 'Zero read-barrier, pause 25ms e thread GC calibrati — massimi FPS su tutti i PC (4–24 core).',
      tag: 'CONSIGLIATO • MAX FPS'
    },
    {
      id: 'zgc-ultra',
      name: 'Generational ZGC Ultra-Smooth',
      desc: 'Generational ZGC senza SoftMaxHeapSize: pause <0.5ms su CPU 8+ core / 12+ GB RAM (leggero calo FPS di picco).',
      tag: '8+ CORE • 0.5MS'
    },
    {
      id: 'shenandoah',
      name: 'Shenandoah Low-Pause GC',
      desc: 'Rilascia subito la RAM inutilizzata verso Windows, ideale su sistemi con 8GB RAM.',
      tag: 'LOW RAM'
    },
    {
      id: 'balanced',
      name: 'Standard Bilanciato',
      desc: 'Profilo conservativo G1GC ad alta stabilità per modpack molto pesanti.',
      tag: 'STABILE'
    }
  ]

  return (
    <div className="px-5 py-4 space-y-5 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
          <Settings className="w-5 h-5 text-violet-400" />
          Impostazioni Client, Java 25 &amp; JVM
        </h1>
        <p className="text-xs text-zinc-400 mt-0.5">
          Configura memoria RAM, Garbage Collector, risoluzione, directory di gioco e automazioni.
        </p>
      </div>

      {/* CLOUD SYNC 6.0 */}
      <div className="liquid-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <Cloud className="w-4 h-4 text-violet-300" />
              Cloud Sync 6.0 — HUD, Keybind, Locker &amp; Video
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Salvataggio automatico sul profilo e snapshot cifrati per ritrovare tutto identico se cambi PC o aggiorni versione.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer glass-well px-3 py-1.5 rounded-xl self-start">
            <span>Auto-Sync</span>
            <input
              type="checkbox"
              checked={autoCloudSync}
              onChange={(e) => setAutoCloudSync(e.target.checked)}
              className="accent-violet-500 w-4 h-4"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {['Layout HUD', 'Keybind & Moduli', 'Outfit Locker', 'Impostazioni Video'].map((pill) => (
            <span
              key={pill}
              className="px-2.5 py-1 rounded-lg bg-violet-500/12 border border-violet-400/25 text-violet-200 font-medium"
            >
              {pill}
            </span>
          ))}
          <span className="ml-auto font-mono text-zinc-400">
            Ultimo backup:{' '}
            {lastCloudSyncAt
              ? new Date(lastCloudSyncAt).toLocaleString('it-IT')
              : 'Mai ancora'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleSyncPush}
            disabled={syncing}
            className="btn-liquid-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            Sincronizza Ora
          </button>
          <button
            onClick={handleSyncPull}
            disabled={syncing}
            className="btn-liquid-ghost px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-violet-300" />
            Ripristina dal Cloud
          </button>
          <button
            onClick={handleExportSyncCode}
            className="btn-liquid-ghost px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5 text-violet-300" />
            Copia Codice Sync
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-white/[0.06]">
          <input
            type="text"
            value={importCode}
            onChange={(e) => setImportCode(e.target.value)}
            placeholder="Incolla un Codice Sync (OBS6-...) da un altro PC..."
            className="flex-1 glass-well rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-zinc-500"
          />
          <button
            onClick={handleImportSyncCode}
            disabled={!importCode.trim()}
            className="btn-liquid-ghost px-4 py-2 rounded-xl text-xs font-semibold disabled:opacity-50"
          >
            Importa Codice
          </button>
        </div>

        {snapshots.length > 0 && (
          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
            <div className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-violet-300" />
              Cronologia Backup Locali ({snapshots.length})
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-36 overflow-y-auto smooth-scroll">
              {snapshots.slice(0, 4).map((snap) => (
                <div
                  key={snap.id}
                  className="glass-well rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-zinc-200 truncate">
                      {new Date(snap.createdAt).toLocaleString('it-IT')}
                    </div>
                    <div className="text-zinc-500 truncate">
                      {snap.deviceLabel} • {(snap.sizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      if (!window.clientAPI) return
                      const res = await window.clientAPI.cloudSyncRestoreSnapshot({
                        snapshotId: snap.id,
                        gameDirectory: profile.gameDirectory,
                        mcVersion: profile.version,
                        profileId: profile.isolatedDir ? profile.id : undefined
                      })
                      if (res.ok && res.bundle) {
                        applyRestoredBundle(res.bundle)
                        pushToast({ type: 'success', title: 'Snapshot ripristinato!' })
                      }
                    }}
                    className="btn-liquid-ghost px-2.5 py-1 rounded-lg text-[10px] font-semibold shrink-0"
                  >
                    Ripristina
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* AUTO-UPDATE */}
      <div className="liquid-glass rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-violet-300" />
            Aggiornamenti Automatici
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Versione installata:{' '}
            <span className="font-mono text-violet-300">v{updateStatus?.currentVersion ?? '—'}</span>
            {' • '}
            {updateStatus?.message ?? 'Il client controlla automaticamente ogni 30 minuti e all’avvio.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {updateStatus?.state === 'downloaded' && (
            <button
              onClick={() => window.clientAPI?.updaterInstall()}
              className="px-4 py-2 rounded-xl bg-emerald-500/90 hover:bg-emerald-500 text-xs font-semibold text-white transition-colors"
            >
              Riavvia e Aggiorna a v{updateStatus.newVersion}
            </button>
          )}
          <button
            onClick={handleCheckUpdate}
            disabled={checkingUpdate}
            className="btn-liquid-ghost px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin text-violet-300' : ''}`} />
            Controlla Ora
          </button>
        </div>
      </div>

      {/* RAM & DISPLAY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="liquid-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <MemoryStick className="w-4 h-4 text-violet-300" />
              Allocazione Memoria RAM JVM
            </h2>
            <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-violet-500/15 text-violet-200 border border-violet-400/30">
              {profile.ramMB} MB ({(profile.ramMB / 1024).toFixed(1)} GB)
            </span>
          </div>

          <input
            type="range"
            min={1536}
            max={maxRecommendedRam}
            step={256}
            value={Math.min(profile.ramMB, maxRecommendedRam)}
            onChange={(e) => updateProfile({ ramMB: parseInt(e.target.value, 10) })}
            className="w-full lunar-slider"
          />

          <div className="flex justify-between text-[11px] font-mono text-zinc-400">
            <span>1.5 GB (Min)</span>
            <span className="text-violet-300">
              Consigliato per questo PC:{' '}
              {(
                ((profile.fpsPreset === 'balanced-shaders'
                  ? metrics.boostPlan?.recommendedShaderRamMB
                  : metrics.boostPlan?.recommendedRamMB) ?? 4096) / 1024
              ).toFixed(1)}{' '}
              GB
            </span>
            <span>{(metrics.totalRamMB / 1024).toFixed(0)} GB PC</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={profile.autoHardwareBoost !== false}
                onChange={(e) => updateProfile({ autoHardwareBoost: e.target.checked })}
                className="accent-violet-500 w-4 h-4"
              />
              <span>Smart Hardware Boost automatico (CPU / RAM / GPU)</span>
            </label>
            <button
              onClick={async () => {
                const plan = window.clientAPI?.getHardwareBoostPlan
                  ? await window.clientAPI.getHardwareBoostPlan(profile.version, profile.fpsPreset)
                  : metrics.boostPlan
                if (!plan) return
                const targetRam =
                  profile.fpsPreset === 'balanced-shaders'
                    ? plan.recommendedShaderRamMB
                    : plan.recommendedRamMB
                updateProfile({
                  ramMB: targetRam,
                  gcPreset: plan.recommendedGcPreset,
                  graphicsEngine: plan.recommendedGraphicsEngine,
                  fpsPreset: plan.recommendedFpsPreset,
                  autoHardwareBoost: true
                })
                setHardwareCalibratedSignature(plan.hardware.signature)
                pushToast({
                  type: 'success',
                  title: `Calibrazione ${plan.hardware.deviceClassLabel} applicata`,
                  description: `${targetRam} MB RAM • ${plan.recommendedGcPreset.toUpperCase()} • ${plan.activeBoostBadges.slice(1, 4).join(' • ')}.`
                })
              }}
              className="btn-liquid-ghost px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5"
            >
              <Zap className="w-3 h-3 text-violet-300" />
              Applica Calibrazione Hardware
            </button>
          </div>

          <div className="pt-2 border-t border-white/[0.06]">
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Argomenti JVM Aggiuntivi (opzionale)
            </label>
            <input
              type="text"
              value={profile.customJvmArgs}
              onChange={(e) => updateProfile({ customJvmArgs: e.target.value })}
              placeholder="Es. -XX:+UnlockDiagnosticVMOptions"
              className="w-full glass-well rounded-xl px-3 py-2 text-xs font-mono text-violet-200 placeholder-zinc-500"
            />
          </div>
        </div>

        {/* Display & Window Settings */}
        <div className="liquid-glass rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Monitor className="w-4 h-4 text-violet-300" />
            Risoluzione &amp; Schermo
          </h2>

          <div className="grid grid-cols-2 gap-2">
            {RESOLUTION_PRESETS.map((res) => {
              const active =
                profile.resolutionWidth === res.w && profile.resolutionHeight === res.h
              return (
                <button
                  key={res.label}
                  onClick={() =>
                    updateProfile({ resolutionWidth: res.w, resolutionHeight: res.h })
                  }
                  className={`py-2 px-3 rounded-xl text-xs font-mono font-semibold border transition-all ${
                    active ? 'glass-pill-active' : 'glass-well text-zinc-400 hover:text-white hover:border-violet-400/25'
                  }`}
                >
                  {res.label}
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-between p-3 rounded-xl glass-well hover:border-violet-400/25 text-xs font-medium text-zinc-200 cursor-pointer">
              Fullscreen Nativo
              <input
                type="checkbox"
                checked={profile.fullscreen}
                onChange={(e) => updateProfile({ fullscreen: e.target.checked })}
                className="accent-violet-500 w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl glass-well hover:border-violet-400/25 text-xs font-medium text-zinc-200 cursor-pointer">
              Borderless (Fix F11)
              <input
                type="checkbox"
                checked={profile.borderless}
                onChange={(e) => updateProfile({ borderless: e.target.checked })}
                className="accent-violet-500 w-4 h-4"
              />
            </label>
          </div>
        </div>
      </div>

      {/* JVM GC SELECTOR */}
      <div className="liquid-glass rounded-2xl p-5 space-y-3.5">
        <h2 className="text-sm font-semibold text-white flex items-center gap-2">
          <Zap className="w-4 h-4 text-violet-300" />
          Motore Garbage Collector &amp; Frame-Time
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {gcOptions.map((gc) => {
            const selected = profile.gcPreset === gc.id
            return (
              <button
                key={gc.id}
                onClick={() => updateProfile({ gcPreset: gc.id })}
                className={`text-left p-4 rounded-xl border transition-all ${
                  selected
                    ? 'liquid-glass-elevated border-violet-400/50'
                    : 'glass-well hover:border-violet-400/25'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-white">{gc.name}</span>
                  <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded bg-violet-500/15 border border-violet-400/25 text-violet-200">
                    {gc.tag}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{gc.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* PORTABLE JAVA RUNTIME MANAGER */}
      <div className="liquid-glass rounded-2xl p-5 space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-violet-300" />
            Java Runtime Manager (JRE 8 / 17 / 21 / 25)
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Download automatico Eclipse Temurin isolato per ogni versione di Minecraft (Java 25 per MC 26.4).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {JAVA_TARGETS.map((jt) => {
            const st = javaStatus[jt.major]
            const isBusy = installingJava === jt.major
            return (
              <div
                key={jt.major}
                className="p-4 rounded-xl glass-well flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">{jt.label}</span>
                    {st?.installed && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-zinc-400">{jt.usage}</p>
                </div>

                <button
                  onClick={() => handleInstallJava(jt.major)}
                  disabled={installingJava !== null}
                  className={`w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    st?.installed
                      ? 'bg-emerald-500/12 text-emerald-300 border border-emerald-400/25'
                      : 'btn-liquid-primary'
                  }`}
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : st?.installed ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  {isBusy ? 'Installando...' : st?.installed ? 'Pronto' : `Scarica Java ${jt.major}`}
                </button>
              </div>
            )
          })}
        </div>
      </div>

      {/* DIRECTORY, AUTOMATIONS & CACHE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="liquid-glass rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-violet-300" />
            Cartella di Gioco &amp; Manutenzione
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={profile.gameDirectory || '%APPDATA%\\.obsidian-client (Predefinita)'}
              className="flex-1 glass-well rounded-xl px-3 py-2 text-xs font-mono text-zinc-300"
            />
            <button
              onClick={handleBrowseDir}
              className="btn-liquid-ghost px-3.5 py-2 rounded-xl text-xs font-semibold"
            >
              Cambia
            </button>
            <button
              onClick={() => window.clientAPI?.openDirectory(profile.gameDirectory)}
              className="btn-liquid-ghost px-3.5 py-2 rounded-xl text-xs font-semibold text-violet-300"
            >
              Apri
            </button>
          </div>
          <button
            onClick={handleClearCache}
            disabled={cleaningCache}
            className="w-full py-2.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-400/30 text-xs font-semibold text-rose-200 flex items-center justify-center gap-2 transition-colors"
          >
            {cleaningCache ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Pulisci Cache Log &amp; Crash Reports
          </button>
        </div>

        <div className="liquid-glass rounded-2xl p-5 space-y-2.5">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2 mb-1">
            <Radio className="w-4 h-4 text-violet-300" />
            Automazioni &amp; Integrazioni
          </h2>

          {[
            {
              key: 'autoInjectFpsStack' as const,
              label: 'Auto-Scarica & Aggiorna Stack FPS Modrinth (Sodium/Vulkan + C2ME + Krypton)'
            },
            {
              key: 'enableWorldHost' as const,
              label: 'Obsidian World Host + e4mc (Condivisione Mondi Singleplayer 1-Click)'
            },
            {
              key: 'autoInjectLunarCore' as const,
              label: 'Auto-Compila & Inietta Suite Mod Obsidian (.jar)'
            },
            {
              key: 'discordRpcEnabled' as const,
              label: 'Discord Rich Presence (mostra "Obsidian Client" su Discord)'
            },
            {
              key: 'christmasEffects' as const,
              label: 'Effetto Festivo Neve & Luci nel Launcher'
            }
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between gap-3 p-3 rounded-xl glass-well hover:border-violet-400/25 text-xs font-medium text-zinc-200 cursor-pointer"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={item.key === 'christmasEffects' ? Boolean(profile[item.key]) : profile[item.key] !== false}
                onChange={(e) => updateProfile({ [item.key]: e.target.checked })}
                className="accent-violet-500 w-4 h-4 shrink-0"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  )
}
