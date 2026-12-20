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
  mods: 'Mod Obsidian',
  hud: 'Editor HUD',
  automod: 'Auto-Mod Factory',
  schematics: 'Obsidian Schematics',
  cosmetics: 'Cosmetici 3D & Skin',
  modrinth: 'Modrinth Store',
  servers: 'Server Multiplayer',
  social: 'Amici & Host World',
  console: 'Console Live',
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
    <header className="h-[52px] w-full liquid-glass-bar border-b border-purple-300/15 flex items-center justify-between px-4 select-none app-drag z-40 shrink-0 gap-3">
      {/* Left: Official Logo Block Emblem + Lunar Breadcrumb + Version Chips */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-xl bg-purple-950/70 border border-purple-400/35 flex items-center justify-center shadow-lunar-sm p-0.5 shrink-0">
          <img src={logoBlockImg} alt="Obsidian" className="w-full h-full object-contain" />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-extrabold tracking-wide text-sm bg-gradient-to-r from-white via-purple-200 to-purple-300 bg-clip-text text-transparent">
            OBSIDIAN
          </span>
          <ChevronRight className="w-3.5 h-3.5 text-purple-300/45" />
          <span className="text-xs font-semibold text-purple-100/85">
            {VIEW_LABELS[activeView] ?? 'Launchpad'}
          </span>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/35 ml-1">
            MC {profile.version}
          </span>
        </div>

        {/* Live Services */}
        <div className="hidden xl:flex items-center gap-2 ml-2 pl-3 border-l border-purple-300/15 text-[11px] text-purple-200/70">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
            Modrinth &amp; Mojang
          </span>
          <span className="text-purple-300/25">/</span>
          <span className="flex items-center gap-1.5 font-mono">
            <Radio
              className={`w-3 h-3 ${
                metrics.bridgeConnected || isGameRunning ? 'text-purple-300 animate-pulse' : 'text-purple-300/40'
              }`}
            />
            WS:{metrics.bridgePort}
          </span>
          {(metrics.onlinePeersCount ?? 0) > 0 && (
            <>
              <span className="text-purple-300/25">/</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-100 border border-purple-400/35 font-semibold">
                <Users className="w-3 h-3 text-purple-300" />
                {metrics.onlinePeersCount} online
              </span>
            </>
          )}
        </div>
      </div>

      {/* Center: Lunar v3-Style Frosted Command Palette Search Bar */}
      <button
        onClick={() => setCommandPaletteOpen(true)}
        className="app-no-drag hidden md:flex items-center justify-between gap-4 w-full max-w-sm px-3.5 py-1.5 rounded-xl bg-purple-950/45 hover:bg-purple-900/50 border border-purple-300/20 hover:border-purple-300/40 text-xs text-purple-200/75 hover:text-white transition-all shadow-inner"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          <span className="truncate">Cerca Mod Obsidian, Server, Skin...</span>
        </span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-purple-400/15 border border-purple-300/20 text-purple-200 shrink-0">
          CTRL K
        </span>
      </button>

      {/* Right: Update Pill + Quick Account Switcher + Frameless Window Controls */}
      <div className="flex items-center gap-2 app-no-drag shrink-0">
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
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all animate-pulse ${
                updateStatus.state === 'downloaded'
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border-emerald-400/50 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                  : 'bg-purple-500/25 hover:bg-purple-500/35 text-purple-100 border-purple-300/50 shadow-lunar-sm'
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
          className="px-2.5 py-1.5 rounded-xl bg-purple-950/50 hover:bg-purple-800/50 border border-purple-300/20 hover:border-purple-300/45 text-[11px] font-bold text-purple-100 flex items-center gap-1.5 transition-all"
          title="Modifica Colore Logo & Badge Nametag"
        >
          <Tag className="w-3.5 h-3.5 text-purple-300" />
          <span className="hidden lg:inline">Nametag</span>
        </button>

        <button
          onClick={() => setAccountModalOpen(true)}
          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl bg-purple-950/50 hover:bg-purple-900/55 border border-purple-300/20 hover:border-purple-300/45 transition-all duration-150 group"
          title="Cambia account Cracked o Microsoft Premium"
        >
          <div className="w-5 h-5 rounded-md overflow-hidden bg-lunar-gradient flex items-center justify-center shrink-0">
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
            <span className="text-xs font-semibold text-white max-w-[110px] truncate">
              {activeAccount.username}
            </span>
            <span
              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                activeAccount.type === 'microsoft'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                  : 'bg-purple-500/25 text-purple-200 border border-purple-400/35'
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
          <ChevronDown className="w-3.5 h-3.5 text-purple-200/70 group-hover:text-white transition-colors" />
        </button>

        {/* Window Buttons */}
        <div className="flex items-center ml-1 border-l border-purple-300/15 pl-2 gap-0.5">
          <button
            onClick={() => window.clientAPI?.windowMinimize()}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-purple-200/75 hover:text-white hover:bg-purple-500/20 transition-colors"
            aria-label="Riduci a icona"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            onClick={handleMaximize}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-purple-200/75 hover:text-white hover:bg-purple-500/20 transition-colors"
            aria-label="Ingrandisci"
          >
            {isMaximized ? <Copy className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => window.clientAPI?.windowClose()}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-purple-200/75 hover:text-white hover:bg-rose-500/80 transition-colors"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  )
}
