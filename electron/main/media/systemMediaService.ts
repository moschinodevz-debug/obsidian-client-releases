import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import { nativeImage } from 'electron'

export interface SystemMediaState {
  active: boolean
  title: string
  artist: string
  playing: boolean
  thumbPngBase64: string | null
  updatedAt: number
}

const PS_SMTC_SCRIPT = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await-WinRT($op, $type) {
  $m = $asTaskGeneric.MakeGenericMethod($type)
  $t = $m.Invoke($null, @($op))
  $t.Wait(1500) | Out-Null
  return $t.Result
}
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
[void][Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$mgr = Await-WinRT ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$lastKey = ""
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
      if ($key -ne $lastKey) {
        $lastKey = $key
        $thumbField = ""
        if ($null -ne $props -and $null -ne $props.Thumbnail) {
          try {
            $stream = Await-WinRT ($props.Thumbnail.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
            if ($null -ne $stream -and $stream.Size -gt 0 -and $stream.Size -lt 2097152) {
              $size = [uint32]$stream.Size
              $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
              $null = Await-WinRT ($reader.LoadAsync($size)) ([uint32])
              $bytes = [byte[]]::new($size)
              $reader.ReadBytes($bytes)
              $thumbField = [Convert]::ToBase64String($bytes)
              $reader.Dispose()
              $stream.Dispose()
            }
          } catch {}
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
  Start-Sleep -Milliseconds 1300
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
  if ($null -eq $sess) {
    $all = $mgr.GetSessions()
    if ($null -ne $all -and $all.Count -gt 0) { $sess = $all[0] }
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

class SystemMediaService {
  private child: ChildProcessWithoutNullStreams | null = null
  private started = false
  private thumbCache = new Map<string, string | null>()
  private current: SystemMediaState = {
    active: false,
    title: '',
    artist: '',
    playing: false,
    thumbPngBase64: null,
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
          updatedAt: Date.now()
        }
        return
      }

      const title = String(parsed.title)
      const artist = String(parsed.artist ?? '')
      const key = `${title}|${artist}`
      let thumbPngBase64: string | null = this.thumbCache.get(key) ?? null

      if (parsed.thumbB64 && parsed.thumbB64 !== 'SAME') {
        try {
          const raw = Buffer.from(parsed.thumbB64, 'base64')
          const img = nativeImage.createFromBuffer(raw)
          if (!img.isEmpty()) {
            const resized = img.resize({ width: 64, height: 64 })
            thumbPngBase64 = resized.toPNG().toString('base64')
            if (this.thumbCache.size > 24) {
              const firstKey = this.thumbCache.keys().next().value
              if (firstKey) this.thumbCache.delete(firstKey)
            }
            this.thumbCache.set(key, thumbPngBase64)
          }
        } catch {
          thumbPngBase64 = null
        }
      }

      this.current = {
        active: true,
        title,
        artist,
        playing: Boolean(parsed.playing),
        thumbPngBase64,
        updatedAt: Date.now()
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
