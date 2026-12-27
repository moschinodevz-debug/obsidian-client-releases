import * as THREE from 'three'
import type { CompanionCatalogItem, SuitCatalogItem } from '@/store/useAuthStore'
import type { MeshHelperKit } from '@/utils/cosmeticExtraMeshes3D'

export interface SuitBoneGroups {
  headGroup: THREE.Group
  bodyGroup: THREE.Group
  rightArmGroup: THREE.Group
  leftArmGroup: THREE.Group
  rightLegGroup: THREE.Group
  leftLegGroup: THREE.Group
}

const COSMETIC_PNG_MODULES = import.meta.glob<string>('@/assets/cosmetics/*.png', {
  eager: true,
  import: 'default'
})

const pixelTextureCache = new Map<string, THREE.Texture>()
const sculptedTextureCache = new Map<string, THREE.Texture>()

/** Crisp nearest-filter loader preserved for pixel-art wing sprites in cosmeticExtraMeshes3D.ts */
export function getCrispPixelTexture(fileName: string): THREE.Texture | null {
  const cached = pixelTextureCache.get(fileName)
  if (cached) return cached
  const match = Object.entries(COSMETIC_PNG_MODULES).find(([k]) => k.endsWith(`/${fileName}`))
  if (!match) return null
  const tex = new THREE.TextureLoader().load(match[1])
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  pixelTextureCache.set(fileName, tex)
  return tex
}

/** Smooth LinearFilter loader for HD 128x128 4x4 multi-region Suit & Companion atlases */
export function getSculptedAtlasTexture(fileName: string): THREE.Texture | null {
  const cached = sculptedTextureCache.get(fileName)
  if (cached) return cached
  const match = Object.entries(COSMETIC_PNG_MODULES).find(([k]) => k.endsWith(`/${fileName}`))
  if (!match) return null
  const tex = new THREE.TextureLoader().load(match[1])
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  sculptedTextureCache.set(fileName, tex)
  return tex
}

const SUIT_ATLAS_MAP: Record<SuitCatalogItem['style'], string> = {
  void: 'suit_void.png',
  'elemental-fire': 'suit_fire.png',
  'elemental-air': 'suit_air.png',
  'elemental-earth': 'suit_earth.png',
  'plague-doctor': 'suit_plague.png',
  'samurai-gold': 'suit_samurai.png',
  'cyber-exosuit': 'suit_cyber.png',
  'reaper-cloak': 'suit_reaper.png'
}

const COMP_ATLAS_MAP: Record<CompanionCatalogItem['style'], string> = {
  yeti: 'comp_yeti.png',
  'lava-tiger': 'comp_lava_tiger.png',
  'santa-sled': 'comp_santa_sled.png',
  'black-cat': 'comp_black_cat.png',
  'snow-owl': 'comp_snow_owl.png',
  'death-hound': 'comp_death_hound.png',
  'mini-me': 'comp_mini_me.png',
  'black-spider': 'comp_black_spider.png'
}

/** Maps a geometry's 0..1 UVs strictly inside 4x4 atlas tile (tx, ty) with 0.005 anti-bleed inset */
function tileUVs(geo: THREE.BufferGeometry, tx: number, ty: number): THREE.BufferGeometry {
  const uv = geo.attributes.uv as THREE.BufferAttribute | undefined
  if (!uv) return geo
  const u0 = tx * 0.25 + 0.005
  const u1 = (tx + 1) * 0.25 - 0.005
  const vBot = 1.0 - (ty + 1) * 0.25 + 0.005
  const vTop = 1.0 - ty * 0.25 - 0.005
  for (let i = 0; i < uv.count; i++) {
    const u = Math.max(0, Math.min(1, uv.getX(i)))
    const v = Math.max(0, Math.min(1, uv.getY(i)))
    uv.setXY(i, u0 + u * (u1 - u0), vBot + v * (vTop - vBot))
  }
  uv.needsUpdate = true
  return geo
}

/** Builds a 6-face tapered trapezoidal frustum matching Java's ObsidianMeshBuilder.drawSculptedPlate 1:1 */
function createSculptedPlateGeo(
  topW: number, topD: number, topOx: number, topOz: number, yTop: number,
  botW: number, botD: number, botOx: number, botOz: number, yBot: number,
  frontTile: [number, number],
  backTile: [number, number],
  sideTile: [number, number]
): THREE.BufferGeometry {
  const thw = topW * 0.5, thd = topD * 0.5
  const bhw = botW * 0.5, bhd = botD * 0.5

  // Top vertices (Three.js: +Y UP, +Z FRONT)
  const TLF: [number, number, number] = [topOx - thw, yTop, topOz + thd]
  const TRF: [number, number, number] = [topOx + thw, yTop, topOz + thd]
  const TRB: [number, number, number] = [topOx + thw, yTop, topOz - thd]
  const TLB: [number, number, number] = [topOx - thw, yTop, topOz - thd]

  const BLF: [number, number, number] = [botOx - bhw, yBot, botOz + bhd]
  const BRF: [number, number, number] = [botOx + bhw, yBot, botOz + bhd]
  const BRB: [number, number, number] = [botOx + bhw, yBot, botOz - bhd]
  const BLB: [number, number, number] = [botOx - bhw, yBot, botOz - bhd]

  const positions: number[] = []
  const uvs: number[] = []
  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    tile: [number, number]
  ) => {
    const u0 = tile[0] * 0.25 + 0.005
    const u1 = (tile[0] + 1) * 0.25 - 0.005
    const vBot = 1.0 - (tile[1] + 1) * 0.25 + 0.005
    const vTop = 1.0 - tile[1] * 0.25 - 0.005
    // Two CCW triangles: (p0, p3, p2) & (p0, p2, p1)
    positions.push(...p0, ...p3, ...p2, ...p0, ...p2, ...p1)
    uvs.push(u0, vTop, u0, vBot, u1, vBot, u0, vTop, u1, vBot, u1, vTop)
  }

  pushQuad(TLF, TRF, BRF, BLF, frontTile) // Front (+Z)
  pushQuad(TRB, TLB, BLB, BRB, backTile)  // Back (-Z)
  pushQuad(TLB, TRB, TRF, TLF, sideTile)  // Top (+Y)
  pushQuad(BLF, BRF, BRB, BLB, sideTile)  // Bottom (-Y)
  pushQuad(TLB, TLF, BLF, BLB, sideTile)  // Right (-X)
  pushQuad(TRF, TRB, BRB, BRF, sideTile)  // Left (+X)

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  return geo
}

function makeMat(tex: THREE.Texture | null, fb: string, opts: { emissive?: boolean; tint?: string; metal?: number; rough?: number } = {}): THREE.MeshStandardMaterial {
  const { emissive = false, tint = '#ffffff', metal = 0.22, rough = 0.45 } = opts
  return new THREE.MeshStandardMaterial({
    map: tex ?? undefined,
    color: tex ? tint : fb,
    metalness: emissive ? 0.1 : metal,
    roughness: emissive ? 0.22 : rough,
    emissive: emissive ? new THREE.Color(tint) : new THREE.Color('#000000'),
    emissiveMap: emissive && tex ? tex : null,
    emissiveIntensity: emissive ? 0.85 : 0
  })
}

function addPlate(
  parent: THREE.Object3D,
  mat: THREE.Material,
  topW: number, topD: number, topOx: number, topOz: number, yTop: number,
  botW: number, botD: number, botOx: number, botOz: number, yBot: number,
  fTile: [number, number], bTile: [number, number], sTile: [number, number]
): THREE.Mesh {
  const m = new THREE.Mesh(createSculptedPlateGeo(topW, topD, topOx, topOz, yTop, botW, botD, botOx, botOz, yBot, fTile, bTile, sTile), mat)
  parent.add(m)
  return m
}

function addBox(
  parent: THREE.Object3D, mat: THREE.Material,
  cx: number, cy: number, cz: number, w: number, h: number, d: number,
  fTile: [number, number], bTile: [number, number], sTile: [number, number]
): THREE.Mesh {
  return addPlate(parent, mat, w, d, cx, cz, cy + h * 0.5, w, d, cx, cz, cy - h * 0.5, fTile, bTile, sTile)
}

function addEll(
  parent: THREE.Object3D, mat: THREE.Material,
  cx: number, cy: number, cz: number, rx: number, ry: number, rz: number,
  tx: number, ty: number, segs = 12
): THREE.Mesh {
  const geo = tileUVs(new THREE.SphereGeometry(1, segs, Math.max(6, Math.round(segs * 0.75))), tx, ty)
  geo.scale(rx, ry, rz)
  const m = new THREE.Mesh(geo, mat)
  m.position.set(cx, cy, cz)
  parent.add(m)
  return m
}

function addTorusXZ(
  parent: THREE.Object3D, mat: THREE.Material,
  cx: number, cy: number, cz: number, majR: number, tubeR: number,
  tx: number, ty: number, majSeg = 16
): THREE.Mesh {
  const geo = tileUVs(new THREE.TorusGeometry(majR, tubeR, 7, majSeg), tx, ty)
  const m = new THREE.Mesh(geo, mat)
  m.rotation.x = Math.PI / 2
  m.position.set(cx, cy, cz)
  parent.add(m)
  return m
}

function addCrystal(
  parent: THREE.Object3D, mat: THREE.Material,
  cx: number, cy: number, cz: number, rad: number, halfH: number,
  tx: number, ty: number
): THREE.Mesh {
  const geo = tileUVs(new THREE.OctahedronGeometry(1, 0), tx, ty)
  geo.scale(rad, halfH, rad)
  const m = new THREE.Mesh(geo, mat)
  m.position.set(cx, cy, cz)
  parent.add(m)
  return m
}

/** Tapered multi-knot spline tube with per-segment end caps matching Java's drawTileSplineTube */
function createVariableSplineGeo(knots: [number, number, number, number][], sides = 8, tx = 1, ty = 1): THREE.BufferGeometry {
  const n = knots.length
  const positions: number[] = []
  const uvs: number[] = []
  const rings: [number, number, number][][] = []
  const u0 = tx * 0.25 + 0.005, u1 = (tx + 1) * 0.25 - 0.005
  const vBot = 1.0 - (ty + 1) * 0.25 + 0.005, vTop = 1.0 - ty * 0.25 - 0.005

  for (let i = 0; i < n; i++) {
    const prev = knots[Math.max(0, i - 1)]
    const next = knots[Math.min(n - 1, i + 1)]
    const t = new THREE.Vector3(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2])
    if (t.lengthSq() < 1e-6) t.set(0, 1, 0)
    else t.normalize()
    const up = Math.abs(t.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)
    const uVec = new THREE.Vector3().crossVectors(t, up).normalize()
    const wVec = new THREE.Vector3().crossVectors(t, uVec).normalize()
    const [cx, cy, cz, rad] = knots[i]
    const ring: [number, number, number][] = []
    for (let s = 0; s <= sides; s++) {
      const a = (s * Math.PI * 2) / sides
      const ca = Math.cos(a), sa = Math.sin(a)
      ring.push([cx + (ca * uVec.x + sa * wVec.x) * rad, cy + (ca * uVec.y + sa * wVec.y) * rad, cz + (ca * uVec.z + sa * wVec.z) * rad])
    }
    rings.push(ring)
  }

  for (let i = 0; i < n - 1; i++) {
    const v0 = vTop - (i / (n - 1)) * (vTop - vBot)
    const v1 = vTop - ((i + 1) / (n - 1)) * (vTop - vBot)
    for (let s = 0; s < sides; s++) {
      const su0 = u0 + (s / sides) * (u1 - u0)
      const su1 = u0 + ((s + 1) / sides) * (u1 - u0)
      const a = rings[i][s], b = rings[i][s + 1], c = rings[i + 1][s + 1], d = rings[i + 1][s]
      positions.push(...a, ...b, ...c, ...a, ...c, ...d)
      uvs.push(su0, v0, su1, v0, su1, v1, su0, v0, su1, v1, su0, v1)
    }
  }
  const um = (u0 + u1) * 0.5
  const tip = knots[n - 1]
  if (tip[3] > 0.02) {
    for (let s = 0; s < sides; s++) {
      positions.push(...rings[n - 1][s], ...rings[n - 1][s + 1], tip[0], tip[1], tip[2])
      uvs.push(um, vBot, um, vBot, um, vBot)
    }
  }
  const base = knots[0]
  if (base[3] > 0.02) {
    for (let s = 0; s < sides; s++) {
      positions.push(...rings[0][s + 1], ...rings[0][s], base[0], base[1], base[2])
      uvs.push(um, vTop, um, vTop, um, vTop)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  return geo
}

function addSpline(parent: THREE.Object3D, mat: THREE.Material, knots: [number, number, number, number][], tx: number, ty: number, sides = 8): THREE.Mesh {
  const m = new THREE.Mesh(createVariableSplineGeo(knots, sides, tx, ty), mat)
  parent.add(m)
  return m
}

function addFeatherBlade(parent: THREE.Object3D, mat: THREE.Material, len: number, width: number, archY: number, sweepZ: number, tx: number, ty: number): THREE.Mesh {
  const segs = 5
  const positions: number[] = []
  const uvs: number[] = []
  const u0 = tx * 0.25 + 0.005, u1 = (tx + 1) * 0.25 - 0.005
  const vBot = 1.0 - (ty + 1) * 0.25 + 0.005, vTop = 1.0 - ty * 0.25 - 0.005
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs
    const hw0 = Math.sin(Math.pow(t0, 0.7) * Math.PI * 0.88 + 0.12) * width * 0.5
    const hw1 = i === segs - 1 ? width * 0.04 : Math.sin(Math.pow(t1, 0.7) * Math.PI * 0.88 + 0.12) * width * 0.5
    const x0 = t0 * len, x1 = t1 * len
    const y0 = t0 * t0 * archY, y1 = t1 * t1 * archY
    const z0 = t0 * t0 * sweepZ, z1 = t1 * t1 * sweepZ
    const su0 = u0 + t0 * (u1 - u0), su1 = u0 + t1 * (u1 - u0)
    positions.push(x0, y0 - hw0, z0, x1, y1 - hw1, z1, x1, y1 + hw1, z1, x0, y0 - hw0, z0, x1, y1 + hw1, z1, x0, y0 + hw0, z0)
    uvs.push(su0, vBot, su1, vBot, su1, vTop, su0, vBot, su1, vTop, su0, vTop)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.computeVertexNormals()
  const m = new THREE.Mesh(geo, mat)
  parent.add(m)
  return m
}

// =========================================================================
// SCULPTED 3D SUITS (1:1 Parity with ObsidianSuitsCompanionsRenderer.java)
// =========================================================================
export function buildSuit3D(
  suitSpec: SuitCatalogItem,
  bones: SuitBoneGroups,
  updaters: Array<(t: number) => void>,
  _kit: MeshHelperKit
): void {
  const style = suitSpec.style
  const tex = getSculptedAtlasTexture(SUIT_ATLAS_MAP[style])
  const fb = suitSpec.primaryColor
  const mat = makeMat(tex, fb, {
    metal: style === 'samurai-gold' ? 0.38 : style === 'elemental-air' ? 0.25 : 0.08,
    rough: style === 'samurai-gold' ? 0.34 : style === 'cyber-exosuit' ? 0.38 : 0.56
  })
  const em = makeMat(tex, suitSpec.accentColor, { emissive: true })
  const emDouble = em.clone()
  emDouble.side = THREE.DoubleSide
  const matDouble = mat.clone()
  matDouble.side = THREE.DoubleSide

  // --- 1. HEADPIECE ---
  const h = bones.headGroup
  if (style === 'void') {
    addBox(h, mat, 0, 3.85, -1.6, 8.65, 8.5, 5.2, [3, 1], [1, 0], [3, 1])
    addPlate(h, mat, 8.8, 9.8, 0, 0.3, 9.1, 10.8, 11.4, 0, 0.7, 6.2, [1, 0], [1, 0], [1, 0])
    addPlate(h, mat, 10.4, 9.6, 0, -0.3, 6.6, 10.8, 7.6, 0, -1.1, -0.4, [3, 1], [1, 0], [1, 0])
    for (const s of [-1, 1]) {
      addPlate(h, mat, 1.5, 8.8, s * 4.5, 0.8, 7.2, 1.9, 9.4, s * 4.8, 0.4, -0.3, [1, 0], [1, 0], [2, 1])
      addSpline(h, mat, [[s * 3.1, 7.6, 0.8, 1.05], [s * 4.9, 9.4, -0.4, 0.72], [s * 5.8, 11.4, -2.0, 0.44], [s * 5.3, 13.0, -3.2, 0.14]], 1, 1, 8)
    }
    addSpline(h, mat, [[0, 8.1, -1.2, 3.3], [0, 9.0, -4.2, 2.3], [0, 8.0, -6.9, 1.15], [0, 6.4, -8.5, 0.25]], 1, 0, 8)
    addBox(h, em, 0, 3.85, 4.18, 8.1, 8.1, 0.35, [0, 0], [3, 1], [3, 1])
  } else if (style === 'elemental-fire') {
    addEll(h, mat, 0, 5.4, -0.1, 4.8, 3.8, 4.8, 1, 0, 12)
    addPlate(h, mat, 9.2, 8.8, 0, 0.1, 6.2, 8.6, 8.4, 0, -0.3, 0.0, [0, 0], [3, 0], [1, 0])
    for (const s of [-1, 1]) {
      addPlate(h, mat, 1.5, 5.4, s * 4.4, 0.6, 5.4, 1.7, 4.8, s * 3.9, 1.2, 0.2, [1, 0], [1, 0], [0, 1])
      addSpline(h, em, [[s * 3.0, 7.3, 1.0, 1.15], [s * 5.0, 9.3, 0.1, 0.80], [s * 5.8, 11.7, -1.6, 0.48], [s * 5.1, 13.4, -2.8, 0.14]], 1, 1, 8)
    }
    addBox(h, em, 0, 3.8, 4.35, 8.2, 7.0, 0.3, [0, 0], [3, 1], [3, 1])
    addSpline(h, em, [[0, 7.9, 2.2, 1.1], [0, 10.2, 0.8, 0.75], [0, 12.1, -1.4, 0.18]], 1, 1, 6)
  } else if (style === 'elemental-air') {
    addEll(h, mat, 0, 4.8, 0.0, 4.75, 4.3, 4.85, 1, 0, 12)
    addPlate(h, mat, 8.8, 8.6, 0, 0.15, 6.2, 8.2, 8.2, 0, -0.2, 0.0, [0, 0], [3, 0], [1, 0])
    addPlate(h, mat, 0.9, 5.2, 0, 0.4, 10.6, 1.2, 6.4, 0, -0.2, 7.6, [1, 1], [1, 1], [0, 1])
    for (const s of [-1, 1]) {
      const fG = new THREE.Group()
      fG.position.set(s * 4.5, 5.8, 0.4)
      fG.rotation.order = 'YXZ'
      fG.rotation.set(0.21, s * 1.88, s * 0.38)
      addFeatherBlade(fG, emDouble, 6.2, 2.5, 1.0, -0.4, 1, 1)
      addFeatherBlade(fG, emDouble, 4.6, 1.8, -0.4, -0.3, 2, 1)
      h.add(fG)
    }
    addBox(h, em, 0, 4.0, 4.45, 7.8, 2.6, 0.38, [0, 0], [1, 1], [1, 1])
  } else if (style === 'elemental-earth') {
    addPlate(h, mat, 8.2, 8.2, 0, 0, 8.8, 9.5, 9.4, 0, 0.1, 5.4, [1, 0], [1, 0], [1, 0])
    addPlate(h, mat, 9.4, 9.2, 0, 0.1, 5.6, 8.4, 8.6, 0, -0.2, -0.1, [0, 0], [3, 0], [1, 0])
    for (const [x, y, z, rad, halfH, rz] of [[0, 9.7, 0.4, 1.35, 2.8, 0], [-2.8, 9.1, -0.3, 0.95, 2.1, 0.42], [2.8, 9.1, -0.3, 0.95, 2.1, -0.42]]) {
      const c = addCrystal(h, em, x, y, z, rad, halfH, 1, 1)
      c.rotation.set(-0.18, 0, rz)
    }
  } else if (style === 'plague-doctor') {
    const leatherMat = new THREE.MeshStandardMaterial({ color: '#2b3042', roughness: 0.62, metalness: 0.12 })
    const brassMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.3, metalness: 0.65 })
    const beakMat = new THREE.MeshStandardMaterial({ color: '#ede6d3', roughness: 0.52, metalness: 0.05 })
    const greenLensMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.35, roughness: 0.18 })
    addEll(h, leatherMat, 0, 4.2, -0.15, 4.45, 4.35, 4.35, 1, 0, 12)
    addPlate(h, mat, 8.6, 8.2, 0, 0.05, 6.2, 8.8, 8.2, 0, 0.0, -0.2, [0, 0], [3, 0], [1, 0])
    addSpline(h, leatherMat, [[0, 7.85, 0, 7.6], [0, 8.45, 0, 7.4]], 1, 0, 18)
    addSpline(h, leatherMat, [[0, 8.35, 0, 4.7], [0, 11.4, -0.3, 4.1]], 1, 0, 14)
    addTorusXZ(h, brassMat, 0, 8.95, -0.05, 4.68, 0.42, 1, 1, 18)
    addSpline(h, beakMat, [[0, 3.65, 4.15, 1.55], [0, 3.25, 6.0, 1.25], [0, 2.35, 7.8, 0.9], [0, 1.2, 9.25, 0.52], [0, 0.25, 10.2, 0.22]], 1, 1, 8)
    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.28, 7, 16), brassMat)
      rim.position.set(s * 2.0, 4.75, 4.68)
      rim.rotation.y = s * 0.14
      h.add(rim)
      const lens = new THREE.Mesh(new THREE.SphereGeometry(1.18, 10, 8), greenLensMat)
      lens.scale.set(1, 1, 0.38)
      lens.position.set(s * 2.0, 4.75, 4.82)
      h.add(lens)
    }
  } else if (style === 'samurai-gold') {
    addEll(h, mat, 0, 5.8, 0, 4.95, 3.6, 4.95, 1, 0, 12)
    for (let tier = 0; tier < 3; tier++) {
      const yT = 5.4 - tier * 1.45
      const spread = 10.2 + tier * 1.35
      const d = 7.4 + tier * 0.9
      addPlate(h, mat, spread - 0.6, d - 0.4, 0, -1.6, yT, spread, d, 0, -2.0 - tier * 0.35, yT - 1.3, [1, 0], [3, 0], [2, 1])
    }
    addBox(h, mat, 0, 3.9, 4.15, 8.2, 7.2, 0.45, [0, 0], [3, 1], [1, 0])
    addPlate(h, mat, 8.8, 1.8, 0, 4.25, 3.3, 7.8, 1.6, 0, 4.55, 0.2, [0, 0], [1, 0], [0, 1])
    const ivory = makeMat(tex, '#fffaf0', { rough: 0.35 })
    const goldEm = makeMat(tex, '#facc15', { emissive: true, metal: 0.72 })
    addCrystal(h, goldEm, 0, 8.5, 4.85, 1.15, 1.45, 1, 1)
    for (const s of [-1, 1]) {
      addSpline(h, ivory, [[s * 1.9, 1.6, 4.7, 0.42], [s * 2.9, 2.3, 5.4, 0.28], [s * 3.4, 3.2, 5.6, 0.08]], 1, 1, 6)
      addSpline(h, goldEm, [[s * 0.7, 8.2, 4.75, 0.62], [s * 2.6, 9.1, 4.9, 0.56], [s * 4.5, 11.1, 4.7, 0.42], [s * 5.4, 13.5, 4.2, 0.12]], 1, 1, 8)
    }
  } else if (style === 'cyber-exosuit') {
    addPlate(h, mat, 8.0, 8.2, 0, -0.1, 9.0, 9.4, 9.2, 0, 0.1, 5.4, [1, 0], [3, 0], [1, 0])
    addPlate(h, mat, 9.4, 9.0, 0, 0.1, 5.6, 8.2, 8.4, 0, 0, 0, [0, 0], [3, 0], [0, 1])
    for (const s of [-1, 1]) {
      addPlate(h, mat, 1.3, 3.0, s * 4.8, -0.2, 6.2, 1.4, 3.4, s * 4.9, -0.2, 2.8, [0, 1], [0, 1], [3, 1])
      addSpline(h, em, [[s * 4.9, 5.8, -0.4, 0.36], [s * 5.6, 8.4, -2.1, 0.24], [s * 5.9, 10.8, -3.9, 0.09]], 1, 1, 6)
    }
    addEll(h, em, 0, 4.45, 3.55, 4.3, 1.45, 1.55, 1, 1, 12)
  } else if (style === 'reaper-cloak') {
    addBox(h, mat, 0, 3.85, -1.5, 8.65, 8.5, 5.2, [3, 1], [1, 0], [3, 1])
    addPlate(h, mat, 8.0, 10.2, 0, 0.9, 9.6, 11.0, 11.8, 0, 0.6, 6.0, [1, 0], [1, 0], [2, 1])
    addPlate(h, mat, 10.6, 9.8, 0, -0.3, 6.4, 11.2, 7.8, 0, -1.1, -0.4, [3, 1], [1, 0], [2, 1])
    for (const s of [-1, 1]) {
      addPlate(h, mat, 1.6, 9.2, s * 4.5, 0.9, 7.4, 2.0, 9.6, s * 4.9, 0.3, -0.4, [1, 0], [1, 0], [2, 1])
    }
    addSpline(h, mat, [[0, 8.8, 0.2, 3.6], [0, 10.8, -2.5, 2.4], [0, 10.4, -6.2, 1.25], [0, 8.2, -8.9, 0.22]], 1, 0, 8)
    addBox(h, em, 0, 3.85, 4.18, 8.1, 8.1, 0.35, [0, 0], [3, 1], [3, 1])
  }

  // --- 2. TORSO ---
  const b = bones.bodyGroup
  const topW = style === 'elemental-earth' ? 10.2 : style === 'elemental-fire' || style === 'cyber-exosuit' ? 9.8 : 9.4
  const botW = style === 'elemental-earth' ? 8.4 : 7.8
  addPlate(b, mat, topW, 5.6, 0, 0.1, 6.2, botW, 4.8, 0, 0, -6.1, [2, 0], [3, 0], [0, 1])
  if (style !== 'plague-doctor') {
    addPlate(b, mat, 7.6, 1.3, 0, 2.75, 5.0, 5.2, 0.7, 0, 2.35, -0.5, [2, 0], [2, 0], [0, 1])
  }
  addPlate(b, mat, 9.0, 5.4, 0, 0, -4.4, 9.2, 5.6, 0, 0, -6.1, [0, 1], [0, 1], [1, 1])

  const swayPanels: THREE.Mesh[] = []
  if (style === 'void') {
    addPlate(b, mat, 10.6, 6.8, 0, -0.2, 6.7, 11.4, 7.4, 0, -0.6, 4.2, [2, 1], [2, 1], [1, 0])
    for (const s of [-1, 1]) {
      swayPanels.push(addPlate(b, mat, 3.8, 2.6, s * 2.6, -1.6, -5.8, 5.2, 2.2, s * 3.6, -2.5, -13.6, [2, 1], [2, 1], [3, 1]))
      addPlate(b, mat, 3.0, 4.4, s * 3.6, 0.2, -5.8, 3.8, 4.8, s * 4.8, 0, -12.6, [2, 1], [2, 1], [3, 1])
    }
  } else if (style === 'plague-doctor') {
    addPlate(b, mat, 10.2, 7.0, 0, -0.7, 8.2, 8.8, 5.8, 0, -0.2, 5.3, [3, 1], [2, 1], [0, 1])
    addPlate(b, mat, 8.6, 1.4, 0, -2.1, -5.8, 11.4, 1.8, 0, -3.5, -14.8, [2, 1], [2, 1], [3, 1])
    for (const s of [-1, 1]) {
      addPlate(b, mat, 3.8, 4.8, s * 2.8, 0.2, -5.8, 4.9, 5.4, s * 4.2, 0, -14.2, [2, 1], [2, 1], [3, 1])
    }
  } else if (style === 'samurai-gold') {
    for (const s of [-1, 1]) {
      addPlate(b, mat, 4.0, 1.2, s * 2.2, 2.5, -5.8, 4.6, 1.0, s * 2.7, 3.4, -11.4, [2, 1], [2, 1], [1, 1])
      addPlate(b, mat, 1.4, 5.2, s * 4.5, 0, -5.8, 1.6, 6.2, s * 5.7, 0, -11.2, [2, 1], [2, 1], [1, 1])
    }
  } else if (style === 'reaper-cloak') {
    addPlate(b, mat, 11.2, 7.2, 0, -0.3, 6.8, 11.8, 7.8, 0, -0.6, 3.8, [2, 1], [2, 1], [1, 0])
    const robeGeo = tileUVs(new THREE.CylinderGeometry(4.6, 7.4, 9.2, 14, 2, true), 2, 1)
    const robe = new THREE.Mesh(robeGeo, matDouble)
    robe.position.set(0, -10.2, 0)
    b.add(robe)
  } else if (style === 'cyber-exosuit') {
    for (let i = 0; i < 3; i++) {
      addPlate(b, mat, 3.2, 1.6, 0, -3.2, 4.4 - i * 3.1, 2.4, 1.2, 0, -3.0, 2.2 - i * 3.1, [0, 1], [0, 1], [3, 1])
    }
  } else {
    for (const s of [-1, 1]) {
      addPlate(b, mat, 1.6, 4.8, s * 4.3, 0, -5.6, 1.8, 5.6, s * 5.4, 0, -10.0, [0, 1], [0, 1], [1, 1])
    }
  }

  let coreObj: THREE.Object3D | null = null
  let reactorRing: THREE.Mesh | null = null
  if (style === 'plague-doctor') {
    const vialMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.25, roughness: 0.2 })
    for (let i = 0; i < 2; i++) {
      const vial = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 8), vialMat)
      vial.scale.set(0.65, 1.25, 0.65)
      vial.position.set(-1.6 + i * 2.8, 2.8 - i * 2.6, 3.05)
      vial.rotation.z = -0.66
      b.add(vial)
    }
  } else {
    coreObj = addCrystal(b, em, 0, 2.4, 3.45, 1.35, 1.85, 1, 1)
    if (style === 'elemental-earth') {
      addCrystal(b, em, -1.65, 1.8, 3.2, 0.72, 1.2, 1, 1)
      addCrystal(b, em, 1.65, 1.8, 3.2, 0.72, 1.2, 1, 1)
    }
    if (style === 'cyber-exosuit' || style === 'elemental-air' || style === 'void') {
      reactorRing = new THREE.Mesh(tileUVs(new THREE.TorusGeometry(style === 'void' ? 2.15 : 1.95, 0.28, 7, 16), 1, 1), em)
      reactorRing.position.set(0, 2.4, 3.25)
      b.add(reactorRing)
    }
  }

  // --- 3. ARMS ---
  for (const [armGroup, s] of [[bones.rightArmGroup, -1], [bones.leftArmGroup, 1]] as const) {
    const pG = new THREE.Group()
    pG.position.set(s * 0.45, 0.6, 0)
    pG.rotation.z = s * (style === 'elemental-air' ? 0.35 : 0.26)
    if (style === 'samurai-gold') {
      for (let tier = 0; tier < 3; tier++) {
        addPlate(pG, mat, 5.4, 5.8, s * (0.4 + tier * 0.45), 0, 2.2 - tier * 1.9, 5.8, 6.2, s * (0.85 + tier * 0.45), 0, 0.4 - tier * 1.9, [0, 1], [0, 1], [1, 1])
      }
    } else {
      addPlate(pG, mat, 5.6, 5.8, 0, 0, 2.3, 6.8, 6.4, s * 0.6, 0, -1.5, [0, 1], [0, 1], [0, 1])
      addPlate(pG, mat, 5.0, 5.2, s * 0.7, 0, -1.4, 5.8, 5.6, s * 1.1, 0, -3.3, [0, 1], [0, 1], [1, 1])
    }
    if (style === 'elemental-fire') {
      addSpline(pG, em, [[s * 2.2, 1.8, 0, 0.9], [s * 3.8, 3.8, -0.4, 0.55], [s * 4.5, 5.8, -1.1, 0.14]], 1, 1, 6)
    } else if (style === 'elemental-earth') {
      addCrystal(pG, em, s * 2.8, 2.4, 0.3, 1.0, 2.4, 1, 1)
      addCrystal(pG, em, s * 3.5, 0.2, -0.8, 0.75, 1.8, 1, 1)
    } else if (style === 'elemental-air') {
      const wG = new THREE.Group()
      wG.position.set(s * 2.2, 1.6, 0)
      wG.rotation.set(0, s * 1.75, s * 0.38)
      addFeatherBlade(wG, emDouble, 4.6, 2.0, 0.8, -0.3, 1, 1)
      pG.add(wG)
    } else {
      addTorusXZ(pG, em, s * 0.2, -1.25, 0, 2.65, 0.16, 1, 1, 14)
    }
    armGroup.add(pG)

    addPlate(armGroup, mat, 4.45, 4.45, 0, 0, 1.8, 4.45, 4.45, 0, 0, -9.95, [3, 1], [3, 1], [3, 1])
    addPlate(armGroup, mat, 4.65, 4.65, 0, 0, -4.6, 4.95, 4.95, 0, 0, -9.85, [0, 1], [0, 1], [3, 1])
    addTorusXZ(armGroup, em, 0, -4.8, 0, 2.38, 0.18, 1, 1, 12)
    if (style === 'cyber-exosuit') {
      addPlate(armGroup, em, 0.45, 1.8, s * 2.75, -0.6, -4.6, 0.18, 0.9, s * 2.9, -4.5, -10.8, [1, 1], [1, 1], [1, 1])
    }
  }

  // --- 4. LEGS ---
  for (const [legGroup, s] of [[bones.rightLegGroup, -1], [bones.leftLegGroup, 1]] as const) {
    addPlate(legGroup, mat, 4.7, 4.7, 0, 0, -0.3, 4.5, 4.5, 0, 0, -5.2, [0, 1], [0, 1], [3, 1])
    addPlate(legGroup, mat, 4.8, 4.8, 0, 0.05, -5.5, 5.4, 5.8, 0, 0.45, -12.1, [3, 1], [0, 1], [0, 1])
    addCrystal(legGroup, em, 0, -5.8, 2.7, 1.05, 1.25, 1, 1)
    if (style === 'elemental-air') {
      addSpline(legGroup, em, [[s * 2.5, -10.2, -0.4, 0.55], [s * 3.8, -9.2, -2.5, 0.36], [s * 4.4, -8.2, -4.4, 0.12]], 1, 1, 5)
    }
  }

  updaters.push((tSec) => {
    const p = 1.0 + Math.sin(tSec * 4.2) * 0.08
    if (coreObj) coreObj.scale.set(p, p, p)
    if (reactorRing) reactorRing.rotation.z = tSec * 0.7
    if (swayPanels.length) {
      swayPanels.forEach((panel) => { panel.rotation.x = Math.sin(tSec * 2.8) * 0.035 })
    }
  })
}

// =========================================================================
// SCULPTED 3D COMPANIONS (1:1 Parity with ObsidianSuitsCompanionsRenderer.java)
// =========================================================================
export function buildCompanion3D(
  compSpec: CompanionCatalogItem,
  rootGroup: THREE.Group,
  updaters: Array<(t: number) => void>,
  _kit: MeshHelperKit
): void {
  const style = compSpec.style
  const tex = getSculptedAtlasTexture(COMP_ATLAS_MAP[style])
  const fb = compSpec.primaryColor
  const mat = makeMat(tex, fb, { metal: style === 'mini-me' ? 0.35 : 0.1, rough: 0.55 })
  const matDouble = mat.clone()
  matDouble.side = THREE.DoubleSide
  const em = makeMat(tex, compSpec.accentColor, { emissive: true })

  const cRoot = new THREE.Group()
  cRoot.position.set(-14.5, style === 'snow-owl' ? 2.5 : -11.5, -1.5)

  const addQuadLegs = (xOff: number, zBack: number, zFront: number, yTop: number, rad: number, len: number) => {
    const pos: [number, number][] = [[-xOff, zFront], [xOff, zFront], [-xOff, zBack], [xOff, zBack]]
    pos.forEach(([lx, lz], i) => {
      const lG = new THREE.Group()
      lG.position.set(lx, yTop, lz)
      addSpline(lG, mat, [[0, 0, 0, rad * 1.15], [0, -len, 0.1, rad * 0.92]], 3, 1, 6)
      cRoot.add(lG)
      const dir = i === 0 || i === 3 ? 1 : -1
      updaters.push((t) => { lG.rotation.x = Math.sin(t * 4.6) * 0.38 * dir })
    })
  }

  if (style === 'yeti') {
    addEll(cRoot, mat, 0, 0.2, 0, 4.1, 3.8, 3.0, 2, 0, 12)
    addEll(cRoot, mat, 0, 5.4, 0.3, 3.1, 2.8, 2.8, 1, 0, 12)
    addBox(cRoot, mat, 0, 5.3, 2.75, 4.4, 3.6, 0.7, [0, 0], [1, 0], [1, 0])
    for (const s of [-1, 1]) {
      addSpline(cRoot, em, [[s * 2.3, 6.8, 0.4, 0.82], [s * 3.8, 8.2, 0.2, 0.55], [s * 4.0, 9.8, 1.3, 0.18]], 1, 1, 7)
      const arm = new THREE.Group()
      arm.position.set(s * 4.6, 1.6, 0)
      addSpline(arm, mat, [[0, 0, 0, 1.25], [0, -5.6, 0.4, 1.55]], 0, 1, 7)
      const leg = new THREE.Group()
      leg.position.set(s * 1.8, -3.0, 0)
      addSpline(leg, mat, [[0, 0, 0, 1.2], [0, -3.8, 0.2, 1.35]], 3, 1, 7)
      cRoot.add(arm, leg)
      updaters.push((t) => {
        arm.rotation.x = Math.sin(t * 4.5) * 0.38 * s
        leg.rotation.x = -Math.sin(t * 4.5) * 0.32 * s
      })
    }
  } else if (style === 'black-cat') {
    addEll(cRoot, mat, 0, -1.6, 0, 2.0, 1.8, 4.1, 3, 0, 12)
    addEll(cRoot, mat, 0, 0.8, 4.5, 2.1, 1.85, 1.9, 1, 0, 12)
    addEll(cRoot, mat, 0, 0.25, 6.2, 1.0, 0.72, 0.9, 3, 1, 8)
    for (const s of [-1, 1]) {
      addSpline(cRoot, mat, [[s * 1.2, 2.1, 4.3, 0.65], [s * 1.65, 3.8, 4.2, 0.1]], 1, 0, 5)
      addEll(cRoot, em, s * 0.82, 1.15, 6.1, 0.44, 0.36, 0.22, 1, 1, 6)
    }
    addQuadLegs(1.2, -2.5, 2.6, -2.9, 0.55, 3.5)
    const tail = new THREE.Group()
    tail.position.set(0, -1.0, -3.7)
    addSpline(tail, mat, [[0, 0, 0, 0.48], [0, 1.4, -2.0, 0.42], [0, 3.8, -2.6, 0.36], [0, 5.2, -1.2, 0.26]], 2, 1, 6)
    cRoot.add(tail)
    updaters.push((t) => { tail.rotation.y = Math.sin(t * 4.8) * 0.3 })
  } else if (style === 'lava-tiger') {
    addEll(cRoot, mat, 0, -1.2, 1.4, 2.8, 2.5, 3.2, 2, 0, 12)
    addEll(cRoot, mat, 0, -1.5, -1.8, 2.4, 2.15, 3.0, 3, 0, 12)
    addEll(cRoot, mat, 0, 0.9, 5.0, 2.55, 2.15, 2.15, 1, 0, 12)
    addEll(cRoot, mat, 0, 0.2, 6.9, 1.25, 0.9, 1.0, 3, 1, 8)
    for (const s of [-1, 1]) {
      addSpline(cRoot, mat, [[s * 1.6, 2.4, 4.7, 0.62], [s * 2.1, 3.7, 4.5, 0.14]], 1, 0, 5)
      addEll(cRoot, em, s * 1.0, 1.35, 6.85, 0.50, 0.36, 0.24, 1, 1, 6)
    }
    for (const i of [-1, 0, 1]) {
      addTorusXZ(cRoot, em, 0, -0.4, i * 1.6, 2.15, 0.18, 1, 1, 12)
    }
    addQuadLegs(1.75, -3.0, 2.7, -2.9, 0.78, 3.8)
    const tail = new THREE.Group()
    tail.position.set(0, -0.8, -4.4)
    addSpline(tail, em, [[0, 0, 0, 0.62], [0, 1.0, -2.5, 0.50], [0, 3.1, -3.8, 0.32]], 1, 1, 6)
    cRoot.add(tail)
    updaters.push((t) => { tail.rotation.y = Math.sin(t * 4.8) * 0.28 })
  } else if (style === 'death-hound') {
    addEll(cRoot, mat, 0, -1.2, 0, 2.0, 1.95, 4.4, 2, 0, 12)
    addEll(cRoot, mat, 0, 1.0, 4.8, 1.95, 1.75, 2.2, 1, 0, 12)
    addSpline(cRoot, mat, [[0, 0.6, 6.2, 1.15], [0, 0.45, 8.6, 0.52]], 3, 1, 7)
    for (const s of [-1, 1]) {
      addSpline(cRoot, mat, [[s * 1.15, 2.2, 4.4, 0.62], [s * 1.45, 4.4, 3.3, 0.12]], 1, 0, 5)
      addEll(cRoot, em, s * 0.85, 1.4, 6.55, 0.46, 0.32, 0.22, 1, 1, 6)
    }
    for (const i of [-1, 0, 1]) {
      addTorusXZ(cRoot, em, 0, -1.1, i * 1.55, 1.95, 0.19, 1, 1, 12)
    }
    addSpline(cRoot, em, [[0, -0.4, -4.0, 0.58], [0, 1.2, -6.2, 0.42], [0, 2.8, -7.2, 0.12]], 1, 1, 6)
    addQuadLegs(1.3, -2.7, 2.7, -2.9, 0.58, 3.7)
  } else if (style === 'santa-sled') {
    const goldMat = makeMat(tex, '#facc15', { metal: 0.72, rough: 0.28 })
    for (const s of [-1, 1]) {
      addSpline(cRoot, goldMat, [[s * 3.5, -5.4, -5.4, 0.38], [s * 3.5, -5.4, 4.4, 0.38], [s * 3.5, -4.1, 6.4, 0.34], [s * 3.5, -2.4, 6.0, 0.24], [s * 3.5, -2.2, 4.9, 0.14]], 1, 1, 6)
      addBox(cRoot, goldMat, s * 3.2, -4.4, -2.4, 0.45, 2.0, 0.5, [1, 1], [1, 1], [1, 1])
      addBox(cRoot, goldMat, s * 3.2, -4.4, 2.4, 0.45, 2.0, 0.5, [1, 1], [1, 1], [1, 1])
    }
    addPlate(cRoot, mat, 8.6, 10.6, 0, -0.2, -1.0, 6.6, 8.2, 0, 0, -4.5, [2, 0], [2, 0], [2, 0])
    addPlate(cRoot, goldMat, 9.0, 11.0, 0, -0.2, -0.6, 8.6, 10.6, 0, -0.2, -1.2, [1, 1], [1, 1], [1, 1])
    addEll(cRoot, makeMat(tex, '#dcc3a5', { rough: 0.85 }), 0, 0.8, -2.4, 2.6, 2.3, 2.3, 2, 1, 10)
    addBox(cRoot, makeMat(tex, '#22c55e', { rough: 0.4 }), 1.5, 2.3, -2.2, 1.8, 1.6, 1.8, [1, 1], [1, 1], [1, 1])
    addEll(cRoot, mat, 0, 1.1, 2.0, 2.1, 2.1, 1.7, 2, 0, 10)
    addEll(cRoot, mat, 0, 3.8, 2.0, 1.55, 1.55, 1.55, 0, 0, 10)
    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.75 })
    addTorusXZ(cRoot, whiteMat, 0, 4.9, 2.0, 1.48, 0.34, 3, 1, 14)
    addSpline(cRoot, mat, [[0, 5.0, 2.0, 1.35], [0, 6.8, 1.4, 0.65], [0, 6.4, 0.1, 0.18]], 2, 0, 7)
    addEll(cRoot, whiteMat, 0, 6.3, -0.1, 0.45, 0.45, 0.45, 3, 1, 8)
  } else if (style === 'snow-owl') {
    addEll(cRoot, mat, 0, 0, 0, 2.45, 3.1, 2.25, 3, 0, 12)
    addEll(cRoot, mat, 0, 3.8, 0.15, 2.25, 1.95, 2.1, 1, 0, 12)
    addBox(cRoot, mat, 0, 3.85, 1.95, 3.4, 2.2, 0.55, [0, 0], [1, 0], [1, 0])
    addSpline(cRoot, makeMat(tex, '#facc15', { rough: 0.4 }), [[0, 3.6, 2.15, 0.52], [0, 3.1, 3.0, 0.12]], 1, 1, 5)
    for (const s of [-1, 1]) {
      addSpline(cRoot, mat, [[s * 1.4, 5.2, 0.2, 0.48], [s * 2.1, 6.4, -0.3, 0.1]], 3, 0, 5)
      const wG = new THREE.Group()
      wG.position.set(s * 2.2, 1.4, -0.1)
      if (s < 0) wG.rotation.y = Math.PI
      for (let fi = 0; fi < 3; fi++) {
        addFeatherBlade(wG, matDouble, 6.2 - fi * 1.0, 2.2 - fi * 0.25, 0.5, 0.3 + fi * 0.7, 2, 1)
      }
      cRoot.add(wG)
      updaters.push((t) => { wG.rotation.z = s * (0.28 + Math.sin(t * 7.2) * 0.46) })
    }
  } else if (style === 'mini-me') {
    addPlate(cRoot, mat, 4.4, 2.8, 0, 0, 2.8, 3.6, 2.4, 0, 0, -2.5, [2, 0], [3, 0], [0, 1])
    addPlate(cRoot, mat, 3.6, 0.45, 0, -1.6, 2.4, 4.8, 0.55, 0, -2.8, -4.5, [2, 1], [2, 1], [2, 1])
    addEll(cRoot, mat, 0, 5.2, 0, 2.5, 2.4, 2.5, 1, 0, 12)
    addBox(cRoot, mat, 0, 5.1, 2.25, 3.9, 3.4, 0.5, [0, 0], [1, 0], [1, 0])
    addTorusXZ(cRoot, em, 0, 7.6, 0, 2.1, 0.25, 1, 1, 14)
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5
      addCrystal(cRoot, em, Math.cos(a) * 2.1, 8.3, Math.sin(a) * 2.1, 0.45, 0.75, 1, 1)
    }
    for (const s of [-1, 1]) {
      const arm = new THREE.Group()
      arm.position.set(s * 2.9, 1.8, 0)
      addSpline(arm, mat, [[0, 0, 0, 0.72], [0, -4.0, 0, 0.68]], 0, 1, 6)
      if (s < 0) addPlate(arm, em, 0.3, 0.9, 0, 2.2, -3.8, 0.1, 0.2, 0, 5.4, -3.6, [1, 1], [1, 1], [1, 1])
      const leg = new THREE.Group()
      leg.position.set(s * 1.1, -2.5, 0)
      addSpline(leg, mat, [[0, 0, 0, 0.74], [0, -3.8, 0, 0.68]], 3, 1, 6)
      cRoot.add(arm, leg)
      updaters.push((t) => {
        arm.rotation.x = Math.sin(t * 4.5) * 0.42 * s
        leg.rotation.x = -Math.sin(t * 4.5) * 0.42 * s
      })
    }
  } else if (style === 'black-spider') {
    addEll(cRoot, mat, 0, -2.2, -2.6, 3.1, 2.5, 3.4, 3, 0, 12)
    addEll(cRoot, mat, 0, -2.5, 1.9, 2.0, 1.65, 2.0, 1, 0, 10)
    const eyes: [number, number, number][] = [[-0.9, -2.0, 3.65], [-0.38, -1.9, 3.8], [0.38, -1.9, 3.8], [0.9, -2.0, 3.65], [-0.65, -2.55, 3.72], [0.65, -2.55, 3.72]]
    for (const [ex, ey, ez] of eyes) addEll(cRoot, em, ex, ey, ez, 0.25, 0.25, 0.22, 1, 1, 6)
    for (const s of [-1, 1]) {
      addSpline(cRoot, em, [[s * 0.65, -2.9, 3.6, 0.34], [s * 0.45, -3.8, 4.3, 0.08]], 1, 1, 5)
      for (let li = 0; li < 4; li++) {
        const lz = 2.0 - li * 1.4
        const spreadZ = (li - 1.5) * -1.35
        const lG = new THREE.Group()
        addSpline(lG, mat, [
          [s * 1.5, -2.4, lz, 0.42],
          [s * 4.4, -0.5, lz + spreadZ * 0.65, 0.30],
          [s * 6.5, -5.6, lz + spreadZ * 1.3, 0.12]
        ], 3, 1, 6)
        cRoot.add(lG)
        updaters.push((t) => {
          lG.position.y = Math.sin(t * 10.0 + li * 1.5 + (s > 0 ? Math.PI : 0)) * 0.45
        })
      }
    }
  }

  updaters.push((t) => {
    const baseY = style === 'snow-owl' ? 2.5 : -11.5
    cRoot.position.y = baseY + Math.abs(Math.sin(t * 2.4)) * 0.95
  })
  rootGroup.add(cRoot)
}
