import React, { useState, useEffect } from 'react'
import {
  Minus,
  Square,
  Copy,
  X,
  ChevronDown,
  ShieldCheck,
  UserCircle2,
  Radio,
  Download,
  Users,
  Search,
  ChevronRight,
  Tag
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import type { UpdateStatusPayload, ViewId } from '@/types/client'
import logoBlockImg from '@/assets/brand/logo-soloblocco.png'

const VIEW_LABELS: Record<ViewId, string> = {
  home: 'Launchpad',
  mods: 'Moduli Client',
  hud: 'Editor HUD',
  automod: 'Mod Studio',
  schematics: 'Schematics 3D',
  cosmetics: 'Skin & Cosmetici 3D',
  modrinth: 'Marketplace Modrinth',
  gallery: 'Galleria F2 & Clip',
  servers: 'Server Multiplayer',
  social: 'Social & Party',
  console: 'Console & Log',
  settings: 'Impostazioni'
}

export const Titlebar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload | null>(null)
  const metrics = useClientStore((s) => s.metrics)
  const profile = useClientStore((s) => s.profile)
  const activeView = useClientStore((s) => s.activeView)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const setAccountModalOpen = useClientStore((s) => s.setAccountModalOpen)
  const setNametagModalOpen = useClientStore((s) => s.setNametagModalOpen)
  const setCommandPaletteOpen = useClientStore((s) => s.setCommandPaletteOpen)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const activeAccount = useAuthStore((s) => s.getActiveAccount())

  useEffect(() => {
    const api = window.clientAPI
    if (!api) return
    api.windowIsMaximized().then(setIsMaximized).catch(() => {})
    api.updaterGetStatus().then(setUpdateStatus).catch(() => {})
    return api.onUpdateStatus(setUpdateStatus)
  }, [])

  const handleMaximize = async () => {
    const next = await window.clientAPI?.windowMaximize()
    if (typeof next === 'boolean') setIsMaximized(next)
  }

  return (
    <header className="h-12 w-full liquid-glass-bar border-b border-white/[0.07] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center px-3.5 select-none app-drag z-40 shrink-0 gap-3">
      {/* Left: Brand Emblem + Breadcrumb + Version & Live Status */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        <div className="w-7 h-7 rounded-lg bg-black/65 border border-violet-400/30 flex items-center justify-center shadow-[0_0_16px_rgba(139,92,246,0.22)] p-0.5 shrink-0">
          <img src={logoBlockImg} alt="Obsidian" className="w-full h-full object-contain" />
        </div>
        <div className="flex items-center gap-1.5 min-w-0 overflow-hidden whitespace-nowrap">
          <span className="font-bold tracking-[0.16em] text-xs text-white shrink-0">
            OBSIDIAN
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0 hidden sm:block" />
          <span className="text-xs font-medium text-zinc-300 truncate hidden sm:inline">
            {VIEW_LABELS[activeView] ?? 'Launchpad'}
          </span>
          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md bg-violet-500/12 text-violet-200 border border-violet-400/25 ml-1 shrink-0 hidden lg:inline-flex">
            MC {profile.version}
          </span>
        </div>

        {/* Live Services (only shown on wide displays so nothing collides at 1320px) */}
        <div className="hidden 2xl:flex items-center gap-2 ml-1.5 pl-2.5 border-l border-white/[0.08] text-[11px] text-zinc-400 whitespace-nowrap shrink-0">
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
            Mojang &amp; Modrinth
          </span>
          <span className="text-zinc-700">/</span>
          <span className="flex items-center gap-1.5 font-mono">
            <Radio
              className={`w-3 h-3 ${
                metrics.bridgeConnected || isGameRunning
                  ? 'text-violet-400 animate-pulse'
                  : 'text-zinc-600'
              }`}
            />
            WS:{metrics.bridgePort}
          </span>
          {(metrics.onlinePeersCount ?? 0) > 0 && (
            <>
              <span className="text-zinc-700">/</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-violet-500/12 text-violet-200 border border-violet-400/25 font-medium">
                <Users className="w-3 h-3 text-violet-300" />
                {metrics.onlinePeersCount} online
              </span>
            </>
          )}
        </div>
      </div>

      {/* Center: Recessed Command Palette Search Bar */}
      <button
        onClick={() => setCommandPaletteOpen(true)}
        className="app-no-drag hidden md:flex items-center justify-between gap-3 w-[280px] lg:w-[340px] glass-well hover:border-violet-400/35 rounded-xl px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 shrink-0"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-violet-400 shrink-0" />
          <span className="truncate">Cerca moduli, server, skin o azioni...</span>
        </span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-zinc-300 shrink-0">
          Ctrl K
        </span>
      </button>

      {/* Right: Update Pill + Quick Actions + Window Controls */}
      <div className="flex items-center justify-end gap-1.5 app-no-drag shrink-0">
        {updateStatus &&
          (updateStatus.state === 'available' ||
            updateStatus.state === 'downloading' ||
            updateStatus.state === 'downloaded') && (
            <button
              onClick={() => {
                if (updateStatus.state === 'downloaded') {
                  window.clientAPI?.updaterInstall()
                } else if (updateStatus.releaseUrl) {
                  window.open(updateStatus.releaseUrl, '_blank')
                } else {
                  setActiveView('settings')
                }
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                updateStatus.state === 'downloaded'
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border-emerald-400/40'
                  : 'bg-violet-500/18 hover:bg-violet-500/28 text-violet-100 border-violet-400/35'
              }`}
              title={updateStatus.message}
            >
              <Download className="w-3 h-3" />
              <span>
                {updateStatus.state === 'downloaded'
                  ? `Aggiorna v${updateStatus.newVersion ?? ''}`
                  : updateStatus.state === 'downloading'
                    ? `Update ${updateStatus.percent ?? 0}%`
                    : `Update v${updateStatus.newVersion ?? ''}`}
              </span>
            </button>
          )}

        <button
          onClick={() => setNametagModalOpen(true)}
          className="btn-liquid-ghost px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5"
          title="Modifica Colore Logo & Badge Nametag"
        >
          <Tag className="w-3.5 h-3.5 text-violet-300" />
          <span className="hidden lg:inline">Nametag</span>
        </button>

        <button
          onClick={() => setAccountModalOpen(true)}
          className="btn-liquid-ghost flex items-center gap-2 px-2.5 py-1 rounded-lg group"
          title="Cambia account Cracked o Microsoft Premium"
        >
          <div className="w-5 h-5 rounded-md overflow-hidden bg-lunar-gradient flex items-center justify-center shrink-0 ring-1 ring-white/15">
            {activeAccount.skinDataUrl ? (
              <img
                src={activeAccount.skinDataUrl}
                alt={activeAccount.username}
                className="w-full h-full object-cover pixelated"
                style={{ objectPosition: '12.5% 12.5%', transform: 'scale(4)' }}
              />
            ) : (
              <UserCircle2 className="w-3.5 h-3.5 text-white" />
            )}
          </div>
          <div className="flex items-center gap-1.5 text-left">
            <span className="text-xs font-semibold text-zinc-100 max-w-[110px] truncate">
              {activeAccount.username}
            </span>
            <span
              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                activeAccount.type === 'microsoft'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                  : 'bg-violet-500/18 text-violet-200 border border-violet-400/30'
              }`}
            >
              {activeAccount.type === 'microsoft' ? (
                <span className="inline-flex items-center gap-0.5">
                  <ShieldCheck className="w-2.5 h-2.5" /> PRO
                </span>
              ) : (
                'SP'
              )}
            </span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white transition-colors" />
        </button>

        {/* Window Controls */}
        <div className="flex items-center ml-1 border-l border-white/[0.08] pl-2 gap-0.5">
          <button
            onClick={() => window.clientAPI?.windowMinimize()}
            className="w-8 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
            aria-label="Riduci a icona"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleMaximize}
            className="w-8 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
            aria-label="Ingrandisci"
          >
            {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
          </button>
          <button
            onClick={() => window.clientAPI?.windowClose()}
            className="w-8 h-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-white hover:bg-rose-500/85 transition-colors"
            aria-label="Chiudi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  )
}
