import fs from 'fs'
import path from 'path'

const SHARED_FOLDERS = ['saves', 'shaderpacks', 'resourcepacks', 'screenshots'] as const

const PORTABLE_OPTION_EXACT = new Set([
  'fov',
  'mouseSensitivity',
  'gamma',
  'renderDistance',
  'simulationDistance',
  'entityDistanceScaling',
  'graphicsMode',
  'graphicsPreset',
  'ao',
  'entityShadows',
  'clouds',
  'renderClouds',
  'particles',
  'biomeBlendRadius',
  'mipmapLevels',
  'maxAnisotropyBit',
  'vignette',
  'lang',
  'guiScale',
  'chatScale',
  'chatOpacity',
  'chatLineSpacing',
  'chatDelay',
  'chatWidth',
  'chatHeightFocused',
  'chatHeightUnfocused',
  'chatVisibility',
  'chatColors',
  'chatLinks',
  'chatLinksPrompt',
  'autoJump',
  'toggleCrouch',
  'toggleSprint',
  'invertYMouse',
  'bobView',
  'attackIndicator',
  'narrator',
  'showSubtitles',
  'reducedDebugInfo',
  'forceUnicodeFont',
  'darknessEffectScale',
  'damageTiltStrength',
  'fovEffectScale',
  'screenEffectScale',
  'weatherRadius',
  'cloudRange',
  'cutoutLeaves',
  'improvedFog',
  'menuBackgroundBlurriness',
  'resourcePacks',
  'incompatibleResourcePacks',
  'glintSpeed',
  'glintStrength',
  'mainHand',
  'fullscreen',
  'maxFps',
  'enableVsync',
  'rawMouseInput',
  'discrete_mouse_scroll',
  'mouseWheelSensitivity',
  'autoSuggestions',
  'backgroundForChatOnly',
  'textBackgroundOpacity',
  'hideLightningFlashes',
  'darkMojangStudiosBackground',
  'hideMatchedNames',
  'operatorItemsTab',
  'realmsNotifications',
  'allowServerListing'
])

function isPortableOptionKey(key: string): boolean {
  if (!key) return false
  if (key === 'version' || key === 'preferredGraphicsBackend' || key === 'lastServer') return false
  if (PORTABLE_OPTION_EXACT.has(key)) return true
  if (
    key.startsWith('key_') ||
    key.startsWith('soundCategory_') ||
    key.startsWith('modelPart_')
  ) {
    return true
  }
  return false
}

function copyMissingRecursive(srcDir: string, dstDir: string): void {
  if (!fs.existsSync(srcDir)) return
  fs.mkdirSync(dstDir, { recursive: true })
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(srcDir, { withFileTypes: true })
  } catch {
    return
  }
  for (const ent of entries) {
    if (ent.name === 'Obsidian-Epic-AutoTextures.zip') continue
    const sPath = path.join(srcDir, ent.name)
    const dPath = path.join(dstDir, ent.name)
    try {
      if (ent.isDirectory()) {
        copyMissingRecursive(sPath, dPath)
      } else if (ent.isFile() && !fs.existsSync(dPath)) {
        fs.copyFileSync(sPath, dPath)
      }
    } catch {
      // Non-fatal: continue copying remaining entries
    }
  }
}

function listExistingProfileDirs(gameDir: string): string[] {
  const profilesRoot = path.join(gameDir, 'profiles')
  if (!fs.existsSync(profilesRoot)) return []
  try {
    return fs
      .readdirSync(profilesRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => path.join(profilesRoot, d.name))
  } catch {
    return []
  }
}

function findNewestExistingFile(gameDir: string, relPath: string, minBytes = 1): string | null {
  let bestPath: string | null = null
  let bestMtime = 0
  for (const pDir of listExistingProfileDirs(gameDir)) {
    const candidate = path.join(pDir, relPath)
    try {
      if (!fs.existsSync(candidate)) continue
      const st = fs.statSync(candidate)
      if (!st.isFile() || st.size < minBytes) continue
      if (st.mtimeMs >= bestMtime) {
        bestMtime = st.mtimeMs
        bestPath = candidate
      }
    } catch {
      // ignore
    }
  }
  return bestPath
}

function mergeSavesIntoShared(srcSavesDir: string, sharedSavesDir: string, profileLabel: string): void {
  if (!fs.existsSync(srcSavesDir)) return
  fs.mkdirSync(sharedSavesDir, { recursive: true })
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(srcSavesDir, { withFileTypes: true })
  } catch {
    return
  }
  for (const ent of entries) {
    if (!ent.isDirectory()) continue
    const sWorld = path.join(srcSavesDir, ent.name)
    let dWorld = path.join(sharedSavesDir, ent.name)
    if (fs.existsSync(dWorld)) {
      const sLevel = path.join(sWorld, 'level.dat')
      const dLevel = path.join(dWorld, 'level.dat')
      if (fs.existsSync(sLevel) && fs.existsSync(dLevel)) {
        // Avoid mixing chunks of two different worlds with the same folder name (e.g. "New World")
        let candidate = path.join(sharedSavesDir, `${ent.name} (${profileLabel})`)
        let idx = 2
        while (fs.existsSync(candidate)) {
          candidate = path.join(sharedSavesDir, `${ent.name} (${profileLabel} #${idx++})`)
        }
        dWorld = candidate
      }
    }
    copyMissingRecursive(sWorld, dWorld)
  }
}

function getFolderMtimeMs(dirPath: string): number {
  try {
    if (!fs.existsSync(dirPath)) return 0
    let max = fs.statSync(dirPath).mtimeMs
    for (const ent of fs.readdirSync(dirPath, { withFileTypes: true })) {
      try {
        const st = fs.statSync(path.join(dirPath, ent.name))
        if (st.mtimeMs > max) max = st.mtimeMs
      } catch {
        // ignore
      }
    }
    return max
  } catch {
    return 0
  }
}

function ensureSharedFolderLink(gameDir: string, profileDir: string, folderName: string): void {
  const sharedDir = path.join(gameDir, 'shared')
  const sharedSub = path.join(sharedDir, folderName)
  fs.mkdirSync(sharedSub, { recursive: true })

  // One-time migration from all existing profiles into shared/<folderName> so nothing is lost.
  // For "saves", migrate newest profile FIRST and preserve older same-named worlds with a version suffix.
  const marker = path.join(sharedDir, `.migrated-${folderName}`)
  if (!fs.existsSync(marker)) {
    const profileDirs = listExistingProfileDirs(gameDir)
    if (folderName === 'saves') {
      profileDirs.sort(
        (a, b) => getFolderMtimeMs(path.join(b, folderName)) - getFolderMtimeMs(path.join(a, folderName))
      )
    }
    for (const pDir of profileDirs) {
      const pSub = path.join(pDir, folderName)
      try {
        if (!fs.existsSync(pSub)) continue
        if (fs.lstatSync(pSub).isSymbolicLink()) continue
        if (folderName === 'saves') {
          mergeSavesIntoShared(pSub, sharedSub, path.basename(pDir))
        } else {
          copyMissingRecursive(pSub, sharedSub)
        }
      } catch {
        // ignore
      }
    }
    try {
      fs.writeFileSync(marker, String(Date.now()), 'utf-8')
    } catch {
      // ignore
    }
  }

  const targetSub = path.join(profileDir, folderName)
  try {
    if (fs.existsSync(targetSub)) {
      const st = fs.lstatSync(targetSub)
      if (st.isSymbolicLink()) {
        try {
          if (path.resolve(fs.realpathSync(targetSub)) === path.resolve(fs.realpathSync(sharedSub))) {
            return
          }
        } catch {
          // broken link: recreate below
        }
        fs.unlinkSync(targetSub)
      } else {
        if (folderName === 'saves') {
          mergeSavesIntoShared(targetSub, sharedSub, path.basename(profileDir))
        } else {
          copyMissingRecursive(targetSub, sharedSub)
        }
        fs.rmSync(targetSub, { recursive: true, force: true })
      }
    }
    fs.mkdirSync(profileDir, { recursive: true })
    fs.symlinkSync(sharedSub, targetSub, process.platform === 'win32' ? 'junction' : 'dir')
  } catch {
    // Fallback if junctions are unsupported on this filesystem: mirror missing files
    if (folderName === 'saves') {
      mergeSavesIntoShared(sharedSub, targetSub, path.basename(profileDir))
    } else {
      copyMissingRecursive(sharedSub, targetSub)
    }
  }
}

export function ensureSharedAssetLinks(gameDir: string, profileDir: string): void {
  for (const folder of SHARED_FOLDERS) {
    ensureSharedFolderLink(gameDir, profileDir, folder)
  }
}

function readOptionsMap(optionsPath: string): Map<string, string> {
  const map = new Map<string, string>()
  if (!fs.existsSync(optionsPath)) return map
  try {
    for (const line of fs.readFileSync(optionsPath, 'utf-8').split(/\r?\n/)) {
      const idx = line.indexOf(':')
      if (idx > 0) {
        map.set(line.slice(0, idx), line.slice(idx + 1))
      }
    }
  } catch {
    // ignore malformed options.txt
  }
  return map
}

function writeOptionsMap(optionsPath: string, map: Map<string, string>): void {
  fs.mkdirSync(path.dirname(optionsPath), { recursive: true })
  const out = Array.from(map.entries())
    .map(([k, v]) => `${k}:${v}`)
    .join('\n')
  fs.writeFileSync(optionsPath, out, 'utf-8')
}

function syncNewestPair(sharedFile: string, profileFile: string, copyNewerIntoProfile: boolean): void {
  const sExists = fs.existsSync(sharedFile)
  const pExists = fs.existsSync(profileFile)
  if (!sExists && !pExists) return
  try {
    if (sExists && !pExists) {
      if (copyNewerIntoProfile) {
        fs.mkdirSync(path.dirname(profileFile), { recursive: true })
        fs.copyFileSync(sharedFile, profileFile)
      }
      return
    }
    if (!sExists && pExists) {
      fs.mkdirSync(path.dirname(sharedFile), { recursive: true })
      fs.copyFileSync(profileFile, sharedFile)
      return
    }
    const sStat = fs.statSync(sharedFile)
    const pStat = fs.statSync(profileFile)
    if (pStat.mtimeMs > sStat.mtimeMs + 250) {
      fs.copyFileSync(profileFile, sharedFile)
    } else if (copyNewerIntoProfile && sStat.mtimeMs > pStat.mtimeMs + 250) {
      fs.copyFileSync(sharedFile, profileFile)
    }
  } catch {
    // ignore transient file lock
  }
}

export function syncSharedProfileBeforeLaunch(gameDir: string, profileDir: string): void {
  try {
    const resolvedGame = path.resolve(gameDir)
    const sharedDir = path.join(resolvedGame, 'shared')
    fs.mkdirSync(sharedDir, { recursive: true })

    // 1. Junction/link shaderpacks, resourcepacks, screenshots across all versions
    ensureSharedAssetLinks(resolvedGame, profileDir)

    // 2. Migrate & sync servers.dat (server list stays identical across versions)
    const sharedServers = path.join(sharedDir, 'servers.dat')
    const profileServers = path.join(profileDir, 'servers.dat')
    if (!fs.existsSync(sharedServers)) {
      const newestSrv = findNewestExistingFile(resolvedGame, 'servers.dat', 8)
      if (newestSrv) {
        try {
          fs.copyFileSync(newestSrv, sharedServers)
        } catch {
          // ignore
        }
      }
    }
    syncNewestPair(sharedServers, profileServers, true)

    // 3. Migrate & merge portable options.txt (FOV, sensitivity, keybinds, sound, video, packs)
    const sharedOptsPath = path.join(sharedDir, 'shared-options.json')
    const profileOptsPath = path.join(profileDir, 'options.txt')
    if (!fs.existsSync(sharedOptsPath)) {
      const newestOpts = findNewestExistingFile(resolvedGame, 'options.txt', 16)
      if (newestOpts) {
        const seedMap = readOptionsMap(newestOpts)
        const seedObj: Record<string, string> = {}
        for (const [k, v] of seedMap.entries()) {
          if (isPortableOptionKey(k)) seedObj[k] = v
        }
        fs.writeFileSync(sharedOptsPath, JSON.stringify({ updatedAt: Date.now(), options: seedObj }, null, 2), 'utf-8')
      }
    }

    if (fs.existsSync(sharedOptsPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(sharedOptsPath, 'utf-8')) as {
          updatedAt?: number
          options?: Record<string, string>
        }
        const sharedOpts = parsed?.options
        if (sharedOpts && typeof sharedOpts === 'object') {
          const pMap = readOptionsMap(profileOptsPath)
          const pMtime = fs.existsSync(profileOptsPath) ? fs.statSync(profileOptsPath).mtimeMs : 0
          const sTime = typeof parsed.updatedAt === 'number' ? parsed.updatedAt : fs.statSync(sharedOptsPath).mtimeMs
          let changed = false
          for (const [k, v] of Object.entries(sharedOpts)) {
            if (!isPortableOptionKey(k) || typeof v !== 'string') continue
            // Preserve newer per-profile change if options.txt is newer than shared-options.json; otherwise restore shared value
            if (!pMap.has(k) || sTime >= pMtime - 250) {
              if (pMap.get(k) !== v) {
                pMap.set(k, v)
                changed = true
              }
            }
          }
          if (changed || !fs.existsSync(profileOptsPath)) {
            writeOptionsMap(profileOptsPath, pMap)
          }
        }
      } catch {
        // ignore corrupt shared-options.json
      }
    }

    // 4. Sync Iris shader selection & Xaero Minimap settings across versions
    for (const relCfg of [path.join('config', 'iris.properties'), path.join('config', 'xaerominimap.txt')]) {
      const sharedCfg = path.join(sharedDir, path.basename(relCfg))
      const profileCfg = path.join(profileDir, relCfg)
      if (!fs.existsSync(sharedCfg)) {
        const newestCfg = findNewestExistingFile(resolvedGame, relCfg, 4)
        if (newestCfg) {
          try {
            fs.copyFileSync(newestCfg, sharedCfg)
          } catch {
            // ignore
          }
        }
      }
      syncNewestPair(sharedCfg, profileCfg, true)
    }

    // 4b. Sync active Obsidian schematic & per-server SP aliases across Minecraft versions
    syncNewestPair(
      path.join(sharedDir, 'config', 'obsidian', 'active-schematic.json'),
      path.join(profileDir, 'config', 'obsidian', 'active-schematic.json'),
      true
    )
    syncNewestPair(
      path.join(sharedDir, 'config', 'obsidian', 'sp-server-nicks.json'),
      path.join(profileDir, 'config', 'obsidian', 'sp-server-nicks.json'),
      true
    )

    // 5. Sync Obsidian in-game options overrides across versions
    const sharedOverridesPath = path.join(sharedDir, 'ingame-overrides.json')
    const lunarCfgPath = path.join(profileDir, 'config', 'obsidian', 'lunar-client-config.json')
    if (fs.existsSync(sharedOverridesPath)) {
      try {
        const sharedOv = JSON.parse(fs.readFileSync(sharedOverridesPath, 'utf-8')) as {
          updatedAt?: number
          launcherHash?: string
          overrides?: Record<string, unknown>
        }
        if (sharedOv.overrides && typeof sharedOv.overrides === 'object' && Object.keys(sharedOv.overrides).length > 0) {
          if (fs.existsSync(lunarCfgPath)) {
            const lunarCfg = JSON.parse(fs.readFileSync(lunarCfgPath, 'utf-8')) as Record<string, unknown>
            const localOv =
              lunarCfg.ingameOverrides && typeof lunarCfg.ingameOverrides === 'object'
                ? (lunarCfg.ingameOverrides as Record<string, unknown>)
                : {}
            const lTime = typeof lunarCfg.updatedAt === 'number' ? lunarCfg.updatedAt : 0
            const sTime = typeof sharedOv.updatedAt === 'number' ? sharedOv.updatedAt : 0
            // Always populate missing overrides; otherwise merge with newer timestamp winning per-key
            if (Object.keys(localOv).length === 0) {
              lunarCfg.ingameOverrides = sharedOv.overrides
            } else if (sTime >= lTime) {
              lunarCfg.ingameOverrides = { ...localOv, ...sharedOv.overrides }
            } else {
              lunarCfg.ingameOverrides = { ...sharedOv.overrides, ...localOv }
            }
            if (sharedOv.launcherHash && sTime >= lTime) lunarCfg.launcherHash = sharedOv.launcherHash
            fs.writeFileSync(lunarCfgPath, JSON.stringify(lunarCfg, null, 2), 'utf-8')
          } else {
            fs.mkdirSync(path.dirname(lunarCfgPath), { recursive: true })
            fs.writeFileSync(
              lunarCfgPath,
              JSON.stringify(
                {
                  schemaVersion: 2,
                  client: 'Obsidian Client',
                  updatedAt: typeof sharedOv.updatedAt === 'number' ? sharedOv.updatedAt : Date.now(),
                  ...(sharedOv.launcherHash ? { launcherHash: sharedOv.launcherHash } : {}),
                  ingameOverrides: sharedOv.overrides,
                  mods: {}
                },
                null,
                2
              ),
              'utf-8'
            )
          }
        }
      } catch {
        // ignore
      }
    }
  } catch {
    // Non-fatal: launch proceeds safely even if cross-version sync encounters a locked file
  }
}

export function syncSharedProfileAfterExit(gameDir: string, profileDir: string): void {
  try {
    const resolvedGame = path.resolve(gameDir)
    const sharedDir = path.join(resolvedGame, 'shared')
    fs.mkdirSync(sharedDir, { recursive: true })

    // 1. Save latest servers.dat
    syncNewestPair(path.join(sharedDir, 'servers.dat'), path.join(profileDir, 'servers.dat'), false)

    // 2. Save latest portable options.txt keys
    const profileOptsPath = path.join(profileDir, 'options.txt')
    if (fs.existsSync(profileOptsPath)) {
      const pMap = readOptionsMap(profileOptsPath)
      const sharedOptsPath = path.join(sharedDir, 'shared-options.json')
      let prevObj: Record<string, string> = {}
      if (fs.existsSync(sharedOptsPath)) {
        try {
          const prevParsed = JSON.parse(fs.readFileSync(sharedOptsPath, 'utf-8')) as {
            options?: Record<string, string>
          }
          if (prevParsed?.options) prevObj = prevParsed.options
        } catch {
          prevObj = {}
        }
      }
      const nextObj: Record<string, string> = { ...prevObj }
      for (const [k, v] of pMap.entries()) {
        if (isPortableOptionKey(k)) {
          nextObj[k] = v
        }
      }
      fs.writeFileSync(
        sharedOptsPath,
        JSON.stringify({ updatedAt: Date.now(), options: nextObj }, null, 2),
        'utf-8'
      )
    }

    // 3. Save Iris shader choice, Xaero minimap config & per-server SP aliases
    for (const relCfg of [path.join('config', 'iris.properties'), path.join('config', 'xaerominimap.txt')]) {
      syncNewestPair(path.join(sharedDir, path.basename(relCfg)), path.join(profileDir, relCfg), false)
    }
    syncNewestPair(
      path.join(sharedDir, 'config', 'obsidian', 'sp-server-nicks.json'),
      path.join(profileDir, 'config', 'obsidian', 'sp-server-nicks.json'),
      false
    )

    // 4. Save Obsidian Options in-game overrides
    const lunarCfgPath = path.join(profileDir, 'config', 'obsidian', 'lunar-client-config.json')
    if (fs.existsSync(lunarCfgPath)) {
      try {
        const lunarCfg = JSON.parse(fs.readFileSync(lunarCfgPath, 'utf-8')) as {
          updatedAt?: number
          launcherHash?: string
          ingameOverrides?: Record<string, unknown>
        }
        if (lunarCfg?.ingameOverrides && typeof lunarCfg.ingameOverrides === 'object' && Object.keys(lunarCfg.ingameOverrides).length > 0) {
          fs.writeFileSync(
            path.join(sharedDir, 'ingame-overrides.json'),
            JSON.stringify(
              {
                updatedAt: typeof lunarCfg.updatedAt === 'number' ? lunarCfg.updatedAt : Date.now(),
                ...(lunarCfg.launcherHash ? { launcherHash: lunarCfg.launcherHash } : {}),
                overrides: lunarCfg.ingameOverrides
              },
              null,
              2
            ),
            'utf-8'
          )
        }
      } catch {
        // ignore
      }
    }
  } catch {
    // Non-fatal
  }
}
