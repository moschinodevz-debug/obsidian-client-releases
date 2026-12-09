import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import * as skinview3d from 'skinview3d'
import {
  Upload,
  Search,
  Sparkles,
  RefreshCw,
  Check,
  Footprints,
  Pause,
  Zap,
  ShieldCheck
} from 'lucide-react'
import {
  useAuthStore,
  CAPE_CATALOG,
  WINGS_CATALOG,
  HALO_CATALOG,
  BANDANA_CATALOG,
  PET_CATALOG,
  AURA_CATALOG,
  type CapeCatalogItem
} from '@/store/useAuthStore'
import { useClientStore } from '@/store/useClientStore'

function buildProceduralSkinDataUrl(username: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  // Sleek Obsidian armor-themed default player skin
  ctx.fillStyle = '#18142c'
  ctx.fillRect(0, 0, 64, 64)
  // Face (8..15, 8..15)
  ctx.fillStyle = '#f2c29b'
  ctx.fillRect(8, 8, 8, 8)
  // Hair
  ctx.fillStyle = '#2e1065'
  ctx.fillRect(8, 8, 8, 2)
  // Glowing Cyan Eyes
  ctx.fillStyle = '#06b6d4'
  ctx.fillRect(9, 11, 2, 1)
  ctx.fillRect(13, 11, 2, 1)
  // Torso Neon Obsidian Hoodie (20..27, 20..31)
  ctx.fillStyle = '#4c1d95'
  ctx.fillRect(16, 20, 24, 12)
  ctx.fillStyle = '#06b6d4'
  ctx.fillRect(22, 22, 4, 8)
  // Arms & Legs
  ctx.fillStyle = '#1e1b4b'
  ctx.fillRect(40, 20, 16, 12)
  ctx.fillRect(0, 20, 16, 12)
  ctx.fillStyle = '#7c3aed'
  ctx.fillRect(44, 28, 4, 2)
  ctx.fillRect(4, 28, 4, 2)
  void username
  return canvas.toDataURL('image/png')
}

function buildCapeTextureDataUrl(cape: CapeCatalogItem): string {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const grad = ctx.createLinearGradient(0, 0, 0, 20)
  grad.addColorStop(0, cape.primaryColor)
  grad.addColorStop(0.55, cape.secondaryColor)
  grad.addColorStop(1, cape.primaryColor)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 32)

  // Emblem inside Minecraft Cape front UV (x:1..11, y:1..17)
  ctx.strokeStyle = cape.accentColor
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(6, 9, 3.2, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = cape.accentColor
  ctx.fillRect(5, 8, 2, 2)
  return canvas.toDataURL('image/png')
}

export const CosmeticsSkinView: React.FC = () => {
  const activeAccount = useAuthStore((s) => s.getActiveAccount())
  const updateActiveAccountSkin = useAuthStore((s) => s.updateActiveAccountSkin)
  const updateActiveCosmetics = useAuthStore((s) => s.updateActiveCosmetics)
  const setSkinModel = useAuthStore((s) => s.setSkinModel)

  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const viewerRef = useRef<skinview3d.SkinViewer | null>(null)
  const cosmeticsGroupRef = useRef<THREE.Group | null>(null)

  const [stealName, setStealName] = useState('')
  const [stealing, setStealing] = useState(false)
  const [animMode, setAnimMode] = useState<'walk' | 'run' | 'idle'>('walk')
  const [cosmeticTab, setCosmeticTab] = useState<'capes' | 'wings' | 'halo' | 'pets' | 'aura' | 'bandana'>('wings')
  const [webglError, setWebglError] = useState(false)

  // Initialize smooth 60fps Three.js / skinview3d Canvas
  useEffect(() => {
    if (!canvasRef.current) return
    try {
      const viewer = new skinview3d.SkinViewer({
        canvas: canvasRef.current,
        width: 380,
        height: 460,
        skin: activeAccount.skinDataUrl || buildProceduralSkinDataUrl(activeAccount.username)
      })
      viewer.fov = 52
      viewer.zoom = 0.85
      viewer.autoRotate = true
      viewer.autoRotateSpeed = 0.55
      viewer.animation = new skinview3d.WalkingAnimation()
      viewer.controls.enableZoom = true
      viewer.controls.enablePan = false

      const group = new THREE.Group()
      viewer.playerObject.add(group as unknown as Parameters<typeof viewer.playerObject.add>[0])
      cosmeticsGroupRef.current = group
      viewerRef.current = viewer

      return () => {
        viewer.dispose()
        viewerRef.current = null
        cosmeticsGroupRef.current = null
      }
    } catch {
      setWebglError(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Update Skin & Model dynamically
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    const src = activeAccount.skinDataUrl || buildProceduralSkinDataUrl(activeAccount.username)
    viewer
      .loadSkin(src, { model: activeAccount.skinModel === 'slim' ? 'slim' : 'default' })
      .catch(() => {})
  }, [activeAccount.skinDataUrl, activeAccount.skinModel, activeAccount.username])

  // Update Cape & 3D Three.js Cosmetics (Wings, Halo, Bandana)
  useEffect(() => {
    const viewer = viewerRef.current
    const group = cosmeticsGroupRef.current
    if (!viewer || !group) return

    // Cape
    const capeObj = CAPE_CATALOG.find((c) => c.id === activeAccount.cosmetics.capeId)
    if (capeObj) {
      viewer.loadCape(buildCapeTextureDataUrl(capeObj)).catch(() => {})
    } else {
      viewer.resetCape()
    }

    // Clear previous 3D cosmetic meshes
    while (group.children.length > 0) {
      const child = group.children[0]
      group.remove(child)
    }

    // 3D Wings attached to player back
    const wing = WINGS_CATALOG.find((w) => w.id === activeAccount.cosmetics.wingsId)
    if (wing) {
      const wingMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(wing.color),
        emissive: new THREE.Color(wing.glowColor),
        emissiveIntensity: 0.45,
        roughness: 0.25,
        metalness: 0.5,
        side: THREE.DoubleSide
      })
      const shape = new THREE.Shape()
      shape.moveTo(0, 0)
      shape.lineTo(11, 7)
      shape.lineTo(13, 2)
      shape.lineTo(8, -6)
      shape.lineTo(3, -3)
      shape.closePath()
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false })

      const leftWing = new THREE.Mesh(geo, wingMat)
      leftWing.position.set(1.5, 4, -2.8)
      leftWing.rotation.y = -0.45
      group.add(leftWing)

      const rightWing = new THREE.Mesh(geo, wingMat)
      rightWing.scale.x = -1
      rightWing.position.set(-1.5, 4, -2.8)
      rightWing.rotation.y = 0.45
      group.add(rightWing)
    }

    // 3D Floating Halo / Crown / Horns / Cat Ears above head
    const halo = HALO_CATALOG.find((h) => h.id === activeAccount.cosmetics.haloId)
    if (halo) {
      if (halo.style === 'horns') {
        const hornMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color('#450a0a'),
          emissive: new THREE.Color(halo.color),
          emissiveIntensity: 0.5
        })
        const coneGeo = new THREE.ConeGeometry(1.1, 4.2, 6)
        const leftHorn = new THREE.Mesh(coneGeo, hornMat)
        leftHorn.position.set(2.8, 15.2, 1.2)
        leftHorn.rotation.z = -0.35
        const rightHorn = new THREE.Mesh(coneGeo, hornMat)
        rightHorn.position.set(-2.8, 15.2, 1.2)
        rightHorn.rotation.z = 0.35
        group.add(leftHorn, rightHorn)
      } else if (halo.style === 'ears') {
        const earMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color('#1e1b4b'),
          emissive: new THREE.Color(halo.color),
          emissiveIntensity: 0.65
        })
        const earGeo = new THREE.ConeGeometry(1.6, 3.0, 4)
        const lEar = new THREE.Mesh(earGeo, earMat)
        lEar.position.set(2.7, 15.1, 0.5)
        const rEar = new THREE.Mesh(earGeo, earMat)
        rEar.position.set(-2.7, 15.1, 0.5)
        group.add(lEar, rEar)
      } else {
        const haloGeo =
          halo.style === 'crown'
            ? new THREE.CylinderGeometry(4.4, 4.1, 1.5, 8, 1, true)
            : new THREE.TorusGeometry(4.6, 0.45, 12, 36)
        const haloMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(halo.color),
          emissive: new THREE.Color(halo.color),
          emissiveIntensity: 0.75,
          metalness: 0.6,
          roughness: 0.2
        })
        const mesh = new THREE.Mesh(haloGeo, haloMat)
        mesh.position.set(0, 15.8, 0)
        if (halo.style !== 'crown') mesh.rotation.x = Math.PI / 2
        if (halo.style === 'orbit') mesh.rotation.z = 0.28
        group.add(mesh)
      }
    }

    // 3D Floating Companion Pet beside shoulder
    const pet = PET_CATALOG.find((p) => p.id === activeAccount.cosmetics.petId)
    if (pet) {
      const petGroup = new THREE.Group()
      petGroup.position.set(-10.5, 9.5, 1.0)
      const bodyGeo = new THREE.BoxGeometry(3.8, 3.4, 4.2)
      const bodyMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pet.color),
        emissive: new THREE.Color(pet.accentColor),
        emissiveIntensity: 0.35,
        transparent: pet.style === 'ghost' || pet.style === 'slime',
        opacity: pet.style === 'ghost' || pet.style === 'slime' ? 0.78 : 1
      })
      petGroup.add(new THREE.Mesh(bodyGeo, bodyMat))
      const eyeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pet.accentColor),
        emissive: new THREE.Color(pet.accentColor),
        emissiveIntensity: 1.0
      })
      const eyeGeo = new THREE.BoxGeometry(0.9, 0.9, 0.4)
      const lEye = new THREE.Mesh(eyeGeo, eyeMat)
      lEye.position.set(0.9, 0.3, 2.2)
      const rEye = new THREE.Mesh(eyeGeo, eyeMat)
      rEye.position.set(-0.9, 0.3, 2.2)
      petGroup.add(lEye, rEye)
      group.add(petGroup)
    }

    // 3D Orbiting Aura Crystals around torso
    const aura = AURA_CATALOG.find((a) => a.id === activeAccount.cosmetics.auraId)
    if (aura) {
      const crystalGeo = new THREE.OctahedronGeometry(1.15, 0)
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2
        const cMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(i % 2 === 0 ? aura.color : aura.accentColor),
          emissive: new THREE.Color(i % 2 === 0 ? aura.color : aura.accentColor),
          emissiveIntensity: 0.85
        })
        const cMesh = new THREE.Mesh(crystalGeo, cMat)
        cMesh.position.set(Math.cos(ang) * 9.5, 2.5 + (i % 2) * 1.4, Math.sin(ang) * 9.5)
        group.add(cMesh)
      }
    }

    // 3D Bandana around forehead
    const bandana = BANDANA_CATALOG.find((b) => b.id === activeAccount.cosmetics.bandanaId)
    if (bandana) {
      const bandGeo = new THREE.BoxGeometry(8.5, 1.6, 8.5)
      const bandMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(bandana.color),
        emissive: new THREE.Color(bandana.accentColor),
        emissiveIntensity: 0.2
      })
      const bandMesh = new THREE.Mesh(bandGeo, bandMat)
      bandMesh.position.set(0, 12.2, 0)
      group.add(bandMesh)
    }
    // Auto-broadcast cosmetics live over MQTT to all Obsidian players in-game
    if (window.clientAPI) {
      window.clientAPI
        .syncSkinAndCosmetics(activeAccount, profile.version, profile.gameDirectory)
        .catch(() => {})
    }
  }, [activeAccount, profile.version, profile.gameDirectory])

  // Switch animation smoothly
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    if (animMode === 'walk') {
      const anim = new skinview3d.WalkingAnimation()
      anim.speed = 0.9
      viewer.animation = anim
    } else if (animMode === 'run') {
      const anim = new skinview3d.RunningAnimation()
      anim.speed = 1.15
      viewer.animation = anim
    } else {
      viewer.animation = new skinview3d.IdleAnimation()
    }
  }, [animMode])

  const handleStealSkin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!stealName.trim()) return
    setStealing(true)
    try {
      if (window.clientAPI) {
        const res = await window.clientAPI.fetchSkinByUsername(stealName.trim())
        if (res) {
          updateActiveAccountSkin({
            skinDataUrl: res.dataUrl,
            skinModel: res.model,
            skinSourceName: res.resolvedName
          })
          pushToast({
            type: 'success',
            title: `Skin di "${res.resolvedName}" applicata!`,
            description: 'Pronta e sincronizzata nel CustomSkinLoader locale per modalità Cracked.'
          })
          setStealName('')
        } else {
          pushToast({
            type: 'error',
            title: 'Skin non trovata',
            description: `Nessun player Mojang trovato con nome "${stealName}".`
          })
        }
      } else {
        pushToast({
          type: 'info',
          title: 'Anteprima Browser',
          description: 'Lo Skin Stealer usa le API Mojang nel backend Electron.'
        })
      }
    } finally {
      setStealing(false)
    }
  }

  const handleUploadSkin = async () => {
    if (window.clientAPI) {
      const file = await window.clientAPI.selectSkinFile()
      if (file) {
        updateActiveAccountSkin({
          skinDataUrl: file.dataUrl,
          skinSourceName: file.fileName
        })
        pushToast({
          type: 'success',
          title: `Skin locale caricata (${file.fileName})`,
          description: 'Applicata al modello 3D e al server texture locale.'
        })
      }
    }
  }

  const handleSyncToProfile = async () => {
    if (window.clientAPI) {
      const res = await window.clientAPI.syncSkinAndCosmetics(
        activeAccount,
        profile.version,
        profile.gameDirectory
      )
      pushToast({
        type: 'success',
        title: `Skin & Cosmetici Iniettati in MC ${profile.version}!`,
        description: `Server locale attivo (${res.skinUrl}) + CustomSkinLoader.json scritto.`
      })
    }
  }

  return (
    <div className="p-6 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* LEFT: 3D INTERACTIVE SKIN & COSMETICS STAGE */}
      <div className="lg:col-span-5 lunar-card rounded-3xl p-5 flex flex-col items-center justify-between gap-4 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none opacity-60"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(124,58,237,0.28), transparent 62%)'
          }}
        />

        <div className="relative z-10 w-full flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-white">{activeAccount.username}</h2>
            <span className="text-[11px] font-mono text-cyan-300">
              {activeAccount.type === 'cracked' ? 'Cracked SP • Skin HD Attiva' : 'Microsoft Premium'}
            </span>
          </div>
          <div className="flex items-center p-1 rounded-xl bg-[#090A0F]/80 border border-white/10 text-[11px] font-bold">
            <button
              onClick={() => setSkinModel('classic')}
              className={`px-2.5 py-1 rounded-lg ${
                activeAccount.skinModel === 'classic' ? 'bg-violet-600 text-white' : 'text-slate-400'
              }`}
            >
              Classic
            </button>
            <button
              onClick={() => setSkinModel('slim')}
              className={`px-2.5 py-1 rounded-lg ${
                activeAccount.skinModel === 'slim' ? 'bg-cyan-600 text-white' : 'text-slate-400'
              }`}
            >
              Slim
            </button>
          </div>
        </div>

        {/* 3D WebGL Canvas */}
        <div className="relative z-10 flex items-center justify-center w-full min-h-[420px]">
          {webglError ? (
            <div className="text-center text-xs text-slate-400 p-8">
              WebGL non disponibile su questa GPU. Le tue skin e i tuoi mantelli verranno comunque iniettati normalmente in-game.
            </div>
          ) : (
            <canvas ref={canvasRef} className="cursor-grab active:cursor-grabbing max-w-full" />
          )}
        </div>

        {/* Animation Controls + In-Game Sync */}
        <div className="relative z-10 w-full space-y-3">
          <div className="flex items-center justify-center gap-2">
            {[
              { id: 'walk' as const, label: 'Cammina', icon: Footprints },
              { id: 'run' as const, label: 'Corri', icon: Zap },
              { id: 'idle' as const, label: 'Fermo', icon: Pause }
            ].map((a) => {
              const Icon = a.icon
              return (
                <button
                  key={a.id}
                  onClick={() => setAnimMode(a.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                    animMode === a.id
                      ? 'bg-violet-600/30 border-violet-400/50 text-white'
                      : 'bg-[#090A0F]/70 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {a.label}
                </button>
              )
            })}
          </div>

          <button
            onClick={handleSyncToProfile}
            className="w-full py-2.5 rounded-xl bg-lunar-gradient hover:bg-lunar-gradient-hover text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lunar-sm"
          >
            <ShieldCheck className="w-4 h-4" /> Inietta Skin &amp; Mantello in MC {profile.version} (CustomSkinLoader)
          </button>
        </div>
      </div>

      {/* RIGHT: SKIN STEALER / UPLOADER + COSMETICS LOCKER */}
      <div className="lg:col-span-7 space-y-5">
        {/* Skin Stealer & PNG Upload Card */}
        <div className="lunar-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-white">Gestore Skin Cracked &amp; Premium</h2>
              <p className="text-xs text-slate-400">
                Carica un file PNG (64×64 o 64×32) oppure importa istantaneamente la skin di qualsiasi giocatore.
              </p>
            </div>
            <button
              onClick={handleUploadSkin}
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-white flex items-center gap-2 shrink-0"
            >
              <Upload className="w-4 h-4 text-cyan-400" /> Carica .PNG
            </button>
          </div>

          <form onSubmit={handleStealSkin} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={stealName}
                onChange={(e) => setStealName(e.target.value)}
                placeholder="Ruba Skin da Nickname (es. Technoblade, Dream, Marlowww)..."
                className="w-full bg-[#090A0F] border border-white/10 focus:border-violet-500 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={stealing}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-60"
            >
              {stealing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Importa Skin
            </button>
          </form>
        </div>

        {/* Cosmetics Wardrobe */}
        <div className="lunar-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-white">Armadietto Cosmetici 3D</h2>
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#090A0F] border border-white/10">
              {[
                { id: 'wings' as const, label: 'Ali 3D' },
                { id: 'halo' as const, label: 'Halo & Corna' },
                { id: 'pets' as const, label: 'Pet 3D' },
                { id: 'aura' as const, label: 'Aura 3D' },
                { id: 'capes' as const, label: 'Mantelli HD' },
                { id: 'bandana' as const, label: 'Bandane' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setCosmeticTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    cosmeticTab === tab.id ? 'bg-lunar-gradient text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {cosmeticTab === 'capes' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ capeId: null })}
                className={`p-3 rounded-xl border text-center space-y-2 transition-all ${
                  activeAccount.cosmetics.capeId === null
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.05]'
                }`}
              >
                <div className="h-24 rounded-lg border border-dashed border-white/15 flex items-center justify-center text-xs text-slate-500">
                  Nessuno
                </div>
                <div className="text-xs font-bold text-slate-300">Rimuovi Mantello</div>
              </button>

              {CAPE_CATALOG.map((cape) => {
                const equipped = activeAccount.cosmetics.capeId === cape.id
                return (
                  <button
                    key={cape.id}
                    onClick={() => updateActiveCosmetics({ capeId: cape.id })}
                    className={`p-3 rounded-xl border text-left space-y-2 transition-all relative ${
                      equipped
                        ? 'border-violet-400 bg-violet-500/15 shadow-lunar-sm'
                        : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'
                    }`}
                  >
                    {equipped && (
                      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div
                      className="h-24 rounded-lg border border-white/15 flex items-center justify-center"
                      style={{
                        background: `linear-gradient(160deg, ${cape.primaryColor}, ${cape.secondaryColor})`
                      }}
                    >
                      <div
                        className="w-8 h-8 rounded-full border-2"
                        style={{ borderColor: cape.accentColor }}
                      />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white truncate">{cape.name}</div>
                      <div className="text-[10px] text-slate-400 flex items-center justify-between">
                        <span>{cape.rarity}</span>
                        {cape.animated && <span className="text-cyan-300 font-mono">ANIMATO</span>}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'wings' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ wingsId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.wingsId
                    ? 'border-cyan-400 bg-cyan-500/10 text-white'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-400'
                }`}
              >
                Disattiva Ali 3D
              </button>
              {WINGS_CATALOG.map((w) => {
                const eq = activeAccount.cosmetics.wingsId === w.id
                return (
                  <button
                    key={w.id}
                    onClick={() => updateActiveCosmetics({ wingsId: w.id })}
                    className={`p-4 rounded-xl border text-left space-y-2 transition-all ${
                      eq ? 'border-violet-400 bg-violet-500/15' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg"
                      style={{ background: `linear-gradient(135deg, ${w.color}, ${w.glowColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{w.name}</div>
                    <div className="text-[10px] text-slate-400 uppercase font-mono">Modello 3D • {w.style}</div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'halo' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ haloId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.haloId
                    ? 'border-cyan-400 bg-cyan-500/10 text-white'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-400'
                }`}
              >
                Nessun Halo
              </button>
              {HALO_CATALOG.map((h) => {
                const eq = activeAccount.cosmetics.haloId === h.id
                return (
                  <button
                    key={h.id}
                    onClick={() => updateActiveCosmetics({ haloId: h.id })}
                    className={`p-4 rounded-xl border text-left space-y-2 ${
                      eq ? 'border-violet-400 bg-violet-500/15' : 'border-white/[0.07] bg-white/[0.02]'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-full border-4" style={{ borderColor: h.color }} />
                    <div className="text-xs font-bold text-white">{h.name}</div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'pets' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ petId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.petId
                    ? 'border-cyan-400 bg-cyan-500/10 text-white'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-400'
                }`}
              >
                Nessun Pet 3D
              </button>
              {PET_CATALOG.map((p) => {
                const eq = activeAccount.cosmetics.petId === p.id
                return (
                  <button
                    key={p.id}
                    onClick={() => updateActiveCosmetics({ petId: p.id })}
                    className={`p-4 rounded-xl border text-left space-y-1.5 transition-all relative ${
                      eq ? 'border-violet-400 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'
                    }`}
                  >
                    {eq && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div
                      className="w-9 h-9 rounded-xl border border-white/20"
                      style={{ background: `linear-gradient(135deg, ${p.color}, ${p.accentColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{p.name}</div>
                    <div className="text-[10px] text-slate-400">{p.subtitle}</div>
                    <div className="text-[9px] text-cyan-300 font-mono uppercase">3D IN-GAME • LIVE SYNC</div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'aura' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ auraId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.auraId
                    ? 'border-cyan-400 bg-cyan-500/10 text-white'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-400'
                }`}
              >
                Nessuna Aura 3D
              </button>
              {AURA_CATALOG.map((a) => {
                const eq = activeAccount.cosmetics.auraId === a.id
                return (
                  <button
                    key={a.id}
                    onClick={() => updateActiveCosmetics({ auraId: a.id })}
                    className={`p-4 rounded-xl border text-left space-y-1.5 transition-all relative ${
                      eq ? 'border-violet-400 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-white/[0.02] hover:border-white/20'
                    }`}
                  >
                    {eq && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div
                      className="w-9 h-9 rounded-full border-2 border-white/20"
                      style={{ background: `radial-gradient(circle, ${a.accentColor}, ${a.color})` }}
                    />
                    <div className="text-xs font-bold text-white">{a.name}</div>
                    <div className="text-[10px] text-slate-400">{a.subtitle}</div>
                    <div className="text-[9px] text-violet-300 font-mono uppercase">3D ORBITANTE • LIVE SYNC</div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'bandana' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ bandanaId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.bandanaId
                    ? 'border-cyan-400 bg-cyan-500/10 text-white'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-400'
                }`}
              >
                Nessuna Bandana
              </button>
              {BANDANA_CATALOG.map((b) => {
                const eq = activeAccount.cosmetics.bandanaId === b.id
                return (
                  <button
                    key={b.id}
                    onClick={() => updateActiveCosmetics({ bandanaId: b.id })}
                    className={`p-4 rounded-xl border text-left space-y-2 ${
                      eq ? 'border-violet-400 bg-violet-500/15' : 'border-white/[0.07] bg-white/[0.02]'
                    }`}
                  >
                    <div
                      className="h-3 w-12 rounded-full"
                      style={{ background: `linear-gradient(90deg, ${b.color}, ${b.accentColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{b.name}</div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
