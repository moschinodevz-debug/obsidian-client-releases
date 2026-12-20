'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2, KeyRound, LogIn, LogOut, UserPlus } from 'lucide-react'

interface ObsidianUser {
  username: string
  email: string | null
  createdAt: number
  updatedAt: number
}

type Tab = 'login' | 'register' | 'password'

const TOKEN_STORAGE_KEY = 'obsidian_id_token'

export function AccountPortal() {
  const [tab, setTab] = useState<Tab>('login')
  const [token, setToken] = useState<string | null>(null)
  const [user, setUser] = useState<ObsidianUser | null>(null)
  const [loading, setLoading] = useState(false)
  const [checkingSession, setCheckingSession] = useState(true)
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const [loginUser, setLoginUser] = useState('')
  const [loginPass, setLoginPass] = useState('')

  const [regUser, setRegUser] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPass, setRegPass] = useState('')
  const [regPass2, setRegPass2] = useState('')

  const [pwUser, setPwUser] = useState('')
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwNew2, setPwNew2] = useState('')

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : null
    if (!saved) {
      setCheckingSession(false)
      return
    }
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${saved}` }
    })
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && data.user) {
          setToken(saved)
          setUser(data.user)
          setPwUser(data.user.username)
        } else {
          window.localStorage.removeItem(TOKEN_STORAGE_KEY)
        }
      })
      .catch(() => {
        // ignore network hiccup
      })
      .finally(() => setCheckingSession(false))
  }, [])

  async function handleLogin(e: FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUser.trim(), password: loginPass })
      })
      const data = await res.json()
      if (!res.ok || !data?.ok) {
        setFeedback({ kind: 'err', text: data?.error || 'Login non riuscito.' })
        return
      }
      window.localStorage.setItem(TOKEN_STORAGE_KEY, data.token)
      setToken(data.token)
      setUser(data.user)
      setPwUser(data.user.username)
      setLoginPass('')
      setFeedback({ kind: 'ok', text: `Accesso effettuato come ${data.user.username}.` })
    } catch {
      setFeedback({ kind: 'err', text: 'Errore di rete. Riprova tra poco.' })
    } finally {
      setLoading(false)
    }
  }

  async function handleRegister(e: FormEvent) {
    e.preventDefault()
    setFeedback(null)
    if (regPass !== regPass2) {
      setFeedback({ kind: 'err', text: 'Le due password non coincidono.' })
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: regUser.trim(),
          email: regEmail.trim() || undefined,
          password: regPass
        })
      })
      const data = await res.json()
      if (!res.ok || !data?.ok) {
        setFeedback({ kind: 'err', text: data?.error || 'Registrazione non riuscita.' })
        return
      }
      window.localStorage.setItem(TOKEN_STORAGE_KEY, data.token)
      setToken(data.token)
      setUser(data.user)
      setPwUser(data.user.username)
      setRegPass('')
      setRegPass2('')
      setFeedback({
        kind: 'ok',
        text: `Account ${data.user.username} creato. Ora puoi accedere anche dal launcher.`
      })
    } catch {
      setFeedback({ kind: 'err', text: 'Errore di rete. Riprova tra poco.' })
    } finally {
      setLoading(false)
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault()
    setFeedback(null)
    if (pwNew !== pwNew2) {
      setFeedback({ kind: 'err', text: 'La nuova password e la conferma non coincidono.' })
      return
    }
    setLoading(true)
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers.Authorization = `Bearer ${token}`
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: (user?.username || pwUser).trim(),
          currentPassword: pwCurrent,
          newPassword: pwNew
        })
      })
      const data = await res.json()
      if (!res.ok || !data?.ok) {
        setFeedback({ kind: 'err', text: data?.error || 'Cambio password non riuscito.' })
        return
      }
      if (data.token) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, data.token)
        setToken(data.token)
      }
      if (data.user) setUser(data.user)
      setPwCurrent('')
      setPwNew('')
      setPwNew2('')
      setFeedback({
        kind: 'ok',
        text: 'Password aggiornata. Le vecchie sessioni sono state revocate.'
      })
    } catch {
      setFeedback({ kind: 'err', text: 'Errore di rete. Riprova tra poco.' })
    } finally {
      setLoading(false)
    }
  }

  function handleLogout() {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY)
    setToken(null)
    setUser(null)
    setTab('login')
    setFeedback({ kind: 'ok', text: 'Disconnesso.' })
  }

  return (
    <div className="mx-auto max-w-lg">
      {user ? (
        <div className="mb-6 rounded-lg border border-[#1E1E24] bg-[#111114] p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <img
                src={`https://minotar.net/helm/${encodeURIComponent(user.username)}/64.png`}
                alt={user.username}
                className="h-12 w-12 rounded-md border border-[#27272F] bg-[#18181F]"
              />
              <div>
                <p className="text-base font-semibold text-white">{user.username}</p>
                <p className="text-xs text-[#A1A1AA]">
                  {user.email || 'Obsidian ID protetto da password'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-[#71717A]">
                  Registrato il{' '}
                  {new Date(user.createdAt).toLocaleDateString('it-IT', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#27272F] bg-[#16161B] px-3 text-xs font-medium text-[#D4D4D8] transition-colors hover:border-[#3F3F4A] hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Esci</span>
            </button>
          </div>
        </div>
      ) : null}

      <div className="rounded-lg border border-[#1E1E24] bg-[#111114] p-6">
        {!user ? (
          <div className="mb-6 grid grid-cols-3 gap-1 rounded-md border border-[#1E1E24] bg-[#0C0C0F] p-1">
            {(
              [
                { id: 'login', label: 'Accedi', Icon: LogIn },
                { id: 'register', label: 'Crea Account', Icon: UserPlus },
                { id: 'password', label: 'Cambia Password', Icon: KeyRound }
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id)
                  setFeedback(null)
                }}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded text-xs font-medium transition-colors ${
                  tab === id
                    ? 'bg-[#1D1D24] text-white'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="mb-5 flex items-center gap-2 border-b border-[#1E1E24] pb-3">
            <KeyRound className="h-4 w-4 text-[#C4B5FD]" />
            <h2 className="text-sm font-semibold text-white">Cambia password account</h2>
          </div>
        )}

        {feedback ? (
          <div
            className={`mb-5 flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs ${
              feedback.kind === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                : 'border-red-500/30 bg-red-500/10 text-red-300'
            }`}
          >
            {feedback.kind === 'ok' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        {checkingSession ? (
          <p className="py-6 text-center text-xs text-[#71717A]">Verifica sessione...</p>
        ) : !user && tab === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">Username</label>
              <input
                type="text"
                required
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Es. MarcoPvP"
                className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">Password</label>
              <input
                type="password"
                required
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="La tua password"
                className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-10 w-full rounded-md bg-[#7C3AED] text-sm font-medium text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {loading ? 'Accesso in corso...' : 'Accedi'}
            </button>
          </form>
        ) : !user && tab === 'register' ? (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                Username Minecraft
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={16}
                pattern="[a-zA-Z0-9_]{3,16}"
                value={regUser}
                onChange={(e) => setRegUser(e.target.value)}
                placeholder="3-16 caratteri (lettere, numeri, _)"
                className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                Email <span className="text-[#71717A]">(opzionale)</span>
              </label>
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nome@esempio.com"
                className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  placeholder="Minimo 6 caratteri"
                  className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Conferma
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={regPass2}
                  onChange={(e) => setRegPass2(e.target.value)}
                  placeholder="Ripeti password"
                  className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-10 w-full rounded-md bg-[#7C3AED] text-sm font-medium text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {loading ? 'Creazione in corso...' : 'Crea Obsidian ID'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            {!user ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">Username</label>
                <input
                  type="text"
                  required
                  value={pwUser}
                  onChange={(e) => setPwUser(e.target.value)}
                  placeholder="Il tuo username"
                  className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
            ) : null}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                Password attuale
              </label>
              <input
                type="password"
                required
                value={pwCurrent}
                onChange={(e) => setPwCurrent(e.target.value)}
                placeholder="Password attuale"
                className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Nuova password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwNew}
                  onChange={(e) => setPwNew(e.target.value)}
                  placeholder="Minimo 6 caratteri"
                  className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#D4D4D8]">
                  Conferma nuova
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwNew2}
                  onChange={(e) => setPwNew2(e.target.value)}
                  placeholder="Ripeti password"
                  className="h-10 w-full rounded-md border border-[#27272F] bg-[#0B0B0E] px-3 text-sm text-white placeholder-[#52525B] focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="h-10 w-full rounded-md bg-[#7C3AED] text-sm font-medium text-white transition-colors hover:bg-[#6D28D9] disabled:opacity-60"
            >
              {loading ? 'Aggiornamento...' : 'Aggiorna Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
