import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import axios from 'axios'
import { app, safeStorage } from 'electron'
import type {
  Account,
  CrackedAccountProtectionOptions,
  SkinModel
} from '../../../src/types/client'
import { obsidianPresenceService } from '../social/obsidianPresenceService'

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,16}$/
export const OBSIDIAN_CLOUD_API_BASE = 'https://obsidian-client-web.vercel.app'

export interface CloudAuthUser {
  username: string
  email: string | null
  createdAt: number
  updatedAt: number
}

export interface CloudAuthResult {
  ok: boolean
  offline?: boolean
  status?: number
  token?: string
  user?: CloudAuthUser
  message?: string
  error?: string
}

export async function checkCloudAccount(username: string): Promise<{
  ok: boolean
  exists: boolean
  username?: string
}> {
  const clean = username.trim()
  if (!USERNAME_REGEX.test(clean)) return { ok: false, exists: false }
  try {
    const res = await axios.get<{ ok: boolean; exists: boolean; username?: string }>(
      `${OBSIDIAN_CLOUD_API_BASE}/api/auth/check`,
      { params: { username: clean }, timeout: 7000 }
    )
    return {
      ok: Boolean(res.data?.ok),
      exists: Boolean(res.data?.exists),
      username: res.data?.username ?? clean
    }
  } catch {
    return { ok: false, exists: false }
  }
}

export async function registerCloudAccount(
  username: string,
  password: string,
  email?: string
): Promise<CloudAuthResult> {
  try {
    const res = await axios.post<{ ok: boolean; token?: string; user?: CloudAuthUser; error?: string }>(
      `${OBSIDIAN_CLOUD_API_BASE}/api/auth/register`,
      {
        username: username.trim(),
        password,
        email: email?.trim() || undefined
      },
      { timeout: 10000, validateStatus: () => true }
    )
    if (res.status >= 200 && res.status < 300 && res.data?.ok) {
      return { ok: true, status: res.status, token: res.data.token, user: res.data.user }
    }
    return {
      ok: false,
      status: res.status,
      error: res.data?.error || 'Registrazione non riuscita.'
    }
  } catch {
    return { ok: false, offline: true, error: 'Connessione al server Obsidian ID non disponibile.' }
  }
}

export async function loginCloudAccount(
  username: string,
  password: string
): Promise<CloudAuthResult> {
  try {
    const res = await axios.post<{ ok: boolean; token?: string; user?: CloudAuthUser; error?: string }>(
      `${OBSIDIAN_CLOUD_API_BASE}/api/auth/login`,
      { username: username.trim(), password },
      { timeout: 10000, validateStatus: () => true }
    )
    if (res.status >= 200 && res.status < 300 && res.data?.ok) {
      return { ok: true, status: res.status, token: res.data.token, user: res.data.user }
    }
    return {
      ok: false,
      status: res.status,
      error: res.data?.error || 'Username o password non validi.'
    }
  } catch {
    return { ok: false, offline: true, error: 'Connessione al server Obsidian ID non disponibile.' }
  }
}

export async function changeCloudPassword(
  username: string,
  currentPassword: string,
  newPassword: string,
  token?: string
): Promise<CloudAuthResult> {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    const res = await axios.post<{
      ok: boolean
      token?: string
      user?: CloudAuthUser
      message?: string
      error?: string
    }>(
      `${OBSIDIAN_CLOUD_API_BASE}/api/auth/change-password`,
      { username: username.trim(), currentPassword, newPassword },
      { headers, timeout: 10000, validateStatus: () => true }
    )
    if (res.status >= 200 && res.status < 300 && res.data?.ok) {
      return {
        ok: true,
        status: res.status,
        token: res.data.token,
        user: res.data.user,
        message: res.data.message || 'Password aggiornata con successo.'
      }
    }
    return {
      ok: false,
      status: res.status,
      error: res.data?.error || 'Impossibile aggiornare la password.'
    }
  } catch {
    return { ok: false, offline: true, error: 'Connessione al server Obsidian ID non disponibile.' }
  }
}

export function validateAccountPassword(password: string): { valid: boolean; reason?: string } {
  if (!password || password.length < 6) {
    return { valid: false, reason: 'La password deve contenere almeno 6 caratteri.' }
  }
  if (password.length > 64) {
    return { valid: false, reason: 'La password può avere al massimo 64 caratteri.' }
  }
  if (/\s/.test(password)) {
    return {
      valid: false,
      reason: 'La password non può contenere spazi (compatibilità comando /login sui server).'
    }
  }
  return { valid: true }
}

export function hashAccountPassword(
  password: string,
  existingSalt?: string
): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 32).toString('hex')
  return { salt, hash: derived }
}

export function verifyAccountPassword(
  password: string,
  salt: string,
  expectedHash: string
): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 32)
    const expected = Buffer.from(expectedHash, 'hex')
    if (derived.length !== expected.length) return false
    return crypto.timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}

interface VaultEntry {
  mode: 'dpapi' | 'aes'
  cipher: string
  iv?: string
  tag?: string
  updatedAt: number
}

function getVaultPath(): string {
  return path.join(app.getPath('userData'), 'obsidian-auth-vault.json')
}

function readVault(): Record<string, VaultEntry> {
  try {
    const p = getVaultPath()
    if (!fs.existsSync(p)) return {}
    return JSON.parse(fs.readFileSync(p, 'utf-8')) as Record<string, VaultEntry>
  } catch {
    return {}
  }
}

function writeVault(vault: Record<string, VaultEntry>): void {
  try {
    const p = getVaultPath()
    fs.mkdirSync(path.dirname(p), { recursive: true })
    fs.writeFileSync(p, JSON.stringify(vault, null, 2), 'utf-8')
  } catch {
    // ignore
  }
}

function deriveLocalVaultKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(`obsidian-vault-v1:${obsidianPresenceService.getLocalDeviceId()}`)
    .digest()
}

export function saveVaultPassword(username: string, password: string): void {
  const key = username.trim().toLowerCase()
  if (!key || !password) return
  const vault = readVault()
  try {
    if (safeStorage.isEncryptionAvailable()) {
      const enc = safeStorage.encryptString(password)
      vault[key] = { mode: 'dpapi', cipher: enc.toString('base64'), updatedAt: Date.now() }
      writeVault(vault)
      return
    }
  } catch {
    // fall through to AES-256-GCM
  }
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveLocalVaultKey(), iv)
  const enc = Buffer.concat([cipher.update(password, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  vault[key] = {
    mode: 'aes',
    cipher: enc.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    updatedAt: Date.now()
  }
  writeVault(vault)
}

export function getVaultPassword(username: string): string | null {
  const key = username.trim().toLowerCase()
  if (!key) return null
  const entry = readVault()[key]
  if (!entry) return null
  try {
    if (entry.mode === 'dpapi') {
      if (!safeStorage.isEncryptionAvailable()) return null
      return safeStorage.decryptString(Buffer.from(entry.cipher, 'base64'))
    }
    if (entry.mode === 'aes' && entry.iv && entry.tag) {
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        deriveLocalVaultKey(),
        Buffer.from(entry.iv, 'base64')
      )
      decipher.setAuthTag(Buffer.from(entry.tag, 'base64'))
      const dec = Buffer.concat([
        decipher.update(Buffer.from(entry.cipher, 'base64')),
        decipher.final()
      ])
      return dec.toString('utf8')
    }
  } catch {
    return null
  }
  return null
}

export function removeVaultPassword(username: string): void {
  const key = username.trim().toLowerCase()
  if (!key) return
  const vault = readVault()
  if (vault[key]) {
    delete vault[key]
    writeVault(vault)
  }
}

/**
 * Generates an exact Minecraft Java Edition OfflinePlayer UUID v3:
 * Equivalent to Java's UUID.nameUUIDFromBytes(("OfflinePlayer:" + username).getBytes(UTF_8))
 */
export function generateOfflineUUID(username: string): string {
  const md5Bytes = crypto.createHash('md5').update(`OfflinePlayer:${username}`, 'utf8').digest()
  // Set version to 3 (name-based MD5)
  md5Bytes[6] = (md5Bytes[6] & 0x0f) | 0x30
  // Set variant to RFC 4122 (IETF)
  md5Bytes[8] = (md5Bytes[8] & 0x3f) | 0x80
  const hex = md5Bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

export function validateCrackedUsername(username: string): { valid: boolean; reason?: string } {
  const trimmed = username.trim()
  if (trimmed.length < 3 || trimmed.length > 16) {
    return { valid: false, reason: 'Il nickname deve avere tra 3 e 16 caratteri.' }
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return { valid: false, reason: 'Sono ammessi solo lettere, numeri e underscore (_).' }
  }
  return { valid: true }
}

/**
 * Fetches an official Minecraft player skin by username using Mojang API + Ashcon/Minotar fallback.
 */
export async function fetchSkinByUsername(
  targetUsername: string
): Promise<{ dataUrl: string; model: SkinModel; resolvedName: string } | null> {
  const cleanName = targetUsername.trim()
  if (!USERNAME_REGEX.test(cleanName)) {
    return null
  }

  // Primary: Mojang official profile -> sessionserver texture
  try {
    const profileRes = await axios.get<{ id: string; name: string }>(
      `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(cleanName)}`,
      { timeout: 6000 }
    )
    if (profileRes.data?.id) {
      const sessionRes = await axios.get<{
        name: string
        properties: { name: string; value: string }[]
      }>(
        `https://sessionserver.mojang.com/session/minecraft/profile/${profileRes.data.id}`,
        { timeout: 6000 }
      )
      const texProp = sessionRes.data.properties?.find((p) => p.name === 'textures')
      if (texProp?.value) {
        const decoded = JSON.parse(Buffer.from(texProp.value, 'base64').toString('utf8')) as {
          textures?: { SKIN?: { url: string; metadata?: { model?: string } } }
        }
        const skinInfo = decoded.textures?.SKIN
        if (skinInfo?.url) {
          const imgRes = await axios.get<ArrayBuffer>(skinInfo.url, {
            responseType: 'arraybuffer',
            timeout: 8000
          })
          const base64 = Buffer.from(imgRes.data).toString('base64')
          const model: SkinModel = skinInfo.metadata?.model === 'slim' ? 'slim' : 'classic'
          return {
            dataUrl: `data:image/png;base64,${base64}`,
            model,
            resolvedName: profileRes.data.name
          }
        }
      }
    }
  } catch {
    // Fall through to Minotar fallback
  }

  // Secondary fallback: Minotar skin endpoint
  try {
    const minotarRes = await axios.get<ArrayBuffer>(
      `https://minotar.net/skin/${encodeURIComponent(cleanName)}`,
      { responseType: 'arraybuffer', timeout: 7000 }
    )
    const base64 = Buffer.from(minotarRes.data).toString('base64')
    return {
      dataUrl: `data:image/png;base64,${base64}`,
      model: 'classic',
      resolvedName: cleanName
    }
  } catch {
    return null
  }
}

export async function createCrackedAccount(
  username: string,
  skinSource?: string,
  options?: CrackedAccountProtectionOptions
): Promise<Account> {
  const check = validateCrackedUsername(username)
  if (!check.valid) {
    throw new Error(check.reason ?? 'Nickname non valido')
  }

  const trimmed = username.trim()
  const password = options?.password ?? ''
  const pwCheck = validateAccountPassword(password)
  if (!pwCheck.valid) {
    throw new Error(pwCheck.reason ?? 'Inserisci una password valida per proteggere l’account.')
  }

  const localDeviceId = obsidianPresenceService.getLocalDeviceId()
  const existingClaim = obsidianPresenceService.getClaim(trimmed)
  let passwordSalt: string
  let passwordHash: string
  let ownerDeviceId = localDeviceId

  if (existingClaim) {
    const ok = verifyAccountPassword(password, existingClaim.salt, existingClaim.hash)
    if (!ok) {
      throw new Error(
        `Il nickname "${trimmed}" è protetto con Obsidian ID da un altro utente! Inserisci la password corretta del proprietario oppure scegli un altro nickname.`
      )
    }
    passwordSalt = existingClaim.salt
    passwordHash = existingClaim.hash
    ownerDeviceId = existingClaim.ownerDeviceId
  } else {
    const hashed = hashAccountPassword(password)
    passwordSalt = hashed.salt
    passwordHash = hashed.hash
    obsidianPresenceService.publishClaim({
      username: trimmed,
      salt: passwordSalt,
      hash: passwordHash,
      ownerDeviceId: localDeviceId,
      createdAt: Date.now(),
      updatedAt: Date.now()
    })
  }

  const autoServerLogin = options?.autoServerLogin !== false
  if (autoServerLogin) {
    saveVaultPassword(trimmed, password)
  } else {
    removeVaultPassword(trimmed)
  }

  const uuid = generateOfflineUUID(trimmed)

  let skinDataUrl: string | null = null
  let skinModel: SkinModel = 'classic'
  let resolvedSkinName = skinSource?.trim() || trimmed

  try {
    const fetched = await fetchSkinByUsername(resolvedSkinName)
    if (fetched) {
      skinDataUrl = fetched.dataUrl
      skinModel = fetched.model
      resolvedSkinName = fetched.resolvedName
    }
  } catch {
    // Offline mode continues smoothly without blocking account creation
  }

  return {
    id: `cracked-${uuid.slice(0, 8)}-${Date.now()}`,
    username: trimmed,
    uuid,
    type: 'cracked',
    accessToken: '0',
    skinUrl: null,
    skinDataUrl,
    skinModel,
    skinSourceName: resolvedSkinName,
    cosmetics: {
      capeId: 'cape-obsidian-eclipse',
      wingsId: null,
      haloId: null,
      bandanaId: null,
      suitId: null,
      companionId: null,
      auraColor: '#7C3AED'
    },
    protected: true,
    passwordSalt,
    passwordHash,
    ownerDeviceId,
    requirePasswordOnLaunch: Boolean(options?.requirePasswordOnLaunch),
    autoServerLogin,
    createdAt: Date.now(),
    lastUsedAt: Date.now()
  }
}

export function protectExistingCrackedAccount(
  account: Account,
  options: CrackedAccountProtectionOptions
): Account {
  if (account.type !== 'cracked') {
    throw new Error('La protezione password Obsidian ID è dedicata agli account Cracked (SP).')
  }
  const pwCheck = validateAccountPassword(options.password)
  if (!pwCheck.valid) {
    throw new Error(pwCheck.reason ?? 'Password non valida.')
  }

  const trimmed = account.username.trim()
  const localDeviceId = obsidianPresenceService.getLocalDeviceId()
  const existingClaim = obsidianPresenceService.getClaim(trimmed)

  let passwordSalt: string
  let passwordHash: string
  let ownerDeviceId = localDeviceId

  if (existingClaim && existingClaim.ownerDeviceId !== localDeviceId) {
    const ok = verifyAccountPassword(options.password, existingClaim.salt, existingClaim.hash)
    if (!ok) {
      throw new Error(
        `Il nickname "${trimmed}" è già stato rivendicato con Obsidian ID da un altro PC! Inserisci la password del proprietario.`
      )
    }
    passwordSalt = existingClaim.salt
    passwordHash = existingClaim.hash
    ownerDeviceId = existingClaim.ownerDeviceId
  } else {
    const hashed = hashAccountPassword(options.password)
    passwordSalt = hashed.salt
    passwordHash = hashed.hash
    obsidianPresenceService.publishClaim({
      username: trimmed,
      salt: passwordSalt,
      hash: passwordHash,
      ownerDeviceId: localDeviceId,
      createdAt: existingClaim?.createdAt ?? Date.now(),
      updatedAt: Date.now()
    })
  }

  const autoServerLogin = options.autoServerLogin !== false
  if (autoServerLogin) {
    saveVaultPassword(trimmed, options.password)
  } else {
    removeVaultPassword(trimmed)
  }

  return {
    ...account,
    protected: true,
    passwordSalt,
    passwordHash,
    ownerDeviceId,
    requirePasswordOnLaunch: Boolean(options.requirePasswordOnLaunch),
    autoServerLogin
  }
}
