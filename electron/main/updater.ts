import { app, BrowserWindow, Notification } from 'electron'
import { autoUpdater } from 'electron-updater'
import axios from 'axios'
import type { UpdateStatusPayload } from '../../src/types/client'

const CHECK_INTERVAL_MS = 30 * 60 * 1000 // ricontrolla ogni 30 minuti
const GITHUB_OWNER = 'moschinodevz-debug'
const GITHUB_REPO = 'obsidian-client-releases'
const RELEASES_API_URL = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`

let lastStatus: UpdateStatusPayload = {
  state: 'idle',
  currentVersion: '0.0.0',
  message: 'Nessun controllo eseguito'
}
let getWindow: () => BrowserWindow | null = () => null
let intervalHandle: NodeJS.Timeout | null = null
let notifiedKey: string | null = null

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0)
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0)
  const len = Math.max(pa.length, pb.length)
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

function cleanReleaseNotes(raw: unknown): string | undefined {
  if (!raw) return undefined
  let text = ''
  if (typeof raw === 'string') {
    text = raw
  } else if (Array.isArray(raw)) {
    text = raw
      .map((r) => (typeof r === 'object' && r && 'note' in r ? String((r as { note?: unknown }).note ?? '') : String(r)))
      .join('\n')
  }
  const stripped = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  if (!stripped) return undefined
  return stripped.length > 180 ? `${stripped.slice(0, 177)}...` : stripped
}

function showWindowsNotification(title: string, body: string, dedupeKey: string): void {
  if (notifiedKey === dedupeKey) return
  notifiedKey = dedupeKey
  try {
    if (Notification.isSupported()) {
      new Notification({ title, body }).show()
    }
  } catch {
    // ignore OS notification restrictions
  }
}

function formatUpdaterError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? '')
  if (raw.includes('is not signed by the application owner')) {
    return 'Firma aggiornamento non compatibile: scarica questa release una volta dal sito ufficiale.'
  }
  if (
    raw.includes('404') ||
    raw.includes('releases.atom') ||
    raw.includes('Cannot find latest.yml')
  ) {
    return 'Nessuna release pubblicata online al momento.'
  }
  if (
    raw.includes('ERR_INTERNET_DISCONNECTED') ||
    raw.includes('ENOTFOUND') ||
    raw.includes('ETIMEDOUT') ||
    raw.includes('ECONNREFUSED')
  ) {
    return 'Server aggiornamenti non raggiungibile (controlla la connessione).'
  }
  const firstLine = raw.split(/\r?\n/)[0]?.trim() || 'Errore sconosciuto'
  return firstLine.length > 120 ? `${firstLine.slice(0, 117)}...` : firstLine
}

function emit(status: Partial<UpdateStatusPayload> & Pick<UpdateStatusPayload, 'state' | 'message'>): void {
  lastStatus = { ...lastStatus, ...status, currentVersion: app.getVersion() }
  const win = getWindow()
  if (win && !win.isDestroyed()) {
    win.webContents.send('updater:status', lastStatus)
  }
}

export function getUpdateStatus(): UpdateStatusPayload {
  return { ...lastStatus, currentVersion: app.getVersion() }
}

async function checkGithubLatestInDev(): Promise<UpdateStatusPayload> {
  const current = app.getVersion()
  try {
    emit({ state: 'checking', message: 'Controllo nuovi aggiornamenti su GitHub...' })
    const res = await axios.get<{
      tag_name?: string
      html_url?: string
      body?: string
    }>(RELEASES_API_URL, {
      headers: {
        'User-Agent': 'ObsidianClient-Updater',
        Accept: 'application/vnd.github+json'
      },
      timeout: 8000
    })

    const latestVer = (res.data?.tag_name ?? '').replace(/^v/i, '').trim()
    if (latestVer && compareSemver(latestVer, current) > 0) {
      const notes = cleanReleaseNotes(res.data?.body)
      const releaseUrl =
        res.data?.html_url ?? `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest`
      emit({
        state: 'available',
        newVersion: latestVer,
        releaseUrl,
        releaseNotes: notes,
        message: `Nuova versione v${latestVer} disponibile! Scarica la release aggiornata.`
      })
      showWindowsNotification(
        `Obsidian Client v${latestVer} disponibile`,
        notes || `È uscita la nuova versione v${latestVer}. Clicca su Scarica Release nel launcher.`,
        `dev-available-${latestVer}`
      )
    } else {
      emit({
        state: 'dev-mode',
        message: `Sei alla versione più recente (v${current}). Aggiornamento automatico attivo nella versione .exe.`
      })
    }
  } catch {
    emit({
      state: 'dev-mode',
      message: 'Aggiornamenti automatici in background attivi nella versione installata (.exe).'
    })
  }
  return getUpdateStatus()
}

export async function checkForUpdates(): Promise<UpdateStatusPayload> {
  if (!app.isPackaged) {
    return checkGithubLatestInDev()
  }
  try {
    await autoUpdater.checkForUpdates()
  } catch (err) {
    emit({
      state: 'error',
      message: formatUpdaterError(err)
    })
  }
  return getUpdateStatus()
}

export function installUpdateNow(): boolean {
  if (lastStatus.state !== 'downloaded') return false
  // isSilent=true, isForceRunAfter=true -> installa in background e riapre il client
  setImmediate(() => autoUpdater.quitAndInstall(true, true))
  return true
}

export function initAutoUpdater(windowGetter: () => BrowserWindow | null): void {
  getWindow = windowGetter
  lastStatus = { state: 'idle', currentVersion: app.getVersion(), message: 'In attesa' }

  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  autoUpdater.allowPrerelease = false

  autoUpdater.setFeedURL({
    provider: 'github',
    owner: GITHUB_OWNER,
    repo: GITHUB_REPO,
    releaseType: 'release'
  })

  autoUpdater.on('checking-for-update', () => {
    emit({ state: 'checking', message: 'Controllo nuovi aggiornamenti...' })
  })

  autoUpdater.on('update-available', (info) => {
    const notes = cleanReleaseNotes(info.releaseNotes)
    emit({
      state: 'available',
      newVersion: info.version,
      releaseNotes: notes,
      releaseUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/tag/v${info.version}`,
      message: `Nuova versione v${info.version} disponibile, download in corso...`
    })
    showWindowsNotification(
      `Obsidian Client v${info.version} disponibile`,
      notes || `Download automatico dell'aggiornamento v${info.version} avviato in background.`,
      `available-${info.version}`
    )
  })

  autoUpdater.on('update-not-available', () => {
    emit({ state: 'up-to-date', message: `Obsidian Client è aggiornato (v${app.getVersion()}).` })
  })

  autoUpdater.on('download-progress', (p) => {
    emit({
      state: 'downloading',
      percent: Math.round(p.percent),
      speedMBps: Number((p.bytesPerSecond / 1024 / 1024).toFixed(2)),
      message: `Download aggiornamento ${Math.round(p.percent)}%`
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    const notes = cleanReleaseNotes(info.releaseNotes)
    emit({
      state: 'downloaded',
      newVersion: info.version,
      percent: 100,
      releaseNotes: notes,
      message: `Aggiornamento v${info.version} pronto! Riavvia per installarlo.`
    })
    showWindowsNotification(
      `Aggiornamento v${info.version} pronto`,
      'Clicca "Riavvia e Aggiorna" in Obsidian Client per completare l’installazione.',
      `downloaded-${info.version}`
    )
  })

  autoUpdater.on('error', (err) => {
    const raw = err instanceof Error ? err.message : String(err ?? '')
    const isSigErr = raw.includes('is not signed by the application owner')
    emit({
      state: 'error',
      message: formatUpdaterError(err),
      ...(isSigErr
        ? { releaseUrl: `https://github.com/${GITHUB_OWNER}/${GITHUB_REPO}/releases/latest` }
        : {})
    })
  })

  setTimeout(() => {
    checkForUpdates().catch(() => {})
  }, 3500)

  if (intervalHandle) clearInterval(intervalHandle)
  intervalHandle = setInterval(() => {
    checkForUpdates().catch(() => {})
  }, CHECK_INTERVAL_MS)
}
