import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import type { ObsidianSchematic } from '../../../src/types/client'

// Minimal binary NBT reader supporting Sponge Schematic (.schem v2/v3) files
class NbtReader {
  private buf: Buffer
  private pos = 0

  constructor(buf: Buffer) {
    this.buf = buf
  }

  private u8(): number {
    return this.buf.readUInt8(this.pos++)
  }
  private i16(): number {
    const v = this.buf.readInt16BE(this.pos)
    this.pos += 2
    return v
  }
  private u16(): number {
    const v = this.buf.readUInt16BE(this.pos)
    this.pos += 2
    return v
  }
  private i32(): number {
    const v = this.buf.readInt32BE(this.pos)
    this.pos += 4
    return v
  }
  private i64(): bigint {
    const v = this.buf.readBigInt64BE(this.pos)
    this.pos += 8
    return v
  }
  private f32(): number {
    const v = this.buf.readFloatBE(this.pos)
    this.pos += 4
    return v
  }
  private f64(): number {
    const v = this.buf.readDoubleBE(this.pos)
    this.pos += 8
    return v
  }
  private str(): string {
    const len = this.u16()
    const out = this.buf.subarray(this.pos, this.pos + len).toString('utf8')
    this.pos += len
    return out
  }

  private readPayload(type: number): unknown {
    switch (type) {
      case 0:
        return null
      case 1:
        return this.buf.readInt8(this.pos++)
      case 2:
        return this.i16()
      case 3:
        return this.i32()
      case 4:
        return this.i64()
      case 5:
        return this.f32()
      case 6:
        return this.f64()
      case 7: {
        const len = this.i32()
        const arr = this.buf.subarray(this.pos, this.pos + len)
        this.pos += len
        return Buffer.from(arr)
      }
      case 8:
        return this.str()
      case 9: {
        const elemType = this.u8()
        const len = this.i32()
        const list: unknown[] = []
        for (let i = 0; i < len; i++) {
          list.push(this.readPayload(elemType))
        }
        return list
      }
      case 10: {
        const obj: Record<string, unknown> = {}
        while (this.pos < this.buf.length) {
          const t = this.u8()
          if (t === 0) break
          const name = this.str()
          obj[name] = this.readPayload(t)
        }
        return obj
      }
      case 11: {
        const len = this.i32()
        const arr: number[] = []
        for (let i = 0; i < len; i++) arr.push(this.i32())
        return arr
      }
      case 12: {
        const len = this.i32()
        const arr: bigint[] = []
        for (let i = 0; i < len; i++) arr.push(this.i64())
        return arr
      }
      default:
        throw new Error(`Tag NBT non supportato: ${type}`)
    }
  }

  public readRoot(): Record<string, unknown> {
    const type = this.u8()
    if (type !== 10) {
      throw new Error('Root NBT non valido')
    }
    this.str() // root name
    return this.readPayload(10) as Record<string, unknown>
  }
}

function readVarInts(buf: Buffer): number[] {
  const out: number[] = []
  let i = 0
  while (i < buf.length) {
    let val = 0
    let shift = 0
    while (true) {
      if (i >= buf.length) break
      const b = buf[i++]
      val |= (b & 0x7f) << shift
      if ((b & 0x80) === 0) break
      shift += 7
      if (shift > 35) break
    }
    out.push(val)
  }
  return out
}

function colorForBlockId(blockId: string): string {
  const s = blockId.toLowerCase()
  if (s.includes('obsidian')) return '#2D1B4E'
  if (s.includes('gold')) return '#F6D03D'
  if (s.includes('diamond')) return '#38BDF8'
  if (s.includes('emerald')) return '#10B981'
  if (s.includes('red') || s.includes('crimson') || s.includes('lava')) return '#EF4444'
  if (s.includes('blue') || s.includes('water') || s.includes('lapis')) return '#3B82F6'
  if (s.includes('green') || s.includes('lime') || s.includes('moss') || s.includes('leaf')) return '#22C55E'
  if (s.includes('purple') || s.includes('amethyst') || s.includes('magenta')) return '#A855F7'
  if (s.includes('pink') || s.includes('cherry')) return '#F472B6'
  if (s.includes('yellow') || s.includes('glow') || s.includes('lantern')) return '#FACC15'
  if (s.includes('orange') || s.includes('copper') || s.includes('terracotta')) return '#F97316'
  if (s.includes('glass')) return '#A5F3FC'
  if (s.includes('white') || s.includes('quartz') || s.includes('snow')) return '#E5E7EB'
  if (s.includes('black') || s.includes('coal') || s.includes('basalt')) return '#27272A'
  if (s.includes('spruce') || s.includes('dark_oak')) return '#6B4F30'
  if (s.includes('oak') || s.includes('wood') || s.includes('plank') || s.includes('log')) return '#A2824E'
  if (s.includes('sand')) return '#D8CB9B'
  return '#8E9299'
}

export function importSchematicFile(filePath: string): ObsidianSchematic {
  const ext = path.extname(filePath).toLowerCase()
  const baseName = path.basename(filePath, ext)
  const raw = fs.readFileSync(filePath)

  if (ext === '.json') {
    const parsed = JSON.parse(raw.toString('utf8')) as Partial<ObsidianSchematic>
    if (
      !parsed ||
      !Array.isArray(parsed.palette) ||
      !Array.isArray(parsed.blocks) ||
      typeof parsed.width !== 'number'
    ) {
      throw new Error('File JSON schematica non valido.')
    }
    return {
      id: `imp-${Date.now()}`,
      name: parsed.name || baseName,
      category: 'imported',
      description: parsed.description || `Importato da ${path.basename(filePath)}`,
      width: parsed.width,
      height: typeof parsed.height === 'number' ? parsed.height : 1,
      length: typeof parsed.length === 'number' ? parsed.length : 1,
      palette: parsed.palette,
      paletteColors:
        Array.isArray(parsed.paletteColors) && parsed.paletteColors.length === parsed.palette.length
          ? parsed.paletteColors
          : parsed.palette.map(colorForBlockId),
      blocks: parsed.blocks,
      updatedAt: Date.now()
    }
  }

  if (ext === '.schem') {
    let data = raw
    if (raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b) {
      data = zlib.gunzipSync(raw)
    }
    const root = new NbtReader(data).readRoot()
    // Sponge v3 wraps inside root.Schematic
    const schem = (root.Schematic && typeof root.Schematic === 'object'
      ? root.Schematic
      : root) as Record<string, unknown>

    const width = Number(schem.Width ?? 0)
    const height = Number(schem.Height ?? 0)
    const length = Number(schem.Length ?? 0)
    if (width <= 0 || height <= 0 || length <= 0) {
      throw new Error('Dimensioni schematica .schem non valide.')
    }

    // Support both v2 (Palette + BlockData) and v3 (Blocks.Palette + Blocks.Data)
    const blocksCompound =
      schem.Blocks && typeof schem.Blocks === 'object'
        ? (schem.Blocks as Record<string, unknown>)
        : schem
    const rawPalette = (blocksCompound.Palette ?? {}) as Record<string, unknown>
    const rawData = (blocksCompound.Data ?? blocksCompound.BlockData) as Buffer | undefined
    if (!rawData || !Buffer.isBuffer(rawData)) {
      throw new Error('Dati blocchi mancanti nel file .schem.')
    }

    const indexToBlock = new Map<number, string>()
    for (const [k, v] of Object.entries(rawPalette)) {
      const cleanId = k.split('[')[0].trim()
      indexToBlock.set(Number(v), cleanId)
    }

    const varInts = readVarInts(rawData)
    const palette: string[] = []
    const paletteColors: string[] = []
    const palMap = new Map<string, number>()
    const blocks: [number, number, number, number][] = []

    const maxBlocks = Math.min(varInts.length, width * height * length)
    for (let idx = 0; idx < maxBlocks; idx++) {
      const rawId = varInts[idx]
      const bid = indexToBlock.get(rawId)
      if (!bid || bid === 'minecraft:air' || bid === 'minecraft:cave_air' || bid === 'minecraft:void_air') {
        continue
      }
      const x = idx % width
      const z = Math.floor(idx / width) % length
      const y = Math.floor(idx / (width * length))
      let pIdx = palMap.get(bid)
      if (pIdx === undefined) {
        pIdx = palette.length
        palette.push(bid)
        paletteColors.push(colorForBlockId(bid))
        palMap.set(bid, pIdx)
      }
      blocks.push([x, y, z, pIdx])
      if (blocks.length >= 25000) break // keep hologram snappy
    }

    return {
      id: `schem-${Date.now()}`,
      name: baseName,
      category: 'imported',
      description: `Sponge .schem (${width}x${height}x${length}, ${blocks.length} blocchi)`,
      width,
      height,
      length,
      palette,
      paletteColors,
      blocks,
      updatedAt: Date.now()
    }
  }

  throw new Error('Formato non supportato. Usa file .schem oppure .json.')
}
