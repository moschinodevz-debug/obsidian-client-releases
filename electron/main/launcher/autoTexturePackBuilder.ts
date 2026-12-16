import fs from 'fs'
import path from 'path'
import AdmZip from 'adm-zip'
import type { ModConfig } from '../../../src/types/client'
import { createProceduralPng } from '../auth/skinCapeServer'

const PACK_FILENAME = 'Obsidian-Epic-AutoTextures.zip'
const PACK_ENTRY_NAME = `file/${PACK_FILENAME}`

function buildVibrantGlintPng(armorSheet: boolean): Buffer {
  // 128x128 seamless dual-wave violet + cyan enchantment glint texture
  return createProceduralPng(128, 128, (x, y) => {
    const waveA = Math.pow(0.5 + 0.5 * Math.sin(((x + y) / 128) * Math.PI * 6), 3.0)
    const waveB = Math.pow(0.5 + 0.5 * Math.sin(((x - y * 1.5) / 128) * Math.PI * 4), 4.0)
    const energy = Math.min(1, waveA * 0.75 + waveB * 0.85)
    if (energy < 0.08) return [0, 0, 0, 0]

    const r = Math.round(135 + waveA * 70 + waveB * 50)
    const g = Math.round(45 + waveB * 185)
    const b = 255
    const boost = armorSheet ? 235 : 245
    const alpha = Math.max(0, Math.min(255, Math.round(energy * boost)))
    return [Math.min(255, r), Math.min(255, g), b, alpha]
  })
}

function updateOptionsTxtResourcePacks(profileDir: string, includePack: boolean, boostGlint: boolean): void {
  const optionsPath = path.join(profileDir, 'options.txt')
  let lines: string[] = []
  if (fs.existsSync(optionsPath)) {
    try {
      lines = fs.readFileSync(optionsPath, 'utf-8').split(/\r?\n/)
    } catch {
      lines = []
    }
  }

  let packs: string[] = ['vanilla', 'fabric']
  let foundPacksLine = false
  let foundGlintLine = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.startsWith('resourcePacks:')) {
      foundPacksLine = true
      try {
        const parsed = JSON.parse(line.slice('resourcePacks:'.length).trim())
        if (Array.isArray(parsed)) {
          packs = parsed.filter((x): x is string => typeof x === 'string')
        }
      } catch {
        packs = ['vanilla', 'fabric']
      }
      packs = packs.filter((p) => p !== PACK_ENTRY_NAME)
      if (includePack) {
        packs.push(PACK_ENTRY_NAME)
      }
      if (!packs.includes('vanilla')) packs.unshift('vanilla')
      lines[i] = `resourcePacks:${JSON.stringify(packs)}`
    } else if (boostGlint && line.startsWith('glintStrength:')) {
      foundGlintLine = true
      lines[i] = 'glintStrength:1.0'
    }
  }

  if (!foundPacksLine) {
    if (includePack && !packs.includes(PACK_ENTRY_NAME)) packs.push(PACK_ENTRY_NAME)
    lines.push(`resourcePacks:${JSON.stringify(packs)}`)
  }
  if (boostGlint && !foundGlintLine) {
    lines.push('glintStrength:1.0')
  }

  fs.mkdirSync(profileDir, { recursive: true })
  fs.writeFileSync(optionsPath, lines.filter((l) => l.length > 0).join('\n') + '\n', 'utf-8')
}

export function syncAutoTexturePack(profileDir: string, mods: ModConfig[]): void {
  try {
    const modMap = new Map(mods.map((m) => [m.id, m.enabled]))
    const glintOn = modMap.get('enhanced-enchant-glint') !== false

    const resourcePacksDir = path.join(profileDir, 'resourcepacks')
    const zipPath = path.join(resourcePacksDir, PACK_FILENAME)

    if (!glintOn) {
      if (fs.existsSync(zipPath)) {
        try {
          fs.unlinkSync(zipPath)
        } catch {
          // ignore locked file
        }
      }
      updateOptionsTxtResourcePacks(profileDir, false, false)
      return
    }

    fs.mkdirSync(resourcePacksDir, { recursive: true })
    const zip = new AdmZip()
    const mcmeta = {
      pack: {
        pack_format: 104,
        supported_formats: [15, 150],
        min_format: 15,
        max_format: 150,
        description: 'Obsidian Client Auto-Textures (Ultra Enchant Glint)'
      }
    }
    zip.addFile('pack.mcmeta', Buffer.from(JSON.stringify(mcmeta, null, 2), 'utf-8'))
    zip.addFile('assets/minecraft/textures/misc/enchanted_glint_item.png', buildVibrantGlintPng(false))
    zip.addFile('assets/minecraft/textures/misc/enchanted_glint_armor.png', buildVibrantGlintPng(true))

    zip.writeZip(zipPath)
    updateOptionsTxtResourcePacks(profileDir, true, true)
  } catch {
    // Non-fatal: keep launch resilient even if resourcepacks folder is busy
  }
}
