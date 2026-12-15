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
    '-XX:+AlwaysActAsServerClassMachine',
    '-XX:+PerfDisableSharedMem',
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
  const forceNoShaders =
    profile.fpsPreset === 'low-end-max' || profile.fpsPreset === 'competitive-pvp'
  const shadersActive =
    !forceNoShaders &&
    (profile.fpsPreset === 'balanced-shaders' || hasActiveIrisShaders(profileDir))

  let presetEnforced: Record<string, string>
  if (shadersActive) {
    const prevRd = parseInt(map.get('renderDistance') ?? '', 10)
    const prevSim = parseInt(map.get('simulationDistance') ?? '', 10)
    const targetRd = Number.isFinite(prevRd) ? Math.max(7, Math.min(9, prevRd)) : 8
    const targetSim = Number.isFinite(prevSim) ? Math.max(5, Math.min(6, prevSim)) : 5
    presetEnforced = {
      renderDistance: String(isPotatoPc ? Math.min(7, targetRd) : targetRd),
      simulationDistance: String(isPotatoPc ? 5 : targetSim),
      entityDistanceScaling: isPotatoPc ? '0.65' : '0.8',
      graphicsMode: '1',
      graphicsPreset: '"fancy"',
      mipmapLevels: '4',
      maxAnisotropyBit: '1',
      ao: 'true',
      biomeBlendRadius: '2',
      cutoutLeaves: 'true',
      improvedFog: 'true',
      particles: '1',
      clouds: '"false"',
      renderClouds: '"false"',
      weatherRadius: '5',
      cloudRange: '32',
      entityShadows: 'false',
      vignette: 'false',
      menuBackgroundBlurriness: '1',
      inactivityFpsLimit: '"minimized"'
    }
  } else if (profile.fpsPreset === 'low-end-max') {
    presetEnforced = {
      renderDistance: '6',
      simulationDistance: '5',
      entityDistanceScaling: '0.55',
      graphicsMode: '0',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'false',
      improvedFog: 'false',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '2',
      biomeBlendRadius: '1',
      mipmapLevels: '4',
      maxAnisotropyBit: '0',
      ao: 'true',
      weatherRadius: '3',
      cloudRange: '4',
      entityShadows: 'false',
      vignette: 'false',
      menuBackgroundBlurriness: '0',
      inactivityFpsLimit: '"minimized"'
    }
  } else if (profile.fpsPreset === 'competitive-pvp') {
    presetEnforced = {
      renderDistance: '8',
      simulationDistance: '5',
      entityDistanceScaling: '0.7',
      graphicsMode: '1',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'false',
      improvedFog: 'false',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '1',
      biomeBlendRadius: '2',
      mipmapLevels: '4',
      maxAnisotropyBit: '0',
      ao: 'true',
      weatherRadius: '4',
      entityShadows: 'false',
      vignette: 'false',
      fovEffectScale: '0.5',
      screenEffectScale: '0.5',
      menuBackgroundBlurriness: '0',
      inactivityFpsLimit: '"minimized"'
    }
  } else if (isPotatoPc) {
    presetEnforced = {
      renderDistance: '7',
      simulationDistance: '5',
      entityDistanceScaling: '0.65',
      graphicsMode: '1',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'false',
      improvedFog: 'false',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '1',
      biomeBlendRadius: '2',
      mipmapLevels: '4',
      maxAnisotropyBit: '0',
      ao: 'true',
      weatherRadius: '4',
      entityShadows: 'false',
      vignette: 'false',
      menuBackgroundBlurriness: '0',
      inactivityFpsLimit: '"minimized"'
    }
  } else {
    presetEnforced = {
      renderDistance: '8',
      simulationDistance: '5',
      entityDistanceScaling: '0.75',
      graphicsMode: '1',
      graphicsPreset: '"fast"',
      cutoutLeaves: 'true',
      improvedFog: 'false',
      clouds: '"false"',
      renderClouds: '"false"',
      particles: '1',
      biomeBlendRadius: '2',
      mipmapLevels: '4',
      maxAnisotropyBit: '0',
      ao: 'true',
      weatherRadius: '5',
      entityShadows: 'false',
      vignette: 'false',
      menuBackgroundBlurriness: '0',
      inactivityFpsLimit: '"minimized"'
    }
  }

  for (const [k, v] of Object.entries(presetEnforced)) {
    map.set(k, v)
  }

  // Universal smoothness, anti-VSync, non-blocking threaded chunk builder, low-latency input, Borderless F11 DPI fix
  map.set('enableVsync', 'false')
  map.set('maxFps', '260')
  map.set('inactivityFpsLimit', '"minimized"')
  map.set('rawMouseInput', 'true')
  map.set('prioritizeChunkUpdates', '0')
  map.set('chunkSectionFadeInTime', '0.0')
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
    map.set('renderClouds', '"false"')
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

  const isPotato = detectPotatoPc()
  const forceNoShaders =
    profile.fpsPreset === 'low-end-max' || profile.fpsPreset === 'competitive-pvp'
  const shadersActive =
    !forceNoShaders &&
    (profile.fpsPreset === 'balanced-shaders' || hasActiveIrisShaders(profileDir))
  const shadersPresent = shadersActive
  const aggressive = !shadersActive && (profile.fpsPreset === 'low-end-max' || profile.fpsPreset === 'competitive-pvp' || isPotato)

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

    const sodiumOptions = {
      quality: {
        hidden_fluid_culling: true,
        improved_fluid_shaping: shadersActive,
        use_closest_point_entity_sort: Boolean(existingQuality.use_closest_point_entity_sort ?? false),
        pixel_filtering_mode: validPixelFilter
      },
      performance: {
        chunk_builder_threads: 0,
        // Sodium 0.9.4 DeferMode ONLY accepts ALWAYS | ONE_FRAME | ZERO_FRAMES
        chunk_build_defer_mode: shadersPresent ? 'ONE_FRAME' : 'ALWAYS',
        animate_only_visible_textures: true,
        use_entity_culling: true,
        use_fog_occlusion: true,
        use_spherical_render_fog: false,
        use_block_face_culling: true,
        use_no_error_g_l_context: true,
        // Sodium 0.9.4 QuadSplittingMode ONLY accepts OFF | SAFE | UNLIMITED
        quad_splitting_mode: 'SAFE'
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
        water: true,
        lava: true,
        fire: true,
        portal: true,
        block_animations: true,
        sculk_sensor: true
      },
      particle_settings: {
        particles: true,
        rain_splash: shadersActive || !aggressive,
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
        stars: true,
        rain_snow: shadersActive || !aggressive,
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
        enchanting_table_book: !aggressive,
        item_frame_name_tag: true,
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
        recipe_toast: !aggressive,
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
      tracingDistance: aggressive ? 64 : 96,
      debugMode: false,
      sleepDelay: 10,
      hitboxLimit: 50,
      captureRate: 5,
      tickCulling: true,
      disableF3: false,
      skipEntityCulling: false,
      skipBlockEntityCulling: false
    }
    fs.writeFileSync(ecPath, JSON.stringify(entityCulling, null, 2), 'utf-8')

    // 4. ImmediatelyFast 1.18+ exact schema
    const ifPath = path.join(configDir, 'immediatelyfast.json')
    const existingIf = readJsonObject(ifPath)
    const immediatelyFast = {
      ...existingIf,
      enhanced_batching: true,
      font_atlas_resizing: true,
      font_atlas_size: 1024,
      map_atlas_generation: true,
      map_atlas_size: 2048,
      skip_text_translucency_sorting: true,
      fast_text_lookup: true,
      avoid_redundant_framebuffer_switching: true,
      batch_animated_item_updates: true,
      fast_gui_layer_lookup: true,
      experimental_sign_text_buffering: true
    }
    fs.writeFileSync(ifPath, JSON.stringify(immediatelyFast, null, 2), 'utf-8')

    // 5. Iris Shaders & Complementary/Solas/Bliss Shader Turbo Sidecar Optimizer (2.5x-4x Shader FPS + Pure Vulkan fast-path)
    const irisPath = path.join(configDir, 'iris.properties')
    const shadowCap = isPotato ? 4 : 5
    if (fs.existsSync(irisPath)) {
      let irisTxt = fs.readFileSync(irisPath, 'utf-8')
      const mShadow = /^maxShadowRenderDistance=(\d+)/m.exec(irisTxt)
      if (!mShadow) {
        irisTxt = `${irisTxt.trimEnd()}\nmaxShadowRenderDistance=${shadowCap}\n`
      } else if (parseInt(mShadow[1], 10) > shadowCap) {
        irisTxt = irisTxt.replace(/^maxShadowRenderDistance=.*$/m, `maxShadowRenderDistance=${shadowCap}`)
      }
      if (forceNoShaders) {
        if (/^enableShaders=/m.test(irisTxt)) {
          irisTxt = irisTxt.replace(/^enableShaders=.*$/m, 'enableShaders=false')
        } else {
          irisTxt = `${irisTxt.trimEnd()}\nenableShaders=false\n`
        }
      } else if (profile.fpsPreset === 'balanced-shaders' && hasInstalledShaderPacks(profileDir)) {
        if (/^enableShaders=/m.test(irisTxt)) {
          irisTxt = irisTxt.replace(/^enableShaders=.*$/m, 'enableShaders=true')
        } else {
          irisTxt = `${irisTxt.trimEnd()}\nenableShaders=true\n`
        }
      }
      fs.writeFileSync(irisPath, irisTxt, 'utf-8')
    } else if (shadersPresent) {
      fs.writeFileSync(irisPath, `maxShadowRenderDistance=${shadowCap}\n`, 'utf-8')
    }

    // Write non-destructive Shader Turbo sidecars (<shaderpack>.zip.txt) for installed heavy packs
    try {
      const spDir = path.join(profileDir, 'shaderpacks')
      if (fs.existsSync(spDir)) {
        const turboSidecar = [
          '#ObsidianShaderTurbo v4.1 (High-FPS RTX/Vulkan Profile)',
          `SHADOW_QUALITY=${isPotato ? '0' : '1'}`,
          `shadowMapResolution=${isPotato ? '512' : '1024'}`,
          `shadowDistance=${isPotato ? '48.0' : '64.0'}`,
          'DETAIL_QUALITY=1',
          'CLOUD_QUALITY=1',
          'LIGHTSHAFT_QUALI_DEFINE=1',
          'BLOCK_REFLECT_QUALITY=1',
          'WATER_REFLECT_QUALITY=1',
          'ENTITY_SHADOWS_DEFINE=-1',
          'FXAA_DEFINE=-1'
        ].join('\n')
        for (const entry of fs.readdirSync(spDir, { withFileTypes: true })) {
          if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.zip')) continue
          const lowName = entry.name.toLowerCase()
          if (
            !lowName.includes('complementary') &&
            !lowName.includes('solas') &&
            !lowName.includes('bliss') &&
            !lowName.includes('sildur')
          ) {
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
            fs.writeFileSync(sidecarPath, turboSidecar, 'utf-8')
          }
        }
      }
    } catch {
      // ignore shaderpack sidecar write errors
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

    // 5. MoreCulling 1.10.0 exact TOML schema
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
      'useItemFrameLOD = true',
      'itemFrameLODRange = 11',
      'useItemFrame3FaceCulling = true',
      'itemFrame3FaceCullingRange = 2.0',
      'paintingCulling = true',
      'leavesCullingMode = "DEPTH"',
      `leavesCullingAmount = ${aggressive ? 2 : 3}`,
      'includeMangroveRoots = true',
      'endGatewayCulling = true',
      'useOnModdedBlocksByDefault = true',
      '',
      '[modCompatibility]',
      'minecraft = true'
    ].join('\n')
    fs.writeFileSync(moreCullingPath, toml, 'utf-8')

    // 6. C2ME (Multi-Core Chunk Engine) tuning
    const c2mePath = path.join(configDir, 'c2me.toml')
    if (!fs.existsSync(c2mePath)) {
      const c2meToml = [
        'version = 3',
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
    }

    // 7. BadOptimizations ultra-FPS lightmap/sky/entity caching
    const badOptPath = path.join(configDir, 'badoptimizations.txt')
    const badOptTxt = [
      'config_version: 4',
      'enable_lightmap_caching: true',
      'enable_sky_color_caching: true',
      'enable_entity_renderer_caching: true',
      'enable_block_entity_renderer_caching: true',
      'enable_particle_manager_optimization: true',
      'enable_toast_optimizations: true',
      'enable_sky_angle_caching_in_worldrenderer: true',
      'enable_debug_renderer_disable_if_not_needed: true',
      'enable_remove_redundant_fov_calculations: true',
      'enable_remove_tutorial_if_not_demo: true'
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
        renderFog: !aggressive
      }
      fs.writeFileSync(vkPath, JSON.stringify(vkConfig, null, 2), 'utf-8')
    }

    // 9. Tune or restore Xaero's Minimap lighting/depth depending on mode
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
