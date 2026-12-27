import { app, BrowserWindow, Tray, Menu, nativeImage } from 'electron'
import path from 'path'
import fs from 'fs'
import { configManager } from './store/configManager'
import { skinCapeServer, createProceduralPng } from './auth/skinCapeServer'
import { liveBridgeServer } from './automod/liveBridgeServer'
import { rpcManager } from './discord/rpcManager'
import { obsidianPresenceService } from './social/obsidianPresenceService'
import { friendsService } from './social/friendsService'
import { ccgService } from './social/ccgService'
import { partyVoiceService } from './social/partyVoiceService'
import { systemMediaService } from './media/systemMediaService'
import { registerIpcHandlers } from './ipcHandlers'
import { initAutoUpdater } from './updater'
import type { Account } from '../../src/types/client'

// Ensure Windows 10/11 Taskbar, Start Menu & Desktop shortcuts always bind to Obsidian Client's icon
if (process.platform === 'win32') {
  app.setAppUserModelId('com.obsidian.lunarclient')
}

// Hardware acceleration & smooth high-refresh-rate compositor flags
app.commandLine.appendSwitch('enable-gpu-rasterization')
app.commandLine.appendSwitch('enable-zero-copy')
app.commandLine.appendSwitch('ignore-gpu-blocklist')

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null

function createObsidianIcon() {
  const candidates = app.isPackaged
    ? [
        ...(process.platform === 'win32'
          ? [
              path.join(process.resourcesPath, 'resources', 'icons', 'icon.ico'),
              path.join(process.resourcesPath, 'icon.ico')
            ]
          : []),
        path.join(process.resourcesPath, 'resources', 'icons', 'icon.png'),
        path.join(process.resourcesPath, 'icon.png')
      ]
    : [
        ...(process.platform === 'win32'
          ? [
              path.join(__dirname, '../../build/icon.ico'),
              path.join(__dirname, '../../resources/icons/icon.ico')
            ]
          : []),
        path.join(__dirname, '../../resources/icons/icon.png'),
        path.join(__dirname, '../../build/icon.png')
      ]

  for (const iconPath of candidates) {
    try {
      if (fs.existsSync(iconPath)) {
        const img = nativeImage.createFromPath(iconPath)
        if (!img.isEmpty()) return img
      }
    } catch {
      // try next
    }
  }

  const png = createProceduralPng(32, 32, (x, y) => {
    const dx = x - 15.5
    const dy = y - 15.5
    const dist = Math.hypot(dx, dy)
    if (dist > 15) return [0, 0, 0, 0]
    if (dist >= 11.5 && dist <= 14.5) return [147, 51, 234, 255]
    if (Math.abs(dx) + Math.abs(dy) < 6.5) return [192, 132, 252, 255]
    return [14, 10, 26, 255]
  })
  return nativeImage.createFromBuffer(png)
}

function createWindow(): void {
  const appIcon = createObsidianIcon()

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 1080,
    minHeight: 680,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#040307',
    show: false,
    icon: appIcon,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: true
    }
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show()
    mainWindow?.focus()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL).catch(() => {})
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html')).catch(() => {})
  }

  // System tray for quick restore / exit
  if (!tray) {
    try {
      tray = new Tray(appIcon)
      tray.setToolTip('Obsidian Client — Next-Gen Minecraft Launcher')
      const contextMenu = Menu.buildFromTemplate([
        {
          label: 'Apri Obsidian Client',
          click: () => {
            if (mainWindow) {
              if (mainWindow.isMinimized()) mainWindow.restore()
              mainWindow.show()
              mainWindow.focus()
            } else {
              createWindow()
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Esci dal Client',
          click: () => app.quit()
        }
      ])
      tray.setContextMenu(contextMenu)
      tray.on('double-click', () => {
        mainWindow?.show()
        mainWindow?.focus()
      })
    } catch {
      tray = null
    }
  }
}

const gotSingleLock = app.requestSingleInstanceLock()
if (!gotSingleLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.show()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    configManager.init()
    await skinCapeServer.start(25586)
    liveBridgeServer.start(25585)
    obsidianPresenceService.start()
    friendsService.start()
    ccgService.start()
    partyVoiceService.start()
    systemMediaService.start()
    const savedProfile = configManager.get<{ version?: string; gameDirectory?: string; discordRpcEnabled?: boolean }>('profile', {})
    const savedAccounts = configManager.get<Account[]>('accounts', [])
    const savedActiveId = configManager.get<string>('activeAccountId', '')
    const activeAccount = savedAccounts.find((a) => a.id === savedActiveId) ?? savedAccounts[0]
    if (activeAccount) {
      const mcVer = savedProfile.version || '26.4'
      const profileDir = configManager.getProfileDirectory(savedProfile.gameDirectory || '', mcVer)
      try {
        skinCapeServer.syncAccountTextures(activeAccount, profileDir)
      } catch {
        // non-fatal
      }
      obsidianPresenceService.announceLocalAccount(activeAccount, mcVer)
    }
    rpcManager.setEnabled(savedProfile.discordRpcEnabled !== false)
    registerIpcHandlers(() => mainWindow)
    createWindow()
    initAutoUpdater(() => mainWindow)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
      }
    })
  })
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  partyVoiceService.stop()
  friendsService.stop()
  ccgService.stop()
  systemMediaService.stop()
  obsidianPresenceService.stop()
  liveBridgeServer.stop()
  skinCapeServer.stop()
  rpcManager.disconnect()
})
