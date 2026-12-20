import React, { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  UserPlus,
  LogIn,
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Trash2,
  CheckCircle2,
  Loader2,
  UserCircle2,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  ExternalLink
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import type { Account, CrackedAccountSecurityStatus } from '@/types/client'

type ModalTab = 'login' | 'register' | 'password' | 'microsoft'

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

  const [tab, setTab] = useState<ModalTab>('login')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [showPass, setShowPass] = useState(false)

  // Login tab state
  const [loginUser, setLoginUser] = useState('')
  const [loginPass, setLoginPass] = useState('')
  const [loginAutoServer, setLoginAutoServer] = useState(true)
  const [loginRequireLaunch, setLoginRequireLaunch] = useState(false)

  // Register tab state
  const [regUser, setRegUser] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regSkin, setRegSkin] = useState('')
  const [regPass, setRegPass] = useState('')
  const [regPass2, setRegPass2] = useState('')
  const [regAutoServer, setRegAutoServer] = useState(true)
  const [regRequireLaunch, setRegRequireLaunch] = useState(false)

  // Change password tab state
  const activeAccount = accounts.find((a) => a.id === activeAccountId) ?? accounts[0]
  const [pwUser, setPwUser] = useState('')
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwNew2, setPwNew2] = useState('')

  // Account list unlock state
  const [statusMap, setStatusMap] = useState<Record<string, CrackedAccountSecurityStatus>>({})
  const [unlockTargetId, setUnlockTargetId] = useState<string | null>(null)
  const [unlockPassword, setUnlockPassword] = useState('')
  const [unlockBusy, setUnlockBusy] = useState(false)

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
      setSuccessMsg(null)
      if (!pwUser && activeAccount?.type === 'cracked') {
        setPwUser(activeAccount.username)
      }
      void refreshSecurityStatuses()
    } else {
      setUnlockTargetId(null)
      setUnlockPassword('')
    }
  }, [open, activeAccount, pwUser, refreshSecurityStatuses])

  const upsertAccount = (created: Account) => {
    const existing = accounts.find(
      (a) => a.type === 'cracked' && a.username.toLowerCase() === created.username.toLowerCase()
    )
    if (existing) {
      updateAccountById(existing.id, {
        ...created,
        id: existing.id,
        cosmetics: existing.cosmetics,
        skinDataUrl: created.skinDataUrl ?? existing.skinDataUrl
      })
      setActiveAccount(existing.id)
    } else {
      addAccount(created)
    }
  }

  const handleSelectAccount = (acc: Account) => {
    const status = statusMap[acc.id]
    if (acc.type === 'cracked' && status?.locked) {
      setUnlockTargetId(acc.id)
      setUnlockPassword('')
      setError(null)
      setSuccessMsg(null)
      return
    }
    setActiveAccount(acc.id)
    pushToast({
      type: 'info',
      title: `Account attivo: ${acc.username}`,
      description:
        acc.type === 'microsoft'
          ? 'Modalita Premium Microsoft'
          : acc.protected
            ? 'Obsidian ID verificato'
            : 'Modalita Cracked SP'
    })
  }

  const handleUnlockSubmit = async (acc: Account, e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI) return
    setError(null)
    setUnlockBusy(true)
    try {
      const res = await window.clientAPI.loginObsidianAccount({
        username: acc.username,
        password: unlockPassword
      })
      if (!res.ok) {
        const localRes = await window.clientAPI.unlockCrackedAccount(acc, unlockPassword)
        if (!localRes.ok) {
          setError(res.error ?? localRes.error ?? 'Password errata.')
          return
        }
      } else if (res.account?.cloudToken) {
        updateAccountById(acc.id, { cloudToken: res.account.cloudToken, protected: true })
      }
      setUnlockTargetId(null)
      setUnlockPassword('')
      setActiveAccount(acc.id)
      await refreshSecurityStatuses()
      pushToast({
        type: 'success',
        title: `Account "${acc.username}" sbloccato`,
        description: 'Sessione verificata con Obsidian ID.'
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante lo sblocco.')
    } finally {
      setUnlockBusy(false)
    }
  }

  const handleLockAccount = async (acc: Account) => {
    if (!window.clientAPI) return
    await window.clientAPI.lockCrackedAccount(acc.username)
    await refreshSecurityStatuses()
    pushToast({
      type: 'info',
      title: `Sessione "${acc.username}" bloccata`,
      description: 'Dovrai inserire la password per riutilizzarlo.'
    })
  }

  const handleCloudLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI) return
    setError(null)
    setSuccessMsg(null)
    const clean = loginUser.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(clean)) {
      setError('Username non valido (3-16 caratteri, lettere/numeri/_).')
      return
    }
    if (!loginPass) {
      setError('Inserisci la password.')
      return
    }
    setBusy(true)
    try {
      const res = await window.clientAPI.loginObsidianAccount({
        username: clean,
        password: loginPass,
        autoServerLogin: loginAutoServer,
        requirePasswordOnLaunch: loginRequireLaunch
      })
      if (!res.ok || !res.account) {
        setError(res.error || 'Username o password non validi.')
        return
      }
      upsertAccount(res.account)
      setLoginPass('')
      setPwUser(res.account.username)
      setSuccessMsg(`Accesso effettuato come ${res.account.username}.`)
      await refreshSecurityStatuses()
      pushToast({
        type: 'success',
        title: `Bentornato, ${res.account.username}`,
        description: 'Obsidian ID sincronizzato con il cloud.'
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante il login.')
    } finally {
      setBusy(false)
    }
  }

  const handleCloudRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI) return
    setError(null)
    setSuccessMsg(null)
    const clean = regUser.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(clean)) {
      setError('Username non valido: usa 3-16 caratteri (lettere, numeri o _).')
      return
    }
    if (regPass.length < 6) {
      setError('La password deve avere almeno 6 caratteri.')
      return
    }
    if (/\s/.test(regPass)) {
      setError('La password non puo contenere spazi.')
      return
    }
    if (regPass !== regPass2) {
      setError('Le due password non coincidono.')
      return
    }
    setBusy(true)
    try {
      const res = await window.clientAPI.registerObsidianAccount({
        username: clean,
        password: regPass,
        email: regEmail.trim() || undefined,
        skinSource: regSkin.trim() || undefined,
        autoServerLogin: regAutoServer,
        requirePasswordOnLaunch: regRequireLaunch
      })
      if (!res.ok || !res.account) {
        setError(res.error || 'Registrazione non riuscita.')
        return
      }
      upsertAccount(res.account)
      setPwUser(res.account.username)
      setRegUser('')
      setRegEmail('')
      setRegSkin('')
      setRegPass('')
      setRegPass2('')
      setSuccessMsg(`Account Obsidian ID "${res.account.username}" creato con successo.`)
      await refreshSecurityStatuses()
      pushToast({
        type: 'success',
        title: `Account "${res.account.username}" creato`,
        description: 'Protetto su cloud e condiviso con il sito ufficiale.'
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore durante la registrazione.')
    } finally {
      setBusy(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI) return
    setError(null)
    setSuccessMsg(null)
    const targetUser = pwUser.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(targetUser)) {
      setError('Inserisci uno username valido.')
      return
    }
    if (!pwCurrent) {
      setError('Inserisci la password attuale.')
      return
    }
    if (pwNew.length < 6 || /\s/.test(pwNew)) {
      setError('La nuova password deve avere almeno 6 caratteri senza spazi.')
      return
    }
    if (pwNew !== pwNew2) {
      setError('La nuova password e la conferma non coincidono.')
      return
    }
    setBusy(true)
    try {
      const matched = accounts.find(
        (a) => a.username.toLowerCase() === targetUser.toLowerCase()
      )
      const res = await window.clientAPI.changeObsidianPassword({
        username: targetUser,
        currentPassword: pwCurrent,
        newPassword: pwNew,
        token: matched?.cloudToken
      })
      if (!res.ok) {
        setError(res.error || 'Cambio password non riuscito.')
        return
      }
      if (matched && res.token) {
        updateAccountById(matched.id, { cloudToken: res.token, protected: true })
      }
      setPwCurrent('')
      setPwNew('')
      setPwNew2('')
      setSuccessMsg(res.message || 'Password aggiornata con successo.')
      pushToast({
        type: 'success',
        title: 'Password aggiornata',
        description: `Obsidian ID "${targetUser}" protetto con la nuova password.`
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore cambio password.')
    } finally {
      setBusy(false)
    }
  }

  const handleMicrosoftLogin = async () => {
    if (!window.clientAPI) return
    setError(null)
    setSuccessMsg(null)
    setBusy(true)
    try {
      const res = await window.clientAPI.startMicrosoftLogin()
      if (!res.success || !res.account) {
        setError(res.error || 'Login Microsoft annullato o fallito.')
        return
      }
      addAccount(res.account)
      setSuccessMsg(`Accesso Microsoft riuscito come ${res.account.username}.`)
      pushToast({
        type: 'success',
        title: `Accesso Microsoft riuscito`,
        description: res.account.username
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore login Microsoft.')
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
          onClick={() => setOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-white/10 bg-[#0F1016]/95 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600/20 border border-purple-400/30 text-purple-300">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">Account &amp; Obsidian ID</h2>
                  <p className="text-[11px] text-slate-400">
                    Registrazione cloud, login e cambio password reali condivisi con il sito web
                  </p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Saved Accounts List */}
              {accounts.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Profili salvati ({accounts.length})
                    </span>
                    <a
                      href="https://obsidian-client-web.vercel.app/account"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-purple-300 hover:text-purple-200"
                    >
                      <span>Gestisci sul sito</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {accounts.map((acc) => {
                      const active = acc.id === activeAccountId
                      const st = statusMap[acc.id]
                      const locked = acc.type === 'cracked' && Boolean(st?.locked)
                      return (
                        <div
                          key={acc.id}
                          className={`rounded-xl border transition-colors ${
                            active
                              ? 'border-purple-400/50 bg-purple-600/12'
                              : 'border-white/8 bg-white/[0.025] hover:border-white/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                            <button
                              onClick={() => handleSelectAccount(acc)}
                              className="flex flex-1 items-center gap-3 text-left min-w-0"
                            >
                              <img
                                src={`https://minotar.net/helm/${encodeURIComponent(acc.username)}/32.png`}
                                alt={acc.username}
                                className="h-8 w-8 rounded-lg border border-white/10 bg-black/40 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-white truncate">
                                    {acc.username}
                                  </span>
                                  {acc.type === 'microsoft' ? (
                                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300 border border-cyan-400/25">
                                      Microsoft
                                    </span>
                                  ) : acc.protected ? (
                                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300 border border-emerald-400/25">
                                      <ShieldCheck className="h-2.5 w-2.5" />
                                      Obsidian ID
                                    </span>
                                  ) : (
                                    <span className="rounded bg-slate-500/20 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                                      SP
                                    </span>
                                  )}
                                  {locked && (
                                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                                      <Lock className="h-2.5 w-2.5" />
                                      Bloccato
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {acc.email || `UUID ${acc.uuid.slice(0, 12)}...`}
                                </p>
                              </div>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {active && !locked && (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400 mr-1" />
                              )}
                              {acc.type === 'cracked' && acc.protected && !locked && (
                                <button
                                  onClick={() => handleLockAccount(acc)}
                                  title="Blocca sessione"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-400 hover:bg-amber-500/20 hover:text-amber-300"
                                >
                                  <Unlock className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {accounts.length > 1 && (
                                <button
                                  onClick={() => removeAccount(acc.id)}
                                  title="Rimuovi profilo locale"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          {unlockTargetId === acc.id && (
                            <form
                              onSubmit={(e) => handleUnlockSubmit(acc, e)}
                              className="flex items-center gap-2 border-t border-white/10 px-3.5 py-2.5 bg-black/30"
                            >
                              <input
                                type={showPass ? 'text' : 'password'}
                                value={unlockPassword}
                                onChange={(e) => setUnlockPassword(e.target.value)}
                                placeholder={`Password per ${acc.username}`}
                                className="flex-1 h-8 rounded-lg border border-white/10 bg-black/50 px-3 text-xs text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                              />
                              <button
                                type="submit"
                                disabled={unlockBusy}
                                className="h-8 rounded-lg bg-purple-600 px-3 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-60"
                              >
                                {unlockBusy ? '...' : 'Sblocca'}
                              </button>
                            </form>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Tabs */}
              <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
                {(
                  [
                    { id: 'login', label: 'Accedi', Icon: LogIn },
                    { id: 'register', label: 'Crea Account', Icon: UserPlus },
                    { id: 'password', label: 'Cambia Password', Icon: KeyRound },
                    { id: 'microsoft', label: 'Microsoft', Icon: Sparkles }
                  ] as const
                ).map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setTab(id)
                      setError(null)
                      setSuccessMsg(null)
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
                      tab === id
                        ? 'bg-purple-600/30 text-white border border-purple-400/40'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </button>
                ))}
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-red-400" />
                  <span>{error}</span>
                </div>
              )}
              {successMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* LOGIN */}
              {tab === 'login' && (
                <form onSubmit={handleCloudLogin} className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Username Obsidian ID
                    </label>
                    <input
                      type="text"
                      required
                      value={loginUser}
                      onChange={(e) => setLoginUser(e.target.value)}
                      placeholder="Es. MarcoPvP"
                      className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Password</label>
                    <div className="relative">
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        value={loginPass}
                        onChange={(e) => setLoginPass(e.target.value)}
                        placeholder="La tua password Obsidian ID"
                        className="h-10 w-full rounded-xl border border-white/10 bg-black/40 pl-3.5 pr-10 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
                      >
                        {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={loginAutoServer}
                        onChange={(e) => setLoginAutoServer(e.target.checked)}
                        className="accent-purple-500"
                      />
                      <span>Auto-login sui server cracked</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={loginRequireLaunch}
                        onChange={(e) => setLoginRequireLaunch(e.target.checked)}
                        className="accent-purple-500"
                      />
                      <span>Chiedi password a ogni avvio</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-purple-600 text-sm font-semibold text-white hover:bg-purple-500 disabled:opacity-60 transition-colors"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
                    <span>Accedi al tuo Obsidian ID</span>
                  </button>
                </form>
              )}

              {/* REGISTER */}
              {tab === 'register' && (
                <form onSubmit={handleCloudRegister} className="space-y-3.5">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Username Minecraft
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={16}
                        value={regUser}
                        onChange={(e) => setRegUser(e.target.value)}
                        placeholder="3-16 caratteri"
                        className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Skin da Nickname <span className="text-slate-500">(opz.)</span>
                      </label>
                      <input
                        type="text"
                        value={regSkin}
                        onChange={(e) => setRegSkin(e.target.value)}
                        placeholder="Es. Dream"
                        className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Email <span className="text-slate-500">(opzionale)</span>
                    </label>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="nome@esempio.com"
                      className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Password
                      </label>
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regPass}
                        onChange={(e) => setRegPass(e.target.value)}
                        placeholder="Minimo 6 caratteri"
                        className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Conferma Password
                      </label>
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={regPass2}
                        onChange={(e) => setRegPass2(e.target.value)}
                        placeholder="Ripeti password"
                        className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={regAutoServer}
                        onChange={(e) => setRegAutoServer(e.target.checked)}
                        className="accent-purple-500"
                      />
                      <span>Auto-login sui server cracked</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={regRequireLaunch}
                        onChange={(e) => setRegRequireLaunch(e.target.checked)}
                        className="accent-purple-500"
                      />
                      <span>Chiedi password a ogni avvio</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-purple-600 text-sm font-semibold text-white hover:bg-purple-500 disabled:opacity-60 transition-colors"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <UserPlus className="h-4 w-4" />
                    )}
                    <span>Registra Nuovo Obsidian ID</span>
                  </button>
                </form>
              )}

              {/* CHANGE PASSWORD */}
              {tab === 'password' && (
                <form onSubmit={handleChangePassword} className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Username Account
                    </label>
                    <input
                      type="text"
                      required
                      value={pwUser}
                      onChange={(e) => setPwUser(e.target.value)}
                      placeholder="Es. MarcoPvP"
                      className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Password Attuale
                    </label>
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={pwCurrent}
                      onChange={(e) => setPwCurrent(e.target.value)}
                      placeholder="Password attuale"
                      className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Nuova Password
                      </label>
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={pwNew}
                        onChange={(e) => setPwNew(e.target.value)}
                        placeholder="Minimo 6 caratteri"
                        className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">
                        Conferma Nuova
                      </label>
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={pwNew2}
                        onChange={(e) => setPwNew2(e.target.value)}
                        placeholder="Ripeti nuova password"
                        className="h-10 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 text-sm text-white placeholder-slate-500 focus:border-purple-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-purple-600 text-sm font-semibold text-white hover:bg-purple-500 disabled:opacity-60 transition-colors"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <KeyRound className="h-4 w-4" />
                    )}
                    <span>Aggiorna Password</span>
                  </button>
                </form>
              )}

              {/* MICROSOFT */}
              {tab === 'microsoft' && (
                <div className="space-y-4 rounded-xl border border-white/10 bg-black/30 p-5 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
                    <UserCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">Account Microsoft Ufficiale</h3>
                    <p className="mt-1 text-xs text-slate-400 max-w-sm mx-auto">
                      Accedi tramite OAuth2 ufficiale Minecraft Services per entrare su Hypixel,
                      Minemen e tutti i server Premium.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleMicrosoftLogin}
                    className="mx-auto flex h-10 items-center justify-center gap-2 rounded-xl bg-cyan-600 px-6 text-sm font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 transition-colors"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    <span>Continua con Microsoft</span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
