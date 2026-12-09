import net from 'net'
import os from 'os'
import path from 'path'

const DISCORD_CLIENT_ID = '1265001928374651904'
const OP_HANDSHAKE = 0
const OP_FRAME = 1

/**
 * Lightweight zero-dependency native Discord Rich Presence IPC client.
 * Connects directly to Discord's local named pipe on Windows (\\?\pipe\discord-ipc-0..9)
 * or Unix domain socket on Linux/macOS, and degrades gracefully if Discord isn't running.
 */
class RpcManager {
  private socket: net.Socket | null = null
  private connected = false
  private enabled = true
  private startTimestamp = Math.floor(Date.now() / 1000)
  private lastState = 'Nel Menu Principale'
  private lastDetails = 'Obsidian Client • Minecraft 26.4'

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

  public async connect(): Promise<boolean> {
    if (!this.enabled) return false
    if (this.connected && this.socket) return true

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
          try {
            sock.write(this.encodePacket(OP_HANDSHAKE, { v: 1, client_id: DISCORD_CLIENT_ID }))
          } catch {
            // ignore
          }
          sock.on('close', () => {
            this.connected = false
            this.socket = null
          })
          sock.on('error', () => {
            this.connected = false
            this.socket = null
          })
          resolve(true)
        })

        sock.once('error', () => {
          clearTimeout(timer)
          sock.destroy()
          resolve(false)
        })
      })

      if (ok) {
        await this.updatePresence(this.lastState, this.lastDetails)
        return true
      }
    }

    return false
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled
    if (!enabled) {
      this.disconnect()
    } else {
      this.connect().catch(() => {})
    }
  }

  public async updatePresence(state: string, details: string, version?: string): Promise<boolean> {
    this.lastState = state
    this.lastDetails = version ? `${details} (${version})` : details

    if (!this.enabled) return false
    if (!this.connected || !this.socket) {
      const ok = await this.connect()
      if (!ok || !this.socket) return false
    }

    try {
      const payload = {
        cmd: 'SET_ACTIVITY',
        args: {
          pid: process.pid,
          activity: {
            details: this.lastDetails,
            state: this.lastState,
            timestamps: {
              start: this.startTimestamp
            },
            assets: {
              large_image: 'obsidian_logo',
              large_text: 'Obsidian Client — Lunar Parity',
              small_image: 'minecraft_26',
              small_text: version ? `Minecraft ${version}` : 'Minecraft 26.4'
            }
          }
        },
        nonce: `${Date.now()}`
      }
      this.socket.write(this.encodePacket(OP_FRAME, payload))
      return true
    } catch {
      this.connected = false
      return false
    }
  }

  public resetTimer(): void {
    this.startTimestamp = Math.floor(Date.now() / 1000)
  }

  public disconnect(): void {
    if (this.socket) {
      try {
        this.socket.end()
      } catch {
        // ignore
      }
      this.socket = null
    }
    this.connected = false
  }
}

export const rpcManager = new RpcManager()
