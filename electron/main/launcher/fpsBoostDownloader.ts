import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import AdmZip from 'adm-zip'
import axios from 'axios'
import { matchesPredicate, readFabricModMeta } from './modValidator'
import type {
  FpsPreset,
  GraphicsEngine,
  InstalledAddon,
  ModConfig,
  ModrinthProjectDetails,
  ModrinthProjectType,
  ModrinthSearchResult,
  ModrinthSortIndex,
  ModrinthUpdateInfo
} from '../../../src/types/client'

const MODRINTH_API = 'https://api.modrinth.com/v2'
const HEADERS = { 'User-Agent': 'ObsidianClient/6.0.2 (obsidian-minecraft-launcher)' }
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
  // Obsidian 6.0 HyperFPS zero-visual-loss additions
  { modId: 'perf-modernfix', slugs: ['modernfix'] },
  { modId: 'perf-ebe', slugs: ['ebe'] },
  { modId: 'perf-exordium', slugs: ['exordium'] },
  { modId: 'perf-scalablelux', slugs: ['scalablelux'] },
  { modId: 'perf-threadtweak', slugs: ['threadtweak'] },
  { modId: 'perf-fastquit', slugs: ['fastquit'] },
  { modId: 'perf-particle-core', slugs: ['particle-core'] },
  { modId: 'perf-vmp', slugs: ['vmp-fabric'] },
  { modId: 'perf-alternate-current', slugs: ['alternate-current'] },
  { modId: 'perf-iris', slugs: ['iris'] }
]

const PATCH_FALLBACK_COMPAT_SLUGS = new Set(['moreculling', 'krypton'])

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
  '3dskinlayers',
  'exordium',
  'ebe',
  'nvidium'
])

export function computeManagedRootSlugs(
  mods: ModConfig[],
  opts: {
    fpsStack: boolean
    featureMods: boolean
    fpsPreset?: FpsPreset
    hasShaders?: boolean
    graphicsEngine?: GraphicsEngine
    nativeVulkanActive?: boolean
    enableWorldHost?: boolean
    autoOptifine?: boolean
    isLowSpecHardware?: boolean
    hasNvidiaGpu?: boolean
    hasMeshShaderNvidiaGpu?: boolean
    cpuCores?: number
    enableC2me?: boolean
  }
): string[] {
  const enabledMap = new Map(mods.map((m) => [m.id, m.enabled]))
  const roots: string[] = []
  const isVulkan = opts.graphicsEngine === 'vulkan'
  const isPotatoPreset = opts.fpsPreset === 'low-end-max'
  const shadersMode = !isVulkan && opts.fpsPreset === 'balanced-shaders'
  const lowCoreCpu = opts.cpuCores !== undefined && opts.cpuCores <= 6

  if (opts.fpsStack) {
    if (isVulkan) {
      roots.push('vulkanmod')
    }
    for (const item of FPS_STACK_SLUGS) {
      if (item.modId === 'perf-c2me' && (opts.enableC2me === false || opts.isLowSpecHardware || lowCoreCpu)) {
        continue
      }
      if (
        item.modId === 'perf-iris' &&
        !shadersMode &&
        !opts.hasShaders &&
        (isPotatoPreset || enabledMap.get(item.modId) !== true)
      ) {
        continue
      }
      const enabled = shadersMode && item.modId === 'perf-iris'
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
  }

  // Auto-OptiFine: opt-in Fabric OptiFine parity stack.
  // Obsidian 6.0.0 guards heavy CPU/entity visual extensions (EMF/ETF/LambDynLights/Continuity)
  // to balanced-shaders so crowded hubs & PvP modes keep maximum FPS.
  if (opts.autoOptifine && !isVulkan && !isPotatoPreset && shadersMode) {
    for (const optiSlug of [
      'iris',
      'entitytexturefeatures',
      'entity-model-features',
      'lambdynamiclights',
      'continuity'
    ]) {
      if (opts.isLowSpecHardware && MEDIOCRE_HEAVY_SLUGS.has(optiSlug)) {
        continue
      }
      if (!roots.includes(optiSlug)) roots.push(optiSlug)
    }
  }

  // NVIDIA Mesh Shaders acceleration (OpenGL + Sodium ONLY; NEVER under native Vulkan or VulkanMod).
  // Nvidium 0.4.5+ includes IrisCheck.checkIrisShouldDisable(), so it safely coexists with Iris and
  // accelerates non-shader gameplay while automatically yielding when Iris shaders are toggled on.
  const canUseNvidium = Boolean(
    opts.hasMeshShaderNvidiaGpu ?? (opts.hasNvidiaGpu && !opts.isLowSpecHardware)
  )
  if (
    opts.fpsStack &&
    !isVulkan &&
    !opts.nativeVulkanActive &&
    !isPotatoPreset &&
    canUseNvidium &&
    !roots.includes('nvidium')
  ) {
    roots.push('nvidium')
  }

  if (opts.enableWorldHost !== false) {
    roots.push('e4mc')
  }

  roots.push('customskinloader')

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

async function computeSha1(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha1')
    const stream = fs.createReadStream(filePath)
    stream.on('data', (d) => hash.update(d))
    stream.on('end', () => resolve(hash.digest('hex').toLowerCase()))
    stream.on('error', (err) => reject(err))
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

      // Safe patch-version fallback (e.g. 26.4.1 -> 26.4) ONLY for verified binary-compatible FPS mods.
      // syncManagedMods double-checks fabric.mod.json depends.minecraft via matchesPredicate before keeping the jar.
      if (projectType === 'mod' && PATCH_FALLBACK_COMPAT_SLUGS.has(slug)) {
        const patchMatch = /^(\d+\.\d+)\.\d+$/.exec(mcVersion.trim())
        if (patchMatch) {
          const minorBase = patchMatch[1]
          const baseRes = await axios.get<ModrinthVersionEntry[]>(
            `${MODRINTH_API}/project/${encodeURIComponent(slug)}/version`,
            {
              params: {
                game_versions: JSON.stringify([minorBase]),
                loaders: JSON.stringify(['fabric'])
              },
              headers: HEADERS,
              timeout: 12000
            }
          )
          if (Array.isArray(baseRes.data) && baseRes.data.length > 0) {
            const stable = baseRes.data.find((v) => v.version_type === 'release')
            const beta = baseRes.data.find((v) => v.version_type === 'beta')
            return stable ?? beta ?? baseRes.data[0]
          }
        }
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
    projectType: ModrinthProjectType
    prefixTag?: string
    versionId?: string
    installDependencies?: boolean
  }): Promise<{ installed: boolean; addon?: InstalledAddon; installedDependencies?: string[]; skippedReason?: string }> {
    const version = params.versionId
      ? await this.fetchVersionById(params.versionId)
      : params.projectType === 'modpack'
        ? await this.fetchCompatibleModpackVersion(params.slug, params.mcVersion)
        : await this.fetchCompatibleVersion(params.slug, params.mcVersion, params.projectType)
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

    // Handle .mrpack Modpacks cleanly (download client files + extract overrides/)
    if (params.projectType === 'modpack' || file.filename.toLowerCase().endsWith('.mrpack')) {
      return this.installModpackMrpack({
        slug: params.slug,
        title: params.title,
        mcVersion: params.mcVersion,
        profileDir: params.profileDir,
        version,
        file
      })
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

    // Auto-install required dependencies (depth <= 2) for mods installed from the Marketplace
    const installedDependencies: string[] = []
    if (params.projectType === 'mod' && params.installDependencies !== false) {
      const visited = new Set<string>([version.project_id, params.slug])
      const queue: { dep: ModrinthDependency; depth: number }[] = (version.dependencies ?? [])
        .filter((d) => d.dependency_type === 'required')
        .map((dep) => ({ dep, depth: 1 }))

      while (queue.length > 0) {
        const next = queue.shift()!
        if (next.depth > 2) continue
        const key = next.dep.project_id || next.dep.version_id
        if (!key || visited.has(key)) continue
        visited.add(key)
        try {
          const depVer = next.dep.version_id
            ? await this.fetchVersionById(next.dep.version_id)
            : next.dep.project_id
              ? await this.fetchCompatibleVersion(next.dep.project_id, params.mcVersion, 'mod')
              : null
          if (!depVer) continue
          visited.add(depVer.project_id)
          const depFile = depVer.files.find((f) => f.primary) ?? depVer.files[0]
          if (!depFile) continue
          const depManualPath = path.join(targetDir, depFile.filename)
          const depManagedPath = path.join(targetDir, `${MANAGED_PREFIX}${depFile.filename}`)
          if (!fs.existsSync(depManualPath) && !fs.existsSync(depManagedPath)) {
            const dlDep = await axios.get<ArrayBuffer>(depFile.url, {
              responseType: 'arraybuffer',
              headers: HEADERS,
              timeout: 30000
            })
            fs.writeFileSync(depManualPath, Buffer.from(dlDep.data))
            if (depFile.hashes?.sha512 && !(await verifySha512(depManualPath, depFile.hashes.sha512))) {
              fs.unlinkSync(depManualPath)
              continue
            }
            installedDependencies.push(depVer.name || depFile.filename)
          }
          for (const sub of depVer.dependencies ?? []) {
            if (sub.dependency_type === 'required') {
              queue.push({ dep: sub, depth: next.depth + 1 })
            }
          }
        } catch {
          // non-fatal dependency skip
        }
      }
    }

    const stat = fs.statSync(destPath)
    return {
      installed: true,
      installedDependencies,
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

  private async fetchCompatibleModpackVersion(
    slug: string,
    mcVersion: string
  ): Promise<ModrinthVersionEntry | null> {
    try {
      const strict = await axios.get<ModrinthVersionEntry[]>(
        `${MODRINTH_API}/project/${encodeURIComponent(slug)}/version`,
        {
          params: {
            loaders: JSON.stringify(['fabric']),
            game_versions: JSON.stringify([mcVersion])
          },
          headers: HEADERS,
          timeout: 12000
        }
      )
      if (Array.isArray(strict.data) && strict.data.length > 0) {
        return strict.data.find((v) => v.version_type === 'release') ?? strict.data[0]
      }
      const fallback = await axios.get<ModrinthVersionEntry[]>(
        `${MODRINTH_API}/project/${encodeURIComponent(slug)}/version`,
        { params: { loaders: JSON.stringify(['fabric']) }, headers: HEADERS, timeout: 12000 }
      )
      return fallback.data?.[0] ?? null
    } catch {
      return null
    }
  }

  private async installModpackMrpack(params: {
    slug: string
    title?: string
    mcVersion: string
    profileDir: string
    version: ModrinthVersionEntry
    file: ModrinthVersionFile
  }): Promise<{ installed: boolean; addon?: InstalledAddon; installedDependencies?: string[]; skippedReason?: string }> {
    const tmpPath = path.join(params.profileDir, `.tmp-${Date.now()}-${params.file.filename}`)
    const dl = await axios.get<ArrayBuffer>(params.file.url, {
      responseType: 'arraybuffer',
      headers: HEADERS,
      timeout: 60000
    })
    fs.writeFileSync(tmpPath, Buffer.from(dl.data))
    const installedFiles: string[] = []
    try {
      const zip = new AdmZip(tmpPath)
      const indexEntry = zip.getEntry('modrinth.index.json')
      if (!indexEntry) {
        return { installed: false, skippedReason: 'Archivio .mrpack privo di modrinth.index.json' }
      }
      const index = JSON.parse(indexEntry.getData().toString('utf8')) as {
        files?: {
          path: string
          hashes?: { sha512?: string; sha1?: string }
          env?: { client?: string }
          downloads?: string[]
        }[]
      }
      const files = index.files ?? []
      const safeBase = path.resolve(params.profileDir)
      for (const f of files) {
        if (f.env?.client === 'unsupported') continue
        const dlUrl = f.downloads?.[0]
        if (!dlUrl || !f.path) continue
        const rel = f.path.replace(/^[/\\]+/, '')
        const dest = path.resolve(params.profileDir, rel)
        if (!dest.startsWith(safeBase)) continue
        fs.mkdirSync(path.dirname(dest), { recursive: true })
        try {
          if (!(await verifySha512(dest, f.hashes?.sha512))) {
            const resp = await axios.get<ArrayBuffer>(dlUrl, {
              responseType: 'arraybuffer',
              headers: HEADERS,
              timeout: 30000
            })
            fs.writeFileSync(dest, Buffer.from(resp.data))
            if (f.hashes?.sha512 && !(await verifySha512(dest, f.hashes.sha512))) {
              fs.unlinkSync(dest)
              continue
            }
          }
          installedFiles.push(path.basename(dest))
        } catch {
          // continue installing other pack files
        }
      }

      // Extract overrides/ and client-overrides/ safely into profileDir
      for (const entry of zip.getEntries()) {
        if (entry.isDirectory) continue
        const name = entry.entryName.replace(/\\/g, '/')
        let rel = ''
        if (name.startsWith('client-overrides/')) rel = name.slice('client-overrides/'.length)
        else if (name.startsWith('overrides/')) rel = name.slice('overrides/'.length)
        if (!rel) continue
        const dest = path.resolve(params.profileDir, rel)
        if (!dest.startsWith(safeBase)) continue
        fs.mkdirSync(path.dirname(dest), { recursive: true })
        fs.writeFileSync(dest, entry.getData())
      }

      return {
        installed: true,
        installedDependencies: installedFiles,
        addon: {
          id: `${params.slug}-${params.version.id}`,
          slug: params.slug,
          title: params.title ?? params.slug,
          versionNumber: params.version.version_number,
          fileName: params.file.filename,
          filePath: params.profileDir,
          mcVersion: params.mcVersion,
          type: 'modpack',
          enabled: true,
          sizeBytes: params.file.size,
          installedAt: Date.now()
        }
      }
    } finally {
      try {
        if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
      } catch {
        // ignore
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

    // 1. Legacy migration: remove all obsidian-fps-* and obsolete ViaFabricPlus/ViaVersion jars
    for (const existing of fs.readdirSync(modsDir)) {
      if (
        existing.startsWith('obsidian-fps-') ||
        (/(viafabricplus|viaversion)/i.test(existing) && /\.(jar|jar\.disabled)$/i.test(existing))
      ) {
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
        const meta = readFabricModMeta(destPath)
        const mcDep = meta?.depends?.minecraft
        if (mcDep && !matchesPredicate(mcVersion, mcDep, true)) {
          fs.unlinkSync(destPath)
          keepManagedFiles.delete(managedName)
          skipped.push(`${label} (fabric.mod.json richiede minecraft ${Array.isArray(mcDep) ? mcDep.join(' | ') : mcDep})`)
          completed++
          continue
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
    projectType: ModrinthProjectType
    mcVersion: string
    limit?: number
    sortIndex?: ModrinthSortIndex
    category?: string
  }): Promise<ModrinthSearchResult[]> {
    const facets: string[][] = [[`project_type:${params.projectType}`]]
    if (params.projectType === 'mod' || params.projectType === 'modpack') {
      facets.push(['categories:fabric'])
      if (params.mcVersion) {
        facets.push([`versions:${params.mcVersion}`])
      }
    }
    if (params.category && params.category !== 'all') {
      facets.push([`categories:${params.category}`])
    }

    const index = params.sortIndex ?? (params.query ? 'relevance' : 'downloads')
    const res = await axios.get<{ hits: ModrinthSearchResult[] }>(`${MODRINTH_API}/search`, {
      params: {
        query: params.query || '',
        limit: params.limit ?? 24,
        index,
        facets: JSON.stringify(facets)
      },
      headers: HEADERS,
      timeout: 12000
    })

    // Retry without strict version facet if brand-new MC version returns 0 hits
    if (
      res.data.hits.length === 0 &&
      (params.projectType === 'mod' || params.projectType === 'modpack') &&
      params.mcVersion
    ) {
      const broadFacets: string[][] = [[`project_type:${params.projectType}`], ['categories:fabric']]
      if (params.category && params.category !== 'all') {
        broadFacets.push([`categories:${params.category}`])
      }
      const broadRes = await axios.get<{ hits: ModrinthSearchResult[] }>(`${MODRINTH_API}/search`, {
        params: {
          query: params.query || '',
          limit: params.limit ?? 24,
          index,
          facets: JSON.stringify(broadFacets)
        },
        headers: HEADERS,
        timeout: 12000
      })
      return broadRes.data.hits
    }

    return res.data.hits
  }

  public async getProjectDetails(slug: string, mcVersion: string): Promise<ModrinthProjectDetails | null> {
    try {
      const [projRes, versRes] = await Promise.all([
        axios.get<{
          id: string
          slug: string
          title: string
          description: string
          body: string
          icon_url?: string
          downloads: number
          followers: number
          categories: string[]
          project_type: ModrinthProjectType
          source_url?: string
          wiki_url?: string
          license?: { id?: string; name?: string }
          gallery?: { url: string; title?: string; description?: string }[]
        }>(`${MODRINTH_API}/project/${encodeURIComponent(slug)}`, { headers: HEADERS, timeout: 12000 }),
        axios.get<ModrinthVersionEntry[]>(`${MODRINTH_API}/project/${encodeURIComponent(slug)}/version`, {
          headers: HEADERS,
          timeout: 12000
        })
      ])
      const proj = projRes.data
      const allVers = Array.isArray(versRes.data) ? versRes.data : []
      const filtered = allVers.filter((v) => {
        const loaderOk =
          proj.project_type === 'mod' || proj.project_type === 'modpack'
            ? v.loaders.includes('fabric')
            : true
        const verOk =
          proj.project_type === 'mod' ? v.game_versions.includes(mcVersion) : true
        return loaderOk && verOk
      })
      const displayVers = (filtered.length > 0 ? filtered : allVers).slice(0, 12)
      return {
        id: proj.id,
        slug: proj.slug,
        title: proj.title,
        description: proj.description,
        body: proj.body,
        icon_url: proj.icon_url,
        downloads: proj.downloads,
        followers: proj.followers,
        categories: proj.categories ?? [],
        project_type: proj.project_type,
        license: proj.license?.name || proj.license?.id,
        source_url: proj.source_url,
        gallery: (proj.gallery ?? []).slice(0, 6),
        versions: displayVers.map((v) => ({
          id: v.id,
          name: v.name,
          version_number: v.version_number,
          version_type: v.version_type ?? 'release',
          game_versions: v.game_versions,
          loaders: v.loaders,
          requiredDepsCount: (v.dependencies ?? []).filter((d) => d.dependency_type === 'required').length
        }))
      }
    } catch {
      return null
    }
  }

  public async checkModrinthUpdates(
    profileDir: string,
    mcVersion: string
  ): Promise<ModrinthUpdateInfo[]> {
    const modsDir = path.join(profileDir, 'mods')
    if (!fs.existsSync(modsDir)) return []
    const byHash = new Map<string, string>()
    const hashes: string[] = []
    for (const fileName of fs.readdirSync(modsDir)) {
      if (!fileName.endsWith('.jar')) continue
      if (fileName.startsWith('obsidian-auto-') || fileName.startsWith('obsidian-lunar-core')) continue
      if (fileName.startsWith('obsidian-managed-obsidian-')) continue
      const fullPath = path.join(modsDir, fileName)
      try {
        if (!fs.statSync(fullPath).isFile()) continue
        const sha1 = await computeSha1(fullPath)
        byHash.set(sha1, fullPath)
        hashes.push(sha1)
      } catch {
        // ignore unreadable jar
      }
    }
    if (hashes.length === 0) return []

    try {
      const [currentRes, updateRes] = await Promise.all([
        axios.post<Record<string, ModrinthVersionEntry>>(
          `${MODRINTH_API}/version_files`,
          { hashes, algorithm: 'sha1' },
          { headers: HEADERS, timeout: 15000 }
        ),
        axios.post<Record<string, ModrinthVersionEntry>>(
          `${MODRINTH_API}/version_files/update`,
          { hashes, algorithm: 'sha1', loaders: ['fabric'], game_versions: [mcVersion] },
          { headers: HEADERS, timeout: 15000 }
        )
      ])
      const currentMap = currentRes.data ?? {}
      const updateMap = updateRes.data ?? {}
      const updates: ModrinthUpdateInfo[] = []
      for (const [sha1, latest] of Object.entries(updateMap)) {
        const current = currentMap[sha1]
        const filePath = byHash.get(sha1)
        if (!current || !filePath) continue
        if (latest.id === current.id) continue
        updates.push({
          filePath,
          fileName: path.basename(filePath),
          projectId: latest.project_id,
          currentVersion: current.version_number,
          latestVersion: latest.version_number,
          latestVersionId: latest.id,
          title: latest.name || path.basename(filePath)
        })
      }
      return updates
    } catch {
      return []
    }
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
