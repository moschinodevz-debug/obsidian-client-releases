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
import scrittaImg from '@/assets/brand/scritta.png'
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
  const setVersion = useClientStore((s) => s.setVersion)
  const setLoader = useClientStore((s) => s.setLoader)
  const setGraphicsEngine = useClientStore((s) => s.setGraphicsEngine)
  const setFpsPreset = useClientStore((s) => s.setFpsPreset)
  const updateProfile = useClientStore((s) => s.updateProfile)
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
          ? 'VULKAN NATIVO 26.4 attivato!'
          : 'Motore Grafico VULKAN attivato!',
        description: isNativeVulkan264
          ? `RenderPearl Vulkan Nativo + Sodium 0.9.4 VK + Iris 1.12.4 VK + C2ME + GPU Dedicata attivati su MC ${profile.version}!`
          : isVulkanModVersion
            ? `VulkanMod + C2ME + Krypton pronti per MC ${profile.version} (mod OpenGL disattivate automaticamente).`
            : `Su MC ${profile.version} passa a 26.4 (Vulkan Nativo + Shader) oppure 26.1.2 (VulkanMod).`
      })
    } else {
      pushToast({
        type: 'info',
        title: 'Motore Grafico OpenGL (Sodium + Iris) attivo',
        description: 'OpenGL classico + Sodium + C2ME + Krypton + MoreCulling + supporto Shader Iris.'
      })
    }
  }

  const fpsPresets: { id: FpsPreset; title: string; subtitle: string; tag: string }[] = [
    { id: 'ultra-smooth', title: 'Ultra Fluido', subtitle: 'Java 25 ZGC + C2ME + Sodium/Vulkan (Grafica & Shader intatti)', tag: 'CONSIGLIATO' },
    { id: 'competitive-pvp', title: 'PvP Competitivo', subtitle: 'Input lag minimo + G1GC 35ms (Grafica & Shader intatti)', tag: 'ESPORTS' },
    { id: 'balanced-shaders', title: 'Shader & Qualità', subtitle: 'Iris Shaders + Continuity + Ombre & Riflessi Completi', tag: 'VISUAL' },
    { id: 'low-end-max', title: 'Potato PC Turbo (+300% FPS)', subtitle: 'Grafica Fast/Minima + Vulkan/Sodium + BadOptimizations + C2ME', tag: 'POTATO BOOST' }
  ]

  const handleSelectFpsPreset = (presetId: FpsPreset) => {
    setFpsPreset(presetId)
    if (presetId === 'low-end-max') {
      updateProfile({ autoOptifine: false })
      updateMod('auto-optifine', { enabled: false })
    }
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
    updateProfile({ fpsPreset: 'low-end-max', gcPreset: 'g1gc-lunar', autoOptifine: false })
    updateMod('auto-optifine', { enabled: false })
    applyPresetProfile('ultra-fps')
    pushToast({
      type: 'success',
      title: 'Potato PC Turbo Attivato!',
      description:
        'Applicati Sodium + BadOptimizations + MoreCulling + EntityCulling + G1GC low-core senza mod pesanti (Auto-OptiFine OFF).'
    })
  }

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      {/* LUNAR-STYLE GREETING STRIP */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-2.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
          <span className="text-xs font-semibold text-purple-100/80">
            Bentornato, <strong className="text-white">{activeAccount.username}</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveView('social')}
            className="text-xs font-bold text-emerald-200 hover:text-white px-3 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 transition-all"
          >
            Amici &amp; Host World Gratis
          </button>
          <button
            onClick={() => setActiveView('cosmetics')}
            className="text-xs font-bold text-purple-200 hover:text-white px-3 py-1 rounded-full bg-purple-500/15 hover:bg-purple-500/25 border border-purple-300/25 transition-all"
          >
            Personalizza Skin &amp; Cosmetici 3D
          </button>
        </div>
      </div>

      {/* LUNAR-STYLE FULL-BLEED PURPLE LIQUID GLASS HERO BANNER */}
      <section className="relative rounded-3xl overflow-hidden border border-purple-300/25 shadow-lunar">
        {/* Background Obs Village Artwork (anchored to lower village panorama + frosted purple glass overlay) */}
        <img
          src={bgObsImg}
          alt=""
          className="absolute inset-0 w-full h-full object-cover object-[50%_78%] opacity-70 scale-105 pointer-events-none select-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(105deg, rgba(14,8,30,0.90) 0%, rgba(22,12,48,0.68) 48%, rgba(12,7,26,0.82) 100%)'
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 22% 30%, rgba(147,51,234,0.34), transparent 55%), radial-gradient(circle at 82% 75%, rgba(192,132,252,0.22), transparent 55%)'
          }}
        />

        <div className="relative z-10 p-7 lg:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          {/* Left: Official Wordmark + Status Badges */}
          <div className="space-y-4 max-w-xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-purple-500/25 text-purple-100 border border-purple-300/40 backdrop-blur-md">
                <Sparkles className="w-3.5 h-3.5 text-purple-200" />
                OBSIDIAN v5.0.2 • MC {profile.version}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold backdrop-blur-md border ${
                  isVulkan
                    ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
                    : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                }`}
              >
                <Zap className="w-3 h-3" />
                {isVulkan ? (isNativeVulkan264 ? 'VULKAN NATIVO + VK IRIS' : 'VULKAN API') : 'OpenGL + C2ME'} • Java {selectedVersionInfo?.javaMajor ?? 25}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-purple-950/65 text-purple-200 border border-purple-300/25 backdrop-blur-md">
                {activeAccount.type === 'microsoft' ? 'Account Premium' : 'Cracked SP + Skin HD'}
              </span>
            </div>

            <img
              src={scrittaImg}
              alt="Obsidian Launcher"
              className="h-24 sm:h-28 w-auto object-contain drop-shadow-[0_6px_26px_rgba(147,51,234,0.65)] select-none"
            />

            <p className="text-xs sm:text-sm text-purple-100/80 leading-relaxed max-w-lg">
              {selectedVersionInfo?.description ??
                `Motore stile Lunar Client con ${mods.length} Mod Obsidian, Java 25 zero-stutter, FPS Boost da Modrinth, Cosmetici 3D e Auto-Mod Factory.`}
            </p>
          </div>

          {/* Right: Lunar-Style Integrated Split Launch Capsule */}
          <div className="flex flex-col items-stretch gap-3 shrink-0 w-full lg:w-[330px] p-4 rounded-2xl liquid-glass border border-purple-300/30">
            {/* Primary Giant Play Button */}
            <motion.button
              whileHover={{ scale: isLaunching ? 1 : 1.02 }}
              whileTap={{ scale: isLaunching ? 1 : 0.98 }}
              transition={{ type: 'spring', stiffness: 460, damping: 26 }}
              onClick={() => triggerMinecraftLaunch()}
              disabled={isLaunching}
              className={`relative overflow-hidden h-[70px] px-7 rounded-2xl font-extrabold text-base tracking-wider flex items-center justify-center gap-3.5 transition-all ${
                isGameRunning
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-[0_0_32px_rgba(16,185,129,0.45)]'
                  : isLaunching
                    ? 'bg-purple-700/65 text-white border border-purple-300/45 cursor-wait'
                    : 'bg-lunar-gradient text-white shadow-lunar hover:brightness-110'
              }`}
            >
              {!isLaunching && !isGameRunning && (
                <span className="pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
              )}

              {isLaunching ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <div className="text-left">
                    <div className="text-sm font-extrabold leading-tight">AVVIO IN CORSO...</div>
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
                    <div className="text-base font-extrabold leading-tight">AVVIA OBSIDIAN</div>
                    <div className="text-[11px] font-mono text-purple-100/90">
                      MC {profile.version} • {enabledModsCount} MOD OBSIDIAN
                    </div>
                  </div>
                </>
              )}
            </motion.button>

            {/* Integrated Version & Loader Selector Pill */}
            <div className="flex items-center justify-between gap-2 bg-[#090514]/75 border border-purple-300/20 rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[10px] font-bold uppercase text-purple-300/70">Ver</span>
                <select
                  value={profile.version}
                  onChange={(e) => setVersion(e.target.value)}
                  disabled={isLaunching || isGameRunning}
                  className="bg-transparent text-xs font-mono font-bold text-white outline-none cursor-pointer pr-1"
                >
                  {availableVersions.map((v) => (
                    <option key={v.id} value={v.id} className="bg-[#160D2B] text-white">
                      {v.id} {v.badge ? `(${v.badge})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center p-0.5 rounded-lg bg-purple-950/60 border border-purple-300/15">
                <button
                  onClick={() => setLoader('fabric')}
                  disabled={isLaunching || isGameRunning || !selectedVersionInfo?.fabricSupported}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                    profile.loader === 'fabric'
                      ? 'bg-purple-600 text-white shadow-lunar-sm'
                      : 'text-purple-200/60 hover:text-white disabled:opacity-40'
                  }`}
                >
                  Fabric
                </button>
                <button
                  onClick={() => setLoader('vanilla')}
                  disabled={isLaunching || isGameRunning}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                    profile.loader === 'vanilla'
                      ? 'bg-purple-600 text-white shadow-lunar-sm'
                      : 'text-purple-200/60 hover:text-white'
                  }`}
                >
                  Vanilla
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 bg-[#090514]/75 border border-purple-300/20 rounded-xl px-2.5 py-1.5">
              <span className="text-[10px] font-bold uppercase text-purple-300/75 pl-1">Motore GPU</span>
              <div className="flex items-center p-0.5 rounded-lg bg-purple-950/60 border border-purple-300/15">
                <button
                  onClick={() => handleToggleGraphicsEngine('opengl-sodium')}
                  disabled={isLaunching || isGameRunning}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                    !isVulkan
                      ? 'bg-purple-600 text-white shadow-lunar-sm'
                      : 'text-purple-200/60 hover:text-white'
                  }`}
                >
                  OpenGL + Iris
                </button>
                <button
                  onClick={() => handleToggleGraphicsEngine('vulkan')}
                  disabled={isLaunching || isGameRunning}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-all ${
                    isVulkan
                      ? 'bg-gradient-to-r from-rose-600 to-purple-600 text-white shadow-lunar-sm'
                      : 'text-purple-200/60 hover:text-white'
                  }`}
                >
                  Vulkan Ultra-FPS
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => {
                  const next = profile.autoOptifine !== true
                  updateProfile({ autoOptifine: next })
                  updateMod('auto-optifine', { enabled: next })
                  pushToast({
                    type: next ? 'success' : 'info',
                    title: next ? 'Auto-OptiFine Attivo' : 'Auto-OptiFine Disattivo',
                    description: next
                      ? 'ETF, EMF, Luci Dinamiche, Iris e Continuity sincronizzati automaticamente.'
                      : 'Suite Auto-OptiFine disabilitata al prossimo avvio.'
                  })
                }}
                className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition-all ${
                  profile.autoOptifine === true
                    ? 'border-purple-400/50 bg-purple-600/25 text-white'
                    : 'border-white/10 bg-[#090514]/70 text-purple-200/60 hover:text-white'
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
                    title: next ? 'Shader Boost PC Leggeri Attivo' : 'Shader Boost Disattivo',
                    description: next
                      ? 'Ombre reali mantenute ON (1024px, 64m) con riflessi e fogliame leggeri.'
                      : 'Profilo standard delle shader ripristinato.'
                  })
                }}
                className={`rounded-xl border px-2.5 py-1.5 text-[10px] font-bold transition-all ${
                  profile.shaderPotatoBoost
                    ? 'border-emerald-400/50 bg-emerald-600/25 text-emerald-200'
                    : 'border-white/10 bg-[#090514]/70 text-purple-200/60 hover:text-white'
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
                    description: 'RenderPearl Vulkan + Sodium 0.9.4 VK + Iris 1.12.4 VK + C2ME attivi!'
                  })
                }}
                disabled={isLaunching || isGameRunning}
                className="w-full py-1.5 px-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-[10px] font-bold text-rose-100 text-center transition-colors"
              >
                MC {profile.version} non supporta Vulkan — Clicca per passare a 26.4 (Vulkan Nativo)
              </button>
            )}

            <div className="flex items-center justify-between px-1 text-[10px] font-mono text-purple-200/65">
              <span>RAM: {profile.ramMB} MB</span>
              <span>Auto-Mod: {autoMods.filter((r) => r.enabled).length}</span>
              <span className="text-emerald-300">{isVulkan ? 'Vulkan ON' : 'C2ME + Anti-Lag'}</span>
            </div>
          </div>
        </div>

        {/* Multi-Step Launch Progress Pipeline Strip */}
        {(isLaunching || isGameRunning || launchProgress.stage === 'error') && (
          <div className="relative z-10 px-7 pb-6 pt-3 border-t border-purple-300/15 bg-[#090514]/75 backdrop-blur-md space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">{launchProgress.message}</span>
              <span className="font-mono text-purple-200">
                {launchProgress.percent}%
                {launchProgress.speedMBps ? ` • ${launchProgress.speedMBps.toFixed(1)} MB/s` : ''}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-purple-200/15 overflow-hidden">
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
                      done ? 'text-emerald-400' : current ? 'text-purple-200' : 'text-purple-200/40'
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
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-purple-100/85 flex items-center gap-2">
            <Flame className="w-4 h-4 text-purple-300" />
            Profilo Fluidità &amp; Ottimizzazione FPS
          </h2>
          <div className="flex items-center gap-3">
            <button
              onClick={activatePotatoTurbo}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border transition-all ${
                profile.fpsPreset === 'low-end-max'
                  ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200 shadow-lunar-sm'
                  : 'bg-purple-600/25 hover:bg-purple-500/35 border-purple-300/35 text-purple-100'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-purple-200" />
              {profile.fpsPreset === 'low-end-max' ? 'Potato PC Turbo ATTIVO' : 'Attiva Potato PC Turbo'}
            </button>
            <button
              onClick={() => setActiveView('settings')}
              className="text-xs font-semibold text-purple-300 hover:text-white flex items-center gap-1 transition-colors"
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
                  active ? 'border-purple-300/60 bg-purple-600/25 shadow-lunar-sm' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-bold text-white">{preset.title}</span>
                  <span
                    className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full ${
                      active
                        ? 'bg-purple-400/30 text-purple-100 border border-purple-300/45'
                        : 'bg-white/[0.06] text-purple-200/65'
                    }`}
                  >
                    {preset.tag}
                  </span>
                </div>
                <p className="text-xs text-purple-100/65">{preset.subtitle}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* QUICK JOIN SERVERS + CHANGELOG */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 lunar-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-purple-300" />
              Accesso Rapido Server Multiplayer
            </h3>
            <button
              onClick={() => setActiveView('servers')}
              className="text-xs font-semibold text-purple-300 hover:text-white flex items-center gap-1"
            >
              Tutti i Server <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {servers.slice(0, 4).map((srv) => (
              <div
                key={srv.id}
                className="p-3.5 rounded-xl bg-purple-950/35 hover:bg-purple-900/35 border border-purple-300/15 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white truncate">{srv.name}</span>
                    {srv.crackedFriendly && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                        SP
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-purple-200/60 truncate">{srv.address}</div>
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
                  className="px-3 py-1.5 rounded-lg bg-purple-600/30 hover:bg-lunar-gradient text-purple-100 hover:text-white text-xs font-bold border border-purple-400/35 transition-all shrink-0"
                >
                  Entra
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Changelog v3.0.0 */}
        <div className="lunar-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-300" />
              Novità Obsidian v3.0.0
            </h3>
            <ul className="space-y-2.5 text-xs text-purple-100/80">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 mt-1.5 shrink-0" />
                <span>
                  <strong>UI Definitiva Purple Liquid Glass</strong>: stile moderno Lunar Client con Search{' '}
                  <code>Ctrl+K</code>, Zero Emoji, sfondo rotante in-game e logo ufficiale ovunque.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400 mt-1.5 shrink-0" />
                <span>
                  <strong>Icona in TAB &amp; Nametag + Corna tha Supreme Viola</strong>: stemma Obsidian accanto ai player in TAB e sopra la testa, più corna viola saturo e 6 nuovi mantelli.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                <span>
                  <strong>64 Mod Obsidian &amp; Cosmetici 3D</strong>: nuove Mod PvP/HUD (Totem Counter, Item Counter, Traiettorie, Entity Health) e Mini Blocco Obsidian Pet.
                </span>
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-purple-300/15">
            <button
              onClick={() => setActiveView('mods')}
              className="py-2 px-3 rounded-xl bg-purple-950/50 hover:bg-purple-500/25 border border-purple-300/15 text-xs font-bold text-purple-100 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Sliders className="w-3.5 h-3.5 text-purple-300" /> {mods.length} Mod Obsidian
            </button>
            <button
              onClick={() => setActiveView('automod')}
              className="py-2 px-3 rounded-xl bg-purple-950/50 hover:bg-purple-500/25 border border-purple-300/15 text-xs font-bold text-purple-100 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 text-purple-300" /> Auto-Mod
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Capabilities Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="lunar-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center text-purple-200">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Profili Isolati per Versione</div>
            <div className="text-[11px] text-purple-100/65">
              Le mod 26.4 e 26.3 non entrano mai in conflitto con 1.21 o 1.20.4.
            </div>
          </div>
        </div>
        <div className="lunar-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/35 flex items-center justify-center text-fuchsia-200">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Live Bridge WebSocket</div>
            <div className="text-[11px] text-purple-100/65">
              Modifica HUD, colori e cosmetici 3D a caldo mentre giochi.
            </div>
          </div>
        </div>
        <div className="lunar-card rounded-2xl p-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Skin Server + Badge in TAB</div>
            <div className="text-[11px] text-purple-100/65">
              Skin SkinsRestorer sempre visibili e stemma Obsidian nel TAB e in-game.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
