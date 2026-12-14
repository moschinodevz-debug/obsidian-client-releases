import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Users,
  Globe,
  Wifi,
  Copy,
  Play,
  Send,
  UserPlus,
  Check,
  X,
  Trash2,
  Radio,
  Lock,
  MessageSquare,
  Share2,
  KeyRound,
  Square,
  Loader2,
  UserCircle2,
  RefreshCw
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { triggerMinecraftLaunch } from '@/utils/launcherActions'
import type { HostedWorldInfo, SocialSnapshot } from '@/types/client'

const EMPTY_SNAPSHOT: SocialSnapshot = {
  selfUsername: '',
  mqttConnected: false,
  onlineTotal: 0,
  friends: [],
  incomingRequests: [],
  outgoingRequests: [],
  hostedWorlds: [],
  recentInvites: [],
  messagesByFriend: {},
  activeHost: null
}

export const FriendsHostView: React.FC = () => {
  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [snapshot, setSnapshot] = useState<SocialSnapshot>(EMPTY_SNAPSHOT)
  const [friendInput, setFriendInput] = useState('')
  const [addingFriend, setAddingFriend] = useState(false)

  // Manual Host World controls (LAN or local server port)
  const [manualPort, setManualPort] = useState('25565')
  const [manualWorldName, setManualWorldName] = useState('Mondo Survival Obsidian')
  const [manualVisibility, setManualVisibility] = useState<'friends' | 'public'>('friends')
  const [hostBusy, setHostBusy] = useState(false)

  // Join by Room Code
  const [joinCode, setJoinCode] = useState('')
  const [joiningKey, setJoiningKey] = useState<string | null>(null)

  // Selected friend for DM chat
  const [selectedFriend, setSelectedFriend] = useState<string | null>(null)
  const [dmInput, setDmInput] = useState('')

  const refresh = useCallback(async () => {
    if (!window.clientAPI) return
    try {
      const next = await window.clientAPI.socialGetSnapshot()
      setSnapshot(next)
    } catch {
      // ignore transient error
    }
  }, [])

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), 2500)
    return () => clearInterval(timer)
  }, [refresh])

  const onlineFriendsCount = useMemo(
    () => snapshot.friends.filter((f) => f.online).length,
    [snapshot.friends]
  )

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {})
    pushToast({ type: 'success', title: `${label} copiato!`, description: text })
  }

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI || !friendInput.trim()) return
    setAddingFriend(true)
    try {
      const res = await window.clientAPI.socialSendFriendRequest(friendInput.trim())
      if (res.ok) {
        pushToast({
          type: 'success',
          title: 'Richiesta amicizia inviata!',
          description: `${friendInput.trim()} la riceverà subito anche se è offline.`
        })
        setFriendInput('')
        await refresh()
      } else {
        pushToast({ type: 'error', title: 'Richiesta non inviata', description: res.error })
      }
    } finally {
      setAddingFriend(false)
    }
  }

  const handleStartManualHost = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI) return
    const portNum = parseInt(manualPort, 10)
    if (!Number.isFinite(portNum) || portNum < 1024 || portNum > 65535) {
      pushToast({
        type: 'error',
        title: 'Porta non valida',
        description: 'Inserisci la porta LAN mostrata da Minecraft (es. 25565 o 54321).'
      })
      return
    }
    setHostBusy(true)
    try {
      const res = await window.clientAPI.worldHostStart({
        lanPort: portNum,
        worldName: manualWorldName.trim() || 'Mondo Obsidian',
        visibility: manualVisibility,
        mcVersion: profile.version
      })
      if (res.ok && res.host) {
        navigator.clipboard?.writeText(res.host.roomCode).catch(() => {})
        pushToast({
          type: 'success',
          title: `Host World attivo: ${res.host.roomCode}`,
          description: 'Codice copiato! Gli amici online hanno ricevuto l’invito sulla Dynamic Island.'
        })
        await refresh()
      } else {
        pushToast({ type: 'error', title: 'Errore avvio Host', description: res.error })
      }
    } finally {
      setHostBusy(false)
    }
  }

  const handleStopHost = async () => {
    if (!window.clientAPI) return
    await window.clientAPI.worldHostStop()
    pushToast({ type: 'info', title: 'Host World fermato', description: 'Tunnel chiuso correttamente.' })
    await refresh()
  }

  const handleInviteFriend = async (username?: string) => {
    if (!window.clientAPI) return
    const res = await window.clientAPI.socialSendWorldInvite(username)
    if (res.ok) {
      pushToast({
        type: 'success',
        title: username ? `Invito inviato a ${username}` : `Invitati ${res.sentCount} amici online`,
        description: 'Riceveranno la notifica interattiva [J] sulla Dynamic Island.'
      })
    } else {
      pushToast({ type: 'error', title: 'Invito fallito', description: res.error })
    }
  }

  const handleJoinHostedWorld = async (
    roomCode: string,
    directAddress: string | null | undefined,
    worldLabel: string
  ) => {
    if (!window.clientAPI) return
    const clean = roomCode.trim().toUpperCase()
    if (!clean) return
    setJoiningKey(clean)
    try {
      const res = await window.clientAPI.worldHostPrepareJoin({
        roomCode: clean,
        directAddress: directAddress ?? null
      })
      if (!res.ok || !res.connectAddress) {
        pushToast({ type: 'error', title: 'Connessione al mondo fallita', description: res.error })
        return
      }
      const [host, portStr] = res.connectAddress.split(':')
      const port = parseInt(portStr || '25565', 10)
      pushToast({
        type: 'success',
        title: `Tunnel pronto (${res.mode === 'direct' ? 'Diretto' : 'Obsidian Relay'})`,
        description: `Connessione a ${worldLabel} su ${res.connectAddress}...`
      })
      await triggerMinecraftLaunch({
        address: host,
        port: Number.isFinite(port) ? port : 25565,
        serverName: worldLabel
      })
    } finally {
      setJoiningKey(null)
    }
  }

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!window.clientAPI || !selectedFriend || !dmInput.trim()) return
    const res = await window.clientAPI.socialSendDM(selectedFriend, dmInput.trim())
    if (res.ok) {
      setDmInput('')
      await refresh()
    }
  }

  const activeMessages = selectedFriend
    ? snapshot.messagesByFriend[selectedFriend.toLowerCase()] ?? []
    : []

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Users className="w-6 h-6 text-purple-300" />
            Amici Obsidian &amp; Self-Host World Gratis
          </h1>
          <p className="text-xs text-purple-200/70 mt-0.5">
            Condividi i tuoi mondi Singleplayer con 1 click (senza Hamachi né port-forwarding, Cracked + Premium) e gioca con gli amici.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
              snapshot.mqttConnected
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            {snapshot.mqttConnected
              ? `Rete Obsidian Online (${snapshot.onlineTotal} attivi)`
              : 'Connessione alla Rete Obsidian...'}
          </span>
          <button
            onClick={() => void refresh()}
            className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-purple-200"
            title="Aggiorna stato amici e mondi"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* WORLD HOST CONTROL CENTER */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 lunar-card rounded-2xl p-5 space-y-4 border border-purple-300/25">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-purple-300" />
              Obsidian Self-Host World (Zero Port-Forwarding)
            </h2>
            {snapshot.activeHost ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                <Wifi className="w-3 h-3" />
                HOST ATTIVO • {snapshot.activeHost.connectedPeers ?? 0} CONNESSI
              </span>
            ) : (
              <span className="text-[10px] font-mono text-purple-200/60">
                1-Click dal Menu Pausa [ESC] in gioco
              </span>
            )}
          </div>

          {snapshot.activeHost ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-extrabold text-white">
                    {snapshot.activeHost.worldName}
                  </div>
                  <div className="text-xs text-emerald-200/80 font-mono">
                    MC {snapshot.activeHost.mcVersion} • Porta LAN {snapshot.activeHost.lanPort} •{' '}
                    {snapshot.activeHost.visibility === 'public' ? 'Pubblico' : 'Solo Amici'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => void handleInviteFriend()}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Invita Amici
                  </button>
                  <button
                    onClick={() => void handleStopHost()}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-xs font-bold text-rose-200 flex items-center gap-1.5"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Ferma Host
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-[#090514]/80 border border-purple-300/20 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase text-purple-300/70">
                      Codice Stanza Obsidian
                    </div>
                    <div className="text-base font-mono font-extrabold text-white tracking-wider">
                      {snapshot.activeHost.roomCode}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCopy(snapshot.activeHost!.roomCode, 'Codice Stanza')}
                    className="p-2 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 text-purple-100"
                    title="Copia codice stanza"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#090514]/80 border border-purple-300/20 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase text-purple-300/70">
                      Indirizzo Diretto (UPnP)
                    </div>
                    <div className="text-xs font-mono font-bold text-cyan-200 truncate">
                      {snapshot.activeHost.directAddress ?? 'Obsidian Relay CGNAT-Safe attivo'}
                    </div>
                  </div>
                  {snapshot.activeHost.directAddress && (
                    <button
                      onClick={() => handleCopy(snapshot.activeHost!.directAddress!, 'IP Diretto')}
                      className="p-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-100"
                      title="Copia IP diretto"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleStartManualHost(e)} className="space-y-3">
              <p className="text-xs text-slate-300 leading-relaxed">
                In gioco premi <span className="font-mono text-purple-200 font-bold">ESC</span> e clicca{' '}
                <strong className="text-white">Host Mondo Gratis</strong>: il mondo si apre in LAN, crea
                il tunnel crittografato e avvisa gli amici sulla Dynamic Island. Puoi anche condividere una
                porta locale manualmente qui sotto:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={manualWorldName}
                  onChange={(e) => setManualWorldName(e.target.value)}
                  placeholder="Nome del mondo"
                  className="sm:col-span-2 bg-[#090A0F] border border-white/10 focus:border-purple-400 rounded-xl px-3 py-2 text-xs text-white outline-none"
                />
                <input
                  type="text"
                  value={manualPort}
                  onChange={(e) => setManualPort(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="Porta LAN (25565)"
                  className="bg-[#090A0F] border border-white/10 focus:border-purple-400 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-[#090A0F] p-1 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setManualVisibility('friends')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                      manualVisibility === 'friends'
                        ? 'bg-purple-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Lock className="w-3 h-3" /> Solo Amici
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualVisibility('public')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                      manualVisibility === 'public'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Globe className="w-3 h-3" /> Pubblico
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={hostBusy}
                  className="px-4 py-2 rounded-xl bg-lunar-gradient hover:brightness-110 text-xs font-bold text-white flex items-center gap-1.5 shadow-lunar-sm disabled:opacity-60"
                >
                  {hostBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wifi className="w-3.5 h-3.5" />}
                  Avvia Tunnel Host
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Join by Room Code & Active Friends' Worlds */}
        <div className="lg:col-span-5 lunar-card rounded-2xl p-5 space-y-4 border border-purple-300/20">
          <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-cyan-300" />
            Entra in un Mondo Hostato
          </h2>

          <div className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Codice stanza (es. OBS-7K4-9XM)"
              className="flex-1 bg-[#090A0F] border border-white/10 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none uppercase"
            />
            <button
              onClick={() => void handleJoinHostedWorld(joinCode, null, `Mondo ${joinCode}`)}
              disabled={!joinCode.trim() || joiningKey !== null}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50"
            >
              {joiningKey === joinCode.trim().toUpperCase() ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
              Entra
            </button>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-purple-200/60">
              Mondi Aperti Ora ({snapshot.hostedWorlds.length})
            </div>
            {snapshot.hostedWorlds.length === 0 ? (
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] text-xs text-slate-400 text-center">
                Nessun mondo hostato attivo al momento. Quando un amico apre un mondo lo vedrai qui!
              </div>
            ) : (
              <div className="space-y-2 max-h-40 smooth-scroll pr-1">
                {snapshot.hostedWorlds.map((hw: HostedWorldInfo) => (
                  <div
                    key={hw.roomCode}
                    className="p-3 rounded-xl bg-purple-500/10 border border-purple-400/25 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        {hw.worldName}
                      </div>
                      <div className="text-[10px] font-mono text-purple-200/75 truncate">
                        Host: {hw.hostUsername} • MC {hw.mcVersion} • {hw.roomCode}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        void handleJoinHostedWorld(hw.roomCode, hw.directAddress, hw.worldName)
                      }
                      disabled={joiningKey !== null}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white shrink-0 flex items-center gap-1"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Entra
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* FRIENDS LIST + LIVE PRIVATE CHAT (DM) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 lunar-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-300" />
              Lista Amici ({onlineFriendsCount} online / {snapshot.friends.length} totali)
            </h2>
            <form onSubmit={(e) => void handleAddFriend(e)} className="flex items-center gap-2">
              <input
                type="text"
                value={friendInput}
                onChange={(e) => setFriendInput(e.target.value)}
                placeholder="Aggiungi nickname..."
                maxLength={16}
                className="w-44 bg-[#090A0F] border border-white/10 focus:border-purple-400 rounded-xl px-3 py-1.5 text-xs text-white outline-none"
              />
              <button
                type="submit"
                disabled={addingFriend || !friendInput.trim()}
                className="px-3 py-1.5 rounded-xl bg-lunar-gradient text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50"
              >
                {addingFriend ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserPlus className="w-3.5 h-3.5" />
                )}
                Aggiungi
              </button>
            </form>
          </div>

          {/* Incoming Friend Requests */}
          {snapshot.incomingRequests.length > 0 && (
            <div className="space-y-2 p-3 rounded-xl bg-purple-500/15 border border-purple-400/35">
              <div className="text-[11px] font-extrabold uppercase text-purple-200">
                Richieste in Arrivo ({snapshot.incomingRequests.length})
              </div>
              {snapshot.incomingRequests.map((req) => (
                <div
                  key={req.username}
                  className="flex items-center justify-between gap-2 bg-[#090514]/70 px-3 py-2 rounded-lg"
                >
                  <span className="text-xs font-bold text-white">{req.username}</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={async () => {
                        await window.clientAPI?.socialAcceptFriendRequest(req.username)
                        await refresh()
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" /> Accetta
                    </button>
                    <button
                      onClick={async () => {
                        await window.clientAPI?.socialDeclineFriendRequest(req.username)
                        await refresh()
                      }}
                      className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-rose-500/25 text-[11px] font-bold text-slate-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Friends Cards */}
          {snapshot.friends.length === 0 ? (
            <div className="p-8 rounded-xl bg-white/[0.02] border border-white/[0.06] text-center space-y-2">
              <Users className="w-8 h-8 text-purple-300/60 mx-auto" />
              <div className="text-sm font-bold text-white">Nessun amico aggiunto ancora</div>
              <p className="text-xs text-slate-400">
                Inserisci il nickname di un tuo amico qui sopra: vedrai quando è online, su che server
                gioca e potrai entrare nei suoi mondi Singleplayer con 1 click!
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-80 smooth-scroll pr-1">
              {snapshot.friends.map((f) => {
                const isSelected = selectedFriend?.toLowerCase() === f.username.toLowerCase()
                return (
                  <div
                    key={f.username}
                    onClick={() => setSelectedFriend(f.username)}
                    className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-3 ${
                      isSelected
                        ? 'bg-purple-500/20 border-purple-400/50'
                        : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-purple-600 to-fuchsia-600 overflow-hidden flex items-center justify-center shrink-0">
                        {f.skinB64 ? (
                          <img
                            src={`data:image/png;base64,${f.skinB64}`}
                            alt={f.username}
                            className="w-full h-full object-cover pixelated"
                            style={{ objectPosition: '12.5% 12.5%', transform: 'scale(4)' }}
                          />
                        ) : (
                          <UserCircle2 className="w-5 h-5 text-white" />
                        )}
                        <span
                          className={`absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border border-[#090514] ${
                            f.online ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white truncate">{f.username}</span>
                          {f.mcVersion && f.online && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200">
                              MC {f.mcVersion}
                            </span>
                          )}
                        </div>
                        <div
                          className={`text-[11px] truncate ${
                            f.hostingWorld
                              ? 'text-emerald-300 font-semibold'
                              : f.online
                                ? 'text-purple-200/75'
                                : 'text-slate-500'
                          }`}
                        >
                          {f.activity}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {f.hostingWorld && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            void handleJoinHostedWorld(
                              f.hostingWorld!.roomCode,
                              f.hostingWorld!.directAddress,
                              f.hostingWorld!.worldName
                            )
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          Entra
                        </button>
                      )}
                      {snapshot.activeHost && f.online && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            void handleInviteFriend(f.username)
                          }}
                          className="px-2.5 py-1 rounded-lg bg-purple-600/35 hover:bg-purple-600/55 border border-purple-400/40 text-[11px] font-bold text-purple-100"
                        >
                          Invita
                        </button>
                      )}
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedFriend(f.username)
                        }}
                        className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-purple-500/25 text-purple-200"
                        title="Apri Chat Privata"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation()
                          await window.clientAPI?.socialRemoveFriend(f.username)
                          await refresh()
                        }}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10"
                        title="Rimuovi amico"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {snapshot.outgoingRequests.length > 0 && (
            <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span>In attesa di risposta:</span>
              {snapshot.outgoingRequests.map((r) => (
                <span
                  key={r.username}
                  className="px-2 py-0.5 rounded-md bg-white/[0.05] text-purple-200 font-mono"
                >
                  {r.username}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Direct Messages Drawer */}
        <div className="lg:col-span-5 lunar-card rounded-2xl p-5 flex flex-col justify-between min-h-[340px]">
          <div className="pb-3 border-b border-white/[0.08] flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-purple-300" />
              {selectedFriend ? `Chat Privata con ${selectedFriend}` : 'Chat Privata (DM)'}
            </h2>
            <span className="text-[10px] font-mono text-purple-200/60">
              Sincronizzata con Dynamic Island
            </span>
          </div>

          <div className="flex-1 py-3 space-y-2 max-h-60 smooth-scroll pr-1">
            {!selectedFriend ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-4">
                Seleziona un amico dalla lista a sinistra per inviare messaggi privati (arrivano anche in gioco sulla Dynamic Island!).
              </div>
            ) : activeMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 text-center px-4">
                Nessun messaggio ancora con {selectedFriend}. Scrivi qui sotto per iniziare!
              </div>
            ) : (
              activeMessages.map((m) => {
                const isMine =
                  m.from.toLowerCase() === snapshot.selfUsername.toLowerCase()
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[85%] px-3 py-2 rounded-xl text-xs ${
                        isMine
                          ? 'bg-purple-600/45 border border-purple-400/40 text-white'
                          : 'bg-white/[0.06] border border-white/10 text-slate-200'
                      }`}
                    >
                      {m.text}
                    </div>
                    <span className="text-[9px] font-mono text-slate-500 mt-0.5 px-1">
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

          <form onSubmit={(e) => void handleSendDm(e)} className="pt-2 border-t border-white/[0.08] flex gap-2">
            <input
              type="text"
              value={dmInput}
              onChange={(e) => setDmInput(e.target.value)}
              disabled={!selectedFriend}
              placeholder={selectedFriend ? `Scrivi a ${selectedFriend}...` : 'Seleziona un amico...'}
              maxLength={280}
              className="flex-1 bg-[#090A0F] border border-white/10 focus:border-purple-400 rounded-xl px-3 py-2 text-xs text-white outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!selectedFriend || !dmInput.trim()}
              className="px-3.5 py-2 rounded-xl bg-lunar-gradient text-xs font-bold text-white flex items-center gap-1 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </section>
    </div>
  )
}
