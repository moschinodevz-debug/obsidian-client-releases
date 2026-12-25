import fs from 'fs'
import path from 'path'
import { clipboard, nativeImage, shell } from 'electron'
import type { MediaItem } from '../../../src/types/client'
import { configManager } from '../store/configManager'
import { skinCapeServer } from '../auth/skinCapeServer'
import { friendsService } from '../social/friendsService'

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const VIDEO_EXTS = new Set(['.mp4', '.webm'])

function scanMediaDir(
  dirPath: string,
  profileTag: string,
  seenRealPaths: Set<string>,
  out: MediaItem[]
): void {
  if (!fs.existsSync(dirPath)) return
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true })
  } catch {
    return
  }
  for (const ent of entries) {
    if (!ent.isFile()) continue
    const ext = path.extname(ent.name).toLowerCase()
    const isImage = IMAGE_EXTS.has(ext)
    const isVideo = VIDEO_EXTS.has(ext)
    if (!isImage && !isVideo) continue
    const full = path.join(dirPath, ent.name)
    try {
      const real = fs.realpathSync(full)
      if (seenRealPaths.has(real)) continue
      seenRealPaths.add(real)
      const st = fs.statSync(real)
      const tokenUrl = skinCapeServer.registerAllowedMediaFile(real)
      out.push({
        id: `${Buffer.from(real).toString('base64url').slice(-18)}-${Math.round(st.mtimeMs)}`,
        fileName: ent.name,
        filePath: real,
        type: isVideo ? 'clip' : 'screenshot',
        sizeBytes: st.size,
        createdAt: st.mtimeMs,
        mediaUrl: tokenUrl,
        profileTag
      })
    } catch {
      // ignore unreadable media entry
    }
  }
}

export function listMedia(gameDirectory: string): MediaItem[] {
  const resolved = configManager.resolveGameDirectory(gameDirectory)
  const seen = new Set<string>()
  const out: MediaItem[] = []

  // Shared vaults (all profiles symlink screenshots here)
  scanMediaDir(path.join(resolved, 'shared', 'screenshots'), 'Condivisa', seen, out)
  scanMediaDir(path.join(resolved, 'shared', 'clips'), 'Clip', seen, out)

  // Also scan any unlinked profile screenshots folders
  const profilesDir = path.join(resolved, 'profiles')
  if (fs.existsSync(profilesDir)) {
    try {
      for (const ent of fs.readdirSync(profilesDir, { withFileTypes: true })) {
        if (!ent.isDirectory()) continue
        scanMediaDir(path.join(profilesDir, ent.name, 'screenshots'), ent.name, seen, out)
        scanMediaDir(path.join(profilesDir, ent.name, 'clips'), ent.name, seen, out)
      }
    } catch {
      // ignore
    }
  }

  out.sort((a, b) => b.createdAt - a.createdAt)
  return out
}

export function copyScreenshotToClipboard(filePath: string): { ok: boolean; error?: string } {
  try {
    if (!filePath || !fs.existsSync(filePath)) {
      return { ok: false, error: 'File immagine non trovato.' }
    }
    const img = nativeImage.createFromPath(filePath)
    if (img.isEmpty()) {
      return { ok: false, error: 'Impossibile decodificare immagine.' }
    }
    clipboard.writeImage(img)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function deleteMedia(filePath: string): { ok: boolean; error?: string } {
  try {
    if (!filePath || !fs.existsSync(filePath)) {
      return { ok: false, error: 'File già rimosso.' }
    }
    const ext = path.extname(filePath).toLowerCase()
    if (!IMAGE_EXTS.has(ext) && !VIDEO_EXTS.has(ext)) {
      return { ok: false, error: 'Tipo file non consentito.' }
    }
    fs.unlinkSync(filePath)
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function revealMedia(filePath: string): void {
  if (filePath && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath)
  }
}

export function shareScreenshotToFriend(params: {
  friendUsername: string
  filePath: string
  caption?: string
}): { ok: boolean; error?: string } {
  try {
    if (!params.filePath || !fs.existsSync(params.filePath)) {
      return { ok: false, error: 'Screenshot non trovato su disco.' }
    }
    const img = nativeImage.createFromPath(params.filePath)
    if (img.isEmpty()) {
      return { ok: false, error: 'Impossibile leggere lo screenshot.' }
    }
    // Resize cleanly so MQTT DM payload stays compact (<45 KB JPEG)
    let resized = img.resize({ width: 640, quality: 'good' })
    let jpeg = resized.toJPEG(74)
    if (jpeg.length > 48 * 1024) {
      resized = img.resize({ width: 480, quality: 'good' })
      jpeg = resized.toJPEG(62)
    }
    if (jpeg.length > 52 * 1024) {
      resized = img.resize({ width: 420, quality: 'better' })
      jpeg = resized.toJPEG(50)
    }
    const safeCaption = (params.caption || path.basename(params.filePath)).replace(/[\]\r\n]/g, '').slice(0, 64)
    const dataUrl = `data:image/jpeg;base64,${jpeg.toString('base64')}`
    const payload = `[OBS_IMG:${safeCaption}]${dataUrl}`
    return friendsService.sendDirectMessage(params.friendUsername, payload)
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
