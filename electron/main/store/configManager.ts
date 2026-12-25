import { app } from 'electron'
import path from 'path'
import fs from 'fs'
import Store from 'electron-store'
import { ensureSharedAssetLinks } from '../launcher/sharedProfileSync'

export interface PersistedClientData {
  profile?: Record<string, unknown>
  accounts?: unknown[]
  activeAccountId?: string
  lunarMods?: unknown[]
  autoMods?: unknown[]
  customGameDirectory?: string
  [key: string]: unknown
}

class ConfigManager {
  private store: Store<PersistedClientData> | null = null
  private fallbackPath: string = ''
  private memoryCache: PersistedClientData = {}

  public init(): void {
    const userData = app.getPath('userData')
    this.fallbackPath = path.join(userData, 'obsidian-config.json')
    try {
      this.store = new Store<PersistedClientData>({
        name: 'obsidian-client-config',
        defaults: {}
      })
      this.memoryCache = { ...this.store.store }
    } catch {
      this.store = null
      if (fs.existsSync(this.fallbackPath)) {
        try {
          this.memoryCache = JSON.parse(fs.readFileSync(this.fallbackPath, 'utf-8'))
        } catch {
          this.memoryCache = {}
        }
      }
    }
  }

  public getDefaultGameDirectory(): string {
    const base = app.getPath('appData')
    const dir = path.join(base, '.obsidian-client')
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    return dir
  }

  public resolveGameDirectory(customDir?: string): string {
    const target = customDir && customDir.trim().length > 0 ? customDir.trim() : this.getDefaultGameDirectory()
    if (!fs.existsSync(target)) {
      fs.mkdirSync(target, { recursive: true })
    }
    return target
  }

  public getProfileDirectory(gameDir: string, mcVersion: string, profileId?: string): string {
    const resolvedGameDir = this.resolveGameDirectory(gameDir)
    const rawKey =
      profileId && profileId.trim().length > 0 && profileId !== 'default' && profileId !== 'obsidian-default'
        ? `mod_${profileId.trim()}`
        : mcVersion
    const safeKey = rawKey.replace(/[^a-zA-Z0-9._-]/g, '_')
    const profileDir = path.join(resolvedGameDir, 'profiles', safeKey)
    fs.mkdirSync(path.join(profileDir, 'mods'), { recursive: true })
    fs.mkdirSync(path.join(profileDir, 'config'), { recursive: true })
    fs.mkdirSync(path.join(profileDir, 'CustomSkinLoader'), { recursive: true })
    ensureSharedAssetLinks(resolvedGameDir, profileDir)
    return profileDir
  }

  public getAll(): PersistedClientData {
    if (this.store) {
      return { ...this.store.store }
    }
    return { ...this.memoryCache }
  }

  public get<T = unknown>(key: string, defaultValue?: T): T {
    if (this.store) {
      return (this.store.get(key) as T) ?? (defaultValue as T)
    }
    return (this.memoryCache[key] as T) ?? (defaultValue as T)
  }

  public set(key: string, value: unknown): boolean {
    try {
      this.memoryCache[key] = value
      if (this.store) {
        this.store.set(key, value)
      } else if (this.fallbackPath) {
        fs.mkdirSync(path.dirname(this.fallbackPath), { recursive: true })
        fs.writeFileSync(this.fallbackPath, JSON.stringify(this.memoryCache, null, 2), 'utf-8')
      }
      return true
    } catch {
      return false
    }
  }

  public writeProfileJson(profileDir: string, relativePath: string, data: unknown): string {
    const fullPath = path.join(profileDir, relativePath)
    fs.mkdirSync(path.dirname(fullPath), { recursive: true })
    fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), 'utf-8')
    return fullPath
  }
}

export const configManager = new ConfigManager()
