import fs from 'fs'
import path from 'path'
import { app } from 'electron'
import type {
  DirectMessageEntry,
  FriendEntry,
  FriendRequestEntry,
  HostedWorldInfo,
  SocialSnapshot,
  WorldInviteEntry
} from '../../../src/types/client'
import { obsidianPresenceService } from './obsidianPresenceService'
import { worldHostService } from './worldHostService'

const INBOX_PREFIX = 'obsidian-mc-net/v1/inbox/'
const REQ_PREFIX = 'obsidian-mc-net/v1/req/'
const ACC_PREFIX = 'obsidian-mc-net/v1/acc/'

interface StoredFriend {
  username: string
  addedAt: number
}

interface StoredFriendsDb {
  friends: StoredFriend[]
  outgoingRequests: { username: string; createdAt: number }[]
  messagesByFriend: Record<string, DirectMessageEntry[]>
}

export interface InGameSocialEvent {
  id: string
  kind: 'invite' | 'friend_request' | 'dm' | 'friend_accept'
  from: string
  title: string
  subtitle: string
  roomCode?: string
  directAddress?: string | null
  timestamp: number
}

class FriendsService {
  private initialized = false
  private db: StoredFriendsDb = {
    friends: [],
    outgoingRequests: [],
    messagesByFriend: {}
  }
  private incomingRequests = new Map<string, FriendRequestEntry>()
  private recentInvites: WorldInviteEntry[] = []
  private inGameEventQueue: InGameSocialEvent[] = []

  public start(): void {
    if (this.initialized) return
    this.initialized = true
    this.loadDb()

    worldHostService.setHostChangeListener((host) => {
      obsidianPresenceService.setLocalHostingWorld(host)
    })

    obsidianPresenceService.onSocialTopicMessage((topic, payload) => {
      this.handleMqttMessage(topic, payload)
    })
  }

  public stop(): void {
    worldHostService.stopAll()
  }

  private getDbPath(): string {
    return path.join(app.getPath('userData'), 'obsidian-friends.json')
  }

  private loadDb(): void {
    try {
      const p = this.getDbPath()
      if (!fs.existsSync(p)) return
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as Partial<StoredFriendsDb>
      if (Array.isArray(parsed.friends)) this.db.friends = parsed.friends
      if (Array.isArray(parsed.outgoingRequests)) this.db.outgoingRequests = parsed.outgoingRequests
      if (parsed.messagesByFriend && typeof parsed.messagesByFriend === 'object') {
        this.db.messagesByFriend = parsed.messagesByFriend
      }
      this.reconcileOutgoingWithMessages()
    } catch {
      // start fresh
    }
  }

  private reconcileOutgoingWithMessages(): void {
    const promoted: string[] = []
    for (const req of this.db.outgoingRequests) {
      const low = req.username.toLowerCase()
      if (this.isFriend(req.username)) continue
      const msgs = this.db.messagesByFriend[low] ?? []
      if (msgs.some((m) => m.from.toLowerCase() === low)) {
        promoted.push(req.username)
      }
    }
    let changed = false
    for (const uname of promoted) {
      if (!this.isFriend(uname)) {
        this.db.friends.push({ username: uname, addedAt: Date.now() })
        changed = true
      }
    }
    const beforeLen = this.db.outgoingRequests.length
    this.db.outgoingRequests = this.db.outgoingRequests.filter((r) => !this.isFriend(r.username))
    if (changed || this.db.outgoingRequests.length !== beforeLen) {
      this.saveDb()
    }
  }

  private saveDb(): void {
    try {
      const p = this.getDbPath()
      fs.mkdirSync(path.dirname(p), { recursive: true })
      fs.writeFileSync(p, JSON.stringify(this.db, null, 2), 'utf-8')
    } catch {
      // ignore
    }
  }

  private getSelfUsername(): string {
    return obsidianPresenceService.getLocalPeer()?.username ?? ''
  }

  private isFriend(username: string): boolean {
    const low = username.trim().toLowerCase()
    return this.db.friends.some((f) => f.username.toLowerCase() === low)
  }

  private addFriendInternal(username: string): void {
    const clean = username.trim()
    if (!clean) return
    const low = clean.toLowerCase()
    if (!this.isFriend(clean)) {
      this.db.friends.push({ username: clean, addedAt: Date.now() })
    }
    this.db.outgoingRequests = this.db.outgoingRequests.filter((r) => r.username.toLowerCase() !== low)
    this.incomingRequests.delete(low)
    this.saveDb()
  }

  private pushInGameEvent(ev: InGameSocialEvent): void {
    this.inGameEventQueue.push(ev)
    if (this.inGameEventQueue.length > 20) {
      this.inGameEventQueue = this.inGameEventQueue.slice(-20)
    }
  }

  public drainInGameEvents(): InGameSocialEvent[] {
    const cutoff = Date.now() - 60_000
    const fresh = this.inGameEventQueue.filter((e) => e.timestamp >= cutoff)
    this.inGameEventQueue = []
    return fresh
  }

  private handleMqttMessage(topic: string, payload: string): void {
    const self = this.getSelfUsername()
    const selfLow = self.toLowerCase()
    if (!selfLow) return

    // Retained incoming friend acceptances: obsidian-mc-net/v1/acc/<self>/<accepter>
    if (topic.startsWith(ACC_PREFIX)) {
      const parts = topic.slice(ACC_PREFIX.length).split('/')
      if (parts.length !== 2) return
      const [targetLow, accepterLow] = parts
      if (targetLow !== selfLow || accepterLow === selfLow) return
      if (!payload) return
      try {
        const parsed = JSON.parse(payload) as { from?: string; timestamp?: number }
        const fromName = (parsed.from || accepterLow).trim()
        if (!fromName) return
        const wasFriend = this.isFriend(fromName)
        this.addFriendInternal(fromName)
        if (!wasFriend) {
          this.pushInGameEvent({
            id: `acc-${accepterLow}-${Date.now()}`,
            kind: 'friend_accept',
            from: fromName,
            title: 'NUOVO AMICO OBSIDIAN',
            subtitle: `${fromName} ha accettato la tua richiesta`,
            timestamp: typeof parsed.timestamp === 'number' ? parsed.timestamp : Date.now()
          })
        }
        obsidianPresenceService.publishRaw(topic, '', true)
      } catch {
        // ignore
      }
      return
    }

    // Retained incoming friend requests: obsidian-mc-net/v1/req/<self>/<sender>
    if (topic.startsWith(REQ_PREFIX)) {
      const parts = topic.slice(REQ_PREFIX.length).split('/')
      if (parts.length !== 2) return
      const [targetLow, senderLow] = parts
      if (targetLow !== selfLow || senderLow === selfLow) return
      if (!payload) {
        this.incomingRequests.delete(senderLow)
        return
      }
      try {
        const parsed = JSON.parse(payload) as { from?: string; createdAt?: number }
        const fromName = (parsed.from || senderLow).trim()
        if (!fromName) return
        if (this.isFriend(fromName)) {
          // Already friends: clear stale retained request
          obsidianPresenceService.publishRaw(`${REQ_PREFIX}${selfLow}/${senderLow}`, '', true)
          return
        }
        const alreadyHad = this.incomingRequests.has(senderLow)
        this.incomingRequests.set(senderLow, {
          username: fromName,
          direction: 'incoming',
          createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : Date.now()
        })
        if (!alreadyHad) {
          this.pushInGameEvent({
            id: `req-${senderLow}-${Date.now()}`,
            kind: 'friend_request',
            from: fromName,
            title: 'RICHIESTA AMICIZIA',
            subtitle: `${fromName} vuole aggiungerti agli amici`,
            timestamp: Date.now()
          })
        }
      } catch {
        // ignore
      }
      return
    }

    // Direct inbox messages: obsidian-mc-net/v1/inbox/<self>
    if (topic.startsWith(INBOX_PREFIX)) {
      const targetLow = topic.slice(INBOX_PREFIX.length).toLowerCase()
      if (targetLow !== selfLow || !payload) return
      try {
        const msg = JSON.parse(payload) as {
          type?: string
          from?: string
          text?: string
          worldName?: string
          roomCode?: string
          directAddress?: string | null
          mcVersion?: string
          timestamp?: number
        }
        const from = (msg.from || '').trim()
        if (!from || from.toLowerCase() === selfLow) return
        const now = typeof msg.timestamp === 'number' ? msg.timestamp : Date.now()

        if (msg.type === 'friend_accept') {
          this.addFriendInternal(from)
          this.pushInGameEvent({
            id: `acc-${from}-${now}`,
            kind: 'friend_accept',
            from,
            title: 'NUOVO AMICO OBSIDIAN',
            subtitle: `${from} ha accettato la tua richiesta`,
            timestamp: now
          })
        } else if (msg.type === 'friend_remove') {
          const low = from.toLowerCase()
          this.db.friends = this.db.friends.filter((f) => f.username.toLowerCase() !== low)
          this.saveDb()
        } else if (msg.type === 'dm' && typeof msg.text === 'string' && msg.text.trim()) {
          if (this.db.outgoingRequests.some((r) => r.username.toLowerCase() === from.toLowerCase())) {
            this.addFriendInternal(from)
          }
          const key = from.toLowerCase()
          const list = this.db.messagesByFriend[key] ?? []
          const isImg = msg.text.trim().startsWith('[OBS_IMG:')
          const trimmedText = msg.text.trim().slice(0, isImg ? 75000 : 280)
          const entry: DirectMessageEntry = {
            id: `dm-${now}-${Math.random().toString(36).slice(2, 6)}`,
            from,
            to: self,
            text: trimmedText,
            timestamp: now
          }
          this.db.messagesByFriend[key] = [...list.slice(-79), entry]
          this.saveDb()
          this.pushInGameEvent({
            id: entry.id,
            kind: 'dm',
            from,
            title: from,
            subtitle: isImg ? 'Ha condiviso uno screenshot F2' : entry.text,
            timestamp: now
          })
        } else if (msg.type === 'world_invite' && msg.roomCode) {
          if (this.db.outgoingRequests.some((r) => r.username.toLowerCase() === from.toLowerCase())) {
            this.addFriendInternal(from)
          }
          const invite: WorldInviteEntry = {
            id: `inv-${from}-${now}`,
            from,
            worldName: (msg.worldName || 'Mondo Singleplayer').trim(),
            roomCode: msg.roomCode.trim().toUpperCase(),
            directAddress: msg.directAddress ?? null,
            mcVersion: msg.mcVersion || '26.4',
            timestamp: now
          }
          this.recentInvites = [
            invite,
            ...this.recentInvites.filter((i) => i.from.toLowerCase() !== from.toLowerCase())
          ].slice(0, 12)
          this.pushInGameEvent({
            id: invite.id,
            kind: 'invite',
            from,
            title: `INVITO MONDO • ${from}`,
            subtitle: `${invite.worldName} — Premi [J] per entrare`,
            roomCode: invite.roomCode,
            directAddress: invite.directAddress,
            timestamp: now
          })
        }
      } catch {
        // ignore malformed inbox payload
      }
    }
  }

  public sendFriendRequest(targetUsername: string): { ok: boolean; error?: string } {
    const clean = targetUsername.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(clean)) {
      return { ok: false, error: 'Nickname non valido (3–16 caratteri alfanumerici o _).' }
    }
    const self = this.getSelfUsername()
    if (!self) {
      return { ok: false, error: 'Nessun account attivo rilevato.' }
    }
    const low = clean.toLowerCase()
    if (low === self.toLowerCase()) {
      return { ok: false, error: 'Non puoi aggiungere te stesso.' }
    }
    if (this.isFriend(clean)) {
      return { ok: false, error: `${clean} è già nella tua lista amici.` }
    }
    // If they already sent us a request, accept immediately!
    if (this.incomingRequests.has(low)) {
      this.acceptFriendRequest(clean)
      return { ok: true }
    }

    const peer = obsidianPresenceService.getPeer(clean)
    const canonicalName = peer?.username ?? clean
    const createdAt = Date.now()
    if (!this.db.outgoingRequests.some((r) => r.username.toLowerCase() === low)) {
      this.db.outgoingRequests.push({ username: canonicalName, createdAt })
      this.saveDb()
    }

    obsidianPresenceService.publishRaw(
      `${REQ_PREFIX}${low}/${self.toLowerCase()}`,
      JSON.stringify({ from: self, createdAt }),
      true
    )
    return { ok: true }
  }

  public acceptFriendRequest(fromUsername: string): { ok: boolean } {
    const clean = fromUsername.trim()
    const low = clean.toLowerCase()
    const self = this.getSelfUsername()
    const req = this.incomingRequests.get(low)
    const finalName = req?.username ?? clean
    this.addFriendInternal(finalName)

    if (self) {
      const now = Date.now()
      // Clear retained request topic and notify sender both live (inbox) and retained (acc)
      obsidianPresenceService.publishRaw(`${REQ_PREFIX}${self.toLowerCase()}/${low}`, '', true)
      obsidianPresenceService.publishRaw(
        `${INBOX_PREFIX}${low}`,
        JSON.stringify({ type: 'friend_accept', from: self, timestamp: now }),
        false
      )
      obsidianPresenceService.publishRaw(
        `${ACC_PREFIX}${low}/${self.toLowerCase()}`,
        JSON.stringify({ from: self, timestamp: now }),
        true
      )
    }
    return { ok: true }
  }

  public declineFriendRequest(fromUsername: string): { ok: boolean } {
    const low = fromUsername.trim().toLowerCase()
    const self = this.getSelfUsername()
    this.incomingRequests.delete(low)
    if (self) {
      obsidianPresenceService.publishRaw(`${REQ_PREFIX}${self.toLowerCase()}/${low}`, '', true)
    }
    return { ok: true }
  }

  public removeFriend(username: string): { ok: boolean } {
    const low = username.trim().toLowerCase()
    const self = this.getSelfUsername()
    this.db.friends = this.db.friends.filter((f) => f.username.toLowerCase() !== low)
    this.db.outgoingRequests = this.db.outgoingRequests.filter((r) => r.username.toLowerCase() !== low)
    this.saveDb()
    if (self) {
      obsidianPresenceService.publishRaw(
        `${INBOX_PREFIX}${low}`,
        JSON.stringify({ type: 'friend_remove', from: self, timestamp: Date.now() }),
        false
      )
    }
    return { ok: true }
  }

  public sendDirectMessage(toUsername: string, text: string): { ok: boolean; error?: string } {
    const self = this.getSelfUsername()
    const cleanTo = toUsername.trim()
    const rawTrim = text.trim()
    const isImg = rawTrim.startsWith('[OBS_IMG:')
    const cleanText = rawTrim.slice(0, isImg ? 75000 : 280)
    if (!self || !cleanTo || !cleanText) {
      return { ok: false, error: 'Messaggio vuoto o destinatario mancante.' }
    }
    const now = Date.now()
    const key = cleanTo.toLowerCase()
    const entry: DirectMessageEntry = {
      id: `dm-${now}-${Math.random().toString(36).slice(2, 6)}`,
      from: self,
      to: cleanTo,
      text: cleanText,
      timestamp: now
    }
    const list = this.db.messagesByFriend[key] ?? []
    this.db.messagesByFriend[key] = [...list.slice(-79), entry]
    this.saveDb()

    obsidianPresenceService.publishRaw(
      `${INBOX_PREFIX}${key}`,
      JSON.stringify({ type: 'dm', from: self, text: cleanText, timestamp: now }),
      false
    )
    return { ok: true }
  }

  public sendWorldInvite(toUsername?: string): { ok: boolean; sentCount: number; error?: string } {
    const host = worldHostService.getActiveHost()
    const self = this.getSelfUsername()
    if (!host || !self) {
      return {
        ok: false,
        sentCount: 0,
        error: 'Nessun mondo in hosting attivo. Apri un mondo e clicca "Host Mondo Gratis".'
      }
    }

    const targets = toUsername
      ? [toUsername.trim()]
      : this.db.friends
          .filter((f) => Boolean(obsidianPresenceService.getPeer(f.username)))
          .map((f) => f.username)

    let sent = 0
    for (const target of targets) {
      const ok = obsidianPresenceService.publishRaw(
        `${INBOX_PREFIX}${target.toLowerCase()}`,
        JSON.stringify({
          type: 'world_invite',
          from: self,
          worldName: host.worldName,
          roomCode: host.roomCode,
          directAddress: host.directAddress,
          mcVersion: host.mcVersion,
          timestamp: Date.now()
        }),
        false
      )
      if (ok) sent++
    }
    return { ok: true, sentCount: sent }
  }

  public getSnapshot(): SocialSnapshot {
    const self = this.getSelfUsername()
    const selfLow = self.toLowerCase()
    const onlinePeers = obsidianPresenceService.getOnlinePeers()
    const peerMap = new Map(onlinePeers.map((p) => [p.username.toLowerCase(), p]))

    const friends: FriendEntry[] = this.db.friends
      .map((f) => {
        const peer = peerMap.get(f.username.toLowerCase())
        return {
          username: peer?.username ?? f.username,
          online: Boolean(peer),
          activity: peer?.hostingWorld
            ? `Hostando ${peer.hostingWorld.worldName}`
            : peer?.activity ?? (peer ? 'Online su Obsidian' : 'Offline'),
          mcVersion: peer?.mcVersion,
          currentServer: peer?.currentServer ?? null,
          hostingWorld: peer?.hostingWorld ?? null,
          skinB64: peer?.skinB64 ?? null,
          logoColor: peer?.logoColor ?? 'purple',
          addedAt: f.addedAt
        }
      })
      .sort((a, b) => {
        if (a.hostingWorld && !b.hostingWorld) return -1
        if (!a.hostingWorld && b.hostingWorld) return 1
        if (a.online !== b.online) return a.online ? -1 : 1
        return a.username.localeCompare(b.username)
      })

    const friendLowSet = new Set(this.db.friends.map((f) => f.username.toLowerCase()))
    const hostedWorlds: HostedWorldInfo[] = []
    for (const peer of onlinePeers) {
      if (peer.username.toLowerCase() === selfLow) continue
      const hw = peer.hostingWorld
      if (!hw || !hw.roomCode) continue
      if (hw.visibility === 'public' || friendLowSet.has(peer.username.toLowerCase())) {
        hostedWorlds.push(hw)
      }
    }

    const cutoff = Date.now() - 10 * 60 * 1000
    this.recentInvites = this.recentInvites.filter((i) => i.timestamp >= cutoff)

    return {
      selfUsername: self,
      mqttConnected: obsidianPresenceService.isConnected(),
      onlineTotal: onlinePeers.length,
      friends,
      incomingRequests: Array.from(this.incomingRequests.values()).sort(
        (a, b) => b.createdAt - a.createdAt
      ),
      outgoingRequests: this.db.outgoingRequests.map((r) => ({
        username: r.username,
        direction: 'outgoing' as const,
        createdAt: r.createdAt
      })),
      hostedWorlds,
      recentInvites: [...this.recentInvites],
      messagesByFriend: this.db.messagesByFriend,
      activeHost: worldHostService.getActiveHost()
    }
  }
}

export const friendsService = new FriendsService()
