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
  Gauge,
  Sliders,
  Server,
  Radio,
  MemoryStick,
  Monitor,
  Wand2
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useAutoModStore } from '@/store/useAutoModStore'
import { triggerMinecraftLaunch } from '@/utils/launcherActions'
import type { FpsPreset } from '@/types/client'
import logoBlockImg from '@/assets/brand/logo-soloblocco.png'
import bgObsImg from '@/assets/brand/background-obs.png'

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
  const metrics = useClientStore((s) => s.metrics)
  const setVersion = useClientStore((s) => s.setVersion)
  const setLoader = useClientStore((s) => s.setLoader)
  const setGraphicsEngine = useClientStore((s) => s.setGraphicsEngine)
  const setFpsPreset = useClientStore((s) => s.setFpsPreset)
  const updateProfile = useClientStore((s) => s.updateProfile)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const setProfileManagerModalOpen = useClientStore((s) => s.setProfileManagerModalOpen)
  const setHardwareCalibratedSignature = useClientStore((s) => s.setHardwareCalibratedSignature)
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

  const isVulkan = profile.graphicsEngine !== 'opengl-sodium'
  const isNativeVulkan264 = /^(26\.[4-9]|2[7-9]\.|[3-9]\d\.)/.test(profile.version)
  const isVulkanModVersion = /^(26\.1(\.\d+)?|1\.21(\.1|\.9|\.10|\.11)?|1\.20(\.1|\.4)?)$/.test(profile.version)
  const isVulkanNativeVersion = isNativeVulkan264 || isVulkanModVersion

  const handleToggleGraphicsEngine = (engine: 'opengl-sodium' | 'vulkan') => {
    setGraphicsEngine(engine)
    updateMod('perf-vulkanmod', { enabled: engine === 'vulkan' && !isNativeVulkan264 })
    if (engine === 'vulkan') {
      pushToast({
        type: 'success',
        title: isNativeVulkan264
          ? 'Vulkan Nativo 26.4 attivato'
          : 'Motore grafico Vulkan attivato',
        description: isNativeVulkan264
          ? `RenderPearl Vulkan + Sodium 0.9.4 VK + Iris 1.12.4 VK + C2ME pronti su MC ${profile.version}.`
          : isVulkanModVersion
            ? `VulkanMod + C2ME + Krypton pronti per MC ${profile.version} (mod OpenGL disattivate automaticamente).`
            : `Su MC ${profile.version} passa a 26.4 (Vulkan Nativo + Shader) oppure 26.1.2 (VulkanMod).`
      })
    } else {
      pushToast({
        type: 'info',
        title: 'Motore grafico OpenGL (Sodium + Nvidium/Iris) attivo',
        description: 'OpenGL + Sodium + Nvidium Mesh Shaders automatico su GPU NVIDIA RTX/GTX 16xx (500+ FPS vanilla, auto-switch a Iris con shader attive).'
      })
    }
  }

  const fpsPresets: { id: FpsPreset; title: string; subtitle: string; tag: string }[] = [
    {
      id: 'ultra-smooth',
      title: 'Ultra Fluido',
      subtitle: 'G1GC Zero-Barrier + Sodium/Vulkan + MoreCulling + Particle Core — grafica e shader intatti',
      tag: 'CONSIGLIATO'
    },
    {
      id: 'competitive-pvp',
      title: 'PvP Competitivo',
      subtitle: 'Latenza di input minima + G1GC 35ms per frame-time stabile',
      tag: 'ESPORTS'
    },
    {
      id: 'balanced-shaders',
      title: 'Shader & Qualità',
      subtitle: 'Iris Shaders con auto-tuning GPU per ombre fluide e definite',
      tag: 'VISUAL'
    },
    {
      id: 'low-end-max',
      title: 'Low-End Max FPS',
      subtitle: 'Profilo leggero con culling aggressivo, BadOptimizations e C2ME',
      tag: 'MAX FPS'
    }
  ]

  const handleSelectFpsPreset = (presetId: FpsPreset) => {
    setFpsPreset(presetId)
    if (presetId === 'low-end-max') {
      updateProfile({ autoOptifine: false })
      updateMod('auto-optifine', { enabled: false })
    }
    if (presetId === 'balanced-shaders') {
      updateMod('perf-iris', { enabled: true })
      pushToast({
        type: 'success',
        title: 'Shader & Qualità attivato',
        description:
          'Iris Shaders attivo con ottimizzazione automatica in base alla tua GPU.'
      })
    }
  }

  const activatePotatoTurbo = () => {
    updateProfile({ fpsPreset: 'low-end-max', gcPreset: 'g1gc-lunar', autoOptifine: false })
    updateMod('auto-optifine', { enabled: false })
    applyPresetProfile('ultra-fps')
    pushToast({
      type: 'success',
      title: 'Modalità Low-End Max attivata',
      description:
        'Applicati Sodium + BadOptimizations + MoreCulling + EntityCulling + G1GC leggero.'
    })
  }

  return (
    <div className="px-5 py-4 space-y-5 max-w-7xl mx-auto">
      {/* Top Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
          <span className="text-xs font-medium text-zinc-400">
            Bentornato, <strong className="text-zinc-100 font-semibold">{activeAccount.username}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setProfileManagerModalOpen(true)}
            className="btn-liquid-ghost text-[11px] font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 text-violet-200 border border-violet-400/30"
            title="Gestisci Profili Modulari"
          >
            <Layers className="w-3.5 h-3.5 text-violet-300" />
            <span className="max-w-[140px] truncate">{profile.name}</span>
          </button>
          <button
            onClick={() => setActiveView('social')}
            className="btn-liquid-ghost text-[11px] font-medium px-3 py-1.5 rounded-lg"
          >
            Social &amp; Host World
          </button>
          <button
            onClick={() => setActiveView('cosmetics')}
            className="btn-liquid-ghost text-[11px] font-medium px-3 py-1.5 rounded-lg"
          >
            Skin &amp; Cosmetici 3D
          </button>
        </div>
      </div>

      {/* HERO STAGE — Smoked Black Obsidian & Liquid Glass */}
      <section className="relative rounded-3xl overflow-hidden liquid-glass-elevated">
        {/* Lower village panorama subtly refracted beneath dark obsidian masks (hides baked logo text in upper image) */}
        <img
          src={bgObsImg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-[50%_92%] opacity-40 scale-105 pointer-events-none select-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(5, 4, 10, 0.96) 0%, rgba(5, 4, 10, 0.80) 42%, rgba(7, 5, 14, 0.68) 100%)'
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(95deg, rgba(5, 4, 10, 0.96) 0%, rgba(6, 5, 12, 0.72) 52%, rgba(5, 4, 10, 0.88) 100%)'
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 56% 70% at 20% 25%, rgba(124, 58, 237, 0.24) 0%, transparent 62%), radial-gradient(ellipse 45% 60% at 82% 85%, rgba(168, 85, 247, 0.14) 0%, transparent 65%)'
          }}
        />

        <div className="relative z-10 p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
          {/* Left: Architectural Brand Lockup */}
          <div className="space-y-5 max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-semibold tracking-wider uppercase bg-violet-500/15 text-violet-200 border border-violet-400/30">
                <Sparkles className="w-3 h-3 text-violet-300" />
                Release v6.0.2
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold border ${
                  isVulkan
                    ? 'bg-violet-500/12 text-violet-200 border-violet-400/25'
                    : 'bg-emerald-500/12 text-emerald-300 border-emerald-400/25'
                }`}
              >
                <Zap className="w-3 h-3" />
                {isVulkan ? (isNativeVulkan264 ? 'VULKAN NATIVO' : 'VULKAN ENGINE') : 'OPENGL + SODIUM'} • J{selectedVersionInfo?.javaMajor ?? 25}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-medium bg-white/[0.05] text-zinc-300 border border-white/[0.08]">
                {activeAccount.type === 'microsoft' ? 'Account Microsoft' : 'Cracked SP • Skin HD'}
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl liquid-glass-elevated border-violet-400/35 shadow-[0_0_28px_rgba(139,92,246,0.3)] flex items-center justify-center p-1.5 shrink-0">
                <img
                  src={logoBlockImg}
                  alt="Obsidian Emblem"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] bg-gradient-to-b from-white via-zinc-100 to-violet-200 bg-clip-text text-transparent leading-none">
                    OBSIDIAN
                  </h1>
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold tracking-[0.2em] uppercase bg-violet-500/15 text-violet-200 border border-violet-400/30">
                    Client
                  </span>
                </div>
                <p className="text-[11px] font-mono text-zinc-400 tracking-wide">
                  Minecraft {profile.version} • {profile.loader === 'fabric' ? 'Fabric Optimized' : 'Vanilla Tuned'}
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-[13px] text-zinc-300/85 leading-relaxed max-w-lg">
              {selectedVersionInfo?.description ??
                `Piattaforma desktop unificata con ${mods.length} moduli integrati, runtime Java 25 a bassa latenza, stack FPS Modrinth, cosmetici 3D sincronizzati e Mod Studio.`}
            </p>
          </div>

          {/* Right: Integrated Liquid Glass Launch Capsule */}
          <div className="flex flex-col items-stretch gap-2.5 shrink-0 w-full lg:w-[348px] p-4 rounded-2xl liquid-glass-elevated">
            <motion.button
              whileHover={{ scale: isLaunching ? 1 : 1.015 }}
              whileTap={{ scale: isLaunching ? 1 : 0.985 }}
              transition={{ type: 'spring', stiffness: 460, damping: 28 }}
              onClick={() => triggerMinecraftLaunch()}
              disabled={isLaunching}
              className={`relative overflow-hidden h-[64px] px-6 rounded-xl font-bold text-sm tracking-wider flex items-center justify-center gap-3 transition-all ${
                isGameRunning
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/28 border border-emerald-400/40 text-emerald-100 shadow-[0_10px_28px_-8px_rgba(16,185,129,0.45)]'
                  : isLaunching
                    ? 'bg-violet-500/20 text-violet-100 border border-violet-400/35 cursor-wait'
                    : 'btn-liquid-primary'
              }`}
            >
              {!isLaunching && !isGameRunning && (
                <span className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-shimmer" />
              )}

              {isLaunching ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <div className="text-left">
                    <div className="text-xs font-bold tracking-wider leading-tight">AVVIO IN CORSO</div>
                    <div className="text-[11px] font-mono text-violet-200/90">{launchProgress.percent}%</div>
                  </div>
                </>
              ) : isGameRunning ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  <div className="text-left">
                    <div className="text-xs font-bold tracking-wider leading-tight">IN GIOCO • TERMINA</div>
                    <div className="text-[11px] font-mono text-emerald-200/80">PID {gamePid ?? 'ATTIVO'}</div>
                  </div>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <div className="text-left">
                    <div className="text-sm font-bold tracking-wider leading-tight">AVVIA CLIENT</div>
                    <div className="text-[11px] font-mono font-medium text-violet-100/85">
                      MC {profile.version} • {enabledModsCount} moduli attivi
                    </div>
                  </div>
                </>
              )}
            </motion.button>

            {/* Version & Loader Selector */}
            <div className="flex items-center justify-between gap-2 glass-well rounded-xl px-3 py-1.5">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 shrink-0">Ver</span>
                <select
                  value={profile.version}
                  onChange={(e) => setVersion(e.target.value)}
                  disabled={isLaunching || isGameRunning}
                  className="bg-transparent text-xs font-mono font-semibold text-zinc-100 outline-none cursor-pointer pr-1 min-w-0 flex-1 truncate"
                >
                  {availableVersions.map((v) => (
                    <option key={v.id} value={v.id} className="bg-[#0C0916] text-zinc-100">
                      {v.id}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center p-0.5 rounded-lg bg-black/50 border border-white/[0.06] shrink-0">
                <button
                  onClick={() => setLoader('fabric')}
                  disabled={isLaunching || isGameRunning || !selectedVersionInfo?.fabricSupported}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all ${
                    profile.loader === 'fabric'
                      ? 'glass-pill-active'
                      : 'text-zinc-400 hover:text-zinc-100 disabled:opacity-35'
                  }`}
                >
                  Fabric
                </button>
                <button
                  onClick={() => setLoader('vanilla')}
                  disabled={isLaunching || isGameRunning}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all ${
                    profile.loader === 'vanilla'
                      ? 'glass-pill-active'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Vanilla
                </button>
              </div>
            </div>

            {/* GPU Engine Selector */}
            <div className="flex items-center justify-between gap-2 glass-well rounded-xl px-3 py-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">GPU</span>
              <div className="flex items-center p-0.5 rounded-lg bg-black/50 border border-white/[0.06]">
                <button
                  onClick={() => handleToggleGraphicsEngine('opengl-sodium')}
                  disabled={isLaunching || isGameRunning}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all ${
                    !isVulkan ? 'glass-pill-active' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  OpenGL + Iris
                </button>
                <button
                  onClick={() => handleToggleGraphicsEngine('vulkan')}
                  disabled={isLaunching || isGameRunning}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold transition-all ${
                    isVulkan ? 'glass-pill-active' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  Vulkan Ultra-FPS
                </button>
              </div>
            </div>

            {/* Quick Feature Toggles */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  const next = profile.autoOptifine !== true
                  updateProfile({ autoOptifine: next })
                  updateMod('auto-optifine', { enabled: next })
                  pushToast({
                    type: next ? 'success' : 'info',
                    title: next ? 'Auto-OptiFine attivo' : 'Auto-OptiFine disattivo',
                    description: next
                      ? 'ETF, EMF, Luci Dinamiche, Iris e Continuity sincronizzati automaticamente.'
                      : 'Suite Auto-OptiFine disabilitata al prossimo avvio.'
                  })
                }}
                className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-semibold transition-all ${
                  profile.autoOptifine === true
                    ? 'glass-pill-active'
                    : 'glass-well text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Auto-OptiFine: {profile.autoOptifine === true ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => {
                  const next = !profile.shaderPotatoBoost
                  updateProfile({ shaderPotatoBoost: next })
                  pushToast({
                    type: next ? 'success' : 'info',
                    title: next ? 'Shader Boost attivo' : 'Shader Boost disattivo',
                    description: next
                      ? 'Ombre reali mantenute attive (1024px, 64m) con riflessi e fogliame ottimizzati.'
                      : 'Profilo standard delle shader ripristinato.'
                  })
                }}
                className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-semibold transition-all ${
                  profile.shaderPotatoBoost
                    ? 'bg-violet-500/20 border-violet-400/40 text-violet-100'
                    : 'glass-well text-zinc-400 hover:text-zinc-100'
                }`}
              >
                Shader Boost: {profile.shaderPotatoBoost ? 'ON' : 'OFF'}
              </button>
            </div>

            {isVulkan && !isVulkanNativeVersion && (
              <button
                onClick={() => {
                  setVersion('26.4')
                  pushToast({
                    type: 'success',
                    title: 'Versione impostata su MC 26.4 (Vulkan Nativo)',
                    description: 'RenderPearl Vulkan + Sodium 0.9.4 VK + Iris 1.12.4 VK + C2ME attivi.'
                  })
                }}
                disabled={isLaunching || isGameRunning}
                className="w-full py-1.5 px-2.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-400/30 text-[10px] font-semibold text-rose-200 text-center transition-colors"
              >
                MC {profile.version} non supporta Vulkan — Passa a 26.4
              </button>
            )}

            <div className="flex items-center justify-between px-1 pt-0.5 text-[10px] font-mono text-zinc-500">
              <span>RAM {profile.ramMB} MB</span>
              <span>Auto-Mod {autoMods.filter((r) => r.enabled).length}</span>
              <span className="text-violet-300">{isVulkan ? 'Vulkan ON' : 'C2ME + Anti-Lag'}</span>
            </div>
          </div>
        </div>

        {/* Multi-Step Launch Progress Strip */}
        {(isLaunching || isGameRunning || launchProgress.stage === 'error') && (
          <div className="relative z-10 px-6 lg:px-8 pb-5 pt-3 border-t border-white/[0.07] bg-black/55 backdrop-blur-xl space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-100">{launchProgress.message}</span>
              <span className="font-mono text-violet-300">
                {launchProgress.percent}%
                {launchProgress.speedMBps ? ` • ${launchProgress.speedMBps.toFixed(1)} MB/s` : ''}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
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
            <div className="grid grid-cols-5 gap-2 pt-0.5">
              {LAUNCH_STEPS.map((step, i) => {
                const done = activeStageIndex > i || isGameRunning
                const current = activeStageIndex === i && !isGameRunning
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-1.5 text-[11px] font-medium ${
                      done ? 'text-emerald-400' : current ? 'text-violet-300' : 'text-zinc-600'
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

      {/* PERFORMANCE & FRAME-TIME PROFILES */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400 flex items-center gap-2">
            <Gauge className="w-3.5 h-3.5 text-violet-400" />
            Profili Prestazioni &amp; Frame-Time
          </h2>
          <div className="flex items-center gap-2.5">
            <button
              onClick={activatePotatoTurbo}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 border transition-all ${
                profile.fpsPreset === 'low-end-max'
                  ? 'glass-pill-active'
                  : 'btn-liquid-ghost'
              }`}
            >
              <Zap className="w-3 h-3 text-violet-300" />
              {profile.fpsPreset === 'low-end-max' ? 'Modalità Low-End Max attiva' : 'Modalità Low-End Max'}
            </button>
            <button
              onClick={() => setActiveView('settings')}
              className="text-xs font-medium text-violet-300 hover:text-violet-200 flex items-center gap-1 transition-colors"
            >
              Tuning JVM <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {fpsPresets.map((preset) => {
            const active = profile.fpsPreset === preset.id
            return (
              <button
                key={preset.id}
                onClick={() => handleSelectFpsPreset(preset.id)}
                className={`text-left p-4 rounded-2xl lunar-card-hover relative overflow-hidden ${
                  active
                    ? 'liquid-glass-elevated border-violet-400/50'
                    : 'liquid-glass'
                }`}
              >
                {active && (
                  <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-violet-400 to-transparent" />
                )}
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-sm font-semibold text-white">{preset.title}</span>
                  <span
                    className={`text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                      active
                        ? 'bg-violet-500/25 text-violet-100 border border-violet-400/35'
                        : 'bg-white/[0.05] text-zinc-400'
                    }`}
                  >
                    {preset.tag}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">{preset.subtitle}</p>
              </button>
            )
          })}
        </div>

        {/* SMART HARDWARE BOOST (CPU / RAM / GPU / VRAM) */}
        {metrics.boostPlan && (
          <div className="liquid-glass rounded-2xl p-4 sm:p-5 space-y-3.5 relative overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-violet-400/60 to-transparent" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
                  <Wand2 className="w-3.5 h-3.5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-white">
                      Smart Hardware Boost — Adattivo al tuo PC
                    </h3>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-violet-500/18 border border-violet-400/30 text-violet-200">
                      {metrics.boostPlan.hardware.deviceClassLabel}
                    </span>
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-400/25 text-emerald-300">
                      Score {metrics.boostPlan.hardware.hardwareScore}/100
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const next = profile.autoHardwareBoost === false
                    updateProfile({ autoHardwareBoost: next })
                    pushToast({
                      type: next ? 'success' : 'info',
                      title: next ? 'Auto-Boost Hardware attivo' : 'Auto-Boost Hardware disattivo',
                      description: next
                        ? 'Thread Sodium/C2ME, GC, culling e atlanti VRAM verranno calibrati automaticamente sul tuo PC.'
                        : 'Puoi comunque regolare manualmente tutti i parametri.'
                    })
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition-all ${
                    profile.autoHardwareBoost !== false
                      ? 'glass-pill-active'
                      : 'btn-liquid-ghost text-zinc-400'
                  }`}
                >
                  Auto-Boost: {profile.autoHardwareBoost !== false ? 'ON' : 'OFF'}
                </button>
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
                    if (plan.recommendedFpsPreset === 'low-end-max') {
                      updateMod('auto-optifine', { enabled: false })
                    }
                    setHardwareCalibratedSignature(plan.hardware.signature)
                    pushToast({
                      type: 'success',
                      title: 'PC Auto-Calibrato!',
                      description: `${targetRam} MB RAM • ${plan.recommendedGcPreset.toUpperCase()} • ${plan.recommendedGraphicsEngine === 'opengl-sodium' ? 'OpenGL + Sodium' : 'Vulkan Nativo'} • ${plan.activeBoostBadges.slice(1, 4).join(' • ')}.`
                    })
                  }}
                  className="px-3.5 py-1.5 rounded-xl text-[11px] font-semibold bg-violet-500/25 hover:bg-violet-500/35 border border-violet-400/45 text-white flex items-center gap-1.5 transition-all"
                >
                  <Zap className="w-3 h-3 text-violet-200" />
                  Auto-Calibra PC
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              <div className="glass-well rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
                <Cpu className="w-4 h-4 text-violet-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">CPU</div>
                  <div className="text-xs font-semibold text-zinc-100 truncate">
                    {metrics.boostPlan.hardware.cpuShortName}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400">
                    {metrics.boostPlan.hardware.logicalThreads}T
                    {metrics.boostPlan.hardware.isHybridIntelCpu ? ' • Hybrid P/E' : ''}
                    {' • '}
                    Sodium {metrics.boostPlan.sodiumChunkThreads}T
                  </div>
                </div>
              </div>

              <div className="glass-well rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
                <MemoryStick className="w-4 h-4 text-violet-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">RAM</div>
                  <div className="text-xs font-semibold text-zinc-100">
                    {Math.round(metrics.boostPlan.hardware.totalRamMB / 1024)} GB totali •{' '}
                    <span className="text-emerald-300 font-mono">
                      {(metrics.boostPlan.hardware.freeRamMB / 1024).toFixed(1)} GB liberi
                    </span>
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400">
                    Consigliata: {metrics.boostPlan.recommendedRamMB} MB (Shader {metrics.boostPlan.recommendedShaderRamMB} MB)
                  </div>
                </div>
              </div>

              <div className="glass-well rounded-xl px-3.5 py-2.5 flex items-center gap-2.5">
                <Monitor className="w-4 h-4 text-violet-300 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-semibold">GPU</div>
                  <div className="text-xs font-semibold text-zinc-100 truncate">
                    {metrics.boostPlan.hardware.primaryGpu}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400">
                    {metrics.boostPlan.hardware.primaryVramMB
                      ? `${Math.round(metrics.boostPlan.hardware.primaryVramMB / 1024)} GB VRAM`
                      : metrics.boostPlan.hardware.isIntegratedOnlyGpu
                        ? 'Grafica integrata'
                        : 'GPU dedicata'}
                    {metrics.boostPlan.enableNvidiumOnOpenGl ? ' • Nvidium Ready' : ''}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {metrics.boostPlan.activeBoostBadges.map((badge) => (
                <span
                  key={badge}
                  className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-lg bg-violet-500/14 border border-violet-400/25 text-violet-200"
                >
                  {badge}
                </span>
              ))}
            </div>

            <ul className="space-y-1 text-[11px] text-zinc-400">
              {metrics.boostPlan.activeBoostReasons.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1 h-1 rounded-full bg-violet-400 shrink-0" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* QUICK JOIN SERVERS + ARCHITECTURE SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 liquid-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-violet-400" />
              Accesso Rapido Server Multiplayer
            </h3>
            <button
              onClick={() => setActiveView('servers')}
              className="text-xs font-medium text-violet-300 hover:text-violet-200 flex items-center gap-1 transition-colors"
            >
              Tutti i server <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {servers.slice(0, 4).map((srv) => (
              <div
                key={srv.id}
                className="glass-well hover:border-violet-400/30 rounded-xl p-3.5 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-100 truncate">{srv.name}</span>
                    {srv.crackedFriendly && (
                      <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-300 border border-emerald-400/25">
                        SP
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 truncate mt-0.5">{srv.address}</div>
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
                  className="btn-liquid-ghost hover:border-violet-400/45 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 disabled:opacity-50"
                >
                  Entra
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Suite Architecture & Live Telemetry Summary */}
        <div className="liquid-glass rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-violet-400" />
              Architettura &amp; Telemetria Suite
            </h3>
            <div className="space-y-2">
              <div className="glass-well rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-zinc-400">Moduli Client</span>
                <span className="font-mono font-semibold text-zinc-100">
                  {enabledModsCount} / {mods.length}
                </span>
              </div>
              <div className="glass-well rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-zinc-400">Mod Procedurali .JAR</span>
                <span className="font-mono font-semibold text-zinc-100">{autoMods.length}</span>
              </div>
              <div className="glass-well rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-zinc-400">Isolamento Profilo</span>
                <span className="font-mono font-semibold text-violet-300">MC {profile.version}</span>
              </div>
              <div className="glass-well rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-zinc-400 flex items-center gap-1.5">
                  <Radio className="w-3 h-3 text-violet-400" />
                  WebSocket Bridge
                </span>
                <span
                  className={`font-mono font-semibold ${
                    metrics.bridgeConnected || isGameRunning ? 'text-emerald-300' : 'text-zinc-400'
                  }`}
                >
                  :{metrics.bridgePort}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.06]">
            <button
              onClick={() => setActiveView('mods')}
              className="btn-liquid-ghost py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5 text-violet-300" /> Moduli Client
            </button>
            <button
              onClick={() => setActiveView('automod')}
              className="btn-liquid-ghost py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Cpu className="w-3.5 h-3.5 text-violet-300" /> Mod Studio
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Capabilities Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="liquid-glass rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-violet-500/12 border border-violet-400/25 flex items-center justify-center text-violet-300 shrink-0">
            <Shield className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">Profili Isolati per Versione</div>
            <div className="text-[11px] text-zinc-400">
              Separazione netta tra MC 26.4, 26.3, 1.21 e 1.20.4.
            </div>
          </div>
        </div>
        <div className="liquid-glass rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-violet-500/12 border border-violet-400/25 flex items-center justify-center text-violet-300 shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">Sincronizzazione Live Bridge</div>
            <div className="text-[11px] text-zinc-400">
              Aggiorna HUD, moduli e cosmetici 3D in tempo reale.
            </div>
          </div>
        </div>
        <div className="liquid-glass rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-violet-500/12 border border-violet-400/25 flex items-center justify-center text-violet-300 shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white">Skin HD &amp; Badge Integrati</div>
            <div className="text-[11px] text-zinc-400">
              Server texture locale e stemma Obsidian in lista TAB.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
