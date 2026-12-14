import fs from 'fs'
import path from 'path'
import AdmZip from 'adm-zip'
import type { ModConfig } from '../../../src/types/client'
import { createProceduralPng } from '../auth/skinCapeServer'

const PACK_FILENAME = 'Obsidian-Epic-AutoTextures.zip'
const PACK_ENTRY_NAME = `file/${PACK_FILENAME}`

interface ArmorPalette {
  base: [number, number, number]
  shade: [number, number, number]
  trim: [number, number, number]
  glow: [number, number, number]
}

const ARMOR_PALETTES: Record<string, ArmorPalette> = {
  netherite: {
    base: [52, 42, 62],
    shade: [26, 19, 36],
    trim: [147, 51, 234],
    glow: [216, 180, 254]
  },
  diamond: {
    base: [38, 198, 218],
    shade: [14, 116, 144],
    trim: [165, 243, 252],
    glow: [224, 242, 254]
  },
  gold: {
    base: [245, 194, 48],
    shade: [161, 98, 7],
    trim: [254, 240, 138],
    glow: [255, 251, 235]
  },
  iron: {
    base: [203, 213, 225],
    shade: [100, 116, 139],
    trim: [241, 245, 249],
    glow: [192, 132, 252]
  },
  copper: {
    base: [217, 119, 75],
    shade: [124, 58, 33],
    trim: [110, 231, 183],
    glow: [167, 243, 208]
  },
  chainmail: {
    base: [148, 163, 184],
    shade: [71, 85, 105],
    trim: [203, 213, 225],
    glow: [168, 85, 247]
  },
  turtle_scute: {
    base: [34, 197, 94],
    shade: [21, 128, 61],
    trim: [134, 239, 172],
    glow: [187, 247, 208]
  }
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t))
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ]
}

function inRect(x: number, y: number, x0: number, y0: number, x1: number, y1: number): boolean {
  return x >= x0 && x <= x1 && y >= y0 && y <= y1
}

function buildHumanoidArmorPng(pal: ArmorPalette, material: string): Buffer {
  // 128x64 HD 2x UV layout matching vanilla 64x32 humanoid armor sheet
  return createProceduralPng(128, 64, (x, y) => {
    const isChain = material === 'chainmail'
    // 1. Helmet base cube: (0,0)-(63,31), excluding front eyes/face opening (18,18)-(29,29) and bottom neck
    const inHeadBox =
      (inRect(x, y, 16, 0, 47, 15) || inRect(x, y, 0, 16, 63, 31)) &&
      !inRect(x, y, 18, 20, 29, 29) &&
      !inRect(x, y, 32, 0, 47, 15)
    // 2. Helmet crown/crest overlay: (64,0)-(127,31)
    const inHeadOverlay =
      inRect(x, y, 80, 16, 95, 20) ||
      inRect(x, y, 64, 16, 79, 22) ||
      inRect(x, y, 96, 16, 111, 22)
    // 3. Chestplate torso: (32,32)-(79,63) excluding bottom underside & neck hole
    const inTorso =
      inRect(x, y, 40, 32, 71, 39) ||
      inRect(x, y, 32, 40, 79, 63)
    // 4. Arms / Pauldrons: (80,32)-(111,63) upper shoulder plating + gauntlets
    const inArms =
      inRect(x, y, 88, 32, 103, 39) ||
      inRect(x, y, 80, 40, 111, 51) ||
      inRect(x, y, 80, 56, 111, 63)
    // 5. Boots: (0,32)-(31,63) lower boot cuff + sole
    const inBoots =
      inRect(x, y, 0, 48, 31, 63) ||
      inRect(x, y, 8, 32, 15, 39) ||
      inRect(x, y, 16, 32, 23, 39)

    if (!inHeadBox && !inHeadOverlay && !inTorso && !inArms && !inBoots) {
      return [0, 0, 0, 0]
    }

    // Chainmail perforated weave holes
    if (isChain && (x + y) % 3 === 0 && x % 2 === 0) {
      return [0, 0, 0, 0]
    }

    // Glowing trim seams & energy cores
    const isHelmGlow =
      (inHeadOverlay && y >= 17 && y <= 18 && (x <= 72 || (x >= 83 && x <= 92) || x >= 103)) ||
      (inHeadBox && (y === 19 && x >= 18 && x <= 29))
    const isChestCore =
      (x >= 46 && x <= 49 && y >= 44 && y <= 49) ||
      (inTorso && (y === 41 || y === 61 || x === 40 || x === 55 || x === 72))
    const isShoulderTrim =
      inArms && (y === 41 || y === 50 || y === 57)
    const isBootTrim = inBoots && (y === 49 || y === 62)

    if (isHelmGlow || isChestCore) {
      const bright = mixRgb(pal.trim, pal.glow, 0.72)
      return [bright[0], bright[1], bright[2], 255]
    }
    if (isShoulderTrim || isBootTrim) {
      return [pal.trim[0], pal.trim[1], pal.trim[2], 255]
    }

    // Metallic bevel gradient & engraved armor plate lines
    const edge =
      x % 16 === 0 || x % 16 === 15 || y % 16 === 0 || y % 16 === 15
    if (edge) {
      const dark = mixRgb(pal.shade, [10, 8, 18], 0.35)
      return [dark[0], dark[1], dark[2], 255]
    }

    const sheen = Math.sin(x * 0.28 + y * 0.22) * 0.5 + 0.5
    const plate = mixRgb(pal.shade, pal.base, 0.35 + sheen * 0.55)
    return [plate[0], plate[1], plate[2], 255]
  })
}

function buildLeggingsArmorPng(pal: ArmorPalette, material: string): Buffer {
  return createProceduralPng(128, 64, (x, y) => {
    const isChain = material === 'chainmail'
    // Waistband / pelvis (32,32)-(79,51) & legs (0,32)-(31,61)
    const inWaist = inRect(x, y, 40, 32, 71, 39) || inRect(x, y, 32, 40, 79, 51)
    const inLegs = inRect(x, y, 8, 32, 23, 39) || inRect(x, y, 0, 40, 31, 58)
    if (!inWaist && !inLegs) return [0, 0, 0, 0]
    if (isChain && (x + y) % 3 === 0 && x % 2 === 0) return [0, 0, 0, 0]

    const isBeltGlow = inWaist && (y === 47 || y === 48) && (x >= 44 && x <= 51)
    const isKneeGlow = inLegs && y >= 48 && y <= 50 && ((x >= 10 && x <= 13) || (x >= 26 && x <= 29))
    if (isBeltGlow || isKneeGlow) {
      const bright = mixRgb(pal.trim, pal.glow, 0.78)
      return [bright[0], bright[1], bright[2], 255]
    }
    if (y === 41 || y === 57) {
      return [pal.trim[0], pal.trim[1], pal.trim[2], 255]
    }

    const edge = x % 16 === 0 || x % 16 === 15 || y % 16 === 0 || y % 16 === 15
    if (edge) {
      return [pal.shade[0], pal.shade[1], pal.shade[2], 255]
    }
    const sheen = Math.cos(x * 0.24 - y * 0.2) * 0.5 + 0.5
    const plate = mixRgb(pal.shade, pal.base, 0.3 + sheen * 0.6)
    return [plate[0], plate[1], plate[2], 255]
  })
}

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
    const armorOn = modMap.get('epic-3d-armor') !== false
    const glintOn = modMap.get('enhanced-enchant-glint') !== false

    const resourcePacksDir = path.join(profileDir, 'resourcepacks')
    const zipPath = path.join(resourcePacksDir, PACK_FILENAME)

    if (!armorOn && !glintOn) {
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
        description: 'Obsidian Client Auto-Textures (3D Armor & Ultra Glint)'
      }
    }
    zip.addFile('pack.mcmeta', Buffer.from(JSON.stringify(mcmeta, null, 2), 'utf-8'))

    if (armorOn) {
      for (const [mat, pal] of Object.entries(ARMOR_PALETTES)) {
        const humanPng = buildHumanoidArmorPng(pal, mat)
        zip.addFile(`assets/minecraft/textures/entity/equipment/humanoid/${mat}.png`, humanPng)
        if (mat !== 'turtle_scute') {
          const legPng = buildLeggingsArmorPng(pal, mat)
          zip.addFile(`assets/minecraft/textures/entity/equipment/humanoid_leggings/${mat}.png`, legPng)
        }
      }
    }

    if (glintOn) {
      zip.addFile('assets/minecraft/textures/misc/enchanted_glint_item.png', buildVibrantGlintPng(false))
      zip.addFile('assets/minecraft/textures/misc/enchanted_glint_armor.png', buildVibrantGlintPng(true))
    }

    zip.writeZip(zipPath)
    updateOptionsTxtResourcePacks(profileDir, true, glintOn)
  } catch {
    // Non-fatal: keep launch resilient even if resourcepacks folder is busy
  }
}
