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
    <footer className="mx-2.5 mb-2.5 h-[50px] rounded-2xl liquid-glass-bar border border-white/[0.08] px-3.5 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Live Log Preview / Download Progress */}
      <button
        onClick={() => setActiveView('console')}
        className="flex items-center gap-2.5 min-w-0 flex-1 text-left group hover:bg-white/[0.04] px-2 py-1 rounded-xl transition-colors"
      >
        <Terminal className="w-3.5 h-3.5 text-violet-400 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-zinc-100 truncate">
              {isLaunching ? launchProgress.message : lastLog?.message ?? 'Pronto al lancio'}
            </span>
            {isLaunching && launchProgress.speedMBps && launchProgress.speedMBps > 0 ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-violet-200 bg-violet-500/18 border border-violet-400/30 px-1.5 py-0.5 rounded-md shrink-0">
                <Download className="w-2.5 h-2.5" />
                {launchProgress.speedMBps.toFixed(1)} MB/s
              </span>
            ) : null}
          </div>
          {isLaunching ? (
            <div className="mt-1 h-1 w-full max-w-md rounded-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-lunar-gradient transition-all duration-200"
                style={{ width: `${Math.max(4, launchProgress.percent)}%` }}
              />
            </div>
          ) : (
            <div className="text-[10px] font-mono text-zinc-500 truncate">
              [{lastLog?.timestamp ?? '--:--:--'}] {lastLog?.source ?? 'Obsidian'} • Apri console
            </div>
          )}
        </div>
      </button>

      {/* Center: Hardware Telemetry Pills */}
      <div className="hidden md:flex items-center gap-2 shrink-0">
        <div className="glass-well px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-[11px] font-mono text-zinc-300">
          <Cpu className="w-3 h-3 text-violet-400" />
          <span>CPU {metrics.cpuUsagePercent}%</span>
        </div>
        <div className="glass-well px-2.5 py-1 rounded-lg flex items-center gap-1.5 text-[11px] font-mono text-zinc-300">
          <MemoryStick className="w-3 h-3 text-violet-400" />
          <span>
            {Math.round((profile.ramMB / 1024) * 10) / 10} / {Math.round(metrics.totalRamMB / 1024)} GB
          </span>
        </div>
        {metrics.liveFps !== null && (
          <div className="px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-300 border border-emerald-400/25 text-[11px] font-mono font-semibold">
            {metrics.liveFps} FPS
          </div>
        )}
      </div>

      {/* Right: Quick Launch / Stop Button */}
      <button
        onClick={() => triggerMinecraftLaunch()}
        disabled={isLaunching}
        className={`relative overflow-hidden px-4 h-8 rounded-xl font-semibold text-xs tracking-wide flex items-center gap-2 transition-all duration-150 shrink-0 ${
          isGameRunning
            ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-400/35'
            : isLaunching
              ? 'bg-violet-500/20 text-violet-100 border border-violet-400/35 cursor-wait'
              : 'btn-liquid-primary'
        }`}
      >
        {isLaunching ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>{launchProgress.percent}%</span>
          </>
        ) : isGameRunning ? (
          <>
            <Square className="w-3 h-3 fill-current" />
            <span>Termina</span>
          </>
        ) : (
          <>
            <Play className="w-3 h-3 fill-current" />
            <span>Avvia {profile.version}</span>
          </>
        )}
      </button>
    </footer>
  )
}
