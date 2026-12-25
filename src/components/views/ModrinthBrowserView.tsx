import React, { useState, useEffect, useCallback } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Search,
  Download,
  Loader2,
  Package,
  Sparkles,
  Image as ImageIcon,
  FolderOpen,
  Trash2,
  CheckCircle2,
  Layers,
  RefreshCw,
  X,
  ExternalLink,
  Boxes
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import type {
  InstalledAddon,
  ModrinthProjectDetails,
  ModrinthProjectType,
  ModrinthSearchResult,
  ModrinthSortIndex,
  ModrinthUpdateInfo
} from '@/types/client'

type BrowserTab = ModrinthProjectType | 'installed'

const CATEGORY_CHIPS = [
  { id: 'all', label: 'Tutti' },
  { id: 'optimization', label: 'Ottimizzazione' },
  { id: 'utility', label: 'Utility' },
  { id: 'combat', label: 'PvP / Combat' },
  { id: 'decoration', label: 'Grafica' },
  { id: 'worldgen', label: 'Mondo' },
  { id: 'technology', label: 'Tecnologia' }
]

const SORT_OPTIONS: { id: ModrinthSortIndex; label: string }[] = [
  { id: 'downloads', label: 'Più Scaricati' },
  { id: 'relevance', label: 'Rilevanza' },
  { id: 'follows', label: 'Più Seguiti' },
  { id: 'updated', label: 'Aggiornati' },
  { id: 'newest', label: 'Più Recenti' }
]

function formatDownloads(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

export const ModrinthBrowserView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const setProfileManagerModalOpen = useClientStore((s) => s.setProfileManagerModalOpen)
  const pushToast = useClientStore((s) => s.pushToast)

  const [tab, setTab] = useState<BrowserTab>('mod')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [sortIndex, setSortIndex] = useState<ModrinthSortIndex>('downloads')
  const [results, setResults] = useState<ModrinthSearchResult[]>([])
  const [installed, setInstalled] = useState<InstalledAddon[]>([])
  const [updates, setUpdates] = useState<ModrinthUpdateInfo[]>([])
  const [checkingUpdates, setCheckingUpdates] = useState(false)
  const [loading, setLoading] = useState(false)
  const [installingSlug, setInstallingSlug] = useState<string | null>(null)

  const [detailLoading, setDetailLoading] = useState(false)
  const [detailItem, setDetailItem] = useState<ModrinthProjectDetails | null>(null)
  const [selectedVersionId, setSelectedVersionId] = useState<string>('')

  const activeProfileKey = profile.isolatedDir ? profile.id : undefined

  const loadInstalled = useCallback(async () => {
    if (!window.clientAPI) return
    const list = await window.clientAPI.listInstalledAddons(
      profile.version,
      profile.gameDirectory,
      activeProfileKey
    )
    setInstalled(list)
  }, [profile.version, profile.gameDirectory, activeProfileKey])

  const runSearch = useCallback(
    async (
      searchText: string,
      projectType: ModrinthProjectType,
      cat: string,
      sort: ModrinthSortIndex
    ) => {
      setLoading(true)
      try {
        if (window.clientAPI) {
          const hits = await window.clientAPI.modrinthSearch({
            query: searchText,
            projectType,
            mcVersion: profile.version,
            limit: 24,
            sortIndex: sort,
            category: cat
          })
          setResults(hits)
        } else {
          const facets: string[][] = [[`project_type:${projectType}`]]
          if (cat !== 'all') facets.push([`categories:${cat}`])
          const resp = await fetch(
            `https://api.modrinth.com/v2/search?query=${encodeURIComponent(
              searchText
            )}&limit=20&index=${sort}&facets=${encodeURIComponent(JSON.stringify(facets))}`
          )
          const data = (await resp.json()) as { hits?: ModrinthSearchResult[] }
          setResults(data.hits ?? [])
        }
      } catch {
        setResults([])
      } finally {
        setLoading(false)
      }
    },
    [profile.version]
  )

  useEffect(() => {
    void loadInstalled()
    if (tab !== 'installed') {
      void runSearch(query, tab, category, sortIndex)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, profile.version, category, sortIndex, activeProfileKey])

  const openDetails = async (item: ModrinthSearchResult) => {
    setDetailItem(null)
    setSelectedVersionId('')
    setDetailLoading(true)
    try {
      if (window.clientAPI) {
        const d = await window.clientAPI.modrinthDetails(item.slug, profile.version)
        if (d) {
          setDetailItem(d)
          setSelectedVersionId(d.versions[0]?.id ?? '')
        }
      }
    } finally {
      setDetailLoading(false)
    }
  }

  const handleInstall = async (
    item: { slug: string; title: string; project_type?: ModrinthProjectType },
    overrideVersionId?: string
  ) => {
    if (!window.clientAPI) {
      pushToast({
        type: 'info',
        title: 'Download Modrinth disponibile in Electron',
        description: `Avvia il client desktop per installare ${item.title} in MC ${profile.version}.`
      })
      return
    }
    setInstallingSlug(item.slug)
    try {
      const pType: ModrinthProjectType =
        item.project_type ?? (tab === 'installed' ? 'mod' : tab)
      const res = await window.clientAPI.modrinthInstall({
        slug: item.slug,
        title: item.title,
        projectType: pType,
        mcVersion: profile.version,
        gameDirectory: profile.gameDirectory,
        profileId: activeProfileKey,
        versionId: overrideVersionId,
        installDependencies: true
      })
      if (res.success) {
        const depNote =
          res.installedDependencies && res.installedDependencies.length > 0
            ? ` (+${res.installedDependencies.length} ${pType === 'modpack' ? 'file pack' : 'dipendenze'} auto-installate)`
            : ''
        pushToast({
          type: 'success',
          title: `${item.title} installato`,
          description: `Verificato SHA-512 nel profilo "${profile.name}"${depNote}.`
        })
        await loadInstalled()
        setDetailItem(null)
      } else {
        pushToast({
          type: 'warning',
          title: 'Versione non ancora disponibile',
          description: res.error ?? `Nessun file trovato per MC ${profile.version}.`
        })
      }
    } finally {
      setInstallingSlug(null)
    }
  }

  const handleCheckUpdates = async () => {
    if (!window.clientAPI) return
    setCheckingUpdates(true)
    try {
      const list = await window.clientAPI.modrinthCheckUpdates(
        profile.version,
        profile.gameDirectory,
        activeProfileKey
      )
      setUpdates(list)
      pushToast({
        type: list.length > 0 ? 'info' : 'success',
        title:
          list.length > 0
            ? `${list.length} aggiornamenti disponibili`
            : 'Tutte le mod sono aggiornate',
        description:
          list.length > 0
            ? 'Clicca "Aggiorna" accanto alle mod evidenziate.'
            : `Nessun update pendente su Modrinth per MC ${profile.version}.`
      })
    } finally {
      setCheckingUpdates(false)
    }
  }

  return (
    <div className="px-5 py-4 space-y-4 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Marketplace Modrinth</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Mod Fabric, Shader, Resource Pack &amp; Modpack <span className="font-mono text-violet-300">.mrpack</span> con dipendenze automatiche nel profilo{' '}
            <button
              onClick={() => setProfileManagerModalOpen(true)}
              className="text-violet-300 font-semibold hover:underline"
            >
              {profile.name} (MC {profile.version})
            </button>.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <button
            onClick={() => setProfileManagerModalOpen(true)}
            className="btn-liquid-ghost px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5 text-violet-300" /> Profili
          </button>
          <button
            onClick={() => window.clientAPI?.openDirectory(profile.gameDirectory)}
            className="btn-liquid-ghost px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
          >
            <FolderOpen className="w-4 h-4 text-violet-300" /> Apri Cartella
          </button>
        </div>
      </div>

      {/* Tabs + Search + Sort */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'mod' as const, label: 'Mod Fabric', icon: Package },
              { id: 'modpack' as const, label: 'Modpack (.mrpack)', icon: Boxes },
              { id: 'shader' as const, label: 'Shader Packs', icon: Sparkles },
              { id: 'resourcepack' as const, label: 'Resource Packs', icon: ImageIcon },
              { id: 'installed' as const, label: `Installati (${installed.length})`, icon: CheckCircle2 }
            ].map((t) => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                    tab === t.id ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {t.label}
                </button>
              )
            })}
          </div>

          {tab === 'installed' && (
            <button
              onClick={handleCheckUpdates}
              disabled={checkingUpdates}
              className="btn-liquid-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdates ? 'animate-spin' : ''}`} />
              Controlla Aggiornamenti Modrinth
            </button>
          )}
        </div>

        {tab !== 'installed' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void runSearch(query, tab, category, sortIndex)
            }}
            className="flex gap-2"
          >
            <select
              value={sortIndex}
              onChange={(e) => setSortIndex(e.target.value as ModrinthSortIndex)}
              className="glass-well rounded-xl px-3 py-2 text-xs text-zinc-200 shrink-0"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.id} value={o.id} className="bg-[#0B0814]">
                  {o.label}
                </option>
              ))}
            </select>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Cerca ${tab} su Modrinth...`}
                className="w-full glass-well rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500"
              />
            </div>
            <button
              type="submit"
              className="btn-liquid-primary px-4 py-2 rounded-xl text-xs font-semibold shrink-0"
            >
              Cerca
            </button>
          </form>
        )}
      </div>

      {/* Category Filter Chips */}
      {tab !== 'installed' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.id}
              onClick={() => setCategory(chip.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all border ${
                category === chip.id
                  ? 'bg-violet-500/20 border-violet-400/40 text-violet-100'
                  : 'bg-white/[0.03] border-white/[0.06] text-zinc-400 hover:text-white'
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      {tab === 'installed' ? (
        <div className="space-y-2.5">
          {installed.length === 0 ? (
            <div className="liquid-glass rounded-2xl p-10 text-center text-xs text-zinc-400">
              Nessun file ancora presente in questo profilo. Avvia il gioco o installa dal Marketplace Modrinth.
            </div>
          ) : (
            installed.map((addon) => {
              const upd = updates.find((u) => u.filePath === addon.filePath)
              return (
                <div
                  key={addon.filePath}
                  className="liquid-glass rounded-xl p-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-white truncate">{addon.title}</span>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-violet-500/15 border border-violet-400/25 text-violet-200">
                        {addon.type}
                      </span>
                      {upd && (
                        <button
                          onClick={() =>
                            void handleInstall(
                              { slug: upd.projectId, title: addon.title, project_type: 'mod' },
                              upd.latestVersionId
                            )
                          }
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/18 border border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/30"
                        >
                          Aggiorna → {upd.latestVersion}
                        </button>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 truncate mt-0.5">
                      {addon.fileName} • {(addon.sizeBytes / 1024).toFixed(1)} KB
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      onClick={async () => {
                        if (!window.clientAPI) return
                        await window.clientAPI.toggleAddon(addon.filePath, !addon.enabled)
                        await loadInstalled()
                      }}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors border ${
                        addon.enabled
                          ? 'bg-lunar-gradient border-violet-300/40'
                          : 'bg-black/50 border-white/10'
                      }`}
                    >
                      <div
                        className={`w-[18px] h-[18px] rounded-full bg-white transition-transform ${
                          addon.enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <button
                      onClick={async () => {
                        if (!window.clientAPI) return
                        await window.clientAPI.deleteAddon(addon.filePath)
                        await loadInstalled()
                      }}
                      className="p-2 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            })
          )}
        </div>
      ) : loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-zinc-400 text-xs">
          <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
          Interrogazione Modrinth API v2 per MC {profile.version}...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {results.map((item) => {
            const isBusy = installingSlug === item.slug
            const alreadyInstalled = installed.some(
              (a) => a.slug.toLowerCase().includes(item.slug.toLowerCase())
            )
            return (
              <div
                key={item.project_id}
                onClick={() => void openDetails(item)}
                className="cursor-pointer liquid-glass lunar-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-xl glass-well overflow-hidden shrink-0 flex items-center justify-center">
                    {item.icon_url ? (
                      <img src={item.icon_url} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-5 h-5 text-violet-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-white truncate">{item.title}</h3>
                    <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                      <span className="truncate">by {item.author}</span>
                      <span>•</span>
                      <span className="font-mono text-violet-300">{formatDownloads(item.downloads)} DL</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">{item.description}</p>

                <div
                  className="flex items-center justify-between pt-2.5 border-t border-white/[0.06]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex gap-1 overflow-hidden">
                    {item.categories.slice(0, 2).map((cat) => (
                      <span
                        key={cat}
                        className="text-[10px] px-2 py-0.5 rounded bg-white/[0.05] text-zinc-300 capitalize"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => void handleInstall(item)}
                    disabled={isBusy}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-all ${
                      alreadyInstalled
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/25'
                        : 'btn-liquid-primary'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : alreadyInstalled ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    {alreadyInstalled ? 'Aggiorna' : 'Installa'}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Rich Project Details Modal */}
      <AnimatePresence>
        {(detailLoading || detailItem) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setDetailLoading(false)
              setDetailItem(null)
            }}
            className="fixed inset-0 z-50 bg-black/78 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-2xl liquid-glass-elevated overflow-hidden flex flex-col max-h-[84vh]"
            >
              {detailLoading ? (
                <div className="p-16 flex flex-col items-center gap-3 text-xs text-zinc-400">
                  <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
                  Caricamento dettagli progetto...
                </div>
              ) : detailItem ? (
                <>
                  <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/[0.08] bg-black/40">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl glass-well overflow-hidden shrink-0 flex items-center justify-center">
                        {detailItem.icon_url ? (
                          <img src={detailItem.icon_url} alt={detailItem.title} className="w-full h-full object-cover" />
                        ) : (
                          <Package className="w-6 h-6 text-violet-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-white truncate">{detailItem.title}</h2>
                        <div className="text-[11px] text-zinc-400 flex items-center gap-2 mt-0.5">
                          <span className="font-mono text-violet-300">{formatDownloads(detailItem.downloads)} download</span>
                          <span>•</span>
                          <span>{detailItem.followers} follower</span>
                          {detailItem.license && (
                            <>
                              <span>•</span>
                              <span>{detailItem.license}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => setDetailItem(null)}
                      className="btn-liquid-ghost w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto smooth-scroll p-5 space-y-4">
                    <p className="text-xs text-zinc-200 leading-relaxed">{detailItem.description}</p>

                    {detailItem.gallery.length > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        {detailItem.gallery.slice(0, 2).map((img, i) => (
                          <img
                            key={i}
                            src={img.url}
                            alt={img.title || ''}
                            className="w-full h-32 object-cover rounded-xl border border-white/10"
                          />
                        ))}
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Seleziona Versione da Installare
                      </label>
                      <select
                        value={selectedVersionId}
                        onChange={(e) => setSelectedVersionId(e.target.value)}
                        className="w-full glass-well rounded-xl px-3 py-2 text-xs font-mono text-white"
                      >
                        {detailItem.versions.map((v) => (
                          <option key={v.id} value={v.id} className="bg-[#0B0814]">
                            {v.version_number} ({v.version_type}) • MC {v.game_versions.slice(0, 3).join(', ')}
                            {v.requiredDepsCount > 0 ? ` • ${v.requiredDepsCount} dip. auto` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/[0.08] bg-black/40">
                    {detailItem.source_url ? (
                      <a
                        href={detailItem.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-liquid-ghost px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 text-zinc-300"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Sorgente
                      </a>
                    ) : (
                      <span />
                    )}
                    <button
                      onClick={() =>
                        void handleInstall(
                          {
                            slug: detailItem.slug,
                            title: detailItem.title,
                            project_type: detailItem.project_type
                          },
                          selectedVersionId || undefined
                        )
                      }
                      disabled={installingSlug === detailItem.slug}
                      className="btn-liquid-primary px-5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2"
                    >
                      {installingSlug === detailItem.slug ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Installa in {profile.name}
                    </button>
                  </div>
                </>
              ) : null}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
