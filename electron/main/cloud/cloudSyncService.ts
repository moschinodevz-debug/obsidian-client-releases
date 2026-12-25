import fs from 'fs'
import path from 'path'
import os from 'os'
import crypto from 'crypto'
import zlib from 'zlib'
import axios from 'axios'
import { app } from 'electron'
import type {
  Account,
  CloudSyncBundle,
  CloudSyncSnapshotInfo
} from '../../../src/types/client'
import { obsidianPresenceService } from '../social/obsidianPresenceService'
import { configManager } from '../store/configManager'

const SYNC_API_URL = 'https://obsidian-client-web.vercel.app/api/sync'
const MQTT_SYNC_PREFIX = 'obsidian-mc-net/v1/cloudsync/'
const MAX_LOCAL_SNAPSHOTS = 10

function getVaultDir(): string {
  const dir = path.join(app.getPath('userData'), 'cloud-sync-snapshots')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function getLatestMetaPath(): string {
  return path.join(getVaultDir(), 'meta.json')
}

function readPortableOptions(gameDirectory: string, mcVersion: string, profileId?: string): Record<string, string> {
  const resolvedGame = configManager.resolveGameDirectory(gameDirectory)
  const sharedOptsPath = path.join(resolvedGame, 'shared', 'shared-options.json')
  const collected: Record<string, string> = {}
  if (fs.existsSync(sharedOptsPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(sharedOptsPath, 'utf-8')) as {
        options?: Record<string, string>
      }
      if (parsed?.options && typeof parsed.options === 'object') {
        Object.assign(collected, parsed.options)
      }
    } catch {
      // ignore
    }
  }
  // Overlay newest keys from active profile's options.txt if present
  try {
    const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion, profileId)
    const optsPath = path.join(profileDir, 'options.txt')
    if (fs.existsSync(optsPath)) {
      const lines = fs.readFileSync(optsPath, 'utf-8').split(/\r?\n/)
      for (const line of lines) {
        const idx = line.indexOf(':')
        if (idx <= 0) continue
        const k = line.slice(0, idx).trim()
        const v = line.slice(idx + 1).trim()
        if (
          k.startsWith('key_') ||
          k.startsWith('soundCategory_') ||
          k.startsWith('modelPart_') ||
          [
            'fov',
            'mouseSensitivity',
            'gamma',
            'renderDistance',
            'simulationDistance',
            'graphicsMode',
            'graphicsPreset',
            'ao',
            'clouds',
            'renderClouds',
            'particles',
            'guiScale',
            'lang',
            'maxFps',
            'enableVsync',
            'fullscreen'
          ].includes(k)
        ) {
          collected[k] = v
        }
      }
    }
  } catch {
    // ignore
  }
  return collected
}

function applyPortableOptions(
  gameDirectory: string,
  mcVersion: string,
  profileId: string | undefined,
  options: Record<string, string> | undefined
): void {
  if (!options || typeof options !== 'object' || Object.keys(options).length === 0) return
  try {
    const resolvedGame = configManager.resolveGameDirectory(gameDirectory)
    const sharedDir = path.join(resolvedGame, 'shared')
    fs.mkdirSync(sharedDir, { recursive: true })
    fs.writeFileSync(
      path.join(sharedDir, 'shared-options.json'),
      JSON.stringify({ updatedAt: Date.now(), options }, null, 2),
      'utf-8'
    )

    const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion, profileId)
    const optsPath = path.join(profileDir, 'options.txt')
    const map = new Map<string, string>()
    if (fs.existsSync(optsPath)) {
      for (const line of fs.readFileSync(optsPath, 'utf-8').split(/\r?\n/)) {
        const idx = line.indexOf(':')
        if (idx > 0) map.set(line.slice(0, idx), line.slice(idx + 1))
      }
    }
    for (const [k, v] of Object.entries(options)) {
      map.set(k, v)
    }
    const content = Array.from(map.entries())
      .map(([k, v]) => `${k}:${v}`)
      .join('\n')
    fs.writeFileSync(optsPath, content, 'utf-8')
  } catch {
    // non-fatal
  }
}

function deriveMqttKeyAndTopic(account: Account | null | undefined): { topic: string; key: Buffer } | null {
  const seed = account?.cloudToken
    ? `token:${account.cloudToken}`
    : account?.username
      ? `user:${account.username.toLowerCase()}:${obsidianPresenceService.getLocalDeviceId()}`
      : null
  if (!seed) return null
  const key = crypto.createHash('sha256').update(`obsidian-sync-v6:${seed}`).digest()
  const topicHash = crypto.createHash('sha256').update(`topic:${seed}`).digest('hex').slice(0, 28)
  return { topic: `${MQTT_SYNC_PREFIX}${topicHash}`, key }
}

function encryptBundle(bundle: CloudSyncBundle, key: Buffer): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const compressed = zlib.deflateSync(Buffer.from(JSON.stringify(bundle), 'utf8'))
  const enc = Buffer.concat([cipher.update(compressed), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([Buffer.from('OS6', 'ascii'), iv, tag, enc]).toString('base64')
}

function decryptBundle(b64: string, key: Buffer): CloudSyncBundle | null {
  try {
    const raw = Buffer.from(b64, 'base64')
    if (raw.length < 3 + 12 + 16 + 4) return null
    if (raw.subarray(0, 3).toString('ascii') !== 'OS6') return null
    const iv = raw.subarray(3, 15)
    const tag = raw.subarray(15, 31)
    const enc = raw.subarray(31)
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    const inflated = zlib.inflateSync(Buffer.concat([decipher.update(enc), decipher.final()]))
    return JSON.parse(inflated.toString('utf8')) as CloudSyncBundle
  } catch {
    return null
  }
}

class CloudSyncService {
  private lastMqttBundle = new Map<string, CloudSyncBundle>()
  private mqttListenerAttached = false
  private subscribedTopics = new Set<string>()

  private ensureMqttListener(): void {
    if (this.mqttListenerAttached) return
    this.mqttListenerAttached = true
    obsidianPresenceService.onSocialTopicMessage((topic, payload) => {
      if (!topic.startsWith(MQTT_SYNC_PREFIX) || !payload) return
      try {
        const msg = JSON.parse(payload) as { enc?: string; updatedAt?: number }
        if (msg?.enc) {
          this.rawMqttPayloads.set(topic, msg.enc)
        }
      } catch {
        // ignore
      }
    })
  }
  private rawMqttPayloads = new Map<string, string>()

  private saveLocalSnapshot(bundle: CloudSyncBundle, source: CloudSyncSnapshotInfo['source']): CloudSyncSnapshotInfo {
    const dir = getVaultDir()
    const id = `snap-${bundle.updatedAt}-${crypto.randomBytes(2).toString('hex')}`
    const filePath = path.join(dir, `${id}.json`)
    const json = JSON.stringify(bundle)
    fs.writeFileSync(filePath, json, 'utf-8')

    // Prune older snapshots keeping newest MAX_LOCAL_SNAPSHOTS
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.startsWith('snap-') && f.endsWith('.json'))
      .map((f) => ({ name: f, mtime: fs.statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.mtime - a.mtime)
    for (const stale of files.slice(MAX_LOCAL_SNAPSHOTS)) {
      try {
        fs.unlinkSync(path.join(dir, stale.name))
      } catch {
        // ignore
      }
    }

    const meta = { lastSyncAt: bundle.updatedAt, source }
    fs.writeFileSync(getLatestMetaPath(), JSON.stringify(meta, null, 2), 'utf-8')

    return {
      id,
      createdAt: bundle.updatedAt,
      deviceLabel: bundle.deviceLabel,
      sizeBytes: Buffer.byteLength(json, 'utf8'),
      source
    }
  }

  public listLocalSnapshots(): { snapshots: CloudSyncSnapshotInfo[]; lastSyncAt: number | null } {
    const dir = getVaultDir()
    const snapshots: CloudSyncSnapshotInfo[] = []
    for (const f of fs.readdirSync(dir)) {
      if (!f.startsWith('snap-') || !f.endsWith('.json')) continue
      try {
        const full = path.join(dir, f)
        const st = fs.statSync(full)
        const parsed = JSON.parse(fs.readFileSync(full, 'utf-8')) as CloudSyncBundle
        snapshots.push({
          id: f.replace(/\.json$/, ''),
          createdAt: parsed.updatedAt || st.mtimeMs,
          deviceLabel: parsed.deviceLabel || 'PC Locale',
          sizeBytes: st.size,
          source: 'local'
        })
      } catch {
        // ignore corrupt snapshot
      }
    }
    snapshots.sort((a, b) => b.createdAt - a.createdAt)
    let lastSyncAt: number | null = snapshots[0]?.createdAt ?? null
    try {
      if (fs.existsSync(getLatestMetaPath())) {
        const meta = JSON.parse(fs.readFileSync(getLatestMetaPath(), 'utf-8')) as { lastSyncAt?: number }
        if (typeof meta.lastSyncAt === 'number') lastSyncAt = meta.lastSyncAt
      }
    } catch {
      // ignore
    }
    return { snapshots, lastSyncAt }
  }

  public buildBundle(
    partial: Omit<CloudSyncBundle, 'schemaVersion' | 'updatedAt' | 'deviceLabel' | 'videoAndKeybinds'>,
    gameDirectory: string,
    mcVersion: string,
    profileId?: string
  ): CloudSyncBundle {
    const normalizedProfiles = partial.profiles
      ? {
          activeProfileId: partial.profiles.activeProfileId,
          profiles: partial.profiles.profiles.map((p) => ({ ...p, gameDirectory: '' }))
        }
      : undefined
    return {
      schemaVersion: 1,
      updatedAt: Date.now(),
      deviceLabel: os.hostname() || 'Obsidian PC',
      accountUsername: partial.accountUsername,
      hudAndMods: partial.hudAndMods,
      locker: partial.locker,
      profiles: normalizedProfiles,
      videoAndKeybinds: readPortableOptions(gameDirectory, mcVersion, profileId)
    }
  }

  public async pushSync(params: {
    bundle: Omit<CloudSyncBundle, 'schemaVersion' | 'updatedAt' | 'deviceLabel' | 'videoAndKeybinds'>
    account?: Account | null
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }): Promise<{ ok: boolean; updatedAt: number; channels: string[]; error?: string }> {
    this.ensureMqttListener()
    const full = this.buildBundle(params.bundle, params.gameDirectory, params.mcVersion, params.profileId)
    const channels: string[] = []

    // Tier 1: Local Vault Snapshot
    this.saveLocalSnapshot(full, 'local')
    channels.push('Vault Locale')

    // Tier 2: Obsidian ID Vercel Blob Cloud Sync (when authenticated)
    if (params.account?.cloudToken) {
      try {
        const res = await axios.put(SYNC_API_URL, full, {
          headers: {
            Authorization: `Bearer ${params.account.cloudToken}`,
            'Content-Type': 'application/json'
          },
          timeout: 8000
        })
        if (res.status >= 200 && res.status < 300) {
          channels.push('Obsidian Cloud')
        }
      } catch {
        // graceful fallback if API endpoint not deployed or offline
      }
    }

    // Tier 3: Encrypted MQTT WSS retained snapshot (instant cross-device sync)
    const mqttCred = deriveMqttKeyAndTopic(params.account)
    if (mqttCred) {
      if (!this.subscribedTopics.has(mqttCred.topic)) {
        this.subscribedTopics.add(mqttCred.topic)
        obsidianPresenceService.subscribeTopic(mqttCred.topic)
      }
      try {
        const enc = encryptBundle(full, mqttCred.key)
        if (enc.length < 180_000) {
          const ok = obsidianPresenceService.publishRaw(
            mqttCred.topic,
            JSON.stringify({ enc, updatedAt: full.updatedAt }),
            true
          )
          if (ok) {
            this.lastMqttBundle.set(mqttCred.topic, full)
            channels.push('Rete Cifrata WSS')
          }
        }
      } catch {
        // non-fatal
      }
    }

    return { ok: true, updatedAt: full.updatedAt, channels }
  }

  public async pullSync(params: {
    account?: Account | null
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }): Promise<{ ok: boolean; source?: 'cloud' | 'mqtt' | 'local'; bundle?: CloudSyncBundle; error?: string }> {
    this.ensureMqttListener()

    // 1. Try Obsidian ID Cloud API
    if (params.account?.cloudToken) {
      try {
        const res = await axios.get<{ ok?: boolean; bundle?: CloudSyncBundle | null }>(SYNC_API_URL, {
          headers: { Authorization: `Bearer ${params.account.cloudToken}` },
          timeout: 8000
        })
        if (res.data?.bundle) {
          applyPortableOptions(params.gameDirectory, params.mcVersion, params.profileId, res.data.bundle.videoAndKeybinds)
          return { ok: true, source: 'cloud', bundle: res.data.bundle }
        }
      } catch {
        // fall through to MQTT / local
      }
    }

    // 2. Try MQTT encrypted retained snapshot
    const mqttCred = deriveMqttKeyAndTopic(params.account)
    if (mqttCred) {
      if (!this.subscribedTopics.has(mqttCred.topic)) {
        this.subscribedTopics.add(mqttCred.topic)
        obsidianPresenceService.subscribeTopic(mqttCred.topic)
        await new Promise((r) => setTimeout(r, 450))
      }
      const enc = this.rawMqttPayloads.get(mqttCred.topic)
      if (enc) {
        const dec = decryptBundle(enc, mqttCred.key)
        if (dec) {
          applyPortableOptions(params.gameDirectory, params.mcVersion, params.profileId, dec.videoAndKeybinds)
          return { ok: true, source: 'mqtt', bundle: dec }
        }
      }
    }

    // 3. Fallback to newest local vault snapshot
    const list = this.listLocalSnapshots().snapshots
    if (list.length > 0) {
      const restored = this.restoreLocalSnapshot({
        snapshotId: list[0].id,
        gameDirectory: params.gameDirectory,
        mcVersion: params.mcVersion,
        profileId: params.profileId
      })
      if (restored.ok && restored.bundle) {
        return { ok: true, source: 'local', bundle: restored.bundle }
      }
    }

    return { ok: false, error: 'Nessun backup Cloud Sync trovato per questo account.' }
  }

  public restoreLocalSnapshot(params: {
    snapshotId: string
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }): { ok: boolean; bundle?: CloudSyncBundle; error?: string } {
    try {
      const safeId = params.snapshotId.replace(/[^a-zA-Z0-9._-]/g, '')
      const fullPath = path.join(getVaultDir(), `${safeId}.json`)
      if (!fs.existsSync(fullPath)) {
        return { ok: false, error: 'Snapshot locale non trovato.' }
      }
      const bundle = JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as CloudSyncBundle
      applyPortableOptions(params.gameDirectory, params.mcVersion, params.profileId, bundle.videoAndKeybinds)
      return { ok: true, bundle }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  }

  public exportSyncCode(params: {
    bundle: Omit<CloudSyncBundle, 'schemaVersion' | 'updatedAt' | 'deviceLabel' | 'videoAndKeybinds'>
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }): { ok: boolean; code?: string; error?: string } {
    try {
      const full = this.buildBundle(params.bundle, params.gameDirectory, params.mcVersion, params.profileId)
      const compressed = zlib.deflateSync(Buffer.from(JSON.stringify(full), 'utf8'))
      return { ok: true, code: `OBS6-${compressed.toString('base64url')}` }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  }

  public importSyncCode(params: {
    code: string
    gameDirectory: string
    mcVersion: string
    profileId?: string
  }): { ok: boolean; bundle?: CloudSyncBundle; error?: string } {
    try {
      const clean = params.code.trim()
      if (!clean.startsWith('OBS6-')) {
        return { ok: false, error: 'Codice Sync non valido (deve iniziare con OBS6-).' }
      }
      const inflated = zlib.inflateSync(Buffer.from(clean.slice(5), 'base64url'))
      const bundle = JSON.parse(inflated.toString('utf8')) as CloudSyncBundle
      if (!bundle || typeof bundle !== 'object') {
        return { ok: false, error: 'Contenuto codice sync corrotto.' }
      }
      this.saveLocalSnapshot(bundle, 'code')
      applyPortableOptions(params.gameDirectory, params.mcVersion, params.profileId, bundle.videoAndKeybinds)
      return { ok: true, bundle }
    } catch (err) {
      return { ok: false, error: `Codice non leggibile: ${err instanceof Error ? err.message : String(err)}` }
    }
  }
}

export const cloudSyncService = new CloudSyncService()
