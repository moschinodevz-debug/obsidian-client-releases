import http from 'http'
import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import crypto from 'crypto'
import axios from 'axios'
import { app, BrowserWindow } from 'electron'
import type { Account, SkinModel } from '../../../src/types/client'
import { obsidianPresenceService } from '../social/obsidianPresenceService'
import { friendsService } from '../social/friendsService'
import { partyVoiceService } from '../social/partyVoiceService'
import { worldHostService } from '../social/worldHostService'
import { ccgService } from '../social/ccgService'
import { systemMediaService } from '../media/systemMediaService'
import { authService } from './authService'
import { configManager } from '../store/configManager'

// Minimal CRC32 + PNG generator so capes always have real valid PNG textures on disk
const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

export function createProceduralPng(
  width: number,
  height: number,
  pixelFn: (x: number, y: number) => [number, number, number, number]
): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 4))
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4)
    raw[rowStart] = 0 // Filter type: None
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y)
      const px = rowStart + 1 + x * 4
      raw[px] = r
      raw[px + 1] = g
      raw[px + 2] = b
      raw[px + 3] = a
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const num = parseInt(clean.length === 6 ? clean : '7C3AED', 16)
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255]
}

const CAPE_PALETTES: Record<string, [string, string, string]> = {
  'cape-obsidian-block': ['#13091F', '#6D28D9', '#D946EF'],
  'cape-thasup-purple': ['#3B0764', '#7E22CE', '#FDE047'],
  'cape-liquid-amethyst': ['#1A0B2E', '#9333EA', '#E9D5FF'],
  'cape-crying-obsidian': ['#0D0718', '#581C87', '#C084FC'],
  'cape-royal-monarch': ['#140B29', '#7C3AED', '#DDD6FE'],
  'cape-aurora-village': ['#171036', '#8B5CF6', '#F0ABFC'],
  'cape-obsidian-eclipse': ['#1E1038', '#7C3AED', '#06B6D4'],
  'cape-cyber-pulse': ['#081826', '#06B6D4', '#22D3EE'],
  'cape-void-galaxy': ['#0B0820', '#9333EA', '#F472B6'],
  'cape-obsidian-flame': ['#26080D', '#F43F5E', '#F59E0B'],
  'cape-emerald-aurora': ['#06201A', '#10B981', '#34D399'],
  'cape-dragon-emblem': ['#12081F', '#A855F7', '#E879F9'],
  'cape-optifine-classic': ['#1F2433', '#6366F1', '#FFFFFF'],
  'cape-migrator-gold': ['#5B1118', '#D97706', '#FDE68A'],
  'cape-christmas-festive': ['#B91C1C', '#15803D', '#FFFFFF'],
  'cape-sakura-night': ['#1E0B24', '#BE185D', '#F9A8D4'],
  'cape-frost-glacier': ['#082F49', '#0284C7', '#BAE6FD'],
  'cape-blood-moon': ['#1A0509', '#991B1B', '#FB7185'],
  'cape-golden-imperium': ['#271705', '#B45309', '#FEF08A'],
  'cape-cyber-matrix': ['#031912', '#059669', '#6EE7B7'],
  'cape-starlight-cosmos': ['#070B1E', '#4338CA', '#E0E7FF'],
  'cape-samurai-ronin': ['#18181B', '#7F1D1D', '#FBBF24'],
  'cape-thunder-storm': ['#0C1427', '#1D4ED8', '#38BDF8'],
  'cape-abyssal-kraken': ['#041C1F', '#0F766E', '#5EEAD4'],
  'cape-diamond-prestige': ['#0F172A', '#06B6D4', '#E0F2FE']
}

function generateCapePng(capeId: string): Buffer {
  if (capeId === 'cape-christmas-festive') {
    return createProceduralPng(64, 32, (x, y) => {
      if (x >= 1 && x <= 10 && y >= 1 && y <= 16) {
        if (y >= 14) return [21, 128, 61, 255]
        return (x + y) % 4 < 2 ? [220, 38, 38, 255] : [255, 255, 255, 255]
      }
      if ((x * 37 + y * 17) % 29 === 0) return [255, 255, 255, 255]
      return [185, 28, 28, 255]
    })
  }

  if (capeId === 'cape-obsidian-block' || capeId === 'cape-crying-obsidian') {
    const isTears = capeId === 'cape-crying-obsidian'
    return createProceduralPng(64, 32, (x, y) => {
      const inFront = x >= 1 && x <= 10 && y >= 1 && y <= 16
      if (inFront && (x === 1 || x === 10 || y === 1 || y === 16)) {
        return [147, 51, 234, 255]
      }
      const vein =
        (inFront && Math.abs(x - 6) + Math.abs(y - 9) <= 3 && (x + y) % 2 === 0) ||
        (isTears && inFront && (x === 3 || x === 8) && y >= 6 && y <= 13)
      if (vein) return [217, 70, 239, 255]
      const t = Math.min(1, y / 18)
      return [Math.round(16 + t * 55), Math.round(8 + t * 18), Math.round(32 + t * 98), 255]
    })
  }

  if (capeId === 'cape-thasup-purple') {
    return createProceduralPng(64, 32, (x, y) => {
      // Canary yellow tilted halo at upper chest, royal purple horns below
      if (y === 4 && x >= 3 && x <= 8) return [253, 224, 71, 255]
      if (y === 5 && (x === 3 || x === 8)) return [253, 224, 71, 255]
      if ((x === 3 || x === 8) && y >= 7 && y <= 11) return [126, 34, 206, 255]
      if ((x === 4 || x === 7) && y >= 9 && y <= 12) return [168, 85, 247, 255]
      const t = Math.min(1, y / 18)
      return [Math.round(45 + t * 48), Math.round(8 + t * 18), Math.round(86 + t * 88), 255]
    })
  }

  if (capeId === 'cape-liquid-amethyst' || capeId === 'cape-royal-monarch' || capeId === 'cape-aurora-village') {
    const [c1, c2, c3] = CAPE_PALETTES[capeId] ?? CAPE_PALETTES['cape-liquid-amethyst']
    const rgb1 = hexToRgb(c1)
    const rgb2 = hexToRgb(c2)
    const rgb3 = hexToRgb(c3)
    return createProceduralPng(64, 32, (x, y) => {
      const wave = Math.sin(x * 0.55 + y * 0.35)
      if (x >= 1 && x <= 10 && y >= 1 && y <= 16 && Math.abs(wave) > 0.88) {
        return [rgb3[0], rgb3[1], rgb3[2], 255]
      }
      const t = Math.min(1, Math.max(0, y / 18))
      return [
        Math.round(rgb1[0] * (1 - t) + rgb2[0] * t),
        Math.round(rgb1[1] * (1 - t) + rgb2[1] * t),
        Math.round(rgb1[2] * (1 - t) + rgb2[2] * t),
        255
      ]
    })
  }

  const [c1, c2, c3] = CAPE_PALETTES[capeId] ?? CAPE_PALETTES['cape-obsidian-eclipse']
  const rgb1 = hexToRgb(c1)
  const rgb2 = hexToRgb(c2)
  const rgb3 = hexToRgb(c3)

  return createProceduralPng(64, 32, (x, y) => {
    const t = Math.min(1, Math.max(0, y / 18))
    const dx = x - 6
    const dy = y - 8
    const dist = Math.hypot(dx, dy)
    if (x >= 1 && x <= 11 && y >= 1 && y <= 17 && dist >= 2.2 && dist <= 3.6) {
      return [rgb3[0], rgb3[1], rgb3[2], 255]
    }
    const r = Math.round(rgb1[0] * (1 - t) + rgb2[0] * t)
    const g = Math.round(rgb1[1] * (1 - t) + rgb2[1] * t)
    const b = Math.round(rgb1[2] * (1 - t) + rgb2[2] * t)
    return [r, g, b, 255]
  })
}

interface ResolvedSkinPayload {
  found: boolean
  skinUrl: string | null
  capeUrl: string | null
  model: 'SLIM' | 'WIDE'
  hash: string | null
}

interface CachedResolveEntry {
  expiresAt: number
  payload: ResolvedSkinPayload
}

class SkinCapeServer {
  private server: http.Server | null = null
  private port = 25586
  private storageDir = ''
  private activeLocalAccount: Account | null = null
  private skinPriority: 'server' | 'obsidian' = 'server'
  private autoSyncSkinsRestorer = true
  private resolveCache = new Map<string, CachedResolveEntry>()
  private publicUrlCacheLoaded = false
  private publicUrlCache: Record<string, { url: string; host: string; uploadedAt: number; expiresAt: number }> = {}
  private publicUrlUploadInFlight = new Map<string, Promise<string | null>>()
  private activePublicSkinState: {
    username: string
    hash: string
    command: string | null
    fallbackCommand: string | null
    sourceType: 'mojang' | 'url' | 'none'
    url: string | null
    updatedAt: number
  } = {
    username: '',
    hash: '',
    command: null,
    fallbackCommand: null,
    sourceType: 'none',
    url: null,
    updatedAt: 0
  }
  private mojangSkinVerifyCache = new Map<
    string,
    { exists: boolean; sha256: string | null; variant: 'classic' | 'slim'; expiresAt: number }
  >()
  private activeSessionAlias: string | null = null
  private allowedMediaFiles = new Map<string, string>()
  private mediaTokenByPath = new Map<string, string>()

  public registerAllowedMediaFile(realFilePath: string): string {
    const existing = this.mediaTokenByPath.get(realFilePath)
    if (existing) {
      return `http://127.0.0.1:${this.port}/media/${existing}`
    }
    const token = crypto.createHash('sha256').update(realFilePath).digest('hex').slice(0, 24)
    this.allowedMediaFiles.set(token, realFilePath)
    this.mediaTokenByPath.set(realFilePath, token)
    return `http://127.0.0.1:${this.port}/media/${token}`
  }

  public setSkinPriority(priority: 'server' | 'obsidian'): void {
    this.skinPriority = priority === 'obsidian' ? 'obsidian' : 'server'
  }

  public getSkinPriority(): 'server' | 'obsidian' {
    return this.skinPriority
  }

  public setAutoSyncSkinsRestorer(enabled: boolean): void {
    this.autoSyncSkinsRestorer = enabled !== false
  }

  public getAutoSyncSkinsRestorer(): boolean {
    return this.autoSyncSkinsRestorer
  }

  private getPublicUrlCachePath(): string {
    const { texturesDir } = this.ensureDirs()
    return path.join(texturesDir, 'public-urls.json')
  }

  private loadPublicUrlCache(): void {
    if (this.publicUrlCacheLoaded) return
    this.publicUrlCacheLoaded = true
    try {
      const cachePath = this.getPublicUrlCachePath()
      if (fs.existsSync(cachePath)) {
        const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf-8'))
        if (parsed && typeof parsed === 'object') {
          this.publicUrlCache = parsed
        }
      }
    } catch {
      this.publicUrlCache = {}
    }
  }

  private savePublicUrlCache(): void {
    try {
      fs.writeFileSync(
        this.getPublicUrlCachePath(),
        JSON.stringify(this.publicUrlCache, null, 2),
        'utf-8'
      )
    } catch {
      // ignore cache write error
    }
  }

  private buildMultipartPayload(
    fields: Record<string, string>,
    fileField: string,
    filename: string,
    fileBuffer: Buffer
  ): { body: Buffer; contentType: string } {
    const boundary = `----ObsidianSkin${crypto.randomBytes(12).toString('hex')}`
    const chunks: Buffer[] = []
    for (const [key, val] of Object.entries(fields)) {
      chunks.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${val}\r\n`,
          'utf-8'
        )
      )
    }
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${fileField}"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`,
        'utf-8'
      )
    )
    chunks.push(fileBuffer)
    chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf-8'))
    return {
      body: Buffer.concat(chunks),
      contentType: `multipart/form-data; boundary=${boundary}`
    }
  }

  private getCachedPublicUrl(sha: string): string | null {
    this.loadPublicUrlCache()
    const entry = this.publicUrlCache[sha]
    if (!entry || !entry.url) return null
    if (entry.host === 'tmpfiles' || entry.url.includes('tmpfiles.org')) {
      delete this.publicUrlCache[sha]
      this.savePublicUrlCache()
      return null
    }
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      delete this.publicUrlCache[sha]
      this.savePublicUrlCache()
      return null
    }
    return entry.url
  }

  private async verifyMojangSkinMatches(
    mojangName: string,
    localBuf: Buffer | null,
    desiredVariant: 'classic' | 'slim'
  ): Promise<boolean> {
    const clean = mojangName.trim()
    if (!/^[a-zA-Z0-9_]{3,16}$/.test(clean)) return false
    const key = clean.toLowerCase()
    const now = Date.now()
    let info = this.mojangSkinVerifyCache.get(key)
    if (!info || info.expiresAt <= now) {
      info = { exists: false, sha256: null, variant: 'classic', expiresAt: now + 30 * 60 * 1000 }
      try {
        const prof = await axios.get<{ id?: string }>(
          `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(clean)}`,
          { timeout: 4500 }
        )
        if (prof.data?.id) {
          const sess = await axios.get<{ properties?: { name: string; value: string }[] }>(
            `https://sessionserver.mojang.com/session/minecraft/profile/${prof.data.id}`,
            { timeout: 4500 }
          )
          const texProp = sess.data.properties?.find((p) => p.name === 'textures')
          if (texProp?.value) {
            const decoded = JSON.parse(Buffer.from(texProp.value, 'base64').toString('utf8')) as {
              textures?: { SKIN?: { url?: string; metadata?: { model?: string } } }
            }
            const skinInfo = decoded.textures?.SKIN
            if (skinInfo?.url) {
              const imgRes = await axios.get<ArrayBuffer>(skinInfo.url, {
                responseType: 'arraybuffer',
                timeout: 6000
              })
              const sha = crypto.createHash('sha256').update(Buffer.from(imgRes.data)).digest('hex')
              info = {
                exists: true,
                sha256: sha,
                variant: skinInfo.metadata?.model === 'slim' ? 'slim' : 'classic',
                expiresAt: now + 30 * 60 * 1000
              }
            }
          }
        }
      } catch {
        // Network offline/rate-limited: keep short negative TTL
        info.expiresAt = now + 2 * 60 * 1000
      }
      this.mojangSkinVerifyCache.set(key, info)
    }

    if (!info.exists) return false
    if (!localBuf) return true
    const localSha = crypto.createHash('sha256').update(localBuf).digest('hex')
    return info.sha256 === localSha && info.variant === desiredVariant
  }

  public async uploadSkinPngToPublicHost(buf: Buffer, sha: string): Promise<string | null> {
    const cached = this.getCachedPublicUrl(sha)
    if (cached) return cached

    const existing = this.publicUrlUploadInFlight.get(sha)
    if (existing) return existing

    const task = (async (): Promise<string | null> => {
      const now = Date.now()

      // 1) Litterbox (fast direct image/png CDN, 72h TTL)
      try {
        const { body, contentType } = this.buildMultipartPayload(
          { reqtype: 'fileupload', time: '72h' },
          'fileToUpload',
          `obsidian_${sha.slice(0, 12)}.png`,
          buf
        )
        const resp = await axios.post<string>(
          'https://litterbox.catbox.moe/resources/internals/api.php',
          body,
          {
            headers: { 'Content-Type': contentType, 'User-Agent': 'ObsidianClient/3.4.0' },
            responseType: 'text',
            timeout: 8000
          }
        )
        const url = typeof resp.data === 'string' ? resp.data.trim() : ''
        if (url.startsWith('https://')) {
          this.publicUrlCache[sha] = {
            url,
            host: 'litterbox',
            uploadedAt: now,
            expiresAt: now + 48 * 3600 * 1000
          }
          this.savePublicUrlCache()
          return url
        }
      } catch {
        // try fallback host
      }

      // 2) Catbox.moe (persistent direct PNG link, fast timeout so blocked networks fail fast)
      try {
        const { body, contentType } = this.buildMultipartPayload(
          { reqtype: 'fileupload' },
          'fileToUpload',
          `obsidian_${sha.slice(0, 12)}.png`,
          buf
        )
        const resp = await axios.post<string>('https://catbox.moe/user/api.php', body, {
          headers: { 'Content-Type': contentType, 'User-Agent': 'ObsidianClient/3.4.0' },
          responseType: 'text',
          timeout: 4500
        })
        const url = typeof resp.data === 'string' ? resp.data.trim() : ''
        if (url.startsWith('https://')) {
          this.publicUrlCache[sha] = {
            url,
            host: 'catbox',
            uploadedAt: now,
            expiresAt: now + 30 * 24 * 3600 * 1000
          }
          this.savePublicUrlCache()
          return url
        }
      } catch {
        // try fallback host
      }

      // 3) FreeImage.host / iili.io (persistent direct image/png URL)
      try {
        const { body, contentType } = this.buildMultipartPayload(
          { key: '6d207e02198a847aa98d0a2a901485a5', action: 'upload', format: 'json' },
          'source',
          `obsidian_${sha.slice(0, 12)}.png`,
          buf
        )
        const resp = await axios.post<{ image?: { url?: string } }>(
          'https://freeimage.host/api/1/upload',
          body,
          {
            headers: { 'Content-Type': contentType, 'User-Agent': 'ObsidianClient/3.4.0' },
            timeout: 8000
          }
        )
        const rawUrl = resp.data?.image?.url?.trim() ?? ''
        if (rawUrl.startsWith('https://')) {
          this.publicUrlCache[sha] = {
            url: rawUrl,
            host: 'freeimage',
            uploadedAt: now,
            expiresAt: now + 30 * 24 * 3600 * 1000
          }
          this.savePublicUrlCache()
          return rawUrl
        }
      } catch {
        // all upload hosts failed
      }

      return null
    })()

    this.publicUrlUploadInFlight.set(sha, task)
    try {
      return await task
    } finally {
      this.publicUrlUploadInFlight.delete(sha)
    }
  }

  public async buildPublicSkinCommand(account: Account): Promise<{
    command: string | null
    fallbackCommand?: string | null
    sourceType: 'mojang' | 'url' | 'none'
    url?: string | null
    hash?: string | null
  }> {
    const variant = account.skinModel === 'slim' ? 'slim' : 'classic'
    const rawSource = (account.skinSourceName ?? '').trim()
    const localBuf =
      account.skinDataUrl && account.skinDataUrl.startsWith('data:image/png;base64,')
        ? Buffer.from(account.skinDataUrl.replace(/^data:image\/png;base64,/, ''), 'base64')
        : null

    let result: {
      command: string | null
      fallbackCommand: string | null
      sourceType: 'mojang' | 'url' | 'none'
      url: string | null
      hash: string | null
    } = { command: null, fallbackCommand: null, sourceType: 'none', url: null, hash: null }

    if (/^[a-zA-Z0-9_]{3,16}$/.test(rawSource)) {
      const matchesMojang = await this.verifyMojangSkinMatches(rawSource, localBuf, variant)
      if (matchesMojang) {
        result = {
          command: `skin set ${rawSource}`,
          fallbackCommand: `skin set ${rawSource} ${variant}`,
          sourceType: 'mojang',
          url: null,
          hash: `mojang:${rawSource.toLowerCase()}:${variant}`
        }
      }
    }

    if (!result.command && localBuf) {
      const sha = crypto.createHash('sha256').update(localBuf).digest('hex')
      const publicUrl = await this.uploadSkinPngToPublicHost(localBuf, sha)
      if (publicUrl) {
        result = {
          command: `skin url "${publicUrl}" ${variant}`,
          fallbackCommand: `skin url "${publicUrl}"`,
          sourceType: 'url',
          url: publicUrl,
          hash: `url:${sha}:${variant}`
        }
      }
    }

    if (!result.command && account.type === 'microsoft' && /^[a-zA-Z0-9_]{3,16}$/.test(account.username)) {
      result = {
        command: `skin set ${account.username}`,
        fallbackCommand: `skin set ${account.username} ${variant}`,
        sourceType: 'mojang',
        url: null,
        hash: `mojang:${account.username.toLowerCase()}:${variant}`
      }
    }

    if (
      this.activeLocalAccount &&
      this.activeLocalAccount.username.toLowerCase() === account.username.toLowerCase()
    ) {
      this.activePublicSkinState = {
        username: account.username,
        hash: result.hash ?? '',
        command: result.command,
        fallbackCommand: result.fallbackCommand,
        sourceType: result.sourceType,
        url: result.url,
        updatedAt: Date.now()
      }
    }

    return result
  }

  public getPort(): number {
    return this.port
  }

  private ensureDirs(): { skinsDir: string; capesDir: string; texturesDir: string; profilesDir: string } {
    if (!this.storageDir) {
      this.storageDir = path.join(app.getPath('userData'), 'skin-cape-cache')
    }
    const skinsDir = path.join(this.storageDir, 'skins')
    const capesDir = path.join(this.storageDir, 'capes')
    const texturesDir = path.join(this.storageDir, 'textures')
    const profilesDir = path.join(this.storageDir, 'profiles')
    fs.mkdirSync(skinsDir, { recursive: true })
    fs.mkdirSync(capesDir, { recursive: true })
    fs.mkdirSync(texturesDir, { recursive: true })
    fs.mkdirSync(profilesDir, { recursive: true })
    return { skinsDir, capesDir, texturesDir, profilesDir }
  }

  private storeTextureBuffer(buf: Buffer): string {
    const { texturesDir } = this.ensureDirs()
    const sha = crypto.createHash('sha256').update(buf).digest('hex')
    const target = path.join(texturesDir, sha)
    if (!fs.existsSync(target)) {
      fs.writeFileSync(target, buf)
    }
    return sha
  }

  private async resolveRemoteOrCachedSkin(rawUsername: string): Promise<ResolvedSkinPayload> {
    const cleanName = rawUsername.trim()
    const key = cleanName.toLowerCase()
    if (!/^[a-z0-9_]{3,16}$/i.test(cleanName)) {
      return { found: false, skinUrl: null, capeUrl: null, model: 'WIDE', hash: null }
    }

    const { skinsDir, capesDir } = this.ensureDirs()
    let preferredCapeUrl: string | null = null

    // 1. Local active Obsidian account custom skin/cape (also matched when using a per-server SP alias)
    const matchesLocalOrAlias =
      this.activeLocalAccount &&
      (this.activeLocalAccount.username.toLowerCase() === key ||
        (this.activeSessionAlias && this.activeSessionAlias.toLowerCase() === key))
    if (matchesLocalOrAlias && this.activeLocalAccount) {
      const localKey = this.activeLocalAccount.username.toLowerCase()
      const localSkinFile = path.join(skinsDir, `${localKey}.png`)
      const localCapeFile = path.join(capesDir, `${localKey}.png`)
      const hasCustomSkin = Boolean(this.activeLocalAccount.skinDataUrl && fs.existsSync(localSkinFile))
      const hasCape = Boolean(this.activeLocalAccount.cosmetics?.capeId && fs.existsSync(localCapeFile))
      if (hasCape) {
        preferredCapeUrl = `http://127.0.0.1:${this.port}/capes/${encodeURIComponent(localKey)}.png`
      }
      if (hasCustomSkin) {
        const model: 'SLIM' | 'WIDE' = this.activeLocalAccount.skinModel === 'slim' ? 'SLIM' : 'WIDE'
        const skinHash = crypto.createHash('sha256').update(fs.readFileSync(localSkinFile)).digest('hex').slice(0, 16)
        return {
          found: true,
          skinUrl: `http://127.0.0.1:${this.port}/skins/${encodeURIComponent(localKey)}.png?h=${skinHash}`,
          capeUrl: preferredCapeUrl,
          model,
          hash: skinHash
        }
      }
    }

    // 2. Online Obsidian peer's shared custom skin/cape via MQTT network
    const peer = obsidianPresenceService.getPeer(cleanName)
    if (peer && (peer.hasCustomSkin || peer.capeId)) {
      let peerSkinUrl: string | null = null
      let hash = 'peer'

      if (peer.capeId) {
        const capeBuf = generateCapePng(peer.capeId)
        const capeSha = this.storeTextureBuffer(capeBuf)
        preferredCapeUrl = `http://127.0.0.1:${this.port}/csl/textures/${capeSha}`
      }
      if (peer.hasCustomSkin && peer.skinB64) {
        const buf = Buffer.from(peer.skinB64, 'base64')
        const sha = this.storeTextureBuffer(buf)
        fs.writeFileSync(path.join(skinsDir, `${key}.png`), buf)
        peerSkinUrl = `http://127.0.0.1:${this.port}/csl/textures/${sha}`
        hash = sha.slice(0, 16)
        return {
          found: true,
          skinUrl: peerSkinUrl,
          capeUrl: preferredCapeUrl,
          model: peer.skinModel === 'slim' ? 'SLIM' : 'WIDE',
          hash
        }
      }
    }

    // 3. Cached external resolution (TTL 5 minutes)
    const cached = this.resolveCache.get(key)
    if (cached && cached.expiresAt > Date.now()) {
      return preferredCapeUrl && !cached.payload.capeUrl
        ? { ...cached.payload, found: true, capeUrl: preferredCapeUrl }
        : cached.payload
    }

    // 4. Official Mojang API + sessionserver
    try {
      const profileRes = await axios.get<{ id: string; name: string }>(
        `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(cleanName)}`,
        { timeout: 5000 }
      )
      if (profileRes.data?.id) {
        const sessionRes = await axios.get<{
          properties: { name: string; value: string }[]
        }>(`https://sessionserver.mojang.com/session/minecraft/profile/${profileRes.data.id}`, {
          timeout: 5000
        })
        const texProp = sessionRes.data.properties?.find((p) => p.name === 'textures')
        if (texProp?.value) {
          const decoded = JSON.parse(Buffer.from(texProp.value, 'base64').toString('utf8')) as {
            textures?: {
              SKIN?: { url: string; metadata?: { model?: string } }
              CAPE?: { url: string }
            }
          }
          const skinInfo = decoded.textures?.SKIN
          const capeInfo = decoded.textures?.CAPE
          if (skinInfo?.url) {
            const imgRes = await axios.get<ArrayBuffer>(skinInfo.url, {
              responseType: 'arraybuffer',
              timeout: 7000
            })
            const buf = Buffer.from(imgRes.data)
            const sha = this.storeTextureBuffer(buf)
            let capeUrl: string | null = null
            if (capeInfo?.url) {
              try {
                const cRes = await axios.get<ArrayBuffer>(capeInfo.url, {
                  responseType: 'arraybuffer',
                  timeout: 6000
                })
                const cSha = this.storeTextureBuffer(Buffer.from(cRes.data))
                capeUrl = `http://127.0.0.1:${this.port}/csl/textures/${cSha}`
              } catch {
                capeUrl = null
              }
            }
            const payload: ResolvedSkinPayload = {
              found: true,
              skinUrl: `http://127.0.0.1:${this.port}/csl/textures/${sha}`,
              capeUrl: capeUrl ?? preferredCapeUrl,
              model: skinInfo.metadata?.model === 'slim' ? 'SLIM' : 'WIDE',
              hash: sha.slice(0, 16)
            }
            this.resolveCache.set(key, { expiresAt: Date.now() + 5 * 60 * 1000, payload })
            return payload
          }
        }
      }
    } catch {
      // Fall through to Ely.by / Minotar
    }

    // 5. Ely.by skin system fallback
    try {
      const elyRes = await axios.get<ArrayBuffer>(
        `https://skinsystem.ely.by/skins/${encodeURIComponent(cleanName)}.png`,
        { responseType: 'arraybuffer', timeout: 5000 }
      )
      const buf = Buffer.from(elyRes.data)
      if (buf.length > 64) {
        const sha = this.storeTextureBuffer(buf)
        const payload: ResolvedSkinPayload = {
          found: true,
          skinUrl: `http://127.0.0.1:${this.port}/csl/textures/${sha}`,
          capeUrl: preferredCapeUrl,
          model: 'WIDE',
          hash: sha.slice(0, 16)
        }
        this.resolveCache.set(key, { expiresAt: Date.now() + 5 * 60 * 1000, payload })
        return payload
      }
    } catch {
      // Fall through to Minotar
    }

    // 6. Minotar fallback
    try {
      const minotarRes = await axios.get<ArrayBuffer>(
        `https://minotar.net/skin/${encodeURIComponent(cleanName)}`,
        { responseType: 'arraybuffer', timeout: 5000 }
      )
      const buf = Buffer.from(minotarRes.data)
      if (buf.length > 64) {
        const sha = this.storeTextureBuffer(buf)
        const payload: ResolvedSkinPayload = {
          found: true,
          skinUrl: `http://127.0.0.1:${this.port}/csl/textures/${sha}`,
          capeUrl: preferredCapeUrl,
          model: 'WIDE',
          hash: sha.slice(0, 16)
        }
        this.resolveCache.set(key, { expiresAt: Date.now() + 5 * 60 * 1000, payload })
        return payload
      }
    } catch {
      // Not found
    }

    if (preferredCapeUrl) {
      return { found: true, skinUrl: null, capeUrl: preferredCapeUrl, model: 'WIDE', hash: 'cape' }
    }

    const negative: ResolvedSkinPayload = { found: false, skinUrl: null, capeUrl: null, model: 'WIDE', hash: null }
    this.resolveCache.set(key, { expiresAt: Date.now() + 60 * 1000, payload: negative })
    return negative
  }

  public applyCosmeticsPatch(patch: Record<string, string>): boolean {
    try {
      const accounts = configManager.get<Account[]>('accounts', [])
      const activeId = configManager.get<string>('activeAccountId', '')
      const baseAcc =
        this.activeLocalAccount ||
        accounts.find((a) => a.id === activeId) ||
        accounts[0] ||
        null
      if (!baseAcc) return false

      const allowedSlots = [
        'capeId',
        'wingsId',
        'haloId',
        'bandanaId',
        'petId',
        'auraId',
        'backId',
        'suitId',
        'companionId',
        'trailId',
        'killEffectId',
        'badgeId',
        'logoColor',
        'auraColor'
      ] as const

      const nextCosmetics = { ...baseAcc.cosmetics }
      for (const k of allowedSlots) {
        if (k in patch && typeof patch[k] === 'string' && patch[k].trim().length > 0) {
          const val = patch[k].trim()
          if (k === 'auraColor') {
            nextCosmetics.auraColor = val
          } else if (k === 'logoColor') {
            nextCosmetics.logoColor = val
          } else {
            nextCosmetics[k] = val
          }
        }
      }

      const updatedAcc: Account = {
        ...baseAcc,
        cosmetics: nextCosmetics
      }
      this.activeLocalAccount = updatedAcc
      const nextAccounts = accounts.map((a) =>
        a.id === updatedAcc.id || a.username.toLowerCase() === updatedAcc.username.toLowerCase()
          ? updatedAcc
          : a
      )
      if (nextAccounts.length > 0) {
        configManager.set('accounts', nextAccounts)
      }
      const prof = configManager.get<{
        gameDirectory?: string
        version?: string
        isolatedDir?: boolean
        id?: string
      }>('profile', {})
      const gameDir = configManager.resolveGameDirectory(prof?.gameDirectory)
      const mcVer = prof?.version || '26.4'
      const profileDir =
        prof?.isolatedDir && prof?.id
          ? path.join(gameDir, 'profiles', prof.id)
          : gameDir
      this.syncAccountTextures(updatedAcc, profileDir)
      obsidianPresenceService.announceLocalAccount(updatedAcc, mcVer)
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) {
          win.webContents.send('locker:ingame-sync', {
            cosmetics: nextCosmetics,
            skinModel: updatedAcc.skinModel
          })
        }
      }
      return true
    } catch {
      return false
    }
  }

  public async start(preferredPort = 25586): Promise<number> {
    if (this.server) return this.port

    const { skinsDir, capesDir, texturesDir, profilesDir } = this.ensureDirs()
    this.port = preferredPort

    return new Promise((resolve) => {
      const server = http.createServer(async (req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*')
        const parsedUrl = new URL(req.url || '/', `http://127.0.0.1:${this.port}`)
        const urlPath = parsedUrl.pathname

        try {
          if (urlPath === '/health') {
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ ok: true, service: 'ObsidianSkinCapeServer', port: this.port }))
            return
          }

          // Allowlisted local screenshot/clip serving for Galleria F2
          if (urlPath.startsWith('/media/')) {
            const token = urlPath.slice('/media/'.length).replace(/[^a-f0-9]/gi, '')
            const targetPath = this.allowedMediaFiles.get(token)
            if (!targetPath || !fs.existsSync(targetPath)) {
              res.writeHead(404)
              res.end('Not found')
              return
            }
            const ext = path.extname(targetPath).toLowerCase()
            const mime =
              ext === '.jpg' || ext === '.jpeg'
                ? 'image/jpeg'
                : ext === '.webp'
                  ? 'image/webp'
                  : ext === '.mp4'
                    ? 'video/mp4'
                    : ext === '.webm'
                      ? 'video/webm'
                      : 'image/png'
            res.writeHead(200, {
              'Content-Type': mime,
              'Cache-Control': 'private, max-age=300'
            })
            fs.createReadStream(targetPath).pipe(res)
            return
          }

          // Online Obsidian peers list for in-game nametag badge & 3D cosmetics rendering
          if (urlPath === '/obsidian/peers.json') {
            const list = obsidianPresenceService.getOnlinePeers().map((p) => ({
              username: p.username,
              badge: p.badge,
              badgeColor: p.badgeColor,
              logoColor: p.logoColor ?? 'purple',
              badgeId: p.badgeId ?? null,
              nametagStyle: p.nametagStyle ?? 'minimal',
              hasCustomSkin: p.hasCustomSkin,
              capeId: p.capeId ?? null,
              wingsId: p.wingsId ?? null,
              haloId: p.haloId ?? null,
              bandanaId: p.bandanaId ?? null,
              petId: p.petId ?? null,
              auraId: p.auraId ?? null,
              backId: p.backId ?? null,
              suitId: p.suitId ?? null,
              companionId: p.companionId ?? null,
              trailId: p.trailId ?? null,
              killEffectId: p.killEffectId ?? null,
              animationPack: p.animationPack ?? 'default',
              emoteId: p.emoteId ?? null,
              emoteStartedAt: p.emoteStartedAt ?? 0,
              skinModel: p.skinModel
            }))
            // Authoritative local player entry in /obsidian/peers.json (always overwrite stale MQTT echoes)
            if (this.activeLocalAccount) {
              const localAcc = this.activeLocalAccount
              const c = localAcc.cosmetics
              const existingIdx = list.findIndex(
                (p) => p.username.toLowerCase() === localAcc.username.toLowerCase()
              )
              const prevLocal = existingIdx >= 0 ? list[existingIdx] : null
              const authoritativeLocal = {
                username: localAcc.username,
                badge: prevLocal?.badge ?? 'OBSIDIAN',
                badgeColor: prevLocal?.badgeColor ?? '#A855F7',
                logoColor: c?.logoColor ?? prevLocal?.logoColor ?? 'purple',
                badgeId: c?.badgeId ?? null,
                nametagStyle: c?.nametagStyle ?? prevLocal?.nametagStyle ?? 'minimal',
                hasCustomSkin: Boolean(localAcc.skinDataUrl),
                capeId: c?.capeId ?? null,
                wingsId: c?.wingsId ?? null,
                haloId: c?.haloId ?? null,
                bandanaId: c?.bandanaId ?? null,
                petId: c?.petId ?? null,
                auraId: c?.auraId ?? null,
                backId: c?.backId ?? null,
                suitId: c?.suitId ?? null,
                companionId: c?.companionId ?? null,
                trailId: c?.trailId ?? null,
                killEffectId: c?.killEffectId ?? null,
                animationPack: c?.animationPack ?? 'default',
                emoteId: obsidianPresenceService.getLocalPeer()?.emoteId ?? prevLocal?.emoteId ?? null,
                emoteStartedAt: obsidianPresenceService.getLocalPeer()?.emoteStartedAt ?? prevLocal?.emoteStartedAt ?? 0,
                skinModel: localAcc.skinModel
              }
              if (existingIdx >= 0) {
                list[existingIdx] = authoritativeLocal
              } else {
                list.push(authoritativeLocal)
              }
            }
            // Also duplicate local peer cosmetics/badge under active per-server SP alias (e.g. MrMainnn_)
            if (
              this.activeLocalAccount &&
              this.activeSessionAlias &&
              !list.some((p) => p.username.toLowerCase() === this.activeSessionAlias!.toLowerCase())
            ) {
              const base =
                list.find((p) => p.username.toLowerCase() === this.activeLocalAccount!.username.toLowerCase())
              if (base) {
                list.push({ ...base, username: this.activeSessionAlias })
              }
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            const activeSelfSync =
              this.activeLocalAccount &&
              this.activePublicSkinState.username.toLowerCase() ===
                this.activeLocalAccount.username.toLowerCase() &&
              this.activePublicSkinState.command
                ? {
                    username: this.activeLocalAccount.username,
                    hash: this.activePublicSkinState.hash,
                    command: this.activePublicSkinState.command,
                    fallbackCommand: this.activePublicSkinState.fallbackCommand,
                    sourceType: this.activePublicSkinState.sourceType
                  }
                : null
            res.end(
              JSON.stringify({
                peers: list,
                skinPriority: this.skinPriority,
                autoSyncSkinsRestorer: this.autoSyncSkinsRestorer,
                localEmoteWheel: this.activeLocalAccount?.cosmetics?.emoteWheel ?? null,
                localAnimationPack: this.activeLocalAccount?.cosmetics?.animationPack ?? 'default',
                selfSkinSync: activeSelfSync,
                updatedAt: Date.now()
              })
            )
            return
          }

          // Dynamic skin/cape resolver for in-game Fabric mod
          if (urlPath === '/obsidian/resolve-skin') {
            const name = parsedUrl.searchParams.get('name') ?? ''
            const resolved = await this.resolveRemoteOrCachedSkin(name)
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify(resolved))
            return
          }

          // Trigger or stop local in-game emote and broadcast via MQTT to Obsidian peers
          if (urlPath === '/obsidian/trigger-emote') {
            const id = (parsedUrl.searchParams.get('id') ?? '').trim()
            obsidianPresenceService.triggerLocalEmote(id || null)
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify({ ok: true, emoteId: id || null }))
            return
          }

          // Update local custom emote wheel slots from in-game selector
          if (urlPath === '/obsidian/set-wheel') {
            const idsRaw = (parsedUrl.searchParams.get('ids') ?? '').trim()
            const parts = idsRaw
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 8)
            if (parts.length > 0 && this.activeLocalAccount) {
              this.activeLocalAccount = {
                ...this.activeLocalAccount,
                cosmetics: { ...this.activeLocalAccount.cosmetics, emoteWheel: parts }
              }
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify({ ok: true, wheel: parts }))
            return
          }

          // Broadcast Host World / LAN World invite to Obsidian peers
          if (urlPath === '/obsidian/host-invite') {
            const addr = (parsedUrl.searchParams.get('address') ?? '').trim()
            if (addr) obsidianPresenceService.triggerHostInvite(addr)
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify({ ok: true, address: addr }))
            return
          }

          // Windows SMTC PC Media Control (play/pause, next, previous) from Expanded Dynamic Island
          if (urlPath === '/obsidian/media/control') {
            const action = (parsedUrl.searchParams.get('action') ?? '').trim().toLowerCase()
            const validAction =
              action === 'playpause' || action === 'next' || action === 'previous' ? action : null
            const media = validAction
              ? await systemMediaService.controlAndSync(validAction)
              : systemMediaService.getCurrentMedia()
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify({ ok: Boolean(validAction), media }))
            return
          }

          // Windows SMTC PC Media State + Recent Host World Invites + In-Game Social Events + Active Host + Island Social Snapshot
          if (urlPath === '/obsidian/media.json') {
            const snap = friendsService.getSnapshot()
            const compactMessages: Record<string, typeof snap.messagesByFriend[string]> = {}
            const msgEntries = Object.entries(snap.messagesByFriend ?? {}).slice(0, 16)
            for (const [k, msgs] of msgEntries) {
              if (Array.isArray(msgs) && msgs.length > 0) {
                compactMessages[k] = msgs.slice(-8)
              }
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(
              JSON.stringify({
                media: systemMediaService.getCurrentMedia(),
                invites: obsidianPresenceService.getRecentInvites(),
                socialEvents: friendsService.drainInGameEvents(),
                activeHost: worldHostService.getActiveHost(),
                selfUsername: snap.selfUsername,
                pendingInvites: snap.recentInvites.slice(0, 6),
                pendingRequests: snap.incomingRequests.slice(0, 6),
                friends: snap.friends.slice(0, 16).map((f) => ({
                  username: f.username,
                  online: f.online,
                  activity: f.activity
                })),
                messagesByFriend: compactMessages
              })
            )
            return
          }

          // Send a Direct Message from Expanded Dynamic Island / in-game UI
          if (urlPath === '/obsidian/friends/dm') {
            const to = (parsedUrl.searchParams.get('to') ?? '').trim()
            const text = (parsedUrl.searchParams.get('text') ?? '').trim()
            const out = friendsService.sendDirectMessage(to, text)
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify(out))
            return
          }

          // Full Obsidian Friends & World Host snapshot for in-game Friends overlay & Pause Menu
          if (urlPath === '/obsidian/social/state') {
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify(friendsService.getSnapshot()))
            return
          }

          // Update live in-game activity (Nel Menu / Singleplayer / Server IP)
          if (urlPath === '/obsidian/activity') {
            const act = (parsedUrl.searchParams.get('state') ?? '').trim()
            const srv = (parsedUrl.searchParams.get('server') ?? '').trim()
            if (act) {
              obsidianPresenceService.setLocalActivity(act, srv || null)
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify({ ok: true }))
            return
          }

          // Start Obsidian Self-Host World tunnel from in-game Pause Menu (1-click LAN + public relay)
          if (urlPath === '/obsidian/host/start') {
            const port = parseInt(parsedUrl.searchParams.get('port') ?? '0', 10)
            const worldName = (parsedUrl.searchParams.get('world') ?? 'Mondo Singleplayer').trim()
            const vis = parsedUrl.searchParams.get('visibility') === 'public' ? 'public' : 'friends'
            const mcVer = (parsedUrl.searchParams.get('version') ?? '26.4').trim()
            const hostUser =
              obsidianPresenceService.getLocalPeer()?.username ??
              this.activeLocalAccount?.username ??
              'ObsidianPlayer'
            const started = await worldHostService.startHosting({
              lanPort: port,
              worldName,
              visibility: vis,
              hostUsername: hostUser,
              mcVersion: mcVer
            })
            if (started.ok && started.host) {
              friendsService.sendWorldInvite()
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify(started))
            return
          }

          // Stop active Obsidian Self-Host World tunnel
          if (urlPath === '/obsidian/host/stop') {
            worldHostService.stopHosting()
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify({ ok: true }))
            return
          }

          // Prepare local TCP relay or direct address to join a friend's hosted world
          if (urlPath === '/obsidian/host/join') {
            const roomCode = (parsedUrl.searchParams.get('room') ?? '').trim()
            const direct = (parsedUrl.searchParams.get('direct') ?? '').trim() || null
            const joined = await worldHostService.prepareJoinRoom({ roomCode, directAddress: direct })
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify(joined))
            return
          }

          // In-game Friend actions (accept, decline, invite, add)
          if (urlPath === '/obsidian/friends/action') {
            const op = (parsedUrl.searchParams.get('op') ?? '').trim()
            const user = (parsedUrl.searchParams.get('user') ?? '').trim()
            let out: unknown = { ok: false }
            if (op === 'accept' && user) out = friendsService.acceptFriendRequest(user)
            else if (op === 'decline' && user) out = friendsService.declineFriendRequest(user)
            else if (op === 'add' && user) out = friendsService.sendFriendRequest(user)
            else if (op === 'invite') out = friendsService.sendWorldInvite(user || undefined)
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
            res.end(JSON.stringify(out))
            return
          }

          // Proximity Voice Chat TX (Java Mic -> MQTT server channel)
          if (urlPath === '/obsidian/voice/tx' && req.method === 'POST') {
            const chunks: Buffer[] = []
            req.on('data', (c: Buffer) => chunks.push(c))
            req.on('end', () => {
              try {
                const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                  from?: string
                  server?: string
                  x?: number
                  y?: number
                  z?: number
                  dim?: string
                  rms?: number
                  speaking?: boolean
                  codec?: string
                  b64?: string
                }
                const ok = partyVoiceService.broadcastVoiceFrame({
                  from: typeof body.from === 'string' ? body.from : undefined,
                  server: String(body.server || 'singleplayer'),
                  x: Number(body.x || 0),
                  y: Number(body.y || 0),
                  z: Number(body.z || 0),
                  dim: String(body.dim || 'overworld'),
                  rms: Number(body.rms || 0),
                  speaking: Boolean(body.speaking),
                  codec: typeof body.codec === 'string' ? body.codec : undefined,
                  b64: String(body.b64 || '')
                })
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                res.end(JSON.stringify({ ok, connected: obsidianPresenceService.isConnected() }))
              } catch {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ ok: false }))
              }
            })
            return
          }

          // Proximity Voice Chat Mic telemetry (Java -> Launcher UI)
          if (urlPath === '/obsidian/voice/telemetry' && req.method === 'POST') {
            const chunks: Buffer[] = []
            req.on('data', (c: Buffer) => chunks.push(c))
            req.on('end', () => {
              try {
                const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                  micStatus?: string
                  micName?: string
                  availableMics?: string[]
                  micLevel?: number
                  loopback?: boolean
                }
                partyVoiceService.updateVoiceTelemetry(body)
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                res.end(JSON.stringify({ ok: true }))
              } catch {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ ok: false }))
              }
            })
            return
          }

          // Proximity Voice Chat RX (MQTT -> Java 3D stereo mixer)
          if (urlPath === '/obsidian/voice/rx') {
            const since = parseInt(parsedUrl.searchParams.get('since') ?? '0', 10) || 0
            const server = (parsedUrl.searchParams.get('server') ?? '').trim()
            const rx = partyVoiceService.getVoiceRx(since, server)
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            res.end(JSON.stringify(rx))
            return
          }

          // Party Mode state sync & snapshot
          if (urlPath === '/obsidian/party/state' && req.method === 'POST') {
            const chunks: Buffer[] = []
            req.on('data', (c: Buffer) => chunks.push(c))
            req.on('end', () => {
              try {
                const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                  from?: string
                  hp?: number
                  maxHp?: number
                  server?: string | null
                  speaking?: boolean
                  muted?: boolean
                }
                partyVoiceService.updateLocalPlayerState(body)
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                res.end(JSON.stringify({ ok: true }))
              } catch {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ ok: false }))
              }
            })
            return
          }

          if (urlPath === '/obsidian/party/snapshot') {
            const snap = partyVoiceService.getPartySnapshot()
            const warp = partyVoiceService.consumeWarpEvent()
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            res.end(JSON.stringify({ ...snap, warpEvent: warp }))
            return
          }

          if (urlPath === '/obsidian/party/action') {
            const op = (parsedUrl.searchParams.get('op') ?? '').trim()
            const user = (parsedUrl.searchParams.get('user') ?? '').trim()
            const partyId = (parsedUrl.searchParams.get('partyId') ?? '').trim()
            let out: unknown = { ok: false }
            if (op === 'create') out = partyVoiceService.createParty()
            else if (op === 'invite' && user) out = partyVoiceService.inviteToParty(user)
            else if (op === 'accept' && partyId) out = partyVoiceService.acceptPartyInvite(partyId, user)
            else if (op === 'decline' && partyId) out = partyVoiceService.declinePartyInvite(partyId)
            else if (op === 'leave') out = partyVoiceService.leaveParty()
            else if (op === 'kick' && user) out = partyVoiceService.kickPartyMember(user)
            else if (op === 'warp') out = partyVoiceService.warpParty()
            else if (op === 'voiceMute') {
              const val = parsedUrl.searchParams.get('muted') === 'true'
              out = { ok: true, voiceSettings: partyVoiceService.setVoiceSettings({ muted: val }) }
            } else if (op === 'voicePtt') {
              const val = parsedUrl.searchParams.get('ptt') === 'true'
              out = { ok: true, voiceSettings: partyVoiceService.setVoiceSettings({ pushToTalk: val }) }
            } else if (op === 'voiceDevice') {
              const dev = (parsedUrl.searchParams.get('device') ?? 'default').trim() || 'default'
              out = { ok: true, voiceSettings: partyVoiceService.setVoiceSettings({ inputDevice: dev }) }
            } else if (op === 'voiceLoopback') {
              const val = parsedUrl.searchParams.get('enabled') === 'true'
              out = { ok: true, voiceSettings: partyVoiceService.setVoiceSettings({ loopback: val }) }
            } else if (op === 'voiceGlobal') {
              const val = parsedUrl.searchParams.get('enabled') !== 'false'
              out = { ok: true, voiceSettings: partyVoiceService.setVoiceSettings({ partyGlobalVoice: val }) }
            } else if (op === 'voiceEnabled') {
              const val = parsedUrl.searchParams.get('enabled') !== 'false'
              out = { ok: true, voiceSettings: partyVoiceService.setVoiceSettings({ enabled: val }) }
            } else if (op === 'voiceAec') {
              const val = parsedUrl.searchParams.get('enabled') !== 'false'
              out = { ok: true, voiceSettings: partyVoiceService.setVoiceSettings({ echoCancellation: val }) }
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            res.end(JSON.stringify(out))
            return
          }

          // Register or clear active per-server SP session alias so skin/cape/cosmetics stay mapped
          if (urlPath === '/obsidian/session-alias') {
            const alias = (parsedUrl.searchParams.get('alias') ?? '').trim()
            if (alias && /^[A-Za-z0-9_]{3,16}$/.test(alias)) {
              this.activeSessionAlias = alias
              this.resolveCache.delete(alias.toLowerCase())
            } else {
              this.activeSessionAlias = null
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            res.end(JSON.stringify({ ok: true, alias: this.activeSessionAlias }))
            return
          }

          // Live Microsoft OAuth2 token refresh for in-game expired session recovery
          if (urlPath === '/obsidian/refresh-ms-session') {
            const remoteAddr = req.socket?.remoteAddress || ''
            const isLocal =
              remoteAddr === '127.0.0.1' ||
              remoteAddr === '::1' ||
              remoteAddr === '::ffff:127.0.0.1'
            if (!isLocal) {
              res.writeHead(403, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: false }))
              return
            }
            if (!this.activeLocalAccount || this.activeLocalAccount.type !== 'microsoft') {
              res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
              res.end(JSON.stringify({ ok: false, error: 'Nessun account Microsoft attivo.' }))
              return
            }
            const refreshedRes = await authService.ensureFreshMicrosoftSession(this.activeLocalAccount)
            if (refreshedRes.ok && refreshedRes.refreshed) {
              this.activeLocalAccount = refreshedRes.account
              const accs = configManager.get<Account[]>('accounts', [])
              const nextAccs = accs.map((a) => (a.id === refreshedRes.account.id ? refreshedRes.account : a))
              configManager.set('accounts', nextAccs)
            }
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            res.end(
              JSON.stringify({
                ok: refreshedRes.ok,
                username: refreshedRes.account.username,
                uuid: refreshedRes.account.uuid,
                accessToken: refreshedRes.account.accessToken,
                xuid: refreshedRes.account.xuid ?? '',
                error: refreshedRes.error ?? null
              })
            )
            return
          }

          // Localhost-only real-time persistence of in-game Obsidian Options & HUD overrides
          if (urlPath === '/obsidian/save-overrides' && req.method === 'POST') {
            const remoteAddr = req.socket?.remoteAddress || ''
            const isLocal =
              remoteAddr === '127.0.0.1' ||
              remoteAddr === '::1' ||
              remoteAddr === '::ffff:127.0.0.1'
            if (!isLocal) {
              res.writeHead(403, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: false }))
              return
            }
            const chunks: Buffer[] = []
            req.on('data', (c: Buffer) => chunks.push(c))
            req.on('end', () => {
              try {
                const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                  updatedAt?: number
                  overrides?: Record<string, Record<string, unknown>>
                }
                if (payload?.overrides && typeof payload.overrides === 'object') {
                  const prof = configManager.get<{ gameDirectory?: string }>('profile', {})
                  const gameDir = configManager.resolveGameDirectory(prof?.gameDirectory)
                  const sharedDir = path.join(gameDir, 'shared')
                  fs.mkdirSync(sharedDir, { recursive: true })
                  const target = path.join(sharedDir, 'ingame-overrides.json')
                  let prevOverrides: Record<string, Record<string, unknown>> = {}
                  if (fs.existsSync(target)) {
                    try {
                      const prev = JSON.parse(fs.readFileSync(target, 'utf8')) as {
                        overrides?: Record<string, Record<string, unknown>>
                      }
                      if (prev?.overrides && typeof prev.overrides === 'object') {
                        prevOverrides = prev.overrides
                      }
                    } catch {
                      prevOverrides = {}
                    }
                  }
                  const merged: Record<string, Record<string, unknown>> = { ...prevOverrides }
                  for (const [k, v] of Object.entries(payload.overrides)) {
                    if (v && typeof v === 'object') {
                      const oldEntry = prevOverrides[k] && typeof prevOverrides[k] === 'object' ? prevOverrides[k] : {}
                      merged[k] = {
                        ...oldEntry,
                        ...v,
                        ...(oldEntry.hud || v.hud
                          ? {
                              hud: {
                                ...(oldEntry.hud && typeof oldEntry.hud === 'object'
                                  ? (oldEntry.hud as Record<string, unknown>)
                                  : {}),
                                ...(v.hud && typeof v.hud === 'object'
                                  ? (v.hud as Record<string, unknown>)
                                  : {})
                              }
                            }
                          : {}),
                        ...(oldEntry.settings || v.settings
                          ? {
                              settings: {
                                ...(oldEntry.settings && typeof oldEntry.settings === 'object'
                                  ? (oldEntry.settings as Record<string, unknown>)
                                  : {}),
                                ...(v.settings && typeof v.settings === 'object'
                                  ? (v.settings as Record<string, unknown>)
                                  : {})
                              }
                            }
                          : {})
                      }
                    }
                  }
                  const tmpPath = `${target}.tmp`
                  fs.writeFileSync(
                    tmpPath,
                    JSON.stringify(
                      { updatedAt: payload.updatedAt ?? Date.now(), overrides: merged },
                      null,
                      2
                    ),
                    'utf-8'
                  )
                  fs.renameSync(tmpPath, target)
                  for (const win of BrowserWindow.getAllWindows()) {
                    if (!win.isDestroyed()) {
                      win.webContents.send('hud:ingame-sync', {
                        overrides: merged,
                        updatedAt: payload.updatedAt ?? Date.now()
                      })
                    }
                  }
                }
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                res.end(JSON.stringify({ ok: true }))
              } catch {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ ok: false }))
              }
            })
            return
          }

          // Localhost-only real-time sync of in-game 3D Locker cosmetics changes
          if (urlPath === '/obsidian/set-cosmetics' && req.method === 'POST') {
            const remoteAddr = req.socket?.remoteAddress || ''
            const isLocal =
              remoteAddr === '127.0.0.1' ||
              remoteAddr === '::1' ||
              remoteAddr === '::ffff:127.0.0.1'
            if (!isLocal) {
              res.writeHead(403, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: false }))
              return
            }
            const chunks: Buffer[] = []
            req.on('data', (c: Buffer) => chunks.push(c))
            req.on('end', () => {
              try {
                const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
                  clearAll?: boolean
                  fullReplace?: boolean
                  slotKey?: string
                  itemId?: string | null
                  skinModel?: SkinModel
                  cosmetics?: Record<string, string | null>
                }
                const accounts = configManager.get<Account[]>('accounts', [])
                const activeId = configManager.get<string>('activeAccountId', '')
                let baseAcc =
                  this.activeLocalAccount ||
                  accounts.find((a) => a.id === activeId) ||
                  accounts[0] ||
                  null
                if (!baseAcc) {
                  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                  res.end(JSON.stringify({ ok: false, error: 'no-active-account' }))
                  return
                }
                const allowedKeys = [
                  'capeId',
                  'wingsId',
                  'haloId',
                  'bandanaId',
                  'petId',
                  'auraId',
                  'backId',
                  'suitId',
                  'companionId',
                  'trailId',
                  'killEffectId'
                ] as const
                const nextCosmetics = { ...baseAcc.cosmetics }
                if (payload.clearAll) {
                  for (const k of allowedKeys) {
                    nextCosmetics[k] = null
                  }
                } else if (payload.cosmetics && typeof payload.cosmetics === 'object') {
                  const fullReplace = payload.fullReplace !== false
                  for (const k of allowedKeys) {
                    if (fullReplace || k in payload.cosmetics) {
                      const val = payload.cosmetics[k]
                      nextCosmetics[k] = typeof val === 'string' && val.trim().length > 0 ? val.trim() : null
                    }
                  }
                  if (payload.slotKey && (allowedKeys as readonly string[]).includes(payload.slotKey)) {
                    const key = payload.slotKey as (typeof allowedKeys)[number]
                    nextCosmetics[key] =
                      typeof payload.itemId === 'string' && payload.itemId.trim().length > 0
                        ? payload.itemId.trim()
                        : null
                  }
                } else if (payload.slotKey && (allowedKeys as readonly string[]).includes(payload.slotKey)) {
                  const key = payload.slotKey as (typeof allowedKeys)[number]
                  nextCosmetics[key] =
                    typeof payload.itemId === 'string' && payload.itemId.trim().length > 0
                      ? payload.itemId.trim()
                      : null
                }
                const nextModel: SkinModel =
                  payload.skinModel === 'slim'
                    ? 'slim'
                    : payload.skinModel === 'classic'
                      ? 'classic'
                      : baseAcc.skinModel
                const updatedAcc: Account = {
                  ...baseAcc,
                  skinModel: nextModel,
                  cosmetics: nextCosmetics
                }
                this.activeLocalAccount = updatedAcc
                const nextAccounts = accounts.map((a) =>
                  a.id === updatedAcc.id || a.username.toLowerCase() === updatedAcc.username.toLowerCase()
                    ? updatedAcc
                    : a
                )
                if (nextAccounts.length > 0) {
                  configManager.set('accounts', nextAccounts)
                }
                const prof = configManager.get<{
                  gameDirectory?: string
                  version?: string
                  isolatedDir?: boolean
                  id?: string
                }>('profile', {})
                const gameDir = configManager.resolveGameDirectory(prof?.gameDirectory)
                const mcVer = prof?.version || '26.4'
                const profileDir =
                  prof?.isolatedDir && prof?.id
                    ? path.join(gameDir, 'profiles', prof.id)
                    : gameDir
                this.syncAccountTextures(updatedAcc, profileDir)
                obsidianPresenceService.announceLocalAccount(updatedAcc, mcVer)
                for (const win of BrowserWindow.getAllWindows()) {
                  if (!win.isDestroyed()) {
                    win.webContents.send('locker:ingame-sync', {
                      cosmetics: nextCosmetics,
                      skinModel: nextModel
                    })
                  }
                }
                res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                res.end(JSON.stringify({ ok: true, cosmetics: nextCosmetics, skinModel: nextModel }))
              } catch {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ ok: false }))
              }
            })
            return
          }

          // Localhost-only Obsidian Figurine CCG endpoints for in-game Fabric mod
          if (urlPath.startsWith('/obsidian/ccg/')) {
            const remoteAddr = req.socket?.remoteAddress || ''
            const isLocal =
              remoteAddr === '127.0.0.1' ||
              remoteAddr === '::1' ||
              remoteAddr === '::ffff:127.0.0.1'
            if (!isLocal) {
              res.writeHead(403, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: false }))
              return
            }

            if (urlPath === '/obsidian/ccg/state' && req.method === 'GET') {
              const worldKey = parsedUrl.searchParams.get('worldKey') ?? undefined
              const dim = parsedUrl.searchParams.get('dim') ?? undefined
              const px = parsedUrl.searchParams.get('x')
              const py = parsedUrl.searchParams.get('y')
              const pz = parsedUrl.searchParams.get('z')
              const snap = ccgService.getSnapshot(
                worldKey,
                dim,
                px !== null ? Number(px) : undefined,
                py !== null ? Number(py) : undefined,
                pz !== null ? Number(pz) : undefined
              )
              const notices = ccgService.drainNotices()
              const hostGrants = ccgService.drainHostGrants()
              res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
              res.end(JSON.stringify({ ...snap, notices, hostGrants }))
              return
            }

            if (req.method === 'POST') {
              const chunks: Buffer[] = []
              req.on('data', (c: Buffer) => chunks.push(c))
              req.on('end', () => {
                try {
                  const body = chunks.length
                    ? (JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>)
                    : {}
                  let out: unknown = { ok: false, error: 'endpoint non trovato' }
                  if (urlPath === '/obsidian/ccg/open-pack') {
                    out = ccgService.openPack(String(body.packId || 'starter'), Boolean(body.freeDaily))
                  } else if (urlPath === '/obsidian/ccg/claim-mission') {
                    out = ccgService.claimMission(String(body.missionId || ''))
                  } else if (urlPath === '/obsidian/ccg/progress') {
                    const deltas = (body.deltas && typeof body.deltas === 'object' ? body.deltas : body) as Record<string, number>
                    out = ccgService.recordProgress(deltas)
                  } else if (urlPath === '/obsidian/ccg/salvage') {
                    out = ccgService.salvageDuplicate(String(body.cardId || ''))
                  } else if (urlPath === '/obsidian/ccg/spot-create') {
                    out = ccgService.createTradingSpot({
                      name: String(body.name || 'Banco Scambi'),
                      worldKey: String(body.worldKey || 'local'),
                      dimension: String(body.dimension || 'minecraft:overworld'),
                      x: Number(body.x || 0),
                      y: Number(body.y || 64),
                      z: Number(body.z || 0),
                      radius: body.radius !== undefined ? Number(body.radius) : 8
                    })
                  } else if (urlPath === '/obsidian/ccg/spot-delete') {
                    out = ccgService.deleteTradingSpot(String(body.spotId || ''))
                  } else if (urlPath === '/obsidian/ccg/spot-presence') {
                    ccgService.reportSpotPresence(
                      String(body.worldKey || 'local'),
                      String(body.dimension || 'minecraft:overworld'),
                      String(body.spotId || ''),
                      Number(body.x || 0),
                      Number(body.y || 64),
                      Number(body.z || 0)
                    )
                    out = { ok: true }
                  } else if (urlPath === '/obsidian/ccg/npc-trade') {
                    out = ccgService.npcTrade(String(body.dealId || ''), Boolean(body.atTradingSpot))
                  } else if (urlPath === '/obsidian/ccg/spin-wheel') {
                    out = ccgService.spinSetWheel(
                      String(body.setId || '') as import('../../../src/types/client').CcgSetId
                    )
                  } else if (urlPath === '/obsidian/ccg/ack-rewards') {
                    const rewardIds = Array.isArray(body.rewardIds) ? (body.rewardIds as string[]) : []
                    out = ccgService.ackItemRewards(rewardIds)
                  } else if (urlPath === '/obsidian/ccg/request-host-grant') {
                    const rewardIds = Array.isArray(body.rewardIds) ? (body.rewardIds as string[]) : undefined
                    out = ccgService.requestHostGrant(rewardIds)
                  } else if (urlPath === '/obsidian/ccg/host-grant-done') {
                    const rewardIds = Array.isArray(body.rewardIds) ? (body.rewardIds as string[]) : []
                    out = ccgService.confirmHostGrantDone(
                      String(body.reqId || ''),
                      String(body.guest || ''),
                      rewardIds
                    )
                  } else if (urlPath === '/obsidian/ccg/trade-action') {
                    out = ccgService.handleTradeAction({
                      action: String(body.action || 'cancel') as 'invite' | 'accept' | 'decline' | 'update' | 'ready' | 'cancel',
                      target: typeof body.target === 'string' ? body.target : undefined,
                      tradeId: typeof body.tradeId === 'string' ? body.tradeId : undefined,
                      spotId: typeof body.spotId === 'string' ? body.spotId : undefined,
                      spotName: typeof body.spotName === 'string' ? body.spotName : undefined,
                      cards: Array.isArray(body.cards) ? (body.cards as string[]) : undefined,
                      coins: body.coins !== undefined ? Number(body.coins) : undefined,
                      ready: body.ready !== undefined ? Boolean(body.ready) : undefined
                    })
                  }
                  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
                  res.end(JSON.stringify(out))
                } catch {
                  res.writeHead(400, { 'Content-Type': 'application/json' })
                  res.end(JSON.stringify({ ok: false }))
                }
              })
              return
            }
          }

          // Localhost-only Obsidian AuthGuard endpoint for silent server /login or /register
          if (urlPath === '/obsidian/authguard-cmd') {
            const remoteAddr = req.socket?.remoteAddress || ''
            const isLocal =
              remoteAddr === '127.0.0.1' ||
              remoteAddr === '::1' ||
              remoteAddr === '::ffff:127.0.0.1'
            if (!isLocal) {
              res.writeHead(403, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: false }))
              return
            }
            const mode = parsedUrl.searchParams.get('mode') === 'register' ? 'register' : 'login'
            const pw = authService.getAuthGuardPasswordForActive(this.activeLocalAccount)
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
            if (!pw) {
              res.end(JSON.stringify({ ok: false, command: null }))
              return
            }
            const command = mode === 'register' ? `register ${pw} ${pw}` : `login ${pw}`
            res.end(JSON.stringify({ ok: true, command }))
            return
          }

          // CustomSkinLoader CustomSkinAPI texture endpoint: /csl/textures/<sha256>
          if (urlPath.startsWith('/csl/textures/')) {
            const hash = decodeURIComponent(urlPath.slice('/csl/textures/'.length)).replace(/[^a-f0-9]/gi, '')
            const texFile = path.join(texturesDir, hash)
            if (hash && fs.existsSync(texFile)) {
              res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=3600' })
              fs.createReadStream(texFile).pipe(res)
              return
            }
          }

          // CustomSkinLoader JsonAPI endpoint: /csl/<username>.json
          if (urlPath.startsWith('/csl/') && urlPath.endsWith('.json')) {
            const name = decodeURIComponent(urlPath.slice(5, -5)).toLowerCase()
            const profileFile = path.join(profilesDir, `${name}.json`)
            if (fs.existsSync(profileFile)) {
              res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
              fs.createReadStream(profileFile).pipe(res)
              return
            }
            // Dynamically check online Obsidian peer so friends' custom skins appear via CSL too
            const peer = obsidianPresenceService.getPeer(name)
            if (peer && (peer.hasCustomSkin || peer.capeId)) {
              const dyn: { username: string; skins: Record<string, string>; cape?: string } = {
                username: peer.username,
                skins: {}
              }
              if (peer.hasCustomSkin && peer.skinB64) {
                const sha = this.storeTextureBuffer(Buffer.from(peer.skinB64, 'base64'))
                dyn.skins[peer.skinModel === 'slim' ? 'slim' : 'default'] = sha
              }
              if (peer.capeId) {
                const cSha = this.storeTextureBuffer(generateCapePng(peer.capeId))
                dyn.cape = cSha
              }
              res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
              res.end(JSON.stringify(dyn))
              return
            }
          }

          // Skin texture endpoint: /skins/<username>.png
          if (urlPath.startsWith('/skins/') && urlPath.endsWith('.png')) {
            let name = decodeURIComponent(urlPath.slice(7, -4)).toLowerCase()
            if (this.activeSessionAlias && name === this.activeSessionAlias.toLowerCase() && this.activeLocalAccount) {
              name = this.activeLocalAccount.username.toLowerCase()
            }
            const skinFile = path.join(skinsDir, `${name}.png`)
            if (fs.existsSync(skinFile)) {
              res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' })
              fs.createReadStream(skinFile).pipe(res)
              return
            }
          }

          // Cape texture endpoint: /capes/<capeOrUser>.png
          if (urlPath.startsWith('/capes/') && urlPath.endsWith('.png')) {
            let name = decodeURIComponent(urlPath.slice(7, -4)).toLowerCase()
            if (this.activeSessionAlias && name === this.activeSessionAlias.toLowerCase() && this.activeLocalAccount) {
              name = this.activeLocalAccount.username.toLowerCase()
            }
            const capeFile = path.join(capesDir, `${name}.png`)
            if (fs.existsSync(capeFile)) {
              res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' })
              fs.createReadStream(capeFile).pipe(res)
              return
            }
          }

          res.writeHead(404, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Texture not found' }))
        } catch {
          res.writeHead(500)
          res.end('Internal Error')
        }
      })

      server.on('error', () => {
        server.listen(0, '127.0.0.1', () => {
          const addr = server.address()
          if (addr && typeof addr === 'object') {
            this.port = addr.port
          }
          this.server = server
          resolve(this.port)
        })
      })

      server.listen(this.port, '127.0.0.1', () => {
        this.server = server
        resolve(this.port)
      })
    })
  }

  public stop(): void {
    if (this.server) {
      this.server.close()
      this.server = null
    }
  }

  /**
   * Saves the active account skin & cape into local static server storage AND
   * injects CustomSkinLoader/CustomSkinLoader.json directly into the Minecraft profile.
   * Only writes a skin override when the user explicitly has a custom skinDataUrl —
   * otherwise real Mojang / server SkinsRestorer skins render naturally!
   */
  public syncAccountTextures(
    account: Account,
    profileDir: string
  ): { skinUrl: string; capeUrl: string | null } {
    this.activeLocalAccount = account
    const { skinsDir, capesDir, profilesDir } = this.ensureDirs()

    const safeUser = account.username.toLowerCase().replace(/[^a-z0-9_]/g, '')
    this.resolveCache.delete(safeUser)
    const skinPath = path.join(skinsDir, `${safeUser}.png`)
    const capePath = path.join(capesDir, `${safeUser}.png`)
    const cslProfilePath = path.join(profilesDir, `${safeUser}.json`)

    const cslDir = path.join(profileDir, 'CustomSkinLoader')
    const localSkinsDir = path.join(cslDir, 'LocalSkin', 'skins')
    const localCapesDir = path.join(cslDir, 'LocalSkin', 'capes')
    fs.mkdirSync(localSkinsDir, { recursive: true })
    fs.mkdirSync(localCapesDir, { recursive: true })

    const localSkinTarget = path.join(localSkinsDir, `${account.username}.png`)
    let skinSha: string | null = null

    if (account.skinDataUrl && account.skinDataUrl.startsWith('data:image/png;base64,')) {
      const buf = Buffer.from(account.skinDataUrl.replace(/^data:image\/png;base64,/, ''), 'base64')
      fs.writeFileSync(skinPath, buf)
      fs.copyFileSync(skinPath, localSkinTarget)
      skinSha = this.storeTextureBuffer(buf)
    } else {
      // Remove any stale fallback skin so real Mojang/server skins show up instead of a fake block
      for (const p of [skinPath, localSkinTarget]) {
        if (fs.existsSync(p)) {
          try {
            fs.unlinkSync(p)
          } catch {
            // ignore
          }
        }
      }
    }

    let capeUrl: string | null = null
    let capeSha: string | null = null
    const localCapeTarget = path.join(localCapesDir, `${account.username}.png`)

    if (account.cosmetics.capeId) {
      const capeBuf = generateCapePng(account.cosmetics.capeId)
      fs.writeFileSync(capePath, capeBuf)
      fs.copyFileSync(capePath, localCapeTarget)
      capeSha = this.storeTextureBuffer(capeBuf)
      capeUrl = `http://127.0.0.1:${this.port}/capes/${safeUser}.png`
    } else if (fs.existsSync(localCapeTarget)) {
      try {
        fs.unlinkSync(localCapeTarget)
      } catch {
        // ignore
      }
    }

    const skinUrl = `http://127.0.0.1:${this.port}/skins/${safeUser}.png`

    if (skinSha || capeSha) {
      const cslProfilePayload: { username: string; skins: Record<string, string>; cape?: string } = {
        username: account.username,
        skins: {}
      }
      if (skinSha) {
        cslProfilePayload.skins[account.skinModel === 'slim' ? 'slim' : 'default'] = skinSha
      }
      if (capeSha) {
        cslProfilePayload.cape = capeSha
      }
      fs.writeFileSync(cslProfilePath, JSON.stringify(cslProfilePayload, null, 2), 'utf-8')
    } else if (fs.existsSync(cslProfilePath)) {
      try {
        fs.unlinkSync(cslProfilePath)
      } catch {
        // ignore
      }
    }

    // IMPORTANT: forceLoadAllTextures MUST be false so multiplayer servers (SkinsRestorer, Premium players, NPCs)
    // keep their server-sent skin textures and aren't wiped out!
    const cslConfig = {
      enable: true,
      enableDynamicSkull: true,
      enableTransparentSkin: true,
      forceIgnoreHttpsCertificate: true,
      forceLoadAllTextures: false,
      enableCape: true,
      threadPoolSize: 4,
      cacheExpiry: 10,
      loadlist: [
        {
          name: 'ObsidianLocal',
          type: 'CustomSkinAPI',
          root: `http://127.0.0.1:${this.port}/csl/`
        },
        {
          name: 'Mojang',
          type: 'MojangAPI'
        },
        {
          name: 'LittleSkin',
          type: 'CustomSkinAPI',
          root: 'https://littleskin.cn/csl/'
        },
        {
          name: 'ElyBy',
          type: 'ElyByAPI'
        },
        {
          name: 'LocalSkin',
          type: 'Legacy',
          local: true,
          checkPNG: false,
          skin: 'LocalSkin/skins/{USERNAME}.png',
          model: account.skinModel === 'slim' ? 'slim' : 'default',
          cape: 'LocalSkin/capes/{USERNAME}.png',
          elytra: 'LocalSkin/elytras/{USERNAME}.png'
        }
      ]
    }
    fs.writeFileSync(path.join(cslDir, 'CustomSkinLoader.json'), JSON.stringify(cslConfig, null, 2), 'utf-8')

    // Also save Obsidian 3D Cosmetics manifest read by the in-game bridge
    const cosmeticsConfig = {
      username: account.username,
      uuid: account.uuid,
      skinModel: account.skinModel,
      skinUrl,
      capeUrl,
      cosmetics: account.cosmetics,
      updatedAt: Date.now()
    }
    fs.mkdirSync(path.join(profileDir, 'config', 'obsidian'), { recursive: true })
    fs.writeFileSync(
      path.join(profileDir, 'config', 'obsidian', 'cosmetics.json'),
      JSON.stringify(cosmeticsConfig, null, 2),
      'utf-8'
    )

    this.resolveCache.delete(safeUser)

    // Synchronously seed public skin sync state if cached, and always verify Mojang / upload in background
    const variant = account.skinModel === 'slim' ? 'slim' : 'classic'
    const rawSource = (account.skinSourceName ?? '').trim()
    if (skinSha) {
      const cachedUrl = this.getCachedPublicUrl(skinSha)
      if (cachedUrl) {
        this.activePublicSkinState = {
          username: account.username,
          hash: `url:${skinSha}:${variant}`,
          command: `skin url "${cachedUrl}" ${variant}`,
          fallbackCommand: `skin url "${cachedUrl}"`,
          sourceType: 'url',
          url: cachedUrl,
          updatedAt: Date.now()
        }
      } else {
        this.activePublicSkinState = {
          username: account.username,
          hash: /^[a-zA-Z0-9_]{3,16}$/.test(rawSource)
            ? `mojang:${rawSource.toLowerCase()}:${variant}`
            : '',
          command: /^[a-zA-Z0-9_]{3,16}$/.test(rawSource) ? `skin set ${rawSource}` : null,
          fallbackCommand: /^[a-zA-Z0-9_]{3,16}$/.test(rawSource)
            ? `skin set ${rawSource} ${variant}`
            : null,
          sourceType: /^[a-zA-Z0-9_]{3,16}$/.test(rawSource) ? 'mojang' : 'none',
          url: null,
          updatedAt: Date.now()
        }
      }
      // Verify Mojang exact match or upload PNG asynchronously
      void this.buildPublicSkinCommand(account)
    } else if (/^[a-zA-Z0-9_]{3,16}$/.test(rawSource)) {
      this.activePublicSkinState = {
        username: account.username,
        hash: `mojang:${rawSource.toLowerCase()}:${variant}`,
        command: `skin set ${rawSource}`,
        fallbackCommand: `skin set ${rawSource} ${variant}`,
        sourceType: 'mojang',
        url: null,
        updatedAt: Date.now()
      }
      void this.buildPublicSkinCommand(account)
    } else if (account.type === 'microsoft' && /^[a-zA-Z0-9_]{3,16}$/.test(account.username)) {
      this.activePublicSkinState = {
        username: account.username,
        hash: `mojang:${account.username.toLowerCase()}:${variant}`,
        command: `skin set ${account.username}`,
        fallbackCommand: `skin set ${account.username} ${variant}`,
        sourceType: 'mojang',
        url: null,
        updatedAt: Date.now()
      }
    } else {
      this.activePublicSkinState = {
        username: account.username,
        hash: '',
        command: null,
        fallbackCommand: null,
        sourceType: 'none',
        url: null,
        updatedAt: Date.now()
      }
    }

    return { skinUrl, capeUrl }
  }
}

export const skinCapeServer = new SkinCapeServer()
