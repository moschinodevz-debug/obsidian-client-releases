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

  console.log(`[generate-cosmetic-textures] Generated 18 HD cosmetic textures in ${OUT_DIR}`)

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

  // Modern anti-aliased 512x512 Radial Emote Wheel Ring (8 clean glass sectors)
  writePng('wheel_ring.png', 512, 512, (u, v) => {
    const dx = u - 0.5
    const dy = v - 0.5
    const rad = Math.hypot(dx, dy)
    const ang = Math.atan2(dy, dx) + Math.PI / 2.0 // 0 at top
    const sectorMod = Math.abs((((ang + Math.PI / 8.0) % (Math.PI / 4.0)) + Math.PI / 4.0) % (Math.PI / 4.0) - Math.PI / 8.0)
    const dividerDist = rad * Math.sin(sectorMod)

    const outerCov = 1.0 - smoothstep01(0.468, 0.474, rad)
    const innerHole = smoothstep01(0.188, 0.194, rad)
    const glowHalo = (1.0 - smoothstep01(0.47, 0.498, rad)) * 0.28
    const ringMask = outerCov * innerHole

    if (ringMask <= 0.004) {
      return [139, 92, 246, glowHalo * 255]
    }

    const outerRim = Math.exp(-Math.pow((rad - 0.468) / 0.0042, 2))
    const innerRim = Math.exp(-Math.pow((rad - 0.192) / 0.0038, 2))
    const divider = (1.0 - smoothstep01(0.0012, 0.0032, dividerDist)) * 0.45
    const rim = Math.min(1.0, outerRim * 0.85 + innerRim * 0.72 + divider)

    const radialGrad = (rad - 0.19) / (0.47 - 0.19)
    const topGloss = Math.max(0, 0.5 - v) * 0.35
    const baseR = 20 + radialGrad * 18 + topGloss * 90
    const baseG = 14 + radialGrad * 10 + topGloss * 70
    const baseB = 42 + radialGrad * 34 + topGloss * 120

    const r = baseR * (1 - rim) + 196 * rim
    const g = baseG * (1 - rim) + 165 * rim
    const b = baseB * (1 - rim) + 255 * rim
    const alpha = Math.min(1.0, (0.80 + rim * 0.16) * ringMask)
    return [r, g, b, alpha * 255]
  }, UI_OUT_DIR)

  // Rotatable 45-deg highlighted radial sector wedge (512x512, pointing straight UP at 12 o'clock)
  writePng('wheel_wedge.png', 512, 512, (u, v) => {
    const dx = u - 0.5
    const dy = v - 0.5
    const rad = Math.hypot(dx, dy)
    if (rad < 0.190 || rad > 0.476) return [0, 0, 0, 0]
    let ang = Math.atan2(dy, dx) + Math.PI / 2.0
    while (ang > Math.PI) ang -= Math.PI * 2.0
    while (ang < -Math.PI) ang += Math.PI * 2.0
    const halfSector = Math.PI / 8.0
    const angMargin = halfSector - Math.abs(ang)
    if (angMargin < -0.015) return [0, 0, 0, 0]

    const angCov = smoothstep01(-0.012, 0.014, angMargin)
    const outerCov = 1.0 - smoothstep01(0.466, 0.474, rad)
    const innerCov = smoothstep01(0.191, 0.198, rad)
    const outerArc = Math.exp(-Math.pow((rad - 0.464) / 0.006, 2))
    const grad = (rad - 0.19) / (0.47 - 0.19)

    const r = (185 + grad * 55) * (1 - outerArc * 0.4) + 255 * outerArc * 0.4
    const g = (145 + grad * 85) * (1 - outerArc * 0.4) + 255 * outerArc * 0.4
    const b = 255
    const a = (0.34 + grad * 0.24 + outerArc * 0.42) * angCov * outerCov * innerCov
    return [r, g, b, Math.min(255, a * 255)]
  }, UI_OUT_DIR)

  // Modern smooth circular Emote Wheel center hub (256x256)
  writePng('wheel_hub.png', 256, 256, (_u, v, x, y) => {
    const rad = Math.hypot(x + 0.5 - 128, y + 0.5 - 128)
    const d = rad - 114
    const shadowCov = (1.0 - smoothstep01(0, 10, Math.max(0, d))) * 0.35
    const bodyCov = 1.0 - smoothstep01(-1.0, 1.0, d)
    if (bodyCov <= 0.004) return [124, 58, 237, shadowCov * 255]

    const rim = Math.exp(-Math.pow((d + 1.2) / 1.4, 2))
    const topSheen = Math.max(0, 1.0 - v * 2.3) * 0.22
    const r = (24 + topSheen * 110) * (1 - rim) + 225 * rim
    const g = (16 + topSheen * 95) * (1 - rim) + 190 * rim
    const b = (48 + topSheen * 145) * (1 - rim) + 255 * rim
    return [r, g, b, Math.min(1, (0.90 + rim * 0.10) * bodyCov) * 255]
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

  // 12 Crisp Emote Icons (64x64 SDF anti-aliased)
  writeSdfIcon('emote_takel.png', (px, py) => {
    const ring = Math.abs(Math.hypot(px - 32, py - 32) - 24) - 2.3
    const vBar = sdSegPx(px, py, 24, 17, 24, 45) - 3.0
    const hBar = sdSegPx(px, py, 24, 45, 42, 45) - 3.0
    return Math.min(ring, vBar, hBar)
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
    return Math.min(palm, f1, f2, f3, f4)
  })

  writeSdfIcon('emote_flip.png', (px, py) => {
    const rad = Math.hypot(px - 32, py - 32)
    const ang = Math.atan2(py - 32, px - 32)
    const arc = (ang > -2.3 && ang < 2.2) ? Math.abs(rad - 18) - 2.8 : 99
    const arr1 = sdSegPx(px, py, 43, 18, 50, 22) - 2.3
    const arr2 = sdSegPx(px, py, 45, 29, 50, 22) - 2.3
    return Math.min(arc, arr1, arr2)
  })

  writeSdfIcon('emote_magic.png', (px, py) => {
    const d1 = sdSegPx(px, py, 32, 11, 32, 53) - 2.4
    const d2 = sdSegPx(px, py, 11, 32, 53, 32) - 2.4
    const core = Math.hypot(px - 32, py - 32) - 7.5
    const orb1 = Math.hypot(px - 17, py - 18) - 2.5
    const orb2 = Math.hypot(px - 47, py - 46) - 2.5
    return Math.min(d1, d2, core, orb1, orb2)
  })

  writeSdfIcon('emote_hype.png', (px, py) => {
    const d1 = sdSegPx(px, py, 35, 11, 22, 33) - 2.8
    const d2 = sdSegPx(px, py, 22, 33, 39, 33) - 2.8
    const d3 = sdSegPx(px, py, 39, 33, 27, 53) - 2.8
    return Math.min(d1, d2, d3)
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
    const crownBase = sdSegPx(px, py, 17, 44, 47, 44) - 2.8
    const leftRim = sdSegPx(px, py, 17, 44, 15, 22) - 2.5
    const rightRim = sdSegPx(px, py, 47, 44, 49, 22) - 2.5
    const lPeak = sdSegPx(px, py, 15, 22, 24, 32) - 2.3
    const cPeakL = sdSegPx(px, py, 24, 32, 32, 18) - 2.4
    const cPeakR = sdSegPx(px, py, 32, 18, 40, 32) - 2.4
    const rPeak = sdSegPx(px, py, 40, 32, 49, 22) - 2.3
    return Math.min(crownBase, leftRim, rightRim, lPeak, cPeakL, cPeakR, rPeak)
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

  console.log(`[generate-cosmetic-textures] Generated anti-aliased liquid-glass & 12 emote icons in ${UI_OUT_DIR}`)
}

main()
