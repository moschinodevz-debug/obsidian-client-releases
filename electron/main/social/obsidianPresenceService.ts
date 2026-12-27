import WebSocket from 'ws'
import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { app } from 'electron'
import type { Account, HostedWorldInfo, SkinModel } from '../../../src/types/client'

export interface NicknameClaim {
  username: string
  salt: string
  hash: string
  ownerDeviceId: string
  createdAt: number
  updatedAt: number
}

export interface ObsidianPeer {
  username: string
  uuid: string
  badge: string
  badgeColor: string
  logoColor?: string
  badgeId?: string | null
  nametagStyle?: 'minimal' | 'pill' | 'clean'
  mcVersion: string
  skinModel: SkinModel
  capeId: string | null
  wingsId: string | null
  haloId: string | null
  bandanaId: string | null
  petId: string | null
  auraId: string | null
  backId?: string | null
  suitId?: string | null
  companionId?: string | null
  trailId?: string | null
  killEffectId?: string | null
  animationPack?: string | null
  emoteId?: string | null
  emoteStartedAt?: number
  hasCustomSkin: boolean
  skinB64?: string
  activity?: string
  currentServer?: string | null
  hostingWorld?: HostedWorldInfo | null
  hostInvite?: { serverOrPort: string; timestamp: number } | null
  updatedAt: number
}

const BROKERS = [
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker.emqx.io:8084/mqtt'
]
const TOPIC_PREFIX = 'obsidian-mc-net/v1/peers/'
const CLAIM_TOPIC_PREFIX = 'obsidian-mc-net/v1/claims/'
const INBOX_TOPIC_PREFIX = 'obsidian-mc-net/v1/inbox/'
const REQ_TOPIC_PREFIX = 'obsidian-mc-net/v1/req/'
const ACC_TOPIC_PREFIX = 'obsidian-mc-net/v1/acc/'
const PARTY_TOPIC_PREFIX = 'obsidian-mc-net/v1/party/'
const PINV_TOPIC_PREFIX = 'obsidian-mc-net/v1/pinv/'
const VOICE_TOPIC_PREFIX = 'obsidian-mc-net/v1/voice/'
const CCG_SPOT_TOPIC_PREFIX = 'obsidian-mc-net/v1/ccg-spot/'
const CCG_TRADE_TOPIC_PREFIX = 'obsidian-mc-net/v1/ccg-trade/'
const CCG_SPOT_PRESENCE_PREFIX = 'obsidian-mc-net/v1/ccg-presence/'
const PRUNE_MS = 90 * 60 * 1000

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
    if (multiplier > 128 * 128 * 128) {
      throw new Error('Malformed MQTT remaining length')
    }
    multiplier *= 128
  } while ((encodedByte & 128) !== 0)
  return { value, nextOffset: pos }
}

function buildConnectPacket(clientId: string, willTopic?: string): Buffer {
  const protoName = encodeMqttString('MQTT')
  const level = Buffer.from([4]) // MQTT 3.1.1
  const hasWill = Boolean(willTopic)
  const flags = Buffer.from([hasWill ? 0x26 : 0x02]) // CleanSession=1, WillFlag=1, WillRetain=1
  const keepAlive = Buffer.alloc(2)
  keepAlive.writeUInt16BE(60, 0)

  const parts: Buffer[] = [encodeMqttString(clientId)]
  if (hasWill && willTopic) {
    parts.push(encodeMqttString(willTopic))
    parts.push(encodeMqttString('')) // empty retained payload clears peer on disconnect
  }

  const varHeader = Buffer.concat([protoName, level, flags, keepAlive])
  const payload = Buffer.concat(parts)
  const body = Buffer.concat([varHeader, payload])
  return Buffer.concat([Buffer.from([0x10]), encodeRemainingLength(body.length), body])
}

function buildSubscribePacket(packetId: number, topicFilter: string): Buffer {
  const pid = Buffer.alloc(2)
  pid.writeUInt16BE(packetId & 0xffff, 0)
  const body = Buffer.concat([pid, encodeMqttString(topicFilter), Buffer.from([0x00])])
  return Buffer.concat([Buffer.from([0x82]), encodeRemainingLength(body.length), body])
}

function buildUnsubscribePacket(packetId: number, topicFilter: string): Buffer {
  const pid = Buffer.alloc(2)
  pid.writeUInt16BE(packetId & 0xffff, 0)
  const body = Buffer.concat([pid, encodeMqttString(topicFilter)])
  return Buffer.concat([Buffer.from([0xa2]), encodeRemainingLength(body.length), body])
}

function buildPublishPacket(topic: string, payloadStr: string, retain: boolean): Buffer {
  const headerByte = retain ? 0x31 : 0x30
  const topicBuf = encodeMqttString(topic)
  const msgBuf = Buffer.from(payloadStr, 'utf8')
  const body = Buffer.concat([topicBuf, msgBuf])
  return Buffer.concat([Buffer.from([headerByte]), encodeRemainingLength(body.length), body])
}

class ObsidianPresenceService {
  private ws: WebSocket | null = null
  private connected = false
  private stopped = true
  private brokerIndex = 0
  private consecutivePrimaryFailures = 0
  private retryDelayMs = 2000
  private pingTimer: NodeJS.Timeout | null = null
  private reconnectTimer: NodeJS.Timeout | null = null
  private refreshTimer: NodeJS.Timeout | null = null
  private rxBuf: Buffer = Buffer.alloc(0)
  private clientId = `obsidian_${crypto.randomBytes(6).toString('hex')}`
  private peers = new Map<string, ObsidianPeer>()
  private claims = new Map<string, NicknameClaim>()
  private pendingClaims = new Map<string, NicknameClaim>()
  private localDeviceId: string | null = null
  private localPeer: ObsidianPeer | null = null
  private subscribedInboxUser: string | null = null
  private customTopics = new Set<string>()
  private packetCounter = 10
  private socialListeners: Array<(topic: string, payload: string) => void> = []

  public subscribeTopic(topicFilter: string): void {
    const filter = topicFilter.trim()
    if (!filter) return
    this.customTopics.add(filter)
    if (this.ws && this.connected) {
      try {
        this.ws.send(buildSubscribePacket(this.packetCounter++, filter))
      } catch {
        // ignore
      }
    }
  }

  public unsubscribeTopic(topicFilter: string): void {
    const filter = topicFilter.trim()
    if (!filter) return
    this.customTopics.delete(filter)
    if (this.ws && this.connected) {
      try {
        this.ws.send(buildUnsubscribePacket(this.packetCounter++, filter))
      } catch {
        // ignore
      }
    }
  }

  public onSocialTopicMessage(listener: (topic: string, payload: string) => void): () => void {
    this.socialListeners.push(listener)
    return () => {
      this.socialListeners = this.socialListeners.filter((l) => l !== listener)
    }
  }

  public publishRaw(topic: string, payload: string, retain = false): boolean {
    if (!this.ws || !this.connected) return false
    try {
      this.ws.send(buildPublishPacket(topic, payload, retain))
      return true
    } catch {
      return false
    }
  }

  private ensureInboxSubscribed(username: string): void {
    const clean = username.trim().toLowerCase()
    if (!clean) return
    const prev = this.subscribedInboxUser
    this.subscribedInboxUser = clean
    if (this.ws && this.connected) {
      try {
        if (prev && prev !== clean) {
          this.ws.send(buildUnsubscribePacket(this.packetCounter++, `${INBOX_TOPIC_PREFIX}${prev}`))
          this.ws.send(buildUnsubscribePacket(this.packetCounter++, `${REQ_TOPIC_PREFIX}${prev}/+`))
          this.ws.send(buildUnsubscribePacket(this.packetCounter++, `${ACC_TOPIC_PREFIX}${prev}/+`))
          this.ws.send(buildUnsubscribePacket(this.packetCounter++, `${PINV_TOPIC_PREFIX}${prev}/+`))
          this.ws.send(buildUnsubscribePacket(this.packetCounter++, `${CCG_TRADE_TOPIC_PREFIX}${prev}`))
        }
        this.ws.send(buildSubscribePacket(this.packetCounter++, `${INBOX_TOPIC_PREFIX}${clean}`))
        this.ws.send(buildSubscribePacket(this.packetCounter++, `${REQ_TOPIC_PREFIX}${clean}/+`))
        this.ws.send(buildSubscribePacket(this.packetCounter++, `${ACC_TOPIC_PREFIX}${clean}/+`))
        this.ws.send(buildSubscribePacket(this.packetCounter++, `${PINV_TOPIC_PREFIX}${clean}/+`))
        this.ws.send(buildSubscribePacket(this.packetCounter++, `${CCG_TRADE_TOPIC_PREFIX}${clean}`))
      } catch {
        // ignore
      }
    }
  }

  public getLocalDeviceId(): string {
    if (this.localDeviceId) return this.localDeviceId
    try {
      const filePath = path.join(app.getPath('userData'), 'obsidian-device-id.json')
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as { deviceId?: string }
        if (parsed?.deviceId && typeof parsed.deviceId === 'string' && parsed.deviceId.length >= 16) {
          this.localDeviceId = parsed.deviceId
          return this.localDeviceId
        }
      }
      const generated = crypto.randomBytes(16).toString('hex')
      fs.mkdirSync(path.dirname(filePath), { recursive: true })
      fs.writeFileSync(filePath, JSON.stringify({ deviceId: generated, createdAt: Date.now() }), 'utf-8')
      this.localDeviceId = generated
      return generated
    } catch {
      this.localDeviceId = crypto.randomBytes(16).toString('hex')
      return this.localDeviceId
    }
  }

  public getClaim(username: string): NicknameClaim | null {
    const key = username.trim().toLowerCase()
    if (!key) return null
    return this.claims.get(key) ?? null
  }

  public publishClaim(claim: NicknameClaim): void {
    const key = claim.username.trim().toLowerCase()
    if (!key) return
    const normalized: NicknameClaim = {
      ...claim,
      username: claim.username.trim(),
      updatedAt: Date.now()
    }
    this.claims.set(key, normalized)
    if (this.ws && this.connected) {
      try {
        this.ws.send(buildPublishPacket(`${CLAIM_TOPIC_PREFIX}${key}`, JSON.stringify(normalized), true))
        this.pendingClaims.delete(key)
      } catch {
        this.pendingClaims.set(key, normalized)
      }
    } else {
      this.pendingClaims.set(key, normalized)
    }
  }

  public start(): void {
    if (!this.stopped) return
    this.stopped = false
    this.connect()
    if (!this.refreshTimer) {
      this.refreshTimer = setInterval(() => {
        this.pruneStale()
        if (this.connected && this.localPeer) {
          this.publishLocalPeer(this.localPeer)
        }
      }, 15 * 60 * 1000)
    }
  }

  public stop(): void {
    this.stopped = true
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer)
      this.refreshTimer = null
    }
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
    if (this.ws && this.connected && this.localPeer) {
      try {
        const topic = `${TOPIC_PREFIX}${this.localPeer.username.toLowerCase()}`
        this.ws.send(buildPublishPacket(topic, '', true))
        this.ws.send(Buffer.from([0xe0, 0x00])) // DISCONNECT
      } catch {
        // ignore
      }
    }
    this.connected = false
    if (this.ws) {
      try {
        this.ws.close()
      } catch {
        // ignore
      }
      this.ws = null
    }
  }

  public isConnected(): boolean {
    return this.connected
  }

  public getActiveBrokerUrl(): string {
    return BROKERS[this.brokerIndex % BROKERS.length]
  }

  public announceLocalAccount(account: Account, mcVersion: string): void {
    const cleanName = account.username.trim()
    if (!cleanName) return

    let skinB64: string | undefined
    let hasCustomSkin = false
    if (account.skinDataUrl && account.skinDataUrl.startsWith('data:image/png;base64,')) {
      const b64 = account.skinDataUrl.slice('data:image/png;base64,'.length)
      // Keep MQTT payload lightweight (typical 64x64 MC skin is 1–5 KB)
      if (Buffer.byteLength(b64, 'base64') <= 24 * 1024) {
        skinB64 = b64
        hasCustomSkin = true
      }
    }

    const logoColorHexMap: Record<string, string> = {
      purple: '#A855F7',
      admin: '#EF4444',
      agent: '#D946EF',
      tester: '#FACC15',
      support: '#06B6D4',
      emerald: '#10B981',
      chroma: '#C084FC',
      none: '#FFFFFF'
    }
    const logoColor = account.cosmetics?.logoColor ?? 'purple'
    const badgeId = account.cosmetics?.badgeId ?? null
    const nametagStyle = account.cosmetics?.nametagStyle ?? 'minimal'

    const peer: ObsidianPeer = {
      username: cleanName,
      uuid: account.uuid,
      badge: 'OBSIDIAN',
      badgeColor: logoColorHexMap[logoColor] ?? '#A855F7',
      logoColor,
      badgeId,
      nametagStyle,
      mcVersion,
      skinModel: account.skinModel,
      capeId: account.cosmetics?.capeId ?? null,
      wingsId: account.cosmetics?.wingsId ?? null,
      haloId: account.cosmetics?.haloId ?? null,
      bandanaId: account.cosmetics?.bandanaId ?? null,
      petId: account.cosmetics?.petId ?? null,
      auraId: account.cosmetics?.auraId ?? null,
      backId: account.cosmetics?.backId ?? null,
      suitId: account.cosmetics?.suitId ?? null,
      companionId: account.cosmetics?.companionId ?? null,
      trailId: account.cosmetics?.trailId ?? null,
      killEffectId: account.cosmetics?.killEffectId ?? null,
      animationPack: account.cosmetics?.animationPack ?? 'default',
      emoteId: this.localPeer?.emoteId ?? null,
      emoteStartedAt: this.localPeer?.emoteStartedAt ?? 0,
      hasCustomSkin,
      skinB64,
      activity: this.localPeer?.activity ?? 'Nel Launcher',
      currentServer: this.localPeer?.currentServer ?? null,
      hostingWorld: this.localPeer?.hostingWorld ?? null,
      updatedAt: Date.now()
    }

    const prevName = this.localPeer?.username.toLowerCase()
    const nextName = cleanName.toLowerCase()
    if (prevName && prevName !== nextName && this.connected && this.ws) {
      try {
        this.ws.send(buildPublishPacket(`${TOPIC_PREFIX}${prevName}`, '', true))
      } catch {
        // ignore
      }
      this.peers.delete(prevName)
    }

    this.localPeer = peer
    this.peers.set(nextName, peer)
    this.ensureInboxSubscribed(nextName)

    if (this.connected) {
      this.publishLocalPeer(peer)
    }
  }

  public setLocalActivity(activity: string, currentServer: string | null = null): void {
    if (!this.localPeer) return
    const cleanAct = activity.trim().slice(0, 64) || 'Nel Launcher'
    const cleanSrv = currentServer ? currentServer.trim().slice(0, 80) : null
    if (this.localPeer.activity === cleanAct && this.localPeer.currentServer === cleanSrv) return
    this.localPeer = {
      ...this.localPeer,
      activity: cleanAct,
      currentServer: cleanSrv,
      updatedAt: Date.now()
    }
    this.peers.set(this.localPeer.username.toLowerCase(), this.localPeer)
    if (this.connected) {
      this.publishLocalPeer(this.localPeer)
    }
  }

  public setLocalHostingWorld(host: HostedWorldInfo | null): void {
    if (!this.localPeer) return
    this.localPeer = {
      ...this.localPeer,
      hostingWorld: host,
      activity: host ? `Hostando ${host.worldName}` : 'Nel Menu',
      updatedAt: Date.now()
    }
    this.peers.set(this.localPeer.username.toLowerCase(), this.localPeer)
    if (this.connected) {
      this.publishLocalPeer(this.localPeer)
    }
  }

  public triggerLocalEmote(emoteId: string | null): void {
    if (!this.localPeer) return
    const clean = emoteId && emoteId.trim().length > 0 ? emoteId.trim() : null
    this.localPeer = {
      ...this.localPeer,
      emoteId: clean,
      emoteStartedAt: clean ? Date.now() : 0,
      updatedAt: Date.now()
    }
    this.peers.set(this.localPeer.username.toLowerCase(), this.localPeer)
    if (this.connected) {
      this.publishLocalPeer(this.localPeer)
    }
  }

  public triggerHostInvite(serverOrPort: string): void {
    if (!this.localPeer) return
    const clean = serverOrPort.trim().slice(0, 80)
    if (!clean) return
    this.localPeer = {
      ...this.localPeer,
      hostInvite: { serverOrPort: clean, timestamp: Date.now() },
      updatedAt: Date.now()
    }
    this.peers.set(this.localPeer.username.toLowerCase(), this.localPeer)
    if (this.connected) {
      this.publishLocalPeer(this.localPeer)
    }
  }

  public getRecentInvites(): Array<{ username: string; serverOrPort: string; timestamp: number }> {
    this.pruneStale()
    const cutoff = Date.now() - 45_000
    const localName = this.localPeer?.username.toLowerCase()
    const out: Array<{ username: string; serverOrPort: string; timestamp: number }> = []
    for (const p of this.peers.values()) {
      if (localName && p.username.toLowerCase() === localName) continue
      if (p.hostInvite && p.hostInvite.serverOrPort && p.hostInvite.timestamp >= cutoff) {
        out.push({
          username: p.username,
          serverOrPort: p.hostInvite.serverOrPort,
          timestamp: p.hostInvite.timestamp
        })
      }
    }
    return out
  }

  public getLocalPeer(): ObsidianPeer | null {
    return this.localPeer
  }

  public getPeer(username: string): ObsidianPeer | null {
    this.pruneStale()
    return this.peers.get(username.toLowerCase()) ?? null
  }

  public getOnlinePeers(): ObsidianPeer[] {
    this.pruneStale()
    return Array.from(this.peers.values())
  }

  public getOnlineCount(): number {
    this.pruneStale()
    return this.peers.size
  }

  private pruneStale(): void {
    const cutoff = Date.now() - PRUNE_MS
    for (const [k, peer] of this.peers.entries()) {
      if (this.localPeer && k === this.localPeer.username.toLowerCase()) continue
      if (peer.updatedAt < cutoff) {
        this.peers.delete(k)
      }
    }
  }

  private publishLocalPeer(peer: ObsidianPeer): void {
    if (!this.ws || !this.connected) return
    try {
      const topic = `${TOPIC_PREFIX}${peer.username.toLowerCase()}`
      const updated: ObsidianPeer = { ...peer, updatedAt: Date.now() }
      this.ws.send(buildPublishPacket(topic, JSON.stringify(updated), true))
    } catch {
      // ignore transient socket error
    }
  }

  private connect(): void {
    if (this.stopped) return
    const url = BROKERS[this.brokerIndex % BROKERS.length]
    this.rxBuf = Buffer.alloc(0)

    try {
      const ws = new WebSocket(url, ['mqtt'], { handshakeTimeout: 8000 })
      this.ws = ws

      ws.on('open', () => {
        const willTopic = this.localPeer
          ? `${TOPIC_PREFIX}${this.localPeer.username.toLowerCase()}`
          : undefined
        try {
          ws.send(buildConnectPacket(this.clientId, willTopic))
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
        this.processRxBuffer()
      })

      ws.on('close', () => {
        this.handleDisconnect()
      })

      ws.on('error', () => {
        this.handleDisconnect()
      })
    } catch {
      this.handleDisconnect()
    }
  }

  private handleDisconnect(): void {
    this.connected = false
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
    if (this.ws) {
      try {
        this.ws.removeAllListeners()
        this.ws.terminate()
      } catch {
        // ignore
      }
      this.ws = null
    }
    if (this.stopped || this.reconnectTimer) return

    if (this.brokerIndex === 0) {
      this.consecutivePrimaryFailures++
      if (this.consecutivePrimaryFailures >= 3) {
        this.brokerIndex = 1
      }
    } else {
      this.brokerIndex = 0
      this.consecutivePrimaryFailures = 0
    }
    const delay = this.retryDelayMs
    this.retryDelayMs = Math.min(30_000, this.retryDelayMs * 2)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.connect()
    }, delay)
  }

  private processRxBuffer(): void {
    while (this.rxBuf.length >= 2) {
      const headerByte = this.rxBuf[0]
      const packetType = (headerByte >> 4) & 0x0f
      let rem: { value: number; nextOffset: number } | null = null
      try {
        rem = decodeRemainingLength(this.rxBuf, 1)
      } catch {
        this.rxBuf = Buffer.alloc(0)
        return
      }
      if (!rem) return

      const totalLen = rem.nextOffset + rem.value
      if (this.rxBuf.length < totalLen) return

      const body = this.rxBuf.subarray(rem.nextOffset, totalLen)
      this.rxBuf = this.rxBuf.subarray(totalLen)

      if (packetType === 2 && body.length >= 2 && body[1] === 0) {
        // CONNACK accepted
        this.connected = true
        this.retryDelayMs = 2000
        if (this.brokerIndex === 0) {
          this.consecutivePrimaryFailures = 0
        }
        try {
          this.ws?.send(buildSubscribePacket(1, `${TOPIC_PREFIX}+`))
          this.ws?.send(buildSubscribePacket(2, `${CLAIM_TOPIC_PREFIX}+`))
          if (this.subscribedInboxUser) {
            this.ws?.send(buildSubscribePacket(this.packetCounter++, `${INBOX_TOPIC_PREFIX}${this.subscribedInboxUser}`))
            this.ws?.send(buildSubscribePacket(this.packetCounter++, `${REQ_TOPIC_PREFIX}${this.subscribedInboxUser}/+`))
            this.ws?.send(buildSubscribePacket(this.packetCounter++, `${ACC_TOPIC_PREFIX}${this.subscribedInboxUser}/+`))
            this.ws?.send(buildSubscribePacket(this.packetCounter++, `${PINV_TOPIC_PREFIX}${this.subscribedInboxUser}/+`))
            this.ws?.send(buildSubscribePacket(this.packetCounter++, `${CCG_TRADE_TOPIC_PREFIX}${this.subscribedInboxUser}`))
          }
          for (const extra of this.customTopics) {
            this.ws?.send(buildSubscribePacket(this.packetCounter++, extra))
          }
        } catch {
          // ignore
        }
        if (this.localPeer) {
          this.publishLocalPeer(this.localPeer)
        }
        if (this.pendingClaims.size > 0) {
          for (const [ckey, claim] of Array.from(this.pendingClaims.entries())) {
            try {
              this.ws?.send(buildPublishPacket(`${CLAIM_TOPIC_PREFIX}${ckey}`, JSON.stringify(claim), true))
              this.pendingClaims.delete(ckey)
            } catch {
              // keep pending
            }
          }
        }
        if (this.pingTimer) clearInterval(this.pingTimer)
        this.pingTimer = setInterval(() => {
          if (this.ws && this.connected) {
            try {
              this.ws.send(Buffer.from([0xc0, 0x00])) // PINGREQ
            } catch {
              // ignore
            }
          }
        }, 25_000)
      } else if (packetType === 3) {
        // PUBLISH
        this.handlePublish(headerByte, body)
      }
    }
  }

  private handlePublish(headerByte: number, body: Buffer): void {
    if (body.length < 2) return
    const topicLen = body.readUInt16BE(0)
    let pos = 2 + topicLen
    if (pos > body.length) return
    const topic = body.subarray(2, pos).toString('utf8')

    const qos = (headerByte >> 1) & 0x03
    if (qos > 0) {
      pos += 2 // skip packet identifier
    }
    if (pos > body.length) return

    if (
      topic.startsWith(INBOX_TOPIC_PREFIX) ||
      topic.startsWith(REQ_TOPIC_PREFIX) ||
      topic.startsWith(ACC_TOPIC_PREFIX) ||
      topic.startsWith(PARTY_TOPIC_PREFIX) ||
      topic.startsWith(PINV_TOPIC_PREFIX) ||
      topic.startsWith(VOICE_TOPIC_PREFIX) ||
      topic.startsWith(CCG_SPOT_TOPIC_PREFIX) ||
      topic.startsWith(CCG_TRADE_TOPIC_PREFIX) ||
      topic.startsWith(CCG_SPOT_PRESENCE_PREFIX)
    ) {
      const payloadText = body.subarray(pos).toString('utf8').trim()
      for (const listener of this.socialListeners) {
        try {
          listener(topic, payloadText)
        } catch {
          // ignore
        }
      }
      return
    }

    if (topic.startsWith(CLAIM_TOPIC_PREFIX)) {
      const claimKey = topic.slice(CLAIM_TOPIC_PREFIX.length).toLowerCase()
      if (!claimKey) return
      const payloadText = body.subarray(pos).toString('utf8').trim()
      if (!payloadText) {
        this.claims.delete(claimKey)
        return
      }
      try {
        const parsed = JSON.parse(payloadText) as NicknameClaim
        if (
          parsed &&
          typeof parsed.username === 'string' &&
          typeof parsed.salt === 'string' &&
          typeof parsed.hash === 'string' &&
          typeof parsed.ownerDeviceId === 'string'
        ) {
          this.claims.set(claimKey, parsed)
        }
      } catch {
        // ignore malformed claim JSON
      }
      return
    }

    const key = topic.startsWith(TOPIC_PREFIX) ? topic.slice(TOPIC_PREFIX.length).toLowerCase() : ''
    if (!key) return

    const payloadText = body.subarray(pos).toString('utf8').trim()
    if (!payloadText) {
      if (!this.localPeer || this.localPeer.username.toLowerCase() !== key) {
        this.peers.delete(key)
      }
      return
    }

    if (this.localPeer && this.localPeer.username.toLowerCase() === key) {
      return
    }

    try {
      const parsed = JSON.parse(payloadText) as ObsidianPeer
      if (!parsed || typeof parsed.username !== 'string') return
      this.peers.set(key, {
        ...parsed,
        updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now()
      })
    } catch {
      // ignore malformed peer JSON
    }
  }
}

export const obsidianPresenceService = new ObsidianPresenceService()
