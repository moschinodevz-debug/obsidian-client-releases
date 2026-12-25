import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, RefreshCw, Rocket, ExternalLink, Sparkles, ArrowRight } from 'lucide-react'
import type { UpdateStatusPayload } from '@/types/client'

export const UpdateBanner: React.FC = () => {
  const [status, setStatus] = useState<UpdateStatusPayload | null>(null)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    const api = window.clientAPI
    if (!api) return
    api.updaterGetStatus().then(setStatus).catch(() => {})
    const unsub = api.onUpdateStatus(setStatus)
    return unsub
  }, [])

  const visible =
    status !== null &&
    (status.state === 'available' || status.state === 'downloading' || status.state === 'downloaded')

  return (
    <AnimatePresence>
      {visible && status && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.18 }}
          className="shrink-0 overflow-hidden mx-2.5 mt-2 rounded-xl liquid-glass-elevated border border-violet-400/30"
        >
          <div className="px-4 py-2 flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {status.state === 'downloaded' ? (
                <Rocket className="w-4 h-4 text-emerald-300 shrink-0" />
              ) : (
                <Download className="w-4 h-4 text-violet-300 shrink-0 animate-pulse" />
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/30 text-[10px] font-semibold uppercase tracking-wider text-violet-200 shrink-0">
                <Sparkles className="w-3 h-3" /> Update
              </span>
              <span className="font-semibold text-white truncate">{status.message}</span>
              <span className="font-mono text-zinc-400 inline-flex items-center gap-1.5 shrink-0">
                v{status.currentVersion} <ArrowRight className="w-3 h-3 text-violet-400" />{' '}
                <strong className="text-emerald-300">v{status.newVersion ?? '?'}</strong>
              </span>
              {status.state === 'downloading' && status.speedMBps ? (
                <span className="font-mono text-[11px] text-violet-300 shrink-0">
                  ({status.speedMBps.toFixed(1)} MB/s)
                </span>
              ) : null}
            </div>

            {status.state === 'downloaded' ? (
              <button
                onClick={async () => {
                  setInstalling(true)
                  await window.clientAPI?.updaterInstall()
                }}
                disabled={installing}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500/90 hover:bg-emerald-500 border border-emerald-300/30 text-white font-semibold flex items-center gap-1.5 shrink-0 transition-colors disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${installing ? 'animate-spin' : ''}`} />
                Riavvia e Aggiorna
              </button>
            ) : status.state === 'available' && status.releaseUrl ? (
              <a
                href={status.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-liquid-primary px-3.5 py-1.5 rounded-lg text-white font-semibold flex items-center gap-1.5 shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Scarica Release
              </a>
            ) : (
              <div className="w-44 h-1.5 rounded-full bg-white/[0.08] overflow-hidden shrink-0">
                <div
                  className="h-full bg-lunar-gradient transition-all duration-200"
                  style={{ width: `${Math.max(4, status.percent ?? 0)}%` }}
                />
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
