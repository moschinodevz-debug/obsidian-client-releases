import React, { useState, useEffect, useCallback } from 'react'
import {
  Server,
  RefreshCw,
  Play,
  Plus,
  Trash2,
  Users,
  Wifi,
  ShieldCheck,
  Globe
} from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import { triggerMinecraftLaunch } from '@/utils/launcherActions'
import type { ServerEntry } from '@/types/client'

export const ServersView: React.FC = () => {
  const servers = useClientStore((s) => s.servers)
  const serverStatuses = useClientStore((s) => s.serverStatuses)
  const addServer = useClientStore((s) => s.addServer)
  const removeServer = useClientStore((s) => s.removeServer)
  const setServerStatus = useClientStore((s) => s.setServerStatus)
  const isLaunching = useClientStore((s) => s.isLaunching)
  const pushToast = useClientStore((s) => s.pushToast)

  const [pinging, setPinging] = useState(false)
  const [onlyCracked, setOnlyCracked] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [newName, setNewName] = useState('')
  const [newAddress, setNewAddress] = useState('')
  const [newPort, setNewPort] = useState(25565)
  const [newCracked, setNewCracked] = useState(true)

  const pingAllServers = useCallback(async () => {
    if (!window.clientAPI) return
    setPinging(true)
    try {
      await Promise.all(
        servers.map(async (srv) => {
          const key = `${srv.address}:${srv.port}`
          const status = await window.clientAPI!.pingServer(srv.address, srv.port)
          setServerStatus(key, status)
        })
      )
    } finally {
      setPinging(false)
    }
  }, [servers, setServerStatus])

  useEffect(() => {
    pingAllServers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleAddServer = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanAddr = newAddress.trim()
    if (!cleanAddr) return
    const [host, maybePort] = cleanAddr.split(':')
    const port = maybePort ? parseInt(maybePort, 10) || 25565 : newPort
    const entry: Omit<ServerEntry, 'id'> = {
      name: newName.trim() || host,
      address: host,
      port,
      category: 'Custom',
      crackedFriendly: newCracked,
      description: 'Server personalizzato aggiunto dall’utente'
    }
    addServer(entry)
    setNewName('')
    setNewAddress('')
    setShowAdd(false)
    pushToast({ type: 'success', title: `Server "${entry.name}" aggiunto` })
    if (window.clientAPI) {
      window.clientAPI.pingServer(host, port).then((st) => setServerStatus(`${host}:${port}`, st))
    }
  }

  const visibleServers = onlyCracked ? servers.filter((s) => s.crackedFriendly) : servers

  return (
    <div className="px-5 py-4 space-y-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Server className="w-5 h-5 text-violet-400" />
            Server Multiplayer
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Pinger TCP/SLP in tempo reale: avvia Minecraft direttamente sul server selezionato.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setOnlyCracked((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
              onlyCracked ? 'glass-pill-active' : 'btn-liquid-ghost text-zinc-400'
            }`}
          >
            Solo Cracked (SP)
          </button>
          <button
            onClick={pingAllServers}
            disabled={pinging}
            className="btn-liquid-ghost px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${pinging ? 'animate-spin text-violet-300' : ''}`} />
            Aggiorna Ping
          </button>
          <button
            onClick={() => setShowAdd((v) => !v)}
            className="btn-liquid-primary px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Aggiungi Server
          </button>
        </div>
      </div>

      {/* Add Server Form */}
      {showAdd && (
        <form
          onSubmit={handleAddServer}
          className="liquid-glass rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">Nome Server</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Es. Il Mio SMP"
              className="w-full glass-well rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">Indirizzo IP / Dominio</label>
            <input
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="play.esempio.it"
              required
              className="w-full glass-well rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-zinc-500"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-zinc-400 mb-1">Porta</label>
            <input
              type="number"
              value={newPort}
              onChange={(e) => setNewPort(Number(e.target.value))}
              className="w-full glass-well rounded-xl px-3 py-2 text-xs font-mono text-white"
            />
          </div>
          <div className="md:col-span-3 flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newCracked}
                onChange={(e) => setNewCracked(e.target.checked)}
                className="accent-violet-500"
              />
              SP
            </label>
            <button
              type="submit"
              className="btn-liquid-primary px-4 py-2 rounded-xl text-xs font-semibold"
            >
              Salva Server
            </button>
          </div>
        </form>
      )}

      {/* Servers List */}
      <div className="space-y-3">
        {visibleServers.map((srv) => {
          const status = serverStatuses[`${srv.address}:${srv.port}`]
          const latencyColor =
            !status || !status.online
              ? 'text-zinc-500'
              : status.latencyMs < 65
                ? 'text-emerald-400'
                : status.latencyMs < 130
                  ? 'text-amber-400'
                  : 'text-rose-400'

          return (
            <div
              key={srv.id}
              className="liquid-glass lunar-card-hover rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                {/* Server Favicon */}
                <div className="w-14 h-14 rounded-xl glass-well overflow-hidden flex items-center justify-center shrink-0">
                  {status?.favicon ? (
                    <img src={status.favicon} alt={srv.name} className="w-full h-full object-cover pixelated" />
                  ) : (
                    <Globe className="w-6 h-6 text-violet-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-white">{srv.name}</h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.07] text-zinc-300">
                      {srv.address}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-violet-500/15 border border-violet-400/25 text-violet-200">
                      {srv.category}
                    </span>
                    {srv.crackedFriendly ? (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/25 text-emerald-300">
                        CRACKED SP + PRO
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/12 border border-amber-400/25 text-amber-300 inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> PREMIUM
                      </span>
                    )}
                  </div>

                  {status?.online ? (
                    <div
                      className="text-xs font-mono leading-snug line-clamp-2 opacity-90"
                      dangerouslySetInnerHTML={{ __html: status.motdHtml }}
                    />
                  ) : (
                    <p className="text-xs text-zinc-400">
                      {status?.error ? `${srv.description ?? ''} • (${status.error})` : srv.description}
                    </p>
                  )}
                </div>
              </div>

              {/* Right Telemetry + Join CTA */}
              <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
                <div className="text-right space-y-1 font-mono text-xs">
                  <div className="flex items-center justify-end gap-1.5 text-zinc-200">
                    <Users className="w-3.5 h-3.5 text-violet-300" />
                    {status?.online ? (
                      <span>
                        <strong>{status.playersOnline.toLocaleString('it-IT')}</strong> /{' '}
                        {status.playersMax.toLocaleString('it-IT')}
                      </span>
                    ) : (
                      <span className="text-zinc-500">In attesa</span>
                    )}
                  </div>
                  <div className={`flex items-center justify-end gap-1 text-[11px] font-semibold ${latencyColor}`}>
                    <Wifi className="w-3 h-3" />
                    {status?.online ? `${status.latencyMs} ms` : '---'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() =>
                      triggerMinecraftLaunch({
                        address: srv.address,
                        port: srv.port,
                        serverName: srv.name
                      })
                    }
                    disabled={isLaunching}
                    className="btn-liquid-primary px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" /> Entra Subito
                  </button>
                  {srv.category === 'Custom' && (
                    <button
                      onClick={() => removeServer(srv.id)}
                      className="btn-liquid-ghost p-2 rounded-xl text-zinc-400 hover:text-rose-300 hover:border-rose-400/35"
                      title="Elimina server"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
