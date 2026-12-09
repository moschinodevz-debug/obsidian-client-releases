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
 * Optimizes Minecraft's options.txt inside the version profile for silky-smooth framerate & responsive input,
 * enforcing FPS-critical rendering settings while never touching user keybinds, audio, or sensitivity!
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

  const presetEnforced: Record<string, string> =
    profile.fpsPreset === 'low-end-max'
      ? {
          renderDistance: '6',
          simulationDistance: '5',
          entityDistanceScaling: '0.5',
          graphicsMode: '0',
          clouds: '"false"',
          particles: '2',
          biomeBlendRadius: '0',
          mipmapLevels: '0',
          ao: 'false',
          weatherRadius: '3',
          cloudRange: '2',
          menuBackgroundBlurriness: '0',
          inactivityFpsLimit: '"minimized"'
        }
      : profile.fpsPreset === 'competitive-pvp'
        ? {
            renderDistance: '8',
            simulationDistance: '6',
            entityDistanceScaling: '0.75',
            graphicsMode: '0',
            clouds: '"false"',
            particles: '1',
            biomeBlendRadius: '1',
            mipmapLevels: '2',
            ao: 'true',
            fovEffectScale: '0.5',
            screenEffectScale: '0.5',
            menuBackgroundBlurriness: '0'
          }
        : profile.fpsPreset === 'balanced-shaders'
          ? {
              renderDistance: '12',
              simulationDistance: '8',
              entityDistanceScaling: '1.0'
            }
          : isPotatoPc
            ? {
                // ultra-smooth auto-tuned down cleanly on potato hardware
                renderDistance: '8',
                simulationDistance: '6',
                entityDistanceScaling: '0.65',
                graphicsMode: '0',
                clouds: '"false"',
                particles: '1',
                biomeBlendRadius: '0',
                mipmapLevels: '1',
                ao: 'false',
                menuBackgroundBlurriness: '0'
              }
            : {
                // ultra-smooth default on mid/high PCs
                renderDistance: '10',
                simulationDistance: '8',
                entityDistanceScaling: '0.85',
                graphicsMode: '0',
                clouds: '"false"',
                particles: '1',
                biomeBlendRadius: '1',
                mipmapLevels: '2',
                menuBackgroundBlurriness: '0'
              }

  // Apply FPS preset keys directly so existing default Fancy/VSync options don't choke weak GPUs
  for (const [k, v] of Object.entries(presetEnforced)) {
    map.set(k, v)
  }

  // Always enforce zero-downside universal smoothness, anti-VSync, and low-latency input
  map.set('enableVsync', 'false')
  map.set('maxFps', '260')
  map.set('rawMouseInput', 'true')
  map.set('prioritizeChunkUpdates', '2')
  map.set('entityShadows', 'false')
  map.set('glDebugVerbosity', '0')
  map.set('snooperEnabled', 'false')
  map.set('tutorialStep', 'none')
  map.set('darkMojangStudiosBackground', 'true')
  map.set('fullscreen', profile.fullscreen ? 'true' : 'false')
  map.set('overrideWidth', String(profile.resolutionWidth))
  map.set('overrideHeight', String(profile.resolutionHeight))

  for (const [k, v] of Object.entries(extraOverrides)) {
    map.set(k, v)
  }

  const output = Array.from(map.entries())
    .map(([k, v]) => `${k}:${v}`)
    .join('\n')
  fs.writeFileSync(optionsPath, output, 'utf-8')
}

/**
 * Writes aggressive, crash-safe configuration files for Sodium, Sodium Extra, EntityCulling,
 * ImmediatelyFast, MoreCulling, and Xaero's Minimap so FPS mods run at maximum efficiency.
 */
export function writeFpsModConfigs(profileDir: string, profile: ClientProfile): void {
  const configDir = path.join(profileDir, 'config')
  fs.mkdirSync(configDir, { recursive: true })

  const aggressive = profile.fpsPreset === 'low-end-max' || detectPotatoPc()
  const shadersMode = profile.fpsPreset === 'balanced-shaders'

  try {
    // 1. Sodium core options (compatible with Sodium 0.6–0.9)
    const sodiumOptions = {
      quality: {
        weather_quality: 'FAST',
        leaves_quality: 'FAST',
        enable_vignette: false,
        enable_clouds: shadersMode
      },
      advanced: {
        enable_memory_tracing: false,
        use_advanced_staging_buffers: true,
        cpu_render_ahead_limit: aggressive ? 3 : 2
      },
      performance: {
        chunk_builder_threads: 0,
        always_defer_chunk_updates_v2: true,
        animate_only_visible_textures: true,
        use_entity_culling: true,
        use_fog_occlusion: true,
        use_block_face_culling: true,
        use_no_error_g_l_context: true
      }
    }
    fs.writeFileSync(path.join(configDir, 'sodium-options.json'), JSON.stringify(sodiumOptions, null, 2), 'utf-8')

    // 2. Sodium Extra options
    const sodiumExtraOptions = {
      animation_settings: {
        animation: !aggressive,
        water: !aggressive,
        lava: !aggressive,
        fire: !aggressive,
        portal: !aggressive,
        block_animations: !aggressive,
        sculk_sensor: !aggressive
      },
      particle_settings: {
        particles: true,
        rain_splash: false,
        explosion: true,
        water: !aggressive,
        smoke: !aggressive,
        potion: true,
        portal: !aggressive,
        redstone: !aggressive,
        drip: false,
        firewall: !aggressive,
        bubble: false,
        environment: !aggressive,
        villager: !aggressive,
        composter: false,
        campfire: !aggressive,
        other: true
      },
      detail_settings: {
        sky_colors: !aggressive,
        sun_moon: true,
        rain_snow: !aggressive,
        biome_colors: !aggressive,
        sky: true
      },
      render_settings: {
        fog_distance: 0,
        multi_dimension_fog_control: false,
        use_fast_fog: true,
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
        reduce_resolution_on_mac: true,
        use_adaptive_sync: false,
        cloud_height: 192,
        toasts: true,
        advancement_toast: true,
        recipe_toast: !aggressive,
        system_toast: true,
        tutorial_toast: false,
        instant_sneak: false,
        prevent_shaders: profile.fpsPreset === 'low-end-max'
      }
    }
    fs.writeFileSync(
      path.join(configDir, 'sodium-extra-options.json'),
      JSON.stringify(sodiumExtraOptions, null, 2),
      'utf-8'
    )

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
    if (aggressive || !fs.existsSync(moreCullingPath)) {
      const toml = [
        'enableSodiumMenu = true',
        'cloudCulling = true',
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
    }

    // 6. Tune Xaero's Minimap on potato hardware so detailed terrain doesn't drop frames
    const xaeroPath = path.join(configDir, 'xaerominimap.txt')
    if (aggressive && fs.existsSync(xaeroPath)) {
      let xaero = fs.readFileSync(xaeroPath, 'utf-8')
      const overrides: Record<string, string> = {
        lighting: 'false',
        antiAliasing: 'false',
        terrainDepth: 'false',
        terrainSlopes: '1',
        caveMaps: '0'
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
