import { BrowserWindow } from 'electron'
import axios from 'axios'
import type {
  Account,
  CrackedAccountProtectionOptions,
  CrackedAccountSecurityStatus
} from '../../../src/types/client'
import {
  changeCloudPassword,
  checkCloudAccount,
  createCrackedAccount,
  fetchSkinByUsername,
  generateOfflineUUID,
  getVaultPassword,
  hashAccountPassword,
  loginCloudAccount,
  protectExistingCrackedAccount,
  registerCloudAccount,
  removeVaultPassword,
  saveVaultPassword,
  validateAccountPassword,
  validateCrackedUsername,
  verifyAccountPassword
} from './crackedAccountEngine'
import { obsidianPresenceService } from '../social/obsidianPresenceService'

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
  private sessionUnlocked = new Set<string>()

  public async createCracked(
    username: string,
    skinSource?: string,
    options?: CrackedAccountProtectionOptions
  ): Promise<Account> {
    const check = await checkCloudAccount(username)
    if (check.ok && check.exists) {
      if (!options?.password) {
        throw new Error(
          `Il nickname "${username}" e gia registrato con Obsidian ID. Accedi dalla scheda "Accedi" con la tua password.`
        )
      }
      const loginRes = await this.loginObsidianAccount({
        username,
        password: options.password,
        skinSource,
        autoServerLogin: options.autoServerLogin,
        requirePasswordOnLaunch: options.requirePasswordOnLaunch
      })
      if (!loginRes.ok || !loginRes.account) {
        throw new Error(
          loginRes.error ||
            `Il nickname "${username}" e registrato su Obsidian ID. Inserisci la password corretta.`
        )
      }
      return loginRes.account
    }

    if (options?.password) {
      const regRes = await this.registerObsidianAccount({
        username,
        password: options.password,
        skinSource,
        autoServerLogin: options.autoServerLogin,
        requirePasswordOnLaunch: options.requirePasswordOnLaunch
      })
      if (regRes.ok && regRes.account) {
        return regRes.account
      }
      if (regRes.error && !regRes.error.includes('non disponibile')) {
        throw new Error(regRes.error)
      }
    }

    const acc = await createCrackedAccount(username, skinSource, options)
    this.sessionUnlocked.add(acc.username.toLowerCase())
    return acc
  }

  public async checkUsernameRegistered(username: string) {
    return checkCloudAccount(username)
  }

  public async registerObsidianAccount(params: {
    username: string
    password: string
    email?: string
    skinSource?: string
    autoServerLogin?: boolean
    requirePasswordOnLaunch?: boolean
  }): Promise<{ ok: boolean; account?: Account; error?: string }> {
    const nameCheck = validateCrackedUsername(params.username)
    if (!nameCheck.valid) return { ok: false, error: nameCheck.reason || 'Username non valido.' }
    const pwCheck = validateAccountPassword(params.password)
    if (!pwCheck.valid) return { ok: false, error: pwCheck.reason || 'Password non valida.' }

    const trimmed = params.username.trim()
    const res = await registerCloudAccount(trimmed, params.password, params.email)
    if (!res.ok || !res.user) {
      return { ok: false, error: res.error || 'Registrazione Obsidian ID non riuscita.' }
    }

    const autoServerLogin = params.autoServerLogin !== false
    if (autoServerLogin) saveVaultPassword(res.user.username, params.password)
    else removeVaultPassword(res.user.username)

    const { salt, hash } = hashAccountPassword(params.password)
    const uuid = generateOfflineUUID(res.user.username)
    let skinDataUrl: string | null = null
    let skinModel: 'classic' | 'slim' = 'classic'
    let resolvedSkinName = params.skinSource?.trim() || res.user.username
    try {
      const fetched = await fetchSkinByUsername(resolvedSkinName)
      if (fetched) {
        skinDataUrl = fetched.dataUrl
        skinModel = fetched.model
        resolvedSkinName = fetched.resolvedName
      }
    } catch {
      // offline skin fetch optional
    }

    const account: Account = {
      id: `cracked-${uuid.slice(0, 8)}-${Date.now()}`,
      username: res.user.username,
      uuid,
      type: 'cracked',
      accessToken: '0',
      skinUrl: null,
      skinDataUrl,
      skinModel,
      skinSourceName: resolvedSkinName,
      cosmetics: {
        capeId: 'cape-obsidian-eclipse',
        wingsId: null,
        haloId: null,
        bandanaId: null,
        suitId: null,
        companionId: null,
        auraColor: '#7C3AED'
      },
      protected: true,
      passwordSalt: salt,
      passwordHash: hash,
      ownerDeviceId: obsidianPresenceService.getLocalDeviceId(),
      requirePasswordOnLaunch: Boolean(params.requirePasswordOnLaunch),
      autoServerLogin,
      cloudToken: res.token,
      email: res.user.email ?? undefined,
      createdAt: res.user.createdAt || Date.now(),
      lastUsedAt: Date.now()
    }
    this.sessionUnlocked.add(account.username.toLowerCase())
    return { ok: true, account }
  }

  public async loginObsidianAccount(params: {
    username: string
    password: string
    skinSource?: string
    autoServerLogin?: boolean
    requirePasswordOnLaunch?: boolean
  }): Promise<{ ok: boolean; account?: Account; error?: string }> {
    const trimmed = params.username.trim()
    if (!trimmed || !params.password) {
      return { ok: false, error: 'Inserisci username e password.' }
    }
    const res = await loginCloudAccount(trimmed, params.password)
    if (!res.ok || !res.user) {
      return { ok: false, error: res.error || 'Username o password non validi.' }
    }

    const autoServerLogin = params.autoServerLogin !== false
    if (autoServerLogin) saveVaultPassword(res.user.username, params.password)
    else removeVaultPassword(res.user.username)

    const { salt, hash } = hashAccountPassword(params.password)
    const uuid = generateOfflineUUID(res.user.username)
    let skinDataUrl: string | null = null
    let skinModel: 'classic' | 'slim' = 'classic'
    let resolvedSkinName = params.skinSource?.trim() || res.user.username
    try {
      const fetched = await fetchSkinByUsername(resolvedSkinName)
      if (fetched) {
        skinDataUrl = fetched.dataUrl
        skinModel = fetched.model
        resolvedSkinName = fetched.resolvedName
      }
    } catch {
      // optional
    }

    const account: Account = {
      id: `cracked-${uuid.slice(0, 8)}-${Date.now()}`,
      username: res.user.username,
      uuid,
      type: 'cracked',
      accessToken: '0',
      skinUrl: null,
      skinDataUrl,
      skinModel,
      skinSourceName: resolvedSkinName,
      cosmetics: {
        capeId: 'cape-obsidian-eclipse',
        wingsId: null,
        haloId: null,
        bandanaId: null,
        suitId: null,
        companionId: null,
        auraColor: '#7C3AED'
      },
      protected: true,
      passwordSalt: salt,
      passwordHash: hash,
      ownerDeviceId: obsidianPresenceService.getLocalDeviceId(),
      requirePasswordOnLaunch: Boolean(params.requirePasswordOnLaunch),
      autoServerLogin,
      cloudToken: res.token,
      email: res.user.email ?? undefined,
      createdAt: res.user.createdAt || Date.now(),
      lastUsedAt: Date.now()
    }
    this.sessionUnlocked.add(account.username.toLowerCase())
    return { ok: true, account }
  }

  public async changeObsidianPassword(params: {
    username: string
    currentPassword: string
    newPassword: string
    token?: string
  }): Promise<{ ok: boolean; token?: string; message?: string; error?: string }> {
    const pwCheck = validateAccountPassword(params.newPassword)
    if (!pwCheck.valid) return { ok: false, error: pwCheck.reason || 'Nuova password non valida.' }
    const res = await changeCloudPassword(
      params.username,
      params.currentPassword,
      params.newPassword,
      params.token
    )
    if (!res.ok) return { ok: false, error: res.error || 'Cambio password non riuscito.' }
    saveVaultPassword(params.username, params.newPassword)
    this.sessionUnlocked.add(params.username.trim().toLowerCase())
    return {
      ok: true,
      token: res.token,
      message: res.message || 'Password aggiornata con successo.'
    }
  }

  public protectCracked(account: Account, options: CrackedAccountProtectionOptions): Account {
    const updated = protectExistingCrackedAccount(account, options)
    this.sessionUnlocked.add(updated.username.toLowerCase())
    return updated
  }

  public checkCrackedStatus(account: Account): CrackedAccountSecurityStatus {
    if (!account || account.type !== 'cracked') {
      return {
        locked: false,
        claimedByOther: false,
        hasGlobalClaim: false,
        unlockedInSession: true
      }
    }
    const key = account.username.trim().toLowerCase()
    const globalClaim = obsidianPresenceService.getClaim(account.username)
    const localDeviceId = obsidianPresenceService.getLocalDeviceId()
    const unlockedInSession = this.sessionUnlocked.has(key)
    const claimedByOther = Boolean(globalClaim && globalClaim.ownerDeviceId !== localDeviceId)
    const foreignLocalOwner = Boolean(
      account.protected && account.ownerDeviceId && account.ownerDeviceId !== localDeviceId
    )
    const requireEveryLaunch = Boolean(account.protected && account.requirePasswordOnLaunch)

    const locked =
      !unlockedInSession && (claimedByOther || foreignLocalOwner || requireEveryLaunch)

    return {
      locked,
      claimedByOther,
      hasGlobalClaim: Boolean(globalClaim),
      unlockedInSession
    }
  }

  public unlockCracked(
    account: Account,
    password: string
  ): { ok: boolean; error?: string } {
    if (!account || account.type !== 'cracked') {
      return { ok: true }
    }
    if (!password) {
      return { ok: false, error: 'Inserisci la password dell’account.' }
    }

    const globalClaim = obsidianPresenceService.getClaim(account.username)
    let matched = false
    if (globalClaim) {
      matched = verifyAccountPassword(password, globalClaim.salt, globalClaim.hash)
    } else if (account.passwordSalt && account.passwordHash) {
      matched = verifyAccountPassword(password, account.passwordSalt, account.passwordHash)
    } else {
      return { ok: false, error: 'Account non ancora protetto da password.' }
    }

    if (!matched) {
      return {
        ok: false,
        error: 'Password errata! Accesso bloccato da Obsidian ID.'
      }
    }

    const key = account.username.trim().toLowerCase()
    this.sessionUnlocked.add(key)
    if (account.autoServerLogin !== false) {
      saveVaultPassword(account.username, password)
    }
    return { ok: true }
  }

  public lockCracked(username: string): boolean {
    const key = username.trim().toLowerCase()
    if (!key) return false
    this.sessionUnlocked.delete(key)
    return true
  }

  public canLaunchAccount(account: Account): {
    allowed: boolean
    reason?: string
    code?: 'ACCOUNT_LOCKED'
  } {
    if (!account || account.type !== 'cracked') {
      return { allowed: true }
    }
    const status = this.checkCrackedStatus(account)
    if (status.locked) {
      return {
        allowed: false,
        code: 'ACCOUNT_LOCKED',
        reason: status.claimedByOther
          ? `Il nickname "${account.username}" è protetto con Obsidian ID da un altro utente. Sbloccalo con la password nel Gestore Account oppure usa un altro nickname.`
          : `L'account "${account.username}" è bloccato con password Obsidian ID. Sbloccalo nel Gestore Account prima di avviare Minecraft.`
      }
    }

    // Re-publish local owner's claim if broker restarted so nickname stays protected globally
    if (
      account.protected &&
      account.passwordSalt &&
      account.passwordHash &&
      !obsidianPresenceService.getClaim(account.username)
    ) {
      obsidianPresenceService.publishClaim({
        username: account.username,
        salt: account.passwordSalt,
        hash: account.passwordHash,
        ownerDeviceId: account.ownerDeviceId || obsidianPresenceService.getLocalDeviceId(),
        createdAt: account.createdAt || Date.now(),
        updatedAt: Date.now()
      })
    }

    return { allowed: true }
  }

  public getAuthGuardPasswordForActive(account: Account | null): string | null {
    if (!account || account.type !== 'cracked' || !account.autoServerLogin) return null
    const status = this.checkCrackedStatus(account)
    if (status.locked) return null
    return getVaultPassword(account.username)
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
      const msTokenRes = await axios.post<{ access_token: string; refresh_token?: string; expires_in?: number }>(
        'https://login.live.com/oauth20_token.srf',
        tokenParams.toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 12000 }
      )
      const msAccessToken = msTokenRes.data.access_token
      const msRefreshToken = msTokenRes.data.refresh_token
      const expiresIn = msTokenRes.data.expires_in ?? 86400

      const exchanged = await this.exchangeMsTokenForMinecraft(msAccessToken)

      const account: Account = {
        id: `msa-${exchanged.rawId}`,
        username: exchanged.name,
        uuid: exchanged.formattedUuid,
        type: 'microsoft',
        accessToken: exchanged.mcAccessToken,
        msRefreshToken,
        tokenExpiresAt: Date.now() + expiresIn * 1000,
        xuid: exchanged.userHash,
        skinUrl: exchanged.activeSkinUrl,
        skinDataUrl: exchanged.skinDataUrl,
        skinModel: exchanged.skinModel,
        skinSourceName: exchanged.name,
        cosmetics: {
          capeId: 'cape-obsidian-eclipse',
          wingsId: null,
          haloId: null,
          bandanaId: null,
          suitId: null,
          companionId: null,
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

  private async exchangeMsTokenForMinecraft(msAccessToken: string): Promise<{
    rawId: string
    formattedUuid: string
    name: string
    mcAccessToken: string
    userHash: string
    activeSkinUrl: string | null
    skinDataUrl: string | null
    skinModel: 'classic' | 'slim'
  }> {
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

    return {
      rawId,
      formattedUuid,
      name: profileRes.data.name,
      mcAccessToken,
      userHash,
      activeSkinUrl: activeSkin?.url ?? null,
      skinDataUrl,
      skinModel: activeSkin?.variant === 'SLIM' ? 'slim' : 'classic'
    }
  }

  public async ensureFreshMicrosoftSession(
    account: Account
  ): Promise<{ ok: boolean; account: Account; refreshed: boolean; error?: string }> {
    if (account.type !== 'microsoft') {
      return { ok: true, account, refreshed: false }
    }

    // 1. Validate current access token directly against Minecraft Services (5s timeout)
    if (account.accessToken && account.accessToken !== '0') {
      try {
        const res = await axios.get('https://api.minecraftservices.com/minecraft/profile', {
          headers: { Authorization: `Bearer ${account.accessToken}` },
          timeout: 5000,
          validateStatus: () => true
        })
        if (res.status === 200) {
          return { ok: true, account, refreshed: false }
        }
        // If transient network/5xx error (not 401/403), allow launch without falsely blocking offline players
        if (res.status !== 401 && res.status !== 403) {
          return { ok: true, account, refreshed: false }
        }
      } catch {
        // Network issue — avoid blocking launch if user just has a hiccup
        return { ok: true, account, refreshed: false }
      }
    }

    // 2. Token expired/invalid: try refreshing via OAuth2 refresh_token
    if (account.msRefreshToken) {
      try {
        const params = new URLSearchParams({
          client_id: MS_CLIENT_ID,
          refresh_token: account.msRefreshToken,
          grant_type: 'refresh_token',
          redirect_uri: MS_REDIRECT_URI,
          scope: 'XboxLive.signin offline_access'
        })
        const msTokenRes = await axios.post<{ access_token: string; refresh_token?: string; expires_in?: number }>(
          'https://login.live.com/oauth20_token.srf',
          params.toString(),
          { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 12000 }
        )
        const exchanged = await this.exchangeMsTokenForMinecraft(msTokenRes.data.access_token)
        const updated: Account = {
          ...account,
          username: exchanged.name,
          uuid: exchanged.formattedUuid,
          accessToken: exchanged.mcAccessToken,
          msRefreshToken: msTokenRes.data.refresh_token ?? account.msRefreshToken,
          tokenExpiresAt: Date.now() + (msTokenRes.data.expires_in ?? 86400) * 1000,
          xuid: exchanged.userHash,
          skinUrl: exchanged.activeSkinUrl ?? account.skinUrl,
          skinDataUrl: exchanged.skinDataUrl ?? account.skinDataUrl,
          skinModel: exchanged.skinModel,
          lastUsedAt: Date.now()
        }
        return { ok: true, account: updated, refreshed: true }
      } catch {
        return {
          ok: false,
          account,
          refreshed: false,
          error: 'Sessione Microsoft scaduta: accedi di nuovo da Gestione Account per entrare nei server online.'
        }
      }
    }

    return {
      ok: false,
      account,
      refreshed: false,
      error: 'Sessione Microsoft scaduta: accedi di nuovo da Gestione Account per entrare nei server online.'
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
