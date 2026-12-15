import React from "react";
import {
  Home,
  User,
  Palette,
  Settings,
  FolderOpen,
  Zap,
  Compass,
  Package,
  Gamepad2,
} from "lucide-react";
import { useApp } from "../store/AppContext";

interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

export const navItems: NavItem[] = [
  { id: "home", label: "Home", shortLabel: "Home", icon: <Home size={18} /> },
  { id: "client", label: "HUD & Xaero", shortLabel: "HUD", icon: <Zap size={18} /> },
  { id: "mods", label: "Mod & Risorse", shortLabel: "Mods", icon: <Package size={18} /> },
  { id: "waypoints", label: "Waypoints", shortLabel: "WP", icon: <Compass size={18} /> },
  { id: "account", label: "Account", shortLabel: "Account", icon: <User size={18} /> },
  { id: "skin", label: "Personalizza", shortLabel: "Skin", icon: <Palette size={18} /> },
  { id: "settings", label: "Impostazioni", shortLabel: "Opzioni", icon: <Settings size={18} /> },
];

const Sidebar: React.FC = () => {
  const { currentPage, setCurrentPage, settings, isElectron, launchWebClient } = useApp();

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex w-[205px] shrink-0 flex-col h-full bg-sidebar-gradient border-r border-white/[0.04]">
        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5">
          <img
            src="./logo.png"
            alt="Obsidian"
            className="w-9 h-9 object-contain drop-shadow-[0_0_12px_rgba(168,85,247,0.6)]"
          />
          <div>
            <p className="text-sm font-bold text-white leading-tight">Obsidian</p>
            <p className="text-[10px] text-obsidian-400 font-mono uppercase tracking-widest">Client 26.3</p>
          </div>
        </div>

        <div className="mx-4 h-px bg-gradient-to-r from-transparent via-obsidian-500/30 to-transparent mb-3" />

        {/* Nav */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setCurrentPage(item.id)}
              className={`nav-item w-full text-left ${currentPage === item.id ? "active" : ""}`}
            >
              <span className={currentPage === item.id ? "text-obsidian-400" : "text-white/30"}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        {/* Bottom section */}
        <div className="px-3 pb-4 space-y-2">
          <div className="mx-1 h-px bg-gradient-to-r from-transparent via-white/5 to-transparent mb-2" />

          {/* Quick Play 3D Client Button */}
          <button
            onClick={() => launchWebClient()}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-obsidian-600/25 hover:bg-obsidian-600/40 border border-obsidian-500/40 text-obsidian-200 text-xs font-bold transition-all"
          >
            <Gamepad2 size={15} className="text-obsidian-400" />
            <span>Gioca Mobile / 3D</span>
          </button>

          {/* User pill */}
          <div
            className="glass-card flex items-center gap-3 px-3 py-2 cursor-pointer"
            onClick={() => setCurrentPage("account")}
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-obsidian-500/60 to-obsidian-800/60 flex items-center justify-center text-sm font-bold text-obsidian-200">
              {(settings.username?.[0] || "?").toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white/90 truncate">{settings.username || "Player"}</p>
              <p className="text-[10px] text-obsidian-400/70">Cracked • PWA</p>
            </div>
          </div>

          {isElectron && (
            <button
              className="nav-item w-full text-left text-xs"
              onClick={() => {
                try {
                  window.electronAPI.openGameDir();
                } catch {}
              }}
            >
              <FolderOpen size={14} className="text-white/20" />
              <span className="text-white/40 text-xs">Cartella gioco</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile & Tablet Bottom Navigation Bar ("ridimensionato per chi ci gioca") */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-[#0d0d16]/95 border-t border-white/10 backdrop-blur-lg flex items-center justify-around px-1 safe-area-bottom">
        {navItems.map((item) => {
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentPage(item.id)}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all ${
                active ? "text-obsidian-400 font-bold scale-105" : "text-white/45 hover:text-white/80"
              }`}
            >
              {item.icon}
              <span className="text-[9px] mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};

export default Sidebar;
