import crypto from 'crypto'
import type {
  PartyInvite,
  PartyMember,
  PartySnapshot,
  VoiceSettings
} from '../../../src/types/client'
import { obsidianPresenceService } from './obsidianPresenceService'
import { worldHostService } from './worldHostService'

const INBOX_PREFIX = 'obsidian-mc-net/v1/inbox/'
const PARTY_PREFIX = 'obsidian-mc-net/v1/party/'
const VOICE_PREFIX = 'obsidian-mc-net/v1/voice/'
const MAX_PARTY_SIZE = 4
const MEMBER_STALE_MS = 20_000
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
  private subscribedPartyTopic: string | null = null
  private subscribedPartyVoiceTopic: string | null = null
  private subscribedVoiceTopic: string | null = null
  private recentVoiceDedup = new Map<string, number>()

  private voiceSettings: VoiceSettings = {
    enabled: true,
    muted: false,
    pushToTalk: false,
    volume: 1.0,
    maxRange: 32
  }
  private rxSeq = 0
  private voiceBuffer: VoiceFramePacket[] = []
  private speakers = new Map<string, NearbySpeakerEntry>()
  private lastWarpEvent: { from: string; server: string | null; roomCode: string | null; ts: number } | null = null

  public start(): void {
    if (this.started) return
    this.started = true
    obsidianPresenceService.onSocialTopicMessage((topic, payload) => {
      this.handleMqttMessage(topic, payload)
    })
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
    this.pendingInvites = this.pendingInvites.filter((i) => now - i.timestamp < 5 * 60_000)
  }

  private handleMqttMessage(topic: string, payload: string): void {
    if (!payload) return
    try {
      const data = JSON.parse(payload) as Record<string, unknown>
      const self = this.getSelfUsername()
      const selfLow = self.toLowerCase()

      // Party member state updates
      if (topic.startsWith(PARTY_PREFIX) && this.partyId && topic.startsWith(`${PARTY_PREFIX}${this.partyId}/`)) {
        const uname = String(data.username ?? '').trim()
        if (!uname) return
        const low = uname.toLowerCase()
        if (data.left === true) {
          this.members.delete(low)
          return
        }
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
        return
      }

      // Proximity Voice audio frame
      if (topic.startsWith(VOICE_PREFIX)) {
        const from = String(data.from ?? '').trim()
        if (!from || from.toLowerCase() === selfLow) return
        const mid = typeof data.mid === 'string' ? data.mid : ''
        const ts = Date.now()
        if (mid) {
          const seenAt = this.recentVoiceDedup.get(mid)
          if (seenAt && ts - seenAt < 5000) return
          this.recentVoiceDedup.set(mid, ts)
          if (this.recentVoiceDedup.size > 200) {
            for (const [k, t] of this.recentVoiceDedup.entries()) {
              if (ts - t > 5000) this.recentVoiceDedup.delete(k)
            }
          }
        }
        const b64 = typeof data.b64 === 'string' ? data.b64 : ''
        const rms = Math.max(0, Math.min(1, Number(data.rms ?? 0)))
        const speaking = Boolean(data.speaking)
        const x = Number(data.x ?? 0)
        const y = Number(data.y ?? 0)
        const z = Number(data.z ?? 0)
        const dim = String(data.dim ?? 'overworld')

        this.speakers.set(from.toLowerCase(), {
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
          this.voiceBuffer.push({
            seq: this.rxSeq,
            from,
            x,
            y,
            z,
            dim,
            rms,
            speaking,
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
          if (!from || !pid || from.toLowerCase() === selfLow) return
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
    return { ok: true, snapshot: this.getPartySnapshot() }
  }

  public inviteToParty(username: string): { ok: boolean; error?: string } {
    const target = username.trim()
    if (!target) return { ok: false, error: 'Username non valido.' }
    const self = this.getSelfUsername()
    if (!self) return { ok: false, error: 'Nessun account attivo.' }
    if (!this.partyId) {
      this.createParty()
    }
    if (this.members.size >= MAX_PARTY_SIZE) {
      return { ok: false, error: `Il party e pieno (${MAX_PARTY_SIZE}/${MAX_PARTY_SIZE}).` }
    }
    const payload = JSON.stringify({
      type: 'party_invite',
      partyId: this.partyId,
      from: self,
      timestamp: Date.now()
    })
    const ok = obsidianPresenceService.publishRaw(`${INBOX_PREFIX}${target.toLowerCase()}`, payload, false)
    return ok ? { ok: true } : { ok: false, error: 'Connessione social non disponibile.' }
  }

  public acceptPartyInvite(partyId: string, from: string): { ok: boolean; snapshot: PartySnapshot } {
    const self = this.getSelfUsername() || 'Player'
    this.pendingInvites = this.pendingInvites.filter((i) => i.partyId !== partyId)
    this.partyId = partyId
    this.partyLeader = from || null
    this.members.clear()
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
    this.members.set(self.toLowerCase(), {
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
    return { ok: true, snapshot: this.getPartySnapshot() }
  }

  public declinePartyInvite(partyId: string): { ok: boolean } {
    this.pendingInvites = this.pendingInvites.filter((i) => i.partyId !== partyId)
    return { ok: true }
  }

  public leaveParty(): { ok: boolean } {
    const self = this.getSelfUsername()
    if (this.partyId && self) {
      obsidianPresenceService.publishRaw(
        `${PARTY_PREFIX}${this.partyId}/${self.toLowerCase()}`,
        JSON.stringify({ username: self, left: true, updatedAt: Date.now() }),
        false
      )
    }
    if (this.subscribedPartyTopic) {
      obsidianPresenceService.unsubscribeTopic(this.subscribedPartyTopic)
      this.subscribedPartyTopic = null
    }
    if (this.subscribedPartyVoiceTopic) {
      obsidianPresenceService.unsubscribeTopic(this.subscribedPartyVoiceTopic)
      this.subscribedPartyVoiceTopic = null
    }
    this.partyId = null
    this.partyLeader = null
    this.members.clear()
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
    hp?: number
    maxHp?: number
    server?: string | null
    speaking?: boolean
    muted?: boolean
  }): void {
    const self = this.getSelfUsername()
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
      false
    )
  }

  public broadcastVoiceFrame(input: {
    server: string
    x: number
    y: number
    z: number
    dim: string
    rms: number
    speaking: boolean
    b64: string
  }): boolean {
    const self = this.getSelfUsername()
    if (!self || !this.voiceSettings.enabled || this.voiceSettings.muted) return false
    const channelKey = this.resolveVoiceChannelKey(input.server)
    let topic: string
    if (
      this.partyId &&
      (channelKey === 'singleplayer' ||
        channelKey.startsWith('127.0.0.1') ||
        channelKey.startsWith('localhost') ||
        channelKey.endsWith('.e4mc.link'))
    ) {
      topic = `${VOICE_PREFIX}p_${this.partyId}`
    } else {
      topic = this.ensureVoiceSubscribed(input.server)
    }
    const ts = Date.now()
    const packet = JSON.stringify({
      mid: `${self.toLowerCase()}:${ts}:${Math.random().toString(36).slice(2, 6)}`,
      from: self,
      x: Number(input.x.toFixed(2)),
      y: Number(input.y.toFixed(2)),
      z: Number(input.z.toFixed(2)),
      dim: input.dim || 'overworld',
      rms: Number(input.rms.toFixed(3)),
      speaking: Boolean(input.speaking),
      b64: input.b64,
      ts
    })
    return obsidianPresenceService.publishRaw(topic, packet, false)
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
          : this.voiceSettings.maxRange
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
      voiceSettings: { ...this.voiceSettings }
    }
  }
}

export const partyVoiceService = new PartyVoiceService()
