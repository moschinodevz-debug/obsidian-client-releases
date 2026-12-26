import os from 'os'
import fs from 'fs'
import path from 'path'
import type { ClientProfile, FpsPreset, HardwareBoostPlan, JvmGcPreset } from '../../../src/types/client'
import { buildHardwareBoostPlan, detectHardwareProfile } from './hardwareProfiler'

export interface JvmOptimizationPlan {
  args: string[]
  effectiveRamMB: number
  gcLabel: string
}

export interface HardwareTierInfo {
  tier: 'potato' | 'mediocre' | 'strong'
  gpuNames: string[]
  hasStrongDedicatedGpu: boolean
  isIntegratedOnlyGpu: boolean
  isMediocreOrWeakGpu: boolean
  cpuCores: number
  totalRamMB: number
}

let cachedHardwareTier: HardwareTierInfo | null = null

/**
 * Backward-compatible wrapper delegating to hardwareProfiler.detectHardwareProfile()
 * so Windows GPU/VRAM registry discovery only executes once per session.
 */
export function detectHardwareTier(): HardwareTierInfo {
  if (cachedHardwareTier) return cachedHardwareTier
  const hw = detectHardwareProfile(false)
  const isMediocreOrWeakGpu =
    hw.gpuNames.length > 0
      ? !hw.hasStrongDedicatedGpu
      : hw.logicalThreads <= 6 || hw.totalRamMB <= 8192

  let tier: HardwareTierInfo['tier'] = 'strong'
  if ((hw.logicalThreads <= 4 || hw.totalRamMB <= 8192) && !hw.hasStrongDedicatedGpu) {
    tier = 'potato'
  } else if (!hw.hasStrongDedicatedGpu && (hw.gpuNames.length > 0 || hw.logicalThreads <= 6)) {
    tier = 'mediocre'
  }

  cachedHardwareTier = {
    tier,
    gpuNames: hw.gpuNames,
    hasStrongDedicatedGpu: hw.hasStrongDedicatedGpu,
    isIntegratedOnlyGpu: hw.isIntegratedOnlyGpu,
    isMediocreOrWeakGpu,
    cpuCores: hw.logicalThreads,
    totalRamMB: hw.totalRamMB
  }
  return cachedHardwareTier
}

export function detectMediocreOrWeakGpu(): boolean {
  return detectHardwareTier().tier !== 'strong'
}

/**
 * Returns true for Minecraft 26.4+ which ships Mojang's native RenderPearl Vulkan backend
 * (supported directly by Sodium 0.9.4 VKIndirectDrawBatch & Iris 1.12.4 VulkanRenderBackend).
 */
export function isNativeVulkanMcVersion(mcVersion: string): boolean {
  const m = /^(\d+)\.(\d+)/.exec(mcVersion.trim())
  if (!m) return false
  const major = parseInt(m[1], 10)
  const minor = parseInt(m[2], 10)
  return major > 26 || (major === 26 && minor >= 4)
}

/**
 * Detects low-spec / potato hardware (<= 4 logical CPU cores or <= 8 GB system RAM)
 * so Obsidian automatically unlocks extra FPS optimizations without crashing or stuttering.
 */
export function detectPotatoPc(): boolean {
  const cpuCores = os.cpus().length
  const totalSystemMB = Math.floor(os.totalmem() / 1024 / 1024)
  return cpuCores <= 4 || totalSystemMB <= 8192
}

/**
 * Generates ultra-smooth, version-safe JVM arguments for Java 8, 17, 21, and Java 25 (Minecraft 26.3/26.4).
 * Uses Generational ZGC on Java 21/25 when commit memory & CPU cores permit, or Lunar-tuned G1GC without
 * AlwaysPreTouch to prevent "Error occurred during initialization of VM" on Windows PCs.
 */
export function buildOptimizedJvmArgs(params: {
  ramMB: number
  gcPreset: JvmGcPreset
  fpsPreset?: FpsPreset
  javaMajor: number
  customJvmArgs?: string
  hardwareBoostPlan?: HardwareBoostPlan
  autoHardwareBoost?: boolean
}): JvmOptimizationPlan {
  const totalSystemMB = Math.floor(os.totalmem() / 1024 / 1024)
  const freeSystemMB = Math.floor(os.freemem() / 1024 / 1024)
  const cpuCores = Math.max(1, os.cpus().length)
  const isPotato = detectPotatoPc()
  const useHwBoost = params.autoHardwareBoost !== false
  const hwPlan = useHwBoost ? params.hardwareBoostPlan ?? buildHardwareBoostPlan({ fpsPreset: params.fpsPreset }) : null

  const headRoomMB = totalSystemMB <= 8192 ? 1536 : 2048
  const maxByTotal = Math.max(1536, totalSystemMB - headRoomMB)
  const maxByFree = Math.max(1536, freeSystemMB + 1536)
  const maxSafeRamMB = Math.min(maxByTotal, maxByFree)
  const effectiveRamMB = Math.min(Math.max(1024, Math.round(params.ramMB)), maxSafeRamMB)

  // Use Generational ZGC only when explicitly requested on 8+ core systems with ample RAM.
  // ZGC's colored-pointer load barriers cost 12-25% peak FPS on CPU-bound high-FPS runs and
  // low/mid-core laptops, so Ultra-Smooth now defaults to Hyper-Tuned Zero-Barrier G1GC.
  const canUseZgc =
    !isPotato &&
    cpuCores >= 8 &&
    params.gcPreset === 'zgc-ultra' &&
    params.javaMajor >= 21 &&
    totalSystemMB >= 10240 &&
    freeSystemMB >= 2200

  // Pre-size the initial heap to avoid repeated G1/ZGC resize & commit stalls during gameplay.
  const desiredXmsMB = isPotato
    ? 512
    : Math.min(2048, Math.max(1024, Math.floor(effectiveRamMB / 2)))
  const minHeapMB = Math.max(512, Math.min(effectiveRamMB, desiredXmsMB))

  // Cap Minecraft's Worker-Main background thread pool so hybrid CPUs keep P-cores free for rendering.
  const maxBgThreads = hwPlan ? hwPlan.mcBgThreads : Math.max(2, Math.min(4, Math.floor(cpuCores / 3)))

  const args: string[] = [
    `-Xms${minHeapMB}M`,
    `-Xmx${effectiveRamMB}M`,
    `-Dmax.bg.threads=${maxBgThreads}`,
    '-XX:+UnlockExperimentalVMOptions',
    '-XX:+DisableExplicitGC',
    '-XX:+AlwaysActAsServerClassMachine',
    '-XX:+PerfDisableSharedMem',
    '-XX:+TieredCompilation',
    '-XX:ReservedCodeCacheSize=256M',
    '-Dfile.encoding=UTF-8'
  ]

  let gcLabel = 'G1GC HyperFPS Zero-Barrier'
  if (canUseZgc) {
    // On Java 25 (Minecraft 26.3/26.4), ZGC is generational by default (no deprecated -XX:+ZGenerational flag).
    // On Java 21, explicitly enable generational mode. SoftMaxHeapSize is omitted to avoid continuous GC cycles.
    args.push('-XX:+UseZGC')
    if (params.javaMajor < 24) {
      args.push('-XX:+ZGenerational')
    }
    args.push(
      '-XX:+UseStringDeduplication',
      '-XX:+OptimizeStringConcat',
      '-XX:+UseFastUnorderedTimeStamps',
      '-Dorg.lwjgl.util.NoChecks=true'
    )
    gcLabel = params.javaMajor >= 25 ? 'Java 25 Generational ZGC (8+ Core)' : 'Java 21 Generational ZGC'
  } else if (!isPotato && params.gcPreset === 'shenandoah' && params.javaMajor >= 17) {
    args.push(
      '-XX:+UseShenandoahGC',
      '-XX:ShenandoahGCMode=iu',
      '-XX:+ShenandoahUncommit',
      '-XX:ShenandoahGuaranteedGCInterval=1000000'
    )
    gcLabel = 'Shenandoah Low-Pause GC'
  } else {
    // Hyper-Tuned Zero-Barrier G1GC compatible with Java 8, 17, 21, and 25
    const g1RegionSize =
      effectiveRamMB >= 4096
        ? hwPlan
          ? `${hwPlan.g1HeapRegionSizeMB === 16 ? 16 : 8}M`
          : '16M'
        : effectiveRamMB <= 2048
          ? '4M'
          : '8M'
    const parallelThreads = hwPlan ? hwPlan.parallelGcThreads : Math.max(2, Math.min(6, Math.floor(cpuCores / 2)))
    const concThreads = hwPlan ? hwPlan.concGcThreads : Math.max(1, Math.min(2, Math.floor(cpuCores / 6)))
    args.push(
      '-XX:+UseG1GC',
      '-XX:+ParallelRefProcEnabled',
      '-XX:MaxGCPauseMillis=25',
      '-XX:G1NewSizePercent=35',
      '-XX:G1MaxNewSizePercent=45',
      `-XX:G1HeapRegionSize=${g1RegionSize}`,
      '-XX:G1ReservePercent=15',
      '-XX:G1HeapWastePercent=5',
      '-XX:G1MixedGCCountTarget=4',
      '-XX:InitiatingHeapOccupancyPercent=25',
      '-XX:G1MixedGCLiveThresholdPercent=90',
      '-XX:G1RSetUpdatingPauseTimePercent=5',
      '-XX:SurvivorRatio=32',
      '-XX:MaxTenuringThreshold=1',
      `-XX:ParallelGCThreads=${parallelThreads}`,
      `-XX:ConcGCThreads=${concThreads}`
    )
    if (params.javaMajor >= 17) {
      args.push(
        '-XX:+UseStringDeduplication',
        '-XX:+OptimizeStringConcat',
        '-XX:+UseFastUnorderedTimeStamps',
        '-Dorg.lwjgl.util.NoChecks=true'
      )
    }
    gcLabel = isPotato ? 'G1GC Potato-Turbo (Low-Core Tuned)' : 'G1GC HyperFPS Zero-Barrier'
  }

  // Add native access permission cleanly on Java 25 for LWJGL/GLFW zero-warning startup
  if (params.javaMajor >= 24) {
    args.push('--enable-native-access=ALL-UNNAMED')
  }

  if (params.customJvmArgs && params.customJvmArgs.trim().length > 0) {
    const customTokens = params.customJvmArgs
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0)
    args.push(...customTokens)
  }

  return { args, effectiveRamMB, gcLabel }
}

/**
 * Minimal guaranteed-boot JVM arguments used automatically if primary VM initialization fails.
 */
export function buildSafeModeJvmArgs(ramMB: number, javaMajor: number): JvmOptimizationPlan {
  const totalSystemMB = Math.floor(os.totalmem() / 1024 / 1024)
  const maxSafe = Math.max(1024, Math.min(2048, totalSystemMB - 1536))
  const effectiveRamMB = Math.min(Math.max(1024, Math.round(ramMB)), maxSafe)
  const args: string[] = [
    '-Xms512M',
    `-Xmx${effectiveRamMB}M`,
    '-XX:+UseG1GC',
    '-Dfile.encoding=UTF-8'
  ]
  if (javaMajor >= 24) {
    args.push('--enable-native-access=ALL-UNNAMED')
  }
  return { args, effectiveRamMB, gcLabel: 'Safe-Mode G1GC' }
}

/**
 * Detects whether the user has an active Iris Shader Pack configured inside config/iris.properties.
 */
export function hasActiveIrisShaders(profileDir: string): boolean {
  try {
    const irisPath = path.join(profileDir, 'config', 'iris.properties')
    if (!fs.existsSync(irisPath)) return false
    const lines = fs.readFileSync(irisPath, 'utf-8').split(/\r?\n/)
    let enableShaders = false
    let shaderPack = ''
    for (const raw of lines) {
      const line = raw.trim()
      if (!line || line.startsWith('#')) continue
      const eq = line.indexOf('=')
      if (eq <= 0) continue
      const k = line.slice(0, eq).trim()
      const v = line.slice(eq + 1).trim()
      if (k === 'enableShaders') enableShaders = v.toLowerCase() === 'true'
      if (k === 'shaderPack') shaderPack = v
    }
    return (
      enableShaders &&
      shaderPack.length > 0 &&
      shaderPack.toLowerCase() !== '(off)' &&
      shaderPack.toLowerCase() !== 'none'
    )
  } catch {
    return false
  }
}

/**
 * Reads the active shaderpack's configured `shadowDistance` from shaderpacks/<pack>.txt
 * so Iris's `maxShadowRenderDistance` matches what the shader actually clips (zero visual change).
 */
function readActiveShaderShadowDistance(profileDir: string, irisTxt: string): number | null {
  try {
    const mPack = /^shaderPack=(.+)$/m.exec(irisTxt)
    if (!mPack) return null
    const packName = mPack[1].trim()
    if (!packName || packName.toLowerCase() === '(off)' || packName.toLowerCase() === 'none') {
      return null
    }
    const sidecarPath = path.join(profileDir, 'shaderpacks', `${packName}.txt`)
    if (!fs.existsSync(sidecarPath)) return null
    const sidecarTxt = fs.readFileSync(sidecarPath, 'utf-8')
    const mDist = /^shadowDistance\s*=\s*([0-9]+(?:\.[0-9]+)?)/m.exec(sidecarTxt)
    if (!mDist) return null
    const dist = parseFloat(mDist[1])
    return Number.isFinite(dist) && dist > 0 ? dist : null
  } catch {
    return null
  }
}

/**
 * Checks whether any Shader Pack archive or folder exists inside shaderpacks/.
 */
export function hasInstalledShaderPacks(profileDir: string): boolean {
  try {
    const dir = path.join(profileDir, 'shaderpacks')
    if (!fs.existsSync(dir)) return false
    return fs.readdirSync(dir, { withFileTypes: true }).some((e) => {
      if (e.name.startsWith('.')) return false
      return e.isDirectory() || e.name.toLowerCase().endsWith('.zip')
    })
  } catch {
    return false
  }
}

function readJsonObject(filePath: string): Record<string, unknown> {
  try {
    if (!fs.existsSync(filePath)) return {}
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

interface GraphicsPresetState {
  lastPreset?: string
  restoredHighQualityV414?: boolean
}

function readGraphicsPresetState(profileDir: string): GraphicsPresetState {
  try {
    const p = path.join(profileDir, 'config', 'obsidian', 'graphics-preset-state.json')
    if (!fs.existsSync(p)) return {}
    const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'))
    return parsed && typeof parsed === 'object' ? (parsed as GraphicsPresetState) : {}
  } catch {
    return {}
  }
}

function writeGraphicsPresetState(profileDir: string, state: GraphicsPresetState): void {
  try {
    const p = path.join(profileDir, 'config', 'obsidian', 'graphics-preset-state.json')
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, JSON.stringify(state, null, 2), 'utf-8')
  } catch {
    // Non-fatal
  }
}

/**
 * Optimizes Minecraft's options.txt inside the version profile for silky-smooth framerate & responsive input.
 * Outside the explicit Potato PC Turbo (`low-end-max`) preset, visual settings and shaders are NEVER degraded:
 * existing profiles downgraded by earlier versions (or leaving Potato PC mode) are automatically healed once
 * back to full Fancy quality, and subsequent launches preserve the player's own Video Settings untouched.
 */
export function applyFluidOptionsTxt(
  profileDir: string,
  profile: ClientProfile,
  extraOverrides: Record<string, string> = {}
): void {
  fs.mkdirSync(profileDir, { recursive: true })
  const optionsPath = path.join(profileDir, 'options.txt')
  const map = new Map<string, string>()

  if (fs.existsSync(optionsPath)) {
    try {
      const lines = fs.readFileSync(optionsPath, 'utf-8').split(/\r?\n/)
      for (const line of lines) {
        const idx = line.indexOf(':')
        if (idx > 0) {
          map.set(line.slice(0, idx), line.slice(idx + 1))
        }
      }
    } catch {
      // recreate clean options.txt
    }
  }

  const hw = detectHardwareTier()
  const isPotatoMode = profile.fpsPreset === 'low-end-max'
  const isShadersPreset = profile.fpsPreset === 'balanced-shaders'
  const isMediocreHw = hw.tier !== 'strong'
  const prevState = readGraphicsPresetState(profileDir)
  const shadersActive = hasActiveIrisShaders(profileDir)
  const applyMediocreTuning =
    !isPotatoMode &&
    (isMediocreHw || profile.shaderPotatoBoost === true) &&
    (isShadersPreset || shadersActive || profile.shaderPotatoBoost === true)

  if (isPotatoMode) {
    const potatoEnforced: Record<string, string> = {
      renderDistance: '6',
      simulationDistance: '4',
      entityDistanceScaling: '0.5',
      graphicsMode: '0',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'false',
      improvedFog: 'false',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '2',
      biomeBlendRadius: '0',
      mipmapLevels: '0',
      maxAnisotropyBit: '0',
      ao: 'false',
      weatherRadius: '3',
      cloudRange: '4',
      entityShadows: 'false',
      vignette: 'false',
      menuBackgroundBlurriness: '0',
      inactivityFpsLimit: '"minimized"'
    }
    for (const [k, v] of Object.entries(potatoEnforced)) {
      map.set(k, v)
    }
  } else if (!prevState.restoredHighQualityV414 || prevState.lastPreset === 'low-end-max') {
    const prevRd = parseInt(map.get('renderDistance') ?? '', 10)
    const cleanVisuals: Record<string, string> = {
      renderDistance: isMediocreHw
        ? '8'
        : Number.isFinite(prevRd) && prevRd >= 10
          ? String(Math.min(prevRd, 16))
          : '12',
      simulationDistance: isMediocreHw ? '5' : '8',
      entityDistanceScaling: isMediocreHw ? '0.75' : '1.0',
      graphicsMode: '1',
      graphicsPreset: '"fancy"',
      cutoutLeaves: 'true',
      improvedFog: 'true',
      clouds: isMediocreHw ? '"fast"' : '"true"',
      renderClouds: isMediocreHw ? '"fast"' : '"true"',
      particles: '0',
      biomeBlendRadius: '2',
      mipmapLevels: isMediocreHw ? '2' : '4',
      ao: 'true',
      weatherRadius: isMediocreHw ? '5' : '6',
      cloudRange: isMediocreHw ? '32' : '48',
      entityShadows: 'true',
      vignette: 'true'
    }
    for (const [k, v] of Object.entries(cleanVisuals)) {
      map.set(k, v)
    }
  }

  // Universal zero-visual-loss engine, input latency, and Borderless F11 DPI smoothness
  // On mediocre/integrated PCs running Shader & Qualita (or active shaders), cap heavy vanilla
  // distance/blend/cloud settings while keeping Fancy visuals & smooth lighting intact.
  if (applyMediocreTuning) {
    const rdCur = parseInt(map.get('renderDistance') ?? '8', 10)
    if (!Number.isFinite(rdCur) || rdCur > 8) map.set('renderDistance', '8')
    const simCur = parseInt(map.get('simulationDistance') ?? '5', 10)
    if (!Number.isFinite(simCur) || simCur > 5) map.set('simulationDistance', '5')
    const edsCur = parseFloat(map.get('entityDistanceScaling') ?? '0.75')
    if (!Number.isFinite(edsCur) || edsCur > 0.75) map.set('entityDistanceScaling', '0.75')
    const bbCur = parseInt(map.get('biomeBlendRadius') ?? '1', 10)
    if (!Number.isFinite(bbCur) || bbCur > 1) map.set('biomeBlendRadius', '1')
    const crCur = parseInt(map.get('cloudRange') ?? '32', 10)
    if (!Number.isFinite(crCur) || crCur > 32) map.set('cloudRange', '32')
    map.set('renderClouds', '"fast"')
    map.set('clouds', '"fast"')
    const mmCur = parseInt(map.get('mipmapLevels') ?? '2', 10)
    if (!Number.isFinite(mmCur) || mmCur > 2) map.set('mipmapLevels', '2')
    const wrCur = parseInt(map.get('weatherRadius') ?? '5', 10)
    if (!Number.isFinite(wrCur) || wrCur > 5) map.set('weatherRadius', '5')
  }
  map.set('enableVsync', 'false')
  map.set('maxFps', '260')
  map.set('inactivityFpsLimit', '"minimized"')
  map.set('rawMouseInput', 'true')
  map.set('prioritizeChunkUpdates', '0')
  map.set('chunkSectionFadeInTime', '0.0')
  map.set('glDebugVerbosity', '0')
  map.set('syncChunkWrites', 'false')
  map.set('snooperEnabled', 'false')
  map.set('tutorialStep', 'none')
  map.set('darkMojangStudiosBackground', 'true')
  map.set('fullscreen', profile.fullscreen ? 'true' : 'false')
  map.set('exclusiveFullscreen', profile.borderless !== false ? 'false' : 'true')
  map.set('overrideWidth', '0')
  map.set('overrideHeight', '0')
  if (profile.borderless !== false) {
    map.delete('fullscreenResolution')
  }

  // Native Vulkan vs OpenGL backend selector for Minecraft 26.4+ (RenderPearl + Sodium VK + Iris VK)
  if (isNativeVulkanMcVersion(profile.version)) {
    const backend = profile.graphicsEngine === 'opengl-sodium' ? '"opengl"' : '"vulkan"'
    map.set('preferredGraphicsBackend', backend)
  }

  // Sanitize enum strings so MC 26.4 / Sodium ConfigManager never encounters an unrecognized/null enum value
  const validGraphicsPresets = new Set(['"fast"', '"fancy"', '"fabulous"', '"custom"'])
  if (map.has('graphicsPreset') && !validGraphicsPresets.has(map.get('graphicsPreset')!)) {
    map.set('graphicsPreset', '"fancy"')
  }
  const validClouds = new Set(['"true"', '"fast"', '"false"'])
  if (map.has('renderClouds') && !validClouds.has(map.get('renderClouds')!)) {
    map.set('renderClouds', isPotatoMode ? '"false"' : '"true"')
  }

  // Never let Xaero's Minimap bind key B (reserved exclusively for Obsidian Emote Wheel)
  // or U (reserved for Schematics). Remap new_waypoint to K and waypoints list to H instead of unbinding.
  const curNewWp = (map.get('key_gui.xaero_new_waypoint') ?? '').trim().toLowerCase()
  if (!curNewWp || curNewWp === 'key.keyboard.unknown' || curNewWp === 'key.keyboard.b') {
    map.set('key_gui.xaero_new_waypoint', 'key.keyboard.k')
  }
  const curWpList = (map.get('key_gui.xaero_waypoints_key') ?? '').trim().toLowerCase()
  if (curWpList === 'key.keyboard.b' || curWpList === 'key.keyboard.u') {
    map.set('key_gui.xaero_waypoints_key', 'key.keyboard.h')
  }
  for (const [k, v] of Array.from(map.entries())) {
    const lowK = k.toLowerCase()
    const lowV = v.trim().toLowerCase()
    if (lowK.startsWith('key_') && lowK.includes('xaero') && lowK !== 'key_gui.xaero_new_waypoint' && lowV === 'key.keyboard.b') {
      map.set(k, 'key.keyboard.unknown')
    }
  }

  for (const [k, v] of Object.entries(extraOverrides)) {
    map.set(k, v)
  }

  const output = Array.from(map.entries())
    .map(([k, v]) => `${k}:${v}`)
    .join('\n')
  fs.writeFileSync(optionsPath, output, 'utf-8')

  writeGraphicsPresetState(profileDir, {
    lastPreset: profile.fpsPreset,
    restoredHighQualityV414: !isPotatoMode ? true : prevState.restoredHighQualityV414
  })
}

/**
 * Writes crash-safe configuration files for Sodium, Sodium Extra, EntityCulling,
 * ImmediatelyFast, MoreCulling, Iris, and Xaero's Minimap — strictly zero visual degradation
 * unless Potato PC Turbo (`low-end-max`) is explicitly selected.
 */
export function writeFpsModConfigs(profileDir: string, profile: ClientProfile): void {
  const configDir = path.join(profileDir, 'config')
  fs.mkdirSync(configDir, { recursive: true })

  const hw = detectHardwareTier()
  const isMediocreHw = hw.tier !== 'strong'
  const isShadersPreset = profile.fpsPreset === 'balanced-shaders'
  const isPotatoMode = profile.fpsPreset === 'low-end-max'
  const shadersActive = hasActiveIrisShaders(profileDir)
  const shadersPresent = shadersActive
  const useHwBoost = profile.autoHardwareBoost !== false
  const boostPlan = useHwBoost
    ? buildHardwareBoostPlan({
        mcVersion: profile.version,
        fpsPreset: profile.fpsPreset,
        shadersActive
      })
    : null
  const enableMediocreShaderBoost =
    (shadersPresent || isShadersPreset) &&
    (isPotatoMode || profile.shaderPotatoBoost === true || isMediocreHw)

  try {
    // Clean up any prior corrupt Sodium Extra backup files so config stays clean
    for (const entry of fs.readdirSync(configDir)) {
      if (entry.startsWith('sodium-extra-options.json.corrupt')) {
        try {
          fs.unlinkSync(path.join(configDir, entry))
        } catch {
          // ignore
        }
      }
    }

    // 1. Sodium 0.9.4+ (MC 26.4 exact schema — strictly sanitize ALL enum values so EnumOption.isValueAllowed NEVER sees null)
    const sodiumPath = path.join(configDir, 'sodium-options.json')
    const existingSodium = readJsonObject(sodiumPath)
    const existingQuality = (existingSodium.quality as Record<string, unknown> | undefined) ?? {}
    const existingNotifications = (existingSodium.notifications as Record<string, unknown> | undefined) ?? {}
    const existingDebug = (existingSodium.debug as Record<string, unknown> | undefined) ?? {}
    const validPixelFilter =
      existingQuality.pixel_filtering_mode === 'LINEAR' ? 'LINEAR' : 'NEAREST'

    const cpuCores = Math.max(1, os.cpus().length)
    const chunkBuilderThreads = boostPlan
      ? boostPlan.sodiumChunkThreads
      : isPotatoMode || isMediocreHw
        ? Math.max(1, Math.min(2, Math.floor(cpuCores / 4)))
        : cpuCores >= 20
          ? 4
          : Math.max(2, Math.min(3, Math.floor(cpuCores / 4)))

    const sodiumOptions = {
      quality: {
        hidden_fluid_culling: true,
        improved_fluid_shaping: !(isPotatoMode || isMediocreHw),
        use_closest_point_entity_sort: Boolean(existingQuality.use_closest_point_entity_sort ?? false),
        pixel_filtering_mode: validPixelFilter
      },
      performance: {
        chunk_builder_threads: chunkBuilderThreads,
        // Sodium 0.9.4 DeferMode ONLY accepts ALWAYS | ONE_FRAME | ZERO_FRAMES
        chunk_build_defer_mode: 'ALWAYS',
        animate_only_visible_textures: true,
        use_entity_culling: true,
        use_fog_occlusion: true,
        use_spherical_render_fog: false,
        use_block_face_culling: true,
        use_no_error_g_l_context: true,
        // Sodium 0.9.4 QuadSplittingMode ONLY accepts OFF | SAFE | UNLIMITED
        quad_splitting_mode: isPotatoMode || isMediocreHw ? 'OFF' : 'SAFE'
      },
      advanced: {
        enable_memory_tracing: false
      },
      debug: {
        terrain_sorting_enabled: existingDebug.terrain_sorting_enabled !== false
      },
      notifications: {
        has_cleared_donation_button: Boolean(existingNotifications.has_cleared_donation_button ?? false),
        has_seen_donation_prompt: true,
        has_edited_fullscreen_option: true
      }
    }
    fs.writeFileSync(sodiumPath, JSON.stringify(sodiumOptions, null, 2), 'utf-8')

    // 2. Sodium Extra 0.9.9+mc26.4 exact schema (strict enum sanitization, zero invalid fields)
    const sodiumExtraPath = path.join(configDir, 'sodium-extra-options.json')
    const existingExtra = readJsonObject(sodiumExtraPath)
    const existingParticles = (existingExtra.particle_settings as Record<string, unknown> | undefined) ?? {}
    const existingRender = (existingExtra.render_settings as Record<string, unknown> | undefined) ?? {}
    const existingExtraSettings = (existingExtra.extra_settings as Record<string, unknown> | undefined) ?? {}
    const rawFog = (existingRender.fog_settings as Record<string, unknown> | undefined) ?? {}
    const rawAtmo = (rawFog.atmospheric as Record<string, unknown> | undefined) ?? {}
    const validFogShape =
      rawAtmo.shape_mode === 'SPHERE' || rawAtmo.shape_mode === 'CYLINDER' ? rawAtmo.shape_mode : 'VANILLA'
    const existingFog = {
      advanced: Boolean(rawFog.advanced ?? false),
      multi_dimension_fog_control: Boolean(rawFog.multi_dimension_fog_control ?? false),
      atmospheric: {
        distance_chunks: Number(rawAtmo.distance_chunks ?? 0) || 0,
        start_percent: Number(rawAtmo.start_percent ?? 100) || 100,
        shape_mode: validFogShape,
        cloud_fog_percent: Number(rawAtmo.cloud_fog_percent ?? 100) || 100
      },
      dimension_overrides:
        rawFog.dimension_overrides && typeof rawFog.dimension_overrides === 'object' && !Array.isArray(rawFog.dimension_overrides)
          ? rawFog.dimension_overrides
          : {},
      protected_gameplay: {
        enabled_when_allowed: false,
        blindness_distance_blocks: 0,
        darkness_distance_blocks: 0,
        lava_distance_blocks: 0,
        powder_snow_distance_blocks: 0,
        water_distance_blocks: 0
      }
    }

    const validOverlayCorners = new Set(['TOP_LEFT', 'TOP_RIGHT', 'BOTTOM_LEFT', 'BOTTOM_RIGHT'])
    const validTextContrasts = new Set(['NONE', 'BACKGROUND', 'SHADOW'])
    const safeCorner =
      typeof existingExtraSettings.overlay_corner === 'string' && validOverlayCorners.has(existingExtraSettings.overlay_corner)
        ? existingExtraSettings.overlay_corner
        : 'TOP_LEFT'
    const safeContrast =
      typeof existingExtraSettings.text_contrast === 'string' && validTextContrasts.has(existingExtraSettings.text_contrast)
        ? existingExtraSettings.text_contrast
        : 'NONE'

    const sodiumExtraOptions = {
      animation_settings: {
        animation: true,
        water: !isPotatoMode,
        lava: !isPotatoMode,
        fire: true,
        portal: !isPotatoMode,
        block_animations: !isPotatoMode,
        sculk_sensor: !isPotatoMode
      },
      particle_settings: {
        particles: true,
        rain_splash: !isPotatoMode,
        block_break: true,
        block_breaking: true,
        other:
          existingParticles.other && typeof existingParticles.other === 'object' && !Array.isArray(existingParticles.other)
            ? existingParticles.other
            : {}
      },
      detail_settings: {
        sky: true,
        sun: true,
        moon: true,
        stars: !isPotatoMode,
        rain_snow: !isPotatoMode,
        biome_colors: true,
        sky_colors: true
      },
      render_settings: {
        fog_settings: existingFog,
        light_updates: true,
        item_frame: true,
        armor_stand: true,
        painting: true,
        piston: true,
        beacon_beam: true,
        limit_beacon_beam_height: true,
        enchanting_table_book: !isPotatoMode,
        item_frame_name_tag: !isPotatoMode,
        player_name_tag: true
      },
      extra_settings: {
        overlay_corner: safeCorner,
        text_contrast: safeContrast,
        show_fps: false,
        show_f_p_s_extended: false,
        show_coords: false,
        reduce_resolution_on_mac: true,
        use_adaptive_sync: false,
        cloud_height_override: false,
        cloud_height: 192,
        toasts: true,
        advancement_toast: true,
        recipe_toast: !isPotatoMode,
        system_toast: true,
        tutorial_toast: false,
        instant_sneak: false,
        prevent_shaders: false,
        panini_projection: false,
        panini_projection_strength: 25,
        panini_projection_quality: 150,
        steady_debug_hud: true,
        steady_debug_hud_refresh_interval: 1
      }
    }
    fs.writeFileSync(sodiumExtraPath, JSON.stringify(sodiumExtraOptions, null, 2), 'utf-8')

    // 3. EntityCulling v9+ configuration (merge existing whitelists cleanly)
    const ecPath = path.join(configDir, 'entityculling.json')
    const existingEc = readJsonObject(ecPath)
    const entityCulling = {
      ...existingEc,
      configVersion: Number(existingEc.configVersion ?? 9),
      safeMode: true,
      renderNametagsThroughWalls: true,
      tracingDistance: boostPlan ? boostPlan.entityCullingDistance : isPotatoMode ? 48 : isMediocreHw ? 72 : 96,
      debugMode: false,
      sleepDelay: isPotatoMode ? 15 : 10,
      hitboxLimit: boostPlan ? boostPlan.entityHitboxLimit : isPotatoMode ? 32 : isMediocreHw ? 40 : 50,
      captureRate: 5,
      tickCulling: true,
      disableF3: false,
      skipEntityCulling: false,
      skipBlockEntityCulling: false
    }
    fs.writeFileSync(ecPath, JSON.stringify(entityCulling, null, 2), 'utf-8')

    // 4. ImmediatelyFast 1.18+ exact schema (+ HUD/screen batching + VRAM-aware atlases)
    const ifPath = path.join(configDir, 'immediatelyfast.json')
    const existingIf = readJsonObject(ifPath)
    const immediatelyFast = {
      ...existingIf,
      hud_batching: true,
      enhanced_batching: true,
      font_atlas_resizing: true,
      font_atlas_size: boostPlan ? boostPlan.fontAtlasSize : 1024,
      map_atlas_generation: true,
      map_atlas_size: boostPlan ? boostPlan.mapAtlasSize : 2048,
      skip_text_translucency_sorting: true,
      fast_text_lookup: true,
      fast_buffer_upload: true,
      avoid_redundant_framebuffer_switching: true,
      batch_animated_item_updates: true,
      fast_gui_layer_lookup: true,
      experimental_screen_batching: true,
      experimental_sign_text_buffering: true
    }
    fs.writeFileSync(ifPath, JSON.stringify(immediatelyFast, null, 2), 'utf-8')

    // 4b. Exordium (decouples HUD/scoreboard/hotbar refresh to 60Hz offscreen buffer)
    const exordiumPath = path.join(configDir, 'exordium.json')
    const existingEx = readJsonObject(exordiumPath)
    const exordiumCfg = {
      ...existingEx,
      fps: 60,
      bufferStrategy: 'DEFAULT',
      enableHotbar: true,
      enableScoreboard: true,
      enableChat: true,
      enablePlayerList: true,
      enableExperienceBar: true
    }
    fs.writeFileSync(exordiumPath, JSON.stringify(exordiumCfg, null, 2), 'utf-8')

    // 4c. Enhanced Block Entities (baked chests, signs, beds, shulkers, bells)
    const ebePath = path.join(configDir, 'enhancedblockentities.json')
    const existingEbe = readJsonObject(ebePath)
    const ebeCfg = {
      ...existingEbe,
      render_enhanced_chests: true,
      render_enhanced_signs: true,
      render_enhanced_bells: true,
      render_enhanced_beds: true,
      render_enhanced_shulker_boxes: true,
      render_enhanced_decorated_pots: true,
      christmas_chests: 'allowed',
      experimental_chests: true,
      experimental_beds: true,
      experimental_signs: true,
      chest_ao: true,
      sign_ao: true,
      bell_ao: true,
      bed_ao: true,
      shulker_box_ao: true
    }
    fs.writeFileSync(ebePath, JSON.stringify(ebeCfg, null, 2), 'utf-8')

    // 4d. ModernFix dynamic resources & memory deduplication (zero visual loss)
    const modernFixPath = path.join(configDir, 'modernfix-mixins.properties')
    if (!fs.existsSync(modernFixPath)) {
      const mfProps = [
        '# Managed by Obsidian Client 6.0.0 HyperFPS',
        'mixin.perf.dynamic_resources=true',
        'mixin.perf.faster_texture_stitching=true',
        'mixin.perf.deduplicate_location=true',
        'mixin.perf.compact_bit_storage=true',
        'mixin.perf.clear_fabric_mapping_tables=true'
      ].join('\n')
      fs.writeFileSync(modernFixPath, mfProps, 'utf-8')
    }

    // 5. Iris Shaders & Shaderpack sidecars
    // Mediocre / Potato + Shaders Boost keeps REAL shadows ON while cutting heavy reflections,
    // AO, SSAO, caustics, lightshafts, waving foliage, and excessive shadow render distance.
    const irisPath = path.join(configDir, 'iris.properties')
    if (enableMediocreShaderBoost || isPotatoMode) {
      const shadowCap = isPotatoMode ? 4 : 5
      if (fs.existsSync(irisPath)) {
        let irisTxt = fs.readFileSync(irisPath, 'utf-8')
        const mShadow = /^maxShadowRenderDistance=(\d+)/m.exec(irisTxt)
        if (!mShadow) {
          irisTxt = `${irisTxt.trimEnd()}\nmaxShadowRenderDistance=${shadowCap}\n`
        } else if (parseInt(mShadow[1], 10) > shadowCap) {
          irisTxt = irisTxt.replace(/^maxShadowRenderDistance=.*$/m, `maxShadowRenderDistance=${shadowCap}`)
        }
        fs.writeFileSync(irisPath, irisTxt, 'utf-8')
      } else if (shadersPresent || isShadersPreset) {
        fs.writeFileSync(irisPath, `maxShadowRenderDistance=${shadowCap}\n`, 'utf-8')
      }
    } else if (fs.existsSync(irisPath)) {
      const irisTxt = fs.readFileSync(irisPath, 'utf-8')
      const shadowDist = readActiveShaderShadowDistance(profileDir, irisTxt)
      if (shadowDist !== null) {
        const exactShadowChunks = Math.max(2, Math.min(32, Math.ceil(shadowDist / 16)))
        const mShadow = /^maxShadowRenderDistance=(\d+)/m.exec(irisTxt)
        const updatedIris = !mShadow
          ? `${irisTxt.trimEnd()}\nmaxShadowRenderDistance=${exactShadowChunks}\n`
          : parseInt(mShadow[1], 10) !== exactShadowChunks
            ? irisTxt.replace(/^maxShadowRenderDistance=.*$/m, `maxShadowRenderDistance=${exactShadowChunks}`)
            : irisTxt
        if (updatedIris !== irisTxt) {
          fs.writeFileSync(irisPath, updatedIris, 'utf-8')
        }
      } else {
        const mShadow = /^maxShadowRenderDistance=(\d+)/m.exec(irisTxt)
        if (mShadow && parseInt(mShadow[1], 10) <= 6) {
          const restoredIris = irisTxt.replace(/^maxShadowRenderDistance=.*$/m, 'maxShadowRenderDistance=12')
          fs.writeFileSync(irisPath, restoredIris, 'utf-8')
        }
      }
    }

    // Manage shaderpack .txt sidecars (both .zip archives and extracted folders)
    try {
      const spDir = path.join(profileDir, 'shaderpacks')
      if (fs.existsSync(spDir)) {
        if (enableMediocreShaderBoost) {
          const shadowRes = isPotatoMode || hw.isIntegratedOnlyGpu ? 768 : 1024
          const potatoSidecar = [
            '#ObsidianShaderTurbo v5.0.3 (Mediocre/Potato PC Real-Shadow Fluid Profile)',
            'SHADOW_QUALITY=1',
            `shadowMapResolution=${shadowRes}`,
            'shadowDistance=56.0',
            'SHADOW_FILTERING=false',
            'DETAIL_QUALITY=1',
            'CLOUD_QUALITY=1',
            'LIGHTSHAFT_QUALI_DEFINE=0',
            'LIGHT_SHAFT_QUALITY=0',
            'BLOCK_REFLECT_QUALITY=0',
            'WATER_REFLECT_QUALITY=0',
            'REFLECTION_QUALITY=0',
            'WATER_CAUSTICS=false',
            'AMBIENT_OCCLUSION_LEVEL=0.5',
            'SSAO_QUALI_I=0',
            'BLOOM_QUALITY=0',
            'ENTITY_SHADOWS_DEFINE=-1',
            'BLOCK_ENTITY_SHADOWS=false',
            'FXAA_DEFINE=-1',
            'TAA_MODE=0',
            'WAVING_LEAVES=false',
            'WAVING_GRASS=false'
          ].join('\n')
          const supportedPacks = [
            'complementary', 'solas', 'bliss', 'sildur', 'bsl',
            'makeup', 'rethinking', 'nostalgia', 'photon', 'insanity', 'chocapic'
          ]
          for (const entry of fs.readdirSync(spDir, { withFileTypes: true })) {
            const isZip = entry.isFile() && entry.name.toLowerCase().endsWith('.zip')
            const isExtractedDir = entry.isDirectory() && !entry.name.startsWith('.')
            if (!isZip && !isExtractedDir) continue
            const lowName = entry.name.toLowerCase()
            if (!supportedPacks.some((k) => lowName.includes(k))) {
              continue
            }
            const sidecarPath = path.join(spDir, `${entry.name}.txt`)
            let canWrite = !fs.existsSync(sidecarPath)
            if (!canWrite) {
              try {
                const cur = fs.readFileSync(sidecarPath, 'utf-8')
                if (cur.trim().length === 0 || cur.startsWith('#ObsidianShaderTurbo')) {
                  canWrite = true
                }
              } catch {
                canWrite = false
              }
            }
            if (canWrite) {
              fs.writeFileSync(sidecarPath, potatoSidecar, 'utf-8')
            }
          }
        } else {
          for (const entry of fs.readdirSync(spDir, { withFileTypes: true })) {
            if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.txt')) continue
            const sidecarPath = path.join(spDir, entry.name)
            try {
              const cur = fs.readFileSync(sidecarPath, 'utf-8')
              if (cur.startsWith('#ObsidianShaderTurbo')) {
                fs.unlinkSync(sidecarPath)
              }
            } catch {
              // ignore locked or unreadable file
            }
          }
        }
      }
    } catch {
      // ignore shaderpack sidecar sync errors
    }

    const skinLayersPath = path.join(configDir, 'skinlayers.json')
    const existingSkinLayers = readJsonObject(skinLayersPath)
    fs.writeFileSync(
      skinLayersPath,
      JSON.stringify(
        {
          ...existingSkinLayers,
          enableSkulls: false,
          renderDistanceLOD: 14,
          voxelSize: 1.04
        },
        null,
        2
      ),
      'utf-8'
    )

    // 5. MoreCulling 1.10.0 exact TOML schema (vanilla-identical CHECK leaves outside Potato PC)
    const moreCullingPath = path.join(configDir, 'moreculling.toml')
    const toml = [
      'version = 1',
      'enableSodiumMenu = true',
      'dontCull = []',
      'signTextCulling = true',
      'rainCulling = true',
      'useBlockStateCulling = true',
      'useCustomItemFrameRenderer = true',
      'itemFrameMapCulling = true',
      `useItemFrameLOD = ${isPotatoMode ? 'true' : 'false'}`,
      'itemFrameLODRange = 16',
      `useItemFrame3FaceCulling = ${isPotatoMode ? 'true' : 'false'}`,
      'itemFrame3FaceCullingRange = 2.0',
      'paintingCulling = true',
      `leavesCullingMode = "${isPotatoMode ? 'DEPTH' : 'CHECK'}"`,
      `leavesCullingAmount = ${isPotatoMode ? 2 : 3}`,
      'includeMangroveRoots = true',
      'endGatewayCulling = true',
      'useOnModdedBlocksByDefault = true',
      '',
      '[modCompatibility]',
      'minecraft = true'
    ].join('\n')
    fs.writeFileSync(moreCullingPath, toml, 'utf-8')

    // 6. C2ME (Multi-Core Chunk Engine) tuning — conservative parallelism so chunk gen never starves rendering
    const c2mePath = path.join(configDir, 'c2me.toml')
    const c2meParallelism = boostPlan
      ? Math.max(1, boostPlan.c2meParallelism)
      : Math.max(1, Math.min(3, Math.floor(Math.max(1, os.cpus().length) / 6)))
    if (!boostPlan || boostPlan.enableC2me) {
      if (!fs.existsSync(c2mePath)) {
        const c2meToml = [
          'version = 3',
          `globalExecutorParallelism = ${c2meParallelism}`,
          '[ioSystem]',
          'async = true',
          'chunkStreamVersion = -1',
          '[threadedWorldGen]',
          'enabled = true',
          'allowThreadedFeatures = true',
          'reduceLockRadius = true',
          '[generalOptimizations]',
          'optimizeAsyncChunkRequest = true'
        ].join('\n')
        fs.writeFileSync(c2mePath, c2meToml, 'utf-8')
      } else {
        try {
          const curC2me = fs.readFileSync(c2mePath, 'utf-8')
          const mPar = /^globalExecutorParallelism\s*=\s*(\d+)/m.exec(curC2me)
          if (mPar && parseInt(mPar[1], 10) > c2meParallelism) {
            fs.writeFileSync(
              c2mePath,
              curC2me.replace(
                /^globalExecutorParallelism\s*=\s*\d+/m,
                `globalExecutorParallelism = ${c2meParallelism}`
              ),
              'utf-8'
            )
          }
        } catch {
          // ignore unreadable c2me.toml
        }
      }
    }

    // 7. BadOptimizations ultra-FPS lightmap/sky/entity caching
    // Full config_version 6 schema (BadOptimizations 3.x): a partial/older config
    // makes the mod print "Your badoptimizations.txt has errors" and skip tuning.
    const badOptPath = path.join(configDir, 'badoptimizations.txt')
    const badOptTxt = [
      '# BadOptimizations configuration (managed by Obsidian Client)',
      'enable_lightmap_caching: true',
      'lightmap_time_change_needed_for_update: 80',
      'enable_sky_color_caching: true',
      'skycolor_time_change_needed_for_update: 3',
      'enable_debug_renderer_disable_if_not_needed: true',
      'enable_particle_manager_optimization: true',
      'enable_toast_optimizations: true',
      'enable_sky_angle_caching_in_worldrenderer: true',
      'enable_entity_renderer_caching: true',
      'enable_block_entity_renderer_caching: true',
      'enable_entity_flag_caching: true',
      'enable_remove_redundant_fov_calculations: true',
      'enable_remove_tutorial_if_not_demo: true',
      'show_f3_text: true',
      'ignore_mod_incompatibilities: false',
      'ignore_mod_cache_hooks: false',
      'log_config: true',
      'config_version: 6'
    ].join('\n')
    fs.writeFileSync(badOptPath, badOptTxt, 'utf-8')

    // 8. VulkanMod native Vulkan pipeline tuning (when Vulkan engine is active)
    if (profile.graphicsEngine === 'vulkan') {
      const vkPath = path.join(configDir, 'vulkanmod_settings.json')
      const existingVk = readJsonObject(vkPath)
      const vkConfig = {
        ...existingVk,
        frameQueueSize: 2,
        uniqueOpaqueLayer: true,
        entityCulling: true,
        indirectDraw: true,
        backfaceCulling: true,
        animations: true,
        renderSky: true,
        renderFog: !isPotatoMode
      }
      fs.writeFileSync(vkPath, JSON.stringify(vkConfig, null, 2), 'utf-8')
    }

    // 9. Tune or restore Xaero's Minimap lighting/depth depending on mode
    const xaeroPath = path.join(configDir, 'xaerominimap.txt')
    if (fs.existsSync(xaeroPath)) {
      let xaero = fs.readFileSync(xaeroPath, 'utf-8')
      const overrides: Record<string, string> = isPotatoMode
        ? {
            lighting: 'false',
            antiAliasing: 'false',
            terrainDepth: 'false',
            terrainSlopes: '1',
            caveMaps: '0'
          }
        : {
            lighting: 'true',
            terrainDepth: 'true',
            caveMaps: '1'
          }
      for (const [k, v] of Object.entries(overrides)) {
        const re = new RegExp(`^${k}:.*$`, 'm')
        if (re.test(xaero)) {
          xaero = xaero.replace(re, `${k}:${v}`)
        } else {
          xaero += `\n${k}:${v}`
        }
      }
      fs.writeFileSync(xaeroPath, xaero, 'utf-8')
    }
  } catch {
    // Non-fatal: game launches cleanly even if a config file is locked
  }
}
