import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
  Headphones,
  Plus,
  Download,
  Server
} from 'lucide-react'
import type { HostedWorldInfo, PartySnapshot, SocialSnapshot, VoiceSettings } from '@/types/client'
import { useClientStore } from '@/store/useClientStore'

type RailTab = 'friends' | 'requests'
type WorkspaceTab = 'messages' | 'party' | 'worlds'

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
  const [railTab, setRailTab] = useState<RailTab>('friends')
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('messages')
  const [showAddForm, setShowAddForm] = useState(false)
  const [search, setSearch] = useState('')
  const [addInput, setAddInput] = useState('')
  const [partyInviteInput, setPartyInviteInput] = useState('')
  const [selectedFriend, setSelectedFriend] = useState<string>('')
  const [dmInput, setDmInput] = useState('')

  // Hosted Worlds controls
  const [worldName, setWorldName] = useState('Mondo Survival Obsidian')
  const [lanPort, setLanPort] = useState('25565')
  const [joinCode, setJoinCode] = useState('')

  const chatEndRef = useRef<HTMLDivElement | null>(null)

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
      setSelectedFriend((prev) => {
        if (prev) return prev
        if (soc.friends.length > 0) {
          const firstOnline = soc.friends.find((f) => f.online)
          return (firstOnline ?? soc.friends[0]).username
        }
        return ''
      })
    } catch {
      // ignore transient polling error
    }
  }, [])

  useEffect(() => {
    void refreshAll()
    const id = setInterval(() => void refreshAll(), 2000)
    return () => clearInterval(id)
  }, [refreshAll])

  const filteredFriends = useMemo(() => {
    const q = search.trim().toLowerCase()
    const all = snapshot?.friends ?? []
    const matched = q
      ? all.filter(
          (f) =>
            f.username.toLowerCase().includes(q) ||
            (f.activity ?? '').toLowerCase().includes(q) ||
            (f.currentServer ?? '').toLowerCase().includes(q)
        )
      : all
    return [...matched].sort(
      (a, b) => Number(b.online) - Number(a.online) || a.username.localeCompare(b.username)
    )
  }, [snapshot, search])

  const onlineFriends = useMemo(() => filteredFriends.filter((f) => f.online), [filteredFriends])
  const offlineFriends = useMemo(() => filteredFriends.filter((f) => !f.online), [filteredFriends])

  const activeFriendObj = useMemo(() => {
    if (!selectedFriend) return null
    return (
      snapshot?.friends.find((f) => f.username.toLowerCase() === selectedFriend.toLowerCase()) ??
      null
    )
  }, [snapshot, selectedFriend])

  const hostedWorldsList = useMemo<HostedWorldInfo[]>(() => {
    const map = new Map<string, HostedWorldInfo>()
    for (const w of snapshot?.hostedWorlds ?? []) {
      if (w.roomCode) map.set(w.roomCode, w)
    }
    for (const f of snapshot?.friends ?? []) {
      if (f.hostingWorld?.roomCode && !map.has(f.hostingWorld.roomCode)) {
        map.set(f.hostingWorld.roomCode, f.hostingWorld)
      }
    }
    return Array.from(map.values())
  }, [snapshot])

  const selfName = snapshot?.selfUsername || ''
  const isLeader = Boolean(
    party.inParty &&
      selfName &&
      party.leader &&
      party.leader.toLowerCase() === selfName.toLowerCase()
  )

  const currentMessages = useMemo(() => {
    if (!selectedFriend || !snapshot?.messagesByFriend) return []
    return snapshot.messagesByFriend[selectedFriend.toLowerCase()] ?? []
  }, [snapshot, selectedFriend])

  useEffect(() => {
    if (workspaceTab === 'messages') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [currentMessages.length, selectedFriend, workspaceTab])

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = addInput.trim()
    if (!name || !window.clientAPI) return
    const res = await window.clientAPI.socialSendFriendRequest(name)
    if (res.ok) {
      setAddInput('')
      setShowAddForm(false)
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
      pushToast({
        type: 'success',
        title: `Invito Party inviato a ${clean}`,
        description: 'Consegna attiva anche se il tuo amico sta entrando.'
      })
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

  const handleJoinRoom = async (code: string) => {
    const clean = code.trim()
    if (!clean || !window.clientAPI) return
    const res = await window.clientAPI.worldHostPrepareJoin({ roomCode: clean })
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

  const totalOnlineCount = snapshot?.friends.filter((f) => f.online).length ?? 0

  return (
    <div className="h-full min-h-[600px] p-5 max-w-[1380px] mx-auto flex flex-col gap-4 bg-[#0B0D12]">
      {/* TOP BAR — Lunar Satellite Breadcrumb & Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#101218] px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#161922] border border-white/[0.08] text-violet-400 shrink-0">
            <Users className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-sm font-bold text-[#F3F4F6] tracking-tight">
                Social &amp; Satellite
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/[0.08] px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    snapshot?.mqttConnected ? 'bg-[#22C55E]' : 'bg-[#F59E0B]'
                  }`}
                />
                {snapshot?.mqttConnected ? `${snapshot.onlineTotal} Online` : 'Connessione...'}
              </span>
              {party.inParty && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 border border-violet-400/25 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
                  <Crown className="h-2.5 w-2.5 text-amber-400" />
                  Party {party.members.length}/{party.maxSize}
                </span>
              )}
              {snapshot?.activeHost && (
                <button
                  onClick={() => handleCopyCode(snapshot.activeHost!.roomCode)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 px-2 py-0.5 font-mono text-[10px] font-bold text-[#4ADE80] hover:bg-[#22C55E]/25"
                >
                  <Globe className="h-2.5 w-2.5" />
                  {snapshot.activeHost.roomCode}
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#6B7280] truncate">
              Amici, chat diretta, Party Voice 3D e Hosted Worlds sincronizzati con il gioco
            </p>
          </div>
        </div>

        {/* Workspace segmented switcher */}
        <div className="inline-flex items-center rounded-lg bg-[#0B0D12] border border-white/[0.08] p-1 gap-0.5">
          {(
            [
              { id: 'messages', label: 'Messaggi', icon: MessageSquare },
              { id: 'party', label: 'Party & Voice', icon: Headphones },
              { id: 'worlds', label: 'Hosted Worlds', icon: Globe }
            ] as const
          ).map((tab) => {
            const Icon = tab.icon
            const active = workspaceTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setWorkspaceTab(tab.id)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'bg-[#1C202B] text-[#F3F4F6] border border-white/[0.10]'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6] border border-transparent'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Conditional Top Alert Banner for Incoming Party / World Invites */}
      {party.pendingInvites.length > 0 && (
        <div className="rounded-xl border border-violet-500/35 bg-[#161922] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src={`https://minotar.net/helm/${encodeURIComponent(party.pendingInvites[0].from)}/28.png`}
              alt=""
              className="h-7 w-7 rounded border border-white/10 bg-[#0B0D12]"
            />
            <div className="text-xs text-[#F3F4F6]">
              <strong>{party.pendingInvites[0].from}</strong> ti ha invitato nel suo{' '}
              <span className="text-violet-300 font-semibold">Party</span>
              {party.pendingInvites.length > 1 ? (
                <span className="text-[#9CA3AF]"> (+{party.pendingInvites.length - 1} altri)</span>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                window.clientAPI
                  ?.socialAcceptPartyInvite(
                    party.pendingInvites[0].partyId,
                    party.pendingInvites[0].from
                  )
                  .then(() => {
                    pushToast({
                      type: 'success',
                      title: `Entrato nel party di ${party.pendingInvites[0].from}`
                    })
                    setWorkspaceTab('party')
                    void refreshAll()
                  })
              }
              className="inline-flex h-7 items-center gap-1 rounded-md bg-[#22C55E] px-3 text-[11px] font-bold text-[#052E16] hover:bg-[#16A34A] hover:text-white transition-colors"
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
              className="inline-flex h-7 items-center gap-1 rounded-md bg-white/[0.06] border border-white/[0.08] px-2.5 text-[11px] font-semibold text-zinc-300 hover:bg-white/[0.12]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Rifiuta</span>
            </button>
          </div>
        </div>
      )}

      {/* MAIN SPLIT WORKSPACE */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT SATELLITE RAIL — Friends & Requests */}
        <aside className="lg:col-span-4 rounded-xl border border-white/[0.08] bg-[#101218] flex flex-col min-h-[480px] max-h-[calc(100vh-195px)] overflow-hidden">
          {/* Rail Header */}
          <div className="px-3.5 pt-3.5 pb-2.5 border-b border-white/[0.07] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9CA3AF]">
                Friends <span className="text-[#22C55E]">({totalOnlineCount} online)</span>
              </span>
              <button
                onClick={() => setShowAddForm((v) => !v)}
                title="Aggiungi amico"
                className={`inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors ${
                  showAddForm
                    ? 'bg-[#38BDF8]/20 border-[#38BDF8]/40 text-[#38BDF8]'
                    : 'bg-[#161922] border-white/[0.08] text-zinc-300 hover:text-white hover:bg-[#1C202B]'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Segmented Toggle: Amici | Richieste */}
            <div className="grid grid-cols-2 rounded-lg bg-[#0B0D12] border border-white/[0.08] p-0.5">
              <button
                onClick={() => setRailTab('friends')}
                className={`h-7 rounded-md text-[11px] font-semibold transition-colors ${
                  railTab === 'friends'
                    ? 'bg-[#1C202B] text-[#F3F4F6]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Amici ({snapshot?.friends.length ?? 0})
              </button>
              <button
                onClick={() => setRailTab('requests')}
                className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-md text-[11px] font-semibold transition-colors ${
                  railTab === 'requests'
                    ? 'bg-[#1C202B] text-[#F3F4F6]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <span>Richieste</span>
                {pendingCount > 0 && (
                  <span className="rounded-full bg-[#F59E0B] px-1.5 py-px font-mono text-[9px] font-bold text-[#0B0D12]">
                    {pendingCount}
                  </span>
                )}
              </button>
            </div>

            {/* Expandable Add Friend Form */}
            {showAddForm && (
              <form onSubmit={handleAddFriend} className="flex gap-1.5">
                <input
                  type="text"
                  autoFocus
                  value={addInput}
                  onChange={(e) => setAddInput(e.target.value)}
                  placeholder="Nickname amico..."
                  className="flex-1 h-8 rounded-md bg-[#0B0D12] border border-white/[0.10] px-2.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#38BDF8]/50"
                />
                <button
                  type="submit"
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-[#22C55E] px-2.5 text-[11px] font-bold text-[#052E16] hover:bg-[#16A34A] hover:text-white transition-colors shrink-0"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Invia</span>
                </button>
              </form>
            )}

            {/* Search Input */}
            {railTab === 'friends' && (
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#6B7280] absolute left-2.5 top-2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cerca amici o server..."
                  className="w-full h-8 rounded-md bg-[#0B0D12] border border-white/[0.08] pl-8 pr-2.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-white/[0.20]"
                />
              </div>
            )}
          </div>

          {/* Rail Body */}
          <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
            {railTab === 'friends' ? (
              <>
                {onlineFriends.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Online - {onlineFriends.length}
                    </p>
                    {onlineFriends.map((f) => {
                      const isSel = selectedFriend.toLowerCase() === f.username.toLowerCase()
                      const msgCount =
                        snapshot?.messagesByFriend?.[f.username.toLowerCase()]?.length ?? 0
                      const subtitle = f.hostingWorld
                        ? `Host • ${f.hostingWorld.worldName}`
                        : f.currentServer
                          ? `Playing • ${f.currentServer}`
                          : f.activity || 'In Launcher'
                      const subtitleColor = f.hostingWorld
                        ? 'text-[#4ADE80]'
                        : f.currentServer
                          ? 'text-[#38BDF8]'
                          : 'text-[#9CA3AF]'
                      return (
                        <div
                          key={f.username}
                          onClick={() => {
                            setSelectedFriend(f.username)
                            setWorkspaceTab('messages')
                          }}
                          className={`group cursor-pointer flex items-center justify-between gap-2 rounded-lg px-2 py-2 border transition-colors ${
                            isSel
                              ? 'bg-[#0E3A4C]/55 border-[#38BDF8]/40'
                              : 'bg-transparent border-transparent hover:bg-[#161922] hover:border-white/[0.07]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative shrink-0">
                              <img
                                src={`https://minotar.net/helm/${encodeURIComponent(f.username)}/32.png`}
                                alt=""
                                className="h-8 w-8 rounded border border-white/10 bg-[#0B0D12]"
                              />
                              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#22C55E] border-2 border-[#101218]" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[13px] font-semibold text-[#F3F4F6] truncate">
                                  {f.username}
                                </span>
                                {msgCount > 0 && (
                                  <span className="rounded bg-white/[0.08] px-1 font-mono text-[9px] text-zinc-300">
                                    {msgCount}
                                  </span>
                                )}
                              </div>
                              <p className={`text-[11px] truncate ${subtitleColor}`}>{subtitle}</p>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {f.hostingWorld?.roomCode && (
                              <button
                                onClick={() => void handleJoinRoom(f.hostingWorld!.roomCode)}
                                title={`Entra in ${f.hostingWorld.worldName}`}
                                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#22C55E] text-[#052E16] hover:bg-[#16A34A] hover:text-white transition-colors"
                              >
                                <Play className="h-3 w-3 fill-current" />
                              </button>
                            )}
                            <button
                              onClick={() => void handleInviteParty(f.username)}
                              title="Invita nel Party"
                              className="flex h-6 w-6 items-center justify-center rounded-md bg-white/[0.04] text-[#9CA3AF] hover:bg-violet-500/20 hover:text-violet-300 transition-colors"
                            >
                              <Crown className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() => window.clientAPI?.socialSendWorldInvite(f.username)}
                              title="Invita nel tuo mondo"
                              className="flex h-6 w-6 items-center justify-center rounded-md bg-white/[0.04] text-[#9CA3AF] hover:bg-[#22C55E]/20 hover:text-[#4ADE80] transition-colors"
                            >
                              <Share2 className="h-3 w-3" />
                            </button>
                            <button
                              onClick={() =>
                                window.clientAPI?.socialRemoveFriend(f.username).then(refreshAll)
                              }
                              title="Rimuovi amico"
                              className="hidden group-hover:flex h-6 w-6 items-center justify-center rounded-md bg-white/[0.04] text-[#9CA3AF] hover:bg-[#F43F5E]/20 hover:text-[#FB7185] transition-colors"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {offlineFriends.length > 0 && (
                  <div className="space-y-1">
                    <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Offline - {offlineFriends.length}
                    </p>
                    {offlineFriends.map((f) => {
                      const isSel = selectedFriend.toLowerCase() === f.username.toLowerCase()
                      return (
                        <div
                          key={f.username}
                          onClick={() => {
                            setSelectedFriend(f.username)
                            setWorkspaceTab('messages')
                          }}
                          className={`group cursor-pointer flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 border transition-colors ${
                            isSel
                              ? 'bg-[#0E3A4C]/45 border-[#38BDF8]/35'
                              : 'bg-transparent border-transparent hover:bg-[#161922]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 opacity-80">
                            <div className="relative shrink-0">
                              <img
                                src={`https://minotar.net/helm/${encodeURIComponent(f.username)}/32.png`}
                                alt=""
                                className="h-7 w-7 rounded border border-white/[0.08] bg-[#0B0D12] grayscale-[35%]"
                              />
                              <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#6B7280] border-2 border-[#101218]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-zinc-300 truncate">
                                {f.username}
                              </p>
                              <p className="text-[10px] text-[#6B7280] truncate">Offline</p>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              void window.clientAPI?.socialRemoveFriend(f.username).then(refreshAll)
                            }}
                            title="Rimuovi amico"
                            className="opacity-0 group-hover:opacity-100 flex h-6 w-6 items-center justify-center rounded-md bg-white/[0.04] text-[#9CA3AF] hover:bg-[#F43F5E]/20 hover:text-[#FB7185] transition-all"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {filteredFriends.length === 0 && (
                  <div className="py-10 px-4 text-center space-y-2">
                    <p className="text-xs font-semibold text-zinc-300">Nessun amico trovato</p>
                    <p className="text-[11px] text-[#6B7280]">
                      Premi il tasto + in alto per aggiungere un giocatore Obsidian.
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-2">
                {party.pendingInvites.map((pi) => (
                  <div
                    key={pi.id}
                    className="rounded-lg bg-[#161922] border border-violet-400/25 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={`https://minotar.net/helm/${encodeURIComponent(pi.from)}/28.png`}
                        alt=""
                        className="h-7 w-7 rounded border border-white/10"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F3F4F6] truncate">{pi.from}</p>
                        <p className="text-[10px] text-violet-300">Invito Party</p>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() =>
                          window.clientAPI
                            ?.socialAcceptPartyInvite(pi.partyId, pi.from)
                            .then(refreshAll)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded bg-[#22C55E] text-[#052E16]"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          window.clientAPI?.socialDeclinePartyInvite(pi.partyId).then(refreshAll)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded bg-white/[0.08] text-zinc-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {snapshot?.incomingRequests.map((req) => (
                  <div
                    key={req.username}
                    className="rounded-lg bg-[#161922] border border-white/[0.08] p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={`https://minotar.net/helm/${encodeURIComponent(req.username)}/28.png`}
                        alt=""
                        className="h-7 w-7 rounded border border-white/10"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#F3F4F6] truncate">
                          {req.username}
                        </p>
                        <p className="text-[10px] text-[#38BDF8]">Richiesta di amicizia</p>
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() =>
                          window.clientAPI?.socialAcceptFriendRequest(req.username).then(refreshAll)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded bg-[#22C55E] text-[#052E16]"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          window.clientAPI
                            ?.socialDeclineFriendRequest(req.username)
                            .then(refreshAll)
                        }
                        className="flex h-6 w-6 items-center justify-center rounded bg-white/[0.08] text-zinc-300"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {snapshot?.recentInvites.slice(0, 5).map((inv) => (
                  <div
                    key={inv.id}
                    className="rounded-lg bg-[#161922] border border-[#22C55E]/25 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F3F4F6] truncate">
                        Mondo di {inv.from}
                      </p>
                      <p className="text-[10px] font-mono text-[#4ADE80] truncate">
                        {inv.roomCode}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => void handleJoinRoom(inv.roomCode)}
                        className="h-6 rounded bg-[#22C55E] px-2 text-[10px] font-bold text-[#052E16]"
                      >
                        Entra
                      </button>
                      <button
                        onClick={() => handleCopyCode(inv.roomCode)}
                        className="flex h-6 w-6 items-center justify-center rounded bg-white/[0.08] text-zinc-300"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}

                {pendingCount === 0 && (
                  <p className="py-10 text-center text-xs text-[#6B7280]">
                    Nessuna richiesta o invito in sospeso.
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* RIGHT MAIN WORKSPACE */}
        <section className="lg:col-span-8 flex flex-col gap-4 min-h-[480px] max-h-[calc(100vh-195px)]">
          {/* TAB 1: DIRECT MESSAGES (LUNAR SATELLITE) */}
          {workspaceTab === 'messages' && (
            <>
              <div className="flex-1 min-h-0 rounded-xl border border-white/[0.08] bg-[#101218] flex flex-col overflow-hidden">
                {/* Friend Profile Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#161922]/70 px-4 py-3">
                  {selectedFriend ? (
                    <>
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={`https://minotar.net/helm/${encodeURIComponent(selectedFriend)}/40.png`}
                            alt=""
                            className="h-10 w-10 rounded-md border border-white/10 bg-[#0B0D12]"
                          />
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#161922] ${
                              activeFriendObj?.online ? 'bg-[#22C55E]' : 'bg-[#6B7280]'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#F3F4F6] truncate">
                            {selectedFriend}
                          </p>
                          <p
                            className={`text-[11px] truncate ${
                              activeFriendObj?.hostingWorld
                                ? 'text-[#4ADE80]'
                                : activeFriendObj?.currentServer
                                  ? 'text-[#38BDF8]'
                                  : 'text-[#9CA3AF]'
                            }`}
                          >
                            {activeFriendObj?.online
                              ? activeFriendObj.hostingWorld
                                ? `Hostando ${activeFriendObj.hostingWorld.worldName}`
                                : activeFriendObj.currentServer ||
                                  activeFriendObj.activity ||
                                  'Online in Launcher'
                              : 'Offline - ricevera il messaggio al login'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {activeFriendObj?.hostingWorld?.roomCode && (
                          <button
                            onClick={() =>
                              void handleJoinRoom(activeFriendObj.hostingWorld!.roomCode)
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#22C55E] px-3 text-[11px] font-bold text-[#052E16] hover:bg-[#16A34A] hover:text-white transition-colors"
                          >
                            <Play className="h-3 w-3 fill-current" />
                            <span>Unisciti</span>
                          </button>
                        )}
                        <button
                          onClick={() => void handleInviteParty(selectedFriend)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#1C202B] border border-white/[0.10] px-2.5 text-[11px] font-semibold text-[#F3F4F6] hover:border-violet-400/40 transition-colors"
                        >
                          <Crown className="h-3.5 w-3.5 text-amber-400" />
                          <span>Invita Party</span>
                        </button>
                        <button
                          onClick={() => window.clientAPI?.socialSendWorldInvite(selectedFriend)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#1C202B] border border-white/[0.10] px-2.5 text-[11px] font-semibold text-[#F3F4F6] hover:border-[#22C55E]/40 transition-colors"
                        >
                          <Share2 className="h-3.5 w-3.5 text-[#4ADE80]" />
                          <span>Invita Mondo</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
                      <MessageSquare className="h-4 w-4" />
                      <span>Seleziona un amico dalla barra laterale</span>
                    </div>
                  )}
                </div>

                {/* Messages Thread */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#0B0D12]/40">
                  {currentMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center gap-1.5">
                      <MessageSquare className="h-6 w-6 text-[#6B7280]/60" />
                      <p className="text-xs font-semibold text-zinc-300">
                        {selectedFriend
                          ? `Inizia una chat con ${selectedFriend}`
                          : 'Nessuna conversazione selezionata'}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">
                        I messaggi arrivano in tempo reale anche sulla Dynamic Island in gioco.
                      </p>
                    </div>
                  ) : (
                    currentMessages.map((m) => {
                      const mine = selfName && m.from.toLowerCase() === selfName.toLowerCase()
                      const imgMatch =
                        /^\[OBS_IMG:([^\]]*)\](data:image\/[a-zA-Z0-9+.-]+;base64,.+)$/.exec(
                          m.text
                        )
                      const timeStr = new Date(m.timestamp).toLocaleTimeString('it-IT', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })
                      return (
                        <div
                          key={m.id}
                          className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}
                        >
                          {!mine && (
                            <img
                              src={`https://minotar.net/helm/${encodeURIComponent(m.from)}/24.png`}
                              alt=""
                              className="h-6 w-6 rounded border border-white/10 bg-[#0B0D12] shrink-0"
                            />
                          )}

                          <div
                            className={`max-w-[74%] rounded-lg px-3 py-2 border ${
                              mine
                                ? 'bg-[#0E3A4C] border-[#38BDF8]/30 text-[#F3F4F6]'
                                : 'bg-[#161922] border-white/[0.08] text-[#F3F4F6]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3 mb-0.5">
                              <span
                                className={`text-[10px] font-bold ${
                                  mine ? 'text-[#38BDF8]' : 'text-violet-300'
                                }`}
                              >
                                {m.from}
                              </span>
                              <span className="font-mono text-[9px] text-[#9CA3AF]">{timeStr}</span>
                            </div>

                            {imgMatch ? (
                              <div className="space-y-1.5 mt-1">
                                <img
                                  src={imgMatch[2]}
                                  alt={imgMatch[1] || 'Screenshot F2'}
                                  className="rounded-md max-h-52 w-auto object-cover border border-white/10"
                                />
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-mono text-zinc-300 truncate">
                                    {imgMatch[1] || 'Screenshot F2'}
                                  </span>
                                  <button
                                    onClick={() => {
                                      const a = document.createElement('a')
                                      a.href = imgMatch[2]
                                      a.download = `${imgMatch[1] || 'obsidian-screenshot'}.jpg`
                                      a.click()
                                    }}
                                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#38BDF8] hover:text-white shrink-0"
                                  >
                                    <Download className="h-3 w-3" />
                                    <span>Salva</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs leading-relaxed break-words">{m.text}</p>
                            )}
                          </div>

                          {mine && (
                            <img
                              src={`https://minotar.net/helm/${encodeURIComponent(m.from)}/24.png`}
                              alt=""
                              className="h-6 w-6 rounded border border-white/10 bg-[#0B0D12] shrink-0"
                            />
                          )}
                        </div>
                      )
                    })
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Composer */}
                <form
                  onSubmit={handleSendDm}
                  className="flex items-center gap-2 border-t border-white/[0.07] bg-[#101218] p-3"
                >
                  <input
                    type="text"
                    disabled={!selectedFriend}
                    value={dmInput}
                    onChange={(e) => setDmInput(e.target.value)}
                    placeholder={
                      selectedFriend ? `Messaggio a ${selectedFriend}...` : 'Seleziona un amico'
                    }
                    className="flex-1 h-9 rounded-md bg-[#0B0D12] border border-white/[0.10] px-3 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:outline-none focus:border-[#38BDF8]/50 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!selectedFriend || !dmInput.trim()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#38BDF8] px-4 text-xs font-bold text-[#082F49] hover:bg-[#0EA5E9] hover:text-white transition-colors disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Invia</span>
                  </button>
                </form>
              </div>

              {/* Quick Host Room Strip */}
              <div className="rounded-xl border border-white/[0.08] bg-[#101218] px-3.5 py-2.5 flex flex-wrap items-center gap-2">
                <Globe className="h-4 w-4 text-[#22C55E] shrink-0" />
                <span className="text-[11px] font-semibold text-zinc-300 shrink-0">
                  Quick Join Mondo:
                </span>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value)}
                  placeholder="Codice stanza (es. OBS-XXXX)"
                  className="flex-1 min-w-[160px] h-8 rounded-md bg-[#0B0D12] border border-white/[0.08] px-2.5 font-mono text-xs text-[#F3F4F6] placeholder-[#6B7280]"
                />
                <button
                  onClick={() => void handleJoinRoom(joinCode)}
                  disabled={!joinCode.trim()}
                  className="h-8 rounded-md bg-[#22C55E] px-3 text-[11px] font-bold text-[#052E16] hover:bg-[#16A34A] hover:text-white disabled:opacity-40 transition-colors"
                >
                  Unisciti
                </button>
                <button
                  onClick={() => setWorkspaceTab('worlds')}
                  className="h-8 rounded-md bg-[#1C202B] border border-white/[0.08] px-3 text-[11px] font-semibold text-zinc-200 hover:bg-[#252A36]"
                >
                  Gestisci Host
                </button>
              </div>
            </>
          )}

          {/* TAB 2: PARTY & PROXIMITY VOICE */}
          {workspaceTab === 'party' && (
            <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
              {/* Party Card */}
              <div className="rounded-xl border border-white/[0.08] bg-[#101218] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Crown className="h-4 w-4 text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F3F4F6]">
                      Party {party.inParty ? `(${party.members.length}/${party.maxSize})` : ''}
                    </span>
                  </div>
                  {!party.inParty ? (
                    <button
                      onClick={handleCreateParty}
                      className="h-8 rounded-md bg-[#22C55E] px-3.5 text-xs font-bold text-[#052E16] hover:bg-[#16A34A] hover:text-white transition-colors"
                    >
                      Crea Party
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleWarpParty}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500 transition-colors"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        <span>Warp Party</span>
                      </button>
                      <button
                        onClick={() => window.clientAPI?.socialLeaveParty().then(refreshAll)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#F43F5E]/15 border border-[#F43F5E]/30 px-3 text-xs font-semibold text-[#FDA4AF] hover:bg-[#F43F5E]/25 transition-colors"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Esci</span>
                      </button>
                    </div>
                  )}
                </div>

                {!party.inParty ? (
                  <div className="rounded-lg bg-[#0B0D12] border border-white/[0.06] px-4 py-4 text-xs text-[#9CA3AF]">
                    Nessun party attivo. Crea un party o invita direttamente un amico per nickname.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {party.members.map((m) => {
                      const mLeader = m.role === 'leader'
                      return (
                        <div
                          key={m.username}
                          className="flex items-center justify-between rounded-lg bg-[#161922] border border-white/[0.08] px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={`https://minotar.net/helm/${encodeURIComponent(m.username)}/32.png`}
                              alt=""
                              className="h-8 w-8 rounded border border-white/10 bg-[#0B0D12]"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {mLeader && (
                                  <Crown className="h-3 w-3 text-amber-400 shrink-0" />
                                )}
                                <span className="text-xs font-bold text-[#F3F4F6] truncate">
                                  {m.username}
                                </span>
                              </div>
                              <p className="text-[10px] text-[#9CA3AF] truncate">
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
                                onClick={() =>
                                  window.clientAPI
                                    ?.socialKickPartyMember(m.username)
                                    .then(refreshAll)
                                }
                                title="Rimuovi dal party"
                                className="flex h-6 w-6 items-center justify-center rounded bg-white/[0.06] text-zinc-400 hover:bg-[#F43F5E]/20 hover:text-[#FB7185]"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                <form onSubmit={handleSubmitPartyInvite} className="flex gap-2">
                  <input
                    type="text"
                    value={partyInviteInput}
                    onChange={(e) => setPartyInviteInput(e.target.value)}
                    placeholder="Invita nel party per nickname..."
                    className="flex-1 h-9 rounded-md bg-[#0B0D12] border border-white/[0.10] px-3 text-xs text-[#F3F4F6] placeholder-[#6B7280]"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1C202B] border border-white/[0.10] px-4 text-xs font-semibold text-[#F3F4F6] hover:border-violet-400/40 transition-colors shrink-0"
                  >
                    <Crown className="h-3.5 w-3.5 text-amber-400" />
                    <span>Invita</span>
                  </button>
                </form>

                {party.sentInvites && party.sentInvites.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {party.sentInvites.map((si) => (
                      <span
                        key={si.username}
                        className="inline-flex items-center rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-0.5 text-[10px] font-medium text-violet-200"
                      >
                        In attesa: {si.username}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Proximity Voice Card */}
              <div className="rounded-xl border border-white/[0.08] bg-[#101218] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Headphones className="h-4 w-4 text-[#38BDF8]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F3F4F6]">
                      Proximity Voice Chat 3D
                    </span>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                      party.voiceStats?.connected
                        ? 'border-[#22C55E]/30 bg-[#22C55E]/10 text-[#4ADE80]'
                        : 'border-[#F59E0B]/30 bg-[#F59E0B]/10 text-[#FBBF24]'
                    }`}
                  >
                    <Radio className="h-3 w-3" />
                    {party.voiceStats?.connected ? 'Rete OK' : 'Offline'}
                    {party.voiceStats &&
                    (party.voiceStats.txFrames > 0 || party.voiceStats.rxFrames > 0)
                      ? ` • TX ${party.voiceStats.txFrames} / RX ${party.voiceStats.rxFrames}`
                      : ''}
                  </span>
                </div>

                {/* Toggle Pill Row */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => void handlePatchVoice({ muted: !party.voiceSettings.muted })}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                      party.voiceSettings.muted
                        ? 'border-[#F43F5E]/40 bg-[#F43F5E]/15 text-[#FDA4AF]'
                        : 'border-[#22C55E]/40 bg-[#22C55E]/15 text-[#4ADE80]'
                    }`}
                  >
                    {party.voiceSettings.muted ? (
                      <MicOff className="h-3.5 w-3.5" />
                    ) : (
                      <Mic className="h-3.5 w-3.5" />
                    )}
                    <span>{party.voiceSettings.muted ? 'Mutato' : 'Mic ON'}</span>
                  </button>
                  <button
                    onClick={() =>
                      void handlePatchVoice({ pushToTalk: !party.voiceSettings.pushToTalk })
                    }
                    className={`h-8 rounded-md border px-3 text-xs font-semibold transition-colors ${
                      party.voiceSettings.pushToTalk
                        ? 'border-[#38BDF8]/40 bg-[#0E3A4C] text-[#38BDF8]'
                        : 'border-white/[0.10] bg-[#161922] text-zinc-300'
                    }`}
                  >
                    {party.voiceSettings.pushToTalk ? 'PTT [V]' : 'Auto VAD'}
                  </button>
                  <button
                    onClick={() =>
                      void handlePatchVoice({ loopback: !party.voiceSettings.loopback })
                    }
                    className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold transition-colors ${
                      party.voiceSettings.loopback
                        ? 'border-violet-400/45 bg-violet-500/20 text-violet-200'
                        : 'border-white/[0.10] bg-[#161922] text-zinc-300'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{party.voiceSettings.loopback ? 'Stop Eco' : 'Test Eco'}</span>
                  </button>
                  <button
                    onClick={() =>
                      void handlePatchVoice({
                        partyGlobalVoice: party.voiceSettings.partyGlobalVoice === false
                      })
                    }
                    className={`h-8 rounded-md border px-3 text-xs font-semibold transition-colors ${
                      party.voiceSettings.partyGlobalVoice !== false
                        ? 'border-violet-400/35 bg-violet-500/15 text-violet-200'
                        : 'border-white/[0.10] bg-[#161922] text-zinc-400'
                    }`}
                  >
                    Party Globale: {party.voiceSettings.partyGlobalVoice !== false ? 'ON' : 'OFF'}
                  </button>
                  <button
                    onClick={() =>
                      void handlePatchVoice({
                        echoCancellation: party.voiceSettings.echoCancellation === false
                      })
                    }
                    className={`h-8 rounded-md border px-3 text-xs font-semibold transition-colors ${
                      party.voiceSettings.echoCancellation !== false
                        ? 'border-[#22C55E]/35 bg-[#22C55E]/15 text-[#4ADE80]'
                        : 'border-white/[0.10] bg-[#161922] text-zinc-400'
                    }`}
                  >
                    Eco AEC: {party.voiceSettings.echoCancellation !== false ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Mic Meter */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                    <span className="truncate">
                      Microfono:{' '}
                      <strong className="text-[#F3F4F6]">
                        {party.voiceStats?.micName || 'in attesa del gioco'}
                      </strong>
                    </span>
                    <span className="font-mono shrink-0">
                      {party.voiceStats?.micStatus === 'no-mic'
                        ? 'Nessun mic'
                        : `${Math.round((party.voiceStats?.micLevel ?? 0) * 100)}%`}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#0B0D12] overflow-hidden border border-white/[0.08]">
                    <div
                      className={`h-full transition-all duration-100 ${
                        party.voiceSettings.loopback ? 'bg-violet-400' : 'bg-[#22C55E]'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((party.voiceStats?.micLevel ?? 0) * 100))}%`
                      }}
                    />
                  </div>
                </div>

                {/* Input Selector */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                    Dispositivo Microfono
                  </label>
                  <select
                    value={party.voiceSettings.inputDevice || 'default'}
                    onChange={(e) => void handlePatchVoice({ inputDevice: e.target.value })}
                    className="w-full h-9 rounded-md bg-[#0B0D12] border border-white/[0.10] px-3 text-xs text-[#F3F4F6]"
                  >
                    <option value="default">Predefinito Windows (Auto)</option>
                    {(party.voiceStats?.availableMics ?? []).map((mic) => (
                      <option key={mic} value={mic}>
                        {mic}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                      <span>Volume Amici</span>
                      <span className="font-mono text-[#F3F4F6]">
                        {Math.round((party.voiceSettings.volume ?? 1.25) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.05}
                      value={party.voiceSettings.volume ?? 1.25}
                      onChange={(e) =>
                        void handlePatchVoice({ volume: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#38BDF8] h-1.5"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                      <span>Distanza Max</span>
                      <span className="font-mono text-[#F3F4F6]">
                        {party.voiceSettings.maxRange ?? 48}m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={64}
                      step={2}
                      value={party.voiceSettings.maxRange ?? 48}
                      onChange={(e) =>
                        void handlePatchVoice({ maxRange: parseInt(e.target.value, 10) })
                      }
                      className="w-full accent-[#38BDF8] h-1.5"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                      <span>Soglia VAD</span>
                      <span className="font-mono text-[#F3F4F6]">
                        {(party.voiceSettings.vadThreshold ?? 0.045).toFixed(3)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.012}
                      max={0.2}
                      step={0.002}
                      value={party.voiceSettings.vadThreshold ?? 0.045}
                      onChange={(e) =>
                        void handlePatchVoice({ vadThreshold: parseFloat(e.target.value) })
                      }
                      className="w-full accent-[#38BDF8] h-1.5"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: HOSTED WORLDS (LUNAR HOSTED WORLDS STYLE) */}
          {workspaceTab === 'worlds' && (
            <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
              {/* World Options Card */}
              <div className="rounded-xl border border-white/[0.08] bg-[#101218] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-[#22C55E]" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F3F4F6]">
                      World Options — Self-Host Gratis
                    </span>
                  </div>
                  {snapshot?.activeHost ? (
                    <button
                      onClick={() => handleCopyCode(snapshot.activeHost!.roomCode)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#22C55E]/15 border border-[#22C55E]/35 px-2.5 py-1 font-mono text-xs font-bold text-[#4ADE80]"
                    >
                      <span>{snapshot.activeHost.roomCode}</span>
                      <Copy className="h-3 w-3" />
                    </button>
                  ) : (
                    <span className="rounded-md bg-[#161922] border border-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-[#9CA3AF]">
                      MC {profile.version}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-6 space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Nome Mondo
                    </label>
                    <input
                      type="text"
                      value={worldName}
                      onChange={(e) => setWorldName(e.target.value)}
                      placeholder="Nome mondo"
                      className="w-full h-9 rounded-md bg-[#0B0D12] border border-white/[0.10] px-3 text-xs text-[#F3F4F6]"
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[#6B7280]">
                      Porta LAN
                    </label>
                    <input
                      type="text"
                      value={lanPort}
                      onChange={(e) => setLanPort(e.target.value)}
                      placeholder="25565"
                      className="w-full h-9 rounded-md bg-[#0B0D12] border border-white/[0.10] px-3 font-mono text-xs text-[#F3F4F6]"
                    />
                  </div>
                  <div className="sm:col-span-4 flex items-end">
                    {snapshot?.activeHost ? (
                      <button
                        onClick={() => window.clientAPI?.worldHostStop().then(refreshAll)}
                        className="w-full inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#F43F5E] text-xs font-bold text-white hover:bg-[#E11D48] transition-colors"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Ferma Host</span>
                      </button>
                    ) : (
                      <button
                        onClick={handleStartHost}
                        className="w-full inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[#22C55E] text-xs font-bold text-[#052E16] hover:bg-[#16A34A] hover:text-white transition-colors"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Hosta Mondo</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Friends' Active Hosted Worlds */}
              <div className="rounded-xl border border-white/[0.08] bg-[#101218] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#F3F4F6]">
                    Mondi degli Amici Online ({hostedWorldsList.length})
                  </span>
                </div>

                {hostedWorldsList.length === 0 ? (
                  <div className="rounded-lg bg-[#0B0D12] border border-white/[0.06] px-4 py-6 text-center text-xs text-[#6B7280]">
                    Nessun amico sta hostando un mondo in questo momento.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {hostedWorldsList.map((hw) => (
                      <div
                        key={hw.roomCode}
                        className="rounded-lg bg-[#161922] border border-white/[0.08] p-3 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={`https://minotar.net/helm/${encodeURIComponent(hw.hostUsername)}/36.png`}
                            alt=""
                            className="h-9 w-9 rounded border border-[#22C55E]/40 bg-[#0B0D12] shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#F3F4F6] truncate">
                              {hw.worldName}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] text-[#9CA3AF]">
                              <span className="truncate">{hw.hostUsername}</span>
                              <span>•</span>
                              <span className="font-mono text-[#4ADE80]">{hw.roomCode}</span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => void handleJoinRoom(hw.roomCode)}
                          className="inline-flex h-8 items-center gap-1 rounded-md bg-[#22C55E] px-3 text-[11px] font-bold text-[#052E16] hover:bg-[#16A34A] hover:text-white transition-colors shrink-0"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          <span>Entra</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Join by Room Code */}
              <div className="rounded-xl border border-white/[0.08] bg-[#101218] p-4 space-y-2.5">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-[#38BDF8]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#F3F4F6]">
                    Unisciti con Codice Stanza
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="Incolla codice stanza amico (es. OBS-XXXX)..."
                    className="flex-1 h-9 rounded-md bg-[#0B0D12] border border-white/[0.10] px-3 font-mono text-xs text-[#F3F4F6] placeholder-[#6B7280]"
                  />
                  <button
                    onClick={() => void handleJoinRoom(joinCode)}
                    disabled={!joinCode.trim()}
                    className="h-9 rounded-md bg-[#38BDF8] px-4 text-xs font-bold text-[#082F49] hover:bg-[#0EA5E9] hover:text-white disabled:opacity-40 transition-colors"
                  >
                    Unisciti
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
