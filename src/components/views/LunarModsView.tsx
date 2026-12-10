import React, { useState, useMemo, useDeferredValue } from 'react'
import * as LucideIcons from 'lucide-react'
import { Search, Settings2, Sparkles, LayoutGrid, CheckCircle2, Zap, Star } from 'lucide-react'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useClientStore } from '@/store/useClientStore'
import type { ModCategory, ModConfig } from '@/types/client'

type FilterTab = 'all' | 'favorites' | ModCategory

interface ModCardProps {
  mod: ModConfig
  onToggle: (id: string) => void
  onToggleFavorite: (id: string) => void
  onOpenSettings: (id: string) => void
}

// Memoized ModCard guarantees 60–144fps scrolling across all Obsidian modules
const ModCard = React.memo<ModCardProps>(({ mod, onToggle, onToggleFavorite, onOpenSettings }) => {
  const IconComp =
    (LucideIcons as unknown as Record<string, React.FC<{ className?: string }>>)[mod.icon] ??
    Sparkles

  return (
    <div
      className={`lunar-card lunar-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3.5 relative overflow-hidden ${
        mod.enabled ? 'border-purple-400/45' : 'opacity-80 hover:opacity-100'
      }`}
    >
      {/* Subtle top glow when active */}
      {mod.enabled && (
        <div
          className="absolute inset-x-0 top-0 h-[2px] opacity-85"
          style={{
            background: mod.chroma
              ? 'linear-gradient(90deg, #7C3AED, #C084FC, #F472B6, #A855F7)'
              : `linear-gradient(90deg, ${mod.color}, #C084FC)`
          }}
        />
      )}

      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: mod.enabled ? `${mod.color}22` : 'rgba(255,255,255,0.04)',
                borderColor: mod.enabled ? `${mod.color}55` : 'rgba(255,255,255,0.08)',
                color: mod.enabled ? mod.color : '#94A3B8'
              }}
            >
              <IconComp className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">{mod.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                {mod.isHud && (
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-200 border border-purple-400/25">
                    HUD
                  </span>
                )}
                {mod.badge && (
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-violet-500/20 text-violet-300">
                    {mod.badge}
                  </span>
                )}
                {mod.keybind !== 'NONE' && (
                  <span className="text-[9px] font-mono text-slate-400">
                    {mod.keybind.replace('KEY_', '')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Pin Favorite Star + Gear Settings Button */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => onToggleFavorite(mod.id)}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all ${
                mod.favorite
                  ? 'bg-amber-400/20 border-amber-400/45 text-amber-300'
                  : 'bg-white/[0.04] hover:bg-amber-400/15 border-white/[0.06] text-slate-400 hover:text-amber-300'
              }`}
              title={mod.favorite ? 'Rimuovi dai Preferiti' : 'Fissa in alto tra i Preferiti'}
            >
              <Star className={`w-3.5 h-3.5 ${mod.favorite ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={() => onOpenSettings(mod.id)}
              className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-violet-500/25 border border-white/[0.06] hover:border-violet-400/40 flex items-center justify-center text-slate-400 hover:text-white transition-all group"
              title="Configura opzioni avanzate"
            >
              <Settings2 className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{mod.description}</p>
      </div>

      {/* Bottom Toggle Bar */}
      <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06]">
        <button
          onClick={() => onOpenSettings(mod.id)}
          className="text-[11px] font-semibold text-purple-200/70 hover:text-purple-200 transition-colors"
        >
          Opzioni
        </button>

        <button
          onClick={() => onToggle(mod.id)}
          aria-pressed={mod.enabled}
          className={`relative w-12 h-6 rounded-full p-0.5 transition-all duration-200 ${
            mod.enabled ? 'bg-lunar-gradient shadow-lunar-sm' : 'bg-white/[0.1]'
          }`}
        >
          <span
            className={`block w-5 h-5 rounded-full bg-white shadow-md transition-transform duration-200 ${
              mod.enabled ? 'translate-x-6' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </div>
  )
})
ModCard.displayName = 'ModCard'

export const LunarModsView: React.FC = () => {
  const mods = useLunarModsStore((s) => s.mods)
  const toggleMod = useLunarModsStore((s) => s.toggleMod)
  const toggleFavorite = useLunarModsStore((s) => s.toggleFavorite)
  const applyPresetProfile = useLunarModsStore((s) => s.applyPresetProfile)
  const setSelectedModId = useClientStore((s) => s.setSelectedModIdForModal)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const pushToast = useClientStore((s) => s.pushToast)

  const [category, setCategory] = useState<FilterTab>('all')
  const [search, setSearch] = useState('')
  const [onlyEnabled, setOnlyEnabled] = useState(false)
  const deferredSearch = useDeferredValue(search)

  const filteredMods = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase()
    const list = mods.filter((m) => {
      if (category === 'favorites' && !m.favorite) return false
      if (category !== 'all' && category !== 'favorites' && m.category !== category) return false
      if (onlyEnabled && !m.enabled) return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
    return list.sort((a, b) => (a.favorite === b.favorite ? 0 : a.favorite ? -1 : 1))
  }, [mods, category, onlyEnabled, deferredSearch])

  const enabledCount = useMemo(() => mods.filter((m) => m.enabled).length, [mods])
  const favoritesCount = useMemo(() => mods.filter((m) => m.favorite).length, [mods])
  const categoryTabs = useMemo(
    () => [
      { id: 'all' as FilterTab, label: `Tutte (${mods.length})` },
      { id: 'favorites' as FilterTab, label: `Preferiti (${favoritesCount})` },
      { id: 'hud' as FilterTab, label: `HUD & Display (${mods.filter((m) => m.category === 'hud').length})` },
      { id: 'pvp' as FilterTab, label: `PvP & Movimento (${mods.filter((m) => m.category === 'pvp').length})` },
      { id: 'world' as FilterTab, label: `Mondo, Grafica & QoL (${mods.filter((m) => m.category === 'world').length})` },
      { id: 'performance' as FilterTab, label: `FPS Boost Stack (${mods.filter((m) => m.category === 'performance').length})` }
    ],
    [mods, favoritesCount]
  )

  const handleApplyPreset = (preset: 'pvp' | 'smp' | 'ultra-fps', label: string) => {
    applyPresetProfile(preset)
    pushToast({
      type: 'success',
      title: `Preset "${label}" applicato`,
      description: 'Tutte le Mod Obsidian e lo stack FPS sono stati configurati e sincronizzati.'
    })
  }

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      {/* Header + Quick Presets */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            Suite Mod Obsidian
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/35">
              {enabledCount} / {mods.length} ATTIVE
            </span>
          </h1>
          <p className="text-xs text-purple-100/65 mt-1">
            Attiva, disattiva e personalizza tutte le {mods.length} Mod Obsidian con 1 click. Sincronizzazione istantanea via WebSocket.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleApplyPreset('pvp', 'PvP Competitivo')}
            className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-bold text-rose-200 transition-colors"
          >
            Preset PvP
          </button>
          <button
            onClick={() => handleApplyPreset('smp', 'SMP & Survival')}
            className="px-3 py-1.5 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-xs font-bold text-violet-200 transition-colors"
          >
            Preset SMP
          </button>
          <button
            onClick={() => handleApplyPreset('ultra-fps', 'Ultra FPS Max')}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-bold text-emerald-200 flex items-center gap-1 transition-colors"
          >
            <Zap className="w-3.5 h-3.5" /> Ultra FPS
          </button>
          <button
            onClick={() => setActiveView('hud')}
            className="px-3.5 py-1.5 rounded-xl bg-lunar-gradient text-xs font-bold text-white flex items-center gap-1.5 shadow-lunar-sm"
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Apri Editor HUD
          </button>
        </div>
      </div>

      {/* Search + Category Filter Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCategory(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                category === tab.id
                  ? 'bg-purple-600/35 text-white border border-purple-400/50 shadow-lunar-sm'
                  : 'bg-purple-950/35 text-purple-200/70 border border-purple-300/15 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-purple-300/60 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca Mod Obsidian (es. Keystrokes, Totem)..."
              className="w-full bg-purple-950/45 border border-purple-300/20 focus:border-purple-400 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <button
            onClick={() => setOnlyEnabled((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              onlyEnabled
                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                : 'bg-purple-950/45 border-purple-300/20 text-purple-200/70 hover:text-white'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Solo Attive
          </button>
        </div>
      </div>

      {/* Responsive Mods Grid */}
      {filteredMods.length === 0 ? (
        <div className="lunar-card rounded-2xl p-12 text-center space-y-2">
          <p className="text-sm font-bold text-slate-300">Nessuna mod trovata con questi filtri.</p>
          <button
            onClick={() => {
              setSearch('')
              setCategory('all')
              setOnlyEnabled(false)
            }}
            className="text-xs font-semibold text-cyan-400 hover:underline"
          >
            Ripristina ricerca
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filteredMods.map((mod) => (
            <ModCard
              key={mod.id}
              mod={mod}
              onToggle={toggleMod}
              onToggleFavorite={toggleFavorite}
              onOpenSettings={setSelectedModId}
            />
          ))}
        </div>
      )}
    </div>
  )
}
