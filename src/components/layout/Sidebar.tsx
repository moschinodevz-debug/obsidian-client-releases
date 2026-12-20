import React, { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Home,
  Sliders,
  LayoutGrid,
  Cpu,
  Shirt,
  Compass,
  Server,
  Users,
  Terminal,
  Settings,
  Zap,
  PanelLeftClose,
  PanelLeftOpen,
  Boxes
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
  const [collapsed, setCollapsed] = useState(false)
  const activeView = useClientStore((s) => s.activeView)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const profile = useClientStore((s) => s.profile)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const totalModsCount = useLunarModsStore((s) => s.mods.length)
  const enabledModsCount = useLunarModsStore((s) => s.mods.filter((m) => m.enabled).length)
  const autoModsCount = useAutoModStore((s) => s.recipes.length)

  const navItems: NavItem[] = [
    { id: 'home', label: 'Home & Gioca', icon: Home },
    { id: 'mods', label: `Mod Obsidian (${totalModsCount})`, icon: Sliders, badge: String(enabledModsCount) },
    { id: 'hud', label: 'Editor HUD', icon: LayoutGrid },
    { id: 'automod', label: 'Auto-Mod Factory', icon: Cpu, badge: String(autoModsCount), accent: 'text-purple-300' },
    { id: 'schematics', label: 'Schematics 3D', icon: Boxes, badge: 'NEW', accent: 'text-cyan-300' },
    { id: 'cosmetics', label: 'Cosmetici 3D & Skin', icon: Shirt },
    { id: 'modrinth', label: 'Modrinth Store', icon: Compass },
    { id: 'servers', label: 'Server Multiplayer', icon: Server },
    { id: 'social', label: 'Amici & Host World', icon: Users, badge: 'HOST', accent: 'text-emerald-300' },
    { id: 'console', label: 'Console Live', icon: Terminal, badge: isGameRunning ? 'LIVE' : undefined },
    { id: 'settings', label: 'Impostazioni', icon: Settings }
  ]

  return (
    <aside
      className={cn(
        'h-full liquid-glass-bar border-r border-purple-300/15 flex flex-col justify-between p-2.5 shrink-0 z-20 transition-[width] duration-200',
        collapsed ? 'w-[68px]' : 'w-[228px]'
      )}
    >
      <nav className="flex flex-col gap-1">
        <div
          className={cn(
            'flex items-center pt-1 pb-2',
            collapsed ? 'justify-center' : 'justify-between px-2.5'
          )}
        >
          {!collapsed && (
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-purple-200/45 truncate">
              Obsidian v5.0
            </span>
          )}
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="w-7 h-7 rounded-lg bg-purple-950/50 hover:bg-purple-500/25 border border-purple-300/15 flex items-center justify-center text-purple-200/75 hover:text-white transition-colors"
            title={collapsed ? 'Espandi barra laterale' : 'Comprimi in barra icone'}
          >
            {collapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
          </button>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon
          const active = activeView === item.id
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              title={item.label}
              className={cn(
                'relative flex items-center rounded-xl text-[13px] font-semibold transition-colors duration-150 group',
                collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5',
                active ? 'text-white' : 'text-purple-100/65 hover:text-white hover:bg-purple-500/10'
              )}
            >
              {active && (
                <motion.div
                  layoutId="sidebar-active-pill"
                  transition={{ type: 'spring', stiffness: 480, damping: 34, mass: 0.7 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-purple-600/35 via-violet-500/20 to-fuchsia-500/15 border border-purple-300/40 shadow-[0_0_24px_rgba(147,51,234,0.28),inset_0_1px_0_rgba(243,232,255,0.2)]"
                />
              )}
              {active && (
                <motion.div
                  layoutId="sidebar-active-bar"
                  transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-lunar-gradient"
                />
              )}

              <span className={cn('relative z-10 flex items-center gap-2.5 truncate', collapsed && 'justify-center')}>
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-105',
                    active ? 'text-purple-200' : item.accent ?? 'text-purple-200/60 group-hover:text-white'
                  )}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>

              {!collapsed && item.badge && (
                <span
                  className={cn(
                    'relative z-10 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md',
                    item.badge === 'LIVE'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 animate-pulse'
                      : active
                        ? 'bg-purple-400/30 text-white border border-purple-300/30'
                        : 'bg-purple-500/15 text-purple-200/75'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Bottom Engine Status Glass Card */}
      {collapsed ? (
        <div
          className="p-2.5 rounded-2xl lunar-card flex flex-col items-center justify-center gap-1"
          title={`Obsidian Engine v5.0 • MC ${profile.version}`}
        >
          <Zap className="w-4 h-4 text-purple-300" />
          <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
        </div>
      ) : (
        <div className="p-3.5 rounded-2xl lunar-card">
          <div className="flex items-center justify-between mb-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-white">
              <Zap className="w-3.5 h-3.5 text-purple-300" />
              Obsidian Engine v5.0
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
          </div>
          <p className="text-[11px] text-purple-100/65 leading-relaxed">
            Vulkan Nativo + ZGC + C2ME pronti su{' '}
            <span className="text-purple-200 font-mono font-semibold">{profile.version}</span>.
          </p>
        </div>
      )}
    </aside>
  )
}
