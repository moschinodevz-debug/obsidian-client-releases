import { BrowserWindow } from 'electron'
import axios from 'axios'
import type { Account } from '../../../src/types/client'
import { createCrackedAccount, fetchSkinByUsername } from './crackedAccountEngine'

// Official Minecraft Launcher public OAuth2 client ID for Microsoft Live Auth
const MS_CLIENT_ID = '00000000402b5328'
const MS_REDIRECT_URI = 'https://login.live.com/oauth20_desktop.srf'
const MS_AUTH_URL =
  `https://login.live.com/oauth20_authorize.srf` +
  `?client_id=${MS_CLIENT_ID}` +
  `&response_type=code` +
  `&redirect_uri=${encodeURIComponent(MS_REDIRECT_URI)}` +
  `&scope=${encodeURIComponent('XboxLive.signin offline_access')}` +
  `&prompt=select_account`

class AuthService {
  public async createCracked(username: string, skinSource?: string): Promise<Account> {
    return createCrackedAccount(username, skinSource)
  }

  public async stealSkin(username: string) {
    return fetchSkinByUsername(username)
  }

  /**
   * Full Microsoft OAuth2 -> Xbox Live -> XSTS -> Minecraft Services authentication pipeline.
   */
  public async loginMicrosoft(parentWindow: BrowserWindow | null): Promise<{
    success: boolean
    account?: Account
    error?: string
  }> {
    try {
      const authCode = await this.openMicrosoftAuthWindow(parentWindow)
      if (!authCode) {
        return { success: false, error: 'Login Microsoft annullato dall’utente.' }
      }

      // 1. Exchange authorization code for Microsoft OAuth2 access token
      const tokenParams = new URLSearchParams({
        client_id: MS_CLIENT_ID,
        code: authCode,
        grant_type: 'authorization_code',
        redirect_uri: MS_REDIRECT_URI,
        scope: 'XboxLive.signin offline_access'
      })
      const msTokenRes = await axios.post<{ access_token: string }>(
        'https://login.live.com/oauth20_token.srf',
        tokenParams.toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 12000 }
      )
      const msAccessToken = msTokenRes.data.access_token

      // 2. Authenticate with Xbox Live (XBL)
      const xblRes = await axios.post<{
        Token: string
        DisplayClaims: { xui: { uhs: string }[] }
      }>(
        'https://user.auth.xboxlive.com/user/authenticate',
        {
          Properties: {
            AuthMethod: 'RPS',
            SiteName: 'user.auth.xboxlive.com',
            RpsTicket: `d=${msAccessToken}`
          },
          RelyingParty: 'http://auth.xboxlive.com',
          TokenType: 'JWT'
        },
        { headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, timeout: 12000 }
      )
      const xblToken = xblRes.data.Token
      const userHash = xblRes.data.DisplayClaims.xui[0].uhs

      // 3. Acquire XSTS token for Minecraft Services
      const xstsRes = await axios.post<{ Token: string }>(
        'https://xsts.auth.xboxlive.com/xsts/authorize',
        {
          Properties: {
            SandboxId: 'RETAIL',
            UserTokens: [xblToken]
          },
          RelyingParty: 'rp://api.minecraftservices.com/',
          TokenType: 'JWT'
        },
        { headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, timeout: 12000 }
      )
      const xstsToken = xstsRes.data.Token

      // 4. Authenticate with Minecraft Services
      const mcAuthRes = await axios.post<{ access_token: string }>(
        'https://api.minecraftservices.com/authentication/login_with_xbox',
        { identityToken: `XBL3.0 x=${userHash};${xstsToken}` },
        { headers: { 'Content-Type': 'application/json' }, timeout: 12000 }
      )
      const mcAccessToken = mcAuthRes.data.access_token

      // 5. Fetch Minecraft Java profile (UUID, username, official skin)
      const profileRes = await axios.get<{
        id: string
        name: string
        skins?: { url: string; variant: 'CLASSIC' | 'SLIM'; state: string }[]
      }>('https://api.minecraftservices.com/minecraft/profile', {
        headers: { Authorization: `Bearer ${mcAccessToken}` },
        timeout: 12000
      })

      const rawId = profileRes.data.id
      const formattedUuid = `${rawId.slice(0, 8)}-${rawId.slice(8, 12)}-${rawId.slice(12, 16)}-${rawId.slice(16, 20)}-${rawId.slice(20, 32)}`
      const activeSkin = profileRes.data.skins?.find((s) => s.state === 'ACTIVE') ?? profileRes.data.skins?.[0]

      let skinDataUrl: string | null = null
      if (activeSkin?.url) {
        try {
          const imgRes = await axios.get<ArrayBuffer>(activeSkin.url, {
            responseType: 'arraybuffer',
            timeout: 8000
          })
          skinDataUrl = `data:image/png;base64,${Buffer.from(imgRes.data).toString('base64')}`
        } catch {
          skinDataUrl = null
        }
      }

      const account: Account = {
        id: `msa-${rawId}`,
        username: profileRes.data.name,
        uuid: formattedUuid,
        type: 'microsoft',
        accessToken: mcAccessToken,
        xuid: userHash,
        skinUrl: activeSkin?.url ?? null,
        skinDataUrl,
        skinModel: activeSkin?.variant === 'SLIM' ? 'slim' : 'classic',
        skinSourceName: profileRes.data.name,
        cosmetics: {
          capeId: 'cape-obsidian-eclipse',
          wingsId: null,
          haloId: null,
          bandanaId: null,
          auraColor: '#06B6D4'
        },
        createdAt: Date.now(),
        lastUsedAt: Date.now()
      }

      return { success: true, account }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Errore sconosciuto durante il login Microsoft'
      return {
        success: false,
        error: `Autenticazione Microsoft fallita: ${msg}. Verifica che l’account possieda Minecraft Java Edition.`
      }
    }
  }

  private openMicrosoftAuthWindow(parentWindow: BrowserWindow | null): Promise<string | null> {
    return new Promise((resolve) => {
      let resolved = false
      const authWin = new BrowserWindow({
        width: 520,
        height: 680,
        parent: parentWindow ?? undefined,
        modal: Boolean(parentWindow),
        title: 'Accedi con Microsoft — Obsidian Client',
        backgroundColor: '#090A0F',
        autoHideMenuBar: true,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true
        }
      })

      const handleUrl = (url: string): void => {
        if (!url.startsWith(MS_REDIRECT_URI)) return
        try {
          const parsed = new URL(url)
          const code = parsed.searchParams.get('code')
          resolved = true
          authWin.close()
          resolve(code)
        } catch {
          resolved = true
          authWin.close()
          resolve(null)
        }
      }

      authWin.webContents.on('will-redirect', (_e, url) => handleUrl(url))
      authWin.webContents.on('did-navigate', (_e, url) => handleUrl(url))
      authWin.on('closed', () => {
        if (!resolved) resolve(null)
      })

      authWin.loadURL(MS_AUTH_URL).catch(() => {
        if (!resolved) {
          resolved = true
          resolve(null)
        }
      })
    })
  }
}

export const authService = new AuthService()
