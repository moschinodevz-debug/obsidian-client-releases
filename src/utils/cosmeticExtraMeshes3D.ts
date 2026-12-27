import * as THREE from 'three'
import type {
  AuraCatalogItem,
  BackGearCatalogItem,
  BandanaCatalogItem,
  HaloCatalogItem,
  PetCatalogItem,
  WingCatalogItem
} from '@/store/useAuthStore'

import { getCrispPixelTexture } from '@/utils/cosmeticSuitsCompanions3D'

export interface MeshHelperKit {
  createSplineBoneGeometry: (
    points: [number, number, number][],
    radiusStart: number,
    radiusEnd: number,
    tubularSegments?: number,
    radialSegments?: number
  ) => THREE.BufferGeometry
  createWingMembranePanelGeometry: (
    r0: THREE.Vector3,
    t0: THREE.Vector3,
    r1: THREE.Vector3,
    t1: THREE.Vector3,
    billowZ: number,
    uSegs?: number,
    vSegs?: number
  ) => THREE.BufferGeometry
  createSculptedFeatherGeometry: (
    length: number,
    width: number,
    archY: number,
    camberZ: number
  ) => THREE.BufferGeometry
  createStarShape: (outerR: number, innerR: number, points?: number) => THREE.Shape
  getFeatherTexture: () => THREE.CanvasTexture
  getDragonMembraneTexture: () => THREE.CanvasTexture
  getCyberBladeTexture: () => THREE.CanvasTexture
  getGoldFiligreeTexture: () => THREE.CanvasTexture
  getObsidianHornTexture: () => THREE.CanvasTexture
  getFabricWeaveTexture: () => THREE.CanvasTexture
  getTechHullTexture: () => THREE.CanvasTexture
  getAmethystBladeTexture: () => THREE.CanvasTexture
}

export function buildExtraWings3D(
  wingSpec: WingCatalogItem,
  s: number,
  innerPivot: THREE.Group,
  outerPivot: THREE.Group,
  kit: MeshHelperKit,
  updaters: Array<(t: number) => void>
): boolean {
  const style = wingSpec.style
  const PIXEL_WING_MAP: Record<string, { file: string; emissive: boolean }> = {
    'dragon-emerald': { file: 'wing_dragon_emerald.png', emissive: false },
    'demon-crimson': { file: 'wing_demon_crimson.png', emissive: false },
    'earth-elemental': { file: 'wing_earth_elemental.png', emissive: false },
    'crystal-amethyst': { file: 'wing_crystal_amethyst.png', emissive: true },
    'cyber-blade-orange': { file: 'wing_cyber_orange.png', emissive: true },
    'ice-frost': { file: 'wing_ice_frost.png', emissive: true },
    'eye-seraph': { file: 'wing_eye_seraph.png', emissive: false },
    'galaxy-black': { file: 'wing_galaxy_black.png', emissive: true }
  }
  const pixelWing = PIXEL_WING_MAP[style]
  if (pixelWing) {
    const tex = getCrispPixelTexture(pixelWing.file)
    const mat = new THREE.MeshStandardMaterial({
      map: tex ?? undefined,
      color: '#ffffff',
      emissive: pixelWing.emissive ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
      emissiveMap: pixelWing.emissive && tex ? tex : null,
      emissiveIntensity: pixelWing.emissive ? 0.65 : 0,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide
    })
    const makePanel = (w: number, h: number, u0: number, u1: number) => {
      const geo = new THREE.PlaneGeometry(w, h)
      const uv = geo.attributes.uv as THREE.BufferAttribute
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i)
        const v = uv.getY(i)
        const mappedU = s > 0 ? (u < 0.5 ? u0 : u1) : (u < 0.5 ? u1 : u0)
        uv.setXY(i, mappedU, v)
      }
      uv.needsUpdate = true
      return new THREE.Mesh(geo, mat)
    }
    const inner = makePanel(8.8, 15.0, 0.0, 0.46)
    inner.position.set(s * 4.4, 0.4, -0.3)
    innerPivot.add(inner)
    outerPivot.position.set(s * 8.8, 0.4, -0.3)
    const outer = makePanel(10.6, 15.0, 0.46, 1.0)
    outer.position.set(s * 5.3, 0.2, 0.0)
    outerPivot.add(outer)
    return true
  }
  if (
    style === 'celestial-seraph' ||
    style === 'cyber-valkyrie' ||
    style === 'butterfly-prism'
  ) {
    const primary = style === 'celestial-seraph' ? '#e0f2fe' : style === 'cyber-valkyrie' ? '#0ea5e9' : '#f472b6'
    const glow = style === 'celestial-seraph' ? '#fde047' : style === 'cyber-valkyrie' ? '#c084fc' : '#38bdf8'
    const featherMat = new THREE.MeshStandardMaterial({
      color: primary,
      emissive: glow,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: style === 'butterfly-prism' ? 0.78 : 0.96,
      side: THREE.DoubleSide
    })
    if (style === 'butterfly-prism') {
      const upper = new THREE.Mesh(new THREE.CircleGeometry(6.2, 8), featherMat)
      upper.position.set(s * 6.5, 4.2, 0.2)
      upper.scale.set(1.2, 0.9, 1)
      outerPivot.add(upper)
      const lower = new THREE.Mesh(new THREE.CircleGeometry(4.2, 8), new THREE.MeshStandardMaterial({ color: glow, emissive: primary, emissiveIntensity: 0.4, transparent: true, opacity: 0.74, side: THREE.DoubleSide }))
      lower.position.set(s * 4.5, -2.2, 0.1)
      outerPivot.add(lower)
    } else {
      const featherTex = style === 'cyber-valkyrie' ? kit.getCyberBladeTexture() : kit.getFeatherTexture()
      const fMat = new THREE.MeshStandardMaterial({
        map: featherTex,
        color: primary,
        emissive: glow,
        emissiveIntensity: 0.42,
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide
      })
      const archPts: [number, number, number][] = [
        [0, 1.5, 0],
        [s * 4.2, 6.2, -0.6],
        [s * 9.5, 7.6, -1.6],
        [s * 14.2, 5.2, -2.5]
      ]
      innerPivot.add(new THREE.Mesh(kit.createSplineBoneGeometry(archPts, 0.62, 0.18, 12, 6), featherMat))
      for (let i = 0; i < 6; i++) {
        const len = 13.5 - i * 1.4
        const fMesh = new THREE.Mesh(kit.createSculptedFeatherGeometry(len, 2.35 - i * 0.15, 0.9, 0.25), fMat)
        if (s < 0) fMesh.rotation.y = Math.PI
        fMesh.position.set(s * (1.8 + i * 1.15), 5.2 - i * 1.45, -0.5 - i * 0.15)
        fMesh.rotation.z = s * (0.28 - i * 0.18)
        innerPivot.add(fMesh)
      }
      updaters.push((t) => {
        outerPivot.rotation.y = s * Math.sin(t * 2.6) * 0.16
      })
    }
    return true
  }
  if (
    style !== 'valkyrie' &&
    style !== 'archangel' &&
    style !== 'frost' &&
    style !== 'mecha' &&
    style !== 'vampire' &&
    style !== 'galaxy' &&
    style !== 'fairy' &&
    style !== 'thunder' &&
    style !== 'reaper' &&
    style !== 'cherub'
  ) {
    return false
  }

  if (style === 'mecha') {
    const hullMat = new THREE.MeshStandardMaterial({
      map: kit.getTechHullTexture(),
      color: '#475569',
      metalness: 0.85,
      roughness: 0.2
    })
    const accentMat = new THREE.MeshStandardMaterial({
      color: wingSpec.glowColor,
      emissive: wingSpec.glowColor,
      emissiveIntensity: 0.95
    })
    const arm = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 0.9), hullMat)
    arm.position.set(s * 3.6, 1.8, -0.2)
    arm.rotation.z = s * 0.25
    innerPivot.add(arm)

    outerPivot.position.set(s * 6.8, 3.2, -0.3)
    const fins: THREE.Mesh[] = []
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(8.2 - i * 1.4, 1.25, 0.55), hullMat)
      fin.position.set(s * (4.2 - i * 0.6), 1.6 - i * 2.2, -0.2)
      fin.rotation.z = s * (0.35 - i * 0.36)
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 1.2, 8), accentMat)
      nozzle.rotation.z = Math.PI / 2
      nozzle.position.set(-s * (3.8 - i * 0.7), 0, 0)
      fin.add(nozzle)
      outerPivot.add(fin)
      fins.push(fin)
    }
    updaters.push((t) => {
      fins.forEach((f, idx) => {
        f.rotation.y = s * Math.sin(t * 4.5 + idx) * 0.08
      })
    })
    return true
  }

  if (style === 'fairy') {
    const petalMat = new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 0.58,
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide
    })
    const veinMat = new THREE.MeshStandardMaterial({
      color: '#a7f3d0',
      emissive: '#6ee7b7',
      emissiveIntensity: 0.9
    })
    const upperShape = new THREE.Shape()
    upperShape.moveTo(0, 0)
    upperShape.bezierCurveTo(s * 5, 6.5, s * 13, 7.5, s * 12, 1.0)
    upperShape.bezierCurveTo(s * 10, -2.5, s * 3, -2.0, 0, -0.5)
    const upper = new THREE.Mesh(new THREE.ShapeGeometry(upperShape, 10), petalMat)
    innerPivot.add(upper)

    const lowerShape = new THREE.Shape()
    lowerShape.moveTo(0, -1)
    lowerShape.bezierCurveTo(s * 6, -1.5, s * 9, -6.5, s * 6, -8.8)
    lowerShape.bezierCurveTo(s * 3, -9.2, s * 1, -5.0, 0, -1)
    const lower = new THREE.Mesh(new THREE.ShapeGeometry(lowerShape, 8), petalMat)
    innerPivot.add(lower)

    for (let i = 0; i < 3; i++) {
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), veinMat)
      orb.position.set(s * (4 + i * 2.8), 2.5 - i * 1.4, -0.2)
      innerPivot.add(orb)
    }
    return true
  }

  if (style === 'thunder') {
    const boltMat = new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#22d3ee',
      emissiveIntensity: 0.98
    })
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#bae6fd',
      emissiveIntensity: 1.0
    })
    for (let i = 0; i < 4; i++) {
      const y = 3.2 - i * 2.5
      const pts: [number, number, number][] = [
        [0, y, 0],
        [s * (4.0 - i * 0.4), y + 1.6, -0.5],
        [s * (6.2 - i * 0.5), y - 0.8, 0.3],
        [s * (10.5 - i * 1.1), y + 1.2 - i * 0.6, -0.4]
      ]
      innerPivot.add(new THREE.Mesh(kit.createSplineBoneGeometry(pts, 0.42, 0.08, 12, 5), boltMat))
    }
    const dynamo = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.25, 8, 20), coreMat)
    dynamo.position.set(s * 1.5, 0.4, -0.2)
    innerPivot.add(dynamo)
    return true
  }

  if (style === 'frost' || style === 'vampire' || style === 'reaper') {
    const isFrost = style === 'frost'
    const isReaper = style === 'reaper'
    const boneMat = new THREE.MeshStandardMaterial({
      map: kit.getObsidianHornTexture(),
      color: isFrost ? '#0369a1' : isReaper ? '#18181b' : '#450a0a',
      emissive: wingSpec.glowColor,
      emissiveIntensity: 0.25,
      roughness: 0.3
    })
    const webMat = new THREE.MeshStandardMaterial({
      map: kit.getDragonMembraneTexture(),
      color: isFrost ? '#38bdf8' : isReaper ? '#3f3f46' : '#991b1b',
      emissive: wingSpec.glowColor,
      emissiveIntensity: isFrost ? 0.45 : 0.22,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    })
    const elbow = new THREE.Vector3(s * 6.8, 4.2, -0.4)
    innerPivot.add(
      new THREE.Mesh(
        kit.createSplineBoneGeometry([[0, 0, 0], [s * 3.4, 2.3, -0.2], [elbow.x, elbow.y, elbow.z]], 0.5, 0.36),
        boneMat
      )
    )
    outerPivot.position.copy(elbow)
    const wrist = new THREE.Vector3(s * 3.4, 1.4, -0.2)
    const fingers: THREE.Vector3[] = [
      new THREE.Vector3(s * 12.2, 3.8, -0.4),
      new THREE.Vector3(s * 10.6, -1.2, -0.5),
      new THREE.Vector3(s * 7.2, -5.6, -0.3)
    ]
    fingers.forEach((tip, idx) => {
      outerPivot.add(
        new THREE.Mesh(
          kit.createSplineBoneGeometry(
            [[wrist.x, wrist.y, wrist.z], [(wrist.x + tip.x) * 0.5, (wrist.y + tip.y) * 0.5 + 0.6, -0.3], [tip.x, tip.y, tip.z]],
            0.3,
            0.05
          ),
          boneMat
        )
      )
      const prevEdge = idx === 2 ? new THREE.Vector3(-s * 0.6, -7.8, -0.1) : fingers[idx + 1]
      const prevRoot = idx === 2 ? new THREE.Vector3(0, 0, 0) : wrist
      outerPivot.add(new THREE.Mesh(kit.createWingMembranePanelGeometry(prevRoot, prevEdge, wrist, tip, 0.75), webMat))
    })
    return true
  }

  // Feathered arch wings: valkyrie, archangel, galaxy, cherub
  const isCherub = style === 'cherub'
  const scale = isCherub ? 0.68 : 1.06
  const featherMat = new THREE.MeshStandardMaterial({
    map: kit.getFeatherTexture(),
    color: wingSpec.color,
    emissive: wingSpec.glowColor,
    emissiveIntensity: style === 'galaxy' || style === 'archangel' ? 0.48 : 0.25,
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide
  })
  const trimMat = new THREE.MeshStandardMaterial({
    map: kit.getGoldFiligreeTexture(),
    color: wingSpec.glowColor,
    emissive: wingSpec.glowColor,
    emissiveIntensity: 0.6,
    metalness: 0.65
  })
  innerPivot.add(
    new THREE.Mesh(
      kit.createSplineBoneGeometry([[0, 0, 0], [s * 3.5 * scale, 2.5 * scale, -0.2], [s * 7.0 * scale, 3.6 * scale, -0.3]], 0.5 * scale, 0.32 * scale),
      trimMat
    )
  )
  for (let i = 0; i < 6; i++) {
    const frac = i / 5
    const f = new THREE.Mesh(kit.createSculptedFeatherGeometry(7.2 * scale, 1.8 * scale, s * 0.65, 0.3), featherMat)
    f.position.set(s * (0.9 + frac * 5.4) * scale, (0.4 + frac * 2.7) * scale, -0.2)
    f.rotation.z = s * (Math.PI - (0.52 + frac * 0.44))
    innerPivot.add(f)
  }
  outerPivot.position.set(s * 7.0 * scale, 3.6 * scale, -0.3)
  for (let i = 0; i < 7; i++) {
    const frac = i / 6
    const p = new THREE.Mesh(
      kit.createSculptedFeatherGeometry((7.8 + Math.sin(frac * Math.PI) * 3.4) * scale, 1.65 * scale, s * 0.85, 0.3),
      i >= 5 ? trimMat : featherMat
    )
    p.position.set(s * (frac * 5.6) * scale, frac * 0.5 * scale, -0.1)
    p.rotation.z = s * (Math.PI - (0.88 + frac * 0.72))
    outerPivot.add(p)
  }
  return true
}

export function buildExtraBackGear3D(
  backSpec: BackGearCatalogItem,
  backRoot: THREE.Group,
  kit: MeshHelperKit,
  updaters: Array<(t: number) => void>
): boolean {
  const style = backSpec.style
  if (
    style === 'katanas' ||
    style === 'scythe' ||
    style === 'jetpack' ||
    style === 'greatsword'
  ) {
    return false
  }

  if (style === 'dual-scythes') {
    const shaftMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.35 })
    const bladeMat = new THREE.MeshStandardMaterial({ color: '#e879f9', emissive: '#9333ea', emissiveIntensity: 0.85 })
    for (const s of [-1, 1]) {
      const holder = new THREE.Group()
      holder.rotation.z = s * 0.48
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 16, 6), shaftMat)
      holder.add(shaft)
      const blade = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.38, 6, 12, Math.PI * 0.75), bladeMat)
      blade.position.set(s * 3.8, 5.2, 0)
      blade.rotation.z = s > 0 ? Math.PI * 0.2 : Math.PI * 0.9
      holder.add(blade)
      backRoot.add(holder)
    }
    return true
  }
  if (style === 'arcane-grimoire') {
    const book = new THREE.Group()
    book.position.set(0, 1.0, -3.6)
    book.rotation.x = 0.32
    const cover = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, 1.0), new THREE.MeshStandardMaterial({ color: '#4c1d95', emissive: '#6d28d9', emissiveIntensity: 0.4 }))
    const pages = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.6, 0.5), new THREE.MeshStandardMaterial({ color: '#f8fafc' }))
    const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.22, 6, 20), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.9 }))
    book.add(cover, pages, ring)
    backRoot.add(book)
    updaters.push((t) => {
      book.position.y = 1.0 + Math.sin(t * 2.6) * 0.8
      ring.rotation.z = t * 1.4
    })
    return true
  }
  if (style === 'katana-sheathed') {
    const grp = new THREE.Group()
    grp.rotation.z = -0.56
    const sheath = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 15.0, 8), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.35 }))
    sheath.position.set(0, -1.2, -0.5)
    const tsuba = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.2), new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.8 }))
    tsuba.position.set(0, 6.2, -0.5)
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 4.2, 6), new THREE.MeshStandardMaterial({ color: '#0f172a' }))
    grip.position.set(0, 8.4, -0.5)
    grp.add(sheath, tsuba, grip)
    backRoot.add(grp)
    return true
  }
  if (style === 'astronaut-pack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(7.2, 8.2, 3.6), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.4 }))
    pack.position.set(0, 0.2, -2.0)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.32, 8, 18), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.9 }))
    ring.position.set(0, 0.2, -3.9)
    backRoot.add(pack, ring)
    return true
  }
  if (style === 'devil-tail') {
    const tailMat = new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.35 })
    const tipMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.75 })
    const tGrp = new THREE.Group()
    tGrp.position.set(0, -5.2, -0.8)
    const curve = new THREE.Mesh(kit.createSplineBoneGeometry([[0, 0, 0], [1.2, -1.8, -4.5], [2.4, -0.6, -8.5], [1.6, 2.2, -10.5]], 0.55, 0.2), tailMat)
    const spear = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), tipMat)
    spear.scale.set(0.8, 1.5, 0.5)
    spear.position.set(1.6, 3.1, -10.8)
    tGrp.add(curve, spear)
    backRoot.add(tGrp)
    updaters.push((t) => { tGrp.rotation.y = Math.sin(t * 4.4) * 0.28 })
    return true
  }
  if (style === 'heart-balloon') {
    const strMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9' })
    const hMat = new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#f43f5e', emissiveIntensity: 0.75, roughness: 0.2 })
    const cord = new THREE.Mesh(kit.createSplineBoneGeometry([[1.6, 1.2, -0.6], [3.2, 11.2, -2.5]], 0.12, 0.12, 6, 4), strMat)
    const heart = new THREE.Group()
    heart.position.set(3.2, 12.8, -2.5)
    const lL = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 10), hMat)
    lL.position.x = -1.2
    const lR = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 10), hMat)
    lR.position.x = 1.2
    const tip = new THREE.Mesh(new THREE.ConeGeometry(2.6, 3.4, 4), hMat)
    tip.rotation.x = Math.PI
    tip.position.y = -2.0
    heart.add(lL, lR, tip)
    backRoot.add(cord, heart)
    updaters.push((t) => { heart.position.y = 12.8 + Math.sin(t * 2.8) * 0.85 })
    return true
  }

  const goldMat = new THREE.MeshStandardMaterial({ map: kit.getGoldFiligreeTexture(), color: '#facc15', metalness: 0.8, roughness: 0.2 })
  const darkMat = new THREE.MeshStandardMaterial({ map: kit.getObsidianHornTexture(), color: '#1e1b4b', roughness: 0.38, metalness: 0.45 })
  const cyanGlow = new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.92 })

  if (style === 'excalibur') {
    const g = new THREE.Group()
    g.rotation.z = -0.45
    const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 1.35, 15.5, 4), cyanGlow)
    blade.scale.set(1.0, 1.0, 0.25)
    blade.position.set(0, -1.5, -0.4)
    blade.rotation.z = Math.PI
    const guard = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.35, 8, 12, Math.PI), goldMat)
    guard.position.set(0, 5.2, -0.4)
    guard.rotation.z = Math.PI
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 4.2, 8), goldMat)
    grip.position.set(0, 7.6, -0.4)
    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), cyanGlow)
    pommel.position.set(0, 10.0, -0.4)
    g.add(blade, guard, grip, pommel)
    backRoot.add(g)
  } else if (style === 'daggers') {
    const venomMat = new THREE.MeshStandardMaterial({ map: kit.getAmethystBladeTexture(), color: '#f0abfc', emissive: '#c026d3', emissiveIntensity: 0.72 })
    for (const s of [-1, 1]) {
      const d = new THREE.Group()
      d.position.set(s * 1.4, -0.8, -0.4)
      d.rotation.z = s * 0.68
      const bGeo = kit.createSplineBoneGeometry([[0, -5.2, 0], [s * 0.45, -1.2, 0], [0, 3.2, 0]], 0.14, 0.52, 10, 6)
      d.add(new THREE.Mesh(bGeo, venomMat))
      const guard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.55), darkMat)
      guard.position.set(0, 3.4, 0)
      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 2.8, 8), goldMat)
      hilt.position.set(0, 4.9, 0)
      d.add(guard, hilt)
      backRoot.add(d)
    }
  } else if (style === 'hammer') {
    const hGroup = new THREE.Group()
    hGroup.rotation.z = -0.35
    const steelMat = new THREE.MeshStandardMaterial({ map: kit.getTechHullTexture(), color: '#64748b', metalness: 0.85, roughness: 0.2 })
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 13.5, 8), darkMat)
    handle.position.set(0, -1.2, -0.5)
    const head = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.2, 4.2), steelMat)
    head.position.set(0, 5.2, -0.5)
    const runeCore = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.22, 8, 24), cyanGlow)
    runeCore.position.set(0, 5.2, -2.65)
    hGroup.add(handle, head, runeCore)
    backRoot.add(hGroup)
    updaters.push((t) => {
      runeCore.rotation.z = t * 1.8
    })
  } else if (style === 'shield') {
    const shieldMat = new THREE.MeshStandardMaterial({ map: kit.getObsidianHornTexture(), color: '#1e1b4b', metalness: 0.65, roughness: 0.28 })
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.48, 8, 6), goldMat)
    rim.position.set(0, 0, -0.6)
    const face = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.55, 6), shieldMat)
    face.rotation.x = Math.PI / 2
    face.position.set(0, 0, -0.5)
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.7, 0),
      new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.92 })
    )
    core.scale.set(1.0, 1.25, 0.45)
    core.position.set(0, 0, -1.05)
    backRoot.add(rim, face, core)
  } else if (style === 'staff') {
    const st = new THREE.Group()
    st.rotation.z = -0.32
    const pole = new THREE.Mesh(kit.createSplineBoneGeometry([[0, -11, 0], [0.4, 0, -0.2], [-0.2, 8.5, 0]], 0.36, 0.46, 12, 8), darkMat)
    const orbMat = new THREE.MeshStandardMaterial({ color: '#f472b6', emissive: '#9333ea', emissiveIntensity: 0.95 })
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 12), orbMat)
    orb.position.set(-0.2, 10.6, 0)
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.16, 8, 28), goldMat)
    ringA.position.copy(orb.position)
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.14, 8, 24), orbMat)
    ringB.position.copy(orb.position)
    st.add(pole, orb, ringA, ringB)
    backRoot.add(st)
    updaters.push((t) => {
      ringA.rotation.x = t * 1.4
      ringB.rotation.y = -t * 1.9
    })
  } else if (style === 'quiver') {
    const leatherMat = new THREE.MeshStandardMaterial({ map: kit.getFabricWeaveTexture(), color: '#78350f', roughness: 0.7 })
    const emeraldMat = new THREE.MeshStandardMaterial({ color: '#34d399', emissive: '#10b981', emissiveIntensity: 0.8 })
    const qGroup = new THREE.Group()
    qGroup.rotation.z = -0.45
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.85, 8.2, 10), leatherMat)
    tube.position.set(0, 0.5, -0.4)
    qGroup.add(tube)
    for (let i = -1; i <= 1; i++) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 6), goldMat)
      shaft.position.set(i * 0.45, 5.6, -0.4)
      const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 3), emeraldMat)
      fletch.position.set(i * 0.45, 7.6, -0.4)
      qGroup.add(shaft, fletch)
    }
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.28, 8, 24, Math.PI), goldMat)
    bowArc.rotation.z = -Math.PI / 2
    bowArc.position.set(0.8, 0, -0.8)
    qGroup.add(bowArc)
    backRoot.add(qGroup)
  } else if (style === 'cyber-spine') {
    const spineMat = new THREE.MeshStandardMaterial({ map: kit.getTechHullTexture(), color: '#1e293b', metalness: 0.85 })
    for (let i = 0; i < 6; i++) {
      const y = 6.2 - i * 2.3
      const v = new THREE.Mesh(new THREE.BoxGeometry(2.6 - i * 0.16, 1.35, 1.2), spineMat)
      v.position.set(0, y, -0.3)
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), cyanGlow)
      core.position.set(0, y, -0.95)
      backRoot.add(v, core)
    }
  } else if (style === 'trident') {
    const fireMat = new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#dc2626', emissiveIntensity: 0.88 })
    const tGroup = new THREE.Group()
    tGroup.rotation.z = -0.35
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 17.5, 8), darkMat)
    pole.position.set(0, -1, -0.4)
    const cross = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.7, 0.65), fireMat)
    cross.position.set(0, 7.6, -0.4)
    tGroup.add(pole, cross)
    for (const s of [-1, 0, 1]) {
      const h = s === 0 ? 5.0 : 3.8
      const prong = new THREE.Mesh(new THREE.ConeGeometry(0.46, h, 5), fireMat)
      prong.position.set(s * 2.3, 7.8 + h * 0.5, -0.4)
      tGroup.add(prong)
    }
    backRoot.add(tGroup)
  } else if (style === 'harp') {
    const frame = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.35, 10, 32, Math.PI * 1.35), goldMat)
    frame.rotation.z = 0.6
    frame.position.set(0, 1.2, -0.6)
    backRoot.add(frame)
    const strMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fde047', emissiveIntensity: 0.95 })
    for (let i = -3; i <= 3; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6.2 - Math.abs(i) * 0.7, 5), strMat)
      s.position.set(i * 0.65, 1.0, -0.6)
      backRoot.add(s)
    }
  } else if (style === 'cannons') {
    const steelMat = new THREE.MeshStandardMaterial({ map: kit.getTechHullTexture(), color: '#334155', metalness: 0.85 })
    const barrels: THREE.Mesh[] = []
    for (const s of [-1, 1]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.4, 2.2), steelMat)
      mount.position.set(s * 4.4, 5.2, -0.4)
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 6.8, 10), steelMat)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(s * 4.4, 5.8, 1.4)
      const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.16, 8, 16), cyanGlow)
      muzzle.position.set(s * 4.4, 5.8, 4.8)
      backRoot.add(mount, barrel, muzzle)
      barrels.push(barrel)
    }
    updaters.push((t) => {
      barrels.forEach((b, i) => {
        b.position.z = 1.4 + Math.sin(t * 5.0 + i * Math.PI) * 0.35
      })
    })
  }
  return true
}

export function buildExtraHalos3D(
  haloSpec: HaloCatalogItem,
  group: THREE.Group,
  kit: MeshHelperKit,
  updaters: Array<(t: number) => void>
): boolean {
  const style = haloSpec.style
  if (style === 'eclipse-rings') {
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(5.2, 0.28, 8, 28),
      new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#a855f7', emissiveIntensity: 0.95 })
    )
    ring1.position.y = 11.1
    ring1.rotation.x = Math.PI / 2
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(4.0, 0.22, 8, 24),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#06b6d4', emissiveIntensity: 0.9 })
    )
    ring2.position.y = 11.1
    ring2.rotation.x = Math.PI / 3
    group.add(ring1, ring2)
    updaters.push((t) => {
      ring1.rotation.z = t * 1.0
      ring2.rotation.y = -t * 1.4
    })
    return true
  }
  if (style === 'amethyst-antlers') {
    const hornMat = new THREE.MeshStandardMaterial({ color: '#9333ea', emissive: '#7e22ce', emissiveIntensity: 0.55 })
    for (const s of [-1, 1]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.55, 6.2, 6), hornMat)
      stem.position.set(s * 3.6, 9.5, 0)
      stem.rotation.z = -s * 0.55
      const prong = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.35, 3.6, 6), hornMat)
      prong.position.set(s * 3.4, 11.1, 0.5)
      prong.rotation.z = -s * 0.12
      group.add(stem, prong)
    }
    return true
  }
  if (style === 'starlight-crown') {
    const gMat = new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#facc15', emissiveIntensity: 0.85, metalness: 0.7 })
    const band = new THREE.Mesh(new THREE.TorusGeometry(4.3, 0.32, 8, 24), gMat)
    band.rotation.x = Math.PI / 2
    band.position.y = 8.2
    group.add(band)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6
      const spike = new THREE.Mesh(new THREE.OctahedronGeometry(i % 2 === 0 ? 1.15 : 0.75), gMat)
      spike.position.set(Math.cos(a) * 4.3, 9.3, Math.sin(a) * 4.3)
      group.add(spike)
    }
    return true
  }
  const goldMat = new THREE.MeshStandardMaterial({ map: kit.getGoldFiligreeTexture(), color: '#facc15', metalness: 0.78 })
  if (style === 'oni') {
    const maskG = new THREE.Group()
    maskG.position.set(-2.9, 7.7, 2.8)
    maskG.rotation.set(-0.22, -0.38, 0.22)
    const crimson = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.3 })
    const ivory = new THREE.MeshStandardMaterial({ color: '#fef2f2', emissive: '#fde047', emissiveIntensity: 0.35 })
    const face = new THREE.Mesh(new THREE.SphereGeometry(2.15, 14, 12), crimson)
    face.scale.set(1.05, 0.95, 0.48)
    maskG.add(face)
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 6), ivory)
      horn.position.set(s * 1.1, 2.1, 0.3)
      horn.rotation.z = s * -0.35
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.15, 4), ivory)
      fang.position.set(s * 0.78, -0.9, 0.9)
      maskG.add(horn, fang)
    }
    group.add(maskG)
  } else if (style === 'mage-hat') {
    const hatG = new THREE.Group()
    hatG.position.set(0, 8.1, 0)
    const feltMat = new THREE.MeshStandardMaterial({ map: kit.getFabricWeaveTexture(), color: '#4c1d95', roughness: 0.7 })
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.45, 24), feltMat)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 0.85, 20), goldMat)
    band.position.y = 0.55
    const cone = new THREE.Mesh(
      kit.createSplineBoneGeometry([[0, 0.5, 0], [0.4, 3.6, -0.4], [1.6, 6.8, -1.8]], 3.9, 0.25, 14, 14),
      feltMat
    )
    hatG.add(brim, band, cone)
    group.add(hatG)
  } else if (style === 'valkyrie') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.28, 10, 32), goldMat)
    band.rotation.x = Math.PI / 2
    band.position.set(0, 7.6, 0)
    group.add(band)
    const wingMat = new THREE.MeshStandardMaterial({ map: kit.getFeatherTexture(), color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.55, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide })
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(kit.createSculptedFeatherGeometry(5.6, 2.1, s * 0.45, 0.28), wingMat)
      w.position.set(s * 4.4, 7.8, -0.3)
      w.rotation.z = s * -0.45
      w.rotation.y = s * -0.3
      group.add(w)
    }
  } else if (style === 'ice-crown') {
    const iceMat = new THREE.MeshStandardMaterial({ color: '#bae6fd', emissive: '#38bdf8', emissiveIntensity: 0.85, transparent: true, opacity: 0.9 })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.25, 10, 28), iceMat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(0, 8.2, 0)
    group.add(ring)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), iceMat)
      shard.scale.set(0.6, i % 2 === 0 ? 2.4 : 1.5, 0.6)
      shard.position.set(Math.cos(a) * 4.4, 9.3, Math.sin(a) * 4.4)
      group.add(shard)
    }
  } else if (style === 'angel-double') {
    const hG = new THREE.Group()
    hG.position.set(0, 11.1, 0)
    const glowMat = new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#fde047', emissiveIntensity: 0.95 })
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.26, 12, 40), glowMat)
    r1.rotation.x = Math.PI / 2 + 0.25
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.2, 10, 36), glowMat)
    r2.rotation.x = Math.PI / 2 - 0.25
    hG.add(r1, r2)
    group.add(hG)
    updaters.push((t) => {
      hG.rotation.y = t * 0.95
      hG.position.y = 11.1 + Math.sin(t * 2.5) * 0.4
    })
  } else if (style === 'ram-horns') {
    const hornMat = new THREE.MeshStandardMaterial({ map: kit.getObsidianHornTexture(), color: '#6d28d9', emissive: '#7c3aed', emissiveIntensity: 0.35 })
    for (const s of [-1, 1]) {
      const pts: [number, number, number][] = [
        [s * 4.1, 5.8, 0.6],
        [s * 5.8, 6.5, -0.4],
        [s * 6.5, 5.2, -2.0],
        [s * 5.8, 3.4, -1.6],
        [s * 4.9, 3.2, 0.2]
      ]
      group.add(new THREE.Mesh(kit.createSplineBoneGeometry(pts, 0.92, 0.16, 18, 10), hornMat))
    }
  } else if (style === 'headphones') {
    const bodyMat = new THREE.MeshStandardMaterial({ map: kit.getTechHullTexture(), color: '#1e293b', metalness: 0.85 })
    const rgbMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 0.98 })
    const arc = new THREE.Mesh(new THREE.TorusGeometry(4.45, 0.36, 10, 28, Math.PI), bodyMat)
    arc.position.set(0, 4.6, 0)
    group.add(arc)
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.85, 16), bodyMat)
      cup.rotation.z = Math.PI / 2
      cup.position.set(s * 4.35, 4.2, 0)
      const led = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.18, 8, 20), rgbMat)
      led.rotation.y = Math.PI / 2
      led.position.set(s * 4.82, 4.2, 0)
      group.add(cup, led)
    }
    updaters.push((t) => {
      rgbMat.emissive.setHSL((t * 0.25) % 1, 0.85, 0.55)
    })
  } else if (style === 'eclipse') {
    const eG = new THREE.Group()
    eG.position.set(0, 11.4, -1.8)
    const darkOrb = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), new THREE.MeshStandardMaterial({ color: '#090514', roughness: 0.1 }))
    const corona = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.26, 10, 36), new THREE.MeshStandardMaterial({ color: '#e879f9', emissive: '#9333ea', emissiveIntensity: 1.0 }))
    eG.add(darkOrb, corona)
    group.add(eG)
    updaters.push((t) => {
      corona.rotation.z = t * 1.4
      eG.position.y = 11.4 + Math.sin(t * 2.2) * 0.45
    })
  } else if (style === 'laurel') {
    const leafMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.42, metalness: 0.7 })
    for (let i = 0; i < 12; i++) {
      const a = (i / 11) * Math.PI * 1.65 - Math.PI * 0.825
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 4), leafMat)
      leaf.position.set(Math.sin(a) * 4.45, 7.0, Math.cos(a) * 4.45)
      leaf.rotation.y = a
      leaf.rotation.x = 0.6
      group.add(leaf)
    }
  } else if (style === 'diadem') {
    const cyMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 0.95 })
    const band = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.2, 10, 30), cyMat)
    band.rotation.x = Math.PI / 2
    band.position.set(0, 7.7, 0)
    group.add(band)
    for (const s of [-1, 0, 1]) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(s === 0 ? 0.85 : 0.55, 0), cyMat)
      gem.scale.set(0.65, 1.6, 0.65)
      gem.position.set(s * 1.5, 8.4, 4.45)
      group.add(gem)
    }
  } else if (style === 'glitched-mask') {
    const maskMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35 })
    const center = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.8, 0.65), maskMat)
    center.position.set(0, 3.7, 4.55)
    group.add(center)
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.5, 0.55), maskMat)
      cheek.position.set(s * 3.1, 3.65, 4.0)
      cheek.rotation.y = s * 0.38
      group.add(cheek)
    }
    const eyeL = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: '#06b6d4', emissive: '#06b6d4', emissiveIntensity: 1.0 }))
    eyeL.scale.set(1.25, 0.52, 0.35)
    eyeL.position.set(-2.0, 4.2, 4.95)
    const eyeR = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: '#ec4899', emissive: '#ec4899', emissiveIntensity: 1.0 }))
    eyeR.scale.set(1.25, 0.52, 0.35)
    eyeR.position.set(2.0, 4.2, 4.95)
    const mouth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.8, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.9 }))
    mouth.rotation.z = Math.PI / 2
    mouth.position.set(0, 2.7, 4.95)
    group.add(eyeL, eyeR, mouth)
    updaters.push((t) => {
      const sh = Math.sin(t * 14) * 0.22
      eyeL.position.x = -2.0 + sh
      eyeR.position.x = 2.0 - sh
    })
  } else if (style === 'skull-mask') {
    const maskMat = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35 })
    const center = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.5, 0.72), maskMat)
    center.position.set(0, 3.55, 4.58)
    group.add(center)
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.8, 0.58), maskMat)
      cheek.position.set(s * 3.0, 3.55, 3.95)
      cheek.rotation.y = s * 0.42
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 0.85 }))
      eye.scale.set(1.05, 0.72, 0.42)
      eye.position.set(s * 1.85, 4.25, 4.98)
      group.add(cheek, eye)
    }
    for (const tx of [-0.95, 0, 0.95]) {
      const tooth = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#facc15', emissiveIntensity: 0.75 }))
      tooth.scale.set(0.65, 1.35, 0.55)
      tooth.position.set(tx, 2.05, 4.98)
      group.add(tooth)
    }
  } else if (style === 'samurai-mask') {
    const crimson = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.38 })
    const center = new THREE.Mesh(new THREE.BoxGeometry(4.1, 3.3, 0.8), crimson)
    center.position.set(0, 1.95, 4.55)
    group.add(center)
    const tuskMat = new THREE.MeshStandardMaterial({ color: '#faf5e8', metalness: 0.25 })
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.9, 0.62), crimson)
      cheek.position.set(s * 2.95, 2.05, 3.92)
      cheek.rotation.y = s * 0.45
      const tusk = new THREE.Mesh(kit.createSplineBoneGeometry([[s * 1.8, 1.65, 4.82], [s * 2.8, 2.35, 5.38], [s * 3.35, 3.3, 5.52]], 0.38, 0.09, 8, 6), tuskMat)
      group.add(cheek, tusk)
    }
  } else if (style === 'astronaut-helm') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(5.5, 16, 14), new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.3 }))
    shell.position.set(0, 4.2, 0)
    const glass = new THREE.Mesh(new THREE.SphereGeometry(4.3, 14, 12), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.65, transparent: true, opacity: 0.85 }))
    glass.scale.set(1.0, 0.78, 0.65)
    glass.position.set(0, 4.3, 3.3)
    group.add(shell, glass)
  } else if (style === 'devil-horns-black') {
    const darkMat = new THREE.MeshStandardMaterial({ map: kit.getObsidianHornTexture(), color: '#141418', roughness: 0.25, metalness: 0.5 })
    for (const s of [-1, 1]) {
      group.add(new THREE.Mesh(kit.createSplineBoneGeometry([[s * 2.6, 7.6, 0.8], [s * 4.5, 9.8, 1.3], [s * 5.4, 12.2, 0.4]], 0.76, 0.14, 12, 8), darkMat))
    }
  } else if (style === 'straw-hat') {
    const strawMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.7 })
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(8.0, 8.0, 0.55, 22), strawMat)
    brim.position.set(0, 7.9, 0)
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.6, 2.9, 18), strawMat)
    crown.position.set(0, 9.5, 0)
    const band = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.42, 8, 22), new THREE.MeshStandardMaterial({ color: '#dc2626' }))
    band.rotation.x = Math.PI / 2
    band.position.set(0, 8.4, 0)
    group.add(brim, crown, band)
  } else {
    return false
  }
  return true
}

export function buildExtraPets3D(
  petSpec: PetCatalogItem,
  petRoot: THREE.Group,
  kit: MeshHelperKit,
  updaters: Array<(t: number) => void>
): boolean {
  const style = petSpec.style
  if (
    style === 'obsidian-cube' ||
    style === 'dragon' ||
    style === 'drone' ||
    style === 'ghost' ||
    style === 'slime' ||
    style === 'bee' ||
    style === 'axolotl' ||
    style === 'phoenix'
  ) {
    return false
  }

  if (style === 'kitsune-spirit') {
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(2.1, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#e0f2fe', emissive: '#38bdf8', emissiveIntensity: 0.45 })
    )
    petRoot.add(body)
    for (let i = -1; i <= 1; i++) {
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 4.2, 6),
        new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0ea5e9', emissiveIntensity: 0.75 })
      )
      tail.position.set(i * 1.1, 0.8, -2.5)
      tail.rotation.x = -0.7
      tail.rotation.z = -i * 0.4
      petRoot.add(tail)
    }
    return true
  }
  if (style === 'mini-astronaut') {
    const suit = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 2.0), new THREE.MeshStandardMaterial({ color: '#f8fafc' }))
    const helm = new THREE.Mesh(new THREE.SphereGeometry(1.75, 10, 10), new THREE.MeshStandardMaterial({ color: '#f1f5f9' }))
    helm.position.y = 2.0
    const visor = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 8), new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.65 }))
    visor.position.set(0, 2.0, 1.0)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.16, 6, 18), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 0.9 }))
    ring.rotation.x = Math.PI / 2.6
    petRoot.add(suit, helm, visor, ring)
    updaters.push((t) => { ring.rotation.z = t * 1.8 })
    return true
  }

  const eyeDark = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1 })
  const glow = new THREE.MeshStandardMaterial({ color: petSpec.accentColor, emissive: petSpec.accentColor, emissiveIntensity: 0.92 })
  const body = new THREE.MeshStandardMaterial({ color: petSpec.color, roughness: 0.45 })

  if (style === 'kitsune') {
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 10), body)
    torso.scale.set(0.9, 0.85, 1.35)
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 10), body)
    head.position.set(0, 0.9, 1.75)
    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.2, 5), body)
    snout.rotation.x = Math.PI / 2
    snout.position.set(0, 0.75, 3.0)
    petRoot.add(torso, head, snout)
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.4, 4), glow)
      ear.position.set(s * 0.8, 2.2, 1.7)
      petRoot.add(ear)
    }
    const tailsG = new THREE.Group()
    tailsG.position.set(0, 0.3, -1.6)
    for (let i = -2; i <= 2; i++) {
      const tMesh = new THREE.Mesh(kit.createSplineBoneGeometry([[0, 0, 0], [i * 0.75, 1.2, -1.6], [i * 1.15, 2.4, -2.5]], 0.48, 0.12), i % 2 === 0 ? body : glow)
      tailsG.add(tMesh)
    }
    petRoot.add(tailsG)
    updaters.push((t) => {
      tailsG.rotation.y = Math.sin(t * 3.8) * 0.25
    })
  } else if (style === 'warden') {
    let wardenMat: THREE.MeshStandardMaterial = body
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas')
      cv.width = 64
      cv.height = 64
      const ctx = cv.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#0f3c4c'
        ctx.fillRect(0, 0, 64, 64)
        ctx.fillStyle = '#092430'
        for (let i = 0; i < 64; i += 8) {
          ctx.fillRect(0, i, 64, 2)
        }
        ctx.fillStyle = '#cfc8a6'
        for (const ry of [14, 28, 42]) {
          ctx.fillRect(8, ry, 18, 4)
          ctx.fillRect(38, ry, 18, 4)
        }
        ctx.fillStyle = '#22d3ee'
        ctx.fillRect(10, 8, 3, 3)
        ctx.fillRect(48, 20, 3, 3)
        ctx.fillRect(18, 52, 4, 3)
        ctx.fillRect(42, 36, 3, 3)
        const tex = new THREE.CanvasTexture(cv)
        tex.needsUpdate = true
        wardenMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.48,
          metalness: 0.18
        })
      }
    }
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xd6cfb0,
      roughness: 0.52,
      metalness: 0.1
    })
    const t = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.1, 1.9), wardenMat)
    const h = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.95, 1.85), wardenMat)
    h.position.set(0, 2.45, 0)
    const brow = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.55, 0.35), boneMat)
    brow.position.set(0, 3.15, 0.88)
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 0), glow)
    core.position.set(0, 0.15, 0.96)
    petRoot.add(t, h, brow, core)
    for (const ry of [0.95, 0.2, -0.55]) {
      for (const s of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.25), boneMat)
        rib.position.set(s * 0.85, ry, 0.95)
        petRoot.add(rib)
      }
    }
    const antlers: THREE.Mesh[] = []
    const arms: THREE.Mesh[] = []
    for (const s of [-1, 1]) {
      const antler = new THREE.Mesh(
        kit.createSplineBoneGeometry(
          [[s * 1.15, 2.85, 0], [s * 2.0, 3.8, 0.15], [s * 2.35, 4.45, 0.2]],
          0.42,
          0.16
        ),
        glow
      )
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.15, 0.95), wardenMat)
      arm.position.set(s * 1.92, -0.15, 0.15)
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.35, 1.1), wardenMat)
      leg.position.set(s * 0.72, -2.15, 0)
      antlers.push(antler)
      arms.push(arm)
      petRoot.add(antler, arm, leg)
    }
    updaters.push((time) => {
      const pulse = 0.86 + Math.sin(time * 5.0) * 0.20
      core.scale.set(pulse, pulse, pulse)
      arms[0].rotation.x = Math.sin(time * 2.6) * 0.24
      arms[1].rotation.x = -Math.sin(time * 2.6) * 0.24
      antlers[0].rotation.z = Math.sin(time * 5.2) * 0.08
      antlers[1].rotation.z = -Math.sin(time * 5.2) * 0.08
    })
  } else if (style === 'owl') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1.75, 12, 10), body)
    b.scale.set(0.95, 1.18, 0.92)
    petRoot.add(b)
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), glow)
      eye.position.set(s * 0.68, 0.75, 1.48)
      const wing = new THREE.Mesh(kit.createSculptedFeatherGeometry(3.6, 1.6, s * 0.3, 0.2), body)
      wing.position.set(s * 1.4, 0.5, 0)
      wing.rotation.z = s * -1.3
      petRoot.add(eye, wing)
    }
  } else if (style === 'penguin') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.55, 3.2, 12), body)
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1.15, 10, 10), new THREE.MeshStandardMaterial({ color: '#f8fafc' }))
    belly.scale.set(0.95, 1.15, 0.55)
    belly.position.set(0, -0.2, 0.95)
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.95, 5), glow)
    beak.rotation.x = Math.PI / 2
    beak.position.set(0, 1.1, 1.55)
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.28, 8, 20), new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: '#7c3aed', emissiveIntensity: 0.45 }))
    scarf.rotation.x = Math.PI / 2
    scarf.position.set(0, 0.75, 0)
    petRoot.add(b, belly, beak, scarf)
  } else if (style === 'golem') {
    const ironMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.45, roughness: 0.55 })
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 1.8), ironMat)
    const h = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.7, 1.6), ironMat)
    h.position.set(0, 2.1, 0.2)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.45), ironMat)
    nose.position.set(0, 1.85, 1.1)
    const rose = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), glow)
    rose.position.set(0, 0.2, 1.1)
    petRoot.add(b, h, nose, rose)
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.4, 0.85), ironMat)
      arm.position.set(s * 1.85, -0.35, 0.1)
      petRoot.add(arm)
    }
  } else if (style === 'jellyfish') {
    const jG = new THREE.Group()
    const bellMat = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#7e22ce', emissiveIntensity: 0.72, transparent: true, opacity: 0.78 })
    const bell = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), bellMat)
    jG.add(bell)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6
      const tent = new THREE.Mesh(kit.createSplineBoneGeometry([[Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], [Math.cos(a) * 1.4, -2.2, Math.sin(a) * 1.4], [Math.cos(a) * 0.9, -4.0, Math.sin(a) * 0.9]], 0.22, 0.06), glow)
      jG.add(tent)
    }
    petRoot.add(jG)
    updaters.push((t) => {
      const sc = 1 + Math.sin(t * 4.0) * 0.1
      bell.scale.set(sc, 1 / sc, sc)
    })
  } else if (style === 'shiba') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), body)
    b.scale.set(0.9, 0.85, 1.4)
    const h = new THREE.Mesh(new THREE.SphereGeometry(1.45, 12, 10), body)
    h.position.set(0, 1.15, 1.6)
    const visor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.58, 0.35), glow)
    visor.position.set(0, 1.35, 2.95)
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.32, 8, 16, Math.PI * 1.3), body)
    tail.position.set(0, 1.1, -2.0)
    petRoot.add(b, h, visor, tail)
  } else if (style === 'imp') {
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), body)
    for (const s of [-1, 1]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.3, 5), glow)
      h.position.set(s * 0.85, 1.55, 0)
      h.rotation.z = s * -0.35
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 6), glow)
      e.position.set(s * 0.58, 0.25, 1.45)
      petRoot.add(h, e)
    }
    const flameHalo = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.14, 8, 24), glow)
    flameHalo.rotation.x = Math.PI / 2
    petRoot.add(head, flameHalo)
    updaters.push((t) => {
      flameHalo.rotation.z = t * 2.5
    })
  } else if (style === 'whale') {
    const whale = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), body)
    whale.scale.set(0.85, 0.72, 1.65)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.14, 8, 28), glow)
    ring.rotation.x = Math.PI / 2 + 0.3
    const tail = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 1.2), glow)
    tail.position.set(0, 0.2, -3.5)
    petRoot.add(whale, ring, tail)
  } else if (style === 'turtle') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(2.0, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), body)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), body)
    head.position.set(0, 0.25, 2.25)
    petRoot.add(shell, head)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), glow)
      crystal.scale.set(0.65, 1.6, 0.65)
      crystal.position.set(Math.cos(a) * 1.15, 1.45, Math.sin(a) * 1.15)
      petRoot.add(crystal)
    }
    const eye1 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), eyeDark)
    eye1.position.set(-0.4, 0.45, 2.95)
    const eye2 = eye1.clone()
    eye2.position.x = 0.4
    petRoot.add(eye1, eye2)
  } else if (style === 'dragon-black') {
    const dMat = new THREE.MeshStandardMaterial({ color: '#2b2442', emissive: '#1e1038', emissiveIntensity: 0.28, roughness: 0.36 })
    const wMat = new THREE.MeshStandardMaterial({ map: kit.getDragonMembraneTexture(), color: '#6d28d9', emissive: '#4c1d95', emissiveIntensity: 0.35, side: THREE.DoubleSide, transparent: true, alphaTest: 0.15 })
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), dMat)
    torso.scale.set(0.95, 0.8, 1.55)
    const neckHead = new THREE.Mesh(kit.createSplineBoneGeometry([[0, 0.1, 1.2], [0, 1.35, 2.0], [0, 1.65, 2.85]], 0.65, 0.7), dMat)
    const snout = new THREE.Mesh(kit.createSplineBoneGeometry([[0, 1.65, 2.85], [0, 1.5, 3.85]], 0.52, 0.22), dMat)
    const tail = new THREE.Mesh(kit.createSplineBoneGeometry([[0, -0.1, -1.5], [0.35, -0.45, -3.0], [-0.25, 0.15, -4.2]], 0.52, 0.14), dMat)
    const spade = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glow)
    spade.position.set(-0.25, 0.15, -4.35)
    petRoot.add(torso, neckHead, snout, tail, spade)
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(kit.createSplineBoneGeometry([[s * 0.45, 2.1, 2.45], [s * 0.82, 3.0, 1.85]], 0.24, 0.08, 8, 5), dMat)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), glow)
      eye.position.set(s * 0.52, 1.75, 3.15)
      const wG = new THREE.Group()
      wG.position.set(s * 0.88, 0.35, 0.25)
      const panel = new THREE.Mesh(
        kit.createWingMembranePanelGeometry(
          new THREE.Vector3(0, 0, 0.6), new THREE.Vector3(s * 3.4, 1.3, 0.4),
          new THREE.Vector3(0, -0.25, -1.1), new THREE.Vector3(s * 2.8, -0.4, -1.5),
          0.35, 4, 4
        ),
        wMat
      )
      wG.add(panel)
      petRoot.add(horn, eye, wG)
      updaters.push((t) => { wG.rotation.z = s * Math.sin(t * 7.0) * 0.48 })
    }
  } else if (style === 'capybara') {
    const br = new THREE.MeshStandardMaterial({ color: '#984a18', roughness: 0.72 })
    const dk = new THREE.MeshStandardMaterial({ color: '#7c3a12', roughness: 0.78 })
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.55, 12, 10), br)
    torso.scale.set(0.98, 0.82, 1.42)
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.22, 12, 10), br)
    head.scale.set(1.0, 0.9, 1.15)
    head.position.set(0, 1.05, 2.3)
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.86, 10, 8), dk)
    snout.scale.set(1.0, 0.84, 0.9)
    snout.position.set(0, 0.88, 3.55)
    const yuzu = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 0.35 }))
    yuzu.position.set(0, 2.52, 2.3)
    const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({ color: '#22c55e' }))
    leaf.position.set(0.28, 3.1, 2.3)
    petRoot.add(torso, head, snout, yuzu, leaf)
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), dk)
      ear.position.set(s * 0.92, 2.0, 1.85)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), eyeDark)
      eye.position.set(s * 0.82, 1.35, 3.12)
      petRoot.add(ear, eye)
      for (const pz of [-1.1, 1.1]) {
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 6), dk)
        paw.position.set(s * 0.95, -1.45, pz)
        petRoot.add(paw)
      }
    }
  } else if (style === 'cockatiel') {
    const grey = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.6 })
    const yel = new THREE.MeshStandardMaterial({ color: '#fef08a', roughness: 0.55 })
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.12, 12, 10), grey)
    torso.scale.set(0.95, 1.25, 0.92)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.92, 12, 10), yel)
    head.position.set(0, 1.75, 0.16)
    const crest = new THREE.Mesh(kit.createSplineBoneGeometry([[0, 2.5, 0.16], [0, 3.5, -0.25], [0, 3.9, -0.7]], 0.24, 0.05, 8, 5), new THREE.MeshStandardMaterial({ color: '#facc15' }))
    const beak = new THREE.Mesh(kit.createSplineBoneGeometry([[0, 1.68, 0.95], [0, 1.35, 1.5]], 0.28, 0.08, 6, 5), new THREE.MeshStandardMaterial({ color: '#f59e0b' }))
    const tail = new THREE.Mesh(kit.createSplineBoneGeometry([[0, -1.0, -0.7], [0, -2.1, -1.8]], 0.36, 0.12, 6, 5), new THREE.MeshStandardMaterial({ color: '#94a3b8' }))
    petRoot.add(torso, head, crest, beak, tail)
    for (const s of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), new THREE.MeshStandardMaterial({ color: '#fb923c', emissive: '#f97316', emissiveIntensity: 0.45 }))
      cheek.scale.set(0.55, 1, 1)
      cheek.position.set(s * 0.84, 1.72, 0.48)
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), new THREE.MeshStandardMaterial({ color: '#cbd5e1' }))
      wing.scale.set(0.38, 1.35, 0.85)
      wing.position.set(s * 1.05, 0.15, -0.15)
      petRoot.add(cheek, wing)
    }
  } else if (style === 'black-hole') {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.48, 18, 16), new THREE.MeshStandardMaterial({ color: '#05030a', roughness: 0.12 }))
    const rGrp = new THREE.Group()
    rGrp.rotation.x = Math.PI / 2 - 0.38
    const diskMat = new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: '#9333ea', emissiveIntensity: 0.95, transparent: true, opacity: 0.78 })
    const disk = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.36, 10, 32), diskMat)
    const photon = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.16, 8, 28), new THREE.MeshStandardMaterial({ color: '#faf5ff', emissive: '#e9d5ff', emissiveIntensity: 1.0 }))
    rGrp.add(disk, photon)
    petRoot.add(orb, rGrp)
    updaters.push((t) => { rGrp.rotation.z = t * 1.9 })
  } else if (style === 'grim-reaper') {
    const cloakMat = new THREE.MeshStandardMaterial({ color: '#141026', side: THREE.DoubleSide, roughness: 0.72 })
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(1.85, 3.6, 12, 2, true), cloakMat)
    cloak.position.set(0, -0.35, 0)
    const hood = new THREE.Mesh(new THREE.SphereGeometry(1.15, 12, 10), new THREE.MeshStandardMaterial({ color: '#0f0c1c' }))
    hood.position.set(0, 2.3, 0)
    const hoodTail = new THREE.Mesh(kit.createSplineBoneGeometry([[0, 3.1, -0.25], [0, 3.65, -1.2], [0, 3.2, -2.0]], 0.72, 0.08, 8, 6), cloakMat)
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 6), glow)
      eye.position.set(s * 0.45, 2.32, 1.08)
      petRoot.add(eye)
    }
    const shaft = new THREE.Mesh(kit.createSplineBoneGeometry([[1.7, -1.9, 0.3], [1.85, 3.2, 0.3]], 0.18, 0.18, 6, 6), new THREE.MeshStandardMaterial({ color: '#94a3b8' }))
    const blade = new THREE.Mesh(kit.createSplineBoneGeometry([[1.85, 3.05, 0.3], [0.5, 3.85, 0.3], [-0.88, 3.28, 0.3]], 0.32, 0.08, 10, 6), glow)
    petRoot.add(cloak, hood, hoodTail, shaft, blade)
  } else if (style === 'bunny') {
    const wh = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.78 })
    const pk = new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.55 })
    const torso = new THREE.Mesh(new THREE.SphereGeometry(1.32, 12, 10), wh)
    torso.scale.set(0.98, 0.88, 1.15)
    const head = new THREE.Mesh(new THREE.SphereGeometry(1.08, 12, 10), wh)
    head.position.set(0, 1.38, 0.55)
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), wh)
    tail.position.set(0, -0.35, -1.65)
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), pk)
    nose.position.set(0, 1.25, 1.62)
    for (const s of [-1, 1]) {
      const earG = new THREE.Group()
      earG.position.set(s * 0.58, 2.15, 0.3)
      earG.add(new THREE.Mesh(kit.createSplineBoneGeometry([[0, 0, 0], [s * 0.2, 1.4, -0.15], [s * 0.24, 2.5, -0.3]], 0.35, 0.18, 8, 6), wh))
      const inner = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), pk)
      inner.scale.set(1, 3.8, 0.5)
      inner.position.set(s * 0.16, 1.3, 0.18)
      earG.add(inner)
      petRoot.add(earG)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.19, 6, 6), eyeDark)
      eye.position.set(s * 0.54, 1.52, 1.52)
      petRoot.add(eye)
      updaters.push((t) => { earG.rotation.x = Math.sin(t * 5.0) * 0.14 * s })
    }
    petRoot.add(torso, head, tail, nose)
  }
  return true
}

export function buildExtraAuras3D(
  auraSpec: AuraCatalogItem,
  auraGroup: THREE.Group,
  kit: MeshHelperKit,
  updaters: Array<(t: number) => void>
): boolean {
  const style = auraSpec.style
  if (
    style === 'crystals' ||
    style === 'flame' ||
    style === 'galaxy' ||
    style === 'shield' ||
    style === 'arcane' ||
    style === 'lightning'
  ) {
    return false
  }

  const m1 = new THREE.MeshStandardMaterial({ color: auraSpec.color, emissive: auraSpec.color, emissiveIntensity: 0.92 })
  const m2 = new THREE.MeshStandardMaterial({ color: auraSpec.accentColor, emissive: auraSpec.accentColor, emissiveIntensity: 0.95 })

  if (style === 'dna') {
    const nodes: THREE.Mesh[] = []
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 4
      const y = (i - 8) * 1.1
      for (const phase of [0, Math.PI]) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), phase === 0 ? m1 : m2)
        orb.position.set(Math.cos(a + phase) * 9.5, y, Math.sin(a + phase) * 9.5)
        auraGroup.add(orb)
        nodes.push(orb)
      }
    }
    updaters.push((t) => {
      auraGroup.rotation.y = t * 1.25
    })
  } else if (style === 'sakura' || style === 'lotus') {
    const items: Array<{ m: THREE.Mesh; idx: number }> = []
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI * 2) / 10
      const petal = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.1), i % 2 === 0 ? m1 : m2)
      petal.material.side = THREE.DoubleSide
      petal.position.set(Math.cos(a) * 10.0, 0, Math.sin(a) * 10.0)
      petal.rotation.x = 0.65
      auraGroup.add(petal)
      items.push({ m: petal, idx: i })
    }
    updaters.push((t) => {
      auraGroup.rotation.y = t * 0.9
      items.forEach((it) => {
        it.m.position.y = Math.sin(t * 3.0 + it.idx) * 2.2
        it.m.rotation.z = t * 1.6 + it.idx
      })
    })
  } else if (style === 'blackhole') {
    auraGroup.position.y = -13.5
    const disc = new THREE.Mesh(new THREE.TorusGeometry(10.8, 0.55, 10, 48), m1)
    disc.rotation.x = Math.PI / 2
    const inner = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.35, 10, 40), m2)
    inner.rotation.x = Math.PI / 2
    auraGroup.add(disc, inner)
    updaters.push((t) => {
      disc.rotation.z = t * 1.8
      inner.rotation.z = -t * 2.6
    })
  } else if (style === 'frost' || style === 'swords' || style === 'music' || style === 'planets' || style === 'bats') {
    const count = style === 'planets' ? 5 : 6
    const meshes: THREE.Object3D[] = []
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count
      let obj: THREE.Object3D
      if (style === 'swords') {
        obj = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.8, 4), i % 2 === 0 ? m1 : m2)
        obj.rotation.z = Math.PI / 2
      } else if (style === 'planets') {
        const pg = new THREE.Group()
        const pl = new THREE.Mesh(new THREE.SphereGeometry(0.95 + (i % 3) * 0.35, 10, 10), i % 2 === 0 ? m1 : m2)
        pg.add(pl)
        if (i % 2 === 0) {
          const r = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 6, 20), m2)
          r.rotation.x = Math.PI / 2 + 0.3
          pg.add(r)
        }
        obj = pg
      } else if (style === 'bats') {
        const bg = new THREE.Group()
        bg.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), m1))
        for (const s of [-1, 1]) {
          const bw = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), m2)
          bw.material.side = THREE.DoubleSide
          bw.position.x = s * 0.9
          bg.add(bw)
        }
        obj = bg
      } else {
        obj = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), i % 2 === 0 ? m1 : m2)
      }
      obj.position.set(Math.cos(a) * 10.4, 0, Math.sin(a) * 10.4)
      auraGroup.add(obj)
      meshes.push(obj)
    }
    updaters.push((t) => {
      auraGroup.rotation.y = t * (style === 'planets' ? 0.65 : 1.15)
      meshes.forEach((o, i) => {
        o.position.y = Math.sin(t * 3.4 + i) * 1.9
      })
    })
  } else if (style === 'dragon-spirit') {
    const spine = new THREE.Mesh(
      kit.createSplineBoneGeometry(
        [
          [10, 2, 0],
          [7, 4, 7],
          [0, 1, 10],
          [-7, -2, 7],
          [-10, 0, 0],
          [-7, 3, -7],
          [0, 5, -10]
        ],
        0.75,
        0.15,
        24,
        8
      ),
      m1
    )
    const head = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), m2)
    head.position.set(10, 2, 0)
    auraGroup.add(spine, head)
    updaters.push((t) => {
      auraGroup.rotation.y = t * 1.5
      auraGroup.position.y = 1.5 + Math.sin(t * 2.5) * 1.4
    })
  } else if (style === 'mini-dragons' || style === 'floating-skulls' || style === 'koi-fish') {
    const count = style === 'mini-dragons' ? 3 : 4
    const meshes: THREE.Object3D[] = []
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count
      let obj: THREE.Object3D
      if (style === 'floating-skulls') {
        const sg = new THREE.Group()
        const cranium = new THREE.Mesh(new THREE.SphereGeometry(1.05, 10, 8), i % 2 === 0 ? m1 : m2)
        const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.48, 0.72, 6), i % 2 === 0 ? m1 : m2)
        jaw.position.set(0, -0.82, 0.16)
        sg.add(cranium, jaw)
        obj = sg
      } else {
        obj = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 8), i % 2 === 0 ? m1 : m2)
        if (style === 'koi-fish' || style === 'mini-dragons') obj.scale.set(0.85, 0.75, 1.8)
      }
      obj.position.set(Math.cos(a) * 11.2, 0, Math.sin(a) * 11.2)
      auraGroup.add(obj)
      meshes.push(obj)
    }
    updaters.push((t) => {
      auraGroup.rotation.y = t * 1.25
      meshes.forEach((m, i) => { m.position.y = Math.sin(t * 3.5 + i * 1.6) * 2.0 })
    })
  } else if (style === 'wind-cyclone') {
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(9.0 + i * 1.9, 0.34, 8, 30), i === 1 ? m2 : m1)
      ring.rotation.x = Math.PI / 2
      ring.position.y = -4.5 + i * 4.5
      auraGroup.add(ring)
    }
    updaters.push((t) => { auraGroup.rotation.y = t * 2.6 })
  }
  return true
}

export function buildExtraBandanaDetails(
  bandanaSpec: BandanaCatalogItem,
  bandGroup: THREE.Group,
  kit: MeshHelperKit
): void {
  if (bandanaSpec.id.includes('white-samurai') || bandanaSpec.id.includes('obsidian-gold')) {
    const crest = new THREE.Mesh(
      new THREE.TorusGeometry(1.85, 0.22, 8, 20, Math.PI),
      new THREE.MeshStandardMaterial({ map: kit.getGoldFiligreeTexture(), color: bandanaSpec.accentColor, emissive: bandanaSpec.accentColor, emissiveIntensity: 0.55 })
    )
    crest.rotation.z = Math.PI
    crest.position.set(0, 1.3, 4.55)
    bandGroup.add(crest)
  }
}
