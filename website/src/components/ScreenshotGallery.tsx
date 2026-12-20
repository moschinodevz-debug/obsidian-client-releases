'use client'

import { useState } from 'react'
import { Maximize2, X } from 'lucide-react'

interface Shot {
  src: string
  title: string
  caption: string
  tag: string
}

const SHOTS: Shot[] = [
  {
    src: '/screenshots/proximity-party.jpg',
    title: 'Proximity Voice & Party Mode',
    caption:
      'Audio spaziale 3D con attenuazione reale sulla distanza, waveform sopra i giocatori e pannello party con HP live.',
    tag: 'Social'
  },
  {
    src: '/screenshots/title-screen.jpg',
    title: 'Schermata Iniziale',
    caption:
      'Menu principale ridisegnato per accesso rapido a Singleplayer, Multiplayer, opzioni Obsidian e stato profilo.',
    tag: 'Interfaccia'
  },
  {
    src: '/screenshots/emote-wheel.png',
    title: 'Ruota Emote & Anteprima',
    caption:
      'Oltre 30 animazioni e balli fluidi assegnabili agli 8 slot rapidi accessibili in gioco con il tasto B.',
    tag: 'Cosmetici'
  },
  {
    src: '/screenshots/liquid-chat.jpg',
    title: 'Chat & Dynamic Island',
    caption:
      'Chat compatta ad alta leggibilita con menzioni evidenziate e copia rapida, integrata con la Dynamic Island.',
    tag: 'HUD'
  },
  {
    src: '/screenshots/armor-3d.jpg',
    title: 'Armature 3D Opzionali',
    caption:
      'Modelli tridimensionali per i set principali attivabili o disattivabili in qualsiasi momento per tornare al vanilla.',
    tag: 'Visuals'
  }
]

export function ScreenshotGallery() {
  const [active, setActive] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const current = SHOTS[active]

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {SHOTS.map((shot, idx) => (
          <button
            key={shot.src}
            type="button"
            onClick={() => setActive(idx)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              idx === active
                ? 'border-[#7C3AED] bg-[#7C3AED]/15 text-white'
                : 'border-[#1E1E24] bg-[#111114] text-[#A1A1AA] hover:border-[#2E2E38] hover:text-white'
            }`}
          >
            {shot.title}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-lg border border-[#1E1E24] bg-[#111114]">
        <div
          className="group relative cursor-zoom-in overflow-hidden bg-black"
          onClick={() => setLightbox(true)}
        >
          <img
            src={current.src}
            alt={current.title}
            className="aspect-[16/9] w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
          />
          <button
            type="button"
            aria-label="Ingrandisci immagine"
            className="absolute bottom-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-black/70 text-white opacity-90 transition-opacity hover:opacity-100"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col justify-between gap-2 border-t border-[#1E1E24] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-medium text-white">{current.title}</h3>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">{current.caption}</p>
          </div>
          <span className="w-fit rounded border border-[#27272F] bg-[#16161B] px-2 py-0.5 font-mono text-[11px] text-[#A1A1AA]">
            {current.tag}
          </span>
        </div>
      </div>

      {lightbox ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(false)}
        >
          <button
            type="button"
            aria-label="Chiudi"
            onClick={() => setLightbox(false)}
            className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#111114] text-white hover:bg-[#1A1A20]"
          >
            <X className="h-4 w-4" />
          </button>
          <img
            src={current.src}
            alt={current.title}
            className="max-h-[88vh] max-w-[94vw] rounded-md border border-[#27272F] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  )
}
