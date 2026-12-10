import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  UserPlus,
  ShieldCheck,
  Sparkles,
  Trash2,
  CheckCircle2,
  Loader2,
  UserCircle2
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'

export const AccountManagerModal: React.FC = () => {
  const open = useClientStore((s) => s.accountModalOpen)
  const setOpen = useClientStore((s) => s.setAccountModalOpen)
  const pushToast = useClientStore((s) => s.pushToast)

  const accounts = useAuthStore((s) => s.accounts)
  const activeAccountId = useAuthStore((s) => s.activeAccountId)
  const addAccount = useAuthStore((s) => s.addAccount)
  const removeAccount = useAuthStore((s) => s.removeAccount)
  const setActiveAccount = useAuthStore((s) => s.setActiveAccount)

  const [tab, setTab] = useState<'cracked' | 'microsoft'>('cracked')
  const [username, setUsername] = useState('')
  const [skinSource, setSkinSource] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCreateCracked = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmed = username.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(trimmed)) {
      setError('Nickname non valido: usa 3–16 caratteri (lettere, numeri o _).')
      return
    }
    setBusy(true)
    try {
      if (window.clientAPI) {
        const created = await window.clientAPI.createCrackedAccount(
          trimmed,
          skinSource.trim() || undefined
        )
        addAccount(created)
        pushToast({
          type: 'success',
          title: `Profilo Cracked "${created.username}" creato!`,
          description: `UUID v3 deterministico generato • Skin & CustomSkinLoader pronti.`
        })
      } else {
        addAccount({
          id: `cracked-${Date.now()}`,
          username: trimmed,
          uuid: `00000000-0000-3000-8000-${Date.now().toString(16).slice(-12)}`,
          type: 'cracked',
          accessToken: '0',
          skinUrl: null,
          skinDataUrl: null,
          skinModel: 'classic',
          skinSourceName: skinSource.trim() || trimmed,
          cosmetics: {
            capeId: 'cape-obsidian-eclipse',
            wingsId: null,
            haloId: null,
            bandanaId: null,
            auraColor: '#7C3AED'
          },
          createdAt: Date.now(),
          lastUsedAt: Date.now()
        })
      }
      setUsername('')
      setSkinSource('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore creazione profilo')
    } finally {
      setBusy(false)
    }
  }

  const handleMicrosoftLogin = async () => {
    setError(null)
    setBusy(true)
    try {
      if (!window.clientAPI) {
        setError('Il login Microsoft OAuth2 richiede l’ambiente desktop Electron.')
        return
      }
      const res = await window.clientAPI.startMicrosoftLogin()
      if (res.success && res.account) {
        addAccount(res.account)
        pushToast({
          type: 'success',
          title: `Benvenuto ${res.account.username}!`,
          description: 'Account Microsoft Premium autenticato con successo.'
        })
      } else {
        setError(res.error ?? 'Accesso Microsoft annullato.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore login Microsoft')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl liquid-glass border border-purple-300/30 shadow-lunar overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-purple-300/15 flex items-center justify-between bg-gradient-to-r from-purple-700/30 to-fuchsia-600/15">
              <div>
                <h2 className="text-lg font-extrabold text-white">Gestione Account Dual-Auth</h2>
                <p className="text-xs text-slate-400">
                  Switch istantaneo tra infiniti profili Cracked (SP) e Account Microsoft Premium.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[78vh] smooth-scroll">
              {/* Saved Accounts List */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Profili Salvati ({accounts.length})
                </div>
                <div className="space-y-2 max-h-48 smooth-scroll pr-1">
                  {accounts.map((acc) => {
                    const isActive = acc.id === activeAccountId
                    return (
                      <div
                        key={acc.id}
                        onClick={() => {
                          setActiveAccount(acc.id)
                          pushToast({
                            type: 'info',
                            title: `Account attivo: ${acc.username}`,
                            description: acc.type === 'microsoft' ? 'Modalità Premium' : 'Modalità Cracked SP + Skin Injector'
                          })
                        }}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                          isActive
                            ? 'bg-violet-500/15 border-violet-500/50 shadow-lunar-sm'
                            : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 overflow-hidden flex items-center justify-center shrink-0">
                            {acc.skinDataUrl ? (
                              <img
                                src={acc.skinDataUrl}
                                alt={acc.username}
                                className="w-full h-full object-cover pixelated"
                                style={{ objectPosition: '12.5% 12.5%', transform: 'scale(4)' }}
                              />
                            ) : (
                              <UserCircle2 className="w-5 h-5 text-white" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-white truncate">{acc.username}</span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                  acc.type === 'microsoft'
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-cyan-500/20 text-cyan-300'
                                }`}
                              >
                                {acc.type === 'microsoft' ? 'MICROSOFT' : 'CRACKED SP'}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 truncate">
                              UUID: {acc.uuid}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isActive && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                          {accounts.length > 1 && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                removeAccount(acc.id)
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                              title="Elimina account"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Add Account Tabs */}
              <div className="pt-2 border-t border-white/[0.08] space-y-4">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#090A0F] border border-white/[0.06]">
                  <button
                    onClick={() => {
                      setTab('cracked')
                      setError(null)
                    }}
                    className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      tab === 'cracked'
                        ? 'bg-lunar-gradient text-white shadow-lunar-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Nuovo Cracked (SP)
                  </button>
                  <button
                    onClick={() => {
                      setTab('microsoft')
                      setError(null)
                    }}
                    className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                      tab === 'microsoft'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Microsoft Premium
                  </button>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                {tab === 'cracked' ? (
                  <form onSubmit={handleCreateCracked} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Nickname di Gioco (3–16 caratteri)
                      </label>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Es. EdoPvP_26"
                        maxLength={16}
                        className="w-full bg-[#090A0F] border border-white/10 focus:border-violet-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Skin Iniziale (opzionale — inserisci il nome di un player per copiarne la skin)
                      </label>
                      <input
                        type="text"
                        value={skinSource}
                        onChange={(e) => setSkinSource(e.target.value)}
                        placeholder="Es. Technoblade, Dream, ClownPierce..."
                        maxLength={16}
                        className="w-full bg-[#090A0F] border border-white/10 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-xl bg-lunar-gradient hover:bg-lunar-gradient-hover text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lunar-sm disabled:opacity-60"
                    >
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      Crea Profilo Cracked con Skin &amp; Mantello
                    </button>
                  </form>
                ) : (
                  <div className="p-5 rounded-xl bg-[#090A0F] border border-white/[0.08] text-center space-y-3">
                    <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto" />
                    <div className="text-sm font-bold text-white">
                      Autenticazione Ufficiale Microsoft / Xbox Live
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Accedi con il tuo account Microsoft per giocare sui server Premium (Hypixel, Minemen, Realms) mantenendo tutte le 64 Mod Obsidian e il booster FPS.
                    </p>
                    <button
                      onClick={handleMicrosoftLogin}
                      disabled={busy}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                      Accedi con Microsoft OAuth2
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
