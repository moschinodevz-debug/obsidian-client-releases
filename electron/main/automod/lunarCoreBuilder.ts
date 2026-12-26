import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import type { ModConfig } from '../../../src/types/client'
import { packageFabricModJar } from './bytecodePackager'

class LunarCoreBuilder {
  /**
   * Writes the synchronized lunar-client-config.json into the profile's config/obsidian/ directory.
   */
  public writeConfigOnly(
    profileDir: string,
    mcVersion: string,
    mods: ModConfig[],
    dropIngameOverrides = false,
    potatoMode = false,
    lowEndGpu = false
  ): string {
    const configDir = path.join(profileDir, 'config', 'obsidian')
    fs.mkdirSync(configDir, { recursive: true })

    const configPath = path.join(configDir, 'lunar-client-config.json')
    const sharedOverridesPath = path.resolve(profileDir, '..', '..', 'shared', 'ingame-overrides.json')

    const launcherHash = crypto
      .createHash('sha1')
      .update(
        JSON.stringify(
          mods
            .map((m) => ({ id: m.id, enabled: m.enabled, settings: m.settings ?? null }))
            .sort((a, b) => a.id.localeCompare(b.id))
        )
      )
      .digest('hex')
      .slice(0, 16)

    const applyOverridesToModEntry = (
      base: Record<string, unknown>,
      ov: Record<string, unknown>
    ): Record<string, unknown> => {
      const merged: Record<string, unknown> = { ...base }
      for (const k of ['enabled', 'chroma', 'backgroundOpacity', 'borderEnabled', 'textShadow', 'color', 'isHud'] as const) {
        if (ov[k] !== undefined && ov[k] !== null) merged[k] = ov[k]
      }
      if (ov.hud && typeof ov.hud === 'object') {
        const baseHud = base.hud && typeof base.hud === 'object' ? (base.hud as Record<string, unknown>) : {}
        merged.hud = { ...baseHud, ...(ov.hud as Record<string, unknown>) }
      }
      if (ov.settings && typeof ov.settings === 'object') {
        const baseSet = base.settings && typeof base.settings === 'object' ? (base.settings as Record<string, unknown>) : {}
        merged.settings = { ...baseSet, ...(ov.settings as Record<string, unknown>) }
      }
      return merged
    }

    // Load & merge in-game Obsidian Options/HUD overrides across both shared and local files.
    // Do NOT wipe overrides when launcherHash differs — only drop them when the user explicitly
    // saves from the Launcher Mods page (dropIngameOverrides = true).
    let ingameOverrides: Record<string, Record<string, unknown>> = {}
    if (dropIngameOverrides) {
      if (fs.existsSync(sharedOverridesPath)) {
        try {
          fs.unlinkSync(sharedOverridesPath)
        } catch {
          // ignore
        }
      }
    } else {
      let localOv: Record<string, Record<string, unknown>> = {}
      let localTs = 0
      if (fs.existsSync(configPath)) {
        try {
          const existing = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
            updatedAt?: number
            ingameOverrides?: Record<string, Record<string, unknown>>
          }
          localTs = typeof existing.updatedAt === 'number' ? existing.updatedAt : 0
          if (existing.ingameOverrides && typeof existing.ingameOverrides === 'object') {
            localOv = existing.ingameOverrides
          }
        } catch {
          // corrupt file: it will be replaced below
        }
      }
      let sharedOv: Record<string, Record<string, unknown>> = {}
      let sharedTs = 0
      if (fs.existsSync(sharedOverridesPath)) {
        try {
          const existing = JSON.parse(fs.readFileSync(sharedOverridesPath, 'utf-8')) as {
            updatedAt?: number
            overrides?: Record<string, Record<string, unknown>>
          }
          sharedTs = typeof existing.updatedAt === 'number' ? existing.updatedAt : 0
          if (existing.overrides && typeof existing.overrides === 'object') {
            sharedOv = existing.overrides
          }
        } catch {
          // ignore
        }
      }
      const primary = sharedTs >= localTs ? localOv : sharedOv
      const winner = sharedTs >= localTs ? sharedOv : localOv
      const allKeys = new Set([...Object.keys(primary), ...Object.keys(winner)])
      for (const id of allKeys) {
        const pEntry = primary[id] && typeof primary[id] === 'object' ? primary[id] : {}
        const wEntry = winner[id] && typeof winner[id] === 'object' ? winner[id] : {}
        ingameOverrides[id] = applyOverridesToModEntry(pEntry, wEntry)
      }
    }

    const modsMap = mods.reduce<Record<string, Record<string, unknown>>>((acc, m) => {
      const base: Record<string, unknown> = {
        name: m.name,
        category: m.category,
        enabled: m.enabled,
        isHud: m.isHud,
        hud: m.hud ?? null,
        color: m.color,
        backgroundColor: m.backgroundColor,
        backgroundOpacity: m.backgroundOpacity,
        borderEnabled: m.borderEnabled,
        textShadow: m.textShadow,
        chroma: m.chroma,
        keybind: m.keybind,
        settings: m.settings
      }
      acc[m.id] = ingameOverrides[m.id] ? applyOverridesToModEntry(base, ingameOverrides[m.id]) : base
      return acc
    }, {})

    const serialized = {
      schemaVersion: 2,
      client: 'Obsidian Client',
      mcVersion,
      bridgeWebSocket: 'ws://127.0.0.1:25585',
      updatedAt: Date.now(),
      launcherHash,
      enabledCount: Object.values(modsMap).filter((m) => Boolean(m.enabled)).length,
      potatoMode,
      lowEndGpu,
      ...(Object.keys(ingameOverrides).length > 0 ? { ingameOverrides } : {}),
      mods: modsMap
    }

    fs.writeFileSync(configPath, JSON.stringify(serialized, null, 2), 'utf-8')

    // Sync LambDynamicLights 4.x TOML config (OptiFine-style held torch/lantern lighting)
    const dynLightsMod = modsMap['dynamic-lights']
    if (dynLightsMod) {
      const dynEnabled = Boolean(dynLightsMod.enabled)
      const dynSettings = (dynLightsMod.settings as Record<string, unknown> | undefined) ?? {}
      const rawMode = typeof dynSettings.mode === 'string' ? dynSettings.mode : 'fancy'
      const allowedModes = new Set(['off', 'fastest', 'fast', 'fancy'])
      const effectiveMode = !dynEnabled
        ? 'off'
        : lowEndGpu && rawMode === 'fancy'
          ? 'fast'
          : allowedModes.has(rawMode)
            ? rawMode
            : 'fancy'
      const waterSensitive = dynSettings.waterSensitive === true ? 'true' : 'false'
      const blockEntities = dynSettings.blockEntities === false ? 'false' : 'true'
      const entities = dynSettings.entities === false ? 'false' : 'true'
      const ldlTomlPath = path.join(profileDir, 'config', 'lambdynlights.toml')
      const ldlLines = [
        '# Obsidian Client - LambDynamicLights 4.x Managed Configuration',
        `mode = "${effectiveMode}"`,
        '',
        '[light_sources]',
        `water_sensitive_check = ${waterSensitive}`,
        `block_entities = ${blockEntities}`,
        `entities = ${entities}`,
        'self = true',
        'tnt = "fancy"',
        'creeper = "simple"',
        ''
      ].join('\n')
      try {
        fs.writeFileSync(ldlTomlPath, ldlLines, 'utf-8')
      } catch {
        // ignore locked config
      }
    }

    // Write clean Lunar-styled default config for Xaero's Minimap and sync shape/lockNorth
    const minimapEffective = modsMap['minimap-xaero']
    const minimapEffectiveEnabled = Boolean(minimapEffective?.enabled)
    const minimapSettings = (minimapEffective?.settings as Record<string, unknown> | undefined) ?? {}
    const minimapShapeVal = minimapSettings.shape === 'circle' ? '1' : '0'
    const minimapLockNorthVal = minimapSettings.lockNorth === true ? 'true' : 'false'
    const minimapWaypointsVal = minimapSettings.waypoints === false ? 'false' : 'true'
    const xaeroCfgPath = path.join(profileDir, 'config', 'xaerominimap.txt')
    fs.mkdirSync(path.dirname(xaeroCfgPath), { recursive: true })
    if (minimapEffectiveEnabled && !fs.existsSync(xaeroCfgPath)) {
      const xaeroLines = [
        '# Obsidian Client - Lunar Style Xaero Minimap Defaults',
        'minimap:true',
        'minimapSize:0',
        'chunkGrid:-1',
        'slimeChunks:false',
        'showCoordinates:true',
        'showBiome:true',
        `lockNorth:${minimapLockNorthVal}`,
        'lighting:true',
        'terrainSlopes:2',
        'terrainDepth:true',
        'blockColours:0',
        'caveMaps:2',
        'displayRadar:true',
        'entityRadar:true',
        `waypoints:${minimapWaypointsVal}`,
        'compassOverEverything:true',
        `minimapShape:${minimapShapeVal}`,
        'zoom:2',
        'interface:xaero_minimap:true:10:10:true:false'
      ].join('\n')
      fs.writeFileSync(xaeroCfgPath, xaeroLines, 'utf-8')
    } else if (minimapEffectiveEnabled && dropIngameOverrides && fs.existsSync(xaeroCfgPath)) {
      try {
        let existingXaero = fs.readFileSync(xaeroCfgPath, 'utf-8')
        const updates: Record<string, string> = {
          minimapShape: minimapShapeVal,
          lockNorth: minimapLockNorthVal,
          waypoints: minimapWaypointsVal
        }
        for (const [k, v] of Object.entries(updates)) {
          const re = new RegExp(`^${k}:.*$`, 'm')
          if (re.test(existingXaero)) {
            existingXaero = existingXaero.replace(re, `${k}:${v}`)
          } else {
            existingXaero += `\n${k}:${v}`
          }
        }
        fs.writeFileSync(xaeroCfgPath, existingXaero, 'utf-8')
      } catch {
        // ignore locked config
      }
    }

    return configPath
  }

  /**
   * Auto-builds and injects the Obsidian Lunar Master Mod (.jar) containing the active
   * 55+ Lunar Client suite configuration and Fabric ClientModInitializer entrypoint.
   */
  public buildAndInject(
    profileDir: string,
    mcVersion: string,
    mods: ModConfig[],
    potatoMode = false,
    lowEndGpu = false
  ): { jarPath: string; configPath: string; enabledCount: number; sizeBytes: number } {
    const configPath = this.writeConfigOnly(profileDir, mcVersion, mods, false, potatoMode, lowEndGpu)
    const enabledMods = mods.filter((m) => m.enabled)

    const modsDir = path.join(profileDir, 'mods')
    fs.mkdirSync(modsDir, { recursive: true })

    // Clean stale Lunar Core jar for older versions inside this profile
    for (const file of fs.readdirSync(modsDir)) {
      if (file.startsWith('obsidian-lunar-core-') && file.endsWith('.jar')) {
        try {
          fs.unlinkSync(path.join(modsDir, file))
        } catch {
          // ignore locked file
        }
      }
    }

    const safeMc = mcVersion.replace(/[^a-zA-Z0-9._-]/g, '_')
    const jarPath = path.join(modsDir, `obsidian-lunar-core-${safeMc}.jar`)

    const result = packageFabricModJar({
      modId: 'obsidian_lunar_core',
      displayName: 'Obsidian Lunar Core Suite',
      version: `2.6.3+${safeMc}`,
      description: `Suite integrata di ${mods.length} mod stile Lunar Client (${enabledMods.length} attive) con Live Bridge WebSocket.`,
      mcVersion,
      accentColor: '#7C3AED',
      classSimpleName: 'ObsidianLunarCoreClient',
      outputPath: jarPath,
      runtimePayload: {
        suite: 'lunar-parity-56',
        configPath: 'config/obsidian/lunar-client-config.json',
        enabledModIds: enabledMods.map((m) => m.id),
        hudWidgets: enabledMods.filter((m) => m.isHud).map((m) => ({ id: m.id, hud: m.hud, color: m.color, chroma: m.chroma }))
      }
    })

    return {
      jarPath: result.jarPath,
      configPath,
      enabledCount: enabledMods.length,
      sizeBytes: result.sizeBytes
    }
  }
}

export const lunarCoreBuilder = new LunarCoreBuilder()
