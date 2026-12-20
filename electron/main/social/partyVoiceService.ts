import crypto from 'crypto'
import dgram from 'dgram'
import WebSocket from 'ws'
import type {
  PartyInvite,
  PartyMember,
  PartySnapshot,
  VoiceSettings
} from '../../../src/types/client'
import { obsidianPresenceService } from './obsidianPresenceService'
import { worldHostService } from './worldHostService'
import { configManager } from '../store/configManager'

const INBOX_PREFIX = 'obsidian-mc-net/v1/inbox/'
const PARTY_PREFIX = 'obsidian-mc-net/v1/party/'
const PINV_PREFIX = 'obsidian-mc-net/v1/pinv/'
const VOICE_PREFIX = 'obsidian-mc-net/v1/voice/'
const VBIN_PREFIX = 'obsidian-mc-net/v2/vbin/'
const VOICE_BROKERS = [
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://broker.emqx.io:8084/mqtt'
]
const VOICE_UDP_PORT = 25587
const UDP_OP_HELLO = 0x01
const UDP_OP_TX = 0x02
const UDP_OP_RX = 0x03

function mqttEncStr(s: string): Buffer {
  const b = Buffer.from(s, 'utf8')
  const len = Buffer.alloc(2)
  len.writeUInt16BE(b.length, 0)
  return Buffer.concat([len, b])
}

function mqttEncLen(n: number): Buffer {
  const out: number[] = []
  let x = n
  do {
    let eb = x % 128
    x = Math.floor(x / 128)
    if (x > 0) eb |= 128
    out.push(eb)
  } while (x > 0)
  return Buffer.from(out)
}

function mqttDecLen(buf: Buffer, offset: number): { value: number; next: number } | null {
  let mult = 1
  let val = 0
  let pos = offset
  let eb = 0
  do {
    if (pos >= buf.length) return null
    eb = buf[pos++]
    val += (eb & 127) * mult
    if (mult > 128 * 128 * 128) throw new Error('bad mqtt len')
    mult *= 128
  } while ((eb & 128) !== 0)
  return { value: val, next: pos }
}

function buildMqttConnect(clientId: string): Buffer {
  const body = Buffer.concat([mqttEncStr('MQTT'), Buffer.from([4, 0x02, 0x00, 30]), mqttEncStr(clientId)])
  return Buffer.concat([Buffer.from([0x10]), mqttEncLen(body.length), body])
}

function buildMqttSub(pid: number, filter: string): Buffer {
  const p = Buffer.alloc(2)
  p.writeUInt16BE(pid & 0xffff, 0)
  const body = Buffer.concat([p, mqttEncStr(filter), Buffer.from([0x00])])
  return Buffer.concat([Buffer.from([0x82]), mqttEncLen(body.length), body])
}

function buildMqttUnsub(pid: number, filter: string): Buffer {
  const p = Buffer.alloc(2)
  p.writeUInt16BE(pid & 0xffff, 0)
  const body = Buffer.concat([p, mqttEncStr(filter)])
  return Buffer.concat([Buffer.from([0xa2]), mqttEncLen(body.length), body])
}

function buildMqttPubBin(topic: string, payload: Buffer): Buffer {
  const body = Buffer.concat([mqttEncStr(topic), payload])
  return Buffer.concat([Buffer.from([0x30]), mqttEncLen(body.length), body])
}
const MAX_PARTY_SIZE = 4
const MEMBER_STALE_MS = 45_000
const PARTY_INVITE_TTL_MS = 5 * 60_000
const SPEAKER_STALE_MS = 4_500

export interface VoiceFramePacket {
  seq: number
  from: string
  x: number
  y: number
  z: number
  dim: string
  rms: number
  speaking: boolean
  codec?: string
  b64: string
  ts: number
}

export interface NearbySpeakerEntry {
  username: string
  x: number
  y: number
  z: number
  dim: string
  rms: number
  speaking: boolean
  updatedAt: number
}

class PartyVoiceService {
  private started = false
  private partyId: string | null = null
  private partyLeader: string | null = null
  private members = new Map<string, PartyMember>()
  private pendingInvites: PartyInvite[] = []
  private sentInvites: Array<{ username: string; timestamp: number }> = []
  private declinedPartyIds = new Set<string>()
  private subscribedPartyTopic: string | null = null
  private subscribedPartyVoiceTopic: string | null = null
  private subscribedVoiceTopic: string | null = null
  private recentVoiceDedup = new Map<string, number>()
  private partyHeartbeatTimer: NodeJS.Timeout | null = null
  private lastAutoReplyMs = 0
  private lastKnownMcUsername = ''

  private voiceSettings: VoiceSettings = {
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
  private rxSeq = 0
  private txFrames = 0
  private rxFrames = 0
  private lastVoiceChannel = 'singleplayer'
  private micTelemetry = {
    micStatus: 'idle',
    micName: 'default',
    availableMics: [] as string[],
    micLevel: 0,
    loopback: false
  }
  private voiceBuffer: VoiceFramePacket[] = []
  private speakers = new Map<string, NearbySpeakerEntry>()
  private lastWarpEvent: { from: string; server: string | null; roomCode: string | null; ts: number } | null = null
  private udpSocket: dgram.Socket | null = null
  private udpPeerPort = 0
  private udpPeerLastSeenMs = 0

  // Dedicated zero-JSON binary MQTT WebSocket strictly for voice (isolated from 24KB skin peers/ traffic)
  private voiceWs: WebSocket | null = null
  private voiceWsConnected = false
  private voiceWsStopped = true
  private voiceWsBrokerIdx = 0
  private voiceWsClientId = `obs_v_${crypto.randomBytes(5).toString('hex')}`
  private voiceWsSenderHash = crypto.randomBytes(4).readUInt32BE(0)
  private voiceWsRxBuf: Buffer = Buffer.alloc(0)
  private voiceWsPid = 10
  private voiceWsPingTimer: NodeJS.Timeout | null = null
  private voiceWsReconnectTimer: NodeJS.Timeout | null = null
  private voiceWsSubs = new Set<string>()
  private subscribedBinVoiceTopic: string | null = null
  private subscribedBinPartyVoiceTopic: string | null = null

  public start(): void {
    if (this.started) return
    this.started = true
    try {
      const saved = configManager.get<Partial<VoiceSettings>>('voiceSettings', {})
      if (saved && typeof saved === 'object') {
        this.voiceSettings = {
          ...this.voiceSettings,
          ...saved,
          loopback: false
        }
      }
    } catch {
      // keep defaults
    }
    this.startUdpBridge()
    this.voiceWsStopped = false
    this.connectVoiceWs()
    obsidianPresenceService.onSocialTopicMessage((topic, payload) => {
      this.handleMqttMessage(topic, payload)
    })
  }

  public stop(): void {
    this.voiceWsStopped = true
    if (this.voiceWsReconnectTimer) {
      clearTimeout(this.voiceWsReconnectTimer)
      this.voiceWsReconnectTimer = null
    }
    if (this.voiceWsPingTimer) {
      clearInterval(this.voiceWsPingTimer)
      this.voiceWsPingTimer = null
    }
    if (this.voiceWs) {
      try {
        this.voiceWs.removeAllListeners()
        this.voiceWs.close()
      } catch {
        // ignore
      }
      this.voiceWs = null
    }
    this.voiceWsConnected = false
    this.leaveParty()
    if (this.udpSocket) {
      try {
        this.udpSocket.close()
      } catch {
        // ignore
      }
      this.udpSocket = null
    }
    this.udpPeerPort = 0
  }

  private connectVoiceWs(): void {
    if (this.voiceWsStopped) return
    const url = VOICE_BROKERS[this.voiceWsBrokerIdx % VOICE_BROKERS.length]
    this.voiceWsRxBuf = Buffer.alloc(0)
    try {
      const ws = new WebSocket(url, ['mqtt'], { handshakeTimeout: 7000 })
      this.voiceWs = ws
      ws.on('open', () => {
        try {
          ws.send(buildMqttConnect(this.voiceWsClientId))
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
        this.voiceWsRxBuf = Buffer.concat([this.voiceWsRxBuf, chunk])
        this.processVoiceWsRx()
      })
      ws.on('close', () => this.handleVoiceWsDisconnect())
      ws.on('error', () => this.handleVoiceWsDisconnect())
    } catch {
      this.handleVoiceWsDisconnect()
    }
  }

  private handleVoiceWsDisconnect(): void {
    this.voiceWsConnected = false
    if (this.voiceWsPingTimer) {
      clearInterval(this.voiceWsPingTimer)
      this.voiceWsPingTimer = null
    }
    if (this.voiceWs) {
      try {
        this.voiceWs.removeAllListeners()
        this.voiceWs.terminate()
      } catch {
        // ignore
      }
      this.voiceWs = null
    }
    if (this.voiceWsStopped || this.voiceWsReconnectTimer) return
    this.voiceWsBrokerIdx = this.voiceWsBrokerIdx === 0 ? 1 : 0
    this.voiceWsReconnectTimer = setTimeout(() => {
      this.voiceWsReconnectTimer = null
      this.connectVoiceWs()
    }, 1500)
  }

  private voiceWsSubscribe(topic: string): void {
    this.voiceWsSubs.add(topic)
    if (this.voiceWs && this.voiceWsConnected) {
      try {
        this.voiceWs.send(buildMqttSub(this.voiceWsPid++, topic))
      } catch {
        // ignore
      }
    }
  }

  private voiceWsUnsubscribe(topic: string): void {
    this.voiceWsSubs.delete(topic)
    if (this.voiceWs && this.voiceWsConnected) {
      try {
        this.voiceWs.send(buildMqttUnsub(this.voiceWsPid++, topic))
      } catch {
        // ignore
      }
    }
  }

  private voiceWsPublishBin(topic: string, payload: Buffer): boolean {
    if (!this.voiceWs || !this.voiceWsConnected) return false
    try {
      this.voiceWs.send(buildMqttPubBin(topic, payload))
      return true
    } catch {
      return false
    }
  }

  private processVoiceWsRx(): void {
    while (this.voiceWsRxBuf.length >= 2) {
      const hdr = this.voiceWsRxBuf[0]
      const pt = (hdr >> 4) & 0x0f
      let rem: { value: number; next: number } | null = null
      try {
        rem = mqttDecLen(this.voiceWsRxBuf, 1)
      } catch {
        this.voiceWsRxBuf = Buffer.alloc(0)
        return
      }
      if (!rem) return
      const total = rem.next + rem.value
      if (this.voiceWsRxBuf.length < total) return
      const body = this.voiceWsRxBuf.subarray(rem.next, total)
      this.voiceWsRxBuf = this.voiceWsRxBuf.subarray(total)

      if (pt === 2 && body.length >= 2 && body[1] === 0) {
        this.voiceWsConnected = true
        for (const sub of this.voiceWsSubs) {
          try {
            this.voiceWs?.send(buildMqttSub(this.voiceWsPid++, sub))
          } catch {
            // ignore
          }
        }
        if (this.voiceWsPingTimer) clearInterval(this.voiceWsPingTimer)
        this.voiceWsPingTimer = setInterval(() => {
          if (this.voiceWs && this.voiceWsConnected) {
            try {
              this.voiceWs.send(Buffer.from([0xc0, 0x00]))
            } catch {
              // ignore
            }
          }
        }, 20_000)
      } else if (pt === 3) {
        if (body.length < 2) continue
        const tLen = body.readUInt16BE(0)
        let pos = 2 + tLen
        if (pos > body.length) continue
        const topic = body.subarray(2, pos).toString('utf8')
        const qos = (hdr >> 1) & 0x03
        if (qos > 0) pos += 2
        if (pos >= body.length || !topic.startsWith(VBIN_PREFIX)) continue
        this.handleBinaryVoicePayload(body.subarray(pos))
      }
    }
  }

  private handleBinaryVoicePayload(buf: Buffer): void {
    try {
      // Layout: [4B senderHash BE][1B codecId][1B fromLen][from][4B x][4B y][4B z][1B dimLen][dim][4B rms][2B audioLen][raw]
      if (buf.length < 24) return
      let pos = 0
      const senderHash = buf.readUInt32BE(pos); pos += 4
      if (senderHash === this.voiceWsSenderHash) return // Hard self-echo lock
      const codecId = buf[pos++]
      const fromLen = buf[pos++]
      if (pos + fromLen + 13 > buf.length) return
      const from = buf.subarray(pos, pos + fromLen).toString('utf8').trim()
      pos += fromLen
      const fromLow = from.toLowerCase()
      const selfLow = this.getSelfUsername().toLowerCase()
      if (!from || (selfLow && fromLow === selfLow) || (this.lastKnownMcUsername && fromLow === this.lastKnownMcUsername)) {
        return
      }
      const x = buf.readFloatBE(pos); pos += 4
      const y = buf.readFloatBE(pos); pos += 4
      const z = buf.readFloatBE(pos); pos += 4
      const dimLen = buf[pos++]
      if (pos + dimLen + 6 > buf.length) return
      const dim = buf.subarray(pos, pos + dimLen).toString('utf8') || 'overworld'
      pos += dimLen
      const rms = buf.readFloatBE(pos); pos += 4
      const audioLen = buf.readUInt16BE(pos); pos += 2
      if (audioLen === 0 || audioLen > 4096 || pos + audioLen > buf.length) return
      const rawAudio = buf.subarray(pos, pos + audioLen)
      const codec = codecId === 1 ? 'adpcm24' : 'ulaw16'

      const ts = Date.now()
      this.speakers.set(fromLow, {
        username: from,
        x,
        y,
        z,
        dim,
        rms: Math.max(0, Math.min(1, rms)),
        speaking: rms > 0.02,
        updatedAt: ts
      })
      this.rxSeq++
      this.rxFrames++
      this.pushUdpRxFrame(codec, from, x, y, z, dim, rms, rawAudio)
    } catch {
      // ignore malformed binary frame
    }
  }

  private startUdpBridge(): void {
    if (this.udpSocket) return
    try {
      const sock = dgram.createSocket('udp4')
      sock.on('error', () => {
        // keep HTTP fallback working if UDP port is unavailable
      })
      sock.on('message', (msg, rinfo) => {
        if (!msg || msg.length < 2) return
        if (rinfo.address !== '127.0.0.1' && rinfo.address !== '::ffff:127.0.0.1') return
        this.handleUdpPacket(msg, rinfo.port)
      })
      sock.bind(VOICE_UDP_PORT, '127.0.0.1')
      this.udpSocket = sock
    } catch {
      this.udpSocket = null
    }
  }

  private handleUdpPacket(msg: Buffer, port: number): void {
    try {
      const op = msg[0]
      let pos = 1
      if (op === UDP_OP_HELLO) {
        if (pos + 1 > msg.length) return
        const nameLen = msg[pos++]
        if (pos + nameLen + 2 > msg.length) return
        const name = msg.subarray(pos, pos + nameLen).toString('utf8').trim()
        pos += nameLen
        const srvLen = msg.readUInt16BE(pos)
        pos += 2
        if (pos + srvLen > msg.length) return
        const serverKey = msg.subarray(pos, pos + srvLen).toString('utf8').trim() || 'singleplayer'
        this.udpPeerPort = port
        this.udpPeerLastSeenMs = Date.now()
        if (name) {
          this.lastKnownMcUsername = name.toLowerCase()
        }
        this.ensureVoiceSubscribed(serverKey)
        return
      }

      if (op === UDP_OP_TX) {
        if (pos + 2 > msg.length) return
        const codecId = msg[pos++]
        const nameLen = msg[pos++]
        if (pos + nameLen + 2 > msg.length) return
        const name = msg.subarray(pos, pos + nameLen).toString('utf8').trim()
        pos += nameLen
        const srvLen = msg.readUInt16BE(pos)
        pos += 2
        if (pos + srvLen + 13 > msg.length) return
        const serverKey = msg.subarray(pos, pos + srvLen).toString('utf8').trim() || 'singleplayer'
        pos += srvLen
        const x = msg.readFloatBE(pos); pos += 4
        const y = msg.readFloatBE(pos); pos += 4
        const z = msg.readFloatBE(pos); pos += 4
        const dimLen = msg[pos++]
        if (pos + dimLen + 6 > msg.length) return
        const dim = msg.subarray(pos, pos + dimLen).toString('utf8') || 'overworld'
        pos += dimLen
        const rms = msg.readFloatBE(pos); pos += 4
        const audioLen = msg.readUInt16BE(pos); pos += 2
        if (pos + audioLen > msg.length || audioLen === 0 || audioLen > 4096) return
        const audioBytes = msg.subarray(pos, pos + audioLen)

        this.udpPeerPort = port
        this.udpPeerLastSeenMs = Date.now()
        this.broadcastVoiceBinary({
          from: name || undefined,
          server: serverKey,
          x,
          y,
          z,
          dim,
          rms,
          codecId,
          rawAudio: audioBytes
        })
      }
    } catch {
      // ignore malformed localhost datagram
    }
  }

  private pushUdpRxFrame(
    codec: string,
    from: string,
    x: number,
    y: number,
    z: number,
    dim: string,
    rms: number,
    rawAudio: Buffer
  ): void {
    if (!this.udpSocket || this.udpPeerPort <= 0 || Date.now() - this.udpPeerLastSeenMs > 15_000) return
    if (rawAudio.length === 0 || rawAudio.length > 4096) return
    try {
      const fromBuf = Buffer.from(from, 'utf8').subarray(0, 64)
      const dimBuf = Buffer.from(dim || 'overworld', 'utf8').subarray(0, 32)
      const total = 1 + 1 + 1 + fromBuf.length + 12 + 1 + dimBuf.length + 4 + 2 + rawAudio.length
      const pkt = Buffer.allocUnsafe(total)
      let pos = 0
      pkt[pos++] = UDP_OP_RX
      pkt[pos++] = codec === 'adpcm24' ? 1 : 0
      pkt[pos++] = fromBuf.length
      fromBuf.copy(pkt, pos); pos += fromBuf.length
      pkt.writeFloatBE(x, pos); pos += 4
      pkt.writeFloatBE(y, pos); pos += 4
      pkt.writeFloatBE(z, pos); pos += 4
      pkt[pos++] = dimBuf.length
      dimBuf.copy(pkt, pos); pos += dimBuf.length
      pkt.writeFloatBE(rms, pos); pos += 4
      pkt.writeUInt16BE(rawAudio.length, pos); pos += 2
      rawAudio.copy(pkt, pos)
      this.udpSocket.send(pkt, this.udpPeerPort, '127.0.0.1')
    } catch {
      // ignore transient UDP send error
    }
  }

  private ensurePartyHeartbeat(): void {
    if (this.partyId) {
      if (!this.partyHeartbeatTimer) {
        this.partyHeartbeatTimer = setInterval(() => {
          if (!this.partyId) {
            if (this.partyHeartbeatTimer) {
              clearInterval(this.partyHeartbeatTimer)
              this.partyHeartbeatTimer = null
            }
            return
          }
          const self = this.getSelfUsername()
          if (!self) return
          const low = self.toLowerCase()
          const cur = this.members.get(low)
          if (cur) {
            this.members.set(low, { ...cur, updatedAt: Date.now() })
          }
          this.publishLocalMemberState()
          const now = Date.now()
          for (const inv of this.sentInvites) {
            if (now - inv.timestamp < 90_000) {
              const payload = JSON.stringify({
                type: 'party_invite',
                partyId: this.partyId,
                from: self,
                timestamp: inv.timestamp
              })
              obsidianPresenceService.publishRaw(`${INBOX_PREFIX}${inv.username.toLowerCase()}`, payload, false)
            }
          }
        }, 5000)
      }
    } else if (this.partyHeartbeatTimer) {
      clearInterval(this.partyHeartbeatTimer)
      this.partyHeartbeatTimer = null
    }
  }

  private getSelfUsername(): string {
    return obsidianPresenceService.getLocalPeer()?.username ?? ''
  }

  private resolveVoiceChannelKey(rawServer: string): string {
    let clean = (rawServer || '').trim().toLowerCase().replace(/\.+$/, '')
    if (clean.endsWith(':25565')) {
      clean = clean.slice(0, -6)
    }
    const activeHost = worldHostService.getActiveHost()
    if (
      activeHost &&
      (!clean ||
        clean === 'singleplayer' ||
        clean.startsWith('127.0.0.1') ||
        clean.startsWith('localhost'))
    ) {
      return `host:${activeHost.roomCode.toLowerCase()}`
    }
    const proxy = worldHostService.getActiveClientProxy()
    if (
      proxy &&
      (clean === `127.0.0.1:${proxy.localPort}` || clean === `localhost:${proxy.localPort}`)
    ) {
      return `host:${proxy.roomCode.toLowerCase()}`
    }
    const joinedDirect = worldHostService.getLastJoinedDirect()
    if (
      joinedDirect &&
      (clean === joinedDirect.address || clean === joinedDirect.address.replace(/:25565$/, ''))
    ) {
      return `host:${joinedDirect.roomCode.toLowerCase()}`
    }
    if (!clean || clean === 'singleplayer') {
      return 'singleplayer'
    }
    return clean
  }

  private channelHashForServer(serverKey: string): string {
    const normalized = this.resolveVoiceChannelKey(serverKey)
    return crypto.createHash('sha1').update(`obsidian-voice-v1:${normalized}`).digest('hex').slice(0, 14)
  }

  private ensureVoiceSubscribed(rawServer: string): string {
    const hash = this.channelHashForServer(rawServer)
    const topicFilter = `${VOICE_PREFIX}${hash}`
    if (this.subscribedVoiceTopic !== topicFilter) {
      if (this.subscribedVoiceTopic) {
        obsidianPresenceService.unsubscribeTopic(this.subscribedVoiceTopic)
      }
      this.subscribedVoiceTopic = topicFilter
      obsidianPresenceService.subscribeTopic(topicFilter)
    }
    const binTopic = `${VBIN_PREFIX}${hash}`
    if (this.subscribedBinVoiceTopic !== binTopic) {
      if (this.subscribedBinVoiceTopic) {
        this.voiceWsUnsubscribe(this.subscribedBinVoiceTopic)
      }
      this.subscribedBinVoiceTopic = binTopic
      this.voiceWsSubscribe(binTopic)
    }
    return topicFilter
  }

  private ensurePartySubscribed(partyId: string): void {
    const topicFilter = `${PARTY_PREFIX}${partyId}/+`
    if (this.subscribedPartyTopic !== topicFilter) {
      if (this.subscribedPartyTopic) {
        obsidianPresenceService.unsubscribeTopic(this.subscribedPartyTopic)
      }
      this.subscribedPartyTopic = topicFilter
      obsidianPresenceService.subscribeTopic(topicFilter)
    }
    const voiceFilter = `${VOICE_PREFIX}p_${partyId}`
    if (this.subscribedPartyVoiceTopic !== voiceFilter) {
      if (this.subscribedPartyVoiceTopic) {
        obsidianPresenceService.unsubscribeTopic(this.subscribedPartyVoiceTopic)
      }
      this.subscribedPartyVoiceTopic = voiceFilter
      obsidianPresenceService.subscribeTopic(voiceFilter)
    }
    const binPartyFilter = `${VBIN_PREFIX}p_${partyId}`
    if (this.subscribedBinPartyVoiceTopic !== binPartyFilter) {
      if (this.subscribedBinPartyVoiceTopic) {
        this.voiceWsUnsubscribe(this.subscribedBinPartyVoiceTopic)
      }
      this.subscribedBinPartyVoiceTopic = binPartyFilter
      this.voiceWsSubscribe(binPartyFilter)
    }
  }

  private prune(): void {
    const now = Date.now()
    const selfLow = this.getSelfUsername().toLowerCase()
    for (const [k, m] of this.members.entries()) {
      if (k !== selfLow && now - m.updatedAt > MEMBER_STALE_MS) {
        this.members.delete(k)
      }
    }
    for (const [k, sp] of this.speakers.entries()) {
      if (now - sp.updatedAt > SPEAKER_STALE_MS) {
        this.speakers.delete(k)
      }
    }
    this.pendingInvites = this.pendingInvites.filter((i) => now - i.timestamp < PARTY_INVITE_TTL_MS)
    this.sentInvites = this.sentInvites.filter((i) => now - i.timestamp < PARTY_INVITE_TTL_MS)
  }

  private handleMqttMessage(topic: string, payload: string): void {
    try {
      const self = this.getSelfUsername()
      const selfLow = self.toLowerCase()

      // Retained party invites: obsidian-mc-net/v1/pinv/<targetLow>/<partyId>
      if (topic.startsWith(PINV_PREFIX)) {
        const parts = topic.slice(PINV_PREFIX.length).split('/')
        if (parts.length !== 2) return
        const [targetLow, pid] = parts
        if (!selfLow || targetLow !== selfLow || !pid) return
        if (!payload) {
          this.pendingInvites = this.pendingInvites.filter((i) => i.partyId !== pid)
          return
        }
        const inv = JSON.parse(payload) as Record<string, unknown>
        const from = String(inv.from ?? '').trim()
        const ts = Number(inv.timestamp ?? Date.now())
        if (!from || from.toLowerCase() === selfLow || this.partyId === pid || this.declinedPartyIds.has(pid) || Date.now() - ts > PARTY_INVITE_TTL_MS) {
          obsidianPresenceService.publishRaw(topic, '', true)
          return
        }
        const existingIdx = this.pendingInvites.findIndex((i) => i.partyId === pid)
        const entry: PartyInvite = {
          id: existingIdx >= 0 ? this.pendingInvites[existingIdx].id : `pi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          partyId: pid,
          from,
          timestamp: ts
        }
        if (existingIdx >= 0) {
          this.pendingInvites[existingIdx] = entry
        } else {
          this.pendingInvites.unshift(entry)
          this.pendingInvites = this.pendingInvites.slice(0, 8)
        }
        return
      }

      if (!payload) {
        // Empty retained payload on party member topic means member left / disconnected
        if (topic.startsWith(PARTY_PREFIX) && this.partyId && topic.startsWith(`${PARTY_PREFIX}${this.partyId}/`)) {
          const memberLow = topic.slice(`${PARTY_PREFIX}${this.partyId}/`.length).toLowerCase()
          if (memberLow && memberLow !== selfLow) {
            this.members.delete(memberLow)
          }
        }
        return
      }

      const data = JSON.parse(payload) as Record<string, unknown>

      // Party member state updates
      if (topic.startsWith(PARTY_PREFIX) && this.partyId && topic.startsWith(`${PARTY_PREFIX}${this.partyId}/`)) {
        const uname = String(data.username ?? '').trim()
        if (!uname) return
        const low = uname.toLowerCase()
        if (data.left === true) {
          this.members.delete(low)
          return
        }
        const wasKnown = this.members.has(low)
        const member: PartyMember = {
          username: uname,
          role: data.role === 'leader' ? 'leader' : 'member',
          hp: Math.max(0, Math.round(Number(data.hp ?? 20))),
          maxHp: Math.max(1, Math.round(Number(data.maxHp ?? 20))),
          server: typeof data.server === 'string' && data.server ? data.server : null,
          speaking: Boolean(data.speaking),
          muted: Boolean(data.muted),
          updatedAt: Date.now()
        }
        if (member.role === 'leader') {
          this.partyLeader = uname
        }
        this.members.set(low, member)
        this.sentInvites = this.sentInvites.filter((si) => si.username.toLowerCase() !== low)
        if (!wasKnown && low !== selfLow && Date.now() - this.lastAutoReplyMs > 900) {
          this.lastAutoReplyMs = Date.now()
          this.publishLocalMemberState()
        }
        return
      }

      // Proximity Voice audio frame
      if (topic.startsWith(VOICE_PREFIX)) {
        const from = String(data.from ?? '').trim()
        const fromLow = from.toLowerCase()
        if (!from || fromLow === selfLow || (this.lastKnownMcUsername && fromLow === this.lastKnownMcUsername)) return
        const mid = typeof data.mid === 'string' ? data.mid : ''
        const ts = Date.now()
        if (mid) {
          const seenAt = this.recentVoiceDedup.get(mid)
          if (seenAt && ts - seenAt < 5000) return
          this.recentVoiceDedup.set(mid, ts)
          if (this.recentVoiceDedup.size > 240) {
            for (const [k, t] of this.recentVoiceDedup.entries()) {
              if (ts - t > 5000) this.recentVoiceDedup.delete(k)
            }
          }
        }
        const b64 = typeof data.b64 === 'string' ? data.b64 : ''
        const codec = typeof data.codec === 'string' && data.codec ? data.codec : 'ulaw16'
        const rms = Math.max(0, Math.min(1, Number(data.rms ?? 0)))
        const speaking = Boolean(data.speaking)
        const x = Number(data.x ?? 0)
        const y = Number(data.y ?? 0)
        const z = Number(data.z ?? 0)
        const dim = String(data.dim ?? 'overworld')

        this.speakers.set(fromLow, {
          username: from,
          x,
          y,
          z,
          dim,
          rms,
          speaking,
          updatedAt: ts
        })

        if (b64 && b64.length <= 6144) {
          this.rxSeq++
          this.rxFrames++
          const rawAudio = Buffer.from(b64, 'base64')
          this.pushUdpRxFrame(codec, from, x, y, z, dim, rms, rawAudio)
          this.voiceBuffer.push({
            seq: this.rxSeq,
            from,
            x,
            y,
            z,
            dim,
            rms,
            speaking,
            codec,
            b64,
            ts
          })
          if (this.voiceBuffer.length > 64) {
            this.voiceBuffer = this.voiceBuffer.slice(-64)
          }
        }
        return
      }

      // Inbox party events
      if (selfLow && topic === `${INBOX_PREFIX}${selfLow}`) {
        const kind = String(data.type ?? '')
        if (kind === 'party_invite') {
          const from = String(data.from ?? '').trim()
          const pid = String(data.partyId ?? '').trim()
          if (!from || !pid || from.toLowerCase() === selfLow || this.partyId === pid || this.declinedPartyIds.has(pid)) return
          if (!this.pendingInvites.some((i) => i.partyId === pid)) {
            this.pendingInvites.unshift({
              id: `pi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              partyId: pid,
              from,
              timestamp: Date.now()
            })
            this.pendingInvites = this.pendingInvites.slice(0, 8)
          }
        } else if (kind === 'party_kick') {
          const pid = String(data.partyId ?? '').trim()
          if (this.partyId && pid === this.partyId) {
            this.leaveParty()
          }
        } else if (kind === 'party_warp') {
          const from = String(data.from ?? '').trim()
          const server = typeof data.server === 'string' && data.server ? data.server : null
          const roomCode = typeof data.roomCode === 'string' && data.roomCode ? data.roomCode : null
          if (from && (server || roomCode)) {
            this.lastWarpEvent = { from, server, roomCode, ts: Date.now() }
          }
        }
      }
    } catch {
      // ignore malformed payload
    }
  }

  public createParty(): { ok: boolean; snapshot: PartySnapshot } {
    const self = this.getSelfUsername() || 'Player'
    const pid = `pty_${crypto.randomBytes(4).toString('hex')}`
    this.partyId = pid
    this.partyLeader = self
    this.members.clear()
    this.sentInvites = []
    this.members.set(self.toLowerCase(), {
      username: self,
      role: 'leader',
      hp: 20,
      maxHp: 20,
      server: obsidianPresenceService.getLocalPeer()?.currentServer ?? null,
      speaking: false,
      muted: this.voiceSettings.muted,
      updatedAt: Date.now()
    })
    this.ensurePartySubscribed(pid)
    this.publishLocalMemberState()
    this.ensurePartyHeartbeat()
    return { ok: true, snapshot: this.getPartySnapshot() }
  }

  public inviteToParty(username: string): { ok: boolean; error?: string } {
    const target = username.trim()
    if (!target) return { ok: false, error: 'Username non valido.' }
    const self = this.getSelfUsername()
    if (!self) return { ok: false, error: 'Nessun account attivo nel launcher.' }
    if (target.toLowerCase() === self.toLowerCase()) {
      return { ok: false, error: 'Non puoi invitare te stesso nel party.' }
    }
    if (!this.partyId) {
      this.createParty()
    }
    if (this.members.size >= MAX_PARTY_SIZE) {
      return { ok: false, error: `Il party e pieno (${MAX_PARTY_SIZE}/${MAX_PARTY_SIZE}).` }
    }
    const targetLow = target.toLowerCase()
    const payload = JSON.stringify({
      type: 'party_invite',
      partyId: this.partyId,
      from: self,
      timestamp: Date.now()
    })
    const okRetained = obsidianPresenceService.publishRaw(`${PINV_PREFIX}${targetLow}/${this.partyId}`, payload, true)
    const okInbox = obsidianPresenceService.publishRaw(`${INBOX_PREFIX}${targetLow}`, payload, false)
    if (!okRetained && !okInbox) {
      return { ok: false, error: 'Connessione rete Obsidian in corso, riprova tra un attimo.' }
    }
    this.sentInvites = [
      { username: target, timestamp: Date.now() },
      ...this.sentInvites.filter((i) => i.username.toLowerCase() !== targetLow)
    ].slice(0, 8)
    return { ok: true }
  }

  public acceptPartyInvite(partyId: string, from: string): { ok: boolean; snapshot: PartySnapshot } {
    const self = this.getSelfUsername() || 'Player'
    const selfLow = self.toLowerCase()
    this.pendingInvites = this.pendingInvites.filter((i) => i.partyId !== partyId)
    if (selfLow && partyId) {
      obsidianPresenceService.publishRaw(`${PINV_PREFIX}${selfLow}/${partyId}`, '', true)
    }
    if (this.partyId && this.partyId !== partyId) {
      this.leaveParty()
    }
    this.partyId = partyId
    this.partyLeader = from || null
    this.members.clear()
    this.sentInvites = []
    if (from) {
      this.members.set(from.toLowerCase(), {
        username: from,
        role: 'leader',
        hp: 20,
        maxHp: 20,
        server: null,
        speaking: false,
        muted: false,
        updatedAt: Date.now()
      })
    }
    this.members.set(selfLow, {
      username: self,
      role: 'member',
      hp: 20,
      maxHp: 20,
      server: obsidianPresenceService.getLocalPeer()?.currentServer ?? null,
      speaking: false,
      muted: this.voiceSettings.muted,
      updatedAt: Date.now()
    })
    this.ensurePartySubscribed(partyId)
    this.publishLocalMemberState()
    this.ensurePartyHeartbeat()
    return { ok: true, snapshot: this.getPartySnapshot() }
  }

  public declinePartyInvite(partyId: string): { ok: boolean } {
    const selfLow = this.getSelfUsername().toLowerCase()
    this.pendingInvites = this.pendingInvites.filter((i) => i.partyId !== partyId)
    if (partyId) {
      this.declinedPartyIds.add(partyId)
      if (this.declinedPartyIds.size > 64) {
        const first = this.declinedPartyIds.values().next().value
        if (first) this.declinedPartyIds.delete(first)
      }
    }
    if (selfLow && partyId) {
      obsidianPresenceService.publishRaw(`${PINV_PREFIX}${selfLow}/${partyId}`, '', true)
    }
    return { ok: true }
  }

  public leaveParty(): { ok: boolean } {
    const self = this.getSelfUsername()
    const oldPid = this.partyId
    if (oldPid && self) {
      obsidianPresenceService.publishRaw(
        `${PARTY_PREFIX}${oldPid}/${self.toLowerCase()}`,
        JSON.stringify({ username: self, left: true, updatedAt: Date.now() }),
        false
      )
      obsidianPresenceService.publishRaw(`${PARTY_PREFIX}${oldPid}/${self.toLowerCase()}`, '', true)
    }
    if (oldPid) {
      for (const inv of this.sentInvites) {
        obsidianPresenceService.publishRaw(`${PINV_PREFIX}${inv.username.toLowerCase()}/${oldPid}`, '', true)
      }
    }
    if (this.subscribedPartyTopic) {
      obsidianPresenceService.unsubscribeTopic(this.subscribedPartyTopic)
      this.subscribedPartyTopic = null
    }
    if (this.subscribedPartyVoiceTopic) {
      obsidianPresenceService.unsubscribeTopic(this.subscribedPartyVoiceTopic)
      this.subscribedPartyVoiceTopic = null
    }
    if (this.subscribedBinPartyVoiceTopic) {
      this.voiceWsUnsubscribe(this.subscribedBinPartyVoiceTopic)
      this.subscribedBinPartyVoiceTopic = null
    }
    this.partyId = null
    this.partyLeader = null
    this.members.clear()
    this.sentInvites = []
    this.ensurePartyHeartbeat()
    return { ok: true }
  }

  public kickPartyMember(username: string): { ok: boolean } {
    const self = this.getSelfUsername()
    if (!this.partyId || !self || this.partyLeader?.toLowerCase() !== self.toLowerCase()) {
      return { ok: false }
    }
    const low = username.trim().toLowerCase()
    this.members.delete(low)
    obsidianPresenceService.publishRaw(
      `${INBOX_PREFIX}${low}`,
      JSON.stringify({ type: 'party_kick', partyId: this.partyId, from: self, timestamp: Date.now() }),
      false
    )
    return { ok: true }
  }

  public warpParty(): { ok: boolean; error?: string } {
    const self = this.getSelfUsername()
    if (!this.partyId || !self) return { ok: false, error: 'Non sei in un party.' }
    const activeHost = worldHostService.getActiveHost()
    const server = obsidianPresenceService.getLocalPeer()?.currentServer ?? null
    const roomCode = activeHost?.roomCode ?? null
    if (!server && !roomCode) {
      return { ok: false, error: 'Entra in un server o avvia Host World prima di fare Warp.' }
    }
    const payload = JSON.stringify({
      type: 'party_warp',
      partyId: this.partyId,
      from: self,
      server,
      roomCode,
      timestamp: Date.now()
    })
    for (const [low] of this.members.entries()) {
      if (low === self.toLowerCase()) continue
      obsidianPresenceService.publishRaw(`${INBOX_PREFIX}${low}`, payload, false)
    }
    return { ok: true }
  }

  public updateLocalPlayerState(state: {
    from?: string
    hp?: number
    maxHp?: number
    server?: string | null
    speaking?: boolean
    muted?: boolean
  }): void {
    const self = this.getSelfUsername() || (state.from ?? '').trim()
    if (!self) return
    if (state.server) {
      this.ensureVoiceSubscribed(state.server)
    }
    if (!this.partyId) return
    const low = self.toLowerCase()
    const isLeader = this.partyLeader ? this.partyLeader.toLowerCase() === low : false
    const updated: PartyMember = {
      username: self,
      role: isLeader ? 'leader' : 'member',
      hp: Math.max(0, Math.round(state.hp ?? 20)),
      maxHp: Math.max(1, Math.round(state.maxHp ?? 20)),
      server: state.server ?? null,
      speaking: Boolean(state.speaking),
      muted: state.muted ?? this.voiceSettings.muted,
      updatedAt: Date.now()
    }
    this.members.set(low, updated)
    this.publishLocalMemberState()
  }

  private publishLocalMemberState(): void {
    if (!this.partyId) return
    const self = this.getSelfUsername()
    if (!self) return
    const mem = this.members.get(self.toLowerCase())
    if (!mem) return
    obsidianPresenceService.publishRaw(
      `${PARTY_PREFIX}${this.partyId}/${self.toLowerCase()}`,
      JSON.stringify(mem),
      true
    )
  }

  public updateVoiceTelemetry(t: {
    micStatus?: string
    micName?: string
    availableMics?: string[]
    micLevel?: number
    loopback?: boolean
  }): void {
    this.micTelemetry = {
      micStatus: typeof t.micStatus === 'string' && t.micStatus ? t.micStatus : this.micTelemetry.micStatus,
      micName: typeof t.micName === 'string' && t.micName ? t.micName : this.micTelemetry.micName,
      availableMics: Array.isArray(t.availableMics)
        ? t.availableMics.filter((s) => typeof s === 'string' && s.trim().length > 0).slice(0, 16)
        : this.micTelemetry.availableMics,
      micLevel: Number.isFinite(Number(t.micLevel))
        ? Math.max(0, Math.min(1, Number(t.micLevel)))
        : this.micTelemetry.micLevel,
      loopback: typeof t.loopback === 'boolean' ? t.loopback : this.micTelemetry.loopback
    }
  }

  private broadcastVoiceBinary(input: {
    from?: string
    server: string
    x: number
    y: number
    z: number
    dim: string
    rms: number
    codecId: number
    rawAudio: Buffer
  }): boolean {
    const self = this.getSelfUsername() || (input.from ?? '').trim()
    if (!self || !this.voiceSettings.enabled || this.voiceSettings.muted) return false
    this.lastKnownMcUsername = (input.from?.trim() || self).toLowerCase()
    const channelKey = this.resolveVoiceChannelKey(input.server)
    this.lastVoiceChannel = channelKey

    // If dedicated binary MQTT WS is up, send ultra-fast ~505B binary packet (zero JSON, zero Base64!)
    if (this.voiceWsConnected) {
      const fromBuf = Buffer.from(self, 'utf8').subarray(0, 64)
      const dimBuf = Buffer.from(input.dim || 'overworld', 'utf8').subarray(0, 32)
      const total = 4 + 1 + 1 + fromBuf.length + 12 + 1 + dimBuf.length + 4 + 2 + input.rawAudio.length
      const bin = Buffer.allocUnsafe(total)
      let pos = 0
      bin.writeUInt32BE(this.voiceWsSenderHash, pos); pos += 4
      bin[pos++] = input.codecId
      bin[pos++] = fromBuf.length
      fromBuf.copy(bin, pos); pos += fromBuf.length
      bin.writeFloatBE(input.x, pos); pos += 4
      bin.writeFloatBE(input.y, pos); pos += 4
      bin.writeFloatBE(input.z, pos); pos += 4
      bin[pos++] = dimBuf.length
      dimBuf.copy(bin, pos); pos += dimBuf.length
      bin.writeFloatBE(input.rms, pos); pos += 4
      bin.writeUInt16BE(input.rawAudio.length, pos); pos += 2
      input.rawAudio.copy(bin, pos)

      let ok = false
      if (this.partyId) {
        ok = this.voiceWsPublishBin(`${VBIN_PREFIX}p_${this.partyId}`, bin) || ok
      }
      const isLocalOnly =
        channelKey === 'singleplayer' ||
        channelKey.startsWith('127.0.0.1') ||
        channelKey.startsWith('localhost')
      if (!this.partyId || !isLocalOnly) {
        const hash = this.channelHashForServer(input.server)
        this.ensureVoiceSubscribed(input.server)
        ok = this.voiceWsPublishBin(`${VBIN_PREFIX}${hash}`, bin) || ok
      }
      if (ok) {
        this.txFrames++
        return true
      }
    }

    // Fallback to v1 JSON MQTT if binary voice WS is still connecting
    return this.broadcastVoiceFrame({
      from: input.from,
      server: input.server,
      x: input.x,
      y: input.y,
      z: input.z,
      dim: input.dim,
      rms: input.rms,
      speaking: true,
      codec: input.codecId === 1 ? 'adpcm24' : 'ulaw16',
      b64: input.rawAudio.toString('base64')
    })
  }

  public broadcastVoiceFrame(input: {
    from?: string
    server: string
    x: number
    y: number
    z: number
    dim: string
    rms: number
    speaking: boolean
    codec?: string
    b64: string
  }): boolean {
    const self = this.getSelfUsername() || (input.from ?? '').trim()
    if (!self || !this.voiceSettings.enabled || this.voiceSettings.muted) return false
    if (input.from && input.from.trim()) {
      this.lastKnownMcUsername = input.from.trim().toLowerCase()
    } else {
      this.lastKnownMcUsername = self.toLowerCase()
    }
    const channelKey = this.resolveVoiceChannelKey(input.server)
    this.lastVoiceChannel = channelKey
    const ts = Date.now()
    const mid = `${self.toLowerCase()}:${ts}:${Math.random().toString(36).slice(2, 6)}`
    // Record our own outgoing mid BEFORE publishing so MQTT can NEVER echo our own voice back to us
    this.recentVoiceDedup.set(mid, ts)
    if (this.recentVoiceDedup.size > 240) {
      for (const [k, t] of this.recentVoiceDedup.entries()) {
        if (ts - t > 5000) this.recentVoiceDedup.delete(k)
      }
    }
    const packet = JSON.stringify({
      mid,
      from: self,
      x: Number(input.x.toFixed(2)),
      y: Number(input.y.toFixed(2)),
      z: Number(input.z.toFixed(2)),
      dim: input.dim || 'overworld',
      rms: Number(input.rms.toFixed(3)),
      speaking: Boolean(input.speaking),
      codec: input.codec || 'ulaw16',
      b64: input.b64,
      ts
    })
    let ok = false
    if (this.partyId) {
      ok = obsidianPresenceService.publishRaw(`${VOICE_PREFIX}p_${this.partyId}`, packet, false) || ok
    }
    const isLocalOnly =
      channelKey === 'singleplayer' ||
      channelKey.startsWith('127.0.0.1') ||
      channelKey.startsWith('localhost')
    if (!this.partyId || !isLocalOnly) {
      const serverTopic = this.ensureVoiceSubscribed(input.server)
      ok = obsidianPresenceService.publishRaw(serverTopic, packet, false) || ok
    }
    if (ok) this.txFrames++
    return ok
  }

  public getVoiceRx(sinceSeq: number, serverKey: string): {
    nextSeq: number
    frames: VoiceFramePacket[]
    speakers: NearbySpeakerEntry[]
    settings: VoiceSettings
    connected: boolean
    channel: string
  } {
    const channel = this.resolveVoiceChannelKey(serverKey)
    this.lastVoiceChannel = channel
    this.ensureVoiceSubscribed(serverKey)
    this.prune()
    const frames = this.voiceBuffer.filter((f) => f.seq > sinceSeq)
    return {
      nextSeq: this.rxSeq,
      frames,
      speakers: Array.from(this.speakers.values()),
      settings: this.voiceSettings,
      connected: obsidianPresenceService.isConnected(),
      channel
    }
  }

  public setVoiceSettings(patch: Partial<VoiceSettings>): VoiceSettings {
    this.voiceSettings = {
      ...this.voiceSettings,
      ...patch,
      volume:
        patch.volume !== undefined
          ? Math.max(0, Math.min(2, Number(patch.volume)))
          : this.voiceSettings.volume,
      maxRange:
        patch.maxRange !== undefined
          ? Math.max(8, Math.min(64, Math.round(Number(patch.maxRange))))
          : this.voiceSettings.maxRange,
      vadThreshold:
        patch.vadThreshold !== undefined
          ? Math.max(0.012, Math.min(0.25, Number(patch.vadThreshold)))
          : (this.voiceSettings.vadThreshold ?? 0.045),
      echoCancellation:
        patch.echoCancellation !== undefined
          ? Boolean(patch.echoCancellation)
          : (this.voiceSettings.echoCancellation ?? true),
      inputDevice:
        typeof patch.inputDevice === 'string' && patch.inputDevice.trim()
          ? patch.inputDevice.trim().slice(0, 120)
          : (this.voiceSettings.inputDevice ?? 'default'),
      partyGlobalVoice:
        patch.partyGlobalVoice !== undefined
          ? Boolean(patch.partyGlobalVoice)
          : (this.voiceSettings.partyGlobalVoice ?? true),
      loopback:
        patch.loopback !== undefined
          ? Boolean(patch.loopback)
          : (this.voiceSettings.loopback ?? false)
    }
    try {
      configManager.set('voiceSettings', { ...this.voiceSettings, loopback: false })
    } catch {
      // ignore
    }
    return this.voiceSettings
  }

  public getVoiceSettings(): VoiceSettings {
    return this.voiceSettings
  }

  public consumeWarpEvent() {
    const ev = this.lastWarpEvent
    this.lastWarpEvent = null
    return ev && Date.now() - ev.ts < 30_000 ? ev : null
  }

  public getPartySnapshot(): PartySnapshot {
    this.prune()
    const list = Array.from(this.members.values()).sort((a, b) => {
      if (a.role === 'leader' && b.role !== 'leader') return -1
      if (b.role === 'leader' && a.role !== 'leader') return 1
      return a.username.localeCompare(b.username)
    })
    return {
      inParty: Boolean(this.partyId),
      partyId: this.partyId,
      leader: this.partyLeader,
      maxSize: MAX_PARTY_SIZE,
      members: list,
      pendingInvites: [...this.pendingInvites],
      sentInvites: [...this.sentInvites],
      voiceSettings: { ...this.voiceSettings },
      voiceStats: {
        ...this.micTelemetry,
        txFrames: this.txFrames,
        rxFrames: this.rxFrames,
        connected: obsidianPresenceService.isConnected(),
        channel: this.lastVoiceChannel
      }
    }
  }
}

export const partyVoiceService = new PartyVoiceService()
