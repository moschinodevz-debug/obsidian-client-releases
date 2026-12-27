import React, { useState, useEffect, useRef } from 'react'
import {
  Minus,
  Square,
  Copy,
  X,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  UserCircle2,
  Download,
  Search,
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
  modrinth: 'Explore / Modrinth',
  gallery: 'Galleria F2',
  servers: 'Servers',
  social: 'Social & Party',
  ccg: 'Figurine CCG',
  console: 'Console & Log',
  settings: 'Impostazioni'
}

export const Titlebar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload | null>(null)
  const historyRef = useRef<ViewId[]>(['home'])
  const indexRef = useRef(0)
  const navigatingHistoryRef = useRef(false)

  const profile = useClientStore((s) => s.profile)
  const activeView = useClientStore((s) => s.activeView)
  const setAccountModalOpen = useClientStore((s) => s.setAccountModalOpen)
  const setNametagModalOpen = useClientStore((s) => s.setNametagModalOpen)
  const setCommandPaletteOpen = useClientStore((s) => s.setCommandPaletteOpen)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const activeAccount = useAuthStore((s) => s.getActiveAccount())

  useEffect(() => {
    if (navigatingHistoryRef.current) {
      navigatingHistoryRef.current = false
      return
    }
    const cur = historyRef.current[indexRef.current]
    if (cur !== activeView) {
      const nextStack = historyRef.current.slice(0, indexRef.current + 1)
      nextStack.push(activeView)
      if (nextStack.length > 24) nextStack.shift()
      historyRef.current = nextStack
      indexRef.current = nextStack.length - 1
    }
  }, [activeView])

  useEffect(() => {
    const api = window.clientAPI
    if (!api) return
    api.windowIsMaximized().then(setIsMaximized).catch(() => {})
    api.updaterGetStatus().then(setUpdateStatus).catch(() => {})
    return api.onUpdateStatus(setUpdateStatus)
  }, [])

  const canGoBack = indexRef.current > 0
  const canGoForward = indexRef.current < historyRef.current.length - 1

  const handleBack = () => {
    if (!canGoBack) return
    indexRef.current -= 1
    navigatingHistoryRef.current = true
    setActiveView(historyRef.current[indexRef.current])
  }

  const handleForward = () => {
    if (!canGoForward) return
    indexRef.current += 1
    navigatingHistoryRef.current = true
    setActiveView(historyRef.current[indexRef.current])
  }

  const handleMaximize = async () => {
    const next = await window.clientAPI?.windowMaximize()
    if (typeof next === 'boolean') setIsMaximized(next)
  }

  return (
    <header className="h-11 w-full bg-[#101218] border-b border-white/[0.07] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center pl-3 pr-0 select-none app-drag z-40 shrink-0 gap-3">
      {/* Left: Brand Lockup + Back/Forward History + Lunar Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        <button
          onClick={() => setActiveView('home')}
          className="app-no-drag flex items-center gap-2 pr-2 py-1 rounded-md hover:bg-white/[0.05] transition-colors shrink-0"
          title="Obsidian Client Home"
        >
          <img src={logoBlockImg} alt="Obsidian" className="w-5 h-5 object-contain shrink-0" />
          <span className="font-bold tracking-tight text-xs text-zinc-100 whitespace-nowrap">
            Obsidian Client
          </span>
        </button>

        <div className="app-no-drag hidden sm:flex items-center gap-0.5 pl-1 border-l border-white/[0.07]">
          <button
            onClick={handleBack}
            disabled={!canGoBack}
            className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] disabled:opacity-25 disabled:hover:bg-transparent transition-colors"
            aria-label="Indietro"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleForward}
            disabled={!canGoForward}
            className="w-6 h-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] disabled:opacity-25 disabled:hover:bg-transparent transition-colors"
            aria-label="Avanti"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden md:flex items-center gap-1.5 text-xs text-zinc-500 min-w-0 overflow-hidden whitespace-nowrap pl-1">
          <span className="truncate text-zinc-300 font-medium">{VIEW_LABELS[activeView] ?? 'Launchpad'}</span>
          <span className="text-zinc-700">/</span>
          <span className="text-[11px] font-mono text-zinc-400 shrink-0">{profile.version}</span>
        </div>
      </div>

      {/* Center: Compact Global Command Search */}
      <button
        onClick={() => setCommandPaletteOpen(true)}
        className="app-no-drag hidden md:flex items-center justify-between gap-3 w-[250px] lg:w-[320px] bg-[#0B0C10] hover:bg-[#141720] border border-white/[0.08] hover:border-white/[0.15] rounded-lg px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-300 transition-colors shrink-0"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
          <span className="truncate">Cerca mod, server, skin...</span>
        </span>
        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.05] text-zinc-400 shrink-0">
          Ctrl K
        </span>
      </button>

      {/* Right: Update Pill + Nametag + Account Pill + Native Flush Window Controls */}
      <div className="flex items-center justify-end gap-1.5 app-no-drag shrink-0 h-full">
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
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                updateStatus.state === 'downloaded'
                  ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border-emerald-500/40'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border-cyan-400/30'
              }`}
              title={updateStatus.message}
            >
              <Download className="w-3 h-3" />
              <span>
                {updateStatus.state === 'downloaded'
                  ? `Aggiorna v${updateStatus.newVersion ?? ''}`
                  : updateStatus.state === 'downloading'
                    ? `${updateStatus.percent ?? 0}%`
                    : `v${updateStatus.newVersion ?? ''}`}
              </span>
            </button>
          )}

        <button
          onClick={() => setNametagModalOpen(true)}
          className="h-7 px-2 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.07] text-[11px] font-medium text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors"
          title="Personalizza Nametag & Badge"
        >
          <Tag className="w-3 h-3 text-violet-400" />
          <span className="hidden lg:inline">Nametag</span>
        </button>

        <button
          onClick={() => setAccountModalOpen(true)}
          className="h-7 flex items-center gap-2 pl-1.5 pr-2 rounded-md bg-[#181B24] hover:bg-[#202430] border border-white/[0.08] transition-colors group"
          title="Cambia account"
        >
          <div className="w-4.5 h-4.5 w-[18px] h-[18px] rounded overflow-hidden bg-zinc-800 flex items-center justify-center shrink-0">
            {activeAccount.skinDataUrl ? (
              <img
                src={activeAccount.skinDataUrl}
                alt={activeAccount.username}
                className="w-full h-full object-cover pixelated"
                style={{ objectPosition: '12.5% 12.5%', transform: 'scale(4)' }}
              />
            ) : (
              <UserCircle2 className="w-3.5 h-3.5 text-zinc-300" />
            )}
          </div>
          <span className="text-xs font-semibold text-zinc-100 max-w-[100px] truncate">
            {activeAccount.username}
          </span>
          <span
            className={`text-[9px] font-bold uppercase px-1 py-0.5 rounded leading-none ${
              activeAccount.type === 'microsoft'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-violet-500/20 text-violet-200'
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
          <ChevronDown className="w-3 h-3 text-zinc-500 group-hover:text-zinc-200 transition-colors" />
        </button>

        {/* Flush Native Window Controls */}
        <div className="flex items-center h-full ml-1 border-l border-white/[0.06]">
          <button
            onClick={() => window.clientAPI?.windowMinimize()}
            className="w-10 h-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.07] transition-colors"
            aria-label="Riduci a icona"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleMaximize}
            className="w-10 h-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.07] transition-colors"
            aria-label="Ingrandisci"
          >
            {isMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
          </button>
          <button
            onClick={() => window.clientAPI?.windowClose()}
            className="w-10 h-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-rose-600 transition-colors"
            aria-label="Chiudi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  )
}
