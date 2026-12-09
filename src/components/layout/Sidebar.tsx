import React from 'react'
import { motion } from 'framer-motion'
import {
  Home,
  Sliders,
  LayoutGrid,
  Cpu,
  Shirt,
  Compass,
  Server,
  Terminal,
  Settings,
  Zap
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useAutoModStore } from '@/store/useAutoModStore'
import type { ViewId } from '@/types/client'
import { cn } from '@/utils/cn'

interface NavItem {
  id: ViewId
  label: string
  icon: React.FC<{ className?: string }>
  badge?: string
  accent?: string
}

export const Sidebar: React.FC = () => {
  const activeView = useClientStore((s) => s.activeView)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const enabledModsCount = useLunarModsStore((s) => s.mods.filter((m) => m.enabled).length)
  const autoModsCount = useAutoModStore((s) => s.recipes.length)

  const navItems: NavItem[] = [
    { id: 'home', label: 'Home & Gioca', icon: Home },
    { id: 'mods', label: 'Mod Lunar (56)', icon: Sliders, badge: String(enabledModsCount) },
    { id: 'hud', label: 'Editor HUD', icon: LayoutGrid },
    { id: 'automod', label: 'Auto-Mod Factory', icon: Cpu, badge: String(autoModsCount), accent: 'text-cyan-400' },
    { id: 'cosmetics', label: 'Skin & Cosmetici 3D', icon: Shirt },
    { id: 'modrinth', label: 'Modrinth Store', icon: Compass },
    { id: 'servers', label: 'Server Multiplayer', icon: Server },
    { id: 'console', label: 'Console & Diagnostica', icon: Terminal, badge: isGameRunning ? 'LIVE' : undefined },
    { id: 'settings', label: 'Impostazioni', icon: Settings }
  ]

  return (
    <aside className="w-[232px] h-full bg-[#0D0F17]/90 border-r border-white/[0.07] flex flex-col justify-between p-3 shrink-0 z-20">
      <nav className="flex flex-col gap-1">
        <div className="px-3 pt-1 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
          Navigazione Client
        </div>
        {navItems.map((item) => {
          const Icon = item.icon
          const active = activeView === item.id
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={cn(
                'relative flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-semibold transition-colors duration-150 group',
                active ? 'text-white' : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
              )}
            >
              {active && (
                <motion.div
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 480, damping: 34, mass: 0.7 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-600/25 via-violet-500/15 to-cyan-500/15 border border-violet-500/35 shadow-[0_0_20px_rgba(124,58,237,0.18)]"
                />
              )}
              {active && (
                <motion.div
                  layoutId="sidebar-active-bar"
                  transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-lunar-gradient"
                />
              )}

              <span className="relative z-10 flex items-center gap-2.5 truncate">
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                    active ? 'text-cyan-300' : item.accent ?? 'text-slate-400 group-hover:text-white'
                  )}
                />
                <span className="truncate">{item.label}</span>
              </span>

              {item.badge && (
                <span
                  className={cn(
                    'relative z-10 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md',
                    item.badge === 'LIVE'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 animate-pulse'
                      : active
                        ? 'bg-violet-500/30 text-white'
                        : 'bg-white/[0.06] text-slate-400'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Bottom Engine Status Mini Card */}
      <div className="p-3 rounded-2xl bg-gradient-to-br from-violet-600/12 via-[#12141D] to-cyan-500/10 border border-white/[0.07]">
        <div className="flex items-center justify-between mb-1.5">
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-white">
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            Ultra-Fluid Engine
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          ZGC Zero-Stutter + Sodium + Fabric pronti per <span className="text-cyan-300 font-mono font-semibold">26.4</span>.
        </p>
      </div>
    </aside>
  )
}
