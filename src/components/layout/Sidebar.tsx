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
  Boxes,
  Camera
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
  liveBadge?: boolean
}

interface NavGroup {
  title: string
  items: NavItem[]
}

export const Sidebar: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false)
  const activeView = useClientStore((s) => s.activeView)
  const setActiveView = useClientStore((s) => s.setActiveView)
  const profile = useClientStore((s) => s.profile)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const enabledModsCount = useLunarModsStore((s) => s.mods.filter((m) => m.enabled).length)
  const autoModsCount = useAutoModStore((s) => s.recipes.length)

  const navGroups: NavGroup[] = [
    {
      title: 'Gioco',
      items: [
        { id: 'home', label: 'Launchpad', icon: Home },
        { id: 'servers', label: 'Server Multiplayer', icon: Server },
        { id: 'social', label: 'Social & Party', icon: Users }
      ]
    },
    {
      title: 'Modding & Studio',
      items: [
        { id: 'mods', label: 'Moduli Client', icon: Sliders, badge: String(enabledModsCount) },
        { id: 'hud', label: 'Editor HUD', icon: LayoutGrid },
        { id: 'cosmetics', label: 'Skin & Cosmetici 3D', icon: Shirt },
        { id: 'modrinth', label: 'Modrinth Store', icon: Compass },
        { id: 'automod', label: 'Mod Studio', icon: Cpu, badge: String(autoModsCount) },
        { id: 'schematics', label: 'Schematics 3D', icon: Boxes },
        { id: 'gallery', label: 'Galleria F2', icon: Camera }
      ]
    },
    {
      title: 'Sistema',
      items: [
        {
          id: 'console',
          label: 'Console & Log',
          icon: Terminal,
          badge: isGameRunning ? 'LIVE' : undefined,
          liveBadge: isGameRunning
        },
        { id: 'settings', label: 'Impostazioni', icon: Settings }
      ]
    }
  ]

  return (
    <aside
      className={cn(
        'h-full rounded-2xl liquid-glass-bar border border-white/[0.08] flex flex-col justify-between p-2 shrink-0 z-20 transition-[width] duration-200',
        collapsed ? 'w-[64px]' : 'w-[232px]'
      )}
    >
      {/* Top header & collapse control */}
      <div
        className={cn(
          'flex items-center pb-2 mb-1 border-b border-white/[0.06]',
          collapsed ? 'justify-center pt-1' : 'justify-between px-2 pt-1'
        )}
      >
        {!collapsed && (
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500 truncate">
            Navigazione
          </span>
        )}
        <button
          onClick={() => setCollapsed((v) => !v)}
          className="w-7 h-7 rounded-lg btn-liquid-ghost flex items-center justify-center text-zinc-400 hover:text-white"
          title={collapsed ? 'Espandi barra laterale' : 'Comprimi barra laterale'}
          aria-label={collapsed ? 'Espandi barra laterale' : 'Comprimi barra laterale'}
        >
          {collapsed ? (
            <PanelLeftOpen className="w-3.5 h-3.5" />
          ) : (
            <PanelLeftClose className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto smooth-scroll space-y-3 pr-0.5 py-1">
        {navGroups.map((group, groupIndex) => (
          <div key={group.title} className="space-y-0.5">
            {collapsed ? (
              groupIndex > 0 && <div className="h-px bg-white/[0.06] mx-2 my-2" />
            ) : (
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500 px-2.5 pt-1 pb-1">
                {group.title}
              </div>
            )}

            {group.items.map((item) => {
              const Icon = item.icon
              const active = activeView === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveView(item.id)}
                  title={item.label}
                  className={cn(
                    'relative w-full flex items-center rounded-xl text-[13px] font-medium transition-colors duration-150 group',
                    collapsed ? 'justify-center px-0 py-2' : 'justify-between px-2.5 py-2',
                    active
                      ? 'text-white'
                      : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                  )}
                >
                  {active && (
                    <motion.div
                      layoutId="sidebar-active-pill"
                      transition={{ type: 'spring', stiffness: 480, damping: 34, mass: 0.7 }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-violet-600/28 via-purple-600/14 to-transparent border border-violet-400/35 shadow-[0_4px_18px_-2px_rgba(124,58,237,0.32),inset_0_1px_0_rgba(255,255,255,0.18)]"
                    />
                  )}
                  {active && (
                    <motion.div
                      layoutId="sidebar-active-bar"
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-violet-400 shadow-[0_0_10px_#A855F7]"
                    />
                  )}

                  <span
                    className={cn(
                      'relative z-10 flex items-center gap-2.5 truncate',
                      collapsed && 'justify-center'
                    )}
                  >
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-colors duration-150',
                        active ? 'text-violet-300' : 'text-zinc-500 group-hover:text-zinc-200'
                      )}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>

                  {!collapsed && item.badge && (
                    <span
                      className={cn(
                        'relative z-10 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-md',
                        item.liveBadge
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 animate-pulse'
                          : active
                            ? 'bg-violet-400/20 text-violet-100 border border-violet-300/25'
                            : 'bg-white/[0.05] text-zinc-400'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Bottom Engine Status Well */}
      {collapsed ? (
        <div
          className="mt-2 p-2 rounded-xl glass-well flex flex-col items-center justify-center gap-1"
          title={`Obsidian Engine • MC ${profile.version}`}
        >
          <Zap className="w-3.5 h-3.5 text-violet-300" />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
        </div>
      ) : (
        <div className="mt-2 p-3 rounded-xl glass-well">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-100">
              <Zap className="w-3.5 h-3.5 text-violet-400" />
              Obsidian v6.0.1
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10B981]" />
          </div>
          <p className="text-[11px] text-zinc-400 leading-snug">
            {profile.graphicsEngine === 'opengl-sodium' ? 'OpenGL + Sodium' : 'Vulkan Nativo'} •{' '}
            {profile.gcPreset === 'zgc-ultra'
              ? 'ZGC'
              : profile.gcPreset === 'shenandoah'
                ? 'Shenandoah'
                : 'G1GC+'}{' '}
            <span className="text-violet-300 font-mono font-semibold">{profile.version}</span>
          </p>
        </div>
      )}
    </aside>
  )
}
