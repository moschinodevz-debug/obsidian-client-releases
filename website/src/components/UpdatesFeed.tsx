'use client'

import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Download, ExternalLink, ShieldCheck } from 'lucide-react'
import type { ReleaseItem } from '@/lib/releases'

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Windows x64'
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso: string): string {
  if (!iso) return 'Recente'
  try {
    return new Date(iso).toLocaleDateString('it-IT', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    })
  } catch {
    return iso.slice(0, 10)
  }
}

interface UpdatesFeedProps {
  initialReleases: ReleaseItem[]
}

export function UpdatesFeed({ initialReleases }: UpdatesFeedProps) {
  const [releases, setReleases] = useState<ReleaseItem[]>(initialReleases)
  const [expandedTag, setExpandedTag] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    fetch('/api/releases', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ok?: boolean; releases?: ReleaseItem[] } | null) => {
        if (active && data?.ok && Array.isArray(data.releases) && data.releases.length > 0) {
          setReleases(data.releases)
        }
      })
      .catch(() => {
        // keep SSR data on transient error
      })
    return () => {
      active = false
    }
  }, [])

  const latest = releases[0] ?? null
  const older = releases.slice(1)

  if (!latest) {
    return (
      <div className="lg:col-span-2 rounded-lg border border-[#1E1E24] bg-[#111114] p-6">
        <h2 className="text-lg font-semibold text-white">Aggiornamenti</h2>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          Impossibile caricare in questo momento le note di rilascio. Controlla la pagina GitHub.
        </p>
      </div>
    )
  }

  return (
    <div className="lg:col-span-2 space-y-4">
      {/* Featured latest update */}
      <div className="rounded-lg border border-[#2C2C36] bg-[#111114] p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1E1E24] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-white">
                Note di rilascio &middot; v{latest.version}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Ultima
              </span>
            </div>
            <p className="mt-1 font-mono text-xs text-[#71717A]">
              {formatDate(latest.publishedAt)} &middot; {formatSize(latest.sizeBytes)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {latest.sha256Url ? (
              <a
                href={latest.sha256Url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#A1A1AA] transition-colors hover:text-white"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span>SHA-256</span>
              </a>
            ) : null}
            <a
              href={latest.releaseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#A1A1AA] transition-colors hover:text-white"
            >
              <span>GitHub</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        <ul className="mt-4 space-y-2.5 text-sm text-[#D4D4D8]">
          {(latest.changes.length > 0
            ? latest.changes
            : [{ text: 'Miglioramenti generali di stabilita e prestazioni.' }]
          ).map((item, i) => (
            <li key={`${latest.tag}-${i}`} className="flex gap-2.5">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7C3AED]" />
              <span className="leading-relaxed">
                {item.title ? (
                  <>
                    <strong className="font-medium text-white">{item.title}:</strong> {item.text}
                  </>
                ) : (
                  item.text
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Collapsible history of all previous releases */}
      {older.length > 0 ? (
        <div className="rounded-lg border border-[#1E1E24] bg-[#111114] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Cronologia aggiornamenti ({older.length})
            </h3>
            <span className="font-mono text-[11px] text-[#71717A]">
              Sincronizzata in automatico
            </span>
          </div>

          <div className="divide-y divide-[#1E1E24]">
            {older.map((rel) => {
              const isOpen = expandedTag === rel.tag
              return (
                <div key={rel.tag} className="py-2.5 first:pt-1 last:pb-1">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setExpandedTag(isOpen ? null : rel.tag)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left group"
                    >
                      <span className="rounded border border-[#27272F] bg-[#16161B] px-2 py-0.5 font-mono text-[11px] text-[#E4E4E7] group-hover:border-[#3F3F4A]">
                        v{rel.version}
                      </span>
                      <span className="truncate text-xs text-[#A1A1AA] group-hover:text-white">
                        {formatDate(rel.publishedAt)}
                      </span>
                      <span className="hidden font-mono text-[11px] text-[#71717A] sm:inline">
                        {formatSize(rel.sizeBytes)}
                      </span>
                      <span className="ml-auto text-[#71717A] group-hover:text-white">
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </span>
                    </button>

                    <a
                      href={rel.downloadUrl}
                      title={`Scarica v${rel.version}`}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded border border-[#27272F] bg-[#16161B] px-2.5 text-[11px] font-medium text-[#D4D4D8] transition-colors hover:border-[#7C3AED] hover:text-white"
                    >
                      <Download className="h-3 w-3" />
                      <span className="hidden sm:inline">.exe</span>
                    </a>
                  </div>

                  {isOpen ? (
                    <div className="mt-3 rounded-md border border-[#1E1E24] bg-[#0D0D10] p-3.5">
                      <ul className="space-y-1.5 text-xs text-[#D4D4D8]">
                        {(rel.changes.length > 0
                          ? rel.changes
                          : [{ text: 'Dettagli completi disponibili su GitHub.' }]
                        ).map((item, i) => (
                          <li key={`${rel.tag}-c-${i}`} className="flex gap-2">
                            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#7C3AED]" />
                            <span className="leading-relaxed">
                              {item.title ? (
                                <>
                                  <strong className="font-medium text-white">{item.title}:</strong>{' '}
                                  {item.text}
                                </>
                              ) : (
                                item.text
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#1E1E24] pt-2.5 text-[11px]">
                        {rel.sha256Url ? (
                          <a
                            href={rel.sha256Url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#A1A1AA] hover:text-white"
                          >
                            <ShieldCheck className="h-3 w-3 text-emerald-400" />
                            <span>Verifica SHA-256</span>
                          </a>
                        ) : null}
                        <a
                          href={rel.releaseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#A1A1AA] hover:text-white"
                        >
                          <span>Vedi release su GitHub</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}
