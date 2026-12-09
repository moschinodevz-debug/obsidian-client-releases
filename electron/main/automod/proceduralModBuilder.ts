import fs from 'fs'
import path from 'path'
import type { AutoModRecipe } from '../../../src/types/client'
import { packageFabricModJar } from './bytecodePackager'

class ProceduralModBuilder {
  /**
   * Deterministically builds a standalone Fabric .jar mod from a visual AutoModRecipe
   * (Auto-HUD, Auto-Macro, Auto-Visuals, Auto-Mechanics, Auto-Tweaks, or Auto-Pack).
   * Zero AI, zero manual coding — instant valid .jar injection into profile/mods/.
   */
  public buildRecipeJar(recipe: AutoModRecipe, profileDir: string): AutoModRecipe {
    const safeModId = recipe.modId
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/^_+/, '')
      .slice(0, 40) || `obsidian_mod_${Date.now()}`

    const safeMc = recipe.mcVersion.replace(/[^a-zA-Z0-9._-]/g, '_')
    const modsDir = path.join(profileDir, 'mods')
    fs.mkdirSync(modsDir, { recursive: true })

    const jarName = `obsidian-auto-${safeModId}-${safeMc}.jar`
    const outputPath = path.join(modsDir, jarName)

    const classSimpleName =
      safeModId
        .split('_')
        .filter(Boolean)
        .map((part) => part[0].toUpperCase() + part.slice(1))
        .join('') + 'Mod'

    const runtimePayload: Record<string, unknown> = {
      kind: recipe.kind,
      enabled: recipe.enabled,
      hudConfig: recipe.hudConfig ?? null,
      macroConfig: recipe.macroConfig ?? null,
      visualConfig: recipe.visualConfig ?? null,
      packConfig: recipe.packConfig ?? null
    }

    const packaged = packageFabricModJar({
      modId: safeModId,
      displayName: recipe.name,
      version: recipe.version || '1.0.0',
      description: recipe.description || `Mod procedurale generata da Obsidian Auto-Mod Studio (${recipe.kind}).`,
      mcVersion: recipe.mcVersion,
      accentColor: recipe.accentColor || '#06B6D4',
      classSimpleName,
      runtimePayload,
      outputPath
    })

    // Also mirror config JSON into profile/config/obsidian/automods/<modId>.json for live hot-reload
    const cfgDir = path.join(profileDir, 'config', 'obsidian', 'automods')
    fs.mkdirSync(cfgDir, { recursive: true })
    fs.writeFileSync(
      path.join(cfgDir, `${safeModId}.json`),
      JSON.stringify({ ...recipe, modId: safeModId, jarPath: packaged.jarPath }, null, 2),
      'utf-8'
    )

    return {
      ...recipe,
      modId: safeModId,
      jarPath: packaged.jarPath,
      jarSizeBytes: packaged.sizeBytes,
      builtAt: Date.now()
    }
  }
}

export const proceduralModBuilder = new ProceduralModBuilder()
