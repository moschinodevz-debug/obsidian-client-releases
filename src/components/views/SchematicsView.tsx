import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Boxes,
  Upload,
  Layers,
  Send,
  Trash2,
  FileUp,
  CheckCircle2,
  Image as ImageIcon,
  Hammer,
  Sprout,
  Castle
} from 'lucide-react'
import type { ObsidianSchematic } from '@/types/client'
import {
  BUILTIN_SCHEMATICS,
  computeMaterialList,
  generateSchematicFromImageData
} from '@/utils/schematicGenerator'
import { useClientStore } from '@/store/useClientStore'

type StudioTab = 'library' | 'image' | 'import'

export const SchematicsView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [tab, setTab] = useState<StudioTab>('library')
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'farm' | 'build'>('all')
  const [selected, setSelected] = useState<ObsidianSchematic>(BUILTIN_SCHEMATICS[0])
  const [activeInGameName, setActiveInGameName] = useState<string | null>(null)
  const [layerY, setLayerY] = useState(0)
  const [showLayerOnly, setShowLayerOnly] = useState(true)
  const [sending, setSending] = useState(false)

  // Image converter options
  const [imgName, setImgName] = useState('Build da Immagine')
  const [imgWidth, setImgWidth] = useState(32)
  const [imgOrientation, setImgOrientation] = useState<'vertical' | 'horizontal'>('vertical')
  const [imgEasyPalette, setImgEasyPalette] = useState(false)
  const [imgDither, setImgDither] = useState(true)
  const [rawImageEl, setRawImageEl] = useState<HTMLImageElement | null>(null)
  const [imgPreviewUrl, setImgPreviewUrl] = useState<string | null>(null)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const activeProfileKey = profile.isolatedDir ? profile.id : undefined

  useEffect(() => {
    window.clientAPI
      ?.schematicsGetActive(profile.version, profile.gameDirectory, activeProfileKey)
      .then((res) => {
        if (res?.name) setActiveInGameName(res.name)
        else setActiveInGameName(null)
      })
      .catch(() => {})
  }, [profile.version, profile.gameDirectory, activeProfileKey])

  useEffect(() => {
    setLayerY(0)
  }, [selected.id])

  // Re-quantize image whenever controls change
  useEffect(() => {
    if (!rawImageEl) return
    const aspect = rawImageEl.height / Math.max(1, rawImageEl.width)
    const targetW = Math.max(8, Math.min(64, imgWidth))
    const targetH = Math.max(8, Math.min(64, Math.round(targetW * aspect)))
    const off = document.createElement('canvas')
    off.width = targetW
    off.height = targetH
    const ctx = off.getContext('2d')
    if (!ctx) return
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(rawImageEl, 0, 0, targetW, targetH)
    const data = ctx.getImageData(0, 0, targetW, targetH)
    const generated = generateSchematicFromImageData({
      name: imgName,
      imageData: data,
      orientation: imgOrientation,
      easyPalette: imgEasyPalette,
      dither: imgDither
    })
    setSelected(generated)
  }, [rawImageEl, imgName, imgWidth, imgOrientation, imgEasyPalette, imgDither])

  // Draw crisp Layer Y / front projection blueprint canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const cw = canvas.width
    const ch = canvas.height
    ctx.fillStyle = '#05040A'
    ctx.fillRect(0, 0, cw, ch)

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(139,92,246,0.12)'
    ctx.lineWidth = 1
    for (let gx = 0; gx < cw; gx += 20) {
      ctx.beginPath()
      ctx.moveTo(gx, 0)
      ctx.lineTo(gx, ch)
      ctx.stroke()
    }
    for (let gy = 0; gy < ch; gy += 20) {
      ctx.beginPath()
      ctx.moveTo(0, gy)
      ctx.lineTo(cw, gy)
      ctx.stroke()
    }

    const isVerticalPixelArt = selected.length === 1 && selected.height > 1
    const cols = Math.max(1, selected.width)
    const rows = Math.max(1, isVerticalPixelArt ? selected.height : selected.length)
    const cell = Math.max(2, Math.floor(Math.min((cw - 24) / cols, (ch - 24) / rows)))
    const ox = Math.floor((cw - cols * cell) / 2)
    const oy = Math.floor((ch - rows * cell) / 2)

    for (const [bx, by, bz, pIdx] of selected.blocks) {
      const hex = selected.paletteColors[pIdx] ?? '#7C3AED'
      if (isVerticalPixelArt) {
        const dim = showLayerOnly && by !== layerY
        ctx.globalAlpha = dim ? 0.16 : 1.0
        ctx.fillStyle = hex
        ctx.fillRect(ox + bx * cell, oy + (selected.height - 1 - by) * cell, cell - (cell > 4 ? 1 : 0), cell - (cell > 4 ? 1 : 0))
        if (showLayerOnly && by === layerY && cell > 3) {
          ctx.strokeStyle = '#A855F7'
          ctx.strokeRect(ox + bx * cell + 0.5, oy + (selected.height - 1 - by) * cell + 0.5, cell - 1, cell - 1)
        }
      } else {
        if (showLayerOnly && by > layerY) continue
        ctx.globalAlpha = showLayerOnly && by < layerY ? 0.22 : 0.96
        ctx.fillStyle = hex
        ctx.fillRect(ox + bx * cell, oy + bz * cell, cell - (cell > 4 ? 1 : 0), cell - (cell > 4 ? 1 : 0))
        if (showLayerOnly && by === layerY && cell > 4) {
          ctx.strokeStyle = 'rgba(192,132,252,0.75)'
          ctx.strokeRect(ox + bx * cell + 0.5, oy + bz * cell + 0.5, cell - 1, cell - 1)
        }
      }
    }
    ctx.globalAlpha = 1.0
  }, [selected, layerY, showLayerOnly])

  const materials = useMemo(
    () => computeMaterialList(selected, showLayerOnly ? layerY : null),
    [selected, layerY, showLayerOnly]
  )

  const totalMaterials = useMemo(() => computeMaterialList(selected, null), [selected])

  const filteredLibrary = useMemo(() => {
    if (libraryFilter === 'all') return BUILTIN_SCHEMATICS
    return BUILTIN_SCHEMATICS.filter((s) => s.category === libraryFilter)
  }, [libraryFilter])

  const handleImageUpload = (file: File | undefined) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setImgPreviewUrl(url)
    setImgName(file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Build da Immagine')
    const img = new Image()
    img.onload = () => {
      setRawImageEl(img)
      setTab('image')
    }
    img.src = url
  }

  const handleImportFile = async () => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.schematicsImportFile()
    if (!res.ok) {
      if (res.error) {
        pushToast({ type: 'error', title: 'Importazione fallita', description: res.error })
      }
      return
    }
    if (res.schematic) {
      setSelected(res.schematic)
      pushToast({
        type: 'success',
        title: `Schematica "${res.schematic.name}" importata`,
        description: `${res.schematic.blocks.length} blocchi pronti per l'ologramma 3D.`
      })
    }
  }

  const handleSendToGame = async () => {
    if (!window.clientAPI) return
    setSending(true)
    try {
      const res = await window.clientAPI.schematicsSaveActive(
        selected,
        profile.version,
        profile.gameDirectory,
        activeProfileKey
      )
      if (!res.ok) {
        pushToast({ type: 'error', title: 'Errore invio schematica', description: res.error })
        return
      }
      setActiveInGameName(selected.name)
      pushToast({
        type: 'success',
        title: `Hologram 3D inviato: ${selected.name}`,
        description: 'In gioco premi [N] per ancorare o [U] per aprire i controlli.'
      })
    } finally {
      setSending(false)
    }
  }

  const handleClearActive = async () => {
    if (!window.clientAPI) return
    await window.clientAPI.schematicsClearActive(
      profile.version,
      profile.gameDirectory,
      activeProfileKey
    )
    setActiveInGameName(null)
    pushToast({ type: 'info', title: 'Schematica rimossa dal gioco' })
  }

  return (
    <div className="px-5 py-4 space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/12 border border-violet-400/25 text-violet-300">
            <Boxes className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">Schematics 3D</h1>
            <p className="text-xs text-zinc-400">
              Genera build da immagini o seleziona una farm Survival con ologramma 3D passo-passo.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activeInGameName && (
            <button
              onClick={handleClearActive}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/12 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Rimuovi ({activeInGameName})</span>
            </button>
          )}
          <button
            onClick={handleSendToGame}
            disabled={sending}
            className="btn-liquid-primary inline-flex h-9 items-center gap-2 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{sending ? 'Invio...' : 'Invia in Gioco (Hologram 3D)'}</span>
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'library', label: `Libreria Farm & Build (${BUILTIN_SCHEMATICS.length})`, Icon: Layers },
            { id: 'image', label: 'Immagine → Build Survival', Icon: ImageIcon },
            { id: 'import', label: 'Importa .schem / .json', Icon: FileUp }
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
              tab === id ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
            }`}
          >
            <Icon className="h-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Selector / Converter */}
        <div className="lg:col-span-5 space-y-4">
          {tab === 'library' && (
            <div className="liquid-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Scegli una schematica</span>
                <div className="flex gap-1 p-0.5 rounded-lg glass-well">
                  {(['all', 'farm', 'build'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setLibraryFilter(f)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        libraryFilter === f
                          ? 'glass-pill-active'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {f === 'all' ? 'Tutte' : f === 'farm' ? 'Farm' : 'Build'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 max-h-[440px] overflow-y-auto smooth-scroll pr-1">
                {filteredLibrary.map((item) => {
                  const active = selected.id === item.id
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className={`w-full text-left rounded-xl border p-3 transition-all ${
                        active
                          ? 'border-violet-400/50 bg-violet-500/15 shadow-lunar-sm'
                          : 'glass-well hover:border-violet-400/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {item.category === 'farm' ? (
                            <Sprout className="h-4 w-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Castle className="h-4 w-4 text-violet-300 shrink-0" />
                          )}
                          <span className="text-sm font-semibold text-white truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="rounded bg-black/50 border border-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-violet-200 shrink-0">
                          {item.width}x{item.height}x{item.length}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-zinc-400 line-clamp-2">
                        {item.description}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-500">
                        <span>{item.blocks.length} blocchi totali</span>
                        <span>{item.palette.length} materiali</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {tab === 'image' && (
            <div className="liquid-glass rounded-2xl p-4 space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="cursor-pointer rounded-xl border border-dashed border-violet-400/40 bg-violet-500/5 p-5 text-center hover:bg-violet-500/10 transition-colors"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e.target.files?.[0])}
                />
                {imgPreviewUrl ? (
                  <img
                    src={imgPreviewUrl}
                    alt="Preview"
                    className="mx-auto max-h-28 rounded-lg border border-white/10 mb-2"
                  />
                ) : (
                  <Upload className="mx-auto h-7 w-7 text-violet-300 mb-2" />
                )}
                <p className="text-xs font-semibold text-white">
                  Clicca per caricare un'immagine (PNG / JPG / WEBP)
                </p>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Conversione locale automatica in blocchi Survival reali
                </p>
              </div>

              <div>
                <label className="text-[11px] font-medium text-zinc-300 block mb-1">
                  Nome della build
                </label>
                <input
                  type="text"
                  value={imgName}
                  onChange={(e) => setImgName(e.target.value)}
                  className="h-9 w-full glass-well rounded-lg px-3 text-xs text-white"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-zinc-300 mb-1.5">
                  <span>Larghezza in blocchi</span>
                  <span className="font-mono text-violet-300">{imgWidth} blocchi</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={64}
                  step={2}
                  value={imgWidth}
                  onChange={(e) => setImgWidth(Number(e.target.value))}
                  className="w-full lunar-slider"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setImgOrientation('vertical')}
                  className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                    imgOrientation === 'vertical' ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
                  }`}
                >
                  Muro Verticale
                </button>
                <button
                  onClick={() => setImgOrientation('horizontal')}
                  className={`rounded-lg py-2 text-xs font-semibold transition-all ${
                    imgOrientation === 'horizontal' ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
                  }`}
                >
                  Pavimento / Mappa
                </button>
              </div>

              <div className="flex flex-col gap-2 text-xs text-zinc-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={imgEasyPalette}
                    onChange={(e) => setImgEasyPalette(e.target.checked)}
                    className="accent-violet-500"
                  />
                  <span>Palette economica Survival (lana, legno e pietra)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={imgDither}
                    onChange={(e) => setImgDither(e.target.checked)}
                    className="accent-violet-500"
                  />
                  <span>Sfumatura dithering Floyd-Steinberg</span>
                </label>
              </div>
            </div>
          )}

          {tab === 'import' && (
            <div className="liquid-glass rounded-2xl p-5 space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 border border-violet-400/30 text-violet-300">
                <FileUp className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Importa file schematica</h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Supporta file Sponge <span className="font-mono text-violet-300">.schem</span>{' '}
                  (WorldEdit v2/v3) e <span className="font-mono text-violet-300">.json</span>{' '}
                  Obsidian.
                </p>
              </div>
              <button
                onClick={handleImportFile}
                className="btn-liquid-primary mx-auto inline-flex h-10 items-center gap-2 rounded-xl px-5 text-xs font-semibold"
              >
                <Upload className="h-4 w-4" />
                <span>Seleziona File dal PC</span>
              </button>
            </div>
          )}

          {/* Hotkeys card */}
          <div className="liquid-glass rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <Hammer className="h-3.5 w-3.5 text-violet-300" />
              <span>Comandi in gioco</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
              <div><kbd className="rounded bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 font-mono text-violet-200">U</kbd> Menu Builder</div>
              <div><kbd className="rounded bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 font-mono text-violet-200">N</kbd> Ancora davanti</div>
              <div><kbd className="rounded bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 font-mono text-violet-200">PgUp</kbd> Livello successivo</div>
              <div><kbd className="rounded bg-white/[0.06] border border-white/[0.08] px-1.5 py-0.5 font-mono text-violet-200">PgDn</kbd> Livello precedente</div>
            </div>
          </div>
        </div>

        {/* Right: Blueprint Layer Preview + Materials */}
        <div className="lg:col-span-7 space-y-4">
          <div className="liquid-glass rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-white">{selected.name}</h2>
                  {selected.difficulty && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        selected.difficulty === 'Facile'
                          ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                          : selected.difficulty === 'Media'
                            ? 'bg-violet-500/15 border-violet-400/30 text-violet-200'
                            : 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                      }`}
                    >
                      {selected.difficulty}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {selected.width} × {selected.height} × {selected.length} •{' '}
                  {selected.blocks.length} blocchi totali
                </p>
              </div>
              <div className="flex items-center gap-2">
                {activeInGameName === selected.name && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    Attiva in gioco
                  </span>
                )}
                <button
                  onClick={() => setShowLayerOnly((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                    showLayerOnly ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
                  }`}
                >
                  {showLayerOnly ? 'Modalità Livello Y' : 'Vista Completa'}
                </button>
              </div>
            </div>

            <canvas
              ref={canvasRef}
              width={560}
              height={280}
              className="w-full h-[260px] rounded-xl border border-white/[0.08] bg-[#05040A]"
            />

            {selected.height > 1 && (
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-medium text-zinc-300 shrink-0">
                  Livello Y: <strong className="text-violet-300 font-mono">{layerY + 1}/{selected.height}</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, selected.height - 1)}
                  value={layerY}
                  onChange={(e) => setLayerY(Number(e.target.value))}
                  className="flex-1 lunar-slider"
                />
              </div>
            )}
          </div>

          <div className="liquid-glass rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-white">
                Materiali Survival {showLayerOnly ? `(Livello Y ${layerY + 1})` : '(Build Completa)'}
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                Totale: {totalMaterials.reduce((a, m) => a + m.count, 0)} blocchi
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto smooth-scroll pr-1">
              {materials.map((m) => (
                <div
                  key={m.blockId}
                  className="flex items-center justify-between rounded-lg glass-well px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-3.5 w-3.5 rounded-sm border border-white/20 shrink-0"
                      style={{ backgroundColor: m.hex }}
                    />
                    <span className="text-xs text-zinc-200 truncate">{m.label}</span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-violet-300 shrink-0 ml-2">
                    {m.stacks > 0 ? `${m.stacks}s + ${m.remainder}` : `x${m.count}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {selected.guide && selected.guide.length > 0 && (
            <div className="liquid-glass rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Hammer className="h-3.5 w-3.5 text-violet-300" />
                <span>Guida di Costruzione &amp; Orientamento</span>
              </div>
              <ol className="space-y-1.5 text-[11.5px] text-zinc-300 leading-relaxed list-decimal list-inside">
                {selected.guide.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
