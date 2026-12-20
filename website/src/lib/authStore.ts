import crypto from 'crypto'
import { del, head, put } from '@vercel/blob'

export interface StoredUserRecord {
  username: string
  usernameLower: string
  email: string | null
  salt: string
  passwordHash: string
  tokenVersion: number
  createdAt: number
  updatedAt: number
}

export interface PublicUser {
  username: string
  email: string | null
  createdAt: number
  updatedAt: number
}

export interface SessionPayload {
  u: string
  ul: string
  tv: number
  exp: number
}

const USERNAME_RE = /^[a-zA-Z0-9_]{3,16}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000

function getAuthSecret(): string {
  const secret = process.env.OBSIDIAN_AUTH_SECRET?.trim()
  if (secret && secret.length >= 32) return secret
  const fallbackSeed = process.env.BLOB_READ_WRITE_TOKEN?.trim() || 'obsidian-local-dev-secret-change-in-prod'
  return crypto.createHash('sha256').update(`obsidian-auth-secret-v1:${fallbackSeed}`).digest('hex')
}

function getAesKey(): Buffer {
  return crypto.createHash('sha256').update(`${getAuthSecret()}:aes256gcm:v1`).digest()
}

function getUserBlobPath(usernameLower: string): string {
  const digest = crypto
    .createHmac('sha256', getAuthSecret())
    .update(`user:${usernameLower}`)
    .digest('hex')
    .slice(0, 36)
  return `auth-vault/u_${digest}.enc`
}

function encryptRecord(record: StoredUserRecord): Buffer {
  const key = getAesKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const plain = Buffer.from(JSON.stringify(record), 'utf8')
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()])
  const tag = cipher.getAuthTag()
  return Buffer.concat([Buffer.from('OBS1', 'ascii'), iv, tag, encrypted])
}

function decryptRecord(raw: Buffer): StoredUserRecord | null {
  if (raw.length < 4 + 12 + 16 + 2) return null
  if (raw.subarray(0, 4).toString('ascii') !== 'OBS1') return null
  const iv = raw.subarray(4, 16)
  const tag = raw.subarray(16, 32)
  const encrypted = raw.subarray(32)
  const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), iv)
  decipher.setAuthTag(tag)
  const plain = Buffer.concat([decipher.update(encrypted), decipher.final()])
  const parsed = JSON.parse(plain.toString('utf8')) as StoredUserRecord
  if (!parsed || typeof parsed.usernameLower !== 'string' || typeof parsed.passwordHash !== 'string') {
    return null
  }
  return parsed
}

export function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64)
  return { salt, hash: derived.toString('hex') }
}

export function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64)
    const expected = Buffer.from(expectedHashHex, 'hex')
    if (derived.length !== expected.length) return false
    return crypto.timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}

export function validateUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const clean = raw.trim()
  return USERNAME_RE.test(clean) ? clean : null
}

export function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  if (raw.length < 6 || raw.length > 128) return null
  return raw
}

export function validateOptionalEmail(raw: unknown): { ok: boolean; email: string | null } {
  if (raw === undefined || raw === null) return { ok: true, email: null }
  if (typeof raw !== 'string') return { ok: false, email: null }
  const clean = raw.trim().toLowerCase()
  if (!clean) return { ok: true, email: null }
  if (clean.length > 160 || !EMAIL_RE.test(clean)) return { ok: false, email: null }
  return { ok: true, email: clean }
}

export function toPublicUser(rec: StoredUserRecord): PublicUser {
  return {
    username: rec.username,
    email: rec.email,
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt
  }
}

export function signSessionToken(rec: StoredUserRecord): string {
  const payload: SessionPayload = {
    u: rec.username,
    ul: rec.usernameLower,
    tv: rec.tokenVersion,
    exp: Date.now() + TOKEN_TTL_MS
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url')
  return `${encoded}.${sig}`
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const parts = token.trim().split('.')
    if (parts.length !== 2) return null
    const [encoded, sig] = parts
    const expected = crypto
      .createHmac('sha256', getAuthSecret())
      .update(encoded)
      .digest('base64url')
    const a = Buffer.from(sig, 'utf8')
    const b = Buffer.from(expected, 'utf8')
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload
    if (!payload || typeof payload.ul !== 'string' || typeof payload.exp !== 'number') return null
    if (Date.now() > payload.exp) return null
    return payload
  } catch {
    return null
  }
}

export async function readUserRecord(username: string): Promise<StoredUserRecord | null> {
  const usernameLower = username.trim().toLowerCase()
  const pathname = getUserBlobPath(usernameLower)
  try {
    const info = await head(pathname)
    if (!info || !info.url) return null
    const sep = info.url.includes('?') ? '&' : '?'
    const res = await fetch(`${info.url}${sep}ts=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    return decryptRecord(buf)
  } catch {
    return null
  }
}

export async function writeUserRecord(record: StoredUserRecord): Promise<void> {
  const pathname = getUserBlobPath(record.usernameLower)
  const encrypted = encryptRecord(record)
  try {
    const existing = await head(pathname)
    if (existing?.url) {
      await del(existing.url)
    }
  } catch {
    // ignore if blob does not exist yet
  }
  await put(pathname, encrypted, {
    access: 'public',
    addRandomSuffix: false,
    contentType: 'application/octet-stream',
    cacheControlMaxAge: 60
  })
}

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
}
