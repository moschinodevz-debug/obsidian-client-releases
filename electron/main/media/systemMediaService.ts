import crypto from 'crypto'
import axios from 'axios'
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { nativeImage, type NativeImage } from 'electron'

export interface SystemMediaState {
  active: boolean
  title: string
  artist: string
  playing: boolean
  thumbPngBase64: string | null
  coverHash: string
  accentRgb: number
  updatedAt: number
}

const DEFAULT_ACCENT_RGB = 0xa855f7

const PS_SMTC_SCRIPT = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await-WinRT($op, $type) {
  $m = $asTaskGeneric.MakeGenericMethod($type)
  $t = $m.Invoke($null, @($op))
  $t.Wait(1800) | Out-Null
  return $t.Result
}
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]
$mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$lastKey = ""
$lastThumbRetryAt = [DateTime]::MinValue
while ($true) {
  try {
    $sess = $mgr.GetCurrentSession()
    $pickPlaying = $false
    if ($null -eq $sess) {
      $pickPlaying = $true
    } else {
      try {
        $cinfo = $sess.GetPlaybackInfo()
        if ($null -eq $cinfo -or $cinfo.PlaybackStatus.ToString() -ne 'Playing') { $pickPlaying = $true }
      } catch { $pickPlaying = $true }
    }
    if ($pickPlaying) {
      try {
        $all = $mgr.GetSessions()
        if ($null -ne $all) {
          foreach ($s in $all) {
            try {
              $si = $s.GetPlaybackInfo()
              if ($null -ne $si -and $si.PlaybackStatus.ToString() -eq 'Playing') {
                $sess = $s
                break
              }
            } catch {}
          }
          if ($null -eq $sess -and $all.Count -gt 0) {
            $sess = $all[0]
          }
        }
      } catch {}
    }

    if ($null -eq $sess) {
      if ($lastKey -ne "__NONE__") {
        $lastKey = "__NONE__"
        [Console]::Out.WriteLine('{"active":false}')
        [Console]::Out.Flush()
      }
    } else {
      $props = Await-WinRT ($sess.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
      $info = $sess.GetPlaybackInfo()
      $playing = ($info.PlaybackStatus.ToString() -eq 'Playing')
      $title = ""
      $artist = ""
      if ($null -ne $props) {
        if ($props.Title) { $title = $props.Title.Trim() }
        if ($props.Artist) { $artist = $props.Artist.Trim() }
      }
      $key = "$title|$artist"
      $thumbField = "SAME"
      $needThumb = ($key -ne $lastKey)
      if (-not $needThumb -and $lastThumbRetryAt -ne [DateTime]::MinValue -and (([DateTime]::UtcNow - $lastThumbRetryAt).TotalSeconds -ge 3.0)) {
        $needThumb = $true
      }
      if ($needThumb) {
        $lastKey = $key
        $thumbField = ""
        $gotThumb = $false
        if ($null -ne $props -and $null -ne $props.Thumbnail) {
          try {
            $stream = Await-WinRT ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
            if ($null -ne $stream) {
              $netStream = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
              $ms = New-Object System.IO.MemoryStream
              $netStream.CopyTo($ms)
              $bytes = $ms.ToArray()
              $ms.Dispose()
              $netStream.Dispose()
              $stream.Dispose()
              if ($bytes.Length -gt 64 -and $bytes.Length -lt 4194304) {
                $thumbField = [Convert]::ToBase64String($bytes)
                $gotThumb = $true
              }
            }
          } catch {}
        }
        if ($gotThumb) {
          $lastThumbRetryAt = [DateTime]::MinValue
        } else {
          $lastThumbRetryAt = [DateTime]::UtcNow
        }
      }
      $payload = @{
        active = ($title.Length -gt 0)
        title = $title
        artist = $artist
        playing = $playing
        thumbB64 = $thumbField
      } | ConvertTo-Json -Compress
      [Console]::Out.WriteLine($payload)
      [Console]::Out.Flush()
    }
  } catch {
    [Console]::Out.WriteLine('{"active":false}')
    [Console]::Out.Flush()
  }
  Start-Sleep -Milliseconds 1200
}
`

function buildControlScript(action: 'playpause' | 'next' | 'previous'): string {
  const winrtCall =
    action === 'next'
      ? 'TrySkipNextAsync'
      : action === 'previous'
        ? 'TrySkipPreviousAsync'
        : 'TryTogglePlayPauseAsync'
  const vkCode = action === 'next' ? '0xB0' : action === 'previous' ? '0xB1' : '0xB3'
  return `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await-WinRT($op, $type) {
  $m = $asTaskGeneric.MakeGenericMethod($type)
  $t = $m.Invoke($null, @($op))
  $t.Wait(1500) | Out-Null
  return $t.Result
}
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
$ok = $false
try {
  $mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
  $sess = $mgr.GetCurrentSession()
  $pickPlaying = $false
  if ($null -eq $sess) {
    $pickPlaying = $true
  } else {
    try {
      $cinfo = $sess.GetPlaybackInfo()
      if ($null -eq $cinfo -or $cinfo.PlaybackStatus.ToString() -ne 'Playing') { $pickPlaying = $true }
    } catch { $pickPlaying = $true }
  }
  if ($pickPlaying) {
    try {
      $all = $mgr.GetSessions()
      if ($null -ne $all) {
        foreach ($s in $all) {
          try {
            $si = $s.GetPlaybackInfo()
            if ($null -ne $si -and $si.PlaybackStatus.ToString() -eq 'Playing') {
              $sess = $s
              break
            }
          } catch {}
        }
        if ($null -eq $sess -and $all.Count -gt 0) { $sess = $all[0] }
      }
    } catch {}
  }
  if ($null -ne $sess) {
    $ok = [bool](Await-WinRT ($sess.${winrtCall}()) ([bool]))
  }
} catch {}
if (-not $ok) {
  try {
    Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public static class Mk { [DllImport("user32.dll")] public static extern void keybd_event(byte v, byte s, uint f, UIntPtr e); }'
    [Mk]::keybd_event(${vkCode}, 0, 0, [UIntPtr]::Zero)
    [Mk]::keybd_event(${vkCode}, 0, 2, [UIntPtr]::Zero)
  } catch {}
}
`
}

function extractDominantAccentRgb(img: NativeImage): number {
  try {
    const small = img.resize({ width: 16, height: 16 })
    const buf = small.toBitmap()
    let bestScore = -1
    let bestR = 168
    let bestG = 85
    let bestB = 247
    let sumR = 0
    let sumG = 0
    let sumB = 0
    let count = 0

    for (let i = 0; i + 3 < buf.length; i += 4) {
      // Electron bitmap on Windows is BGRA
      const b = buf[i]
      const g = buf[i + 1]
      const r = buf[i + 2]
      const a = buf[i + 3]
      if (a < 120) continue
      sumR += r
      sumG += g
      sumB += b
      count++

      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const lum = (r * 0.299 + g * 0.587 + b * 0.114) / 255
      const sat = maxC === 0 ? 0 : (maxC - minC) / maxC
      if (lum < 0.14 || lum > 0.92) continue
      const score = sat * 1.6 + (1 - Math.abs(lum - 0.55)) * 0.5
      if (score > bestScore) {
        bestScore = score
        bestR = r
        bestG = g
        bestB = b
      }
    }

    if (bestScore < 0 && count > 0) {
      bestR = Math.round(sumR / count)
      bestG = Math.round(sumG / count)
      bestB = Math.round(sumB / count)
    }

    // Lift very dark colors so equalizer bars remain vivid against OLED black
    const lum = (bestR * 0.299 + bestG * 0.587 + bestB * 0.114) / 255
    if (lum < 0.35) {
      const lift = 0.42 - lum
      bestR = Math.min(255, Math.round(bestR + 255 * lift))
      bestG = Math.min(255, Math.round(bestG + 255 * lift))
      bestB = Math.min(255, Math.round(bestB + 255 * lift))
    }

    return ((bestR & 0xff) << 16) | ((bestG & 0xff) << 8) | (bestB & 0xff)
  } catch {
    return DEFAULT_ACCENT_RGB
  }
}

function cleanTrackQuery(title: string, artist: string): string {
  const t = title
    .replace(/\((feat\.|ft\.|prod\.|official|video|audio|lyrics)[^)]*\)/gi, '')
    .replace(/\[[^\]]*(official|video|audio|lyrics|hd|4k)[^\]]*\]/gi, '')
    .replace(/\s*-\s*(youtube|spotify|soundcloud|music)$/gi, '')
    .trim()
  const a = artist.replace(/,\s*.+$/, '').trim()
  return `${t} ${a}`.trim()
}

interface CachedCover {
  b64: string
  hash: string
  accentRgb: number
}

class SystemMediaService {
  private child: ChildProcessWithoutNullStreams | null = null
  private started = false
  private thumbCache = new Map<string, CachedCover>()
  private fallbackAttempted = new Set<string>()
  private fallbackInFlight = new Set<string>()
  private current: SystemMediaState = {
    active: false,
    title: '',
    artist: '',
    playing: false,
    thumbPngBase64: null,
    coverHash: '',
    accentRgb: DEFAULT_ACCENT_RGB,
    updatedAt: 0
  }

  public start(): void {
    if (this.started || process.platform !== 'win32') return
    this.started = true
    this.spawnWatcher()
  }

  private spawnWatcher(): void {
    if (!this.started || process.platform !== 'win32') return
    try {
      const encoded = Buffer.from(PS_SMTC_SCRIPT, 'utf16le').toString('base64')
      const ps = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
        { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] }
      )
      this.child = ps

      let buf = ''
      ps.stdout.setEncoding('utf8')
      ps.stdout.on('data', (chunk: string) => {
        buf += chunk
        let idx = buf.indexOf('\n')
        while (idx >= 0) {
          const line = buf.slice(0, idx).trim()
          buf = buf.slice(idx + 1)
          idx = buf.indexOf('\n')
          if (line.startsWith('{')) {
            this.handleJsonLine(line)
          }
        }
      })

      ps.on('exit', () => {
        if (this.child === ps) this.child = null
      })
      ps.on('error', () => {
        if (this.child === ps) this.child = null
      })
    } catch {
      this.child = null
    }
  }

  private cacheCover(key: string, img: NativeImage): CachedCover | null {
    if (img.isEmpty()) return null
    const resized = img.resize({ width: 96, height: 96 })
    const pngBuf = resized.toPNG()
    const b64 = pngBuf.toString('base64')
    const hash = crypto.createHash('sha1').update(pngBuf).digest('hex').slice(0, 12)
    const accentRgb = extractDominantAccentRgb(resized)
    const entry: CachedCover = { b64, hash, accentRgb }
    if (this.thumbCache.size > 32) {
      const firstKey = this.thumbCache.keys().next().value
      if (firstKey) this.thumbCache.delete(firstKey)
    }
    this.thumbCache.set(key, entry)
    return entry
  }

  private async fetchFallbackAlbumArt(key: string, title: string, artist: string): Promise<void> {
    if (this.fallbackAttempted.has(key) || this.fallbackInFlight.has(key)) return
    const query = cleanTrackQuery(title, artist)
    if (query.length < 2) return
    this.fallbackInFlight.add(key)
    this.fallbackAttempted.add(key)
    if (this.fallbackAttempted.size > 80) {
      const first = this.fallbackAttempted.values().next().value
      if (first) this.fallbackAttempted.delete(first)
    }

    try {
      let artUrl: string | null = null

      // 1. iTunes Search API (fast, free, high-res square album art)
      try {
        const res = await axios.get<{ results?: Array<{ artworkUrl100?: string }> }>(
          'https://itunes.apple.com/search',
          {
            params: { term: query, media: 'music', limit: 1 },
            timeout: 5000
          }
        )
        const rawUrl = res.data?.results?.[0]?.artworkUrl100
        if (rawUrl) {
          artUrl = rawUrl.replace('100x100bb', '200x200bb')
        }
      } catch {
        // try Deezer
      }

      // 2. Deezer Search API fallback
      if (!artUrl) {
        try {
          const dz = await axios.get<{
            data?: Array<{ album?: { cover_medium?: string; cover?: string } }>
          }>('https://api.deezer.com/search', {
            params: { q: query, limit: 1 },
            timeout: 5000
          })
          artUrl = dz.data?.data?.[0]?.album?.cover_medium ?? dz.data?.data?.[0]?.album?.cover ?? null
        } catch {
          // no fallback art found
        }
      }

      if (!artUrl) return

      const imgRes = await axios.get<ArrayBuffer>(artUrl, {
        responseType: 'arraybuffer',
        timeout: 6000
      })
      const img = nativeImage.createFromBuffer(Buffer.from(imgRes.data))
      const cached = this.cacheCover(key, img)
      if (cached && `${this.current.title}|${this.current.artist}` === key && this.current.active) {
        this.current = {
          ...this.current,
          thumbPngBase64: cached.b64,
          coverHash: cached.hash,
          accentRgb: cached.accentRgb,
          updatedAt: Date.now()
        }
      }
    } catch {
      // silent non-fatal fallback
    } finally {
      this.fallbackInFlight.delete(key)
    }
  }

  private handleJsonLine(line: string): void {
    try {
      const parsed = JSON.parse(line) as {
        active?: boolean
        title?: string
        artist?: string
        playing?: boolean
        thumbB64?: string
      }
      if (!parsed.active || !parsed.title) {
        this.current = {
          active: false,
          title: '',
          artist: '',
          playing: false,
          thumbPngBase64: null,
          coverHash: '',
          accentRgb: DEFAULT_ACCENT_RGB,
          updatedAt: Date.now()
        }
        return
      }

      const title = String(parsed.title)
      const artist = String(parsed.artist ?? '')
      const key = `${title}|${artist}`
      let cached = this.thumbCache.get(key) ?? null

      if (parsed.thumbB64 && parsed.thumbB64 !== 'SAME') {
        try {
          const raw = Buffer.from(parsed.thumbB64, 'base64')
          const img = nativeImage.createFromBuffer(raw)
          const saved = this.cacheCover(key, img)
          if (saved) cached = saved
        } catch {
          // keep previous cached if any
        }
      }

      this.current = {
        active: true,
        title,
        artist,
        playing: Boolean(parsed.playing),
        thumbPngBase64: cached?.b64 ?? null,
        coverHash: cached?.hash ?? '',
        accentRgb: cached?.accentRgb ?? DEFAULT_ACCENT_RGB,
        updatedAt: Date.now()
      }

      if (!cached && !this.fallbackAttempted.has(key)) {
        void this.fetchFallbackAlbumArt(key, title, artist)
      }
    } catch {
      // ignore malformed JSON line
    }
  }

  public getCurrentMedia(): SystemMediaState {
    return this.current
  }

  public control(action: 'playpause' | 'next' | 'previous'): boolean {
    if (process.platform !== 'win32') return false
    try {
      const encoded = Buffer.from(buildControlScript(action), 'utf16le').toString('base64')
      const ctrl = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
        { windowsHide: true, stdio: 'ignore' }
      )
      ctrl.unref()
      if (action === 'playpause' && this.current.active) {
        this.current = {
          ...this.current,
          playing: !this.current.playing,
          updatedAt: Date.now()
        }
      }
      return true
    } catch {
      return false
    }
  }

  public stop(): void {
    this.started = false
    if (this.child) {
      try {
        this.child.kill()
      } catch {
        // ignore
      }
      this.child = null
    }
  }
}

export const systemMediaService = new SystemMediaService()
