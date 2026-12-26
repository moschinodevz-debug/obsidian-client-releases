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

/**
 * Three.js (skinview3d) bone-attached 3D Suits matching Java ObsidianSuitsCompanionsRenderer.
 * Coordinates: 1 MC block = 16 units, +Y is UP, +Z is FRONT, -Z is BACK.
 * - headGroup: head spans x:-4..4, y:0..8, z:-4..4 (center 0,4,0)
 * - bodyGroup: body spans x:-4..4, y:-6..6, z:-2..2 (center 0,0,0)
 * - arm groups: pivot near shoulder, mesh hangs down y:-10..2
 * - leg groups: pivot near hip, mesh hangs down y:-12..0
 */
export function buildSuit3D(
  suitSpec: SuitCatalogItem,
  bones: SuitBoneGroups,
  updaters: Array<(t: number) => void>,
  kit: MeshHelperKit
): void {
  const style = suitSpec.style
  let headCol = '#100c1c'
  let bodyCol = '#141022'
  let accCol = suitSpec.accentColor
  let mapTex: THREE.CanvasTexture | undefined = kit.getObsidianHornTexture()

  switch (style) {
    case 'void':
      headCol = '#090612'
      bodyCol = '#0d0818'
      accCol = '#ffffff'
      break
    case 'elemental-fire':
      headCol = '#2e1014'
      bodyCol = '#361214'
      accCol = '#fb923c'
      break
    case 'elemental-air':
      headCol = '#e2e8f0'
      bodyCol = '#cbd5e1'
      accCol = '#38bdf8'
      mapTex = kit.getFabricWeaveTexture()
      break
    case 'elemental-earth':
      headCol = '#1e293b'
      bodyCol = '#263040'
      accCol = '#10b981'
      break
    case 'plague-doctor':
      headCol = '#111827'
      bodyCol = '#161c2a'
      accCol = '#22c55e'
      mapTex = kit.getFabricWeaveTexture()
      break
    case 'samurai-gold':
      headCol = '#991b1b'
      bodyCol = '#881818'
      accCol = '#facc15'
      mapTex = kit.getGoldFiligreeTexture()
      break
    case 'cyber-exosuit':
      headCol = '#0f172a'
      bodyCol = '#18223a'
      accCol = '#06b6d4'
      mapTex = kit.getTechHullTexture()
      break
    case 'reaper-cloak':
      headCol = '#0b0613'
      bodyCol = '#0f081a'
      accCol = '#c084fc'
      mapTex = kit.getFabricWeaveTexture()
      break
  }

  const headMat = new THREE.MeshStandardMaterial({
    color: headCol,
    map: mapTex,
    roughness: style === 'samurai-gold' || style === 'cyber-exosuit' ? 0.28 : 0.6,
    metalness: style === 'samurai-gold' || style === 'cyber-exosuit' ? 0.72 : 0.22
  })
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyCol,
    map: mapTex,
    roughness: 0.45,
    metalness: style === 'cyber-exosuit' || style === 'samurai-gold' ? 0.62 : 0.25
  })
  const glowMat = new THREE.MeshStandardMaterial({
    color: accCol,
    emissive: accCol,
    emissiveIntensity: 0.95,
    roughness: 0.2
  })

  // 1. HEADPIECE
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(9.2, 3.2, 9.2), headMat)
  topCap.position.set(0, 7.2, 0)
  bones.headGroup.add(topCap)
  const backShell = new THREE.Mesh(new THREE.BoxGeometry(9.3, 6.2, 3.2), headMat)
  backShell.position.set(0, 3.2, -3.1)
  bones.headGroup.add(backShell)
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.0, 8.8), headMat)
    cheek.position.set(s * 4.25, 3.2, 0)
    bones.headGroup.add(cheek)
  }

  if (style === 'void') {
    const veil = new THREE.Mesh(new THREE.BoxGeometry(8.8, 8.0, 0.9), new THREE.MeshStandardMaterial({ color: '#05030a' }))
    veil.position.set(0, 4.0, 4.25)
    bones.headGroup.add(veil)
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(
        kit.createSplineBoneGeometry([[s * 3.5, 7.8, -0.4], [s * 5.4, 10.2, -1.0], [s * 6.0, 12.6, -2.2]], 0.85, 0.14, 10, 6),
        headMat
      )
      const eye = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.35), glowMat)
      eye.position.set(s * 2.1, 4.8, 4.78)
      const tear = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.35), glowMat)
      tear.position.set(s * 1.5, 4.1, 4.78)
      bones.headGroup.add(horn, eye, tear)
    }
    for (let i = -2; i <= 2; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.65, i === 0 ? 0.95 : 0.65, 0.35), glowMat)
      tooth.position.set(i * 1.05, 2.0, 4.78)
      bones.headGroup.add(tooth)
    }
  } else if (style === 'elemental-fire') {
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), glowMat)
    crest.scale.set(0.85, 2.1, 0.85)
    crest.position.set(0, 9.8, 2.8)
    bones.headGroup.add(crest)
    for (const s of [-1, 1]) {
      const sideFlame = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), glowMat)
      sideFlame.scale.set(0.7, 1.9, 0.7)
      sideFlame.position.set(s * 2.6, 9.4, 0.8)
      const eye = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 0.35), glowMat)
      eye.position.set(s * 2.0, 4.5, 4.55)
      bones.headGroup.add(sideFlame, eye)
    }
  } else if (style === 'elemental-air') {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat)
    gem.scale.set(0.7, 1.5, 0.7)
    gem.position.set(0, 9.2, 3.6)
    bones.headGroup.add(gem)
    for (const s of [-1, 1]) {
      const fin = new THREE.Mesh(
        kit.createSplineBoneGeometry([[s * 4.2, 7.0, 0], [s * 6.8, 9.0, -2.2], [s * 7.8, 10.0, -4.6]], 0.52, 0.10, 10, 6),
        glowMat
      )
      bones.headGroup.add(fin)
    }
  } else if (style === 'elemental-earth') {
    for (const [x, y, z, sy] of [[0, 9.8, 1.6, 1.9], [-2.6, 9.1, -0.4, 1.5], [2.6, 9.1, -0.4, 1.5]]) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), glowMat)
      shard.scale.set(0.7, sy, 0.7)
      shard.position.set(x, y, z)
      bones.headGroup.add(shard)
    }
  } else if (style === 'plague-doctor') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 0.55, 20), headMat)
    brim.position.set(0, 8.4, 0)
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.0, 4.0, 14), headMat)
    crown.position.set(0, 10.4, 0)
    const beakMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 })
    const beak = new THREE.Mesh(
      kit.createSplineBoneGeometry([[0, 3.6, 4.1], [0, 2.8, 7.2], [0, 1.8, 9.2]], 1.25, 0.25, 10, 8),
      beakMat
    )
    bones.headGroup.add(brim, crown, beak)
    for (const s of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), glowMat)
      lens.scale.set(1.0, 0.85, 0.45)
      lens.position.set(s * 1.9, 4.6, 4.65)
      bones.headGroup.add(lens)
    }
  } else if (style === 'samurai-gold') {
    const neckGuard = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.6, 8.0), bodyMat)
    neckGuard.position.set(0, 5.2, -1.0)
    bones.headGroup.add(neckGuard)
    for (const s of [-1, 1]) {
      const crest = new THREE.Mesh(
        kit.createSplineBoneGeometry([[0, 7.8, 4.4], [s * 2.8, 10.0, 4.9], [s * 5.2, 12.6, 4.7]], 0.5, 0.14, 10, 6),
        glowMat
      )
      bones.headGroup.add(crest)
    }
  } else if (style === 'cyber-exosuit') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.0, 1.0), glowMat)
    visor.position.set(0, 4.4, 4.55)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.65, 0.25, 8, 24), glowMat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(0, 6.2, 0)
    bones.headGroup.add(visor, ring)
  } else if (style === 'reaper-cloak') {
    const hoodTip = new THREE.Mesh(
      kit.createSplineBoneGeometry([[0, 8.2, -0.3], [0, 11.4, -2.5], [0, 13.4, -4.8]], 4.0, 0.35, 10, 8),
      headMat
    )
    bones.headGroup.add(hoodTip)
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), glowMat)
      eye.scale.set(1.2, 0.6, 0.4)
      eye.position.set(s * 1.8, 4.3, 4.6)
      bones.headGroup.add(eye)
    }
  }

  // 2. TORSO / CUIRASS / MANTLE
  const torsoShell = new THREE.Mesh(new THREE.BoxGeometry(9.0, 12.6, 5.2), bodyMat)
  torsoShell.position.set(0, 0, 0)
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(8.0, 5.8, 1.2), bodyMat)
  chestPlate.position.set(0, 2.2, 2.8)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), glowMat)
  core.scale.set(0.85, 1.2, 0.55)
  core.position.set(0, 2.5, 3.6)
  const belt = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.0, 5.6), glowMat)
  belt.position.set(0, -3.2, 0)
  bones.bodyGroup.add(torsoShell, chestPlate, core, belt)

  if (style === 'reaper-cloak' || style === 'void') {
    const cloakMat = new THREE.MeshStandardMaterial({
      color: bodyCol,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    })
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 7.2, 16.5, 14, 1, true), cloakMat)
    skirt.position.set(0, -2.5, -0.5)
    bones.bodyGroup.add(skirt)
    updaters.push((t) => {
      skirt.rotation.x = 0.06 + Math.sin(t * 2.8) * 0.05
    })
  }

  // 3. LEFT & RIGHT ARMS (PAULDRONS + GAUNTLETS)
  for (const [armGroup, s] of [[bones.rightArmGroup, -1], [bones.leftArmGroup, 1]] as const) {
    const pauldron = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.6, 5.8), bodyMat)
    pauldron.position.set(s * 0.2, 0.4, 0)
    const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glowMat)
    spike.scale.set(0.7, 1.4, 0.7)
    spike.position.set(s * 3.1, 1.8, 0)
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.8, 5.2), headMat)
    cuff.position.set(0, -7.2, 0)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.9, 5.5), glowMat)
    trim.position.set(0, -5.0, 0)
    armGroup.add(pauldron, spike, cuff, trim)
  }

  // 4. LEFT & RIGHT LEGS (THIGH PLATES + GREAVES + KNEE GEMS)
  for (const legGroup of [bones.rightLegGroup, bones.leftLegGroup]) {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(4.9, 5.2, 4.9), bodyMat)
    thigh.position.set(0, -2.6, 0)
    const greave = new THREE.Mesh(new THREE.BoxGeometry(5.1, 5.2, 5.1), headMat)
    greave.position.set(0, -9.2, 0)
    const kneeGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), glowMat)
    kneeGem.scale.set(0.8, 1.0, 0.5)
    kneeGem.position.set(0, -5.5, 2.7)
    legGroup.add(thigh, greave, kneeGem)
  }

  updaters.push((t) => {
    const p = 0.92 + Math.sin(t * 4.0) * 0.08
    core.scale.set(0.85 * p, 1.2 * p, 0.55)
  })
}

/**
 * Three.js (skinview3d) animated beside-player 3D Companions.
 * Placed at player's left/ground side (-14.5, -10.5, -2.5) so shoulder Pets on right never collide.
 */
export function buildCompanion3D(
  compSpec: CompanionCatalogItem,
  rootGroup: THREE.Group,
  updaters: Array<(t: number) => void>,
  kit: MeshHelperKit
): void {
  const style = compSpec.style
  const cRoot = new THREE.Group()
  cRoot.position.set(-14.5, -10.5, -2.5)

  const matMain = new THREE.MeshStandardMaterial({ color: compSpec.primaryColor, roughness: 0.5 })
  const matDark = new THREE.MeshStandardMaterial({ color: '#14141f', roughness: 0.45 })
  const matGlow = new THREE.MeshStandardMaterial({
    color: compSpec.accentColor,
    emissive: compSpec.accentColor,
    emissiveIntensity: 0.95
  })

  if (style === 'yeti') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.8, 4.8), matMain)
    const head = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.8, 4.6), matMain)
    head.position.set(0, 5.8, 0)
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(
        kit.createSplineBoneGeometry([[s * 2.5, 7.6, 0], [s * 4.4, 9.2, 0.8], [s * 4.1, 10.6, 2.0]], 0.7, 0.16, 8, 6),
        matGlow
      )
      const eye = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 0.35), matGlow)
      eye.position.set(s * 1.2, 6.0, 2.45)
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 7.0, 3.0), matMain)
      arm.position.set(s * 5.0, -0.5, 0)
      const leg = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5.0, 2.8), matMain)
      leg.position.set(s * 1.8, -5.6, 0)
      cRoot.add(horn, eye, arm, leg)
      updaters.push((t) => {
        arm.rotation.x = Math.sin(t * 4.5) * 0.42 * s
        leg.rotation.x = -Math.sin(t * 4.5) * 0.35 * s
      })
    }
    cRoot.add(torso, head)
  } else if (style === 'lava-tiger' || style === 'black-cat' || style === 'death-hound') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.8, 8.6), matMain)
    body.position.set(0, -2.5, 0)
    const head = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.4, 4.0), matMain)
    head.position.set(0, -0.5, 5.2)
    const snout = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 1.8), matMain)
    snout.position.set(0, -1.2, 7.4)
    cRoot.add(body, head, snout)
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.6, 4), matMain)
      ear.position.set(s * 1.4, 1.8, 4.8)
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.3), matGlow)
      eye.position.set(s * 1.0, -0.3, 7.3)
      cRoot.add(ear, eye)
    }
    if (style === 'lava-tiger') {
      for (const zOff of [-2.4, 0, 2.4]) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.1, 2.8, 0.7), matGlow)
        stripe.position.set(0, -2.4, zOff)
        cRoot.add(stripe)
      }
    } else if (style === 'death-hound') {
      const ribMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', emissive: '#94a3b8', emissiveIntensity: 0.3 })
      for (const zOff of [-2.0, 0, 2.0]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(5.05, 1.8, 0.45), ribMat)
        rib.position.set(0, -2.4, zOff)
        cRoot.add(rib)
      }
    }
    const legPos: [number, number][] = [[-1.5, -2.8], [1.5, -2.8], [-1.5, 2.8], [1.5, 2.8]]
    legPos.forEach(([lx, lz], i) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.8, 1.3), matMain)
      leg.position.set(lx, -5.8, lz)
      cRoot.add(leg)
      const dir = i === 0 || i === 3 ? 1 : -1
      updaters.push((t) => {
        leg.rotation.x = Math.sin(t * 5.0) * 0.4 * dir
      })
    })
    const tail = new THREE.Mesh(
      kit.createSplineBoneGeometry([[0, -2.0, -4.2], [0, 0.2, -6.8], [0, 2.8, -7.8]], 0.52, 0.22, 8, 6),
      style === 'lava-tiger' ? matGlow : matMain
    )
    cRoot.add(tail)
    updaters.push((t) => {
      tail.rotation.y = Math.sin(t * 5.2) * 0.32
    })
  } else if (style === 'santa-sled') {
    const sledBody = new THREE.Mesh(new THREE.BoxGeometry(7.8, 3.6, 9.6), matMain)
    sledBody.position.set(0, -3.5, 0)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.65, 10.0), matGlow)
    trim.position.set(0, -1.6, 0)
    const sack = new THREE.Mesh(new THREE.SphereGeometry(2.5, 10, 10), new THREE.MeshStandardMaterial({ color: '#854d0e' }))
    sack.position.set(0, -0.4, -2.4)
    const rider = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.8, 2.8), matMain)
    rider.position.set(0, -0.2, 2.0)
    const riderHead = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 10), new THREE.MeshStandardMaterial({ color: '#f8fafc' }))
    riderHead.position.set(0, 2.7, 2.0)
    cRoot.add(sledBody, trim, sack, rider, riderHead)
    for (const s of [-1, 1]) {
      const runner = new THREE.Mesh(
        kit.createSplineBoneGeometry([[s * 3.8, -6.0, -5.8], [s * 3.8, -6.0, 4.4], [s * 3.8, -4.0, 6.8]], 0.42, 0.32, 10, 6),
        matGlow
      )
      cRoot.add(runner)
    }
  } else if (style === 'snow-owl') {
    cRoot.position.y = 4.5
    const body = new THREE.Mesh(new THREE.SphereGeometry(3.1, 12, 12), matMain)
    body.scale.set(0.9, 1.2, 0.9)
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.3, 10, 10), matMain)
    head.position.set(0, 3.6, 0.4)
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 4), new THREE.MeshStandardMaterial({ color: '#f59e0b' }))
    beak.rotation.x = Math.PI / 2
    beak.position.set(0, 3.3, 2.9)
    cRoot.add(body, head, beak)
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), matGlow)
      eye.position.set(s * 1.0, 3.8, 2.45)
      const wing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.6, 0.6), matMain)
      wing.position.set(s * 5.2, 1.0, -0.4)
      cRoot.add(eye, wing)
      updaters.push((t) => {
        wing.rotation.z = s * (0.25 + Math.sin(t * 7.2) * 0.45)
      })
    }
  } else if (style === 'mini-me') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.8, 2.8), matMain)
    const head = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.8, 4.8), matMain)
    head.position.set(0, 5.4, 0)
    const crown = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.3, 8, 18), matGlow)
    crown.rotation.x = Math.PI / 2
    crown.position.set(0, 8.2, 0)
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 0.95 })
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.75, 0.3), eyeMat)
      eye.position.set(s * 1.1, 5.4, 2.55)
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 4.8, 1.7), matMain)
      arm.position.set(s * 3.1, 0.2, 0)
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.7, 4.6, 1.7), matDark)
      leg.position.set(s * 1.1, -5.2, 0)
      cRoot.add(eye, arm, leg)
      updaters.push((t) => {
        arm.rotation.x = Math.sin(t * 4.5) * 0.45 * s
        leg.rotation.x = -Math.sin(t * 4.5) * 0.45 * s
      })
    }
    cRoot.add(torso, head, crown)
  } else if (style === 'black-spider') {
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(3.1, 10, 10), matDark)
    abdomen.position.set(0, -3.5, -2.6)
    abdomen.scale.set(1.0, 0.8, 1.2)
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(2.0, 10, 10), matMain)
    thorax.position.set(0, -3.5, 1.4)
    cRoot.add(abdomen, thorax)
    for (const i of [-2, -1, 1, 2]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), matGlow)
      eye.position.set(i * 0.6, -3.3, 3.25)
      cRoot.add(eye)
    }
    for (const s of [-1, 1]) {
      for (let li = 0; li < 4; li++) {
        const lz = -1.8 + li * 1.5
        const leg = new THREE.Mesh(
          kit.createSplineBoneGeometry([[s * 1.6, -3.4, lz], [s * 4.4, -1.6, lz * 1.25], [s * 6.8, -6.2, lz * 1.5]], 0.34, 0.14, 8, 5),
          matDark
        )
        cRoot.add(leg)
        updaters.push((t) => {
          leg.rotation.z = Math.sin(t * 9.5 + li * 1.4 + (s > 0 ? Math.PI : 0)) * 0.14
        })
      }
    }
  }

  updaters.push((t) => {
    const baseY = style === 'snow-owl' ? 4.5 : -10.5
    cRoot.position.y = baseY + Math.abs(Math.sin(t * 2.4)) * 1.4
  })
  rootGroup.add(cRoot)
}
