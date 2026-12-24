import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import axios from 'axios'
import type {
  FpsPreset,
  GraphicsEngine,
  InstalledAddon,
  ModConfig,
  ModrinthSearchResult
} from '../../../src/types/client'

const MODRINTH_API = 'https://api.modrinth.com/v2'
const HEADERS = { 'User-Agent': 'ObsidianClient/2.7.3 (obsidian-minecraft-launcher)' }
export const MANAGED_PREFIX = 'obsidian-managed-'

interface ModrinthVersionFile {
  hashes: { sha512?: string; sha1?: string }
  url: string
  filename: string
  primary: boolean
  size: number
}

export interface ModrinthDependency {
  version_id: string | null
  project_id: string | null
  dependency_type: 'required' | 'optional' | 'incompatible' | 'embedded'
}

export interface ModrinthVersionEntry {
  id: string
  project_id: string
  name: string
  version_number: string
  version_type?: 'release' | 'beta' | 'alpha'
  game_versions: string[]
  loaders: string[]
  files: ModrinthVersionFile[]
  dependencies?: ModrinthDependency[]
}

const FPS_STACK_SLUGS: { modId: string; slugs: string[] }[] = [
  { modId: 'perf-fabric-core', slugs: ['fabric-api', 'modmenu', 'cloth-config'] },
  { modId: 'perf-sodium', slugs: ['sodium'] },
  { modId: 'perf-lithium', slugs: ['lithium'] },
  { modId: 'perf-ferritecore', slugs: ['ferrite-core'] },
  { modId: 'perf-entityculling', slugs: ['entityculling'] },
  { modId: 'perf-immediatelyfast', slugs: ['immediatelyfast'] },
  { modId: 'perf-dynamicfps', slugs: ['dynamic-fps'] },
  { modId: 'perf-badoptimizations', slugs: ['badoptimizations'] },
  { modId: 'perf-sodium-extra', slugs: ['sodium-extra', 'reeses-sodium-options'] },
  { modId: 'perf-moreculling', slugs: ['moreculling'] },
  { modId: 'perf-krypton', slugs: ['krypton'] },
  { modId: 'perf-c2me', slugs: ['c2me-fabric'] },
  { modId: 'perf-noisium', slugs: ['noisium'] },
  { modId: 'perf-iris', slugs: ['iris'] },
  { modId: 'perf-continuity', slugs: ['continuity'] }
]

export const FEATURE_MOD_SLUGS: { modIds: string[]; slugs: string[] }[] = [
  { modIds: ['3d-skin-layers'], slugs: ['3dskinlayers'] }
]

const POTATO_HEAVY_SLUGS = new Set([
  'iris',
  'continuity',
  '3dskinlayers',
  'entitytexturefeatures',
  'entity-model-features',
  'lambdynamiclights',
  'xaeros-world-map',
  'c2me-fabric'
])
const LOW_SPEC_NO_SHADER_HEAVY_SLUGS = new Set([
  'lambdynamiclights',
  'entitytexturefeatures',
  'entity-model-features',
  'continuity'
])
const MEDIOCRE_HEAVY_SLUGS = new Set([
  'continuity',
  'c2me-fabric',
  'xaeros-world-map',
  '3dskinlayers',
  'lambdynamiclights',
  'entitytexturefeatures',
  'entity-model-features'
])
export const VULKAN_INCOMPATIBLE_SLUGS = new Set([
  'sodium',
  'sodium-extra',
  'reeses-sodium-options',
  'iris',
  'immediatelyfast',
  'moreculling',
  'continuity',
  'indium',
  '3dskinlayers'
])

export function computeManagedRootSlugs(
  mods: ModConfig[],
  opts: {
    fpsStack: boolean
    featureMods: boolean
    fpsPreset?: FpsPreset
    hasShaders?: boolean
    graphicsEngine?: GraphicsEngine
    enableWorldHost?: boolean
    autoOptifine?: boolean
    isLowSpecHardware?: boolean
  }
): string[] {
  const enabledMap = new Map(mods.map((m) => [m.id, m.enabled]))
  const roots: string[] = []
  const isVulkan = opts.graphicsEngine === 'vulkan'
  const isPotatoPreset = opts.fpsPreset === 'low-end-max'
  const shadersMode = !isVulkan && opts.fpsPreset === 'balanced-shaders'

  if (opts.fpsStack) {
    if (isVulkan) {
      roots.push('vulkanmod')
    }
    for (const item of FPS_STACK_SLUGS) {
      if (
        (item.modId === 'perf-iris' || item.modId === 'perf-continuity') &&
        !shadersMode &&
        !opts.hasShaders &&
        (isPotatoPreset || enabledMap.get(item.modId) !== true)
      ) {
        continue
      }
      const enabled = shadersMode && (item.modId === 'perf-iris' || item.modId === 'perf-continuity')
        ? true
        : (enabledMap.get(item.modId) ?? true)
      if (enabled) {
        for (const slug of item.slugs) {
          if (isVulkan && VULKAN_INCOMPATIBLE_SLUGS.has(slug)) continue
          if (isPotatoPreset && POTATO_HEAVY_SLUGS.has(slug) && !(slug === 'iris' && opts.hasShaders)) continue
          roots.push(slug)
        }
      }
    }
  }

  if (opts.featureMods) {
    for (const item of FEATURE_MOD_SLUGS) {
      if (item.modIds.some((id) => enabledMap.get(id) === true)) {
        for (const slug of item.slugs) {
          if (isVulkan && VULKAN_INCOMPATIBLE_SLUGS.has(slug)) continue
          if (slug === '3dskinlayers' && (isPotatoPreset || shadersMode || opts.hasShaders)) continue
          if (isPotatoPreset && POTATO_HEAVY_SLUGS.has(slug)) continue
          roots.push(slug)
        }
      }
    }

    // Xaero's Minimap HD & World Map (default minimap engine unless user explicitly chose 'obsidian' or disabled it)
    const minimapMod = mods.find((m) => m.id === 'minimap-xaero')
    const minimapEnabled = minimapMod ? minimapMod.enabled : true
    const minimapEngine = typeof minimapMod?.settings?.engine === 'string' ? minimapMod.settings.engine : 'xaero'
    if (minimapEnabled && minimapEngine !== 'obsidian') {
      roots.push('xaeros-minimap')
      if (!isPotatoPreset && !opts.isLowSpecHardware && minimapMod?.settings?.includeWorldMap !== false) {
        roots.push('xaeros-world-map')
      }
    }
  }

  if (!isVulkan && (shadersMode || opts.hasShaders)) {
    if (!roots.includes('iris')) roots.push('iris')
    if (shadersMode && !opts.isLowSpecHardware && !roots.includes('continuity')) {
      roots.push('continuity')
    }
  }

  // Auto-OptiFine: opt-in 1-click Fabric OptiFine parity stack (skipped on Vulkan & Potato PC Turbo)
  if (opts.autoOptifine && !isVulkan && !isPotatoPreset) {
    for (const optiSlug of [
      'iris',
      'entitytexturefeatures',
      'entity-model-features',
      'lambdynamiclights',
      'continuity'
    ]) {
      if (opts.isLowSpecHardware && !shadersMode && !opts.hasShaders && LOW_SPEC_NO_SHADER_HEAVY_SLUGS.has(optiSlug)) {
        continue
      }
      if (opts.isLowSpecHardware && MEDIOCRE_HEAVY_SLUGS.has(optiSlug)) {
        continue
      }
      if (!roots.includes(optiSlug)) roots.push(optiSlug)
    }
  }

  if (opts.enableWorldHost !== false) {
    roots.push('e4mc')
  }

  roots.push('customskinloader')
  roots.push('viafabricplus')

  // Final safety pass: never leave heavy dynamic lighting/entity-model/chunk-thread mods on
  // Potato PC Turbo or mediocre/integrated GPUs (even when Shader & Qualita is selected — Iris stays!)
  return Array.from(new Set(roots)).filter((slug) => {
    if (isPotatoPreset && POTATO_HEAVY_SLUGS.has(slug) && !(slug === 'iris' && opts.hasShaders)) {
      return false
    }
    if (opts.isLowSpecHardware && MEDIOCRE_HEAVY_SLUGS.has(slug)) {
      return false
    }
    if (
      opts.isLowSpecHardware &&
      !shadersMode &&
      !opts.hasShaders &&
      LOW_SPEC_NO_SHADER_HEAVY_SLUGS.has(slug)
    ) {
      return false
    }
    return true
  })
}

async function verifySha512(filePath: string, expected?: string): Promise<boolean> {
  if (!fs.existsSync(filePath)) return false
  if (!expected) return fs.statSync(filePath).size > 0
  return new Promise((resolve) => {
    const hash = crypto.createHash('sha512')
    const stream = fs.createReadStream(filePath)
    stream.on('data', (d) => hash.update(d))
    stream.on('end', () => resolve(hash.digest('hex').toLowerCase() === expected.toLowerCase()))
    stream.on('error', () => resolve(false))
  })
}

class FpsBoostDownloader {
  public async fetchVersionById(id: string): Promise<ModrinthVersionEntry | null> {
    try {
      const res = await axios.get<ModrinthVersionEntry>(
        `${MODRINTH_API}/version/${encodeURIComponent(id)}`,
        { headers: HEADERS, timeout: 12000 }
      )
      return res.data ?? null
    } catch {
      return null
    }
  }

  /**
   * Resolves the best compatible Modrinth version for a given slug/project_id, projectType and mcVersion (e.g. 26.3).
   */
  public async fetchCompatibleVersion(
    slug: string,
    mcVersion: string,
    projectType: 'mod' | 'shader' | 'resourcepack' = 'mod'
  ): Promise<ModrinthVersionEntry | null> {
    try {
      const params: Record<string, string> = {
        game_versions: JSON.stringify([mcVersion])
      }
      if (projectType === 'mod') {
        params.loaders = JSON.stringify(['fabric'])
      } else if (projectType === 'shader') {
        params.loaders = JSON.stringify(['iris', 'optifine'])
      }

      const res = await axios.get<ModrinthVersionEntry[]>(
        `${MODRINTH_API}/project/${encodeURIComponent(slug)}/version`,
        { params, headers: HEADERS, timeout: 12000 }
      )

      if (Array.isArray(res.data) && res.data.length > 0) {
        const stable = res.data.find((v) => v.version_type === 'release')
        const beta = res.data.find((v) => v.version_type === 'beta')
        return stable ?? beta ?? res.data[0]
      }

      // Fallback for shaders/resourcepacks which work across adjacent versions
      if (projectType !== 'mod') {
        const broadRes = await axios.get<ModrinthVersionEntry[]>(
          `${MODRINTH_API}/project/${encodeURIComponent(slug)}/version`,
          { headers: HEADERS, timeout: 12000 }
        )
        return broadRes.data?.[0] ?? null
      }

      return null
    } catch {
      return null
    }
  }

  private async resolveWithDependencies(
    rootSlugs: string[],
    mcVersion: string
  ): Promise<{ resolved: Map<string, ModrinthVersionEntry>; skipped: string[]; labelByProject: Map<string, string> }> {
    const resolved = new Map<string, ModrinthVersionEntry>()
    const labelByProject = new Map<string, string>()
    const skipped: string[] = []
    const versionCache = new Map<string, ModrinthVersionEntry | null>()
    const projectCache = new Map<string, ModrinthVersionEntry | null>()

    const getVersionCached = async (id: string): Promise<ModrinthVersionEntry | null> => {
      if (!versionCache.has(id)) {
        versionCache.set(id, await this.fetchVersionById(id))
      }
      return versionCache.get(id) ?? null
    }

    const getProjectCached = async (slugOrId: string): Promise<ModrinthVersionEntry | null> => {
      if (!projectCache.has(slugOrId)) {
        projectCache.set(slugOrId, await this.fetchCompatibleVersion(slugOrId, mcVersion, 'mod'))
      }
      return projectCache.get(slugOrId) ?? null
    }

    // 1. Resolve root slugs
    for (const slug of rootSlugs) {
      const ver = await getProjectCached(slug)
      if (!ver) {
        skipped.push(`${slug} (nessuna build Modrinth per ${mcVersion})`)
        continue
      }
      resolved.set(ver.project_id, ver)
      labelByProject.set(ver.project_id, slug)
    }

    // 2. Iteratively resolve required & pinned dependencies (first pin wins per project)
    const pinnedBy = new Map<string, string>()
    for (let iter = 0; iter < 8; iter++) {
      let changed = false
      const snapshot = Array.from(resolved.entries())

      for (const [parentPid, ver] of snapshot) {
        if (!resolved.has(parentPid)) continue
        const reqDeps = (ver.dependencies ?? []).filter((d) => d.dependency_type === 'required')

        for (const dep of reqDeps) {
          if (dep.version_id) {
            const pinned = await getVersionCached(dep.version_id)
            if (!pinned) {
              resolved.delete(parentPid)
              skipped.push(`${labelByProject.get(parentPid) ?? ver.name} (dipendenza pinned ${dep.version_id} non trovata)`)
              changed = true
              break
            }
            const existing = resolved.get(pinned.project_id)
            if (existing?.id === pinned.id) continue
            if (pinnedBy.has(pinned.project_id)) {
              // First pin per project wins
              continue
            }
            pinnedBy.set(pinned.project_id, pinned.id)
            resolved.set(pinned.project_id, pinned)
            if (!labelByProject.has(pinned.project_id)) {
              labelByProject.set(pinned.project_id, pinned.name || pinned.project_id)
            }
            changed = true
          } else if (dep.project_id && !resolved.has(dep.project_id)) {
            const depVer = await getProjectCached(dep.project_id)
            if (!depVer) {
              resolved.delete(parentPid)
              skipped.push(`${labelByProject.get(parentPid) ?? ver.name} (dipendenza richiesta ${dep.project_id} assente per ${mcVersion})`)
              changed = true
              break
            }
            resolved.set(dep.project_id, depVer)
            if (!labelByProject.has(dep.project_id)) {
              labelByProject.set(dep.project_id, depVer.name || dep.project_id)
            }
            changed = true
          }
        }
      }

      if (!changed) break
    }

    // 3. Drop any resolved project marked incompatible by another resolved version
    for (const [parentPid, ver] of Array.from(resolved.entries())) {
      if (!resolved.has(parentPid)) continue
      const incompatDeps = (ver.dependencies ?? []).filter((d) => d.dependency_type === 'incompatible')
      for (const dep of incompatDeps) {
        if (!dep.project_id) continue
        const target = resolved.get(dep.project_id)
        if (!target) continue
        if (!dep.version_id || target.id === dep.version_id) {
          resolved.delete(dep.project_id)
          skipped.push(`${labelByProject.get(dep.project_id) ?? target.name} (incompatibile con ${labelByProject.get(parentPid) ?? ver.name})`)
        }
      }
    }

    return { resolved, skipped, labelByProject }
  }

  public async installSlugToProfile(params: {
    slug: string
    title?: string
    mcVersion: string
    profileDir: string
    projectType: 'mod' | 'shader' | 'resourcepack'
    prefixTag?: string
  }): Promise<{ installed: boolean; addon?: InstalledAddon; skippedReason?: string }> {
    const version = await this.fetchCompatibleVersion(params.slug, params.mcVersion, params.projectType)
    if (!version) {
      return {
        installed: false,
        skippedReason: `Nessuna build ${params.slug} ancora pubblicata su Modrinth per ${params.mcVersion}`
      }
    }

    const file = version.files.find((f) => f.primary) ?? version.files[0]
    if (!file) {
      return { installed: false, skippedReason: `Archivio vuoto su Modrinth per ${params.slug}` }
    }

    const folderName =
      params.projectType === 'shader'
        ? 'shaderpacks'
        : params.projectType === 'resourcepack'
          ? 'resourcepacks'
          : 'mods'

    const targetDir = path.join(params.profileDir, folderName)
    fs.mkdirSync(targetDir, { recursive: true })

    const finalName = params.prefixTag ? `${params.prefixTag}${file.filename}` : file.filename
    const destPath = path.join(targetDir, finalName)

    // Remove older versions of the same managed slug so no duplicate mod crashes Fabric
    if (params.prefixTag) {
      for (const existing of fs.readdirSync(targetDir)) {
        if (existing.startsWith(params.prefixTag) && existing !== finalName) {
          try {
            fs.unlinkSync(path.join(targetDir, existing))
          } catch {
            // ignore
          }
        }
      }
    }

    if (!(await verifySha512(destPath, file.hashes?.sha512))) {
      const dl = await axios.get<ArrayBuffer>(file.url, {
        responseType: 'arraybuffer',
        headers: HEADERS,
        timeout: 30000
      })
      fs.writeFileSync(destPath, Buffer.from(dl.data))
      if (file.hashes?.sha512 && !(await verifySha512(destPath, file.hashes.sha512))) {
        fs.unlinkSync(destPath)
        throw new Error(`Verifica integrità SHA-512 fallita per ${file.filename}`)
      }
    }

    const stat = fs.statSync(destPath)
    return {
      installed: true,
      addon: {
        id: `${params.slug}-${version.id}`,
        slug: params.slug,
        title: params.title ?? params.slug,
        versionNumber: version.version_number,
        fileName: finalName,
        filePath: destPath,
        mcVersion: params.mcVersion,
        type: params.prefixTag ? 'fps-core' : params.projectType,
        enabled: true,
        sha512: file.hashes?.sha512,
        sizeBytes: stat.size,
        installedAt: Date.now()
      }
    }
  }

  /**
   * Resolves root Modrinth slugs + pinned/required dependencies for mcVersion,
   * downloads verified jars under `obsidian-managed-*`, migrates legacy `obsidian-fps-*`,
   * and optionally cleans stale managed jars.
   */
  public async syncManagedMods(params: {
    profileDir: string
    mcVersion: string
    rootSlugs: string[]
    cleanupStale?: boolean
    onProgress?: (percent: number, message: string, detail?: string) => void
  }): Promise<{ installed: string[]; skipped: string[] }> {
    const { profileDir, mcVersion, rootSlugs, cleanupStale = true, onProgress } = params
    const modsDir = path.join(profileDir, 'mods')
    fs.mkdirSync(modsDir, { recursive: true })

    // 1. Legacy migration: remove all obsidian-fps-* jars
    for (const existing of fs.readdirSync(modsDir)) {
      if (existing.startsWith('obsidian-fps-')) {
        try {
          fs.unlinkSync(path.join(modsDir, existing))
        } catch {
          // ignore locked file
        }
      }
    }

    onProgress?.(5, `Risoluzione dipendenze Modrinth (${mcVersion})...`, `${rootSlugs.length} mod richieste`)
    const { resolved, skipped, labelByProject } = await this.resolveWithDependencies(rootSlugs, mcVersion)

    const installed: string[] = []
    const keepManagedFiles = new Set<string>()
    const entries = Array.from(resolved.values())
    let completed = 0

    // 2. Download / verify resolved versions
    for (const version of entries) {
      const label = labelByProject.get(version.project_id) ?? version.name ?? version.project_id
      onProgress?.(
        Math.round(10 + (completed / Math.max(1, entries.length)) * 85),
        `Sync Mod & Dipendenze (${mcVersion})...`,
        `Verifica ${label}`
      )

      const file = version.files.find((f) => f.primary) ?? version.files[0]
      if (!file) {
        skipped.push(`${label} (archivio vuoto su Modrinth)`)
        completed++
        continue
      }

      const manualPath = path.join(modsDir, file.filename)
      if (fs.existsSync(manualPath)) {
        installed.push(`${label} (già presente)`)
        completed++
        continue
      }

      const managedName = `${MANAGED_PREFIX}${file.filename}`
      const destPath = path.join(modsDir, managedName)
      keepManagedFiles.add(managedName)

      try {
        if (!(await verifySha512(destPath, file.hashes?.sha512))) {
          const dl = await axios.get<ArrayBuffer>(file.url, {
            responseType: 'arraybuffer',
            headers: HEADERS,
            timeout: 30000
          })
          fs.writeFileSync(destPath, Buffer.from(dl.data))
          if (file.hashes?.sha512 && !(await verifySha512(destPath, file.hashes.sha512))) {
            fs.unlinkSync(destPath)
            throw new Error(`Verifica integrità SHA-512 fallita per ${file.filename}`)
          }
        }
        installed.push(label)
      } catch (err) {
        keepManagedFiles.delete(managedName)
        skipped.push(`${label} (${err instanceof Error ? err.message : 'errore'})`)
      }
      completed++
    }

    // 3. Cleanup stale managed jars when requested
    if (cleanupStale) {
      for (const existing of fs.readdirSync(modsDir)) {
        if (existing.startsWith(MANAGED_PREFIX) && !keepManagedFiles.has(existing)) {
          try {
            fs.unlinkSync(path.join(modsDir, existing))
          } catch {
            // ignore locked file
          }
        }
      }
    }

    onProgress?.(
      100,
      `Stack mod pronto: ${installed.length} mod compatibili attive`,
      skipped.length > 0 ? `${skipped.length} non disponibili o saltate per ${mcVersion}` : undefined
    )
    return { installed, skipped }
  }

  public async searchModrinth(params: {
    query: string
    projectType: 'mod' | 'shader' | 'resourcepack'
    mcVersion: string
    limit?: number
  }): Promise<ModrinthSearchResult[]> {
    const facets: string[][] = [[`project_type:${params.projectType}`]]
    if (params.projectType === 'mod') {
      facets.push(['categories:fabric'])
      if (params.mcVersion) {
        facets.push([`versions:${params.mcVersion}`])
      }
    }

    const res = await axios.get<{ hits: ModrinthSearchResult[] }>(`${MODRINTH_API}/search`, {
      params: {
        query: params.query || '',
        limit: params.limit ?? 20,
        index: params.query ? 'relevance' : 'downloads',
        facets: JSON.stringify(facets)
      },
      headers: HEADERS,
      timeout: 12000
    })

    // If strict mcVersion filter returns 0 hits (e.g., brand-new 26.3 release), retry without strict version facet so user still sees top results
    if (res.data.hits.length === 0 && params.projectType === 'mod' && params.mcVersion) {
      const broadFacets = [[`project_type:mod`], ['categories:fabric']]
      const broadRes = await axios.get<{ hits: ModrinthSearchResult[] }>(`${MODRINTH_API}/search`, {
        params: {
          query: params.query || '',
          limit: params.limit ?? 20,
          index: params.query ? 'relevance' : 'downloads',
          facets: JSON.stringify(broadFacets)
        },
        headers: HEADERS,
        timeout: 12000
      })
      return broadRes.data.hits
    }

    return res.data.hits
  }

  public listProfileAddons(profileDir: string, mcVersion: string): InstalledAddon[] {
    const results: InstalledAddon[] = []
    const folders: { dir: string; type: 'mod' | 'shader' | 'resourcepack' }[] = [
      { dir: 'mods', type: 'mod' },
      { dir: 'shaderpacks', type: 'shader' },
      { dir: 'resourcepacks', type: 'resourcepack' }
    ]

    for (const folder of folders) {
      const fullDir = path.join(profileDir, folder.dir)
      if (!fs.existsSync(fullDir)) continue
      for (const fileName of fs.readdirSync(fullDir)) {
        const fullPath = path.join(fullDir, fileName)
        try {
          const stat = fs.statSync(fullPath)
          if (!stat.isFile()) continue
          const isDisabled = fileName.endsWith('.disabled')
          const cleanName = isDisabled ? fileName.replace(/\.disabled$/, '') : fileName
          const isFps = cleanName.startsWith('obsidian-fps-') || cleanName.startsWith(MANAGED_PREFIX)
          const isAuto = cleanName.startsWith('obsidian-auto-') || cleanName.startsWith('obsidian-lunar-core')
          results.push({
            id: `${folder.dir}-${fileName}`,
            slug: cleanName.replace(/\.(jar|zip)$/i, ''),
            title: cleanName.replace(/^obsidian-(fps|auto|managed)-/, '').replace(/\.(jar|zip)$/i, ''),
            versionNumber: mcVersion,
            fileName,
            filePath: fullPath,
            mcVersion,
            type: isAuto ? 'automod' : isFps ? 'fps-core' : folder.type,
            enabled: !isDisabled,
            sizeBytes: stat.size,
            installedAt: stat.mtimeMs
          })
        } catch {
          // ignore unreadable entries
        }
      }
    }

    return results.sort((a, b) => b.installedAt - a.installedAt)
  }
}

export const fpsBoostDownloader = new FpsBoostDownloader()
