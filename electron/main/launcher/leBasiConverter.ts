import fs from 'fs'
import os from 'os'
import path from 'path'
import crypto from 'crypto'
import axios from 'axios'
import { execFile } from 'child_process'
import { promisify } from 'util'
import type { ConsoleLogEntry } from '../../../src/types/client'

const execFileAsync = promisify(execFile)

export const LE_BASI_CONFIG_REL = path.join('config', 'obsidian', 'le-basi-discs')

export function getFfmpegCacheDir(): string {
  return path.join(
    process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'),
    'obsidian-client',
    'ffmpeg'
  )
}

export function getCachedFfmpegPath(): string {
  return path.join(getFfmpegCacheDir(), 'ffmpeg.exe')
}

const FFMPEG_7Z_URL = 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.7z'
const FFMPEG_SHA256_URL = 'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.7z.sha256'
const HEADERS = { 'User-Agent': 'ObsidianClient/6.6.1 (obsidian-minecraft-launcher)' }

type LogFn = (entry: ConsoleLogEntry) => void

function makeLog(level: ConsoleLogEntry['level'], source: string, message: string): ConsoleLogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    level,
    source,
    message
  }
}

async function findSystemFfmpeg(): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('where', ['ffmpeg'], { timeout: 5000, windowsHide: true })
    for (const line of stdout.split(/\r?\n/)) {
      const candidate = line.trim()
      if (candidate && fs.existsSync(candidate)) return candidate
    }
  } catch {
    // not on PATH
  }
  return null
}

async function downloadPortableFfmpeg(onLog?: LogFn): Promise<string | null> {
  const cacheDir = getFfmpegCacheDir()
  const exePath = getCachedFfmpegPath()
  fs.mkdirSync(cacheDir, { recursive: true })

  const archivePath = path.join(cacheDir, 'ffmpeg-essentials.7z')
  const extractDir = path.join(cacheDir, 'extract')

  try {
    onLog?.(
      makeLog('INFO', 'ObsidianLeBasi', 'Download di ffmpeg portatile (una tantum, ~35 MB) per convertire gli MP3 in OGG...')
    )

    const [archiveRes, hashRes] = await Promise.all([
      axios.get<ArrayBuffer>(FFMPEG_7Z_URL, {
        responseType: 'arraybuffer',
        maxRedirects: 8,
        timeout: 240000,
        headers: HEADERS
      }),
      axios.get<string>(FFMPEG_SHA256_URL, {
        responseType: 'text',
        maxRedirects: 8,
        timeout: 30000,
        headers: HEADERS
      })
    ])

    const archiveBuffer = Buffer.from(archiveRes.data)
    const expected = String(hashRes.data || '').trim().split(/\s+/)[0]?.toLowerCase()
    if (expected && /^[0-9a-f]{64}$/.test(expected)) {
      const actual = crypto.createHash('sha256').update(archiveBuffer).digest('hex')
      if (actual !== expected) {
        throw new Error('hash SHA-256 dell archivio ffmpeg non corrispondente')
      }
    }
    fs.writeFileSync(archivePath, archiveBuffer)

    fs.rmSync(extractDir, { recursive: true, force: true })
    fs.mkdirSync(extractDir, { recursive: true })

    // Windows 10/11 ships bsdtar with 7z (libarchive) support; no extra runtime dependency needed.
    const list = await execFileAsync('tar.exe', ['-tf', archivePath], {
      timeout: 60000,
      maxBuffer: 8 * 1024 * 1024,
      windowsHide: true
    })
    const entry = list.stdout
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/\\/g, '/'))
      .find((line) => /(^|\/)bin\/ffmpeg\.exe$/i.test(line))
    if (!entry) throw new Error('ffmpeg.exe non trovato nell archivio')

    await execFileAsync('tar.exe', ['-xf', archivePath, '-C', extractDir, entry], {
      timeout: 120000,
      windowsHide: true
    })
    const extracted = path.join(extractDir, ...entry.split('/'))
    if (!fs.existsSync(extracted)) throw new Error('estrazione ffmpeg.exe fallita')

    const tmpExe = `${exePath}.tmp`
    fs.copyFileSync(extracted, tmpExe)
    fs.renameSync(tmpExe, exePath)
    onLog?.(makeLog('SUCCESS', 'ObsidianLeBasi', `ffmpeg portatile pronto in ${exePath}`))
    return exePath
  } catch (err) {
    onLog?.(
      makeLog(
        'WARN',
        'ObsidianLeBasi',
        `Impossibile scaricare ffmpeg portatile (${err instanceof Error ? err.message : 'errore'}): conversione MP3 saltata.`
      )
    )
    return null
  } finally {
    try {
      fs.rmSync(archivePath, { force: true })
    } catch {
      // ignore
    }
    try {
      fs.rmSync(extractDir, { recursive: true, force: true })
    } catch {
      // ignore
    }
  }
}

export async function resolveFfmpegExecutable(onLog?: LogFn): Promise<string | null> {
  const cached = getCachedFfmpegPath()
  if (fs.existsSync(cached)) return cached
  const system = await findSystemFfmpeg()
  if (system) return system
  return downloadPortableFfmpeg(onLog)
}

export function isValidOggFile(filePath: string): boolean {
  try {
    if (!fs.statSync(filePath).isFile() || fs.statSync(filePath).size < 256) return false
    const fd = fs.openSync(filePath, 'r')
    try {
      const head = Buffer.alloc(4)
      if (fs.readSync(fd, head, 0, 4, 0) !== 4) return false
      return head.toString('ascii') === 'OggS'
    } finally {
      fs.closeSync(fd)
    }
  } catch {
    return false
  }
}

function needsConversion(mp3Path: string, oggPath: string): boolean {
  if (!isValidOggFile(oggPath)) return true
  try {
    return fs.statSync(mp3Path).mtimeMs > fs.statSync(oggPath).mtimeMs + 1000
  } catch {
    return false
  }
}

async function convertMp3ToOgg(ffmpeg: string, mp3Path: string, oggPath: string): Promise<void> {
  const tmpPath = `${oggPath}.tmp-${process.pid}.ogg`
  try {
    await execFileAsync(
      ffmpeg,
      [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        mp3Path,
        '-vn',
        '-c:a',
        'libvorbis',
        '-q:a',
        '4',
        '-ar',
        '44100',
        '-ac',
        '2',
        tmpPath
      ],
      { timeout: 180000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }
    )
    if (!isValidOggFile(tmpPath)) throw new Error('output OGG non valido')
    fs.rmSync(oggPath, { force: true })
    fs.renameSync(tmpPath, oggPath)
  } finally {
    fs.rmSync(tmpPath, { force: true })
  }
}

/**
 * Converts user-supplied .mp3 files in config/obsidian/le-basi-discs/ into OGG Vorbis
 * before Minecraft starts, so the Le Basi mod (which only reads .ogg) picks them up.
 * ffmpeg is fetched once and cached only when MP3 files are actually present.
 */
export async function ensureLeBasiMp3Conversion(profileDir: string, onLog?: LogFn): Promise<number> {
  const configDir = path.join(profileDir, LE_BASI_CONFIG_REL)
  if (!fs.existsSync(configDir)) return 0

  let mp3Files: string[]
  try {
    mp3Files = fs
      .readdirSync(configDir)
      .filter((name) => name.toLowerCase().endsWith('.mp3'))
      .map((name) => path.join(configDir, name))
  } catch {
    return 0
  }
  if (mp3Files.length === 0) return 0

  const pending = mp3Files.filter((mp3Path) =>
    needsConversion(mp3Path, mp3Path.slice(0, -4) + '.ogg')
  )
  if (pending.length === 0) return 0

  const ffmpeg = await resolveFfmpegExecutable(onLog)
  if (!ffmpeg) return 0

  let converted = 0
  for (const mp3Path of pending) {
    const oggPath = mp3Path.slice(0, -4) + '.ogg'
    try {
      await convertMp3ToOgg(ffmpeg, mp3Path, oggPath)
      converted++
    } catch (err) {
      onLog?.(
        makeLog(
          'WARN',
          'ObsidianLeBasi',
          `Conversione MP3 fallita per ${path.basename(mp3Path)} (${err instanceof Error ? err.message : 'errore'}).`
        )
      )
    }
  }
  if (converted > 0) {
    onLog?.(
      makeLog(
        'SUCCESS',
        'ObsidianLeBasi',
        `Convertiti ${converted} file MP3 in OGG Vorbis in ${configDir}.`
      )
    )
  }
  return converted
}
