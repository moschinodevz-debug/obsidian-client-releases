import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Camera,
  Copy,
  FolderOpen,
  Trash2,
  RefreshCw,
  Search,
  Send,
  X,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import type { FriendEntry, MediaItem } from '@/types/client'

export const MediaGalleryView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [items, setItems] = useState<MediaItem[]>([])
  const [friends, setFriends] = useState<FriendEntry[]>([])
  const [filter, setFilter] = useState<'all' | 'screenshot' | 'clip'>('all')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [shareMenuId, setShareMenuId] = useState<string | null>(null)

  const loadGallery = useCallback(async () => {
    if (!window.clientAPI) {
      setItems([])
      return
    }
    setLoading(true)
    try {
      const [media, soc] = await Promise.all([
        window.clientAPI.mediaList(profile.gameDirectory),
        window.clientAPI.socialGetSnapshot()
      ])
      setItems(media)
      setFriends(soc.friends ?? [])
    } finally {
      setLoading(false)
    }
  }, [profile.gameDirectory])

  useEffect(() => {
    void loadGallery()
  }, [loadGallery])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      if (filter !== 'all' && item.type !== filter) return false
      if (!q) return true
      return (
        item.fileName.toLowerCase().includes(q) ||
        item.profileTag.toLowerCase().includes(q)
      )
    })
  }, [items, filter, search])

  useEffect(() => {
    if (lightboxIdx === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null)
      if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % filtered.length))
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIdx((i) => (i === null ? null : (i - 1 + filtered.length) % filtered.length))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightboxIdx, filtered.length])

  const handleCopy = async (item: MediaItem) => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.mediaCopyToClipboard(item.filePath)
    if (res.ok) {
      pushToast({
        type: 'success',
        title: 'Screenshot copiato negli appunti',
        description: `Pronto da incollare su Discord o chat (${item.fileName}).`
      })
    } else {
      pushToast({ type: 'error', title: 'Copia fallita', description: res.error })
    }
  }

  const handleShare = async (item: MediaItem, friendUsername: string) => {
    if (!window.clientAPI) return
    setShareMenuId(null)
    const res = await window.clientAPI.mediaShareToFriend({
      friendUsername,
      filePath: item.filePath,
      caption: item.fileName.replace(/\.[^.]+$/, '')
    })
    if (res.ok) {
      pushToast({
        type: 'success',
        title: `Inviato a ${friendUsername}`,
        description: 'Lo screenshot appare subito nella sua chat DM Obsidian.'
      })
    } else {
      pushToast({ type: 'error', title: 'Invio fallito', description: res.error })
    }
  }

  const handleDelete = async (item: MediaItem) => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.mediaDelete(item.filePath)
    if (res.ok) {
      setLightboxIdx(null)
      pushToast({ type: 'info', title: 'File eliminato', description: item.fileName })
      await loadGallery()
    } else {
      pushToast({ type: 'error', title: 'Eliminazione fallita', description: res.error })
    }
  }

  const activeItem = lightboxIdx !== null ? filtered[lightboxIdx] : null

  return (
    <div className="px-5 py-4 space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-violet-400" />
            Galleria Screenshot F2 &amp; Clip
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Tutti i tuoi scatti F2 sincronizzati fra i profili, pronti da copiare o inviare con 1 click agli amici.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadGallery}
            disabled={loading}
            className="btn-liquid-ghost px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-violet-300' : ''}`} />
            Aggiorna
          </button>
          <button
            onClick={() => window.clientAPI?.openDirectory(profile.gameDirectory)}
            className="btn-liquid-ghost px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <FolderOpen className="w-3.5 h-3.5 text-violet-300" />
            Apri Cartella
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'all' as const, label: `Tutti (${items.length})`, icon: Camera },
            {
              id: 'screenshot' as const,
              label: `Screenshot F2 (${items.filter((i) => i.type === 'screenshot').length})`,
              icon: ImageIcon
            },
            {
              id: 'clip' as const,
              label: `Clip (${items.filter((i) => i.type === 'clip').length})`,
              icon: Film
            }
          ].map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                onClick={() => setFilter(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                  filter === t.id ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            )
          })}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cerca per nome o profilo..."
            className="w-full glass-well rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500"
          />
        </div>
      </div>

      {/* Gallery Grid */}
      {filtered.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-14 text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-300">
            <Camera className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-semibold text-white">Nessuno screenshot trovato</h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Premi <kbd className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-violet-200">F2</kbd> in gioco per salvare uno screenshot: apparirà automaticamente qui pronto da copiare o condividere in chat amici.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              className="group relative rounded-2xl liquid-glass overflow-hidden flex flex-col lunar-card-hover"
            >
              <button
                onClick={() => setLightboxIdx(idx)}
                className="relative aspect-video w-full bg-black/60 overflow-hidden block"
              >
                {item.type === 'clip' ? (
                  <video src={item.mediaUrl} className="w-full h-full object-cover" muted />
                ) : (
                  <img
                    src={item.mediaUrl}
                    alt={item.fileName}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                )}
                <span className="absolute top-2 left-2 text-[9px] font-mono font-semibold uppercase px-2 py-0.5 rounded-md bg-black/65 backdrop-blur-md border border-white/15 text-violet-200">
                  {item.type === 'clip' ? 'CLIP' : item.profileTag}
                </span>
              </button>

              <div className="p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{item.fileName}</div>
                  <div className="text-[10px] font-mono text-zinc-500">
                    {new Date(item.createdAt).toLocaleDateString('it-IT')} • {(item.sizeBytes / 1024).toFixed(0)} KB
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 relative">
                  {item.type === 'screenshot' && (
                    <>
                      <button
                        onClick={() => void handleCopy(item)}
                        title="Copia immagine negli appunti"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setShareMenuId(shareMenuId === item.id ? null : item.id)}
                        title="Condividi in chat amici"
                        className="p-1.5 rounded-lg text-violet-300 hover:text-white hover:bg-violet-500/20"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => void handleDelete(item)}
                    title="Elimina"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>

                  {shareMenuId === item.id && (
                    <div className="absolute right-0 bottom-9 z-30 w-44 rounded-xl liquid-glass-elevated p-1.5 space-y-0.5">
                      <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Invia ad amico
                      </div>
                      {friends.length === 0 ? (
                        <div className="px-2 py-2 text-[11px] text-zinc-500">
                          Nessun amico aggiunto.
                        </div>
                      ) : (
                        friends.map((f) => (
                          <button
                            key={f.username}
                            onClick={() => void handleShare(item, f.username)}
                            className="w-full text-left px-2 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-violet-500/20 flex items-center justify-between gap-2"
                          >
                            <span className="truncate">{f.username}</span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                f.online ? 'bg-emerald-400' : 'bg-zinc-600'
                              }`}
                            />
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      <AnimatePresence>
        {activeItem && lightboxIdx !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex flex-col items-center justify-center p-6"
          >
            <button
              onClick={() => setLightboxIdx(null)}
              className="absolute top-5 right-5 btn-liquid-ghost w-10 h-10 rounded-xl flex items-center justify-center text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-5xl w-full flex flex-col items-center gap-4"
            >
              <div className="relative w-full flex items-center justify-center">
                {filtered.length > 1 && (
                  <button
                    onClick={() => setLightboxIdx((lightboxIdx - 1 + filtered.length) % filtered.length)}
                    className="absolute left-2 btn-liquid-ghost w-10 h-10 rounded-full flex items-center justify-center text-white"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                )}
                {activeItem.type === 'clip' ? (
                  <video
                    src={activeItem.mediaUrl}
                    controls
                    autoPlay
                    className="max-h-[72vh] rounded-2xl border border-white/15 shadow-2xl"
                  />
                ) : (
                  <img
                    src={activeItem.mediaUrl}
                    alt={activeItem.fileName}
                    className="max-h-[72vh] rounded-2xl border border-white/15 shadow-2xl object-contain"
                  />
                )}
                {filtered.length > 1 && (
                  <button
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % filtered.length)}
                    className="absolute right-2 btn-liquid-ghost w-10 h-10 rounded-full flex items-center justify-center text-white"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                )}
              </div>

              <div className="liquid-glass rounded-2xl px-4 py-2.5 flex flex-wrap items-center gap-3">
                <span className="text-xs font-mono text-white">{activeItem.fileName}</span>
                {activeItem.type === 'screenshot' && (
                  <button
                    onClick={() => void handleCopy(activeItem)}
                    className="btn-liquid-primary px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copia Immagine
                  </button>
                )}
                <button
                  onClick={() => window.clientAPI?.mediaReveal(activeItem.filePath)}
                  className="btn-liquid-ghost px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-violet-300" /> Mostra in Cartella
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
