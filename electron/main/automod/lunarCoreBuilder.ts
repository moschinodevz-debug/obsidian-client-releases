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

    // Hash of the launcher-side mod state. In-game overrides are only valid while
    // this hash matches: changing a mod in the launcher Mods page invalidates
    // them so the launcher UI stays authoritative.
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

    // Keep the in-game Obsidian Options choices written by the mod.
    let ingameOverrides: Record<string, unknown> | undefined
    if (!dropIngameOverrides && fs.existsSync(configPath)) {
      try {
        const existing = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
          launcherHash?: string
          ingameOverrides?: Record<string, unknown>
        }
        if (
          existing.launcherHash === launcherHash &&
          existing.ingameOverrides &&
          typeof existing.ingameOverrides === 'object'
        ) {
          ingameOverrides = existing.ingameOverrides
        }
      } catch {
        // corrupt file: it will be replaced below
      }
    }

    const serialized = {
      schemaVersion: 2,
      client: 'Obsidian Client',
      mcVersion,
      bridgeWebSocket: 'ws://127.0.0.1:25585',
      updatedAt: Date.now(),
      launcherHash,
      enabledCount: mods.filter((m) => m.enabled).length,
      potatoMode,
      lowEndGpu,
      ...(ingameOverrides && Object.keys(ingameOverrides).length > 0 ? { ingameOverrides } : {}),
      mods: mods.reduce<Record<string, unknown>>((acc, m) => {
        acc[m.id] = {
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
        return acc
      }, {})
    }

    fs.writeFileSync(configPath, JSON.stringify(serialized, null, 2), 'utf-8')

    // Write clean Lunar-styled default config for Xaero's Minimap if enabled and not yet customized
    const minimapMod = mods.find((m) => m.id === 'minimap-xaero')
    const xaeroCfgPath = path.join(profileDir, 'config', 'xaerominimap.txt')
    if (minimapMod?.enabled && !fs.existsSync(xaeroCfgPath)) {
      const xaeroLines = [
        '# Obsidian Client - Lunar Style Xaero Minimap Defaults',
        'minimap:true',
        'minimapSize:0',
        'chunkGrid:-1',
        'slimeChunks:false',
        'showCoordinates:true',
        'showBiome:true',
        'lockNorth:false',
        'lighting:true',
        'terrainSlopes:2',
        'terrainDepth:true',
        'blockColours:0',
        'caveMaps:2',
        'displayRadar:true',
        'entityRadar:true',
        'waypoints:true',
        'compassOverEverything:true',
        'minimapShape:0',
        'zoom:2',
        'interface:xaero_minimap:true:10:10:true:false'
      ].join('\n')
      fs.writeFileSync(xaeroCfgPath, xaeroLines, 'utf-8')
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
