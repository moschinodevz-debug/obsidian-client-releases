import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X, Ban, Sparkles, Check, Tag } from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import {
  useAuthStore,
  NAMETAG_LOGO_COLORS,
  NAMETAG_BADGE_CATALOG
} from '@/store/useAuthStore'
import logoBlockImg from '@/assets/brand/logo-soloblocco.png'

const STYLE_OPTIONS: {
  id: 'minimal' | 'pill' | 'clean'
  label: string
  hint: string
}[] = [
  { id: 'minimal', label: 'Lunar Minimal', hint: '[Logo] Nome [Badge]' },
  { id: 'pill', label: 'Obsidian Pill', hint: '[Logo OBSIDIAN] Nome [Badge]' },
  { id: 'clean', label: 'Essenziale', hint: '[Logo] Nome' }
]

export const EditNametagModal: React.FC = () => {
  const open = useClientStore((s) => s.nametagModalOpen)
  const setOpen = useClientStore((s) => s.setNametagModalOpen)
  const pushToast = useClientStore((s) => s.pushToast)

  const activeAccount = useAuthStore((s) => s.getActiveAccount())
  const updateActiveCosmetics = useAuthStore((s) => s.updateActiveCosmetics)

  const currentLogoColor = activeAccount.cosmetics.logoColor ?? 'purple'
  const currentBadgeId = activeAccount.cosmetics.badgeId ?? null
  const currentStyle = activeAccount.cosmetics.nametagStyle ?? 'minimal'

  const [chromaTick, setChromaTick] = useState(0)

  useEffect(() => {
    if (!open || currentLogoColor !== 'chroma') return
    const timer = setInterval(() => setChromaTick((t) => (t + 1) % 360), 50)
    return () => clearInterval(timer)
  }, [open, currentLogoColor])

  const selectedColorMeta =
    NAMETAG_LOGO_COLORS.find((c) => c.id === currentLogoColor) ?? NAMETAG_LOGO_COLORS[0]
  const selectedBadge = NAMETAG_BADGE_CATALOG.find((b) => b.id === currentBadgeId) ?? null

  const liveTintFilter =
    currentLogoColor === 'chroma'
      ? `hue-rotate(${chromaTick * 4}deg) saturate(1.6) brightness(1.15)`
      : currentLogoColor === 'none'
        ? 'grayscale(1) brightness(1.5)'
        : undefined

  const liveTintOverlay =
    currentLogoColor === 'chroma'
      ? `hsl(${(chromaTick * 4) % 360}, 85%, 64%)`
      : selectedColorMeta.hex

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-[#05030D]/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl liquid-glass border border-purple-400/35 shadow-lunar overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-purple-300/15 bg-purple-950/35">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/35 flex items-center justify-center text-purple-200">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-white">Modifica Nametag</h2>
                  <p className="text-[11px] text-purple-200/60">
                    Personalizza colore logo, stile e badge pixel su Nametag &amp; lista TAB
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-purple-500/30 flex items-center justify-center text-purple-200 transition-colors"
                aria-label="Chiudi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[82vh] smooth-scroll">
              {/* Live In-Game Nametag Preview Stage */}
              <div
                className="rounded-2xl border border-purple-300/20 py-7 px-4 flex items-center justify-center relative overflow-hidden"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, rgba(124,58,237,0.22), rgba(7,5,16,0.94))'
                }}
              >
                <div
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border transition-all"
                  style={{
                    backgroundColor: 'rgba(10, 7, 22, 0.78)',
                    borderColor: `${liveTintOverlay}55`,
                    boxShadow: `0 4px 24px ${liveTintOverlay}26`
                  }}
                >
                  <span
                    className="relative w-5 h-5 rounded-md flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${liveTintOverlay}22`,
                      boxShadow: `0 0 10px ${liveTintOverlay}55`
                    }}
                  >
                    <img
                      src={logoBlockImg}
                      alt="Obsidian Logo"
                      className="w-4 h-4 object-contain"
                      style={{ filter: liveTintFilter }}
                    />
                    {currentLogoColor !== 'purple' &&
                      currentLogoColor !== 'chroma' &&
                      currentLogoColor !== 'none' && (
                        <span
                          className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5 border border-[#090A0F]"
                          style={{ backgroundColor: selectedColorMeta.hex }}
                        />
                      )}
                  </span>

                  {currentStyle === 'pill' && (
                    <span
                      className="px-2 py-0.5 rounded-md text-[11px] font-extrabold tracking-wider text-purple-50 border border-purple-300/40"
                      style={{
                        background:
                          'linear-gradient(135deg, rgba(124,58,237,0.92), rgba(168,85,247,0.86))'
                      }}
                    >
                      OBSIDIAN
                    </span>
                  )}

                  <span className="font-mono font-bold text-sm tracking-wide text-white">
                    {activeAccount.username}
                  </span>

                  {currentStyle !== 'clean' && selectedBadge && selectedBadge.url && (
                    <img
                      src={selectedBadge.url}
                      alt={selectedBadge.name}
                      className="w-4 h-4 pixelated shrink-0"
                    />
                  )}
                </div>

                <span className="absolute bottom-2 right-3 text-[10px] font-mono text-purple-200/45 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-purple-300" /> Sync MQTT Live
                </span>
              </div>

              {/* Logo Color Selector */}
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-purple-100/85">
                  Colore Logo
                </div>
                <div className="flex flex-wrap gap-2">
                  {NAMETAG_LOGO_COLORS.map((c) => {
                    const active = currentLogoColor === c.id
                    return (
                      <button
                        key={c.id}
                        onClick={() => updateActiveCosmetics({ logoColor: c.id })}
                        className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400 text-white shadow-[0_0_14px_rgba(16,185,129,0.28)]'
                            : 'bg-purple-950/40 border-purple-300/15 text-purple-100/80 hover:border-purple-300/40 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-md flex items-center justify-center shrink-0"
                          style={{
                            background:
                              c.id === 'chroma'
                                ? 'linear-gradient(135deg, #EF4444, #FACC15, #10B981, #38BDF8, #A855F7)'
                                : c.hex
                          }}
                        >
                          <img src={logoBlockImg} alt="" className="w-3 h-3 object-contain" />
                        </span>
                        <span>{c.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Nametag Style Selector */}
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-purple-100/85">
                  Stile Nametag
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {STYLE_OPTIONS.map((opt) => {
                    const active = currentStyle === opt.id
                    return (
                      <button
                        key={opt.id}
                        onClick={() => updateActiveCosmetics({ nametagStyle: opt.id })}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-purple-600/30 border-purple-400 text-white shadow-lunar-sm'
                            : 'bg-purple-950/35 border-purple-300/15 text-purple-200/75 hover:border-purple-300/35'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[10px] font-mono text-purple-200/60 mt-0.5 truncate">
                          {opt.hint}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Badge Gallery Grid */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-purple-100/85">
                    Badge ({NAMETAG_BADGE_CATALOG.length})
                  </div>
                  {selectedBadge && (
                    <span className="text-[11px] font-semibold text-purple-200/80">
                      Selezionato: <span className="text-white">{selectedBadge.name}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-7 sm:grid-cols-9 gap-2">
                  {/* None tile */}
                  <button
                    onClick={() => updateActiveCosmetics({ badgeId: null })}
                    className={`aspect-square rounded-xl border flex items-center justify-center transition-all ${
                      currentBadgeId === null
                        ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-[0_0_12px_rgba(16,185,129,0.28)]'
                        : 'bg-purple-950/40 border-purple-300/15 text-slate-400 hover:border-purple-300/40 hover:text-white'
                    }`}
                    title="Nessun Badge"
                  >
                    <Ban className="w-4 h-4" />
                  </button>

                  {NAMETAG_BADGE_CATALOG.map((badge) => {
                    const active = currentBadgeId === badge.id
                    return (
                      <button
                        key={badge.id}
                        onClick={() => updateActiveCosmetics({ badgeId: badge.id })}
                        title={badge.name}
                        className={`aspect-square rounded-xl border flex items-center justify-center p-2 transition-all hover:scale-105 ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                            : 'bg-purple-950/40 border-purple-300/15 hover:border-purple-300/45'
                        }`}
                      >
                        <img
                          src={badge.url}
                          alt={badge.name}
                          className="w-7 h-7 pixelated object-contain"
                        />
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-purple-300/15 bg-purple-950/35 flex items-center justify-between gap-3">
              <span className="text-[11px] text-purple-200/65">
                Le modifiche si aggiornano istantaneamente su tutti i client Obsidian connessi.
              </span>
              <button
                onClick={() => {
                  setOpen(false)
                  pushToast({
                    type: 'success',
                    title: 'Nametag & Badge salvati',
                    description: 'Profilo sincronizzato in tempo reale con Minecraft.'
                  })
                }}
                className="px-4 py-2 rounded-xl bg-lunar-gradient hover:bg-lunar-gradient-hover text-xs font-bold text-white flex items-center gap-1.5 shadow-lunar-sm shrink-0"
              >
                <Check className="w-3.5 h-3.5" /> Fatto
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
