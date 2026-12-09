import { WebSocketServer, WebSocket } from 'ws'

export interface BridgeTelemetryEvent {
  fps?: number
  server?: string
  bridgeConnected: boolean
}

class LiveBridgeServer {
  private wss: WebSocketServer | null = null
  private port = 25585
  private clients = new Set<WebSocket>()
  private lastStatePayload: Record<string, unknown> = {}
  private telemetryListener: ((event: BridgeTelemetryEvent) => void) | null = null

  public getPort(): number {
    return this.port
  }

  public getConnectedCount(): number {
    return this.clients.size
  }

  public onTelemetry(listener: (event: BridgeTelemetryEvent) => void): void {
    this.telemetryListener = listener
  }

  public start(preferredPort = 25585): void {
    if (this.wss) return
    this.port = preferredPort

    try {
      const wss = new WebSocketServer({ host: '127.0.0.1', port: this.port })
      this.wss = wss

      wss.on('connection', (ws) => {
        this.clients.add(ws)
        this.telemetryListener?.({ bridgeConnected: true })

        // Send initial handshake + cached state to newly connected Minecraft client
        try {
          ws.send(
            JSON.stringify({
              type: 'BRIDGE_HANDSHAKE',
              client: 'ObsidianClient',
              version: '2.6.3',
              timestamp: Date.now(),
              state: this.lastStatePayload
            })
          )
        } catch {
          // ignore
        }

        ws.on('message', (raw) => {
          try {
            const parsed = JSON.parse(raw.toString('utf8')) as {
              type?: string
              fps?: number
              server?: string
            }
            if (parsed.type === 'FPS_TELEMETRY' || parsed.fps !== undefined || parsed.server !== undefined) {
              this.telemetryListener?.({
                fps: typeof parsed.fps === 'number' ? parsed.fps : undefined,
                server: typeof parsed.server === 'string' ? parsed.server : undefined,
                bridgeConnected: true
              })
            }
          } catch {
            // ignore malformed packet
          }
        })

        ws.on('close', () => {
          this.clients.delete(ws)
          this.telemetryListener?.({ bridgeConnected: this.clients.size > 0 })
        })

        ws.on('error', () => {
          this.clients.delete(ws)
        })
      })

      wss.on('error', () => {
        // Port already occupied — fall back safely to ephemeral localhost port
        try {
          wss.close()
        } catch {
          // ignore
        }
        this.wss = null
        if (preferredPort === 25585) {
          this.start(0)
        }
      })

      wss.on('listening', () => {
        const addr = wss.address()
        if (addr && typeof addr === 'object') {
          this.port = addr.port
        }
      })
    } catch {
      this.wss = null
    }
  }

  public broadcast(type: string, payload: unknown): number {
    this.lastStatePayload[type] = payload
    const packet = JSON.stringify({
      type,
      payload,
      timestamp: Date.now()
    })

    let sent = 0
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(packet)
          sent++
        } catch {
          // ignore broken socket
        }
      }
    }
    return sent
  }

  public stop(): void {
    for (const c of this.clients) {
      try {
        c.close()
      } catch {
        // ignore
      }
    }
    this.clients.clear()
    if (this.wss) {
      try {
        this.wss.close()
      } catch {
        // ignore
      }
      this.wss = null
    }
  }
}

export const liveBridgeServer = new LiveBridgeServer()
