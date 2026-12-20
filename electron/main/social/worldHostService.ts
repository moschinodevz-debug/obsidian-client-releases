import net from 'net'
import dgram from 'dgram'
import http from 'http'
import crypto from 'crypto'
import WebSocket from 'ws'
import axios from 'axios'
import type { HostedWorldInfo } from '../../../src/types/client'

const BROKERS = [
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker.emqx.io:8084/mqtt'
]
const WH_PREFIX = 'obsidian-mc-net/v1/wh/'
const MAX_CHUNK_BYTES = 14 * 1024 // 14 KB binary chunks (safe across all public MQTT brokers)
const OP_OPEN = 0x01
const OP_DATA = 0x02
const OP_CLOSE = 0x03

function encodeMqttString(str: string): Buffer {
  const utf = Buffer.from(str, 'utf8')
  const len = Buffer.alloc(2)
  len.writeUInt16BE(utf.length, 0)
  return Buffer.concat([len, utf])
}

function encodeRemainingLength(len: number): Buffer {
  const bytes: number[] = []
  let x = len
  do {
    let encodedByte = x % 128
    x = Math.floor(x / 128)
    if (x > 0) encodedByte |= 128
    bytes.push(encodedByte)
  } while (x > 0)
  return Buffer.from(bytes)
}

function decodeRemainingLength(buf: Buffer, offset: number): { value: number; nextOffset: number } | null {
  let multiplier = 1
  let value = 0
  let pos = offset
  let encodedByte = 0
  do {
    if (pos >= buf.length) return null
    encodedByte = buf[pos++]
    value += (encodedByte & 127) * multiplier
    if (multiplier > 128 * 128 * 128) throw new Error('Malformed MQTT length')
    multiplier *= 128
  } while ((encodedByte & 128) !== 0)
  return { value, nextOffset: pos }
}

function buildConnect(clientId: string): Buffer {
  const body = Buffer.concat([
    encodeMqttString('MQTT'),
    Buffer.from([4, 0x02, 0x00, 60]),
    encodeMqttString(clientId)
  ])
  return Buffer.concat([Buffer.from([0x10]), encodeRemainingLength(body.length), body])
}

function buildSubscribe(packetId: number, topicFilter: string): Buffer {
  const pid = Buffer.alloc(2)
  pid.writeUInt16BE(packetId & 0xffff, 0)
  const body = Buffer.concat([pid, encodeMqttString(topicFilter), Buffer.from([0x00])])
  return Buffer.concat([Buffer.from([0x82]), encodeRemainingLength(body.length), body])
}

function buildUnsubscribe(packetId: number, topicFilter: string): Buffer {
  const pid = Buffer.alloc(2)
  pid.writeUInt16BE(packetId & 0xffff, 0)
  const body = Buffer.concat([pid, encodeMqttString(topicFilter)])
  return Buffer.concat([Buffer.from([0xa2]), encodeRemainingLength(body.length), body])
}

function buildBinaryPublish(topic: string, payload: Buffer): Buffer {
  const topicBuf = encodeMqttString(topic)
  const body = Buffer.concat([topicBuf, payload])
  return Buffer.concat([Buffer.from([0x30]), encodeRemainingLength(body.length), body])
}

function packFrame(op: number, seq: number, data?: Buffer): Buffer {
  const hdr = Buffer.alloc(5)
  hdr[0] = op
  hdr.writeUInt32BE(seq >>> 0, 1)
  return data && data.length > 0 ? Buffer.concat([hdr, data]) : hdr
}

function generateRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.randomBytes(6)
  let out = 'OBS-'
  for (let i = 0; i < 6; i++) {
    if (i === 3) out += '-'
    out += alphabet[bytes[i] % alphabet.length]
  }
  return out
}

function getLocalLanIpv4(): string | null {
  try {
    const os = require('os') as typeof import('os')
    const nets = os.networkInterfaces()
    for (const ifaces of Object.values(nets)) {
      if (!ifaces) continue
      for (const info of ifaces) {
        if (info.family === 'IPv4' && !info.internal && !info.address.startsWith('169.254.')) {
          return info.address
        }
      }
    }
  } catch {
    // ignore
  }
  return null
}

/**
 * Best-effort UPnP IGD automatic port mapping (zero external binary, 2.5s timeout).
 * If the router supports UPnP, returns "<publicIp>:<port>" so even non-Obsidian vanilla clients can connect directly.
 */
async function tryUpnpDirectPort(lanPort: number): Promise<string | null> {
  const localIp = getLocalLanIpv4()
  if (!localIp) return null

  const location = await new Promise<string | null>((resolve) => {
    let settled = false
    const done = (val: string | null) => {
      if (settled) return
      settled = true
      try {
        sock.close()
      } catch {
        // ignore
      }
      resolve(val)
    }

    const sock = dgram.createSocket('udp4')
    const timer = setTimeout(() => done(null), 2200)

    sock.on('error', () => {
      clearTimeout(timer)
      done(null)
    })

    sock.on('message', (msg) => {
      const txt = msg.toString('utf8')
      const m = /^LOCATION:\s*(.+)$/im.exec(txt)
      if (m && m[1]) {
        clearTimeout(timer)
        done(m[1].trim())
      }
    })

    const query = Buffer.from(
      [
        'M-SEARCH * HTTP/1.1',
        'HOST: 239.255.255.250:1900',
        'MAN: "ssdp:discover"',
        'MX: 2',
        'ST: urn:schemas-upnp-org:device:InternetGatewayDevice:1',
        '',
        ''
      ].join('\r\n')
    )
    sock.bind(() => {
      try {
        sock.send(query, 1900, '239.255.255.250')
      } catch {
        clearTimeout(timer)
        done(null)
      }
    })
  })

  if (!location) return null

  try {
    const descRes = await axios.get<string>(location, { timeout: 2500, responseType: 'text' })
    const xml = String(descRes.data ?? '')
    const svcMatch =
      /<serviceType>\s*(urn:schemas-upnp-org:service:WAN(?:IP|PPP)Connection:\d+)\s*<\/serviceType>[\s\S]*?<controlURL>\s*([^<\s]+)\s*<\/controlURL>/i.exec(
        xml
      )
    if (!svcMatch) return null

    const serviceType = svcMatch[1]
    const controlUrl = new URL(svcMatch[2], location)

    const soap = `<?xml version="1.0"?>
<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">
  <s:Body>
    <u:AddPortMapping xmlns:u="${serviceType}">
      <NewRemoteHost></NewRemoteHost>
      <NewExternalPort>${lanPort}</NewExternalPort>
      <NewProtocol>TCP</NewProtocol>
      <NewInternalPort>${lanPort}</NewInternalPort>
      <NewInternalClient>${localIp}</NewInternalClient>
      <NewEnabled>1</NewEnabled>
      <NewPortMappingDescription>ObsidianWorldHost</NewPortMappingDescription>
      <NewLeaseDuration>7200</NewLeaseDuration>
    </u:AddPortMapping>
  </s:Body>
</s:Envelope>`

    await new Promise<void>((resolve, reject) => {
      const req = http.request(
        {
          hostname: controlUrl.hostname,
          port: controlUrl.port || 80,
          path: controlUrl.pathname + controlUrl.search,
          method: 'POST',
          timeout: 2500,
          headers: {
            'Content-Type': 'text/xml; charset="utf-8"',
            'Content-Length': Buffer.byteLength(soap),
            SOAPAction: `"${serviceType}#AddPortMapping"`
          }
        },
        (res) => {
          res.resume()
          if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) resolve()
          else reject(new Error(`UPnP HTTP ${res.statusCode}`))
        }
      )
      req.on('error', reject)
      req.on('timeout', () => {
        req.destroy()
        reject(new Error('UPnP timeout'))
      })
      req.write(soap)
      req.end()
    })

    const ipRes = await axios.get<string>('https://api.ipify.org', { timeout: 2500, responseType: 'text' })
    const publicIp = String(ipRes.data ?? '').trim()
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(publicIp)) {
      return `${publicIp}:${lanPort}`
    }
  } catch {
    // UPnP unavailable — Obsidian Relay handles traversal automatically
  }
  return null
}

function probeTcpReachable(hostPort: string, timeoutMs = 1400): Promise<boolean> {
  const parts = hostPort.split(':')
  const host = parts[0]
  const port = parseInt(parts[1] || '25565', 10)
  if (!host || !Number.isFinite(port)) return Promise.resolve(false)
  return new Promise((resolve) => {
    const s = net.createConnection({ host, port })
    let settled = false
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      s.destroy()
      resolve(ok)
    }
    s.setTimeout(timeoutMs)
    s.on('connect', () => finish(true))
    s.on('error', () => finish(false))
    s.on('timeout', () => finish(false))
  })
}

interface HostConnState {
  socket: net.Socket
  outSeq: number
  lastActivity: number
}

interface ClientProxyState {
  roomCode: string
  server: net.Server
  localPort: number
  conns: Map<string, { socket: net.Socket; outSeq: number; s2cTopic: string }>
}

/**
 * Dedicated binary MQTT-over-WSS tunnel client for Obsidian World Host.
 * Works across ALL Minecraft versions (including 26.4), Cracked + Premium, and CGNAT/double-NAT
 * with zero port-forwarding, zero Hamachi, and zero third-party signup.
 */
class WorldHostService {
  private ws: WebSocket | null = null
  private connected = false
  private connecting: Promise<boolean> | null = null
  private brokerIndex = 0
  private packetId = 10
  private pingTimer: NodeJS.Timeout | null = null
  private rxBuf: Buffer = Buffer.alloc(0)
  private clientId = `obs_wh_${crypto.randomBytes(6).toString('hex')}`
  private activeSubscriptions = new Set<string>()

  // Host state
  private activeHost: HostedWorldInfo | null = null
  private hostLanPort = 0
  private hostConns = new Map<string, HostConnState>()
  private onHostChanged: ((host: HostedWorldInfo | null) => void) | null = null

  // Client join proxy state
  private clientProxy: ClientProxyState | null = null
  private lastJoinedDirect: { address: string; roomCode: string } | null = null

  public setHostChangeListener(fn: (host: HostedWorldInfo | null) => void): void {
    this.onHostChanged = fn
  }

  public getActiveHost(): HostedWorldInfo | null {
    if (!this.activeHost) return null
    return { ...this.activeHost, connectedPeers: this.hostConns.size }
  }

  public getActiveClientProxy(): { roomCode: string; localPort: number } | null {
    if (!this.clientProxy) return null
    return { roomCode: this.clientProxy.roomCode, localPort: this.clientProxy.localPort }
  }

  public getLastJoinedDirect(): { address: string; roomCode: string } | null {
    return this.lastJoinedDirect
  }

  public async startHosting(params: {
    lanPort: number
    worldName: string
    visibility: 'friends' | 'public'
    hostUsername: string
    mcVersion: string
  }): Promise<{ ok: boolean; host?: HostedWorldInfo; error?: string }> {
    const port = Math.floor(params.lanPort)
    if (!Number.isFinite(port) || port < 1024 || port > 65535) {
      return { ok: false, error: 'Porta LAN non valida (deve essere tra 1024 e 65535).' }
    }

    // Reuse existing session if already hosting on same port
    if (this.activeHost && this.hostLanPort === port) {
      return { ok: true, host: this.getActiveHost()! }
    }

    this.stopHosting()

    const connected = await this.ensureConnected()
    if (!connected) {
      return {
        ok: false,
        error: 'Impossibile connettersi al relay Obsidian World Host (controlla la connessione internet).'
      }
    }

    const roomCode = generateRoomCode()
    this.hostLanPort = port

    // Subscribe to all client-to-host streams for this room
    this.subscribe(`${WH_PREFIX}${roomCode}/+/c2s`)

    const hostInfo: HostedWorldInfo = {
      roomCode,
      worldName: (params.worldName || 'Mondo Singleplayer').trim().slice(0, 48),
      hostUsername: params.hostUsername,
      mcVersion: params.mcVersion,
      directAddress: null,
      visibility: params.visibility === 'public' ? 'public' : 'friends',
      lanPort: port,
      connectedPeers: 0,
      startedAt: Date.now()
    }
    this.activeHost = hostInfo
    this.onHostChanged?.(this.getActiveHost())

    // Run UPnP direct port discovery in background (optional bonus for vanilla clients)
    void tryUpnpDirectPort(port).then((directAddr) => {
      if (directAddr && this.activeHost && this.activeHost.roomCode === roomCode) {
        this.activeHost = { ...this.activeHost, directAddress: directAddr }
        this.onHostChanged?.(this.getActiveHost())
      }
    })

    return { ok: true, host: this.getActiveHost()! }
  }

  public stopHosting(): void {
    if (this.activeHost) {
      this.unsubscribe(`${WH_PREFIX}${this.activeHost.roomCode}/+/c2s`)
    }
    for (const [connId, st] of this.hostConns.entries()) {
      try {
        if (this.activeHost) {
          this.publishBinary(
            `${WH_PREFIX}${this.activeHost.roomCode}/${connId}/s2c`,
            packFrame(OP_CLOSE, st.outSeq++)
          )
        }
        st.socket.destroy()
      } catch {
        // ignore
      }
    }
    this.hostConns.clear()
    this.hostLanPort = 0
    const hadHost = this.activeHost !== null
    this.activeHost = null
    if (hadHost) {
      this.onHostChanged?.(null)
    }
  }

  public async prepareJoinRoom(params: {
    roomCode: string
    directAddress?: string | null
  }): Promise<{ ok: boolean; connectAddress?: string; mode?: 'direct' | 'obsidian-relay'; error?: string }> {
    const cleanCode = params.roomCode.trim().toUpperCase()
    if (!cleanCode) {
      return { ok: false, error: 'Codice stanza Obsidian mancante.' }
    }

    // 1. Try direct address first if provided (zero-relay latency!)
    if (params.directAddress && params.directAddress.includes(':')) {
      const cleanDirect = params.directAddress.trim()
      const reachable = await probeTcpReachable(cleanDirect, 1300)
      if (reachable) {
        this.lastJoinedDirect = { address: cleanDirect.toLowerCase(), roomCode: cleanCode }
        return { ok: true, connectAddress: cleanDirect, mode: 'direct' }
      }
    }

    // 2. Fall back to Obsidian Built-in Relay (100% CGNAT-safe!)
    const ok = await this.ensureConnected()
    if (!ok) {
      return { ok: false, error: 'Impossibile collegarsi al relay Obsidian World Host.' }
    }

    // Reuse existing local proxy if already pointing at the same room
    if (this.clientProxy && this.clientProxy.roomCode === cleanCode) {
      return {
        ok: true,
        connectAddress: `127.0.0.1:${this.clientProxy.localPort}`,
        mode: 'obsidian-relay'
      }
    }

    this.closeClientProxy()

    const conns = new Map<string, { socket: net.Socket; outSeq: number; s2cTopic: string }>()
    const server = net.createServer((socket) => {
      socket.setNoDelay(true)
      const connId = crypto.randomBytes(4).toString('hex')
      const c2sTopic = `${WH_PREFIX}${cleanCode}/${connId}/c2s`
      const s2cTopic = `${WH_PREFIX}${cleanCode}/${connId}/s2c`
      const state = { socket, outSeq: 1, s2cTopic }
      conns.set(connId, state)

      this.subscribe(s2cTopic)
      this.publishBinary(c2sTopic, packFrame(OP_OPEN, 0))

      socket.on('data', (chunk: Buffer) => {
        for (let off = 0; off < chunk.length; off += MAX_CHUNK_BYTES) {
          const slice = chunk.subarray(off, Math.min(chunk.length, off + MAX_CHUNK_BYTES))
          this.publishBinary(c2sTopic, packFrame(OP_DATA, state.outSeq++, slice))
        }
      })

      const cleanup = () => {
        if (!conns.has(connId)) return
        conns.delete(connId)
        this.publishBinary(c2sTopic, packFrame(OP_CLOSE, state.outSeq++))
        this.unsubscribe(s2cTopic)
      }
      socket.on('close', cleanup)
      socket.on('error', cleanup)
    })

    const localPort = await new Promise<number>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address()
        if (addr && typeof addr === 'object') resolve(addr.port)
        else reject(new Error('Porta proxy locale non assegnata'))
      })
    })

    this.clientProxy = { roomCode: cleanCode, server, localPort, conns }
    return {
      ok: true,
      connectAddress: `127.0.0.1:${localPort}`,
      mode: 'obsidian-relay'
    }
  }

  public closeClientProxy(): void {
    if (!this.clientProxy) return
    for (const c of this.clientProxy.conns.values()) {
      try {
        this.unsubscribe(c.s2cTopic)
        c.socket.destroy()
      } catch {
        // ignore
      }
    }
    try {
      this.clientProxy.server.close()
    } catch {
      // ignore
    }
    this.clientProxy = null
    this.lastJoinedDirect = null
  }

  public stopAll(): void {
    this.stopHosting()
    this.closeClientProxy()
    this.lastJoinedDirect = null
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
    if (this.ws) {
      try {
        this.ws.close()
      } catch {
        // ignore
      }
      this.ws = null
    }
    this.connected = false
  }

  private async ensureConnected(): Promise<boolean> {
    if (this.connected && this.ws && this.ws.readyState === WebSocket.OPEN) return true
    if (this.connecting) return this.connecting

    this.connecting = new Promise<boolean>((resolve) => {
      const attempt = (idx: number) => {
        if (idx >= BROKERS.length) {
          this.connecting = null
          resolve(false)
          return
        }
        const url = BROKERS[(this.brokerIndex + idx) % BROKERS.length]
        this.rxBuf = Buffer.alloc(0)
        let settled = false

        const ws = new WebSocket(url, ['mqtt'], { handshakeTimeout: 6000 })
        this.ws = ws

        const timer = setTimeout(() => {
          if (settled) return
          settled = true
          try {
            ws.terminate()
          } catch {
            // ignore
          }
          attempt(idx + 1)
        }, 6500)

        ws.on('open', () => {
          try {
            ws.send(buildConnect(this.clientId))
          } catch {
            ws.close()
          }
        })

        ws.on('message', (data: WebSocket.RawData) => {
          const chunk = Buffer.isBuffer(data)
            ? data
            : Array.isArray(data)
              ? Buffer.concat(data)
              : Buffer.from(data)
          this.rxBuf = Buffer.concat([this.rxBuf, chunk])
          const gotConnack = this.processRxBuffer()
          if (gotConnack && !settled) {
            settled = true
            clearTimeout(timer)
            this.brokerIndex = (this.brokerIndex + idx) % BROKERS.length
            this.connecting = null
            resolve(true)
          }
        })

        ws.on('close', () => {
          this.connected = false
          if (!settled) {
            settled = true
            clearTimeout(timer)
            attempt(idx + 1)
          }
        })

        ws.on('error', () => {
          this.connected = false
          if (!settled) {
            settled = true
            clearTimeout(timer)
            attempt(idx + 1)
          }
        })
      }

      attempt(0)
    })

    return this.connecting
  }

  private subscribe(topicFilter: string): void {
    this.activeSubscriptions.add(topicFilter)
    if (this.ws && this.connected) {
      try {
        this.ws.send(buildSubscribe(this.packetId++, topicFilter))
      } catch {
        // ignore
      }
    }
  }

  private unsubscribe(topicFilter: string): void {
    this.activeSubscriptions.delete(topicFilter)
    if (this.ws && this.connected) {
      try {
        this.ws.send(buildUnsubscribe(this.packetId++, topicFilter))
      } catch {
        // ignore
      }
    }
  }

  private publishBinary(topic: string, payload: Buffer): void {
    if (!this.ws || !this.connected) return
    try {
      this.ws.send(buildBinaryPublish(topic, payload))
    } catch {
      // ignore
    }
  }

  private processRxBuffer(): boolean {
    let connackSeen = false
    while (this.rxBuf.length >= 2) {
      const headerByte = this.rxBuf[0]
      const packetType = (headerByte >> 4) & 0x0f
      let rem: { value: number; nextOffset: number } | null = null
      try {
        rem = decodeRemainingLength(this.rxBuf, 1)
      } catch {
        this.rxBuf = Buffer.alloc(0)
        return connackSeen
      }
      if (!rem) return connackSeen

      const totalLen = rem.nextOffset + rem.value
      if (this.rxBuf.length < totalLen) return connackSeen

      const body = this.rxBuf.subarray(rem.nextOffset, totalLen)
      this.rxBuf = this.rxBuf.subarray(totalLen)

      if (packetType === 2 && body.length >= 2 && body[1] === 0) {
        this.connected = true
        connackSeen = true
        for (const sub of this.activeSubscriptions) {
          try {
            this.ws?.send(buildSubscribe(this.packetId++, sub))
          } catch {
            // ignore
          }
        }
        if (this.pingTimer) clearInterval(this.pingTimer)
        this.pingTimer = setInterval(() => {
          if (this.ws && this.connected) {
            try {
              this.ws.send(Buffer.from([0xc0, 0x00]))
            } catch {
              // ignore
            }
          }
        }, 25_000)
      } else if (packetType === 3) {
        this.handlePublish(headerByte, body)
      }
    }
    return connackSeen
  }

  private handlePublish(headerByte: number, body: Buffer): void {
    if (body.length < 2) return
    const topicLen = body.readUInt16BE(0)
    let pos = 2 + topicLen
    if (pos > body.length) return
    const topic = body.subarray(2, pos).toString('utf8')

    const qos = (headerByte >> 1) & 0x03
    if (qos > 0) pos += 2
    if (pos >= body.length || !topic.startsWith(WH_PREFIX)) return

    const parts = topic.slice(WH_PREFIX.length).split('/')
    if (parts.length !== 3) return
    const [roomCode, connId, dir] = parts
    const payload = body.subarray(pos)
    if (payload.length < 5) return
    const op = payload[0]
    const data = payload.subarray(5)

    // Host receiving Client -> Server data
    if (dir === 'c2s' && this.activeHost && this.activeHost.roomCode === roomCode && this.hostLanPort > 0) {
      if (op === OP_CLOSE) {
        const existing = this.hostConns.get(connId)
        if (existing) {
          this.hostConns.delete(connId)
          existing.socket.destroy()
          this.onHostChanged?.(this.getActiveHost())
        }
        return
      }

      let st = this.hostConns.get(connId)
      if (!st) {
        const s2cTopic = `${WH_PREFIX}${roomCode}/${connId}/s2c`
        const sock = net.createConnection({ host: '127.0.0.1', port: this.hostLanPort })
        sock.setNoDelay(true)
        st = { socket: sock, outSeq: 1, lastActivity: Date.now() }
        this.hostConns.set(connId, st)
        this.onHostChanged?.(this.getActiveHost())

        const stateRef = st
        sock.on('data', (chunk: Buffer) => {
          stateRef.lastActivity = Date.now()
          for (let off = 0; off < chunk.length; off += MAX_CHUNK_BYTES) {
            const slice = chunk.subarray(off, Math.min(chunk.length, off + MAX_CHUNK_BYTES))
            this.publishBinary(s2cTopic, packFrame(OP_DATA, stateRef.outSeq++, slice))
          }
        })
        const closeHostSock = () => {
          if (!this.hostConns.has(connId)) return
          this.hostConns.delete(connId)
          this.publishBinary(s2cTopic, packFrame(OP_CLOSE, stateRef.outSeq++))
          this.onHostChanged?.(this.getActiveHost())
        }
        sock.on('close', closeHostSock)
        sock.on('error', closeHostSock)
      }

      if (op === OP_DATA && data.length > 0) {
        st.lastActivity = Date.now()
        try {
          st.socket.write(data)
        } catch {
          // ignore
        }
      }
      return
    }

    // Client Proxy receiving Server -> Client data
    if (dir === 's2c' && this.clientProxy && this.clientProxy.roomCode === roomCode) {
      const c = this.clientProxy.conns.get(connId)
      if (!c) return
      if (op === OP_CLOSE) {
        this.clientProxy.conns.delete(connId)
        this.unsubscribe(c.s2cTopic)
        c.socket.end()
        return
      }
      if (op === OP_DATA && data.length > 0) {
        try {
          c.socket.write(data)
        } catch {
          // ignore
        }
      }
    }
  }
}

export const worldHostService = new WorldHostService()
