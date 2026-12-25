import fs from 'fs'
import path from 'path'
import os from 'os'
import AdmZip from 'adm-zip'
import type {
  ClientProfile,
  CrashDoctorFixAction,
  CrashDoctorFixId,
  CrashDoctorReport,
  GraphicsEngine,
  LoaderType
} from '../../../src/types/client'
import { javaManager, inferRequiredJavaMajor } from './javaManager'
import { fabricInstaller } from './fabricInstaller'

interface IndexedMod {
  id: string
  version: string
  fileName: string
  filePath: string
}

function findNewestMatchingFile(
  dir: string,
  match: (fileName: string) => boolean
): { filePath: string; mtimeMs: number } | null {
  if (!fs.existsSync(dir)) return null
  let best: { filePath: string; mtimeMs: number } | null = null
  try {
    for (const name of fs.readdirSync(dir)) {
      if (!match(name)) continue
      const full = path.join(dir, name)
      try {
        const st = fs.statSync(full)
        if (!st.isFile()) continue
        if (!best || st.mtimeMs > best.mtimeMs) {
          best = { filePath: full, mtimeMs: st.mtimeMs }
        }
      } catch {
        // ignore
      }
    }
  } catch {
    return null
  }
  return best
}

function readTail(filePath: string, maxChars = 14000): string {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8')
    if (raw.length <= maxChars) return raw
    return raw.slice(raw.length - maxChars)
  } catch {
    return ''
  }
}

function indexInstalledMods(modsDir: string): IndexedMod[] {
  if (!fs.existsSync(modsDir)) return []
  const list: IndexedMod[] = []
  for (const name of fs.readdirSync(modsDir)) {
    if (!name.endsWith('.jar')) continue
    const full = path.join(modsDir, name)
    try {
      if (!fs.statSync(full).isFile()) continue
      const zip = new AdmZip(full)
      const entry = zip.getEntry('fabric.mod.json')
      if (!entry) continue
      const raw = entry.getData().toString('utf8').replace(/^\uFEFF/, '')
      const json = JSON.parse(raw) as { id?: string; version?: string }
      if (json.id) {
        list.push({
          id: json.id.toLowerCase(),
          version: String(json.version ?? ''),
          fileName: name,
          filePath: full
        })
      }
    } catch {
      // ignore corrupt zip during scan
    }
  }
  return list
}

function extractExcerpt(text: string, pattern: RegExp, maxLines = 18): string {
  const lines = text.split(/\r?\n/)
  const idx = lines.findIndex((l) => pattern.test(l))
  if (idx === -1) {
    return lines.slice(0, maxLines).join('\n').trim()
  }
  const start = Math.max(0, idx - 2)
  return lines.slice(start, start + maxLines).join('\n').trim()
}

function findViaFabricPlusJars(modsDir: string): string[] {
  if (!fs.existsSync(modsDir)) return []
  return fs
    .readdirSync(modsDir)
    .filter((n) => /(viafabricplus|viaversion)/i.test(n) && /\.(jar|jar\.disabled)$/i.test(n))
    .map((n) => path.join(modsDir, n))
}

function detectOffendingModFromText(
  text: string,
  indexedMods: IndexedMod[]
): IndexedMod | undefined {
  const protectedIds = new Set(['minecraft', 'fabricloader', 'fabric-api', 'java', 'obsidian_social', 'obsidian_lunar_core'])
  const candidates = indexedMods.filter((m) => !protectedIds.has(m.id))

  // 1. Mixin error: "from mod <modId>"
  const mixinMatches = Array.from(text.matchAll(/from mod\s+([a-z0-9_-]+)/gi))
  for (const m of mixinMatches) {
    const modId = m[1].toLowerCase()
    const hit = candidates.find((c) => c.id === modId)
    if (hit) return hit
  }

  // 2. Fabric incompatible mod / ModResolutionException lines
  const resMatches = Array.from(text.matchAll(/Mod\s+'([^']+)'\s+\(([^)]+)\)/gi))
  for (const m of resMatches) {
    const modId = m[2].toLowerCase()
    const hit = candidates.find((c) => c.id === modId)
    if (hit) return hit
  }

  // 3. Stacktrace mentions a jar name directly
  for (const c of candidates) {
    const cleanSlug = c.id.replace(/[-_]/g, '')
    if (cleanSlug.length >= 4) {
      const re = new RegExp(`\\b${c.id.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i')
      if (re.test(text) && /exception|error|crash|mixin|incompatible|failed/i.test(text)) {
        return c
      }
    }
  }

  return undefined
}

export function scanProfileForIssues(params: {
  profileDir: string
  mcVersion: string
  loader: LoaderType
  ramMB: number
  graphicsEngine?: GraphicsEngine
  tailLogs?: string[]
  exitCode?: number
  minMtimeMs?: number
}): CrashDoctorReport {
  const { profileDir, mcVersion, ramMB, tailLogs = [], minMtimeMs = 0 } = params
  const modsDir = path.join(profileDir, 'mods')
  const indexedMods = indexInstalledMods(modsDir)
  const viaJars = findViaFabricPlusJars(modsDir)

  const latestCrash = findNewestMatchingFile(
    path.join(profileDir, 'crash-reports'),
    (n) => /^crash-.*\.txt$/i.test(n)
  )
  const latestHsErr = findNewestMatchingFile(
    profileDir,
    (n) => /^hs_err_pid.*\.log$/i.test(n)
  )
  const latestDisconnect = findNewestMatchingFile(
    path.join(profileDir, 'debug'),
    (n) => /^disconnect-.*\.txt$/i.test(n)
  )
  const latestLogPath = path.join(profileDir, 'logs', 'latest.log')

  const sources: { label: string; filePath?: string; mtimeMs: number; content: string }[] = []
  if (tailLogs.length > 0) {
    sources.push({ label: 'Console Live', mtimeMs: Date.now(), content: tailLogs.join('\n') })
  }
  if (latestCrash && latestCrash.mtimeMs >= minMtimeMs) {
    sources.push({
      label: path.basename(latestCrash.filePath),
      filePath: latestCrash.filePath,
      mtimeMs: latestCrash.mtimeMs,
      content: readTail(latestCrash.filePath, 16000)
    })
  }
  if (latestHsErr && latestHsErr.mtimeMs >= minMtimeMs) {
    sources.push({
      label: path.basename(latestHsErr.filePath),
      filePath: latestHsErr.filePath,
      mtimeMs: latestHsErr.mtimeMs,
      content: readTail(latestHsErr.filePath, 16000)
    })
  }
  if (latestDisconnect && latestDisconnect.mtimeMs >= minMtimeMs) {
    sources.push({
      label: path.basename(latestDisconnect.filePath),
      filePath: latestDisconnect.filePath,
      mtimeMs: latestDisconnect.mtimeMs,
      content: readTail(latestDisconnect.filePath, 12000)
    })
  }
  if (fs.existsSync(latestLogPath)) {
    const st = fs.statSync(latestLogPath)
    if (st.mtimeMs >= minMtimeMs) {
      sources.push({
        label: 'latest.log',
        filePath: latestLogPath,
        mtimeMs: st.mtimeMs,
        content: readTail(latestLogPath, 14000)
      })
    }
  }

  // Prefer newest critical file when analyzing
  sources.sort((a, b) => b.mtimeMs - a.mtimeMs)
  const combined = sources.map((s) => s.content).join('\n\n')
  const primary = sources[0]

  // 0. Check obsolete ViaFabricPlus presence immediately
  const hasViaIssue =
    viaJars.length > 0 || /ViaDecodeHandler|ViaEncodeHandler|viafabricplus/i.test(combined)

  // 1. Network Protocol Error / Registry Unbound Values (CoralMC / Proxy)
  if (/Unbound values in registry|Network Protocol Error|ViaDecodeHandler|Registry Loading/i.test(combined)) {
    const discSource = sources.find((s) => /disconnect-|Network Protocol|Unbound values/i.test(s.label + s.content)) ?? primary
    const fixes: CrashDoctorFixAction[] = []
    if (viaJars.length > 0) {
      fixes.push({
        id: 'remove-viafabricplus',
        label: 'Rimuovi ViaFabricPlus Obsoleto',
        description: `Elimina ${viaJars.length} file ViaFabricPlus/ViaVersion che interferiscono con proxy come CoralMC.`,
        recommended: true
      })
    }
    fixes.push({
      id: 'repair-fabric-java',
      label: 'Aggiorna Stack Rete & Dipendenze',
      description: 'Verifica Fabric, librerie e patch anti-disconnect per server proxy (CoralMC, Hypixel, Velocity).',
      recommended: viaJars.length === 0
    })
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'network-protocol',
      severity: 'warning',
      title: 'Errore Protocollo Server / Registry Proxy',
      summary: 'Il server ha inviato registry incompleti o ViaFabricPlus ha interrotto il pacchetto di login.',
      probableCause: hasViaIssue
        ? 'Rilevato ViaFabricPlus residuo o pacchetti ViaVersion che interferiscono con i server multi-versione come CoralMC.'
        : 'Un proxy server-side (es. CoralMC) ha inviato tag/registry parziali incompatibili con il vecchio fallback.',
      sourceFile: discSource?.filePath,
      excerpt: extractExcerpt(
        discSource?.content ?? combined,
        /Unbound values|Registry Loading|ViaDecodeHandler|Network Protocol/i
      ),
      fixes
    }
  }

  // 2. GPU / Vulkan / GLFW / Driver crash
  if (
    /nvoglv64|igxelpicd64|atio6axx|vkCreate|VK_ERROR|GLFW_API_UNAVAILABLE|EXCEPTION_ACCESS_VIOLATION|OpenGL|Shader compilation failed|Pixel format not accelerated/i.test(
      combined
    )
  ) {
    const fixes: CrashDoctorFixAction[] = [
      {
        id: 'switch-opengl',
        label: 'Passa a OpenGL Sicuro',
        description: 'Disattiva VulkanMod/Vulkan Nativo e ripristina OpenGL + Sodium per evitare crash driver GPU.',
        recommended: true
      },
      {
        id: 'reset-fps-configs',
        label: 'Ripristina Config Video/Mod',
        description: 'Rigenera sodium-options.json, immediatelyfast.json, exordium.json e moreculling.toml puliti.'
      },
      {
        id: 'clean-natives',
        label: 'Pulisci Natives LWJGL/GLFW',
        description: 'Elimina librerie native estratte corrotte per forzarne la rigenerazione al prossimo avvio.'
      }
    ]
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'gpu-vulkan',
      severity: 'critical',
      title: 'Crash Driver GPU / Vulkan / OpenGL',
      summary: 'Il driver grafico o il backend Vulkan/GLFW ha provocato un arresto anomalo.',
      probableCause:
        'Incompatibilità driver video con Vulkan o opzioni grafiche Sodium/Iris corrotte.',
      sourceFile: primary?.filePath,
      excerpt: extractExcerpt(
        combined,
        /nvoglv64|igxelpicd64|atio6axx|VK_ERROR|GLFW|EXCEPTION_ACCESS_VIOLATION|Pixel format/i
      ),
      fixes
    }
  }

  // 3. OutOfMemory / JVM initialization errors
  if (
    /OutOfMemoryError|Could not reserve enough space|Could not create the Java Virtual Machine|Error occurred during initialization of VM|Unrecognized VM option|Initial heap size/i.test(
      combined
    )
  ) {
    const totalMB = Math.floor(os.totalmem() / 1024 / 1024)
    const safeRam = Math.min(4096, Math.max(2048, Math.floor(totalMB * 0.45 / 256) * 256))
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'memory-jvm',
      severity: 'critical',
      title: 'Errore Memoria RAM o Parametri JVM',
      summary: `La JVM non è riuscita ad allocare ${ramMB} MB o ha incontrato un flag GC non supportato.`,
      probableCause:
        'Memoria libera insufficiente su Windows oppure flag Garbage Collector incompatibile con questa build di Java.',
      sourceFile: primary?.filePath,
      excerpt: extractExcerpt(
        combined,
        /OutOfMemoryError|Could not reserve|Unrecognized VM|initialization of VM/i
      ),
      fixes: [
        {
          id: 'tune-ram',
          label: `Ottimizza RAM a ${safeRam} MB + G1GC`,
          description: `Imposta la RAM su ${safeRam} MB e passa al Garbage Collector G1GC universale ad alta stabilità.`,
          recommended: true
        }
      ]
    }
  }

  // 4. Java version mismatch
  if (/UnsupportedClassVersionError|class file version \d+/i.test(combined)) {
    const reqJava = inferRequiredJavaMajor(mcVersion)
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'java-mismatch',
      severity: 'critical',
      title: 'Versione Java Incompatibile',
      summary: `Minecraft ${mcVersion} richiede Java ${reqJava}.`,
      probableCause: 'Il runtime Java locale è obsoleto o danneggiato per la versione selezionata.',
      sourceFile: primary?.filePath,
      excerpt: extractExcerpt(combined, /UnsupportedClassVersionError|class file version/i),
      fixes: [
        {
          id: 'repair-fabric-java',
          label: `Ripara Java ${reqJava} & Fabric`,
          description: `Verifica o reinstalla Eclipse Temurin Java ${reqJava} e i file del loader Fabric.`,
          recommended: true
        }
      ]
    }
  }

  // 5. Mod / Mixin conflict
  if (
    /ModResolutionException|Incompatible mods found|MixinApplyError|MixinTransformerError|NoSuchMethodError|IncompatibleClassChangeError|ClassNotFoundException|NoClassDefFoundError/i.test(
      combined
    )
  ) {
    const offender = detectOffendingModFromText(combined, indexedMods)
    const fixes: CrashDoctorFixAction[] = []
    if (offender) {
      fixes.push({
        id: 'quarantine-mod',
        label: `Disattiva Mod "${offender.id}"`,
        description: `Sposta ${offender.fileName} in quarantena (.disabled) senza cancellarla.`,
        recommended: true,
        targetFilePath: offender.filePath
      })
    }
    if (viaJars.length > 0) {
      fixes.push({
        id: 'remove-viafabricplus',
        label: 'Rimuovi ViaFabricPlus Obsoleto',
        description: 'Elimina i JAR residui di ViaFabricPlus dalla cartella mods.'
      })
    }
    fixes.push({
      id: 'reset-fps-configs',
      label: 'Ripristina Config Mod FPS',
      description: 'Rigenera configurazioni sicure per Sodium, ImmediatelyFast, Exordium e MoreCulling.'
    })
    fixes.push({
      id: 'repair-fabric-java',
      label: 'Verifica Fabric & Dipendenze',
      description: 'Ripara Fabric Loader e librerie di avvio.'
    })
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'mod-conflict',
      severity: 'critical',
      title: offender
        ? `Conflitto Mod/Mixin rilevato: ${offender.id}`
        : 'Conflitto Mod o Mixin Fabric',
      summary: offender
        ? `La mod ${offender.fileName} ha generato un errore di caricamento o compatibilità.`
        : 'Una o più mod Fabric non sono compatibili con questa versione di Minecraft.',
      probableCause:
        'Versione mod errata, dipendenza mancante o Mixin incompatibile dopo un aggiornamento.',
      sourceFile: primary?.filePath,
      excerpt: extractExcerpt(
        combined,
        /ModResolutionException|Incompatible mods|MixinApplyError|MixinTransformerError|NoSuchMethodError|ClassNotFoundException/i
      ),
      offendingMod: offender
        ? {
            modId: offender.id,
            fileName: offender.fileName,
            filePath: offender.filePath,
            version: offender.version
          }
        : undefined,
      fixes
    }
  }

  // 6. Corrupt natives / LWJGL
  if (/UnsatisfiedLinkError|lwjgl|natives|Failed to locate library/i.test(combined)) {
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'natives-assets',
      severity: 'warning',
      title: 'Librerie Native Corrotte o Mancanti',
      summary: 'Alcune DLL native di LWJGL/OpenAL non possono essere caricate.',
      probableCause: 'Antivirus o chiusura forzata durante l’estrazione delle librerie native.',
      sourceFile: primary?.filePath,
      excerpt: extractExcerpt(combined, /UnsatisfiedLinkError|Failed to locate library|natives/i),
      fixes: [
        {
          id: 'clean-natives',
          label: 'Pulisci & Rigenera Natives',
          description: 'Svuota la cartella natives così verrà ricostruita pulita al prossimo avvio.',
          recommended: true
        },
        {
          id: 'repair-fabric-java',
          label: 'Verifica Java & Fabric',
          description: 'Controlla integrità del runtime Java e del profilo Fabric.'
        }
      ]
    }
  }

  // 7. Generic non-zero crash or stale ViaFabricPlus warning
  if (params.exitCode && params.exitCode !== 0) {
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'unknown',
      severity: 'warning',
      title: `Crash imprevisto (Exit Code ${params.exitCode})`,
      summary: 'Il gioco si è chiuso con un errore non standard.',
      probableCause: 'Verifica l’estratto del log o esegui una pulizia delle configurazioni FPS e natives.',
      sourceFile: primary?.filePath,
      excerpt: extractExcerpt(combined, /ERROR|FATAL|Exception|Crash/i),
      fixes: [
        ...(viaJars.length > 0
          ? [
              {
                id: 'remove-viafabricplus' as CrashDoctorFixId,
                label: 'Rimuovi ViaFabricPlus Obsoleto',
                description: 'Rimuove i JAR residui ViaFabricPlus che causano instabilità.',
                recommended: true
              }
            ]
          : []),
        {
          id: 'reset-fps-configs',
          label: 'Ripristina Config FPS',
          description: 'Rigenera configurazioni sicure per tutte le mod di ottimizzazione.',
          recommended: viaJars.length === 0
        },
        {
          id: 'clean-natives',
          label: 'Pulisci Natives',
          description: 'Forza il riscaricamento pulito delle librerie native.'
        },
        {
          id: 'repair-fabric-java',
          label: 'Ripara Java & Fabric',
          description: 'Controlla Java e Fabric Loader.'
        }
      ]
    }
  }

  if (viaJars.length > 0) {
    return {
      scannedAt: Date.now(),
      hasIssue: true,
      category: 'network-protocol',
      severity: 'warning',
      title: 'ViaFabricPlus Obsoleto Rilevato',
      summary: `Trovati ${viaJars.length} file ViaFabricPlus residui nel profilo.`,
      probableCause:
        'In Obsidian 6.0.0 ViaFabricPlus è stato rimosso perché rallenta la rete e può provocare errori su server grandi come CoralMC.',
      excerpt: viaJars.map((p) => path.basename(p)).join('\n'),
      fixes: [
        {
          id: 'remove-viafabricplus',
          label: 'Rimuovi Subito ViaFabricPlus',
          description: 'Elimina i file residui in modo sicuro dal profilo corrente.',
          recommended: true
        }
      ]
    }
  }

  return {
    scannedAt: Date.now(),
    hasIssue: false,
    category: 'healthy',
    severity: 'ok',
    title: 'Nessun problema rilevato',
    summary: `Il profilo Minecraft ${mcVersion} è pulito e pronto all’avvio.`,
    probableCause: 'Java, natives, mod e configurazioni non mostrano crash recenti.',
    excerpt: 'Stato sistema: OK • Nessun crash report o disconnect anomalo attivo.',
    fixes: []
  }
}

export async function applyDoctorFix(params: {
  fixId: CrashDoctorFixId
  profileDir: string
  mcVersion: string
  loader: LoaderType
  offendingFilePath?: string
}): Promise<{ success: boolean; actions: string[]; profilePatch?: Partial<ClientProfile> }> {
  const actions: string[] = []
  const modsDir = path.join(params.profileDir, 'mods')

  try {
    switch (params.fixId) {
      case 'quarantine-mod': {
        if (!params.offendingFilePath || !fs.existsSync(params.offendingFilePath)) {
          return { success: false, actions: ['File mod da mettere in quarantena non trovato.'] }
        }
        const safeModsDir = path.resolve(modsDir)
        const target = path.resolve(params.offendingFilePath)
        if (!target.startsWith(safeModsDir)) {
          return { success: false, actions: ['Percorso mod non valido.'] }
        }
        const dest = target.endsWith('.disabled') ? target : `${target}.disabled`
        if (fs.existsSync(dest) && dest !== target) fs.unlinkSync(dest)
        fs.renameSync(target, dest)
        actions.push(`Mod messa in quarantena: ${path.basename(target)} -> ${path.basename(dest)}`)
        return { success: true, actions }
      }

      case 'remove-viafabricplus': {
        const jars = findViaFabricPlusJars(modsDir)
        for (const p of jars) {
          fs.unlinkSync(p)
          actions.push(`Rimosso JAR obsoleto: ${path.basename(p)}`)
        }
        if (jars.length === 0) actions.push('Nessun file ViaFabricPlus residuo trovato.')
        return { success: true, actions }
      }

      case 'switch-opengl': {
        if (fs.existsSync(modsDir)) {
          for (const name of fs.readdirSync(modsDir)) {
            if (/vulkanmod/i.test(name) && name.endsWith('.jar')) {
              const p = path.join(modsDir, name)
              fs.renameSync(p, `${p}.disabled`)
              actions.push(`Disattivato ${name} per sicurezza OpenGL.`)
            }
          }
        }
        const optionsPath = path.join(params.profileDir, 'options.txt')
        if (fs.existsSync(optionsPath)) {
          let txt = fs.readFileSync(optionsPath, 'utf-8')
          if (/^preferredGraphicsBackend:/m.test(txt)) {
            txt = txt.replace(/^preferredGraphicsBackend:.*$/m, 'preferredGraphicsBackend:"opengl"')
          } else {
            txt = `${txt.trimEnd()}\npreferredGraphicsBackend:"opengl"\n`
          }
          fs.writeFileSync(optionsPath, txt, 'utf-8')
          actions.push('Backend grafico forzato su OpenGL in options.txt.')
        }
        return {
          success: true,
          actions,
          profilePatch: { graphicsEngine: 'opengl-sodium' }
        }
      }

      case 'tune-ram': {
        const totalMB = Math.floor(os.totalmem() / 1024 / 1024)
        const safeRam = Math.min(4096, Math.max(2048, Math.floor((totalMB * 0.45) / 256) * 256))
        actions.push(`Memoria JVM ottimizzata a ${safeRam} MB con Garbage Collector G1GC universale.`)
        return {
          success: true,
          actions,
          profilePatch: { ramMB: safeRam, gcPreset: 'g1gc-lunar' }
        }
      }

      case 'clean-natives': {
        const nativesDir = path.join(params.profileDir, 'natives')
        if (fs.existsSync(nativesDir)) {
          fs.rmSync(nativesDir, { recursive: true, force: true })
          actions.push('Cartella natives rimossa: verrà ricostruita pulita al prossimo lancio.')
        } else {
          actions.push('Nessuna cartella natives corrotta presente.')
        }
        return { success: true, actions }
      }

      case 'reset-fps-configs': {
        const cfgDir = path.join(params.profileDir, 'config')
        const targets = [
          'sodium-options.json',
          'sodium-extra-options.json',
          'immediatelyfast.json',
          'entityculling.json',
          'moreculling.toml',
          'exordium.json',
          'enhancedblockentities.json',
          'modernfix-mixins.properties'
        ]
        for (const t of targets) {
          const fp = path.join(cfgDir, t)
          if (fs.existsSync(fp)) {
            fs.unlinkSync(fp)
            actions.push(`Ripristinato config/${t}`)
          }
        }
        if (actions.length === 0) actions.push('Configurazioni FPS già pulite (verranno rigenerate al lancio).')
        return { success: true, actions }
      }

      case 'repair-fabric-java': {
        const rootGameDir = path.resolve(params.profileDir, '..', '..')
        const reqJava = inferRequiredJavaMajor(params.mcVersion)
        const javaExePath = await javaManager.ensureJava(rootGameDir, reqJava)
        actions.push(`Java ${reqJava} verificato: ${path.basename(javaExePath)}`)
        if (params.loader === 'fabric') {
          const fabricRes = await fabricInstaller.ensureFabricInstalled(rootGameDir, params.mcVersion)
          actions.push(
            fabricRes.installed
              ? `Fabric Loader ${fabricRes.loaderVersion} verificato per Minecraft ${params.mcVersion}`
              : `Fabric non disponibile per ${params.mcVersion}, fallback sicuro.`
          )
        }
        return { success: true, actions }
      }
    }
  } catch (err) {
    return {
      success: false,
      actions: [`Errore durante il fix: ${err instanceof Error ? err.message : String(err)}`]
    }
  }
}
