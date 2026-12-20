export interface LatestReleaseInfo {
  version: string
  tag: string
  name: string
  publishedAt: string
  downloadUrl: string
  fileName: string
  sizeBytes: number
  releaseUrl: string
  notes: string
}

const GITHUB_REPO = 'moschinodevz-debug/obsidian-client-releases'

export async function fetchLatestRelease(): Promise<LatestReleaseInfo | null> {
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: {
        'User-Agent': 'ObsidianClientWeb/5.0',
        Accept: 'application/vnd.github+json'
      },
      next: { revalidate: 120 }
    })
    if (!res.ok) return null
    const data = (await res.json()) as {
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

    const tag = String(data.tag_name || '')
    const version = tag.replace(/^v/i, '') || '5.0.0'
    const exeAsset =
      data.assets?.find((a) => a.name && /^ObsidianClient-Setup-.*\.exe$/i.test(a.name)) ??
      data.assets?.find((a) => a.name && a.name.toLowerCase().endsWith('.exe'))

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
      notes: String(data.body || '')
    }
  } catch {
    return null
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Windows x64'
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(1)} MB`
}
