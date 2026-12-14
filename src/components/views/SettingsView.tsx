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
  RefreshCw
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import type { JvmGcPreset, UpdateStatusPayload } from '@/types/client'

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
  const metrics = useClientStore((s) => s.metrics)
  const updateProfile = useClientStore((s) => s.updateProfile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [javaStatus, setJavaStatus] = useState<Record<number, { installed: boolean; version: string | null }>>({})
  const [installingJava, setInstallingJava] = useState<number | null>(null)
  const [cleaningCache, setCleaningCache] = useState(false)
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload | null>(null)
  const [checkingUpdate, setCheckingUpdate] = useState(false)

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
          title: `Java ${major} installato!`,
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
        title: 'Cache & Log Puliti',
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
      id: 'zgc-ultra',
      name: 'Generational ZGC Ultra-Smooth',
      desc: 'Pause GC sotto 0.5ms su Java 25 (Minecraft 26.4 / 26.3) e Java 21. Massima fluidità senza micro-scatti.',
      tag: 'TOP 26.4'
    },
    {
      id: 'g1gc-lunar',
      name: 'G1GC Obsidian / Aikar Tuned',
      desc: 'Compatibile con tutte le versioni (Java 8–25) con limite pausa 35ms ottimizzato per PvP.',
      tag: 'UNIVERSALE'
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
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
          <Settings className="w-6 h-6 text-violet-400" />
          Impostazioni Client, Java 25 &amp; Tuning JVM
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Configura RAM, Garbage Collector zero-stutter per Minecraft 26.4, risoluzione, cartelle e servizi.
        </p>
      </div>

      {/* AUTO-UPDATE */}
      <div className="lunar-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-emerald-400" />
            Aggiornamenti Automatici
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Versione installata:{' '}
            <span className="font-mono text-cyan-300">v{updateStatus?.currentVersion ?? '—'}</span>
            {' • '}
            {updateStatus?.message ?? 'Il client controlla da solo ogni 30 minuti e all’avvio.'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {updateStatus?.state === 'downloaded' && (
            <button
              onClick={() => window.clientAPI?.updaterInstall()}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-white"
            >
              Riavvia e Aggiorna a v{updateStatus.newVersion}
            </button>
          )}
          <button
            onClick={handleCheckUpdate}
            disabled={checkingUpdate}
            className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
            Controlla Ora
          </button>
        </div>
      </div>

      {/* RAM & JVM GARBAGE COLLECTOR */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="lunar-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <MemoryStick className="w-4 h-4 text-cyan-400" />
              Allocazione Memoria RAM JVM
            </h2>
            <span className="font-mono text-sm font-extrabold px-3 py-1 rounded-xl bg-violet-500/20 text-violet-200 border border-violet-500/40">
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

          <div className="flex justify-between text-[11px] font-mono text-slate-400">
            <span>1.5 GB (Min)</span>
            <span className="text-emerald-400">Consigliato: 4–6 GB</span>
            <span>{(metrics.totalRamMB / 1024).toFixed(0)} GB PC</span>
          </div>

          <div className="pt-2 border-t border-white/[0.06]">
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Argomenti JVM Aggiuntivi (opzionale)
            </label>
            <input
              type="text"
              value={profile.customJvmArgs}
              onChange={(e) => updateProfile({ customJvmArgs: e.target.value })}
              placeholder="Es. -XX:+UnlockDiagnosticVMOptions"
              className="w-full bg-[#090A0F] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-cyan-300 outline-none focus:border-violet-500"
            />
          </div>
        </div>

        {/* Display & Window Settings */}
        <div className="lunar-card rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Monitor className="w-4 h-4 text-violet-400" />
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
                  className={`py-2 px-3 rounded-xl text-xs font-mono font-bold border transition-colors ${
                    active
                      ? 'bg-violet-600/30 border-violet-400 text-white'
                      : 'bg-[#090A0F] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {res.label}
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs font-semibold text-slate-200 cursor-pointer">
              Fullscreen Nativo
              <input
                type="checkbox"
                checked={profile.fullscreen}
                onChange={(e) => updateProfile({ fullscreen: e.target.checked })}
                className="accent-violet-500 w-4 h-4"
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs font-semibold text-slate-200 cursor-pointer">
              Borderless (Fix F11 Zoom)
              <input
                type="checkbox"
                checked={profile.borderless}
                onChange={(e) => updateProfile({ borderless: e.target.checked })}
                className="accent-cyan-400 w-4 h-4"
              />
            </label>
          </div>
        </div>
      </div>

      {/* JVM GC SELECTOR */}
      <div className="lunar-card rounded-2xl p-5 space-y-3.5">
        <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-400" />
          Motore Garbage Collector &amp; Fluidità Frame-Time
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
                    ? 'bg-violet-600/20 border-violet-400 shadow-lunar-sm'
                    : 'bg-white/[0.025] border-white/[0.06] hover:border-white/15'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-extrabold text-white">{gc.name}</span>
                  <span className="text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                    {gc.tag}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{gc.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* PORTABLE JAVA RUNTIME MANAGER (8, 17, 21, 25 FOR 26.3!) */}
      <div className="lunar-card rounded-2xl p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              Java Runtime Auto-Downloader (JRE 8 / 17 / 21 / 25)
            </h2>
            <p className="text-xs text-slate-400">
              Non serve avere Java installato su Windows: il client scarica automaticamente la versione richiesta (Java 25 per MC 26.4).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {JAVA_TARGETS.map((jt) => {
            const st = javaStatus[jt.major]
            const isBusy = installingJava === jt.major
            return (
              <div
                key={jt.major}
                className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.07] flex flex-col justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-extrabold text-white">{jt.label}</span>
                    {st?.installed && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-slate-400">{jt.usage}</p>
                </div>

                <button
                  onClick={() => handleInstallJava(jt.major)}
                  disabled={installingJava !== null}
                  className={`w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                    st?.installed
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-lunar-gradient text-white shadow-lunar-sm'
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

      {/* DIRECTORY, AUTO-INJECTION, DISCORD RPC & CACHE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="lunar-card rounded-2xl p-5 space-y-4">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-amber-400" />
            Cartella di Gioco &amp; Manutenzione
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              readOnly
              value={profile.gameDirectory || '%APPDATA%\\.obsidian-client (Predefinita)'}
              className="flex-1 bg-[#090A0F] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-slate-300"
            />
            <button
              onClick={handleBrowseDir}
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-white"
            >
              Cambia
            </button>
            <button
              onClick={() => window.clientAPI?.openDirectory(profile.gameDirectory)}
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-cyan-300"
            >
              Apri
            </button>
          </div>
          <button
            onClick={handleClearCache}
            disabled={cleaningCache}
            className="w-full py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-bold text-rose-200 flex items-center justify-center gap-2"
          >
            {cleaningCache ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Pulisci Cache Log &amp; Crash Reports
          </button>
        </div>

        <div className="lunar-card rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-violet-400" />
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
              label: 'Discord Rich Presence Dinamico (Versione, Server, Tempo)'
            },
            {
              key: 'christmasEffects' as const,
              label: 'Effetto Festivo Neve & Luci nel Launcher'
            }
          ].map((item) => (
            <label
              key={item.key}
              className="flex items-center justify-between p-3 rounded-xl bg-purple-950/35 border border-purple-300/15 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={item.key === 'christmasEffects' ? Boolean(profile[item.key]) : profile[item.key] !== false}
                onChange={(e) => updateProfile({ [item.key]: e.target.checked })}
                className="accent-purple-500 w-4 h-4"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  )
}
