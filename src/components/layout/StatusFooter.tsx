import React from 'react'
import { Play, Square, Cpu, MemoryStick, Download, Terminal, Loader2 } from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { triggerMinecraftLaunch } from '@/utils/launcherActions'

export const StatusFooter: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const launchProgress = useClientStore((s) => s.launchProgress)
  const isLaunching = useClientStore((s) => s.isLaunching)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const metrics = useClientStore((s) => s.metrics)
  const lastLog = useClientStore((s) => s.logs[s.logs.length - 1])
  const setActiveView = useClientStore((s) => s.setActiveView)

  return (
    <footer className="h-14 w-full liquid-glass-bar border-t border-purple-300/15 px-4 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Live Log Preview / Download Progress */}
      <button
        onClick={() => setActiveView('console')}
        className="flex items-center gap-3 min-w-0 flex-1 text-left group hover:bg-purple-500/10 px-2.5 py-1.5 rounded-xl transition-colors"
      >
        <Terminal className="w-4 h-4 text-purple-300 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white truncate">
              {isLaunching ? launchProgress.message : lastLog?.message ?? 'Pronto al lancio'}
            </span>
            {isLaunching && launchProgress.speedMBps && launchProgress.speedMBps > 0 ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-purple-200 bg-purple-500/20 border border-purple-400/30 px-1.5 py-0.5 rounded-md shrink-0">
                <Download className="w-3 h-3" />
                {launchProgress.speedMBps.toFixed(1)} MB/s
              </span>
            ) : null}
          </div>
          {isLaunching ? (
            <div className="mt-1 h-1.5 w-full max-w-md rounded-full bg-purple-200/15 overflow-hidden">
              <div
                className="h-full bg-lunar-gradient transition-all duration-200"
                style={{ width: `${Math.max(4, launchProgress.percent)}%` }}
              />
            </div>
          ) : (
            <div className="text-[10px] font-mono text-purple-200/55 truncate">
              [{lastLog?.timestamp ?? '--:--:--'}] {lastLog?.source ?? 'Obsidian'} • Clicca per aprire la Console Live
            </div>
          )}
        </div>
      </button>

      {/* Center: Hardware Telemetry */}
      <div className="hidden md:flex items-center gap-4 text-[11px] font-mono text-purple-200/70 shrink-0">
        <div className="flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-purple-300" />
          <span>CPU {metrics.cpuUsagePercent}%</span>
        </div>
        <div className="flex items-center gap-1.5">
          <MemoryStick className="w-3.5 h-3.5 text-purple-300" />
          <span>
            RAM {Math.round((profile.ramMB / 1024) * 10) / 10}GB / {Math.round(metrics.totalRamMB / 1024)}GB
          </span>
        </div>
        {metrics.liveFps !== null && (
          <div className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-bold">
            {metrics.liveFps} FPS
          </div>
        )}
      </div>

      {/* Right: Quick Launch / Stop Button */}
      <button
        onClick={() => triggerMinecraftLaunch()}
        disabled={isLaunching}
        className={`relative overflow-hidden px-5 h-9 rounded-xl font-bold text-xs tracking-wide flex items-center gap-2 transition-all duration-150 shrink-0 ${
          isGameRunning
            ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40'
            : isLaunching
              ? 'bg-purple-600/35 text-purple-100 border border-purple-400/45 cursor-wait'
              : 'bg-lunar-gradient hover:bg-lunar-gradient-hover text-white shadow-lunar-sm active:scale-[0.98]'
        }`}
      >
        {isLaunching ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{launchProgress.percent}%</span>
          </>
        ) : isGameRunning ? (
          <>
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>CHIUDI MC</span>
          </>
        ) : (
          <>
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>AVVIA {profile.version}</span>
          </>
        )}
      </button>
    </footer>
  )
}
