export interface ReleaseChange {
  title?: string
  text: string
}

export interface ReleaseItem {
  version: string
  tag: string
  name: string
  publishedAt: string
  downloadUrl: string
  fileName: string
  sizeBytes: number
  releaseUrl: string
  sha256Url: string | null
  notes: string
  changes: ReleaseChange[]
}

export type LatestReleaseInfo = ReleaseItem

const GITHUB_REPO = 'moschinodevz-debug/obsidian-client-releases'

interface GitHubReleasePayload {
  draft?: boolean
  prerelease?: boolean
  tag_name?: string
  name?: string
  published_at?: string
  html_url?: string
  body?: string
  assets?: Array<{
    name?: string
    browser_download_url?: string
    size?: number
  }>
}

function stripInlineMarkdown(input: string): string {
  return input
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractVersionChanges(notes: string, version: string): ReleaseChange[] {
  const raw = (notes || '').trim()
  if (!raw) return []

  const cleanVer = version.replace(/^v/i, '').trim()
  const lines = raw.split(/\r?\n/)

  // Slice ONLY the section belonging to this version if multiple versions are concatenated
  let collecting = false
  let foundSpecificHeader = false
  const sectionLines: string[] = []

  const versionHeaderRe = /^#{1,3}\s+(?:Obsidian\s+Client|Correzioni|Novita(?:\s+incluse\s+da)?)\s+v?([0-9]+\.[0-9]+(?:\.[0-9]+)?)/i

  for (const line of lines) {
    const trimmed = line.trim()
    const hdrMatch = versionHeaderRe.exec(trimmed)
    if (hdrMatch) {
      const hdrVer = hdrMatch[1]
      if (hdrVer === cleanVer) {
        collecting = true
        foundSpecificHeader = true
        continue
      } else if (collecting) {
        break
      }
      continue
    }
    if (collecting) {
      sectionLines.push(line)
    }
  }

  const targetLines = foundSpecificHeader ? sectionLines : lines
  const items: ReleaseChange[] = []

  for (const rawLine of targetLines) {
    const trimmed = rawLine.trim()
    if (!trimmed) continue
    // Skip markdown section headers inside the slice
    if (/^#{1,6}\s/.test(trimmed)) continue
    if (!/^[-*]\s+/.test(trimmed) && foundSpecificHeader) continue

    const bullet = trimmed.replace(/^[-*]\s+/, '').trim()
    if (!bullet) continue

    // Parse optional "**Title**: description" cleanly
    const boldTitleMatch = /^\*\*([^*]+)\*\*\s*(?::\s*(.*)|—\s*(.*)|-\s*(.*))?$/.exec(bullet)
    if (boldTitleMatch) {
      const title = stripInlineMarkdown(boldTitleMatch[1])
      const restRaw = (boldTitleMatch[2] ?? boldTitleMatch[3] ?? boldTitleMatch[4] ?? '').trim()
      const text = stripInlineMarkdown(restRaw)
      if (text) {
        items.push({ title, text })
      } else if (title) {
        items.push({ text: title })
      }
    } else {
      const cleaned = stripInlineMarkdown(bullet)
      if (cleaned) {
        items.push({ text: cleaned })
      }
    }

    if (items.length >= 14) break
  }

  return items
}

function mapGitHubRelease(data: GitHubReleasePayload): ReleaseItem {
  const tag = String(data.tag_name || '')
  const version = tag.replace(/^v/i, '') || '5.0.0'
  const exeAsset =
    data.assets?.find((a) => a.name && /^ObsidianClient-Setup-.*\.exe$/i.test(a.name)) ??
    data.assets?.find((a) => a.name && a.name.toLowerCase().endsWith('.exe'))
  const shaAsset = data.assets?.find((a) => a.name && /sha256sums\.txt$/i.test(a.name))
  const notes = String(data.body || '')

  return {
    version,
    tag: tag || `v${version}`,
    name: String(data.name || `Obsidian Client ${tag || version}`),
    publishedAt: String(data.published_at || ''),
    downloadUrl:
      exeAsset?.browser_download_url ||
      `https://github.com/${GITHUB_REPO}/releases/latest`,
    fileName: exeAsset?.name || `ObsidianClient-Setup-${version}.exe`,
    sizeBytes: typeof exeAsset?.size === 'number' ? exeAsset.size : 0,
    releaseUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
    sha256Url: shaAsset?.browser_download_url || null,
    notes,
    changes: extractVersionChanges(notes, version)
  }
}

export async function fetchAllReleases(limit = 15): Promise<ReleaseItem[]> {
  try {
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=${Math.min(30, Math.max(1, limit))}`,
      {
        headers: {
          'User-Agent': 'ObsidianClientWeb/5.0',
          Accept: 'application/vnd.github+json'
        },
        next: { revalidate: 30 }
      }
    )
    if (!res.ok) return []
    const list = (await res.json()) as GitHubReleasePayload[]
    if (!Array.isArray(list)) return []
    return list
      .filter((item) => item && !item.draft && !item.prerelease && item.tag_name)
      .map(mapGitHubRelease)
  } catch {
    return []
  }
}

export async function fetchLatestRelease(): Promise<LatestReleaseInfo | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: {
        'User-Agent': 'ObsidianClientWeb/5.0',
        Accept: 'application/vnd.github+json'
      },
      next: { revalidate: 30 }
    })
    if (!res.ok) {
      const all = await fetchAllReleases(1)
      return all[0] ?? null
    }
    const data = (await res.json()) as GitHubReleasePayload
    return mapGitHubRelease(data)
  } catch {
    return null
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Windows x64'
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(1)} MB`
}
