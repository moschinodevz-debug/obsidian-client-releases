import path from 'path'
import fs from 'fs'
import type { AutoModRecipe } from '../../../src/types/client'
import { fpsBoostDownloader } from '../launcher/fpsBoostDownloader'
import { validateModsFolder } from '../launcher/modValidator'
import { proceduralModBuilder } from './proceduralModBuilder'

export type AutoPackPresetId = 'bedwars-pvp' | 'smp-redstone' | 'ultra-low-end'

interface PresetDefinition {
  id: AutoPackPresetId
  modId: string
  name: string
  accentColor: string
  description: string
  slugs: string[]
  optionsOverrides: Record<string, string>
}

const PRESETS: Record<AutoPackPresetId, PresetDefinition> = {
  'bedwars-pvp': {
    id: 'bedwars-pvp',
    modId: 'obsidian_pack_bedwars_pvp',
    name: 'Auto-Pack BedWars / PvP Estremo',
    accentColor: '#F43F5E',
    description: 'Stack PvP competitivo a latenza zero con Sodium, ImmediatelyFast, EntityCulling, No Hurt Cam e opzioni grafiche esports.',
    slugs: ['fabric-api', 'sodium', 'lithium', 'ferrite-core', 'entityculling', 'immediatelyfast', 'dynamic-fps'],
    optionsOverrides: {
      renderDistance: '10',
      simulationDistance: '8',
      maxFps: '260',
      enableVsync: 'false',
      entityShadows: 'false',
      clouds: 'false',
      particles: '1',
      rawMouseInput: 'true',
      fovEffectScale: '0.4',
      screenEffectScale: '0.4'
    }
  },
  'smp-redstone': {
    id: 'smp-redstone',
    modId: 'obsidian_pack_smp_redstone',
    name: 'Auto-Pack SMP & Redstone Technical',
    accentColor: '#7C3AED',
    description: 'Modpack tecnico per Survival & Redstone con Sodium, Lithium, Iris Shaders, Continuity, ModMenu e Cloth Config.',
    slugs: ['fabric-api', 'sodium', 'lithium', 'ferrite-core', 'entityculling', 'immediatelyfast', 'iris', 'continuity', 'modmenu', 'cloth-config'],
    optionsOverrides: {
      renderDistance: '14',
      simulationDistance: '10',
      maxFps: '260',
      enableVsync: 'false',
      rawMouseInput: 'true'
    }
  },
  'ultra-low-end': {
    id: 'ultra-low-end',
    modId: 'obsidian_pack_ultra_lowend',
    name: 'Auto-Pack Ultra Low-End PC (+500 FPS)',
    accentColor: '#10B981',
    description: 'Configurazione estrema per PC portatili o datati: taglio RAM -45%, culling aggressivo entità e zero particelle pesanti.',
    slugs: ['fabric-api', 'sodium', 'lithium', 'ferrite-core', 'entityculling', 'immediatelyfast', 'dynamic-fps'],
    optionsOverrides: {
      renderDistance: '6',
      simulationDistance: '5',
      maxFps: '260',
      enableVsync: 'false',
      entityShadows: 'false',
      clouds: 'false',
      graphicsMode: '0',
      particles: '2',
      biomeBlendRadius: '0',
      mipmapLevels: '0',
      rawMouseInput: 'true'
    }
  }
}

class AutoModFactory {
  public async buildAutoPack(
    presetId: AutoPackPresetId,
    mcVersion: string,
    profileDir: string
  ): Promise<{ installedCount: number; recipe: AutoModRecipe }> {
    const preset = PRESETS[presetId]
    if (!preset) {
      throw new Error(`Preset Auto-Pack sconosciuto: ${presetId}`)
    }

    // 1. Download all compatible Modrinth binaries + dependencies for target mcVersion (e.g. 26.3)
    const { installed } = await fpsBoostDownloader.syncManagedMods({
      profileDir,
      mcVersion,
      rootSlugs: [...preset.slugs, 'customskinloader'],
      cleanupStale: false
    })
    const installedCount = installed.length

    // 2. Apply optimal options.txt directly into the isolated profile
    const optionsPath = path.join(profileDir, 'options.txt')
    const map = new Map<string, string>()
    if (fs.existsSync(optionsPath)) {
      for (const line of fs.readFileSync(optionsPath, 'utf-8').split(/\r?\n/)) {
        const idx = line.indexOf(':')
        if (idx > 0) map.set(line.slice(0, idx), line.slice(idx + 1))
      }
    }
    for (const [k, v] of Object.entries(preset.optionsOverrides)) {
      map.set(k, v)
    }
    fs.writeFileSync(
      optionsPath,
      Array.from(map.entries())
        .map(([k, v]) => `${k}:${v}`)
        .join('\n'),
      'utf-8'
    )

    // 3. Compile custom glue .jar mod (`auto-tweaks-profile`)
    const recipeDraft: AutoModRecipe = {
      id: `pack-${preset.id}-${mcVersion}`,
      modId: preset.modId,
      name: preset.name,
      version: '1.0.0',
      mcVersion,
      kind: 'pack',
      description: preset.description,
      enabled: true,
      accentColor: preset.accentColor,
      packConfig: {
        presetId: preset.id,
        includedSlugs: preset.slugs,
        optionsOverrides: preset.optionsOverrides
      }
    }

    const builtRecipe = proceduralModBuilder.buildRecipeJar(recipeDraft, profileDir)
    validateModsFolder(path.join(profileDir, 'mods'))
    return { installedCount, recipe: builtRecipe }
  }
}

export const autoModFactory = new AutoModFactory()
