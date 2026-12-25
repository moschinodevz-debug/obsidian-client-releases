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
      className={`liquid-glass lunar-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3.5 relative overflow-hidden ${
        mod.enabled ? 'border-violet-400/35' : 'opacity-80 hover:opacity-100'
      }`}
    >
      {/* Specular top hairline when active */}
      {mod.enabled && (
        <div
          className="absolute inset-x-0 top-0 h-[1.5px] opacity-90"
          style={{
            background: mod.chroma
              ? 'linear-gradient(90deg, #6D28D9, #A855F7, #C084FC, #7C3AED)'
              : `linear-gradient(90deg, transparent, ${mod.color}, #A855F7, transparent)`
          }}
        />
      )}

      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: mod.enabled ? `${mod.color}1C` : 'rgba(255,255,255,0.03)',
                borderColor: mod.enabled ? `${mod.color}48` : 'rgba(255,255,255,0.08)',
                color: mod.enabled ? mod.color : '#71717A'
              }}
            >
              <IconComp className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white truncate">{mod.name}</h3>
              <div className="flex items-center gap-1.5 mt-0.5">
                {mod.isHud && (
                  <span className="text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded bg-violet-500/18 text-violet-200 border border-violet-400/25">
                    HUD
                  </span>
                )}
                {mod.badge && (
                  <span className="text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded bg-white/[0.06] text-zinc-300 border border-white/[0.08]">
                    {mod.badge}
                  </span>
                )}
                {mod.keybind !== 'NONE' && (
                  <span className="text-[9px] font-mono text-zinc-500">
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
              className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all ${
                mod.favorite
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                  : 'btn-liquid-ghost text-zinc-500 hover:text-amber-300'
              }`}
              title={mod.favorite ? 'Rimuovi dai Preferiti' : 'Fissa tra i Preferiti'}
            >
              <Star className={`w-3.5 h-3.5 ${mod.favorite ? 'fill-current' : ''}`} />
            </button>
            <button
              onClick={() => onOpenSettings(mod.id)}
              className="w-7 h-7 rounded-lg btn-liquid-ghost flex items-center justify-center text-zinc-400 hover:text-white group"
              title="Configura opzioni avanzate"
            >
              <Settings2 className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-90" />
            </button>
          </div>
        </div>

        <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">{mod.description}</p>
      </div>

      {/* Bottom Toggle Bar */}
      <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06]">
        <button
          onClick={() => onOpenSettings(mod.id)}
          className="text-[11px] font-medium text-zinc-400 hover:text-violet-300 transition-colors"
        >
          Opzioni
        </button>

        <button
          onClick={() => onToggle(mod.id)}
          aria-pressed={mod.enabled}
          className={`relative w-11 h-6 rounded-full p-0.5 transition-all duration-200 border ${
            mod.enabled
              ? 'bg-lunar-gradient border-violet-300/40 shadow-lunar-sm'
              : 'bg-black/50 border-white/[0.1]'
          }`}
        >
          <span
            className={`block w-[18px] h-[18px] rounded-full bg-white shadow transition-transform duration-200 ${
              mod.enabled ? 'translate-x-5' : 'translate-x-0'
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
      { id: 'world' as FilterTab, label: `Mondo & QoL (${mods.filter((m) => m.category === 'world').length})` },
      { id: 'performance' as FilterTab, label: `FPS Boost (${mods.filter((m) => m.category === 'performance').length})` }
    ],
    [mods, favoritesCount]
  )

  const handleApplyPreset = (preset: 'pvp' | 'smp' | 'ultra-fps', label: string) => {
    applyPresetProfile(preset)
    pushToast({
      type: 'success',
      title: `Preset "${label}" applicato`,
      description: 'Tutti i moduli e lo stack FPS sono stati configurati e sincronizzati.'
    })
  }

  return (
    <div className="px-5 py-4 space-y-5 max-w-7xl mx-auto">
      {/* Header + Quick Presets */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            Moduli Client
            <span className="text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-md bg-violet-500/15 text-violet-200 border border-violet-400/30">
              {enabledCount} / {mods.length} attivi
            </span>
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Gestisci e personalizza tutti i {mods.length} moduli integrati con sincronizzazione immediata via Live Bridge.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleApplyPreset('pvp', 'PvP Competitivo')}
            className="btn-liquid-ghost px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
            Preset PvP
          </button>
          <button
            onClick={() => handleApplyPreset('smp', 'SMP & Survival')}
            className="btn-liquid-ghost px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
            Preset SMP
          </button>
          <button
            onClick={() => handleApplyPreset('ultra-fps', 'Ultra FPS Max')}
            className="btn-liquid-ghost px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5 text-emerald-400" />
            Ultra FPS
          </button>
          <button
            onClick={() => setActiveView('hud')}
            className="btn-liquid-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Apri Editor HUD
          </button>
        </div>
      </div>

      {/* Search + Category Filter Bar */}
      <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCategory(tab.id)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-all ${
                category === tab.id ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 xl:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca modulo..."
              className="w-full glass-well rounded-xl pl-9 pr-3 py-1.5 text-xs text-zinc-100 placeholder-zinc-500"
            />
          </div>
          <button
            onClick={() => setOnlyEnabled((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 whitespace-nowrap transition-all ${
              onlyEnabled
                ? 'glass-pill-active'
                : 'btn-liquid-ghost text-zinc-400'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Solo attivi
          </button>
        </div>
      </div>

      {/* Responsive Mods Grid */}
      {filteredMods.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-12 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-300">Nessun modulo trovato con questi filtri.</p>
          <button
            onClick={() => {
              setSearch('')
              setCategory('all')
              setOnlyEnabled(false)
            }}
            className="text-xs font-semibold text-violet-300 hover:text-violet-200 hover:underline"
          >
            Ripristina ricerca
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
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
