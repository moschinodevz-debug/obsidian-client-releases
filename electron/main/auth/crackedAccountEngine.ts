import crypto from 'crypto'
import axios from 'axios'
import type { Account, SkinModel } from '../../../src/types/client'

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,16}$/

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

export async function createCrackedAccount(username: string, skinSource?: string): Promise<Account> {
  const check = validateCrackedUsername(username)
  if (!check.valid) {
    throw new Error(check.reason ?? 'Nickname non valido')
  }

  const trimmed = username.trim()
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
      auraColor: '#7C3AED'
    },
    createdAt: Date.now(),
    lastUsedAt: Date.now()
  }
}
