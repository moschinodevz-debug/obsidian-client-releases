import React, { useEffect, useRef } from 'react'

const BULB_COLORS = ['#EF4444', '#22C55E', '#FACC15', '#38BDF8']
const BULB_COUNT = 28

interface Snowflake {
  x: number
  y: number
  r: number
  vy: number
  vx: number
  alpha: number
  phase: number
  freq: number
  amp: number
}

function createFlakes(width: number, height: number): Snowflake[] {
  const count = Math.min(140, Math.max(24, Math.floor((width * height) / 12000)))
  const flakes: Snowflake[] = []
  for (let i = 0; i < count; i++) {
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 2.2,
      vy: 0.45 + Math.random() * 1.15,
      vx: (Math.random() - 0.5) * 0.2,
      alpha: 0.25 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      freq: 0.008 + Math.random() * 0.015,
      amp: 0.25 + Math.random() * 0.45
    })
  }
  return flakes
}

export const ChristmasEffects: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let width = window.innerWidth
    let height = window.innerHeight
    let flakes = createFlakes(width, height)
    let rafId = 0
    let tick = 0

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      flakes = createFlakes(width, height)
      if (reducedMotion) {
        drawFrame(false)
      }
    }

    const drawFrame = (advance: boolean) => {
      ctx.clearRect(0, 0, width, height)
      tick += 1
      for (const f of flakes) {
        if (advance) {
          f.y += f.vy
          f.x += f.vx + Math.sin(tick * f.freq + f.phase) * f.amp
          if (f.y > height + 6) {
            f.y = -6
            f.x = Math.random() * width
          }
          if (f.x > width + 6) f.x = -6
          else if (f.x < -6) f.x = width + 6
        }
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`
        ctx.fill()
      }
    }

    const loop = () => {
      if (document.hidden) {
        rafId = 0
        return
      }
      drawFrame(true)
      rafId = window.requestAnimationFrame(loop)
    }

    const onVisibilityChange = () => {
      if (reducedMotion) return
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
      } else if (!rafId) {
        rafId = window.requestAnimationFrame(loop)
      }
    }

    resize()
    if (!reducedMotion && !document.hidden) {
      rafId = window.requestAnimationFrame(loop)
    }

    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      if (rafId) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [])

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-40"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-40 h-4 flex justify-around items-start px-3"
      >
        {Array.from({ length: BULB_COUNT }).map((_, i) => (
          <span
            key={i}
            className="xmas-bulb"
            style={
              {
                '--bulb-color': BULB_COLORS[i % BULB_COLORS.length],
                animationDelay: `${((i % 4) * 0.35).toFixed(2)}s`
              } as React.CSSProperties
            }
          />
        ))}
      </div>
    </>
  )
}
