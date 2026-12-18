import net from 'net'
import os from 'os'
import path from 'path'

/**
 * Discord Application ID.
 *
 * IMPORTANT: this must be the ID of a Discord application named "Obsidian Client".
 * Discord shows the *application name* in the "Playing …" line, so the app must be
 * called exactly like the client. Create it at https://discord.com/developers/applications
 * (Rich Presence assets are optional: the app icon is used as fallback).
 */
const DISCORD_CLIENT_ID =
  process.env.OBSIDIAN_DISCORD_CLIENT_ID?.trim() || '1583499017759756341'

const OP_HANDSHAKE = 0
const OP_FRAME = 1
const OP_CLOSE = 2
const OP_PING = 3
const OP_PONG = 4

const RECONNECT_DELAY_MS = 15_000

/**
 * Lightweight zero-dependency native Discord Rich Presence IPC client.
 * Connects directly to Discord's local named pipe on Windows (\\?\pipe\discord-ipc-0..9)
 * or Unix domain socket on Linux/macOS, and degrades gracefully if Discord isn't running.
 */
class RpcManager {
  private socket: net.Socket | null = null
  private connected = false
  private ready = false
  private enabled = true
  private connecting = false
  private startTimestamp = Math.floor(Date.now() / 1000)
  private lastState = 'Nel Menu Principale'
  private lastDetails = 'Obsidian Client • Minecraft 26.4'
  private lastVersion: string | undefined
  private assetsEnabled = true
  private recvBuffer: Buffer = Buffer.alloc(0)
  private reconnectTimer: NodeJS.Timeout | null = null

  private getPipePaths(): string[] {
    const paths: string[] = []
    if (process.platform === 'win32') {
      for (let i = 0; i < 10; i++) {
        paths.push(`\\\\?\\pipe\\discord-ipc-${i}`)
      }
    } else {
      const runtimeDir = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || os.tmpdir()
      for (let i = 0; i < 10; i++) {
        paths.push(path.join(runtimeDir, `discord-ipc-${i}`))
      }
    }
    return paths
  }

  private encodePacket(opcode: number, payload: unknown): Buffer {
    const json = Buffer.from(JSON.stringify(payload), 'utf8')
    const header = Buffer.alloc(8)
    header.writeInt32LE(opcode, 0)
    header.writeInt32LE(json.length, 4)
    return Buffer.concat([header, json])
  }

  private scheduleReconnect(): void {
    if (!this.enabled || this.reconnectTimer) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      if (this.enabled && !this.connected) {
        this.connect().catch(() => {})
      }
    }, RECONNECT_DELAY_MS)
    // Don't keep the app alive just for the RPC retry timer.
    this.reconnectTimer.unref?.()
  }

  private clearReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  public async connect(): Promise<boolean> {
    if (!this.enabled) return false
    if (this.connected && this.socket) return true
    if (this.connecting) return false
    this.connecting = true

    try {
      for (const pipePath of this.getPipePaths()) {
        const ok = await new Promise<boolean>((resolve) => {
          const sock = net.createConnection(pipePath)
          const timer = setTimeout(() => {
            sock.destroy()
            resolve(false)
          }, 800)

          sock.once('connect', () => {
            clearTimeout(timer)
            this.socket = sock
            this.connected = true
            this.ready = false
            this.recvBuffer = Buffer.alloc(0)

            sock.on('data', (chunk) => this.handleData(chunk))
            sock.on('close', () => this.handleDisconnect())
            sock.on('error', () => this.handleDisconnect())

            try {
              sock.write(this.encodePacket(OP_HANDSHAKE, { v: 1, client_id: DISCORD_CLIENT_ID }))
            } catch {
              // ignore
            }
            resolve(true)
          })

          sock.once('error', () => {
            clearTimeout(timer)
            sock.destroy()
            resolve(false)
          })
        })

        if (ok) {
          return true
        }
      }
    } finally {
      this.connecting = false
    }

    this.scheduleReconnect()
    return false
  }

  private handleDisconnect(): void {
    this.connected = false
    this.ready = false
    this.socket = null
    this.scheduleReconnect()
  }

  private handleData(chunk: Buffer): void {
    this.recvBuffer = Buffer.concat([this.recvBuffer, chunk])

    while (this.recvBuffer.length >= 8) {
      const opcode = this.recvBuffer.readInt32LE(0)
      const length = this.recvBuffer.readInt32LE(4)
      if (length < 0 || length > 1_000_000) {
        this.recvBuffer = Buffer.alloc(0)
        return
      }
      if (this.recvBuffer.length < 8 + length) return

      const raw = this.recvBuffer.subarray(8, 8 + length).toString('utf8')
      this.recvBuffer = this.recvBuffer.subarray(8 + length)

      let payload: unknown = null
      try {
        payload = JSON.parse(raw)
      } catch {
        continue
      }

      this.handlePacket(opcode, payload as Record<string, unknown>)
    }
  }

  private handlePacket(opcode: number, payload: Record<string, unknown>): void {
    if (opcode === OP_PING) {
      try {
        this.socket?.write(this.encodePacket(OP_PONG, payload))
      } catch {
        // ignore
      }
      return
    }

    if (opcode === OP_CLOSE) {
      this.handleDisconnect()
      return
    }

    const evt = typeof payload.evt === 'string' ? payload.evt : ''
    if (evt === 'READY') {
      this.ready = true
      this.sendActivity()
      return
    }

    if (evt === 'ERROR') {
      // Most common cause: an art asset key that doesn't exist on the app.
      // Retry once without assets so the activity still shows with the app icon.
      if (this.assetsEnabled) {
        this.assetsEnabled = false
        this.sendActivity()
      }
    }
  }

  private buildActivity(): Record<string, unknown> {
    const activity: Record<string, unknown> = {
      details: this.lastDetails,
      state: this.lastState,
      timestamps: {
        start: this.startTimestamp
      },
      instance: false
    }

    if (this.assetsEnabled) {
      activity.assets = {
        large_image: 'obsidian_logo',
        large_text: 'Obsidian Client',
        small_image: 'minecraft',
        small_text: this.lastVersion ? `Minecraft ${this.lastVersion}` : 'Minecraft'
      }
    }

    return activity
  }

  private sendActivity(): void {
    if (!this.enabled || !this.socket || !this.connected || !this.ready) return

    try {
      this.socket.write(
        this.encodePacket(OP_FRAME, {
          cmd: 'SET_ACTIVITY',
          args: {
            pid: process.pid,
            activity: this.buildActivity()
          },
          nonce: `${Date.now()}`
        })
      )
    } catch {
      this.handleDisconnect()
    }
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!enabled) {
      this.clearReconnect()
      this.disconnect()
    } else {
      this.connect().catch(() => {})
    }
  }

  public isEnabled(): boolean {
    return this.enabled
  }

  public async updatePresence(state: string, details: string, version?: string): Promise<boolean> {
    this.lastState = state
    this.lastDetails = details
    this.lastVersion = version

    if (!this.enabled) return false
    if (!this.connected || !this.socket) {
      const ok = await this.connect()
      if (!ok || !this.socket) return false
    }

    this.sendActivity()
    return this.ready
  }

  public resetTimer(): void {
    this.startTimestamp = Math.floor(Date.now() / 1000)
  }

  public disconnect(): void {
    this.clearReconnect()
    if (this.socket) {
      try {
        this.socket.end()
      } catch {
        // ignore
      }
      this.socket = null
    }
    this.connected = false
    this.ready = false
  }
}

export const rpcManager = new RpcManager()
