import React, { useMemo } from 'react'
import { motion } from 'framer-motion'
import {
  Play,
  Square,
  Sparkles,
  Zap,
  Shield,
  Layers,
  Cpu,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Flame,
  Sliders,
  Server
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useAutoModStore } from '@/store/useAutoModStore'
import { triggerMinecraftLaunch } from '@/utils/launcherActions'
import type { FpsPreset } from '@/types/client'

const LAUNCH_STEPS = [
  { key: 'checking-java', label: 'Java JRE' },
  { key: 'verifying-assets', label: 'Asset Mojang' },
  { key: 'injecting-fps', label: 'FPS Engine' },
  { key: 'building-automods', label: 'Auto-Mod' },
  { key: 'running', label: 'In Gioco' }
] as const

function stageToIndex(stage: string): number {
  if (stage === 'checking-java' || stage === 'downloading-java') return 0
  if (stage === 'verifying-assets' || stage === 'installing-fabric') return 1
  if (stage === 'injecting-fps') return 2
  if (stage === 'building-automods' || stage === 'launching') return 3
  if (stage === 'running') return 4
  return -1
}

export const HomeView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const availableVersions = useClientStore((s) => s.availableVersions)
  const launchProgress = useClientStore((s) => s.launchProgress)
  const isLaunching = useClientStore((s) => s.isLaunching)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const gamePid = useClientStore((s) => s.gamePid)
  const servers = useClientStore((s) => s.servers)
  const setVersion = useClientStore((s) => s.setVersion)
  const setLoader = useClientStore((s) => s.setLoader)
  const setFpsPreset = useClientStore((s) => s.setFpsPreset)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const pushToast = useClientStore((s) => s.pushToast)

  const activeAccount = useAuthStore((s) => s.getActiveAccount())
  const mods = useLunarModsStore((s) => s.mods)
  const updateMod = useLunarModsStore((s) => s.updateMod)
  const applyPresetProfile = useLunarModsStore((s) => s.applyPresetProfile)
  const autoMods = useAutoModStore((s) => s.recipes)

  const enabledModsCount = useMemo(() => mods.filter((m) => m.enabled).length, [mods])
  const selectedVersionInfo = useMemo(
    () => availableVersions.find((v) => v.id === profile.version) ?? availableVersions[0],
    [availableVersions, profile.version]
  )
  const activeStageIndex = stageToIndex(launchProgress.stage)

  const fpsPresets: { id: FpsPreset; title: string; subtitle: string; tag: string }[] = [
    { id: 'ultra-smooth', title: 'Ultra Fluido', subtitle: 'Java 25 ZGC/G1GC + Sodium + MoreCulling', tag: 'CONSIGLIATO' },
    { id: 'competitive-pvp', title: 'PvP Competitivo', subtitle: 'Input lag minimo + G1GC 35ms + 8 Chunk', tag: 'ESPORTS' },
    { id: 'balanced-shaders', title: 'Shader & Qualità', subtitle: 'Iris Shaders + Texture HD 4x + Animazioni & Luci Fancy', tag: 'VISUAL' },
    { id: 'low-end-max', title: 'Potato PC Turbo (+300% FPS)', subtitle: 'Sodium + BadOptimizations + MoreCulling + Zero-Lag Launcher', tag: 'POTATO BOOST' }
  ]

  const handleSelectFpsPreset = (presetId: FpsPreset) => {
    setFpsPreset(presetId)
    if (presetId === 'balanced-shaders') {
      updateMod('perf-iris', { enabled: true })
      updateMod('perf-continuity', { enabled: true })
      pushToast({
        type: 'success',
        title: 'Shader & Qualità attivato!',
        description: 'Iris Shaders, Continuity, Texture HD (mipmap 4x) e animazioni Fancy ripristinate.'
      })
    }
  }

  const activatePotatoTurbo = () => {
    setFpsPreset('low-end-max')
    applyPresetProfile('ultra-fps')
    pushToast({
      type: 'success',
      title: 'Potato PC Turbo Attivato!',
      description:
        'Applicati Sodium + BadOptimizations + MoreCulling + EntityCulling + G1GC low-core e throttling automatico del launcher.'
    })
  }

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* HERO BANNER WITH GIANT MAGNETIC PLAY BUTTON */}
      <section className="relative rounded-3xl overflow-hidden border border-white/[0.09] bg-[#10121C] shadow-2xl">
        {/* Animated ambient background glow */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 18% 20%, rgba(124,58,237,0.34), transparent 52%), radial-gradient(circle at 84% 75%, rgba(6,182,212,0.26), transparent 50%), linear-gradient(135deg, rgba(16,18,28,0.92) 0%, rgba(9,10,15,0.96) 100%)'
          }}
        />
        <div className="absolute inset-0 opacity-[0.06] pointer-events-none bg-[linear-gradient(to_right,#fff_1px,transparent_1px),linear-gradient(to_bottom,#fff_1px,transparent_1px)] bg-[size:32px_32px]" />

        <div className="relative z-10 p-7 lg:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          {/* Left Hero Copy */}
          <div className="space-y-4 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-violet-500/20 text-violet-200 border border-violet-500/40">
                <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
                MINECRAFT {profile.version} PRONTO
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                <Zap className="w-3 h-3" />
                Java {selectedVersionInfo?.javaMajor ?? 25} Auto-Runtime
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {activeAccount.type === 'microsoft' ? 'Account Premium' : 'Cracked SP + Skin HD'}
              </span>
            </div>

            <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight leading-[1.12]">
              Gioca a{' '}
              <span className="bg-gradient-to-r from-violet-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                Minecraft {profile.version}
              </span>{' '}
              con Fluidità Estrema.
            </h1>

            <p className="text-sm text-slate-300/90 leading-relaxed max-w-xl">
              {selectedVersionInfo?.description ??
                'Motore Lunar Parity con 56 mod integrate, Java 25 Generational ZGC zero-stutter, FPS Boost da Modrinth, Skin/Mantelli HD in Cracked e Auto-Mod Factory integrata.'}
            </p>

            {/* Version + Loader Selector Row */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="flex items-center gap-2 bg-[#090A0F]/85 border border-white/10 rounded-xl px-3 py-2">
                <span className="text-[11px] font-bold uppercase text-slate-400">Versione</span>
                <select
                  value={profile.version}
                  onChange={(e) => setVersion(e.target.value)}
                  disabled={isLaunching || isGameRunning}
                  className="bg-transparent text-sm font-mono font-bold text-white outline-none cursor-pointer pr-2"
                >
                  {availableVersions.map((v) => (
                    <option key={v.id} value={v.id} className="bg-[#12141D] text-white">
                      {v.id} {v.badge ? `(${v.badge})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center p-1 rounded-xl bg-[#090A0F]/85 border border-white/10">
                <button
                  onClick={() => setLoader('fabric')}
                  disabled={isLaunching || isGameRunning || !selectedVersionInfo?.fabricSupported}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    profile.loader === 'fabric'
                      ? 'bg-violet-600 text-white shadow-lunar-sm'
                      : 'text-slate-400 hover:text-white disabled:opacity-40'
                  }`}
                >
                  Fabric + FPS Stack
                </button>
                <button
                  onClick={() => setLoader('vanilla')}
                  disabled={isLaunching || isGameRunning}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    profile.loader === 'vanilla'
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Vanilla Pure
                </button>
              </div>
            </div>
          </div>

          {/* Right: Giant Magnetic LAUNCH Button */}
          <div className="flex flex-col items-stretch lg:items-end gap-3 shrink-0 min-w-[290px]">
            <motion.button
              whileHover={{ scale: isLaunching ? 1 : 1.025 }}
              whileTap={{ scale: isLaunching ? 1 : 0.975 }}
              transition={{ type: 'spring', stiffness: 450, damping: 24 }}
              onClick={() => triggerMinecraftLaunch()}
              disabled={isLaunching}
              className={`relative overflow-hidden h-[76px] px-9 rounded-2xl font-extrabold text-lg tracking-wider flex items-center justify-center gap-3.5 transition-all ${
                isGameRunning
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-[0_0_32px_rgba(16,185,129,0.45)]'
                  : isLaunching
                    ? 'bg-violet-700/60 text-white border border-violet-400/50 cursor-wait'
                    : 'bg-lunar-gradient text-white shadow-lunar hover:brightness-110'
              }`}
            >
              {/* Continuous luminous shimmer sweep */}
              {!isLaunching && !isGameRunning && (
                <span className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              )}

              {isLaunching ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <div className="text-left">
                    <div className="text-sm font-extrabold leading-tight">PREPARAZIONE...</div>
                    <div className="text-[11px] font-mono opacity-90">{launchProgress.percent}%</div>
                  </div>
                </>
              ) : isGameRunning ? (
                <>
                  <Square className="w-5 h-5 fill-current" />
                  <div className="text-left">
                    <div className="text-sm font-extrabold leading-tight">IN GIOCO • TERMINA</div>
                    <div className="text-[11px] font-mono opacity-90">PID {gamePid ?? 'ATTIVO'}</div>
                  </div>
                </>
              ) : (
                <>
                  <Play className="w-6 h-6 fill-current" />
                  <div className="text-left">
                    <div className="text-base font-extrabold leading-tight">AVVIA IL GIOCO</div>
                    <div className="text-[11px] font-mono text-white/85">
                      MC {profile.version} • {enabledModsCount} MOD ATTIVE
                    </div>
                  </div>
                </>
              )}
            </motion.button>

            <div className="flex items-center justify-between lg:justify-end gap-4 text-[11px] font-mono text-slate-400">
              <span>RAM: {profile.ramMB} MB</span>
              <span>•</span>
              <span>Auto-Mod: {autoMods.filter((r) => r.enabled).length}</span>
              <span>•</span>
              <span className="text-emerald-400">Anti-Lag ON</span>
            </div>
          </div>
        </div>

        {/* Multi-Step Launch Progress Pipeline Strip */}
        {(isLaunching || isGameRunning || launchProgress.stage === 'error') && (
          <div className="relative z-10 px-7 pb-6 pt-2 border-t border-white/[0.06] bg-[#090A0F]/65 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">{launchProgress.message}</span>
              <span className="font-mono text-cyan-300">
                {launchProgress.percent}%
                {launchProgress.speedMBps ? ` • ${launchProgress.speedMBps.toFixed(1)} MB/s` : ''}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  launchProgress.stage === 'error'
                    ? 'bg-rose-500'
                    : isGameRunning
                      ? 'bg-emerald-500'
                      : 'bg-lunar-gradient'
                }`}
                style={{ width: `${Math.max(5, launchProgress.percent)}%` }}
              />
            </div>
            <div className="grid grid-cols-5 gap-2 pt-1">
              {LAUNCH_STEPS.map((step, i) => {
                const done = activeStageIndex > i || isGameRunning
                const current = activeStageIndex === i && !isGameRunning
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                      done ? 'text-emerald-400' : current ? 'text-cyan-300' : 'text-slate-500'
                    }`}
                  >
                    <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${current ? 'animate-pulse' : ''}`} />
                    <span className="truncate">{step.label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>

      {/* FLUIDITY & FPS PRESET SELECTOR */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-2">
            <Flame className="w-4 h-4 text-cyan-400" />
            Profilo Fluidità &amp; Ottimizzazione FPS
          </h2>
          <div className="flex items-center gap-3">
            <button
              onClick={activatePotatoTurbo}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all ${
                profile.fpsPreset === 'low-end-max'
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 shadow-lunar-sm'
                  : 'bg-gradient-to-r from-emerald-600/25 to-cyan-600/25 hover:from-emerald-500/35 hover:to-cyan-500/35 border-emerald-400/40 text-emerald-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-emerald-300" />
              {profile.fpsPreset === 'low-end-max' ? 'Potato PC Turbo ATTIVO' : 'Attiva Potato PC Turbo'}
            </button>
            <button
              onClick={() => setActiveView('settings')}
              className="text-xs font-semibold text-violet-300 hover:text-cyan-300 flex items-center gap-1 transition-colors"
            >
              Tuning JVM Avanzato <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {fpsPresets.map((preset) => {
            const active = profile.fpsPreset === preset.id
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectFpsPreset(preset.id)}
                className={`text-left p-4 rounded-2xl lunar-card lunar-card-hover ${
                  active ? 'border-violet-500/60 bg-violet-600/15 shadow-lunar-sm' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-bold text-white">{preset.title}</span>
                  <span
                    className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full ${
                      active
                        ? 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/40'
                        : 'bg-white/[0.06] text-slate-400'
                    }`}
                  >
                    {preset.tag}
                  </span>
                </div>
                <p className="text-xs text-slate-400">{preset.subtitle}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* QUICK JOIN SERVERS + QUICK TOOLS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Quick Join Servers */}
        <div className="lg:col-span-2 lunar-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-violet-400" />
              Accesso Rapido Server Multiplayer
            </h3>
            <button
              onClick={() => setActiveView('servers')}
              className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              Tutti i Server <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {servers.slice(0, 4).map((srv) => (
              <div
                key={srv.id}
                className="p-3.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white truncate">{srv.name}</span>
                    {srv.crackedFriendly && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                        SP
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">{srv.address}</div>
                </div>
                <button
                  onClick={() =>
                    triggerMinecraftLaunch({
                      address: srv.address,
                      port: srv.port,
                      serverName: srv.name
                    })
                  }
                  disabled={isLaunching}
                  className="px-3 py-1.5 rounded-lg bg-violet-600/25 hover:bg-lunar-gradient text-violet-200 hover:text-white text-xs font-bold border border-violet-500/30 transition-all shrink-0"
                >
                  Entra
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Changelog & Quick Actions */}
        <div className="lunar-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              Novità Obsidian v2.8.3
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-300">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 mt-1.5 shrink-0" />
                <span>
                  <strong>Fix Definitivo Skin Server (SkinsRestorer + Cracked) + tha Supreme 3D</strong>: decodifica diretta delle texture Base64 inviate dai server su Minecraft 26.4 e nuovo set 3D scolpito <strong>tha Supreme</strong> (corna viola + halo giallo inclinato)!
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 mt-1.5 shrink-0" />
                <span>
                  <strong>Tag Obsidian Compatta Animata + Smooth Zoom (C)</strong>: pillola viola animata solo sulla tag (nome pulito) e zoom fluido <code>C</code> + rotellina.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                <span>
                  <strong>Menu Minecraft Custom + Fix SkinsRestorer + Potato PC Turbo</strong>: UI stile Lunar, skin server visibili e FPS boost ovunque.
                </span>
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
            <button
              onClick={() => setActiveView('mods')}
              className="py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Sliders className="w-3.5 h-3.5 text-violet-400" /> 56 Mod
            </button>
            <button
              onClick={() => setActiveView('automod')}
              className="py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 text-cyan-400" /> Auto-Mod
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Capabilities Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="lunar-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Profili Isolati per Versione</div>
            <div className="text-[11px] text-slate-400">
              Le mod 26.4 e 26.3 non entrano mai in conflitto con 1.21 o 1.20.4.
            </div>
          </div>
        </div>
        <div className="lunar-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Live Bridge WebSocket</div>
            <div className="text-[11px] text-slate-400">
              Modifica HUD, colori e cosmetici a caldo mentre giochi.
            </div>
          </div>
        </div>
        <div className="lunar-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Skin &amp; Mantelli HD in Cracked</div>
            <div className="text-[11px] text-slate-400">
              Server locale + CustomSkinLoader preconfigurati in automatico.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
