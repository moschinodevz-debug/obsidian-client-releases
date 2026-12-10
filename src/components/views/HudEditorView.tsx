import React, { useState, useRef, useMemo } from 'react'
import {
  RotateCcw,
  Save,
  Magnet,
  Settings2,
  MousePointer2,
  Heart,
  Shield,
  Sparkles,
  Zap,
  Swords,
  Flame,
  Crosshair,
  Box,
  Apple,
  Music2
} from 'lucide-react'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useClientStore } from '@/store/useClientStore'
import type { ModConfig } from '@/types/client'

type PreviewBg = 'pvp' | 'vanilla' | 'cave' | 'grid'

const BACKGROUNDS: Record<PreviewBg, { label: string; style: React.CSSProperties }> = {
  pvp: {
    label: 'Arena PvP',
    style: {
      background:
        'radial-gradient(circle at 50% 35%, rgba(124,58,237,0.35), transparent 55%), linear-gradient(180deg, #1b1738 0%, #2a1f4d 45%, #161c2e 46%, #0c101b 100%)'
    }
  },
  vanilla: {
    label: 'Mondo Vanilla',
    style: {
      background:
        'linear-gradient(180deg, #3b82f6 0%, #60a5fa 44%, #38bdf8 50%, #15803d 51%, #14532d 100%)'
    }
  },
  cave: {
    label: 'Caverna',
    style: {
      background:
        'radial-gradient(circle at 70% 40%, rgba(245,158,11,0.22), transparent 45%), linear-gradient(180deg, #0b0d14 0%, #171a24 55%, #0c0e14 100%)'
    }
  },
  grid: {
    label: 'Griglia Tecnica',
    style: {
      backgroundColor: '#090A0F',
      backgroundImage:
        'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
      backgroundSize: '28px 28px'
    }
  }
}

function renderHudPreviewContent(mod: ModConfig): React.ReactNode {
  const colorStyle = mod.chroma ? undefined : { color: mod.color }
  const textCls = mod.chroma ? 'chroma-text font-bold' : 'font-bold'

  switch (mod.id) {
    case 'fps-counter':
      return <span className={`font-mono text-xs ${textCls}`} style={colorStyle}>[642 FPS]</span>
    case 'cps-counter':
      return <span className={`font-mono text-xs ${textCls}`} style={colorStyle}>[14 | 8 CPS]</span>
    case 'ping-display':
      return <span className={`font-mono text-xs ${textCls}`} style={colorStyle}>[18 ms]</span>
    case 'reach-display':
      return <span className={`font-mono text-xs ${textCls}`} style={colorStyle}>[2.94 blocks]</span>
    case 'combo-counter':
      return <span className={`font-mono text-xs ${textCls}`} style={colorStyle}>[5 Combo!]</span>
    case 'speedometer-bps':
      return <span className={`font-mono text-xs ${textCls}`} style={colorStyle}>[5.61 b/s]</span>
    case 'coordinates-hud':
      return (
        <div className="font-mono text-[10px] leading-tight space-y-0.5" style={colorStyle}>
          <div>X: 142  Y: 68  Z: -319 (NE)</div>
          <div className="text-slate-300">Bioma: Cherry Grove • N: 18 / -40</div>
        </div>
      )
    case 'keystrokes':
      return (
        <div className="space-y-1 font-mono text-[10px] text-center select-none w-[114px]">
          <div className="flex justify-center">
            <div className="w-9 h-8 rounded bg-white/15 border border-white/25 flex items-center justify-center font-bold">
              W
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {['A', 'S', 'D'].map((k) => (
              <div key={k} className="h-8 rounded bg-white/10 border border-white/20 flex items-center justify-center font-bold">
                {k}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1">
            <div className="h-8 rounded bg-violet-500/35 border border-violet-300/40 flex flex-col items-center justify-center leading-none">
              <span className="font-bold">LMB</span>
              <span className="text-[8px] text-cyan-200">14 CPS</span>
            </div>
            <div className="h-8 rounded bg-white/10 border border-white/20 flex flex-col items-center justify-center leading-none">
              <span className="font-bold">RMB</span>
              <span className="text-[8px] text-slate-300">8 CPS</span>
            </div>
          </div>
          <div className="h-5 rounded bg-white/15 border border-white/20 flex items-center justify-center">
            <span className="w-12 h-0.5 bg-white rounded-full" />
          </div>
        </div>
      )
    case 'bossbar-compass':
      return (
        <div className="w-56 font-mono text-[10px] text-center">
          <div className="flex items-center justify-between text-slate-300 px-1">
            <span>W</span>
            <span>NW</span>
            <span className="text-cyan-300 font-extrabold text-xs">N 360°</span>
            <span>NE</span>
            <span>E</span>
          </div>
          <div className="h-1 mt-1 rounded-full bg-white/15 relative">
            <div className="w-2 h-2 rounded-full bg-violet-400 absolute left-1/2 -translate-x-1/2 -top-0.5" />
          </div>
        </div>
      )
    case 'armor-status':
      return (
        <div className="space-y-1 font-mono text-[10px]">
          {[
            { label: 'Elmo', pct: 94, col: '#10B981' },
            { label: 'Corazza', pct: 86, col: '#10B981' },
            { label: 'Gambali', pct: 62, col: '#F59E0B' },
            { label: 'Stivali', pct: 24, col: '#F43F5E' }
          ].map((a) => (
            <div key={a.label} className="flex items-center gap-2">
              <Shield className="w-3 h-3" style={{ color: a.col }} />
              <span className="text-slate-200 w-12">{a.label}</span>
              <span style={{ color: a.col }}>{a.pct}%</span>
            </div>
          ))}
        </div>
      )
    case 'potion-effects':
      return (
        <div className="space-y-1 font-mono text-[10px]">
          <div className="text-purple-200 flex items-center gap-1">
            <Zap className="w-3 h-3 text-purple-300" /> Velocità II  02:14
          </div>
          <div className="text-rose-300 flex items-center gap-1">
            <Swords className="w-3 h-3 text-rose-300" /> Forza II  01:42
          </div>
        </div>
      )
    case 'target-hud':
      return (
        <div className="w-44 space-y-1.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-gradient-to-br from-violet-500 to-cyan-400 flex items-center justify-center text-[10px] font-extrabold">
                P
              </div>
              <div>
                <div className="text-[11px] font-bold text-white leading-none">ClownPierce</div>
                <div className="text-[9px] text-emerald-400 font-bold">VINCENDO • 2.4m</div>
              </div>
            </div>
            <span className="text-[10px] font-mono text-rose-300 flex items-center gap-0.5">
              <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" /> 14.5
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div className="h-full w-[72%] bg-gradient-to-r from-rose-500 to-amber-400" />
          </div>
        </div>
      )
    case 'togglesprint-sneak':
      return (
        <span className={`font-mono text-[11px] ${textCls}`} style={colorStyle}>
          {String(mod.settings.sprintText || '[Sprinting (Toggled)]')}
        </span>
      )
    case 'minimap-xaero':
      return (
        <div className="w-[104px] space-y-1 select-none">
          <div className="relative w-[100px] h-[92px] rounded-md overflow-hidden border border-violet-400/70 bg-[#14261a]">
            {/* Mini terrain grid with elevation shading & river */}
            <div
              className="absolute inset-0 opacity-90"
              style={{
                background:
                  'linear-gradient(135deg, #2d6a3e 0%, #3a854b 35%, #245735 55%, #1d4ed8 58%, #38bdf8 64%, #4d7c4f 68%, #64748b 100%)'
              }}
            />
            {/* Compass markers */}
            <span className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[8px] font-extrabold text-cyan-300 drop-shadow">N</span>
            <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[8px] font-bold text-slate-300 drop-shadow">S</span>
            <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[8px] font-bold text-slate-300 drop-shadow">W</span>
            <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[8px] font-bold text-slate-300 drop-shadow">E</span>
            {/* Entity Radar dots */}
            <span className="absolute top-4 left-4 w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_4px_#f43f5e]" />
            <span className="absolute top-7 right-4 w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_4px_#10b981]" />
            <span className="absolute bottom-5 left-6 w-1.5 h-1.5 rounded-full bg-cyan-300 shadow-[0_0_4px_#22d3ee]" />
            {/* Player center marker */}
            <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-white border border-black" />
          </div>
          <div className="text-center font-mono text-[9px] text-slate-200 leading-none">
            142, 68, -319
          </div>
        </div>
      )
    case 'scoreboard-customizer':
      return (
        <div className="w-36 font-mono text-[10px] space-y-0.5">
          <div className="text-center font-extrabold text-amber-300">OBSIDIAN PVP</div>
          <div className="text-slate-200">Kill: <span className="text-purple-300">12</span></div>
          <div className="text-slate-200">Streak: <span className="text-emerald-300">5</span></div>
          <div className="text-slate-400 text-[9px]">play.obsidian.mc</div>
        </div>
      )
    case 'obsidian-totem-counter':
      return (
        <div className="font-mono text-[11px] flex items-center gap-2" style={colorStyle}>
          <Shield className="w-3.5 h-3.5 text-purple-300" />
          <span>Totem: 4 • Pop: 2</span>
        </div>
      )
    case 'obsidian-item-counter':
      return (
        <div className="font-mono text-[10px] flex items-center gap-2.5 text-purple-100">
          <span>Gapple: 16</span>
          <span>Pearl: 8</span>
          <span>XP: 64</span>
        </div>
      )
    case 'obsidian-entity-health':
      return (
        <div className="font-mono text-[10px] flex items-center gap-1.5 text-fuchsia-200">
          <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
          <span>Player • 18.5 / 20 HP</span>
        </div>
      )
    case 'obsidian-media-hud':
      return (
        <div className="font-mono text-[10px] flex items-center gap-2 text-purple-200">
          <Music2 className="w-3.5 h-3.5 text-purple-300" />
          <span>thasup - blun7 a swishland</span>
        </div>
      )
    default:
      return <span className={`font-mono text-xs ${textCls}`} style={colorStyle}>[{mod.name}]</span>
  }
}

export const HudEditorView: React.FC = () => {
  const mods = useLunarModsStore((s) => s.mods)
  const updateHudPosition = useLunarModsStore((s) => s.updateHudPosition)
  const resetHudLayout = useLunarModsStore((s) => s.resetHudLayout)
  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)
  const setSelectedModId = useClientStore((s) => s.setSelectedModIdForModal)

  const [bg, setBg] = useState<PreviewBg>('pvp')
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null)
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null)
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null)

  const canvasRef = useRef<HTMLDivElement | null>(null)
  const dragStateRef = useRef<{
    modId: string
    offsetXPercent: number
    offsetYPercent: number
  } | null>(null)

  const hudMods = useMemo(() => mods.filter((m) => m.isHud && m.enabled && m.hud), [mods])

  const handlePointerDown = (e: React.PointerEvent, mod: ModConfig) => {
    if (!canvasRef.current || !mod.hud) return
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const rect = canvasRef.current.getBoundingClientRect()
    const pointerXPercent = ((e.clientX - rect.left) / rect.width) * 100
    const pointerYPercent = ((e.clientY - rect.top) / rect.height) * 100
    setSelectedWidgetId(mod.id)
    dragStateRef.current = {
      modId: mod.id,
      offsetXPercent: pointerXPercent - mod.hud.x,
      offsetYPercent: pointerYPercent - mod.hud.y
    }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current
    if (!drag || !canvasRef.current) return

    const rect = canvasRef.current.getBoundingClientRect()
    let rawX = ((e.clientX - rect.left) / rect.width) * 100 - drag.offsetXPercent
    let rawY = ((e.clientY - rect.top) / rect.height) * 100 - drag.offsetYPercent

    rawX = Math.max(0.5, Math.min(92, rawX))
    rawY = Math.max(1, Math.min(90, rawY))

    let guideX: number | null = null
    let guideY: number | null = null

    if (snapEnabled) {
      const SNAP_THRESHOLD = 1.6
      // Center vertical & horizontal snap guides
      if (Math.abs(rawX - 50) < SNAP_THRESHOLD) {
        rawX = 50
        guideX = 50
      } else if (Math.abs(rawX - 2) < SNAP_THRESHOLD) {
        rawX = 2
        guideX = 2
      }
      if (Math.abs(rawY - 50) < SNAP_THRESHOLD) {
        rawY = 50
        guideY = 50
      } else if (Math.abs(rawY - 3) < SNAP_THRESHOLD) {
        rawY = 3
        guideY = 3
      }

      // Snap to other widgets' X/Y edges
      for (const other of hudMods) {
        if (other.id === drag.modId || !other.hud) continue
        if (guideX === null && Math.abs(rawX - other.hud.x) < SNAP_THRESHOLD) {
          rawX = other.hud.x
          guideX = other.hud.x
        }
        if (guideY === null && Math.abs(rawY - other.hud.y) < SNAP_THRESHOLD) {
          rawY = other.hud.y
          guideY = other.hud.y
        }
      }
    }

    setSnapGuideX(guideX)
    setSnapGuideY(guideY)
    updateHudPosition(drag.modId, {
      x: Number(rawX.toFixed(1)),
      y: Number(rawY.toFixed(1))
    })
  }

  const handlePointerUp = () => {
    dragStateRef.current = null
    setSnapGuideX(null)
    setSnapGuideY(null)
  }

  const handleWheelScale = (e: React.WheelEvent, mod: ModConfig) => {
    if (!mod.hud) return
    e.preventDefault()
    e.stopPropagation()
    const delta = e.deltaY < 0 ? 0.08 : -0.08
    const nextScale = Number(Math.max(0.5, Math.min(2.5, mod.hud.scale + delta)).toFixed(2))
    updateHudPosition(mod.id, { scale: nextScale })
    setSelectedWidgetId(mod.id)
  }

  const handleSaveToDisk = async () => {
    if (window.clientAPI) {
      await window.clientAPI.writeLunarModsConfig(mods, profile.version, profile.gameDirectory)
    }
    pushToast({
      type: 'success',
      title: 'Layout HUD Salvato & Sincronizzato',
      description: `Scritto in lunar-client-config.json (MC ${profile.version}) + inviato su WebSocket Live Bridge.`
    })
  }

  const selectedMod = hudMods.find((m) => m.id === selectedWidgetId)

  return (
    <div className="p-6 space-y-4 max-w-7xl mx-auto">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            Editor Visuale HUD 16:9
            <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              {hudMods.length} WIDGET ATTIVI
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Trascina i widget con il mouse, usa la <strong>rotellina</strong> sopra un widget per ridimensionarlo (0.5x – 2.5x).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Background switcher */}
          <div className="flex items-center p-1 rounded-xl bg-[#12141D] border border-white/10">
            {(Object.keys(BACKGROUNDS) as PreviewBg[]).map((key) => (
              <button
                key={key}
                onClick={() => setBg(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  bg === key ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {BACKGROUNDS[key].label}
              </button>
            ))}
          </div>

          <button
            onClick={() => setSnapEnabled((s) => !s)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors ${
              snapEnabled
                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                : 'bg-[#12141D] border-white/10 text-slate-400'
            }`}
          >
            <Magnet className="w-3.5 h-3.5" /> Snap Magnetico
          </button>

          <button
            onClick={() => {
              resetHudLayout()
              pushToast({ type: 'info', title: 'Posizioni HUD ripristinate ai valori predefiniti.' })
            }}
            className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-slate-300 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>

          <button
            onClick={handleSaveToDisk}
            className="px-4 py-1.5 rounded-xl bg-lunar-gradient text-xs font-bold text-white flex items-center gap-1.5 shadow-lunar-sm"
          >
            <Save className="w-3.5 h-3.5" /> Salva &amp; Sync Live
          </button>
        </div>
      </div>

      {/* 16:9 Interactive Minecraft Screen Simulator */}
      <div
        ref={canvasRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onClick={() => setSelectedWidgetId(null)}
        style={BACKGROUNDS[bg].style}
        className="relative w-full aspect-video max-h-[62vh] mx-auto rounded-2xl border border-white/15 shadow-2xl overflow-hidden select-none cursor-crosshair"
      >
        {/* Center Crosshair */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-80">
          <div className="w-4 h-[2px] bg-white shadow" />
          <div className="h-4 w-[2px] bg-white shadow absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />
        </div>

        {/* Magnetic Snap Guidelines */}
        {snapGuideX !== null && (
          <div
            className="pointer-events-none absolute top-0 bottom-0 w-[1px] bg-cyan-400 shadow-[0_0_10px_#06B6D4] z-30"
            style={{ left: `${snapGuideX}%` }}
          />
        )}
        {snapGuideY !== null && (
          <div
            className="pointer-events-none absolute left-0 right-0 h-[1px] bg-violet-400 shadow-[0_0_10px_#7C3AED] z-30"
            style={{ top: `${snapGuideY}%` }}
          />
        )}

        {/* Draggable HUD Widgets */}
        {hudMods.map((mod) => {
          if (!mod.hud) return null
          const isSelected = selectedWidgetId === mod.id
          return (
            <div
              key={mod.id}
              onPointerDown={(e) => handlePointerDown(e, mod)}
              onWheel={(e) => handleWheelScale(e, mod)}
              onClick={(e) => e.stopPropagation()}
              style={{
                left: `${mod.hud.x}%`,
                top: `${mod.hud.y}%`,
                transform: `scale(${mod.hud.scale})`,
                transformOrigin: 'top left',
                backgroundColor: `rgba(9, 10, 15, ${mod.backgroundOpacity})`
              }}
              className={`absolute px-2.5 py-1.5 rounded-lg cursor-grab active:cursor-grabbing z-20 transition-shadow ${
                isSelected
                  ? 'ring-2 ring-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.5)] z-30'
                  : mod.borderEnabled
                    ? 'border border-white/15 hover:border-violet-400/70'
                    : 'hover:border hover:border-white/30'
              }`}
            >
              {renderHudPreviewContent(mod)}
            </div>
          )
        })}

        {/* Authentic Minecraft Hotbar at bottom-center */}
        <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-10">
          <div className="flex items-center justify-between w-[324px] px-1">
            <div className="flex gap-0.5">
              {Array.from({ length: 10 }).map((_, i) => (
                <Heart key={i} className="w-3 h-3 fill-rose-500 text-rose-500" />
              ))}
            </div>
            <div className="flex gap-0.5">
              {Array.from({ length: 10 }).map((_, i) => (
                <Flame key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
              ))}
            </div>
          </div>
          <div className="h-1.5 w-[324px] rounded-full bg-black/70 border border-white/20 overflow-hidden">
            <div className="h-full w-[68%] bg-emerald-400" />
          </div>
          <div className="flex items-center bg-black/65 border border-purple-300/30 rounded-lg p-0.5 gap-0.5 backdrop-blur-md">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className={`w-8 h-8 rounded-md border flex items-center justify-center ${
                  idx === 0
                    ? 'border-purple-300 bg-purple-500/25 text-purple-200'
                    : 'border-white/10 bg-white/[0.03] text-slate-400'
                }`}
              >
                {idx === 0 ? (
                  <Swords className="w-3.5 h-3.5" />
                ) : idx === 1 ? (
                  <Crosshair className="w-3.5 h-3.5" />
                ) : idx === 2 ? (
                  <Box className="w-3.5 h-3.5" />
                ) : idx === 8 ? (
                  <Apple className="w-3.5 h-3.5 text-amber-300" />
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Widget Precision Inspector Bar */}
      <div className="lunar-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        {selectedMod && selectedMod.hud ? (
          <>
            <div className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <div>
                <div className="text-sm font-bold text-white">{selectedMod.name}</div>
                <div className="text-[11px] font-mono text-slate-400">
                  X: {selectedMod.hud.x}% • Y: {selectedMod.hud.y}% • Scala: {selectedMod.hud.scale}x
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Scala</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.5}
                  step={0.05}
                  value={selectedMod.hud.scale}
                  onChange={(e) =>
                    updateHudPosition(selectedMod.id, { scale: parseFloat(e.target.value) })
                  }
                  className="w-32 lunar-slider"
                />
              </div>
              <button
                onClick={() => setSelectedModId(selectedMod.id)}
                className="px-3 py-1.5 rounded-xl bg-violet-600/25 hover:bg-violet-600/40 border border-violet-500/40 text-xs font-bold text-violet-200 flex items-center gap-1.5"
              >
                <Settings2 className="w-3.5 h-3.5" /> Personalizza Stile
              </button>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2.5 text-xs text-slate-400">
            <MousePointer2 className="w-4 h-4 text-violet-400" />
            Clicca o trascina un widget nello schermo 16:9 sopra per modificarne posizione, scala o colore.
          </div>
        )}
      </div>
    </div>
  )
}
