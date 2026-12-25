import fs from 'fs'
import path from 'path'
import AdmZip from 'adm-zip'

export interface ParsedVersion {
  core: number[]
  pre: string | null
  minPre: boolean
}

export interface FabricModMeta {
  file: string
  id: string
  version: string
  depends: Record<string, string | string[]>
  breaks: Record<string, string | string[]>
  managed: boolean
}

const SKIP_BUILTIN_DEPS = new Set(['minecraft', 'java', 'fabricloader', 'fabric-loader'])

export function parseVersion(raw: string): ParsedVersion | null {
  if (!raw || typeof raw !== 'string') return null
  let s = raw.trim().replace(/^v/i, '')
  const plusIdx = s.indexOf('+')
  if (plusIdx !== -1) s = s.slice(0, plusIdx)
  if (!s) return null

  let minPre = false
  if (s.endsWith('-')) {
    minPre = true
    s = s.slice(0, -1)
  }

  let coreStr = s
  let pre: string | null = null
  const dashIdx = s.indexOf('-')
  if (dashIdx !== -1) {
    coreStr = s.slice(0, dashIdx)
    pre = s.slice(dashIdx + 1) || null
  }

  if (!/^\d+(\.\d+)*$/.test(coreStr)) return null
  const core = coreStr.split('.').map((n) => parseInt(n, 10))
  return { core, pre, minPre }
}

export function compareVersions(a: ParsedVersion, b: ParsedVersion): number {
  const maxLen = Math.max(a.core.length, b.core.length)
  for (let i = 0; i < maxLen; i++) {
    const av = a.core[i] ?? 0
    const bv = b.core[i] ?? 0
    if (av !== bv) return av - bv
  }

  if (a.minPre !== b.minPre) {
    return a.minPre ? -1 : 1
  }
  if (a.minPre && b.minPre) return 0

  if (a.pre === null && b.pre === null) return 0
  if (a.pre === null) return 1
  if (b.pre === null) return -1

  const aParts = a.pre.split('.')
  const bParts = b.pre.split('.')
  const preLen = Math.max(aParts.length, bParts.length)
  for (let i = 0; i < preLen; i++) {
    if (i >= aParts.length) return -1
    if (i >= bParts.length) return 1
    const ap = aParts[i]
    const bp = bParts[i]
    const aNum = /^\d+$/.test(ap)
    const bNum = /^\d+$/.test(bp)
    if (aNum && bNum) {
      const diff = parseInt(ap, 10) - parseInt(bp, 10)
      if (diff !== 0) return diff
    } else if (aNum !== bNum) {
      return aNum ? -1 : 1
    } else if (ap !== bp) {
      return ap < bp ? -1 : 1
    }
  }
  return 0
}

function matchSingleTerm(version: string, term: string, unknownResult: boolean): boolean {
  const m = /^(>=|<=|>|<|=|\^|~)?\s*(.+)$/.exec(term.trim())
  if (!m) return unknownResult
  const op = m[1] || '='
  const operand = m[2].trim()
  if (operand === '*' || operand === '') return true

  const operandCoreParts = operand.split('+')[0].split('-')[0].replace(/^v/i, '').split('.')
  const wildcardIdx = operandCoreParts.findIndex((p) => p === 'x' || p === 'X' || p === '*')
  if (wildcardIdx !== -1) {
    const vParsed = parseVersion(version)
    if (!vParsed) return unknownResult
    for (let i = 0; i < wildcardIdx; i++) {
      if (!/^\d+$/.test(operandCoreParts[i])) return unknownResult
      if (parseInt(operandCoreParts[i], 10) !== (vParsed.core[i] ?? 0)) {
        return false
      }
    }
    return true
  }

  const vParsed = parseVersion(version)
  const tParsed = parseVersion(operand)
  if (!vParsed || !tParsed) return unknownResult

  const cmp = compareVersions(vParsed, tParsed)
  switch (op) {
    case '=':
      return cmp === 0
    case '>=':
      return cmp >= 0
    case '>':
      return cmp > 0
    case '<=':
      return cmp <= 0
    case '<':
      return cmp < 0
    case '^':
      return cmp >= 0 && (vParsed.core[0] ?? 0) === (tParsed.core[0] ?? 0)
    case '~':
      return (
        cmp >= 0 &&
        (vParsed.core[0] ?? 0) === (tParsed.core[0] ?? 0) &&
        (vParsed.core[1] ?? 0) === (tParsed.core[1] ?? 0)
      )
    default:
      return unknownResult
  }
}

export function matchesPredicate(
  version: string,
  pred: string | string[],
  unknownResult = true
): boolean {
  if (Array.isArray(pred)) {
    if (pred.length === 0) return true
    return pred.some((p) => matchesPredicate(version, p, unknownResult))
  }
  if (typeof pred !== 'string') return unknownResult
  const trimmed = pred.trim()
  if (trimmed === '' || trimmed === '*') return true

  const terms = trimmed.split(/\s+/).filter(Boolean)
  if (terms.length === 0) return true
  return terms.every((t) => matchSingleTerm(version, t, unknownResult))
}

function normalizeDepMap(raw: unknown): Record<string, string | string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, string | string[]> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string' || Array.isArray(v)) {
      out[k] = v as string | string[]
    }
  }
  return out
}

export function readFabricModMeta(jarPath: string): FabricModMeta | null {
  try {
    const zip = new AdmZip(jarPath)
    const entry = zip.getEntry('fabric.mod.json')
    if (!entry) return null
    let raw = entry.getData().toString('utf8').replace(/^\uFEFF/, '')
    let parsed: Record<string, unknown>
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>
    } catch {
      raw = raw.replace(/[\u0000-\u001F]/g, ' ')
      parsed = JSON.parse(raw) as Record<string, unknown>
    }
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.version !== 'string') {
      return null
    }
    const file = path.basename(jarPath)
    return {
      file,
      id: parsed.id,
      version: parsed.version,
      depends: normalizeDepMap(parsed.depends),
      breaks: normalizeDepMap(parsed.breaks),
      managed: file.startsWith('obsidian-managed-')
    }
  } catch {
    return null
  }
}

function pickKeeper(mods: FabricModMeta[]): FabricModMeta {
  const sorted = [...mods].sort((a, b) => {
    if (a.managed !== b.managed) return a.managed ? -1 : 1
    const pa = parseVersion(a.version)
    const pb = parseVersion(b.version)
    if (pa && pb) {
      const cmp = compareVersions(pb, pa)
      if (cmp !== 0) return cmp
    }
    return 0
  })
  return sorted[0]
}

function disableJarFile(modsDir: string, fileName: string): boolean {
  const src = path.join(modsDir, fileName)
  const dest = `${src}.disabled`
  try {
    if (!fs.existsSync(src)) return false
    if (fs.existsSync(dest)) {
      fs.unlinkSync(dest)
    }
    fs.renameSync(src, dest)
    return true
  } catch {
    return false
  }
}

export function validateModsFolder(modsDir: string): { disabled: string[]; messages: string[] } {
  const disabled: string[] = []
  const messages: string[] = []
  if (!fs.existsSync(modsDir)) return { disabled, messages }

  // 0. Remove obsolete ViaFabricPlus / ViaVersion jars (proxy servers handle multi-version natively)
  for (const fileName of fs.readdirSync(modsDir)) {
    if (/(viafabricplus|viaversion)/i.test(fileName) && /\.(jar|jar\.disabled)$/i.test(fileName)) {
      try {
        fs.unlinkSync(path.join(modsDir, fileName))
        disabled.push(fileName)
        messages.push(`Rimosso ${fileName} (ViaFabricPlus rimosso in Obsidian 6.0.0)`)
      } catch {
        // ignore locked file
      }
    }
  }

  const metas: FabricModMeta[] = []
  for (const fileName of fs.readdirSync(modsDir)) {
    if (!/\.jar$/i.test(fileName)) continue
    const fullPath = path.join(modsDir, fileName)
    try {
      if (!fs.statSync(fullPath).isFile()) continue
    } catch {
      continue
    }
    const meta = readFabricModMeta(fullPath)
    if (meta) metas.push(meta)
  }

  // 1. Deduplicate by mod id
  const byId = new Map<string, FabricModMeta[]>()
  for (const meta of metas) {
    const arr = byId.get(meta.id) ?? []
    arr.push(meta)
    byId.set(meta.id, arr)
  }

  const activeByFile = new Map<string, FabricModMeta>()
  const disabledIds = new Set<string>()

  for (const [id, list] of byId.entries()) {
    if (list.length === 1) {
      activeByFile.set(list[0].file, list[0])
      continue
    }
    const keeper = pickKeeper(list)
    activeByFile.set(keeper.file, keeper)
    for (const item of list) {
      if (item.file === keeper.file) continue
      if (disableJarFile(modsDir, item.file)) {
        disabled.push(item.file)
        messages.push(`Duplicato ${id}: disattivato ${item.file} (tenuto ${keeper.file})`)
      } else {
        messages.push(`Impossibile disattivare duplicato ${item.file} (${id})`)
      }
    }
  }

  // 2. Iterative dependency & breaks check (up to 10 passes until fixed point)
  for (let pass = 0; pass < 10; pass++) {
    let changed = false
    const activeById = new Map<string, FabricModMeta>()
    for (const m of activeByFile.values()) {
      activeById.set(m.id, m)
    }

    const toDisable: { meta: FabricModMeta; reason: string }[] = []

    for (const modA of activeByFile.values()) {
      // Check depends
      for (const [depId, pred] of Object.entries(modA.depends)) {
        if (SKIP_BUILTIN_DEPS.has(depId)) continue
        const depMod = activeById.get(depId)
        if (!depMod) {
          if (disabledIds.has(depId)) {
            toDisable.push({
              meta: modA,
              reason: `Dipendenza rimossa per ${modA.id}: disattivato ${modA.file} (manca ${depId})`
            })
            break
          }
          continue
        }
        if (!matchesPredicate(depMod.version, pred, true)) {
          toDisable.push({
            meta: modA,
            reason: `Dipendenza incompatibile per ${modA.id}: disattivato ${modA.file} (${depId} ${depMod.version} non soddisfa ${Array.isArray(pred) ? pred.join(' | ') : pred})`
          })
          break
        }
      }
    }

    for (const item of toDisable) {
      if (!activeByFile.has(item.meta.file)) continue
      if (disableJarFile(modsDir, item.meta.file)) {
        activeByFile.delete(item.meta.file)
        disabledIds.add(item.meta.id)
        disabled.push(item.meta.file)
        messages.push(item.reason)
        changed = true
      }
    }

    // Recompute activeById before checking breaks
    activeById.clear()
    for (const m of activeByFile.values()) {
      activeById.set(m.id, m)
    }

    const breaksDisable: { meta: FabricModMeta; reason: string }[] = []

    // Explicit VulkanMod safety: never let OpenGL-only render mods crash Fabric when VulkanMod is loaded
    if (activeById.has('vulkanmod')) {
      const vulkanConflicts = new Set([
        'sodium',
        'sodium-extra',
        'reeses-sodium-options',
        'iris',
        'immediatelyfast',
        'continuity',
        'indium',
        'moreculling',
        'skinlayers3d',
        'exordium',
        'enhancedblockentities',
        'nvidium'
      ])
      for (const m of activeByFile.values()) {
        if (vulkanConflicts.has(m.id)) {
          breaksDisable.push({
            meta: m,
            reason: `Modalità Vulkan attiva: disattivato ${m.file} (${m.id} è solo OpenGL e incompatibile con VulkanMod)`
          })
        }
      }
    }

    for (const modA of activeByFile.values()) {
      for (const [brkId, pred] of Object.entries(modA.breaks)) {
        if (SKIP_BUILTIN_DEPS.has(brkId)) continue
        const modB = activeById.get(brkId)
        if (!modB) continue
        if (matchesPredicate(modB.version, pred, false)) {
          breaksDisable.push({
            meta: modB,
            reason: `Conflitto ${modA.id} (${modA.version}) rompe ${modB.id} (${modB.version}): disattivato ${modB.file}`
          })
        }
      }
    }

    for (const item of breaksDisable) {
      if (!activeByFile.has(item.meta.file)) continue
      if (disableJarFile(modsDir, item.meta.file)) {
        activeByFile.delete(item.meta.file)
        disabledIds.add(item.meta.id)
        disabled.push(item.meta.file)
        messages.push(item.reason)
        changed = true
      }
    }

    if (!changed) break
  }

  return { disabled, messages }
}
