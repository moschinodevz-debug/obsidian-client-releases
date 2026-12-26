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

/**
 * Maps every face of a Three.js BoxGeometry to one crisp 32x32 quadrant
 * inside a 64x64 Blockbench pixel-art atlas: (0,0) top-left | (1,0) top-right | (0,1) bot-left | (1,1) bot-right.
 */
function createQuadrantBoxGeo(w: number, h: number, d: number, qx: 0 | 1, qy: 0 | 1): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d)
  const uv = geo.attributes.uv as THREE.BufferAttribute
  // Three.js UV origin is bottom-left; image y=0 is top-left!
  const u0 = qx * 0.5 + 0.004
  const u1 = qx * 0.5 + 0.496
  const vTop = qy === 0 ? 0.996 : 0.496
  const vBot = qy === 0 ? 0.504 : 0.004
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i)
    const v = uv.getY(i)
    uv.setXY(i, u < 0.5 ? u0 : u1, v < 0.5 ? vBot : vTop)
  }
  uv.needsUpdate = true
  return geo
}

function makeVoxelMesh(
  w: number,
  h: number,
  d: number,
  tex: THREE.Texture | null,
  qx: 0 | 1,
  qy: 0 | 1,
  fallbackColor: string,
  emissive = false
): THREE.Mesh {
  const mat = new THREE.MeshStandardMaterial({
    map: tex ?? undefined,
    color: tex ? '#ffffff' : fallbackColor,
    roughness: 0.72,
    metalness: 0.08,
    emissive: emissive ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
    emissiveMap: emissive && tex ? tex : null,
    emissiveIntensity: emissive ? 0.45 : 0
  })
  return new THREE.Mesh(createQuadrantBoxGeo(w, h, d, qx, qy), mat)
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

export function buildSuit3D(
  suitSpec: SuitCatalogItem,
  bones: SuitBoneGroups,
  updaters: Array<(t: number) => void>,
  _kit: MeshHelperKit
): void {
  const style = suitSpec.style
  const tex = getCrispPixelTexture(SUIT_ATLAS_MAP[style])
  const fb = suitSpec.primaryColor

  // 1. HEADPIECE (tight Blockbench voxel helmet/hood mapped to crisp pixel-art atlas)
  const topCap = makeVoxelMesh(9.4, 3.3, 9.4, tex, 1, 1, fb)
  topCap.position.set(0, 7.1, 0)
  const backShell = makeVoxelMesh(9.4, 6.2, 2.5, tex, 1, 1, fb)
  backShell.position.set(0, 3.2, -3.5)
  const frontMask = makeVoxelMesh(9.1, 7.7, 0.85, tex, 0, 0, fb, style === 'void' || style === 'cyber-exosuit')
  frontMask.position.set(0, 3.9, 4.45)
  bones.headGroup.add(topCap, backShell, frontMask)

  for (const s of [-1, 1]) {
    const cheek = makeVoxelMesh(0.9, 5.8, 7.6, tex, 1, 1, fb)
    cheek.position.set(s * 4.3, 3.1, 0.4)
    bones.headGroup.add(cheek)
  }

  if (style === 'void') {
    for (const s of [-1, 1]) {
      const h1 = makeVoxelMesh(1.4, 2.0, 1.6, tex, 1, 1, fb)
      h1.position.set(s * 3.4, 9.2, -0.3)
      const h2 = makeVoxelMesh(1.0, 2.2, 1.6, tex, 1, 1, fb)
      h2.position.set(s * 4.5, 11.0, -1.2)
      bones.headGroup.add(h1, h2)
    }
  } else if (style === 'elemental-fire') {
    const crest = makeVoxelMesh(2.2, 2.3, 2.9, tex, 0, 1, fb, true)
    crest.position.set(0, 9.8, 0.8)
    bones.headGroup.add(crest)
    for (const s of [-1, 1]) {
      const sp = makeVoxelMesh(1.4, 2.0, 1.8, tex, 0, 1, fb, true)
      sp.position.set(s * 3.5, 9.4, -0.3)
      bones.headGroup.add(sp)
    }
  } else if (style === 'elemental-air') {
    const crest = makeVoxelMesh(1.4, 1.7, 4.8, tex, 0, 1, fb, true)
    crest.position.set(0, 9.4, 0.5)
    bones.headGroup.add(crest)
    for (const s of [-1, 1]) {
      const fin = makeVoxelMesh(1.0, 2.0, 4.8, tex, 0, 1, fb, true)
      fin.position.set(s * 4.8, 8.0, -2.0)
      bones.headGroup.add(fin)
    }
  } else if (style === 'elemental-earth') {
    for (const [x, y, h] of [[0, 9.6, 2.2], [-2.7, 9.1, 1.6], [2.7, 9.1, 1.6]]) {
      const shard = makeVoxelMesh(1.6, h, 1.6, tex, 0, 1, fb, true)
      shard.position.set(x, y, -0.1)
      bones.headGroup.add(shard)
    }
  } else if (style === 'plague-doctor') {
    const brim = makeVoxelMesh(14.0, 1.0, 14.0, tex, 1, 1, fb)
    brim.position.set(0, 8.3, 0)
    const crown = makeVoxelMesh(8.4, 3.6, 8.4, tex, 1, 1, fb)
    crown.position.set(0, 10.6, 0)
    const band = makeVoxelMesh(8.7, 0.8, 8.7, tex, 0, 1, fb)
    band.position.set(0, 9.0, 0)
    const beak1 = makeVoxelMesh(2.9, 1.9, 2.4, tex, 1, 0, '#e2e8f0')
    beak1.position.set(0, 3.0, 5.8)
    const beak2 = makeVoxelMesh(1.8, 1.4, 2.2, tex, 1, 0, '#e2e8f0')
    beak2.position.set(0, 2.2, 7.9)
    bones.headGroup.add(brim, crown, band, beak1, beak2)
  } else if (style === 'samurai-gold') {
    const guard = makeVoxelMesh(11.6, 1.7, 8.8, tex, 1, 1, fb)
    guard.position.set(0, 5.4, -1.2)
    const center = makeVoxelMesh(2.6, 2.0, 0.9, tex, 0, 1, fb, true)
    center.position.set(0, 8.8, 5.0)
    bones.headGroup.add(guard, center)
    for (const s of [-1, 1]) {
      const c1 = makeVoxelMesh(1.3, 2.6, 0.85, tex, 0, 1, fb, true)
      c1.position.set(s * 2.2, 9.6, 5.0)
      const c2 = makeVoxelMesh(1.3, 2.6, 0.85, tex, 0, 1, fb, true)
      c2.position.set(s * 4.0, 11.4, 5.0)
      bones.headGroup.add(c1, c2)
    }
  } else if (style === 'cyber-exosuit') {
    const visor = makeVoxelMesh(10.0, 2.6, 1.0, tex, 0, 1, fb, true)
    visor.position.set(0, 4.4, 4.7)
    bones.headGroup.add(visor)
  } else if (style === 'reaper-cloak') {
    const hood1 = makeVoxelMesh(7.6, 2.2, 4.5, tex, 1, 1, fb)
    hood1.position.set(0, 9.2, -3.2)
    const hood2 = makeVoxelMesh(4.8, 2.6, 3.2, tex, 1, 1, fb)
    hood2.position.set(0, 10.6, -5.0)
    bones.headGroup.add(hood1, hood2)
  }

  // 2. TORSO
  const torsoShell = makeVoxelMesh(9.2, 12.6, 5.3, tex, 1, 0, fb)
  const chestPlate = makeVoxelMesh(7.8, 5.4, 1.0, tex, 1, 0, fb)
  chestPlate.position.set(0, 2.2, 2.95)
  const core = makeVoxelMesh(2.6, 2.6, 0.45, tex, 0, 1, fb, true)
  core.position.set(0, 2.4, 3.55)
  const belt = makeVoxelMesh(9.5, 1.3, 5.8, tex, 0, 1, fb, true)
  belt.position.set(0, -3.4, 0)
  bones.bodyGroup.add(torsoShell, chestPlate, core, belt)

  if (style === 'samurai-gold') {
    for (const s of [-1, 1]) {
      const tasset = makeVoxelMesh(4.2, 4.5, 6.7, tex, 1, 0, fb)
      tasset.position.set(s * 3.0, -6.2, 0)
      bones.bodyGroup.add(tasset)
    }
  } else if (style === 'plague-doctor' || style === 'reaper-cloak' || style === 'void') {
    const coat = makeVoxelMesh(9.6, 6.5, 5.8, tex, 1, 1, fb)
    coat.position.set(0, -7.6, -0.1)
    bones.bodyGroup.add(coat)
  }

  // 3. ARMS (chunky Blockbench pauldrons + gauntlets)
  for (const [armGroup, s] of [[bones.rightArmGroup, -1], [bones.leftArmGroup, 1]] as const) {
    const pauldron = makeVoxelMesh(7.2, 5.0, 6.2, tex, 1, 0, fb)
    pauldron.position.set(s * 0.2, 0.1, 0)
    const trim = makeVoxelMesh(1.9, 3.5, 4.5, tex, 0, 1, fb, true)
    trim.position.set(s * 3.3, 1.3, 0)
    const cuff = makeVoxelMesh(5.3, 5.1, 5.3, tex, 1, 1, fb)
    cuff.position.set(0, -7.3, 0)
    const band = makeVoxelMesh(5.6, 1.0, 5.6, tex, 0, 1, fb, true)
    band.position.set(0, -5.2, 0)
    armGroup.add(pauldron, trim, cuff, band)
  }

  // 4. LEGS (thigh plates + knee pads + boots)
  for (const legGroup of [bones.rightLegGroup, bones.leftLegGroup]) {
    const thigh = makeVoxelMesh(5.0, 5.0, 5.0, tex, 1, 0, fb)
    thigh.position.set(0, -2.8, 0)
    const greave = makeVoxelMesh(5.3, 5.6, 5.3, tex, 1, 1, fb)
    greave.position.set(0, -9.5, 0)
    const knee = makeVoxelMesh(2.4, 2.2, 0.65, tex, 0, 1, fb, true)
    knee.position.set(0, -5.9, 2.75)
    legGroup.add(thigh, greave, knee)
  }

  updaters.push((tSec) => {
    const p = 0.94 + Math.sin(tSec * 4.0) * 0.06
    core.scale.set(p, p, 1)
  })
}

export function buildCompanion3D(
  compSpec: CompanionCatalogItem,
  rootGroup: THREE.Group,
  updaters: Array<(t: number) => void>,
  _kit: MeshHelperKit
): void {
  const style = compSpec.style
  const tex = getCrispPixelTexture(COMP_ATLAS_MAP[style])
  const fb = compSpec.primaryColor

  const cRoot = new THREE.Group()
  cRoot.position.set(-14.5, style === 'snow-owl' ? 2.5 : -11.5, -1.5)

  if (style === 'yeti') {
    const torso = makeVoxelMesh(7.0, 6.7, 4.8, tex, 1, 0, fb)
    const head = makeVoxelMesh(5.4, 4.8, 4.8, tex, 0, 0, fb)
    head.position.set(0, 5.7, 0)
    cRoot.add(torso, head)
    for (const s of [-1, 1]) {
      const h1 = makeVoxelMesh(1.0, 1.6, 1.3, tex, 0, 1, fb)
      h1.position.set(s * 2.8, 7.2, 0)
      const h2 = makeVoxelMesh(0.85, 2.2, 1.6, tex, 0, 1, fb)
      h2.position.set(s * 3.8, 8.7, 0.5)
      const arm = makeVoxelMesh(2.4, 7.3, 2.7, tex, 1, 1, fb)
      arm.position.set(s * 4.6, -0.5, 0)
      const leg = makeVoxelMesh(2.2, 3.8, 2.6, tex, 1, 1, fb)
      leg.position.set(s * 1.6, -5.2, 0)
      cRoot.add(h1, h2, arm, leg)
      updaters.push((t) => {
        arm.rotation.x = Math.sin(t * 4.5) * 0.38 * s
        leg.rotation.x = -Math.sin(t * 4.5) * 0.32 * s
      })
    }
  } else if (style === 'lava-tiger' || style === 'black-cat' || style === 'death-hound') {
    const body = makeVoxelMesh(4.5, 3.5, 8.3, tex, 1, 0, fb)
    body.position.set(0, -1.6, 0)
    const head = makeVoxelMesh(4.2, 3.8, 3.5, tex, 0, 0, fb)
    head.position.set(0, 0.4, 5.2)
    const snout = makeVoxelMesh(2.1, 1.8, 1.4, tex, 1, 1, fb)
    snout.position.set(0, -0.3, 7.6)
    cRoot.add(body, head, snout)
    for (const s of [-1, 1]) {
      const ear = makeVoxelMesh(0.9, 1.4, 0.9, tex, 1, 1, fb)
      ear.position.set(s * 1.5, 3.0, 5.0)
      cRoot.add(ear)
    }
    const legPos: [number, number][] = [[-1.35, -2.6], [1.35, -2.6], [-1.35, 2.8], [1.35, 2.8]]
    legPos.forEach(([lx, lz], i) => {
      const leg = makeVoxelMesh(1.3, 3.5, 1.3, tex, 1, 1, fb)
      leg.position.set(lx, -5.0, lz)
      cRoot.add(leg)
      const dir = i === 0 || i === 3 ? 1 : -1
      updaters.push((t) => { leg.rotation.x = Math.sin(t * 5.0) * 0.38 * dir })
    })
    const tail = new THREE.Group()
    tail.position.set(0, -0.5, -4.1)
    const t1 = makeVoxelMesh(0.9, 1.3, 2.9, tex, 0, 1, fb)
    t1.position.set(0, 0.4, -1.4)
    const t2 = makeVoxelMesh(0.8, 2.9, 0.95, tex, 0, 1, fb)
    t2.position.set(0, 2.2, -2.7)
    tail.add(t1, t2)
    cRoot.add(tail)
    updaters.push((t) => { tail.rotation.y = Math.sin(t * 5.0) * 0.28 })
  } else if (style === 'santa-sled') {
    const hull = makeVoxelMesh(7.7, 3.5, 9.6, tex, 1, 0, fb)
    hull.position.set(0, -3.2, 0)
    const rim = makeVoxelMesh(8.0, 0.65, 9.9, tex, 0, 1, fb)
    rim.position.set(0, -1.3, 0)
    const sack = makeVoxelMesh(4.8, 3.2, 3.5, tex, 1, 1, fb)
    sack.position.set(0, 0.2, -2.7)
    const rider = makeVoxelMesh(3.5, 3.8, 2.9, tex, 1, 0, fb)
    rider.position.set(0, 0.4, 1.8)
    const rHead = makeVoxelMesh(3.0, 2.9, 2.9, tex, 0, 0, fb)
    rHead.position.set(0, 3.8, 1.8)
    cRoot.add(hull, rim, sack, rider, rHead)
    for (const s of [-1, 1]) {
      const runner = makeVoxelMesh(0.8, 0.95, 10.9, tex, 0, 1, fb)
      runner.position.set(s * 3.5, -5.4, 0)
      const curl = makeVoxelMesh(0.8, 2.1, 1.6, tex, 0, 1, fb)
      curl.position.set(s * 3.5, -4.4, 6.0)
      cRoot.add(runner, curl)
    }
  } else if (style === 'snow-owl') {
    const body = makeVoxelMesh(4.8, 5.8, 4.2, tex, 1, 0, fb)
    const head = makeVoxelMesh(4.2, 3.5, 3.8, tex, 0, 0, fb)
    head.position.set(0, 4.6, 0)
    const beak = makeVoxelMesh(0.95, 0.95, 0.85, tex, 0, 1, fb)
    beak.position.set(0, 4.0, 2.2)
    cRoot.add(body, head, beak)
    for (const s of [-1, 1]) {
      const tuft = makeVoxelMesh(0.8, 1.1, 1.3, tex, 1, 1, fb)
      tuft.position.set(s * 1.6, 6.9, 0)
      const wing = makeVoxelMesh(5.4, 1.6, 3.4, tex, 1, 0, fb)
      wing.position.set(s * 5.0, 1.4, -0.2)
      cRoot.add(tuft, wing)
      updaters.push((t) => { wing.rotation.z = s * (0.22 + Math.sin(t * 7.2) * 0.42) })
    }
  } else if (style === 'mini-me') {
    const torso = makeVoxelMesh(4.2, 5.4, 2.6, tex, 1, 0, fb)
    const head = makeVoxelMesh(4.6, 4.6, 4.6, tex, 0, 0, fb)
    head.position.set(0, 5.0, 0)
    const crown = makeVoxelMesh(5.0, 1.0, 5.0, tex, 0, 1, fb, true)
    crown.position.set(0, 7.8, 0)
    cRoot.add(torso, head, crown)
    for (const s of [-1, 1]) {
      const arm = makeVoxelMesh(1.6, 4.8, 1.6, tex, 1, 1, fb)
      arm.position.set(s * 2.9, 0.2, 0)
      const leg = makeVoxelMesh(1.6, 4.2, 1.6, tex, 1, 1, fb)
      leg.position.set(s * 1.0, -4.8, 0)
      cRoot.add(arm, leg)
      updaters.push((t) => {
        arm.rotation.x = Math.sin(t * 4.5) * 0.42 * s
        leg.rotation.x = -Math.sin(t * 4.5) * 0.42 * s
      })
    }
  } else if (style === 'black-spider') {
    const abd = makeVoxelMesh(5.8, 4.2, 5.4, tex, 1, 0, fb)
    abd.position.set(0, -2.5, -2.8)
    const head = makeVoxelMesh(3.8, 3.0, 3.8, tex, 0, 0, fb)
    head.position.set(0, -2.6, 1.8)
    cRoot.add(abd, head)
    for (const s of [-1, 1]) {
      for (let li = 0; li < 4; li++) {
        const lz = -1.6 + li * 1.6
        const fem = makeVoxelMesh(3.0, 0.95, 0.85, tex, 1, 1, fb)
        fem.position.set(s * 3.1, -2.2, lz)
        const tib = makeVoxelMesh(1.3, 3.8, 0.85, tex, 1, 1, fb)
        tib.position.set(s * 4.8, -4.1, lz)
        cRoot.add(fem, tib)
        updaters.push((t) => {
          const lift = Math.sin(t * 10.0 + li * 1.4 + (s > 0 ? Math.PI : 0)) * 0.55
          fem.position.y = -2.2 + lift
          tib.position.y = -4.1 + lift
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
