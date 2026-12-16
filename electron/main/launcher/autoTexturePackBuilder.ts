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
    base: [70, 60, 74],
    shade: [32, 26, 38],
    trim: [218, 146, 48],
    glow: [252, 206, 98]
  },
  diamond: {
    base: [72, 178, 198],
    shade: [26, 76, 98],
    trim: [142, 236, 246],
    glow: [212, 250, 255]
  },
  gold: {
    base: [232, 160, 48],
    shade: [138, 76, 20],
    trim: [184, 42, 54],
    glow: [252, 224, 124]
  },
  iron: {
    base: [178, 184, 196],
    shade: [94, 100, 114],
    trim: [234, 240, 248],
    glow: [248, 250, 255]
  },
  copper: {
    base: [204, 108, 66],
    shade: [112, 48, 28],
    trim: [72, 192, 164],
    glow: [158, 242, 222]
  },
  chainmail: {
    base: [152, 164, 178],
    shade: [64, 72, 84],
    trim: [112, 70, 44],
    glow: [214, 222, 234]
  },
  turtle_scute: {
    base: [64, 166, 94],
    shade: [28, 92, 50],
    trim: [142, 236, 174],
    glow: [198, 250, 214]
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
  // Crisp Model Foundry pixel-art 128x64 humanoid sheet (snapped to clean 2x2 pixel-art texels)
  return createProceduralPng(128, 64, (x, y) => {
    const px = x >> 1
    const py = y >> 1
    const isChain = material === 'chainmail'
    // 1. Helmet base cube: (0,0)-(31,15) in 64x32 space -> (0,0)-(63,31) in 128x64
    const inHeadBox =
      (inRect(px, py, 8, 0, 23, 7) || inRect(px, py, 0, 8, 31, 15)) &&
      !inRect(px, py, 9, 10, 14, 14) &&
      !inRect(px, py, 16, 0, 23, 7)
    // 2. Helmet crown/crest overlay: (32,0)-(63,15) in 64x32
    const inHeadOverlay =
      inRect(px, py, 40, 8, 47, 10) ||
      inRect(px, py, 32, 8, 39, 11) ||
      inRect(px, py, 48, 8, 55, 11)
    // 3. Chestplate torso: (16,16)-(39,31) in 64x32
    const inTorso =
      inRect(px, py, 20, 16, 35, 19) ||
      inRect(px, py, 16, 20, 39, 31)
    // 4. Arms / Pauldrons: (40,16)-(55,31) in 64x32
    const inArms =
      inRect(px, py, 44, 16, 51, 19) ||
      inRect(px, py, 40, 20, 55, 25) ||
      inRect(px, py, 40, 28, 55, 31)
    // 5. Boots: (0,16)-(15,31) in 64x32
    const inBoots =
      inRect(px, py, 0, 24, 15, 31) ||
      inRect(px, py, 4, 16, 7, 19) ||
      inRect(px, py, 8, 16, 11, 19)

    if (!inHeadBox && !inHeadOverlay && !inTorso && !inArms && !inBoots) {
      return [0, 0, 0, 0]
    }

    if (isChain && (px + py) % 2 === 1 && px % 2 === 1) {
      return [0, 0, 0, 0]
    }

    const isHelmAccent =
      (inHeadOverlay && py === 8 && (px <= 36 || (px >= 42 && px <= 45) || px >= 51)) ||
      (inHeadBox && py === 9 && px >= 9 && px <= 14)
    const isChestDetail =
      (px >= 22 && px <= 25 && py >= 22 && py <= 24) ||
      (material === 'iron' && inTorso && Math.abs(Math.abs(px - 23.5) - (py - 20) * 0.7) < 1.0)
    const isTrimBand =
      (inArms && (py === 21 || py === 25 || py === 29)) ||
      (inBoots && (py === 24 || py === 30))

    if (isHelmAccent || isChestDetail) {
      const bright = mixRgb(pal.trim, pal.glow, 0.55)
      return [bright[0], bright[1], bright[2], 255]
    }
    if (isTrimBand) {
      return [pal.trim[0], pal.trim[1], pal.trim[2], 255]
    }

    const topBevel = px % 8 === 0 || py % 8 === 0
    const botBevel = px % 8 === 7 || py % 8 === 7
    if (topBevel) {
      const hi = mixRgb(pal.base, pal.glow, 0.32)
      return [hi[0], hi[1], hi[2], 255]
    }
    if (botBevel) {
      return [pal.shade[0], pal.shade[1], pal.shade[2], 255]
    }
    const dither = ((px * 5 + py * 3) % 4) * 0.08
    const plate = mixRgb(pal.shade, pal.base, 0.65 + dither)
    return [plate[0], plate[1], plate[2], 255]
  })
}

function buildLeggingsArmorPng(pal: ArmorPalette, material: string): Buffer {
  return createProceduralPng(128, 64, (x, y) => {
    const px = x >> 1
    const py = y >> 1
    const isChain = material === 'chainmail'
    const inWaist = inRect(px, py, 20, 16, 35, 19) || inRect(px, py, 16, 20, 39, 25)
    const inLegs = inRect(px, py, 4, 16, 11, 19) || inRect(px, py, 0, 20, 15, 29)
    if (!inWaist && !inLegs) return [0, 0, 0, 0]
    if (isChain && (px + py) % 2 === 1 && px % 2 === 1) return [0, 0, 0, 0]

    const isBuckle = inWaist && (py === 23 || py === 24) && px >= 22 && px <= 25
    const isKnee = inLegs && py >= 24 && py <= 25 && ((px >= 5 && px <= 6) || (px >= 13 && px <= 14))
    if (isBuckle || isKnee) {
      const bright = mixRgb(pal.trim, pal.glow, 0.55)
      return [bright[0], bright[1], bright[2], 255]
    }
    if (py === 21 || py === 28) {
      return [pal.trim[0], pal.trim[1], pal.trim[2], 255]
    }

    const topBevel = px % 8 === 0 || py % 8 === 0
    const botBevel = px % 8 === 7 || py % 8 === 7
    if (topBevel) {
      const hi = mixRgb(pal.base, pal.glow, 0.28)
      return [hi[0], hi[1], hi[2], 255]
    }
    if (botBevel) {
      return [pal.shade[0], pal.shade[1], pal.shade[2], 255]
    }
    const dither = ((px * 3 + py * 7) % 4) * 0.08
    const plate = mixRgb(pal.shade, pal.base, 0.62 + dither)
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
