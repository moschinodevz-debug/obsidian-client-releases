import React, { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  UserPlus,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Trash2,
  CheckCircle2,
  Loader2,
  UserCircle2,
  Lock,
  Unlock,
  KeyRound,
  Eye,
  EyeOff
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import type { Account, CrackedAccountSecurityStatus } from '@/types/client'

export const AccountManagerModal: React.FC = () => {
  const open = useClientStore((s) => s.accountModalOpen)
  const setOpen = useClientStore((s) => s.setAccountModalOpen)
  const pushToast = useClientStore((s) => s.pushToast)

  const accounts = useAuthStore((s) => s.accounts)
  const activeAccountId = useAuthStore((s) => s.activeAccountId)
  const addAccount = useAuthStore((s) => s.addAccount)
  const updateAccountById = useAuthStore((s) => s.updateAccountById)
  const removeAccount = useAuthStore((s) => s.removeAccount)
  const setActiveAccount = useAuthStore((s) => s.setActiveAccount)

  const [tab, setTab] = useState<'cracked' | 'microsoft'>('cracked')
  const [username, setUsername] = useState('')
  const [skinSource, setSkinSource] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [requirePasswordOnLaunch, setRequirePasswordOnLaunch] = useState(false)
  const [autoServerLogin, setAutoServerLogin] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [statusMap, setStatusMap] = useState<Record<string, CrackedAccountSecurityStatus>>({})
  const [unlockTargetId, setUnlockTargetId] = useState<string | null>(null)
  const [unlockPassword, setUnlockPassword] = useState('')
  const [unlockBusy, setUnlockBusy] = useState(false)

  const [protectTargetId, setProtectTargetId] = useState<string | null>(null)
  const [protectPassword, setProtectPassword] = useState('')
  const [protectRequireLaunch, setProtectRequireLaunch] = useState(false)
  const [protectAutoServer, setProtectAutoServer] = useState(true)
  const [protectBusy, setProtectBusy] = useState(false)

  const refreshSecurityStatuses = useCallback(async () => {
    if (!window.clientAPI) return
    const next: Record<string, CrackedAccountSecurityStatus> = {}
    for (const acc of accounts) {
      if (acc.type === 'cracked') {
        try {
          next[acc.id] = await window.clientAPI.checkCrackedAccountStatus(acc)
        } catch {
          next[acc.id] = {
            locked: false,
            claimedByOther: false,
            hasGlobalClaim: Boolean(acc.protected),
            unlockedInSession: true
          }
        }
      }
    }
    setStatusMap(next)
  }, [accounts])

  useEffect(() => {
    if (open) {
      setError(null)
      void refreshSecurityStatuses()
    } else {
      setUnlockTargetId(null)
      setUnlockPassword('')
      setProtectTargetId(null)
      setProtectPassword('')
    }
  }, [open, refreshSecurityStatuses])

  const handleSelectAccount = (acc: Account) => {
    const status = statusMap[acc.id]
    if (acc.type === 'cracked' && status?.locked) {
      setProtectTargetId(null)
      setUnlockTargetId(acc.id)
      setUnlockPassword('')
      setError(null)
      return
    }
    setActiveAccount(acc.id)
    pushToast({
      type: 'info',
      title: `Account attivo: ${acc.username}`,
      description:
        acc.type === 'microsoft'
          ? 'Modalità Premium'
          : acc.protected
            ? 'Cracked SP • Protetto con Obsidian ID'
            : 'Modalità Cracked SP + Skin Injector'
    })
  }

  const handleUnlockSubmit = async (acc: Account, e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI) return
    setError(null)
    setUnlockBusy(true)
    try {
      const res = await window.clientAPI.unlockCrackedAccount(acc, unlockPassword)
      if (!res.ok) {
        setError(res.error ?? 'Password errata.')
        return
      }
      setUnlockTargetId(null)
      setUnlockPassword('')
      setActiveAccount(acc.id)
      await refreshSecurityStatuses()
      pushToast({
        type: 'success',
        title: `Account "${acc.username}" sbloccato!`,
        description: 'Identità verificata con Obsidian ID per questa sessione.'
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante lo sblocco.')
    } finally {
      setUnlockBusy(false)
    }
  }

  const handleProtectSubmit = async (acc: Account, e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI) return
    setError(null)
    if (protectPassword.length < 4 || /\s/.test(protectPassword)) {
      setError('Usa una password di almeno 4 caratteri senza spazi.')
      return
    }
    setProtectBusy(true)
    try {
      const updated = await window.clientAPI.protectCrackedAccount(acc, {
        password: protectPassword,
        requirePasswordOnLaunch: protectRequireLaunch,
        autoServerLogin: protectAutoServer
      })
      updateAccountById(acc.id, {
        protected: updated.protected,
        passwordSalt: updated.passwordSalt,
        passwordHash: updated.passwordHash,
        ownerDeviceId: updated.ownerDeviceId,
        requirePasswordOnLaunch: updated.requirePasswordOnLaunch,
        autoServerLogin: updated.autoServerLogin
      })
      setProtectTargetId(null)
      setProtectPassword('')
      await refreshSecurityStatuses()
      pushToast({
        type: 'success',
        title: `Account "${acc.username}" protetto!`,
        description:
          'Nickname bloccato con Obsidian ID: nessuno potrà usarlo da altri PC senza la tua password.'
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore protezione account.')
    } finally {
      setProtectBusy(false)
    }
  }

  const handleLockAccount = async (acc: Account) => {
    if (!window.clientAPI) return
    await window.clientAPI.lockCrackedAccount(acc.username)
    await refreshSecurityStatuses()
    pushToast({
      type: 'info',
      title: `Sessione "${acc.username}" bloccata`,
      description: acc.requirePasswordOnLaunch
        ? 'Sarà richiesta la password Obsidian ID al prossimo avvio.'
        : 'Sessione chiusa.'
    })
  }

  const handleCreateCracked = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const trimmed = username.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(trimmed)) {
      setError('Nickname non valido: usa 3–16 caratteri (lettere, numeri o _).')
      return
    }
    if (password.length < 4) {
      setError('Imposta una password di almeno 4 caratteri per proteggere il nickname.')
      return
    }
    if (/\s/.test(password)) {
      setError('La password non può contenere spazi (compatibilità /login server).')
      return
    }
    if (password !== confirmPassword) {
      setError('Le due password non coincidono.')
      return
    }
    setBusy(true)
    try {
      if (window.clientAPI) {
        const created = await window.clientAPI.createCrackedAccount(
          trimmed,
          skinSource.trim() || undefined,
          {
            password,
            requirePasswordOnLaunch,
            autoServerLogin
          }
        )
        addAccount(created)
        pushToast({
          type: 'success',
          title: `Profilo Protetto "${created.username}" creato!`,
          description: autoServerLogin
            ? 'Obsidian ID registrato + AuthGuard Auto-Login attivo per i server cracked.'
            : 'Obsidian ID registrato: nessuno potrà entrare con questo nome senza password.'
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
          protected: true,
          requirePasswordOnLaunch,
          autoServerLogin,
          createdAt: Date.now(),
          lastUsedAt: Date.now()
        })
      }
      setUsername('')
      setSkinSource('')
      setPassword('')
      setConfirmPassword('')
      await refreshSecurityStatuses()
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
                <h2 className="text-lg font-extrabold text-white">Gestione Account &amp; Obsidian ID</h2>
                <p className="text-xs text-slate-400">
                  Protezione password anti-impersonazione su Cracked (SP) e supporto Microsoft Premium.
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] smooth-scroll">
              {/* Saved Accounts List */}
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Profili Salvati ({accounts.length})
                </div>
                <div className="space-y-2 max-h-56 smooth-scroll pr-1">
                  {accounts.map((acc) => {
                    const isActive = acc.id === activeAccountId
                    const sec = statusMap[acc.id]
                    const isLocked = Boolean(acc.type === 'cracked' && sec?.locked)
                    const isProtected = Boolean(acc.protected || sec?.hasGlobalClaim)

                    return (
                      <div key={acc.id} className="space-y-1.5">
                        <div
                          onClick={() => handleSelectAccount(acc)}
                          className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                            isLocked
                              ? 'bg-rose-500/10 border-rose-500/40 hover:bg-rose-500/15'
                              : isActive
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
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-sm text-white truncate">
                                  {acc.username}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                                    acc.type === 'microsoft'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-cyan-500/20 text-cyan-300'
                                  }`}
                                >
                                  {acc.type === 'microsoft' ? 'MICROSOFT' : 'CRACKED SP'}
                                </span>
                                {acc.type === 'cracked' && isLocked && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-400/30">
                                    <Lock className="w-2.5 h-2.5" />
                                    {sec?.claimedByOther ? 'BLOCCATO (ALTRO PC)' : 'BLOCCATO'}
                                  </span>
                                )}
                                {acc.type === 'cracked' && !isLocked && isProtected && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-purple-500/20 text-purple-200 border border-purple-400/30">
                                    <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />
                                    PROTETTO
                                  </span>
                                )}
                                {acc.type === 'cracked' && !isProtected && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-400/30">
                                    <ShieldAlert className="w-2.5 h-2.5" />
                                    SENZA PASSWORD
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] font-mono text-slate-500 truncate">
                                UUID: {acc.uuid}
                                {acc.autoServerLogin ? ' • AuthGuard /login ON' : ''}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {acc.type === 'cracked' && !isProtected && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setUnlockTargetId(null)
                                  setProtectTargetId(protectTargetId === acc.id ? null : acc.id)
                                  setProtectPassword('')
                                  setError(null)
                                }}
                                className="px-2 py-1 rounded-lg bg-purple-500/25 hover:bg-purple-500/40 text-purple-100 border border-purple-400/40 text-[10px] font-bold flex items-center gap-1"
                                title="Imposta password Obsidian ID"
                              >
                                <KeyRound className="w-3 h-3" />
                                Proteggi
                              </button>
                            )}
                            {acc.type === 'cracked' && isLocked && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setProtectTargetId(null)
                                  setUnlockTargetId(acc.id)
                                  setUnlockPassword('')
                                  setError(null)
                                }}
                                className="px-2 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 text-rose-100 border border-rose-400/40 text-[10px] font-bold flex items-center gap-1"
                              >
                                <Unlock className="w-3 h-3" />
                                Sblocca
                              </button>
                            )}
                            {acc.type === 'cracked' &&
                              !isLocked &&
                              acc.protected &&
                              acc.requirePasswordOnLaunch && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    void handleLockAccount(acc)
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-amber-500/10"
                                  title="Blocca sessione ora"
                                >
                                  <Lock className="w-3.5 h-3.5" />
                                </button>
                              )}
                            {isActive && !isLocked && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            )}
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

                        {/* Inline Unlock Prompt for Locked Account */}
                        {unlockTargetId === acc.id && (
                          <form
                            onSubmit={(e) => void handleUnlockSubmit(acc, e)}
                            className="p-3 rounded-xl bg-rose-950/35 border border-rose-400/35 flex flex-wrap items-center gap-2"
                          >
                            <KeyRound className="w-4 h-4 text-rose-300 shrink-0" />
                            <input
                              type="password"
                              value={unlockPassword}
                              onChange={(e) => setUnlockPassword(e.target.value)}
                              placeholder={`Password Obsidian ID per ${acc.username}...`}
                              autoFocus
                              className="flex-1 min-w-[180px] bg-[#090A0F] border border-white/15 focus:border-rose-400 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                            />
                            <button
                              type="submit"
                              disabled={unlockBusy}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
                            >
                              {unlockBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Unlock className="w-3.5 h-3.5" />
                              )}
                              Verifica
                            </button>
                          </form>
                        )}

                        {/* Inline Protect Prompt for Legacy Unprotected Cracked Account */}
                        {protectTargetId === acc.id && (
                          <form
                            onSubmit={(e) => void handleProtectSubmit(acc, e)}
                            className="p-3 rounded-xl bg-purple-950/40 border border-purple-400/35 space-y-2.5"
                          >
                            <div className="text-[11px] font-bold text-purple-200 flex items-center gap-1.5">
                              <ShieldCheck className="w-3.5 h-3.5 text-purple-300" />
                              Proteggi &ldquo;{acc.username}&rdquo; con Password Obsidian ID
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <input
                                type="password"
                                value={protectPassword}
                                onChange={(e) => setProtectPassword(e.target.value)}
                                placeholder="Scegli password (min 4 caratteri, senza spazi)"
                                autoFocus
                                className="flex-1 min-w-[180px] bg-[#090A0F] border border-white/15 focus:border-purple-400 rounded-lg px-3 py-1.5 text-xs text-white outline-none"
                              />
                              <button
                                type="submit"
                                disabled={protectBusy}
                                className="px-3 py-1.5 rounded-lg bg-lunar-gradient text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
                              >
                                {protectBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Lock className="w-3.5 h-3.5" />
                                )}
                                Attiva Protezione
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-4 text-[11px] text-slate-300">
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={protectAutoServer}
                                  onChange={(e) => setProtectAutoServer(e.target.checked)}
                                  className="accent-purple-500"
                                />
                                AuthGuard Auto-Login server (/login)
                              </label>
                              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={protectRequireLaunch}
                                  onChange={(e) => setProtectRequireLaunch(e.target.checked)}
                                  className="accent-purple-500"
                                />
                                Chiedi password ad ogni avvio su questo PC
                              </label>
                            </div>
                          </form>
                        )}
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
                    Nuovo Cracked Protetto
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
                    <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-400/25 flex items-start gap-2.5 text-[11px] text-purple-100/90 leading-relaxed">
                      <Lock className="w-4 h-4 text-purple-300 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-white">Protezione Obsidian ID + AuthGuard:</strong> il
                        nickname viene legato alla tua password con hash crittografico{' '}
                        <span className="font-mono text-purple-200">scrypt</span>. Nessuno potrà
                        entrare nel tuo account inserendo solo il nome.
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                          Skin Iniziale (opzionale)
                        </label>
                        <input
                          type="text"
                          value={skinSource}
                          onChange={(e) => setSkinSource(e.target.value)}
                          placeholder="Es. Technoblade, Dream..."
                          maxLength={16}
                          className="w-full bg-[#090A0F] border border-white/10 focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                          Password Obsidian ID (obbligatoria)
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Min 4 caratteri, no spazi"
                            maxLength={48}
                            className="w-full bg-[#090A0F] border border-white/10 focus:border-violet-500 rounded-xl pl-3.5 pr-9 py-2.5 text-sm text-white outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((v) => !v)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                            title={showPassword ? 'Nascondi password' : 'Mostra password'}
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                          Conferma Password
                        </label>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Ripeti password"
                          maxLength={48}
                          className="w-full bg-[#090A0F] border border-white/10 focus:border-violet-500 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-0.5">
                      <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoServerLogin}
                          onChange={(e) => setAutoServerLogin(e.target.checked)}
                          className="mt-0.5 accent-purple-500"
                        />
                        <span>
                          <strong className="text-white">
                            AuthGuard Server (Auto-Login /login &amp; /register)
                          </strong>{' '}
                          — Autentica automaticamente sui server cracked senza mostrare la password in
                          chat (cifratura locale Windows DPAPI).
                        </span>
                      </label>
                      <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={requirePasswordOnLaunch}
                          onChange={(e) => setRequirePasswordOnLaunch(e.target.checked)}
                          className="mt-0.5 accent-purple-500"
                        />
                        <span>
                          <strong className="text-white">
                            Blocco anche su questo PC ad ogni riavvio
                          </strong>{' '}
                          — Richiede la password ad ogni apertura di Obsidian Client (da altri PC è
                          sempre obbligatoria).
                        </span>
                      </label>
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
                      Crea Account Protetto con Obsidian ID
                    </button>
                  </form>
                ) : (
                  <div className="p-5 rounded-xl bg-[#090A0F] border border-white/[0.08] text-center space-y-3">
                    <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto" />
                    <div className="text-sm font-bold text-white">
                      Autenticazione Ufficiale Microsoft / Xbox Live
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Accedi con il tuo account Microsoft per giocare sui server Premium (Hypixel,
                      Minemen, Realms) mantenendo tutte le Mod Obsidian e il booster FPS.
                    </p>
                    <button
                      onClick={handleMicrosoftLogin}
                      disabled={busy}
                      className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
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
