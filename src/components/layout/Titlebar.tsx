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
  Sparkles,
  Download,
  Users
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import type { UpdateStatusPayload } from '@/types/client'

export const Titlebar: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload | null>(null)
  const metrics = useClientStore((s) => s.metrics)
  const profile = useClientStore((s) => s.profile)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const setAccountModalOpen = useClientStore((s) => s.setAccountModalOpen)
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
    <header className="h-12 w-full bg-[#090A0F]/95 border-b border-white/[0.07] flex items-center justify-between px-4 select-none app-drag z-40 shrink-0">
      {/* Left: Brand Identity + Version Pill */}
      <div className="flex items-center gap-3">
        <div className="w-7 h-7 rounded-lg bg-lunar-gradient flex items-center justify-center shadow-lunar-sm">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <div className="flex items-center gap-2">
          <span className="font-extrabold tracking-tight text-sm bg-gradient-to-r from-white via-purple-200 to-cyan-200 bg-clip-text text-transparent">
            OBSIDIAN CLIENT
          </span>
          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
            MC {profile.version}
          </span>
        </div>

        {/* Service Status Chips */}
        <div className="hidden lg:flex items-center gap-2 ml-3 pl-3 border-l border-white/[0.08] text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
            Mojang &amp; Modrinth
          </span>
          <span className="text-white/15">•</span>
          <span className="flex items-center gap-1.5 font-mono">
            <Radio
              className={`w-3 h-3 ${
                metrics.bridgeConnected || isGameRunning ? 'text-cyan-400 animate-pulse' : 'text-slate-500'
              }`}
            />
            WS:{metrics.bridgePort}
          </span>
          {(metrics.onlinePeersCount ?? 0) > 0 && (
            <>
              <span className="text-white/15">•</span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30 font-semibold">
                <Users className="w-3 h-3 text-cyan-300" />
                {metrics.onlinePeersCount} Obsidian online
              </span>
            </>
          )}
        </div>
      </div>

      {/* Right: Update Pill + Quick Account Switcher + Frameless Window Controls */}
      <div className="flex items-center gap-2 app-no-drag">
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
                  : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-400/50 shadow-[0_0_12px_rgba(245,158,11,0.3)]'
              }`}
              title={updateStatus.message}
            >
              <Download className="w-3 h-3" />
              <span>
                {updateStatus.state === 'downloaded'
                  ? `Aggiorna v${updateStatus.newVersion ?? ''}`
                  : updateStatus.state === 'downloading'
                    ? `Update ${updateStatus.percent ?? 0}%`
                    : `Aggiornamento v${updateStatus.newVersion ?? ''}`}
              </span>
            </button>
          )}
        <button
          onClick={() => setAccountModalOpen(true)}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] hover:border-violet-500/40 transition-all duration-150 group"
          title="Cambia account Cracked o Microsoft Premium"
        >
          <div className="w-5 h-5 rounded-md overflow-hidden bg-gradient-to-br from-violet-600 to-cyan-500 flex items-center justify-center shrink-0">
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
            <span className="text-xs font-semibold text-white max-w-[115px] truncate">
              {activeAccount.username}
            </span>
            <span
              className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                activeAccount.type === 'microsoft'
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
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
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors" />
        </button>

        {/* Window Buttons */}
        <div className="flex items-center ml-1 border-l border-white/[0.08] pl-2 gap-0.5">
          <button
            onClick={() => window.clientAPI?.windowMinimize()}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
            aria-label="Riduci a icona"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            onClick={handleMaximize}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
            aria-label="Ingrandisci"
          >
            {isMaximized ? <Copy className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => window.clientAPI?.windowClose()}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-rose-500/80 transition-colors"
            aria-label="Chiudi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  )
}
