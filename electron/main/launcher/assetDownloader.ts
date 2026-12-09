import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import axios from 'axios'
import AdmZip from 'adm-zip'
import type { MinecraftVersionInfo } from '../../../src/types/client'
import { inferRequiredJavaMajor } from './javaManager'

const VERSION_MANIFEST_URL = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json'
const ASSETS_BASE_URL = 'https://resources.download.minecraft.net'

export interface MojangRule {
  action: 'allow' | 'disallow'
  os?: { name?: string; arch?: string; version?: string }
  features?: Record<string, boolean>
}

export interface MojangLibrary {
  name: string
  url?: string
  rules?: MojangRule[]
  natives?: Record<string, string>
  extract?: { exclude?: string[] }
  downloads?: {
    artifact?: { path: string; sha1?: string; size?: number; url: string }
    classifiers?: Record<string, { path: string; sha1?: string; size?: number; url: string }>
  }
}

export interface MojangVersionJson {
  id: string
  type: string
  mainClass: string
  inheritsFrom?: string
  minecraftArguments?: string
  arguments?: {
    game?: (string | { rules: MojangRule[]; value: string | string[] })[]
    jvm?: (string | { rules: MojangRule[]; value: string | string[] })[]
  }
  assetIndex?: { id: string; sha1: string; size: number; url: string }
  assets?: string
  downloads?: {
    client?: { sha1: string; size: number; url: string }
  }
  javaVersion?: { component: string; majorVersion: number }
  libraries: MojangLibrary[]
}

export interface DownloadProgressCallback {
  (info: {
    percent: number
    speedMBps: number
    message: string
    detail?: string
    completedFiles: number
    totalFiles: number
  }): void
}

export interface PreparedVanillaAssets {
  versionJson: MojangVersionJson
  clientJarPath: string
  classpathEntries: string[]
  nativesDir: string
  assetsDir: string
  assetIndexId: string
  requiredJavaMajor: number
}

export function getMojangOsName(): 'windows' | 'osx' | 'linux' {
  if (process.platform === 'win32') return 'windows'
  if (process.platform === 'darwin') return 'osx'
  return 'linux'
}

export function evaluateMojangRules(
  rules?: MojangRule[],
  enabledFeatures: Record<string, boolean> = {}
): boolean {
  if (!rules || rules.length === 0) return true
  const currentOs = getMojangOsName()
  const currentArch = process.arch === 'arm64' ? 'arm64' : process.arch === 'x64' ? 'x86_64' : 'x86'
  let allowed = false

  for (const rule of rules) {
    let matches = true

    if (rule.os) {
      if (rule.os.name && rule.os.name !== currentOs) {
        matches = false
      }
      if (rule.os.arch) {
        const wantArch = rule.os.arch.toLowerCase()
        const isArm = currentArch === 'arm64'
        const is64 = process.arch === 'x64' || process.arch === 'arm64'
        if (wantArch === 'x86' && is64) matches = false
        if ((wantArch === 'arm64' || wantArch === 'aarch64') && !isArm) matches = false
      }
    }

    if (rule.features) {
      for (const [featKey, featVal] of Object.entries(rule.features)) {
        if (Boolean(enabledFeatures[featKey]) !== Boolean(featVal)) {
          matches = false
          break
        }
      }
    }

    if (matches) {
      allowed = rule.action === 'allow'
    }
  }

  return allowed
}

export function mavenCoordsToPath(coords: string): string {
  // group:artifact:version[:classifier][@ext]
  const [mainPart, extPart] = coords.split('@')
  const ext = extPart || 'jar'
  const parts = mainPart.split(':')
  const group = parts[0].replace(/\./g, '/')
  const artifact = parts[1]
  const version = parts[2]
  const classifier = parts[3]
  const fileName = classifier ? `${artifact}-${version}-${classifier}.${ext}` : `${artifact}-${version}.${ext}`
  return `${group}/${artifact}/${version}/${fileName}`
}

async function verifySha1(filePath: string, expectedSha1?: string): Promise<boolean> {
  if (!fs.existsSync(filePath)) return false
  if (!expectedSha1) return fs.statSync(filePath).size > 0
  return new Promise((resolve) => {
    const hash = crypto.createHash('sha1')
    const stream = fs.createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('end', () => resolve(hash.digest('hex').toLowerCase() === expectedSha1.toLowerCase()))
    stream.on('error', () => resolve(false))
  })
}

async function downloadFileVerified(
  url: string,
  destPath: string,
  expectedSha1?: string,
  retries = 3
): Promise<number> {
  if (await verifySha1(destPath, expectedSha1)) {
    return 0
  }

  fs.mkdirSync(path.dirname(destPath), { recursive: true })
  let lastErr: unknown = null

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const res = await axios.get<ArrayBuffer>(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
        maxRedirects: 5,
        headers: { 'User-Agent': 'ObsidianClient/2.6.3' }
      })
      const buf = Buffer.from(res.data)
      fs.writeFileSync(destPath, buf)
      if (!expectedSha1 || (await verifySha1(destPath, expectedSha1))) {
        return buf.length
      }
      lastErr = new Error(`Checksum SHA-1 non valido per ${path.basename(destPath)}`)
    } catch (err) {
      lastErr = err
      await new Promise((r) => setTimeout(r, 350 * attempt))
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error(`Download fallito: ${url}`)
}

class AssetDownloader {
  private manifestCache: {
    fetchedAt: number
    versions: { id: string; type: string; url: string; releaseTime: string }[]
  } | null = null

  public async fetchManifest(): Promise<{ id: string; type: string; url: string; releaseTime: string }[]> {
    if (this.manifestCache && Date.now() - this.manifestCache.fetchedAt < 5 * 60 * 1000) {
      return this.manifestCache.versions
    }
    const res = await axios.get<{
      versions: { id: string; type: string; url: string; releaseTime: string }[]
    }>(VERSION_MANIFEST_URL, { timeout: 15000 })

    this.manifestCache = {
      fetchedAt: Date.now(),
      versions: res.data.versions
    }
    return res.data.versions
  }

  public async getSelectableVersions(): Promise<MinecraftVersionInfo[]> {
    const manifest = await this.fetchManifest()
    const releases = manifest.filter((v) => v.type === 'release').slice(0, 32)
    return releases.map((v) => {
      const javaMajor = inferRequiredJavaMajor(v.id)
      const fabricSupported = v.id !== '1.8.9' && !v.id.startsWith('1.7') && !v.id.startsWith('1.12')
      return {
        id: v.id,
        label:
          v.id === '26.4'
            ? '26.4 — Ultima Release'
            : v.id === '26.3'
              ? '26.3 — Wilderness Bound'
              : `Minecraft ${v.id}`,
        type: 'release',
        releaseTime: v.releaseTime,
        javaMajor,
        fabricSupported,
        recommended: v.id === '26.4',
        badge: v.id === '26.4' ? 'ULTIMA • JAVA 25' : javaMajor >= 25 ? 'JAVA 25' : undefined
      }
    })
  }

  public async getVersionJson(gameDir: string, mcVersion: string): Promise<MojangVersionJson> {
    const versionDir = path.join(gameDir, 'versions', mcVersion)
    const jsonPath = path.join(versionDir, `${mcVersion}.json`)
    fs.mkdirSync(versionDir, { recursive: true })

    if (fs.existsSync(jsonPath)) {
      try {
        return JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as MojangVersionJson
      } catch {
        // Redownload corrupted json
      }
    }

    const manifest = await this.fetchManifest()
    const entry = manifest.find((v) => v.id === mcVersion)
    if (!entry) {
      throw new Error(
        `Versione Minecraft "${mcVersion}" non trovata nel manifest ufficiale Mojang. Verifica la connessione internet.`
      )
    }

    const res = await axios.get<MojangVersionJson>(entry.url, { timeout: 20000 })
    fs.writeFileSync(jsonPath, JSON.stringify(res.data, null, 2), 'utf-8')
    return res.data
  }

  public async downloadAll(
    gameDir: string,
    mcVersion: string,
    onProgress?: DownloadProgressCallback
  ): Promise<PreparedVanillaAssets> {
    const versionJson = await this.getVersionJson(gameDir, mcVersion)
    const requiredJavaMajor = inferRequiredJavaMajor(mcVersion, versionJson.javaVersion?.majorVersion)

    const versionsDir = path.join(gameDir, 'versions', mcVersion)
    const librariesDir = path.join(gameDir, 'libraries')
    const assetsDir = path.join(gameDir, 'assets')
    const nativesDir = path.join(versionsDir, 'natives')
    fs.mkdirSync(versionsDir, { recursive: true })
    fs.mkdirSync(librariesDir, { recursive: true })
    fs.mkdirSync(path.join(assetsDir, 'indexes'), { recursive: true })
    fs.mkdirSync(path.join(assetsDir, 'objects'), { recursive: true })
    fs.mkdirSync(nativesDir, { recursive: true })
    // Subdirectories required by Minecraft 26.x / modern LWJGL, JNA and Netty native extractors
    fs.mkdirSync(path.join(nativesDir, 'java'), { recursive: true })
    fs.mkdirSync(path.join(nativesDir, 'jna'), { recursive: true })
    fs.mkdirSync(path.join(nativesDir, 'lwjgl'), { recursive: true })
    fs.mkdirSync(path.join(nativesDir, 'netty'), { recursive: true })

    interface DownloadJob {
      url: string
      dest: string
      sha1?: string
      extractNative?: { exclude?: string[] }
    }

    const jobs: DownloadJob[] = []
    const classpathEntries: string[] = []
    const currentOs = getMojangOsName()
    const archBits = process.arch === 'ia32' ? '32' : '64'

    // 1. Client JAR
    const clientJarPath = path.join(versionsDir, `${mcVersion}.jar`)
    if (versionJson.downloads?.client?.url) {
      jobs.push({
        url: versionJson.downloads.client.url,
        dest: clientJarPath,
        sha1: versionJson.downloads.client.sha1
      })
    }

    // 2. Libraries & Natives
    for (const lib of versionJson.libraries) {
      if (!evaluateMojangRules(lib.rules)) continue

      if (lib.downloads?.artifact) {
        const artifact = lib.downloads.artifact
        const dest = path.join(librariesDir, artifact.path)
        jobs.push({ url: artifact.url, dest, sha1: artifact.sha1 })
        classpathEntries.push(dest)
      } else if (!lib.natives) {
        const rel = mavenCoordsToPath(lib.name)
        const baseUrl = (lib.url || 'https://libraries.minecraft.net/').replace(/\/?$/, '/')
        const dest = path.join(librariesDir, rel)
        jobs.push({ url: `${baseUrl}${rel}`, dest })
        classpathEntries.push(dest)
      }

      if (lib.natives && lib.natives[currentOs] && lib.downloads?.classifiers) {
        const classifierKey = lib.natives[currentOs].replace('${arch}', archBits)
        const classifier = lib.downloads.classifiers[classifierKey]
        if (classifier) {
          const dest = path.join(librariesDir, classifier.path)
          jobs.push({
            url: classifier.url,
            dest,
            sha1: classifier.sha1,
            extractNative: lib.extract ?? { exclude: ['META-INF/'] }
          })
        }
      }
    }

    // 3. Asset Index & Objects
    const assetIndexId = versionJson.assetIndex?.id ?? versionJson.assets ?? 'legacy'
    if (versionJson.assetIndex) {
      const indexFile = path.join(assetsDir, 'indexes', `${assetIndexId}.json`)
      await downloadFileVerified(versionJson.assetIndex.url, indexFile, versionJson.assetIndex.sha1)
      const indexData = JSON.parse(fs.readFileSync(indexFile, 'utf-8')) as {
        objects: Record<string, { hash: string; size: number }>
      }
      const seenHashes = new Set<string>()
      for (const obj of Object.values(indexData.objects || {})) {
        if (seenHashes.has(obj.hash)) continue
        seenHashes.add(obj.hash)
        const prefix = obj.hash.slice(0, 2)
        const dest = path.join(assetsDir, 'objects', prefix, obj.hash)
        if (!fs.existsSync(dest)) {
          jobs.push({
            url: `${ASSETS_BASE_URL}/${prefix}/${obj.hash}`,
            dest,
            sha1: obj.hash
          })
        }
      }
    }

    // 4. Execute parallel multi-threaded download pool (16 concurrent workers)
    const totalFiles = Math.max(1, jobs.length)
    let completedFiles = 0
    let totalBytesDownloaded = 0
    const startTime = Date.now()
    let lastEmit = 0
    let cursor = 0
    const CONCURRENCY = 16

    const worker = async (): Promise<void> => {
      while (cursor < jobs.length) {
        const job = jobs[cursor++]
        if (!job) break
        const bytes = await downloadFileVerified(job.url, job.dest, job.sha1)
        totalBytesDownloaded += bytes

        if (job.extractNative && fs.existsSync(job.dest)) {
          try {
            const zip = new AdmZip(job.dest)
            const excludes = job.extractNative.exclude ?? ['META-INF/']
            for (const entry of zip.getEntries()) {
              if (entry.isDirectory) continue
              if (excludes.some((ex) => entry.entryName.startsWith(ex))) continue
              const outFile = path.join(nativesDir, entry.entryName)
              fs.mkdirSync(path.dirname(outFile), { recursive: true })
              fs.writeFileSync(outFile, entry.getData())
            }
          } catch {
            // Skip non-zip native artifacts
          }
        }

        completedFiles++
        const now = Date.now()
        if (now - lastEmit > 140 || completedFiles === jobs.length) {
          lastEmit = now
          const elapsedSec = Math.max(0.15, (now - startTime) / 1000)
          const speedMBps = Number((totalBytesDownloaded / 1024 / 1024 / elapsedSec).toFixed(2))
          const percent = Math.round((completedFiles / totalFiles) * 100)
          onProgress?.({
            percent,
            speedMBps,
            message: `Verifica e download asset Mojang ${mcVersion} (${completedFiles}/${totalFiles})`,
            detail: path.basename(job.dest),
            completedFiles,
            totalFiles
          })
        }
      }
    }

    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, jobs.length || 1) }, () => worker()))

    return {
      versionJson,
      clientJarPath,
      classpathEntries,
      nativesDir,
      assetsDir,
      assetIndexId,
      requiredJavaMajor
    }
  }
}

export const assetDownloader = new AssetDownloader()
