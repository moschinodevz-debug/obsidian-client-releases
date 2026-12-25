import os from 'os'
import { execFileSync } from 'child_process'
import type {
  FpsPreset,
  GraphicsEngine,
  HardwareBoostPlan,
  HardwareDeviceClass,
  HardwareProfile,
  JvmGcPreset
} from '../../../src/types/client'

interface GpuRegistryEntry {
  name: string
  vramMB: number | null
}

let cachedStaticProfile: Omit<HardwareProfile, 'freeRamMB'> | null = null

const DISPLAY_ADAPTER_CLASS_KEY =
  'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}'

function parseRegistryVramMB(rawType: string, rawVal: string): number | null {
  try {
    const trimmed = rawVal.trim()
    let bytes: bigint | null = null
    if (/^REG_QWORD$/i.test(rawType) && /^0x[0-9a-f]+$/i.test(trimmed)) {
      bytes = BigInt(trimmed)
    } else if (/^REG_DWORD$/i.test(rawType) && /^0x[0-9a-f]+$/i.test(trimmed)) {
      bytes = BigInt(trimmed)
    } else if (/^REG_BINARY$/i.test(rawType) && /^[0-9a-f]+$/i.test(trimmed)) {
      if (trimmed.length === 16 || trimmed.length === 8) {
        const buf = Buffer.from(trimmed, 'hex')
        bytes = buf.length === 8 ? buf.readBigUInt64LE(0) : BigInt(buf.readUInt32LE(0))
      }
    }
    if (bytes === null) return null
    const mb = Number(bytes / 1048576n)
    if (!Number.isFinite(mb) || mb < 128 || mb > 131072) return null
    return Math.round(mb)
  } catch {
    return null
  }
}

function queryWindowsGpuEntries(): GpuRegistryEntry[] {
  if (process.platform !== 'win32') return []
  const byKey = new Map<string, GpuRegistryEntry>()
  try {
    const descOut = execFileSync(
      'reg.exe',
      ['query', DISPLAY_ADAPTER_CLASS_KEY, '/s', '/v', 'DriverDesc'],
      { encoding: 'utf8', windowsHide: true, timeout: 1500 }
    )
    let curKey = ''
    for (const rawLine of descOut.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (/^HKEY_/i.test(line)) {
        curKey = line.toUpperCase()
        continue
      }
      const m = /^DriverDesc\s+REG_SZ\s+(.+)$/i.exec(line)
      if (!m || !curKey) continue
      const name = m[1].trim()
      if (!name) continue
      if (/microsoft basic|parsec|virtual|citrix|remote display|spacedesk|mirror/i.test(name)) {
        continue
      }
      byKey.set(curKey, { name, vramMB: null })
    }
  } catch {
    return []
  }

  try {
    const memOut = execFileSync(
      'reg.exe',
      ['query', DISPLAY_ADAPTER_CLASS_KEY, '/s', '/v', 'HardwareInformation.qwMemorySize'],
      { encoding: 'utf8', windowsHide: true, timeout: 1500 }
    )
    let curKey = ''
    for (const rawLine of memOut.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (/^HKEY_/i.test(line)) {
        curKey = line.toUpperCase()
        continue
      }
      const m = /^HardwareInformation\.qwMemorySize\s+(REG_QWORD|REG_BINARY|REG_DWORD)\s+(.+)$/i.exec(line)
      if (!m || !curKey) continue
      const entry = byKey.get(curKey)
      if (!entry) continue
      const vramMB = parseRegistryVramMB(m[1], m[2])
      if (vramMB !== null) entry.vramMB = vramMB
    }
  } catch {
    // Non-fatal: VRAM stays null on drivers/VMs that omit qwMemorySize
  }

  const seen = new Set<string>()
  const result: GpuRegistryEntry[] = []
  for (const entry of byKey.values()) {
    const key = entry.name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(entry)
  }
  return result
}

function isIntegratedGpuName(name: string): boolean {
  return /intel.*(uhd|hd graphics|iris|graphics)|amd.*radeon\(tm\)\s*graphics|vega\s*[3-9]|vega\s*1[01]|radeon\s*r[2-7]\s*graphics/i.test(
    name
  )
}

function isHighDedicatedGpuName(name: string): boolean {
  return /rtx\s*(30[7-9]0|40[6-9]0|50[6-9]0)|rx\s*(6[7-9]\d\d|7[7-9]\d\d|90[7-9]0)|arc\s*b580/i.test(name)
}

function isMidDedicatedGpuName(name: string): boolean {
  return (
    /rtx\s*(20[6-8]0|30[56]0|4050|5050)|gtx\s*(10[78]\d|166\d)|quadro\s*rtx|titan/i.test(name) ||
    /radeon\s*rx\s*(5[7-9]\d|5[5-7]\d\d|6[56]\d\d|76\d\d)|radeon\s*pro\s*w[6-9]/i.test(name) ||
    /intel.*arc\s*(a[57]\d\d|b[57]\d\d)/i.test(name)
  )
}

function isNvidiaMeshShaderGpuName(name: string): boolean {
  return /rtx\s*[2-9]\d{3}|gtx\s*16\d{2}|quadro\s*rtx/i.test(name)
}

function classifyGpuTier(name: string): HardwareProfile['gpuTier'] {
  if (!name || isIntegratedGpuName(name)) return 'integrated'
  if (isHighDedicatedGpuName(name)) return 'high-dedicated'
  if (isMidDedicatedGpuName(name)) return 'mid-dedicated'
  return 'entry'
}

function detectGpuVendor(name: string): HardwareProfile['gpuVendor'] {
  if (/nvidia|geforce|rtx|gtx|quadro|titan/i.test(name)) return 'nvidia'
  if (/amd|radeon|rx\s*\d|vega/i.test(name)) return 'amd'
  if (/intel|uhd|iris|arc/i.test(name)) return 'intel'
  return 'unknown'
}

function shortenCpuName(raw: string): string {
  return raw
    .replace(/\(R\)|\(TM\)/gi, '')
    .replace(/\b\d+(?:th|st|nd|rd)\s+Gen\s+/gi, '')
    .replace(/\bCPU\s*@.*$/i, '')
    .replace(/\b\d+-Core\s+Processor\b/gi, '')
    .replace(/\bwith\s+Radeon.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim() || 'CPU Desktop'
}

function buildStaticHardwareProfile(): Omit<HardwareProfile, 'freeRamMB'> {
  const cpus = os.cpus()
  const cpuModel = cpus[0]?.model?.trim() || 'CPU'
  const cpuShortName = shortenCpuName(cpuModel)
  const logicalThreads = Math.max(1, cpus.length)
  const cpuBaseMhz = cpus[0]?.speed || 0
  const totalRamMB = Math.floor(os.totalmem() / 1024 / 1024)

  const gpuEntries = queryWindowsGpuEntries()
  const gpuNames = gpuEntries.map((g) => g.name)

  // Pick the strongest GPU as primary (so Optimus laptops pick RTX over Intel Iris Xe)
  const rankGpu = (entry: GpuRegistryEntry): number => {
    const t = classifyGpuTier(entry.name)
    return t === 'high-dedicated' ? 4 : t === 'mid-dedicated' ? 3 : t === 'entry' ? 2 : 1
  }
  const sortedGpus = [...gpuEntries].sort((a, b) => rankGpu(b) - rankGpu(a))
  const primaryEntry = sortedGpus[0] ?? null
  const primaryGpu = primaryEntry?.name ?? 'GPU Standard'
  const primaryVramMB = primaryEntry?.vramMB ?? null
  const gpuVendor = detectGpuVendor(primaryGpu)
  const gpuTier = primaryEntry ? classifyGpuTier(primaryEntry.name) : logicalThreads <= 4 ? 'integrated' : 'entry'

  const hasIntegrated = gpuEntries.some((g) => isIntegratedGpuName(g.name))
  const hasDedicated = gpuEntries.some((g) => !isIntegratedGpuName(g.name))
  const isOptimusDualGpu = hasIntegrated && hasDedicated
  const isIntegratedOnlyGpu = gpuEntries.length > 0 && hasIntegrated && !hasDedicated
  const hasStrongDedicatedGpu = gpuEntries.some(
    (g) => isHighDedicatedGpuName(g.name) || isMidDedicatedGpuName(g.name)
  )
  const hasNvidiaMeshShaders = gpuEntries.some((g) => isNvidiaMeshShaderGpuName(g.name))

  const isHybridIntelCpu =
    /1[2-4]th\s*Gen.*Intel|Core\(TM\)\s*Ultra|i[3579]-1[234]\d{2,3}/i.test(cpuModel)
  const isLaptop =
    /(Laptop|Mobile|Max-Q)/i.test(gpuNames.join(' ')) ||
    /\b\d{4,5}(H|HS|HX|U|P|Y|G[147]|M)\b/i.test(cpuModel) ||
    isOptimusDualGpu

  const estimatedPhysicalCores = isHybridIntelCpu
    ? Math.max(4, Math.round(logicalThreads * 0.72))
    : logicalThreads >= 8
      ? Math.max(4, Math.round(logicalThreads / 2))
      : Math.max(2, logicalThreads)

  const cpuTier: HardwareProfile['cpuTier'] =
    logicalThreads <= 4
      ? 'low'
      : logicalThreads <= 8
        ? 'mid'
        : logicalThreads <= 16
          ? 'high'
          : 'enthusiast'

  const ramTier: HardwareProfile['ramTier'] =
    totalRamMB <= 9216 ? 'constrained' : totalRamMB <= 18432 ? 'standard' : 'abundant'

  let deviceClass: HardwareDeviceClass = 'midrange-gaming'
  let deviceClassLabel = isLaptop ? 'Gaming Laptop' : 'PC Gaming Fascia Media'
  if ((logicalThreads <= 4 || totalRamMB <= 6144) && !hasStrongDedicatedGpu) {
    deviceClass = 'potato'
    deviceClassLabel = 'PC Low-End / Risparmio Risorse'
  } else if (isIntegratedOnlyGpu || (gpuTier === 'entry' && totalRamMB <= 12288)) {
    deviceClass = 'budget-laptop'
    deviceClassLabel = isLaptop ? 'Laptop Integrata / Entry' : 'PC Integrata / Entry'
  } else if (logicalThreads >= 20 && totalRamMB >= 24576 && hasStrongDedicatedGpu) {
    deviceClass = 'workstation'
    deviceClassLabel = 'Workstation High-Core'
  } else if (gpuTier === 'high-dedicated' && totalRamMB >= 16384 && logicalThreads >= 12) {
    deviceClass = 'high-end-gaming'
    deviceClassLabel = isLaptop ? 'Gaming Laptop High-End' : 'PC Gaming High-End'
  }

  // Normalized hardware score (0..100)
  const cpuPts = cpuTier === 'enthusiast' ? 35 : cpuTier === 'high' ? 28 : cpuTier === 'mid' ? 18 : 8
  const ramPts = totalRamMB >= 28000 ? 25 : totalRamMB >= 15000 ? 20 : totalRamMB >= 11000 ? 14 : totalRamMB >= 7500 ? 9 : 4
  const gpuPts =
    gpuTier === 'high-dedicated'
      ? 40
      : gpuTier === 'mid-dedicated'
        ? 30
        : gpuTier === 'entry'
          ? 16
          : 7
  const hardwareScore = Math.max(10, Math.min(100, cpuPts + ramPts + gpuPts))

  const signature = `${logicalThreads}:${Math.round(totalRamMB / 1024)}:${primaryGpu}`

  return {
    signature,
    cpuModel,
    cpuShortName,
    logicalThreads,
    estimatedPhysicalCores,
    cpuBaseMhz,
    isHybridIntelCpu,
    isLaptop,
    cpuTier,
    totalRamMB,
    ramTier,
    gpuNames,
    primaryGpu,
    gpuVendor,
    gpuTier,
    primaryVramMB,
    hasStrongDedicatedGpu,
    isIntegratedOnlyGpu,
    hasNvidiaMeshShaders,
    isOptimusDualGpu,
    deviceClass,
    deviceClassLabel,
    hardwareScore
  }
}

/**
 * Returns the cached hardware profile with up-to-date free RAM (zero registry stall on polls).
 */
export function detectHardwareProfile(refreshFreeRam = true): HardwareProfile {
  if (!cachedStaticProfile) {
    cachedStaticProfile = buildStaticHardwareProfile()
  }
  const freeRamMB = refreshFreeRam
    ? Math.max(512, Math.round(os.freemem() / 1024 / 1024))
    : Math.max(512, Math.round(cachedStaticProfile.totalRamMB * 0.5))
  return {
    ...cachedStaticProfile,
    freeRamMB
  }
}

/**
 * Pure planner computing optimal RAM, GC, thread budgets, culling & VRAM atlases
 * from a detected (or simulated) HardwareProfile without degrading graphics on non-potato PCs.
 */
export function computeBoostPlanFromProfile(
  hw: HardwareProfile,
  opts?: { mcVersion?: string; fpsPreset?: FpsPreset; shadersActive?: boolean }
): HardwareBoostPlan {
  const shadersActive = Boolean(opts?.shadersActive || opts?.fpsPreset === 'balanced-shaders')

  // 1. Optimal JVM RAM allocation respecting total RAM + live free RAM headroom
  let recommendedRamMB = 4096
  let recommendedShaderRamMB = 4096
  if (hw.totalRamMB <= 4608) {
    recommendedRamMB = 1536
    recommendedShaderRamMB = 1536
  } else if (hw.totalRamMB <= 6656) {
    recommendedRamMB = 2048
    recommendedShaderRamMB = 2048
  } else if (hw.totalRamMB <= 9216) {
    recommendedRamMB = hw.freeRamMB < 3200 ? 2560 : 3072
    recommendedShaderRamMB = 3072
  } else if (hw.totalRamMB <= 13312) {
    recommendedRamMB = 4096
    recommendedShaderRamMB = 4096
  } else if (hw.totalRamMB <= 18432) {
    recommendedRamMB = 4096
    recommendedShaderRamMB = 5120
  } else {
    recommendedRamMB = 6144
    recommendedShaderRamMB = 8192
  }

  // 2. Garbage Collector tuned to RAM constraint
  const recommendedGcPreset: JvmGcPreset = hw.ramTier === 'constrained' ? 'shenandoah' : 'g1gc-lunar'

  // 3. Graphics engine tuned to GPU vendor / mesh shaders / integrated drivers
  const forceOpenGlOn264 = hw.isIntegratedOnlyGpu
  const enableNvidiumOnOpenGl = hw.hasNvidiaMeshShaders && hw.deviceClass !== 'potato'
  let recommendedGraphicsEngine: GraphicsEngine = 'vulkan'
  if (hw.isIntegratedOnlyGpu || hw.gpuTier === 'entry') {
    recommendedGraphicsEngine = 'opengl-sodium'
  } else if (hw.hasNvidiaMeshShaders && !shadersActive) {
    recommendedGraphicsEngine = 'opengl-sodium'
  } else {
    recommendedGraphicsEngine = 'vulkan'
  }

  // 4. FPS preset (never degrades visuals outside true potato hardware)
  const recommendedFpsPreset: FpsPreset = hw.deviceClass === 'potato' ? 'low-end-max' : 'ultra-smooth'

  // 5. Thread budgets (keeps P-cores & L3 cache dedicated to Minecraft's single Render Thread)
  const sodiumChunkThreads =
    hw.logicalThreads <= 4
      ? 1
      : hw.logicalThreads <= 8
        ? 2
        : hw.logicalThreads >= 20
          ? 4
          : 3

  const enableC2me = !(hw.logicalThreads <= 6 || hw.totalRamMB <= 9216 || hw.deviceClass === 'potato')
  const c2meParallelism = !enableC2me
    ? 0
    : hw.logicalThreads <= 10 || (hw.isHybridIntelCpu && hw.logicalThreads <= 12)
      ? 1
      : hw.logicalThreads >= 20
        ? 3
        : 2

  const mcBgThreads =
    hw.logicalThreads <= 4
      ? 1
      : hw.logicalThreads <= 8
        ? 2
        : hw.isHybridIntelCpu && hw.logicalThreads <= 16
          ? 3
          : Math.max(2, Math.min(4, Math.floor(hw.logicalThreads / 3)))

  const parallelGcThreads =
    hw.isHybridIntelCpu && hw.logicalThreads <= 16
      ? 4
      : Math.max(2, Math.min(6, Math.floor(hw.logicalThreads / 2)))

  const concGcThreads =
    hw.isHybridIntelCpu && hw.logicalThreads <= 16
      ? 1
      : hw.logicalThreads <= 8
        ? 1
        : Math.max(1, Math.min(2, Math.floor(hw.logicalThreads / 6)))

  const g1HeapRegionSizeMB: 4 | 8 | 16 =
    recommendedRamMB <= 2048 ? 4 : recommendedRamMB <= 4096 ? 8 : 16

  // 6. Culling & VRAM-aware atlases (ImmediatelyFast)
  const entityCullingDistance =
    hw.deviceClass === 'potato' ? 48 : hw.isIntegratedOnlyGpu || hw.gpuTier === 'entry' ? 72 : 96
  const entityHitboxLimit =
    hw.deviceClass === 'potato' ? 32 : hw.isIntegratedOnlyGpu || hw.gpuTier === 'entry' ? 40 : 50

  let fontAtlasSize: 512 | 1024 = 1024
  let mapAtlasSize: 1024 | 2048 = 2048
  if (hw.isIntegratedOnlyGpu || (hw.primaryVramMB !== null && hw.primaryVramMB <= 2048)) {
    fontAtlasSize = 512
    mapAtlasSize = 1024
  } else if (hw.primaryVramMB !== null && hw.primaryVramMB <= 4096) {
    fontAtlasSize = 1024
    mapAtlasSize = 1024
  }

  const processPriority: 'NORMAL' | 'ABOVE_NORMAL' =
    hw.logicalThreads >= 6 ? 'ABOVE_NORMAL' : 'NORMAL'

  // 7. Human-readable Italian badges & reasons
  const activeBoostBadges: string[] = [
    `RAM ${(recommendedRamMB / 1024).toFixed(recommendedRamMB % 1024 === 0 ? 0 : 1)} GB`,
    `Sodium ${sodiumChunkThreads}T`,
    enableC2me ? `C2ME ${c2meParallelism}T` : 'C2ME OFF'
  ]
  if (hw.isHybridIntelCpu) activeBoostBadges.push('P-Core Guard')
  if (hw.primaryVramMB !== null) {
    activeBoostBadges.push(`VRAM ${Math.round(hw.primaryVramMB / 1024)} GB`)
  }
  if (enableNvidiumOnOpenGl) activeBoostBadges.push('Nvidium Ready')
  if (forceOpenGlOn264) activeBoostBadges.push('OpenGL Safe')
  if (recommendedGcPreset === 'shenandoah') activeBoostBadges.push('Shenandoah')
  else activeBoostBadges.push('G1GC+')

  const activeBoostReasons: string[] = []
  activeBoostReasons.push(
    hw.isHybridIntelCpu
      ? `Architettura ibrida P/E-core (${hw.cpuShortName}, ${hw.logicalThreads}T): Sodium limitato a ${sodiumChunkThreads}T, GC a ${parallelGcThreads}/${concGcThreads}T e MC worker a ${mcBgThreads}T per lasciare liberi i P-core al Render Thread.`
      : `CPU ${hw.cpuShortName} (${hw.logicalThreads}T): budget bilanciato con Sodium ${sodiumChunkThreads}T${enableC2me ? `, C2ME ${c2meParallelism}T` : ' (C2ME escluso per evitare saturazione)'} e worker sfondo a ${mcBgThreads}T.`
  )
  activeBoostReasons.push(
    hw.ramTier === 'constrained'
      ? `RAM limitata (${Math.round(hw.totalRamMB / 1024)} GB): allocati ${recommendedRamMB} MB con Shenandoah GC per restituire subito memoria a Windows ed evitare swap su SSD.`
      : `RAM ${Math.round(hw.totalRamMB / 1024)} GB (${(hw.freeRamMB / 1024).toFixed(1)} GB liberi): allocati ${recommendedRamMB} MB (${recommendedShaderRamMB} MB con shader) con G1GC HyperFPS Zero-Barrier.`
  )
  if (hw.isIntegratedOnlyGpu) {
    activeBoostReasons.push(
      `GPU integrata (${hw.primaryGpu}): attivato OpenGL + Sodium automatico su MC 26.4+, atlanti ridotti (${fontAtlasSize}/${mapAtlasSize}) e culling ravvicinato (${entityCullingDistance}m).`
    )
  } else if (enableNvidiumOnOpenGl) {
    activeBoostReasons.push(
      `GPU NVIDIA compatibile (${hw.primaryGpu}${hw.primaryVramMB ? `, ${Math.round(hw.primaryVramMB / 1024)} GB VRAM` : ''}): Nvidium Mesh Shaders sbloccato su OpenGL + atlanti ottimizzati (${fontAtlasSize}/${mapAtlasSize})${hw.isOptimusDualGpu ? ' • switch automatico GPU dedicata Optimus attivo' : ''}.`
    )
  } else {
    activeBoostReasons.push(
      `GPU ${hw.primaryGpu}${hw.primaryVramMB ? ` (${Math.round(hw.primaryVramMB / 1024)} GB VRAM)` : ''}: motore ${recommendedGraphicsEngine === 'vulkan' ? 'Vulkan Nativo' : 'OpenGL + Sodium'} e atlanti ${fontAtlasSize}/${mapAtlasSize}.`
    )
  }

  return {
    hardware: hw,
    recommendedRamMB,
    recommendedShaderRamMB,
    recommendedGcPreset,
    recommendedGraphicsEngine,
    recommendedFpsPreset,
    sodiumChunkThreads,
    c2meParallelism,
    enableC2me,
    mcBgThreads,
    parallelGcThreads,
    concGcThreads,
    g1HeapRegionSizeMB,
    entityCullingDistance,
    entityHitboxLimit,
    fontAtlasSize,
    mapAtlasSize,
    processPriority,
    enableNvidiumOnOpenGl,
    forceOpenGlOn264,
    activeBoostBadges,
    activeBoostReasons
  }
}

export function buildHardwareBoostPlan(opts?: {
  mcVersion?: string
  fpsPreset?: FpsPreset
  shadersActive?: boolean
}): HardwareBoostPlan {
  const hw = detectHardwareProfile(true)
  return computeBoostPlanFromProfile(hw, opts)
}
