import { app, ipcMain, dialog, shell, BrowserWindow } from 'electron'
import { checkForUpdates, getUpdateStatus, installUpdateNow } from './updater'
import os from 'os'
import fs from 'fs'
import path from 'path'
import net from 'net'
import type {
  Account,
  AutoModRecipe,
  LaunchRequestPayload,
  LoaderType,
  ModConfig,
  ServerStatus,
  SystemMetrics
} from '../../src/types/client'
import { configManager } from './store/configManager'
import { authService } from './auth/authService'
import { skinCapeServer } from './auth/skinCapeServer'
import { javaManager, inferRequiredJavaMajor } from './launcher/javaManager'
import { assetDownloader } from './launcher/assetDownloader'
import { fabricInstaller } from './launcher/fabricInstaller'
import { fpsBoostDownloader, computeManagedRootSlugs } from './launcher/fpsBoostDownloader'
import { validateModsFolder } from './launcher/modValidator'
import { processRunner } from './launcher/processRunner'
import { lunarCoreBuilder } from './automod/lunarCoreBuilder'
import { proceduralModBuilder } from './automod/proceduralModBuilder'
import { autoModFactory, type AutoPackPresetId } from './automod/autoModFactory'
import { liveBridgeServer } from './automod/liveBridgeServer'
import { rpcManager } from './discord/rpcManager'
import { obsidianPresenceService } from './social/obsidianPresenceService'
import { friendsService } from './social/friendsService'
import { partyVoiceService } from './social/partyVoiceService'
import { worldHostService } from './social/worldHostService'
import { ccgService } from './social/ccgService'
import { importSchematicFile } from './launcher/schematicImporter'
import { scanProfileForIssues, applyDoctorFix } from './launcher/crashDoctor'
import { buildHardwareBoostPlan, detectHardwareProfile } from './launcher/hardwareProfiler'
import { cloudSyncService } from './cloud/cloudSyncService'
import {
  listMedia,
  copyScreenshotToClipboard,
  deleteMedia,
  revealMedia,
  shareScreenshotToFriend
} from './media/mediaGalleryService'
import type {
  CloudSyncBundle,
  CrashDoctorFixId,
  FpsPreset,
  GraphicsEngine,
  ModrinthProjectType,
  ModrinthSortIndex,
  ObsidianSchematic,
  VoiceSettings
} from '../../src/types/client'

// ============================================================================
// REAL MINECRAFT SERVER LIST PING (TCP / SLP PROTOCOL — MODERN 1.7+ .. 26.3)
// ============================================================================
function writeVarInt(value: number): Buffer {
  const bytes: number[] = []
  let v = value >>> 0
  while (true) {
    if ((v & ~0x7f) === 0) {
      bytes.push(v)
      break
    }
    bytes.push((v & 0x7f) | 0x80)
    v >>>= 7
  }
  return Buffer.from(bytes)
}

function readVarInt(buf: Buffer, offset: number): { value: number; nextOffset: number } | null {
  let numRead = 0
  let result = 0
  while (true) {
    if (offset + numRead >= buf.length) return null
    const read = buf[offset + numRead]
    result |= (read & 0x7f) << (7 * numRead)
    numRead++
    if (numRead > 5) throw new Error('VarInt troppo grande')
    if ((read & 0x80) === 0) break
  }
  return { value: result, nextOffset: offset + numRead }
}

const MC_COLOR_MAP: Record<string, string> = {
  '0': '#000000',
  '1': '#0000AA',
  '2': '#00AA00',
  '3': '#00AAAA',
  '4': '#AA0000',
  '5': '#AA00AA',
  '6': '#FFAA00',
  '7': '#AAAAAA',
  '8': '#555555',
  '9': '#5555FF',
  a: '#55FF55',
  b: '#55FFFF',
  c: '#FF5555',
  d: '#FF55FF',
  e: '#FFFF55',
  f: '#FFFFFF'
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  dark_blue: '#0000AA',
  dark_green: '#00AA00',
  dark_aqua: '#00AAAA',
  dark_red: '#AA0000',
  dark_purple: '#AA00AA',
  gold: '#FFAA00',
  gray: '#AAAAAA',
  dark_gray: '#555555',
  blue: '#5555FF',
  green: '#55FF55',
  aqua: '#55FFFF',
  red: '#FF5555',
  light_purple: '#FF55FF',
  yellow: '#FFFF55',
  white: '#FFFFFF'
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function formatLegacySectionCodes(raw: string): { clean: string; html: string } {
  const clean = raw.replace(/§[0-9a-fk-or]/gi, '')
  let html = ''
  let currentColor = '#E2E8F0'
  let bold = false
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '§' && i + 1 < raw.length) {
      const code = raw[i + 1].toLowerCase()
      i++
      if (MC_COLOR_MAP[code]) {
        currentColor = MC_COLOR_MAP[code]
        bold = false
      } else if (code === 'l') {
        bold = true
      } else if (code === 'r') {
        currentColor = '#E2E8F0'
        bold = false
      }
      continue
    }
    const ch = escapeHtml(raw[i])
    html += `<span style="color:${currentColor};${bold ? 'font-weight:700;' : ''}">${ch}</span>`
  }
  return { clean, html }
}

function parseMotdComponent(desc: unknown): { clean: string; html: string } {
  if (typeof desc === 'string') {
    return formatLegacySectionCodes(desc)
  }
  if (!desc || typeof desc !== 'object') {
    return { clean: 'Server Minecraft Online', html: '<span>Server Minecraft Online</span>' }
  }
  const obj = desc as { text?: string; color?: string; bold?: boolean; extra?: unknown[] }
  let clean = ''
  let html = ''

  if (obj.text) {
    if (obj.text.includes('§')) {
      const parsed = formatLegacySectionCodes(obj.text)
      clean += parsed.clean
      html += parsed.html
    } else {
      const col = obj.color
        ? obj.color.startsWith('#')
          ? obj.color
          : NAMED_COLORS[obj.color] ?? '#E2E8F0'
        : '#E2E8F0'
      clean += obj.text
      html += `<span style="color:${col};${obj.bold ? 'font-weight:700;' : ''}">${escapeHtml(obj.text)}</span>`
    }
  }
  if (Array.isArray(obj.extra)) {
    for (const child of obj.extra) {
      const parsed = parseMotdComponent(child)
      clean += parsed.clean
      html += parsed.html
    }
  }
  return { clean: clean.trim() || 'Minecraft Server', html: html || escapeHtml(clean) }
}

async function pingMinecraftServer(address: string, port = 25565, timeoutMs = 4500): Promise<ServerStatus> {
  const start = Date.now()
  return new Promise((resolve) => {
    const socket = new net.Socket()
    let settled = false
    let buffer = Buffer.alloc(0)

    const finish = (status: ServerStatus): void => {
      if (settled) return
      settled = true
      try {
        socket.destroy()
      } catch {
        // ignore
      }
      resolve(status)
    }

    const offlineStatus = (errorMsg: string): ServerStatus => ({
      address,
      port,
      online: false,
      latencyMs: -1,
      playersOnline: 0,
      playersMax: 0,
      versionName: 'Offline',
      protocol: 0,
      motdClean: errorMsg,
      motdHtml: `<span style="color:#94A3B8">${escapeHtml(errorMsg)}</span>`,
      favicon: null,
      checkedAt: Date.now(),
      error: errorMsg
    })

    socket.setTimeout(timeoutMs)

    socket.on('timeout', () => finish(offlineStatus('Timeout connessione server')))
    socket.on('error', (err) => finish(offlineStatus(err.message || 'Server non raggiungibile')))

    socket.connect(port, address, () => {
      const connectLatency = Date.now() - start

      // Build Handshake packet (Packet ID 0x00, protocol 767, host, port, next state = 1 Status)
      const hostBuf = Buffer.from(address, 'utf8')
      const portBuf = Buffer.alloc(2)
      portBuf.writeUInt16BE(port, 0)

      const handshakeData = Buffer.concat([
        writeVarInt(0x00),
        writeVarInt(767),
        writeVarInt(hostBuf.length),
        hostBuf,
        portBuf,
        writeVarInt(1)
      ])
      const handshakePacket = Buffer.concat([writeVarInt(handshakeData.length), handshakeData])

      // Status Request packet (Length=1, Packet ID=0x00)
      const statusReqPacket = Buffer.from([0x01, 0x00])
      socket.write(Buffer.concat([handshakePacket, statusReqPacket]))

      socket.on('data', (chunk) => {
        buffer = Buffer.concat([buffer, chunk])
        try {
          const pktLen = readVarInt(buffer, 0)
          if (!pktLen) return
          if (buffer.length < pktLen.nextOffset + pktLen.value) return

          const pktId = readVarInt(buffer, pktLen.nextOffset)
          if (!pktId || pktId.value !== 0x00) return

          const strLen = readVarInt(buffer, pktId.nextOffset)
          if (!strLen) return
          const jsonEnd = strLen.nextOffset + strLen.value
          if (buffer.length < jsonEnd) return

          const jsonStr = buffer.subarray(strLen.nextOffset, jsonEnd).toString('utf8')
          const parsed = JSON.parse(jsonStr) as {
            version?: { name?: string; protocol?: number }
            players?: { online?: number; max?: number }
            description?: unknown
            favicon?: string
          }

          const motd = parseMotdComponent(parsed.description)
          const rtt = Math.max(1, connectLatency)
          finish({
            address,
            port,
            online: true,
            latencyMs: rtt,
            playersOnline: parsed.players?.online ?? 0,
            playersMax: parsed.players?.max ?? 0,
            versionName: (parsed.version?.name ?? 'Minecraft').replace(/§[0-9a-fk-or]/gi, ''),
            protocol: parsed.version?.protocol ?? 0,
            motdClean: motd.clean,
            motdHtml: motd.html,
            favicon: parsed.favicon ?? null,
            checkedAt: Date.now()
          })
        } catch {
          // Wait for remaining TCP chunks or fail cleanly on close
        }
      })
    })
  })
}

// ============================================================================
// CPU SAMPLER FOR REAL-TIME SYSTEM METRICS
// ============================================================================
let prevCpuInfo = os.cpus()
function sampleCpuPercent(): number {
  const curr = os.cpus()
  let idleDiff = 0
  let totalDiff = 0
  for (let i = 0; i < curr.length; i++) {
    const p = prevCpuInfo[i]?.times
    const c = curr[i].times
    if (!p) continue
    const pTotal = p.user + p.nice + p.sys + p.idle + p.irq
    const cTotal = c.user + c.nice + c.sys + c.idle + c.irq
    idleDiff += c.idle - p.idle
    totalDiff += cTotal - pTotal
  }
  prevCpuInfo = curr
  if (totalDiff <= 0) return 8
  return Math.max(1, Math.min(100, Math.round(((totalDiff - idleDiff) / totalDiff) * 100)))
}

let cachedJavaVersions: { checkedAt: number; versions: number[] } = { checkedAt: 0, versions: [] }
let lastBridgeFps: number | null = null

export function registerIpcHandlers(getMainWindow: () => BrowserWindow | null): void {
  const sendToRenderer = (channel: string, data: unknown): void => {
    const win = getMainWindow()
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, data)
    }
  }

  liveBridgeServer.onTelemetry((ev) => {
    if (ev.fps !== undefined) lastBridgeFps = ev.fps
    sendToRenderer('telemetry:update', {
      fps: ev.fps,
      server: ev.server,
      bridgeConnected: ev.bridgeConnected
    })
    if (ev.server) {
      rpcManager.updatePresence(`Su ${ev.server}`, 'Minecraft • In gioco').catch(() => {})
    }
  })

  // Auto-Updater
  ipcMain.handle('app:version', () => app.getVersion())
  ipcMain.handle('updater:getStatus', () => getUpdateStatus())
  ipcMain.handle('updater:check', () => checkForUpdates())
  ipcMain.handle('updater:install', () => installUpdateNow())

  // Window Controls
  ipcMain.handle('window:minimize', () => {
    getMainWindow()?.minimize()
  })
  ipcMain.handle('window:maximize', () => {
    const win = getMainWindow()
    if (!win) return false
    if (win.isMaximized()) {
      win.unmaximize()
      return false
    }
    win.maximize()
    return true
  })
  ipcMain.handle('window:close', () => {
    getMainWindow()?.close()
  })
  ipcMain.handle('window:isMaximized', () => {
    return getMainWindow()?.isMaximized() ?? false
  })

  // Config & Filesystem
  ipcMain.handle('config:getAll', () => configManager.getAll())
  ipcMain.handle('config:set', (_e, key: string, value: unknown) => {
    configManager.set(key, value)
    if (key === 'profile' && value && typeof value === 'object') {
      const prof = value as {
        skinPriority?: unknown
        autoSyncSkinsRestorer?: unknown
        discordRpcEnabled?: unknown
        version?: string
      }
      skinCapeServer.setSkinPriority(prof.skinPriority === 'obsidian' ? 'obsidian' : 'server')
      skinCapeServer.setAutoSyncSkinsRestorer(prof.autoSyncSkinsRestorer !== false)
      rpcManager.setEnabled(prof.discordRpcEnabled !== false)
    } else if ((key === 'accounts' || key === 'activeAccountId') && (Array.isArray(value) || typeof value === 'string')) {
      const accounts = Array.isArray(value)
        ? (value as Account[])
        : configManager.get<Account[]>('accounts', [])
      const activeId =
        typeof value === 'string'
          ? value
          : configManager.get<string>('activeAccountId', '')
      const active = accounts.find((a) => a.id === activeId) ?? accounts[0]
      if (active) {
        const prof = configManager.get<{ version?: string; gameDirectory?: string }>('profile', {
          version: '26.4',
          gameDirectory: ''
        })
        const mcVer = prof.version || '26.4'
        const profileDir = configManager.getProfileDirectory(prof.gameDirectory || '', mcVer)
        skinCapeServer.syncAccountTextures(active, profileDir)
        obsidianPresenceService.announceLocalAccount(active, mcVer)
      }
    }
  })

  ipcMain.handle('fs:openDirectory', async (_e, dirPath?: string) => {
    const target = configManager.resolveGameDirectory(dirPath)
    await shell.openPath(target)
  })

  ipcMain.handle('fs:selectDirectory', async () => {
    const win = getMainWindow()
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Seleziona Cartella di Gioco Obsidian Client'
    })
    return res.canceled ? null : res.filePaths[0] ?? null
  })

  ipcMain.handle('fs:selectSkinFile', async () => {
    const win = getMainWindow()
    const res = await dialog.showOpenDialog(win ?? undefined!, {
      properties: ['openFile'],
      title: 'Seleziona Skin Minecraft (.png 64x64 o 64x32)',
      filters: [{ name: 'Immagine Skin PNG', extensions: ['png'] }]
    })
    if (res.canceled || !res.filePaths[0]) return null
    const filePath = res.filePaths[0]
    const data = fs.readFileSync(filePath)
    return {
      dataUrl: `data:image/png;base64,${data.toString('base64')}`,
      fileName: path.basename(filePath)
    }
  })

  ipcMain.handle('fs:clearCache', async (_e, mcVersion?: string) => {
    const gameDir = configManager.resolveGameDirectory()
    let freedBytes = 0
    const removeDirSize = (dir: string): void => {
      if (!fs.existsSync(dir)) return
      const walk = (d: string): void => {
        for (const item of fs.readdirSync(d, { withFileTypes: true })) {
          const full = path.join(d, item.name)
          if (item.isDirectory()) walk(full)
          else freedBytes += fs.statSync(full).size
        }
      }
      try {
        walk(dir)
        fs.rmSync(dir, { recursive: true, force: true })
      } catch {
        // ignore locked files
      }
    }

    if (mcVersion) {
      removeDirSize(path.join(gameDir, 'versions', mcVersion, 'natives'))
      removeDirSize(path.join(gameDir, 'profiles', mcVersion, 'logs'))
      removeDirSize(path.join(gameDir, 'profiles', mcVersion, 'crash-reports'))
    } else {
      removeDirSize(path.join(gameDir, 'assets', 'log_configs'))
      const profilesRoot = path.join(gameDir, 'profiles')
      if (fs.existsSync(profilesRoot)) {
        for (const p of fs.readdirSync(profilesRoot)) {
          removeDirSize(path.join(profilesRoot, p, 'logs'))
          removeDirSize(path.join(profilesRoot, p, 'crash-reports'))
        }
      }
    }
    return { freedMB: Number((freedBytes / 1024 / 1024).toFixed(2)) }
  })

  // System Metrics & Versions
  ipcMain.handle('system:metrics', async (): Promise<SystemMetrics> => {
    const totalRamMB = Math.round(os.totalmem() / 1024 / 1024)
    const freeRamMB = Math.round(os.freemem() / 1024 / 1024)
    const usedRamPercent = Math.round(((totalRamMB - freeRamMB) / Math.max(1, totalRamMB)) * 100)
    const cpus = os.cpus()

    if (Date.now() - cachedJavaVersions.checkedAt > 60_000) {
      const gameDir = configManager.resolveGameDirectory()
      cachedJavaVersions = {
        checkedAt: Date.now(),
        versions: await javaManager.getInstalledMajorVersions(gameDir)
      }
    }

    const hardware = detectHardwareProfile(true)
    const boostPlan = buildHardwareBoostPlan()

    return {
      totalRamMB,
      freeRamMB,
      usedRamPercent,
      cpuModel: cpus[0]?.model?.trim() || 'CPU',
      cpuCores: cpus.length,
      cpuUsagePercent: sampleCpuPercent(),
      platform: process.platform,
      arch: process.arch,
      gamePid: processRunner.getActivePid(),
      liveFps: processRunner.isRunning() ? lastBridgeFps : null,
      bridgeConnected: liveBridgeServer.getConnectedCount() > 0,
      bridgePort: liveBridgeServer.getPort(),
      skinServerPort: skinCapeServer.getPort(),
      installedJavaVersions: cachedJavaVersions.versions,
      onlinePeersCount: obsidianPresenceService.getOnlineCount(),
      hardware,
      boostPlan
    }
  })

  ipcMain.handle(
    'system:hardwareBoost',
    (_e, mcVersion?: string, fpsPreset?: FpsPreset) =>
      buildHardwareBoostPlan({ mcVersion, fpsPreset })
  )

  ipcMain.handle('mc:fetchVersions', async () => {
    try {
      return await assetDownloader.getSelectableVersions()
    } catch {
      return []
    }
  })

  ipcMain.handle('java:check', async (_e, majorVersion: number) => {
    const gameDir = configManager.resolveGameDirectory()
    const res = await javaManager.findJava(gameDir, majorVersion)
    return { installed: res.installed, path: res.path, version: res.version }
  })

  ipcMain.handle('java:install', async (_e, majorVersion: number) => {
    try {
      const gameDir = configManager.resolveGameDirectory()
      const exe = await javaManager.ensureJava(gameDir, majorVersion, (jp) => {
        sendToRenderer('launch:progress', {
          stage: 'downloading-java',
          message: jp.message,
          percent: jp.percent,
          speedMBps: jp.speedMBps
        })
      })
      cachedJavaVersions.checkedAt = 0
      sendToRenderer('launch:progress', {
        stage: 'idle',
        message: `Java ${majorVersion} installato con successo`,
        percent: 0
      })
      return { success: true, path: exe }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('system:autoFix', async (_e, mcVersion: string, loader: LoaderType) => {
    const actions: string[] = []
    try {
      const gameDir = configManager.resolveGameDirectory()
      const profileDir = configManager.getProfileDirectory(gameDir, mcVersion)

      // 1. Clean natives to resolve LWJGL issues
      const nativesDir = path.join(gameDir, 'versions', mcVersion, 'natives')
      if (fs.existsSync(nativesDir)) {
        fs.rmSync(nativesDir, { recursive: true, force: true })
        actions.push(`Pulite librerie native di ${mcVersion}`)
      }

      // 2. Verify required Java runtime (e.g., Java 25 for 26.3)
      const neededJava = inferRequiredJavaMajor(mcVersion)
      const javaPath = await javaManager.ensureJava(gameDir, neededJava)
      actions.push(`Verificato/Installato Java ${neededJava} (${path.basename(javaPath)})`)

      // 3. Verify Fabric Loader + Refresh Managed Mod Stack + Validate Mods Folder
      if (loader === 'fabric') {
        const fab = await fabricInstaller.ensureFabricInstalled(gameDir, mcVersion)
        if (fab.installed) {
          actions.push(`Ripristinato Fabric Loader ${fab.loaderVersion} per ${mcVersion}`)
          const rawMods = configManager.get<unknown>('lunarMods', [])
          const mods = Array.isArray(rawMods) ? (rawMods as ModConfig[]) : []
          const rootSlugs = computeManagedRootSlugs(mods, {
            fpsStack: true,
            featureMods: true,
            autoOptifine: mods.some((m) => m.id === 'auto-optifine' && m.enabled)
          })
          const syncRes = await fpsBoostDownloader.syncManagedMods({
            profileDir,
            mcVersion,
            rootSlugs
          })
          actions.push(`Sincronizzate ${syncRes.installed.length} mod compatibili per ${mcVersion}`)
          const validation = validateModsFolder(path.join(profileDir, 'mods'))
          if (validation.disabled.length > 0) {
            actions.push(...validation.messages)
          }
        }
      }

      cachedJavaVersions.checkedAt = 0
      return { success: true, actions }
    } catch (err) {
      actions.push(`Errore: ${err instanceof Error ? err.message : String(err)}`)
      return { success: false, actions }
    }
  })

  // Smart Crash Doctor (Obsidian 6.0.0)
  ipcMain.handle(
    'crashDoctor:scan',
    (
      _e,
      params: {
        mcVersion: string
        loader: LoaderType
        gameDirectory: string
        profileId?: string
        ramMB: number
        graphicsEngine?: GraphicsEngine
        tailLogs?: string[]
        exitCode?: number
      }
    ) => {
      const profileDir = configManager.getProfileDirectory(
        params.gameDirectory,
        params.mcVersion,
        params.profileId
      )
      return scanProfileForIssues({
        profileDir,
        mcVersion: params.mcVersion,
        loader: params.loader,
        ramMB: params.ramMB,
        graphicsEngine: params.graphicsEngine,
        tailLogs: params.tailLogs,
        exitCode: params.exitCode
      })
    }
  )

  ipcMain.handle(
    'crashDoctor:applyFix',
    async (
      _e,
      params: {
        fixId: CrashDoctorFixId
        mcVersion: string
        loader: LoaderType
        gameDirectory: string
        profileId?: string
        offendingFilePath?: string
      }
    ) => {
      const profileDir = configManager.getProfileDirectory(
        params.gameDirectory,
        params.mcVersion,
        params.profileId
      )
      const res = await applyDoctorFix({
        fixId: params.fixId,
        profileDir,
        mcVersion: params.mcVersion,
        loader: params.loader,
        offendingFilePath: params.offendingFilePath
      })
      cachedJavaVersions.checkedAt = 0
      return res
    }
  )

  // Auth & Skins
  ipcMain.handle(
    'auth:createCracked',
    async (
      _e,
      username: string,
      skinSource?: string,
      options?: { password: string; requirePasswordOnLaunch?: boolean; autoServerLogin?: boolean }
    ) => {
      const acc = await authService.createCracked(username, skinSource, options)
      obsidianPresenceService.announceLocalAccount(acc, '26.4')
      return acc
    }
  )

  ipcMain.handle(
    'auth:protectCracked',
    async (
      _e,
      account: Account,
      options: { password: string; requirePasswordOnLaunch?: boolean; autoServerLogin?: boolean }
    ) => {
      return authService.protectCracked(account, options)
    }
  )

  ipcMain.handle('auth:unlockCracked', async (_e, account: Account, password: string) => {
    return authService.unlockCracked(account, password)
  })

  ipcMain.handle('auth:lockCracked', async (_e, username: string) => {
    return authService.lockCracked(username)
  })

  ipcMain.handle('auth:checkCrackedStatus', async (_e, account: Account) => {
    return authService.checkCrackedStatus(account)
  })

  ipcMain.handle(
    'auth:registerCloud',
    async (
      _e,
      params: {
        username: string
        password: string
        email?: string
        skinSource?: string
        autoServerLogin?: boolean
        requirePasswordOnLaunch?: boolean
      }
    ) => {
      const res = await authService.registerObsidianAccount(params)
      if (res.ok && res.account) {
        obsidianPresenceService.announceLocalAccount(res.account, '26.4')
      }
      return res
    }
  )

  ipcMain.handle(
    'auth:loginCloud',
    async (
      _e,
      params: {
        username: string
        password: string
        skinSource?: string
        autoServerLogin?: boolean
        requirePasswordOnLaunch?: boolean
      }
    ) => {
      const res = await authService.loginObsidianAccount(params)
      if (res.ok && res.account) {
        obsidianPresenceService.announceLocalAccount(res.account, '26.4')
      }
      return res
    }
  )

  ipcMain.handle(
    'auth:changePassword',
    async (
      _e,
      params: {
        username: string
        currentPassword: string
        newPassword: string
        token?: string
      }
    ) => {
      return authService.changeObsidianPassword(params)
    }
  )

  ipcMain.handle('auth:checkUsername', async (_e, username: string) => {
    return authService.checkUsernameRegistered(username)
  })

  ipcMain.handle('auth:fetchSkin', async (_e, username: string) => {
    return authService.stealSkin(username)
  })

  ipcMain.handle('auth:microsoftLogin', async () => {
    return authService.loginMicrosoft(getMainWindow())
  })

  ipcMain.handle(
    'auth:syncSkinCosmetics',
    async (_e, account: Account, mcVersion: string, gameDirectory: string) => {
      const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion)
      const result = skinCapeServer.syncAccountTextures(account, profileDir)
      obsidianPresenceService.announceLocalAccount(account, mcVersion)
      liveBridgeServer.broadcast('UPDATE_COSMETICS', {
        username: account.username,
        skinUrl: result.skinUrl,
        capeUrl: result.capeUrl,
        cosmetics: account.cosmetics
      })
      return result
    }
  )

  ipcMain.handle('auth:getPublicSkinCommand', async (_e, account: Account) => {
    return skinCapeServer.buildPublicSkinCommand(account)
  })

  // Launcher Execution
  ipcMain.handle('launcher:launch', async (_e, payload: LaunchRequestPayload) => {
    let autoMinimizedForGame = false
    const shouldMinimizeOnRun = true

    return processRunner.launch({
      ...payload,
      hooks: {
        onProgress: (prog) => {
          sendToRenderer('launch:progress', prog)
          if (prog.stage === 'running' && shouldMinimizeOnRun) {
            const win = getMainWindow()
            if (win && !win.isMinimized()) {
              win.minimize()
              autoMinimizedForGame = true
            }
          }
        },
        onLog: (log) => sendToRenderer('console:log', log),
        onCrash: (report) => {
          if (autoMinimizedForGame) {
            const win = getMainWindow()
            if (win && win.isMinimized()) win.restore()
            autoMinimizedForGame = false
          }
          sendToRenderer('launcher:crash', report)
        },
        onExit: (code, signal) => {
          if (autoMinimizedForGame) {
            const win = getMainWindow()
            if (win && win.isMinimized()) win.restore()
            autoMinimizedForGame = false
          }
          sendToRenderer('launcher:exit', { code, signal })
        }
      }
    })
  })

  ipcMain.handle('launcher:kill', () => processRunner.kill())

  // Auto-Mod Factory & Live Bridge
  ipcMain.handle('automod:buildProcedural', async (_e, recipe: AutoModRecipe, gameDirectory: string) => {
    try {
      const profileDir = configManager.getProfileDirectory(gameDirectory, recipe.mcVersion)
      const built = proceduralModBuilder.buildRecipeJar(recipe, profileDir)
      liveBridgeServer.broadcast('RELOAD_AUTOMODS', { built })
      return { success: true, recipe: built }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle(
    'automod:buildPack',
    async (_e, presetId: AutoPackPresetId, mcVersion: string, gameDirectory: string) => {
      try {
        const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion)
        const result = await autoModFactory.buildAutoPack(presetId, mcVersion, profileDir)
        liveBridgeServer.broadcast('RELOAD_AUTOMODS', { pack: result.recipe })
        return { success: true, installedCount: result.installedCount, recipe: result.recipe }
      } catch (err) {
        return { success: false, installedCount: 0, error: err instanceof Error ? err.message : String(err) }
      }
    }
  )

  ipcMain.handle('automod:delete', async (_e, jarPath: string) => {
    try {
      if (jarPath && fs.existsSync(jarPath)) {
        fs.unlinkSync(jarPath)
      }
      return true
    } catch {
      return false
    }
  })

  ipcMain.handle('automod:exportJar', async (_e, jarPath: string, suggestedName: string) => {
    if (!jarPath || !fs.existsSync(jarPath)) {
      return { exported: false }
    }
    const win = getMainWindow()
    const res = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Esporta Mod Fabric (.jar) da Condividere',
      defaultPath: suggestedName.endsWith('.jar') ? suggestedName : `${suggestedName}.jar`,
      filters: [{ name: 'Minecraft Fabric Mod (.jar)', extensions: ['jar'] }]
    })
    if (res.canceled || !res.filePath) {
      return { exported: false }
    }
    fs.copyFileSync(jarPath, res.filePath)
    return { exported: true, destination: res.filePath }
  })

  ipcMain.handle('bridge:sync', (_e, type: string, payload: unknown) => {
    const connectedClients = liveBridgeServer.broadcast(type, payload)
    return { connectedClients }
  })

  ipcMain.handle(
    'lunar:writeConfig',
    (_e, mods: ModConfig[], mcVersion: string, gameDirectory: string) => {
      try {
        const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion)
        // Saving from the launcher Mods page makes the launcher authoritative:
        // discard in-game overrides so the two never disagree.
        lunarCoreBuilder.writeConfigOnly(profileDir, mcVersion, mods, true)
        liveBridgeServer.broadcast('SYNC_FULL_STATE', { mcVersion, mods })
        return true
      } catch {
        return false
      }
    }
  )

  // Modrinth Browser (Obsidian 6.0.0 Marketplace)
  ipcMain.handle(
    'modrinth:search',
    async (
      _e,
      params: {
        query: string
        projectType: ModrinthProjectType
        mcVersion: string
        limit?: number
        sortIndex?: ModrinthSortIndex
        category?: string
      }
    ) => {
      try {
        return await fpsBoostDownloader.searchModrinth(params)
      } catch {
        return []
      }
    }
  )

  ipcMain.handle('modrinth:details', async (_e, slug: string, mcVersion: string) => {
    try {
      return await fpsBoostDownloader.getProjectDetails(slug, mcVersion)
    } catch {
      return null
    }
  })

  ipcMain.handle(
    'modrinth:install',
    async (
      _e,
      params: {
        slug: string
        title: string
        projectType: ModrinthProjectType
        mcVersion: string
        gameDirectory: string
        profileId?: string
        versionId?: string
        installDependencies?: boolean
      }
    ) => {
      try {
        const profileDir = configManager.getProfileDirectory(
          params.gameDirectory,
          params.mcVersion,
          params.profileId
        )
        const res = await fpsBoostDownloader.installSlugToProfile({
          slug: params.slug,
          title: params.title,
          mcVersion: params.mcVersion,
          profileDir,
          projectType: params.projectType,
          versionId: params.versionId,
          installDependencies: params.installDependencies
        })
        if (!res.installed) {
          return { success: false, error: res.skippedReason ?? 'Versione non trovata' }
        }
        return {
          success: true,
          addon: res.addon,
          installedDependencies: res.installedDependencies
        }
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : String(err) }
      }
    }
  )

  ipcMain.handle(
    'modrinth:checkUpdates',
    async (_e, mcVersion: string, gameDirectory: string, profileId?: string) => {
      try {
        const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion, profileId)
        return await fpsBoostDownloader.checkModrinthUpdates(profileDir, mcVersion)
      } catch {
        return []
      }
    }
  )

  ipcMain.handle(
    'addons:list',
    (_e, mcVersion: string, gameDirectory: string, profileId?: string) => {
      const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion, profileId)
      return fpsBoostDownloader.listProfileAddons(profileDir, mcVersion)
    }
  )

  // Cloud Sync 6.0
  ipcMain.handle(
    'cloudSync:push',
    async (
      _e,
      params: {
        bundle: Omit<CloudSyncBundle, 'schemaVersion' | 'updatedAt' | 'deviceLabel' | 'videoAndKeybinds'>
        account?: Account | null
        gameDirectory: string
        mcVersion: string
        profileId?: string
      }
    ) => cloudSyncService.pushSync(params)
  )

  ipcMain.handle(
    'cloudSync:pull',
    async (
      _e,
      params: {
        account?: Account | null
        gameDirectory: string
        mcVersion: string
        profileId?: string
      }
    ) => cloudSyncService.pullSync(params)
  )

  ipcMain.handle('cloudSync:status', (_e, account?: Account | null) => {
    const local = cloudSyncService.listLocalSnapshots()
    return {
      snapshots: local.snapshots,
      lastSyncAt: local.lastSyncAt,
      hasCloudToken: Boolean(account?.cloudToken)
    }
  })

  ipcMain.handle(
    'cloudSync:exportCode',
    (
      _e,
      params: {
        bundle: Omit<CloudSyncBundle, 'schemaVersion' | 'updatedAt' | 'deviceLabel' | 'videoAndKeybinds'>
        gameDirectory: string
        mcVersion: string
        profileId?: string
      }
    ) => cloudSyncService.exportSyncCode(params)
  )

  ipcMain.handle(
    'cloudSync:importCode',
    (
      _e,
      params: {
        code: string
        gameDirectory: string
        mcVersion: string
        profileId?: string
      }
    ) => cloudSyncService.importSyncCode(params)
  )

  ipcMain.handle(
    'cloudSync:restoreSnapshot',
    (
      _e,
      params: {
        snapshotId: string
        gameDirectory: string
        mcVersion: string
        profileId?: string
      }
    ) => cloudSyncService.restoreLocalSnapshot(params)
  )

  // Galleria Screenshot F2 & Clip
  ipcMain.handle('media:list', (_e, gameDirectory: string) => listMedia(gameDirectory))
  ipcMain.handle('media:copyToClipboard', (_e, filePath: string) =>
    copyScreenshotToClipboard(filePath)
  )
  ipcMain.handle('media:delete', (_e, filePath: string) => deleteMedia(filePath))
  ipcMain.handle('media:reveal', (_e, filePath: string) => revealMedia(filePath))
  ipcMain.handle(
    'media:shareToFriend',
    (_e, params: { friendUsername: string; filePath: string; caption?: string }) =>
      shareScreenshotToFriend(params)
  )

  ipcMain.handle('addons:toggle', (_e, filePath: string, enable: boolean) => {
    try {
      if (!fs.existsSync(filePath)) return { success: false, newPath: filePath }
      const newPath = enable
        ? filePath.replace(/\.disabled$/, '')
        : filePath.endsWith('.disabled')
          ? filePath
          : `${filePath}.disabled`
      if (newPath !== filePath) {
        fs.renameSync(filePath, newPath)
      }
      return { success: true, newPath }
    } catch {
      return { success: false, newPath: filePath }
    }
  })

  ipcMain.handle('addons:delete', (_e, filePath: string) => {
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
      return true
    } catch {
      return false
    }
  })

  // Real TCP/SLP Minecraft Server Pinger
  ipcMain.handle('server:ping', async (_e, address: string, port: number) => {
    return pingMinecraftServer(address, port || 25565)
  })

  // Discord Rich Presence
  ipcMain.handle('discord:update', async (_e, state: string, details: string, version?: string) => {
    return rpcManager.updatePresence(state, details, version)
  })

  // Social, Friends & Self-Host World
  ipcMain.handle('social:getSnapshot', () => friendsService.getSnapshot())
  ipcMain.handle('social:sendFriendRequest', (_e, username: string) =>
    friendsService.sendFriendRequest(username)
  )
  ipcMain.handle('social:acceptFriendRequest', (_e, username: string) =>
    friendsService.acceptFriendRequest(username)
  )
  ipcMain.handle('social:declineFriendRequest', (_e, username: string) =>
    friendsService.declineFriendRequest(username)
  )
  ipcMain.handle('social:removeFriend', (_e, username: string) =>
    friendsService.removeFriend(username)
  )
  ipcMain.handle('social:sendDM', (_e, toUsername: string, text: string) =>
    friendsService.sendDirectMessage(toUsername, text)
  )
  ipcMain.handle('social:sendWorldInvite', (_e, toUsername?: string) =>
    friendsService.sendWorldInvite(toUsername)
  )
  ipcMain.handle(
    'worldHost:start',
    async (
      _e,
      params: {
        lanPort: number
        worldName: string
        visibility: 'friends' | 'public'
        mcVersion: string
      }
    ) => {
      const hostUser = obsidianPresenceService.getLocalPeer()?.username || 'ObsidianPlayer'
      const res = await worldHostService.startHosting({
        lanPort: params.lanPort,
        worldName: params.worldName,
        visibility: params.visibility,
        hostUsername: hostUser,
        mcVersion: params.mcVersion
      })
      if (res.ok && res.host) {
        friendsService.sendWorldInvite()
      }
      return res
    }
  )
  ipcMain.handle('worldHost:stop', () => {
    worldHostService.stopHosting()
    return { ok: true }
  })
  ipcMain.handle(
    'worldHost:prepareJoin',
    async (_e, params: { roomCode: string; directAddress?: string | null }) => {
      return worldHostService.prepareJoinRoom(params)
    }
  )

  // Party Mode & Proximity Voice Chat
  ipcMain.handle('social:getPartySnapshot', () => partyVoiceService.getPartySnapshot())
  ipcMain.handle('social:createParty', () => partyVoiceService.createParty())
  ipcMain.handle('social:inviteParty', (_e, username: string) =>
    partyVoiceService.inviteToParty(username)
  )
  ipcMain.handle('social:acceptPartyInvite', (_e, partyId: string, from: string) =>
    partyVoiceService.acceptPartyInvite(partyId, from)
  )
  ipcMain.handle('social:declinePartyInvite', (_e, partyId: string) =>
    partyVoiceService.declinePartyInvite(partyId)
  )
  ipcMain.handle('social:leaveParty', () => partyVoiceService.leaveParty())
  ipcMain.handle('social:kickPartyMember', (_e, username: string) =>
    partyVoiceService.kickPartyMember(username)
  )
  ipcMain.handle('social:warpParty', () => partyVoiceService.warpParty())
  ipcMain.handle('social:setVoiceSettings', (_e, patch: Partial<VoiceSettings>) => ({
    ok: true,
    voiceSettings: partyVoiceService.setVoiceSettings(patch)
  }))

  // Obsidian Schematics Studio
  ipcMain.handle(
    'schematics:saveActive',
    (_e, schematic: ObsidianSchematic, mcVersion: string, gameDirectory: string, profileId?: string) => {
      try {
        const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion, profileId)
        const targetDir = path.join(profileDir, 'config', 'obsidian')
        fs.mkdirSync(targetDir, { recursive: true })
        const outPath = path.join(targetDir, 'active-schematic.json')
        fs.writeFileSync(outPath, JSON.stringify(schematic), 'utf-8')
        // Also mirror into shared vault so switching versions keeps the active schematic
        const sharedDir = path.join(
          configManager.resolveGameDirectory(gameDirectory),
          'shared',
          'config',
          'obsidian'
        )
        fs.mkdirSync(sharedDir, { recursive: true })
        fs.writeFileSync(path.join(sharedDir, 'active-schematic.json'), JSON.stringify(schematic), 'utf-8')
        return { ok: true, path: outPath }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) }
      }
    }
  )

  ipcMain.handle(
    'schematics:getActive',
    (_e, mcVersion: string, gameDirectory: string, profileId?: string) => {
      try {
        const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion, profileId)
        const p = path.join(profileDir, 'config', 'obsidian', 'active-schematic.json')
        if (!fs.existsSync(p)) return null
        return JSON.parse(fs.readFileSync(p, 'utf-8')) as ObsidianSchematic
      } catch {
        return null
      }
    }
  )

  ipcMain.handle(
    'schematics:clearActive',
    (_e, mcVersion: string, gameDirectory: string, profileId?: string) => {
      try {
        const profileDir = configManager.getProfileDirectory(gameDirectory, mcVersion, profileId)
        const p = path.join(profileDir, 'config', 'obsidian', 'active-schematic.json')
        if (fs.existsSync(p)) fs.unlinkSync(p)
        const shared = path.join(
          configManager.resolveGameDirectory(gameDirectory),
          'shared',
          'config',
          'obsidian',
          'active-schematic.json'
        )
        if (fs.existsSync(shared)) fs.unlinkSync(shared)
        return { ok: true }
      } catch {
        return { ok: false }
      }
    }
  )

  ipcMain.handle('schematics:importFile', async () => {
    try {
      const win = getMainWindow()
      const res = await dialog.showOpenDialog(win ?? undefined!, {
        properties: ['openFile'],
        title: 'Importa Schematica (.schem o .json)',
        filters: [{ name: 'Schematiche Minecraft', extensions: ['schem', 'json'] }]
      })
      if (res.canceled || !res.filePaths[0]) {
        return { ok: false }
      }
      const schematic = importSchematicFile(res.filePaths[0])
      return { ok: true, schematic }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // Obsidian Figurine CCG
  ipcMain.handle('ccg:getState', () => ccgService.getSnapshot())
  ipcMain.handle('ccg:openPack', (_e, packId: string, freeDaily?: boolean) =>
    ccgService.openPack(packId, Boolean(freeDaily))
  )
  ipcMain.handle('ccg:claimMission', (_e, missionId: string) =>
    ccgService.claimMission(missionId)
  )
  ipcMain.handle('ccg:salvage', (_e, cardId: string) =>
    ccgService.salvageDuplicate(cardId)
  )
  ipcMain.handle('ccg:npcTrade', (_e, dealId: string, atTradingSpot: boolean) =>
    ccgService.npcTrade(dealId, Boolean(atTradingSpot))
  )
  ipcMain.handle('ccg:deleteSpot', (_e, spotId: string) =>
    ccgService.deleteTradingSpot(spotId)
  )
  ipcMain.handle('ccg:spinWheel', (_e, setId: string) =>
    ccgService.spinSetWheel(setId as import('../../src/types/client').CcgSetId)
  )
}
