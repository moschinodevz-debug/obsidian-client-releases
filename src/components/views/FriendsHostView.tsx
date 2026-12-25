import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Users,
  UserPlus,
  Send,
  Search,
  Crown,
  Heart,
  Mic,
  MicOff,
  Radio,
  Globe,
  Check,
  X,
  Trash2,
  LogOut,
  Navigation,
  Copy,
  MessageSquare,
  Share2,
  Play,
  Square,
  Volume2,
  Headphones
} from 'lucide-react'
import type { PartySnapshot, SocialSnapshot, VoiceSettings } from '@/types/client'
import { useClientStore } from '@/store/useClientStore'

const EMPTY_PARTY: PartySnapshot = {
  inParty: false,
  partyId: null,
  leader: null,
  maxSize: 4,
  members: [],
  pendingInvites: [],
  sentInvites: [],
  voiceSettings: {
    enabled: true,
    muted: false,
    pushToTalk: false,
    volume: 1.25,
    maxRange: 48,
    partyGlobalVoice: true,
    inputDevice: 'default',
    vadThreshold: 0.045,
    echoCancellation: true,
    loopback: false
  }
}

export const FriendsHostView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [snapshot, setSnapshot] = useState<SocialSnapshot | null>(null)
  const [party, setParty] = useState<PartySnapshot>(EMPTY_PARTY)
  const [search, setSearch] = useState('')
  const [addInput, setAddInput] = useState('')
  const [partyInviteInput, setPartyInviteInput] = useState('')
  const [selectedFriend, setSelectedFriend] = useState<string>('')
  const [dmInput, setDmInput] = useState('')

  // World Host controls
  const [worldName, setWorldName] = useState('Mondo Survival Obsidian')
  const [lanPort, setLanPort] = useState('25565')
  const [joinCode, setJoinCode] = useState('')

  const refreshAll = useCallback(async () => {
    const api = window.clientAPI
    if (!api) return
    try {
      const [soc, pty] = await Promise.all([
        api.socialGetSnapshot(),
        api.socialGetPartySnapshot()
      ])
      setSnapshot(soc)
      setParty(pty)
      if (!selectedFriend && soc.friends.length > 0) {
        const firstOnline = soc.friends.find((f) => f.online)
        setSelectedFriend((firstOnline ?? soc.friends[0]).username)
      }
    } catch {
      // ignore poll hiccup
    }
  }, [selectedFriend])

  useEffect(() => {
    void refreshAll()
    const id = setInterval(() => void refreshAll(), 2000)
    return () => clearInterval(id)
  }, [refreshAll])

  const filteredFriends = useMemo(() => {
    const q = search.trim().toLowerCase()
    const all = snapshot?.friends ?? []
    const matched = q
      ? all.filter((f) => f.username.toLowerCase().includes(q) || (f.activity ?? '').toLowerCase().includes(q))
      : all
    return [...matched].sort((a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username))
  }, [snapshot, search])

  const onlineFriends = filteredFriends.filter((f) => f.online)
  const offlineFriends = filteredFriends.filter((f) => !f.online)
  const selfName = snapshot?.selfUsername || ''
  const isLeader = Boolean(
    party.inParty && selfName && party.leader && party.leader.toLowerCase() === selfName.toLowerCase()
  )

  const currentMessages = useMemo(() => {
    if (!selectedFriend || !snapshot?.messagesByFriend) return []
    return snapshot.messagesByFriend[selectedFriend.toLowerCase()] ?? []
  }, [snapshot, selectedFriend])

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = addInput.trim()
    if (!name || !window.clientAPI) return
    const res = await window.clientAPI.socialSendFriendRequest(name)
    if (res.ok) {
      setAddInput('')
      pushToast({ type: 'success', title: `Richiesta inviata a ${name}` })
      void refreshAll()
    } else {
      pushToast({ type: 'error', title: 'Errore richiesta', description: res.error })
    }
  }

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault()
    const txt = dmInput.trim()
    if (!txt || !selectedFriend || !window.clientAPI) return
    setDmInput('')
    const res = await window.clientAPI.socialSendDM(selectedFriend, txt)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Messaggio non inviato', description: res.error })
    }
    void refreshAll()
  }

  const handleCreateParty = async () => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.socialCreateParty()
    if (res.ok && res.snapshot) {
      setParty(res.snapshot)
      pushToast({ type: 'success', title: 'Party creato', description: 'Invita i tuoi amici online.' })
    }
  }

  const handleInviteParty = async (username: string) => {
    const clean = username.trim()
    if (!clean || !window.clientAPI) return
    const res = await window.clientAPI.socialInviteParty(clean)
    if (res.ok) {
      setPartyInviteInput('')
      pushToast({ type: 'success', title: `Invito Party inviato a ${clean}`, description: 'Consegna persistente attiva anche se il tuo amico sta entrando.' })
      void refreshAll()
    } else {
      pushToast({ type: 'error', title: 'Invito fallito', description: res.error })
    }
  }

  const handleSubmitPartyInvite = (e: React.FormEvent) => {
    e.preventDefault()
    void handleInviteParty(partyInviteInput)
  }

  const handlePatchVoice = async (patch: Partial<VoiceSettings>) => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.socialSetVoiceSettings(patch)
    if (res.ok && res.voiceSettings) {
      setParty((p) => ({ ...p, voiceSettings: res.voiceSettings! }))
    }
  }

  const handleWarpParty = async () => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.socialWarpParty()
    if (res.ok) {
      pushToast({ type: 'success', title: 'Party Warp inviato a tutti i membri' })
    } else {
      pushToast({ type: 'warning', title: 'Warp non disponibile', description: res.error })
    }
  }

  const handleToggleVoiceMute = () => void handlePatchVoice({ muted: !party.voiceSettings.muted })
  const handleToggleVoicePtt = () => void handlePatchVoice({ pushToTalk: !party.voiceSettings.pushToTalk })

  const handleStartHost = async () => {
    if (!window.clientAPI) return
    const port = parseInt(lanPort, 10) || 25565
    const res = await window.clientAPI.worldHostStart({
      lanPort: port,
      worldName: worldName.trim() || 'Mondo Obsidian',
      visibility: 'friends',
      mcVersion: profile.version
    })
    if (res.ok && res.host) {
      pushToast({
        type: 'success',
        title: `Mondo online: ${res.host.roomCode}`,
        description: 'Codice stanza inviato agli amici.'
      })
      void refreshAll()
    } else {
      pushToast({ type: 'error', title: 'Host fallito', description: res.error })
    }
  }

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code).catch(() => {})
    pushToast({ type: 'info', title: 'Codice stanza copiato', description: code })
  }

  const handleJoinCode = async () => {
    if (!joinCode.trim() || !window.clientAPI) return
    const res = await window.clientAPI.worldHostPrepareJoin({ roomCode: joinCode.trim() })
    if (res.ok && res.connectAddress) {
      navigator.clipboard.writeText(res.connectAddress).catch(() => {})
      pushToast({
        type: 'success',
        title: 'Relay pronto',
        description: `Connettiti in Multiplayer a ${res.connectAddress} (copiato).`
      })
    } else {
      pushToast({ type: 'error', title: 'Impossibile unirsi', description: res.error })
    }
  }

  const pendingCount =
    (snapshot?.incomingRequests.length ?? 0) +
    (snapshot?.recentInvites.length ?? 0) +
    party.pendingInvites.length

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 border border-violet-400/30 text-violet-300">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Social Hub &amp; Party Mode</h1>
            <p className="text-xs text-purple-100/60">
              Amici, DM in tempo reale, Party con Warp, Proximity Voice 3D e Self-Host World
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${
              snapshot?.mqttConnected
                ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300'
                : 'border-amber-400/30 bg-amber-500/12 text-amber-300'
            }`}
          >
            <Radio className="h-3 w-3" />
            {snapshot?.mqttConnected ? `Online (${snapshot.onlineTotal})` : 'Connessione...'}
          </span>
        </div>
      </div>

      {/* Top-level prominent Party Invite banner */}
      {party.pendingInvites.length > 0 && (
        <div className="rounded-2xl border border-purple-400/45 bg-purple-600/15 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Crown className="h-4 w-4 text-amber-400 shrink-0" />
            <span className="text-xs font-semibold text-white">
              Invito Party ricevuto da <strong className="text-purple-200">{party.pendingInvites[0].from}</strong>
              {party.pendingInvites.length > 1 ? ` (+${party.pendingInvites.length - 1} altri)` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                window.clientAPI
                  ?.socialAcceptPartyInvite(party.pendingInvites[0].partyId, party.pendingInvites[0].from)
                  .then(() => {
                    pushToast({ type: 'success', title: `Entrato nel party di ${party.pendingInvites[0].from}` })
                    void refreshAll()
                  })
              }
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-[11px] font-semibold text-white hover:bg-emerald-500"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Accetta</span>
            </button>
            <button
              onClick={() =>
                window.clientAPI
                  ?.socialDeclinePartyInvite(party.pendingInvites[0].partyId)
                  .then(refreshAll)
              }
              className="inline-flex h-7 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/20"
            >
              <X className="h-3.5 w-3.5" />
              <span>Rifiuta</span>
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LEFT COLUMN: Party Mode + Proximity Voice + Friends List + Pending */}
        <div className="lg:col-span-5 space-y-4">
          {/* Party Mode Card */}
          <div className="rounded-2xl liquid-glass p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="h-4 w-4 text-amber-400" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Party {party.inParty ? `(${party.members.length}/${party.maxSize})` : ''}
                </span>
              </div>

              {!party.inParty && (
                <button
                  onClick={handleCreateParty}
                  className="h-7 rounded-lg btn-liquid-primary px-3 text-[11px] font-semibold shrink-0"
                >
                  Crea Party
                </button>
              )}
            </div>

            {!party.inParty ? (
              <p className="text-[11px] text-zinc-400 rounded-xl border border-white/8 bg-black/25 px-3.5 py-2.5">
                Nessun party attivo. Crea un party o invita direttamente un amico per nickname qui sotto.
              </p>
            ) : (
              <div className="space-y-2">
                {party.members.map((m) => {
                  const mLeader = m.role === 'leader'
                  return (
                    <div
                      key={m.username}
                      className="flex items-center justify-between rounded-xl border border-white/8 bg-black/30 px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={`https://minotar.net/helm/${encodeURIComponent(m.username)}/24.png`}
                          alt=""
                          className="h-6 w-6 rounded border border-white/10 bg-black/40"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {mLeader && <Crown className="h-3 w-3 text-amber-400 shrink-0" />}
                            <span className="text-xs font-semibold text-white truncate">
                              {m.username}
                            </span>
                          </div>
                          <p className="text-[10px] text-zinc-400 truncate">
                            {m.server || 'In gioco / Launcher'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-rose-300">
                          <Heart className="h-3 w-3 fill-rose-400 text-rose-400" />
                          {m.hp}
                        </span>
                        {isLeader && m.username.toLowerCase() !== selfName.toLowerCase() && (
                          <button
                            onClick={() => window.clientAPI?.socialKickPartyMember(m.username).then(refreshAll)}
                            title="Rimuovi dal party"
                            className="flex h-6 w-6 items-center justify-center rounded bg-white/5 text-zinc-400 hover:bg-red-500/20 hover:text-red-300"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    onClick={handleWarpParty}
                    className="flex-1 inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-purple-600/30 border border-purple-400/40 text-xs font-semibold text-white hover:bg-purple-600/45"
                  >
                    <Navigation className="h-3 w-3" />
                    <span>Warp Party</span>
                  </button>
                  <button
                    onClick={() => window.clientAPI?.socialLeaveParty().then(refreshAll)}
                    className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-red-500/15 border border-red-400/30 px-3 text-xs font-semibold text-red-200 hover:bg-red-500/25"
                  >
                    <LogOut className="h-3 w-3" />
                    <span>Esci</span>
                  </button>
                </div>
              </div>
            )}

            {/* Direct nickname invite inside Party card */}
            <form onSubmit={handleSubmitPartyInvite} className="flex gap-2 pt-1">
              <input
                type="text"
                value={partyInviteInput}
                onChange={(e) => setPartyInviteInput(e.target.value)}
                placeholder="Invita nel party per nickname..."
                className="flex-1 h-8 rounded-lg glass-well px-2.5 text-xs text-white placeholder-zinc-500"
              />
              <button
                type="submit"
                className="inline-flex h-8 items-center gap-1 rounded-lg btn-liquid-primary px-3 text-[11px] font-semibold shrink-0"
              >
                <Crown className="h-3 w-3" />
                <span>Invita</span>
              </button>
            </form>

            {party.sentInvites && party.sentInvites.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {party.sentInvites.map((si) => (
                  <span
                    key={si.username}
                    className="inline-flex items-center gap-1 rounded-full border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 text-[10px] font-medium text-purple-200"
                  >
                    In attesa: {si.username}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Proximity Voice Chat Diagnostics & Controls Card */}
          <div className="rounded-2xl liquid-glass p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Headphones className="h-4 w-4 text-violet-300 shrink-0" />
                <span className="text-xs font-bold uppercase tracking-wider text-white truncate">
                  Proximity Voice
                </span>
              </div>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold shrink-0 ${
                  party.voiceStats?.connected
                    ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300'
                    : 'border-amber-400/30 bg-amber-500/12 text-amber-300'
                }`}
              >
                {party.voiceStats?.connected ? 'Rete OK' : 'Offline'}
                {party.voiceStats && (party.voiceStats.txFrames > 0 || party.voiceStats.rxFrames > 0)
                  ? ` • TX ${party.voiceStats.txFrames} / RX ${party.voiceStats.rxFrames}`
                  : ''}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={handleToggleVoiceMute}
                title="Attiva/Disattiva microfono (tasto V in gioco)"
                className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  party.voiceSettings.muted
                    ? 'border-red-400/40 bg-red-500/15 text-red-300'
                    : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                }`}
              >
                {party.voiceSettings.muted ? <MicOff className="h-3 w-3" /> : <Mic className="h-3 w-3" />}
                <span>{party.voiceSettings.muted ? 'Mutato' : 'Mic ON'}</span>
              </button>
              <button
                onClick={handleToggleVoicePtt}
                className={`h-7 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  party.voiceSettings.pushToTalk
                    ? 'border-purple-400/50 bg-purple-600/25 text-purple-200'
                    : 'border-white/10 bg-white/5 text-zinc-300'
                }`}
              >
                {party.voiceSettings.pushToTalk ? 'PTT [V]' : 'Auto VAD'}
              </button>
              <button
                onClick={() => void handlePatchVoice({ loopback: !party.voiceSettings.loopback })}
                className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  party.voiceSettings.loopback
                    ? 'border-violet-400/45 bg-violet-500/20 text-violet-100'
                    : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Volume2 className="h-3 w-3" />
                <span>{party.voiceSettings.loopback ? 'Stop Eco' : 'Test Eco'}</span>
              </button>
              <button
                onClick={() => void handlePatchVoice({ partyGlobalVoice: party.voiceSettings.partyGlobalVoice === false })}
                className={`h-7 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  party.voiceSettings.partyGlobalVoice !== false
                    ? 'border-purple-400/40 bg-purple-500/15 text-purple-200'
                    : 'border-white/10 bg-white/5 text-zinc-400'
                }`}
              >
                Party Globale: {party.voiceSettings.partyGlobalVoice !== false ? 'ON' : 'OFF'}
              </button>
              <button
                onClick={() => void handlePatchVoice({ echoCancellation: party.voiceSettings.echoCancellation === false })}
                className={`h-7 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors ${
                  party.voiceSettings.echoCancellation !== false
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-white/10 bg-white/5 text-zinc-400'
                }`}
              >
                Eco AEC: {party.voiceSettings.echoCancellation !== false ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Mic live level meter */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                <span className="truncate">
                  Mic attivo: <strong className="text-zinc-200">{party.voiceStats?.micName || 'in attesa del gioco'}</strong>
                </span>
                <span className="font-mono shrink-0">
                  {party.voiceStats?.micStatus === 'no-mic' ? 'Nessun mic' : `${Math.round((party.voiceStats?.micLevel ?? 0) * 100)}%`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/45 overflow-hidden border border-white/10">
                <div
                  className={`h-full transition-all duration-100 ${
                    party.voiceSettings.loopback ? 'bg-violet-400' : 'bg-purple-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.round((party.voiceStats?.micLevel ?? 0) * 100))}%` }}
                />
              </div>
            </div>

            {/* Microphone Device selector */}
            <div className="space-y-1">
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                Dispositivo Microfono
              </label>
              <select
                value={party.voiceSettings.inputDevice || 'default'}
                onChange={(e) => void handlePatchVoice({ inputDevice: e.target.value })}
                className="w-full h-8 rounded-lg glass-well px-2.5 text-xs text-white"
              >
                <option value="default">Predefinito Windows (Auto)</option>
                {(party.voiceStats?.availableMics ?? []).map((mic) => (
                  <option key={mic} value={mic}>
                    {mic}
                  </option>
                ))}
              </select>
            </div>

            {/* Volume Amici & Distanza sliders */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-zinc-400">
                  <span>Volume Amici</span>
                  <span className="font-mono text-zinc-200">{Math.round((party.voiceSettings.volume ?? 1.25) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={party.voiceSettings.volume ?? 1.25}
                  onChange={(e) => void handlePatchVoice({ volume: parseFloat(e.target.value) })}
                  className="w-full accent-violet-500 h-1.5"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-zinc-400">
                  <span>Distanza</span>
                  <span className="font-mono text-zinc-200">{party.voiceSettings.maxRange ?? 48}m</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={64}
                  step={2}
                  value={party.voiceSettings.maxRange ?? 48}
                  onChange={(e) => void handlePatchVoice({ maxRange: parseInt(e.target.value, 10) })}
                  className="w-full accent-violet-500 h-1.5"
                />
              </div>
            </div>

            {/* VAD Threshold slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-zinc-400">
                <span>Soglia Attivazione Voce (VAD)</span>
                <span className="font-mono text-zinc-200">{(party.voiceSettings.vadThreshold ?? 0.045).toFixed(3)}</span>
              </div>
              <input
                type="range"
                min={0.012}
                max={0.20}
                step={0.002}
                value={party.voiceSettings.vadThreshold ?? 0.045}
                onChange={(e) => void handlePatchVoice({ vadThreshold: parseFloat(e.target.value) })}
                className="w-full accent-violet-500 h-1.5"
              />
            </div>

            {party.voiceStats?.channel && (
              <p className="text-[10px] font-mono text-zinc-500 truncate">
                Canale: {party.voiceStats.channel}
              </p>
            )}
          </div>

          {/* Pending Requests & Invites */}
          {pendingCount > 0 && (
            <div className="rounded-2xl liquid-glass p-3.5 space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-300">
                Richieste &amp; Inviti ({pendingCount})
              </span>
              {party.pendingInvites.map((pi) => (
                <div
                  key={pi.id}
                  className="flex items-center justify-between rounded-lg bg-purple-600/15 border border-purple-400/25 px-3 py-2 text-xs"
                >
                  <span className="text-white truncate">Party da <strong>{pi.from}</strong></span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => window.clientAPI?.socialAcceptPartyInvite(pi.partyId, pi.from).then(refreshAll)}
                      className="flex h-6 w-6 items-center justify-center rounded bg-emerald-600 text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => window.clientAPI?.socialDeclinePartyInvite(pi.partyId).then(refreshAll)}
                      className="flex h-6 w-6 items-center justify-center rounded bg-white/10 text-zinc-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {snapshot?.incomingRequests.map((req) => (
                <div
                  key={req.username}
                  className="flex items-center justify-between rounded-lg bg-black/30 border border-white/10 px-3 py-2 text-xs"
                >
                  <span className="text-white truncate">Amicizia: <strong>{req.username}</strong></span>
                  <div className="flex gap-1">
                    <button
                      onClick={() => window.clientAPI?.socialAcceptFriendRequest(req.username).then(refreshAll)}
                      className="flex h-6 w-6 items-center justify-center rounded bg-emerald-600 text-white"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => window.clientAPI?.socialDeclineFriendRequest(req.username).then(refreshAll)}
                      className="flex h-6 w-6 items-center justify-center rounded bg-white/10 text-zinc-300"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {snapshot?.recentInvites.slice(0, 3).map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-lg bg-emerald-500/10 border border-emerald-400/25 px-3 py-2 text-xs"
                >
                  <span className="text-emerald-200 truncate">
                    Mondo: <strong>{inv.from}</strong> ({inv.roomCode})
                  </span>
                  <button
                    onClick={() => handleCopyCode(inv.roomCode)}
                    className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                  >
                    Copia
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add & Search Friends */}
          <div className="rounded-2xl liquid-glass p-4 space-y-3">
            <form onSubmit={handleAddFriend} className="flex gap-2">
              <input
                type="text"
                value={addInput}
                onChange={(e) => setAddInput(e.target.value)}
                placeholder="Aggiungi amico per nickname..."
                className="flex-1 h-9 rounded-xl glass-well px-3 text-xs text-white placeholder-zinc-500"
              />
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl btn-liquid-primary px-3.5 text-xs font-semibold"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Aggiungi</span>
              </button>
            </form>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cerca tra gli amici..."
                className="w-full h-8 rounded-lg glass-well pl-8 pr-3 text-xs text-white placeholder-zinc-500"
              />
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {[...onlineFriends, ...offlineFriends].map((f) => {
                const isSel = selectedFriend.toLowerCase() === f.username.toLowerCase()
                const msgCount = snapshot?.messagesByFriend?.[f.username.toLowerCase()]?.length ?? 0
                return (
                  <div
                    key={f.username}
                    onClick={() => setSelectedFriend(f.username)}
                    className={`cursor-pointer flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors ${
                      isSel
                        ? 'border-purple-400/50 bg-purple-600/15'
                        : 'border-white/8 bg-black/25 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={`https://minotar.net/helm/${encodeURIComponent(f.username)}/32.png`}
                          alt=""
                          className="h-8 w-8 rounded-lg border border-white/10 bg-black/40"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#08060F] ${
                            f.online ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-white truncate">
                            {f.username}
                          </span>
                          {msgCount > 0 && (
                            <span className="rounded bg-white/10 px-1 font-mono text-[9px] text-purple-200">
                              {msgCount}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-400 truncate">
                          {f.online ? f.currentServer || f.activity || 'Online' : 'Offline'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleInviteParty(f.username)}
                        title="Invita nel Party"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-purple-300 hover:bg-purple-500/25"
                      >
                        <Crown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => window.clientAPI?.socialSendWorldInvite(f.username)}
                        title="Invita nel tuo mondo"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-emerald-300 hover:bg-emerald-500/25"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => window.clientAPI?.socialRemoveFriend(f.username).then(refreshAll)}
                        title="Rimuovi amico"
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/5 text-zinc-400 hover:bg-red-500/20 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}

              {filteredFriends.length === 0 && (
                <p className="py-5 text-center text-xs text-zinc-500">
                  Nessun amico trovato. Aggiungi un nickname sopra!
                </p>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: DM Chat + Self-Host World */}
        <div className="lg:col-span-7 space-y-4 flex flex-col">
          {/* DM Chat Panel */}
          <div className="rounded-2xl liquid-glass flex flex-col h-[410px] overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              {selectedFriend ? (
                <div className="flex items-center gap-2.5">
                  <img
                    src={`https://minotar.net/helm/${encodeURIComponent(selectedFriend)}/32.png`}
                    alt=""
                    className="h-8 w-8 rounded-lg border border-white/10 bg-black/40"
                  />
                  <div>
                    <p className="text-sm font-semibold text-white">{selectedFriend}</p>
                    <p className="text-[10px] text-zinc-400">
                      Messaggi diretti sincronizzati anche nella Dynamic Island
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <MessageSquare className="h-4 w-4" />
                  <span>Seleziona un amico per chattare</span>
                </div>
              )}

              {selectedFriend && (
                <button
                  onClick={() => handleInviteParty(selectedFriend)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-600/20 px-3 text-xs font-semibold text-purple-100 hover:bg-purple-600/35"
                >
                  <Crown className="h-3.5 w-3.5 text-amber-400" />
                  <span>Invita Party</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {currentMessages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                  {selectedFriend
                    ? `Inizia una conversazione con ${selectedFriend}`
                    : 'Aggiungi o seleziona un amico per inviare un DM.'}
                </div>
              ) : (
                currentMessages.map((m) => {
                  const mine = selfName && m.from.toLowerCase() === selfName.toLowerCase()
                  const imgMatch = /^\[OBS_IMG:([^\]]*)\](data:image\/[a-zA-Z0-9+.-]+;base64,.+)$/.exec(m.text)
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      {imgMatch ? (
                        <div
                          className={`max-w-[78%] rounded-2xl p-2 border space-y-1.5 ${
                            mine
                              ? 'bg-violet-600/35 border-violet-400/40 rounded-br-sm'
                              : 'bg-white/[0.06] border-white/[0.10] rounded-bl-sm'
                          }`}
                        >
                          <img
                            src={imgMatch[2]}
                            alt={imgMatch[1] || 'Screenshot F2'}
                            className="rounded-xl max-h-52 w-auto object-cover border border-white/10"
                          />
                          <div className="flex items-center justify-between gap-2 px-1">
                            <span className="text-[10px] font-mono text-zinc-200 truncate">
                              {imgMatch[1] || 'Screenshot F2'}
                            </span>
                            <button
                              onClick={() => {
                                const a = document.createElement('a')
                                a.href = imgMatch[2]
                                a.download = `${imgMatch[1] || 'obsidian-screenshot'}.jpg`
                                a.click()
                              }}
                              className="text-[10px] font-semibold text-violet-200 hover:text-white shrink-0"
                            >
                              Salva
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            mine
                              ? 'bg-violet-600/80 border border-violet-400/35 text-white rounded-br-sm'
                              : 'bg-white/[0.06] border border-white/[0.08] text-zinc-100 rounded-bl-sm'
                          }`}
                        >
                          {m.text}
                        </div>
                      )}
                      <span className="mt-0.5 px-1 font-mono text-[9px] text-zinc-500">
                        {new Date(m.timestamp).toLocaleTimeString('it-IT', {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                  )
                })
              )}
            </div>

            <form
              onSubmit={handleSendDm}
              className="flex items-center gap-2 border-t border-white/10 p-3 bg-black/25"
            >
              <input
                type="text"
                disabled={!selectedFriend}
                value={dmInput}
                onChange={(e) => setDmInput(e.target.value)}
                placeholder={selectedFriend ? `Scrivi a ${selectedFriend}...` : 'Seleziona un amico'}
                className="flex-1 h-9 rounded-xl glass-well px-3.5 text-xs text-white placeholder-zinc-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!selectedFriend || !dmInput.trim()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl btn-liquid-primary px-4 text-xs font-semibold disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Invia</span>
              </button>
            </form>
          </div>

          {/* Host World Compact Bar */}
          <div className="rounded-2xl liquid-glass p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">Self-Host World</span>
              </div>
              {snapshot?.activeHost && (
                <button
                  onClick={() => handleCopyCode(snapshot.activeHost!.roomCode)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300"
                >
                  <span>{snapshot.activeHost.roomCode}</span>
                  <Copy className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={worldName}
                onChange={(e) => setWorldName(e.target.value)}
                placeholder="Nome mondo"
                className="sm:col-span-5 h-9 rounded-xl glass-well px-3 text-xs text-white"
              />
              <input
                type="text"
                value={lanPort}
                onChange={(e) => setLanPort(e.target.value)}
                placeholder="Porta LAN"
                className="sm:col-span-3 h-9 rounded-xl glass-well px-3 font-mono text-xs text-white"
              />
              {snapshot?.activeHost ? (
                <button
                  onClick={() => window.clientAPI?.worldHostStop().then(refreshAll)}
                  className="sm:col-span-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-red-600/80 text-xs font-semibold text-white hover:bg-red-500"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Ferma Host</span>
                </button>
              ) : (
                <button
                  onClick={handleStartHost}
                  className="sm:col-span-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Hosta Mondo</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1 border-t border-white/8">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Incolla codice stanza amico (es. OBS-XXXX)..."
                className="flex-1 h-8 rounded-lg glass-well px-3 font-mono text-xs text-white placeholder-zinc-500"
              />
              <button
                onClick={handleJoinCode}
                className="h-8 rounded-lg btn-liquid-primary px-3.5 text-xs font-semibold"
              >
                Unisciti
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
