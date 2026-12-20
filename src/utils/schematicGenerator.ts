import type { ObsidianSchematic } from '@/types/client'

export interface SurvivalPaletteBlock {
  id: string
  label: string
  hex: string
  rgb: [number, number, number]
  easy: boolean
}

export const SURVIVAL_PALETTE: SurvivalPaletteBlock[] = [
  { id: 'minecraft:white_wool', label: 'Lana Bianca', hex: '#E9ECEC', rgb: [233, 236, 236], easy: true },
  { id: 'minecraft:light_gray_wool', label: 'Lana Grigio Chiaro', hex: '#8E8E86', rgb: [142, 142, 134], easy: true },
  { id: 'minecraft:gray_wool', label: 'Lana Grigia', hex: '#3E4447', rgb: [62, 68, 71], easy: true },
  { id: 'minecraft:black_wool', label: 'Lana Nera', hex: '#141519', rgb: [20, 21, 25], easy: true },
  { id: 'minecraft:red_wool', label: 'Lana Rossa', hex: '#A12722', rgb: [161, 39, 34], easy: true },
  { id: 'minecraft:orange_wool', label: 'Lana Arancione', hex: '#F07613', rgb: [240, 118, 19], easy: true },
  { id: 'minecraft:yellow_wool', label: 'Lana Gialla', hex: '#F8C627', rgb: [248, 198, 39], easy: true },
  { id: 'minecraft:lime_wool', label: 'Lana Lime', hex: '#70B919', rgb: [112, 185, 25], easy: true },
  { id: 'minecraft:green_wool', label: 'Lana Verde', hex: '#546D1B', rgb: [84, 109, 27], easy: true },
  { id: 'minecraft:cyan_wool', label: 'Lana Ciano', hex: '#158991', rgb: [21, 137, 145], easy: true },
  { id: 'minecraft:light_blue_wool', label: 'Lana Azzurra', hex: '#3AAFD9', rgb: [58, 175, 217], easy: true },
  { id: 'minecraft:blue_wool', label: 'Lana Blu', hex: '#35399D', rgb: [53, 57, 157], easy: true },
  { id: 'minecraft:purple_wool', label: 'Lana Viola', hex: '#792AAC', rgb: [121, 42, 172], easy: true },
  { id: 'minecraft:magenta_wool', label: 'Lana Magenta', hex: '#BD44B3', rgb: [189, 68, 179], easy: true },
  { id: 'minecraft:pink_wool', label: 'Lana Rosa', hex: '#ED8DAC', rgb: [237, 141, 172], easy: true },
  { id: 'minecraft:brown_wool', label: 'Lana Marrone', hex: '#724728', rgb: [114, 71, 40], easy: true },

  { id: 'minecraft:white_concrete', label: 'Calcestruzzo Bianco', hex: '#CFD5D6', rgb: [207, 213, 214], easy: false },
  { id: 'minecraft:light_gray_concrete', label: 'Calcestruzzo Grigio Ch.', hex: '#7D7D73', rgb: [125, 125, 115], easy: false },
  { id: 'minecraft:gray_concrete', label: 'Calcestruzzo Grigio', hex: '#36393D', rgb: [54, 57, 61], easy: false },
  { id: 'minecraft:black_concrete', label: 'Calcestruzzo Nero', hex: '#080A0F', rgb: [8, 10, 15], easy: false },
  { id: 'minecraft:red_concrete', label: 'Calcestruzzo Rosso', hex: '#8E2020', rgb: [142, 32, 32], easy: false },
  { id: 'minecraft:orange_concrete', label: 'Calcestruzzo Arancione', hex: '#E06100', rgb: [224, 97, 0], easy: false },
  { id: 'minecraft:yellow_concrete', label: 'Calcestruzzo Giallo', hex: '#F1AF15', rgb: [241, 175, 21], easy: false },
  { id: 'minecraft:lime_concrete', label: 'Calcestruzzo Lime', hex: '#5EA918', rgb: [94, 169, 24], easy: false },
  { id: 'minecraft:green_concrete', label: 'Calcestruzzo Verde', hex: '#495B24', rgb: [73, 91, 36], easy: false },
  { id: 'minecraft:cyan_concrete', label: 'Calcestruzzo Ciano', hex: '#157788', rgb: [21, 119, 136], easy: false },
  { id: 'minecraft:light_blue_concrete', label: 'Calcestruzzo Azzurro', hex: '#2389C6', rgb: [35, 137, 198], easy: false },
  { id: 'minecraft:blue_concrete', label: 'Calcestruzzo Blu', hex: '#2C2E8F', rgb: [44, 46, 143], easy: false },
  { id: 'minecraft:purple_concrete', label: 'Calcestruzzo Viola', hex: '#641F9C', rgb: [100, 31, 156], easy: false },
  { id: 'minecraft:magenta_concrete', label: 'Calcestruzzo Magenta', hex: '#A9309F', rgb: [169, 48, 159], easy: false },
  { id: 'minecraft:pink_concrete', label: 'Calcestruzzo Rosa', hex: '#D5658F', rgb: [213, 101, 143], easy: false },
  { id: 'minecraft:brown_concrete', label: 'Calcestruzzo Marrone', hex: '#603B1F', rgb: [96, 59, 31], easy: false },

  { id: 'minecraft:cobblestone', label: 'Pietrisco', hex: '#7A7A7A', rgb: [122, 122, 122], easy: true },
  { id: 'minecraft:stone', label: 'Pietra', hex: '#7D7D7D', rgb: [125, 125, 125], easy: true },
  { id: 'minecraft:stone_bricks', label: 'Mattoni di Pietra', hex: '#7A797A', rgb: [122, 121, 122], easy: true },
  { id: 'minecraft:polished_deepslate', label: 'Ardesia Levigata', hex: '#464649', rgb: [70, 70, 73], easy: false },
  { id: 'minecraft:deepslate_bricks', label: 'Mattoni di Ardesia', hex: '#474747', rgb: [71, 71, 71], easy: false },
  { id: 'minecraft:oak_planks', label: 'Assi di Quercia', hex: '#A2824E', rgb: [162, 130, 78], easy: true },
  { id: 'minecraft:spruce_planks', label: 'Assi di Abete', hex: '#725430', rgb: [114, 84, 48], easy: true },
  { id: 'minecraft:birch_planks', label: 'Assi di Betulla', hex: '#C0AF79', rgb: [192, 175, 121], easy: true },
  { id: 'minecraft:dark_oak_planks', label: 'Assi Quercia Scura', hex: '#422B14', rgb: [66, 43, 20], easy: true },
  { id: 'minecraft:cherry_planks', label: 'Assi di Ciliegio', hex: '#E2B2AC', rgb: [226, 178, 172], easy: false },
  { id: 'minecraft:terracotta', label: 'Terracotta', hex: '#985E43', rgb: [152, 94, 67], easy: false },
  { id: 'minecraft:bricks', label: 'Mattoni', hex: '#966153', rgb: [150, 97, 83], easy: false },
  { id: 'minecraft:quartz_block', label: 'Blocco di Quarzo', hex: '#EBE6DE', rgb: [235, 230, 222], easy: false },
  { id: 'minecraft:obsidian', label: 'Ossidiana', hex: '#14121D', rgb: [20, 18, 29], easy: false },
  { id: 'minecraft:crying_obsidian', label: 'Ossidiana Piangente', hex: '#3D156E', rgb: [61, 21, 110], easy: false },
  { id: 'minecraft:prismarine_bricks', label: 'Mattoni Prismarino', hex: '#63AB9E', rgb: [99, 171, 158], easy: false },
  { id: 'minecraft:copper_block', label: 'Blocco di Rame', hex: '#C06B4F', rgb: [192, 107, 79], easy: false },
  { id: 'minecraft:sandstone', label: 'Arenaria', hex: '#D8CB9B', rgb: [216, 203, 155], easy: true },
  { id: 'minecraft:polished_blackstone_bricks', label: 'Mattoni Pietranera', hex: '#302A34', rgb: [48, 42, 52], easy: false },
  { id: 'minecraft:gold_block', label: 'Blocco d Oro', hex: '#F6D03D', rgb: [246, 208, 61], easy: false }
]

const BLOCK_COLOR_MAP: Record<string, { label: string; hex: string }> = {
  'minecraft:oak_log': { label: 'Tronco di Quercia', hex: '#6B5130' },
  'minecraft:spruce_log': { label: 'Tronco di Abete', hex: '#3B2611' },
  'minecraft:glass': { label: 'Vetro', hex: '#9EE4F5' },
  'minecraft:glass_pane': { label: 'Pannello di Vetro', hex: '#9EE4F5' },
  'minecraft:water': { label: 'Acqua', hex: '#3B82F6' },
  'minecraft:lava': { label: 'Lava', hex: '#F97316' },
  'minecraft:hopper': { label: 'Tramoggia (Hopper)', hex: '#52525B' },
  'minecraft:chest': { label: 'Cassa', hex: '#B4792B' },
  'minecraft:furnace': { label: 'Fornace', hex: '#6B7280' },
  'minecraft:observer': { label: 'Osservatore', hex: '#57534E' },
  'minecraft:piston': { label: 'Pistone', hex: '#A8A29E' },
  'minecraft:dirt': { label: 'Terra', hex: '#866043' },
  'minecraft:sand': { label: 'Sabbia', hex: '#DBD3A0' },
  'minecraft:sugar_cane': { label: 'Canna da Zucchero', hex: '#94C955' },
  'minecraft:bookshelf': { label: 'Libreria', hex: '#8C6239' },
  'minecraft:enchanting_table': { label: 'Tavolo Incantesimi', hex: '#4C1D95' },
  'minecraft:lantern': { label: 'Lanterna', hex: '#FBBF24' },
  'minecraft:soul_lantern': { label: 'Lanterna dell Anima', hex: '#38BDF8' },
  'minecraft:torch': { label: 'Torcia', hex: '#FDE047' },
  'minecraft:glowstone': { label: 'Luminite', hex: '#FCD34D' },
  'minecraft:sea_lantern': { label: 'Lanterna Marina', hex: '#BAE6FD' },
  'minecraft:iron_bars': { label: 'Sbarre di Ferro', hex: '#9CA3AF' },
  'minecraft:white_bed': { label: 'Letto', hex: '#E5E7EB' },
  'minecraft:composter': { label: 'Compostiera', hex: '#855834' },
  'minecraft:lectern': { label: 'Leggio', hex: '#A16E3B' },
  'minecraft:crafting_table': { label: 'Banco da Lavoro', hex: '#8C5B32' },
  'minecraft:oak_door': { label: 'Porta di Quercia', hex: '#8A6338' },
  'minecraft:oak_slab': { label: 'Lastra di Quercia', hex: '#A2824E' },
  'minecraft:spruce_slab': { label: 'Lastra di Abete', hex: '#725430' },
  'minecraft:stone_brick_slab': { label: 'Lastra Mattoni Pietra', hex: '#7A797A' },
  'minecraft:redstone_block': { label: 'Blocco di Redstone', hex: '#DC2626' },
  'minecraft:redstone_wire': { label: 'Polvere di Redstone', hex: '#EF4444' },
  'minecraft:ladder': { label: 'Scala a Pioli', hex: '#A87D4B' },
  'minecraft:melon': { label: 'Melone', hex: '#70922D' },
  'minecraft:pumpkin': { label: 'Zucca', hex: '#C67618' },
  'minecraft:farmland': { label: 'Terra Coltivata', hex: '#5C3B1E' },
  'minecraft:polished_blackstone': { label: 'Pietranera Levigata', hex: '#38303E' },
  'minecraft:oak_trapdoor': { label: 'Botola di Quercia', hex: '#8D6B3F' },
  'minecraft:smooth_stone': { label: 'Pietra Liscia', hex: '#9E9E9E' },
  'minecraft:campfire': { label: 'Falo', hex: '#EA580C' }
}

for (const b of SURVIVAL_PALETTE) {
  BLOCK_COLOR_MAP[b.id] = { label: b.label, hex: b.hex }
}

export function getBlockDisplayInfo(blockId: string): { label: string; hex: string } {
  const known = BLOCK_COLOR_MAP[blockId]
  if (known) return known
  const clean = blockId.replace(/^minecraft:/, '').replace(/_/g, ' ')
  return {
    label: clean.replace(/\b\w/g, (c) => c.toUpperCase()),
    hex: '#7C3AED'
  }
}

export interface SchematicMaterialRow {
  blockId: string
  label: string
  hex: string
  count: number
  stacks: number
  remainder: number
}

export function computeMaterialList(schematic: ObsidianSchematic, layerY?: number | null): SchematicMaterialRow[] {
  const counts = new Map<string, number>()
  for (const [, y, , pIdx] of schematic.blocks) {
    if (layerY !== undefined && layerY !== null && y !== layerY) continue
    const blockId = schematic.palette[pIdx]
    if (!blockId || blockId === 'minecraft:air' || blockId === 'minecraft:water') continue
    counts.set(blockId, (counts.get(blockId) ?? 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([blockId, count]) => {
      const info = getBlockDisplayInfo(blockId)
      return {
        blockId,
        label: info.label,
        hex: info.hex,
        count,
        stacks: Math.floor(count / 64),
        remainder: count % 64
      }
    })
    .sort((a, b) => b.count - a.count)
}

function rgbDistSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rMean = (r1 + r2) * 0.5
  const dr = r1 - r2
  const dg = g1 - g2
  const db = b1 - b2
  return ((512 + rMean) * dr * dr) / 256 + 4 * dg * dg + ((767 - rMean) * db * db) / 256
}

function nearestBlock(
  r: number,
  g: number,
  b: number,
  candidates: SurvivalPaletteBlock[]
): SurvivalPaletteBlock {
  let best = candidates[0]
  let bestD = Number.POSITIVE_INFINITY
  for (const c of candidates) {
    const d = rgbDistSq(r, g, b, c.rgb[0], c.rgb[1], c.rgb[2])
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return best
}

export function generateSchematicFromImageData(params: {
  name: string
  imageData: ImageData
  orientation: 'vertical' | 'horizontal'
  easyPalette: boolean
  dither: boolean
}): ObsidianSchematic {
  const { name, imageData, orientation, easyPalette, dither } = params
  const w = imageData.width
  const h = imageData.height
  const candidates = easyPalette ? SURVIVAL_PALETTE.filter((b) => b.easy) : SURVIVAL_PALETTE

  const work = new Float32Array(imageData.data.length)
  for (let i = 0; i < imageData.data.length; i++) {
    work[i] = imageData.data[i]
  }

  const palette: string[] = []
  const paletteColors: string[] = []
  const palIndex = new Map<string, number>()
  const ensurePal = (b: SurvivalPaletteBlock): number => {
    const existing = palIndex.get(b.id)
    if (existing !== undefined) return existing
    const idx = palette.length
    palette.push(b.id)
    paletteColors.push(b.hex)
    palIndex.set(b.id, idx)
    return idx
  }

  const blocks: [number, number, number, number][] = []

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4
      const a = work[i + 3]
      if (a < 120) continue
      const r = Math.max(0, Math.min(255, work[i]))
      const g = Math.max(0, Math.min(255, work[i + 1]))
      const b = Math.max(0, Math.min(255, work[i + 2]))

      const chosen = nearestBlock(r, g, b, candidates)
      const pIdx = ensurePal(chosen)

      if (dither) {
        const er = r - chosen.rgb[0]
        const eg = g - chosen.rgb[1]
        const eb = b - chosen.rgb[2]
        const spread = (nx: number, ny: number, factor: number) => {
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) return
          const ni = (ny * w + nx) * 4
          work[ni] += er * factor
          work[ni + 1] += eg * factor
          work[ni + 2] += eb * factor
        }
        spread(px + 1, py, 7 / 16)
        spread(px - 1, py + 1, 3 / 16)
        spread(px, py + 1, 5 / 16)
        spread(px + 1, py + 1, 1 / 16)
      }

      if (orientation === 'vertical') {
        blocks.push([px, h - 1 - py, 0, pIdx])
      } else {
        blocks.push([px, 0, py, pIdx])
      }
    }
  }

  return {
    id: `img-${Date.now()}`,
    name: name.trim() || 'Build da Immagine',
    category: 'image',
    description:
      orientation === 'vertical'
        ? `Pixel-art verticale ${w}x${h} generata da immagine`
        : `Mosaico pavimento ${w}x${h} generato da immagine`,
    width: w,
    height: orientation === 'vertical' ? h : 1,
    length: orientation === 'vertical' ? 1 : h,
    palette,
    paletteColors,
    blocks,
    updatedAt: Date.now()
  }
}

class BlueprintBuilder {
  private map = new Map<string, string>()
  private minX = 0
  private minY = 0
  private minZ = 0
  private maxX = 0
  private maxY = 0
  private maxZ = 0
  private hasAny = false

  set(x: number, y: number, z: number, blockId: string): this {
    const ix = Math.round(x)
    const iy = Math.round(y)
    const iz = Math.round(z)
    const key = `${ix},${iy},${iz}`
    if (blockId === 'minecraft:air') {
      this.map.delete(key)
      return this
    }
    this.map.set(key, blockId)
    if (!this.hasAny) {
      this.minX = this.maxX = ix
      this.minY = this.maxY = iy
      this.minZ = this.maxZ = iz
      this.hasAny = true
    } else {
      if (ix < this.minX) this.minX = ix
      if (ix > this.maxX) this.maxX = ix
      if (iy < this.minY) this.minY = iy
      if (iy > this.maxY) this.maxY = iy
      if (iz < this.minZ) this.minZ = iz
      if (iz > this.maxZ) this.maxZ = iz
    }
    return this
  }

  fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, blockId: string): this {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
          this.set(x, y, z, blockId)
        }
      }
    }
    return this
  }

  hollowBox(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, blockId: string): this {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          if (x === x0 || x === x1 || y === y0 || y === y1 || z === z0 || z === z1) {
            this.set(x, y, z, blockId)
          }
        }
      }
    }
    return this
  }

  walls(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, blockId: string): this {
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        for (let z = z0; z <= z1; z++) {
          if (x === x0 || x === x1 || z === z0 || z === z1) {
            this.set(x, y, z, blockId)
          }
        }
      }
    }
    return this
  }

  build(id: string, name: string, category: 'farm' | 'build', description: string): ObsidianSchematic {
    const palette: string[] = []
    const paletteColors: string[] = []
    const palMap = new Map<string, number>()
    const blocks: [number, number, number, number][] = []

    const entries = Array.from(this.map.entries())
      .map(([k, bid]) => {
        const [x, y, z] = k.split(',').map(Number)
        return { x: x - this.minX, y: y - this.minY, z: z - this.minZ, bid }
      })
      .sort((a, b) => a.y - b.y || a.z - b.z || a.x - b.x)

    for (const e of entries) {
      let idx = palMap.get(e.bid)
      if (idx === undefined) {
        idx = palette.length
        palette.push(e.bid)
        paletteColors.push(getBlockDisplayInfo(e.bid).hex)
        palMap.set(e.bid, idx)
      }
      blocks.push([e.x, e.y, e.z, idx])
    }

    return {
      id,
      name,
      category,
      description,
      width: this.hasAny ? this.maxX - this.minX + 1 : 0,
      height: this.hasAny ? this.maxY - this.minY + 1 : 0,
      length: this.hasAny ? this.maxZ - this.minZ + 1 : 0,
      palette,
      paletteColors,
      blocks,
      updatedAt: Date.now()
    }
  }
}

function buildIronFarmCompact(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  // Base collection deck
  b.fill(0, 0, 0, 6, 0, 6, 'minecraft:stone_bricks')
  b.set(3, 1, 0, 'minecraft:chest')
  b.set(2, 1, 0, 'minecraft:chest')
  b.set(3, 1, 1, 'minecraft:hopper')
  b.set(3, 1, 2, 'minecraft:hopper')
  // Spawning chamber pillars
  b.fill(0, 1, 0, 0, 6, 0, 'minecraft:cobblestone')
  b.fill(6, 1, 0, 6, 6, 0, 'minecraft:cobblestone')
  b.fill(0, 1, 6, 0, 6, 6, 'minecraft:cobblestone')
  b.fill(6, 1, 6, 6, 6, 6, 'minecraft:cobblestone')
  // Golem spawning platform
  b.fill(0, 5, 0, 6, 5, 6, 'minecraft:smooth_stone')
  b.walls(0, 6, 0, 6, 7, 6, 'minecraft:stone_brick_slab')
  // Water channels & lava kill zone
  b.fill(1, 6, 1, 5, 6, 5, 'minecraft:water')
  b.set(5, 6, 5, 'minecraft:lava')
  b.set(4, 6, 5, 'minecraft:iron_bars')
  b.set(5, 6, 4, 'minecraft:iron_bars')
  // Villager pod under platform
  b.fill(2, 2, 3, 4, 2, 5, 'minecraft:oak_planks')
  b.set(2, 3, 4, 'minecraft:white_bed')
  b.set(3, 3, 4, 'minecraft:white_bed')
  b.set(4, 3, 4, 'minecraft:white_bed')
  b.walls(1, 3, 2, 5, 4, 6, 'minecraft:glass')
  b.set(3, 4, 3, 'minecraft:lantern')
  return b.build(
    'iron-farm-compact',
    'Iron Farm Compatta',
    'farm',
    'Piattaforma Iron Golem con pod per 3 villager, camera lava e raccolta a hopper.'
  )
}

function buildSugarCaneAuto(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 9, 0, 4, 'minecraft:stone_bricks')
  // Water channel
  b.fill(1, 0, 2, 8, 0, 2, 'minecraft:water')
  b.set(0, 0, 2, 'minecraft:hopper')
  b.set(0, 0, 1, 'minecraft:chest')
  // Sand + Sugar Cane + Piston + Observer row
  for (let x = 1; x <= 8; x++) {
    b.set(x, 0, 3, 'minecraft:sand')
    b.set(x, 1, 3, 'minecraft:sugar_cane')
    b.set(x, 2, 4, 'minecraft:piston')
    b.set(x, 3, 4, 'minecraft:observer')
    b.set(x, 1, 4, 'minecraft:cobblestone')
    b.set(x, 2, 5, 'minecraft:redstone_wire')
    b.set(x, 1, 5, 'minecraft:stone_bricks')
  }
  // Front glass enclosure
  b.fill(1, 1, 1, 8, 3, 1, 'minecraft:glass')
  b.fill(0, 4, 1, 9, 4, 4, 'minecraft:smooth_stone')
  b.set(0, 1, 1, 'minecraft:stone_bricks')
  b.set(9, 1, 1, 'minecraft:stone_bricks')
  b.set(9, 2, 1, 'minecraft:stone_bricks')
  b.set(9, 3, 1, 'minecraft:stone_bricks')
  b.set(4, 4, 2, 'minecraft:lantern')
  return b.build(
    'sugarcane-auto',
    'Farm Canna da Zucchero',
    'farm',
    '8 moduli automatici con pistoni, osservatori, canale acqua e raccolta in cassa.'
  )
}

function buildSuperSmelter8(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 9, 0, 3, 'minecraft:polished_deepslate')
  b.set(0, 1, 0, 'minecraft:chest')
  b.set(0, 2, 1, 'minecraft:chest')
  b.set(0, 3, 1, 'minecraft:chest')
  for (let x = 1; x <= 8; x++) {
    b.set(x, 1, 0, 'minecraft:hopper') // output
    b.set(x, 1, 1, 'minecraft:furnace')
    b.set(x, 2, 1, 'minecraft:hopper') // input
    b.set(x, 1, 2, 'minecraft:hopper') // fuel
    b.set(x, 2, 2, 'minecraft:smooth_stone')
  }
  b.set(9, 1, 2, 'minecraft:chest')
  b.set(9, 2, 2, 'minecraft:lantern')
  b.set(1, 3, 1, 'minecraft:chest')
  b.set(8, 3, 1, 'minecraft:chest')
  return b.build(
    'super-smelter-8',
    'Super Smelter 8 Fornaci',
    'farm',
    'Sistema di cottura veloce a 8 fornaci con linee hopper per input, carburante e output.'
  )
}

function buildMobGrinderTower(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  // Base kill room
  b.fill(0, 0, 0, 4, 0, 4, 'minecraft:stone_bricks')
  b.set(2, 1, 2, 'minecraft:hopper')
  b.set(2, 1, 1, 'minecraft:chest')
  b.set(1, 1, 1, 'minecraft:chest')
  // Drop chute (10 blocks compact tower for easy survival hologram)
  for (let y = 1; y <= 10; y++) {
    b.set(1, y, 2, 'minecraft:cobblestone')
    b.set(3, y, 2, 'minecraft:cobblestone')
    b.set(2, y, 1, 'minecraft:cobblestone')
    b.set(2, y, 3, 'minecraft:cobblestone')
  }
  // Open front slabs at player kill height
  b.set(2, 2, 1, 'minecraft:stone_brick_slab')
  // Spawning dark box at top
  b.fill(0, 10, 0, 4, 10, 4, 'minecraft:cobblestone')
  b.walls(0, 11, 0, 4, 13, 4, 'minecraft:cobblestone')
  b.fill(0, 14, 0, 4, 14, 4, 'minecraft:stone_brick_slab')
  // Inner water flow corners
  b.set(2, 11, 0, 'minecraft:water')
  b.set(2, 11, 4, 'minecraft:water')
  b.set(0, 11, 2, 'minecraft:water')
  b.set(4, 11, 2, 'minecraft:water')
  b.set(2, 10, 2, 'minecraft:air')
  b.set(0, 1, 0, 'minecraft:torch')
  b.set(4, 1, 0, 'minecraft:torch')
  return b.build(
    'mob-grinder-tower',
    'Mob Grinder Torre',
    'farm',
    'Torre spawn mob compatta con canale caduta, slab di raccolta e camera oscura superiore.'
  )
}

function buildVillagerTradingHall(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 12, 0, 5, 'minecraft:spruce_planks')
  b.fill(0, 4, 0, 12, 4, 5, 'minecraft:stone_bricks')
  b.walls(0, 1, 5, 12, 3, 5, 'minecraft:oak_planks')
  for (let i = 0; i < 6; i++) {
    const x = 1 + i * 2
    b.set(x, 1, 4, 'minecraft:white_bed')
    b.set(x, 1, 3, 'minecraft:lectern')
    b.set(x, 2, 3, 'minecraft:oak_trapdoor')
    b.set(x - 1, 1, 3, 'minecraft:spruce_log')
    b.set(x - 1, 2, 3, 'minecraft:spruce_log')
    b.set(x - 1, 3, 3, 'minecraft:spruce_log')
    b.set(x, 3, 2, 'minecraft:lantern')
  }
  b.fill(12, 1, 3, 12, 3, 3, 'minecraft:spruce_log')
  b.set(6, 1, 0, 'minecraft:crafting_table')
  return b.build(
    'villager-trading-hall',
    'Villager Trading Hall',
    'farm',
    'Galleria da 6 postazioni villager con leggii, botole di protezione e illuminazione.'
  )
}

function buildEnchantingRoom30(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 6, 0, 6, 'minecraft:dark_oak_planks')
  b.set(3, 1, 3, 'minecraft:enchanting_table')
  // Perfect 15 bookshelves around center
  for (let x = 1; x <= 5; x++) {
    b.set(x, 1, 1, 'minecraft:bookshelf')
    if (x !== 3) b.set(x, 2, 1, 'minecraft:bookshelf')
  }
  for (let z = 2; z <= 5; z++) {
    b.set(1, 1, z, 'minecraft:bookshelf')
    b.set(5, 1, z, 'minecraft:bookshelf')
    if (z % 2 === 0) {
      b.set(1, 2, z, 'minecraft:bookshelf')
      b.set(5, 2, z, 'minecraft:bookshelf')
    }
  }
  // Corner amethyst / obsidian pillars with soul lanterns
  for (const [cx, cz] of [[0, 0], [6, 0], [0, 6], [6, 6]]) {
    b.set(cx, 1, cz, 'minecraft:crying_obsidian')
    b.set(cx, 2, cz, 'minecraft:crying_obsidian')
    b.set(cx, 3, cz, 'minecraft:soul_lantern')
  }
  return b.build(
    'enchanting-room-30',
    'Sala Incantesimi Liv. 30',
    'build',
    'Configurazione esatta da 15 librerie per incantesimi massimi livello 30.'
  )
}

function buildNetherHubObsidian(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 8, 0, 4, 'minecraft:polished_blackstone_bricks')
  // Large portal frame 5x6
  b.fill(2, 1, 2, 6, 1, 2, 'minecraft:obsidian')
  b.fill(2, 6, 2, 6, 6, 2, 'minecraft:obsidian')
  b.fill(2, 1, 2, 2, 6, 2, 'minecraft:obsidian')
  b.fill(6, 1, 2, 6, 6, 2, 'minecraft:obsidian')
  // Accent crying obsidian corners
  b.set(2, 6, 2, 'minecraft:crying_obsidian')
  b.set(6, 6, 2, 'minecraft:crying_obsidian')
  b.set(1, 1, 2, 'minecraft:crying_obsidian')
  b.set(7, 1, 2, 'minecraft:crying_obsidian')
  b.set(1, 2, 2, 'minecraft:soul_lantern')
  b.set(7, 2, 2, 'minecraft:soul_lantern')
  b.set(4, 7, 2, 'minecraft:gold_block')
  b.fill(0, 1, 0, 0, 3, 0, 'minecraft:polished_blackstone')
  b.fill(8, 1, 0, 8, 3, 0, 'minecraft:polished_blackstone')
  b.set(0, 4, 0, 'minecraft:soul_lantern')
  b.set(8, 4, 0, 'minecraft:soul_lantern')
  return b.build(
    'nether-hub-obsidian',
    'Portale Nether Hub',
    'build',
    'Portale monumentale in ossidiana, ossidiana piangente, blackstone e lanterne dell anima.'
  )
}

function buildStarterHouse9x9(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 8, 0, 8, 'minecraft:stone_bricks')
  b.walls(0, 1, 0, 8, 3, 8, 'minecraft:oak_planks')
  // Corner logs
  for (const [x, z] of [[0, 0], [8, 0], [0, 8], [8, 8]]) {
    b.fill(x, 1, z, x, 4, z, 'minecraft:oak_log')
  }
  // Windows
  b.fill(2, 2, 0, 2, 2, 0, 'minecraft:glass_pane')
  b.fill(6, 2, 0, 6, 2, 0, 'minecraft:glass_pane')
  b.fill(2, 2, 8, 6, 2, 8, 'minecraft:glass_pane')
  b.fill(0, 2, 3, 0, 2, 5, 'minecraft:glass_pane')
  b.fill(8, 2, 3, 8, 2, 5, 'minecraft:glass_pane')
  // Doorway
  b.set(4, 1, 0, 'minecraft:oak_door')
  b.set(4, 2, 0, 'minecraft:air')
  b.set(3, 2, 0, 'minecraft:lantern')
  b.set(5, 2, 0, 'minecraft:lantern')
  // Pitched spruce roof
  for (let step = 0; step <= 4; step++) {
    b.fill(0, 4 + step, step, 8, 4 + step, step, 'minecraft:spruce_planks')
    b.fill(0, 4 + step, 8 - step, 8, 4 + step, 8 - step, 'minecraft:spruce_planks')
  }
  // Starter interior
  b.set(2, 1, 6, 'minecraft:white_bed')
  b.set(6, 1, 6, 'minecraft:furnace')
  b.set(5, 1, 6, 'minecraft:crafting_table')
  b.set(7, 1, 6, 'minecraft:chest')
  return b.build(
    'starter-house-9x9',
    'Casa Starter 9x9',
    'build',
    'Casa Survival equilibrata in quercia, tetto spiovente in abete, vetri e interni pronti.'
  )
}

function buildMelonPumpkinAuto(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 6, 0, 4, 'minecraft:stone_bricks')
  b.set(3, 0, 2, 'minecraft:water')
  for (let x = 1; x <= 5; x += 2) {
    b.set(x, 0, 1, 'minecraft:farmland')
    b.set(x, 0, 3, 'minecraft:farmland')
    b.set(x, 1, 0, 'minecraft:observer')
    b.set(x + 1, 1, 1, 'minecraft:piston')
    b.set(x, 1, 1, 'minecraft:melon')
    b.set(x, 1, 3, 'minecraft:pumpkin')
  }
  b.walls(0, 1, 0, 6, 2, 4, 'minecraft:glass')
  b.set(0, 1, 2, 'minecraft:hopper')
  b.set(0, 1, 1, 'minecraft:chest')
  b.fill(0, 3, 0, 6, 3, 4, 'minecraft:smooth_stone')
  b.set(3, 3, 2, 'minecraft:glowstone')
  return b.build(
    'melon-pumpkin-auto',
    'Farm Meloni & Zucche',
    'farm',
    'Cella compatta automatica con terra coltivata, pistoni, observer e vetro frontale.'
  )
}

function buildMedievalWatchtower(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 6, 0, 6, 'minecraft:cobblestone')
  b.walls(1, 1, 1, 5, 10, 5, 'minecraft:stone_bricks')
  for (const [cx, cz] of [[1, 1], [5, 1], [1, 5], [5, 5]]) {
    b.fill(cx, 1, cz, cx, 11, cz, 'minecraft:spruce_log')
  }
  // Doorway
  b.set(3, 1, 1, 'minecraft:oak_door')
  b.set(3, 2, 1, 'minecraft:air')
  // Ladder inside
  for (let y = 1; y <= 10; y++) {
    b.set(2, y, 4, 'minecraft:ladder')
  }
  // Upper lookout deck
  b.fill(0, 10, 0, 6, 10, 6, 'minecraft:spruce_planks')
  b.walls(0, 11, 0, 6, 11, 6, 'minecraft:stone_bricks')
  for (let i = 0; i <= 6; i += 2) {
    b.set(i, 12, 0, 'minecraft:stone_bricks')
    b.set(i, 12, 6, 'minecraft:stone_bricks')
    b.set(0, 12, i, 'minecraft:stone_bricks')
    b.set(6, 12, i, 'minecraft:stone_bricks')
  }
  b.set(3, 11, 3, 'minecraft:campfire')
  b.set(3, 13, 0, 'minecraft:lantern')
  b.set(3, 13, 6, 'minecraft:lantern')
  return b.build(
    'medieval-watchtower',
    'Torre di Guardia Medievale',
    'build',
    'Torre in mattoni di pietra e tronchi d abete con merlature, scala interna e falo sommitale.'
  )
}

export const BUILTIN_SCHEMATICS: ObsidianSchematic[] = [
  buildIronFarmCompact(),
  buildSugarCaneAuto(),
  buildSuperSmelter8(),
  buildMobGrinderTower(),
  buildVillagerTradingHall(),
  buildMelonPumpkinAuto(),
  buildStarterHouse9x9(),
  buildEnchantingRoom30(),
  buildNetherHubObsidian(),
  buildMedievalWatchtower()
]
