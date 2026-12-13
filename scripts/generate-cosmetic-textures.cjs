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

  console.log(`[generate-cosmetic-textures] Generated 17 HD cosmetic textures in ${OUT_DIR}`)

  // Ensure crisp UI assets exist for the ObsidianTitleScreen remake
  fs.mkdirSync(UI_OUT_DIR, { recursive: true })
  if (fs.existsSync(BRAND_BG_PATH)) {
    fs.copyFileSync(BRAND_BG_PATH, path.join(UI_OUT_DIR, 'background_obs.png'))
  }

  // Smooth right-pointing play triangle (32x32)
  writePng('icon_play.png', 32, 32, (u, v) => {
    if (u < 0.22 || u > 0.86) return [0, 0, 0, 0]
    const prog = (u - 0.22) / (0.86 - 0.22)
    const halfH = (1.0 - prog) * 0.36
    const dy = Math.abs(v - 0.5)
    const edge = (dy - halfH) * 32.0
    if (edge > 1.0) return [0, 0, 0, 0]
    const alpha = edge > 0 ? Math.max(0, 1.0 - edge) : 1.0
    return [255, 255, 255, alpha * 255]
  }, UI_OUT_DIR)

  // Two-person social icon (32x32)
  writePng('icon_social.png', 32, 32, (u, v) => {
    const dHead1 = Math.hypot(u - 0.38, v - 0.32)
    const dBody1 = Math.hypot((u - 0.38) * 0.72, (v - 0.74) * 1.15)
    const inBody1 = v >= 0.50 && v <= 0.80 && dBody1 <= 0.22
    const dHead2 = Math.hypot(u - 0.67, v - 0.37)
    const dBody2 = Math.hypot((u - 0.67) * 0.80, (v - 0.74) * 1.25)
    const inBody2 = v >= 0.53 && v <= 0.80 && dBody2 <= 0.17
    if (dHead1 <= 0.13 || inBody1) return [255, 255, 255, 245]
    if (dHead2 <= 0.105 || inBody2) return [225, 232, 245, 200]
    return [0, 0, 0, 0]
  }, UI_OUT_DIR)

  // Cogwheel settings icon (32x32)
  writePng('icon_settings.png', 32, 32, (u, v) => {
    const dx = u - 0.5
    const dy = v - 0.5
    const rad = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const tooth = Math.cos(ang * 8.0) > 0.25 ? 0.42 : 0.33
    if (rad <= 0.14 || rad > tooth) return [0, 0, 0, 0]
    const edge = (rad - (tooth - 0.03)) * 32.0
    const alpha = edge > 0 ? Math.max(0, 1.0 - edge) : 1.0
    return [245, 245, 255, alpha * 245]
  }, UI_OUT_DIR)

  // Power button icon (32x32)
  writePng('icon_power.png', 32, 32, (u, v) => {
    const dx = u - 0.5
    const dy = v - 0.54
    const rad = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx)
    const topGap = ang > -Math.PI * 0.68 && ang < -Math.PI * 0.32
    const inRing = !topGap && rad >= 0.24 && rad <= 0.34
    const inStem = Math.abs(dx) <= 0.05 && v >= 0.14 && v <= 0.48
    if (inRing || inStem) return [245, 245, 255, 245]
    return [0, 0, 0, 0]
  }, UI_OUT_DIR)
}

main()
