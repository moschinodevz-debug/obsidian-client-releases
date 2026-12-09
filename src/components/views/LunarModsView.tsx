import React, { useState, useMemo, useDeferredValue } from 'react'
import * as LucideIcons from 'lucide-react'
import { Search, Settings2, Sparkles, LayoutGrid, CheckCircle2, Zap } from 'lucide-react'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useClientStore } from '@/store/useClientStore'
import type { ModCategory, ModConfig } from '@/types/client'

type FilterTab = 'all' | ModCategory

const CATEGORY_TABS: { id: FilterTab; label: string }[] = [
  { id: 'all', label: 'Tutte (56)' },
  { id: 'hud', label: 'HUD & Display (16)' },
  { id: 'pvp', label: 'PvP & Movimento (14)' },
  { id: 'world', label: 'Mondo, Grafica & QoL (17)' },
  { id: 'performance', label: 'FPS Boost Stack (9)' }
]

interface ModCardProps {
  mod: ModConfig
  onToggle: (id: string) => void
  onOpenSettings: (id: string) => void
}

// Memoized ModCard guarantees 60–144fps scrolling across all 56 Lunar modules
const ModCard = React.memo<ModCardProps>(({ mod, onToggle, onOpenSettings }) => {
  const IconComp =
    (LucideIcons as unknown as Record<string, React.FC<{ className?: string }>>)[mod.icon] ??
    Sparkles

  return (
    <div
      className={`lunar-card lunar-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3.5 relative overflow-hidden ${
        mod.enabled ? 'border-violet-500/35' : 'opacity-80 hover:opacity-100'
      }`}
    >
      {/* Subtle top glow when active */}
      {mod.enabled && (
        <div
          className="absolute inset-x-0 top-0 h-[2px] opacity-85"
          style={{
            background: mod.chroma
              ? 'linear-gradient(90deg, #7C3AED, #06B6D4, #10B981, #F59E0B)'
              : `linear-gradient(90deg, ${mod.color}, #06B6D4)`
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
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-300">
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

          {/* Gear Settings Button with smooth rotate on hover */}
          <button
            onClick={() => onOpenSettings(mod.id)}
            className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-violet-500/25 border border-white/[0.06] hover:border-violet-400/40 flex items-center justify-center text-slate-400 hover:text-white transition-all group shrink-0"
            title="Configura opzioni avanzate"
          >
            <Settings2 className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
          </button>
        </div>

        <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{mod.description}</p>
      </div>

      {/* Bottom Toggle Bar */}
      <div className="flex items-center justify-between pt-2.5 border-t border-white/[0.06]">
        <button
          onClick={() => onOpenSettings(mod.id)}
          className="text-[11px] font-semibold text-slate-400 hover:text-cyan-300 transition-colors"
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
    return mods.filter((m) => {
      if (category !== 'all' && m.category !== category) return false
      if (onlyEnabled && !m.enabled) return false
      if (!q) return true
      return (
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [mods, category, onlyEnabled, deferredSearch])

  const enabledCount = useMemo(() => mods.filter((m) => m.enabled).length, [mods])

  const handleApplyPreset = (preset: 'pvp' | 'smp' | 'ultra-fps', label: string) => {
    applyPresetProfile(preset)
    pushToast({
      type: 'success',
      title: `Preset "${label}" applicato`,
      description: 'Tutte le mod e lo stack FPS sono stati configurati e sincronizzati.'
    })
  }

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      {/* Header + Quick Presets */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            Suite Mod Lunar Client
            <span className="text-xs font-mono px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {enabledCount} / {mods.length} ATTIVE
            </span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Attiva, disattiva e personalizza tutte le 56 mod con 1 click. Sincronizzazione istantanea via WebSocket.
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
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCategory(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                category === tab.id
                  ? 'bg-violet-600/30 text-white border border-violet-500/50 shadow-lunar-sm'
                  : 'bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca mod (es. Keystrokes, Zoom)..."
              className="w-full bg-[#12141D] border border-white/10 focus:border-cyan-400 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none"
            />
          </div>
          <button
            onClick={() => setOnlyEnabled((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              onlyEnabled
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                : 'bg-[#12141D] border-white/10 text-slate-400 hover:text-white'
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
              onOpenSettings={setSelectedModId}
            />
          ))}
        </div>
      )}
    </div>
  )
}
