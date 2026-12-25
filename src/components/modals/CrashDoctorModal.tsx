import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Stethoscope,
  X,
  AlertTriangle,
  ShieldCheck,
  Wrench,
  Play,
  Loader2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  FileWarning
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { triggerMinecraftLaunch } from '@/utils/launcherActions'
import type { CrashDoctorFixAction, CrashDoctorReport } from '@/types/client'

export const CrashDoctorModal: React.FC = () => {
  const open = useClientStore((s) => s.crashDoctorModalOpen)
  const setOpen = useClientStore((s) => s.setCrashDoctorModalOpen)
  const profile = useClientStore((s) => s.profile)
  const crashReport = useClientStore((s) => s.crashReport)
  const setCrashReport = useClientStore((s) => s.setCrashReport)
  const updateProfile = useClientStore((s) => s.updateProfile)
  const appendLog = useClientStore((s) => s.appendLog)
  const pushToast = useClientStore((s) => s.pushToast)

  const [report, setReport] = useState<CrashDoctorReport | null>(null)
  const [scanning, setScanning] = useState(false)
  const [busyFixId, setBusyFixId] = useState<string | null>(null)
  const [showExcerpt, setShowExcerpt] = useState(false)

  const runScan = async () => {
    if (!window.clientAPI) {
      setReport({
        scannedAt: Date.now(),
        hasIssue: false,
        category: 'healthy',
        severity: 'ok',
        title: 'Anteprima Smart Crash Doctor',
        summary: 'Avvia Obsidian Client in Electron per eseguire la scansione reale di crash-reports, hs_err_pid e disconnect logs.',
        probableCause: 'Ambiente browser di anteprima.',
        excerpt: 'Pronto alla diagnostica automatica.',
        fixes: []
      })
      return
    }
    setScanning(true)
    try {
      const res = await window.clientAPI.crashDoctorScan({
        mcVersion: profile.version,
        loader: profile.loader,
        gameDirectory: profile.gameDirectory,
        profileId: profile.isolatedDir ? profile.id : undefined,
        ramMB: profile.ramMB,
        graphicsEngine: profile.graphicsEngine,
        exitCode: crashReport?.exitCode
      })
      setReport(res)
    } finally {
      setScanning(false)
    }
  }

  useEffect(() => {
    if (!open) return
    if (crashReport?.doctorReport) {
      setReport(crashReport.doctorReport)
    } else {
      void runScan()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, crashReport])

  const applyFix = async (fix: CrashDoctorFixAction, relaunchAfter = false) => {
    if (!window.clientAPI) return
    setBusyFixId(fix.id)
    try {
      const res = await window.clientAPI.crashDoctorApplyFix({
        fixId: fix.id,
        mcVersion: profile.version,
        loader: profile.loader,
        gameDirectory: profile.gameDirectory,
        profileId: profile.isolatedDir ? profile.id : undefined,
        offendingFilePath: fix.targetFilePath
      })
      if (res.profilePatch) {
        updateProfile(res.profilePatch)
      }
      for (const act of res.actions) {
        appendLog({
          id: `cd-${Date.now()}-${Math.random()}`,
          timestamp: new Date().toLocaleTimeString('it-IT'),
          level: res.success ? 'SUCCESS' : 'ERROR',
          source: 'CrashDoctor',
          message: act
        })
      }
      if (res.success) {
        pushToast({
          type: 'success',
          title: 'Riparazione completata',
          description: res.actions[0] ?? fix.label
        })
        setCrashReport(null)
        if (relaunchAfter) {
          setOpen(false)
          void triggerMinecraftLaunch()
        } else {
          await runScan()
        }
      } else {
        pushToast({
          type: 'error',
          title: 'Riparazione non riuscita',
          description: res.actions[0] ?? 'Controlla i log in console.'
        })
      }
    } finally {
      setBusyFixId(null)
    }
  }

  const recommendedFix = report?.fixes.find((f) => f.recommended) ?? report?.fixes[0]

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-black/78 backdrop-blur-md flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl liquid-glass-elevated overflow-hidden flex flex-col max-h-[86vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-black/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-500/18 border border-violet-400/35 flex items-center justify-center text-violet-300">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Smart Crash Doctor</h2>
                  <p className="text-[11px] text-zinc-400">
                    Diagnostica profonda &amp; Auto-Fix per <span className="text-violet-300 font-mono">MC {profile.version}</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={runScan}
                  disabled={scanning}
                  className="btn-liquid-ghost px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin text-violet-300' : ''}`} />
                  Riscansiona
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="btn-liquid-ghost w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto smooth-scroll p-5 space-y-4">
              {scanning ? (
                <div className="py-12 flex flex-col items-center gap-3 text-xs text-zinc-400">
                  <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
                  Analisi crash-reports, hs_err_pid, disconnect logs e latest.log...
                </div>
              ) : report ? (
                <>
                  {/* Status Banner */}
                  <div
                    className={`rounded-2xl p-4 border flex items-start gap-3 ${
                      report.severity === 'critical'
                        ? 'bg-rose-500/12 border-rose-400/35'
                        : report.severity === 'warning'
                          ? 'bg-amber-500/12 border-amber-400/35'
                          : 'bg-emerald-500/10 border-emerald-400/30'
                    }`}
                  >
                    {report.severity === 'ok' ? (
                      <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle
                        className={`w-5 h-5 shrink-0 mt-0.5 ${
                          report.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-sm font-semibold text-white">{report.title}</div>
                      <p className="text-xs text-zinc-200/90">{report.summary}</p>
                      <p className="text-[11px] text-zinc-400">{report.probableCause}</p>
                    </div>
                  </div>

                  {/* Offending Mod Chip */}
                  {report.offendingMod && (
                    <div className="rounded-xl glass-well p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileWarning className="w-4 h-4 text-rose-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            Mod sospettata: <span className="font-mono text-rose-300">{report.offendingMod.modId}</span>
                          </div>
                          <div className="text-[11px] font-mono text-zinc-400 truncate">
                            {report.offendingMod.fileName}
                          </div>
                        </div>
                      </div>
                      {report.offendingMod.version && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-200 shrink-0">
                          v{report.offendingMod.version}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Fix Actions */}
                  {report.fixes.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
                        Riparazioni 1-Click disponibili
                      </div>
                      {report.fixes.map((fix) => (
                        <div
                          key={fix.id}
                          className="rounded-xl glass-well p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <Wrench className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                              <span className="text-xs font-semibold text-white">{fix.label}</span>
                              {fix.recommended && (
                                <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-400/35 text-violet-200">
                                  Consigliato
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                              {fix.description}
                            </p>
                          </div>
                          <button
                            onClick={() => applyFix(fix, false)}
                            disabled={busyFixId !== null}
                            className="btn-liquid-ghost px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 flex items-center justify-center gap-1.5"
                          >
                            {busyFixId === fix.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                            ) : (
                              <Wrench className="w-3.5 h-3.5 text-violet-300" />
                            )}
                            Applica
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Excerpt Toggle */}
                  {report.excerpt && (
                    <div className="rounded-xl glass-well overflow-hidden">
                      <button
                        onClick={() => setShowExcerpt((v) => !v)}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-zinc-300 hover:text-white"
                      >
                        <span>Dettagli Tecnici &amp; Estratto Log</span>
                        {showExcerpt ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                      {showExcerpt && (
                        <pre className="px-3.5 pb-3.5 text-[10.5px] font-mono text-zinc-300 overflow-x-auto max-h-48 leading-relaxed border-t border-white/[0.06] pt-2.5 whitespace-pre-wrap">
                          {report.excerpt}
                        </pre>
                      )}
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/[0.08] bg-black/40">
              <button
                onClick={() => setOpen(false)}
                className="btn-liquid-ghost px-4 py-2 rounded-xl text-xs font-semibold"
              >
                Chiudi
              </button>
              {recommendedFix && (
                <button
                  onClick={() => applyFix(recommendedFix, true)}
                  disabled={busyFixId !== null}
                  className="btn-liquid-primary px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
                >
                  {busyFixId === recommendedFix.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" />
                  )}
                  Ripara &amp; Rilancia Subito
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
