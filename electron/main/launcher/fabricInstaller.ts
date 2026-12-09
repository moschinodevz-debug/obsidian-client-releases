import fs from 'fs'
import path from 'path'
import axios from 'axios'
import { mavenCoordsToPath, type MojangVersionJson } from './assetDownloader'

const FABRIC_META_API = 'https://meta.fabricmc.net/v2'

export interface FabricInstallResult {
  installed: boolean
  loaderVersion: string | null
  fabricJson: MojangVersionJson | null
  extraClasspath: string[]
  fallbackReason?: string
}

class FabricInstaller {
  public async getLatestLoaderForVersion(mcVersion: string): Promise<string | null> {
    try {
      const res = await axios.get<{ loader: { version: string; stable: boolean } }[]>(
        `${FABRIC_META_API}/versions/loader/${encodeURIComponent(mcVersion)}`,
        { timeout: 12000, headers: { 'User-Agent': 'ObsidianClient/2.6.3' } }
      )
      if (!Array.isArray(res.data) || res.data.length === 0) return null
      const stable = res.data.find((item) => item.loader?.stable)
      return stable?.loader?.version ?? res.data[0]?.loader?.version ?? null
    } catch {
      return null
    }
  }

  public async ensureFabricInstalled(
    gameDir: string,
    mcVersion: string,
    onProgress?: (percent: number, message: string) => void
  ): Promise<FabricInstallResult> {
    onProgress?.(5, `Controllo Fabric Loader per Minecraft ${mcVersion}...`)

    const loaderVersion = await this.getLatestLoaderForVersion(mcVersion)
    if (!loaderVersion) {
      return {
        installed: false,
        loaderVersion: null,
        fabricJson: null,
        extraClasspath: [],
        fallbackReason: `Fabric Loader non disponibile per Minecraft ${mcVersion}: avvio in modalità Vanilla Ottimizzata.`
      }
    }

    const profileId = `fabric-loader-${loaderVersion}-${mcVersion}`
    const profileDir = path.join(gameDir, 'versions', profileId)
    const profileJsonPath = path.join(profileDir, `${profileId}.json`)
    fs.mkdirSync(profileDir, { recursive: true })

    let fabricJson: MojangVersionJson
    if (fs.existsSync(profileJsonPath)) {
      fabricJson = JSON.parse(fs.readFileSync(profileJsonPath, 'utf-8')) as MojangVersionJson
    } else {
      onProgress?.(20, `Scaricamento profilo Fabric ${loaderVersion} per ${mcVersion}...`)
      const profileRes = await axios.get<MojangVersionJson>(
        `${FABRIC_META_API}/versions/loader/${encodeURIComponent(mcVersion)}/${encodeURIComponent(loaderVersion)}/profile/json`,
        { timeout: 15000, headers: { 'User-Agent': 'ObsidianClient/2.6.3' } }
      )
      fabricJson = profileRes.data
      fs.writeFileSync(profileJsonPath, JSON.stringify(fabricJson, null, 2), 'utf-8')
    }

    const librariesDir = path.join(gameDir, 'libraries')
    fs.mkdirSync(librariesDir, { recursive: true })

    const extraClasspath: string[] = []
    const libs = fabricJson.libraries || []
    let completed = 0

    await Promise.all(
      libs.map(async (lib) => {
        const relPath = mavenCoordsToPath(lib.name)
        const dest = path.join(librariesDir, relPath)
        extraClasspath.push(dest)

        if (!fs.existsSync(dest) || fs.statSync(dest).size === 0) {
          fs.mkdirSync(path.dirname(dest), { recursive: true })
          const baseUrls = [
            (lib.url || 'https://maven.fabricmc.net/').replace(/\/?$/, '/'),
            'https://maven.fabricmc.net/',
            'https://repo1.maven.org/maven2/'
          ]
          let ok = false
          for (const base of baseUrls) {
            try {
              const res = await axios.get<ArrayBuffer>(`${base}${relPath}`, {
                responseType: 'arraybuffer',
                timeout: 20000
              })
              fs.writeFileSync(dest, Buffer.from(res.data))
              ok = true
              break
            } catch {
              // try next mirror
            }
          }
          if (!ok) {
            throw new Error(`Impossibile scaricare libreria Fabric: ${lib.name}`)
          }
        }

        completed++
        onProgress?.(
          Math.round(25 + (completed / Math.max(1, libs.length)) * 75),
          `Librerie Fabric ${loaderVersion} (${completed}/${libs.length})`
        )
      })
    )

    onProgress?.(100, `Fabric Loader ${loaderVersion} pronto per Minecraft ${mcVersion}`)
    return {
      installed: true,
      loaderVersion,
      fabricJson,
      extraClasspath
    }
  }
}

export const fabricInstaller = new FabricInstaller()
