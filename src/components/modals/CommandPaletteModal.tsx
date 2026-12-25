import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Search,
  Play,
  Sliders,
  LayoutGrid,
  Cpu,
  Shirt,
  Compass,
  Server,
  Terminal,
  Settings,
  Home,
  X,
  ArrowRight,
  ToggleLeft,
  ToggleRight,
  Tag,
  Camera
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { triggerMinecraftLaunch } from '@/utils/launcherActions'
import type { ViewId } from '@/types/client'

const NAV_COMMANDS: { id: ViewId; label: string; hint: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'home', label: 'Launchpad', hint: 'Avvio rapido e versioni', icon: Home },
  { id: 'mods', label: 'Moduli Client', hint: 'Gestisci tutti i moduli integrati', icon: Sliders },
  { id: 'hud', label: 'Editor HUD 16:9', hint: 'Posiziona widget sullo schermo', icon: LayoutGrid },
  { id: 'automod', label: 'Mod Studio', hint: 'Compilatore automatico mod .jar', icon: Cpu },
  { id: 'cosmetics', label: 'Skin & Cosmetici 3D', hint: 'Mantelli, Ali, Halo, Corna, Pet', icon: Shirt },
  { id: 'modrinth', label: 'Marketplace Modrinth', hint: 'Mod, Modpack, Shader e Resource Pack', icon: Compass },
  { id: 'gallery', label: 'Galleria F2 & Clip', hint: 'Copia o condividi screenshot in chat amici', icon: Camera },
  { id: 'servers', label: 'Server Multiplayer', hint: 'Quick Join e Pinger Live', icon: Server },
  { id: 'console', label: 'Console & Log', hint: 'Log Minecraft e Auto-Fix', icon: Terminal },
  { id: 'settings', label: 'Impostazioni', hint: 'RAM, Java, Risoluzione e RPC', icon: Settings }
]

export const CommandPaletteModal: React.FC = () => {
  const open = useClientStore((s) => s.commandPaletteOpen)
  const setOpen = useClientStore((s) => s.setCommandPaletteOpen)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const setNametagModalOpen = useClientStore((s) => s.setNametagModalOpen)
  const setSelectedModId = useClientStore((s) => s.setSelectedModIdForModal)
  const servers = useClientStore((s) => s.servers)
  const profile = useClientStore((s) => s.profile)

  const mods = useLunarModsStore((s) => s.mods)
  const toggleMod = useLunarModsStore((s) => s.toggleMod)

  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!open)
      } else if (e.key === 'Escape' && open) {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, setOpen])

  useEffect(() => {
    if (open) {
      setQuery('')
      setTimeout(() => inputRef.current?.focus(), 30)
    }
  }, [open])

  const q = query.trim().toLowerCase()

  const filteredNav = useMemo(
    () => NAV_COMMANDS.filter((n) => !q || n.label.toLowerCase().includes(q) || n.hint.toLowerCase().includes(q)),
    [q]
  )

  const filteredMods = useMemo(() => {
    const list = q
      ? mods.filter(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            m.tags.some((t) => t.toLowerCase().includes(q))
        )
      : mods.slice(0, 6)
    return list.slice(0, 8)
  }, [mods, q])

  const filteredServers = useMemo(
    () => servers.filter((s) => !q || s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q)).slice(0, 4),
    [servers, q]
  )

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-black/78 backdrop-blur-md flex items-start justify-center pt-20 px-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ type: 'spring', stiffness: 480, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl liquid-glass-elevated overflow-hidden"
          >
            {/* Search Input Header */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08] bg-black/45">
              <Search className="w-4 h-4 text-violet-400 shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cerca moduli, sezioni, server o avvia Minecraft..."
                className="flex-1 bg-transparent text-sm text-white placeholder-zinc-500 outline-none"
              />
              <button
                onClick={() => setOpen(false)}
                className="btn-liquid-ghost w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400"
                aria-label="Chiudi ricerca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="max-h-[60vh] smooth-scroll p-3 space-y-4">
              {/* Quick Launch + Nametag Action */}
              {(!q || 'avvia gioca play launch'.includes(q)) && (
                <button
                  onClick={() => {
                    setOpen(false)
                    triggerMinecraftLaunch()
                  }}
                  className="btn-liquid-primary w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-semibold text-xs"
                >
                  <span className="flex items-center gap-2.5">
                    <Play className="w-4 h-4 fill-current" />
                    Avvia Obsidian Client — MC {profile.version}
                  </span>
                  <span className="text-[10px] font-mono bg-white/15 px-2 py-0.5 rounded-md">LAUNCH</span>
                </button>
              )}

              {(!q || 'nametag badge logo tag personalizza'.includes(q)) && (
                <button
                  onClick={() => {
                    setOpen(false)
                    setNametagModalOpen(true)
                  }}
                  className="btn-liquid-ghost w-full flex items-center justify-between px-3.5 py-2 rounded-xl font-semibold text-xs"
                >
                  <span className="flex items-center gap-2.5">
                    <Tag className="w-4 h-4 text-violet-300" />
                    Modifica Nametag, Colore Logo &amp; Badge
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">CUSTOM</span>
                </button>
              )}

              {/* Navigation Sections */}
              {filteredNav.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    Navigazione Rapida
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {filteredNav.map((item) => {
                      const Icon = item.icon
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setActiveView(item.id)
                            setOpen(false)
                          }}
                          className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-violet-500/15 border border-transparent hover:border-violet-400/30 text-left transition-all group"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 text-violet-300 shrink-0" />
                            <span className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">{item.label}</div>
                              <div className="text-[10px] text-zinc-500 truncate">{item.hint}</div>
                            </span>
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-violet-200 shrink-0" />
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Mods Results */}
              {filteredMods.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    Moduli Client ({mods.length})
                  </div>
                  <div className="space-y-1">
                    {filteredMods.map((mod) => (
                      <div
                        key={mod.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.05] hover:border-violet-400/30 transition-colors"
                      >
                        <button
                          onClick={() => {
                            setActiveView('mods')
                            setSelectedModId(mod.id)
                            setOpen(false)
                          }}
                          className="flex-1 text-left min-w-0 pr-3"
                        >
                          <div className="text-xs font-semibold text-white truncate">{mod.name}</div>
                          <div className="text-[10px] text-zinc-500 truncate">{mod.description}</div>
                        </button>
                        <button
                          onClick={() => toggleMod(mod.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-all ${
                            mod.enabled
                              ? 'glass-pill-active'
                              : 'btn-liquid-ghost text-zinc-400'
                          }`}
                        >
                          {mod.enabled ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                          {mod.enabled ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Servers */}
              {filteredServers.length > 0 && (
                <div className="space-y-1">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
                    Server Quick Join
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {filteredServers.map((srv) => (
                      <button
                        key={srv.id}
                        onClick={() => {
                          setOpen(false)
                          triggerMinecraftLaunch({ address: srv.address, port: srv.port, serverName: srv.name })
                        }}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-violet-500/15 border border-white/[0.05] hover:border-violet-400/30 text-left transition-all"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{srv.name}</div>
                          <div className="text-[10px] font-mono text-zinc-500 truncate">{srv.address}</div>
                        </div>
                        <span className="text-[10px] font-semibold text-violet-200 bg-violet-500/20 border border-violet-400/30 px-2 py-0.5 rounded-md">
                          Entra
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
