const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const OUT_DIR = path.resolve(
  __dirname,
  '..',
  'mod',
  'obsidian-social',
  'src',
  'main',
  'resources',
  'assets',
  'obsidian_social',
  'textures',
  'cosmetics'
)

const UI_OUT_DIR = path.resolve(
  __dirname,
  '..',
  'mod',
  'obsidian-social',
  'src',
  'main',
  'resources',
  'assets',
  'obsidian_social',
  'textures',
  'ui'
)

const BRAND_BG_PATH = path.resolve(__dirname, '..', 'src', 'assets', 'brand', 'background-obs.png')

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const tb = Buffer.from(type, 'ascii')
  const cb = Buffer.alloc(4)
  cb.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0)
  return Buffer.concat([len, tb, data, cb])
}

function writePng(fileName, w, h, pixelFn, targetDir = OUT_DIR) {
  const raw = Buffer.alloc(h * (1 + w * 4))
  for (let y = 0; y < h; y++) {
    const row = y * (1 + w * 4)
    raw[row] = 0
    const v = y / (h - 1)
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1)
      const [r, g, b, a] = pixelFn(u, v, x, y)
      const idx = row + 1 + x * 4
      raw[idx] = Math.max(0, Math.min(255, Math.round(r)))
      raw[idx + 1] = Math.max(0, Math.min(255, Math.round(g)))
      raw[idx + 2] = Math.max(0, Math.min(255, Math.round(b)))
      raw[idx + 3] = Math.max(0, Math.min(255, Math.round(a)))
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
  fs.writeFileSync(path.join(targetDir, fileName), png)
}

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })

  // 1. wing_feather.png (128x128) — Sculpted individual feather with central quill, fine diagonal barbs & soft oval alpha
  writePng('wing_feather.png', 128, 128, (u, v) => {
    const dx = (u - 0.5) * 2.0
    // Tapered feather silhouette: narrow base, wide mid-upper, pointed tip
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * 0.88 + (1.0 - v) * 0.12
    const normX = Math.abs(dx) / Math.max(0.04, widthProfile)
    if (normX > 1.0 || v < 0.02 || v > 0.99) return [0, 0, 0, 0]

    // Central quill shaft (rachis)
    if (Math.abs(dx) < 0.045 * (1.15 - v * 0.6)) {
      const shaftShade = 235 + (1.0 - v) * 20
      return [shaftShade, shaftShade, 255, 255]
    }

    // Diagonal micro-barbs radiating from central shaft
    const barbCoord = (v * 34.0 - Math.abs(dx) * 14.0)
    const barbWave = 0.5 + 0.5 * Math.sin(barbCoord * Math.PI * 2.0)
    const barbGap = normX > 0.82 && Math.sin(barbCoord * 3.1) > 0.72 ? 0.35 : 1.0

    const tipGlow = Math.pow(v, 1.8) * 35
    const centerBright = (1.0 - normX * 0.38) * 215 + barbWave * 28 + tipGlow
    const alpha = Math.min(255, (1.0 - Math.pow(normX, 3.2)) * 255 * barbGap)
    return [centerBright, centerBright, Math.min(255, centerBright + 12), alpha]
  })

  // 2. wing_dragon.png (128x128) — Leathery scaled dragon membrane with branching glowing veins & scalloped trailing edge
  writePng('wing_dragon.png', 128, 128, (u, v, x, y) => {
    // Scalloped bat/dragon wing arches along bottom edge (v -> 1)
    const archPhase = Math.abs(Math.sin(u * Math.PI * 3.0))
    const maxV = 0.76 + archPhase * 0.22
    if (v > maxV) return [0, 0, 0, 0]

    // Hexagonal scale pattern
    const sx = u * 26.0 + (Math.floor(v * 26.0) % 2) * 0.5
    const sy = v * 26.0
    const fx = sx - Math.floor(sx) - 0.5
    const fy = sy - Math.floor(sy) - 0.5
    const scaleDist = Math.hypot(fx, fy)
    const scaleShade = scaleDist < 0.42 ? 1.06 : 0.84

    // Branching energy veins from top bone ribs
    const ribDist = Math.abs(((u * 3.0) % 1.0) - 0.5)
    const vein = Math.exp(-Math.pow(ribDist * 11.0 + Math.sin(v * 14.0) * 0.6, 2))
    const edgeGlow = Math.max(0, 1.0 - (maxV - v) * 18.0)

    const base = (135 + (1.0 - v) * 45) * scaleShade + hash2(x, y) * 10
    const boost = Math.min(255, base + vein * 95 + edgeGlow * 85)
    const alpha = Math.min(250, 215 + vein * 40)
    return [boost, boost * 0.92 + vein * 30, Math.min(255, boost + 18), alpha]
  })

  // 3. wing_cyber.png (128x128) — Holographic tech blade with hex grid, circuit lines & beveled energy rim
  writePng('wing_cyber.png', 128, 128, (u, v) => {
    // Sleek angled sci-fi blade cutout
    const topEdge = u * 0.18
    const botEdge = 0.92 - u * 0.28
    if (v < topEdge || v > botEdge) return [0, 0, 0, 0]

    const localV = (v - topEdge) / Math.max(0.05, botEdge - topEdge)
    const rim = localV < 0.12 || localV > 0.88 || u < 0.05 || u > 0.94

    // Tech circuit lines
    const gridX = Math.abs(((u * 12.0) % 1.0) - 0.5) < 0.06
    const gridY = Math.abs(((localV * 6.0) % 1.0) - 0.5) < 0.07
    const trace = (gridX && localV > 0.25 && localV < 0.75) || (gridY && u > 0.15 && u < 0.85)

    if (rim) return [245, 252, 255, 245]
    if (trace) return [210, 245, 255, 225]
    const core = 135 + Math.sin(u * 10.0) * 20
    return [core, core + 15, core + 30, 175]
  })

  // 4. metal_gold.png (64x64) — Brushed engraved royal gold with rivets & filigree bands
  writePng('metal_gold.png', 64, 64, (u, v, x, y) => {
    const spec = Math.pow(0.5 + 0.5 * Math.sin((u * 2.0 + v) * Math.PI * 2.0), 2.2)
    const border = v < 0.12 || v > 0.88
    const filigree = Math.abs(Math.sin(u * Math.PI * 8.0) * 0.18 + 0.5 - v) < 0.07
    const noise = (hash2(x, y) - 0.5) * 14
    let r = 218 + spec * 37 + noise
    let g = 162 + spec * 58 + noise
    let b = 28 + spec * 65
    if (border || filigree) {
      r += 24
      g += 28
      b += 35
    }
    return [r, g, b, 255]
  })

  // 5. horn_obsidian.png (64x64) — Ribbed volcanic horn ridges with glowing magma crevices
  writePng('horn_obsidian.png', 64, 64, (u, v, x, y) => {
    // v=0 is base, v=1 is glowing tip
    const ring = 0.5 + 0.5 * Math.sin(v * Math.PI * 18.0 + Math.sin(u * Math.PI * 4.0) * 0.5)
    const magma = Math.pow(v, 2.1) * 0.85 + (1.0 - ring) * 0.35 * v
    const grain = (hash2(x, y) - 0.5) * 10
    const r = 34 + ring * 26 + magma * 215 + grain
    const g = 16 + ring * 14 + magma * 52 + grain
    const b = 38 + ring * 24 + magma * 75 + grain
    return [r, g, b, 255]
  })

  // 6. halo_rune.png (64x64) — Luminous arcane energy ring with bright core & rune notches
  writePng('halo_rune.png', 64, 64, (u, v) => {
    const core = Math.exp(-Math.pow((v - 0.5) * 4.2, 2))
    const glyph = Math.sin(u * Math.PI * 16.0) > 0.35 && Math.abs(v - 0.5) < 0.24 ? 35 : 0
    const val = 165 + core * 90 + glyph
    return [val, val, 255, Math.min(255, 175 + core * 80)]
  })

  // 7. crystal_facet.png (64x64) — Faceted gemstone texture with internal refraction highlights
  writePng('crystal_facet.png', 64, 64, (u, v) => {
    const diag1 = Math.abs(u - v)
    const diag2 = Math.abs(u + v - 1.0)
    const edge = Math.min(Math.min(u, 1.0 - u), Math.min(v, 1.0 - v))
    const facet = diag1 < 0.06 || diag2 < 0.06 || edge < 0.07 ? 52 : 0
    const grad = 165 + (1.0 - v) * 55 + facet
    return [grad, grad, 255, 238]
  })

  // 8. fabric_weave.png (64x64) — Detailed woven cloth with micro-threads & stitched border
  writePng('fabric_weave.png', 64, 64, (u, v, x, y) => {
    const weave = ((x + y) % 2 === 0 ? 10 : -8) + ((x % 4 === 0 || y % 4 === 0) ? 6 : 0)
    const stitch = (v < 0.1 || v > 0.9) && x % 4 < 2 ? 38 : 0
    const base = 205 + weave + stitch
    return [base, base, base, 255]
  })

  // 9. pet_scales.png (64x64) — Detailed miniature obsidian dragon scales
  writePng('pet_scales.png', 64, 64, (u, v, x, y) => {
    const sx = u * 12.0 + (Math.floor(v * 12.0) % 2) * 0.5
    const sy = v * 12.0
    const d = Math.hypot(sx - Math.floor(sx) - 0.5, sy - Math.floor(sy) - 0.5)
    const rim = d > 0.36 && d < 0.48
    const shade = rim ? 0.72 : 1.08 - d * 0.35
    const n = (hash2(x, y) - 0.5) * 8
    return [46 * shade + n, 30 * shade + n, 82 * shade + (rim ? 25 : 0) + n, 255]
  })

  // 10. pet_tech.png (64x64) — Brushed sci-fi titanium hull panels & vents
  writePng('pet_tech.png', 64, 64, (u, v, x, y) => {
    const seam = Math.abs(u - 0.5) < 0.025 || Math.abs(v - 0.5) < 0.025
    const vent = u > 0.25 && u < 0.75 && v > 0.62 && v < 0.82 && y % 3 === 0
    const brush = Math.sin(u * Math.PI * 2.0) * 18 + (hash2(x, 1) - 0.5) * 8
    if (seam || vent) return [18, 24, 38, 255]
    return [52 + brush, 64 + brush, 92 + brush, 255]
  })

  // 10b. armor_plate.png (64x64) — Neutral HD brushed steel, tint-ready for every armor material
  writePng('armor_plate.png', 64, 64, (u, v, x, y) => {
    const edge = Math.min(Math.min(u, 1.0 - u), Math.min(v, 1.0 - v))
    const seamV = Math.abs(((v * 2.0) % 1.0) - 0.5) < 0.028
    const seamU = Math.abs(((u * 2.0) % 1.0) - 0.5) < 0.020
    const stud =
      Math.hypot(u - 0.16, v - 0.18) < 0.045 ||
      Math.hypot(u - 0.84, v - 0.18) < 0.045 ||
      Math.hypot(u - 0.16, v - 0.82) < 0.045 ||
      Math.hypot(u - 0.84, v - 0.82) < 0.045
    const brush = Math.sin(u * Math.PI * 2.0) * 5 + (hash2(x, 1) - 0.5) * 7
    let val = 247 + brush
    if (edge < 0.045) val -= 36
    else if (edge < 0.085) val += 8
    if (seamV) val -= 26
    if (seamU) val -= 14
    if (stud) val -= 30
    return [val, val, val, 255]
  })

  // 10c. armor_chain.png (64x64) — Neutral interlocking chainmail rings
  writePng('armor_chain.png', 64, 64, (u, v, x, y) => {
    const sx = u * 10.0 + (Math.floor(v * 10.0) % 2) * 0.5
    const sy = v * 10.0
    const d = Math.hypot((sx % 1.0) - 0.5, (sy % 1.0) - 0.5)
    const ring = d > 0.30 && d < 0.45
    const shade = (Math.floor(sy) % 2 === 0 ? 1.06 : 1.0)
    const val = (ring ? 252 : 150) * shade + (hash2(x, y) - 0.5) * 6
    return [val, val, val, 255]
  })

  // 10d. armor_leather.png (64x64) — Neutral stitched leather grain
  writePng('armor_leather.png', 64, 64, (u, v, x, y) => {
    const grain = Math.sin(u * Math.PI * 10.0 + v * 3.0) * 3 + (hash2(x * 2, y * 2) - 0.5) * 8
    const stitchRow =
      (Math.abs(v - 0.08) < 0.02 || Math.abs(v - 0.92) < 0.02) && Math.floor(u * 32.0) % 3 === 0
    const stitchCol =
      (Math.abs(u - 0.08) < 0.025 || Math.abs(u - 0.92) < 0.025) && Math.floor(v * 32.0) % 3 === 0
    let val = 242 + grain
    if (stitchRow || stitchCol) val -= 55
    else if (Math.min(Math.min(u, 1.0 - u), Math.min(v, 1.0 - v)) < 0.035) val -= 18
    return [val, val, val, 255]
  })

  // 10e. 7 Model Foundry 32x32 4-Quadrant Voxel Pixel-Art Atlases (16x16 per quadrant, Nearest-Neighbor crisp)
  // Quadrants: (0,0)=Main Bevel Plate, (1,0)=Dark Trim/Visor/Straps, (0,1)=Ornate Chest/Leg Pattern, (1,1)=Signature Accent
  const writeArmorAtlas = (fileName, drawQuadrantPx) => {
    writePng(fileName, 32, 32, (_u, _v, x, y) => {
      const qx = x >= 16 ? 1 : 0
      const qy = y >= 16 ? 1 : 0
      const lx = x & 15
      const ly = y & 15
      const rgb = drawQuadrantPx(qx, qy, lx, ly)
      return [rgb[0], rgb[1], rgb[2], rgb.length > 3 ? rgb[3] : 255]
    })
  }

  // 1) GOLD — Imperial Sun-Templar (rich gold plates, bronze dark trim, crimson royal skirt w/ gold border)
  writeArmorAtlas('armor_mf_gold.png', (qx, qy, lx, ly) => {
    const edge = lx === 0 || ly === 0 || lx === 15 || ly === 15
    const inner = lx === 1 || ly === 1 || lx === 14 || ly === 14
    const topLeft = lx === 1 || ly === 1
    if (qx === 0 && qy === 0) {
      if (lx === 0 || ly === 0) return [248, 212, 108]
      if (lx === 15 || ly === 15) return [138, 76, 20]
      if ((lx === 3 || lx === 12) && (ly === 3 || ly === 12)) return [254, 232, 146]
      const band = ly === 5 || ly === 10
      if (band) return [194, 120, 32]
      const n = ((lx * 7 + ly * 13) % 5) - 2
      return [230 + n * 4, 158 + n * 4, 48 + n * 2]
    }
    if (qx === 1 && qy === 0) {
      if (lx === 0 || ly === 0) return [184, 108, 26]
      if (lx === 15 || ly === 15) return [92, 46, 12]
      if (ly % 4 === 0) return [164, 92, 22]
      return [128, 66, 16]
    }
    if (qx === 0 && qy === 1) {
      if (edge) return topLeft ? [246, 204, 92] : [132, 70, 18]
      const diag = Math.abs(lx - 7.5) + Math.abs(ly - 7.5)
      if (diag >= 4 && diag <= 5.5) return [252, 222, 122]
      if (diag < 3) return [255, 240, 178]
      if (ly % 5 === 0) return [168, 94, 24]
      return [222, 146, 42]
    }
    // (1,1): Royal Crimson Skirt Cloth + Bright Gold Border Frame
    if (edge) return [244, 196, 78]
    if (inner) return [214, 140, 38]
    const stripe = (lx + ly) % 6 === 0
    return stripe ? [154, 34, 48] : [184, 42, 54]
  })

  // 2) DIAMOND — Frost-Arcane Crystal Knight (glacial cyan plates, deep teal etched bands, pale ice crystal)
  writeArmorAtlas('armor_mf_diamond.png', (qx, qy, lx, ly) => {
    const edge = lx === 0 || ly === 0 || lx === 15 || ly === 15
    if (qx === 0 && qy === 0) {
      if (lx === 0 || ly === 0) return [142, 236, 246]
      if (lx === 15 || ly === 15) return [32, 92, 114]
      const facet = (lx === 4 || lx === 11) && ly > 2 && ly < 13
      if (facet) return [104, 208, 224]
      const n = ((lx * 5 + ly * 11) % 4) * 5
      return [62 + n, 164 + n, 186 + n]
    }
    if (qx === 1 && qy === 0) {
      if (lx === 0 || ly === 0) return [64, 152, 174]
      if (lx === 15 || ly === 15) return [16, 44, 62]
      const rune = (lx === 4 || lx === 11) || (ly === 7 || ly === 8)
      return rune ? [88, 198, 218] : [26, 72, 94]
    }
    if (qx === 0 && qy === 1) {
      if (edge) return (lx === 0 || ly === 0) ? [126, 224, 236] : [22, 66, 86]
      const isStep = (ly >= 3 && ly <= 5) || (ly >= 10 && ly <= 12) || (lx >= 6 && lx <= 9)
      return isStep ? [102, 212, 228] : [30, 84, 108]
    }
    // (1,1): Translucent-look Pale Ice Frost Crystal
    if (lx === 0 || ly === 0) return [218, 252, 255]
    if (lx === 15 || ly === 15) return [68, 174, 194]
    const glint = (lx + ly) < 10
    return glint ? [184, 244, 252] : [126, 224, 238]
  })

  // 3) LEATHER — Ranger Pathfinder (neutral grayscale shaded leather for seamless dye + crisp silver steel buckle)
  writeArmorAtlas('armor_mf_leather.png', (qx, qy, lx, ly) => {
    if (qx === 0 && qy === 0) {
      if (lx === 0 || ly === 0) return [238, 238, 238]
      if (lx === 15 || ly === 15) return [132, 132, 132]
      const stitch = (lx === 2 || lx === 13 || ly === 2 || ly === 13) && ((lx + ly) % 2 === 0)
      if (stitch) return [252, 252, 252]
      const grain = ((lx * 13 + ly * 7) % 5) * 6
      return [186 + grain, 186 + grain, 186 + grain]
    }
    if (qx === 1 && qy === 0) {
      if (lx === 0 || ly === 0) return [176, 176, 176]
      if (lx === 15 || ly === 15) return [84, 84, 84]
      const stitch = (ly === 2 || ly === 13) && (lx % 2 === 0)
      return stitch ? [210, 210, 210] : [118, 118, 118]
    }
    if (qx === 0 && qy === 1) {
      if (lx === 0 || ly === 0) return [236, 236, 236]
      if (lx === 15 || ly === 15) return [124, 124, 124]
      const seam = lx === 7 || lx === 8 || ly === 7 || ly === 8
      if (seam) return [142, 142, 142]
      const stitch = (lx === 5 || lx === 10) && (ly % 2 === 0)
      return stitch ? [246, 246, 246] : [192, 192, 192]
    }
    // (1,1): Silver / Steel Belt Buckle (outer bright metallic frame + dark center slot)
    const isCenter = lx >= 5 && lx <= 10 && ly >= 5 && ly <= 10
    if (isCenter) return [52, 66, 82]
    if (lx === 0 || ly === 0 || lx === 4 || ly === 4) return [234, 242, 250]
    if (lx === 15 || ly === 15 || lx === 11 || ly === 11) return [126, 144, 162]
    return [186, 204, 222]
  })

  // 4) IRON — Medieval Great-Helm Knight (crisp forged steel bevels, dark visor slits, bright chevron trim)
  writeArmorAtlas('armor_mf_iron.png', (qx, qy, lx, ly) => {
    if (qx === 0 && qy === 0) {
      if (lx === 0 || ly === 0) return [228, 232, 240]
      if (lx === 15 || ly === 15) return [102, 108, 120]
      if ((lx === 2 || lx === 13) && (ly === 2 || ly === 13)) return [242, 246, 252]
      const n = ((lx * 9 + ly * 5) % 4) * 5
      return [168 + n, 174 + n, 186 + n]
    }
    if (qx === 1 && qy === 0) {
      // Slotted visor / dark steel recess
      if (lx === 0 || ly === 0) return [142, 148, 160]
      if (lx === 15 || ly === 15) return [42, 46, 54]
      const slit = (ly >= 5 && ly <= 10) && ((lx >= 2 && lx <= 4) || (lx >= 7 && lx <= 8) || (lx >= 11 && lx <= 13))
      return slit ? [22, 24, 30] : [92, 98, 110]
    }
    if (qx === 0 && qy === 1) {
      if (lx === 0 || ly === 0) return [218, 224, 234]
      if (lx === 15 || ly === 15) return [96, 102, 114]
      const chev = Math.abs(Math.abs(lx - 7.5) - (ly * 0.65)) < 1.6
      return chev ? [226, 232, 242] : [144, 150, 164]
    }
    // (1,1): Bright Polished Bevel Steel & Scroll Trim
    if (lx === 0 || ly === 0) return [248, 250, 255]
    if (lx === 15 || ly === 15) return [136, 142, 154]
    return [212, 218, 230]
  })

  // 5) NETHERITE — Volcanic Basalt Warlord (deep charcoal basalt bevels, obsidian trim, molten-gold/amber inlay)
  writeArmorAtlas('armor_mf_netherite.png', (qx, qy, lx, ly) => {
    if (qx === 0 && qy === 0) {
      if (lx === 0 || ly === 0) return [104, 92, 108]
      if (lx === 15 || ly === 15) return [32, 26, 36]
      const crack = ((lx + ly * 2) % 9 === 0) && (lx > 2 && lx < 13)
      if (crack) return [42, 34, 48]
      const n = ((lx * 7 + ly * 11) % 4) * 4
      return [68 + n, 58 + n, 72 + n]
    }
    if (qx === 1 && qy === 0) {
      if (lx === 0 || ly === 0) return [76, 64, 80]
      if (lx === 15 || ly === 15) return [20, 16, 24]
      return [40, 32, 46]
    }
    if (qx === 0 && qy === 1) {
      if (lx === 0 || ly === 0) return [108, 94, 110]
      if (lx === 15 || ly === 15) return [28, 22, 32]
      const goldLine = (ly === 4 || ly === 11) && (lx >= 3 && lx <= 12)
      if (goldLine) return [218, 146, 48]
      return [56, 46, 62]
    }
    // (1,1): Forged Molten-Gold / Ember Warlord Trim
    if (lx === 0 || ly === 0) return [252, 206, 98]
    if (lx === 15 || ly === 15) return [142, 74, 18]
    const glow = (lx >= 5 && lx <= 10 && ly >= 5 && ly <= 10)
    return glow ? [246, 182, 64] : [206, 126, 34]
  })

  // 6) CHAINMAIL — Riveted Vanguard Mail & Brigandine (pixelated interlocking mail rings, riveted steel, stitched leather straps)
  writeArmorAtlas('armor_mf_chainmail.png', (qx, qy, lx, ly) => {
    if (qx === 0 && qy === 0) {
      const rx = lx & 3
      const ry = ly & 3
      const isRing = (rx === 0 || ry === 0) || (rx === 2 && ry === 2)
      const isHole = rx === 1 && ry === 1
      if (isHole) return [48, 54, 64]
      if (isRing) return [196, 206, 218]
      return [122, 134, 148]
    }
    if (qx === 1 && qy === 0) {
      // Riveted dark steel trim & nasal guard
      if (lx === 0 || ly === 0) return [176, 186, 198]
      if (lx === 15 || ly === 15) return [52, 58, 68]
      const rivet = (lx === 3 || lx === 12) && (ly === 3 || ly === 12)
      return rivet ? [226, 234, 244] : [96, 106, 120]
    }
    if (qx === 0 && qy === 1) {
      // Brigandine mail + diagonal leather sash strip
      const onStrap = Math.abs(lx - ly) <= 2
      if (onStrap) {
        const rivet = (lx === ly) && (lx % 4 === 0)
        return rivet ? [216, 224, 236] : [112, 70, 44]
      }
      const rx = lx & 3
      const ry = ly & 3
      return (rx === 0 || ry === 0) ? [188, 198, 210] : [114, 126, 140]
    }
    // (1,1): Dark Brown Stitched Leather Belt & Steel Studs
    if (lx === 0 || ly === 0) return [138, 88, 56]
    if (lx === 15 || ly === 15) return [64, 36, 22]
    const stud = (lx === 4 || lx === 11) && (ly === 7 || ly === 8)
    return stud ? [214, 222, 234] : [98, 58, 36]
  })

  // 7) COPPER — Burnished Copper & Oxidized Verdigris Artificer (hammered copper, dark bronze rivets, turquoise patina)
  writeArmorAtlas('armor_mf_copper.png', (qx, qy, lx, ly) => {
    if (qx === 0 && qy === 0) {
      if (lx === 0 || ly === 0) return [242, 154, 108]
      if (lx === 15 || ly === 15) return [126, 54, 32]
      const bolt = (lx === 2 || lx === 13) && (ly === 2 || ly === 13)
      if (bolt) return [252, 188, 142]
      const n = ((lx * 7 + ly * 5) % 4) * 5
      return [198 + n, 104 + n, 64 + n]
    }
    if (qx === 1 && qy === 0) {
      if (lx === 0 || ly === 0) return [168, 82, 48]
      if (lx === 15 || ly === 15) return [72, 32, 18]
      return [116, 52, 30]
    }
    if (qx === 0 && qy === 1) {
      if (lx === 0 || ly === 0) return [238, 146, 98]
      if (lx === 15 || ly === 15) return [114, 48, 28]
      const rib = ly === 5 || ly === 10
      const patina = (lx >= 6 && lx <= 9 && ly >= 6 && ly <= 9)
      if (patina) return [76, 198, 168]
      if (rib) return [142, 64, 38]
      return [196, 102, 62]
    }
    // (1,1): Oxidized Verdigris Turquoise Patina Accent & Goggles Lens
    if (lx === 0 || ly === 0) return [158, 242, 222]
    if (lx === 15 || ly === 15) return [38, 118, 98]
    const glint = lx >= 4 && lx <= 8 && ly >= 4 && ly <= 8
    return glint ? [132, 236, 212] : [72, 192, 164]
  })

  // 11. pet_bee_fur.png (64x64) — Fluffy striped golden-honey & dark-velvet bee fur
  writePng('pet_bee_fur.png', 64, 64, (u, v, x, y) => {
    // v maps along body length: alternating golden honey & dark espresso stripes with fuzzy border
    const fuzz = (hash2(x, y) - 0.5) * 0.05
    const stripeVal = ((v + fuzz) * 5.0) % 1.0
    const isDark = stripeVal > 0.56
    const furNoise = (hash2(x * 2, y * 2) - 0.5) * 22
    if (isDark) {
      return [38 + furNoise * 0.5, 26 + furNoise * 0.5, 44 + furNoise * 0.5, 255]
    }
    return [246 + furNoise, 196 + furNoise, 34 + furNoise * 0.6, 255]
  })

  // 12. pet_slime_gel.png (64x64) — Glossy emerald slime gel with suspended bubbles
  writePng('pet_slime_gel.png', 64, 64, (u, v, x, y) => {
    const gloss = u > 0.12 && u < 0.32 && v > 0.12 && v < 0.28
    const b1 = Math.hypot(u - 0.68, v - 0.35) < 0.07
    const b2 = Math.hypot(u - 0.35, v - 0.72) < 0.055
    const b3 = Math.hypot(u - 0.75, v - 0.74) < 0.045
    const edge = Math.min(Math.min(u, 1.0 - u), Math.min(v, 1.0 - v)) < 0.06
    if (gloss) return [220, 255, 240, 225]
    if (b1 || b2 || b3) return [167, 243, 208, 210]
    const n = (hash2(x, y) - 0.5) * 10
    return [20 + n, 195 + (edge ? 30 : 0) + n, 135 + n, edge ? 210 : 165]
  })

  // 13. thasup_horn.png (64x64) — Deep rich unmistakable royal tha Supreme purple horns (#6D1DB8 -> #7E22CE) with dark-plum contour
  writePng('thasup_horn.png', 64, 64, (u, v, x, y) => {
    const radialSheen = Math.pow(0.5 + 0.5 * Math.cos((u - 0.35) * Math.PI * 2.0), 2.1)
    const tipBright = Math.pow(v, 1.45) * 28
    const rimDark = v < 0.09 ? 0.45 : 1.0
    const inkEdge = Math.abs(u - 0.88) < 0.08 ? 0.52 : 1.0
    const grain = (hash2(x, y) - 0.5) * 5
    const r = (96 + radialSheen * 46 + tipBright + grain) * rimDark * inkEdge
    const g = (12 + radialSheen * 16 + tipBright * 0.28 + grain * 0.3) * rimDark * inkEdge
    const b = (182 + radialSheen * 54 + tipBright * 0.65 + grain) * rimDark * inkEdge
    return [r, g, b, 255]
  })

  // 14. thasup_halo.png (64x64) — Vibrant tha Supreme canary-yellow halo with subtle crisp amber lower edge
  writePng('thasup_halo.png', 64, 64, (u, v) => {
    const core = Math.exp(-Math.pow((v - 0.5) * 3.1, 2))
    const upperSpec = Math.sin(u * Math.PI * 2.0) * 14
    const edgeShade = Math.abs(v - 0.5) > 0.38 ? 0.65 : 1.0
    const r = (246 + core * 9) * edgeShade
    const g = (212 + core * 36 + upperSpec) * edgeShade
    const b = (48 + core * 115) * edgeShade
    return [r, g, b, 255]
  })

  // 15. obsidian_block_pet.png (64x64) — Crying-obsidian basalt cube face with glowing purple crystal veins
  writePng('obsidian_block_pet.png', 64, 64, (u, v, x, y) => {
    const gx = Math.floor(u * 16)
    const gy = Math.floor(v * 16)
    const h = hash2(gx, gy)
    const border = gx === 0 || gy === 0 || gx === 15 || gy === 15
    const vein =
      ((gx + gy) % 7 === 0 && h > 0.42) ||
      (Math.abs(gx - 8) + Math.abs(gy - 8) === 4 && h > 0.32) ||
      (gx >= 5 && gx <= 10 && gy >= 6 && gy <= 9 && (gx + gy) % 3 === 0)
    if (vein) {
      const bright = 0.72 + h * 0.28
      return [178 * bright, 62 * bright, 255 * bright, 255]
    }
    const base = border ? 14 : 22 + h * 22
    return [base + 12, base, base + 26, 255]
  })

  // 16. wing_butterfly.png (128x128) — Iridescent monarch/amethyst butterfly wing with dark velvet veins & glowing spots
  writePng('wing_butterfly.png', 128, 128, (u, v) => {
    // Organic swept butterfly silhouette anchored along u=0.05..0.96, v=0.04..0.95
    const upperEnv = 0.08 + Math.sin(u * Math.PI * 0.92) * 0.88
    const tailDrop = u < 0.35 ? 0.14 * (1 - u / 0.35) : 0
    if (u < 0.04 || v < 0.04 || v > upperEnv + tailDrop || u > 0.97) return [0, 0, 0, 0]

    // Vein lattice radiating from root (0.05, 0.52)
    const dx = u - 0.04
    const dy = v - 0.5
    const ang = Math.atan2(dy, dx)
    const rad = Math.hypot(dx, dy)
    const vein = Math.abs(Math.sin(ang * 7.0)) < 0.14 || rad > 0.84
    const edgeSpot = rad > 0.72 && rad < 0.82 && Math.sin(ang * 14.0) > 0.45

    if (edgeSpot) return [253, 224, 71, 250]
    if (vein) return [28, 12, 48, 245]
    const irid = 0.5 + 0.5 * Math.sin(rad * 6.0 - ang * 2.0)
    const r = 138 + irid * 102
    const g = 38 + irid * 68
    const b = 225 + irid * 30
    return [r, g, b, 232]
  })

  // 17. blade_amethyst.png (64x64) — Crystalline obsidian/amethyst energy weapon blade with razor highlight & glowing runes
  writePng('blade_amethyst.png', 64, 64, (u, v, x, y) => {
    const edge = u < 0.14 || u > 0.86 || v < 0.06
    const fuller = Math.abs(u - 0.5) < 0.09
    const rune = fuller && Math.sin(v * Math.PI * 10.0) > 0.4
    const n = (hash2(x, y) - 0.5) * 10
    if (rune) return [240, 210, 255, 255]
    if (edge) return [225, 195, 255, 255]
    if (fuller) return [126, 34, 206, 255]
    return [46 + n, 24 + n, 78 + n, 255]
  })

  // 18. pet_warden_sculk.png (128x128) — Deep Dark Warden sculk skin with bone rib ridges & glowing cyan flecks
  writePng('pet_warden_sculk.png', 128, 128, (u, v, x, y) => {
    const vein1 = Math.sin(u * 18.0 + Math.sin(v * 14.0) * 1.4)
    const vein2 = Math.cos(v * 20.0 - Math.sin(u * 12.0) * 1.3)
    const sculkFleck = vein1 * vein2 > 0.56
    const n = (hash2(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 14
    const ribBand = Math.abs(v - 0.25) < 0.045 || Math.abs(v - 0.50) < 0.045 || Math.abs(v - 0.75) < 0.045
    const centerSplit = Math.abs(u - 0.5) < 0.075
    if (ribBand && !centerSplit && u > 0.14 && u < 0.86) {
      return [205 + n * 0.5, 198 + n * 0.5, 166 + n * 0.5, 255]
    }
    if (sculkFleck) {
      return [26, 206 + Math.max(0, n), 220 + Math.max(0, n), 255]
    }
    const tendril = Math.abs(vein1 + vein2) < 0.22
    if (tendril) {
      return [10, 32 + n * 0.4, 46 + n * 0.5, 255]
    }
    return [14 + n * 0.6, 54 + n * 0.8, 72 + n, 255]
  })

  // 19. wing_liquid_glass.png (64x64) — Translucent violet-amethyst liquid glass refraction sheet with dark obsidian edge frame
  writePng('wing_liquid_glass.png', 64, 64, (u, v) => {
    const edge = u < 0.08 || u > 0.92 || v < 0.08 || v > 0.92
    if (edge) {
      return [38, 16, 68, 238]
    }
    const diag1 = Math.pow(Math.max(0, Math.sin((u * 3.2 - v * 2.6) * Math.PI)), 6)
    const diag2 = Math.pow(Math.max(0, Math.cos((u * 4.5 + v * 3.0) * Math.PI)), 8)
    const spec = Math.min(1, diag1 * 0.65 + diag2 * 0.45)
    const r = 138 + spec * 105
    const g = 58 + spec * 155
    const b = 232 + spec * 23
    const a = 152 + spec * 72
    return [r, g, b, a]
  })

  // 20. wing_nether_portal.png (64x64) — Swirling crying-obsidian & magenta Nether portal vortex with glowing runes
  writePng('wing_nether_portal.png', 64, 64, (u, v, x, y) => {
    const cx = u - 0.5
    const cy = v - 0.5
    const dist = Math.hypot(cx, cy)
    const ang = Math.atan2(cy, cx)
    const swirl = Math.sin(dist * 22.0 - ang * 3.0) * 0.5 + 0.5
    const vein = Math.pow(Math.max(0, Math.cos(dist * 14.0 + ang * 4.0)), 5)
    const n = (hash2(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 14
    if (dist > 0.45) {
      return [28 + n * 0.3, 10, 46 + n * 0.5, 245]
    }
    const r = 104 + swirl * 92 + vein * 55
    const g = 22 + vein * 95
    const b = 178 + swirl * 68 + vein * 15
    const a = 188 + vein * 55
    return [Math.min(255, r), Math.min(255, g), Math.min(255, b), Math.min(255, a)]
  })

  console.log(`[generate-cosmetic-textures] Generated 20 HD cosmetic textures in ${OUT_DIR}`)

  // Ensure crisp SDF anti-aliased UI assets exist for zero-pixelated liquid-glass UI & Emote Wheel
  fs.mkdirSync(UI_OUT_DIR, { recursive: true })
  if (fs.existsSync(BRAND_BG_PATH)) {
    fs.copyFileSync(BRAND_BG_PATH, path.join(UI_OUT_DIR, 'background_obs.png'))
  }

  const sdRoundedBoxPx = (px, py, cx, cy, hw, hh, r) => {
    const qx = Math.abs(px - cx) - (hw - r)
    const qy = Math.abs(py - cy) - (hh - r)
    const ox = Math.max(qx, 0)
    const oy = Math.max(qy, 0)
    return Math.hypot(ox, oy) + Math.min(Math.max(qx, qy), 0) - r
  }
  const sdSegPx = (px, py, ax, ay, bx, by) => {
    const pax = px - ax
    const pay = py - ay
    const bax = bx - ax
    const bay = by - ay
    const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / Math.max(1e-6, bax * bax + bay * bay)))
    return Math.hypot(pax - bax * h, pay - bay * h)
  }
  const smoothstep01 = (e0, e1, val) => {
    const t = Math.max(0, Math.min(1, (val - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
  }

  // Smooth anti-aliased 9-slice glass card panel (256x256, white-tinted base for flexible color tinting)
  writePng('panel_glass.png', 256, 256, (_u, v, x, y) => {
    const d = sdRoundedBoxPx(x + 0.5, y + 0.5, 128, 128, 120, 120, 26)
    const shadowCov = (1.0 - smoothstep01(0.0, 7.5, Math.max(0, d - 0.5))) * 0.28
    const bodyCov = 1.0 - smoothstep01(-0.85, 0.85, d)
    if (bodyCov <= 0.005) {
      return [10, 6, 22, shadowCov * 255]
    }
    const borderBand = Math.exp(-Math.pow((d + 0.9) / 1.15, 2))
    const sheen = Math.max(0, 1.0 - v * 2.4) * 0.14
    const grad = 1.0 - v * 0.22
    const r = (228 * grad + sheen * 40) * (1 - borderBand * 0.55) + 255 * borderBand * 0.55
    const g = (224 * grad + sheen * 40) * (1 - borderBand * 0.55) + 255 * borderBand * 0.55
    const b = (242 * grad + sheen * 45) * (1 - borderBand * 0.55) + 255 * borderBand * 0.55
    const a = Math.min(1.0, (0.78 + borderBand * 0.22) * bodyCov)
    return [r, g, b, a * 255]
  }, UI_OUT_DIR)

  // Smooth anti-aliased 3-slice frosted stadium glass pill (256x64)
  writePng('pill_glass.png', 256, 64, (_u, v, x, y) => {
    const d = sdRoundedBoxPx(x + 0.5, y + 0.5, 128, 32, 123, 27, 27)
    const glowCov = (1.0 - smoothstep01(0.0, 5.0, Math.max(0, d))) * 0.22
    const bodyCov = 1.0 - smoothstep01(-0.85, 0.85, d)
    if (bodyCov <= 0.005) {
      return [16, 10, 32, glowCov * 255]
    }
    const borderBand = Math.exp(-Math.pow((d + 0.85) / 1.1, 2))
    const upperSpec = Math.max(0, 1.0 - v * 2.7) * 0.26
    const grad = 1.0 - v * 0.35
    const baseR = 46 * grad + upperSpec * 195
    const baseG = 32 * grad + upperSpec * 185
    const baseB = 82 * grad + upperSpec * 235
    const r = baseR * (1 - borderBand) + 225 * borderBand
    const g = baseG * (1 - borderBand) + 208 * borderBand
    const b = baseB * (1 - borderBand) + 255 * borderBand
    const a = Math.min(1.0, (0.78 + borderBand * 0.22) * bodyCov)
    return [r, g, b, a * 255]
  }, UI_OUT_DIR)

  // Smooth anti-aliased 3-slice glowing purple CTA pill (256x64)
  writePng('pill_primary.png', 256, 64, (_u, v, x, y) => {
    const d = sdRoundedBoxPx(x + 0.5, y + 0.5, 128, 32, 122, 26, 26)
    const glowCov = (1.0 - smoothstep01(0.0, 6.0, Math.max(0, d))) * 0.36
    const bodyCov = 1.0 - smoothstep01(-0.85, 0.85, d)
    if (bodyCov <= 0.005) {
      return [147, 51, 234, glowCov * 255]
    }
    const borderBand = Math.exp(-Math.pow((d + 0.85) / 1.1, 2))
    const upperSpec = Math.max(0, 1.0 - v * 2.5) * 0.28
    const baseR = 142 - v * 48 + upperSpec * 110
    const baseG = 70 - v * 36 + upperSpec * 95
    const baseB = 244 - v * 46 + upperSpec * 12
    const r = baseR * (1 - borderBand) + 245 * borderBand
    const g = baseG * (1 - borderBand) + 225 * borderBand
    const b = baseB * (1 - borderBand) + 255 * borderBand
    const a = Math.min(1.0, (0.94 + borderBand * 0.06) * bodyCov)
    return [r, g, b, a * 255]
  }, UI_OUT_DIR)

  // Pure OLED pitch-black (#000000) 16x-supersampled Bezel-Merged Dynamic Island Notch (256x64, 3-slice: 0..64, 64..192, 192..256)
  // Top edge (y=0) merges seamlessly into the PC monitor bezel via C1 concave fillet ears (earR=22, xWall=24, botY=58, botR=26).
  const notchLeftEdgeAtY = (py, botY) => {
    const earR = 22.0
    const xWall = 24.0
    const botR = 26.0
    if (py <= 0) return xWall - earR
    if (py < earR) {
      const dy = earR - py
      return (xWall - earR) + Math.sqrt(Math.max(0, earR * earR - dy * dy))
    }
    if (py <= botY - botR) return xWall
    if (py <= botY) {
      const dy = py - (botY - botR)
      return (xWall + botR) - Math.sqrt(Math.max(0, botR * botR - dy * dy))
    }
    return 9999.0
  }

  writePng('dynamic_notch_black.png', 256, 64, (_u, _v, x, y) => {
    const bodyBotY = 58.0
    let insideHits = 0
    let rimHits = 0
    for (let sy = 0; sy < 4; sy++) {
      const py = y + (sy + 0.5) * 0.25
      if (py <= bodyBotY) {
        const lx = notchLeftEdgeAtY(py, bodyBotY)
        const rx = 256.0 - lx
        const lxInner = notchLeftEdgeAtY(py, bodyBotY - 1.1) + 1.1
        const rxInner = 256.0 - lxInner
        for (let sx = 0; sx < 4; sx++) {
          const px = x + (sx + 0.5) * 0.25
          if (px >= lx && px <= rx) {
            insideHits++
            if (py > 1.0 && (px < lxInner || px > rxInner || py > bodyBotY - 1.1)) {
              rimHits++
            }
          }
        }
      }
    }
    if (insideHits > 0) {
      const cov = insideHits / 16.0
      // Ultra-subtle dark graphite rim (max RGB=18) so pure OLED black stays distinct even on pitch-black night skies
      const rim = (rimHits / insideHits) * 16.0
      return [rim, rim, Math.min(22, rim * 1.15), cov * 255.0]
    }
    // Soft ambient shadow strictly below the bottom curve (zero glass/glow)
    const pyMid = y + 0.5
    if (pyMid > bodyBotY - 26.0 && pyMid < 63.5) {
      const clampedY = Math.min(bodyBotY - 0.5, pyMid - 3.5)
      const lx = notchLeftEdgeAtY(Math.max(22.0, clampedY), bodyBotY)
      const rx = 256.0 - lx
      const pxMid = x + 0.5
      if (pxMid >= lx + 2.0 && pxMid <= rx - 2.0 && pyMid >= bodyBotY) {
        const fadeY = 1.0 - smoothstep01(bodyBotY, 63.5, pyMid)
        return [0, 0, 0, fadeY * 44.0]
      }
    }
    return [0, 0, 0, 0]
  }, UI_OUT_DIR)

  // 16x-supersampled OLED Pitch-Black Bezel-Attached 9-Slice Card (96x96)
  // Body spans x=4..92, y=0..88 (square top corners flush at y=0, smooth r=22 bottom corners, 4px soft ambient shadow).
  writePng('dynamic_card_black.png', 96, 96, (_u, _v, x, y) => {
    const left = 4.0
    const right = 92.0
    const bot = 88.0
    const r = 22.0
    const sdfCard = (px, py) => {
      if (py < 0.0) return 99.0
      if (py <= bot - r) {
        return Math.max(left - px, px - right)
      }
      const cx = Math.max(left + r, Math.min(right - r, px))
      const cy = bot - r
      if (py <= cy && px >= left + r && px <= right - r) {
        return -r
      }
      const dx = px - cx
      const dy = py - cy
      return Math.sqrt(dx * dx + dy * dy) - r
    }

    let covSum = 0.0
    let rimSum = 0.0
    let shadowSum = 0.0
    for (let sy = 0; sy < 4; sy++) {
      const py = y + (sy + 0.5) * 0.25
      for (let sx = 0; sx < 4; sx++) {
        const px = x + (sx + 0.5) * 0.25
        const d = sdfCard(px, py)
        if (d <= 0.0) {
          covSum += 1.0
          if (py > 1.2 && d > -1.15) {
            rimSum += 1.0
          }
        } else if (d < 6.0 && py > 2.0) {
          shadowSum += (1.0 - smoothstep01(0.0, 6.0, d)) * 0.24
        }
      }
    }
    const cov = covSum / 16.0
    if (cov > 0.005) {
      const rim = (rimSum / Math.max(1.0, covSum)) * 22.0
      return [rim, rim, Math.min(30, rim * 1.25), cov * 255.0]
    }
    const sh = shadowSum / 16.0
    if (sh > 0.004) {
      return [0, 0, 0, Math.min(64, sh * 255.0)]
    }
    return [0, 0, 0, 0]
  }, UI_OUT_DIR)

  // 16x-supersampled Concave Bezel Fillet Ears (64x32): left half 0..32, right half 32..64
  writePng('dynamic_ears_black.png', 64, 32, (_u, _v, x, y) => {
    const isRight = x >= 32
    const localX = isRight ? (63 - x) : x
    let hits = 0
    for (let sy = 0; sy < 4; sy++) {
      const v = (y + (sy + 0.5) * 0.25) / 32.0
      for (let sx = 0; sx < 4; sx++) {
        const u = (localX + (sx + 0.5) * 0.25) / 32.0
        // Quarter-circle centered at (u=0, v=1) of radius 1.0: concave fillet tangent to top (y=0) and wall (u=1)
        const d2 = u * u + (1.0 - v) * (1.0 - v)
        if (d2 >= 1.0) hits++
      }
    }
    if (hits === 0) return [0, 0, 0, 0]
    return [0, 0, 0, (hits / 16.0) * 255.0]
  }, UI_OUT_DIR)

  // 16x-supersampled Pure White 9-Slice Rounded Pill (64x64, corner radius r=16) for smooth tintable Apple UI buttons & bubbles
  writePng('ui_pill_white.png', 64, 64, (_u, _v, x, y) => {
    const half = 30.0
    const r = 16.0
    let cov = 0.0
    for (let sy = 0; sy < 4; sy++) {
      const py = Math.abs((y + (sy + 0.5) * 0.25) - 32.0) - (half - r)
      for (let sx = 0; sx < 4; sx++) {
        const px = Math.abs((x + (sx + 0.5) * 0.25) - 32.0) - (half - r)
        const ox = Math.max(0.0, px)
        const oy = Math.max(0.0, py)
        const d = Math.sqrt(ox * ox + oy * oy) + Math.min(0.0, Math.max(px, py)) - r
        if (d <= 0.0) cov += 1.0
      }
    }
    if (cov === 0.0) return [0, 0, 0, 0]
    return [255, 255, 255, (cov / 16.0) * 255.0]
  }, UI_OUT_DIR)

  // Crisp 64x64 high-contrast isometric Obsidian Cube for nametag bitmap font & hub UI (fills canvas tightly)
  writePng('logo_nametag.png', 64, 64, (u, v) => {
    const cx = (u - 0.5) * 2.0
    const cy = (v - 0.5) * 2.0
    const hexDist = Math.abs(cx) * 1.15 + Math.abs(cy) * 0.57
    const maxY = 0.88 - Math.abs(cx) * 0.42
    if (Math.abs(cx) > 0.86 || Math.abs(cy) > maxY || hexDist > 1.04) {
      // Soft luminous purple outer rim
      const outer = Math.max(Math.abs(cx) - 0.86, Math.abs(cy) - maxY, hexDist - 1.04)
      if (outer < 0.08) {
        const a = (1.0 - outer / 0.08) * 180
        return [168, 85, 247, a]
      }
      return [0, 0, 0, 0]
    }
    // 3 isometric faces: top diamond, left face, right face
    const topEdge = -0.04 + Math.abs(cx) * 0.44
    const vein = (u, v) => {
      const gx = Math.floor(u * 12)
      const gy = Math.floor(v * 12)
      return ((gx + gy) % 4 === 0 && hash2(gx * 3, gy * 5) > 0.46) ||
        (Math.abs(gx - 6) + Math.abs(gy - 6) === 3 && hash2(gx, gy) > 0.35)
    }
    const isEdge = Math.abs(Math.abs(cx) - 0.84) < 0.045 || Math.abs(cy - topEdge) < 0.04 || (cy > topEdge && Math.abs(cx) < 0.045)
    if (isEdge) return [216, 180, 254, 255]
    if (vein(u, v)) return [232, 121, 249, 255]
    if (cy < topEdge) return [64, 34, 112, 255]
    if (cx < 0) return [38, 18, 72, 255]
    return [24, 11, 48, 255]
  }, UI_OUT_DIR)

  // Modern segmented 8-petal Radial Emote Wheel Ring (512x512, matching separated glass petals with dark gaps)
  writePng('wheel_ring.png', 512, 512, (u, v) => {
    const dx = u - 0.5
    const dy = v - 0.5
    const rad = Math.hypot(dx, dy)
    if (rad < 0.175 || rad > 0.492) return [0, 0, 0, 0]

    const ang = Math.atan2(dy, dx) + Math.PI / 2.0 // 0 at 12 o'clock
    const step = Math.PI / 4.0
    const localAng = ((((ang + step * 0.5) % step) + step) % step) - step * 0.5
    const halfPetalRad = 0.342 // ~19.6 deg each side (leaving clear ~5.8 deg visual separation!)

    // Distance to rounded petal perimeter
    const arcDist = Math.abs(localAng) * rad
    const maxArcAtR = halfPetalRad * rad
    const dAng = arcDist - maxArcAtR
    const dR = Math.max(0.206 - rad, rad - 0.468)
    const cornerR = 0.014
    const corner = Math.hypot(Math.max(dAng + cornerR, 0), Math.max(dR + cornerR, 0)) + Math.min(Math.max(dAng + cornerR, dR + cornerR), 0) - cornerR

    const glow = (1.0 - smoothstep01(0.0, 0.016, Math.max(0, corner))) * 0.24
    const cov = 1.0 - smoothstep01(-0.0022, 0.0022, corner)
    if (cov <= 0.004) {
      return [147, 51, 234, glow * 255]
    }

    const borderBand = Math.exp(-Math.pow((corner + 0.0028) / 0.0032, 2))
    const grad = (rad - 0.206) / (0.468 - 0.206)
    const sheen = Math.max(0, 0.55 - v) * 0.22
    const r = (24 + grad * 16 + sheen * 85) * (1 - borderBand) + 178 * borderBand
    const g = (17 + grad * 11 + sheen * 70) * (1 - borderBand) + 148 * borderBand
    const b = (46 + grad * 28 + sheen * 110) * (1 - borderBand) + 235 * borderBand
    const alpha = Math.min(1.0, (0.82 + borderBand * 0.16) * cov)
    return [r, g, b, alpha * 255]
  }, UI_OUT_DIR)

  // Highlighted single top glass petal (512x512, rotates by sectorIndex * 45deg cleanly)
  writePng('wheel_wedge.png', 512, 512, (u, v) => {
    const dx = u - 0.5
    const dy = v - 0.5
    const rad = Math.hypot(dx, dy)
    if (rad < 0.185 || rad > 0.492) return [0, 0, 0, 0]

    let ang = Math.atan2(dy, dx) + Math.PI / 2.0
    while (ang > Math.PI) ang -= Math.PI * 2.0
    while (ang < -Math.PI) ang += Math.PI * 2.0
    if (Math.abs(ang) > 0.42) return [0, 0, 0, 0]

    const arcDist = Math.abs(ang) * rad
    const maxArcAtR = 0.344 * rad
    const dAng = arcDist - maxArcAtR
    const dR = Math.max(0.204 - rad, rad - 0.470)
    const cornerR = 0.015
    const corner = Math.hypot(Math.max(dAng + cornerR, 0), Math.max(dR + cornerR, 0)) + Math.min(Math.max(dAng + cornerR, dR + cornerR), 0) - cornerR

    const outerGlow = (1.0 - smoothstep01(0.0, 0.022, Math.max(0, corner))) * 0.55
    const cov = 1.0 - smoothstep01(-0.0022, 0.0022, corner)
    if (cov <= 0.004) {
      return [192, 132, 252, outerGlow * 255]
    }

    const border = Math.exp(-Math.pow((corner + 0.003) / 0.0036, 2))
    // Inner glowing pill arc near bottom of petal (matching mockup)
    const innerPill = Math.exp(-Math.pow((rad - 0.222) / 0.005, 2)) * smoothstep01(0.24, 0.06, Math.abs(ang))
    // Subtle celebratory sparkle stars inside highlighted petal
    const spark1 = Math.max(0, 1.0 - Math.hypot((u - 0.43) * 65, (v - 0.11) * 65))
    const spark2 = Math.max(0, 1.0 - Math.hypot((u - 0.58) * 65, (v - 0.13) * 65))
    const spark3 = Math.max(0, 1.0 - Math.hypot((u - 0.50) * 70, (v - 0.075) * 70))
    const spark = Math.max(spark1, spark2, spark3)

    const grad = (rad - 0.204) / (0.470 - 0.204)
    let r = 132 + grad * 58
    let g = 52 + grad * 48
    let b = 236 + grad * 19
    r = r * (1 - border) + 245 * border + spark * 90 + innerPill * 80
    g = g * (1 - border) + 210 * border + spark * 110 + innerPill * 90
    b = b * (1 - border) + 255 * border
    const a = Math.min(1.0, (0.76 + border * 0.24 + innerPill * 0.2) * cov)
    return [r, g, b, a * 255]
  }, UI_OUT_DIR)

  // Modern circular center hub with neon violet ring halo (256x256)
  writePng('wheel_hub.png', 256, 256, (_u, v, x, y) => {
    const rad = Math.hypot(x + 0.5 - 128, y + 0.5 - 128)
    const d = rad - 102
    const haloGlow = Math.exp(-Math.pow(Math.max(0, d) / 11.0, 2)) * 0.52
    const bodyCov = 1.0 - smoothstep01(-1.0, 1.0, d)
    if (bodyCov <= 0.004) return [168, 85, 247, haloGlow * 255]

    const rim = Math.exp(-Math.pow((d + 1.5) / 2.2, 2))
    const innerRing = Math.exp(-Math.pow((rad - 86) / 1.4, 2)) * 0.35
    const topSheen = Math.max(0, 1.0 - v * 2.2) * 0.18
    const r = (18 + topSheen * 95) * (1 - rim) + 216 * rim + innerRing * 140
    const g = (12 + topSheen * 70) * (1 - rim) + 165 * rim + innerRing * 90
    const b = (36 + topSheen * 130) * (1 - rim) + 255 * rim + innerRing * 200
    return [r, g, b, Math.min(1, (0.94 + rim * 0.06) * bodyCov) * 255]
  }, UI_OUT_DIR)

  // Helper to generate smooth SDF anti-aliased 64x64 UI/Emote glyph icons
  const writeSdfIcon = (fileName, distFn) => {
    writePng(fileName, 64, 64, (_u, _v, x, y) => {
      const px = x + 0.5
      const py = y + 0.5
      const d = distFn(px, py)
      const cov = 1.0 - smoothstep01(-0.85, 0.85, d)
      if (cov <= 0.004) return [0, 0, 0, 0]
      const rim = smoothstep01(0, -3.5, d)
      const r = 235 + 20 * rim
      const g = 238 + 17 * rim
      const b = 255
      return [r, g, b, cov * 255]
    }, UI_OUT_DIR)
  }

  // Smooth anti-aliased top-right title screen icons & play icon
  writeSdfIcon('icon_play.png', (px, py) => {
    const ax = 18, ay = 14, bx = 50, by = 32, cx = 18, cy = 50
    const d1 = sdSegPx(px, py, ax, ay, bx, by)
    const d2 = sdSegPx(px, py, bx, by, cx, cy)
    const d3 = sdSegPx(px, py, cx, cy, ax, ay)
    const minEdge = Math.min(d1, d2, d3)
    const inside = px >= ax && py >= ay + (px - ax) * ((by - ay) / (bx - ax)) && py <= cy - (px - ax) * ((cy - by) / (bx - ax))
    return (inside ? -minEdge : minEdge) - 1.2
  })

  writeSdfIcon('icon_social.png', (px, py) => {
    const h1 = Math.hypot(px - 24, py - 21) - 7.0
    const b1 = sdRoundedBoxPx(px, py, 24, 43, 12, 8.5, 7.5)
    const h2 = Math.hypot(px - 42, py - 24) - 5.2
    const b2 = sdRoundedBoxPx(px, py, 43, 44, 9.5, 6.8, 6.2)
    return Math.min(h1, b1, h2, b2)
  })

  writeSdfIcon('icon_settings.png', (px, py) => {
    const dx = px - 32
    const dy = py - 32
    const rad = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const outerR = 20.5 + 3.2 * Math.max(-1, Math.min(1, Math.cos(ang * 8.0) * 1.8))
    return Math.max(rad - outerR, 8.8 - rad)
  })

  writeSdfIcon('icon_power.png', (px, py) => {
    const dx = px - 32
    const dy = py - 34
    const rad = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const topGap = ang > -Math.PI * 0.66 && ang < -Math.PI * 0.34
    const ring = topGap ? 99 : Math.abs(rad - 17.5) - 2.6
    const stem = sdSegPx(px, py, 32, 11, 32, 31) - 2.8
    return Math.min(ring, stem)
  })

  // 16 Crisp SDF Humanoid Pose Silhouette Emote Icons (64x64 matching radial selector style)
  writeSdfIcon('emote_levitate.png', (px, py) => {
    const head = Math.hypot(px - 32, py - 15) - 4.8
    const torso = sdSegPx(px, py, 32, 21, 32, 36) - 3.0
    const lArm = sdSegPx(px, py, 32, 23, 20, 31) - 2.3
    const rArm = sdSegPx(px, py, 32, 23, 44, 31) - 2.3
    const lLeg = sdSegPx(px, py, 30, 36, 25, 49) - 2.4
    const rLeg = sdSegPx(px, py, 34, 36, 39, 49) - 2.4
    const sp1 = Math.min(sdSegPx(px, py, 16, 17, 16, 23), sdSegPx(px, py, 13, 20, 19, 20)) - 1.3
    const sp2 = Math.min(sdSegPx(px, py, 48, 17, 48, 23), sdSegPx(px, py, 45, 20, 51, 20)) - 1.3
    return Math.min(head, torso, lArm, rArm, lLeg, rLeg, sp1, sp2)
  })

  writeSdfIcon('emote_takel.png', (px, py) => {
    const head = Math.hypot(px - 32, py - 16) - 4.8
    const torso = sdSegPx(px, py, 32, 22, 31, 37) - 3.0
    const armL1 = sdSegPx(px, py, 32, 23, 41, 20) - 2.2
    const armL2 = sdSegPx(px, py, 41, 20, 36, 12) - 2.2
    const lHand = sdSegPx(px, py, 31, 24, 23, 33) - 2.2
    const legStand = sdSegPx(px, py, 31, 37, 27, 52) - 2.5
    const legKick = sdSegPx(px, py, 33, 37, 47, 44) - 2.5
    return Math.min(head, torso, armL1, armL2, lHand, legStand, legKick)
  })

  writeSdfIcon('emote_dab.png', (px, py) => {
    const head = Math.hypot(px - 28, py - 21) - 4.8
    const torso = sdSegPx(px, py, 31, 25, 31, 39) - 3.0
    const highArm = sdSegPx(px, py, 31, 26, 48, 17) - 2.3
    const bentArm = sdSegPx(px, py, 31, 26, 18, 22) - 2.3
    const leg1 = sdSegPx(px, py, 30, 39, 25, 52) - 2.4
    const leg2 = sdSegPx(px, py, 32, 39, 39, 52) - 2.4
    return Math.min(head, torso, highArm, bentArm, leg1, leg2)
  })

  writeSdfIcon('emote_floss.png', (px, py) => {
    const head = Math.hypot(px - 32, py - 15) - 4.8
    const torso = sdSegPx(px, py, 32, 21, 35, 37) - 3.0
    const arm1 = sdSegPx(px, py, 32, 24, 18, 35) - 2.3
    const arm2 = sdSegPx(px, py, 33, 24, 46, 34) - 2.3
    const leg1 = sdSegPx(px, py, 33, 37, 27, 52) - 2.4
    const leg2 = sdSegPx(px, py, 36, 37, 41, 52) - 2.4
    const arc = Math.abs(Math.hypot(px - 20, py - 35) - 6.0) - 1.2
    const arcClip = px < 20 ? arc : 99
    return Math.min(head, torso, arm1, arm2, leg1, leg2, arcClip)
  })

  writeSdfIcon('emote_dance.png', (px, py) => {
    const n1 = Math.hypot(px - 22, py - 44) - 6.0
    const n2 = Math.hypot(px - 42, py - 40) - 6.0
    const s1 = sdSegPx(px, py, 27, 44, 27, 17) - 2.3
    const s2 = sdSegPx(px, py, 47, 40, 47, 14) - 2.3
    const beam = sdSegPx(px, py, 27, 17, 47, 14) - 2.8
    return Math.min(n1, n2, s1, s2, beam)
  })

  writeSdfIcon('emote_wave.png', (px, py) => {
    const palm = sdRoundedBoxPx(px, py, 33, 39, 9.5, 8.5, 5.5)
    const f1 = sdSegPx(px, py, 25, 34, 22, 16) - 2.2
    const f2 = sdSegPx(px, py, 31, 32, 31, 13) - 2.2
    const f3 = sdSegPx(px, py, 37, 33, 40, 16) - 2.2
    const f4 = sdSegPx(px, py, 42, 38, 48, 28) - 2.2
    const arc = Math.abs(Math.hypot(px - 48, py - 21) - 6.0) - 1.3
    return Math.min(palm, f1, f2, f3, f4, px > 45 ? arc : 99)
  })

  writeSdfIcon('emote_flip.png', (px, py) => {
    // Inverted breakdance / handstand pose matching mockup
    const head = Math.hypot(px - 34, py - 45) - 4.5
    const torso = sdSegPx(px, py, 33, 41, 29, 25) - 2.9
    const arm1 = sdSegPx(px, py, 33, 39, 24, 51) - 2.2
    const arm2 = sdSegPx(px, py, 34, 39, 44, 50) - 2.2
    const leg1 = sdSegPx(px, py, 29, 25, 19, 15) - 2.4
    const leg2 = sdSegPx(px, py, 29, 25, 43, 18) - 2.4
    return Math.min(head, torso, arm1, arm2, leg1, leg2)
  })

  writeSdfIcon('emote_magic.png', (px, py) => {
    const d1 = sdSegPx(px, py, 32, 11, 32, 53) - 2.4
    const d2 = sdSegPx(px, py, 11, 32, 53, 32) - 2.4
    const core = Math.hypot(px - 32, py - 32) - 7.5
    const orb1 = Math.hypot(px - 17, py - 18) - 2.5
    const orb2 = Math.hypot(px - 47, py - 46) - 2.5
    return Math.min(d1, d2, core, orb1, orb2)
  })

  writeSdfIcon('emote_clap.png', (px, py) => {
    const hL = sdSegPx(px, py, 27, 46, 21, 23) - 4.0
    const hR = sdSegPx(px, py, 36, 46, 42, 23) - 4.0
    const r1 = sdSegPx(px, py, 32, 14, 32, 22) - 1.7
    const r2 = sdSegPx(px, py, 23, 16, 26, 22) - 1.6
    const r3 = sdSegPx(px, py, 41, 16, 38, 22) - 1.6
    return Math.min(hL, hR, r1, r2, r3)
  })

  writeSdfIcon('emote_hype.png', (px, py) => {
    const head = Math.hypot(px - 32, py - 17) - 4.8
    const torso = sdSegPx(px, py, 32, 23, 32, 38) - 3.0
    const armL = sdSegPx(px, py, 32, 25, 19, 13) - 2.3
    const armR = sdSegPx(px, py, 32, 25, 45, 13) - 2.3
    const legL = sdSegPx(px, py, 30, 38, 24, 52) - 2.4
    const legR = sdSegPx(px, py, 34, 38, 40, 52) - 2.4
    return Math.min(head, torso, armL, armR, legL, legR)
  })

  writeSdfIcon('emote_combat.png', (px, py) => {
    const blade = sdSegPx(px, py, 15, 49, 49, 15) - 2.8
    const guard = sdSegPx(px, py, 18, 35, 29, 46) - 2.5
    const pommel = Math.hypot(px - 14, py - 50) - 3.5
    return Math.min(blade, guard, pommel)
  })

  writeSdfIcon('emote_chill.png', (px, py) => {
    const moonOuter = Math.hypot(px - 33, py - 32) - 18.0
    const moonCut = Math.hypot(px - 41, py - 28) - 15.0
    const star = Math.min(sdSegPx(px, py, 46, 17, 46, 25), sdSegPx(px, py, 42, 21, 50, 21)) - 1.6
    return Math.min(Math.max(moonOuter, -moonCut), star)
  })

  writeSdfIcon('emote_bow.png', (px, py) => {
    const head = Math.hypot(px - 42, py - 24) - 4.6
    const back = sdSegPx(px, py, 27, 36, 37, 27) - 2.8
    const waist = sdSegPx(px, py, 27, 36, 27, 52) - 2.6
    const leg2 = sdSegPx(px, py, 29, 36, 34, 52) - 2.4
    const arm = sdSegPx(px, py, 34, 30, 33, 41) - 2.1
    return Math.min(head, back, waist, leg2, arm)
  })

  writeSdfIcon('emote_sport.png', (px, py) => {
    const head = Math.hypot(px - 38, py - 16) - 5.0
    const torso = sdSegPx(px, py, 35, 22, 29, 36) - 2.8
    const arm = sdSegPx(px, py, 21, 27, 44, 29) - 2.3
    const leg1 = sdSegPx(px, py, 29, 36, 43, 50) - 2.5
    const leg2 = sdSegPx(px, py, 29, 36, 18, 49) - 2.5
    return Math.min(head, torso, arm, leg1, leg2)
  })

  writeSdfIcon('emote_star.png', (px, py) => {
    let minD = 99
    for (let k = 0; k < 5; k++) {
      const a0 = -Math.PI / 2 + (k * Math.PI * 2) / 5
      const a1 = -Math.PI / 2 + (((k + 2) % 5) * Math.PI * 2) / 5
      const d = sdSegPx(px, py, 32 + Math.cos(a0) * 20, 32 + Math.sin(a0) * 20, 32 + Math.cos(a1) * 20, 32 + Math.sin(a1) * 20) - 2.5
      if (d < minD) minD = d
    }
    return minD
  })

  writeSdfIcon('emote_stop.png', (px, py) => {
    const s1 = sdSegPx(px, py, 19, 19, 45, 45) - 3.0
    const s2 = sdSegPx(px, py, 45, 19, 19, 45) - 3.0
    return Math.min(s1, s2)
  })

  // Pixel-exact AppleSkin golden drumstick saturation outline sprite sheet (36x9, 4 stages of 9x9)
  const APPLESKIN_RING_MASK = [
    '..GG.....',
    '.G..G....',
    'G....G...',
    'G.....G..',
    '.G....G..',
    '..G...G..',
    '...GGG.GG',
    '......G.G',
    '......GG.'
  ]
  const stageMaxDiag = [0.34, 0.56, 0.78, 1.05]
  writePng('appleskin_sat.png', 36, 9, (_u, _v, x, y) => {
    const stage = Math.floor(x / 9)
    const lx = x % 9
    const ch = APPLESKIN_RING_MASK[y]?.[lx]
    if (ch !== 'G') return [0, 0, 0, 0]
    const diag = ((8 - lx) + (8 - y)) / 16.0
    if (diag > stageMaxDiag[stage]) return [0, 0, 0, 0]
    const sum = lx + y
    if (sum <= 4) return [255, 240, 92, 255]   // #FFF05C top-left highlight
    if (sum <= 9) return [255, 206, 26, 255]   // #FFCE1A bright gold
    if (sum <= 13) return [238, 158, 12, 255]  // #EE9E0C warm gold
    return [212, 128, 6, 255]                  // #D48006 deep bone-end gold
  }, UI_OUT_DIR)

  console.log(`[generate-cosmetic-textures] Generated anti-aliased segmented wheel, nametag logo & 16 pose icons in ${UI_OUT_DIR}`)

  // 4x4 supersampled pure-white SDF UI icons (64x64) for crisp tinted Dynamic Island & Discord-style voice controls
  const writeSdfIconAA = (fileName, distFn) => {
    writePng(fileName, 64, 64, (_u, _v, x, y) => {
      let cov = 0.0
      for (let sy = 0; sy < 4; sy++) {
        const py = y + (sy + 0.5) * 0.25
        for (let sx = 0; sx < 4; sx++) {
          const px = x + (sx + 0.5) * 0.25
          if (distFn(px, py) <= 0.0) cov += 1.0
        }
      }
      if (cov <= 0.0) return [0, 0, 0, 0]
      return [255, 255, 255, (cov / 16.0) * 255.0]
    }, UI_OUT_DIR)
  }

  const sdTriPx = (px, py, ax, ay, bx, by, cx, cy) => {
    const e0x = bx - ax, e0y = by - ay
    const e1x = cx - bx, e1y = cy - by
    const e2x = ax - cx, e2y = ay - cy
    const v0x = px - ax, v0y = py - ay
    const v1x = px - bx, v1y = py - by
    const v2x = px - cx, v2y = py - cy
    const t0 = Math.max(0, Math.min(1, (v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y)))
    const t1 = Math.max(0, Math.min(1, (v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y)))
    const t2 = Math.max(0, Math.min(1, (v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y)))
    const pq0x = v0x - e0x * t0, pq0y = v0y - e0y * t0
    const pq1x = v1x - e1x * t1, pq1y = v1y - e1y * t1
    const pq2x = v2x - e2x * t2, pq2y = v2y - e2y * t2
    const s = Math.sign(e0x * e2y - e0y * e2x) || 1
    const d0 = pq0x * pq0x + pq0y * pq0y
    const d1 = pq1x * pq1x + pq1y * pq1y
    const d2 = pq2x * pq2x + pq2y * pq2y
    const c0 = s * (v0x * e0y - v0y * e0x)
    const c1 = s * (v1x * e1y - v1y * e1x)
    const c2 = s * (v2x * e2y - v2y * e2x)
    const minD = Math.min(d0, d1, d2)
    const minC = Math.min(c0, c1, c2)
    return -Math.sqrt(minD) * (Math.sign(minC) || -1)
  }

  const sdMicBase = (px, py) => {
    const capsule = sdSegPx(px, py, 32, 16, 32, 31) - 7.8
    const cradleR = Math.hypot(px - 32, py - 30)
    const cradleArc = py >= 28 ? Math.abs(cradleR - 14.5) - 2.3 : 99
    const cradleCapL = Math.hypot(px - 17.5, py - 28) - 2.3
    const cradleCapR = Math.hypot(px - 46.5, py - 28) - 2.3
    const stem = sdSegPx(px, py, 32, 44.5, 32, 53.5) - 2.4
    const base = sdSegPx(px, py, 23, 53.5, 41, 53.5) - 2.4
    return Math.min(capsule, cradleArc, cradleCapL, cradleCapR, stem, base)
  }

  // 1. di_circle.png
  writeSdfIconAA('di_circle.png', (px, py) => Math.hypot(px - 32, py - 32) - 29.5)

  // 2. di_mic_on.png
  writeSdfIconAA('di_mic_on.png', sdMicBase)

  // 3. di_mic_off.png (clean gap cutout around diagonal slash)
  writeSdfIconAA('di_mic_off.png', (px, py) => {
    const slash = sdSegPx(px, py, 13, 13, 51, 51) - 2.8
    const slashGap = sdSegPx(px, py, 13, 13, 51, 51) - 6.8
    const micCut = Math.max(sdMicBase(px, py), -slashGap)
    return Math.min(micCut, slash)
  })

  // 4. di_play.png
  writeSdfIconAA('di_play.png', (px, py) => sdTriPx(px, py, 20, 12, 52, 32, 20, 52) - 2.8)

  // 5. di_pause.png
  writeSdfIconAA('di_pause.png', (px, py) => {
    const b1 = sdRoundedBoxPx(px, py, 21.5, 32, 6.2, 18.0, 4.0)
    const b2 = sdRoundedBoxPx(px, py, 42.5, 32, 6.2, 18.0, 4.0)
    return Math.min(b1, b2)
  })

  // 6. di_prev.png
  writeSdfIconAA('di_prev.png', (px, py) => {
    const bar = sdRoundedBoxPx(px, py, 16, 32, 3.8, 17.0, 2.2)
    const tri = sdTriPx(px, py, 49, 15, 22, 32, 49, 49) - 2.2
    return Math.min(bar, tri)
  })

  // 7. di_next.png
  writeSdfIconAA('di_next.png', (px, py) => {
    const bar = sdRoundedBoxPx(px, py, 48, 32, 3.8, 17.0, 2.2)
    const tri = sdTriPx(px, py, 15, 15, 42, 32, 15, 49) - 2.2
    return Math.min(bar, tri)
  })

  // 8. di_music.png
  writeSdfIconAA('di_music.png', (px, py) => {
    const h1 = Math.hypot((px - 19) * 0.88, py - 45) - 6.8
    const h2 = Math.hypot((px - 42) * 0.88, py - 41) - 6.8
    const s1 = sdSegPx(px, py, 25, 45, 25, 17) - 2.5
    const s2 = sdSegPx(px, py, 48, 41, 48, 13) - 2.5
    const beam = sdSegPx(px, py, 25, 17, 48, 13) - 3.6
    const beam2 = sdSegPx(px, py, 25, 25, 48, 21) - 2.4
    return Math.min(h1, h2, s1, s2, beam, beam2)
  })

  // 9. di_dm.png (rounded speech bubble with tail)
  writeSdfIconAA('di_dm.png', (px, py) => {
    const bubble = sdRoundedBoxPx(px, py, 32, 28, 21, 16, 8.5)
    const tail = sdTriPx(px, py, 18, 41, 29, 42, 15, 53) - 1.5
    return Math.min(bubble, tail)
  })

  // 10. di_party.png (two-user group silhouette)
  writeSdfIconAA('di_party.png', (px, py) => {
    const h1 = Math.hypot(px - 24, py - 21) - 8.2
    const b1 = sdRoundedBoxPx(px, py, 24, 44, 13.5, 9.2, 8.0)
    const h2 = Math.hypot(px - 43.5, py - 24) - 6.2
    const b2 = sdRoundedBoxPx(px, py, 45, 45, 10.0, 7.6, 6.5)
    return Math.min(h1, b1, h2, b2)
  })

  // 11. di_bell.png
  writeSdfIconAA('di_bell.png', (px, py) => {
    const top = Math.hypot(px - 32, py - 11.5) - 3.2
    const dome = Math.hypot(px - 32, py - 27) - 13.5
    const domeClip = py <= 38 ? dome : 99
    const body = sdRoundedBoxPx(px, py, 32, 34, 13.5, 9.0, 3.0)
    const rim = sdSegPx(px, py, 13, 44, 51, 44) - 3.2
    const clapper = Math.hypot(px - 32, py - 51.5) - 4.4
    return Math.min(top, domeClip, body, rim, clapper)
  })

  // 12. di_ptt.png (rounded keycap outline + broadcast dot & waves)
  writeSdfIconAA('di_ptt.png', (px, py) => {
    const frame = Math.abs(sdRoundedBoxPx(px, py, 32, 32, 20, 20, 7.5)) - 2.4
    const dot = Math.hypot(px - 32, py - 32) - 4.5
    const r = Math.hypot(px - 32, py - 32)
    const dx = Math.abs(px - 32)
    const wave = dx > 7.5 ? Math.abs(r - 11.5) - 1.9 : 99
    return Math.min(frame, dot, wave)
  })

  // 13. di_headphones.png
  writeSdfIconAA('di_headphones.png', (px, py) => {
    const r = Math.hypot(px - 32, py - 32)
    const arch = py <= 34 ? Math.abs(r - 19.5) - 3.0 : 99
    const cupL = sdRoundedBoxPx(px, py, 15.5, 40.5, 5.2, 9.8, 4.2)
    const cupR = sdRoundedBoxPx(px, py, 48.5, 40.5, 5.2, 9.8, 4.2)
    return Math.min(arch, cupL, cupR)
  })

  // 14. di_aec.png (shield outline + inner wave bars)
  writeSdfIconAA('di_aec.png', (px, py) => {
    const dx = Math.abs(px - 32)
    const topBar = sdSegPx(px, py, 14, 15, 50, 15) - 2.2
    const sideTop = sdSegPx(px, py, 14, 15, 14, 30) - 2.2
    const sideTopR = sdSegPx(px, py, 50, 15, 50, 30) - 2.2
    const botL = sdSegPx(px, py, 14, 30, 32, 52) - 2.2
    const botR = sdSegPx(px, py, 50, 30, 32, 52) - 2.2
    const w1 = sdSegPx(px, py, 24, 27, 24, 35) - 2.0
    const w2 = sdSegPx(px, py, 32, 22, 32, 40) - 2.1
    const w3 = sdSegPx(px, py, 40, 27, 40, 35) - 2.0
    void dx
    return Math.min(topBar, sideTop, sideTopR, botL, botR, w1, w2, w3)
  })

  // 15. di_mic_switch.png (circular swap/cycle arrows)
  writeSdfIconAA('di_mic_switch.png', (px, py) => {
    const dx = px - 32
    const dy = py - 32
    const r = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const arc1 = ang > -2.55 && ang < -0.35 ? Math.abs(r - 17.5) - 2.6 : 99
    const arc2 = ang > 0.60 && ang < 2.80 ? Math.abs(r - 17.5) - 2.6 : 99
    const aTop = sdTriPx(px, py, 49, 14, 52, 29, 38, 25) - 0.8
    const aBot = sdTriPx(px, py, 15, 50, 12, 35, 26, 39) - 0.8
    return Math.min(arc1, arc2, aTop, aBot)
  })

  // 16. di_globe.png
  writeSdfIconAA('di_globe.png', (px, py) => {
    const outer = Math.abs(Math.hypot(px - 32, py - 32) - 20.5) - 2.4
    const eq = Math.hypot(px - 32, py - 32) <= 20.5 ? Math.abs(py - 32) - 2.0 : 99
    const ell = Math.abs(Math.hypot((px - 32) / 10.5, (py - 32) / 20.5) - 1.0) * 12.0 - 2.0
    return Math.min(outer, eq, ell)
  })

  // 17. di_warp.png (sharp lightning/teleport bolt)
  writeSdfIconAA('di_warp.png', (px, py) => {
    const t1 = sdTriPx(px, py, 36, 9, 16, 35, 34, 35) - 1.5
    const t2 = sdTriPx(px, py, 30, 29, 48, 29, 27, 55) - 1.5
    return Math.min(t1, t2)
  })

  // 18. di_leave.png (Discord-style hangup handset)
  writeSdfIconAA('di_leave.png', (px, py) => {
    const dy = py - 42
    const dx = px - 32
    const r = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const arc = ang > -2.55 && ang < -0.59 ? Math.abs(r - 21.0) - 4.2 : 99
    const capL = sdRoundedBoxPx(px, py, 14.5, 34.5, 5.2, 4.4, 2.8)
    const capR = sdRoundedBoxPx(px, py, 49.5, 34.5, 5.2, 4.4, 2.8)
    return Math.min(arc, capL, capR)
  })

  // 19. di_close.png
  writeSdfIconAA('di_close.png', (px, py) => {
    const s1 = sdSegPx(px, py, 18, 18, 46, 46) - 3.6
    const s2 = sdSegPx(px, py, 46, 18, 18, 46) - 3.6
    return Math.min(s1, s2)
  })

  // 20. di_send.png (paper plane)
  writeSdfIconAA('di_send.png', (px, py) => {
    const upper = sdTriPx(px, py, 11, 14, 54, 32, 23, 30) - 1.0
    const lower = sdTriPx(px, py, 11, 50, 54, 32, 23, 34) - 1.0
    return Math.min(upper, lower)
  })

  // 21. di_plus.png
  writeSdfIconAA('di_plus.png', (px, py) => {
    const h = sdSegPx(px, py, 15, 32, 49, 32) - 3.8
    const v = sdSegPx(px, py, 32, 15, 32, 49) - 3.8
    return Math.min(h, v)
  })

  // 22. di_search.png (magnifying glass)
  writeSdfIconAA('di_search.png', (px, py) => {
    const ring = Math.abs(Math.hypot(px - 27, py - 27) - 14.5) - 3.4
    const handle = sdSegPx(px, py, 37.5, 37.5, 51, 51) - 4.2
    return Math.min(ring, handle)
  })

  // 23. di_pin.png (modern teardrop waypoint pin with circular cutout)
  writeSdfIconAA('di_pin.png', (px, py) => {
    const bulb = Math.hypot(px - 32, py - 24) - 15.0
    const tip = sdTriPx(px, py, 18.0, 28.0, 46.0, 28.0, 32.0, 54.0) - 0.8
    const hole = Math.hypot(px - 32, py - 24) - 6.2
    return Math.max(Math.min(bulb, tip), -hole)
  })

  // 24. di_copy.png (modern overlapping copy squares)
  writeSdfIconAA('di_copy.png', (px, py) => {
    const front = Math.abs(sdRoundedBoxPx(px, py, 36.0, 36.0, 12.0, 13.0, 3.0)) - 2.6
    const backRaw = Math.abs(sdRoundedBoxPx(px, py, 25.0, 25.0, 11.0, 12.0, 3.0)) - 2.5
    const frontMask = sdRoundedBoxPx(px, py, 36.0, 36.0, 13.5, 14.5, 3.5)
    const back = Math.max(backRaw, -frontMask)
    return Math.min(front, back)
  })

  console.log(`[generate-cosmetic-textures] Generated 24 anti-aliased di_*.png Dynamic Island icons in ${UI_OUT_DIR}`)

  generateLunarPixelArtAssets()
}

function generateLunarPixelArtAssets() {
  const WEB_COSMETICS_DIR = path.resolve(__dirname, '..', 'src', 'assets', 'cosmetics')
  fs.mkdirSync(WEB_COSMETICS_DIR, { recursive: true })

  function makeCanvas(w = 64, h = 64) {
    const data = new Uint8ClampedArray(w * h * 4)
    const set = (x, y, col) => {
      const ix = Math.floor(x)
      const iy = Math.floor(y)
      if (ix < 0 || ix >= w || iy < 0 || iy >= h) return
      const i = (iy * w + ix) * 4
      data[i] = col[0]
      data[i + 1] = col[1]
      data[i + 2] = col[2]
      data[i + 3] = col.length >= 4 ? col[3] : 255
    }
    const getA = (x, y) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return 0
      return data[(y * w + x) * 4 + 3]
    }
    const rect = (x, y, rw, rh, col) => {
      for (let yy = y; yy < y + rh; yy++) {
        for (let xx = x; xx < x + rw; xx++) set(xx, yy, col)
      }
    }
    const line = (x0, y0, x1, y1, col, thickness = 1) => {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1) * 2
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        const cx = x0 + (x1 - x0) * t
        const cy = y0 + (y1 - y0) * t
        const r = Math.floor(thickness / 2)
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) set(Math.round(cx + ox), Math.round(cy + oy), col)
        }
      }
    }
    const outline = (col) => {
      const copy = new Uint8ClampedArray(data)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4
          if (copy[i + 3] > 0) continue
          if (
            (x > 0 && copy[(y * w + (x - 1)) * 4 + 3] > 0) ||
            (x < w - 1 && copy[(y * w + (x + 1)) * 4 + 3] > 0) ||
            (y > 0 && copy[((y - 1) * w + x) * 4 + 3] > 0) ||
            (y < h - 1 && copy[((y + 1) * w + x) * 4 + 3] > 0)
          ) {
            data[i] = col[0]
            data[i + 1] = col[1]
            data[i + 2] = col[2]
            data[i + 3] = col.length >= 4 ? col[3] : 255
          }
        }
      }
    }
    const fillQuadNoise = (qx, qy, baseCol, darkCol, lightCol, seed = 1) => {
      const x0 = qx * 32
      const y0 = qy * 32
      for (let y = 0; y < 32; y++) {
        for (let x = 0; x < 32; x++) {
          const n = hash2(x * 0.8 + seed * 11, y * 0.8 + seed * 7)
          let c = baseCol
          if (n < 0.23) c = darkCol
          else if (n > 0.78) c = lightCol
          set(x0 + x, y0 + y, c)
        }
      }
      // Subtle pixel border frame per quadrant for crisp Blockbench bevel
      for (let i = 0; i < 32; i++) {
        if (getA(x0 + i, y0) > 0) set(x0 + i, y0, lightCol)
        if (getA(x0 + i, y0 + 31) > 0) set(x0 + i, y0 + 31, darkCol)
        if (getA(x0, y0 + i) > 0) set(x0, y0 + i, lightCol)
        if (getA(x0 + 31, y0 + i) > 0) set(x0 + 31, y0 + i, darkCol)
      }
    }
    const save = (fileName) => {
      const raw = Buffer.alloc(h * (1 + w * 4))
      for (let y = 0; y < h; y++) {
        const row = y * (1 + w * 4)
        raw[row] = 0
        for (let x = 0; x < w; x++) {
          const src = (y * w + x) * 4
          const dst = row + 1 + x * 4
          raw[dst] = data[src]
          raw[dst + 1] = data[src + 1]
          raw[dst + 2] = data[src + 2]
          raw[dst + 3] = data[src + 3]
        }
      }
      const ihdr = Buffer.alloc(13)
      ihdr.writeUInt32BE(w, 0)
      ihdr.writeUInt32BE(h, 4)
      ihdr[8] = 8
      ihdr[9] = 6
      const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', ihdr),
        chunk('IDAT', zlib.deflateSync(raw)),
        chunk('IEND', Buffer.alloc(0))
      ])
      fs.writeFileSync(path.join(OUT_DIR, fileName), png)
      fs.writeFileSync(path.join(WEB_COSMETICS_DIR, fileName), png)
    }
    return { set, rect, line, outline, fillQuadNoise, save }
  }

  // Helper: authentic Blockbench scalloped dragon/bat wing sprite (root at x=2, extending to x=62)
  const buildDragonSprite = (fileName, boneCol, boneHi, memDark, memMid, memLight, veinCol, edgeCol) => {
    const c = makeCanvas(64, 64)
    for (let x = 2; x <= 60; x++) {
      const u = (x - 2) / 58
      const topY = Math.round(28 - Math.sin(u * Math.PI * 0.65) * 21 + (u > 0.72 ? (u - 0.72) * 24 : 0))
      const arch1 = Math.sin(Math.min(1, u / 0.34) * Math.PI) * 11
      const arch2 = u >= 0.34 && u < 0.68 ? Math.sin(((u - 0.34) / 0.34) * Math.PI) * 10 : 0
      const arch3 = u >= 0.68 ? Math.sin(((u - 0.68) / 0.32) * Math.PI) * 9 : 0
      const botY = Math.round(52 - arch1 - arch2 - arch3 - u * 10)
      for (let y = topY; y <= botY; y++) {
        const v = (y - topY) / Math.max(1, botY - topY)
        const n = hash2(x * 1.1, y * 1.1)
        const col = v < 0.25 ? memLight : v > 0.76 ? memDark : n > 0.7 ? memLight : n < 0.22 ? memDark : memMid
        c.set(x, y, col)
      }
      if (botY > topY + 2) c.set(x, botY, edgeCol)
    }
    // Curved leading wing bone & 3 diverging finger ribs
    c.line(2, 29, 24, 12, boneCol, 3)
    c.line(24, 12, 58, 13, boneCol, 2)
    c.line(3, 27, 24, 10, boneHi, 1)
    c.line(24, 12, 22, 49, boneCol, 2)
    c.line(24, 12, 41, 44, boneCol, 2)
    c.line(24, 12, 59, 34, boneCol, 2)
    // Crisp glowing veins inside membrane panels
    c.line(12, 23, 14, 42, veinCol, 1)
    c.line(31, 18, 32, 39, veinCol, 1)
    c.line(45, 19, 49, 34, veinCol, 1)
    c.outline([10, 10, 16, 255])
    c.save(fileName)
  }

  // 1-4: 4 Lunar scalloped dragon/bat/earth/galaxy wings
  buildDragonSprite(
    'wing_dragon_emerald.png',
    [22, 48, 36], [52, 211, 153],
    [6, 78, 59], [16, 185, 129], [52, 211, 153],
    [167, 243, 208], [6, 95, 70]
  )
  buildDragonSprite(
    'wing_demon_crimson.png',
    [32, 10, 14], [127, 29, 29],
    [100, 16, 24], [185, 28, 28], [239, 68, 68],
    [251, 113, 133], [69, 10, 10]
  )
  buildDragonSprite(
    'wing_earth_elemental.png',
    [30, 41, 59], [71, 85, 105],
    [30, 41, 59], [51, 65, 85], [100, 116, 139],
    [132, 204, 22], [163, 230, 53]
  )
  {
    const c = makeCanvas(64, 64)
    for (let x = 2; x <= 60; x++) {
      const u = (x - 2) / 58
      const topY = Math.round(28 - Math.sin(u * Math.PI * 0.65) * 21 + (u > 0.72 ? (u - 0.72) * 22 : 0))
      const scallop = Math.abs(Math.sin(u * Math.PI * 3.0)) * 9
      const botY = Math.round(52 - scallop - u * 8)
      for (let y = topY; y <= botY; y++) {
        const star = hash2(x * 3.1, y * 2.7)
        if (star > 0.965) c.set(x, y, [224, 231, 255])
        else if (star > 0.93) c.set(x, y, [129, 140, 248])
        else if (Math.abs((y - 26) - Math.sin(u * 6.0) * 8) < 4) c.set(x, y, [49, 46, 129])
        else c.set(x, y, [15, 12, 30])
      }
    }
    c.line(2, 29, 24, 11, [49, 46, 129], 3)
    c.line(24, 11, 58, 14, [79, 70, 229], 2)
    c.line(24, 11, 23, 49, [30, 27, 75], 2)
    c.line(24, 11, 42, 44, [30, 27, 75], 2)
    c.outline([6, 4, 14, 255])
    c.save('wing_galaxy_black.png')
  }

  // 5: Floating Crystal Amethyst Shards (zero webbing, pure faceted shards)
  {
    const c = makeCanvas(64, 64)
    const shards = [
      [[6, 30], [18, 12], [22, 26], [10, 38], [217, 70, 239], [245, 208, 254], [134, 25, 143]],
      [[20, 24], [38, 6], [42, 22], [24, 34], [192, 38, 211], [250, 232, 255], [112, 26, 117]],
      [[34, 22], [58, 12], [56, 26], [36, 32], [232, 121, 249], [255, 255, 255], [162, 28, 175]],
      [[22, 38], [48, 30], [44, 42], [24, 46], [192, 132, 252], [243, 232, 255], [88, 28, 135]],
      [[10, 44], [32, 42], [28, 54], [12, 54], [168, 85, 247], [233, 213, 255], [76, 29, 149]]
    ]
    for (const [p0, p1, p2, p3, mid, hi, dk] of shards) {
      const minX = Math.min(p0[0], p1[0], p2[0], p3[0])
      const maxX = Math.max(p0[0], p1[0], p2[0], p3[0])
      const minY = Math.min(p0[1], p1[1], p2[1], p3[1])
      const maxY = Math.max(p0[1], p1[1], p2[1], p3[1])
      const midY = (minY + maxY) * 0.5
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const u = (x - minX) / Math.max(1, maxX - minX)
          const top = p0[1] + (p1[1] - p0[1]) * Math.min(1, u * 1.15)
          const bot = p3[1] + (p2[1] - p3[1]) * Math.min(1, u * 1.15)
          if (y >= top && y <= bot) {
            c.set(x, y, y < midY - 2 ? hi : y > midY + 3 ? dk : mid)
          }
        }
      }
      c.line(p0[0], p0[1], p2[0], p2[1], hi, 1)
    }
    c.outline([28, 8, 42, 255])
    c.save('wing_crystal_amethyst.png')
  }

  // 6: Cyber Orange Energy Blades
  {
    const c = makeCanvas(64, 64)
    c.rect(2, 22, 11, 20, [30, 41, 59])
    c.rect(3, 24, 9, 16, [51, 65, 85])
    c.rect(5, 28, 4, 8, [251, 146, 60])
    const blades = [
      [12, 22, 61, 8, 7],
      [12, 29, 56, 20, 6],
      [12, 36, 48, 34, 5],
      [12, 42, 37, 48, 4]
    ]
    for (const [x0, y0, x1, y1, th] of blades) {
      c.line(x0, y0, x1, y1, [234, 88, 12], th)
      c.line(x0, y0, x1, y1, [251, 146, 60], Math.max(1, th - 2))
      c.line(x0 + 2, y0 - 1, x1 - 2, y1 - 1, [255, 237, 213], 1)
    }
    c.outline([15, 23, 42, 255])
    c.save('wing_cyber_orange.png')
  }

  // 7: Ice Frost Angular Icicle Feathers
  {
    const c = makeCanvas(64, 64)
    for (let i = 0; i < 6; i++) {
      const y0 = 10 + i * 7
      const len = 58 - i * 6
      for (let x = 4; x < len; x++) {
        const u = (x - 4) / (len - 4)
        const halfH = Math.max(1, Math.round((1 - u * 0.85) * 5.0))
        const cy = Math.round(y0 + u * (i - 1.5) * 4 + 14)
        for (let dy = -halfH; dy <= halfH; dy++) {
          const col = dy < -1 ? [240, 249, 255] : dy > 1 ? [2, 132, 199] : [56, 189, 248]
          c.set(x, cy + dy, col)
        }
      }
    }
    c.line(2, 26, 26, 12, [224, 242, 254], 3)
    c.outline([8, 47, 73, 255])
    c.save('wing_ice_frost.png')
  }

  // 8: Eye Seraph (Layered White Feathers + Crisp Purple Eye Motif)
  {
    const c = makeCanvas(64, 64)
    for (let i = 0; i < 7; i++) {
      const len = 59 - i * 5.5
      for (let x = 4; x < len; x++) {
        const u = (x - 4) / (len - 4)
        const halfH = Math.max(1, Math.round(Math.sin(Math.min(1, u + 0.15) * Math.PI) * 5.2))
        const cy = Math.round(14 + i * 6 + u * (i * 1.4 - 4))
        for (let dy = -halfH; dy <= halfH; dy++) {
          const col = dy < -1 ? [255, 255, 255] : dy > 2 ? [148, 163, 184] : [226, 232, 240]
          c.set(x, cy + dy, col)
        }
      }
    }
    // Stylized purple seraph eye in upper center
    for (let y = 16; y <= 30; y++) {
      for (let x = 22; x <= 44; x++) {
        const dx = (x - 33) / 11
        const dy = (y - 23) / 6.5
        if (dx * dx + dy * dy <= 1.0) c.set(x, y, [255, 255, 255])
        if (Math.abs(dx * dx + dy * dy - 0.92) < 0.22) c.set(x, y, [126, 34, 206])
        if (dx * dx + dy * dy <= 0.28) c.set(x, y, [168, 85, 247])
        if (dx * dx + dy * dy <= 0.08) c.set(x, y, [15, 10, 28])
      }
    }
    c.line(3, 25, 28, 11, [248, 250, 252], 3)
    c.outline([30, 27, 46, 255])
    c.save('wing_eye_seraph.png')
  }

  // =========================================================================
  // HD 128x128 4x4 MULTI-REGION SCULPTED UV ATLASES (32x32 px per tile (tx, ty))
  // Row 0: (0,0) Face/Visor | (1,0) Helm/Hood/Shell | (2,0) Chest Front | (3,0) Back/Cloak/Spine
  // Row 1: (0,1) Pauldron/Limb Plate | (1,1) Emissive/Energy/Gold/Horn/Beak | (2,1) Cloth Drape/Tasset/Plumage | (3,1) Dark Undersuit/Void/Joints
  // =========================================================================
  const lerp = (a, b, t) => a + (b - a) * t
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
  const mixCol = (c1, c2, t) => {
    const tt = clamp(t, 0, 1)
    return [
      lerp(c1[0], c2[0], tt),
      lerp(c1[1], c2[1], tt),
      lerp(c1[2], c2[2], tt),
      lerp(c1.length > 3 ? c1[3] : 255, c2.length > 3 ? c2[3] : 255, tt)
    ]
  }

  const makeAtlas128 = () => {
    const w = 128
    const h = 128
    const data = new Uint8ClampedArray(w * h * 4)
    const set = (x, y, col) => {
      const ix = Math.round(x)
      const iy = Math.round(y)
      if (ix < 0 || ix >= w || iy < 0 || iy >= h) return
      const i = (iy * w + ix) * 4
      data[i] = clamp(col[0], 0, 255)
      data[i + 1] = clamp(col[1], 0, 255)
      data[i + 2] = clamp(col[2], 0, 255)
      data[i + 3] = col.length >= 4 ? clamp(col[3], 0, 255) : 255
    }
    const blend = (x, y, col, alpha = 1) => {
      const ix = Math.round(x)
      const iy = Math.round(y)
      if (ix < 0 || ix >= w || iy < 0 || iy >= h) return
      const a = clamp((col.length >= 4 ? col[3] / 255 : 1) * alpha, 0, 1)
      const i = (iy * w + ix) * 4
      data[i] = lerp(data[i], col[0], a)
      data[i + 1] = lerp(data[i + 1], col[1], a)
      data[i + 2] = lerp(data[i + 2], col[2], a)
      data[i + 3] = Math.max(data[i + 3], a * 255)
    }
    const tile = (tx, ty, fn) => {
      const x0 = tx * 32
      const y0 = ty * 32
      for (let py = 0; py < 32; py++) {
        const v = py / 31
        for (let px = 0; px < 32; px++) {
          const u = px / 31
          const col = fn(u, v, px, py)
          if (col) set(x0 + px, y0 + py, col)
        }
      }
    }
    const drawGlow = (tx, ty, cx, cy, rx, ry, innerCol, outerCol, falloff = 1.8) => {
      const x0 = tx * 32
      const y0 = ty * 32
      for (let py = 0; py < 32; py++) {
        for (let px = 0; px < 32; px++) {
          const dx = (px - cx) / rx
          const dy = (py - cy) / ry
          const d = Math.hypot(dx, dy)
          if (d <= 1.0) {
            const k = Math.pow(1.0 - d, falloff)
            blend(x0 + px, y0 + py, mixCol(outerCol, innerCol, Math.pow(1.0 - d, 0.8)), k)
          }
        }
      }
    }
    const drawLine = (tx, ty, ax, ay, bx, by, col, radius = 1.0, alpha = 1.0) => {
      const x0 = tx * 32
      const y0 = ty * 32
      const minX = clamp(Math.floor(Math.min(ax, bx) - radius - 1), 0, 31)
      const maxX = clamp(Math.ceil(Math.max(ax, bx) + radius + 1), 0, 31)
      const minY = clamp(Math.floor(Math.min(ay, by) - radius - 1), 0, 31)
      const maxY = clamp(Math.ceil(Math.max(ay, by) + radius + 1), 0, 31)
      const abx = bx - ax
      const aby = by - ay
      const abLen2 = Math.max(1e-5, abx * abx + aby * aby)
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const t = clamp(((px - ax) * abx + (py - ay) * aby) / abLen2, 0, 1)
          const d = Math.hypot(px - (ax + abx * t), py - (ay + aby * t))
          if (d <= radius + 0.6) {
            const aa = clamp((radius + 0.6 - d) / 0.8, 0, 1) * alpha
            blend(x0 + px, y0 + py, col, aa)
          }
        }
      }
    }
    const fillArmorTile = (tx, ty, base, dark, light, accent, opts = {}) => {
      const { bevel = 3, trim = false, pleats = false, hex = false, stone = false, leather = false, lamellar = false, seed = 1 } = opts
      tile(tx, ty, (u, v, px, py) => {
        const g = (1 - v) * 0.45 + (1 - u) * 0.25 + (1 - Math.abs(u - 0.5) * 1.4) * 0.3
        let col = mixCol(dark, light, clamp(g * 0.85, 0, 1))
        const n = (hash2(px * 0.65 + seed * 7, py * 0.65 + seed * 13) - 0.5) * 0.14
        col = [col[0] + n * 48, col[1] + n * 48, col[2] + n * 48, 255]

        if (pleats) {
          const fold = Math.sin(u * Math.PI * 6.0 + v * 0.8) * 0.5 + 0.5
          col = mixCol(dark, light, 0.15 + fold * 0.55)
          if (v > 0.82) col = mixCol(col, accent, 0.72)
          if (v > 0.77 && v <= 0.82) col = mixCol(col, dark, 0.6)
        }
        if (hex) {
          const hx = (px / 6.0) + ((Math.floor(py / 5.0) % 2) * 0.5)
          const hy = py / 5.0
          const fd = Math.hypot((hx % 1) - 0.5, (hy % 1) - 0.5)
          if (fd > 0.41) col = mixCol(col, dark, 0.52)
          else if (fd < 0.22) col = mixCol(col, light, 0.28)
        }
        if (stone) {
          const crack = Math.abs(Math.sin(px * 0.42 + py * 0.31 + seed)) * Math.abs(Math.cos(px * 0.18 - py * 0.47))
          if (crack < 0.055) col = mixCol(col, accent, 0.68)
          else if (crack < 0.1) col = mixCol(col, dark, 0.65)
        }
        if (leather) {
          const grain = Math.sin(px * 1.4 + hash2(px, py) * 1.8) * 0.08
          col = mixCol(dark, base, clamp(0.45 + (1 - v) * 0.35 + grain, 0, 1))
          if ((px === 4 || px === 27) && py % 4 < 2) col = mixCol(col, accent, 0.55)
        }
        if (lamellar) {
          const row = py % 8
          if (row === 0 || row === 1) col = mixCol(col, light, 0.45)
          else if (row === 6) col = mixCol(col, accent, 0.82)
          else if (row === 7) col = mixCol(col, dark, 0.7)
          else col = mixCol(base, dark, row / 10)
          if (px % 8 === 0 && row > 2 && row < 6) col = mixCol(col, accent, 0.65)
        }
        if (bevel > 0) {
          const edgeL = px < bevel
          const edgeT = py < bevel
          const edgeR = px >= 32 - bevel
          const edgeB = py >= 32 - bevel
          if (edgeT || edgeL) col = mixCol(col, light, edgeT && edgeL ? 0.55 : 0.32)
          if (edgeB || edgeR) col = mixCol(col, dark, edgeB && edgeR ? 0.72 : 0.48)
        }
        if (trim && (px <= 1 || px >= 30 || py <= 1 || py >= 30)) {
          col = mixCol(col, accent, 0.88)
        }
        return col
      })
    }
    const save = (fileName) => {
      const raw = Buffer.alloc(h * (1 + w * 4))
      for (let y = 0; y < h; y++) {
        const row = y * (1 + w * 4)
        raw[row] = 0
        for (let x = 0; x < w; x++) {
          const src = (y * w + x) * 4
          const dst = row + 1 + x * 4
          raw[dst] = data[src]
          raw[dst + 1] = data[src + 1]
          raw[dst + 2] = data[src + 2]
          raw[dst + 3] = data[src + 3]
        }
      }
      const ihdr = Buffer.alloc(13)
      ihdr.writeUInt32BE(w, 0)
      ihdr.writeUInt32BE(h, 4)
      ihdr[8] = 8
      ihdr[9] = 6
      const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', ihdr),
        chunk('IDAT', zlib.deflateSync(raw)),
        chunk('IEND', Buffer.alloc(0))
      ])
      fs.writeFileSync(path.join(OUT_DIR, fileName), png)
      fs.writeFileSync(path.join(WEB_COSMETICS_DIR, fileName), png)
    }
    return { set, blend, tile, drawGlow, drawLine, fillArmorTile, save }
  }

  // Helper: fill unused lower rows (rows 2 & 3) cleanly with dark undersuit tone so mipmaps never leak white/transparent
  const fillLowerRows = (a, col) => {
    for (let ty = 2; ty < 4; ty++) {
      for (let tx = 0; tx < 4; tx++) {
        a.tile(tx, ty, () => [col[0], col[1], col[2], 255])
      }
    }
  }

  // --- 8 HD 128x128 SUIT ATLASES ---

  // 1. suit_void.png — Lunar Shadow Void Walker
  {
    const a = makeAtlas128()
    fillLowerRows(a, [5, 3, 12])
    // (0,0) Recessed pitch-black shadow face with glowing white crescent eyes & sinister grin
    a.tile(0, 0, (u, v) => {
      const r = Math.hypot(u - 0.5, v - 0.5)
      return mixCol([2, 1, 6, 255], [16, 8, 32, 255], clamp(r * 1.1, 0, 1))
    })
    a.drawGlow(0, 0, 9.5, 13.5, 6.2, 4.2, [255, 255, 255], [192, 132, 252], 1.4)
    a.drawGlow(0, 0, 22.5, 13.5, 6.2, 4.2, [255, 255, 255], [192, 132, 252], 1.4)
    a.drawLine(0, 0, 5.5, 11.5, 12.5, 14.2, [255, 255, 255], 1.6)
    a.drawLine(0, 0, 26.5, 11.5, 19.5, 14.2, [255, 255, 255], 1.6)
    a.drawLine(0, 0, 7.5, 13.2, 12.0, 15.0, [255, 255, 255], 1.1)
    a.drawLine(0, 0, 24.5, 13.2, 20.0, 15.0, [255, 255, 255], 1.1)
    // Sinister jagged crescent grin
    for (let i = 0; i < 6; i++) {
      const x0 = 6.5 + i * 3.1
      const y0 = 22.0 + Math.pow((i - 2.5) / 2.5, 2) * -2.2
      const x1 = x0 + 3.1
      const y1 = 22.0 + Math.pow((i + 1 - 2.5) / 2.5, 2) * -2.2
      a.drawLine(0, 0, x0, y0, x1, y1, [255, 255, 255], 1.0)
      if (i % 2 === 0) a.drawLine(0, 0, x0 + 1.5, y0 - 1.2, x0 + 1.5, y0 + 2.8, [245, 235, 255], 0.85)
    }
    // (1,0) Draped shadow hood cloth
    a.fillArmorTile(1, 0, [18, 12, 34], [6, 3, 14], [46, 30, 78], [168, 85, 247], { pleats: true, bevel: 2, seed: 2 })
    // (2,0) Obsidian-violet chest harness
    a.fillArmorTile(2, 0, [16, 11, 30], [5, 3, 12], [44, 28, 76], [216, 180, 254], { bevel: 3, trim: true, seed: 5 })
    a.drawLine(2, 0, 3, 3, 16, 17, [192, 132, 252], 1.3)
    a.drawLine(2, 0, 29, 3, 16, 17, [192, 132, 252], 1.3)
    a.drawLine(2, 0, 16, 17, 16, 29, [168, 85, 247], 1.2)
    a.drawGlow(2, 0, 16, 13, 6.5, 6.5, [255, 255, 255], [168, 85, 247], 1.6)
    // (3,0) Hooded back mantle with violet spine rune
    a.fillArmorTile(3, 0, [14, 9, 28], [5, 3, 12], [38, 24, 66], [192, 132, 252], { pleats: true, bevel: 2, seed: 9 })
    a.drawLine(3, 0, 16, 4, 16, 27, [192, 132, 252], 1.0, 0.8)
    // (0,1) Shadow pauldron/gauntlet
    a.fillArmorTile(0, 1, [20, 14, 38], [7, 4, 16], [52, 34, 92], [216, 180, 254], { bevel: 3, trim: true, seed: 11 })
    // (1,1) Emissive white-violet void energy
    a.tile(1, 1, (u, v) => {
      const d = Math.hypot(u - 0.5, v - 0.5)
      return mixCol([255, 255, 255, 255], [147, 51, 234, 255], clamp(d * 1.45, 0, 1))
    })
    // (2,1) Flared shadow coat tail with violet hem
    a.fillArmorTile(2, 1, [16, 10, 30], [5, 2, 10], [42, 26, 74], [216, 180, 254], { pleats: true, bevel: 1, seed: 13 })
    // (3,1) Pitch-black recessed void interior
    a.tile(3, 1, (u, v) => mixCol([2, 1, 5, 255], [10, 6, 20, 255], v * 0.6))
    a.save('suit_void.png')
  }

  // 2. suit_fire.png — Lunar Inferno / Magma Warlord
  {
    const a = makeAtlas128()
    fillLowerRows(a, [24, 8, 10])
    a.fillArmorTile(0, 0, [34, 12, 16], [14, 4, 8], [76, 28, 28], [251, 146, 60], { stone: true, bevel: 2, seed: 2 })
    a.tile(0, 0, (u, v) => (v > 0.30 && v < 0.56 && u > 0.14 && u < 0.86) ? [12, 4, 6, 255] : null)
    a.drawGlow(0, 0, 10.5, 13.5, 5.5, 3.2, [254, 249, 195], [234, 88, 12], 1.2)
    a.drawGlow(0, 0, 21.5, 13.5, 5.5, 3.2, [254, 249, 195], [234, 88, 12], 1.2)
    a.drawLine(0, 0, 7, 12.2, 13, 14.5, [254, 240, 138], 1.35)
    a.drawLine(0, 0, 25, 12.2, 19, 14.5, [254, 240, 138], 1.35)
    a.drawLine(0, 0, 16, 4, 16, 9, [251, 146, 60], 1.0)
    a.fillArmorTile(1, 0, [48, 16, 18], [18, 6, 8], [96, 36, 32], [249, 115, 22], { stone: true, bevel: 3, seed: 6 })
    a.fillArmorTile(2, 0, [44, 14, 16], [16, 5, 8], [98, 34, 30], [251, 146, 60], { stone: true, bevel: 3, trim: true, seed: 9 })
    a.drawLine(2, 0, 3, 4, 16, 18, [253, 224, 71], 1.5)
    a.drawLine(2, 0, 29, 4, 16, 18, [253, 224, 71], 1.5)
    a.drawLine(2, 0, 6, 28, 16, 18, [249, 115, 22], 1.2)
    a.drawLine(2, 0, 26, 28, 16, 18, [249, 115, 22], 1.2)
    a.drawGlow(2, 0, 16, 14, 7.2, 7.2, [254, 249, 195], [220, 38, 38], 1.5)
    a.fillArmorTile(3, 0, [38, 12, 16], [16, 5, 8], [86, 28, 28], [249, 115, 22], { stone: true, bevel: 3, seed: 12 })
    a.drawLine(3, 0, 16, 3, 16, 28, [251, 146, 60], 1.4)
    a.fillArmorTile(0, 1, [54, 18, 20], [20, 6, 10], [112, 42, 34], [251, 146, 60], { stone: true, bevel: 3, trim: true, seed: 14 })
    a.tile(1, 1, (u, v) => {
      const n = Math.sin(u * 10 + v * 7) * 0.14
      return mixCol([254, 249, 195, 255], [220, 38, 38, 255], clamp(v * 0.95 + n, 0, 1))
    })
    a.fillArmorTile(2, 1, [40, 12, 14], [14, 4, 8], [82, 24, 22], [251, 146, 60], { pleats: true, bevel: 2, seed: 17 })
    a.fillArmorTile(3, 1, [20, 8, 10], [10, 4, 6], [38, 14, 16], [234, 88, 12], { bevel: 2, seed: 19 })
    a.save('suit_fire.png')
  }

  // 3. suit_air.png — Lunar Tempest / Valkyrie Aero
  {
    const a = makeAtlas128()
    fillLowerRows(a, [120, 140, 168])
    a.fillArmorTile(0, 0, [226, 232, 240], [148, 163, 184], [255, 255, 255], [56, 189, 248], { bevel: 3, seed: 3 })
    a.drawLine(0, 0, 4, 12.5, 28, 12.5, [15, 23, 42], 3.8)
    a.drawGlow(0, 0, 16, 13, 13, 4.5, [224, 242, 254], [2, 132, 199], 1.3)
    a.drawLine(0, 0, 6, 13, 26, 13, [224, 242, 254], 1.5)
    a.drawLine(0, 0, 16, 3, 16, 8, [56, 189, 248], 1.1)
    a.fillArmorTile(1, 0, [232, 240, 248], [148, 163, 184], [255, 255, 255], [56, 189, 248], { bevel: 3, seed: 7 })
    a.fillArmorTile(2, 0, [228, 236, 246], [134, 152, 178], [255, 255, 255], [56, 189, 248], { bevel: 3, trim: true, seed: 10 })
    a.drawLine(2, 0, 4, 5, 16, 16, [56, 189, 248], 1.4)
    a.drawLine(2, 0, 28, 5, 16, 16, [56, 189, 248], 1.4)
    a.drawGlow(2, 0, 16, 14, 6.2, 6.2, [240, 249, 255], [14, 165, 233], 1.4)
    a.fillArmorTile(3, 0, [214, 224, 238], [128, 146, 172], [255, 255, 255], [56, 189, 248], { bevel: 3, seed: 13 })
    a.fillArmorTile(0, 1, [230, 238, 248], [140, 158, 184], [255, 255, 255], [56, 189, 248], { bevel: 3, trim: true, seed: 15 })
    a.tile(1, 1, (u, v) => mixCol([240, 249, 255, 255], [14, 165, 233, 255], clamp(Math.hypot(u - 0.5, v - 0.5) * 1.4, 0, 1)))
    a.fillArmorTile(2, 1, [224, 236, 248], [125, 146, 174], [255, 255, 255], [56, 189, 248], { pleats: true, bevel: 1, seed: 18 })
    a.fillArmorTile(3, 1, [54, 72, 98], [26, 38, 56], [96, 118, 148], [56, 189, 248], { bevel: 2, seed: 20 })
    a.save('suit_air.png')
  }

  // 4. suit_earth.png — Lunar Terra / Emerald Crystal Titan
  {
    const a = makeAtlas128()
    fillLowerRows(a, [28, 36, 46])
    a.fillArmorTile(0, 0, [48, 60, 74], [22, 28, 38], [88, 106, 126], [16, 185, 129], { stone: true, bevel: 3, seed: 4 })
    a.drawLine(0, 0, 5, 14, 27, 14, [6, 38, 28], 3.4)
    a.drawGlow(0, 0, 10.5, 14, 4.8, 3.0, [167, 243, 208], [5, 150, 105], 1.3)
    a.drawGlow(0, 0, 21.5, 14, 4.8, 3.0, [167, 243, 208], [5, 150, 105], 1.3)
    a.fillArmorTile(1, 0, [52, 66, 82], [24, 30, 40], [92, 112, 134], [16, 185, 129], { stone: true, bevel: 3, seed: 8 })
    a.fillArmorTile(2, 0, [50, 62, 78], [20, 28, 38], [94, 112, 132], [52, 211, 153], { stone: true, bevel: 3, trim: true, seed: 11 })
    a.drawGlow(2, 0, 16, 14, 7.5, 7.5, [209, 250, 229], [5, 150, 105], 1.5)
    a.fillArmorTile(3, 0, [44, 56, 70], [20, 26, 36], [82, 100, 120], [16, 185, 129], { stone: true, bevel: 3, seed: 15 })
    a.fillArmorTile(0, 1, [54, 68, 86], [24, 30, 42], [96, 118, 142], [52, 211, 153], { stone: true, bevel: 3, trim: true, seed: 17 })
    a.tile(1, 1, (u, v) => {
      const facet = Math.abs(u - 0.5) * 0.7 + Math.abs(v - 0.45) * 0.8
      return mixCol([209, 250, 229, 255], [6, 95, 70, 255], clamp(facet * 1.45, 0, 1))
    })
    a.fillArmorTile(2, 1, [40, 52, 66], [18, 24, 34], [76, 94, 116], [52, 211, 153], { pleats: true, bevel: 2, seed: 20 })
    a.fillArmorTile(3, 1, [26, 34, 44], [12, 16, 22], [48, 60, 76], [16, 185, 129], { bevel: 2, seed: 22 })
    a.save('suit_earth.png')
  }

  // 5. suit_plague.png — Lunar Victorian Plague Doctor
  {
    const a = makeAtlas128()
    fillLowerRows(a, [22, 24, 32])
    // (0,0) Stitched dark leather mask w/ round glowing emerald goggles (3D beak sculpted separately!)
    a.fillArmorTile(0, 0, [28, 30, 40], [12, 12, 18], [56, 58, 74], [217, 179, 82], { leather: true, bevel: 2, seed: 5 })
    a.drawGlow(0, 0, 9.5, 13.0, 5.2, 5.2, [187, 247, 208], [22, 163, 74], 1.2)
    a.drawGlow(0, 0, 22.5, 13.0, 5.2, 5.2, [187, 247, 208], [22, 163, 74], 1.2)
    a.drawLine(0, 0, 16, 18, 16, 29, [180, 140, 62], 0.9, 0.8)
    // (1,0) Oiled dark leather cavalier hat / cowl
    a.fillArmorTile(1, 0, [26, 28, 38], [10, 10, 16], [58, 60, 78], [180, 140, 62], { leather: true, bevel: 2, seed: 8 })
    // (2,0) Victorian buttoned waistcoat + diagonal brown baldric strap
    a.fillArmorTile(2, 0, [24, 28, 40], [10, 12, 18], [54, 60, 78], [217, 179, 82], { leather: true, bevel: 2, seed: 12 })
    a.drawLine(2, 0, 4, 2, 28, 29, [120, 53, 15], 3.2)
    a.drawLine(2, 0, 4, 2, 28, 29, [180, 83, 9], 1.2)
    for (const by of [8, 14, 20, 26]) a.drawGlow(2, 0, 16, by, 1.8, 1.8, [254, 240, 138], [180, 140, 62], 1.0)
    // (3,0) Coat back center seam
    a.fillArmorTile(3, 0, [22, 26, 36], [10, 12, 18], [48, 54, 70], [180, 140, 62], { pleats: true, bevel: 2, seed: 16 })
    a.drawLine(3, 0, 16, 2, 16, 30, [10, 10, 14], 1.0)
    // (0,1) Stitched leather mantle/cuff
    a.fillArmorTile(0, 1, [30, 32, 44], [12, 12, 20], [64, 66, 84], [217, 179, 82], { leather: true, bevel: 3, trim: true, seed: 18 })
    // (1,1) Aged ivory/bone curved bird-beak material (smooth gradient shading)
    a.tile(1, 1, (u, v) => {
      const grain = Math.sin(u * 24) * 0.04
      return mixCol([236, 232, 220, 255], [148, 142, 126, 255], clamp(v * 0.8 + Math.abs(u - 0.5) * 0.4 + grain, 0, 1))
    })
    // (2,1) Flared trench-coat skirt pleats w/ subtle green alchemist trim
    a.fillArmorTile(2, 1, [20, 24, 34], [8, 10, 16], [46, 52, 68], [34, 197, 94], { pleats: true, bevel: 1, seed: 21 })
    // (3,1) Dark leather boots/joints
    a.fillArmorTile(3, 1, [18, 16, 22], [8, 7, 10], [40, 36, 46], [217, 179, 82], { leather: true, bevel: 2, seed: 24 })
    a.save('suit_plague.png')
  }

  // 6. suit_samurai.png — Lunar Golden Shogun / O-Yoroi
  {
    const a = makeAtlas128()
    fillLowerRows(a, [88, 16, 16])
    // (0,0) Crimson & gold Menpo demon mask + dark brow visor shadow
    a.fillArmorTile(0, 0, [136, 22, 24], [64, 10, 12], [210, 42, 42], [250, 204, 21], { bevel: 2, seed: 6 })
    a.tile(0, 0, (u, v) => v < 0.44 ? [18, 8, 12, 255] : null)
    a.drawGlow(0, 0, 10, 10.5, 4.8, 2.8, [254, 249, 195], [234, 179, 8], 1.2)
    a.drawGlow(0, 0, 22, 10.5, 4.8, 2.8, [254, 249, 195], [234, 179, 8], 1.2)
    a.drawLine(0, 0, 4, 20, 16, 17, [250, 204, 21], 1.6)
    a.drawLine(0, 0, 28, 20, 16, 17, [250, 204, 21], 1.6)
    a.drawLine(0, 0, 9, 25, 23, 25, [254, 243, 199], 1.3)
    // (1,0) Lacquered crimson Kabuto steel w/ gold rivets
    a.fillArmorTile(1, 0, [148, 24, 26], [76, 12, 14], [222, 48, 48], [250, 204, 21], { bevel: 3, trim: true, seed: 10 })
    for (const rx of [6, 16, 26]) a.drawGlow(1, 0, rx, 6, 1.5, 1.5, [254, 249, 195], [202, 138, 4], 1.0)
    // (2,0) Lamellar Do cuirass w/ gold lacing
    a.fillArmorTile(2, 0, [154, 26, 28], [80, 12, 14], [220, 46, 46], [250, 204, 21], { lamellar: true, bevel: 2, trim: true, seed: 13 })
    // (3,0) Lamellar back plate
    a.fillArmorTile(3, 0, [142, 22, 24], [72, 10, 12], [206, 40, 40], [250, 204, 21], { lamellar: true, bevel: 2, seed: 16 })
    // (0,1) Cascading Sode shoulder shield plate
    a.fillArmorTile(0, 1, [162, 28, 30], [84, 12, 14], [228, 52, 52], [250, 204, 21], { lamellar: true, bevel: 2, trim: true, seed: 19 })
    // (1,1) Gleaming brushed 24k Shogun Gold
    a.tile(1, 1, (u, v) => {
      const sheen = Math.pow(Math.max(0, 1.0 - Math.abs(u + v - 0.9) * 1.6), 2)
      return mixCol(mixCol([161, 98, 7, 255], [250, 204, 21, 255], clamp(1 - v * 0.6, 0, 1)), [254, 249, 195, 255], sheen * 0.85)
    })
    // (2,1) Kusazuri laced tasset skirt
    a.fillArmorTile(2, 1, [138, 22, 24], [68, 10, 12], [202, 42, 42], [250, 204, 21], { lamellar: true, bevel: 1, trim: true, seed: 22 })
    // (3,1) Dark silk undergarments & gold-tied greave lining
    a.fillArmorTile(3, 1, [28, 16, 20], [12, 6, 10], [54, 30, 36], [250, 204, 21], { pleats: true, bevel: 1, seed: 25 })
    a.save('suit_samurai.png')
  }

  // 7. suit_cyber.png — Lunar Cyber / Mecha Exosuit
  {
    const a = makeAtlas128()
    fillLowerRows(a, [12, 20, 36])
    a.fillArmorTile(0, 0, [26, 38, 62], [10, 16, 28], [66, 88, 126], [34, 211, 238], { hex: true, bevel: 3, seed: 7 })
    a.drawLine(0, 0, 3, 12, 29, 12, [6, 182, 212], 4.2)
    a.drawGlow(0, 0, 16, 12.5, 13.5, 4.5, [236, 254, 255], [6, 182, 212], 1.2)
    a.drawLine(0, 0, 6, 12.5, 26, 12.5, [255, 255, 255], 1.3)
    a.fillArmorTile(1, 0, [30, 44, 70], [12, 18, 32], [74, 98, 138], [34, 211, 238], { hex: true, bevel: 3, seed: 11 })
    a.fillArmorTile(2, 0, [28, 42, 68], [10, 16, 30], [72, 96, 136], [34, 211, 238], { hex: true, bevel: 3, trim: true, seed: 14 })
    a.drawGlow(2, 0, 16, 14, 7.2, 7.2, [236, 254, 255], [6, 182, 212], 1.4)
    a.drawLine(2, 0, 4, 25, 28, 25, [34, 211, 238], 1.1)
    a.fillArmorTile(3, 0, [24, 36, 58], [10, 14, 26], [62, 84, 120], [34, 211, 238], { hex: true, bevel: 3, seed: 17 })
    a.drawLine(3, 0, 16, 3, 16, 28, [34, 211, 238], 1.6)
    a.fillArmorTile(0, 1, [32, 46, 74], [12, 18, 34], [78, 102, 144], [34, 211, 238], { hex: true, bevel: 3, trim: true, seed: 20 })
    a.tile(1, 1, (u, v) => {
      const scan = Math.sin(v * 38) * 0.08
      return mixCol([236, 254, 255, 255], [8, 145, 178, 255], clamp(Math.hypot(u - 0.5, v - 0.5) * 1.4 + scan, 0, 1))
    })
    a.fillArmorTile(2, 1, [22, 34, 54], [10, 14, 24], [58, 78, 112], [34, 211, 238], { bevel: 2, trim: true, seed: 23 })
    a.fillArmorTile(3, 1, [14, 20, 34], [6, 10, 18], [32, 44, 68], [34, 211, 238], { hex: true, bevel: 2, seed: 26 })
    a.save('suit_cyber.png')
  }

  // 8. suit_reaper.png — Lunar Grim Reaper / Soul Harvester
  {
    const a = makeAtlas128()
    fillLowerRows(a, [8, 5, 16])
    a.tile(0, 0, (u, v) => mixCol([2, 1, 6, 255], [18, 8, 34, 255], clamp(Math.hypot(u - 0.5, v - 0.5) * 1.2, 0, 1)))
    a.drawGlow(0, 0, 10.5, 14.0, 5.5, 4.0, [250, 245, 255], [168, 85, 247], 1.4)
    a.drawGlow(0, 0, 21.5, 14.0, 5.5, 4.0, [250, 245, 255], [168, 85, 247], 1.4)
    a.drawLine(0, 0, 7, 13, 12.5, 15.2, [255, 255, 255], 1.3)
    a.drawLine(0, 0, 25, 13, 19.5, 15.2, [255, 255, 255], 1.3)
    a.fillArmorTile(1, 0, [22, 14, 38], [6, 3, 14], [52, 32, 82], [192, 132, 252], { pleats: true, bevel: 2, seed: 8 })
    a.fillArmorTile(2, 0, [20, 12, 36], [6, 3, 14], [50, 30, 80], [192, 132, 252], { bevel: 3, trim: true, seed: 12 })
    // Pale skeletal rib arches across chest
    for (const ry of [9, 15, 21]) {
      a.drawLine(2, 0, 5, ry, 13, ry + 1.5, [226, 232, 240], 1.4, 0.9)
      a.drawLine(2, 0, 27, ry, 19, ry + 1.5, [226, 232, 240], 1.4, 0.9)
    }
    a.drawGlow(2, 0, 16, 15, 5.5, 5.5, [250, 245, 255], [168, 85, 247], 1.5)
    a.fillArmorTile(3, 0, [18, 10, 32], [5, 2, 12], [44, 24, 72], [192, 132, 252], { pleats: true, bevel: 2, seed: 15 })
    a.fillArmorTile(0, 1, [24, 15, 42], [7, 4, 16], [58, 36, 92], [192, 132, 252], { bevel: 3, trim: true, seed: 18 })
    a.tile(1, 1, (u, v) => mixCol([250, 245, 255, 255], [126, 34, 206, 255], clamp(Math.hypot(u - 0.5, v - 0.5) * 1.4, 0, 1)))
    a.fillArmorTile(2, 1, [18, 10, 32], [5, 2, 12], [44, 26, 72], [192, 132, 252], { pleats: true, bevel: 1, seed: 21 })
    a.tile(3, 1, (u, v) => mixCol([2, 1, 5, 255], [12, 6, 22, 255], v * 0.6))
    a.save('suit_reaper.png')
  }

  // --- 8 HD 128x128 COMPANION ATLASES ---
  const buildComp128 = (fileName, base, dark, light, accent, seed, opts = {}) => {
    const a = makeAtlas128()
    fillLowerRows(a, dark)
    a.fillArmorTile(0, 0, base, dark, light, accent, { bevel: 2, seed })
    a.fillArmorTile(1, 0, base, dark, light, accent, { bevel: 2, pleats: opts.pleats, seed: seed + 3 })
    a.fillArmorTile(2, 0, base, dark, light, accent, { bevel: 2, seed: seed + 6 })
    a.fillArmorTile(3, 0, base, dark, light, accent, { bevel: 2, seed: seed + 9 })
    a.fillArmorTile(0, 1, base, dark, light, accent, { bevel: 2, seed: seed + 12 })
    a.tile(1, 1, (u, v) => mixCol(light, accent, clamp(v * 0.8 + Math.abs(u - 0.5) * 0.4, 0, 1)))
    a.fillArmorTile(2, 1, opts.drapeBase || dark, dark, light, accent, { pleats: true, bevel: 1, seed: seed + 15 })
    a.fillArmorTile(3, 1, dark, [Math.max(0, dark[0] - 14), Math.max(0, dark[1] - 14), Math.max(0, dark[2] - 14)], base, accent, { bevel: 1, seed: seed + 18 })
    if (opts.draw) opts.draw(a)
    a.save(fileName)
  }

  buildComp128('comp_yeti.png', [224, 242, 254], [125, 174, 214], [255, 255, 255], [56, 189, 248], 31, {
    pleats: true,
    draw: (a) => {
      a.drawGlow(0, 0, 10, 13, 4.8, 3.8, [224, 242, 254], [14, 165, 233], 1.3)
      a.drawGlow(0, 0, 22, 13, 4.8, 3.8, [224, 242, 254], [14, 165, 233], 1.3)
      a.drawLine(0, 0, 9, 22, 23, 22, [15, 23, 42], 2.2)
      a.drawLine(0, 0, 10, 21, 11, 24, [255, 255, 255], 0.9)
      a.drawLine(0, 0, 22, 21, 21, 24, [255, 255, 255], 0.9)
      a.tile(1, 1, (u, v) => mixCol([240, 249, 255, 255], [2, 132, 199, 255], v))
    }
  })
  buildComp128('comp_lava_tiger.png', [26, 22, 32], [10, 8, 14], [54, 42, 62], [251, 146, 60], 32, {
    draw: (a) => {
      a.drawGlow(0, 0, 10, 13, 4.8, 3.4, [254, 249, 195], [234, 88, 12], 1.3)
      a.drawGlow(0, 0, 22, 13, 4.8, 3.4, [254, 249, 195], [234, 88, 12], 1.3)
      a.drawLine(0, 0, 12, 19, 20, 19, [251, 146, 60], 1.3)
      for (const sx of [6, 16, 26]) {
        a.drawLine(2, 0, sx, 2, sx + 2, 29, [249, 115, 22], 1.8)
        a.drawLine(3, 0, sx, 2, sx - 2, 29, [251, 146, 60], 1.6)
      }
      a.tile(1, 1, (u, v) => mixCol([254, 249, 195, 255], [234, 88, 12, 255], clamp(v * 0.95, 0, 1)))
    }
  })
  buildComp128('comp_santa_sled.png', [185, 28, 28], [112, 16, 20], [239, 68, 68], [250, 204, 21], 33, {
    drapeBase: [138, 92, 54],
    draw: (a) => {
      a.fillArmorTile(0, 0, [252, 216, 190], [220, 168, 140], [255, 238, 224], [255, 255, 255], { bevel: 1, seed: 34 })
      a.drawGlow(0, 0, 10, 12, 2.2, 2.2, [15, 23, 42], [15, 23, 42], 1.0)
      a.drawGlow(0, 0, 22, 12, 2.2, 2.2, [15, 23, 42], [15, 23, 42], 1.0)
      a.drawLine(0, 0, 4, 22, 28, 22, [255, 255, 255], 5.5)
      a.drawGlow(0, 0, 16, 16, 2.5, 2.0, [248, 113, 113], [220, 38, 38], 1.0)
      a.drawLine(2, 0, 2, 4, 30, 4, [250, 204, 21], 1.8)
      a.drawLine(2, 0, 2, 27, 30, 27, [250, 204, 21], 1.8)
      a.tile(1, 1, (u, v) => mixCol([254, 249, 195, 255], [161, 98, 7, 255], clamp(v * 0.8 + Math.abs(u - 0.5) * 0.4, 0, 1)))
    }
  })
  buildComp128('comp_black_cat.png', [26, 24, 34], [10, 10, 16], [58, 54, 74], [250, 204, 21], 35, {
    draw: (a) => {
      a.drawGlow(0, 0, 10, 13, 4.8, 3.8, [254, 249, 195], [234, 179, 8], 1.3)
      a.drawGlow(0, 0, 22, 13, 4.8, 3.8, [254, 249, 195], [234, 179, 8], 1.3)
      a.drawLine(0, 0, 10, 10, 10, 16, [10, 10, 14], 0.9)
      a.drawLine(0, 0, 22, 10, 22, 16, [10, 10, 14], 0.9)
      a.drawGlow(0, 0, 16, 19, 2.8, 2.0, [249, 168, 212], [219, 39, 119], 1.2)
    }
  })
  buildComp128('comp_snow_owl.png', [241, 245, 249], [148, 163, 184], [255, 255, 255], [245, 158, 11], 36, {
    pleats: true,
    draw: (a) => {
      a.drawGlow(0, 0, 9.5, 13, 5.2, 4.8, [15, 23, 42], [100, 116, 139], 1.0)
      a.drawGlow(0, 0, 22.5, 13, 5.2, 4.8, [15, 23, 42], [100, 116, 139], 1.0)
      a.drawGlow(0, 0, 9.5, 13, 3.8, 3.8, [254, 240, 138], [217, 119, 6], 1.1)
      a.drawGlow(0, 0, 22.5, 13, 3.8, 3.8, [254, 240, 138], [217, 119, 6], 1.1)
      a.drawGlow(0, 0, 9.5, 13, 1.5, 1.5, [15, 23, 42], [15, 23, 42], 1.0)
      a.drawGlow(0, 0, 22.5, 13, 1.5, 1.5, [15, 23, 42], [15, 23, 42], 1.0)
      for (let py = 4; py < 28; py += 6) {
        for (let px = 4; px < 28; px += 7) a.drawLine(3, 0, px, py, px + 3, py, [100, 116, 139], 1.0, 0.85)
      }
      a.tile(1, 1, (u, v) => mixCol([253, 224, 71, 255], [180, 83, 9, 255], v))
    }
  })
  buildComp128('comp_death_hound.png', [20, 26, 38], [8, 12, 20], [52, 64, 86], [34, 211, 238], 37, {
    draw: (a) => {
      a.drawGlow(0, 0, 10, 12.5, 4.6, 3.2, [236, 254, 255], [6, 182, 212], 1.3)
      a.drawGlow(0, 0, 22, 12.5, 4.6, 3.2, [236, 254, 255], [6, 182, 212], 1.3)
      for (const ry of [7, 15, 23]) {
        a.drawLine(2, 0, 3, ry, 29, ry, [226, 232, 240], 1.8)
        a.drawLine(3, 0, 4, ry, 28, ry, [34, 211, 238], 1.2, 0.85)
      }
      a.tile(1, 1, (u, v) => mixCol([236, 254, 255, 255], [8, 145, 178, 255], clamp(v * 0.9, 0, 1)))
    }
  })
  buildComp128('comp_mini_me.png', [59, 7, 100], [26, 8, 52], [126, 34, 206], [233, 213, 255], 38, {
    drapeBase: [76, 29, 149],
    draw: (a) => {
      a.drawGlow(0, 0, 10, 14, 4.4, 3.6, [236, 254, 255], [6, 182, 212], 1.2)
      a.drawGlow(0, 0, 22, 14, 4.4, 3.6, [236, 254, 255], [6, 182, 212], 1.2)
      a.drawLine(2, 0, 16, 4, 16, 26, [192, 132, 252], 2.0)
      a.drawGlow(2, 0, 16, 12, 5.5, 5.5, [250, 245, 255], [168, 85, 247], 1.4)
      a.tile(1, 1, (u, v) => mixCol([254, 249, 195, 255], [192, 132, 252, 255], clamp(v * 0.9, 0, 1)))
    }
  })
  buildComp128('comp_black_spider.png', [18, 14, 26], [6, 4, 10], [42, 32, 58], [239, 68, 68], 39, {
    draw: (a) => {
      for (const [ex, ey] of [[7, 12], [12.5, 13], [19.5, 13], [25, 12], [9.5, 19], [22.5, 19]]) {
        a.drawGlow(0, 0, ex, ey, 2.8, 2.8, [254, 202, 202], [220, 38, 38], 1.1)
      }
      // Crimson widow hourglass on abdomen back (3,0)
      a.drawLine(3, 0, 11, 7, 21, 7, [239, 68, 68], 1.8)
      a.drawLine(3, 0, 11, 7, 16, 16, [220, 38, 38], 2.6)
      a.drawLine(3, 0, 21, 7, 16, 16, [220, 38, 38], 2.6)
      a.drawLine(3, 0, 11, 25, 16, 16, [220, 38, 38], 2.6)
      a.drawLine(3, 0, 21, 25, 16, 16, [220, 38, 38], 2.6)
      a.drawLine(3, 0, 11, 25, 21, 25, [239, 68, 68], 1.8)
      a.tile(1, 1, (u, v) => mixCol([254, 202, 202, 255], [153, 27, 27, 255], clamp(Math.hypot(u - 0.5, v - 0.5) * 1.4, 0, 1)))
    }
  })

  console.log(`[generate-cosmetic-textures] Generated 8 wing sprites + 16 HD 128x128 sculpted atlases in ${OUT_DIR} & ${WEB_COSMETICS_DIR}`)
}

main()
