import React, { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  X,
  Plus,
  Copy,
  Trash2,
  Download,
  Upload,
  Flame,
  Swords,
  Sparkles,
  Zap,
  Box,
  Shield,
  CheckCircle2,
  Layers
} from 'lucide-react'
import { useClientStore, PROFILE_TEMPLATES } from '@/store/useClientStore'
import type { ClientProfile, ProfileIconId } from '@/types/client'

const ICONS: Record<ProfileIconId, React.FC<{ className?: string }>> = {
  flame: Flame,
  swords: Swords,
  sparkles: Sparkles,
  zap: Zap,
  box: Box,
  shield: Shield
}

export const ProfileManagerModal: React.FC = () => {
  const open = useClientStore((s) => s.profileManagerModalOpen)
  const setOpen = useClientStore((s) => s.setProfileManagerModalOpen)
  const profiles = useClientStore((s) => s.profiles)
  const activeProfileId = useClientStore((s) => s.activeProfileId)
  const availableVersions = useClientStore((s) => s.availableVersions)
  const switchProfile = useClientStore((s) => s.switchProfile)
  const createProfile = useClientStore((s) => s.createProfile)
  const duplicateProfile = useClientStore((s) => s.duplicateProfile)
  const updateProfileMeta = useClientStore((s) => s.updateProfileMeta)
  const deleteProfile = useClientStore((s) => s.deleteProfile)
  const importProfile = useClientStore((s) => s.importProfile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [newName, setNewName] = useState('')
  const [newVersion, setNewVersion] = useState('26.4')
  const [selectedTemplateId, setSelectedTemplateId] = useState('hyperfps')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const fileRef = useRef<HTMLInputElement | null>(null)

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    const tpl = PROFILE_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? PROFILE_TEMPLATES[0]
    const created = createProfile({
      name: newName.trim() || `${tpl.name} (${newVersion})`,
      version: newVersion,
      icon: tpl.icon,
      patch: tpl.patch
    })
    setNewName('')
    pushToast({
      type: 'success',
      title: `Profilo "${created.name}" creato`,
      description: `Cartella mods isolata pronta per MC ${created.version}.`
    })
  }

  const handleExport = (p: ClientProfile) => {
    const clean = { ...p, gameDirectory: '' }
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `obsidian-profile-${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
    pushToast({ type: 'info', title: 'Profilo esportato', description: `${p.name}.json scaricato.` })
  }

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const txt = await file.text()
      const parsed = JSON.parse(txt) as ClientProfile
      if (!parsed || typeof parsed !== 'object' || !parsed.version) {
        throw new Error('JSON profilo non valido.')
      }
      const created = importProfile(parsed)
      pushToast({
        type: 'success',
        title: `Profilo "${created.name}" importato`,
        description: `MC ${created.version} • Pronto all’uso.`
      })
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Importazione fallita',
        description: err instanceof Error ? err.message : 'File non leggibile.'
      })
    }
  }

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
            className="w-full max-w-4xl rounded-2xl liquid-glass-elevated overflow-hidden flex flex-col max-h-[86vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-black/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-500/18 border border-violet-400/35 flex items-center justify-center text-violet-300">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">Profili Modulari</h2>
                  <p className="text-[11px] text-zinc-400">
                    Crea profili indipendenti (mod, RAM, motore grafico e versione) mantenendo mondi e screenshot condivisi.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    void handleImportFile(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="btn-liquid-ghost px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5 text-violet-300" /> Importa JSON
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="btn-liquid-ghost w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto smooth-scroll p-5 space-y-5">
              {/* Existing Profiles Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {profiles.map((p) => {
                  const isActive = p.id === activeProfileId
                  const Icon = ICONS[p.icon ?? 'flame'] ?? Flame
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl p-4 border transition-all flex flex-col gap-3 ${
                        isActive
                          ? 'liquid-glass-elevated border-violet-400/55 shadow-[0_0_24px_rgba(124,58,237,0.22)]'
                          : 'glass-well hover:border-violet-400/30'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-9 h-9 rounded-xl bg-violet-500/18 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            {editingId === p.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault()
                                  updateProfileMeta(p.id, { name: editingName.trim() || p.name })
                                  setEditingId(null)
                                }}
                                className="flex gap-1.5"
                              >
                                <input
                                  autoFocus
                                  value={editingName}
                                  onChange={(e) => setEditingName(e.target.value)}
                                  onBlur={() => {
                                    updateProfileMeta(p.id, { name: editingName.trim() || p.name })
                                    setEditingId(null)
                                  }}
                                  className="w-full glass-well rounded-lg px-2 py-0.5 text-xs text-white"
                                />
                              </form>
                            ) : (
                              <button
                                onClick={() => {
                                  setEditingId(p.id)
                                  setEditingName(p.name)
                                }}
                                className="text-left text-sm font-semibold text-white truncate block w-full hover:text-violet-200"
                                title="Clicca per rinominare"
                              >
                                {p.name}
                              </button>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono">
                              <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-200 border border-violet-400/25">
                                MC {p.version}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300 uppercase">
                                {p.loader}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                                {(p.ramMB / 1024).toFixed(1)} GB
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-400">
                                {p.graphicsEngine === 'opengl-sodium' ? 'OpenGL' : 'Vulkan'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 shrink-0">
                            <CheckCircle2 className="w-3 h-3" /> Attivo
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] gap-2">
                        <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(p.isolatedDir)}
                            onChange={(e) => updateProfileMeta(p.id, { isolatedDir: e.target.checked })}
                            className="accent-violet-500"
                          />
                          Mod isolate
                        </label>
                        <div className="flex items-center gap-1">
                          {!isActive && (
                            <button
                              onClick={() => {
                                switchProfile(p.id)
                                pushToast({ type: 'info', title: `Profilo attivo: ${p.name}` })
                              }}
                              className="btn-liquid-primary px-3 py-1 rounded-lg text-[11px] font-semibold"
                            >
                              Attiva
                            </button>
                          )}
                          <button
                            onClick={() => duplicateProfile(p.id)}
                            title="Duplica profilo"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleExport(p)}
                            title="Esporta JSON"
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-violet-300 hover:bg-violet-500/10"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                          {profiles.length > 1 && (
                            <button
                              onClick={() => {
                                deleteProfile(p.id)
                                pushToast({ type: 'info', title: `Profilo "${p.name}" rimosso` })
                              }}
                              title="Elimina profilo"
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Create New Profile from Template */}
              <form
                onSubmit={handleCreate}
                className="rounded-2xl liquid-glass p-4 space-y-3.5"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Plus className="w-4 h-4 text-violet-300" />
                  <span>Crea Nuovo Profilo Modulare</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {PROFILE_TEMPLATES.map((tpl) => {
                    const TIcon = ICONS[tpl.icon]
                    const sel = selectedTemplateId === tpl.id
                    return (
                      <button
                        type="button"
                        key={tpl.id}
                        onClick={() => setSelectedTemplateId(tpl.id)}
                        className={`text-left p-3 rounded-xl border transition-all ${
                          sel
                            ? 'glass-pill-active border-violet-400/50'
                            : 'glass-well hover:border-violet-400/25'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold text-white">
                          <TIcon className="w-3.5 h-3.5 text-violet-300" />
                          <span className="truncate">{tpl.name}</span>
                        </div>
                        <p className="text-[10px] text-zinc-400 mt-1 line-clamp-2 leading-snug">
                          {tpl.description}
                        </p>
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nome profilo (es. CoralMC Ranked, SMP Amici)..."
                    className="flex-1 glass-well rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500"
                  />
                  <select
                    value={newVersion}
                    onChange={(e) => setNewVersion(e.target.value)}
                    className="glass-well rounded-xl px-3 py-2 text-xs font-mono text-white sm:w-44"
                  >
                    {availableVersions.slice(0, 16).map((v) => (
                      <option key={v.id} value={v.id} className="bg-[#0B0814]">
                        MC {v.id}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="btn-liquid-primary px-5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Crea Profilo
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
