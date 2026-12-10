import os from 'os'
import fs from 'fs'
import path from 'path'
import type { ClientProfile, JvmGcPreset } from '../../../src/types/client'

export interface JvmOptimizationPlan {
  args: string[]
  effectiveRamMB: number
  gcLabel: string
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
  javaMajor: number
  customJvmArgs?: string
}): JvmOptimizationPlan {
  const totalSystemMB = Math.floor(os.totalmem() / 1024 / 1024)
  const freeSystemMB = Math.floor(os.freemem() / 1024 / 1024)
  const cpuCores = Math.max(1, os.cpus().length)
  const isPotato = detectPotatoPc()

  const headRoomMB = totalSystemMB <= 8192 ? 1536 : 2048
  const maxByTotal = Math.max(1536, totalSystemMB - headRoomMB)
  const maxByFree = Math.max(1536, freeSystemMB + 1536)
  const maxSafeRamMB = Math.min(maxByTotal, maxByFree)
  const effectiveRamMB = Math.min(Math.max(1024, Math.round(params.ramMB)), maxSafeRamMB)
  const minHeapMB = Math.min(effectiveRamMB, 512)

  const args: string[] = [
    `-Xms${minHeapMB}M`,
    `-Xmx${effectiveRamMB}M`,
    '-XX:+UnlockExperimentalVMOptions',
    '-XX:+DisableExplicitGC',
    '-XX:+TieredCompilation',
    '-XX:ReservedCodeCacheSize=256M',
    '-Dfile.encoding=UTF-8'
  ]

  let gcLabel = 'G1GC Lunar Ultra'
  const canUseZgc =
    !isPotato &&
    cpuCores > 4 &&
    params.gcPreset === 'zgc-ultra' &&
    params.javaMajor >= 21 &&
    totalSystemMB >= 8192 &&
    freeSystemMB >= 2200

  if (canUseZgc) {
    // On Java 25 (Minecraft 26.3/26.4), ZGC is generational by default (no deprecated -XX:+ZGenerational flag).
    // On Java 21, explicitly enable generational mode for ultra-low latency frame pacing.
    args.push('-XX:+UseZGC')
    if (params.javaMajor < 24) {
      args.push('-XX:+ZGenerational')
    }
    args.push('-XX:+UseStringDeduplication')
    gcLabel = params.javaMajor >= 25 ? 'Java 25 Generational ZGC (Zero-Stutter)' : 'Java 21 Generational ZGC'
  } else if (!isPotato && params.gcPreset === 'shenandoah' && params.javaMajor >= 17) {
    args.push(
      '-XX:+UseShenandoahGC',
      '-XX:ShenandoahGCMode=iu',
      '-XX:+ShenandoahUncommit',
      '-XX:ShenandoahGuaranteedGCInterval=1000000'
    )
    gcLabel = 'Shenandoah Low-Pause GC'
  } else {
    // Ultra-tuned Lunar / Aikar G1GC compatible with Java 8, 17, 21, and 25
    args.push(
      '-XX:+UseG1GC',
      '-XX:+ParallelRefProcEnabled',
      '-XX:MaxGCPauseMillis=35',
      '-XX:G1NewSizePercent=30',
      '-XX:G1MaxNewSizePercent=40',
      '-XX:G1HeapRegionSize=8M',
      '-XX:G1ReservePercent=20',
      '-XX:G1HeapWastePercent=5',
      '-XX:G1MixedGCCountTarget=4',
      '-XX:InitiatingHeapOccupancyPercent=15',
      '-XX:G1MixedGCLiveThresholdPercent=90',
      '-XX:G1RSetUpdatingPauseTimePercent=5',
      '-XX:SurvivorRatio=32',
      '-XX:MaxTenuringThreshold=1'
    )
    if (isPotato) {
      // Cap GC worker threads on low-core PCs so background collection never starves the render thread
      const parallelThreads = Math.max(2, Math.min(4, cpuCores))
      const concThreads = Math.max(1, Math.floor(cpuCores / 2))
      args.push(`-XX:ParallelGCThreads=${parallelThreads}`, `-XX:ConcGCThreads=${concThreads}`)
    }
    if (params.javaMajor >= 17) {
      args.push('-XX:+UseStringDeduplication')
    }
    gcLabel = isPotato ? 'G1GC Potato-Turbo (Low-Core Tuned)' : 'G1GC Lunar Ultra-Smooth'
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

/**
 * Optimizes Minecraft's options.txt inside the version profile for silky-smooth framerate & responsive input,
 * restoring full HD textures & Fancy lighting whenever Shaders / Iris are active, and preventing F11 DPI zoom.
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

  const isPotatoPc = detectPotatoPc()
  const shadersActive = profile.fpsPreset === 'balanced-shaders' || hasActiveIrisShaders(profileDir)

  let presetEnforced: Record<string, string>
  if (shadersActive) {
    const prevRd = parseInt(map.get('renderDistance') ?? '', 10)
    const prevSim = parseInt(map.get('simulationDistance') ?? '', 10)
    presetEnforced = {
      renderDistance: Number.isFinite(prevRd) && prevRd >= 10 ? String(prevRd) : '12',
      simulationDistance: Number.isFinite(prevSim) && prevSim >= 6 ? String(prevSim) : '8',
      entityDistanceScaling: '1.0',
      graphicsMode: '1',
      graphicsPreset: '"fancy"',
      mipmapLevels: '4',
      maxAnisotropyBit: '2',
      ao: 'true',
      biomeBlendRadius: '2',
      cutoutLeaves: 'true',
      improvedFog: 'true',
      particles: '0',
      clouds: '"true"',
      renderClouds: '"true"',
      weatherRadius: '10',
      cloudRange: '128',
      entityShadows: 'true',
      vignette: 'true',
      menuBackgroundBlurriness: '2'
    }
  } else if (profile.fpsPreset === 'low-end-max') {
    presetEnforced = {
      renderDistance: '6',
      simulationDistance: '5',
      entityDistanceScaling: '0.5',
      graphicsMode: '0',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'false',
      improvedFog: 'false',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '2',
      biomeBlendRadius: '0',
      mipmapLevels: '2',
      maxAnisotropyBit: '0',
      ao: 'false',
      weatherRadius: '3',
      cloudRange: '2',
      entityShadows: 'false',
      menuBackgroundBlurriness: '0',
      inactivityFpsLimit: '"minimized"'
    }
  } else if (profile.fpsPreset === 'competitive-pvp') {
    presetEnforced = {
      renderDistance: '8',
      simulationDistance: '6',
      entityDistanceScaling: '0.75',
      graphicsMode: '0',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'true',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '1',
      biomeBlendRadius: '1',
      mipmapLevels: '4',
      maxAnisotropyBit: '1',
      ao: 'true',
      entityShadows: 'false',
      fovEffectScale: '0.5',
      screenEffectScale: '0.5',
      menuBackgroundBlurriness: '0'
    }
  } else if (isPotatoPc) {
    presetEnforced = {
      renderDistance: '8',
      simulationDistance: '6',
      entityDistanceScaling: '0.7',
      graphicsMode: '0',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'true',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '1',
      biomeBlendRadius: '1',
      mipmapLevels: '2',
      maxAnisotropyBit: '0',
      ao: 'true',
      weatherRadius: '5',
      entityShadows: 'false',
      menuBackgroundBlurriness: '0'
    }
  } else {
    presetEnforced = {
      renderDistance: '10',
      simulationDistance: '8',
      entityDistanceScaling: '0.9',
      graphicsMode: '1',
      graphicsPreset: '"fancy"',
      cutoutLeaves: 'true',
      improvedFog: 'true',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '1',
      biomeBlendRadius: '2',
      mipmapLevels: '4',
      maxAnisotropyBit: '2',
      ao: 'true',
      weatherRadius: '8',
      entityShadows: 'false',
      menuBackgroundBlurriness: '0'
    }
  }

  for (const [k, v] of Object.entries(presetEnforced)) {
    map.set(k, v)
  }

  // Universal smoothness, anti-VSync, low-latency input, and Borderless F11 DPI fix
  map.set('enableVsync', 'false')
  map.set('maxFps', '260')
  map.set('rawMouseInput', 'true')
  map.set('prioritizeChunkUpdates', '2')
  map.set('glDebugVerbosity', '0')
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

  for (const [k, v] of Object.entries(extraOverrides)) {
    map.set(k, v)
  }

  const output = Array.from(map.entries())
    .map(([k, v]) => `${k}:${v}`)
    .join('\n')
  fs.writeFileSync(optionsPath, output, 'utf-8')
}

/**
 * Writes crash-safe configuration files for Sodium, Sodium Extra, EntityCulling,
 * ImmediatelyFast, MoreCulling, and Xaero's Minimap — merging existing config keys and restoring
 * full animations/details when Shaders or Iris packs are active.
 */
export function writeFpsModConfigs(profileDir: string, profile: ClientProfile): void {
  const configDir = path.join(profileDir, 'config')
  fs.mkdirSync(configDir, { recursive: true })

  const shadersActive = profile.fpsPreset === 'balanced-shaders' || hasActiveIrisShaders(profileDir)
  const aggressive = !shadersActive && (profile.fpsPreset === 'low-end-max' || (profile.fpsPreset === 'ultra-smooth' && detectPotatoPc()))

  try {
    // 1. Sodium core options (merge existing keys so Sodium 0.9 settings persist cleanly)
    const sodiumPath = path.join(configDir, 'sodium-options.json')
    const existingSodium = readJsonObject(sodiumPath)
    const existingQuality = (existingSodium.quality as Record<string, unknown> | undefined) ?? {}
    const existingAdvanced = (existingSodium.advanced as Record<string, unknown> | undefined) ?? {}
    const existingPerf = (existingSodium.performance as Record<string, unknown> | undefined) ?? {}

    const sodiumOptions = {
      ...existingSodium,
      quality: {
        ...existingQuality,
        weather_quality: shadersActive ? 'FANCY' : 'FAST',
        leaves_quality: shadersActive ? 'FANCY' : 'FAST',
        enable_vignette: shadersActive,
        enable_clouds: shadersActive
      },
      advanced: {
        ...existingAdvanced,
        enable_memory_tracing: false,
        use_advanced_staging_buffers: true,
        cpu_render_ahead_limit: aggressive ? 3 : 2
      },
      performance: {
        ...existingPerf,
        chunk_builder_threads: 0,
        always_defer_chunk_updates_v2: true,
        animate_only_visible_textures: true,
        use_entity_culling: true,
        use_fog_occlusion: true,
        use_block_face_culling: true,
        use_no_error_g_l_context: true
      }
    }
    fs.writeFileSync(sodiumPath, JSON.stringify(sodiumOptions, null, 2), 'utf-8')

    // 2. Sodium Extra options (merge nested sections & NEVER disable shaders)
    const sodiumExtraPath = path.join(configDir, 'sodium-extra-options.json')
    const existingExtra = readJsonObject(sodiumExtraPath)
    const existingAnim = (existingExtra.animation_settings as Record<string, unknown> | undefined) ?? {}
    const existingParticles = (existingExtra.particle_settings as Record<string, unknown> | undefined) ?? {}
    const existingDetails = (existingExtra.detail_settings as Record<string, unknown> | undefined) ?? {}
    const existingRender = (existingExtra.render_settings as Record<string, unknown> | undefined) ?? {}
    const existingExtraSettings = (existingExtra.extra_settings as Record<string, unknown> | undefined) ?? {}

    const sodiumExtraOptions = {
      ...existingExtra,
      animation_settings: {
        ...existingAnim,
        animation: !aggressive,
        water: !aggressive,
        lava: !aggressive,
        fire: !aggressive,
        portal: !aggressive,
        block_animations: !aggressive,
        sculk_sensor: !aggressive
      },
      particle_settings: {
        ...existingParticles,
        particles: true,
        rain_splash: shadersActive,
        explosion: true,
        block_break: true,
        block_breaking: true,
        water: !aggressive,
        smoke: !aggressive,
        potion: true,
        portal: !aggressive,
        redstone: !aggressive,
        drip: shadersActive,
        firewall: !aggressive,
        bubble: shadersActive,
        environment: !aggressive,
        villager: !aggressive,
        composter: shadersActive,
        campfire: !aggressive,
        other:
          existingParticles.other && typeof existingParticles.other === 'object' && !Array.isArray(existingParticles.other)
            ? existingParticles.other
            : {}
      },
      detail_settings: {
        ...existingDetails,
        sky: true,
        sun: true,
        moon: true,
        stars: true,
        sun_moon: true,
        sky_colors: !aggressive,
        rain_snow: !aggressive,
        biome_colors: !aggressive
      },
      render_settings: {
        ...existingRender,
        fog_distance: 0,
        multi_dimension_fog_control: false,
        use_fast_fog: !shadersActive,
        light_updates: true,
        item_frame: !aggressive,
        armor_stand: true,
        painting: !aggressive,
        piston: true,
        beacon_beam: !aggressive,
        limit_beacon_beam_height: true,
        enchanting_table_book: !aggressive
      },
      extra_settings: {
        ...existingExtraSettings,
        reduce_resolution_on_mac: true,
        use_adaptive_sync: false,
        cloud_height: 192,
        toasts: true,
        advancement_toast: true,
        recipe_toast: !aggressive,
        system_toast: true,
        tutorial_toast: false,
        instant_sneak: false,
        prevent_shaders: false
      }
    }
    fs.writeFileSync(sodiumExtraPath, JSON.stringify(sodiumExtraOptions, null, 2), 'utf-8')

    // 3. EntityCulling configuration
    const entityCulling = {
      configVersion: 7,
      renderNametagsThroughWalls: true,
      blockEntityWhitelist: ['minecraft:beacon', 'create:rope_pulley'],
      entityWhitelist: ['minecraft:boat', 'minecraft:ender_dragon'],
      tracingDistance: aggressive ? 64 : 128,
      debugMode: false,
      sleepDelay: 10,
      hitboxLimit: 50,
      skipMarkerArmorStands: true,
      tickCulling: true,
      disableF3: false,
      skipEntityCulling: false,
      skipBlockEntityCulling: false
    }
    fs.writeFileSync(path.join(configDir, 'entityculling.json'), JSON.stringify(entityCulling, null, 2), 'utf-8')

    // 4. ImmediatelyFast configuration
    const immediatelyFast = {
      font_atlas_resizing: true,
      map_atlas_generation: true,
      hud_batching: true,
      fast_text_lookup: true,
      fast_buffer_upload: true,
      experimental_disable_error_checking: true,
      experimental_screen_batching: true,
      experimental_sign_text_buffering: true
    }
    fs.writeFileSync(path.join(configDir, 'immediatelyfast.json'), JSON.stringify(immediatelyFast, null, 2), 'utf-8')

    // 5. MoreCulling TOML configuration
    const moreCullingPath = path.join(configDir, 'moreculling.toml')
    const toml = [
      'enableSodiumMenu = true',
      `cloudCulling = ${!shadersActive}`,
      'signTextCulling = true',
      'rainCulling = true',
      'beaconBeamCulling = true',
      'leavesCullingMode = "DEPTH"',
      `leavesCullingAmount = ${aggressive ? 2 : 3}`,
      'includeMangroveRoots = true',
      'endGatewayCulling = true',
      'useBlockStateCulling = true',
      'useCustomItemFrameRenderer = true',
      'itemFrameMapCulling = true',
      'useItemFrameLOD = true',
      'useItemFrame3FaceCulling = true'
    ].join('\n')
    fs.writeFileSync(moreCullingPath, toml, 'utf-8')

    // 6. Tune or restore Xaero's Minimap lighting/depth depending on mode
    const xaeroPath = path.join(configDir, 'xaerominimap.txt')
    if (fs.existsSync(xaeroPath)) {
      let xaero = fs.readFileSync(xaeroPath, 'utf-8')
      const overrides: Record<string, string> = aggressive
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
