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
          className="shrink-0 overflow-hidden bg-gradient-to-r from-purple-700/45 via-violet-600/30 to-fuchsia-600/30 border-b border-purple-300/30 shadow-[0_4px_20px_rgba(147,51,234,0.22)] backdrop-blur-xl"
        >
          <div className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              {status.state === 'downloaded' ? (
                <Rocket className="w-4 h-4 text-emerald-300 shrink-0 animate-bounce" />
              ) : (
                <Download className="w-4 h-4 text-cyan-300 shrink-0 animate-pulse" />
              )}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold uppercase tracking-wider text-cyan-200 shrink-0">
                <Sparkles className="w-3 h-3" /> Update
              </span>
              <span className="font-bold text-white truncate">{status.message}</span>
              <span className="font-mono text-purple-100 inline-flex items-center gap-1.5 shrink-0">
                v{status.currentVersion} <ArrowRight className="w-3 h-3 text-purple-300" />{' '}
                <strong className="text-emerald-300">v{status.newVersion ?? '?'}</strong>
              </span>
              {status.state === 'downloading' && status.speedMBps ? (
                <span className="font-mono text-[11px] text-cyan-300 shrink-0">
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
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold flex items-center gap-1.5 shrink-0 shadow-lg disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${installing ? 'animate-spin' : ''}`} />
                Riavvia e Aggiorna Ora
              </button>
            ) : status.state === 'available' && status.releaseUrl ? (
              <a
                href={status.releaseUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-1.5 rounded-lg bg-lunar-gradient hover:brightness-110 text-white font-bold flex items-center gap-1.5 shrink-0 shadow-lunar-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Scarica Release
              </a>
            ) : (
              <div className="w-44 h-2 rounded-full bg-white/10 overflow-hidden shrink-0">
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
