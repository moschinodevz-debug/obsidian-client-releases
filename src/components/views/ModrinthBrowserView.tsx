import React, { useState, useEffect, useCallback } from 'react'
import {
  Search,
  Download,
  Loader2,
  Package,
  Sparkles,
  Image as ImageIcon,
  FolderOpen,
  Trash2,
  CheckCircle2
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import type { InstalledAddon, ModrinthSearchResult } from '@/types/client'

type BrowserTab = 'mod' | 'shader' | 'resourcepack' | 'installed'

function formatDownloads(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

export const ModrinthBrowserView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [tab, setTab] = useState<BrowserTab>('mod')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ModrinthSearchResult[]>([])
  const [installed, setInstalled] = useState<InstalledAddon[]>([])
  const [loading, setLoading] = useState(false)
  const [installingSlug, setInstallingSlug] = useState<string | null>(null)

  const loadInstalled = useCallback(async () => {
    if (!window.clientAPI) return
    const list = await window.clientAPI.listInstalledAddons(profile.version, profile.gameDirectory)
    setInstalled(list)
  }, [profile.version, profile.gameDirectory])

  const runSearch = useCallback(
    async (searchText: string, projectType: 'mod' | 'shader' | 'resourcepack') => {
      setLoading(true)
      try {
        if (window.clientAPI) {
          const hits = await window.clientAPI.modrinthSearch({
            query: searchText,
            projectType,
            mcVersion: profile.version,
            limit: 24
          })
          setResults(hits)
        } else {
          // Direct public Modrinth API fallback in browser preview
          const facets = JSON.stringify([[`project_type:${projectType}`]])
          const resp = await fetch(
            `https://api.modrinth.com/v2/search?query=${encodeURIComponent(
              searchText
            )}&limit=20&facets=${encodeURIComponent(facets)}`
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
    loadInstalled()
    if (tab !== 'installed') {
      runSearch(query, tab)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, profile.version])

  const handleInstall = async (item: ModrinthSearchResult) => {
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
      const res = await window.clientAPI.modrinthInstall({
        slug: item.slug,
        title: item.title,
        projectType: tab === 'installed' ? 'mod' : tab,
        mcVersion: profile.version,
        gameDirectory: profile.gameDirectory
      })
      if (res.success) {
        pushToast({
          type: 'success',
          title: `${item.title} installato!`,
          description: `Verificato SHA-512 e aggiunto al profilo MC ${profile.version}.`
        })
        await loadInstalled()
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

  return (
    <div className="p-6 space-y-5 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white">Modrinth Store Integrato</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Installa con 1 click Mod Fabric, Shader Iris e Resource Pack isolati nel profilo{' '}
            <span className="text-cyan-300 font-mono font-bold">MC {profile.version}</span>.
          </p>
        </div>
        <button
          onClick={() => window.clientAPI?.openDirectory(profile.gameDirectory)}
          className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-2 self-start"
        >
          <FolderOpen className="w-4 h-4 text-violet-400" /> Apri Cartella Profilo
        </button>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'mod' as const, label: 'Mod Fabric', icon: Package },
            { id: 'shader' as const, label: 'Shader Packs', icon: Sparkles },
            { id: 'resourcepack' as const, label: 'Resource Packs', icon: ImageIcon },
            { id: 'installed' as const, label: `Installati (${installed.length})`, icon: CheckCircle2 }
          ].map((t) => {
            const Icon = t.icon
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  tab === t.id
                    ? 'bg-lunar-gradient text-white shadow-lunar-sm'
                    : 'bg-[#12141D] border border-white/[0.07] text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            )
          })}
        </div>

        {tab !== 'installed' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              runSearch(query, tab)
            }}
            className="flex gap-2 md:w-96"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={`Cerca ${tab} su Modrinth...`}
                className="w-full bg-[#12141D] border border-white/10 focus:border-cyan-400 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-bold text-white"
            >
              Cerca
            </button>
          </form>
        )}
      </div>

      {/* Content */}
      {tab === 'installed' ? (
        <div className="space-y-2.5">
          {installed.length === 0 ? (
            <div className="lunar-card rounded-2xl p-10 text-center text-xs text-slate-400">
              Nessun file ancora presente in <code>profiles/{profile.version}/mods</code>. Avvia il gioco o installa dal catalogo Modrinth!
            </div>
          ) : (
            installed.map((addon) => (
              <div
                key={addon.filePath}
                className="lunar-card rounded-xl p-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-white truncate">{addon.title}</span>
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/[0.06] text-cyan-300">
                      {addon.type}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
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
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors ${
                      addon.enabled ? 'bg-lunar-gradient' : 'bg-white/10'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white transition-transform ${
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
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400 text-xs">
          <Loader2 className="w-7 h-7 animate-spin text-violet-400" />
          Interrogazione Modrinth API v2 per MC {profile.version}...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {results.map((item) => {
            const isBusy = installingSlug === item.slug
            const alreadyInstalled = installed.some(
              (a) => a.slug.toLowerCase().includes(item.slug.toLowerCase())
            )
            return (
              <div
                key={item.project_id}
                className="lunar-card lunar-card-hover rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-white/[0.05] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                    {item.icon_url ? (
                      <img src={item.icon_url} alt={item.title} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-6 h-6 text-violet-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-white truncate">{item.title}</h3>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      <span className="truncate">by {item.author}</span>
                      <span>•</span>
                      <span className="font-mono text-cyan-300">{formatDownloads(item.downloads)} DL</span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{item.description}</p>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                  <div className="flex gap-1 overflow-hidden">
                    {item.categories.slice(0, 2).map((cat) => (
                      <span
                        key={cat}
                        className="text-[10px] px-2 py-0.5 rounded bg-white/[0.05] text-slate-300 capitalize"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => handleInstall(item)}
                    disabled={isBusy}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-all ${
                      alreadyInstalled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                        : 'bg-lunar-gradient hover:bg-lunar-gradient-hover text-white shadow-lunar-sm'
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
    </div>
  )
}
