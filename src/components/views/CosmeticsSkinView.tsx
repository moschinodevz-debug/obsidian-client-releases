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
  ShieldCheck,
  Tag,
  Bookmark,
  Trash2,
  Server,
  Copy,
  Play,
  Square,
  RotateCcw,
  Wand2
} from 'lucide-react'
import {
  useAuthStore,
  CAPE_CATALOG,
  WINGS_CATALOG,
  HALO_CATALOG,
  BANDANA_CATALOG,
  PET_CATALOG,
  AURA_CATALOG,
  BACK_CATALOG,
  SUIT_CATALOG,
  COMPANION_CATALOG,
  NAMETAG_BADGE_CATALOG,
  NAMETAG_LOGO_COLORS,
  type CapeCatalogItem
} from '@/store/useAuthStore'
import { useClientStore } from '@/store/useClientStore'
import { buildCosmetics3DScene, type Cosmetics3DHandle } from '@/utils/cosmeticMeshes3D'
import {
  EMOTE_CATALOG,
  DEFAULT_EMOTE_WHEEL,
  ANIMATION_PACK_CATALOG,
  TRAIL_CATALOG,
  KILL_EFFECT_CATALOG,
  applyEmotePoseToSkinViewer,
  applyAnimPackPoseToSkinViewer,
  resetPlayerPoseForPreview,
  type AnimationPackId,
  type EmoteCategory
} from '@/utils/emoteCatalog'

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

  if (cape.pattern === 'obsidian-block' || cape.pattern === 'crying-obsidian') {
    ctx.strokeStyle = cape.accentColor
    ctx.lineWidth = 1
    ctx.strokeRect(1.5, 1.5, 9, 15)
    ctx.fillStyle = cape.accentColor
    ctx.fillRect(4, 5, 4, 2)
    ctx.fillRect(3, 8, 2, 5)
    ctx.fillRect(7, 8, 2, 4)
  } else if (cape.pattern === 'thasup-purple') {
    ctx.strokeStyle = '#FDE047'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.ellipse(6, 4.5, 3, 1.1, -0.2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#7E22CE'
    ctx.fillRect(2.5, 7.5, 2, 4)
    ctx.fillRect(7.5, 7.5, 2, 4)
  } else if (cape.pattern === 'liquid-amethyst' || cape.pattern === 'royal-monarch' || cape.pattern === 'aurora-village') {
    ctx.strokeStyle = cape.accentColor
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(2, 4)
    ctx.bezierCurveTo(6, 7, 4, 11, 9, 14)
    ctx.stroke()
    ctx.fillStyle = cape.accentColor
    ctx.fillRect(5, 8, 2, 2)
  } else {
    // Emblem inside Minecraft Cape front UV (x:1..11, y:1..17)
    ctx.strokeStyle = cape.accentColor
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(6, 9, 3.2, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = cape.accentColor
    ctx.fillRect(5, 8, 2, 2)
  }
  return canvas.toDataURL('image/png')
}

export const CosmeticsSkinView: React.FC = () => {
  const activeAccount = useAuthStore((s) => s.getActiveAccount())
  const updateActiveAccountSkin = useAuthStore((s) => s.updateActiveAccountSkin)
  const updateActiveCosmetics = useAuthStore((s) => s.updateActiveCosmetics)
  const setEmoteWheelSlot = useAuthStore((s) => s.setEmoteWheelSlot)
  const resetEmoteWheel = useAuthStore((s) => s.resetEmoteWheel)
  const setSkinModel = useAuthStore((s) => s.setSkinModel)
  const savedOutfits = useAuthStore((s) => s.savedOutfits)
  const saveCurrentOutfit = useAuthStore((s) => s.saveCurrentOutfit)
  const applySavedOutfit = useAuthStore((s) => s.applySavedOutfit)
  const deleteSavedOutfit = useAuthStore((s) => s.deleteSavedOutfit)

  const profile = useClientStore((s) => s.profile)
  const updateProfile = useClientStore((s) => s.updateProfile)
  const setNametagModalOpen = useClientStore((s) => s.setNametagModalOpen)
  const pushToast = useClientStore((s) => s.pushToast)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const viewerRef = useRef<skinview3d.SkinViewer | null>(null)
  const rootCosmeticsRef = useRef<THREE.Group | null>(null)
  const headCosmeticsRef = useRef<THREE.Group | null>(null)
  const bodyCosmeticsRef = useRef<THREE.Group | null>(null)
  const rightArmCosmeticsRef = useRef<THREE.Group | null>(null)
  const leftArmCosmeticsRef = useRef<THREE.Group | null>(null)
  const rightLegCosmeticsRef = useRef<THREE.Group | null>(null)
  const leftLegCosmeticsRef = useRef<THREE.Group | null>(null)
  const cosmeticsHandleRef = useRef<Cosmetics3DHandle | null>(null)

  const [stealName, setStealName] = useState('')
  const [stealing, setStealing] = useState(false)
  const [copyingSkinCmd, setCopyingSkinCmd] = useState(false)
  const [outfitName, setOutfitName] = useState('')
  const [animMode, setAnimMode] = useState<'walk' | 'run' | 'idle'>('walk')
  const [previewEmoteId, setPreviewEmoteId] = useState<string | null>(null)
  const [activeWheelSlot, setActiveWheelSlot] = useState<number>(0)
  const [emoteSearch, setEmoteSearch] = useState('')
  const [emoteCategory, setEmoteCategory] = useState<'all' | EmoteCategory>('all')
  const [cosmeticTab, setCosmeticTab] = useState<'capes' | 'wings' | 'back' | 'halo' | 'pets' | 'suits' | 'companions' | 'aura' | 'trails' | 'bandana' | 'emotes' | 'animpacks' | 'outfits'>('wings')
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
      viewer.fov = 50
      viewer.zoom = 0.56
      viewer.autoRotate = true
      viewer.autoRotateSpeed = 0.55
      viewer.animation = new skinview3d.WalkingAnimation()
      viewer.controls.enableZoom = true
      viewer.controls.enablePan = false
      viewer.controls.minDistance = 24
      viewer.controls.maxDistance = 120
      viewer.globalLight.intensity = 2.85
      viewer.cameraLight.intensity = 1.85

      const rootGroup = new THREE.Group()
      const headGroup = new THREE.Group()
      const bodyGroup = new THREE.Group()
      const rightArmGroup = new THREE.Group()
      const leftArmGroup = new THREE.Group()
      const rightLegGroup = new THREE.Group()
      const leftLegGroup = new THREE.Group()
      viewer.playerObject.add(rootGroup as unknown as Parameters<typeof viewer.playerObject.add>[0])
      viewer.playerObject.skin.head.add(headGroup as unknown as Parameters<typeof viewer.playerObject.skin.head.add>[0])
      viewer.playerObject.skin.body.add(bodyGroup as unknown as Parameters<typeof viewer.playerObject.skin.body.add>[0])
      viewer.playerObject.skin.rightArm.add(rightArmGroup as unknown as Parameters<typeof viewer.playerObject.skin.rightArm.add>[0])
      viewer.playerObject.skin.leftArm.add(leftArmGroup as unknown as Parameters<typeof viewer.playerObject.skin.leftArm.add>[0])
      viewer.playerObject.skin.rightLeg.add(rightLegGroup as unknown as Parameters<typeof viewer.playerObject.skin.rightLeg.add>[0])
      viewer.playerObject.skin.leftLeg.add(leftLegGroup as unknown as Parameters<typeof viewer.playerObject.skin.leftLeg.add>[0])
      rootCosmeticsRef.current = rootGroup
      headCosmeticsRef.current = headGroup
      bodyCosmeticsRef.current = bodyGroup
      rightArmCosmeticsRef.current = rightArmGroup
      leftArmCosmeticsRef.current = leftArmGroup
      rightLegCosmeticsRef.current = rightLegGroup
      leftLegCosmeticsRef.current = leftLegGroup
      viewerRef.current = viewer

      let rafId = 0
      const animateCosmetics = () => {
        if (cosmeticsHandleRef.current) {
          cosmeticsHandleRef.current.update(performance.now() / 1000)
        }
        rafId = requestAnimationFrame(animateCosmetics)
      }
      rafId = requestAnimationFrame(animateCosmetics)

      return () => {
        cancelAnimationFrame(rafId)
        if (cosmeticsHandleRef.current) {
          cosmeticsHandleRef.current.dispose()
          cosmeticsHandleRef.current = null
        }
        viewer.dispose()
        viewerRef.current = null
        rootCosmeticsRef.current = null
        headCosmeticsRef.current = null
        bodyCosmeticsRef.current = null
        rightArmCosmeticsRef.current = null
        leftArmCosmeticsRef.current = null
        rightLegCosmeticsRef.current = null
        leftLegCosmeticsRef.current = null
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

  // Update Cape & 3D Three.js Cosmetics (Wings, Halo, Horns, Back, Pets, Bandana, Aura, Trail)
  useEffect(() => {
    const viewer = viewerRef.current
    const rootGroup = rootCosmeticsRef.current
    const headGroup = headCosmeticsRef.current
    const bodyGroup = bodyCosmeticsRef.current
    const rightArmGroup = rightArmCosmeticsRef.current
    const leftArmGroup = leftArmCosmeticsRef.current
    const rightLegGroup = rightLegCosmeticsRef.current
    const leftLegGroup = leftLegCosmeticsRef.current
    if (!viewer || !rootGroup || !headGroup || !bodyGroup || !rightArmGroup || !leftArmGroup || !rightLegGroup || !leftLegGroup) return

    // Cape
    const capeObj = CAPE_CATALOG.find((c) => c.id === activeAccount.cosmetics.capeId)
    if (capeObj) {
      viewer.loadCape(buildCapeTextureDataUrl(capeObj)).catch(() => {})
    } else {
      viewer.resetCape()
    }

    // Clear previous 3D cosmetic meshes cleanly from all bone containers
    if (cosmeticsHandleRef.current) {
      rootGroup.remove(cosmeticsHandleRef.current.rootGroup)
      headGroup.remove(cosmeticsHandleRef.current.headGroup)
      bodyGroup.remove(cosmeticsHandleRef.current.bodyGroup)
      rightArmGroup.remove(cosmeticsHandleRef.current.rightArmGroup)
      leftArmGroup.remove(cosmeticsHandleRef.current.leftArmGroup)
      rightLegGroup.remove(cosmeticsHandleRef.current.rightLegGroup)
      leftLegGroup.remove(cosmeticsHandleRef.current.leftLegGroup)
      cosmeticsHandleRef.current.dispose()
      cosmeticsHandleRef.current = null
    }
    for (const c of [rootGroup, headGroup, bodyGroup, rightArmGroup, leftArmGroup, rightLegGroup, leftLegGroup]) {
      while (c.children.length > 0) c.remove(c.children[0])
    }

    // Build sculpted, textured, bone-parented Three.js 3D models
    const handle = buildCosmetics3DScene(activeAccount.cosmetics)
    handle.update(performance.now() / 1000)
    cosmeticsHandleRef.current = handle
    rootGroup.add(handle.rootGroup)
    headGroup.add(handle.headGroup)
    bodyGroup.add(handle.bodyGroup)
    rightArmGroup.add(handle.rightArmGroup)
    leftArmGroup.add(handle.leftArmGroup)
    rightLegGroup.add(handle.rightLegGroup)
    leftLegGroup.add(handle.leftLegGroup)
    // Auto-broadcast cosmetics live over MQTT to all Obsidian players in-game
    if (window.clientAPI) {
      window.clientAPI
        .syncSkinAndCosmetics(activeAccount, profile.version, profile.gameDirectory)
        .catch(() => {})
    }
  }, [activeAccount, profile.version, profile.gameDirectory])

  // Switch animation / 3D Emote / Animation Pack preview smoothly
  const activePack = (activeAccount.cosmetics.animationPack ?? 'default') as AnimationPackId
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    resetPlayerPoseForPreview(viewer.playerObject)

    if (previewEmoteId) {
      const emote = previewEmoteId
      viewer.animation = new skinview3d.FunctionAnimation((player, progress) => {
        applyEmotePoseToSkinViewer(player, emote, progress)
      })
      return
    }

    if (activePack && activePack !== 'default') {
      viewer.animation = new skinview3d.FunctionAnimation((player, progress) => {
        applyAnimPackPoseToSkinViewer(player, activePack, animMode, progress)
      })
      return
    }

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
  }, [animMode, previewEmoteId, activePack])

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

  const handleCopyServerSkinCmd = async () => {
    if (!window.clientAPI) return
    setCopyingSkinCmd(true)
    try {
      const res = await window.clientAPI.getPublicSkinCommand(activeAccount)
      if (!res.command) {
        pushToast({
          type: 'warning',
          title: 'Nessuna skin pubblica generabile',
          description:
            'Importa prima una skin da nickname o carica un file .png per generare /skin.'
        })
        return
      }
      const slashCmd = `/${res.command}`
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(slashCmd)
      }
      pushToast({
        type: 'success',
        title: 'Comando /skin copiato!',
        description: `${slashCmd} — Incollalo in chat se il server disabilita i comandi automatici.`
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Errore generazione link pubblico skin',
        description: String(err)
      })
    } finally {
      setCopyingSkinCmd(false)
    }
  }

  return (
    <div className="h-full overflow-hidden p-5 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* LEFT: 3D INTERACTIVE SKIN & COSMETICS STAGE */}
      <div className="lg:col-span-5 h-full min-h-0 liquid-glass-elevated rounded-3xl p-4 flex flex-col items-center justify-between gap-3 relative overflow-hidden">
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
            <span className="text-[11px] font-mono text-purple-300">
              {activeAccount.type === 'cracked' ? 'Cracked SP • Skin HD Attiva' : 'Microsoft Premium'}
            </span>
          </div>
          <div className="flex items-center p-1 rounded-xl glass-well text-[11px] font-bold">
            <button
              onClick={() => setSkinModel('classic')}
              className={`px-2.5 py-1 rounded-lg ${
                activeAccount.skinModel === 'classic' ? 'glass-pill-active' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Classic
            </button>
            <button
              onClick={() => setSkinModel('slim')}
              className={`px-2.5 py-1 rounded-lg ${
                activeAccount.skinModel === 'slim' ? 'glass-pill-active' : 'text-zinc-400'
              }`}
            >
              Slim
            </button>
          </div>
        </div>

        {/* 3D WebGL Canvas */}
        <div className="relative z-10 flex items-center justify-center w-full flex-1 min-h-[300px]">
          {previewEmoteId && (() => {
            const em = EMOTE_CATALOG.find((x) => x.id === previewEmoteId)
            return em ? (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full liquid-glass-elevated border-violet-400/45">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: em.accentColor }} />
                <span className="text-[11px] font-bold text-white whitespace-nowrap">Emote: {em.name}</span>
                <button
                  type="button"
                  onClick={() => setPreviewEmoteId(null)}
                  className="ml-1 px-2 py-0.5 rounded-full bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 text-[10px] font-bold flex items-center gap-1"
                >
                  <Square className="w-2.5 h-2.5" /> Stop
                </button>
              </div>
            ) : null
          })()}
          {!previewEmoteId && activePack !== 'default' && (() => {
            const pk = ANIMATION_PACK_CATALOG.find((x) => x.id === activePack)
            return pk ? (
              <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full liquid-glass-elevated border-violet-400/35">
                <Wand2 className="w-3 h-3 text-violet-300" />
                <span className="text-[10px] font-bold text-violet-100 whitespace-nowrap">Pack: {pk.name}</span>
              </div>
            ) : null
          })()}
          {webglError ? (
            <div className="text-center text-xs text-zinc-400 p-8">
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
                      : 'btn-liquid-ghost text-zinc-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {a.label}
                </button>
              )
            })}
          </div>

          <button
            onClick={() => setNametagModalOpen(true)}
            className="w-full py-2.5 px-3.5 rounded-xl btn-liquid-ghost text-white font-semibold text-xs flex items-center justify-between gap-2 transition-all"
          >
            <span className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-purple-300" />
              <span>Modifica Nametag &amp; Badge</span>
            </span>
            <span className="flex items-center gap-1.5 text-[10px] font-mono text-purple-200/80">
              <span>
                {NAMETAG_LOGO_COLORS.find((c) => c.id === (activeAccount.cosmetics.logoColor ?? 'purple'))?.label ?? 'Obsidian'}
              </span>
              {(() => {
                const badgeObj = NAMETAG_BADGE_CATALOG.find((b) => b.id === activeAccount.cosmetics.badgeId)
                return badgeObj?.url ? (
                  <img src={badgeObj.url} alt={badgeObj.name} className="w-4 h-4 pixelated" />
                ) : null
              })()}
            </span>
          </button>

          <button
            onClick={handleSyncToProfile}
            className="w-full py-2.5 rounded-xl btn-liquid-primary font-semibold text-xs flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" /> Inietta Skin &amp; Mantello in MC {profile.version} (CustomSkinLoader)
          </button>
        </div>
      </div>

      {/* RIGHT: SKIN STEALER / UPLOADER + COSMETICS LOCKER (INDEPENDENT SCROLL) */}
      <div className="lg:col-span-7 h-full min-h-0 overflow-y-auto smooth-scroll pr-1.5 space-y-4">
        {/* Skin Stealer & PNG Upload Card */}
        <div className="liquid-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold text-white">Gestore Skin Cracked &amp; Premium</h2>
              <p className="text-xs text-zinc-400">
                Carica un file PNG (64×64 o 64×32) oppure importa istantaneamente la skin di qualsiasi giocatore.
              </p>
            </div>
            <button
              onClick={handleUploadSkin}
              className="px-3.5 py-2 rounded-xl btn-liquid-ghost text-xs font-semibold flex items-center gap-2 shrink-0"
            >
              <Upload className="w-4 h-4 text-violet-300" /> Carica .PNG
            </button>
          </div>

          <form onSubmit={handleStealSkin} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={stealName}
                onChange={(e) => setStealName(e.target.value)}
                placeholder="Ruba Skin da Nickname (es. Technoblade, Dream, Marlowww)..."
                className="w-full glass-well rounded-xl pl-9 pr-3 py-2.5 text-xs text-white outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={stealing}
              className="px-5 py-2.5 rounded-xl btn-liquid-primary text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60"
            >
              {stealing ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Importa Skin
            </button>
          </form>

          {/* SkinsRestorer / Aternos Skin Priority Toggle */}
          <div className="pt-3 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2 min-w-0">
              <Server className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">Priorità Skin su Server Cracked &amp; Aternos (SkinsRestorer)</div>
                <div className="text-[11px] text-zinc-400">
                  Usa &quot;Obsidian PNG&quot; per forzare la tua skin anche se Aternos invia una skin default o vecchia. Aggiornamento live.
                </div>
              </div>
            </div>
            <div className="flex items-center p-1 rounded-xl glass-well text-[11px] font-bold shrink-0">
              <button
                type="button"
                onClick={() => updateProfile({ skinPriority: 'server' })}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  (profile.skinPriority ?? 'server') === 'server'
                    ? 'glass-pill-active'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Server (/skin)
              </button>
              <button
                type="button"
                onClick={() => updateProfile({ skinPriority: 'obsidian' })}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  profile.skinPriority === 'obsidian'
                    ? 'glass-pill-active'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Obsidian PNG
              </button>
            </div>
          </div>

          {/* Public SkinsRestorer Auto-Sync (Visible to non-Obsidian players too) */}
          <div className="pt-3 border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">
                Auto-Sync /skin su Server (Visibile a TUTTI)
              </div>
              <div className="text-[11px] text-zinc-400">
                Invia automaticamente <span className="font-mono text-purple-300">/skin set</span> o{' '}
                <span className="font-mono text-purple-300">/skin url</span> quando entri in un server con SkinsRestorer, così anche chi non usa Obsidian vede la tua skin.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyServerSkinCmd}
                disabled={copyingSkinCmd}
                className="px-3 py-1.5 rounded-xl btn-liquid-ghost text-[11px] font-semibold flex items-center gap-1.5 disabled:opacity-60"
              >
                {copyingSkinCmd ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-purple-300" />
                )}
                Copia /skin per Server
              </button>
              <button
                type="button"
                onClick={() =>
                  updateProfile({
                    autoSyncSkinsRestorer: !(profile.autoSyncSkinsRestorer ?? true)
                  })
                }
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                  (profile.autoSyncSkinsRestorer ?? true)
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'btn-liquid-ghost text-zinc-400'
                }`}
              >
                {(profile.autoSyncSkinsRestorer ?? true) ? 'Attivo' : 'Disattivo'}
              </button>
            </div>
          </div>
        </div>

        {/* Cosmetics Wardrobe */}
        <div className="liquid-glass rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-white">Armadietto Cosmetici 3D</h2>
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl glass-well">
              {[
                { id: 'suits' as const, label: 'Suits 3D' },
                { id: 'companions' as const, label: 'Companions 3D' },
                { id: 'wings' as const, label: 'Ali 3D' },
                { id: 'back' as const, label: 'Schiena 3D' },
                { id: 'halo' as const, label: 'Halo & Corna' },
                { id: 'pets' as const, label: 'Pet 3D' },
                { id: 'aura' as const, label: 'Aura 3D' },
                { id: 'trails' as const, label: 'Scie & Kill FX' },
                { id: 'capes' as const, label: 'Mantelli HD' },
                { id: 'bandana' as const, label: 'Bandane' },
                { id: 'emotes' as const, label: `Emote (${EMOTE_CATALOG.length})` },
                { id: 'animpacks' as const, label: 'Animazioni (5)' },
                { id: 'outfits' as const, label: `Outfit (${savedOutfits.length})` }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setCosmeticTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    cosmeticTab === tab.id ? 'glass-pill-active' : 'text-zinc-400 hover:text-white'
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
                    ? 'border-violet-400/50 bg-violet-500/15'
                    : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                }`}
              >
                <div className="h-24 rounded-lg border border-dashed border-white/15 flex items-center justify-center text-xs text-zinc-500">
                  Nessuno
                </div>
                <div className="text-xs font-semibold text-zinc-300">Rimuovi Mantello</div>
              </button>

              {CAPE_CATALOG.map((cape) => {
                const equipped = activeAccount.cosmetics.capeId === cape.id
                return (
                  <button
                    key={cape.id}
                    onClick={() => updateActiveCosmetics({ capeId: cape.id })}
                    className={`p-3 rounded-xl border text-left space-y-2 transition-all relative ${
                      equipped
                        ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm'
                        : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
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
                      <div className="text-[10px] text-zinc-400 flex items-center justify-between">
                        <span>{cape.rarity}</span>
                        {cape.animated && <span className="text-violet-300 font-mono">ANIMATO</span>}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'suits' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ suitId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.suitId
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
                }`}
              >
                Disattiva Suit 3D
              </button>
              {SUIT_CATALOG.map((su) => {
                const eq = activeAccount.cosmetics.suitId === su.id
                return (
                  <button
                    key={su.id}
                    onClick={() => updateActiveCosmetics({ suitId: su.id })}
                    className={`p-4 rounded-xl border text-left space-y-1.5 transition-all relative ${
                      eq ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    {eq && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div
                      className="w-9 h-9 rounded-xl border border-white/20"
                      style={{ background: `linear-gradient(135deg, ${su.primaryColor}, ${su.accentColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{su.name}</div>
                    <div className="text-[10px] text-zinc-400">{su.subtitle}</div>
                    <div className="text-[9px] text-violet-300 font-mono uppercase">
                      {su.rarity} • SUIT 3D
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'companions' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ companionId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.companionId
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
                }`}
              >
                Disattiva Companion 3D
              </button>
              {COMPANION_CATALOG.map((co) => {
                const eq = activeAccount.cosmetics.companionId === co.id
                return (
                  <button
                    key={co.id}
                    onClick={() => updateActiveCosmetics({ companionId: co.id })}
                    className={`p-4 rounded-xl border text-left space-y-1.5 transition-all relative ${
                      eq ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    {eq && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div
                      className="w-9 h-9 rounded-xl border border-white/20"
                      style={{ background: `linear-gradient(135deg, ${co.primaryColor}, ${co.accentColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{co.name}</div>
                    <div className="text-[10px] text-zinc-400">{co.subtitle}</div>
                    <div className="text-[9px] text-cyan-300 font-mono uppercase">
                      {co.rarity} • COMPANION 3D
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
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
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
                      eq ? 'border-violet-400/45 bg-violet-500/15' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg"
                      style={{ background: `linear-gradient(135deg, ${w.color}, ${w.glowColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{w.name}</div>
                    <div className="text-[10px] text-zinc-400 uppercase font-mono">Modello 3D • {w.style}</div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'back' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button
                onClick={() => updateActiveCosmetics({ backId: null })}
                className={`p-4 rounded-xl border text-xs font-bold ${
                  !activeAccount.cosmetics.backId
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
                }`}
              >
                Nessun Accessorio Schiena
              </button>
              {BACK_CATALOG.map((b) => {
                const normBackId =
                  activeAccount.cosmetics.backId === 'back-crystal-greatsword'
                    ? 'back-amethyst-greatsword'
                    : activeAccount.cosmetics.backId
                const eq = normBackId === b.id
                return (
                  <button
                    key={b.id}
                    onClick={() => updateActiveCosmetics({ backId: b.id })}
                    className={`p-4 rounded-xl border text-left space-y-1.5 transition-all relative ${
                      eq ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    {eq && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div
                      className="w-9 h-9 rounded-xl border border-white/20"
                      style={{ background: `linear-gradient(135deg, ${b.color}, ${b.accentColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{b.name}</div>
                    <div className="text-[10px] text-zinc-400">{b.subtitle}</div>
                    <div className="text-[9px] text-purple-300 font-mono uppercase">3D SCHIENA • LIVE SYNC</div>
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
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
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
                    className={`p-4 rounded-xl border text-left space-y-2 transition-all ${
                      eq ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    {h.style === 'thasup' ? (
                      <div className="flex items-center justify-between">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-purple-700 to-purple-950 border border-yellow-300/60 flex items-center justify-center shadow-inner">
                          <div className="w-6 h-2.5 rounded-full border-2 border-yellow-300 -rotate-12" />
                        </div>
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-yellow-300/40">
                          VIOLA 3D
                        </span>
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full border-4" style={{ borderColor: h.color }} />
                    )}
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
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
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
                      eq ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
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
                    <div className="text-[10px] text-zinc-400">{p.subtitle}</div>
                    <div className="text-[9px] text-violet-300 font-mono uppercase">3D IN-GAME • LIVE SYNC</div>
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
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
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
                      eq ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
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
                    <div className="text-[10px] text-zinc-400">{a.subtitle}</div>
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
                    ? 'border-violet-400/50 bg-violet-500/15 text-white'
                    : 'border-white/[0.07] bg-black/35 text-zinc-400 hover:border-violet-400/30 hover:text-zinc-100'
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
                    className={`p-4 rounded-xl border text-left space-y-2 transition-all relative ${
                      eq ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm' : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    {eq && (
                      <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                    <div
                      className="h-3.5 w-14 rounded-full border border-white/20"
                      style={{ background: `linear-gradient(90deg, ${b.color}, ${b.accentColor})` }}
                    />
                    <div className="text-xs font-bold text-white">{b.name}</div>
                    <div className="text-[9px] text-purple-300 font-mono uppercase">3D HEADWEAR • LIVE SYNC</div>
                  </button>
                )
              })}
            </div>
          )}

          {cosmeticTab === 'emotes' && (() => {
            const currentWheel =
              Array.isArray(activeAccount.cosmetics.emoteWheel) && activeAccount.cosmetics.emoteWheel.length === 8
                ? activeAccount.cosmetics.emoteWheel
                : DEFAULT_EMOTE_WHEEL
            const q = emoteSearch.trim().toLowerCase()
            const filteredEmotes = EMOTE_CATALOG.filter((em) => {
              const catOk = emoteCategory === 'all' || em.category === emoteCategory
              const searchOk = !q || em.name.toLowerCase().includes(q) || em.subtitle.toLowerCase().includes(q)
              return catOk && searchOk
            })
            return (
              <div className="space-y-4">
                <div className="p-3.5 rounded-2xl glass-well border-violet-400/20 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-white">
                        La Tua Ruota Emote (Tasto B) — Seleziona 8 tra {EMOTE_CATALOG.length} Emote
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Clicca uno slot (#{activeWheelSlot + 1} attivo), poi assegna qualsiasi emote dalla lista sotto e guardala in 3D a sinistra.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetEmoteWheel()
                        pushToast({
                          type: 'info',
                          title: 'Ruota Emote ripristinata',
                          description: 'Tornata ai 8 preset iniziali incluso Take the L.'
                        })
                      }}
                      className="px-2.5 py-1.5 rounded-lg btn-liquid-ghost text-[11px] font-semibold flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Default
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                    {/* Interactive 8-petal Radial Wheel SVG Preview */}
                    <div className="md:col-span-5 flex items-center justify-center">
                      <svg viewBox="0 0 260 260" className="w-52 h-52 select-none">
                        <defs>
                          <radialGradient id="wheelGlow" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.35" />
                            <stop offset="100%" stopColor="#040307" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        <circle cx="130" cy="130" r="124" fill="url(#wheelGlow)" />
                        {currentWheel.map((eid, idx) => {
                          const em = EMOTE_CATALOG.find((x) => x.id === eid)
                          const isSelected = idx === activeWheelSlot
                          const step = (Math.PI * 2) / 8
                          const start = -Math.PI / 2 - step / 2 + idx * step + 0.035
                          const end = -Math.PI / 2 - step / 2 + (idx + 1) * step - 0.035
                          const mid = (start + end) / 2
                          const rIn = 46
                          const rOut = 116
                          const x1 = 130 + Math.cos(start) * rIn
                          const y1 = 130 + Math.sin(start) * rIn
                          const x2 = 130 + Math.cos(start) * rOut
                          const y2 = 130 + Math.sin(start) * rOut
                          const x3 = 130 + Math.cos(end) * rOut
                          const y3 = 130 + Math.sin(end) * rOut
                          const x4 = 130 + Math.cos(end) * rIn
                          const y4 = 130 + Math.sin(end) * rIn
                          const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} A ${rOut} ${rOut} 0 0 1 ${x3.toFixed(1)} ${y3.toFixed(1)} L ${x4.toFixed(1)} ${y4.toFixed(1)} A ${rIn} ${rIn} 0 0 0 ${x1.toFixed(1)} ${y1.toFixed(1)} Z`
                          const lx = 130 + Math.cos(mid) * 82
                          const ly = 130 + Math.sin(mid) * 82
                          const shortName = (em?.name ?? eid).slice(0, 9)
                          return (
                            <g
                              key={`wheel-svg-${idx}`}
                              onClick={() => {
                                setActiveWheelSlot(idx)
                                if (em) setPreviewEmoteId(em.id)
                              }}
                              className="cursor-pointer"
                            >
                              <path
                                d={d}
                                fill={isSelected ? 'rgba(139, 92, 246, 0.42)' : 'rgba(20, 22, 34, 0.88)'}
                                stroke={isSelected ? (em?.accentColor ?? '#C084FC') : 'rgba(255,255,255,0.12)'}
                                strokeWidth={isSelected ? 2 : 1}
                              />
                              <circle cx={lx} cy={ly - 7} r="6.5" fill={em?.accentColor ?? '#7C3AED'} opacity="0.9" />
                              <text
                                x={lx}
                                y={ly - 4}
                                textAnchor="middle"
                                fontSize="8"
                                fontWeight="800"
                                fill="#FFFFFF"
                              >
                                {idx + 1}
                              </text>
                              <text
                                x={lx}
                                y={ly + 10}
                                textAnchor="middle"
                                fontSize="7.5"
                                fontWeight="700"
                                fill={isSelected ? '#FFFFFF' : '#CBD5E1'}
                              >
                                {shortName}
                              </text>
                            </g>
                          )
                        })}
                        <circle cx="130" cy="130" r="36" fill="#0E0B1A" stroke="#A855F7" strokeWidth="1.8" />
                        <text x="130" y="128" textAnchor="middle" fontSize="9" fontWeight="900" fill="#E9D5FF">
                          RUOTA
                        </text>
                        <text x="130" y="139" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#94A3B8">
                          TASTO B
                        </text>
                      </svg>
                    </div>

                    <div className="md:col-span-7 grid grid-cols-2 gap-2">
                      {currentWheel.map((eid, idx) => {
                        const em = EMOTE_CATALOG.find((x) => x.id === eid)
                        const isSlotSelected = idx === activeWheelSlot
                        return (
                          <button
                            key={`slot-${idx}`}
                            type="button"
                            onClick={() => {
                              setActiveWheelSlot(idx)
                              if (em) setPreviewEmoteId(em.id)
                            }}
                            className={`p-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                              isSlotSelected
                                ? 'glass-pill-active'
                                : 'glass-well hover:border-violet-400/30'
                            }`}
                          >
                            <span
                              className="w-5 h-5 rounded-full text-[10px] font-extrabold text-white flex items-center justify-center shrink-0"
                              style={{ backgroundColor: em?.accentColor ?? '#7C3AED' }}
                            >
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-white truncate">{em?.name ?? eid}</div>
                              <div className="text-[9px] text-zinc-400 truncate">{em?.looping ? 'Loop' : 'Singola'}</div>
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={emoteSearch}
                      onChange={(e) => setEmoteSearch(e.target.value)}
                      placeholder={`Cerca tra ${EMOTE_CATALOG.length} emote (es. L Dance, Billy Bounce, Griddy)...`}
                      className="w-full glass-well rounded-xl pl-8 pr-3 py-1.5 text-xs text-white outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { id: 'all' as const, label: 'Tutte' },
                      { id: 'danze' as const, label: 'Danze' },
                      { id: 'fun' as const, label: 'Fun' },
                      { id: 'acrobazie' as const, label: 'Acrobazie' },
                      { id: 'stile' as const, label: 'Stile' },
                      { id: 'chill' as const, label: 'Chill' }
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setEmoteCategory(cat.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                          emoteCategory === cat.id
                            ? 'glass-pill-active'
                            : 'btn-liquid-ghost text-zinc-400'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1">
                  {filteredEmotes.map((em) => {
                    const wheelIdx = currentWheel.indexOf(em.id)
                    const inWheel = wheelIdx >= 0
                    const isPreview = previewEmoteId === em.id
                    return (
                      <div
                        key={em.id}
                        onClick={() => setPreviewEmoteId(isPreview ? null : em.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                          isPreview
                            ? 'border-violet-400/50 bg-violet-500/15 shadow-lunar-sm'
                            : inWheel
                              ? 'border-violet-400/45 bg-violet-500/12'
                              : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: em.accentColor }}
                              />
                              <span className="text-xs font-extrabold text-white truncate">{em.name}</span>
                            </div>
                            <p className="text-[10px] text-zinc-400 mt-1 line-clamp-2">{em.subtitle}</p>
                          </div>
                          {inWheel && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9px] font-bold shrink-0">
                              Slot #{wheelIdx + 1}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.05]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setPreviewEmoteId(isPreview ? null : em.id)
                            }}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors ${
                              isPreview
                                ? 'bg-violet-500/25 text-violet-200'
                                : 'btn-liquid-ghost text-zinc-200'
                            }`}
                          >
                            {isPreview ? <Square className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                            {isPreview ? 'Stop 3D' : 'Anteprima'}
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEmoteWheelSlot(activeWheelSlot, em.id)
                              setPreviewEmoteId(em.id)
                              pushToast({
                                type: 'success',
                                title: `${em.name} -> Slot #${activeWheelSlot + 1}`,
                                description: 'Sincronizzata con la ruota radiale in-game (Tasto B).'
                              })
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                              wheelIdx === activeWheelSlot
                                ? 'bg-emerald-500 text-white'
                                : 'btn-liquid-primary text-white'
                            }`}
                          >
                            {wheelIdx === activeWheelSlot ? 'Assegnata' : `Metti in #${activeWheelSlot + 1}`}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })()}

          {cosmeticTab === 'animpacks' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl glass-well text-[11px] text-zinc-300 flex items-center justify-between gap-2">
                <span>
                  I <strong className="text-white">Pack Animazioni</strong> sostituiscono le animazioni normali di Minecraft (Idle, Camminata, Sprint, Salto e Colpi). Tutti gli utenti Obsidian ti vedranno con questo stile!
                </span>
                <span className="text-[10px] font-mono text-purple-300 shrink-0">PREVIEW LIVE 3D</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ANIMATION_PACK_CATALOG.map((pk) => {
                  const selected = activePack === pk.id
                  return (
                    <button
                      key={pk.id}
                      type="button"
                      onClick={() => {
                        setPreviewEmoteId(null)
                        updateActiveCosmetics({ animationPack: pk.id })
                        pushToast({
                          type: 'success',
                          title: `Animation Pack: ${pk.name}`,
                          description: 'Sostituite le animazioni vanilla su modello 3D e in-game.'
                        })
                      }}
                      className={`p-4 rounded-xl border text-left space-y-2.5 transition-all relative ${
                        selected
                          ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm'
                          : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: pk.accentColor }}
                        />
                        <div>
                          <div className="text-xs font-extrabold text-white">{pk.name}</div>
                          <div className="text-[10px] font-mono text-purple-300">{pk.tagline}</div>
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-300 leading-relaxed">{pk.description}</p>
                      <div className="flex flex-wrap gap-1">
                        {pk.highlights.map((tag) => (
                          <span
                            key={tag}
                            className="glass-well rounded-md px-2 py-0.5 text-[9px] font-semibold text-zinc-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {cosmeticTab === 'trails' && (
            <div className="space-y-5">
              {/* Liquid Ribbon Trails */}
              <div className="space-y-2.5">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-300">
                    Scie a Nastro Liquide (Liquid Ribbon Trails)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Scia 3D fluida e continua dietro il giocatore mentre cammini, scatti o voli, visibile a tutti i client Obsidian.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateActiveCosmetics({ trailId: null })}
                    className={`p-3 rounded-xl border text-left space-y-1.5 transition-all ${
                      !activeAccount.cosmetics.trailId
                        ? 'border-violet-400/50 bg-violet-500/15'
                        : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    <div className="text-xs font-bold text-zinc-200">Disattivata</div>
                    <div className="text-[10px] text-zinc-500">Nessuna scia dietro il personaggio</div>
                  </button>

                  {TRAIL_CATALOG.map((tr) => {
                    const equipped = activeAccount.cosmetics.trailId === tr.id
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => updateActiveCosmetics({ trailId: tr.id })}
                        className={`p-3 rounded-xl border text-left space-y-2 transition-all relative ${
                          equipped
                            ? 'border-violet-400/45 bg-violet-500/15 shadow-lunar-sm'
                            : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                        }`}
                      >
                        {equipped && (
                          <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                        <div
                          className="h-3 w-full rounded-full border border-white/15"
                          style={{
                            background: `linear-gradient(90deg, ${tr.primaryColor}, ${tr.secondaryColor})`
                          }}
                        />
                        <div className="text-xs font-extrabold text-white">{tr.name}</div>
                        <div className="text-[10px] text-zinc-400 line-clamp-2">{tr.subtitle}</div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Reactive Kill FX (Players & Mobs) */}
              <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300">
                    Effetti Reattivi Uccisione (Player &amp; Mob Kill FX)
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Esplosione 3D reattiva ogni volta che elimini un giocatore o un mob in PvP o Survival.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => updateActiveCosmetics({ killEffectId: null })}
                    className={`p-3 rounded-xl border text-left space-y-1.5 transition-all ${
                      !activeAccount.cosmetics.killEffectId
                        ? 'border-violet-400/50 bg-violet-500/15'
                        : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                    }`}
                  >
                    <div className="text-xs font-bold text-zinc-200">Nessun Effetto</div>
                    <div className="text-[10px] text-zinc-500">Eliminazioni standard</div>
                  </button>

                  {KILL_EFFECT_CATALOG.map((kf) => {
                    const equipped = activeAccount.cosmetics.killEffectId === kf.id
                    return (
                      <button
                        key={kf.id}
                        type="button"
                        onClick={() => updateActiveCosmetics({ killEffectId: kf.id })}
                        className={`p-3 rounded-xl border text-left space-y-2 transition-all relative ${
                          equipped
                            ? 'border-violet-400/50 bg-violet-500/15 shadow-lunar-sm'
                            : 'border-white/[0.07] bg-black/35 hover:border-violet-400/30'
                        }`}
                      >
                        {equipped && (
                          <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" />
                          </span>
                        )}
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                            style={{ backgroundColor: kf.accentColor }}
                          />
                          <div className="text-xs font-extrabold text-white truncate">{kf.name}</div>
                        </div>
                        <div className="text-[10px] text-zinc-400 line-clamp-2">{kf.subtitle}</div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          )}

          {cosmeticTab === 'outfits' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  const title = outfitName.trim() || `Look ${savedOutfits.length + 1}`
                  saveCurrentOutfit(title)
                  setOutfitName('')
                  pushToast({
                    type: 'success',
                    title: `Outfit "${title}" salvato`,
                    description: 'Include Skin, Mantello, Cosmetici 3D, Colore Logo e Badge.'
                  })
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={outfitName}
                  onChange={(e) => setOutfitName(e.target.value)}
                  placeholder="Nome nuovo preset outfit (es. Bedwars Viola, SMP Chill)..."
                  className="flex-1 glass-well rounded-xl px-3.5 py-2 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl btn-liquid-primary text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Bookmark className="w-3.5 h-3.5" /> Salva Outfit Attuale
                </button>
              </form>

              {savedOutfits.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-xs text-zinc-400">
                  Nessun outfit salvato ancora. Combina Skin, Ali, Mantello e Nametag poi premi &quot;Salva Outfit Attuale&quot;.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedOutfits.map((outfit) => {
                    const badgeItem = NAMETAG_BADGE_CATALOG.find((b) => b.id === outfit.cosmetics.badgeId)
                    return (
                      <div
                        key={outfit.id}
                        className="p-3.5 rounded-xl border glass-well flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-400/30 flex items-center justify-center shrink-0 overflow-hidden">
                            {badgeItem?.url ? (
                              <img src={badgeItem.url} alt={badgeItem.name} className="w-5 h-5 pixelated" />
                            ) : (
                              <Bookmark className="w-4 h-4 text-purple-300" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">{outfit.name}</div>
                            <div className="text-[10px] text-zinc-400 truncate">
                              {outfit.skinSourceName || 'Skin Personalizzata'} • {outfit.cosmetics.capeId ? 'Mantello' : 'No Mantello'}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              applySavedOutfit(outfit.id)
                              pushToast({
                                type: 'success',
                                title: `Outfit "${outfit.name}" applicato!`,
                                description: 'Sincronizzato con il viewer 3D e Minecraft.'
                              })
                            }}
                            className="px-3 py-1.5 rounded-lg btn-liquid-ghost border-violet-400/35 text-[11px] font-semibold text-white transition-colors"
                          >
                            Applica
                          </button>
                          <button
                            onClick={() => deleteSavedOutfit(outfit.id)}
                            className="w-7 h-7 rounded-lg bg-white/[0.05] hover:bg-rose-500/25 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition-colors"
                            title="Elimina outfit"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
