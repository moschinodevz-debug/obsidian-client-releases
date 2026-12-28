const fs = require('fs')
const path = require('path')
const zlib = require('zlib')

const MOD_OUT = path.resolve(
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
  'ccg'
)
const WEB_OUT = path.resolve(__dirname, '..', 'src', 'assets', 'ccg')

fs.mkdirSync(MOD_OUT, { recursive: true })
fs.mkdirSync(WEB_OUT, { recursive: true })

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

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const tb = Buffer.from(type, 'ascii')
  const cb = Buffer.alloc(4)
  cb.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0)
  return Buffer.concat([len, tb, data, cb])
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc(h * (1 + w * 4))
  for (let y = 0; y < h; y++) {
    const r0 = y * (1 + w * 4)
    raw[r0] = 0
    rgba.copy(raw, r0 + 1, y * w * 4, (y + 1) * w * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function saveBoth(name, w, h, rgba) {
  const buf = encodePng(w, h, rgba)
  fs.writeFileSync(path.join(MOD_OUT, name), buf)
  fs.writeFileSync(path.join(WEB_OUT, name), buf)
}

function hex(h) {
  const n = parseInt(h.replace('#', ''), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function lerp(a, b, t) {
  return a + (b - a) * t
}

function clamp(v, lo = 0, hi = 255) {
  return v < lo ? lo : v > hi ? hi : v
}

function mixRgb(c1, c2, t) {
  return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)]
}

function mulRgb(c, f) {
  return [clamp(c[0] * f), clamp(c[1] * f), clamp(c[2] * f)]
}

function hash2(x, y, seed = 1) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  n = (n ^ (n >>> 13)) >>> 0
  n = Math.imul(n, 1274126177) >>> 0
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

class Canvas {
  constructor(w, h) {
    this.w = w
    this.h = h
    this.buf = Buffer.alloc(w * h * 4)
  }
  blend(x, y, r, g, b, a = 1) {
    x |= 0
    y |= 0
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) return
    const i = (y * this.w + x) * 4
    const da = this.buf[i + 3] / 255
    const oa = a + da * (1 - a)
    if (oa <= 0) return
    this.buf[i] = clamp((r * a + this.buf[i] * da * (1 - a)) / oa)
    this.buf[i + 1] = clamp((g * a + this.buf[i + 1] * da * (1 - a)) / oa)
    this.buf[i + 2] = clamp((b * a + this.buf[i + 2] * da * (1 - a)) / oa)
    this.buf[i + 3] = clamp(oa * 255)
  }
  addGlow(cx, cy, radius, col, intensity = 0.5) {
    const r2 = radius * radius
    const x0 = Math.max(0, Math.floor(cx - radius))
    const x1 = Math.min(this.w - 1, Math.ceil(cx + radius))
    const y0 = Math.max(0, Math.floor(cy - radius))
    const y1 = Math.min(this.h - 1, Math.ceil(cy + radius))
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx
        const dy = y - cy
        const d2 = dx * dx + dy * dy
        if (d2 >= r2) continue
        const f = Math.pow(1 - Math.sqrt(d2) / radius, 2.0) * intensity
        const i = (y * this.w + x) * 4
        this.buf[i] = clamp(this.buf[i] + col[0] * f)
        this.buf[i + 1] = clamp(this.buf[i + 1] + col[1] * f)
        this.buf[i + 2] = clamp(this.buf[i + 2] + col[2] * f)
        this.buf[i + 3] = clamp(Math.max(this.buf[i + 3], f * 255))
      }
    }
  }
  rect(x, y, w, h, col, a = 1) {
    for (let yy = Math.floor(y); yy < Math.floor(y + h); yy++) {
      for (let xx = Math.floor(x); xx < Math.floor(x + w); xx++) {
        this.blend(xx, yy, col[0], col[1], col[2], a)
      }
    }
  }
  // Crisp Minecraft-style shaded pixel box (front face + optional bevel/side + subtle texture grain)
  vox(x, y, w, h, col, shade = 0, grain = 0.06, seed = 7) {
    const x0 = Math.round(x)
    const y0 = Math.round(y)
    const x1 = Math.round(x + w)
    const y1 = Math.round(y + h)
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const g = (hash2(px >> 1, py >> 1, seed) - 0.5) * grain * 2
        let f = 1 + g
        if (py === y0 || px === x0) f += 0.14
        if (py === y1 - 1 || px === x1 - 1) f -= 0.16
        f += shade
        this.blend(px, py, clamp(col[0] * f), clamp(col[1] * f), clamp(col[2] * f), 1)
      }
    }
  }
  // Isometric 3D cube (top, left, right faces) centered at (cx, cy) with zero seam gap
  isoCube(cx, cy, s, colTop, colLeft, colRight, grain = 0.06, seed = 11) {
    const hs = Math.round(s)
    const q = Math.round(s * 0.5)
    // Left face (top edge rises from y = cy - q at dx=-hs? Wait: standard iso has left-top at cy-q, center-top at cy, right-top at cy-q)
    for (let dx = -hs; dx <= 0; dx++) {
      const topY = Math.round(cy - q + ((dx + hs) / hs) * q)
      for (let dy = 0; dy <= hs; dy++) {
        const g = (hash2((cx + dx) >> 1, (topY + dy) >> 1, seed + 3) - 0.5) * grain * 2
        const c = mulRgb(colLeft, 1 + g)
        this.blend(cx + dx, topY + dy, c[0], c[1], c[2], 1)
      }
    }
    // Right face
    for (let dx = 1; dx <= hs; dx++) {
      const topY = Math.round(cy - ((dx) / hs) * q)
      for (let dy = 0; dy <= hs; dy++) {
        const g = (hash2((cx + dx) >> 1, (topY + dy) >> 1, seed + 5) - 0.5) * grain * 2
        const c = mulRgb(colRight, 1 + g)
        this.blend(cx + dx, topY + dy, c[0], c[1], c[2], 1)
      }
    }
    // Top diamond spanning [-hs..hs] horizontally and [cy-2q..cy] vertically
    for (let dy = -q; dy <= q; dy++) {
      const span = Math.round((1 - Math.abs(dy) / (q + 0.5)) * hs)
      for (let dx = -span; dx <= span; dx++) {
        const g = (hash2((cx + dx) >> 1, (cy - q + dy) >> 1, seed) - 0.5) * grain * 2
        const c = mulRgb(colTop, 1 + g)
        this.blend(cx + dx, cy - q + dy, c[0], c[1], c[2], 1)
      }
    }
  }
  // Rotated / thick line helper
  line(x0, y0, x1, y1, thick, col, a = 1) {
    const dx = x1 - x0
    const dy = y1 - y0
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 2))
    const r = Math.max(0.5, thick * 0.5)
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const cx = x0 + dx * t
      const cy = y0 + dy * t
      for (let oy = -Math.ceil(r); oy <= Math.ceil(r); oy++) {
        for (let ox = -Math.ceil(r); ox <= Math.ceil(r); ox++) {
          if (ox * ox + oy * oy <= r * r) {
            this.blend(Math.round(cx + ox), Math.round(cy + oy), col[0], col[1], col[2], a)
          }
        }
      }
    }
  }
  circle(cx, cy, r, col, a = 1) {
    const r2 = r * r
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) {
          this.blend(x, y, col[0], col[1], col[2], a)
        }
      }
    }
  }
  diamond(cx, cy, rx, ry, col, a = 1) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        if (Math.abs(x - cx) / rx + Math.abs(y - cy) / ry <= 1) {
          this.blend(x, y, col[0], col[1], col[2], a)
        }
      }
    }
  }
}

const RARITY_STYLES = {
  common: { outer: '#475569', mid: '#94a3b8', inner: '#1e293b', gem: '#cbd5e1', sheen: 0.04 },
  rare: { outer: '#0369a1', mid: '#38bdf8', inner: '#0c233a', gem: '#7dd3fc', sheen: 0.08 },
  epic: { outer: '#6d28d9', mid: '#c084fc', inner: '#1e1036', gem: '#e879f9', sheen: 0.14 },
  legendary: { outer: '#b45309', mid: '#fbbf24', inner: '#271705', gem: '#fef08a', sheen: 0.19 },
  mythic: { outer: '#86198f', mid: '#f472b6', inner: '#190829', gem: '#67e8f9', sheen: 0.25 }
}

const BIOMES = {
  plains: { top: '#132a46', bot: '#1e4d3b', ground: '#2d5a34', groundTop: '#569c42', particle: '#d9f99d', mood: 'stars' },
  forest: { top: '#0c1f24', bot: '#173a2a', ground: '#203d22', groundTop: '#3e7a34', particle: '#86efac', mood: 'spores' },
  cave: { top: '#0b0e18', bot: '#1e2433', ground: '#2f3542', groundTop: '#57606f', particle: '#7dd3fc', mood: 'spores' },
  nether: { top: '#24070a', bot: '#59140e', ground: '#3d100c', groundTop: '#b93818', particle: '#fb923c', mood: 'embers' },
  end: { top: '#080512', bot: '#24133e', ground: '#2e2736', groundTop: '#dfd59e', particle: '#d8b4fe', mood: 'stars' },
  ocean: { top: '#041c2c', bot: '#0c4a6e', ground: '#155e75', groundTop: '#38bdf8', particle: '#bae6fd', mood: 'bubbles' },
  deepdark: { top: '#03080d', bot: '#082026', ground: '#0b191e', groundTop: '#14b8a6', particle: '#2dd4bf', mood: 'sculk' },
  sky: { top: '#0f172a', bot: '#312e81', ground: '#334155', groundTop: '#cbd5e1', particle: '#e0e7ff', mood: 'stars' }
}

function paintCardFrame(cv, rarity, seed) {
  const w = cv.w
  const h = cv.h
  const st = RARITY_STYLES[rarity]
  const outer = hex(st.outer)
  const mid = hex(st.mid)
  const inner = hex(st.inner)
  const gem = hex(st.gem)

  // Subtle holographic diagonal sheen inside art window
  if (st.sheen > 0.05) {
    for (let y = 7; y < h - 7; y++) {
      for (let x = 7; x < w - 7; x++) {
        const diag = ((x + y) / (w + h) - 0.38) * 7
        const band = Math.exp(-diag * diag)
        if (band > 0.06) {
          const rainbow =
            rarity === 'mythic'
              ? [180 + Math.sin(x * 0.08) * 75, 110 + Math.sin(x * 0.08 + 2) * 90, 255]
              : gem
          cv.blend(x, y, rainbow[0], rainbow[1], rainbow[2], band * st.sheen * 0.55)
        }
      }
    }
  }

  // Outer beveled metallic frame (border thickness 6px)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y)
      if (edge > 6) continue
      const bevel = (x < w - y ? 0.18 : -0.18) + (hash2(x, y, seed) - 0.5) * 0.06
      let col = outer
      if (edge === 0) col = inner
      else if (edge === 1 || edge === 2) col = mid
      else if (edge === 3) col = mixRgb(outer, mid, 0.5)
      else if (edge === 4) col = outer
      else if (edge === 5) col = inner
      else col = mixRgb(mid, outer, 0.4)
      if (rarity === 'mythic' && (edge === 1 || edge === 2)) {
        const ph = (x * 0.04 + y * 0.04) * Math.PI
        col = [
          clamp(180 + Math.sin(ph) * 75),
          clamp(120 + Math.sin(ph + 2.1) * 115),
          clamp(235 + Math.sin(ph + 4.2) * 20)
        ]
      }
      const c = mulRgb(col, 1 + bevel)
      cv.blend(x, y, c[0], c[1], c[2], 1)
    }
  }

  // Ornate bottom nameplate ribbon (for legibility in launcher & in-game overlays)
  cv.rect(7, h - 22, w - 14, 15, inner, 0.72)
  cv.rect(7, h - 22, w - 14, 1, mid, 0.85)

  // Corner gems
  const corners = [[7, 7], [w - 8, 7], [7, h - 8], [w - 8, h - 8]]
  for (const [cx, cy] of corners) {
    cv.diamond(cx, cy, 5, 5, outer, 1)
    cv.diamond(cx, cy, 3.2, 3.2, gem, 1)
    cv.blend(cx - 1, cy - 1, 255, 255, 255, 0.9)
  }

  // Top rarity crown pip for epic/legendary/mythic
  if (rarity === 'epic' || rarity === 'legendary' || rarity === 'mythic') {
    cv.diamond(w / 2, 6, 8, 4.5, outer, 1)
    cv.diamond(w / 2, 6, 5.5, 3, gem, 1)
  }
}

function paintBiomeBg(cv, biomeKey, accentHex, rarity, seed) {
  const w = cv.w
  const h = cv.h
  const b = BIOMES[biomeKey] || BIOMES.plains
  const top = hex(b.top)
  const bot = hex(b.bot)
  const acc = hex(accentHex)
  const horizonY = Math.round(h * 0.68)

  for (let y = 0; y < h; y++) {
    const t = Math.min(1, y / horizonY)
    const sky = mixRgb(top, bot, t * t)
    for (let x = 0; x < w; x++) {
      // Subtle atmospheric vertical dither
      const d = (hash2(x >> 1, y >> 1, seed + 3) - 0.5) * 0.04
      const c = mulRgb(sky, 1 + d)
      cv.blend(x, y, c[0], c[1], c[2], 1)
    }
  }

  // Angled volumetric light shafts / god-rays across upper sky
  for (let r = 0; r < 3; r++) {
    const baseRx = 18 + r * 36 + (hash2(r, 2, seed) - 0.5) * 14
    for (let y = 6; y < horizonY + 12; y++) {
      const cx = baseRx + (y / h) * 32
      const rw = 6 + r * 2 + (y / h) * 10
      const alpha = (1 - y / (horizonY + 16)) * 0.085
      for (let x = Math.max(6, Math.floor(cx - rw)); x <= Math.min(w - 7, Math.ceil(cx + rw)); x++) {
        const f = 1 - Math.abs(x - cx) / rw
        cv.blend(x, y, 255, 255, 255, alpha * f)
      }
    }
  }

  // Far layered clouds / celestial moon / dimension features
  if (biomeKey === 'plains' || biomeKey === 'forest' || biomeKey === 'sky') {
    const mx = 26 + Math.floor(hash2(3, 5, seed) * 28)
    const my = 24 + Math.floor(hash2(7, 9, seed) * 14)
    cv.addGlow(mx, my, 20, [224, 242, 254], 0.25)
    cv.rect(mx - 6, my - 6, 12, 12, [241, 245, 249], 0.65)
    cv.rect(14, 34, 24, 5, [255, 255, 255], 0.10)
    cv.rect(86, 26, 28, 6, [255, 255, 255], 0.10)
  }

  // Biome-specific midground landmarks behind the subject
  if (biomeKey === 'end') {
    // Obsidian pillars with magenta crystal tops
    for (const [px, ph] of [[14, 56], [30, 38], [94, 48], [108, 62]]) {
      cv.rect(px, horizonY - ph, 10, ph, [16, 10, 26], 0.92)
      cv.rect(px, horizonY - ph, 2, ph, [76, 29, 149], 0.5)
      cv.diamond(px + 5, horizonY - ph - 4, 3, 4, hex('#e879f9'), 0.9)
      cv.addGlow(px + 5, horizonY - ph - 4, 8, hex('#d946ef'), 0.45)
    }
  } else if (biomeKey === 'nether') {
    // Basalt spires & distant molten lava falls
    for (const [px, ph] of [[14, 60], [98, 56]]) {
      cv.rect(px, 6, 8, horizonY - 6, hex('#f97316'), 0.55)
      cv.rect(px + 2, 6, 3, horizonY - 6, hex('#fde047'), 0.55)
      cv.addGlow(px + 4, horizonY - 8, 16, hex('#f97316'), 0.35)
    }
    for (let x = 0; x < w; x += 6) {
      const hh = 12 + Math.floor(hash2(x >> 2, 9, seed) * 32)
      cv.rect(x, horizonY - hh, 6, hh, mulRgb(bot, 0.48), 0.9)
    }
  } else if (biomeKey === 'ocean') {
    // Prismarine temple columns & caustic light streaks
    for (const [px, ph] of [[16, 52], [96, 44]]) {
      cv.rect(px, horizonY - ph, 10, ph, hex('#0f766e'), 0.6)
      cv.rect(px + 2, horizonY - ph + 4, 2, ph - 8, hex('#5eead4'), 0.35)
    }
    for (let i = 0; i < 6; i++) {
      cv.line(18 + i * 18, 6, 30 + i * 16, horizonY, 3, hex('#7dd3fc'), 0.08)
    }
  } else if (biomeKey === 'deepdark') {
    // Glowing sculk tendrils climbing pillars
    for (const px of [12, 26, 98, 110]) {
      cv.rect(px, 14, 6, horizonY - 14, [6, 20, 26], 0.9)
      for (let ty = 20; ty < horizonY; ty += 12) {
        cv.rect(px + 1, ty, 3, 3, hex('#2dd4bf'), 0.7)
        cv.addGlow(px + 2, ty + 1, 5, hex('#14b8a6'), 0.35)
      }
    }
  } else {
    // Two-layer parallax voxel hills
    for (let x = 0; x < w; x += 4) {
      const hh = 14 + Math.floor(hash2(x >> 2, 5, seed) * 24)
      cv.rect(x, horizonY - hh, 4, hh, mulRgb(bot, 0.48), 0.78)
    }
    for (let x = 0; x < w; x += 4) {
      const hh = 6 + Math.floor(hash2(x >> 2, 9, seed) * 16)
      cv.rect(x, horizonY - hh, 4, hh, mulRgb(bot, 0.72), 0.92)
    }
  }

  // Horizon atmospheric mist band
  for (let y = horizonY - 16; y <= horizonY + 2; y++) {
    const f = 1 - Math.abs(y - (horizonY - 4)) / 14
    if (f > 0) cv.rect(0, y, w, 1, mixRgb(bot, acc, 0.38), f * 0.28)
  }

  // Ambient central halo behind subject
  cv.addGlow(w * 0.5, h * 0.42, 60, acc, 0.42)
  cv.addGlow(w * 0.5, h * 0.40, 28, mixRgb(acc, [255, 255, 255], 0.52), 0.34)

  // Ground slab + pixelated grass/stone lip
  const gr = hex(b.ground)
  const gt = hex(b.groundTop)
  for (let y = horizonY; y < h; y++) {
    const depth = (y - horizonY) / (h - horizonY)
    for (let x = 0; x < w; x++) {
      const n = (hash2(x >> 2, y >> 2, seed + 17) - 0.5) * 0.14
      const base = y < horizonY + 5 ? gt : mulRgb(gr, 1 - depth * 0.48)
      const c = mulRgb(base, 1 + n)
      cv.blend(x, y, c[0], c[1], c[2], 1)
    }
  }

  // Glowing pedestal circle under subject
  cv.addGlow(w * 0.5, h * 0.72, 38, acc, 0.36)
  for (let dx = -38; dx <= 38; dx++) {
    const dyMax = Math.round(Math.sqrt(1 - (dx / 38) ** 2) * 8)
    for (let dy = -dyMax; dy <= dyMax; dy++) {
      cv.blend(w / 2 + dx, Math.round(h * 0.73 + dy), acc[0], acc[1], acc[2], 0.22)
    }
  }

  // Atmospheric particles + bright starburst flecks on high-rarity cards
  const pCol = hex(b.particle)
  const highRarity = rarity === 'epic' || rarity === 'legendary' || rarity === 'mythic'
  for (let i = 0; i < (highRarity ? 42 : 30); i++) {
    const px = 10 + Math.floor(hash2(i, 3, seed) * (w - 20))
    const py = 10 + Math.floor(hash2(i, 7, seed) * (h - 32))
    const sz = hash2(i, 11, seed) > 0.78 ? 2 : 1
    cv.rect(px, py, sz, sz, pCol, 0.48 + hash2(i, 13, seed) * 0.5)
    if (b.mood === 'embers' || b.mood === 'sculk') {
      cv.addGlow(px, py, 4, pCol, 0.32)
    }
    if (highRarity && i < 6) {
      cv.rect(px - 2, py, 5, 1, [255, 255, 255], 0.85)
      cv.rect(px, py - 2, 1, 5, [255, 255, 255], 0.85)
      cv.addGlow(px, py, 6, acc, 0.42)
    }
  }
}

// 3-pass TCG Subject Compositor: soft shadow + 1px dark ink outline + directional rim highlight
function compositeSubject(bg, subj, accentHex) {
  const w = bg.w
  const h = bg.h
  const acc = hex(accentHex)
  // Pass 1: grounded oval drop shadow + outer accent aura
  bg.addGlow(w * 0.5, h * 0.71, 30, [0, 0, 0], 0.46)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const a = subj.buf[(y * w + x) * 4 + 3]
      if (a > 90) continue
      const nA = Math.max(
        subj.buf[((y - 1) * w + x) * 4 + 3],
        subj.buf[((y + 1) * w + x) * 4 + 3],
        subj.buf[(y * w + x - 1) * 4 + 3],
        subj.buf[(y * w + x + 1) * 4 + 3]
      )
      if (nA > 140) {
        bg.blend(x, y, 7, 9, 15, 0.88) // crisp dark ink outline
      } else {
        const n2 = Math.max(
          y > 2 ? subj.buf[((y - 2) * w + x) * 4 + 3] : 0,
          y < h - 3 ? subj.buf[((y + 2) * w + x) * 4 + 3] : 0,
          x > 2 ? subj.buf[(y * w + x - 2) * 4 + 3] : 0,
          x < w - 3 ? subj.buf[(y * w + x + 2) * 4 + 3] : 0
        )
        if (n2 > 140) {
          bg.blend(x, y, acc[0], acc[1], acc[2], 0.24) // subtle rim aura
        }
      }
    }
  }
  // Pass 2: composite foreground + top-left subtle specular rim light
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const a = subj.buf[i + 3] / 255
      if (a <= 0.01) continue
      let r = subj.buf[i]
      let g = subj.buf[i + 1]
      let b = subj.buf[i + 2]
      if (x > 0 && y > 0 && a > 0.7) {
        const upEmpty = subj.buf[((y - 1) * w + x) * 4 + 3] < 40
        const leftEmpty = subj.buf[(y * w + x - 1) * 4 + 3] < 40
        if (upEmpty || leftEmpty) {
          r = clamp(r + 28)
          g = clamp(g + 28)
          b = clamp(b + 32)
        }
      }
      bg.blend(x, y, r, g, b, a)
    }
  }
}

// Helper for crisp humanoid Minecraft character portrait
function drawHumanoid(cv, cx, baseY, headCol, torsoCol, legCol, armCol, eyeCol, opts = {}) {
  const s = opts.scale || 1
  const u = (v) => Math.round(v * s)
  const lw = u(10)
  const lh = u(22)
  // Shadow
  cv.addGlow(cx, baseY + u(2), u(22), [0, 0, 0], 0.42)
  // Legs
  cv.vox(cx - lw, baseY - lh, lw, lh, legCol, -0.05, 0.08, 1)
  cv.vox(cx, baseY - lh, lw, lh, legCol, -0.14, 0.08, 2)
  // Arms
  cv.vox(cx - u(20), baseY - lh - u(24), u(10), u(24), armCol, 0.04, 0.08, 3)
  cv.vox(cx + u(10), baseY - lh - u(24), u(10), u(24), armCol, -0.1, 0.08, 4)
  // Torso
  cv.vox(cx - u(10), baseY - lh - u(24), u(20), u(24), torsoCol, 0, 0.08, 5)
  // Head
  const hx = cx - u(13)
  const hy = baseY - lh - u(50)
  cv.vox(hx, hy, u(26), u(26), headCol, 0.06, 0.07, 6)
  // Eyes
  if (eyeCol) {
    cv.rect(hx + u(4), hy + u(11), u(6), u(opts.eyeH || 5), eyeCol, 1)
    cv.rect(hx + u(16), hy + u(11), u(6), u(opts.eyeH || 5), eyeCol, 1)
    if (opts.eyeGlow) {
      cv.addGlow(hx + u(7), hy + u(13), u(8), eyeCol, 0.65)
      cv.addGlow(hx + u(19), hy + u(13), u(8), eyeCol, 0.65)
    }
  }
  return { hx, hy, hw: u(26), hh: u(26) }
}

const CARD_DEFS = [
  // 12 COMMON
  { id: 'creeper', rarity: 'common', biome: 'plains', accent: '#4ade80', draw: (cv) => {
    cv.vox(51, 90, 12, 22, hex('#2e7d32'), -0.12, 0.14, 1)
    cv.vox(65, 90, 12, 22, hex('#388e3c'), -0.05, 0.14, 2)
    cv.vox(48, 86, 12, 24, hex('#43a047'), -0.06, 0.14, 3)
    cv.vox(68, 86, 12, 24, hex('#2e7d32'), -0.14, 0.14, 4)
    cv.vox(51, 56, 26, 36, hex('#4caf50'), 0.02, 0.15, 5)
    cv.vox(46, 28, 36, 34, hex('#58c456'), 0.08, 0.16, 6)
    cv.rect(52, 37, 8, 8, [12, 20, 12], 1)
    cv.rect(68, 37, 8, 8, [12, 20, 12], 1)
    cv.rect(60, 45, 8, 12, [12, 20, 12], 1)
    cv.rect(55, 49, 5, 11, [12, 20, 12], 1)
    cv.rect(68, 49, 5, 11, [12, 20, 12], 1)
    cv.addGlow(64, 58, 22, hex('#4ade80'), 0.25)
  }},
  { id: 'zombie_knight', rarity: 'common', biome: 'forest', accent: '#22c55e', draw: (cv) => {
    const h = drawHumanoid(cv, 64, 114, hex('#4f8f4e'), hex('#0ea5e9'), hex('#3730a3'), hex('#4f8f4e'), hex('#142414'))
    cv.vox(h.hx - 2, h.hy - 3, h.hw + 4, 10, hex('#94a3b8'), 0.1, 0.08, 9)
    cv.vox(h.hx + 10, h.hy + 5, 6, 8, hex('#cbd5e1'), 0.08, 0.05, 10)
    cv.vox(46, 66, 36, 16, hex('#94a3b8'), 0.06, 0.08, 11)
    cv.line(90, 82, 106, 36, 4, hex('#e2e8f0'))
    cv.line(84, 70, 96, 76, 4, hex('#94a3b8'))
  }},
  { id: 'skeleton_archer', rarity: 'common', biome: 'cave', accent: '#e2e8f0', draw: (cv) => {
    cv.vox(56, 86, 5, 28, hex('#e2e8f0'), -0.05, 0.06, 1)
    cv.vox(67, 86, 5, 28, hex('#cbd5e1'), -0.1, 0.06, 2)
    for (let i = 0; i < 4; i++) cv.vox(50, 62 + i * 6, 28, 4, hex('#e5e7eb'), 0, 0.05, 10 + i)
    cv.vox(61, 58, 6, 30, hex('#cbd5e1'), -0.05, 0.05, 8)
    cv.vox(48, 30, 32, 28, hex('#f1f5f9'), 0.05, 0.05, 9)
    cv.rect(53, 41, 7, 5, [15, 20, 28], 1)
    cv.rect(68, 41, 7, 5, [15, 20, 28], 1)
    cv.rect(61, 48, 6, 3, [20, 26, 34], 1)
    cv.rect(54, 52, 20, 3, [20, 26, 34], 1)
    // Bow
    cv.line(88, 38, 100, 64, 3, hex('#92400e'))
    cv.line(100, 64, 88, 92, 3, hex('#92400e'))
    cv.line(88, 38, 88, 92, 1.5, hex('#e2e8f0'))
    cv.line(74, 65, 108, 65, 2, hex('#cbd5e1'))
  }},
  { id: 'spider_cave', rarity: 'common', biome: 'cave', accent: '#f43f5e', draw: (cv) => {
    for (let s = -1; s <= 1; s += 2) {
      for (let l = 0; l < 4; l++) {
        cv.line(64 + s * 14, 72 + l * 4, 64 + s * (38 - l * 3), 56 + l * 15, 4, hex('#1e293b'))
        cv.line(64 + s * (38 - l * 3), 56 + l * 15, 64 + s * (46 - l * 2), 90 + l * 6, 3, hex('#0f172a'))
      }
    }
    cv.vox(36, 54, 56, 36, hex('#1f2937'), -0.05, 0.14, 2)
    cv.vox(48, 44, 32, 30, hex('#111827'), 0.04, 0.12, 3)
    const eyes = [[52, 54], [60, 56], [68, 56], [76, 54], [55, 62], [73, 62]]
    for (const [ex, ey] of eyes) {
      cv.rect(ex, ey, 4, 4, hex('#ef4444'), 1)
      cv.addGlow(ex + 2, ey + 2, 7, hex('#ef4444'), 0.7)
    }
  }},
  { id: 'villager_emerald', rarity: 'common', biome: 'plains', accent: '#10b981', draw: (cv) => {
    cv.vox(46, 62, 36, 52, hex('#78350f'), -0.04, 0.1, 1)
    cv.vox(42, 66, 44, 16, hex('#92400e'), 0.06, 0.1, 2)
    cv.vox(49, 28, 30, 34, hex('#c68c5e'), 0.06, 0.08, 3)
    cv.rect(49, 40, 30, 3, hex('#3b2314'), 1)
    cv.rect(53, 44, 6, 6, hex('#10b981'), 1)
    cv.rect(69, 44, 6, 6, hex('#10b981'), 1)
    cv.vox(60, 48, 8, 16, hex('#b0784e'), 0.04, 0.06, 4)
    cv.diamond(96, 62, 10, 14, hex('#10b981'), 1)
    cv.diamond(94, 59, 4, 6, hex('#a7f3d0'), 0.9)
    cv.addGlow(96, 62, 18, hex('#10b981'), 0.55)
  }},
  { id: 'slime_king', rarity: 'common', biome: 'forest', accent: '#84cc16', draw: (cv) => {
    cv.addGlow(64, 78, 42, hex('#84cc16'), 0.38)
    cv.vox(34, 48, 60, 60, hex('#4ade80'), 0.02, 0.08, 1)
    cv.vox(44, 58, 40, 40, hex('#16a34a'), -0.08, 0.06, 2)
    cv.rect(46, 64, 10, 10, hex('#14532d'), 1)
    cv.rect(72, 64, 10, 10, hex('#14532d'), 1)
    cv.rect(59, 78, 10, 6, hex('#14532d'), 1)
    // Specular shine + crown
    cv.rect(38, 52, 12, 6, [255, 255, 255], 0.45)
    cv.vox(44, 34, 40, 14, hex('#facc15'), 0.14, 0.05, 3)
    cv.vox(44, 24, 9, 12, hex('#fde047'), 0.18, 0.05, 4)
    cv.vox(59, 20, 10, 16, hex('#fde047'), 0.2, 0.05, 5)
    cv.vox(75, 24, 9, 12, hex('#fde047'), 0.18, 0.05, 6)
    cv.rect(61, 37, 6, 6, hex('#ef4444'), 1)
  }},
  { id: 'sheep_rainbow', rarity: 'common', biome: 'plains', accent: '#f472b6', draw: (cv) => {
    const rainbow = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7']
    for (let i = 0; i < 6; i++) {
      cv.vox(34 + i * 10, 56, 11, 38, hex(rainbow[i]), 0.06, 0.12, 20 + i)
    }
    cv.vox(44, 88, 10, 24, hex('#d6d3d1'), -0.05, 0.06, 1)
    cv.vox(74, 88, 10, 24, hex('#d6d3d1'), -0.1, 0.06, 2)
    cv.vox(48, 36, 32, 26, hex('#ec4899'), 0.1, 0.1, 3)
    cv.vox(52, 42, 24, 20, hex('#e5c8b0'), 0.02, 0.05, 4)
    cv.rect(54, 48, 6, 4, [20, 20, 24], 1)
    cv.rect(68, 48, 6, 4, [20, 20, 24], 1)
  }},
  { id: 'fox_berry', rarity: 'common', biome: 'forest', accent: '#fb923c', draw: (cv) => {
    cv.vox(28, 82, 32, 16, hex('#ea580c'), 0.04, 0.1, 1)
    cv.vox(22, 82, 12, 16, hex('#fef3c7'), 0.1, 0.06, 2)
    cv.vox(46, 66, 40, 28, hex('#f97316'), 0.05, 0.1, 3)
    cv.vox(44, 42, 38, 28, hex('#fb923c'), 0.08, 0.1, 4)
    cv.vox(44, 30, 11, 13, hex('#c2410c'), 0.06, 0.08, 5)
    cv.vox(71, 30, 11, 13, hex('#c2410c'), 0.06, 0.08, 6)
    cv.vox(54, 57, 18, 12, hex('#fef3c7'), 0.08, 0.04, 7)
    cv.rect(48, 52, 6, 5, [15, 23, 42], 1)
    cv.rect(72, 52, 6, 5, [15, 23, 42], 1)
    cv.rect(60, 58, 6, 4, [15, 23, 42], 1)
    cv.circle(63, 71, 4, hex('#e11d48'), 1)
    cv.circle(71, 69, 3.5, hex('#fb7185'), 1)
  }},
  { id: 'bee_honey', rarity: 'common', biome: 'plains', accent: '#facc15', draw: (cv) => {
    cv.rect(34, 30, 28, 18, hex('#e0f2fe'), 0.65)
    cv.rect(66, 30, 28, 18, hex('#e0f2fe'), 0.65)
    cv.vox(34, 48, 60, 46, hex('#facc15'), 0.08, 0.08, 1)
    for (let s = 0; s < 3; s++) cv.vox(40 + s * 16, 48, 8, 46, hex('#292524'), -0.05, 0.06, 2 + s)
    cv.vox(34, 48, 18, 46, hex('#facc15'), 0.1, 0.08, 7)
    cv.rect(38, 62, 10, 12, [15, 23, 42], 1)
    cv.rect(42, 62, 4, 4, hex('#38bdf8'), 1)
    cv.rect(58, 62, 10, 12, [15, 23, 42], 1)
    cv.rect(62, 62, 4, 4, hex('#38bdf8'), 1)
    cv.addGlow(64, 72, 34, hex('#facc15'), 0.25)
  }},
  { id: 'wolf_armored', rarity: 'common', biome: 'plains', accent: '#cbd5e1', draw: (cv) => {
    cv.vox(38, 60, 52, 34, hex('#cbd5e1'), 0.04, 0.1, 1)
    cv.vox(42, 66, 44, 24, hex('#a16207'), 0.02, 0.08, 2) // armadillo armor plate
    cv.vox(40, 88, 10, 24, hex('#e2e8f0'), -0.05, 0.06, 3)
    cv.vox(78, 88, 10, 24, hex('#e2e8f0'), -0.1, 0.06, 4)
    cv.vox(46, 32, 36, 32, hex('#e2e8f0'), 0.08, 0.08, 5)
    cv.vox(46, 22, 10, 12, hex('#94a3b8'), 0.06, 0.06, 6)
    cv.vox(72, 22, 10, 12, hex('#94a3b8'), 0.06, 0.06, 7)
    cv.vox(55, 50, 18, 12, hex('#cbd5e1'), 0.02, 0.04, 8)
    cv.rect(50, 44, 6, 5, [15, 23, 42], 1)
    cv.rect(72, 44, 6, 5, [15, 23, 42], 1)
    cv.rect(46, 58, 36, 6, hex('#ef4444'), 1) // red collar
  }},
  { id: 'chicken_jockey', rarity: 'common', biome: 'plains', accent: '#f97316', draw: (cv) => {
    // Chicken
    cv.vox(46, 68, 36, 32, hex('#f8fafc'), 0.06, 0.06, 1)
    cv.vox(52, 98, 6, 16, hex('#facc15'), 0, 0.04, 2)
    cv.vox(70, 98, 6, 16, hex('#facc15'), 0, 0.04, 3)
    cv.vox(72, 56, 18, 22, hex('#f8fafc'), 0.1, 0.06, 4)
    cv.vox(88, 64, 10, 6, hex('#f97316'), 0.08, 0.04, 5)
    cv.vox(84, 70, 6, 8, hex('#ef4444'), 0.06, 0.04, 6)
    cv.rect(82, 60, 4, 4, [15, 23, 42], 1)
    // Baby zombie rider
    drawHumanoid(cv, 60, 74, hex('#4f8f4e'), hex('#0ea5e9'), hex('#3730a3'), hex('#4f8f4e'), hex('#142414'), { scale: 0.65 })
  }},
  { id: 'iron_pickaxe', rarity: 'common', biome: 'cave', accent: '#94a3b8', draw: (cv) => {
    cv.addGlow(64, 60, 38, hex('#e2e8f0'), 0.28)
    for (let i = 0; i < 8; i++) cv.vox(34 + i * 7, 100 - i * 8, 9, 9, hex('#78350f'), 0.06, 0.1, 1 + i)
    const head = [[46, 26], [54, 26], [62, 26], [70, 28], [78, 32], [84, 38], [90, 46], [92, 56], [92, 66], [86, 72]]
    for (let i = 0; i < head.length; i++) cv.vox(head[i][0], head[i][1], 10, 10, hex('#cbd5e1'), i < 5 ? 0.16 : 0.02, 0.08, 20 + i)
    cv.vox(68, 36, 12, 12, hex('#f1f5f9'), 0.18, 0.06, 40)
  }},

  // 10 RARE
  { id: 'enderman_grass', rarity: 'rare', biome: 'end', accent: '#c084fc', draw: (cv) => {
    cv.vox(55, 76, 5, 42, hex('#0f0d14'), 0, 0.06, 1)
    cv.vox(68, 76, 5, 42, hex('#0f0d14'), 0, 0.06, 2)
    cv.vox(52, 50, 24, 28, hex('#18141f'), 0.04, 0.08, 3)
    cv.vox(38, 52, 5, 44, hex('#0f0d14'), 0, 0.06, 4)
    cv.vox(85, 52, 5, 44, hex('#0f0d14'), 0, 0.06, 5)
    // Grass block held
    cv.vox(46, 70, 36, 24, hex('#78350f'), 0.04, 0.12, 8)
    cv.vox(46, 66, 36, 8, hex('#4ade80'), 0.08, 0.12, 9)
    cv.vox(50, 24, 28, 26, hex('#14101c'), 0.06, 0.06, 6)
    cv.rect(53, 36, 9, 4, hex('#d946ef'), 1)
    cv.rect(66, 36, 9, 4, hex('#d946ef'), 1)
    cv.addGlow(57, 38, 12, hex('#e879f9'), 0.75)
    cv.addGlow(70, 38, 12, hex('#e879f9'), 0.75)
  }},
  { id: 'blaze_inferno', rarity: 'rare', biome: 'nether', accent: '#f97316', draw: (cv) => {
    cv.addGlow(64, 64, 44, hex('#f97316'), 0.45)
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3
      const rx = Math.round(64 + Math.cos(ang) * 28)
      const ry = Math.round(78 + Math.sin(ang) * 14)
      cv.vox(rx - 4, ry - 18, 8, 28, hex('#facc15'), 0.12, 0.08, 10 + i)
      cv.addGlow(rx, ry, 10, hex('#f97316'), 0.45)
    }
    cv.vox(48, 30, 32, 30, hex('#eab308'), 0.14, 0.1, 1)
    cv.rect(52, 42, 9, 5, [255, 255, 255], 1)
    cv.rect(67, 42, 9, 5, [255, 255, 255], 1)
    cv.addGlow(64, 44, 18, hex('#fde047'), 0.5)
  }},
  { id: 'iron_golem', rarity: 'rare', biome: 'plains', accent: '#e2e8f0', draw: (cv) => {
    cv.vox(42, 86, 16, 28, hex('#cbd5e1'), -0.05, 0.08, 1)
    cv.vox(70, 86, 16, 28, hex('#94a3b8'), -0.1, 0.08, 2)
    cv.vox(34, 44, 60, 44, hex('#e2e8f0'), 0.06, 0.1, 3)
    cv.vox(20, 48, 14, 54, hex('#cbd5e1'), 0.04, 0.1, 4)
    cv.vox(94, 48, 14, 54, hex('#94a3b8'), -0.06, 0.1, 5)
    // Vine & poppy
    cv.rect(36, 46, 8, 36, hex('#22c55e'), 0.85)
    cv.rect(98, 66, 6, 6, hex('#ef4444'), 1)
    cv.vox(48, 18, 32, 30, hex('#f1f5f9'), 0.08, 0.08, 6)
    cv.rect(52, 30, 8, 5, hex('#dc2626'), 1)
    cv.rect(68, 30, 8, 5, hex('#dc2626'), 1)
    cv.vox(60, 34, 8, 16, hex('#cbd5e1'), 0.04, 0.06, 7)
  }},
  { id: 'axolotl_lush', rarity: 'rare', biome: 'ocean', accent: '#f472b6', draw: (cv) => {
    cv.addGlow(64, 68, 40, hex('#f472b6'), 0.35)
    cv.vox(38, 62, 52, 26, hex('#fbcfe8'), 0.06, 0.08, 1)
    cv.vox(22, 68, 20, 14, hex('#f9a8d4'), 0.04, 0.06, 2)
    cv.vox(42, 42, 44, 28, hex('#f9a8d4'), 0.08, 0.08, 3)
    // Fluffy pink gills
    for (let s = -1; s <= 1; s += 2) {
      cv.vox(64 + s * 22 - 4, 34, 8, 12, hex('#ec4899'), 0.12, 0.06, 10 + s)
      cv.vox(64 + s * 28 - 4, 48, 10, 8, hex('#db2777'), 0.1, 0.06, 12 + s)
      cv.vox(64 + s * 24 - 4, 60, 8, 8, hex('#ec4899'), 0.1, 0.06, 14 + s)
    }
    cv.rect(50, 52, 6, 6, [15, 23, 42], 1)
    cv.rect(72, 52, 6, 6, [15, 23, 42], 1)
    cv.rect(57, 60, 14, 3, hex('#db2777'), 1)
  }},
  { id: 'witch_alchemist', rarity: 'rare', biome: 'forest', accent: '#a855f7', draw: (cv) => {
    cv.vox(46, 64, 36, 50, hex('#581c87'), -0.04, 0.1, 1)
    cv.vox(49, 34, 30, 32, hex('#c68c5e'), 0.05, 0.06, 2)
    cv.vox(36, 30, 56, 7, hex('#1e1b4b'), 0.04, 0.06, 3)
    cv.vox(46, 18, 36, 14, hex('#312e81'), 0.06, 0.06, 4)
    cv.vox(56, 10, 18, 10, hex('#1e1b4b'), 0.08, 0.06, 5)
    cv.rect(46, 28, 36, 4, hex('#22c55e'), 1)
    cv.vox(60, 48, 8, 14, hex('#b0784e'), 0.04, 0.05, 6)
    cv.rect(62, 54, 4, 4, hex('#78350f'), 1)
    cv.circle(98, 68, 11, hex('#a855f7'), 1)
    cv.circle(95, 64, 4, hex('#f0abfc'), 0.9)
    cv.addGlow(98, 68, 22, hex('#d946ef'), 0.6)
  }},
  { id: 'ghast_tear', rarity: 'rare', biome: 'nether', accent: '#f8fafc', draw: (cv) => {
    for (let i = 0; i < 6; i++) {
      cv.vox(34 + i * 10, 74, 7, 26 + (i % 3) * 8, hex('#e2e8f0'), -0.08, 0.08, i)
    }
    cv.vox(32, 26, 64, 52, hex('#f8fafc'), 0.06, 0.06, 9)
    cv.rect(42, 46, 12, 4, hex('#334155'), 1)
    cv.rect(74, 46, 12, 4, hex('#334155'), 1)
    cv.rect(58, 56, 12, 14, hex('#ef4444'), 1)
    cv.addGlow(64, 62, 18, hex('#ef4444'), 0.5)
    cv.diamond(98, 92, 7, 10, hex('#38bdf8'), 1)
    cv.addGlow(98, 92, 14, hex('#7dd3fc'), 0.65)
  }},
  { id: 'guardian_laser', rarity: 'rare', biome: 'ocean', accent: '#22d3ee', draw: (cv) => {
    cv.addGlow(64, 64, 44, hex('#06b6d4'), 0.42)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      cv.line(64, 64, 64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42, 6, hex('#f97316'))
    }
    cv.vox(38, 38, 52, 52, hex('#0d9488'), 0.08, 0.12, 1)
    cv.vox(50, 50, 28, 28, hex('#e0f2fe'), 0.1, 0.04, 2)
    cv.vox(57, 57, 14, 14, hex('#f97316'), 0.14, 0.04, 3)
    cv.rect(61, 61, 6, 6, [15, 23, 42], 1)
    cv.line(64, 64, 118, 86, 4, hex('#67e8f9'), 0.85)
    cv.addGlow(110, 82, 16, hex('#22d3ee'), 0.7)
  }},
  { id: 'phantom_moon', rarity: 'rare', biome: 'sky', accent: '#38bdf8', draw: (cv) => {
    cv.circle(92, 34, 16, hex('#fef3c7'), 0.95)
    cv.addGlow(92, 34, 34, hex('#bae6fd'), 0.32)
    cv.line(18, 58, 64, 68, 12, hex('#1e3a8a'))
    cv.line(64, 68, 110, 54, 12, hex('#1d4ed8'))
    cv.vox(48, 58, 32, 18, hex('#3b82f6'), 0.06, 0.12, 1)
    cv.vox(40, 62, 18, 14, hex('#93c5fd'), 0.08, 0.08, 2)
    cv.rect(42, 66, 6, 4, hex('#4ade80'), 1)
    cv.addGlow(45, 68, 10, hex('#4ade80'), 0.8)
  }},
  { id: 'diamond_sword', rarity: 'rare', biome: 'cave', accent: '#22d3ee', draw: (cv) => {
    cv.addGlow(64, 62, 46, hex('#22d3ee'), 0.45)
    for (let i = 0; i < 11; i++) {
      const col = i > 7 ? '#cffafe' : '#22d3ee'
      cv.vox(42 + i * 5, 86 - i * 5, 11, 11, hex(col), 0.12, 0.06, 1 + i)
    }
    // Crossguard & hilt
    cv.vox(28, 76, 28, 8, hex('#0369a1'), 0.1, 0.06, 20)
    cv.vox(38, 66, 8, 28, hex('#0369a1'), 0.1, 0.06, 21)
    for (let i = 0; i < 4; i++) cv.vox(20 + i * 5, 98 - i * 5, 8, 8, hex('#78350f'), 0.06, 0.08, 30 + i)
    cv.vox(16, 100, 10, 10, hex('#38bdf8'), 0.15, 0.05, 40)
  }},
  { id: 'allay_melody', rarity: 'rare', biome: 'sky', accent: '#38bdf8', draw: (cv) => {
    cv.addGlow(64, 62, 42, hex('#38bdf8'), 0.5)
    cv.vox(26, 46, 26, 20, hex('#7dd3fc'), 0.12, 0.06, 1)
    cv.vox(76, 46, 26, 20, hex('#7dd3fc'), 0.12, 0.06, 2)
    cv.vox(48, 66, 32, 32, hex('#38bdf8'), 0.1, 0.08, 3)
    cv.vox(44, 34, 40, 34, hex('#7dd3fc'), 0.14, 0.08, 4)
    cv.rect(52, 49, 7, 10, [255, 255, 255], 1)
    cv.rect(69, 49, 7, 10, [255, 255, 255], 1)
    // Musical note
    cv.rect(96, 24, 3, 18, hex('#fde047'), 1)
    cv.rect(96, 22, 12, 4, hex('#fde047'), 1)
    cv.circle(94, 42, 4.5, hex('#fde047'), 1)
  }},

  // 7 EPIC
  { id: 'piglin_brute', rarity: 'epic', biome: 'nether', accent: '#f59e0b', draw: (cv) => {
    drawHumanoid(cv, 64, 114, hex('#e6a98a'), hex('#1f2937'), hex('#3f3f46'), hex('#e6a98a'), hex('#ffffff'), { eyeH: 4 })
    cv.vox(46, 62, 36, 16, hex('#facc15'), 0.14, 0.08, 9) // gold chestplate trim
    cv.vox(46, 86, 36, 7, hex('#eab308'), 0.12, 0.06, 10)
    // Tusks & snout
    cv.vox(56, 48, 16, 11, hex('#d48b6d'), 0.04, 0.05, 11)
    cv.rect(54, 52, 4, 8, hex('#fef9c3'), 1)
    cv.rect(70, 52, 4, 8, hex('#fef9c3'), 1)
    // Golden Axe
    cv.line(90, 96, 98, 28, 4, hex('#78350f'))
    cv.vox(92, 26, 20, 22, hex('#facc15'), 0.2, 0.06, 12)
    cv.addGlow(102, 37, 22, hex('#fbbf24'), 0.45)
  }},
  { id: 'shulker_violet', rarity: 'epic', biome: 'end', accent: '#c084fc', draw: (cv) => {
    cv.addGlow(64, 66, 42, hex('#a855f7'), 0.42)
    cv.vox(34, 72, 60, 32, hex('#7e22ce'), -0.02, 0.1, 1)
    cv.vox(42, 48, 44, 32, hex('#fef3c7'), 0.08, 0.04, 2)
    cv.rect(48, 60, 9, 6, [15, 23, 42], 1)
    cv.rect(71, 60, 9, 6, [15, 23, 42], 1)
    // Lifted top shell!
    cv.vox(34, 24, 60, 30, hex('#9333ea'), 0.12, 0.1, 3)
    cv.vox(34, 22, 60, 5, hex('#e879f9'), 0.16, 0.06, 4)
  }},
  { id: 'breeze_wind', rarity: 'epic', biome: 'sky', accent: '#67e8f9', draw: (cv) => {
    cv.addGlow(64, 68, 46, hex('#38bdf8'), 0.46)
    for (let i = 0; i < 4; i++) {
      cv.rect(36 - i * 4, 82 + i * 7, 56 + i * 8, 5, hex(i % 2 === 0 ? '#bae6fd' : '#818cf8'), 0.85)
    }
    cv.vox(48, 34, 32, 30, hex('#a5b4fc'), 0.12, 0.08, 1)
    cv.vox(42, 42, 44, 8, hex('#6366f1'), 0.08, 0.06, 2)
    cv.rect(52, 48, 9, 6, hex('#facc15'), 1)
    cv.rect(67, 48, 9, 6, hex('#facc15'), 1)
    cv.addGlow(64, 51, 20, hex('#67e8f9'), 0.5)
  }},
  { id: 'sniffer_ancient', rarity: 'epic', biome: 'forest', accent: '#14b8a6', draw: (cv) => {
    cv.vox(34, 92, 12, 22, hex('#7f1d1d'), -0.05, 0.1, 1)
    cv.vox(82, 92, 12, 22, hex('#7f1d1d'), -0.1, 0.1, 2)
    cv.vox(26, 46, 76, 48, hex('#991b1b'), 0.04, 0.12, 3)
    cv.vox(26, 42, 76, 18, hex('#16a34a'), 0.1, 0.14, 4) // lush moss back
    cv.vox(40, 56, 48, 28, hex('#b91c1c'), 0.08, 0.1, 5)
    cv.vox(48, 66, 32, 16, hex('#f59e0b'), 0.12, 0.08, 6) // golden beak
    cv.rect(42, 62, 7, 5, [15, 23, 42], 1)
    cv.rect(79, 62, 7, 5, [15, 23, 42], 1)
  }},
  { id: 'totem_undying', rarity: 'epic', biome: 'forest', accent: '#facc15', draw: (cv) => {
    cv.addGlow(64, 66, 46, hex('#fbbf24'), 0.55)
    cv.vox(26, 48, 76, 20, hex('#facc15'), 0.12, 0.08, 1)
    cv.vox(42, 24, 44, 82, hex('#eab308'), 0.14, 0.08, 2)
    cv.vox(48, 30, 32, 34, hex('#fde047'), 0.16, 0.06, 3)
    cv.rect(52, 42, 9, 9, hex('#10b981'), 1)
    cv.rect(67, 42, 9, 9, hex('#10b981'), 1)
    cv.addGlow(56, 46, 10, hex('#34d399'), 0.85)
    cv.addGlow(71, 46, 10, hex('#34d399'), 0.85)
    cv.vox(60, 52, 8, 14, hex('#ca8a04'), 0.05, 0.05, 4)
  }},
  { id: 'mace_heavy', rarity: 'epic', biome: 'sky', accent: '#818cf8', draw: (cv) => {
    cv.addGlow(78, 42, 42, hex('#818cf8'), 0.58)
    for (let i = 0; i < 8; i++) cv.vox(30 + i * 6, 104 - i * 7, 10, 10, hex('#7dd3fc'), 0.12, 0.08, 1 + i)
    cv.vox(56, 22, 44, 40, hex('#334155'), 0.06, 0.12, 12)
    cv.vox(62, 28, 32, 28, hex('#64748b'), 0.14, 0.1, 13)
    cv.diamond(78, 42, 10, 10, hex('#e0f2fe'), 1)
    cv.addGlow(78, 42, 20, hex('#38bdf8'), 0.8)
  }},
  { id: 'enchanted_gapple', rarity: 'epic', biome: 'end', accent: '#f472b6', draw: (cv) => {
    cv.addGlow(64, 66, 48, hex('#f472b6'), 0.58)
    cv.vox(60, 26, 8, 14, hex('#78350f'), 0.06, 0.08, 1)
    cv.vox(68, 28, 16, 8, hex('#4ade80'), 0.1, 0.08, 2)
    cv.circle(64, 68, 32, hex('#f59e0b'), 1)
    cv.circle(64, 66, 26, hex('#facc15'), 1)
    cv.circle(54, 56, 9, hex('#fef9c3'), 0.9)
    // Enchanted sheen arcs
    cv.line(42, 84, 86, 48, 5, hex('#e879f9'), 0.55)
    cv.line(48, 92, 90, 58, 3, hex('#a855f7'), 0.55)
  }},

  // 5 LEGENDARY
  { id: 'wither_boss', rarity: 'legendary', biome: 'nether', accent: '#38bdf8', draw: (cv) => {
    cv.addGlow(64, 58, 52, hex('#38bdf8'), 0.45)
    cv.vox(58, 60, 12, 46, hex('#1f2937'), -0.05, 0.1, 1)
    for (let i = 0; i < 3; i++) cv.vox(46, 62 + i * 11, 36, 6, hex('#374151'), 0.06, 0.08, 2 + i)
    cv.vox(22, 44, 84, 10, hex('#111827'), 0.04, 0.1, 8)
    const heads = [[24, 34, 22], [50, 22, 28], [82, 34, 22]]
    for (const [hx, hy, hs] of heads) {
      cv.vox(hx, hy, hs, hs, hex('#262936'), 0.06, 0.1, hx)
      cv.rect(hx + 3, hy + hs * 0.45, hs * 0.28, 4, hex('#38bdf8'), 1)
      cv.rect(hx + hs * 0.58, hy + hs * 0.45, hs * 0.28, 4, hex('#38bdf8'), 1)
      cv.addGlow(hx + hs / 2, hy + hs * 0.5, 14, hex('#38bdf8'), 0.65)
    }
  }},
  { id: 'ender_dragon', rarity: 'legendary', biome: 'end', accent: '#e879f9', draw: (cv) => {
    cv.addGlow(64, 62, 54, hex('#a855f7'), 0.55)
    // Stepped voxel dragon wings (membrane + bone struts)
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < 6; i++) {
        const wx = 64 + s * (16 + i * 7)
        const wy = 50 - i * 4
        const mh = 22 + (5 - Math.abs(i - 2)) * 5
        cv.vox(s < 0 ? wx - 7 : wx, wy + 5, 8, mh, hex('#2e1065'), -0.08, 0.08, 30 + i)
        cv.vox(s < 0 ? wx - 7 : wx, wy, 8, 6, hex('#18181b'), 0.08, 0.08, 40 + i)
      }
      // Curved wingtip horn
      cv.vox(s < 0 ? 12 : 108, 26, 8, 12, hex('#3f3f46'), 0.1, 0.06, 50 + s)
    }
    // Body & snout
    cv.vox(48, 56, 32, 36, hex('#09090b'), 0.04, 0.08, 1)
    cv.vox(44, 34, 40, 28, hex('#18181b'), 0.06, 0.08, 2)
    cv.vox(52, 50, 24, 16, hex('#27272a'), 0.08, 0.06, 3)
    // Twin back-swept horns + dorsal spine
    cv.vox(48, 22, 7, 13, hex('#52525b'), 0.12, 0.06, 10)
    cv.vox(73, 22, 7, 13, hex('#52525b'), 0.12, 0.06, 11)
    for (let i = 0; i < 3; i++) cv.vox(60, 24 + i * 5, 8, 5, hex('#94a3b8'), 0.14, 0.05, 14 + i)
    cv.rect(49, 44, 10, 5, hex('#e879f9'), 1)
    cv.rect(69, 44, 10, 5, hex('#e879f9'), 1)
    cv.addGlow(54, 46, 14, hex('#e879f9'), 0.85)
    cv.addGlow(74, 46, 14, hex('#e879f9'), 0.85)
  }},
  { id: 'netherite_forge', rarity: 'legendary', biome: 'nether', accent: '#f97316', draw: (cv) => {
    cv.addGlow(64, 66, 50, hex('#f97316'), 0.45)
    cv.isoCube(64, 70, 28, hex('#52525b'), hex('#27272a'), hex('#18181b'), 0.1, 1)
    cv.vox(48, 24, 32, 30, hex('#3f3f46'), 0.1, 0.12, 2)
    cv.line(50, 38, 78, 38, 4, hex('#fb923c'))
    cv.line(56, 48, 72, 28, 3, hex('#fde047'))
    cv.addGlow(64, 38, 26, hex('#fb923c'), 0.65)
  }},
  { id: 'beacon_pyramid', rarity: 'legendary', biome: 'sky', accent: '#67e8f9', draw: (cv) => {
    cv.rect(56, 6, 16, 70, hex('#e0f2fe'), 0.85)
    cv.addGlow(64, 40, 38, hex('#38bdf8'), 0.68)
    cv.vox(22, 92, 84, 16, hex('#94a3b8'), 0.04, 0.08, 1)
    cv.vox(34, 78, 60, 15, hex('#cbd5e1'), 0.08, 0.08, 2)
    cv.vox(46, 54, 36, 26, hex('#22d3ee'), 0.14, 0.06, 3)
    cv.vox(52, 60, 24, 18, hex('#e0f2fe'), 0.18, 0.04, 4)
    cv.diamond(64, 68, 8, 8, hex('#ffffff'), 1)
  }},
  { id: 'dragon_egg', rarity: 'legendary', biome: 'end', accent: '#c084fc', draw: (cv) => {
    cv.addGlow(64, 66, 50, hex('#c084fc'), 0.55)
    cv.vox(42, 84, 44, 20, hex('#09090b'), 0.02, 0.08, 1)
    cv.vox(36, 62, 56, 28, hex('#18181b'), 0.04, 0.08, 2)
    cv.vox(42, 42, 44, 24, hex('#09090b'), 0.06, 0.08, 3)
    cv.vox(50, 26, 28, 20, hex('#18181b'), 0.08, 0.08, 4)
    // Glowing purple flecks
    const pts = [[48, 52], [72, 66], [56, 78], [76, 46], [42, 70], [64, 34]]
    for (const [px, py] of pts) {
      cv.rect(px, py, 6, 6, hex('#d946ef'), 1)
      cv.addGlow(px + 3, py + 3, 9, hex('#e879f9'), 0.65)
    }
  }},

  // 2 MYTHIC
  { id: 'warden_sonic_lord', rarity: 'mythic', biome: 'deepdark', accent: '#2dd4bf', draw: (cv) => {
    cv.addGlow(64, 68, 56, hex('#14b8a6'), 0.58)
    // Sonic boom rings radiating outward
    for (let r = 26; r <= 48; r += 10) {
      for (let a = 0; a < 36; a++) {
        const th = (a / 36) * Math.PI * 2
        cv.rect(Math.round(64 + Math.cos(th) * r), Math.round(68 + Math.sin(th) * r * 0.65), 3, 3, hex('#67e8f9'), 0.55)
      }
    }
    cv.vox(22, 44, 18, 54, hex('#0f3a43'), -0.04, 0.12, 1)
    cv.vox(88, 44, 18, 54, hex('#0f3a43'), -0.08, 0.12, 2)
    cv.vox(38, 42, 52, 62, hex('#0e313a'), 0.04, 0.12, 3)
    // Glowing soul ribcage core
    for (let i = 0; i < 3; i++) cv.vox(48, 58 + i * 10, 32, 6, hex('#2dd4bf'), 0.18, 0.04, 10 + i)
    cv.addGlow(64, 70, 24, hex('#5eead4'), 0.72)
    // Head + notched pixel sonic antler tendrils + glowing mouth cavity
    cv.vox(44, 22, 40, 28, hex('#0c2830'), 0.06, 0.1, 4)
    cv.rect(50, 38, 28, 6, hex('#04151a'), 1)
    cv.rect(53, 38, 4, 3, hex('#2dd4bf'), 0.7)
    cv.rect(71, 38, 4, 3, hex('#2dd4bf'), 0.7)
    for (let s = -1; s <= 1; s += 2) {
      const bx = s < 0 ? 32 : 84
      cv.vox(bx, 18, 12, 16, hex('#14b8a6'), 0.1, 0.06, 5 + s)
      cv.vox(s < 0 ? 22 : 94, 14, 12, 12, hex('#2dd4bf'), 0.16, 0.06, 7 + s)
      cv.vox(s < 0 ? 26 : 90, 28, 10, 6, hex('#5eead4'), 0.18, 0.06, 9 + s)
      cv.addGlow(s < 0 ? 30 : 98, 20, 14, hex('#5eead4'), 0.7)
    }
  }},
  { id: 'obsidian_void_dragon', rarity: 'mythic', biome: 'end', accent: '#f472b6', draw: (cv) => {
    cv.addGlow(64, 62, 60, hex('#c084fc'), 0.65)
    cv.addGlow(64, 62, 34, hex('#67e8f9'), 0.45)
    // Giant crystalline cosmic wings
    cv.line(64, 64, 8, 22, 11, hex('#4c1d95'))
    cv.line(8, 22, 16, 94, 14, hex('#1e1b4b'))
    cv.line(64, 64, 120, 22, 11, hex('#4c1d95'))
    cv.line(120, 22, 112, 94, 14, hex('#1e1b4b'))
    cv.line(20, 42, 48, 64, 3, hex('#e879f9'))
    cv.line(108, 42, 80, 64, 3, hex('#67e8f9'))
    // Obsidian body & diamond crest
    cv.vox(46, 52, 36, 44, hex('#0f071f'), 0.04, 0.1, 1)
    cv.diamond(64, 72, 12, 14, hex('#f472b6'), 1)
    cv.diamond(64, 72, 6, 8, hex('#e0f2fe'), 1)
    cv.vox(42, 26, 44, 32, hex('#1a0a2e'), 0.08, 0.1, 2)
    // Crown horns
    cv.line(44, 28, 30, 10, 5, hex('#67e8f9'))
    cv.line(84, 28, 98, 10, 5, hex('#e879f9'))
    cv.rect(48, 38, 11, 5, hex('#67e8f9'), 1)
    cv.rect(69, 38, 11, 5, hex('#f472b6'), 1)
    cv.addGlow(53, 40, 16, hex('#67e8f9'), 0.85)
    cv.addGlow(74, 40, 16, hex('#f472b6'), 0.85)
  }}
]

function generatePack(fileName, topHex, botHex, accentHex, styleKey, seed) {
  const w = 128
  const h = 160
  const cv = new Canvas(w, h)
  const top = hex(topHex)
  const bot = hex(botHex)
  const acc = hex(accentHex)

  for (let y = 0; y < h; y++) {
    const t = y / (h - 1)
    const c = mixRgb(top, bot, t)
    for (let x = 0; x < w; x++) {
      // Realistic 3D cylindrical pouch lighting (dark edges, bright dual vertical foil ribbons)
      const nx = (x / (w - 1)) * 2 - 1
      const cyl = Math.sqrt(Math.max(0.18, 1 - nx * nx * 0.78))
      const foil = Math.pow(Math.max(0, Math.sin((x / w) * Math.PI * 2.4 + 0.65)), 5) * 0.28
      const crimp = y < 14 || y > h - 15 ? ((x % 4 < 2) ? 0.18 : -0.22) : 0
      const out = mulRgb(c, cyl * (0.94 + foil) + crimp)
      cv.blend(x, y, out[0], out[1], out[2], 1)
    }
  }

  // Serrated perforated tear-strip at y=14..18 with side tear notches
  cv.rect(0, 14, w, 2, acc, 0.95)
  cv.rect(0, h - 16, w, 2, acc, 0.95)
  for (let x = 4; x < w - 4; x += 6) {
    cv.rect(x, 18, 3, 1, [255, 255, 255], 0.55)
  }
  cv.rect(0, 16, 4, 4, [0, 0, 0], 0.85)
  cv.rect(w - 4, 16, 4, 4, [0, 0, 0], 0.85)
  cv.rect(2, 16, 2, h - 32, acc, 0.45)
  cv.rect(w - 4, 16, 2, h - 32, acc, 0.45)

  // Center radiant medallion backdrop
  cv.addGlow(64, 82, 54, acc, 0.52)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    cv.line(64, 82, 64 + Math.cos(a) * 52, 82 + Math.sin(a) * 52, 2.5, acc, 0.14)
  }
  cv.diamond(64, 82, 36, 44, mulRgb(bot, 0.55), 0.96)
  cv.diamond(64, 82, 32, 39, acc, 0.96)
  cv.diamond(64, 82, 27, 33, mulRgb(top, 0.78), 1)

  // Unique sculpted center crest per booster pack
  if (styleKey === 'starter') {
    // Silver/emerald crossed pickaxe + gem
    for (let i = 0; i < 7; i++) {
      cv.vox(48 + i * 5, 96 - i * 5, 6, 6, hex('#92400e'), 0.08, 0.06, 10 + i)
      cv.vox(80 - i * 5, 96 - i * 5, 6, 6, hex('#92400e'), 0.08, 0.06, 20 + i)
    }
    cv.vox(54, 58, 22, 6, hex('#e2e8f0'), 0.14, 0.04, 30)
    cv.diamond(64, 82, 8, 10, hex('#38bdf8'), 1)
    cv.diamond(62, 79, 3, 4, [255, 255, 255], 0.9)
  } else if (styleKey === 'overworld') {
    // Emerald & gold grass block + Diamond Sword behind
    for (let i = 0; i < 9; i++) {
      cv.vox(42 + i * 5, 102 - i * 5, 6, 6, hex('#67e8f9'), 0.14, 0.05, 10 + i)
    }
    cv.isoCube(64, 83, 15, hex('#4ade80'), hex('#78350f'), hex('#5c2d0e'), 0.08, seed)
    cv.diamond(64, 56, 6, 6, hex('#fde047'), 1)
  } else if (styleKey === 'nether_end') {
    // Split molten flame & void crystal medallion
    for (let y = 50; y <= 114; y++) {
      for (let x = 36; x <= 63; x++) {
        if (Math.abs(x - 64) / 26 + Math.abs(y - 82) / 32 <= 1) {
          cv.blend(x, y, 249, 115, 22, 0.28)
        }
      }
      for (let x = 64; x <= 92; x++) {
        if (Math.abs(x - 64) / 26 + Math.abs(y - 82) / 32 <= 1) {
          cv.blend(x, y, 192, 132, 252, 0.28)
        }
      }
    }
    cv.isoCube(64, 82, 14, hex('#fde047'), hex('#ea580c'), hex('#7e22ce'), 0.08, seed)
  } else {
    // Mythic Obsidian: arcane halo rings + prismatic floating crystal crown + core
    for (let a = 0; a < 48; a++) {
      const th = (a / 48) * Math.PI * 2
      cv.rect(Math.round(64 + Math.cos(th) * 28), Math.round(82 + Math.sin(th) * 28), 2, 2, hex('#67e8f9'), 0.72)
    }
    cv.vox(52, 54, 6, 9, hex('#fde047'), 0.16, 0.04, 1)
    cv.vox(61, 49, 6, 14, hex('#fef08a'), 0.18, 0.04, 2)
    cv.vox(70, 54, 6, 9, hex('#fde047'), 0.16, 0.04, 3)
    cv.isoCube(64, 85, 15, hex('#67e8f9'), hex('#e879f9'), hex('#4c1d95'), 0.06, seed)
  }

  // Twin diagonal holographic gloss sweeps
  for (let y = 16; y < h - 16; y++) {
    for (let x = 0; x < w; x++) {
      const d1 = (x + y * 0.65 - 88) / 11
      const d2 = (x + y * 0.65 - 122) / 6
      const g = Math.exp(-d1 * d1) * 0.20 + Math.exp(-d2 * d2) * 0.14
      if (g > 0.02) cv.blend(x, y, 255, 255, 255, g)
    }
  }

  // Subtle decorative bottom pill bars
  cv.rect(24, h - 32, 80, 3, acc, 0.85)
  cv.rect(36, h - 26, 56, 2, [255, 255, 255], 0.55)

  saveBoth(fileName, w, h, cv.buf)
}

function generateCardBack() {
  const w = 128
  const h = 160
  const cv = new Canvas(w, h)
  const bg0 = hex('#080410')
  const bg1 = hex('#241046')
  const gold = hex('#c084fc')
  const cyan = hex('#67e8f9')
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - w / 2) / (w / 2)
      const dy = (y - h / 2) / (h / 2)
      const d = Math.min(1, Math.hypot(dx, dy))
      const c = mixRgb(bg1, bg0, d)
      cv.blend(x, y, c[0], c[1], c[2], 1)
      // Subtle diamond lattice filigree
      const pat = (Math.abs((x + y) % 16 - 8) === 0 || Math.abs((x - y + 256) % 16 - 8) === 0)
      if (pat && x > 10 && x < w - 10 && y > 10 && y < h - 10) {
        cv.blend(x, y, gold[0], gold[1], gold[2], 0.10)
      }
    }
  }
  // Ornate double beveled frame
  cv.rect(5, 5, w - 10, 2, gold, 0.92)
  cv.rect(5, h - 7, w - 10, 2, gold, 0.92)
  cv.rect(5, 5, 2, h - 10, gold, 0.92)
  cv.rect(w - 7, 5, 2, h - 10, gold, 0.92)
  cv.rect(9, 9, w - 18, 1, cyan, 0.45)
  cv.rect(9, h - 10, w - 18, 1, cyan, 0.45)
  cv.rect(9, 9, 1, h - 18, cyan, 0.45)
  cv.rect(w - 10, 9, 1, h - 18, cyan, 0.45)

  for (const [cx, cy] of [[10, 10], [w - 11, 10], [10, h - 11], [w - 11, h - 11]]) {
    cv.diamond(cx, cy, 5, 5, hex('#581c87'), 1)
    cv.diamond(cx, cy, 3, 3, cyan, 1)
  }

  // Concentric arcane rings + glowing 3D Obsidian cube
  cv.addGlow(64, 80, 50, hex('#a855f7'), 0.52)
  for (let a = 0; a < 48; a++) {
    const th = (a / 48) * Math.PI * 2
    cv.rect(Math.round(64 + Math.cos(th) * 34), Math.round(80 + Math.sin(th) * 34), 2, 2, cyan, 0.55)
  }
  cv.diamond(64, 80, 28, 36, hex('#4c1d95'), 0.98)
  cv.diamond(64, 80, 24, 31, gold, 0.95)
  cv.diamond(64, 80, 20, 26, hex('#1a0a2e'), 1)
  cv.isoCube(64, 81, 13, hex('#e879f9'), hex('#9333ea'), hex('#4c1d95'), 0.06, 99)
  saveBoth('card_back.png', w, h, cv.buf)
}

function generateTradeSpotIcon() {
  const w = 64
  const h = 64
  const cv = new Canvas(w, h)
  // Soft emerald/gold outer aura
  cv.addGlow(32, 32, 28, hex('#10b981'), 0.48)
  // Two crossed glowing trading cards
  cv.rect(14, 16, 20, 28, hex('#f59e0b'), 1)
  cv.rect(17, 19, 14, 22, hex('#271705'), 1)
  cv.diamond(24, 30, 5, 7, hex('#fbbf24'), 1)

  cv.rect(30, 20, 20, 28, hex('#10b981'), 1)
  cv.rect(33, 23, 14, 22, hex('#062a1f'), 1)
  cv.diamond(40, 34, 5, 7, hex('#34d399'), 1)

  // Center swap arrows
  cv.line(24, 11, 42, 11, 3, hex('#fef08a'))
  cv.line(38, 7, 43, 11, 2.5, hex('#fef08a'))
  cv.line(38, 15, 43, 11, 2.5, hex('#fef08a'))

  cv.line(40, 53, 22, 53, 3, hex('#6ee7b7'))
  cv.line(26, 49, 21, 53, 2.5, hex('#6ee7b7'))
  cv.line(26, 57, 21, 53, 2.5, hex('#6ee7b7'))

  saveBoth('trade_spot_icon.png', w, h, cv.buf)
}

function main() {
  for (let i = 0; i < CARD_DEFS.length; i++) {
    const def = CARD_DEFS[i]
    const cv = new Canvas(128, 160)
    paintBiomeBg(cv, def.biome, def.accent, def.rarity, 100 + i * 7)
    const subj = new Canvas(128, 160)
    def.draw(subj)
    compositeSubject(cv, subj, def.accent)
    paintCardFrame(cv, def.rarity, 500 + i * 13)
    saveBoth(`${def.id}.png`, 128, 160, cv.buf)
  }
  generatePack('pack_starter.png', '#334155', '#0f172a', '#94a3b8', 'starter', 1)
  generatePack('pack_overworld.png', '#047857', '#052e16', '#34d399', 'overworld', 2)
  generatePack('pack_nether_end.png', '#7e22ce', '#450a0a', '#fb923c', 'nether_end', 3)
  generatePack('pack_mythic_obsidian.png', '#a21caf', '#090512', '#67e8f9', 'mythic', 4)
  generateCardBack()
  generateTradeSpotIcon()

  console.log(`[generate-ccg-cards] Generated ${CARD_DEFS.length + 6} CCG PNGs in ${MOD_OUT} & ${WEB_OUT}`)
}

main()
