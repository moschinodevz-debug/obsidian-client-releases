import React, { useState, useRef, useEffect, useMemo } from 'react'
import {
  Terminal,
  Wrench,
  Trash2,
  Copy,
  AlertTriangle,
  Search,
  Loader2,
  Cpu,
  Activity,
  Stethoscope
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'

type LogFilter = 'ALL' | 'ERROR' | 'WARN' | 'SYSTEM'

export const ConsoleLogsView: React.FC = () => {
  const logs = useClientStore((s) => s.logs)
  const clearLogs = useClientStore((s) => s.clearLogs)
  const crashReport = useClientStore((s) => s.crashReport)
  const setCrashReport = useClientStore((s) => s.setCrashReport)
  const setCrashDoctorModalOpen = useClientStore((s) => s.setCrashDoctorModalOpen)
  const profile = useClientStore((s) => s.profile)
  const metrics = useClientStore((s) => s.metrics)
  const isGameRunning = useClientStore((s) => s.isGameRunning)
  const gamePid = useClientStore((s) => s.gamePid)
  const appendLog = useClientStore((s) => s.appendLog)
  const pushToast = useClientStore((s) => s.pushToast)

  const [filter, setFilter] = useState<LogFilter>('ALL')
  const [search, setSearch] = useState('')
  const [autoScroll, setAutoScroll] = useState(true)
  const [fixing, setFixing] = useState(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase()
    return logs.filter((entry) => {
      if (filter === 'ERROR' && entry.level !== 'ERROR' && entry.level !== 'FATAL') return false
      if (filter === 'WARN' && entry.level !== 'WARN') return false
      if (
        filter === 'SYSTEM' &&
        entry.level !== 'SYSTEM' &&
        entry.level !== 'BRIDGE' &&
        entry.level !== 'SUCCESS'
      ) {
        return false
      }
      if (!q) return true
      return (
        entry.message.toLowerCase().includes(q) || entry.source.toLowerCase().includes(q)
      )
    })
  }, [logs, filter, search])

  useEffect(() => {
    if (autoScroll) {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' })
    }
  }, [filteredLogs.length, autoScroll])

  const handleAutoFix = async () => {
    setFixing(true)
    appendLog({
      id: `fix-start-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('it-IT'),
      level: 'SYSTEM',
      source: 'AutoFix',
      message: `Avvio Fix Automatico Dipendenze per Minecraft ${profile.version} (${profile.loader})...`
    })
    try {
      if (window.clientAPI) {
        const res = await window.clientAPI.autoFixDependencies(profile.version, profile.loader)
        for (const act of res.actions) {
          appendLog({
            id: `fix-${Date.now()}-${Math.random()}`,
            timestamp: new Date().toLocaleTimeString('it-IT'),
            level: res.success ? 'SUCCESS' : 'ERROR',
            source: 'AutoFix',
            message: act
          })
        }
        if (res.success) {
          setCrashReport(null)
          pushToast({
            type: 'success',
            title: 'Dipendenze riparate',
            description: `Java, natives e mod Fabric per MC ${profile.version} verificati e pronti.`
          })
        } else {
          pushToast({
            type: 'error',
            title: 'Riparazione incompleta',
            description: 'Controlla i dettagli nella console qui sotto.'
          })
        }
      } else {
        pushToast({ type: 'info', title: 'Fix Automatico disponibile nell’app Electron.' })
      }
    } finally {
      setFixing(false)
    }
  }

  const handleCopyLogs = () => {
    const text = filteredLogs
      .map((l) => `[${l.timestamp}] [${l.level}] [${l.source}] ${l.message}`)
      .join('\n')
    navigator.clipboard.writeText(text).catch(() => {})
    pushToast({ type: 'info', title: 'Log copiati negli appunti' })
  }

  const levelColor = (level: string): string => {
    switch (level) {
      case 'FATAL':
        return 'text-rose-400 font-bold'
      case 'ERROR':
        return 'text-rose-300'
      case 'WARN':
        return 'text-amber-300'
      case 'SUCCESS':
        return 'text-emerald-400'
      case 'BRIDGE':
        return 'text-purple-300'
      case 'SYSTEM':
        return 'text-violet-300'
      default:
        return 'text-zinc-300'
    }
  }

  return (
    <div className="px-5 py-4 h-full flex flex-col gap-4 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Terminal className="w-5 h-5 text-violet-400" />
            Console &amp; Log
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-zinc-400 mt-1">
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              Stato: {isGameRunning ? `ATTIVO (PID ${gamePid})` : 'IN ATTESA'}
            </span>
            <span className="text-zinc-700">•</span>
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-violet-400" />
              RAM Allocata: {profile.ramMB} MB ({metrics.usedRamPercent}% PC)
            </span>
            {metrics.liveFps !== null && (
              <>
                <span className="text-zinc-700">•</span>
                <span className="text-emerald-300 font-semibold">{metrics.liveFps} FPS LIVE</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 self-start flex-wrap">
          <button
            onClick={() => setCrashDoctorModalOpen(true)}
            className="btn-liquid-ghost px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 text-violet-200 border border-violet-400/30"
          >
            <Stethoscope className="w-4 h-4 text-violet-300" />
            Smart Crash Doctor
          </button>
          <button
            onClick={handleAutoFix}
            disabled={fixing}
            className="btn-liquid-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            {fixing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wrench className="w-4 h-4" />}
            Fix Automatico Dipendenze ({profile.version})
          </button>
        </div>
      </div>

      {/* Automatic Crash Report Box */}
      {crashReport && (
        <div className="p-4 rounded-2xl bg-rose-500/12 border border-rose-400/35 backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="text-sm font-semibold text-rose-200">{crashReport.summary}</div>
              <div className="text-xs text-rose-100/80">{crashReport.probableCause}</div>
              <div className="text-xs font-medium text-violet-300">
                Soluzione consigliata: {crashReport.suggestedFix}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setCrashDoctorModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-violet-600/80 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Stethoscope className="w-3.5 h-3.5" /> Apri Crash Doctor
            </button>
            {crashReport.canAutoFix && (
              <button
                onClick={handleAutoFix}
                disabled={fixing}
                className="px-4 py-2 rounded-xl bg-rose-500/90 hover:bg-rose-500 text-white text-xs font-semibold shrink-0 transition-colors"
              >
                Ripara Ora
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter & Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {(['ALL', 'ERROR', 'WARN', 'SYSTEM'] as LogFilter[]).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all ${
                filter === f ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
              }`}
            >
              {f === 'ALL' ? `TUTTI (${logs.length})` : f}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtra log..."
              className="glass-well rounded-xl pl-8 pr-3 py-1.5 text-xs font-mono text-white placeholder-zinc-500 w-44"
            />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer px-2">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="accent-violet-500"
            />
            Auto-Scroll
          </label>
          <button
            onClick={handleCopyLogs}
            className="btn-liquid-ghost p-2 rounded-xl text-zinc-300"
            title="Copia log"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            onClick={clearLogs}
            className="btn-liquid-ghost p-2 rounded-xl text-zinc-300 hover:text-rose-300 hover:border-rose-400/35"
            title="Pulisci console"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Terminal Window */}
      <div className="flex-1 min-h-[320px] rounded-2xl bg-[#030206]/88 backdrop-blur-xl border border-white/[0.08] shadow-inner p-4 font-mono text-[11.5px] leading-relaxed smooth-scroll select-text">
        {filteredLogs.map((entry) => (
          <div key={entry.id} className="flex gap-2 py-0.5 hover:bg-white/[0.03] px-1.5 rounded">
            <span className="text-zinc-600 shrink-0">[{entry.timestamp}]</span>
            <span className={`w-16 shrink-0 font-semibold ${levelColor(entry.level)}`}>
              [{entry.level}]
            </span>
            <span className="text-zinc-500 shrink-0">[{entry.source}]</span>
            <span className={`break-all ${levelColor(entry.level)}`}>{entry.message}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
