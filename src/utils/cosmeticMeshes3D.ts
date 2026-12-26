import * as THREE from 'three'
import type { CosmeticEquip } from '@/types/client'
import {
  AURA_CATALOG,
  BACK_CATALOG,
  BANDANA_CATALOG,
  COMPANION_CATALOG,
  HALO_CATALOG,
  PET_CATALOG,
  SUIT_CATALOG,
  WINGS_CATALOG
} from '@/store/useAuthStore'
import { buildCompanion3D, buildSuit3D } from '@/utils/cosmeticSuitsCompanions3D'
import {
  buildExtraAuras3D,
  buildExtraBackGear3D,
  buildExtraBandanaDetails,
  buildExtraHalos3D,
  buildExtraPets3D,
  buildExtraWings3D,
  type MeshHelperKit
} from '@/utils/cosmeticExtraMeshes3D'

export interface Cosmetics3DHandle {
  group: THREE.Group
  rootGroup: THREE.Group
  headGroup: THREE.Group
  bodyGroup: THREE.Group
  rightArmGroup: THREE.Group
  leftArmGroup: THREE.Group
  rightLegGroup: THREE.Group
  leftLegGroup: THREE.Group
  update: (timeSec: number) => void
  dispose: () => void
}

const textureCache = new Map<string, THREE.CanvasTexture>()

function cachedTexture(key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const existing = textureCache.get(key)
  if (existing) return existing

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx, width, height)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.needsUpdate = true
  textureCache.set(key, tex)
  return tex
}

function getFeatherTexture(): THREE.CanvasTexture {
  return cachedTexture('feather-128', 128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    // Tapered organic feather alpha silhouette along +Y (root y=h -> tip y=0)
    for (let y = 0; y < h; y++) {
      const v = y / (h - 1) // 0 tip -> 1 root
      const sinEnv = Math.sin(Math.pow(1 - v, 0.72) * Math.PI)
      const halfSpan = Math.max(2, (w * 0.44) * sinEnv * (0.45 + 0.55 * (1 - v)))
      const cx = w * 0.5
      for (let x = 0; x < w; x++) {
        const dx = Math.abs(x - cx)
        if (dx > halfSpan) continue
        const frac = dx / halfSpan
        const barb = 0.86 + 0.14 * Math.sin(y * 0.95 - dx * 0.7)
        const edgeFade = frac > 0.82 ? (1 - frac) / 0.18 : 1
        const brightness = Math.round(Math.min(255, (215 + 40 * (1 - v)) * barb))
        const alpha = dx < 2.2 ? 1 : Math.max(0, Math.min(1, edgeFade))
        ctx.fillStyle = `rgba(${brightness}, ${brightness}, 255, ${alpha.toFixed(3)})`
        ctx.fillRect(x, y, 1, 1)
      }
    }
    // Central quill shaft highlight
    const qGrad = ctx.createLinearGradient(0, h, 0, 0)
    qGrad.addColorStop(0, 'rgba(255,255,255,1)')
    qGrad.addColorStop(1, 'rgba(220,235,255,0.85)')
    ctx.fillStyle = qGrad
    ctx.fillRect(w * 0.5 - 2, 6, 4, h - 8)
  })
}

function getDragonMembraneTexture(): THREE.CanvasTexture {
  return cachedTexture('dragon-membrane-128', 128, 128, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#1f0d3a')
    grad.addColorStop(0.5, '#3b1578')
    grad.addColorStop(1, '#180930')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    // Subtle organic hex dragon scales
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.25)'
    ctx.lineWidth = 1
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 10; col++) {
        const cx = col * 14 + (row % 2) * 7
        const cy = row * 12
        ctx.beginPath()
        ctx.arc(cx, cy, 6, 0, Math.PI)
        ctx.stroke()
      }
    }

    // Glowing cyan plasma veins branching across the wing membrane
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.68)'
    ctx.lineWidth = 1.6
    for (let i = 0; i < 4; i++) {
      const startX = 12 + i * 30
      ctx.beginPath()
      ctx.moveTo(startX, 0)
      ctx.bezierCurveTo(startX - 8, 42, startX + 12, 82, startX + 2, h)
      ctx.stroke()
    }
  })
}

function getCyberBladeTexture(): THREE.CanvasTexture {
  return cachedTexture('cyber-blade-64', 64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, 'rgba(34, 211, 238, 0.95)')
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.58)')
    grad.addColorStop(1, 'rgba(129, 140, 248, 0.92)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(2, 2, w - 4, h - 4)
    ctx.beginPath()
    ctx.moveTo(6, h * 0.5)
    ctx.lineTo(w * 0.45, h * 0.5)
    ctx.lineTo(w * 0.62, h * 0.25)
    ctx.lineTo(w - 6, h * 0.25)
    ctx.stroke()
  })
}

function getGoldFiligreeTexture(): THREE.CanvasTexture {
  return cachedTexture('gold-filigree-64', 64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#f59e0b')
    grad.addColorStop(0.5, '#fde047')
    grad.addColorStop(1, '#d97706')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = 'rgba(120, 53, 15, 0.35)'
    ctx.lineWidth = 1.2
    for (let x = 8; x < w; x += 16) {
      ctx.beginPath()
      ctx.arc(x, h * 0.5, 5.5, 0, Math.PI * 2)
      ctx.stroke()
    }
  })
}

function getObsidianHornTexture(): THREE.CanvasTexture {
  return cachedTexture('horn-obsidian-64', 64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#2a0918')
    grad.addColorStop(0.65, '#190a28')
    grad.addColorStop(1, '#0c0616')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    // Ribbed rings
    for (let y = 4; y < h; y += 8) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
      ctx.fillRect(0, y, w, 2)
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)'
      ctx.fillRect(0, y + 3, w, 1)
    }
  })
}

function getBeeFurTexture(): THREE.CanvasTexture {
  return cachedTexture('bee-fur-64', 64, 64, (ctx, w, h) => {
    for (let y = 0; y < h; y++) {
      const band = Math.floor(y / 10) % 2 === 0
      ctx.fillStyle = band ? '#facc15' : '#271726'
      ctx.fillRect(0, y, w, 1)
    }
    // Fuzzy fur grain
    for (let i = 0; i < 240; i++) {
      const fx = (i * 37) % w
      const fy = (i * 53) % h
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)'
      ctx.fillRect(fx, fy, 2, 1)
    }
  })
}

function getSlimeGelTexture(): THREE.CanvasTexture {
  return cachedTexture('slime-gel-64', 64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w * 0.35, h * 0.35, 4, w * 0.5, h * 0.5, w * 0.6)
    grad.addColorStop(0, '#a7f3d0')
    grad.addColorStop(0.6, '#10b981')
    grad.addColorStop(1, '#047857')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    // Glossy jelly bubbles
    ctx.fillStyle = 'rgba(236, 253, 245, 0.45)'
    for (const [bx, by, br] of [
      [16, 18, 5],
      [44, 24, 3.5],
      [28, 46, 4],
      [50, 48, 2.5]
    ]) {
      ctx.beginPath()
      ctx.arc(bx, by, br, 0, Math.PI * 2)
      ctx.fill()
    }
  })
}

function getFabricWeaveTexture(): THREE.CanvasTexture {
  return cachedTexture('fabric-weave-64', 64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#e2e8f0'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)'
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1)
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillRect(x, 0, 1, h)
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.strokeRect(2, 2, w - 4, h - 4)
  })
}

function getTechHullTexture(): THREE.CanvasTexture {
  return cachedTexture('tech-hull-64', 64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#334155')
    grad.addColorStop(0.5, '#1e293b')
    grad.addColorStop(1, '#0f172a')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)'
    ctx.lineWidth = 1.2
    ctx.strokeRect(4, 4, w - 8, h - 8)
    ctx.strokeRect(14, 14, w - 28, h - 28)
  })
}

function getThasupHornTexture(): THREE.CanvasTexture {
  return cachedTexture('thasup-horn-64-v2', 64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, h, w, 0)
    grad.addColorStop(0, '#2e064f')
    grad.addColorStop(0.45, '#5b139e')
    grad.addColorStop(0.85, '#7e22ce')
    grad.addColorStop(1, '#9333ea')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(15, 3, 28, 0.45)'
    ctx.fillRect(0, h - 7, w, 7)
  })
}

function getObsidianBlockPetTexture(): THREE.CanvasTexture {
  return cachedTexture('obsidian-block-pet-64', 64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#140c24'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#1f1238'
    for (let x = 0; x < 64; x += 8) {
      for (let y = 0; y < 64; y += 8) {
        if ((x + y) % 16 === 0) ctx.fillRect(x, y, 8, 8)
      }
    }
    ctx.fillStyle = '#c084fc'
    ctx.fillRect(12, 18, 14, 5)
    ctx.fillRect(26, 22, 6, 12)
    ctx.fillRect(38, 12, 10, 6)
    ctx.fillRect(18, 42, 16, 6)
    ctx.fillStyle = '#e879f9'
    ctx.fillRect(16, 19, 8, 3)
    ctx.fillRect(22, 44, 8, 3)
  })
}

function getThasupHaloTexture(): THREE.CanvasTexture {
  return cachedTexture('thasup-halo-64', 64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#fef9c3')
    grad.addColorStop(0.5, '#fde047')
    grad.addColorStop(1, '#ca8a04')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  })
}

function getButterflyWingTexture(): THREE.CanvasTexture {
  return cachedTexture('butterfly-wing-128', 128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(4, h * 0.52)
    ctx.bezierCurveTo(w * 0.28, 4, w * 0.96, 8, w * 0.92, h * 0.5)
    ctx.bezierCurveTo(w * 0.85, h * 0.88, w * 0.24, h * 0.95, 4, h * 0.65)
    ctx.closePath()
    ctx.clip()

    const grad = ctx.createLinearGradient(0, 0, w, h)
    grad.addColorStop(0, '#f0abfc')
    grad.addColorStop(0.45, '#9333ea')
    grad.addColorStop(1, '#3b0764')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)

    ctx.strokeStyle = 'rgba(20, 8, 38, 0.92)'
    ctx.lineWidth = 3.2
    for (let i = 0; i < 6; i++) {
      ctx.beginPath()
      ctx.moveTo(4, h * 0.55)
      ctx.quadraticCurveTo(w * 0.45, h * (0.14 + i * 0.14), w * 0.9, h * (0.16 + i * 0.13))
      ctx.stroke()
    }
    ctx.strokeRect(2, 2, w - 4, h - 4)

    ctx.fillStyle = '#fde047'
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.arc(w * 0.78, h * (0.2 + i * 0.14), 4.2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  })
}

function getAmethystBladeTexture(): THREE.CanvasTexture {
  return cachedTexture('amethyst-blade-64', 64, 64, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, '#e9d5ff')
    grad.addColorStop(0.22, '#581c87')
    grad.addColorStop(0.5, '#c084fc')
    grad.addColorStop(0.78, '#581c87')
    grad.addColorStop(1, '#e9d5ff')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(255,255,255,0.45)'
    ctx.fillRect(w * 0.47, 0, w * 0.06, h)
  })
}

function createSplineBoneGeometry(points: [number, number, number][], radiusStart: number, radiusEnd: number, tubularSegments = 14, radialSegments = 8): THREE.BufferGeometry {
  const vecs = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))
  const curve = new THREE.CatmullRomCurve3(vecs)
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false)

  // Taper radius smoothly along the spline u parameter (stored vertex by vertex around frames)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const frames = curve.computeFrenetFrames(tubularSegments, false)
  const vertsPerRing = radialSegments + 1
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    const center = curve.getPointAt(t)
    const r = radiusStart + (radiusEnd - radiusStart) * t
    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j < vertsPerRing; j++) {
      const idx = i * vertsPerRing + j
      if (idx >= pos.count) break
      const ang = (j / radialSegments) * Math.PI * 2
      const sin = Math.sin(ang)
      const cos = -Math.cos(ang)
      pos.setXYZ(
        idx,
        center.x + r * (cos * N.x + sin * B.x),
        center.y + r * (cos * N.y + sin * B.y),
        center.z + r * (cos * N.z + sin * B.z)
      )
    }
  }
  geo.computeVertexNormals()
  return geo
}

function createWingMembranePanelGeometry(
  r0: THREE.Vector3,
  t0: THREE.Vector3,
  r1: THREE.Vector3,
  t1: THREE.Vector3,
  billowZ: number,
  uSegs = 5,
  vSegs = 5
): THREE.BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs
      const a = new THREE.Vector3().lerpVectors(r0, t0, v)
      const b = new THREE.Vector3().lerpVectors(r1, t1, v)
      const p = new THREE.Vector3().lerpVectors(a, b, u)
      p.z -= Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * billowZ
      positions.push(p.x, p.y, p.z)
      uvs.push(u, v)
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * (vSegs + 1) + iv
      const b = (iu + 1) * (vSegs + 1) + iv
      const c = (iu + 1) * (vSegs + 1) + (iv + 1)
      const d = iu * (vSegs + 1) + (iv + 1)
      indices.push(a, b, c, a, c, d)
    }
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function createSculptedFeatherGeometry(length: number, width: number, archY: number, camberZ: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, length, 2, 6)
  // Shift root to y=0 extending toward +Y = length (then rotated cleanly as a fan blade)
  const pos = geo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const yOrig = pos.getY(i) // -length/2 .. +length/2
    const t = (yOrig + length * 0.5) / length // 0 root -> 1 tip
    const newY = t * length
    const zCurve = Math.sin(t * Math.PI) * camberZ - (Math.abs(x) / (width * 0.5)) * (camberZ * 0.45)
    const sweep = t * t * archY
    pos.setXYZ(i, x + sweep, newY, zCurve)
  }
  geo.computeVertexNormals()
  return geo
}

function createStarShape(outerR: number, innerR: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape()
  const step = Math.PI / points
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR
    const a = i * step - Math.PI / 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

export function buildCosmetics3DScene(cosmetics: CosmeticEquip): Cosmetics3DHandle {
  const group = new THREE.Group()
  const headGroup = new THREE.Group()
  const bodyGroup = new THREE.Group()
  const rightArmGroup = new THREE.Group()
  const leftArmGroup = new THREE.Group()
  const rightLegGroup = new THREE.Group()
  const leftLegGroup = new THREE.Group()
  const updaters: Array<(t: number) => void> = []

  const helperKit: MeshHelperKit = {
    createSplineBoneGeometry,
    createWingMembranePanelGeometry,
    createSculptedFeatherGeometry,
    createStarShape,
    getFeatherTexture,
    getDragonMembraneTexture,
    getCyberBladeTexture,
    getGoldFiligreeTexture,
    getObsidianHornTexture,
    getFabricWeaveTexture,
    getTechHullTexture,
    getAmethystBladeTexture
  }

  // ===========================================================================
  // 1. MULTI-JOINTED SCULPTED & TEXTURED 3D WINGS (sweeping toward -Z back!)
  // ===========================================================================
  const wingSpec = WINGS_CATALOG.find((w) => w.id === cosmetics.wingsId)
  if (wingSpec) {
    const wingPivots: Array<{ s: number; inner: THREE.Group; outer: THREE.Group }> = []
    const cyberBlades: Array<{ mesh: THREE.Mesh; baseY: number; idx: number }> = []

    for (const s of [-1, 1]) {
      const innerPivot = new THREE.Group()
      // Local to skin.body (torso spans y=-6..+6, back surface z=-2.0)
      innerPivot.position.set(s * 1.4, 3.6, -2.15)
      innerPivot.rotation.z = s * 0.12

      const outerPivot = new THREE.Group()

      if (buildExtraWings3D(wingSpec, s, innerPivot, outerPivot, helperKit, updaters)) {
        innerPivot.add(outerPivot)
        bodyGroup.add(innerPivot)
        wingPivots.push({ s, inner: innerPivot, outer: outerPivot })
        continue
      }

      if (wingSpec.style === 'liquid-glass') {
        const boneMat = new THREE.MeshStandardMaterial({
          map: getObsidianHornTexture(),
          color: new THREE.Color('#1e1038'),
          roughness: 0.2,
          metalness: 0.85
        })
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: new THREE.Color('#c084fc'),
          emissive: new THREE.Color('#9333ea'),
          emissiveIntensity: 0.42,
          transparent: true,
          opacity: 0.62,
          roughness: 0.08,
          metalness: 0.15,
          side: THREE.DoubleSide
        })
        const dropMat = new THREE.MeshStandardMaterial({
          color: '#f3e8ff',
          emissive: '#d8b4fe',
          emissiveIntensity: 1.0,
          roughness: 0.1
        })

        const elbow = new THREE.Vector3(s * 7.4, 4.1, -0.5)
        innerPivot.add(
          new THREE.Mesh(
            createSplineBoneGeometry([[0, 0, 0], [s * 3.6, 2.2, -0.25], [elbow.x, elbow.y, elbow.z]], 0.56, 0.38),
            boneMat
          )
        )
        innerPivot.add(
          new THREE.Mesh(
            createWingMembranePanelGeometry(
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -5.8, -0.35),
              elbow,
              new THREE.Vector3(s * 6.2, -4.6, -0.45),
              0.8
            ),
            glassMat
          )
        )
        outerPivot.position.copy(elbow)
        const wrist = new THREE.Vector3(s * 3.6, 1.5, -0.2)
        outerPivot.add(
          new THREE.Mesh(createSplineBoneGeometry([[0, 0, 0], [wrist.x, wrist.y, wrist.z]], 0.38, 0.30), boneMat)
        )
        const gDrop = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), dropMat)
        gDrop.position.copy(wrist)
        gDrop.scale.set(0.75, 1.55, 0.75)
        outerPivot.add(gDrop)
        const fingers: THREE.Vector3[] = [
          new THREE.Vector3(s * 12.8, 3.9, -0.4),
          new THREE.Vector3(s * 11.4, -0.4, -0.5),
          new THREE.Vector3(s * 8.4, -4.8, -0.4),
          new THREE.Vector3(s * 3.8, -7.8, -0.3)
        ]
        fingers.forEach((tip, idx) => {
          outerPivot.add(
            new THREE.Mesh(
              createSplineBoneGeometry([[wrist.x, wrist.y, wrist.z], [(wrist.x + tip.x) * 0.52, (wrist.y + tip.y) * 0.5 + 0.5, -0.4], [tip.x, tip.y, tip.z]], 0.24, 0.05),
              boneMat
            )
          )
          const tipDrop = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), dropMat)
          tipDrop.position.copy(tip)
          tipDrop.scale.set(0.7, 1.4, 0.7)
          outerPivot.add(tipDrop)
          const prevEdge = idx === 3 ? new THREE.Vector3(-s * 1.0, -8.4, -0.1) : fingers[idx + 1]
          const prevRoot = idx === 3 ? new THREE.Vector3(0, 0, 0) : wrist
          outerPivot.add(new THREE.Mesh(createWingMembranePanelGeometry(prevRoot, prevEdge, wrist, tip, 0.9), glassMat))
        })
      } else if (wingSpec.style === 'nether-portal') {
        const cryMat = new THREE.MeshStandardMaterial({
          map: getObsidianHornTexture(),
          color: '#2e1065',
          emissive: '#7e22ce',
          emissiveIntensity: 0.45,
          roughness: 0.35,
          metalness: 0.65
        })
        const portalMat = new THREE.MeshStandardMaterial({
          map: getDragonMembraneTexture(),
          color: '#a855f7',
          emissive: '#e879f9',
          emissiveIntensity: 0.85,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide
        })
        const runeMat = new THREE.MeshStandardMaterial({
          color: '#f5d0fe',
          emissive: '#d946ef',
          emissiveIntensity: 1.0
        })
        const elbow = new THREE.Vector3(s * 6.8, 4.4, -0.45)
        innerPivot.add(
          new THREE.Mesh(createSplineBoneGeometry([[0, 0, 0], [s * 3.4, 2.5, -0.2], [elbow.x, elbow.y, elbow.z]], 0.6, 0.42), cryMat)
        )
        innerPivot.add(
          new THREE.Mesh(createWingMembranePanelGeometry(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -5.4, -0.25), elbow, new THREE.Vector3(s * 5.6, -4.4, -0.35), 0.75), portalMat)
        )
        outerPivot.position.copy(elbow)
        const wrist = new THREE.Vector3(s * 3.4, 1.3, -0.2)
        outerPivot.add(new THREE.Mesh(createSplineBoneGeometry([[0, 0, 0], [wrist.x, wrist.y, wrist.z]], 0.42, 0.32), cryMat))
        const portalTips: THREE.Vector3[] = [
          new THREE.Vector3(s * 11.8, 4.2, -0.4),
          new THREE.Vector3(s * 10.6, -0.2, -0.5),
          new THREE.Vector3(s * 7.8, -4.6, -0.4),
          new THREE.Vector3(s * 3.6, -7.2, -0.3)
        ]
        portalTips.forEach((tip, idx) => {
          outerPivot.add(new THREE.Mesh(createSplineBoneGeometry([[wrist.x, wrist.y, wrist.z], [tip.x, tip.y, tip.z]], 0.25, 0.06), cryMat))
          const prevEdge = idx === 3 ? new THREE.Vector3(-s * 0.8, -7.8, -0.1) : portalTips[idx + 1]
          const prevRoot = idx === 3 ? new THREE.Vector3(0, 0, 0) : wrist
          outerPivot.add(new THREE.Mesh(createWingMembranePanelGeometry(prevRoot, prevEdge, wrist, tip, 0.85), portalMat))
        })
        for (let r = 0; r < 3; r++) {
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), runeMat)
          shard.position.set(s * (2.6 + r * 3.1), 1.8 - r * 2.1, -0.9)
          outerPivot.add(shard)
        }
      } else if (wingSpec.style === 'crying-seraph') {
        const obsidianBladeMat = new THREE.MeshStandardMaterial({
          map: getObsidianHornTexture(),
          color: '#3b0764',
          emissive: '#6d28d9',
          emissiveIntensity: 0.35,
          roughness: 0.22,
          metalness: 0.8
        })
        const glassFeatherMat = new THREE.MeshPhysicalMaterial({
          map: getFeatherTexture(),
          color: '#a855f7',
          emissive: '#9333ea',
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.72,
          alphaTest: 0.08,
          side: THREE.DoubleSide,
          roughness: 0.12
        })
        const tearGlowMat = new THREE.MeshStandardMaterial({
          map: getFeatherTexture(),
          color: '#f0abfc',
          emissive: '#c084fc',
          emissiveIntensity: 0.95,
          transparent: true,
          alphaTest: 0.1,
          side: THREE.DoubleSide
        })
        innerPivot.add(
          new THREE.Mesh(createSplineBoneGeometry([[0, 0, 0], [s * 3.8, 2.6, -0.2], [s * 7.4, 3.6, -0.3]], 0.54, 0.38), obsidianBladeMat)
        )
        for (let i = 0; i < 6; i++) {
          const frac = i / 5
          const fMesh = new THREE.Mesh(createSculptedFeatherGeometry(7.2, 1.8, s * 0.65, 0.28), i % 2 === 0 ? glassFeatherMat : obsidianBladeMat)
          fMesh.position.set(s * (1.0 + frac * 5.6), 0.3 + frac * 2.7, -0.25)
          fMesh.rotation.z = s * (Math.PI - (0.52 + frac * 0.44))
          innerPivot.add(fMesh)
        }
        outerPivot.position.set(s * 7.4, 3.6, -0.3)
        outerPivot.add(new THREE.Mesh(createSplineBoneGeometry([[0, 0, 0], [s * 4.2, 1.0, -0.15], [s * 7.0, 0.6, 0]], 0.35, 0.08), obsidianBladeMat))
        for (let i = 0; i < 8; i++) {
          const frac = i / 7
          const len = 7.6 + Math.sin(frac * Math.PI * 0.85) * 3.8
          const pMesh = new THREE.Mesh(createSculptedFeatherGeometry(len, 1.75, s * 0.85, 0.3), i >= 5 ? tearGlowMat : glassFeatherMat)
          pMesh.position.set(s * (frac * 6.0), frac * 0.65, (i % 2) * -0.14)
          pMesh.rotation.z = s * (Math.PI - (0.9 + frac * 0.72))
          outerPivot.add(pMesh)
        }
      } else if (wingSpec.style === 'dragon' || wingSpec.style === 'amethyst') {
        const boneMat = new THREE.MeshStandardMaterial({
          map: getObsidianHornTexture(),
          color: new THREE.Color('#4c1d95'),
          roughness: 0.4,
          metalness: 0.45
        })
        const membraneMat = new THREE.MeshStandardMaterial({
          map: getDragonMembraneTexture(),
          color: new THREE.Color('#a855f7'),
          emissive: new THREE.Color(wingSpec.glowColor),
          emissiveIntensity: 0.25,
          transparent: true,
          opacity: 0.94,
          side: THREE.DoubleSide
        })
        const glowGemMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(wingSpec.glowColor),
          emissive: new THREE.Color(wingSpec.glowColor),
          emissiveIntensity: 0.9,
          roughness: 0.15
        })

        const elbow = new THREE.Vector3(s * 7.2, 3.8, -0.5)
        innerPivot.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [0, 0, 0],
                [s * 3.5, 2.0, -0.2],
                [elbow.x, elbow.y, elbow.z]
              ],
              0.55,
              0.42
            ),
            boneMat
          )
        )
        innerPivot.add(
          new THREE.Mesh(
            createWingMembranePanelGeometry(
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -5.6, -0.3),
              elbow,
              new THREE.Vector3(s * 6.0, -4.6, -0.4),
              0.7
            ),
            membraneMat
          )
        )

        outerPivot.position.copy(elbow)
        const wrist = new THREE.Vector3(s * 3.8, 1.6, -0.2)
        outerPivot.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [0, 0, 0],
                [wrist.x, wrist.y, wrist.z]
              ],
              0.42,
              0.35
            ),
            boneMat
          )
        )
        // Curved thumb claw at wrist
        outerPivot.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [wrist.x, wrist.y, wrist.z],
                [wrist.x + s * 1.1, wrist.y + 1.4, 0.5],
                [wrist.x + s * 1.7, wrist.y + 2.4, 0.9]
              ],
              0.28,
              0.04
            ),
            new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.25, metalness: 0.6 })
          )
        )
        // Glowing joint crystal
        const wristGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), glowGemMat)
        wristGem.position.copy(wrist)
        wristGem.scale.set(0.8, 1.4, 0.8)
        outerPivot.add(wristGem)

        const fingers: THREE.Vector3[] = [
          new THREE.Vector3(s * 12.6, 3.6, -0.4),
          new THREE.Vector3(s * 11.4, -0.6, -0.5),
          new THREE.Vector3(s * 8.6, -4.8, -0.4),
          new THREE.Vector3(s * 4.0, -7.6, -0.3)
        ]

        fingers.forEach((tip, idx) => {
          const midX = (wrist.x + tip.x) * 0.52
          const midY = (wrist.y + tip.y) * 0.48 + 0.5
          outerPivot.add(
            new THREE.Mesh(
              createSplineBoneGeometry(
                [
                  [wrist.x, wrist.y, wrist.z],
                  [midX, midY, -0.4],
                  [tip.x, tip.y, tip.z]
                ],
                0.28,
                0.06
              ),
              boneMat
            )
          )
          const prevEdge = idx === 3 ? new THREE.Vector3(-s * 1.0, -8.4, -0.1) : fingers[idx + 1]
          const prevRoot = idx === 3 ? new THREE.Vector3(0, 0, 0) : wrist
          outerPivot.add(
            new THREE.Mesh(createWingMembranePanelGeometry(prevRoot, prevEdge, wrist, tip, 0.85), membraneMat)
          )
        })
      } else if (wingSpec.style === 'cyber') {
        const pylonMat = new THREE.MeshStandardMaterial({
          map: getTechHullTexture(),
          color: '#475569',
          metalness: 0.75,
          roughness: 0.25
        })
        const coreMat = new THREE.MeshStandardMaterial({
          color: wingSpec.glowColor,
          emissive: wingSpec.glowColor,
          emissiveIntensity: 0.95
        })
        const bladeMat = new THREE.MeshStandardMaterial({
          map: getCyberBladeTexture(),
          color: wingSpec.color,
          emissive: wingSpec.glowColor,
          emissiveIntensity: 0.72,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide
        })

        const pylon = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 10), pylonMat)
        pylon.scale.set(0.85, 1.4, 0.65)
        pylon.position.set(s * 1.1, 0.2, -0.1)
        innerPivot.add(pylon)

        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), coreMat)
        core.scale.set(0.7, 1.35, 0.7)
        core.position.set(s * 1.4, 0.2, -0.45)
        innerPivot.add(core)

        outerPivot.position.set(s * 2.1, 0.6, -0.2)
        for (let i = 0; i < 6; i++) {
          const frac = i / 5
          const len = 11.2 - frac * 3.8
          const h = 1.45 - frac * 0.25
          const bladeGeo = new THREE.PlaneGeometry(len, h, 3, 1)
          const bMesh = new THREE.Mesh(bladeGeo, bladeMat)
          const baseY = 2.4 - frac * 5.8
          bMesh.position.set(s * (len * 0.5 + frac * 1.6), baseY, 0)
          bMesh.rotation.z = s * (0.28 - frac * 0.68)
          outerPivot.add(bMesh)
          cyberBlades.push({ mesh: bMesh, baseY, idx: i })
        }
      } else if (wingSpec.style === 'butterfly') {
        const bMat = new THREE.MeshStandardMaterial({
          map: getButterflyWingTexture(),
          color: '#ffffff',
          emissive: '#a855f7',
          emissiveIntensity: 0.42,
          transparent: true,
          alphaTest: 0.1,
          side: THREE.DoubleSide
        })
        const veinMat = new THREE.MeshStandardMaterial({
          color: '#facc15',
          emissive: '#f59e0b',
          emissiveIntensity: 0.55
        })
        const upper = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 9.2, 4, 4), bMat)
        upper.position.set(s * 6.0, 2.2, 0)
        upper.rotation.z = s * 0.18
        if (s < 0) upper.rotation.y = Math.PI
        innerPivot.add(upper)

        const lower = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 7.6, 3, 3), bMat)
        lower.position.set(s * 4.4, -4.4, -0.15)
        lower.rotation.z = s * -0.45
        if (s < 0) lower.rotation.y = Math.PI
        innerPivot.add(lower)

        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), veinMat)
        gem.position.set(s * 1.6, 0.2, -0.2)
        innerPivot.add(gem)
      } else if (wingSpec.style === 'tentacles') {
        const tentMat = new THREE.MeshStandardMaterial({
          map: getObsidianHornTexture(),
          color: '#4c1d95',
          emissive: '#7e22ce',
          emissiveIntensity: 0.45,
          roughness: 0.35
        })
        const tipMat = new THREE.MeshStandardMaterial({
          color: '#f0abfc',
          emissive: '#e879f9',
          emissiveIntensity: 0.95
        })
        for (let i = 0; i < 3; i++) {
          const yOff = 1.8 - i * 3.1
          const tentGeo = createSplineBoneGeometry(
            [
              [0, yOff, 0],
              [s * (4.2 + i * 0.6), yOff + 1.4 - i * 0.8, -1.6],
              [s * (8.4 + i * 0.5), yOff - 1.2 + i * 0.9, -2.8],
              [s * (11.2 - i * 0.7), yOff + 2.2 - i * 1.4, -1.9]
            ],
            0.78 - i * 0.1,
            0.12,
            16,
            8
          )
          const tMesh = new THREE.Mesh(tentGeo, tentMat)
          innerPivot.add(tMesh)
          const tipOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), tipMat)
          tipOrb.position.set(s * (11.2 - i * 0.7), yOff + 2.2 - i * 1.4, -1.9)
          innerPivot.add(tipOrb)
        }
      } else {
        // Sculpted Feathered Wings: Seraphim, Crystal Prism, Inferno Phoenix
        const featherMat = new THREE.MeshStandardMaterial({
          map: getFeatherTexture(),
          color: new THREE.Color(wingSpec.color),
          emissive: new THREE.Color(wingSpec.glowColor),
          emissiveIntensity: 0.22,
          transparent: true,
          alphaTest: 0.12,
          side: THREE.DoubleSide,
          roughness: 0.35
        })
        const tipGlowMat = new THREE.MeshStandardMaterial({
          map: getFeatherTexture(),
          color: new THREE.Color(wingSpec.glowColor),
          emissive: new THREE.Color(wingSpec.glowColor),
          emissiveIntensity: 0.78,
          transparent: true,
          alphaTest: 0.12,
          side: THREE.DoubleSide
        })
        const archMat = new THREE.MeshStandardMaterial({
          map: getGoldFiligreeTexture(),
          color: new THREE.Color(wingSpec.glowColor),
          metalness: 0.65,
          roughness: 0.25
        })

        innerPivot.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [0, 0, 0],
                [s * 3.6, 2.4, -0.2],
                [s * 7.2, 3.4, -0.3]
              ],
              0.52,
              0.36
            ),
            archMat
          )
        )

        // 7 Inner Secondary Feathers + 4 Covert Feathers
        for (let i = 0; i < 7; i++) {
          const frac = i / 6
          const fMesh = new THREE.Mesh(createSculptedFeatherGeometry(7.0, 1.85, s * 0.6, 0.3), featherMat)
          fMesh.position.set(s * (1.0 + frac * 5.6), 0.3 + frac * 2.6, -0.2)
          fMesh.rotation.z = s * (Math.PI - (0.55 + frac * 0.42))
          innerPivot.add(fMesh)
        }
        for (let i = 0; i < 4; i++) {
          const frac = i / 3
          const cMesh = new THREE.Mesh(createSculptedFeatherGeometry(4.2, 1.55, s * 0.4, 0.2), tipGlowMat)
          cMesh.position.set(s * (0.9 + frac * 4.8), 0.6 + frac * 2.4, -0.45)
          cMesh.rotation.z = s * (Math.PI - (0.62 + frac * 0.38))
          innerPivot.add(cMesh)
        }

        // Articulated Outer Joint with 8 long fanning primary feathers
        outerPivot.position.set(s * 7.2, 3.4, -0.3)
        outerPivot.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [0, 0, 0],
                [s * 4.0, 0.9, -0.15],
                [s * 6.8, 0.5, 0]
              ],
              0.34,
              0.08
            ),
            archMat
          )
        )

        for (let i = 0; i < 8; i++) {
          const frac = i / 7
          const len = 7.4 + Math.sin(frac * Math.PI * 0.85) * 3.6
          const isTip = i >= 5
          const pMesh = new THREE.Mesh(
            createSculptedFeatherGeometry(len, 1.72, s * 0.85, 0.32),
            isTip ? tipGlowMat : featherMat
          )
          pMesh.position.set(s * (frac * 5.8), frac * 0.6, (i % 2) * -0.12)
          pMesh.rotation.z = s * (Math.PI - (0.92 + frac * 0.72))
          outerPivot.add(pMesh)
        }
      }

      innerPivot.add(outerPivot)
      bodyGroup.add(innerPivot)
      wingPivots.push({ s, inner: innerPivot, outer: outerPivot })
    }

    updaters.push((t) => {
      const inner = Math.sin(t * 2.7) * 0.24
      const outer = Math.sin(t * 2.7 - 0.72) * 0.22
      for (const wp of wingPivots) {
        wp.inner.rotation.y = wp.s * (0.42 + inner)
        wp.outer.rotation.y = wp.s * outer
      }
      for (const cb of cyberBlades) {
        cb.mesh.position.y = cb.baseY + Math.sin(t * 4.2 + cb.idx * 0.7) * 0.26
      }
    })
  }

  // ===========================================================================
  // 2. SCULPTED 3D HALO / CROWN / CURVED SPLINE HORNS / CAT EARS (local to skin.head: y=0 neck .. y=8 top)
  // ===========================================================================
  const haloSpec = HALO_CATALOG.find((h) => h.id === cosmetics.haloId)
  if (haloSpec) {
    if (haloSpec.style === 'thasup') {
      // Sculpted 3D tha Supreme Deep Royal Purple Crescent Horns + Tilted Yellow Oval Halo
      const thasupHornMat = new THREE.MeshStandardMaterial({
        map: getThasupHornTexture(),
        color: '#7e22ce',
        emissive: '#4c1d95',
        emissiveIntensity: 0.42,
        roughness: 0.24,
        metalness: 0.14
      })
      const collarMat = new THREE.MeshStandardMaterial({
        color: '#2e0854',
        roughness: 0.55
      })

      for (const s of [-1, 1]) {
        const collar = new THREE.Mesh(new THREE.SphereGeometry(1.14, 12, 8), collarMat)
        collar.scale.set(1.0, 0.45, 1.0)
        collar.position.set(s * 2.6, 7.3, 0.6)
        headGroup.add(collar)

        const hornPts: [number, number, number][] = [
          [s * 2.6, 7.3, 0.6],
          [s * 3.7, 7.9, 0.8],
          [s * 4.7, 8.8, 0.8],
          [s * 5.3, 9.9, 0.6],
          [s * 5.4, 11.1, 0.3],
          [s * 4.8, 12.2, 0.1],
          [s * 4.0, 13.0, 0.0]
        ]
        headGroup.add(new THREE.Mesh(createSplineBoneGeometry(hornPts, 1.08, 0.07, 18, 12), thasupHornMat))
      }

      const thasupHaloGroup = new THREE.Group()
      thasupHaloGroup.position.set(0, 12.4, 0.3)
      thasupHaloGroup.scale.set(1.08, 1.0, 0.88)

      const haloOuterMat = new THREE.MeshStandardMaterial({
        map: getThasupHaloTexture(),
        color: '#fef08a',
        emissive: '#facc15',
        emissiveIntensity: 0.88,
        roughness: 0.18
      })
      const haloCoreMat = new THREE.MeshStandardMaterial({
        color: '#fefce8',
        emissive: '#fef08a',
        emissiveIntensity: 1.0
      })

      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.46, 18, 48), haloOuterMat)
      haloRing.rotation.x = Math.PI / 2
      const haloCore = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.22, 12, 42), haloCoreMat)
      haloCore.rotation.x = Math.PI / 2
      thasupHaloGroup.add(haloRing, haloCore)
      headGroup.add(thasupHaloGroup)

      updaters.push((t) => {
        thasupHaloGroup.position.y = 12.4 + Math.sin(t * 2.6) * 0.35
        thasupHaloGroup.rotation.z = 0.165 + Math.sin(t * 1.8) * 0.045
      })
    } else if (haloSpec.style === 'crown') {
      const crownGroup = new THREE.Group()
      crownGroup.position.set(0, 8.1, 0)

      const goldMat = new THREE.MeshStandardMaterial({
        map: getGoldFiligreeTexture(),
        color: '#facc15',
        metalness: 0.7,
        roughness: 0.22
      })
      const velvetMat = new THREE.MeshStandardMaterial({
        map: getFabricWeaveTexture(),
        color: '#9f1239',
        roughness: 0.75
      })

      const cap = new THREE.Mesh(new THREE.SphereGeometry(3.8, 16, 10), velvetMat)
      cap.scale.set(1, 0.35, 1)
      cap.position.y = 0.65
      crownGroup.add(cap)

      const rim = new THREE.Mesh(new THREE.TorusGeometry(4.35, 0.34, 12, 32), goldMat)
      rim.rotation.x = Math.PI / 2
      crownGroup.add(rim)

      const band = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 4.35, 1.45, 16, 1, true), goldMat)
      band.position.y = 0.72
      crownGroup.add(band)

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8
        const cx = Math.cos(a)
        const cz = Math.sin(a)
        const spireH = i % 2 === 0 ? 2.25 : 1.55

        const spire = new THREE.Mesh(new THREE.ConeGeometry(0.62, spireH, 6), goldMat)
        spire.position.set(cx * 4.55, 1.42 + spireH * 0.5, cz * 4.55)
        crownGroup.add(spire)

        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), goldMat)
        pearl.position.set(cx * 4.55, 1.48 + spireH, cz * 4.55)
        crownGroup.add(pearl)

        const isRuby = i % 2 === 0
        const gemMat = new THREE.MeshStandardMaterial({
          color: isRuby ? '#f43f5e' : '#38bdf8',
          emissive: isRuby ? '#f43f5e' : '#38bdf8',
          emissiveIntensity: 0.85,
          roughness: 0.1
        })
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), gemMat)
        gem.scale.set(0.85, 1.35, 0.85)
        gem.position.set(cx * 4.72, 0.75, cz * 4.72)
        crownGroup.add(gem)
      }

      headGroup.add(crownGroup)
    } else if (haloSpec.style === 'horns') {
      const hornMat = new THREE.MeshStandardMaterial({
        map: getObsidianHornTexture(),
        color: '#881337',
        emissive: '#f43f5e',
        emissiveIntensity: 0.28,
        roughness: 0.35
      })
      const tipMat = new THREE.MeshStandardMaterial({
        color: '#fda4af',
        emissive: '#f43f5e',
        emissiveIntensity: 0.85
      })

      for (const s of [-1, 1]) {
        const hornPts: [number, number, number][] = [
          [s * 2.5, 7.0, 1.9],
          [s * 3.8, 8.0, 1.7],
          [s * 5.0, 9.2, 0.9],
          [s * 5.6, 10.7, -0.3],
          [s * 5.3, 12.2, -1.6],
          [s * 4.2, 13.6, -2.4]
        ]
        headGroup.add(new THREE.Mesh(createSplineBoneGeometry(hornPts, 0.98, 0.14, 18, 10), hornMat))
        headGroup.add(new THREE.Mesh(createSplineBoneGeometry(hornPts.slice(3), 0.56, 0.08, 10, 8), tipMat))
      }
    } else if (haloSpec.style === 'ears') {
      const outerMat = new THREE.MeshStandardMaterial({
        map: getFabricWeaveTexture(),
        color: '#1e1b4b',
        roughness: 0.6
      })
      const innerMat = new THREE.MeshStandardMaterial({
        color: '#f472b6',
        emissive: '#ec4899',
        emissiveIntensity: 0.85,
        side: THREE.DoubleSide
      })

      const rightEarGroup = new THREE.Group()
      for (const s of [-1, 1]) {
        const ear = new THREE.Group()
        ear.position.set(s * 2.65, 7.8, 0.8)
        ear.rotation.z = -s * 0.24
        const shell = new THREE.Mesh(new THREE.ConeGeometry(1.45, 3.6, 5), outerMat)
        shell.position.y = 1.65
        ear.add(shell)

        const innerTri = new THREE.Mesh(new THREE.ConeGeometry(0.88, 2.5, 3), innerMat)
        innerTri.position.set(0, 1.45, 0.52)
        ear.add(innerTri)

        headGroup.add(ear)
        if (s > 0) {
          rightEarGroup.add(ear)
          headGroup.add(rightEarGroup)
        }
      }
      updaters.push((t) => {
        rightEarGroup.rotation.z = Math.sin(t * 2.4) * 0.06
      })
    } else if (haloSpec.style === 'orbit') {
      const orbitGroup = new THREE.Group()
      orbitGroup.position.set(0, 11.1, 0)
      const ringA = new THREE.Group()
      ringA.rotation.z = 0.28
      const ringMatA = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.95
      })
      ringA.add(new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.3, 14, 42), ringMatA))
      ringA.children[0].rotation.x = Math.PI / 2

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2
        const qGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), ringMatA)
        qGem.scale.set(0.75, 1.4, 0.75)
        qGem.position.set(Math.cos(a) * 5.2, 0, Math.sin(a) * 5.2)
        ringA.add(qGem)
      }

      const ringB = new THREE.Group()
      ringB.rotation.x = -0.36
      const ringMatB = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#a855f7',
        emissiveIntensity: 0.9
      })
      const rBMesh = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.22, 12, 36), ringMatB)
      rBMesh.rotation.x = Math.PI / 2
      ringB.add(rBMesh)

      orbitGroup.add(ringA, ringB)
      headGroup.add(orbitGroup)
      updaters.push((t) => {
        orbitGroup.position.y = 11.1 + Math.sin(t * 3.0) * 0.4
        ringA.rotation.y = t * 1.25
        ringB.rotation.y = -t * 0.95
      })
    } else if (buildExtraHalos3D(haloSpec, headGroup, helperKit, updaters)) {
      // handled by sculpted extra halos/masks module
    } else if (haloSpec.style === 'kitsune') {
      const kGroup = new THREE.Group()
      kGroup.position.set(3.1, 7.5, 2.8)
      kGroup.rotation.set(-0.24, 0.36, -0.22)
      const porcelain = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.22 })
      const violetGlow = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.9 })
      const crimsonMark = new THREE.MeshStandardMaterial({ color: '#e11d48', emissive: '#f43f5e', emissiveIntensity: 0.55 })
      const darkMat = new THREE.MeshStandardMaterial({ color: '#181028', roughness: 0.28 })
      const goldMat = new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#facc15', metalness: 0.8 })

      const face = new THREE.Mesh(new THREE.SphereGeometry(2.35, 16, 14), porcelain)
      face.scale.set(1.06, 0.92, 0.44)
      kGroup.add(face)
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.96, 1.85, 6), porcelain)
      snout.rotation.x = Math.PI / 2
      snout.position.set(0, -0.62, 1.05)
      kGroup.add(snout)
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), darkMat)
      nose.position.set(0, -0.62, 1.95)
      kGroup.add(nose)
      const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), violetGlow)
      crest.scale.set(0.8, 1.35, 0.45)
      crest.position.set(0, 1.15, 0.98)
      kGroup.add(crest)
      for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.25, 5), porcelain)
        ear.position.set(s * 1.28, 2.25, 0.05)
        ear.rotation.z = s * -0.22
        kGroup.add(ear)
        const earTip = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.85, 5), violetGlow)
        earTip.position.set(s * 1.44, 3.05, 0.05)
        earTip.rotation.z = s * -0.22
        kGroup.add(earTip)
        const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.45, 4), violetGlow)
        innerEar.position.set(s * 1.26, 2.15, 0.24)
        innerEar.rotation.z = s * -0.22
        kGroup.add(innerEar)
        const eyeSlit = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.24, 0.25), darkMat)
        eyeSlit.position.set(s * 0.78, 0.24, 0.96)
        eyeSlit.rotation.z = s * 0.24
        kGroup.add(eyeSlit)
        const whisker = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.18), crimsonMark)
        whisker.position.set(s * 1.18, -0.45, 0.85)
        whisker.rotation.z = s * -0.18
        kGroup.add(whisker)
        const cordGem = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), goldMat)
        cordGem.position.set(s * 2.1, -0.1, -0.1)
        kGroup.add(cordGem)
      }
      headGroup.add(kGroup)
      updaters.push((t) => {
        kGroup.rotation.z = -0.22 + Math.sin(t * 2.1) * 0.03
      })
    } else if (haloSpec.style === 'visor') {
      const vGroup = new THREE.Group()
      vGroup.position.set(0, 4.15, 0.1)
      const glassMat = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.72,
        transparent: true,
        opacity: 0.78,
        roughness: 0.08
      })
      const podMat = new THREE.MeshStandardMaterial({ map: getTechHullTexture(), color: '#334155', metalness: 0.85, roughness: 0.2 })
      const scanMat = new THREE.MeshStandardMaterial({ color: '#e879f9', emissive: '#d946ef', emissiveIntensity: 1.0 })

      const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.15, 0.45), glassMat)
      frontPlate.position.set(0, 0, 4.25)
      vGroup.add(frontPlate)

      const scanBar = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 0.18), scanMat)
      scanBar.position.set(0, 0, 4.5)
      vGroup.add(scanBar)

      for (const s of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.3, 6.2), podMat)
        arm.position.set(s * 4.25, 0, 1.3)
        vGroup.add(arm)
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 12), podMat)
        pod.rotation.z = Math.PI / 2
        pod.position.set(s * 4.42, 0, 2.2)
        vGroup.add(pod)
      }
      headGroup.add(vGroup)
      updaters.push((t) => {
        scanBar.position.y = Math.sin(t * 4.2) * 0.65
      })
    } else if (haloSpec.style === 'amethyst-crown') {
      const amGroup = new THREE.Group()
      amGroup.position.set(0, 10.9, 0)
      const ringMat = new THREE.MeshStandardMaterial({
        color: '#9333ea',
        emissive: '#a855f7',
        emissiveIntensity: 0.9
      })
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.36, 16, 48), ringMat)
      rMesh.rotation.x = Math.PI / 2
      amGroup.add(rMesh)
      const crystalMat = new THREE.MeshStandardMaterial({
        color: '#e9d5ff',
        emissive: '#c084fc',
        emissiveIntensity: 0.95
      })
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), crystalMat)
        shard.scale.set(0.7, 1.55, 0.7)
        shard.position.set(Math.cos(a) * 5.2, 0.45, Math.sin(a) * 5.2)
        amGroup.add(shard)
      }
      headGroup.add(amGroup)
      updaters.push((t) => {
        amGroup.position.y = 10.9 + Math.sin(t * 2.8) * 0.4
        amGroup.rotation.y = t * 0.8
      })
    } else {
      // Smooth Luminous Torus Ring + Inner Core + 4 Floating Runes
      const haloGroup = new THREE.Group()
      haloGroup.position.set(0, 11.1, 0)
      const outerMat = new THREE.MeshStandardMaterial({
        color: '#a855f7',
        emissive: haloSpec.color,
        emissiveIntensity: 0.85,
        roughness: 0.2
      })
      const coreMat = new THREE.MeshStandardMaterial({
        color: '#f5f3ff',
        emissive: '#e9d5ff',
        emissiveIntensity: 1.0
      })
      const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.38, 16, 48), outerMat)
      outerTorus.rotation.x = Math.PI / 2
      const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.16, 12, 42), coreMat)
      innerTorus.rotation.x = Math.PI / 2
      haloGroup.add(outerTorus, innerTorus)

      const runeMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#38bdf8',
        emissiveIntensity: 0.95
      })
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2
        const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), runeMat)
        rune.scale.set(0.75, 1.4, 0.75)
        rune.position.set(Math.cos(a) * 5.4, 0, Math.sin(a) * 5.4)
        haloGroup.add(rune)
      }

      headGroup.add(haloGroup)
      updaters.push((t) => {
        haloGroup.position.y = 11.1 + Math.sin(t * 2.8) * 0.45
        haloGroup.rotation.y = t * 0.72
      })
    }
  }

  // ===========================================================================
  // 3. WOVEN 3D BANDANA WITH KNOT, METAL PLATE & FLUTTERING TAILS (local to skin.head)
  // ===========================================================================
  const bandanaSpec = BANDANA_CATALOG.find((b) => b.id === cosmetics.bandanaId)
  if (bandanaSpec) {
    const bandGroup = new THREE.Group()
    bandGroup.position.set(0, 5.7, 0)

    const clothMat = new THREE.MeshStandardMaterial({
      map: getFabricWeaveTexture(),
      color: new THREE.Color(bandanaSpec.color),
      roughness: 0.7
    })
    const stripGeoF = new THREE.BoxGeometry(8.5, 1.5, 0.45)
    const fStrip = new THREE.Mesh(stripGeoF, clothMat)
    fStrip.position.z = 4.18
    const bStrip = new THREE.Mesh(stripGeoF, clothMat)
    bStrip.position.z = -4.18
    const stripGeoS = new THREE.BoxGeometry(0.45, 1.5, 8.5)
    const lStrip = new THREE.Mesh(stripGeoS, clothMat)
    lStrip.position.x = 4.18
    const rStrip = new THREE.Mesh(stripGeoS, clothMat)
    rStrip.position.x = -4.18
    bandGroup.add(fStrip, bStrip, lStrip, rStrip)

    // Engraved metallic forehead plate + glowing central diamond crystal
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 1.25, 0.35),
      new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#e2e8f0', metalness: 0.8, roughness: 0.2 })
    )
    plate.position.set(0, 0, 4.4)
    bandGroup.add(plate)

    const jewel = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.48, 0),
      new THREE.MeshStandardMaterial({
        color: bandanaSpec.accentColor,
        emissive: bandanaSpec.accentColor,
        emissiveIntensity: 0.95
      })
    )
    jewel.scale.set(0.85, 1.0, 0.5)
    jewel.position.set(0, 0, 4.58)
    bandGroup.add(jewel)

    // Rounded back knot + twin trailing cloth tails
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 10), clothMat)
    knot.position.set(0, 0, -4.5)
    bandGroup.add(knot)

    const tailPivots: THREE.Mesh[] = []
    for (const s of [-1, 1]) {
      const tailGeo = createSplineBoneGeometry(
        [
          [s * 0.4, 0, -4.6],
          [s * 1.1, -2.0, -5.3],
          [s * 1.8, -4.4, -5.9],
          [s * 2.1, -6.2, -6.2]
        ],
        0.42,
        0.06,
        12,
        6
      )
      const tail = new THREE.Mesh(tailGeo, clothMat)
      bandGroup.add(tail)
      tailPivots.push(tail)
    }

    buildExtraBandanaDetails(bandanaSpec, bandGroup, helperKit)
    headGroup.add(bandGroup)
    updaters.push((t) => {
      tailPivots.forEach((tail, idx) => {
        tail.rotation.y = Math.sin(t * 4.6 + idx) * 0.08
      })
    })
  }

  // ===========================================================================
  // 4. HIGH-DETAIL SCULPTED & TEXTURED 3D PETS (hover beside right shoulder)
  // ===========================================================================
  const petSpec = PET_CATALOG.find((p) => p.id === cosmetics.petId)
  if (petSpec) {
    const petRoot = new THREE.Group()
    petRoot.position.set(-10.5, 6.2, 1.4)

    if (buildExtraPets3D(petSpec, petRoot, helperKit, updaters)) {
      // handled by extra 3D pets module
    } else if (petSpec.style === 'axolotl') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: '#e9d5ff', emissive: '#a855f7', emissiveIntensity: 0.28, roughness: 0.35 })
      const gillMat = new THREE.MeshStandardMaterial({ color: '#f472b6', emissive: '#d946ef', emissiveIntensity: 0.65 })
      const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1 })

      const torso = new THREE.Mesh(new THREE.SphereGeometry(1.65, 14, 12), bodyMat)
      torso.scale.set(0.95, 0.78, 1.45)
      petRoot.add(torso)
      const head = new THREE.Mesh(new THREE.SphereGeometry(1.75, 14, 12), bodyMat)
      head.scale.set(1.18, 0.88, 0.98)
      head.position.set(0, 0.45, 2.15)
      petRoot.add(head)
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), eyeMat)
        eye.position.set(s * 0.95, 0.65, 3.55)
        petRoot.add(eye)
        for (let g = 0; g < 3; g++) {
          const gill = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.35, 5), gillMat)
          gill.position.set(s * 2.25, 0.15 + (g - 1) * 0.58, 2.0)
          gill.rotation.z = s * (-1.35 + (g - 1) * 0.32)
          petRoot.add(gill)
        }
        for (const zOff of [-0.9, 0.9]) {
          const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.6, 4, 8), bodyMat)
          leg.position.set(s * 1.4, -1.05, zOff)
          leg.rotation.z = s * 0.4
          petRoot.add(leg)
        }
      }
      const tailGroup = new THREE.Group()
      tailGroup.position.set(0, 0, -2.0)
      const tailCone = new THREE.Mesh(new THREE.ConeGeometry(0.85, 3.2, 8), bodyMat)
      tailCone.rotation.x = -Math.PI / 2
      tailCone.position.z = -1.4
      const fin = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 3.0), gillMat)
      fin.rotation.y = Math.PI / 2
      fin.position.set(0, 0.35, -1.4)
      tailGroup.add(tailCone, fin)
      petRoot.add(tailGroup)
      updaters.push((t) => {
        tailGroup.rotation.y = Math.sin(t * 5.2) * 0.35
      })
    } else if (petSpec.style === 'phoenix') {
      const fireMat = new THREE.MeshStandardMaterial({ color: '#f43f5e', emissive: '#e11d48', emissiveIntensity: 0.72 })
      const goldMat = new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.75 })
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.55, 14, 12), fireMat)
      body.scale.set(0.85, 0.9, 1.45)
      petRoot.add(body)
      const head = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), fireMat)
      head.position.set(0, 1.35, 1.55)
      petRoot.add(head)
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.9, 5), goldMat)
      beak.rotation.x = Math.PI / 2
      beak.position.set(0, 1.3, 2.75)
      petRoot.add(beak)
      for (let i = 0; i < 3; i++) {
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 4), goldMat)
        crest.position.set((i - 1) * 0.3, 2.35, 1.2 - i * 0.15)
        crest.rotation.x = -0.55
        petRoot.add(crest)
        const tailPlume = new THREE.Mesh(createSculptedFeatherGeometry(4.2, 0.95, 0.3, 0.25), goldMat)
        tailPlume.position.set((i - 1) * 0.55, 0.2, -1.8)
        tailPlume.rotation.x = -Math.PI / 2.2
        petRoot.add(tailPlume)
      }
      const pWings: Array<{ s: number; m: THREE.Mesh }> = []
      for (const s of [-1, 1]) {
        const pw = new THREE.Mesh(createSculptedFeatherGeometry(4.6, 1.85, s * 0.4, 0.25), goldMat)
        pw.position.set(s * 1.0, 0.65, 0.2)
        pw.rotation.z = s * -1.25
        pw.rotation.y = s * 0.25
        petRoot.add(pw)
        pWings.push({ s, m: pw })
      }
      updaters.push((t) => {
        const fl = Math.sin(t * 11.0) * 0.45
        for (const pw of pWings) pw.m.rotation.z = pw.s * (-1.25 + fl)
      })
    } else if (petSpec.style === 'obsidian-cube') {
      const blockMat = new THREE.MeshStandardMaterial({
        map: getObsidianBlockPetTexture(),
        color: '#ffffff',
        emissive: '#7e22ce',
        emissiveIntensity: 0.35,
        roughness: 0.25
      })
      const cube = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.6, 3.6), blockMat)
      cube.rotation.set(0.24, 0.5, -0.18)
      petRoot.add(cube)

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#a855f7',
        emissiveIntensity: 0.9
      })
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.16, 10, 32), ringMat)
      ring.rotation.x = Math.PI / 2.2
      petRoot.add(ring)

      const shards: THREE.Mesh[] = []
      const shardMat = new THREE.MeshStandardMaterial({
        color: '#f0abfc',
        emissive: '#d946ef',
        emissiveIntensity: 0.95
      })
      for (let i = 0; i < 3; i++) {
        const sMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), shardMat)
        sMesh.scale.set(0.75, 1.35, 0.75)
        petRoot.add(sMesh)
        shards.push(sMesh)
      }

      updaters.push((t) => {
        cube.rotation.y = t * 0.85
        ring.rotation.z = t * 1.2
        shards.forEach((sMesh, i) => {
          const a = t * 2.2 + (i * Math.PI * 2) / 3
          sMesh.position.set(Math.cos(a) * 3.8, Math.sin(t * 3.4 + i) * 0.75, Math.sin(a) * 3.8)
        })
      })
    } else if (petSpec.style === 'dragon') {
      const scaleMat = new THREE.MeshStandardMaterial({
        map: getDragonMembraneTexture(),
        color: '#6d28d9',
        roughness: 0.4
      })
      const hornMat = new THREE.MeshStandardMaterial({ map: getObsidianHornTexture(), color: '#581c87' })
      const cyanGlow = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#22d3ee',
        emissiveIntensity: 0.95
      })
      const memMat = new THREE.MeshStandardMaterial({
        map: getDragonMembraneTexture(),
        color: '#8b5cf6',
        emissive: '#22d3ee',
        emissiveIntensity: 0.25,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide
      })

      const torso = new THREE.Mesh(new THREE.SphereGeometry(1.9, 14, 12), scaleMat)
      torso.scale.set(0.92, 0.78, 1.35)
      petRoot.add(torso)

      // Curved neck & head/snout
      petRoot.add(
        new THREE.Mesh(
          createSplineBoneGeometry(
            [
              [0, 0.2, 1.6],
              [0, 1.0, 2.7],
              [0, 1.7, 3.5]
            ],
            1.05,
            0.82
          ),
          scaleMat
        )
      )
      const skull = new THREE.Mesh(new THREE.SphereGeometry(1.4, 12, 10), scaleMat)
      skull.scale.set(0.95, 0.82, 1.1)
      skull.position.set(0, 1.9, 4.0)
      petRoot.add(skull)

      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.92, 10, 8), scaleMat)
      snout.scale.set(0.88, 0.65, 1.2)
      snout.position.set(0, 1.7, 5.4)
      petRoot.add(snout)

      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), cyanGlow)
        eye.position.set(s * 1.15, 2.05, 4.55)
        petRoot.add(eye)
        petRoot.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [s * 0.8, 2.6, 3.6],
                [s * 1.25, 3.5, 2.7],
                [s * 1.5, 4.1, 1.6]
              ],
              0.35,
              0.06
            ),
            hornMat
          )
        )
      }

      // Dorsal spine gems + wagging tail
      const spineGemMat = new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#a855f7',
        emissiveIntensity: 0.9
      })
      for (let i = 0; i < 4; i++) {
        const dGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), spineGemMat)
        dGem.scale.set(0.65, 1.4, 0.9)
        dGem.position.set(0, 1.55 - Math.abs(i - 1.5) * 0.15, 1.6 - i * 1.1)
        petRoot.add(dGem)
      }

      const tail = new THREE.Mesh(
        createSplineBoneGeometry(
          [
            [0, 0, -2.3],
            [0.3, -0.2, -3.9],
            [-0.2, 0.1, -5.6],
            [0, 0.3, -7.2]
          ],
          0.95,
          0.12
        ),
        scaleMat
      )
      const tailSpade = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), cyanGlow)
      tailSpade.scale.set(0.6, 0.5, 1.5)
      tailSpade.position.set(0, 0.3, -7.3)
      const tailGroup = new THREE.Group()
      tailGroup.add(tail, tailSpade)
      petRoot.add(tailGroup)

      const petWings: Array<{ s: number; g: THREE.Group }> = []
      for (const s of [-1, 1]) {
        const wg = new THREE.Group()
        wg.position.set(s * 1.4, 0.7, 0.3)
        wg.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [0, 0, 0],
                [s * 2.8, 1.3, 0.2],
                [s * 5.6, 0.7, -0.3]
              ],
              0.28,
              0.08
            ),
            hornMat
          )
        )
        wg.add(
          new THREE.Mesh(
            createWingMembranePanelGeometry(
              new THREE.Vector3(0, 0, 0),
              new THREE.Vector3(0, -0.3, -2.8),
              new THREE.Vector3(s * 2.8, 1.3, 0.2),
              new THREE.Vector3(s * 5.6, 0.7, -2.4),
              0.4
            ),
            memMat
          )
        )
        petRoot.add(wg)
        petWings.push({ s, g: wg })
      }

      updaters.push((t) => {
        const flap = Math.sin(t * 8.5) * 0.48
        for (const pw of petWings) {
          pw.g.rotation.z = pw.s * (0.14 + flap)
        }
        tailGroup.rotation.y = Math.sin(t * 4.2) * 0.18
      })
    } else if (petSpec.style === 'drone') {
      const hullMat = new THREE.MeshStandardMaterial({
        map: getTechHullTexture(),
        color: '#e2e8f0',
        metalness: 0.75,
        roughness: 0.22
      })
      const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.4, metalness: 0.7 })
      const cyanGlow = new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#22d3ee',
        emissiveIntensity: 0.95
      })
      const bladeMat = new THREE.MeshStandardMaterial({
        map: getCyberBladeTexture(),
        color: '#38bdf8',
        emissive: '#22d3ee',
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide
      })

      petRoot.add(new THREE.Mesh(new THREE.SphereGeometry(2.4, 18, 16), hullMat))
      const band = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.42, 10, 28), darkMat)
      band.rotation.x = Math.PI / 2
      petRoot.add(band)

      const eyeGroup = new THREE.Group()
      const eyeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 10), cyanGlow)
      eyeSphere.scale.set(1.0, 0.75, 0.5)
      eyeSphere.position.set(0, 0.1, 2.38)
      eyeGroup.add(eyeSphere)
      petRoot.add(eyeGroup)

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 1.6, 8), hullMat)
      mast.position.set(0, 3.0, -0.3)
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), cyanGlow)
      beacon.position.set(0, 3.85, -0.3)
      petRoot.add(mast, beacon)

      const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 0.9, 10), darkMat)
      thruster.position.set(0, -2.5, 0)
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: '#8b5cf6', emissive: '#8b5cf6', emissiveIntensity: 0.95, transparent: true, opacity: 0.85 })
      )
      flame.rotation.x = Math.PI
      flame.position.set(0, -3.5, 0)
      petRoot.add(thruster, flame)

      for (const s of [-1, 1]) {
        const winglet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.25), bladeMat)
        winglet.position.set(s * 3.4, 0.2, -0.6)
        winglet.rotation.z = s * 0.35
        winglet.rotation.y = s * -0.35
        petRoot.add(winglet)
      }

      const gyro = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.19, 10, 32), cyanGlow)
      gyro.rotation.x = Math.PI / 2 + 0.32
      petRoot.add(gyro)

      updaters.push((t) => {
        eyeGroup.position.x = Math.sin(t * 2.2) * 0.52
        gyro.rotation.y = t * 1.9
        flame.scale.y = 0.85 + Math.sin(t * 16) * 0.3
      })
    } else if (petSpec.style === 'ghost') {
      const ghostMat = new THREE.MeshStandardMaterial({
        map: getFabricWeaveTexture(),
        color: '#c084fc',
        emissive: '#a855f7',
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide
      })
      const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1 })
      const sparkleMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.0 })

      const head = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 12), ghostMat)
      head.position.set(0, 1.3, 0)
      petRoot.add(head)

      const skirtGeo = new THREE.CylinderGeometry(1.85, 2.85, 3.8, 16, 4, true)
      const pos = skirtGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i)
        if (y < 0) {
          const a = Math.atan2(pos.getZ(i), pos.getX(i))
          pos.setY(i, y + Math.sin(a * 4) * 0.42 * (-y / 1.9))
        }
      }
      skirtGeo.computeVertexNormals()
      const cloak = new THREE.Mesh(skirtGeo, ghostMat)
      cloak.position.set(0, -1.0, 0)
      petRoot.add(cloak)

      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), eyeMat)
        eye.scale.set(0.85, 1.25, 0.55)
        eye.position.set(s * 0.85, 1.35, 1.95)
        petRoot.add(eye)
        const glint = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), sparkleMat)
        glint.position.set(s * 0.72, 1.58, 2.15)
        petRoot.add(glint)
        const arm = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), ghostMat)
        arm.scale.set(0.75, 1.15, 0.75)
        arm.position.set(s * 2.15, -0.1, 1.0)
        petRoot.add(arm)
      }

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(1.38, 0.16, 10, 24),
        new THREE.MeshStandardMaterial({ color: '#f0abfc', emissive: '#e879f9', emissiveIntensity: 0.95 })
      )
      halo.rotation.x = Math.PI / 2
      halo.position.set(0, 4.15, 0)
      petRoot.add(halo)

      const lantern = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.68, 0),
        new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 0.95 })
      )
      lantern.scale.set(0.75, 1.35, 0.75)
      lantern.position.set(0, -0.5, 2.8)
      petRoot.add(lantern)

      updaters.push((t) => {
        lantern.rotation.y = t * 1.7
        halo.rotation.y = t * 1.0
      })
    } else if (petSpec.style === 'slime') {
      const slimeGroup = new THREE.Group()
      const gelMat = new THREE.MeshStandardMaterial({
        map: getSlimeGelTexture(),
        color: '#34d399',
        emissive: '#059669',
        emissiveIntensity: 0.28,
        transparent: true,
        opacity: 0.84,
        roughness: 0.15
      })
      const nucleus = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.2, 0),
        new THREE.MeshStandardMaterial({ color: '#6ee7b7', emissive: '#10b981', emissiveIntensity: 0.95 })
      )
      nucleus.scale.set(0.85, 1.25, 0.85)
      slimeGroup.add(nucleus)

      const jelly = new THREE.Mesh(new THREE.SphereGeometry(2.45, 18, 14), gelMat)
      jelly.scale.set(1.0, 0.92, 1.0)
      slimeGroup.add(jelly)

      const eyeMat = new THREE.MeshStandardMaterial({ color: '#052e16', roughness: 0.1 })
      const sparkleMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.0 })
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), eyeMat)
        eye.position.set(s * 0.92, 0.35, 2.15)
        slimeGroup.add(eye)
        const sp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), sparkleMat)
        sp.position.set(s * 0.82, 0.52, 2.38)
        slimeGroup.add(sp)
      }

      // Miniature Royal Crown on top of King Slime
      const crownMat = new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#facc15', metalness: 0.7, roughness: 0.2 })
      const cGroup = new THREE.Group()
      cGroup.position.set(0.3, 2.25, 0.15)
      cGroup.rotation.z = -0.15
      const cBand = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.12, 0.7, 10, 1, true), crownMat)
      cBand.position.y = 0.35
      cGroup.add(cBand)
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 5), crownMat)
        sp.position.set(Math.cos(a) * 1.16, 0.98, Math.sin(a) * 1.16)
        cGroup.add(sp)
      }
      slimeGroup.add(cGroup)
      petRoot.add(slimeGroup)

      updaters.push((t) => {
        const sq = 1 + Math.sin(t * 5.0) * 0.1
        const xz = 1 / Math.sqrt(sq)
        slimeGroup.scale.set(xz, sq, xz)
        nucleus.rotation.y = t * 1.3
      })
    } else {
      // Fluffy Striped Royal Bee with fluttering veined wings + mini crown
      const furMat = new THREE.MeshStandardMaterial({ map: getBeeFurTexture(), color: '#ffffff', roughness: 0.75 })
      const darkMat = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.5 })
      const cyanGlow = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 0.9 })
      const goldMat = new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#facc15', metalness: 0.7 })
      const beeWingMat = new THREE.MeshStandardMaterial({
        map: getFeatherTexture(),
        color: '#e0f2fe',
        emissive: '#bae6fd',
        emissiveIntensity: 0.45,
        transparent: true,
        alphaTest: 0.12,
        side: THREE.DoubleSide
      })

      const body = new THREE.Mesh(new THREE.SphereGeometry(2.1, 16, 14), furMat)
      body.scale.set(0.95, 0.88, 1.32)
      body.rotation.x = Math.PI / 2
      petRoot.add(body)

      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), cyanGlow)
        eye.scale.set(0.7, 1.0, 0.6)
        eye.position.set(s * 1.15, 0.25, 2.35)
        petRoot.add(eye)
        petRoot.add(
          new THREE.Mesh(
            createSplineBoneGeometry(
              [
                [s * 0.7, 1.05, 2.3],
                [s * 1.05, 1.85, 3.25],
                [s * 1.2, 1.7, 3.9]
              ],
              0.16,
              0.12
            ),
            darkMat
          )
        )
      }

      const crown = new THREE.Group()
      crown.position.set(0, 1.95, 0.75)
      crown.rotation.x = 0.14
      const cRim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 8, 18), goldMat)
      cRim.rotation.x = Math.PI / 2
      crown.add(cRim)
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI * 2) / 4 + Math.PI / 4
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.58, 5), goldMat)
        sp.position.set(Math.cos(a) * 0.72, 0.34, Math.sin(a) * 0.72)
        crown.add(sp)
      }
      petRoot.add(crown)

      const beeWings: Array<{ s: number; m: THREE.Mesh }> = []
      for (const s of [-1, 1]) {
        const w = new THREE.Mesh(createSculptedFeatherGeometry(3.6, 1.5, s * 0.3, 0.15), beeWingMat)
        w.position.set(s * 1.0, 1.55, 0.2)
        w.rotation.z = s * -1.1
        w.rotation.y = s * 0.3
        petRoot.add(w)
        beeWings.push({ s, m: w })
      }

      updaters.push((t) => {
        const fl = Math.sin(t * 28.0) * 0.45
        for (const bw of beeWings) {
          bw.m.rotation.z = bw.s * (-1.1 + fl)
        }
      })
    }

    group.add(petRoot)
    updaters.push((t) => {
      petRoot.position.y = 6.2 + Math.sin(t * 3.1) * 1.05
      petRoot.rotation.y = Math.sin(t * 1.3) * 0.22
    })
  }

  // ===========================================================================
  // 5. TRUE FACETED 3D ORBITING AURAS (centered smoothly around torso/waist)
  // ===========================================================================
  const auraSpec = AURA_CATALOG.find((a) => a.id === cosmetics.auraId)
  if (auraSpec) {
    const auraGroup = new THREE.Group()
    auraGroup.position.set(0, 1.5, 0)

    if (buildExtraAuras3D(auraSpec, auraGroup, helperKit, updaters)) {
      // handled by extra 3D auras module
    } else if (auraSpec.style === 'arcane') {
      const ringA = new THREE.Mesh(
        new THREE.TorusGeometry(11.4, 0.18, 10, 48),
        new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.92 })
      )
      ringA.rotation.x = Math.PI / 2
      const ringB = new THREE.Mesh(
        new THREE.TorusGeometry(8.6, 0.14, 10, 40),
        new THREE.MeshStandardMaterial({ color: '#e9d5ff', emissive: '#a855f7', emissiveIntensity: 0.95 })
      )
      ringB.rotation.x = Math.PI / 2
      auraGroup.add(ringA, ringB)
      const pillars: THREE.Mesh[] = []
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6
        const p = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 2.8, 6),
          new THREE.MeshStandardMaterial({ color: '#e9d5ff', emissive: '#c084fc', emissiveIntensity: 0.9 })
        )
        p.position.set(Math.cos(a) * 10.0, 0, Math.sin(a) * 10.0)
        auraGroup.add(p)
        pillars.push(p)
      }
      updaters.push((t) => {
        ringA.rotation.z = t * 1.1
        ringB.rotation.z = -t * 1.6
        pillars.forEach((pl, i) => {
          pl.position.y = Math.sin(t * 3.4 + i) * 1.9
        })
      })
    } else if (auraSpec.style === 'lightning') {
      const bolts: THREE.Mesh[] = []
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6
        const cyan = i % 2 === 0
        const bGeo = createSplineBoneGeometry(
          [
            [0, 3.2, 0],
            [0.85, 1.4, 0.4],
            [-0.75, -0.3, -0.3],
            [0.65, -2.0, 0.3],
            [-0.2, -3.4, 0]
          ],
          0.26,
          0.08,
          12,
          5
        )
        const bolt = new THREE.Mesh(
          bGeo,
          new THREE.MeshStandardMaterial({
            color: cyan ? '#22d3ee' : '#c084fc',
            emissive: cyan ? '#06b6d4' : '#a855f7',
            emissiveIntensity: 1.0
          })
        )
        bolt.position.set(Math.cos(a) * 10.2, 0, Math.sin(a) * 10.2)
        auraGroup.add(bolt)
        bolts.push(bolt)
      }
      updaters.push((t) => {
        auraGroup.rotation.y = t * 2.1
        bolts.forEach((b, i) => {
          b.position.y = Math.sin(t * 8.0 + i * 1.5) * 1.4
          b.rotation.y = t * 3.2
        })
      })
    } else if (auraSpec.style === 'flame') {
      const flames: Array<{ m: THREE.Mesh; idx: number }> = []
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8
        const fMat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#fb923c' : '#f43f5e',
          emissive: i % 2 === 0 ? '#f59e0b' : '#e11d48',
          emissiveIntensity: 0.95
        })
        const fMesh = new THREE.Mesh(
          createSplineBoneGeometry(
            [
              [0, -1.2, 0],
              [0.15, 0, 0.15],
              [-0.1, 1.4, -0.1],
              [0, 2.4, 0]
            ],
            0.65,
            0.05,
            10,
            6
          ),
          fMat
        )
        fMesh.position.set(Math.cos(a) * 9.8, 0, Math.sin(a) * 9.8)
        auraGroup.add(fMesh)
        flames.push({ m: fMesh, idx: i })
      }
      updaters.push((t) => {
        auraGroup.rotation.y = t * 1.3
        for (const f of flames) {
          f.m.position.y = Math.sin(t * 4.8 + f.idx) * 1.8
        }
      })
    } else if (auraSpec.style === 'galaxy') {
      auraGroup.rotation.z = 0.28
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(10.8, 0.16, 10, 48),
        new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#a855f7', emissiveIntensity: 0.9 })
      )
      ring.rotation.x = Math.PI / 2
      auraGroup.add(ring)

      const starShape = createStarShape(1.3, 0.55, 5)
      const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1 })
      starGeo.center()
      const stars: THREE.Mesh[] = []
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6
        const pink = i % 2 === 0
        const sMesh = new THREE.Mesh(
          starGeo,
          new THREE.MeshStandardMaterial({
            color: pink ? '#f472b6' : '#38bdf8',
            emissive: pink ? '#ec4899' : '#22d3ee',
            emissiveIntensity: 0.95
          })
        )
        sMesh.position.set(Math.cos(a) * 10.8, 0, Math.sin(a) * 10.8)
        auraGroup.add(sMesh)
        stars.push(sMesh)
      }
      updaters.push((t) => {
        auraGroup.rotation.y = t * 1.0
        stars.forEach((st, idx) => {
          st.rotation.y = t * 2.2 + idx
        })
      })
    } else if (auraSpec.style === 'shield') {
      const goldMat = new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#facc15', metalness: 0.7 })
      const emMat = new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: '#34d399',
        emissiveIntensity: 0.88,
        transparent: true,
        opacity: 0.9
      })
      const shields: Array<{ g: THREE.Group; idx: number }> = []
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3
        const sh = new THREE.Group()
        sh.position.set(Math.cos(a) * 10.2, 0, Math.sin(a) * 10.2)
        sh.rotation.y = -a + Math.PI / 2
        const border = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.24, 6, 6), goldMat)
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.85, 0), emMat)
        core.scale.set(1.0, 1.0, 0.28)
        sh.add(border, core)
        auraGroup.add(sh)
        shields.push({ g: sh, idx: i })
      }
      updaters.push((t) => {
        auraGroup.rotation.y = t * 0.85
        for (const s of shields) {
          s.g.position.y = Math.sin(t * 2.8 + s.idx * 2.1) * 1.1
        }
      })
    } else {
      // 6 Faceted Bipyramid Obsidian Crystals
      const crystals: Array<{ m: THREE.Mesh; idx: number }> = []
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6
        const cyan = i % 2 === 1
        const cMat = new THREE.MeshStandardMaterial({
          color: cyan ? '#22d3ee' : '#a855f7',
          emissive: cyan ? '#06b6d4' : '#7c3aed',
          emissiveIntensity: 0.92,
          roughness: 0.1
        })
        const cMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), cMat)
        cMesh.scale.set(0.68, 1.75, 0.68)
        cMesh.position.set(Math.cos(a) * 10.0, 0, Math.sin(a) * 10.0)
        auraGroup.add(cMesh)
        crystals.push({ m: cMesh, idx: i })
      }
      updaters.push((t) => {
        auraGroup.rotation.y = t * 0.95
        for (const c of crystals) {
          c.m.position.y = Math.sin(t * 3.0 + c.idx * 1.1) * 2.1
          c.m.rotation.y = t * 2.4 + c.idx
        }
      })
    }

    group.add(auraGroup)
  }

  // ===========================================================================
  // 6. SCULPTED 3D BACK GEAR & WEAPONS (local to skin.body: back surface z=-2.0)
  // ===========================================================================
  const normalizedBackId =
    cosmetics.backId === 'back-crystal-greatsword' ? 'back-amethyst-greatsword' : cosmetics.backId
  const backSpec = BACK_CATALOG.find((b) => b.id === normalizedBackId)
  if (backSpec) {
    const backRoot = new THREE.Group()
    backRoot.position.set(0, 1.8, -2.3)

    if (buildExtraBackGear3D(backSpec, backRoot, helperKit, updaters)) {
      // handled by extra back gear module
    } else if (backSpec.style === 'katanas') {
      const bladeMat = new THREE.MeshStandardMaterial({ map: getAmethystBladeTexture(), color: '#f3e8ff', metalness: 0.82, roughness: 0.16 })
      const scabbardMat = new THREE.MeshStandardMaterial({ color: '#140c24', roughness: 0.3, metalness: 0.5 })
      const goldMat = new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#facc15', metalness: 0.85 })
      const tasselMat = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#9333ea', emissiveIntensity: 0.72 })
      const tassels: THREE.Mesh[] = []

      for (const s of [-1, 1]) {
        const kGroup = new THREE.Group()
        kGroup.rotation.z = s * 0.56
        kGroup.position.set(s * 0.55, 0.6, s > 0 ? -0.35 : -0.82)

        // Symmetrical curved katana scabbard (saya) with gold end-cap (kojiri)
        const scabbard = new THREE.Mesh(
          createSplineBoneGeometry(
            [
              [s * 0.15, -9.8, 0],
              [s * 0.24, -4.5, 0],
              [s * 0.46, 2.2, 0]
            ],
            0.34,
            0.44,
            12,
            8
          ),
          scabbardMat
        )
        const kojiri = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), goldMat)
        kojiri.position.set(s * 0.15, -9.9, 0)

        // Partially drawn gleaming katana blade throat above scabbard
        const blade = new THREE.Mesh(
          createSplineBoneGeometry(
            [
              [s * 0.44, 1.8, 0],
              [s * 0.54, 4.8, 0]
            ],
            0.28,
            0.26,
            6,
            6
          ),
          bladeMat
        )
        // Proper perpendicular octagonal tsuba handguard at the blade/hilt junction
        const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.24, 8), goldMat)
        tsuba.position.set(s * 0.56, 4.95, 0)
        tsuba.rotation.z = s * -0.06
        const hilt = new THREE.Mesh(
          createSplineBoneGeometry(
            [
              [s * 0.57, 5.1, 0],
              [s * 0.72, 9.3, 0]
            ],
            0.34,
            0.32,
            6,
            8
          ),
          scabbardMat
        )
        const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.45, 8), goldMat)
        pommel.position.set(s * 0.73, 9.45, 0)
        const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.9, 6), tasselMat)
        tassel.position.set(s * 0.75, 8.6, -0.38)
        tassels.push(tassel)

        kGroup.add(scabbard, kojiri, blade, tsuba, hilt, pommel, tassel)
        backRoot.add(kGroup)
      }
      updaters.push((t) => {
        tassels.forEach((ts, i) => {
          ts.rotation.z = Math.sin(t * 4.5 + i) * 0.18
        })
      })
    } else if (backSpec.style === 'scythe') {
      const sGroup = new THREE.Group()
      sGroup.rotation.z = -0.48
      const obsidianMat = new THREE.MeshStandardMaterial({ map: getObsidianHornTexture(), color: '#2e1065', roughness: 0.35, metalness: 0.5 })
      const edgeGlow = new THREE.MeshStandardMaterial({ map: getAmethystBladeTexture(), color: '#f0abfc', emissive: '#c026d3', emissiveIntensity: 0.88 })

      const pole = new THREE.Mesh(
        createSplineBoneGeometry(
          [
            [0, -10.5, 0],
            [0.2, 0, -0.2],
            [-0.4, 11.2, 0]
          ],
          0.42,
          0.42,
          14,
          8
        ),
        obsidianMat
      )
      sGroup.add(pole)
      const bladeCurve = new THREE.Mesh(
        createSplineBoneGeometry(
          [
            [-0.4, 10.6, 0],
            [4.5, 11.8, -0.2],
            [8.8, 9.6, -0.4],
            [11.4, 5.8, -0.3]
          ],
          0.95,
          0.08,
          14,
          6
        ),
        edgeGlow
      )
      sGroup.add(bladeCurve)
      const runeRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.16, 10, 28), edgeGlow)
      runeRing.position.set(-0.4, 10.4, -0.2)
      sGroup.add(runeRing)
      backRoot.add(sGroup)
      updaters.push((t) => {
        runeRing.rotation.y = t * 1.8
      })
    } else if (backSpec.style === 'jetpack') {
      const hullMat = new THREE.MeshStandardMaterial({ map: getTechHullTexture(), color: '#475569', metalness: 0.8, roughness: 0.22 })
      const coreGlow = new THREE.MeshStandardMaterial({ color: '#c084fc', emissive: '#a855f7', emissiveIntensity: 0.95 })
      const flameGlow = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 1.0, transparent: true, opacity: 0.88 })
      const exhausts: THREE.Mesh[] = []

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(5.6, 7.2, 2.2), hullMat)
      chassis.position.set(0, 0.4, -0.8)
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.35, 0), coreGlow)
      core.position.set(0, 0.6, -2.0)
      backRoot.add(chassis, core)

      for (const s of [-1, 1]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 7.8, 12), hullMat)
        tank.position.set(s * 2.55, 0.5, -1.3)
        const cap = new THREE.Mesh(new THREE.SphereGeometry(1.35, 12, 8), coreGlow)
        cap.position.set(s * 2.55, 4.4, -1.3)
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 1.4, 10), hullMat)
        nozzle.position.set(s * 2.55, -3.7, -1.3)
        const plume = new THREE.Mesh(new THREE.ConeGeometry(1.05, 4.2, 10), flameGlow)
        plume.rotation.x = Math.PI
        plume.position.set(s * 2.55, -6.2, -1.3)
        exhausts.push(plume)
        backRoot.add(tank, cap, nozzle, plume)
      }
      updaters.push((t) => {
        const p = 0.85 + Math.sin(t * 18.0) * 0.25
        for (const e of exhausts) e.scale.y = p
      })
    } else {
      // Sculpted Beveled Amethyst Greatsword 3D (gapless tapered blade + fuller + winged crossguard)
      const gsGroup = new THREE.Group()
      gsGroup.rotation.z = -0.46
      const bladeMat = new THREE.MeshStandardMaterial({ map: getAmethystBladeTexture(), color: '#e9d5ff', emissive: '#7e22ce', emissiveIntensity: 0.48, metalness: 0.68, roughness: 0.2 })
      const runeCoreMat = new THREE.MeshStandardMaterial({ color: '#e879f9', emissive: '#c084fc', emissiveIntensity: 0.95 })
      const goldMat = new THREE.MeshStandardMaterial({ map: getGoldFiligreeTexture(), color: '#facc15', metalness: 0.82 })
      const darkMat = new THREE.MeshStandardMaterial({ color: '#181028', roughness: 0.38 })

      // Diamond-cross-section beveled double-edged sword blade + seamless needle tip
      const bladeBody = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 13.8, 4), bladeMat)
      bladeBody.scale.set(1.0, 1.0, 0.26)
      bladeBody.position.set(0, -1.6, -0.5)
      const tipCone = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.6, 4), bladeMat)
      tipCone.scale.set(1.0, 1.0, 0.26)
      tipCone.rotation.x = Math.PI
      tipCone.position.set(0, -10.3, -0.5)
      const fullerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 11.4, 0.42), runeCoreMat)
      fullerGlow.position.set(0, -1.3, -0.5)

      // Winged arched golden crossguard + inlaid amethyst heart jewel
      const guardCore = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.92, 0.88), goldMat)
      guardCore.position.set(0, 5.4, -0.5)
      for (const s of [-1, 1]) {
        const wing = new THREE.Mesh(
          createSplineBoneGeometry([[s * 1.4, 5.4, -0.5], [s * 2.8, 5.0, -0.5], [s * 3.8, 4.2, -0.5]], 0.42, 0.14, 8, 6),
          goldMat
        )
        gsGroup.add(wing)
      }
      const guardGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.82, 0), runeCoreMat)
      guardGem.scale.set(0.85, 1.25, 0.55)
      guardGem.position.set(0, 5.4, -0.95)
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 4.3, 8), darkMat)
      grip.position.set(0, 7.8, -0.5)
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), goldMat)
      pommel.position.set(0, 10.2, -0.5)

      gsGroup.add(bladeBody, tipCone, fullerGlow, guardCore, guardGem, grip, pommel)
      backRoot.add(gsGroup)
    }

    bodyGroup.add(backRoot)
  }

  // =========================================================================
  // 7. LIQUID RIBBON TRAIL (SCIA A NASTRO 3D) PREVIEW (flowing from lower back/waist)
  // =========================================================================
  if (cosmetics.trailId) {
    const trailPalette: Record<string, [string, string]> = {
      'trail-aurora-cyan': ['#22d3ee', '#818cf8'],
      'trail-crimson-silk': ['#f43f5e', '#fb923c'],
      'trail-golden-solar': ['#f59e0b', '#fef08a'],
      'trail-sculk-soul': ['#14b8a6', '#22d3ee'],
      'trail-chroma-prism': ['#ec4899', '#06b6d4'],
      'trail-sakura-petals': ['#f472b6', '#fbcfe8'],
      'trail-lightning-arc': ['#38bdf8', '#c084fc']
    }
    const [pCol, sCol] = trailPalette[cosmetics.trailId] ?? ['#9333ea', '#e879f9']
    const ribbonOuterMat = new THREE.MeshStandardMaterial({
      color: pCol,
      emissive: pCol,
      emissiveIntensity: 0.72,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      roughness: 0.2
    })
    const ribbonCoreMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: sCol,
      emissiveIntensity: 0.95,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide
    })
    const ribbonGroup = new THREE.Group()
    ribbonGroup.position.set(0, -2.5, 0)
    const ptsA: [number, number, number][] = [
      [0, 1.5, -2.2],
      [-2.8, 2.4, -7.2],
      [-5.6, 0.8, -12.6],
      [-3.5, 3.2, -17.5],
      [0.4, 2.1, -22.0]
    ]
    const ptsB: [number, number, number][] = [
      [0, -1.5, -2.2],
      [2.8, -0.8, -7.5],
      [5.4, 1.2, -12.8],
      [3.2, -2.1, -17.6],
      [-0.5, 0.2, -22.2]
    ]
    const outerMesh = new THREE.Mesh(createSplineBoneGeometry(ptsA, 0.95, 0.14, 24, 6), ribbonOuterMat)
    outerMesh.scale.set(0.38, 1.35, 1.0)
    const coreMesh = new THREE.Mesh(createSplineBoneGeometry(ptsB, 0.55, 0.08, 24, 6), ribbonCoreMat)
    coreMesh.scale.set(0.32, 1.15, 1.0)
    ribbonGroup.add(outerMesh, coreMesh)
    group.add(ribbonGroup)
    updaters.push((t) => {
      ribbonGroup.position.y = -2.5 + Math.sin(t * 3.4) * 0.65
      ribbonGroup.rotation.z = Math.sin(t * 2.6) * 0.08
    })
  }

  // =========================================================================
  // 8. FULL-BODY 3D SUITS & BESIDE-PLAYER 3D COMPANIONS (v6.4.0)
  // =========================================================================
  const suitSpec = SUIT_CATALOG.find((s) => s.id === cosmetics.suitId)
  if (suitSpec) {
    buildSuit3D(
      suitSpec,
      { headGroup, bodyGroup, rightArmGroup, leftArmGroup, rightLegGroup, leftLegGroup },
      updaters,
      helperKit
    )
  }
  const compSpec = COMPANION_CATALOG.find((c) => c.id === cosmetics.companionId)
  if (compSpec) {
    buildCompanion3D(compSpec, group, updaters, helperKit)
  }

  return {
    group,
    rootGroup: group,
    headGroup,
    bodyGroup,
    rightArmGroup,
    leftArmGroup,
    rightLegGroup,
    leftLegGroup,
    update: (t: number) => {
      for (const fn of updaters) fn(t)
    },
    dispose: () => {
      for (const container of [group, headGroup, bodyGroup, rightArmGroup, leftArmGroup, rightLegGroup, leftLegGroup]) {
        container.traverse((obj) => {
          const mesh = obj as THREE.Mesh
          if (mesh.geometry) mesh.geometry.dispose()
          if (mesh.material) {
            if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose())
            else mesh.material.dispose()
          }
        })
      }
    }
  }
}
