import path from 'path'
import fs from 'fs'
import os from 'os'
import { app, screen } from 'electron'
import { spawn, execFile, type ChildProcess } from 'child_process'
import type {
  Account,
  ClientProfile,
  ConsoleLogEntry,
  CrashAnalysis,
  LaunchProgressPayload,
  ModConfig,
  AutoModRecipe
} from '../../../src/types/client'
import { configManager } from '../store/configManager'
import { authService } from '../auth/authService'
import { skinCapeServer } from '../auth/skinCapeServer'
import { javaManager, inferRequiredJavaMajor } from './javaManager'
import { assetDownloader, evaluateMojangRules, type MojangVersionJson } from './assetDownloader'
import { fabricInstaller } from './fabricInstaller'
import { fpsBoostDownloader, computeManagedRootSlugs } from './fpsBoostDownloader'
import { validateModsFolder } from './modValidator'
import { scanProfileForIssues } from './crashDoctor'
import {
  buildOptimizedJvmArgs,
  buildSafeModeJvmArgs,
  applyFluidOptionsTxt,
  writeFpsModConfigs,
  hasActiveIrisShaders,
  hasInstalledShaderPacks,
  isNativeVulkanMcVersion,
  detectHardwareTier,
  type JvmOptimizationPlan
} from './jvmOptimizer'
import { buildHardwareBoostPlan } from './hardwareProfiler'
import { syncAutoTexturePack } from './autoTexturePackBuilder'
import { ensureLeBasiMp3Conversion } from './leBasiConverter'
import { syncSharedProfileBeforeLaunch, syncSharedProfileAfterExit } from './sharedProfileSync'
import { lunarCoreBuilder } from '../automod/lunarCoreBuilder'
import { proceduralModBuilder } from '../automod/proceduralModBuilder'
import { liveBridgeServer } from '../automod/liveBridgeServer'
import { rpcManager } from '../discord/rpcManager'
import { obsidianPresenceService } from '../social/obsidianPresenceService'
import { worldHostService } from '../social/worldHostService'

/**
 * Registers the portable Java executable in Windows DirectX/Vulkan UserGpuPreferences
 * with GpuPreference=2 (High Performance Dedicated GPU — NVIDIA RTX / AMD Radeon)
 * so laptops never accidentally run Minecraft on slow integrated graphics.
 */
function enforceHighPerformanceGpuWindows(javaExePath: string): void {
  if (process.platform !== 'win32' || !javaExePath) return
  try {
    const normalized = path.win32.normalize(javaExePath)
    execFile(
      'reg.exe',
      [
        'add',
        'HKCU\\Software\\Microsoft\\DirectX\\UserGpuPreferences',
        '/v',
        normalized,
        '/t',
        'REG_SZ',
        '/d',
        'GpuPreference=2;',
        '/f'
      ],
      { windowsHide: true },
      () => {
        // non-fatal best effort
      }
    )
  } catch {
    // ignore
  }
}

export interface LaunchHooks {
  onProgress: (payload: LaunchProgressPayload) => void
  onLog: (entry: ConsoleLogEntry) => void
  onCrash: (report: CrashAnalysis) => void
  onExit: (code: number | null, signal: string | null) => void
}

function makeLog(
  level: ConsoleLogEntry['level'],
  source: string,
  message: string
): ConsoleLogEntry {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toLocaleTimeString('it-IT'),
    level,
    source,
    message
  }
}

function resolveArgList(
  rawArgs: (string | { rules: { action: 'allow' | 'disallow'; os?: { name?: string; arch?: string }; features?: Record<string, boolean> }[]; value: string | string[] })[] | undefined,
  vars: Record<string, string>,
  features: Record<string, boolean>
): string[] {
  if (!rawArgs) return []
  const result: string[] = []
  for (const item of rawArgs) {
    if (typeof item === 'string') {
      result.push(substituteVars(item, vars))
    } else if (item && evaluateMojangRules(item.rules, features)) {
      const vals = Array.isArray(item.value) ? item.value : [item.value]
      for (const v of vals) {
        result.push(substituteVars(v, vars))
      }
    }
  }
  return result
}

function substituteVars(template: string, vars: Record<string, string>): string {
  return template.replace(/\$\{([^}]+)\}/g, (_m, key: string) => vars[key] ?? '')
}

function isModernQuickPlayVersion(mcVersion: string): boolean {
  if (/^\d{2}\.\d+/.test(mcVersion)) return true // 26.1, 26.2, 26.3+
  const m = /^1\.(\d+)/.exec(mcVersion)
  return m ? parseInt(m[1], 10) >= 20 : false
}

const VM_INIT_ERROR_RE =
  /Error occurred during initialization of VM|Could not reserve enough space|Could not create the Java Virtual Machine|Initial heap size set to a larger value|Unrecognized VM option/i

function analyzeCrashLogs(exitCode: number, tailLogs: string[], mcVersion: string): CrashAnalysis {
  const joined = tailLogs.join('\n')

  if (VM_INIT_ERROR_RE.test(joined)) {
    return {
      exitCode,
      summary: 'Errore inizializzazione JVM (memoria o flag VM non supportati)',
      probableCause:
        'La Java Virtual Machine non è riuscita a riservare la RAM richiesta o ha incontrato un parametro JVM/variabile ambiente incompatibile.',
      suggestedFix:
        'Abbassa la RAM allocata nelle Impostazioni (es. 2048–4096 MB) o usa G1GC. Il launcher tenta automaticamente il riavvio in Modalità Sicura.',
      canAutoFix: true,
      fixAction: 'lower-ram',
      rawSnippet: tailLogs.slice(-12).join('\n')
    }
  }

  if (/Failed to build config options|EnumOption\.isValueAllowed/i.test(joined)) {
    return {
      exitCode,
      summary: 'Configurazione Sodium obsoleta o incompatibile rilevata',
      probableCause:
        'Un vecchio file sodium-options.json o sodium-extra-options.json conteneva un valore enum non valido per Sodium 0.9.4.',
      suggestedFix:
        'Obsidian v4.0 ripulisce automaticamente le config di Sodium al prossimo avvio. Riprova a cliccare AVVIA.',
      canAutoFix: true,
      fixAction: 'clean-natives',
      rawSnippet: tailLogs.slice(-12).join('\n')
    }
  }

  if (/UnsupportedClassVersionError|class file version 69|class file version 65/i.test(joined)) {
    const needed = inferRequiredJavaMajor(mcVersion)
    return {
      exitCode,
      summary: `Versione Java incompatibile per Minecraft ${mcVersion}`,
      probableCause: `Minecraft ${mcVersion} richiede Java ${needed}, ma la JVM avviata era di una versione precedente.`,
      suggestedFix: `Reinstalla/scarica automaticamente Java ${needed} portatile.`,
      canAutoFix: true,
      fixAction: 'reinstall-java',
      rawSnippet: tailLogs.slice(-12).join('\n')
    }
  }

  if (/OutOfMemoryError|Java heap space/i.test(joined)) {
    return {
      exitCode,
      summary: 'Memoria RAM insufficiente (OutOfMemoryError)',
      probableCause: 'La RAM allocata non basta per i chunk e le mod caricate.',
      suggestedFix: 'Aumenta la RAM nelle Impostazioni (consigliati 4096–6144 MB) o passa al preset Low-End.',
      canAutoFix: true,
      fixAction: 'lower-ram',
      rawSnippet: tailLogs.slice(-12).join('\n')
    }
  }

  if (/ModResolutionException|Incompatible mod set|Could not find required mod/i.test(joined)) {
    return {
      exitCode,
      summary: `Conflitto dipendenze Mod Fabric su ${mcVersion}`,
      probableCause: 'Una o più mod nella cartella del profilo non corrispondono esattamente a questa versione di Minecraft.',
      suggestedFix: 'Ripristina lo stack FPS compatibile o avvia con il pulsante Fix Automatico Dipendenze.',
      canAutoFix: true,
      fixAction: 'reset-fps-mods',
      rawSnippet: tailLogs.slice(-12).join('\n')
    }
  }

  if (/GLFW error|Pixel format not accelerated|WGL:/i.test(joined)) {
    return {
      exitCode,
      summary: 'Errore driver OpenGL / Scheda Video (GLFW)',
      probableCause: 'I driver GPU non supportano il contesto OpenGL richiesto oppure la finestra fullscreen è in conflitto.',
      suggestedFix: 'Aggiorna i driver video (NVIDIA/AMD/Intel) e abilita Modalità Finestra / Borderless.',
      canAutoFix: false,
      rawSnippet: tailLogs.slice(-12).join('\n')
    }
  }

  return {
    exitCode,
    summary: `Minecraft ${mcVersion} si è chiuso inaspettatamente (Exit Code ${exitCode})`,
    probableCause: 'Errore durante l’avvio del processo client o libreria nativa mancante.',
    suggestedFix: 'Usa "Fix Automatico Dipendenze" nella Console per verificare librerie, Java e mod.',
    canAutoFix: true,
    fixAction: 'clean-natives',
    rawSnippet: tailLogs.slice(-15).join('\n')
  }
}

class ProcessRunner {
  private child: ChildProcess | null = null
  private activePid: number | null = null
  private recentOutput: string[] = []

  public getActivePid(): number | null {
    return this.activePid
  }

  public isRunning(): boolean {
    return this.child !== null && !this.child.killed
  }

  public kill(): boolean {
    if (!this.child) return false
    try {
      this.child.kill('SIGTERM')
      setTimeout(() => {
        if (this.child && !this.child.killed) {
          this.child.kill('SIGKILL')
        }
      }, 2500)
      return true
    } catch {
      return false
    }
  }

  public async launch(params: {
    profile: ClientProfile
    account: Account
    mods: ModConfig[]
    autoMods: AutoModRecipe[]
    quickJoinServer?: { address: string; port: number }
    hooks: LaunchHooks
  }): Promise<{ success: boolean; pid?: number; error?: string }> {
    if (this.isRunning()) {
      return { success: false, error: `Minecraft è già in esecuzione (PID ${this.activePid}).` }
    }

    const { profile, mods, autoMods, quickJoinServer, hooks } = params
    let account = params.account

    // Obsidian ID Launch Gate: block launching locked or foreign-claimed cracked accounts
    const authCheck = authService.canLaunchAccount(account)
    if (!authCheck.allowed) {
      const reason =
        authCheck.reason || 'Account Cracked bloccato da password Obsidian ID.'
      hooks.onLog(makeLog('WARN', 'ObsidianID', reason))
      return { success: false, error: `[ACCOUNT_LOCKED] ${reason}` }
    }

    // Validate & auto-refresh Microsoft OAuth2 token BEFORE launching so online servers never show "Invalid session"
    if (account.type === 'microsoft') {
      hooks.onProgress({
        stage: 'verifying-assets',
        message: 'Verifica sessione Microsoft...',
        percent: 5
      })
      const sessionRes = await authService.ensureFreshMicrosoftSession(account)
      if (!sessionRes.ok) {
        const msg =
          sessionRes.error ||
          'Sessione Microsoft scaduta: accedi di nuovo da Gestione Account per entrare nei server online.'
        hooks.onLog(makeLog('ERROR', 'MicrosoftAuth', msg))
        return { success: false, error: msg }
      }
      if (sessionRes.refreshed) {
        account = sessionRes.account
        try {
          const all = configManager.get<Account[]>('accounts', [])
          const updatedList = all.map((a) => (a.id === account.id ? account : a))
          configManager.set('accounts', updatedList)
        } catch {
          // non-fatal
        }
        hooks.onLog(
          makeLog('SUCCESS', 'MicrosoftAuth', `Token Microsoft aggiornato automaticamente per ${account.username}.`)
        )
      }
    }

    const mcVersion = profile.version
    const gameDir = configManager.resolveGameDirectory(profile.gameDirectory)
    const profileDir = configManager.getProfileDirectory(
      gameDir,
      mcVersion,
      profile.isolatedDir ? profile.id : undefined
    )
    syncSharedProfileBeforeLaunch(gameDir, profileDir)
    this.recentOutput = []

    try {
      hooks.onLog(
        makeLog(
          'SYSTEM',
          'Launcher',
          `Avvio pipeline Obsidian Client per Minecraft ${mcVersion} (${profile.loader.toUpperCase()}) • Account: ${account.username} [${account.type.toUpperCase()}]`
        )
      )

      // STEP 1: Fetch version metadata & verify Mojang assets
      hooks.onProgress({
        stage: 'verifying-assets',
        message: `Controllo manifest Mojang per Minecraft ${mcVersion}...`,
        percent: 8
      })

      const versionJson = await assetDownloader.getVersionJson(gameDir, mcVersion)
      const requiredJavaMajor = inferRequiredJavaMajor(mcVersion, versionJson.javaVersion?.majorVersion)

      // STEP 2: Auto-check & download portable Java (Java 25 for 26.3, 21 for 1.21, 17 for 1.20, 8 for 1.8.9/1.16.5)
      hooks.onProgress({
        stage: 'checking-java',
        message: `Controllo Java JRE ${requiredJavaMajor} per Minecraft ${mcVersion}...`,
        percent: 15
      })

      const javaExePath = await javaManager.ensureJava(gameDir, requiredJavaMajor, (jp) => {
        hooks.onProgress({
          stage: jp.percent < 100 ? 'downloading-java' : 'checking-java',
          message: jp.message,
          percent: Math.round(15 + jp.percent * 0.15),
          speedMBps: jp.speedMBps
        })
      })
      hooks.onLog(makeLog('SUCCESS', 'JavaManager', `Runtime Java ${requiredJavaMajor} pronto: ${javaExePath}`))
      enforceHighPerformanceGpuWindows(javaExePath)

      // STEP 3: Download client.jar, libraries, natives & assets in parallel
      const vanillaAssets = await assetDownloader.downloadAll(gameDir, mcVersion, (dp) => {
        hooks.onProgress({
          stage: 'verifying-assets',
          message: dp.message,
          detail: dp.detail,
          percent: Math.round(30 + dp.percent * 0.28),
          speedMBps: dp.speedMBps,
          completedFiles: dp.completedFiles,
          totalFiles: dp.totalFiles
        })
      })
      hooks.onLog(
        makeLog(
          'SUCCESS',
          'AssetDownloader',
          `Client ${mcVersion} e ${vanillaAssets.classpathEntries.length} librerie verificate con SHA-1.`
        )
      )

      // STEP 4: Silent Fabric Loader installation (when Fabric selected & supported)
      let fabricJson: MojangVersionJson | null = null
      let fabricClasspath: string[] = []

      if (profile.loader === 'fabric') {
        hooks.onProgress({
          stage: 'installing-fabric',
          message: `Installazione silenziosa Fabric Loader per ${mcVersion}...`,
          percent: 60
        })
        const fabricRes = await fabricInstaller.ensureFabricInstalled(gameDir, mcVersion, (pct, msg) => {
          hooks.onProgress({
            stage: 'installing-fabric',
            message: msg,
            percent: Math.round(60 + pct * 0.1)
          })
        })
        if (fabricRes.installed && fabricRes.fabricJson) {
          fabricJson = fabricRes.fabricJson
          fabricClasspath = fabricRes.extraClasspath
          hooks.onLog(
            makeLog('SUCCESS', 'FabricInstaller', `Fabric Loader ${fabricRes.loaderVersion} pronto su ${mcVersion}.`)
          )
        } else if (fabricRes.fallbackReason) {
          hooks.onLog(makeLog('WARN', 'FabricInstaller', fabricRes.fallbackReason))
        }
      }

      const activeIrisShaders = hasActiveIrisShaders(profileDir)
      const shaderPacksInstalled = hasInstalledShaderPacks(profileDir)
      const hw = detectHardwareTier()
      const isWeakOrMediocre = hw.tier !== 'strong'
      const useAutoHwBoost = profile.autoHardwareBoost !== false
      const hwPlan = buildHardwareBoostPlan({
        mcVersion,
        fpsPreset: profile.fpsPreset,
        shadersActive: activeIrisShaders
      })
      let keepIrisLoadedForBackend =
        profile.fpsPreset === 'balanced-shaders' ||
        shaderPacksInstalled ||
        activeIrisShaders ||
        (profile.fpsPreset !== 'low-end-max' && mods.some((m) => m.id === 'perf-iris' && m.enabled))

      hooks.onLog(
        makeLog(
          'INFO',
          'HardwareBoost',
          `Rilevato: ${hwPlan.hardware.cpuShortName} (${hwPlan.hardware.logicalThreads}T) • ${(hwPlan.hardware.totalRamMB / 1024).toFixed(0)} GB RAM • ${hwPlan.hardware.primaryGpu}${hwPlan.hardware.primaryVramMB ? ` (${(hwPlan.hardware.primaryVramMB / 1024).toFixed(0)} GB VRAM)` : ''} -> [${hwPlan.activeBoostBadges.join(' • ')}]${useAutoHwBoost ? '' : ' (auto-boost disattivato)'}`
        )
      )

      // STEP 5: Auto-inject Managed Stack (FPS Boost + HUD/Feature Mods + CustomSkinLoader) from Modrinth API v2
      if (fabricJson) {
        hooks.onProgress({
          stage: 'injecting-fps',
          message: `Sincronizzazione Mod FPS, HUD e Skin (${mcVersion})...`,
          percent: 72
        })
        try {
          const wantsVulkan = profile.graphicsEngine !== 'opengl-sodium'
          const nativeVulkan264 = isNativeVulkanMcVersion(mcVersion)
          const forceOpenGlOnIntegrated =
            nativeVulkan264 && (useAutoHwBoost ? hwPlan.forceOpenGlOn264 : hw.isIntegratedOnlyGpu)
          const nativeVulkanActive = wantsVulkan && nativeVulkan264 && !forceOpenGlOnIntegrated
          let effectiveEngine: 'opengl-sodium' | 'vulkan' = 'opengl-sodium'

          if (wantsVulkan && nativeVulkan264 && !forceOpenGlOnIntegrated) {
            // Minecraft 26.4+ has native RenderPearl Vulkan + Sodium 0.9.4 VKIndirectDrawBatch + Iris 1.12.4 VulkanRenderBackend!
            effectiveEngine = 'opengl-sodium'
            hooks.onLog(
              makeLog(
                'SUCCESS',
                'VulkanEngine',
                `Motore VULKAN NATIVO attivo su Minecraft ${mcVersion}: RenderPearl Vulkan + Sodium VK + Iris VK + MoreCulling + Particle Core + Krypton.`
              )
            )
          } else if (forceOpenGlOnIntegrated) {
            effectiveEngine = 'opengl-sodium'
            hooks.onLog(
              makeLog(
                'INFO',
                'VulkanEngine',
                `GPU integrata (${hw.gpuNames.join(', ')}) rilevata su ${mcVersion}: uso OpenGL + Sodium per evitare cali FPS Vulkan su driver integrati.`
              )
            )
          } else if (wantsVulkan) {
            const vkCheck = await fpsBoostDownloader.fetchCompatibleVersion('vulkanmod', mcVersion, 'mod')
            if (!vkCheck) {
              effectiveEngine = 'opengl-sodium'
              hooks.onLog(
                makeLog(
                  'WARN',
                  'VulkanEngine',
                  `VulkanMod non ha una build Modrinth per ${mcVersion} (usa 26.4 per Vulkan Nativo oppure 26.1.2/1.21.11 per VulkanMod): fallback sicuro su OpenGL Ultra-FPS.`
                )
              )
            } else {
              effectiveEngine = 'vulkan'
              hooks.onLog(
                makeLog(
                  'SUCCESS',
                  'VulkanEngine',
                  `Motore Grafico VULKAN attivo: VulkanMod ${vkCheck.version_number} + C2ME + Krypton + Lithium (mod OpenGL incompatibili escluse automaticamente).`
                )
              )
            }
          }

          // Respect the player's Iris choice: keep Iris loaded whenever shaders are active,
          // shaderpacks exist, or perf-iris is enabled outside Potato PC Turbo (never on VulkanMod).
          const keepIrisLoaded =
            effectiveEngine !== 'vulkan' &&
            (profile.fpsPreset === 'balanced-shaders' ||
              shaderPacksInstalled ||
              activeIrisShaders ||
              (profile.fpsPreset !== 'low-end-max' && mods.some((m) => m.id === 'perf-iris' && m.enabled)))

          const isPotatoPreset = profile.fpsPreset === 'low-end-max'
          const wantsAutoOptifine = Boolean(
            profile.autoOptifine === true &&
              !isPotatoPreset &&
              profile.fpsPreset === 'balanced-shaders' &&
              !isWeakOrMediocre
          )
          const hasNvidiaGpu = /nvidia|geforce|rtx|gtx/i.test(hw.gpuNames.join(' '))
          const hasMeshShaderNvidiaGpu = useAutoHwBoost
            ? hwPlan.enableNvidiumOnOpenGl
            : /rtx\s*[2-9]\d{3}|gtx\s*16\d{2}|quadro\s*rtx/i.test(hw.gpuNames.join(' '))
          keepIrisLoadedForBackend = keepIrisLoaded

          if (!wantsVulkan && hasMeshShaderNvidiaGpu && effectiveEngine === 'opengl-sodium') {
            hooks.onLog(
              makeLog(
                'SUCCESS',
                'NvidiumEngine',
                'OpenGL + Sodium + Nvidium Mesh Shaders attivo per GPU NVIDIA (auto-switch a Iris quando attivi una shaderpack).'
              )
            )
          }

          const rootSlugs = computeManagedRootSlugs(mods, {
            fpsStack: profile.autoInjectFpsStack,
            featureMods: profile.autoInjectLunarCore !== false,
            fpsPreset: profile.fpsPreset,
            hasShaders: keepIrisLoaded,
            graphicsEngine: effectiveEngine,
            nativeVulkanActive,
            enableWorldHost: profile.enableWorldHost !== false,
            autoOptifine: wantsAutoOptifine,
            isLowSpecHardware: isWeakOrMediocre,
            hasNvidiaGpu,
            hasMeshShaderNvidiaGpu,
            cpuCores: hw.cpuCores,
            enableC2me: useAutoHwBoost ? hwPlan.enableC2me : undefined
          })
          const syncRes = await fpsBoostDownloader.syncManagedMods({
            profileDir,
            mcVersion,
            rootSlugs,
            onProgress: (pct, msg, detail) => {
              hooks.onProgress({
                stage: 'injecting-fps',
                message: msg,
                detail,
                percent: Math.round(72 + pct * 0.12)
              })
            }
          })
          hooks.onLog(
            makeLog(
              'SUCCESS',
              'ModSync',
              `Sincronizzate ${syncRes.installed.length} mod compatibili (${syncRes.installed.join(', ') || 'nessuna'}).`
            )
          )
          if (syncRes.skipped.length > 0) {
            hooks.onLog(makeLog('INFO', 'ModSync', `Saltate per ${mcVersion}: ${syncRes.skipped.join(' | ')}`))
          }
        } catch (syncErr) {
          hooks.onLog(
            makeLog(
              'WARN',
              'ModSync',
              `Sincronizzazione Modrinth saltata (${syncErr instanceof Error ? syncErr.message : 'errore rete'}): proseguo con le mod locali.`
            )
          )
        }
      } else {
        hooks.onLog(
          makeLog('WARN', 'Launcher', 'Skin personalizzate, contatore FPS e HUD in-game richiedono Fabric.')
        )
      }

      // STEP 6: Auto-Build & Inject Lunar Master Mod + Custom Procedural Auto-Mods + Skin/Cape Server
      hooks.onProgress({
        stage: 'building-automods',
        message: 'Auto-Compilazione Mod Attive, HUD e Cosmetici...',
        percent: 86
      })

      skinCapeServer.setSkinPriority(profile.skinPriority === 'obsidian' ? 'obsidian' : 'server')
      skinCapeServer.setAutoSyncSkinsRestorer(profile.autoSyncSkinsRestorer !== false)
      const skinSync = skinCapeServer.syncAccountTextures(account, profileDir)
      obsidianPresenceService.announceLocalAccount(account, mcVersion)
      hooks.onLog(
        makeLog('INFO', 'SkinServer', `CustomSkinLoader + Skin/Cape sincronizzati su ${skinSync.skinUrl}`)
      )

      const isPotatoConfig = profile.fpsPreset === 'low-end-max'
      if (fabricJson && profile.autoInjectLunarCore) {
        const coreRes = lunarCoreBuilder.buildAndInject(
          profileDir,
          mcVersion,
          mods,
          isPotatoConfig,
          isWeakOrMediocre
        )
        hooks.onLog(
          makeLog(
            'SUCCESS',
            'LunarCore',
            `Master Mod Lunar compilata (${coreRes.enabledCount} mod attive) → ${path.basename(coreRes.jarPath)}`
          )
        )
      } else {
        lunarCoreBuilder.writeConfigOnly(
          profileDir,
          mcVersion,
          mods,
          false,
          isPotatoConfig,
          isWeakOrMediocre
        )
      }

      // Ensure enabled procedural auto-mods are freshly packaged into this version profile
      if (fabricJson) {
        const activeRecipes = autoMods.filter((r) => r.enabled)
        for (const recipe of activeRecipes) {
          try {
            proceduralModBuilder.buildRecipeJar({ ...recipe, mcVersion }, profileDir)
          } catch (err) {
            hooks.onLog(
              makeLog('WARN', 'AutoMod', `Skip build ${recipe.name}: ${err instanceof Error ? err.message : 'errore'}`)
            )
          }
        }

        // Clean stale legacy AutoMod pack jars (obsidian-auto-obsidian_pack_*.jar)
        try {
          const modsFolder = path.join(profileDir, 'mods')
          if (fs.existsSync(modsFolder)) {
            for (const fName of fs.readdirSync(modsFolder)) {
              if (fName.startsWith('obsidian-auto-obsidian_pack_') && fName.endsWith('.jar')) {
                try {
                  fs.unlinkSync(path.join(modsFolder, fName))
                } catch {
                  // ignore locked file
                }
              }
            }
          }
        } catch {
          // ignore cleanup errors
        }

        // Inject Obsidian Social & Skins Fabric mod for Minecraft 26.x
        if (/^26\./.test(mcVersion)) {
          const socialCandidates = [
            path.join(process.resourcesPath, 'resources', 'mods', 'obsidian-social-26x.jar'),
            path.join(process.resourcesPath, 'mods', 'obsidian-social-26x.jar'),
            path.join(app.getAppPath(), 'resources', 'mods', 'obsidian-social-26x.jar')
          ]
          const srcSocialJar = socialCandidates.find((p) => fs.existsSync(p))
          if (srcSocialJar) {
            const destSocialJar = path.join(profileDir, 'mods', 'obsidian-managed-obsidian-social.jar')
            fs.copyFileSync(srcSocialJar, destSocialJar)
            hooks.onLog(
              makeLog(
                'SUCCESS',
                'ObsidianSocial',
                `Mod Social & Skin Server iniettata per ${mcVersion} (${path.basename(destSocialJar)})`
              )
            )
          } else {
            hooks.onLog(makeLog('WARN', 'ObsidianSocial', 'obsidian-social-26x.jar non trovato nel bundle risorse.'))
          }

          const leBasiCandidates = [
            path.join(process.resourcesPath, 'resources', 'mods', 'obsidian-le-basi-26x.jar'),
            path.join(process.resourcesPath, 'mods', 'obsidian-le-basi-26x.jar'),
            path.join(app.getAppPath(), 'resources', 'mods', 'obsidian-le-basi-26x.jar')
          ]
          const srcLeBasiJar = leBasiCandidates.find((p) => fs.existsSync(p))
          if (srcLeBasiJar) {
            const destLeBasiJar = path.join(profileDir, 'mods', 'obsidian-managed-obsidian-le-basi.jar')
            fs.copyFileSync(srcLeBasiJar, destLeBasiJar)
            hooks.onLog(
              makeLog(
                'SUCCESS',
                'ObsidianLeBasi',
                `Mod Dischi "Le Basi" iniettata per ${mcVersion} (${path.basename(destLeBasiJar)})`
              )
            )
          } else {
            hooks.onLog(makeLog('WARN', 'ObsidianLeBasi', 'obsidian-le-basi-26x.jar non trovato nel bundle risorse.'))
          }

          try {
            await ensureLeBasiMp3Conversion(profileDir, hooks.onLog)
          } catch (convErr) {
            hooks.onLog(
              makeLog(
                'WARN',
                'ObsidianLeBasi',
                `Conversione MP3 saltata (${convErr instanceof Error ? convErr.message : 'errore'}).`
              )
            )
          }
        }

        const validation = validateModsFolder(path.join(profileDir, 'mods'))
        for (const msg of validation.messages) {
          hooks.onLog(makeLog('WARN', 'ModValidator', msg))
        }
      }

      // Apply fluid options.txt tuning & FPS mod configurations (Sodium, Sodium Extra, EntityCulling, ImmediatelyFast, MoreCulling)
      const optionsOverrides: Record<string, string> = {}
      if (isNativeVulkanMcVersion(mcVersion) && hw.isIntegratedOnlyGpu) {
        optionsOverrides.preferredGraphicsBackend = '"opengl"'
      }
      applyFluidOptionsTxt(profileDir, profile, optionsOverrides)
      syncAutoTexturePack(profileDir, mods)
      writeFpsModConfigs(profileDir, profile)
      if (profile.fpsPreset === 'low-end-max') {
        hooks.onLog(
          makeLog(
            'INFO',
            'FPSOptimizer',
            'Modalità Potato PC Turbo attiva: applicata riduzione grafica massima per FPS estremi.'
          )
        )
      } else if (isWeakOrMediocre && (profile.fpsPreset === 'balanced-shaders' || activeIrisShaders)) {
        hooks.onLog(
          makeLog(
            'SUCCESS',
            'FPSOptimizer',
            'Auto-Tuning GPU mediocre/integrata attivo: RD 8, Sim 5, Ombre shader fluide, Blur GPU spento e mod pesanti rimosse.'
          )
        )
      } else {
        hooks.onLog(
          makeLog(
            'SUCCESS',
            'FPSOptimizer',
            'Boost FPS Zero-Compromessi attivo: ombre, shader, nuvole e impostazioni video intatte (Sodium, Lithium, C2ME, EntityCulling, ImmediatelyFast, BadOptimizations).'
          )
        )
      }

      // STEP 7: Build JVM & Game Arguments and spawn Minecraft!
      hooks.onProgress({
        stage: 'launching',
        message: `Avvio Client Minecraft ${mcVersion} in corso...`,
        percent: 95
      })

      const jvmPlan = buildOptimizedJvmArgs({
        ramMB: profile.ramMB,
        gcPreset: profile.gcPreset,
        fpsPreset: profile.fpsPreset,
        javaMajor: requiredJavaMajor,
        customJvmArgs: profile.customJvmArgs,
        hardwareBoostPlan: hwPlan,
        autoHardwareBoost: useAutoHwBoost
      })

      // Deduplicate classpath keeping Fabric libraries before vanilla so KnotClient/ASM resolves cleanly
      const sep = process.platform === 'win32' ? ';' : ':'
      const cpSet = new Set<string>()
      for (const p of fabricClasspath) cpSet.add(p)
      for (const p of vanillaAssets.classpathEntries) cpSet.add(p)
      cpSet.add(vanillaAssets.clientJarPath)
      const classpathStr = Array.from(cpSet).join(sep)

      const features: Record<string, boolean> = {
        is_demo_user: false,
        has_custom_resolution: true,
        has_quick_plays_support: false,
        is_quick_play_singleplayer: false,
        is_quick_play_multiplayer: Boolean(quickJoinServer && isModernQuickPlayVersion(mcVersion)),
        is_quick_play_realms: false
      }

      // Clamp launch window size to the primary display workArea so DPI scaling or <1080p screens never overflow/zoom on F11
      let safeWinW = Math.max(854, profile.resolutionWidth || 1280)
      let safeWinH = Math.max(480, profile.resolutionHeight || 720)
      try {
        const workArea = screen.getPrimaryDisplay().workAreaSize
        if (workArea.width > 0 && workArea.height > 0) {
          safeWinW = Math.min(safeWinW, Math.max(854, Math.floor(workArea.width * 0.92)))
          safeWinH = Math.min(safeWinH, Math.max(480, Math.floor(workArea.height * 0.90)))
        }
      } catch {
        // fallback to profile dimensions
      }

      const vars: Record<string, string> = {
        auth_player_name: account.username,
        version_name: fabricJson?.id ?? mcVersion,
        game_directory: profileDir,
        assets_root: vanillaAssets.assetsDir,
        assets_index_name: vanillaAssets.assetIndexId,
        auth_uuid: account.uuid.replace(/-/g, ''),
        auth_access_token: account.type === 'microsoft' ? account.accessToken : '0',
        clientid: 'obsidian-client',
        auth_xuid: account.xuid ?? '0',
        user_type: account.type === 'microsoft' ? 'msa' : 'legacy',
        version_type: 'Obsidian Client',
        natives_directory: vanillaAssets.nativesDir,
        launcher_name: 'ObsidianClient',
        launcher_version: '3.0.0',
        classpath: classpathStr,
        classpath_separator: sep,
        library_directory: path.join(gameDir, 'libraries'),
        resolution_width: String(safeWinW),
        resolution_height: String(safeWinH),
        quickPlayMultiplayer: quickJoinServer ? `${quickJoinServer.address}:${quickJoinServer.port}` : ''
      }

      const mainClass = fabricJson?.mainClass ?? vanillaAssets.versionJson.mainClass

      const gameArgs: string[] = []
      if (vanillaAssets.versionJson.arguments?.game) {
        gameArgs.push(...resolveArgList(vanillaAssets.versionJson.arguments.game, vars, features))
      } else if (vanillaAssets.versionJson.minecraftArguments) {
        gameArgs.push(
          ...vanillaAssets.versionJson.minecraftArguments
            .split(/\s+/)
            .map((tok) => substituteVars(tok, vars))
        )
      }

      if (fabricJson?.arguments?.game) {
        gameArgs.push(...resolveArgList(fabricJson.arguments.game, vars, features))
      }

      // Legacy Quick Join fallback for pre-1.20 versions
      if (quickJoinServer && !isModernQuickPlayVersion(mcVersion)) {
        gameArgs.push('--server', quickJoinServer.address, '--port', String(quickJoinServer.port))
      }

      const buildFullArgs = (plan: JvmOptimizationPlan): string[] => {
        const jvmArgs: string[] = [
          ...plan.args,
          `-Dobsidian.bridge.port=${liveBridgeServer.getPort()}`,
          `-Dobsidian.skin.server=http://127.0.0.1:${skinCapeServer.getPort()}`,
          `-Dobsidian.account.mode=${account.type}`,
          `-Dobsidian.mc.version=${mcVersion}`
        ]

        if (vanillaAssets.versionJson.arguments?.jvm) {
          const resolvedVanillaJvm = resolveArgList(vanillaAssets.versionJson.arguments.jvm, vars, features)
          for (const arg of resolvedVanillaJvm) {
            if (arg === '--enable-native-access=ALL-UNNAMED' && jvmArgs.includes(arg)) continue
            jvmArgs.push(arg)
          }
        } else {
          jvmArgs.push(`-Djava.library.path=${vanillaAssets.nativesDir}`, '-cp', classpathStr)
        }

        if (fabricJson?.arguments?.jvm) {
          jvmArgs.push(...resolveArgList(fabricJson.arguments.jvm, vars, features))
        }

        return [...jvmArgs, mainClass, ...gameArgs].filter((a) => a !== '')
      }

      const childEnv: NodeJS.ProcessEnv = {
        ...process.env,
        OBSIDIAN_BRIDGE_PORT: String(liveBridgeServer.getPort()),
        OBSIDIAN_SKIN_SERVER: `http://127.0.0.1:${skinCapeServer.getPort()}`
      }
      if (process.platform === 'win32') {
        // Avoid NVIDIA threaded optimization stalls & legacy shim overhead on OpenGL/Vulkan under Iris shaders
        childEnv.__GL_THREADED_OPTIMIZATIONS = '0'
        childEnv.SHIM_MCCOMPAT = '0x800000001'
      }
      // Strip global Java env overrides that frequently trigger "Error occurred during initialization of VM"
      delete childEnv._JAVA_OPTIONS
      delete childEnv.JAVA_TOOL_OPTIONS
      delete childEnv.JDK_JAVA_OPTIONS

      const spawnJvmProcess = (plan: JvmOptimizationPlan, isSafeRetry: boolean): number | undefined => {
        const finalArgs = buildFullArgs(plan)
        const spawnedAt = Date.now()

        hooks.onLog(
          makeLog(
            'SYSTEM',
            'JVMOptimizer',
            `GC: ${plan.gcLabel} • RAM: ${plan.effectiveRamMB} MB • MainClass: ${mainClass}${isSafeRetry ? ' [MODALITÀ SICURA]' : ''}`
          )
        )

        const child = spawn(javaExePath, finalArgs, {
          cwd: profileDir,
          windowsHide: false,
          env: childEnv
        })

        this.child = child
        this.activePid = child.pid ?? null

        // Pin Minecraft's Render & Vulkan submission threads onto High-Frequency P-Cores on 6+ thread systems
        if (this.activePid && hwPlan.processPriority === 'ABOVE_NORMAL') {
          try {
            os.setPriority(this.activePid, os.constants.priority.PRIORITY_ABOVE_NORMAL)
          } catch {
            // non-fatal if OS denies priority boost
          }
        }

        hooks.onProgress({
          stage: 'running',
          message: `IN GIOCO — Minecraft ${mcVersion}`,
          detail: `PID ${this.activePid} attivo • ${plan.gcLabel}`,
          percent: 100,
          pid: this.activePid ?? undefined
        })

        rpcManager.resetTimer()
        rpcManager
          .updatePresence(
            quickJoinServer ? `Su ${quickJoinServer.address}` : 'In gioco',
            `Minecraft ${mcVersion} • ${profile.loader === 'fabric' ? 'Fabric FPS+' : 'Vanilla'}`,
            mcVersion
          )
          .catch(() => {})

        const handleStream = (chunk: Buffer, isErr: boolean): void => {
          const lines = chunk.toString('utf8').split(/\r?\n/)
          for (const raw of lines) {
            const line = raw.trim()
            if (!line) continue
            this.recentOutput.push(line)
            if (this.recentOutput.length > 200) this.recentOutput.shift()

            let level: ConsoleLogEntry['level'] = isErr ? 'ERROR' : 'INFO'
            if (/\/FATAL\]|Exception in thread|CrashReport/i.test(line)) level = 'FATAL'
            else if (/\/ERROR\]|Error:/i.test(line)) level = 'ERROR'
            else if (/\/WARN\]/i.test(line)) level = 'WARN'
            else if (/\[Obsidian/i.test(line)) level = 'BRIDGE'

            hooks.onLog(makeLog(level, `MC-${mcVersion}`, line))

            if (/Failed to log in:\s*Invalid session/i.test(line)) {
              if (account.type === 'cracked') {
                hooks.onLog(
                  makeLog(
                    'WARN',
                    'ServerAuth',
                    `Il server ha rifiutato il nickname Cracked "${account.username}" (Invalid session): su server ibridi come CoralMC quel nickname e registrato come account Premium. Usa un nickname libero oppure accedi con Microsoft.`
                  )
                )
              } else {
                hooks.onLog(
                  makeLog(
                    'WARN',
                    'ServerAuth',
                    'Sessione Microsoft rifiutata dal server: prova a riaprire Gestione Account ed effettuare nuovamente il login Microsoft.'
                  )
                )
              }
            }
          }
        }

        child.stdout?.on('data', (chunk: Buffer) => handleStream(chunk, false))
        child.stderr?.on('data', (chunk: Buffer) => handleStream(chunk, true))

        child.on('error', (err) => {
          this.child = null
          this.activePid = null
          hooks.onLog(makeLog('FATAL', 'ProcessRunner', `Errore spawn processo Java: ${err.message}`))
          hooks.onProgress({
            stage: 'error',
            message: `Errore avvio Java: ${err.message}`,
            percent: 0
          })
          hooks.onExit(-1, null)
        })

        child.on('close', (code, signal) => {
          this.child = null
          this.activePid = null

          const uptimeMs = Date.now() - spawnedAt
          const joinedTail = this.recentOutput.join('\n')

          if (
            !isSafeRetry &&
            code !== null &&
            code !== 0 &&
            signal !== 'SIGTERM' &&
            signal !== 'SIGKILL' &&
            uptimeMs < 12000 &&
            VM_INIT_ERROR_RE.test(joinedTail)
          ) {
            hooks.onLog(
              makeLog(
                'WARN',
                'ProcessRunner',
                'Rilevato errore avvio JVM — riavvio automatico in Modalità Sicura (G1GC)...'
              )
            )
            this.recentOutput = []
            const safePlan = buildSafeModeJvmArgs(profile.ramMB, requiredJavaMajor)
            spawnJvmProcess(safePlan, true)
            return
          }

          hooks.onLog(
            makeLog(
              code === 0 ? 'SUCCESS' : 'WARN',
              'ProcessRunner',
              `Processo Minecraft terminato (exit code: ${code ?? 'null'}, signal: ${signal ?? 'none'}).`
            )
          )

          syncSharedProfileAfterExit(gameDir, profileDir)

          worldHostService.stopHosting()
          obsidianPresenceService.setLocalActivity('Nel Launcher', null)

          rpcManager
            .updatePresence('Nel menu principale', `Minecraft ${mcVersion} • Pronto al lancio`, mcVersion)
            .catch(() => {})

          if (code !== null && code !== 0 && signal !== 'SIGTERM' && signal !== 'SIGKILL') {
            const report = analyzeCrashLogs(code, this.recentOutput, mcVersion)
            try {
              report.doctorReport = scanProfileForIssues({
                profileDir,
                mcVersion,
                loader: profile.loader,
                ramMB: profile.ramMB,
                graphicsEngine: profile.graphicsEngine,
                tailLogs: this.recentOutput,
                exitCode: code,
                minMtimeMs: spawnedAt - 5000
              })
            } catch {
              // non-fatal diagnostic failure
            }
            hooks.onCrash(report)
          } else {
            try {
              const disc = scanProfileForIssues({
                profileDir,
                mcVersion,
                loader: profile.loader,
                ramMB: profile.ramMB,
                graphicsEngine: profile.graphicsEngine,
                minMtimeMs: spawnedAt
              })
              if (disc.hasIssue && disc.category === 'network-protocol') {
                hooks.onLog(
                  makeLog(
                    'WARN',
                    'CrashDoctor',
                    `Rilevata disconnessione di rete: ${disc.title}. Apri Console -> Smart Crash Doctor per riparare con 1 click.`
                  )
                )
              }
            } catch {
              // ignore
            }
          }

          hooks.onExit(code, signal)
        })

        return this.activePid ?? undefined
      }

      const spawnedPid = spawnJvmProcess(jvmPlan, false)
      return { success: true, pid: spawnedPid }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      hooks.onLog(makeLog('FATAL', 'Launcher', `Lancio fallito: ${msg}`))
      hooks.onProgress({
        stage: 'error',
        message: 'Errore durante la preparazione del lancio',
        detail: msg,
        percent: 0
      })
      return { success: false, error: msg }
    }
  }
}

export const processRunner = new ProcessRunner()
