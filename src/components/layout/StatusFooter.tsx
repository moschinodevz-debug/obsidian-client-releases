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
    <footer className="h-[40px] w-full bg-[#0F1117] border-t border-white/[0.07] px-3 flex items-center justify-between gap-3 shrink-0 z-30">
      {/* Left: Compact Log Line / Active Launch Progress */}
      <button
        onClick={() => setActiveView('console')}
        className="flex items-center gap-2 min-w-0 flex-1 text-left hover:bg-white/[0.04] px-2 py-1 rounded-md transition-colors"
      >
        <Terminal className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-300 truncate">
            {isLaunching ? launchProgress.message : lastLog?.message ?? 'Pronto al lancio'}
          </span>
          {isLaunching && launchProgress.speedMBps && launchProgress.speedMBps > 0 ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-mono text-emerald-300 bg-emerald-500/12 border border-emerald-500/25 px-1.5 py-0.5 rounded shrink-0">
              <Download className="w-2.5 h-2.5" />
              {launchProgress.speedMBps.toFixed(1)} MB/s
            </span>
          ) : null}
        </div>
        {isLaunching && (
          <div className="hidden sm:block w-28 h-1 rounded-full bg-white/[0.08] overflow-hidden shrink-0">
            <div
              className="h-full bg-emerald-500 transition-all duration-200"
              style={{ width: `${Math.max(5, launchProgress.percent)}%` }}
            />
          </div>
        )}
      </button>

      {/* Center: Hardware Telemetry */}
      <div className="hidden md:flex items-center gap-3 shrink-0 text-[11px] font-mono text-zinc-400">
        <span className="flex items-center gap-1">
          <Cpu className="w-3 h-3 text-zinc-500" />
          {metrics.cpuUsagePercent}%
        </span>
        <span className="flex items-center gap-1">
          <MemoryStick className="w-3 h-3 text-zinc-500" />
          {Math.round((profile.ramMB / 1024) * 10) / 10}/{Math.round(metrics.totalRamMB / 1024)}G
        </span>
        {metrics.liveFps !== null && (
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
            {metrics.liveFps} FPS
          </span>
        )}
      </div>

      {/* Right: Lunar Emerald Quick Launch / Stop */}
      <button
        onClick={() => triggerMinecraftLaunch()}
        disabled={isLaunching}
        className={`px-3.5 h-7 rounded-md font-semibold text-[11px] tracking-wide flex items-center gap-1.5 transition-all shrink-0 ${
          isGameRunning
            ? 'bg-rose-600/20 hover:bg-rose-600/30 text-rose-200 border border-rose-500/35'
            : isLaunching
              ? 'bg-emerald-600/20 text-emerald-200 border border-emerald-500/30 cursor-wait'
              : 'btn-lunar-launch'
        }`}
      >
        {isLaunching ? (
          <>
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>{launchProgress.percent}%</span>
          </>
        ) : isGameRunning ? (
          <>
            <Square className="w-2.5 h-2.5 fill-current" />
            <span>Termina</span>
          </>
        ) : (
          <>
            <Play className="w-2.5 h-2.5 fill-current" />
            <span>Play {profile.version}</span>
          </>
        )}
      </button>
    </footer>
  )
}
