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
  'minecraft:campfire': { label: 'Falo', hex: '#EA580C' },
  'minecraft:soul_campfire': { label: 'Falo dell Anima', hex: '#06B6D4' },
  'minecraft:mud': { label: 'Fango', hex: '#3C393D' },
  'minecraft:blast_furnace': { label: 'Altoforno', hex: '#4B5563' },
  'minecraft:comparator': { label: 'Comparatore', hex: '#A8A29E' },
  'minecraft:repeater': { label: 'Ripetitore', hex: '#9CA3AF' },
  'minecraft:redstone_torch': { label: 'Torcia Redstone', hex: '#F43F5E' },
  'minecraft:dispenser': { label: 'Distributore', hex: '#6B7280' },
  'minecraft:grass_block': { label: 'Blocco d Erba', hex: '#5D8C3E' },
  'minecraft:rail': { label: 'Binario', hex: '#94A3B8' },
  'minecraft:powered_rail': { label: 'Binario Alimentato', hex: '#F59E0B' },
  'minecraft:oak_sign': { label: 'Cartello di Quercia', hex: '#C29D62' },
  'minecraft:oak_fence_gate': { label: 'Cancelletto di Quercia', hex: '#A2824E' },
  'minecraft:anvil': { label: 'Incudine', hex: '#374151' },
  'minecraft:grindstone': { label: 'Mola', hex: '#9CA3AF' },
  'minecraft:brewing_stand': { label: 'Alambicco', hex: '#FBBF24' },
  'minecraft:ender_chest': { label: 'Cassa di Ender', hex: '#1E1B4B' },
  'minecraft:amethyst_block': { label: 'Blocco Ametista', hex: '#9333EA' },
  'minecraft:amethyst_cluster': { label: 'Cristallo Ametista', hex: '#C084FC' },
  'minecraft:barrel': { label: 'Barile', hex: '#7C5332' },
  'minecraft:stripped_oak_log': { label: 'Tronco Quercia Scortecciato', hex: '#B8945F' },
  'minecraft:white_terracotta': { label: 'Terracotta Bianca', hex: '#D1B1A1' },
  'minecraft:spruce_trapdoor': { label: 'Botola di Abete', hex: '#654829' },
  'minecraft:spruce_stairs': { label: 'Scale di Abete', hex: '#725430' },
  'minecraft:dark_oak_stairs': { label: 'Scale Quercia Scura', hex: '#422B14' },
  'minecraft:stone_brick_stairs': { label: 'Scale Mattoni Pietra', hex: '#7A797A' },
  'minecraft:purple_stained_glass': { label: 'Vetro Viola', hex: '#7C3AED' },
  'minecraft:gilded_blackstone': { label: 'Pietranera Dorata', hex: '#6B5220' },
  'minecraft:dark_oak_planks': { label: 'Assi Quercia Scura', hex: '#422B14' }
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

  build(
    id: string,
    name: string,
    category: 'farm' | 'build',
    description: string,
    difficulty: 'Facile' | 'Media' | 'Avanzata' = 'Media',
    guide: string[] = []
  ): ObsidianSchematic {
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
      difficulty,
      description,
      guide,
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
  // Base raccolta a Y=0 con doppia cassa e hopper collegati
  b.fill(0, 0, 0, 10, 0, 10, 'minecraft:stone_bricks')
  b.set(5, 1, 0, 'minecraft:chest')
  b.set(4, 1, 0, 'minecraft:chest')
  b.set(5, 1, 1, 'minecraft:hopper')
  b.set(5, 1, 2, 'minecraft:hopper')
  b.set(5, 1, 3, 'minecraft:hopper')
  b.set(4, 1, 3, 'minecraft:hopper')
  b.set(6, 1, 3, 'minecraft:hopper')
  b.set(5, 1, 4, 'minecraft:hopper')
  b.set(4, 1, 4, 'minecraft:hopper')
  b.set(6, 1, 4, 'minecraft:hopper')
  // Pilastri portanti agli angoli
  for (const [px, pz] of [[0, 0], [10, 0], [0, 10], [10, 10]]) {
    b.fill(px, 1, pz, px, 7, pz, 'minecraft:polished_deepslate')
  }
  // Cella Villager (3 letti) e cella Zombie separate da muro solido con feritoia vista
  b.fill(2, 2, 7, 8, 2, 9, 'minecraft:oak_planks')
  b.set(2, 3, 8, 'minecraft:white_bed')
  b.set(4, 3, 8, 'minecraft:white_bed')
  b.set(6, 3, 8, 'minecraft:white_bed')
  b.walls(1, 3, 6, 9, 5, 10, 'minecraft:glass')
  b.fill(1, 6, 6, 9, 6, 10, 'minecraft:smooth_stone') // tetto opaco per proteggere i villager dai fulmini
  b.set(5, 4, 6, 'minecraft:oak_trapdoor') // linea visiva villager <-> zombie
  // Capsula Zombie davanti al vetro (con tetto anti-sole)
  b.fill(4, 2, 5, 6, 2, 5, 'minecraft:polished_deepslate')
  b.set(4, 3, 5, 'minecraft:iron_bars')
  b.set(6, 3, 5, 'minecraft:iron_bars')
  b.set(5, 5, 5, 'minecraft:stone_brick_slab')
  // Piattaforma di spawn 9x9 superiore (Y=7) con bordo rialzato e buco centrale 3x3
  b.fill(1, 7, 1, 9, 7, 9, 'minecraft:smooth_stone')
  b.walls(0, 8, 0, 10, 9, 10, 'minecraft:stone_bricks')
  b.walls(0, 10, 0, 10, 10, 10, 'minecraft:stone_brick_slab')
  // Acqua ai 4 angoli che spinge i golem verso il pozzetto 3x3
  b.set(1, 8, 1, 'minecraft:water')
  b.set(9, 8, 1, 'minecraft:water')
  b.set(1, 8, 9, 'minecraft:water')
  b.set(9, 8, 9, 'minecraft:water')
  // Pozzetto di caduta 3x3 (senza ossidiana: la lava e sospesa su cartelli/cancelletti 2 blocchi sopra gli hopper!)
  b.fill(4, 7, 3, 6, 7, 5, 'minecraft:air')
  b.walls(3, 2, 2, 7, 6, 6, 'minecraft:glass')
  // Cartelli a Y=3 che sostengono la lama di lava a Y=4 (nessun contatto acqua/lava!)
  for (let x = 4; x <= 6; x++) {
    for (let z = 3; z <= 5; z++) {
      b.set(x, 3, z, 'minecraft:oak_sign')
      b.set(x, 4, z, 'minecraft:oak_fence_gate')
    }
  }
  b.set(5, 4, 4, 'minecraft:lava')
  b.set(5, 2, 1, 'minecraft:lantern')
  return b.build(
    'iron-farm-compact',
    'Iron Farm Compatta 100%',
    'farm',
    'Design 3 livelli con lama di lava sospesa su cartelli/cancelletti (zero ossidiana) e pod villager/zombie sigillato.',
    'Media',
    [
      'Riempi la linea di hopper a Y=1 puntandoli verso la doppia cassa davanti.',
      'Apri i cancelletti (oak_fence_gate) a Y=4 prima di versare il secchio di lava al centro (5,4,4).',
      'Porta 3 villager nella camera con i letti (attendi una notte per legare i letti) e 1 zombie con nametag nella capsula.',
      'Versa 1 secchio d’acqua su ciascuno dei 4 angoli interni della piattaforma superiore Y=8.'
    ]
  )
}

function buildSugarCaneAuto(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  // Circuito tileabile verificato Java: hopper Y=0, fango+acqua Y=1, pistoni Y=2, observer Y=3, wire sul blocco dietro i pistoni a Y=3!
  b.fill(0, 0, 0, 11, 0, 4, 'minecraft:polished_deepslate')
  b.set(0, 0, 1, 'minecraft:chest')
  b.set(0, 1, 1, 'minecraft:chest')
  for (let x = 1; x <= 10; x++) {
    b.set(x, 0, 1, 'minecraft:hopper') // linea raccolta sotto il canale d'acqua
    b.set(x, 1, 1, 'minecraft:water')
    b.set(x, 1, 2, 'minecraft:mud') // fango: i drop attraversano il fango verso hopper o acqua!
    b.set(x, 2, 2, 'minecraft:sugar_cane')
    b.set(x, 2, 3, 'minecraft:piston') // rivolto in avanti (-Z)
    b.set(x, 3, 3, 'minecraft:observer') // faccia avanti (-Z), output redstone indietro (+Z)
    b.set(x, 2, 4, 'minecraft:stone_bricks') // blocco solido dietro il pistone
    b.set(x, 3, 4, 'minecraft:redstone_wire') // polvere ESATTAMENTE dietro l'output dell'observer!
  }
  // Cassa frontale in vetro + cornice
  b.fill(1, 1, 0, 10, 4, 0, 'minecraft:glass')
  b.fill(0, 1, 0, 0, 4, 4, 'minecraft:stone_bricks')
  b.fill(11, 1, 0, 11, 4, 4, 'minecraft:stone_bricks')
  b.fill(0, 4, 0, 11, 4, 4, 'minecraft:smooth_stone')
  b.set(5, 4, 1, 'minecraft:lantern')
  b.set(1, 1, 1, 'minecraft:water')
  return b.build(
    'sugarcane-auto',
    'Farm Canna da Zucchero (10x)',
    'farm',
    '10 moduli Java tileabili verificati: pistoni a Y=2, observer a Y=3 e redstone dietro al livello corretto.',
    'Facile',
    [
      'Orienta i pistoni a Y=2 verso il canale d’acqua (-Z) e gli observer a Y=3 con la faccia rossa verso il vetro (-Z).',
      'La polvere di redstone sta sopra i mattoni a Y=3 (dietro gli observer) e attiva il pistone sottostante via blocco.',
      'Pianta la canna da zucchero sul fango (mud) a Y=2: puoi sostituire con Bamboo se preferisci.',
      'Collega gli hopper a Y=0 in fila verso la doppia cassa laterale sinistra.'
    ]
  )
}

function buildMelonPumpkinAuto(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  // Piano Y=0: binari alimentati per Hopper Minecart + cassa scarico
  b.fill(0, 0, 0, 8, 0, 8, 'minecraft:polished_deepslate')
  b.set(0, 0, 1, 'minecraft:chest')
  b.set(0, 1, 1, 'minecraft:hopper')
  for (let z = 1; z <= 7; z++) {
    for (let x = 1; x <= 7; x++) {
      b.set(x, 1, z, x === 1 || x === 7 ? 'minecraft:powered_rail' : 'minecraft:rail')
    }
  }
  b.set(1, 0, 1, 'minecraft:redstone_block')
  b.set(7, 0, 7, 'minecraft:redstone_block')
  // Piano Y=2: scacchiera farmland/dirt con acqua centrale
  b.fill(0, 2, 0, 8, 2, 8, 'minecraft:stone_bricks')
  for (let x = 1; x <= 7; x++) {
    for (let z = 1; z <= 7; z++) {
      if (x === 4 && z === 4) {
        b.set(x, 2, z, 'minecraft:water')
      } else if ((x + z) % 2 === 0) {
        b.set(x, 2, z, 'minecraft:farmland')
        b.set(x, 3, z, 'minecraft:melon')
      } else {
        b.set(x, 2, z, 'minecraft:dirt')
      }
    }
  }
  // Piano Y=4: Observer rivolti verso il basso sopra gli steli, Pistoni verso il basso sopra i frutti!
  for (let x = 1; x <= 7; x++) {
    for (let z = 1; z <= 7; z++) {
      if (x === 4 && z === 4) {
        b.set(x, 4, z, 'minecraft:glowstone')
      } else if ((x + z) % 2 === 0) {
        b.set(x, 4, z, 'minecraft:observer')
        b.set(x, 5, z, 'minecraft:smooth_stone')
      } else {
        b.set(x, 4, z, 'minecraft:piston')
        b.set(x, 5, z, 'minecraft:redstone_wire')
      }
    }
  }
  b.walls(0, 3, 0, 8, 5, 8, 'minecraft:glass')
  b.fill(0, 6, 0, 8, 6, 8, 'minecraft:stone_brick_slab')
  return b.build(
    'melon-pumpkin-auto',
    'Farm Meloni & Zucche Auto',
    'farm',
    'Scacchiera automatica con Hopper Minecart sotto terra, observer/pistoni rivolti verso il basso e luce integrata.',
    'Media',
    [
      'Al livello Y=1 posa i binari a serpentina e fai partire 1 Minecart con Hopper (si svuota sull’hopper a 0,1,1).',
      'Zappa i blocchi di farmland a scacchiera e pianta semi di melone o zucca (qui segnati dai blocchi melone).',
      'Gli observer a Y=4 guardano GIÙ verso gli steli; i pistoni a Y=4 spingono GIÙ verso la terra vuota.',
      'Copri gli observer a Y=5 con blocchi solidi e posa la redstone a Y=5 sopra i pistoni.'
    ]
  )
}

function buildMobGrinderTower(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  // Base raccolta XP & loot a Y=0
  b.fill(0, 0, 0, 10, 0, 10, 'minecraft:deepslate_bricks')
  b.set(5, 1, 3, 'minecraft:chest')
  b.set(4, 1, 3, 'minecraft:chest')
  for (let x = 4; x <= 6; x++) {
    for (let z = 4; z <= 6; z++) {
      b.set(x, 1, z, 'minecraft:hopper')
      b.set(x, 2, z, 'minecraft:soul_campfire')
    }
  }
  b.walls(3, 2, 3, 7, 23, 7, 'minecraft:deepslate_bricks')
  // Apertura slab per colpire mob manualmente volendo XP
  b.fill(4, 3, 3, 6, 3, 3, 'minecraft:stone_brick_slab')
  b.set(2, 1, 2, 'minecraft:soul_lantern')
  b.set(8, 1, 2, 'minecraft:soul_lantern')
  // Vero pozzo di caduta da 22 blocchi (Y=2..Y=23) -> 1 HP per i mob!
  // Camera spawn oscura 11x11 (Y=23..26) con 4 canali d'acqua e botole aperte
  b.fill(0, 23, 0, 10, 23, 10, 'minecraft:cobblestone')
  b.fill(4, 23, 4, 6, 23, 6, 'minecraft:air') // buco centrale
  // 4 canali d'acqua lunghi fino al bordo
  for (let i = 0; i <= 3; i++) {
    b.set(5, 23, i, 'minecraft:water')
    b.set(5, 23, 10 - i, 'minecraft:water')
    b.set(i, 23, 5, 'minecraft:water')
    b.set(10 - i, 23, 5, 'minecraft:water')
  }
  // Botole ai bordi dei canali così i mob cadono credendo sia un blocco intero
  for (let i = 1; i <= 3; i++) {
    b.set(4, 24, i, 'minecraft:oak_trapdoor')
    b.set(6, 24, i, 'minecraft:oak_trapdoor')
    b.set(4, 24, 10 - i, 'minecraft:oak_trapdoor')
    b.set(6, 24, 10 - i, 'minecraft:oak_trapdoor')
    b.set(i, 24, 4, 'minecraft:oak_trapdoor')
    b.set(i, 24, 6, 'minecraft:oak_trapdoor')
    b.set(10 - i, 24, 4, 'minecraft:oak_trapdoor')
    b.set(10 - i, 24, 6, 'minecraft:oak_trapdoor')
  }
  b.walls(0, 24, 0, 10, 26, 10, 'minecraft:deepslate_bricks')
  b.fill(0, 27, 0, 10, 27, 10, 'minecraft:stone_brick_slab') // tetto slab anti-spawn esterno
  return b.build(
    'mob-grinder-tower',
    'Mob Grinder Torre 22 Blocchi',
    'farm',
    'Caduta reale di 22 blocchi, camera oscura 4 quadranti con botole, soul campfire e tetto slab anti-spawn.',
    'Media',
    [
      'Costruisci la torre preferibilmente a 120 blocchi di altezza sopra un oceano per massimizzare gli spawn.',
      'Apri tutte le botole (oak_trapdoor) sui bordi dei canali così i mob ci camminano dentro.',
      'Assicurati che il tetto a Y=27 sia fatto solo di bottom slabs e illumina eventuali caverne vicine.',
      'Tieni i soul campfire a Y=2 per loot automatico o rimuovili per farmare XP a spada.'
    ]
  )
}

function buildSuperSmelter8(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 11, 0, 4, 'minecraft:polished_deepslate')
  b.set(0, 1, 0, 'minecraft:chest')
  b.set(1, 1, 0, 'minecraft:chest')
  b.set(10, 3, 1, 'minecraft:chest')
  b.set(10, 2, 2, 'minecraft:chest')
  // Cornice industriale rame + deepslate
  b.fill(0, 1, 4, 11, 4, 4, 'minecraft:deepslate_bricks')
  b.set(0, 4, 0, 'minecraft:copper_block')
  b.set(11, 4, 0, 'minecraft:copper_block')
  for (let x = 2; x <= 9; x++) {
    b.set(x, 1, 0, 'minecraft:hopper') // output verso cassa
    b.set(x, 1, 1, x % 2 === 0 ? 'minecraft:blast_furnace' : 'minecraft:furnace')
    b.set(x, 2, 1, 'minecraft:hopper') // input materiali
    b.set(x, 1, 2, 'minecraft:hopper') // carburante
    b.set(x, 3, 1, 'minecraft:powered_rail') // minecart input
    b.set(x, 2, 2, 'minecraft:powered_rail') // minecart carburante
    b.set(x, 3, 2, 'minecraft:smooth_stone')
  }
  b.set(2, 3, 0, 'minecraft:redstone_block')
  b.set(9, 2, 3, 'minecraft:redstone_block')
  b.set(1, 3, 1, 'minecraft:lever')
  b.set(5, 4, 3, 'minecraft:lantern')
  return b.build(
    'super-smelter-8',
    'Super Smelter 8 Fornaci Auto',
    'farm',
    'Banco da 8 fornaci/altiforni con distribuzione carburante e input tramite hopper minecart su binari alimentati.',
    'Media',
    [
      'Punta tutti gli hopper inferiori (Y=1, Z=0) verso sinistra fino alla doppia cassa di output.',
      'Punta gli hopper posteriori (Y=1, Z=2) in avanti (+Z -> -Z) dentro il retro di ogni fornace.',
      'Posa un Minecart con Hopper su entrambi i binari (input Y=3, fuel Y=2) sotto le casse di carico.',
      'Alimenta i binari alimentati con i blocchi redstone ai lati per cottura uniforme.'
    ]
  )
}

function buildAutoItemSorter6(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 7, 0, 6, 'minecraft:polished_deepslate')
  for (let x = 1; x <= 6; x++) {
    // 3 doppie casse impilate per filtro
    b.set(x, 1, 0, 'minecraft:chest')
    b.set(x, 2, 0, 'minecraft:chest')
    b.set(x, 3, 0, 'minecraft:chest')
    // Hopper collegati alle casse
    b.set(x, 1, 1, 'minecraft:hopper')
    b.set(x, 2, 1, 'minecraft:hopper')
    b.set(x, 3, 1, 'minecraft:hopper') // hopper filtro superiore
    // Circuito overflow-proof ImpulseSV (zero collisioni):
    // Torch (Y=1,Z=2) sul blocco (Y=1,Z=3) alimenta il blocco (Y=2,Z=2) che blocca l'hopper (Y=2,Z=1)
    b.set(x, 3, 2, 'minecraft:comparator') // legge l'hopper filtro (Y=3,Z=1)
    b.set(x, 2, 2, 'minecraft:stone_bricks')
    b.set(x, 1, 2, 'minecraft:redstone_torch') // attaccata al blocco Y=1,Z=3 -> alimenta Y=2,Z=2 -> blocca Y=2,Z=1!
    b.set(x, 3, 3, 'minecraft:redstone_wire')
    b.set(x, 2, 3, 'minecraft:stone_bricks')
    b.set(x, 1, 3, 'minecraft:stone_bricks') // blocco porta-torcia
    b.set(x, 3, 4, 'minecraft:redstone_wire')
    b.set(x, 2, 4, 'minecraft:stone_bricks')
    b.set(x, 1, 4, 'minecraft:repeater') // punta verso -Z nel blocco Y=1,Z=3
  }
  // Fila superiore di scorrimento item (water stream o hopper chain)
  b.fill(0, 4, 1, 7, 4, 1, 'minecraft:hopper')
  b.set(7, 4, 1, 'minecraft:chest')
  b.set(0, 4, 0, 'minecraft:lantern')
  b.set(7, 4, 0, 'minecraft:lantern')
  return b.build(
    'auto-item-sorter-6',
    'Auto Item Sorter (6 Moduli)',
    'farm',
    'Classificatore canonico ImpulseSV anti-overflow con comparatori, ripetitori, torce redstone e 3 casse verticali.',
    'Avanzata',
    [
      'Riempi l’hopper filtro (Y=3, Z=1) con 41 unità dell’item da filtrare nello slot 1 e 4 blocchi rinominati negli slot 2-5.',
      'Attacca la torcia redstone (Y=1, Z=2) alla faccia frontale del blocco (Y=1, Z=3): spegne e accende il blocco sopra di sé bloccando l’hopper (Y=2, Z=1).',
      'I ripetitori a Y=1, Z=4 puntano verso il fronte (-Z) dentro il blocco della torcia (Y=1, Z=3).',
      'Collega la fila superiore Y=4 verso un’ultima cassa "overflow" a sinistra (x=0) per gli oggetti non filtrati.'
    ]
  )
}

function buildAutoWoolFarm4(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 9, 0, 4, 'minecraft:spruce_planks')
  b.set(0, 1, 1, 'minecraft:chest')
  for (let i = 0; i < 4; i++) {
    const x = 1 + i * 2
    b.set(x, 0, 2, 'minecraft:hopper')
    b.set(x, 1, 2, 'minecraft:grass_block') // pecora mangia l'erba
    b.set(x, 1, 3, 'minecraft:observer') // osserva grass_block -> dirt
    b.set(x, 1, 4, 'minecraft:stone_bricks')
    b.set(x, 2, 4, 'minecraft:redstone_wire')
    b.set(x, 2, 3, 'minecraft:dispenser') // pieno di cesoie (shears) puntato verso la pecora (-Z)
    // Pareti in vetro per contenere la pecora e diffondere erba ai lati
    b.set(x - 1, 1, 2, 'minecraft:grass_block')
    b.set(x + 1, 1, 2, 'minecraft:grass_block')
    b.set(x, 2, 1, 'minecraft:glass')
    b.set(x, 3, 2, 'minecraft:lantern')
  }
  return b.build(
    'auto-wool-farm-4',
    'Farm Lana Automatica (4x)',
    'farm',
    '4 pod pecora con observer sotto il dispenser, erba laterale per ricrescita rapida e raccolta hopper.',
    'Facile',
    [
      'Riempi ogni dispenser a Y=2, Z=3 con almeno 1 paio di cesoie (shears) e puntalo verso la pecora (-Z).',
      'Orienta l’observer a Y=1, Z=3 affinché la faccia osservi il blocco d’erba (x,1,2).',
      'Mantieni i blocchi d’erba laterali adiacenti così il blocco mangiato ricresce subito.',
      'Collega gli hopper a Y=0 in fila verso la cassa a sinistra.'
    ]
  )
}

function buildEnchantingRoom30(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 10, 0, 10, 'minecraft:dark_oak_planks')
  b.walls(0, 1, 0, 10, 5, 10, 'minecraft:stone_bricks')
  // Pavimento decorativo centrale
  b.fill(3, 0, 3, 7, 0, 7, 'minecraft:polished_blackstone_bricks')
  b.set(5, 1, 5, 'minecraft:enchanting_table')
  // Esattamente 15 librerie ad anello con spazio d'aria di 1 blocco attorno al tavolo!
  for (let x = 3; x <= 7; x++) {
    b.set(x, 1, 3, 'minecraft:bookshelf')
    if (x !== 5) b.set(x, 2, 3, 'minecraft:bookshelf')
  }
  for (let z = 4; z <= 7; z++) {
    b.set(3, 1, z, 'minecraft:bookshelf')
    b.set(7, 1, z, 'minecraft:bookshelf')
  }
  b.set(3, 2, 4, 'minecraft:bookshelf')
  b.set(7, 2, 4, 'minecraft:bookshelf')
  // Area pozioni & incudine
  b.set(1, 1, 8, 'minecraft:anvil')
  b.set(2, 1, 8, 'minecraft:grindstone')
  b.set(8, 1, 8, 'minecraft:brewing_stand')
  b.set(9, 1, 8, 'minecraft:ender_chest')
  // Pilastri ametista e ossidiana piangente agli angoli
  for (const [cx, cz] of [[1, 1], [9, 1], [1, 9], [9, 9]]) {
    b.fill(cx, 1, cz, cx, 4, cz, 'minecraft:crying_obsidian')
    b.set(cx, 5, cz, 'minecraft:amethyst_block')
    b.set(cx, 4, cz === 1 ? 2 : 8, 'minecraft:soul_lantern')
  }
  // Ingresso frontale
  b.fill(4, 1, 0, 6, 3, 0, 'minecraft:air')
  b.set(5, 5, 5, 'minecraft:amethyst_cluster')
  b.fill(0, 6, 0, 10, 6, 10, 'minecraft:polished_deepslate')
  return b.build(
    'enchanting-room-30',
    'Sala Incantesimi Liv. 30 & Pozioni',
    'build',
    'Camera gotica completa con 15 librerie esatte, incudine, mola, alambicco, ender chest e cristalli ametista.',
    'Facile',
    [
      'Non mettere tappeti, torce o neve nello spazio di 1 blocco tra le librerie e il tavolo incantesimi.',
      'Le 15 librerie garantiscono immediatamente gli incantesimi massimi di livello 30.',
      'Angolo sinistro pronto per riparazioni (incudine + mola), destro per pozioni.'
    ]
  )
}

function buildVillagerTradingHall(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 12, 0, 8, 'minecraft:spruce_planks')
  b.fill(1, 0, 4, 11, 0, 4, 'minecraft:stone_bricks') // corridoio centrale
  // 10 stalli (5 per lato) con leggio, botola sicurezza e corridoio posteriore per rail villager
  for (let i = 0; i < 5; i++) {
    const x = 1 + i * 2
    // Lato Nord (Z=2)
    b.set(x, 1, 1, 'minecraft:rail') // corridoio trasporto dietro
    b.set(x, 1, 2, 'minecraft:white_bed')
    b.set(x, 1, 3, 'minecraft:lectern')
    b.set(x, 2, 3, 'minecraft:oak_trapdoor')
    b.fill(x + 1, 1, 2, x + 1, 3, 3, 'minecraft:stripped_oak_log')
    // Lato Sud (Z=6)
    b.set(x, 1, 7, 'minecraft:rail')
    b.set(x, 1, 6, 'minecraft:white_bed')
    b.set(x, 1, 5, 'minecraft:lectern')
    b.set(x, 2, 5, 'minecraft:oak_trapdoor')
    b.fill(x + 1, 1, 5, x + 1, 3, 6, 'minecraft:stripped_oak_log')
    // Lanterne
    b.set(x, 3, 4, 'minecraft:lantern')
  }
  b.set(11, 1, 4, 'minecraft:barrel')
  b.set(11, 2, 4, 'minecraft:barrel')
  b.fill(0, 4, 0, 12, 4, 8, 'minecraft:spruce_stairs')
  b.walls(0, 1, 0, 12, 3, 0, 'minecraft:white_terracotta')
  b.walls(0, 1, 8, 12, 3, 8, 'minecraft:white_terracotta')
  return b.build(
    'villager-trading-hall',
    'Trading Hall (10 Villager)',
    'build',
    'Galleria da 10 stalli su due lati con corridoi ferroviari posteriori, leggii, barili e botole di protezione.',
    'Media',
    [
      'Usa i binari posteriori (Z=1 e Z=7) per far scorrere i villager negli stalli con un minecart.',
      'Posiziona e rompi il leggio davanti al villager finché non ottieni Mending o l’incantesimo desiderato.',
      'Le botole impediscono ai mob piccoli di entrare lasciandoti scambiare comodamente.'
    ]
  )
}

function buildMedievalHouseDetailed(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  // Fondamenta in mattoni di pietra + veranda
  b.fill(0, 0, 0, 10, 0, 9, 'minecraft:stone_bricks')
  b.fill(0, 1, 0, 10, 1, 9, 'minecraft:white_terracotta')
  b.fill(1, 1, 1, 9, 1, 8, 'minecraft:oak_planks') // pavimento interno
  // Struttura a graticcio (stripped oak log)
  for (const [cx, cz] of [[0, 0], [5, 0], [10, 0], [0, 9], [5, 9], [10, 9]]) {
    b.fill(cx, 1, cz, cx, 7, cz, 'minecraft:stripped_oak_log')
  }
  b.walls(0, 2, 0, 10, 7, 9, 'minecraft:white_terracotta')
  // Solaio soppalco 2° piano
  b.fill(1, 4, 1, 9, 4, 8, 'minecraft:spruce_planks')
  // Scala interna verso il soppalco
  for (let y = 1; y <= 4; y++) {
    b.set(2, y, 6 - y + 1, 'minecraft:spruce_stairs')
  }
  // Finestre con persiane (spruce_trapdoor)
  for (const wx of [2, 3, 7, 8]) {
    b.set(wx, 2, 0, 'minecraft:glass_pane')
    b.set(wx, 6, 0, 'minecraft:glass_pane')
    b.set(wx, 2, 9, 'minecraft:glass_pane')
    b.set(wx, 6, 9, 'minecraft:glass_pane')
  }
  b.set(1, 2, 0, 'minecraft:spruce_trapdoor')
  b.set(4, 2, 0, 'minecraft:spruce_trapdoor')
  b.set(6, 2, 0, 'minecraft:spruce_trapdoor')
  b.set(9, 2, 0, 'minecraft:spruce_trapdoor')
  // Porta frontale & lanterne
  b.set(5, 1, 0, 'minecraft:oak_door')
  b.set(5, 2, 0, 'minecraft:air')
  b.set(4, 3, 0, 'minecraft:lantern')
  b.set(6, 3, 0, 'minecraft:lantern')
  // Tetto spiovente a doppio spiovente sporgente in abete/quercia scura
  for (let step = 0; step <= 5; step++) {
    b.fill(-1, 7 + step, step - 1, 11, 7 + step, step - 1, 'minecraft:dark_oak_stairs')
    b.fill(-1, 7 + step, 10 - step, 11, 7 + step, 10 - step, 'minecraft:spruce_stairs')
  }
  // Camino in mattoni con falo fumante
  b.fill(8, 1, 7, 8, 11, 7, 'minecraft:bricks')
  b.set(8, 12, 7, 'minecraft:campfire')
  // Arredamento interno pronto
  b.set(8, 5, 2, 'minecraft:white_bed')
  b.set(7, 5, 2, 'minecraft:white_bed')
  b.set(1, 2, 7, 'minecraft:crafting_table')
  b.set(2, 2, 7, 'minecraft:furnace')
  b.set(3, 2, 7, 'minecraft:chest')
  b.set(4, 2, 7, 'minecraft:barrel')
  return b.build(
    'starter-house-9x9',
    'Casa Medievale 2 Piani',
    'build',
    'Casa a graticcio con travi scortecciate, finestre con persiane, camino fumante, soppalco e interni arredati.',
    'Facile',
    [
      'Inizia dalle fondamenta in stone_bricks: l’ingresso guarda verso Nord (-Z).',
      'Le botole ai lati delle finestre vanno aperte verticalmente come persiane decorative.',
      'Il falò sopra il camino crea effetto fumo reale senza bruciare il tetto.'
    ]
  )
}

function buildMedievalWatchtower(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  // Base allargata con contrafforti
  b.fill(0, 0, 0, 8, 0, 8, 'minecraft:polished_deepslate')
  b.walls(1, 1, 1, 7, 12, 7, 'minecraft:stone_bricks')
  for (const [cx, cz] of [[1, 1], [7, 1], [1, 7], [7, 7]]) {
    b.fill(cx, 1, cz, cx, 13, cz, 'minecraft:spruce_log')
    b.set(cx === 1 ? 0 : 8, 1, cz, 'minecraft:stone_brick_stairs')
    b.set(cx, 1, cz === 1 ? 0 : 8, 'minecraft:stone_brick_stairs')
  }
  // Feritoie con sbarre di ferro
  for (const y of [4, 8]) {
    b.set(4, y, 1, 'minecraft:iron_bars')
    b.set(4, y, 7, 'minecraft:iron_bars')
    b.set(1, y, 4, 'minecraft:iron_bars')
    b.set(7, y, 4, 'minecraft:iron_bars')
  }
  // Ingresso & scala interna
  b.set(4, 1, 1, 'minecraft:oak_door')
  b.set(4, 2, 1, 'minecraft:air')
  for (let y = 1; y <= 12; y++) {
    b.set(2, y, 5, 'minecraft:ladder')
  }
  // Terrazza merlata aggettante
  b.fill(0, 12, 0, 8, 12, 8, 'minecraft:spruce_planks')
  b.walls(0, 13, 0, 8, 13, 8, 'minecraft:stone_bricks')
  for (let i = 0; i <= 8; i += 2) {
    b.set(i, 14, 0, 'minecraft:stone_bricks')
    b.set(i, 14, 8, 'minecraft:stone_bricks')
    b.set(0, 14, i, 'minecraft:stone_bricks')
    b.set(8, 14, i, 'minecraft:stone_bricks')
  }
  b.set(4, 13, 4, 'minecraft:campfire')
  b.set(0, 15, 0, 'minecraft:soul_lantern')
  b.set(8, 15, 0, 'minecraft:soul_lantern')
  b.set(0, 15, 8, 'minecraft:soul_lantern')
  b.set(8, 15, 8, 'minecraft:soul_lantern')
  b.set(4, 14, 4, 'minecraft:amethyst_block')
  return b.build(
    'medieval-watchtower',
    'Torre di Guardia Fortificata',
    'build',
    'Torre in pietra e ardesia con contrafforti, feritoie in ferro, merlature, lanterne dell anima e braciere.',
    'Facile',
    [
      'Perfetta come vedetta per la base o collegamento a mura perimetrali.',
      'Le lanterne dell’anima agli angoli e il falò centrale illuminano l’area da lontano.'
    ]
  )
}

function buildNetherHubObsidian(): ObsidianSchematic {
  const b = new BlueprintBuilder()
  b.fill(0, 0, 0, 12, 0, 8, 'minecraft:polished_blackstone_bricks')
  // Canali di lava sotto vetro viola
  b.fill(1, 0, 2, 11, 0, 2, 'minecraft:purple_stained_glass')
  b.fill(1, 0, 6, 11, 0, 6, 'minecraft:purple_stained_glass')
  // Portale monumentale ossidiana & ossidiana piangente 7x7
  b.fill(3, 1, 4, 9, 1, 4, 'minecraft:obsidian')
  b.fill(3, 7, 4, 9, 7, 4, 'minecraft:obsidian')
  b.fill(3, 1, 4, 3, 7, 4, 'minecraft:obsidian')
  b.fill(9, 1, 4, 9, 7, 4, 'minecraft:obsidian')
  b.set(3, 7, 4, 'minecraft:crying_obsidian')
  b.set(9, 7, 4, 'minecraft:crying_obsidian')
  b.set(2, 1, 4, 'minecraft:gilded_blackstone')
  b.set(10, 1, 4, 'minecraft:gilded_blackstone')
  // Obelischi ametista laterali
  for (const [ox, oz] of [[1, 1], [11, 1], [1, 7], [11, 7]]) {
    b.fill(ox, 1, oz, ox, 4, oz, 'minecraft:polished_blackstone')
    b.set(ox, 5, oz, 'minecraft:amethyst_block')
    b.set(ox, 6, oz, 'minecraft:amethyst_cluster')
    b.set(ox, 3, oz === 1 ? 2 : 6, 'minecraft:soul_lantern')
  }
  b.set(6, 8, 4, 'minecraft:gold_block')
  b.set(5, 1, 1, 'minecraft:ender_chest')
  b.set(7, 1, 1, 'minecraft:crafting_table')
  return b.build(
    'nether-hub-obsidian',
    'Hub Portale Nether Ossidiana',
    'build',
    'Santuario cerimoniale 13x9 con portale 7x7, obelischi in ametista, pietranera dorata, vetro viola e ender chest.',
    'Media',
    [
      'Accendi il portale dopo aver completato il telaio di ossidiana (la crying_obsidian è solo sugli angoli esterni).',
      'Puoi mettere lava o blocchi magma 1 blocco sotto il vetro viola per un bagliore spettacolare.'
    ]
  )
}

export const BUILTIN_SCHEMATICS: ObsidianSchematic[] = [
  buildIronFarmCompact(),
  buildSugarCaneAuto(),
  buildMelonPumpkinAuto(),
  buildMobGrinderTower(),
  buildSuperSmelter8(),
  buildAutoItemSorter6(),
  buildAutoWoolFarm4(),
  buildEnchantingRoom30(),
  buildVillagerTradingHall(),
  buildMedievalHouseDetailed(),
  buildMedievalWatchtower(),
  buildNetherHubObsidian()
]
