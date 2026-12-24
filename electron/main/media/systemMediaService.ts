import crypto from 'crypto'
import axios from 'axios'
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { nativeImage, type NativeImage } from 'electron'

export interface SystemMediaState {
  active: boolean
  title: string
  artist: string
  playing: boolean
  positionMs: number
  durationMs: number
  thumbPngBase64: string | null
  coverHash: string
  accentRgb: number
  updatedAt: number
}

const DEFAULT_ACCENT_RGB = 0xa855f7

const PS_SMTC_SCRIPT = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -TypeDefinition @'
using System;
using System.Collections.Concurrent;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class ObsMediaHost {
  [DllImport("user32.dll")]
  public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

  public static readonly ConcurrentQueue<string> CmdQueue = new ConcurrentQueue<string>();
  public static readonly AutoResetEvent Wake = new AutoResetEvent(false);
  private static volatile bool _closed = false;
  public static bool IsClosed { get { return _closed; } }

  public static void StartStdinReader() {
    Thread t = new Thread(() => {
      try {
        using (Stream s = Console.OpenStandardInput())
        using (StreamReader sr = new StreamReader(s, Encoding.UTF8, false, 128, true)) {
          string line;
          while ((line = sr.ReadLine()) != null) {
            line = line.Trim();
            if (line.Length > 0) {
              CmdQueue.Enqueue(line);
              Wake.Set();
            }
          }
        }
      } catch {}
      _closed = true;
      Wake.Set();
    });
    t.IsBackground = true;
    t.Start();
  }
}
'@

$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await-WinRT($op, $type) {
  $m = $asTaskGeneric.MakeGenericMethod($type)
  $t = $m.Invoke($null, @($op))
  $t.Wait(1500) | Out-Null
  return $t.Result
}

[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]
$mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])

$lastKey = ""
$lastStateSig = ""
$lastEmitAt = [DateTime]::MinValue
$lastThumbRetryAt = [DateTime]::MinValue
$lastAckSeq = 0L
$stickyAppId = ""

function Is-MusicApp($appId) {
  if ([string]::IsNullOrEmpty($appId)) { return $false }
  return $appId -match '(?i)(spotify|music|tidal|deezer|soundcloud|foobar|aimp|vlc)'
}

function Get-BestSession($mgrObj) {
  if ($null -eq $mgrObj) { return $null }
  $all = $null
  try { $all = $mgrObj.GetSessions() } catch {}

  $playingMusic = $null
  $playingAny = $null
  $stickyMatch = $null
  $musicMatch = $null
  $firstAny = $null

  if ($null -ne $all) {
    foreach ($s in $all) {
      if ($null -eq $firstAny) { $firstAny = $s }
      $aid = ""
      try { $aid = [string]$s.SourceAppUserModelId } catch {}
      $isMusic = Is-MusicApp $aid
      $isPlaying = $false
      try {
        $si = $s.GetPlaybackInfo()
        if ($null -ne $si -and $si.PlaybackStatus.ToString() -eq 'Playing') { $isPlaying = $true }
      } catch {}

      if ($isPlaying) {
        if ($isMusic -and $null -eq $playingMusic) { $playingMusic = $s }
        if ($null -eq $playingAny) { $playingAny = $s }
      }
      if ($script:stickyAppId -ne "" -and $aid -eq $script:stickyAppId -and $null -eq $stickyMatch) {
        $stickyMatch = $s
      }
      if ($isMusic -and $null -eq $musicMatch) {
        $musicMatch = $s
      }
    }
  }

  $chosen = $null
  if ($null -ne $playingMusic) {
    $chosen = $playingMusic
  } elseif ($null -ne $playingAny) {
    $chosen = $playingAny
  } elseif ($null -ne $stickyMatch) {
    $chosen = $stickyMatch
  } elseif ($null -ne $musicMatch) {
    $chosen = $musicMatch
  } else {
    try { $chosen = $mgrObj.GetCurrentSession() } catch {}
    if ($null -eq $chosen) { $chosen = $firstAny }
  }

  if ($null -ne $chosen) {
    try {
      $cAid = [string]$chosen.SourceAppUserModelId
      $cInfo = $chosen.GetPlaybackInfo()
      if ($cAid -ne "" -and ((Is-MusicApp $cAid) -or ($null -ne $cInfo -and $cInfo.PlaybackStatus.ToString() -eq 'Playing'))) {
        $script:stickyAppId = $cAid
      }
    } catch {}
  }
  return $chosen
}

function Read-SessionSnapshot($sess) {
  $props = Await-WinRT ($sess.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
  $info = $sess.GetPlaybackInfo()
  $playing = ($null -ne $info -and $info.PlaybackStatus.ToString() -eq 'Playing')
  $title = ""
  $artist = ""
  if ($null -ne $props) {
    if ($props.Title) { $title = $props.Title.Trim() }
    if ($props.Artist) { $artist = $props.Artist.Trim() }
  }
  $posMs = 0L
  $durMs = 0L
  $tlSig = "0|0|0"
  try {
    $tl = $sess.GetTimelineProperties()
    if ($null -ne $tl) {
      $startMs = [double]$tl.StartTime.TotalMilliseconds
      $endMs = [double]$tl.EndTime.TotalMilliseconds
      $rawDur = [Math]::Max(0.0, $endMs - $startMs)
      $durMs = [long]$rawDur
      $rawPos = [double]$tl.Position.TotalMilliseconds - $startMs
      $lastUpd = $tl.LastUpdatedTime
      if ($playing -and $lastUpd.Year -gt 2000) {
        $elapsed = ([DateTimeOffset]::UtcNow - $lastUpd).TotalMilliseconds
        if ($elapsed -gt 0.0 -and $elapsed -lt 86400000.0) {
          $rawPos += $elapsed
        }
      }
      if ($rawPos -lt 0.0) { $rawPos = 0.0 }
      if ($durMs -gt 0L -and $rawPos -gt $rawDur) { $rawPos = $rawDur }
      $posMs = [long]$rawPos
      $tlSig = "$([long]$tl.Position.TotalMilliseconds)|$($lastUpd.Ticks)|$durMs"
    }
  } catch {}
  return @{
    props = $props
    playing = $playing
    title = $title
    artist = $artist
    posMs = $posMs
    durMs = $durMs
    tlSig = $tlSig
  }
}

[ObsMediaHost]::StartStdinReader()

while (-not [ObsMediaHost]::IsClosed) {
  $forceEmit = $false
  $rawLine = $null
  while ([ObsMediaHost]::CmdQueue.TryDequeue([ref]$rawLine)) {
    $parts = $rawLine.Split(':', 2)
    $cmdSeq = 0L
    $cmd = ""
    if ($parts.Length -eq 2) {
      [void][long]::TryParse($parts[0], [ref]$cmdSeq)
      $cmd = $parts[1].Trim().ToLowerInvariant()
    } else {
      $cmd = $rawLine.Trim().ToLowerInvariant()
    }
    if ($cmdSeq -gt $lastAckSeq) { $lastAckSeq = $cmdSeq }

    if ($cmd -eq 'playpause' -or $cmd -eq 'next' -or $cmd -eq 'previous') {
      $csess = Get-BestSession $mgr
      $prevPlaying = $false
      $prevTitle = ""
      if ($null -ne $csess) {
        try {
          $pSnap = Read-SessionSnapshot $csess
          $prevPlaying = $pSnap.playing
          $prevTitle = $pSnap.title
        } catch {}
      }

      $didWinrt = $false
      if ($null -ne $csess) {
        try {
          if ($cmd -eq 'next') {
            $didWinrt = [bool](Await-WinRT ($csess.TrySkipNextAsync()) ([bool]))
          } elseif ($cmd -eq 'previous') {
            $didWinrt = [bool](Await-WinRT ($csess.TrySkipPreviousAsync()) ([bool]))
          } else {
            if ($prevPlaying) {
              $didWinrt = [bool](Await-WinRT ($csess.TryPauseAsync()) ([bool]))
            } else {
              $didWinrt = [bool](Await-WinRT ($csess.TryPlayAsync()) ([bool]))
            }
            if (-not $didWinrt) {
              $didWinrt = [bool](Await-WinRT ($csess.TryTogglePlayPauseAsync()) ([bool]))
            }
          }
        } catch { $didWinrt = $false }
      }
      if (-not $didWinrt) {
        try {
          $vk = if ($cmd -eq 'next') { [byte]0xB0 } elseif ($cmd -eq 'previous') { [byte]0xB1 } else { [byte]0xB3 }
          [ObsMediaHost]::keybd_event($vk, 0, 0, [UIntPtr]::Zero)
          [ObsMediaHost]::keybd_event($vk, 0, 2, [UIntPtr]::Zero)
        } catch {}
      }

      # Poll tightly in 35ms steps (up to 420ms) until the actual transition settles
      $sw = [System.Diagnostics.Stopwatch]::StartNew()
      while ($sw.ElapsedMilliseconds -lt 420) {
        Start-Sleep -Milliseconds 35
        $checkSess = Get-BestSession $mgr
        if ($null -eq $checkSess) { break }
        try {
          if ($cmd -eq 'playpause') {
            $ci = $checkSess.GetPlaybackInfo()
            $nowPlay = ($null -ne $ci -and $ci.PlaybackStatus.ToString() -eq 'Playing')
            if ($nowPlay -ne $prevPlaying) { break }
          } else {
            $cp = Await-WinRT ($checkSess.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
            $nowTitle = if ($null -ne $cp -and $cp.Title) { $cp.Title.Trim() } else { "" }
            if ($nowTitle -ne "" -and $nowTitle -ne $prevTitle) { break }
          }
        } catch { break }
      }
      $forceEmit = $true
    }
  }

  try {
    $sess = Get-BestSession $mgr
    if ($null -eq $sess) {
      if ($lastKey -ne "__NONE__" -or $forceEmit) {
        $lastKey = "__NONE__"
        $lastStateSig = "__NONE__"
        $lastEmitAt = [DateTime]::UtcNow
        $emptyPayload = @{
          active = $false
          ackSeq = $lastAckSeq
        } | ConvertTo-Json -Compress
        [Console]::Out.WriteLine($emptyPayload)
        [Console]::Out.Flush()
      }
    } else {
      $snap = Read-SessionSnapshot $sess
      $props = $snap.props
      $playing = $snap.playing
      $title = $snap.title
      $artist = $snap.artist
      $posMs = $snap.posMs
      $durMs = $snap.durMs
      $tlSig = $snap.tlSig

      $key = "$title|$artist"
      $thumbField = "SAME"
      $needThumb = ($key -ne $lastKey)
      if (-not $needThumb -and $lastThumbRetryAt -ne [DateTime]::MinValue -and (([DateTime]::UtcNow - $lastThumbRetryAt).TotalSeconds -ge 2.5)) {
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

      $stateSig = "$key|$playing|$tlSig"
      $msSinceEmit = ([DateTime]::UtcNow - $lastEmitAt).TotalMilliseconds
      $shouldEmit = $forceEmit -or ($stateSig -ne $lastStateSig) -or ($thumbField -ne "SAME") -or ($playing -and $msSinceEmit -ge 1000.0)
      if ($shouldEmit) {
        $lastStateSig = $stateSig
        $lastEmitAt = [DateTime]::UtcNow
        $payload = @{
          active = ($title.Length -gt 0)
          title = $title
          artist = $artist
          playing = $playing
          positionMs = $posMs
          durationMs = $durMs
          thumbB64 = $thumbField
          ackSeq = $lastAckSeq
        } | ConvertTo-Json -Compress
        [Console]::Out.WriteLine($payload)
        [Console]::Out.Flush()
      }
    }
  } catch {
    if ($forceEmit -or $lastKey -ne "__ERR__") {
      $lastKey = "__ERR__"
      $errPayload = @{
        active = $false
        ackSeq = $lastAckSeq
      } | ConvertTo-Json -Compress
      [Console]::Out.WriteLine($errPayload)
      [Console]::Out.Flush()
    }
  }

  [void][ObsMediaHost]::Wake.WaitOne(180)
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
  $all = $null
  try { $all = $mgr.GetSessions() } catch {}
  if ($null -ne $all) {
    foreach ($s in $all) {
      try {
        if ($s.SourceAppUserModelId -match '(?i)spotify') { $sess = $s; break }
      } catch {}
    }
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

interface SyncWaiter {
  targetSeq: number
  resolve: () => void
}

class SystemMediaService {
  private child: ChildProcessWithoutNullStreams | null = null
  private started = false
  private restartAttempts = 0
  private restartTimer: ReturnType<typeof setTimeout> | null = null
  private cmdSeq = 0
  private lastAckSeq = 0
  private timelineAnchorPosMs = 0
  private timelineAnchorAtMs = 0
  private thumbCache = new Map<string, CachedCover>()
  private fallbackAttempted = new Set<string>()
  private fallbackInFlight = new Set<string>()
  private syncWaiters: SyncWaiter[] = []
  private current: SystemMediaState = {
    active: false,
    title: '',
    artist: '',
    playing: false,
    positionMs: 0,
    durationMs: 0,
    thumbPngBase64: null,
    coverHash: '',
    accentRgb: DEFAULT_ACCENT_RGB,
    updatedAt: 0
  }

  public start(): void {
    if (this.started || process.platform !== 'win32') return
    this.started = true
    this.restartAttempts = 0
    this.spawnWatcher()
  }

  private spawnWatcher(): void {
    if (!this.started || process.platform !== 'win32') return
    try {
      const encoded = Buffer.from(PS_SMTC_SCRIPT, 'utf16le').toString('base64')
      const ps = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-InputFormat', 'None', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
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
        this.scheduleRestart()
      })
      ps.on('error', () => {
        if (this.child === ps) this.child = null
        this.scheduleRestart()
      })
    } catch {
      this.child = null
      this.scheduleRestart()
    }
  }

  private scheduleRestart(): void {
    if (!this.started || this.restartTimer || this.restartAttempts >= 5) return
    this.restartAttempts++
    const delayMs = 800 * this.restartAttempts
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null
      if (this.started && !this.child) {
        this.spawnWatcher()
      }
    }, delayMs)
  }

  private computeLivePositionMs(): number {
    if (!this.current.active) return 0
    let pos = this.timelineAnchorPosMs
    if (this.current.playing && this.timelineAnchorAtMs > 0) {
      pos += Math.max(0, Date.now() - this.timelineAnchorAtMs)
    }
    if (this.current.durationMs > 0) {
      return Math.min(this.current.durationMs, Math.max(0, Math.round(pos)))
    }
    return Math.max(0, Math.round(pos))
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
      try {
        const res = await axios.get<{ results?: Array<{ artworkUrl100?: string }> }>(
          'https://itunes.apple.com/search',
          { params: { term: query, media: 'music', limit: 1 }, timeout: 5000 }
        )
        const rawUrl = res.data?.results?.[0]?.artworkUrl100
        if (rawUrl) artUrl = rawUrl.replace('100x100bb', '200x200bb')
      } catch {
        // try Deezer
      }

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
        positionMs?: number
        durationMs?: number
        thumbB64?: string
        ackSeq?: number
      }
      const ackSeq = typeof parsed.ackSeq === 'number' && Number.isFinite(parsed.ackSeq) ? parsed.ackSeq : 0
      if (ackSeq > this.lastAckSeq) {
        this.lastAckSeq = ackSeq
      }

      if (this.restartAttempts > 0) this.restartAttempts = 0

      if (!parsed.active || !parsed.title) {
        this.timelineAnchorPosMs = 0
        this.timelineAnchorAtMs = Date.now()
        this.current = {
          active: false,
          title: '',
          artist: '',
          playing: false,
          positionMs: 0,
          durationMs: 0,
          thumbPngBase64: null,
          coverHash: '',
          accentRgb: DEFAULT_ACCENT_RGB,
          updatedAt: Date.now()
        }
        this.flushSyncWaiters(this.lastAckSeq)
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

      const posMs = typeof parsed.positionMs === 'number' && Number.isFinite(parsed.positionMs)
        ? Math.max(0, Math.round(parsed.positionMs))
        : 0
      const durMs = typeof parsed.durationMs === 'number' && Number.isFinite(parsed.durationMs)
        ? Math.max(0, Math.round(parsed.durationMs))
        : 0
      const now = Date.now()

      this.timelineAnchorPosMs = durMs > 0 ? Math.min(durMs, posMs) : posMs
      this.timelineAnchorAtMs = now

      this.current = {
        active: true,
        title,
        artist,
        playing: Boolean(parsed.playing),
        positionMs: this.timelineAnchorPosMs,
        durationMs: durMs,
        thumbPngBase64: cached?.b64 ?? null,
        coverHash: cached?.hash ?? '',
        accentRgb: cached?.accentRgb ?? DEFAULT_ACCENT_RGB,
        updatedAt: now
      }

      this.flushSyncWaiters(this.lastAckSeq)

      if (!cached && !this.fallbackAttempted.has(key)) {
        void this.fetchFallbackAlbumArt(key, title, artist)
      }
    } catch {
      // ignore malformed JSON line
    }
  }

  private flushSyncWaiters(ackSeq: number): void {
    if (this.syncWaiters.length === 0) return
    const remaining: SyncWaiter[] = []
    for (const w of this.syncWaiters) {
      if (ackSeq >= w.targetSeq) {
        try {
          w.resolve()
        } catch {
          // ignore
        }
      } else {
        remaining.push(w)
      }
    }
    this.syncWaiters = remaining
  }

  public getCurrentMedia(): SystemMediaState {
    if (!this.current.active) return this.current
    return {
      ...this.current,
      positionMs: this.computeLivePositionMs()
    }
  }

  private sendCommand(action: 'playpause' | 'next' | 'previous'): number | null {
    if (process.platform !== 'win32') return null
    try {
      if (action === 'playpause' && this.current.active) {
        const livePos = this.computeLivePositionMs()
        this.timelineAnchorPosMs = livePos
        this.timelineAnchorAtMs = Date.now()
        this.current = {
          ...this.current,
          playing: !this.current.playing,
          positionMs: livePos,
          updatedAt: Date.now()
        }
      }
      if (this.child && !this.child.killed && this.child.stdin && !this.child.stdin.destroyed) {
        const seq = ++this.cmdSeq
        this.child.stdin.write(`${seq}:${action}\n`)
        return seq
      }
      const encoded = Buffer.from(buildControlScript(action), 'utf16le').toString('base64')
      const ctrl = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-InputFormat', 'None', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
        { windowsHide: true, stdio: 'ignore' }
      )
      ctrl.unref()
      return null
    } catch {
      return null
    }
  }

  public control(action: 'playpause' | 'next' | 'previous'): boolean {
    return this.sendCommand(action) !== null || process.platform === 'win32'
  }

  public async controlAndSync(
    action: 'playpause' | 'next' | 'previous',
    maxWaitMs = 550
  ): Promise<SystemMediaState> {
    const seq = this.sendCommand(action)
    if (seq === null) {
      return this.getCurrentMedia()
    }
    await new Promise<void>((resolve) => {
      let settled = false
      const done = () => {
        if (settled) return
        settled = true
        clearTimeout(timer)
        resolve()
      }
      const timer = setTimeout(done, maxWaitMs)
      this.syncWaiters.push({ targetSeq: seq, resolve: done })
    })
    return this.getCurrentMedia()
  }

  public stop(): void {
    this.started = false
    if (this.restartTimer) {
      clearTimeout(this.restartTimer)
      this.restartTimer = null
    }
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
