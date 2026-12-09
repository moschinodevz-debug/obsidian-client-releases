import fs from 'fs'
import path from 'path'
import os from 'os'
import axios from 'axios'
import AdmZip from 'adm-zip'
import { execFile } from 'child_process'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

export interface JavaInstallProgress {
  percent: number
  speedMBps: number
  message: string
}

export interface JavaCheckResult {
  installed: boolean
  path: string | null
  version: string | null
  majorVersion: number
}

/**
 * Determines required Java major version for any Minecraft version ID
 * (supports 26.x year-based releases needing Java 25, 1.21+/1.20.5+ needing Java 21, etc.)
 */
export function inferRequiredJavaMajor(mcVersion: string, manifestJavaMajor?: number): number {
  if (manifestJavaMajor && manifestJavaMajor >= 8) {
    return manifestJavaMajor
  }
  const clean = mcVersion.trim()
  // Minecraft 26.1 / 26.2 / 26.3+ (2026+ year-based versioning) requires Java 25
  const yearMatch = /^(\d{2})\.(\d+)/.exec(clean)
  if (yearMatch && parseInt(yearMatch[1], 10) >= 26) {
    return 25
  }
  const legacyMatch = /^1\.(\d+)(?:\.(\d+))?/.exec(clean)
  if (legacyMatch) {
    const minor = parseInt(legacyMatch[1], 10)
    const patch = parseInt(legacyMatch[2] ?? '0', 10)
    if (minor >= 21 || (minor === 20 && patch >= 5)) return 21
    if (minor >= 17) return 17
    return 8
  }
  return 21
}

function getAdoptiumOsArch(): { osName: string; archName: string; ext: 'zip' | 'tar.gz' } {
  const osName =
    process.platform === 'win32'
      ? 'windows'
      : process.platform === 'darwin'
        ? 'mac'
        : 'linux'
  const archName = process.arch === 'arm64' ? 'aarch64' : 'x64'
  return { osName, archName, ext: process.platform === 'win32' ? 'zip' : 'tar.gz' }
}

function getExecutableName(preferConsole = false): string {
  if (process.platform === 'win32') {
    return preferConsole ? 'java.exe' : 'javaw.exe'
  }
  return 'java'
}

class JavaManager {
  public getRuntimeBaseDir(gameDir: string): string {
    const dir = path.join(gameDir, 'runtime')
    fs.mkdirSync(dir, { recursive: true })
    return dir
  }

  public async probeJavaExecutable(exePath: string): Promise<{ valid: boolean; major: number; rawVersion: string }> {
    if (!fs.existsSync(exePath)) {
      return { valid: false, major: 0, rawVersion: '' }
    }
    // Use java.exe for version probe if javaw.exe was passed (javaw does not write to stderr on Windows)
    const probeExe =
      process.platform === 'win32' && exePath.toLowerCase().endsWith('javaw.exe')
        ? path.join(path.dirname(exePath), 'java.exe')
        : exePath
    const actualProbe = fs.existsSync(probeExe) ? probeExe : exePath

    try {
      const { stdout, stderr } = await execFileAsync(actualProbe, ['-version'], { timeout: 6000 })
      const output = `${stdout}\n${stderr}`
      const match = /version "(\d+)(?:\.(\d+))?/.exec(output)
      if (!match) {
        return { valid: false, major: 0, rawVersion: output.trim() }
      }
      const first = parseInt(match[1], 10)
      const second = parseInt(match[2] ?? '0', 10)
      const major = first === 1 ? second : first
      // On 64-bit OS hosts, reject 32-bit JVMs so we never hit 32-bit virtual memory reserve limits
      if ((process.arch === 'x64' || process.arch === 'arm64') && !/64-Bit/i.test(output)) {
        return { valid: false, major: 0, rawVersion: output.trim() }
      }
      const firstLine = output.split(/\r?\n/)[0]?.trim() || `Java ${major}`
      return { valid: true, major, rawVersion: firstLine }
    } catch {
      return { valid: false, major: 0, rawVersion: '' }
    }
  }

  private findJavaBinRecursive(rootDir: string, maxDepth = 4): string | null {
    if (!fs.existsSync(rootDir) || maxDepth < 0) return null
    const targetName = getExecutableName(false)
    const fallbackName = getExecutableName(true)

    const directBin = path.join(rootDir, 'bin', targetName)
    if (fs.existsSync(directBin)) return directBin
    const directFallback = path.join(rootDir, 'bin', fallbackName)
    if (fs.existsSync(directFallback)) return directFallback

    try {
      const entries = fs.readdirSync(rootDir, { withFileTypes: true })
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const found = this.findJavaBinRecursive(path.join(rootDir, entry.name), maxDepth - 1)
          if (found) return found
        }
      }
    } catch {
      return null
    }
    return null
  }

  private collectSystemJavaCandidates(): string[] {
    const candidates: string[] = []
    const binName = getExecutableName(false)

    if (process.env.JAVA_HOME) {
      candidates.push(path.join(process.env.JAVA_HOME, 'bin', binName))
    }

    if (process.platform === 'win32') {
      const searchRoots = [
        'C:\\Program Files\\Eclipse Adoptium',
        'C:\\Program Files\\Java',
        'C:\\Program Files\\Microsoft',
        'C:\\Program Files\\Zulu',
        'C:\\Program Files\\BellSoft',
        path.join(os.homedir(), 'AppData', 'Local', 'Packages', 'Microsoft.4297127D64EC6_8wekyb3d8bbwe', 'LocalCache', 'Local', 'runtime')
      ]
      for (const root of searchRoots) {
        if (!fs.existsSync(root)) continue
        try {
          for (const sub of fs.readdirSync(root)) {
            const found = this.findJavaBinRecursive(path.join(root, sub), 3)
            if (found) candidates.push(found)
          }
        } catch {
          // skip unreadable directory
        }
      }
    }
    return candidates
  }

  public async findJava(gameDir: string, requiredMajor: number): Promise<JavaCheckResult> {
    // 1. Check Obsidian managed portable runtime first
    const managedDir = path.join(this.getRuntimeBaseDir(gameDir), `java-${requiredMajor}`)
    const managedExe = this.findJavaBinRecursive(managedDir, 3)
    if (managedExe) {
      const probe = await this.probeJavaExecutable(managedExe)
      if (probe.valid && probe.major === requiredMajor) {
        return { installed: true, path: managedExe, version: probe.rawVersion, majorVersion: probe.major }
      }
    }

    // 2. Check installed system JVMs matching exact required major version
    for (const candidate of this.collectSystemJavaCandidates()) {
      const probe = await this.probeJavaExecutable(candidate)
      if (probe.valid && probe.major === requiredMajor) {
        return { installed: true, path: candidate, version: probe.rawVersion, majorVersion: probe.major }
      }
    }

    // 3. Check PATH java
    const pathExe = process.platform === 'win32' ? 'java.exe' : 'java'
    const pathProbe = await this.probeJavaExecutable(pathExe)
    if (pathProbe.valid && pathProbe.major === requiredMajor) {
      return { installed: true, path: pathExe, version: pathProbe.rawVersion, majorVersion: pathProbe.major }
    }

    return { installed: false, path: null, version: null, majorVersion: requiredMajor }
  }

  public async getInstalledMajorVersions(gameDir: string): Promise<number[]> {
    const majors = [8, 17, 21, 25]
    const found: number[] = []
    for (const m of majors) {
      const res = await this.findJava(gameDir, m)
      if (res.installed) found.push(m)
    }
    return found
  }

  /**
   * Automatically downloads & extracts portable Eclipse Temurin JRE/JDK (Java 8, 17, 21, or 25)
   * directly into <gameDir>/runtime/java-<major> using Adoptium API v3 with Mojang fallback.
   */
  public async ensureJava(
    gameDir: string,
    requiredMajor: number,
    onProgress?: (progress: JavaInstallProgress) => void
  ): Promise<string> {
    const existing = await this.findJava(gameDir, requiredMajor)
    if (existing.installed && existing.path) {
      onProgress?.({
        percent: 100,
        speedMBps: 0,
        message: `Java ${requiredMajor} verificato (${existing.version ?? 'pronto'})`
      })
      return existing.path
    }

    const runtimeDir = path.join(this.getRuntimeBaseDir(gameDir), `java-${requiredMajor}`)
    fs.mkdirSync(runtimeDir, { recursive: true })

    const { osName, archName } = getAdoptiumOsArch()
    // Try JRE first, then JDK (Java 25 sometimes ships JDK before JRE on Adoptium), then Azul Zulu API
    const downloadUrls = [
      `https://api.adoptium.net/v3/binary/latest/${requiredMajor}/ga/${osName}/${archName}/jre/hotspot/normal/eclipse?project=jdk`,
      `https://api.adoptium.net/v3/binary/latest/${requiredMajor}/ga/${osName}/${archName}/jdk/hotspot/normal/eclipse?project=jdk`,
      `https://api.adoptium.net/v3/binary/latest/${requiredMajor}/ea/${osName}/${archName}/jdk/hotspot/normal/eclipse?project=jdk`
    ]

    const archivePath = path.join(this.getRuntimeBaseDir(gameDir), `temurin-${requiredMajor}.zip`)
    let downloaded = false
    let lastError = ''

    for (const url of downloadUrls) {
      try {
        onProgress?.({
          percent: 5,
          speedMBps: 0,
          message: `Download automatico Java ${requiredMajor} portatile (Eclipse Temurin)...`
        })
        await this.downloadFileWithProgress(url, archivePath, (percent, speedMBps) => {
          onProgress?.({
            percent: Math.round(5 + percent * 0.78),
            speedMBps,
            message: `Scaricando Java ${requiredMajor} portatile... ${Math.round(percent)}%`
          })
        })
        downloaded = true
        break
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err)
      }
    }

    if (!downloaded) {
      // Fallback: try Mojang official Java runtime manifest
      const mojangPath = await this.downloadFromMojangRuntime(gameDir, requiredMajor, onProgress)
      if (mojangPath) return mojangPath
      throw new Error(`Impossibile scaricare Java ${requiredMajor}: ${lastError}`)
    }

    onProgress?.({
      percent: 86,
      speedMBps: 0,
      message: `Estrazione Java ${requiredMajor} nella cartella runtime...`
    })

    try {
      // Clean previous partial extraction
      fs.rmSync(runtimeDir, { recursive: true, force: true })
      fs.mkdirSync(runtimeDir, { recursive: true })

      const zip = new AdmZip(archivePath)
      zip.extractAllTo(runtimeDir, true)
    } finally {
      if (fs.existsSync(archivePath)) {
        try {
          fs.unlinkSync(archivePath)
        } catch {
          // ignore cleanup failure
        }
      }
    }

    const exePath = this.findJavaBinRecursive(runtimeDir, 4)
    if (!exePath) {
      throw new Error(`Estrazione Java ${requiredMajor} completata ma eseguibile javaw/java non trovato.`)
    }

    if (process.platform !== 'win32') {
      try {
        fs.chmodSync(exePath, 0o755)
      } catch {
        // ignore
      }
    }

    onProgress?.({
      percent: 100,
      speedMBps: 0,
      message: `Java ${requiredMajor} installato e configurato automaticamente!`
    })
    return exePath
  }

  private async downloadFileWithProgress(
    url: string,
    destination: string,
    onProgress: (percent: number, speedMBps: number) => void
  ): Promise<void> {
    const response = await axios.get(url, {
      responseType: 'stream',
      maxRedirects: 8,
      timeout: 30000,
      headers: { 'User-Agent': 'ObsidianClient/2.6.3' }
    })

    const totalLength = parseInt(String(response.headers['content-length'] ?? '0'), 10)
    let downloadedBytes = 0
    const startTime = Date.now()
    let lastReport = 0

    await new Promise<void>((resolve, reject) => {
      const writer = fs.createWriteStream(destination)
      response.data.on('data', (chunk: Buffer) => {
        downloadedBytes += chunk.length
        const now = Date.now()
        if (now - lastReport > 180) {
          lastReport = now
          const elapsedSec = Math.max(0.1, (now - startTime) / 1000)
          const speedMBps = Number((downloadedBytes / 1024 / 1024 / elapsedSec).toFixed(2))
          const percent = totalLength > 0 ? Math.min(100, (downloadedBytes / totalLength) * 100) : 50
          onProgress(percent, speedMBps)
        }
      })
      response.data.pipe(writer)
      writer.on('finish', resolve)
      writer.on('error', reject)
      response.data.on('error', reject)
    })
  }

  private async downloadFromMojangRuntime(
    gameDir: string,
    requiredMajor: number,
    onProgress?: (progress: JavaInstallProgress) => void
  ): Promise<string | null> {
    try {
      const manifestUrl =
        'https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json'
      const res = await axios.get<Record<string, Record<string, { manifest: { url: string }; version: { name: string } }[]>>>(
        manifestUrl,
        { timeout: 15000 }
      )
      const osKey =
        process.platform === 'win32'
          ? process.arch === 'arm64'
            ? 'windows-arm64'
            : 'windows-x64'
          : process.platform === 'darwin'
            ? process.arch === 'arm64'
              ? 'mac-os-arm64'
              : 'mac-os'
            : 'linux'

      const osBlock = res.data[osKey]
      if (!osBlock) return null

      // Locate any component matching requiredMajor (e.g., java-runtime-epsilon for 25, delta for 21, gamma for 17, legacy for 8)
      let chosenManifestUrl: string | null = null
      for (const entries of Object.values(osBlock)) {
        for (const entry of entries) {
          const verStr = entry.version?.name ?? ''
          if (
            verStr.startsWith(`${requiredMajor}.`) ||
            (requiredMajor === 8 && verStr.startsWith('8u'))
          ) {
            chosenManifestUrl = entry.manifest.url
            break
          }
        }
        if (chosenManifestUrl) break
      }

      if (!chosenManifestUrl) return null

      const filesRes = await axios.get<{
        files: Record<
          string,
          { type: 'file' | 'directory'; downloads?: { raw?: { url: string; size: number } }; executable?: boolean }
        >
      }>(chosenManifestUrl, { timeout: 15000 })

      const targetDir = path.join(this.getRuntimeBaseDir(gameDir), `java-${requiredMajor}`)
      fs.mkdirSync(targetDir, { recursive: true })

      const entries = Object.entries(filesRes.data.files)
      const fileEntries = entries.filter(([, meta]) => meta.type === 'file' && meta.downloads?.raw?.url)
      let done = 0
      const concurrency = 10
      let idx = 0

      const worker = async (): Promise<void> => {
        while (idx < fileEntries.length) {
          const current = fileEntries[idx++]
          if (!current) break
          const [relPath, meta] = current
          const dest = path.join(targetDir, relPath)
          fs.mkdirSync(path.dirname(dest), { recursive: true })
          const rawUrl = meta.downloads!.raw!.url
          const fileBuf = await axios.get<ArrayBuffer>(rawUrl, { responseType: 'arraybuffer', timeout: 25000 })
          fs.writeFileSync(dest, Buffer.from(fileBuf.data))
          if (meta.executable && process.platform !== 'win32') {
            fs.chmodSync(dest, 0o755)
          }
          done++
          if (done % 10 === 0 || done === fileEntries.length) {
            onProgress?.({
              percent: Math.round((done / fileEntries.length) * 100),
              speedMBps: 0,
              message: `Installazione Mojang Java ${requiredMajor}: ${done}/${fileEntries.length} file`
            })
          }
        }
      }

      await Promise.all(Array.from({ length: concurrency }, () => worker()))
      return this.findJavaBinRecursive(targetDir, 4)
    } catch {
      return null
    }
  }
}

export const javaManager = new JavaManager()
