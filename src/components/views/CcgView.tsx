import React, { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Sparkles,
  Package,
  Trophy,
  MapPin,
  Coins,
  Recycle,
  Check,
  Lock,
  Layers,
  Trash2,
  Shield,
  Sword,
  RefreshCw,
  ArrowLeftRight,
  Eye,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  X,
  Zap,
  Disc3,
  Crown,
  Globe,
  Gift,
  FastForward,
  Award
} from 'lucide-react'
import {
  CCG_CARDS,
  CCG_CARDS_BY_ID,
  CCG_PACKS,
  CCG_RARITY_META,
  getCcgArtUrl,
  getCcgCardFxMeta
} from '@/data/ccgCatalog'
import { useCcgStore } from '@/store/useCcgStore'
import { useClientStore } from '@/store/useClientStore'
import type { CcgCardDef, CcgRarity, CcgSetId, CcgWheelPrizePreview, CcgWheelSpinResult } from '@/types/client'
import { cn } from '@/utils/cn'

type CcgTab = 'album' | 'packs' | 'wheel' | 'missions' | 'spots'
const RARITY_FILTERS: Array<CcgRarity | 'all'> = ['all', 'common', 'rare', 'epic', 'legendary', 'mythic']

interface HoloCardProps {
  card: CcgCardDef
  ownedCount: number
  selected?: boolean
  large?: boolean
  onClick?: () => void
}

const HoloCard: React.FC<HoloCardProps> = ({ card, ownedCount, selected, large, onClick }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false })
  const meta = CCG_RARITY_META[card.rarity]
  const owned = ownedCount > 0
  const isRare = owned && card.rarity === 'rare'
  const isEpic = owned && card.rarity === 'epic'
  const isLegendary = owned && card.rarity === 'legendary'
  const isMythic = owned && card.rarity === 'mythic'

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    setTilt({
      rx: (0.5 - py) * (large ? 22 : 16),
      ry: (px - 0.5) * (large ? 22 : 16),
      gx: px * 100,
      gy: py * 100,
      hovering: true
    })
  }

  return (
    <div
      style={{ perspective: '900px' }}
      className={cn('select-none', onClick && 'cursor-pointer')}
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false })}
      onClick={onClick}
    >
      <div
        className={cn(
          'relative rounded-xl transition-[transform,box-shadow] duration-150 ease-out',
          large ? 'w-[220px] h-[275px]' : 'w-full aspect-[4/5]',
          (isLegendary || isMythic) ? 'p-[2px]' : 'p-0',
          selected && 'ring-2 ring-offset-2 ring-offset-[#0B0C10]'
        )}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.hovering ? 1.035 : 1})`,
          boxShadow:
            owned && (tilt.hovering || selected || large || isLegendary || isMythic)
              ? isMythic
                ? '0 14px 36px -8px rgba(244,114,182,0.65), 0 0 22px -6px rgba(56,189,248,0.55)'
                : isLegendary
                  ? '0 14px 34px -8px rgba(251,191,36,0.58)'
                  : `0 12px 32px -8px ${meta.glow}`
              : undefined,
          ['--tw-ring-color' as string]: meta.color
        }}
      >
        {/* Spinning animated conic gradient frame for Legendary & Mythic */}
        {(isLegendary || isMythic) && (
          <div className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden">
            <div
              className={cn(
                'absolute -inset-[60%]',
                isMythic ? 'ccg-border-mythic' : 'ccg-border-legendary'
              )}
            />
          </div>
        )}

        <div
          className={cn(
            'relative w-full h-full rounded-[10px] overflow-hidden bg-[#10121A]',
            !(isLegendary || isMythic) && 'border'
          )}
          style={
            !(isLegendary || isMythic)
              ? { borderColor: owned ? meta.color : 'rgba(255,255,255,0.08)' }
              : undefined
          }
        >
          <img
            src={getCcgArtUrl(owned ? `${card.id}.png` : 'card_back.png')}
            alt={owned ? card.name : 'Bloccata'}
            draggable={false}
            className={cn(
              'w-full h-full object-cover',
              !owned && 'opacity-45 grayscale-[35%]'
            )}
            style={{ imageRendering: 'pixelated' }}
          />

          {/* Tiered Holographic Glare & Prism Foil */}
          {isRare && (
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-150"
              style={{
                opacity: tilt.hovering ? 0.42 : 0.12,
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(186,230,253,0.65) 0%, rgba(56,189,248,0.22) 38%, transparent 72%)`,
                mixBlendMode: 'screen'
              }}
            />
          )}
          {isEpic && (
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-150"
              style={{
                opacity: tilt.hovering ? 0.58 : 0.2,
                background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.68) 0%, rgba(192,132,252,0.34) 30%, rgba(56,189,248,0.2) 55%, transparent 75%)`,
                mixBlendMode: 'screen'
              }}
            />
          )}
          {isLegendary && (
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-150"
              style={{
                opacity: tilt.hovering ? 0.72 : 0.3,
                background: `linear-gradient(${115 + (tilt.gx - 50) * 0.8}deg, transparent 15%, rgba(254,240,138,0.45) 38%, rgba(255,255,255,0.72) 50%, rgba(251,146,60,0.38) 62%, transparent 85%)`,
                mixBlendMode: 'screen'
              }}
            />
          )}
          {isMythic && (
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-150"
              style={{
                opacity: tilt.hovering ? 0.82 : 0.36,
                background: `linear-gradient(${120 + (tilt.gx - 50) * 1.1}deg, transparent 8%, rgba(244,114,182,0.45) 26%, rgba(168,85,247,0.42) 42%, rgba(255,255,255,0.75) 52%, rgba(56,189,248,0.46) 66%, rgba(250,204,21,0.38) 80%, transparent 94%)`,
                mixBlendMode: 'screen'
              }}
            />
          )}

          {/* Corner glints on Legendary & Mythic cards */}
          {(isLegendary || isMythic) && (
            <>
              <span
                className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 rounded-full animate-pulse"
                style={{
                  backgroundColor: isMythic ? '#67E8F9' : '#FEF08A',
                  boxShadow: isMythic ? '0 0 10px #F472B6' : '0 0 10px #FBBF24'
                }}
              />
              <span
                className="pointer-events-none absolute bottom-10 right-1.5 w-1.5 h-1.5 rounded-full animate-pulse"
                style={{
                  backgroundColor: '#FFFFFF',
                  boxShadow: isMythic ? '0 0 8px #38BDF8' : '0 0 8px #FBBF24'
                }}
              />
            </>
          )}

          {/* Duplicate badge */}
          {ownedCount >= 2 && (
            <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#0B0D14]/90 border border-amber-400/50 text-[10px] font-mono font-bold text-amber-300">
              x{ownedCount}
            </div>
          )}

          {/* Card number */}
          <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#0B0D14]/80 text-[9px] font-mono text-zinc-300">
            #{String(card.number).padStart(2, '0')}
          </div>

          {/* Locked icon */}
          {!owned && (
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-9 h-9 rounded-full bg-[#0B0D14]/80 border border-white/15 flex items-center justify-center">
                <Lock className="w-4 h-4 text-zinc-400" />
              </div>
            </div>
          )}

          {/* Bottom nameplate */}
          <div className="absolute bottom-0 inset-x-0 px-2 pb-1.5 pt-4 bg-gradient-to-t from-[#090A10] via-[#090A10]/85 to-transparent">
            <div className="text-[11px] font-bold text-white truncate text-center leading-tight">
              {owned ? card.name : 'Sconosciuta'}
            </div>
            <div
              className="text-[9px] font-semibold uppercase tracking-wider text-center mt-0.5"
              style={{ color: owned ? meta.color : '#64748B' }}
            >
              {meta.label}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

interface CardShowcaseModalProps {
  card: CcgCardDef
  ownedCount: number
  flipped: boolean
  onToggleFlip: () => void
  onClose: () => void
  onPrev: () => void
  onNext: () => void
  onSalvage: (cardId: string) => void
}

const CardShowcaseModal: React.FC<CardShowcaseModalProps> = ({
  card,
  ownedCount,
  flipped,
  onToggleFlip,
  onClose,
  onPrev,
  onNext,
  onSalvage
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false })
  const meta = CCG_RARITY_META[card.rarity]
  const fx = getCcgCardFxMeta(card)
  const owned = ownedCount > 0
  const isLegendary = owned && card.rarity === 'legendary'
  const isMythic = owned && card.rarity === 'mythic'
  const isHighFx = owned && (card.rarity === 'epic' || isLegendary || isMythic)

  const handleStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    setTilt({
      rx: (0.5 - py) * 24,
      ry: (px - 0.5) * 24,
      gx: px * 100,
      gy: py * 100,
      hovering: true
    })
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[60] bg-[#05030B]/88 backdrop-blur-2xl flex items-center justify-center p-4 sm:p-6"
    >
      <motion.div
        initial={{ scale: 0.88, y: 24, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.92, y: 16, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[820px] rounded-3xl bg-[#100B1C]/95 border border-white/[0.12] shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-[1fr_340px]"
      >
        {/* Top accent hairline */}
        <div
          className="absolute inset-x-0 top-0 h-[2px] z-20"
          style={{
            background: isMythic
              ? 'linear-gradient(90deg, #F472B6, #A855F7, #38BDF8, #FACC15, #F472B6)'
              : isLegendary
                ? 'linear-gradient(90deg, transparent, #FBBF24, #FEF08A, #F97316, transparent)'
                : `linear-gradient(90deg, transparent, ${meta.color}, transparent)`
          }}
        />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-30 w-8 h-8 rounded-xl bg-white/[0.06] hover:bg-rose-500/80 border border-white/[0.1] flex items-center justify-center text-zinc-300 hover:text-white transition-colors"
          title="Chiudi [ESC]"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left 3D Stage & Card-Specific Special Effects */}
        <div
          onMouseMove={handleStageMove}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false })}
          className="relative min-h-[380px] sm:min-h-[450px] flex flex-col items-center justify-center p-6 overflow-hidden select-none"
          style={{
            background: owned
              ? `radial-gradient(circle at 50% 50%, ${card.accentHex}30 0%, ${fx.secondaryColor}14 45%, #090612 100%)`
              : 'radial-gradient(circle at 50% 50%, rgba(148,163,184,0.12) 0%, #090612 100%)'
          }}
        >
          {/* Rotating Sunburst Rays behind Legendary / Mythic / Epic cards */}
          {isHighFx && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
              <div
                className="w-[460px] h-[460px] rounded-full ccg-ray-spin opacity-45"
                style={{
                  background: isMythic
                    ? `repeating-conic-gradient(from 0deg, ${card.accentHex}55 0deg 10deg, transparent 10deg 26deg)`
                    : isLegendary
                      ? 'repeating-conic-gradient(from 0deg, rgba(251,191,36,0.45) 0deg 12deg, transparent 12deg 30deg)'
                      : 'repeating-conic-gradient(from 0deg, rgba(192,132,252,0.32) 0deg 15deg, transparent 15deg 60deg)',
                  maskImage: 'radial-gradient(circle, black 18%, transparent 70%)',
                  WebkitMaskImage: 'radial-gradient(circle, black 18%, transparent 70%)'
                }}
              />
              {isMythic && (
                <div
                  className="absolute w-[380px] h-[380px] rounded-full ccg-ray-spin-rev opacity-40"
                  style={{
                    background: `repeating-conic-gradient(from 15deg, ${fx.secondaryColor}55 0deg 14deg, transparent 14deg 45deg)`,
                    maskImage: 'radial-gradient(circle, black 15%, transparent 68%)',
                    WebkitMaskImage: 'radial-gradient(circle, black 15%, transparent 68%)'
                  }}
                />
              )}
            </div>
          )}

          {/* Card-specific bespoke environmental FX */}
          {owned && fx.kind === 'beacon' && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-24 bg-gradient-to-t from-cyan-300/35 via-white/30 to-cyan-200/35 blur-md animate-pulse" />
          )}

          {owned && (fx.kind === 'warden_sonic' || fx.kind === 'dragon_egg') && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {[0, 0.7, 1.4].map((delay, idx) => (
                <div
                  key={idx}
                  className="absolute w-52 h-52 rounded-full border-2 ccg-sonic-pulse"
                  style={{
                    borderColor: fx.kind === 'warden_sonic' ? '#2DD4BF' : '#C084FC',
                    boxShadow: fx.kind === 'warden_sonic' ? '0 0 22px #2DD4BF' : '0 0 22px #E879F9',
                    animationDelay: `${delay}s`
                  }}
                />
              ))}
            </div>
          )}

          {owned && fx.kind === 'netherite' && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {Array.from({ length: 18 }).map((_, i) => (
                <span
                  key={i}
                  className="absolute bottom-2 rounded-full ccg-ember-rise"
                  style={{
                    left: `${10 + ((i * 19) % 80)}%`,
                    width: `${4 + (i % 4)}px`,
                    height: `${4 + (i % 4)}px`,
                    backgroundColor: i % 3 === 0 ? '#FACC15' : i % 2 === 0 ? '#F97316' : '#FFFFFF',
                    boxShadow: '0 0 10px #F97316',
                    animationDelay: `${(i * 0.21) % 2.1}s`,
                    ['--ember-dur' as string]: `${1.8 + (i % 4) * 0.35}s`
                  }}
                />
              ))}
            </div>
          )}

          {owned && (fx.kind === 'void_dragon' || fx.kind === 'wither') && (
            <svg
              viewBox="0 0 360 420"
              className="pointer-events-none absolute inset-0 w-full h-full z-10 opacity-85"
            >
              <motion.path
                d="M 48 64 L 84 96 L 68 128 L 96 164 L 64 218 L 88 264 L 54 326"
                fill="none"
                stroke={fx.kind === 'void_dragon' ? '#F472B6' : '#38BDF8'}
                strokeWidth="2.5"
                strokeLinecap="round"
                animate={{ opacity: [0.15, 0.95, 0.2, 0.85, 0.15] }}
                transition={{ duration: 0.75, repeat: Infinity }}
              />
              <motion.path
                d="M 312 72 L 278 110 L 298 152 L 266 202 L 296 258 L 272 316 L 306 356"
                fill="none"
                stroke={fx.kind === 'void_dragon' ? '#38BDF8' : '#E0F2FE'}
                strokeWidth="2.5"
                strokeLinecap="round"
                animate={{ opacity: [0.85, 0.15, 0.95, 0.25, 0.85] }}
                transition={{ duration: 0.68, repeat: Infinity }}
              />
            </svg>
          )}

          {owned && (fx.kind === 'ender' || fx.kind === 'void_dragon' || fx.kind === 'arcane' || fx.kind === 'sapphire') && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {Array.from({ length: isMythic ? 16 : isLegendary ? 12 : 8 }).map((_, i) => (
                <motion.span
                  key={i}
                  className="absolute w-2 h-2 rounded-full"
                  style={{
                    left: `${12 + ((i * 23) % 76)}%`,
                    top: `${12 + ((i * 29) % 74)}%`,
                    backgroundColor: i % 2 === 0 ? card.accentHex : fx.secondaryColor,
                    boxShadow: `0 0 10px ${card.accentHex}`
                  }}
                  animate={{
                    y: [0, -18, 0],
                    opacity: [0.2, 0.95, 0.2],
                    scale: [0.7, 1.35, 0.7]
                  }}
                  transition={{ duration: 2.1 + (i % 4) * 0.45, delay: i * 0.15, repeat: Infinity }}
                />
              ))}
            </div>
          )}

          {/* Giant Interactive 3D Tilting + Flipping Card */}
          <div
            className="relative z-20 w-[240px] h-[300px] sm:w-[256px] sm:h-[320px] cursor-pointer"
            style={{ perspective: '1200px' }}
            onClick={onToggleFlip}
          >
            <motion.div
              animate={{
                rotateY: (flipped ? 180 : 0) + tilt.ry,
                rotateX: tilt.rx
              }}
              transition={{ type: 'spring', stiffness: 220, damping: 20 }}
              className="relative w-full h-full"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Front Face */}
              <div
                className={cn(
                  'absolute inset-0 rounded-2xl overflow-hidden',
                  (isLegendary || isMythic) ? 'p-[3px]' : 'border-2'
                )}
                style={{
                  backfaceVisibility: 'hidden',
                  borderColor: !(isLegendary || isMythic) ? (owned ? meta.color : 'rgba(255,255,255,0.16)') : undefined,
                  boxShadow: owned
                    ? isMythic
                      ? '0 24px 64px -10px rgba(244,114,182,0.7), 0 0 40px -8px rgba(56,189,248,0.55)'
                      : isLegendary
                        ? '0 24px 58px -10px rgba(251,191,36,0.65)'
                        : `0 20px 50px -12px ${meta.glow}`
                    : '0 20px 40px -12px rgba(0,0,0,0.8)'
                }}
              >
                {(isLegendary || isMythic) && (
                  <div className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden">
                    <div className={cn('absolute -inset-[60%]', isMythic ? 'ccg-border-mythic' : 'ccg-border-legendary')} />
                  </div>
                )}
                <div className="relative w-full h-full rounded-[13px] overflow-hidden bg-[#0E1019]">
                  <img
                    src={getCcgArtUrl(owned ? `${card.id}.png` : 'card_back.png')}
                    alt={owned ? card.name : 'Bloccata'}
                    draggable={false}
                    className={cn('w-full h-full object-cover', !owned && 'opacity-45 grayscale-[35%]')}
                    style={{ imageRendering: 'pixelated' }}
                  />
                  {owned && card.rarity !== 'common' && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        opacity: tilt.hovering ? 0.78 : 0.32,
                        background: isMythic
                          ? `linear-gradient(${115 + (tilt.gx - 50) * 1.2}deg, transparent 8%, rgba(244,114,182,0.45) 26%, rgba(168,85,247,0.45) 42%, rgba(255,255,255,0.78) 52%, rgba(56,189,248,0.48) 66%, rgba(250,204,21,0.4) 82%, transparent 94%)`
                          : isLegendary
                            ? `linear-gradient(${115 + (tilt.gx - 50) * 0.9}deg, transparent 14%, rgba(254,240,138,0.48) 38%, rgba(255,255,255,0.78) 50%, rgba(251,146,60,0.4) 64%, transparent 86%)`
                            : `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.68) 0%, ${card.accentHex}44 36%, transparent 72%)`,
                        mixBlendMode: 'screen'
                      }}
                    />
                  )}
                  {!owned && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35">
                      <div className="w-12 h-12 rounded-full bg-[#0B0D14]/90 border border-white/20 flex items-center justify-center">
                        <Lock className="w-5 h-5 text-zinc-300" />
                      </div>
                      <span className="text-xs font-bold uppercase tracking-widest text-zinc-200">Bloccata</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Back Face (Ornate Obsidian Back) */}
              <div
                className="absolute inset-0 rounded-2xl overflow-hidden border-2 border-violet-400/60 shadow-2xl bg-[#0D0818]"
                style={{
                  backfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)'
                }}
              >
                <img
                  src={getCcgArtUrl('card_back.png')}
                  alt="Retro Figurina"
                  draggable={false}
                  className="w-full h-full object-cover"
                  style={{ imageRendering: 'pixelated' }}
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    opacity: tilt.hovering ? 0.45 : 0.16,
                    background: `radial-gradient(circle at ${100 - tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.6) 0%, rgba(192,132,252,0.28) 40%, transparent 72%)`,
                    mixBlendMode: 'screen'
                  }}
                />
              </div>
            </motion.div>
          </div>

          <div className="relative z-20 mt-4 text-[11px] text-zinc-400">
            Muovi il mouse per il riflesso 3D • Clicca la carta o premi <span className="font-mono text-zinc-200">Spazio</span> per girarla
          </div>
        </div>

        {/* Right Info & Actions Column */}
        <div className="p-6 flex flex-col justify-between gap-4 border-t md:border-t-0 md:border-l border-white/[0.08] bg-[#120D20]/90">
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap pr-8">
              <span
                className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-white border"
                style={{
                  backgroundColor: `${meta.color}30`,
                  borderColor: `${meta.color}99`
                }}
              >
                {meta.label}
              </span>
              <span className="text-[11px] font-mono text-zinc-400">
                #{String(card.number).padStart(2, '0')} • {card.biome}
              </span>
            </div>

            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">
                {owned ? card.name : 'Figurina Bloccata'}
              </h2>
              <div
                className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wider"
                style={{
                  backgroundColor: `${card.accentHex}18`,
                  borderColor: `${card.accentHex}55`,
                  color: isLegendary || isMythic ? '#FEF08A' : '#E9D5FF'
                }}
              >
                <Zap className="w-3 h-3" style={{ color: meta.color }} />
                {fx.label}
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              {owned
                ? card.lore
                : 'Apri i pacchetti Figurine o scambia in un Posto Scambi Survival per sbloccare questa figurina e i suoi effetti speciali.'}
            </p>

            {/* Animated ATK / DEF Stat Bars */}
            <div className="space-y-2.5 pt-1">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-rose-300 font-semibold">
                    <Sword className="w-3.5 h-3.5" /> ATTACCO (ATK)
                  </span>
                  <span className="text-white font-bold">{card.atk} / 20</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, (card.atk / 20) * 100)}%` }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-400"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold">
                    <Shield className="w-3.5 h-3.5" /> DIFESA (DEF)
                  </span>
                  <span className="text-white font-bold">{card.def} / 20</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, (card.def / 20) * 100)}%` }}
                    transition={{ duration: 0.45, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-sky-300"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] px-3 py-2 flex items-center justify-between text-xs font-mono">
              <span className="text-zinc-400">Collezione</span>
              <span className={owned ? 'text-emerald-400 font-bold' : 'text-zinc-500'}>
                {owned ? `Possedute: x${ownedCount}` : 'Non trovata'}
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <button
                onClick={onToggleFlip}
                className="flex-1 py-2 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Gira Carta
              </button>
              {ownedCount >= 2 && (
                <button
                  onClick={() => onSalvage(card.id)}
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Recycle className="w-3.5 h-3.5" />
                  +{card.salvageCoins} C
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={onPrev}
                className="py-2 px-3 rounded-xl bg-[#1A142C] hover:bg-[#251B40] border border-white/[0.08] text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Precedente
              </button>
              <button
                onClick={onNext}
                className="py-2 px-3 rounded-xl bg-[#1A142C] hover:bg-[#251B40] border border-white/[0.08] text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                Successiva <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

function playWheelTickSound(ctxRef: React.MutableRefObject<AudioContext | null>, progress: number): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!ctxRef.current) ctxRef.current = new AudioCtx()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'triangle'
    const baseFreq = 920 - progress * 420
    osc.frequency.setValueAtTime(baseFreq, now)
    osc.frequency.exponentialRampToValueAtTime(Math.max(180, baseFreq * 0.45), now + 0.032)
    gain.gain.setValueAtTime(0.085, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.042)
  } catch {
    // ignore audio block
  }
}

function playWheelWinSound(ctxRef: React.MutableRefObject<AudioContext | null>, rarity: CcgRarity): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!ctxRef.current) ctxRef.current = new AudioCtx()
    const ctx = ctxRef.current
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const now = ctx.currentTime
    const notes =
      rarity === 'mythic'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : rarity === 'legendary'
          ? [440, 554.37, 659.25, 880]
          : [392, 493.88, 587.33, 783.99]
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = idx === notes.length - 1 ? 'sine' : 'triangle'
      const t0 = now + idx * 0.065
      osc.frequency.setValueAtTime(freq, t0)
      gain.gain.setValueAtTime(0.001, t0)
      gain.gain.linearRampToValueAtTime(0.1, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.48)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t0)
      osc.stop(t0 + 0.5)
    })
  } catch {
    // ignore
  }
}

interface CodWheelModalProps {
  spin: CcgWheelSpinResult
  canRespin: boolean
  respinCost: number
  onRespin: () => void
  onClose: () => void
}

function formatMcItemBadge(item: { itemId: string; count: number; label?: string; enchantments?: Record<string, number>; potionId?: string }): string {
  const name = item.label || item.itemId.replace(/_/g, ' ')
  const enchCount = item.enchantments ? Object.keys(item.enchantments).length : 0
  if (enchCount > 0) return `${item.count}x ${name} (${enchCount} ench)`
  return `${item.count}x ${name}`
}

const WHEEL_TILE_W = 156
const WHEEL_TILE_GAP = 10
const WHEEL_STRIDE = WHEEL_TILE_W + WHEEL_TILE_GAP
const WHEEL_DURATION_MS = 5200

const CodWheelModal: React.FC<CodWheelModalProps> = ({
  spin,
  canRespin,
  respinCost,
  onRespin,
  onClose
}) => {
  const reel = spin.reel ?? []
  const winnerIdx = spin.winnerIndex ?? 38
  const prize = spin.prize ?? reel[winnerIdx]
  const [stage, setStage] = useState<'spinning' | 'revealed'>('spinning')
  const [translateX, setTranslateX] = useState<number>(0)
  const [centerIdx, setCenterIdx] = useState<number>(2)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const rafRef = useRef<number | null>(null)

  const jitter = useMemo(() => ((Math.random() - 0.5) * 34), [spin])
  const startX = -(2 * WHEEL_STRIDE + WHEEL_TILE_W / 2)
  const targetX = -(winnerIdx * WHEEL_STRIDE + WHEEL_TILE_W / 2) + jitter

  useEffect(() => {
    setStage('spinning')
    setTranslateX(startX)
    setCenterIdx(2)
    let lastTickSlot = 2
    const t0 = performance.now()

    const step = (now: number) => {
      const u = Math.min(1, (now - t0) / WHEEL_DURATION_MS)
      // CoD-style fast launch + long near-miss deceleration tail
      const eased = 1 - Math.pow(1 - u, 4.2)
      const curX = startX + (targetX - startX) * eased
      setTranslateX(curX)
      const slot = Math.max(0, Math.min(reel.length - 1, Math.floor((-curX) / WHEEL_STRIDE)))
      if (slot !== lastTickSlot) {
        lastTickSlot = slot
        setCenterIdx(slot)
        playWheelTickSound(audioCtxRef, u)
      }
      if (u < 1) {
        rafRef.current = requestAnimationFrame(step)
      } else {
        setCenterIdx(winnerIdx)
        setStage('revealed')
        if (prize) playWheelWinSound(audioCtxRef, prize.rarity)
      }
    }

    rafRef.current = requestAnimationFrame(step)
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    }
  }, [spin, startX, targetX, winnerIdx, reel.length, prize])

  const handleSkip = () => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    setTranslateX(targetX)
    setCenterIdx(winnerIdx)
    setStage('revealed')
    if (prize) playWheelWinSound(audioCtxRef, prize.rarity)
  }

  const prizeMeta = prize ? CCG_RARITY_META[prize.rarity] : CCG_RARITY_META.epic
  const activeTile = reel[centerIdx] ?? prize

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[65] bg-[#04030A]/92 backdrop-blur-2xl flex flex-col items-center justify-center p-4 sm:p-6 overflow-hidden"
    >
      {/* Dynamic rarity glow backdrop */}
      <motion.div
        animate={
          stage === 'revealed'
            ? { scale: [0.9, 1.35, 1.1], opacity: [0.25, 0.72, 0.38] }
            : { scale: [1, 1.06, 1], opacity: [0.18, 0.28, 0.18] }
        }
        transition={{ duration: stage === 'revealed' ? 0.7 : 2.2, repeat: stage === 'revealed' ? 0 : Infinity }}
        className="pointer-events-none absolute w-[600px] h-[600px] rounded-full blur-[120px]"
        style={{ background: stage === 'revealed' ? prizeMeta.color : (activeTile?.accentHex ?? '#A855F7') }}
      />

      <div className="relative z-10 w-full max-w-[1040px] flex flex-col items-center gap-5">
        {/* Top title bar */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/[0.12] text-[10px] font-mono uppercase tracking-[0.2em] text-amber-300">
            <Disc3 className={cn('w-3.5 h-3.5', stage === 'spinning' && 'animate-spin')} />
            RUOTA DELLA FORTUNA • {spin.setName ?? 'SET'}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
            {stage === 'spinning' ? 'Estrazione Supply Drop in corso...' : 'PREMIO SBLOCCATO!'}
          </h2>
        </div>

        {/* CoD Horizontal Roulette Reel */}
        <div className="relative w-full rounded-2xl bg-[#0B0D16]/95 border border-white/[0.14] shadow-2xl overflow-hidden py-5">
          {/* Top & Bottom Neon Laser Markers */}
          <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
            <div className="w-0 h-0 border-l-[9px] border-r-[9px] border-t-[11px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.95)]" />
          </div>
          <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center">
            <div className="w-0 h-0 border-l-[9px] border-r-[9px] border-b-[11px] border-l-transparent border-r-transparent border-b-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.95)]" />
          </div>
          {/* Vertical Center Laser Line */}
          <div
            className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] z-20"
            style={{
              background: 'linear-gradient(180deg, #FBBF24 0%, #FFFFFF 50%, #FBBF24 100%)',
              boxShadow: '0 0 18px rgba(251,191,36,0.95), 0 0 6px #FFFFFF'
            }}
          />

          {/* Edge vignette masks */}
          <div className="pointer-events-none absolute inset-y-0 left-0 w-28 z-20 bg-gradient-to-r from-[#0B0D16] via-[#0B0D16]/80 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-28 z-20 bg-gradient-to-l from-[#0B0D16] via-[#0B0D16]/80 to-transparent" />

          {/* Moving strip anchored at 50% */}
          <div className="relative h-[142px] overflow-hidden">
            <div
              className="absolute top-0 left-1/2 flex items-center will-change-transform"
              style={{
                gap: `${WHEEL_TILE_GAP}px`,
                transform: `translate3d(${translateX}px, 0, 0)`
              }}
            >
              {reel.map((tile, idx) => {
                const rm = CCG_RARITY_META[tile.rarity]
                const isWinnerSlot = stage === 'revealed' && idx === winnerIdx
                const isCenter = idx === centerIdx
                return (
                  <div
                    key={`${tile.id}-${idx}`}
                    style={{
                      width: `${WHEEL_TILE_W}px`,
                      height: '136px',
                      borderColor: isWinnerSlot ? '#FFFFFF' : isCenter ? tile.accentHex : `${rm.color}55`,
                      boxShadow: isWinnerSlot
                        ? `0 0 28px ${rm.color}, inset 0 0 18px ${rm.color}44`
                        : isCenter
                          ? `0 0 16px ${rm.color}66`
                          : undefined
                    }}
                    className={cn(
                      'shrink-0 rounded-xl border-2 bg-[#121524] p-2.5 flex flex-col justify-between relative overflow-hidden transition-transform duration-100',
                      isWinnerSlot && 'scale-[1.04]'
                    )}
                  >
                    <div
                      className="absolute inset-x-0 top-0 h-1"
                      style={{ backgroundColor: rm.color }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0 opacity-20"
                      style={{
                        background: `radial-gradient(circle at 50% 25%, ${tile.accentHex} 0%, transparent 72%)`
                      }}
                    />
                    <div className="relative z-10 flex items-center justify-between gap-1">
                      <span
                        className="text-[8px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/50 border"
                        style={{ color: rm.color, borderColor: `${rm.color}55` }}
                      >
                        {tile.category}
                      </span>
                      <span className="text-[9px] font-mono font-bold text-zinc-300">
                        {tile.items.length > 1 ? `${tile.items.length} item` : `${tile.displayCount ?? 1}x`}
                      </span>
                    </div>
                    <div className="relative z-10 my-auto text-center px-0.5">
                      <div className="text-[11px] font-bold text-white leading-tight line-clamp-2">
                        {tile.title}
                      </div>
                    </div>
                    <div
                      className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-center truncate"
                      style={{ color: rm.color }}
                    >
                      {rm.label}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Spinning ticker / Skip OR Explosive Reward Reveal Card */}
        {stage === 'spinning' ? (
          <div className="flex flex-col items-center gap-3">
            <div className="text-xs font-mono text-zinc-300">
              Sotto il mirino:{' '}
              <span className="font-bold" style={{ color: activeTile?.accentHex ?? '#FFFFFF' }}>
                {activeTile?.title ?? '...'}
              </span>
            </div>
            <button
              onClick={handleSkip}
              className="px-4 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.12] text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <FastForward className="w-3.5 h-3.5" />
              Salta Animazione
            </button>
          </div>
        ) : (
          prize && (
            <motion.div
              initial={{ scale: 0.85, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 22 }}
              className="relative w-full max-w-[680px] rounded-2xl bg-[#110E1F]/95 border-2 p-5 shadow-2xl overflow-hidden flex flex-col items-center gap-4 text-center"
              style={{
                borderColor: prizeMeta.color,
                boxShadow: `0 20px 60px -12px ${prizeMeta.glow}`
              }}
            >
              {/* Rotating sunburst behind prize */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-30">
                <div
                  className="w-[460px] h-[460px] rounded-full ccg-ray-spin"
                  style={{
                    background: `repeating-conic-gradient(from 0deg, ${prizeMeta.color}66 0deg 12deg, transparent 12deg 30deg)`,
                    maskImage: 'radial-gradient(circle, black 10%, transparent 68%)',
                    WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 68%)'
                  }}
                />
              </div>

              {/* Confetti burst */}
              {Array.from({ length: 24 }).map((_, i) => {
                const ang = (i / 24) * Math.PI * 2
                const dist = 120 + (i % 4) * 35
                return (
                  <motion.span
                    key={i}
                    initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
                    animate={{
                      x: Math.cos(ang) * dist,
                      y: Math.sin(ang) * dist,
                      scale: [0, 1.3, 0],
                      opacity: [1, 1, 0]
                    }}
                    transition={{ duration: 0.75, ease: 'easeOut' }}
                    className="pointer-events-none absolute top-1/2 left-1/2 w-2 h-2 rounded-sm"
                    style={{ backgroundColor: i % 2 === 0 ? prizeMeta.color : '#FFFFFF' }}
                  />
                )
              })}

              <div className="relative z-10 space-y-1.5">
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-widest border"
                    style={{
                      color: prizeMeta.color,
                      backgroundColor: `${prizeMeta.color}20`,
                      borderColor: `${prizeMeta.color}66`
                    }}
                  >
                    {prizeMeta.label} • {prize.category}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/18 border border-emerald-400/45 text-emerald-300">
                    <Package className="w-3 h-3" />
                    Salvato nel Deposito Premi — Riscatta in-game con [Y]
                  </span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-white">{prize.title}</h3>
                <p className="text-xs text-zinc-300">{prize.subtitle}</p>
                {spin.summaryText && (
                  <p className="text-[11px] font-mono text-amber-300 pt-0.5">{spin.summaryText}</p>
                )}
              </div>

              {/* Dropped Minecraft Items inside the prize */}
              {spin.items && spin.items.length > 0 && (
                <div className="relative z-10 w-full space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                    Item Minecraft nel Kit ({spin.items.length}) — entra in Singleplayer, Host World o Server OP con [Y] -&gt; RUOTA per riceverli
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 max-h-[175px] overflow-y-auto px-1 py-1">
                    {spin.items.map((it, idx) => (
                      <div
                        key={`${it.itemId}-${idx}`}
                        className="px-3 py-1.5 rounded-xl bg-black/45 border border-white/[0.1] text-left"
                      >
                        <div className="text-[11px] font-bold text-white leading-tight">
                          {formatMcItemBadge(it)}
                        </div>
                        {it.enchantments && Object.keys(it.enchantments).length > 0 && (
                          <div className="text-[9px] font-mono text-violet-300 mt-0.5">
                            {Object.entries(it.enchantments).map(([k, v]) => `${k.replace(/_/g, ' ')} ${v}`).join(' • ')}
                          </div>
                        )}
                        {it.potionId && (
                          <div className="text-[9px] font-mono text-cyan-300 mt-0.5">
                            Pozione: {it.potionId.replace(/_/g, ' ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="relative z-10 flex items-center justify-center gap-3 pt-1">
                <button
                  disabled={!canRespin}
                  onClick={onRespin}
                  className={cn(
                    'px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors',
                    canRespin
                      ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0D14]'
                      : 'bg-white/[0.05] text-zinc-500 cursor-not-allowed'
                  )}
                >
                  <Disc3 className="w-3.5 h-3.5" />
                  Rigira Ruota ({respinCost} C)
                </button>
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                >
                  Continua
                </button>
              </div>
            </motion.div>
          )
        )}
      </div>
    </motion.div>
  )
}

export const CcgView: React.FC = () => {
  const snapshot = useCcgStore((s) => s.snapshot)
  const loading = useCcgStore((s) => s.loading)
  const lastOpenedPack = useCcgStore((s) => s.lastOpenedPack)
  const lastOpenedPackId = useCcgStore((s) => s.lastOpenedPackId)
  const activeWheelSpin = useCcgStore((s) => s.activeWheelSpin)
  const refresh = useCcgStore((s) => s.refresh)
  const openPack = useCcgStore((s) => s.openPack)
  const clearLastOpenedPack = useCcgStore((s) => s.clearLastOpenedPack)
  const spinWheel = useCcgStore((s) => s.spinWheel)
  const clearWheelSpin = useCcgStore((s) => s.clearWheelSpin)
  const claimMission = useCcgStore((s) => s.claimMission)
  const salvageCard = useCcgStore((s) => s.salvageCard)
  const deleteSpot = useCcgStore((s) => s.deleteSpot)
  const pushToast = useClientStore((s) => s.pushToast)
  const [spinningSetId, setSpinningSetId] = useState<CcgSetId | null>(null)

  const [tab, setTab] = useState<CcgTab>('album')
  const [rarityFilter, setRarityFilter] = useState<CcgRarity | 'all'>('all')
  const [selectedCardId, setSelectedCardId] = useState<string>('obsidian_void_dragon')
  const [showcaseCardId, setShowcaseCardId] = useState<string | null>(null)
  const [showcaseFlipped, setShowcaseFlipped] = useState(false)
  const [openingPackId, setOpeningPackId] = useState<string | null>(null)
  const [revealStage, setRevealStage] = useState<'pack' | 'ripping' | 'cards'>('pack')
  const [revealed, setRevealed] = useState<Set<number>>(new Set())
  const [ripBurstSeed, setRipBurstSeed] = useState(0)

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (lastOpenedPack && lastOpenedPack.length > 0) {
      setRevealStage('pack')
      setRevealed(new Set())
      setRipBurstSeed((s) => s + 1)
    }
  }, [lastOpenedPack])

  const activePackMeta = useMemo(
    () => CCG_PACKS.find((p) => p.id === lastOpenedPackId) ?? CCG_PACKS[0],
    [lastOpenedPackId]
  )

  const bestPullColor = useMemo(() => {
    if (!lastOpenedPack || lastOpenedPack.length === 0) return '#C084FC'
    let best = -1
    let col = '#94A3B8'
    for (const p of lastOpenedPack) {
      const m = CCG_RARITY_META[p.rarity]
      if (m.order > best) {
        best = m.order
        col = m.color
      }
    }
    return col
  }, [lastOpenedPack])

  const handleRipPack = () => {
    if (revealStage !== 'pack') return
    setRevealStage('ripping')
    setTimeout(() => {
      setRevealStage('cards')
    }, 520)
  }

  const handleRevealAllCascade = () => {
    if (!lastOpenedPack) return
    lastOpenedPack.forEach((_, idx) => {
      setTimeout(() => {
        setRevealed((prev) => new Set(prev).add(idx))
      }, idx * 130)
    })
  }

  const filteredCards = useMemo(
    () => (rarityFilter === 'all' ? CCG_CARDS : CCG_CARDS.filter((c) => c.rarity === rarityFilter)),
    [rarityFilter]
  )

  const openCardShowcase = (cardId: string) => {
    setSelectedCardId(cardId)
    setShowcaseCardId(cardId)
    setShowcaseFlipped(false)
  }

  const stepShowcase = (dir: -1 | 1) => {
    if (!showcaseCardId) return
    const pool = filteredCards.length > 0 ? filteredCards : CCG_CARDS
    const idx = Math.max(
      0,
      pool.findIndex((c) => c.id === showcaseCardId)
    )
    const next = pool[(idx + dir + pool.length) % pool.length]
    if (next) {
      setSelectedCardId(next.id)
      setShowcaseCardId(next.id)
      setShowcaseFlipped(false)
    }
  }

  useEffect(() => {
    if (!showcaseCardId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowcaseCardId(null)
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        setShowcaseFlipped((f) => !f)
      } else if (e.key === 'ArrowLeft') {
        stepShowcase(-1)
      } else if (e.key === 'ArrowRight') {
        stepShowcase(1)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const owned = snapshot?.owned ?? {}
  const coins = snapshot?.coins ?? 0
  const selectedCard = CCG_CARDS_BY_ID[selectedCardId] ?? CCG_CARDS[0]
  const selectedCount = owned[selectedCard.id] ?? 0
  const selectedMeta = CCG_RARITY_META[selectedCard.rarity]
  const showcaseCard = showcaseCardId ? (CCG_CARDS_BY_ID[showcaseCardId] ?? null) : null

  const handleOpenPack = async (packId: string, freeDaily = false) => {
    setOpeningPackId(packId)
    setRevealed(new Set())
    const res = await openPack(packId, freeDaily)
    setTimeout(() => setOpeningPackId(null), 350)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Impossibile aprire il pack', description: res.error })
    }
  }

  const handleClaim = async (missionId: string) => {
    const res = await claimMission(missionId)
    if (res.ok) {
      pushToast({
        type: 'success',
        title: `Ricompensa riscattata (+${res.reward ?? 0} Coins)`,
        description: 'Usa i Coins per aprire nuovi pacchetti Figurine!'
      })
    } else {
      pushToast({ type: 'error', title: 'Errore missione', description: res.error })
    }
  }

  const handleSalvage = async (cardId: string) => {
    const card = CCG_CARDS_BY_ID[cardId]
    const res = await salvageCard(cardId)
    if (res.ok) {
      pushToast({
        type: 'success',
        title: `Doppia riciclata (+${card?.salvageCoins ?? 15} Coins)`,
        description: card ? `${card.name} convertita in Obsidian Coins.` : undefined
      })
    } else {
      pushToast({ type: 'error', title: 'Riciclo non riuscito', description: res.error })
    }
  }

  const handleSpinWheel = async (setId: CcgSetId) => {
    if (spinningSetId) return
    setSpinningSetId(setId)
    const res = await spinWheel(setId)
    setSpinningSetId(null)
    if (!res.ok) {
      pushToast({ type: 'error', title: 'Ruota bloccata', description: res.error })
    }
  }

  return (
    <div className="p-5 lg:p-6 max-w-[1400px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.07]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/15 border border-violet-400/30 flex items-center justify-center">
            <Layers className="w-5 h-5 text-violet-300" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">Figurine Obsidian CCG</h1>
            <p className="text-xs text-zinc-400">
              Colleziona 36 figurine Minecraft-style, apri pack olografici e scambia nei Posti Scambi Survival (tasto <span className="font-mono text-violet-300">[Y]</span> in-game).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/12 border border-amber-400/30 text-amber-300 font-mono text-xs font-bold">
            <Coins className="w-3.5 h-3.5" />
            {coins} Coins
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-500/12 border border-violet-400/25 text-violet-200 font-mono text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            {snapshot?.uniqueCount ?? 0} / {CCG_CARDS.length}
          </div>
          <button
            onClick={() => refresh()}
            className="btn-liquid-ghost p-2 rounded-lg text-zinc-400 hover:text-white"
            title="Aggiorna"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {([
          { id: 'album', label: 'Album Figurine', icon: Layers },
          { id: 'packs', label: 'Apri Packs', icon: Package },
          { id: 'wheel', label: 'Ruota Set', icon: Disc3 },
          { id: 'missions', label: 'Missioni Coins', icon: Trophy },
          { id: 'spots', label: 'Posti Scambio Survival', icon: MapPin }
        ] as const).map((t) => {
          const Icon = t.icon
          const act = tab === t.id
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border',
                act
                  ? 'bg-violet-500/20 border-violet-400/40 text-white'
                  : 'bg-[#12141E] border-white/[0.06] text-zinc-400 hover:text-zinc-100 hover:border-white/[0.14]'
              )}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
              {t.id === 'packs' && snapshot?.canClaimDailyPack && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              )}
              {t.id === 'wheel' && (snapshot?.availableFreeWheels ?? 0) > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-[#0B0D14] text-[9px] font-black animate-pulse">
                  {snapshot?.availableFreeWheels} GRATIS
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {tab === 'album' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_290px] gap-5 items-start">
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              {RARITY_FILTERS.map((rf) => {
                const act = rarityFilter === rf
                const label = rf === 'all' ? 'Tutte (36)' : CCG_RARITY_META[rf].label
                const color = rf === 'all' ? '#C084FC' : CCG_RARITY_META[rf].color
                return (
                  <button
                    key={rf}
                    onClick={() => setRarityFilter(rf)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors',
                      act ? 'text-white' : 'bg-[#12141E] border-white/[0.07] text-zinc-400 hover:text-white'
                    )}
                    style={
                      act
                        ? { backgroundColor: `${color}28`, borderColor: `${color}90` }
                        : undefined
                    }
                  >
                    {label}
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3">
              {filteredCards.map((card) => (
                <HoloCard
                  key={card.id}
                  card={card}
                  ownedCount={owned[card.id] ?? 0}
                  selected={card.id === selectedCardId}
                  onClick={() => openCardShowcase(card.id)}
                />
              ))}
            </div>
          </div>

          {/* Sticky 3D Inspector */}
          <div className="sticky top-4 rounded-2xl bg-[#11131D] border border-white/[0.08] p-4 flex flex-col items-center gap-3">
            <HoloCard
              card={selectedCard}
              ownedCount={selectedCount}
              large
              onClick={() => openCardShowcase(selectedCard.id)}
            />
            <button
              onClick={() => openCardShowcase(selectedCard.id)}
              className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Ispeziona 3D & Effetti
            </button>
            <div className="w-full text-center space-y-1">
              <div className="text-sm font-bold text-white">
                {selectedCount > 0 ? selectedCard.name : 'Figurina Bloccata'}
              </div>
              <div
                className="text-[10px] font-bold uppercase tracking-widest"
                style={{ color: selectedMeta.color }}
              >
                {selectedMeta.label} • #{String(selectedCard.number).padStart(2, '0')} • {selectedCard.biome}
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed pt-1">
                {selectedCount > 0 ? selectedCard.lore : 'Apri i pacchetti o scambia in un Posto Scambi Survival per scoprirla!'}
              </p>
            </div>
            <div className="w-full grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-lg bg-white/[0.04] border border-white/[0.06] py-1.5 px-2 flex items-center justify-center gap-1.5 text-xs font-mono text-rose-300">
                <Sword className="w-3.5 h-3.5" /> {selectedCard.atk} ATK
              </div>
              <div className="rounded-lg bg-white/[0.04] border border-white/[0.06] py-1.5 px-2 flex items-center justify-center gap-1.5 text-xs font-mono text-cyan-300">
                <Shield className="w-3.5 h-3.5" /> {selectedCard.def} DEF
              </div>
            </div>
            <div className="w-full text-center text-[11px] font-mono text-zinc-400">
              Possedute: <span className={selectedCount > 0 ? 'text-emerald-400 font-bold' : 'text-zinc-500'}>x{selectedCount}</span>
            </div>
            {selectedCount >= 2 && (
              <button
                onClick={() => handleSalvage(selectedCard.id)}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Recycle className="w-3.5 h-3.5" />
                Ricicla doppia (+{selectedCard.salvageCoins} Coins)
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'packs' && (
        <div className="space-y-4">
          {snapshot?.canClaimDailyPack && (
            <div className="rounded-2xl p-4 bg-emerald-500/10 border border-emerald-400/35 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-emerald-300">Pack Gratis Giornaliero Pronto</div>
                <div className="text-xs text-zinc-300 mt-0.5">
                  Riscatta subito 3 figurine gratuite ogni giorno!
                </div>
              </div>
              <button
                onClick={() => handleOpenPack('starter', true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
              >
                Apri Pack Gratis
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CCG_PACKS.map((p) => {
              const affordable = coins >= p.costCoins
              const isShaking = openingPackId === p.id
              return (
                <motion.div
                  key={p.id}
                  animate={isShaking ? { rotate: [-4, 4, -4, 4, 0], scale: [1, 1.05, 1] } : {}}
                  transition={{ duration: 0.35 }}
                  className="rounded-2xl bg-[#11131D] border border-white/[0.08] p-4 flex flex-col items-center gap-3 hover:border-violet-400/35 transition-colors"
                >
                  <img
                    src={getCcgArtUrl(p.coverFile)}
                    alt={p.name}
                    draggable={false}
                    className="w-36 aspect-[4/5] object-cover rounded-lg shadow-xl"
                    style={{ imageRendering: 'pixelated', boxShadow: `0 12px 30px -10px ${p.accentHex}88` }}
                  />
                  <div className="text-center space-y-1 flex-1">
                    <div className="text-sm font-bold text-white">{p.name}</div>
                    <div className="text-[11px] text-zinc-400">{p.subtitle}</div>
                    <div className="text-[10px] font-mono" style={{ color: p.accentHex }}>
                      {p.oddsLabel}
                    </div>
                  </div>
                  <button
                    disabled={!affordable}
                    onClick={() => handleOpenPack(p.id, false)}
                    className={cn(
                      'w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors',
                      affordable
                        ? 'bg-violet-600 hover:bg-violet-500 text-white'
                        : 'bg-white/[0.05] text-zinc-500 cursor-not-allowed'
                    )}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    Apri ({p.costCoins} Coins)
                  </button>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}

      {tab === 'wheel' && (
        <div className="space-y-5">
          {/* Hero banner */}
          <div className="rounded-2xl p-4 bg-gradient-to-r from-[#1A102E] via-[#121324] to-[#0E1826] border border-amber-400/30 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                <Disc3 className="w-6 h-6 text-amber-300" />
              </div>
              <div className="space-y-0.5">
                <div className="text-sm font-black text-white flex items-center gap-2 flex-wrap">
                  Ruota della Fortuna Item Minecraft (Stile CoD)
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
                    <Globe className="w-2.5 h-2.5" /> Item reali usabili in-game
                  </span>
                </div>
                <p className="text-xs text-zinc-300 max-w-2xl">
                  Completa un set (Comune, Raro, Epico, Leggendario, Mitico o l Album 36/36) per ottenere 1 Giro GRATIS! La ruota assegna esclusivamente veri oggetti Minecraft usabili (spade e armature incantate, Elytra, Mazza, Totem, Mele d Oro Incantate, Pozioni PvP, Shulker, Beacon) consegnati in Singleplayer, Obsidian Host World (Host e Guest) e Server OP/Aternos via <span className="font-mono text-emerald-300">/give</span>. Sui server pubblici senza OP restano al sicuro nel Deposito Premi!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {(snapshot?.pendingItemRewards ?? []).length > 0 && (
                <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center gap-1.5">
                  <Package className="w-4 h-4" />
                  {snapshot?.pendingItemRewards.length} Kit da riscattare in-game ([Y])
                </div>
              )}
              {(snapshot?.availableFreeWheels ?? 0) > 0 && (
                <div className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold flex items-center gap-1.5">
                  <Gift className="w-4 h-4" />
                  {snapshot?.availableFreeWheels} Giro GRATIS pronto!
                </div>
              )}
            </div>
          </div>

          {/* Pending Rewards Deposit Box */}
          {(snapshot?.pendingItemRewards ?? []).length > 0 && (
            <div className="rounded-2xl p-4 bg-[#0D1A18]/90 border border-emerald-400/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                  <Package className="w-4 h-4" />
                  Deposito Premi ({snapshot?.pendingItemRewards.length} kit pronti)
                </div>
                <span className="text-[11px] text-zinc-300">
                  Premi <span className="font-mono text-emerald-300">[Y] -&gt; RUOTA</span> dentro Singleplayer, Host World o Server OP per ritirarli nell inventario!
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {(snapshot?.pendingItemRewards ?? []).map((pr) => {
                  const rm = CCG_RARITY_META[pr.rarity]
                  return (
                    <div
                      key={pr.rewardId}
                      className="rounded-xl px-3 py-2 bg-black/35 border border-white/[0.08] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">{pr.prizeTitle}</span>
                        <span className="text-[9px] font-mono font-bold uppercase shrink-0" style={{ color: rm.color }}>
                          {rm.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate">
                        {pr.items.map((it) => formatMcItemBadge(it)).join(' • ')}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* 6 Set Progress Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {(snapshot?.sets ?? []).map((s) => {
              const rm = CCG_RARITY_META[s.rarity]
              const pct = Math.min(100, Math.round((s.ownedCount / Math.max(1, s.totalCount)) * 100))
              const missing = Math.max(0, s.totalCount - s.ownedCount)
              const canRespin = s.completed && !s.freeSpinAvailable && coins >= s.reSpinCost
              const isSpinningThis = spinningSetId === s.id
              return (
                <div
                  key={s.id}
                  className={cn(
                    'rounded-2xl p-4 bg-[#11131D] border flex flex-col gap-3 relative overflow-hidden transition-colors',
                    s.freeSpinAvailable
                      ? 'border-amber-400/70 shadow-[0_0_24px_-8px_rgba(251,191,36,0.55)]'
                      : s.completed
                        ? 'border-violet-400/45'
                        : 'border-white/[0.08]'
                  )}
                >
                  <div
                    className="absolute inset-x-0 top-0 h-[3px]"
                    style={{ backgroundColor: s.accentHex }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Crown className="w-4 h-4 shrink-0" style={{ color: s.accentHex }} />
                        <span className="text-sm font-black text-white">{s.name}</span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{s.subtitle}</p>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold border shrink-0"
                      style={{
                        color: s.completed ? '#34D399' : rm.color,
                        borderColor: s.completed ? 'rgba(52,211,153,0.45)' : `${rm.color}45`,
                        backgroundColor: s.completed ? 'rgba(16,185,129,0.12)' : `${rm.color}14`
                      }}
                    >
                      {s.ownedCount}/{s.totalCount}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1">
                    <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: s.completed ? '#10B981' : s.accentHex
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                      <span>{s.completed ? 'SET COMPLETATO' : `Mancano ${missing} figurine`}</span>
                      <span>{pct}%</span>
                    </div>
                  </div>

                  {/* Prize Pool Preview */}
                  <div className="space-y-1.5 flex-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                      Premi nella Ruota ({s.prizePool.length})
                    </div>
                    <div className="space-y-1">
                      {s.prizePool.map((pr: CcgWheelPrizePreview) => {
                        const pm = CCG_RARITY_META[pr.rarity]
                        return (
                          <div
                            key={pr.id}
                            className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-black/30 border border-white/[0.05] text-[11px]"
                          >
                            <span className="font-semibold text-zinc-100 truncate">{pr.title}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[9px] font-mono text-zinc-400">
                                {pr.items.length > 1 ? `${pr.items.length} item` : `${pr.displayCount ?? 1}x`}
                              </span>
                              <span
                                className="text-[9px] font-mono font-bold uppercase"
                                style={{ color: pm.color }}
                              >
                                {pr.category}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Spin CTA */}
                  {s.freeSpinAvailable ? (
                    <button
                      disabled={isSpinningThis}
                      onClick={() => handleSpinWheel(s.id)}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-[#0B0D14] text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition-all"
                    >
                      <Disc3 className={cn('w-4 h-4', isSpinningThis && 'animate-spin')} />
                      GIRA RUOTA GRATIS!
                    </button>
                  ) : s.completed ? (
                    <button
                      disabled={!canRespin || isSpinningThis}
                      onClick={() => handleSpinWheel(s.id)}
                      className={cn(
                        'w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors',
                        canRespin
                          ? 'bg-violet-600 hover:bg-violet-500 text-white'
                          : 'bg-white/[0.05] text-zinc-500 cursor-not-allowed'
                      )}
                    >
                      <Disc3 className={cn('w-4 h-4', isSpinningThis && 'animate-spin')} />
                      Rigira Ruota ({s.reSpinCost} Coins)
                    </button>
                  ) : (
                    <div className="w-full py-2.5 px-3 rounded-xl bg-white/[0.04] border border-white/[0.06] text-zinc-500 text-xs font-semibold flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      Completa il set ({s.ownedCount}/{s.totalCount})
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* Recent Wheel Wins */}
          {(snapshot?.wheelHistory ?? []).length > 0 && (
            <div className="rounded-2xl p-4 bg-[#11131D] border border-white/[0.08] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Award className="w-4 h-4 text-amber-300" />
                Ultime Vincite della Ruota
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {(snapshot?.wheelHistory ?? []).slice(0, 6).map((h) => {
                  const rm = CCG_RARITY_META[h.rarity]
                  return (
                    <div
                      key={h.id}
                      className="rounded-xl px-3 py-2 bg-black/30 border border-white/[0.06] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{h.prizeTitle}</div>
                        <div className="text-[10px] text-zinc-400 truncate">{h.prizeSubtitle}</div>
                      </div>
                      <span
                        className="text-[9px] font-mono font-bold uppercase shrink-0"
                        style={{ color: rm.color }}
                      >
                        {rm.label}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'missions' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {(snapshot?.missions ?? []).length === 0 ? (
            <div className="col-span-full text-center py-10 text-sm text-zinc-400">
              Entra in un mondo Survival per far avanzare automaticamente le missioni e guadagnare Coins!
            </div>
          ) : (
            (snapshot?.missions ?? []).map((m) => {
              const done = m.progress >= m.target
              const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100))
              return (
                <div
                  key={m.id}
                  className={cn(
                    'rounded-xl p-4 bg-[#11131D] border flex flex-col gap-2.5',
                    done && !m.claimed ? 'border-emerald-400/50' : 'border-white/[0.07]'
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={cn(
                          'text-[9px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border mr-2',
                          m.daily
                            ? 'bg-cyan-500/10 border-cyan-400/30 text-cyan-300'
                            : 'bg-violet-500/10 border-violet-400/30 text-violet-300'
                        )}
                      >
                        {m.daily ? 'Giornaliera' : 'Traguardo'}
                      </span>
                      <span className="text-sm font-bold text-white">{m.title}</span>
                      <p className="text-xs text-zinc-400 mt-1">{m.description}</p>
                    </div>
                    <div className="text-xs font-mono font-bold text-amber-300 shrink-0">
                      +{m.rewardCoins} C
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all', done ? 'bg-emerald-400' : 'bg-violet-500')}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-zinc-400">
                      {m.progress} / {m.target} ({pct}%)
                    </span>
                    {m.claimed ? (
                      <span className="inline-flex items-center gap-1 text-zinc-500 font-semibold">
                        <Check className="w-3.5 h-3.5" /> Riscattata
                      </span>
                    ) : done ? (
                      <button
                        onClick={() => handleClaim(m.id)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors"
                      >
                        Riscatta Coins
                      </button>
                    ) : (
                      <span className="text-zinc-500">In corso</span>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {tab === 'spots' && (
        <div className="space-y-4">
          <div className="rounded-2xl p-4 bg-[#11131D] border border-violet-400/25 flex items-start gap-3">
            <ArrowLeftRight className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-zinc-300 leading-relaxed">
              <div className="text-sm font-bold text-white">Come creare un Posto Scambi Survival</div>
              <p>
                1. Costruisci il tuo banco o negozio dentro qualsiasi mondo Survival o server.<br />
                2. Guarda il blocco centrale del banco e premi <span className="font-mono px-1.5 py-0.5 rounded bg-white/10 text-violet-200">Y</span>, scheda <span className="font-semibold text-white">SCAMBI</span>.<br />
                3. Inserisci il nome e clicca <span className="font-semibold text-emerald-300">+ IMPOSTA BLOCCO MIRATO</span>: un emblema 3D fluttuante apparira sopra il banco e tutti i giocatori Obsidian nel raggio di 8 blocchi potranno scambiare figurine P2P o col Mercante del Banco!
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(snapshot?.tradingSpots ?? []).length === 0 ? (
              <div className="col-span-full text-center py-10 text-sm text-zinc-500">
                Nessun Posto Scambi registrato ancora. Costruiscine uno in-game con [Y]!
              </div>
            ) : (
              (snapshot?.tradingSpots ?? []).map((sp) => (
                <div
                  key={sp.id}
                  className="rounded-xl p-4 bg-[#11131D] border border-white/[0.08] flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                        {sp.name}
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        Creato da <span className="text-zinc-200 font-medium">{sp.owner}</span>
                      </div>
                    </div>
                    {sp.owner.toLowerCase() === (snapshot?.username ?? '').toLowerCase() && (
                      <button
                        onClick={() => deleteSpot(sp.id)}
                        className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300"
                        title="Elimina Posto Scambi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-zinc-300 bg-black/30 rounded-lg px-2.5 py-1.5 border border-white/[0.06]">
                    X: {sp.x} &nbsp; Y: {sp.y} &nbsp; Z: {sp.z} &nbsp; (r={sp.radius}m)
                  </div>
                  <div className="text-[10px] font-mono text-zinc-500 truncate">
                    {sp.worldKey} • {sp.dimension.replace('minecraft:', '')}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 60fps 2-Stage Pack Rip & 3D Card Flip Cinema */}
      <AnimatePresence>
        {lastOpenedPack && lastOpenedPack.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#07050E]/90 backdrop-blur-xl flex flex-col items-center justify-center p-6 gap-6 overflow-hidden"
          >
            {/* Dynamic best-rarity radial aura */}
            <motion.div
              animate={
                revealStage === 'ripping'
                  ? { scale: [1, 2.1], opacity: [0.35, 0.85, 0.25] }
                  : { scale: [1, 1.08, 1], opacity: [0.22, 0.34, 0.22] }
              }
              transition={{ duration: revealStage === 'ripping' ? 0.5 : 3.0, repeat: revealStage === 'ripping' ? 0 : Infinity }}
              className="pointer-events-none absolute w-[480px] h-[480px] rounded-full blur-[90px]"
              style={{ background: bestPullColor }}
            />

            {revealStage !== 'cards' ? (
              <div className="relative z-10 flex flex-col items-center gap-6">
                <div className="text-center">
                  <div className="text-lg font-bold text-white tracking-tight">{activePackMeta.name}</div>
                  <div className="text-xs text-zinc-300 mt-1">
                    {revealStage === 'pack' ? 'Clicca il pack per strapparlo!' : 'Apertura in corso...'}
                  </div>
                </div>

                {/* Interactive Foil Pack Pouch with clean top-strip rip */}
                <motion.button
                  onClick={handleRipPack}
                  initial={{ y: 60, scale: 0.82, opacity: 0 }}
                  animate={
                    revealStage === 'ripping'
                      ? { scale: [1, 1.08, 0.96], x: [0, -6, 6, -4, 4, 0] }
                      : { y: 0, scale: 1, opacity: 1 }
                  }
                  whileHover={revealStage === 'pack' ? { scale: 1.06, rotate: [-1.2, 1.2, 0] } : undefined}
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  className="relative w-[200px] h-[250px] focus:outline-none cursor-pointer"
                >
                  {/* Top foil tear strip flying upward-right */}
                  <motion.img
                    src={getCcgArtUrl(activePackMeta.coverFile)}
                    alt=""
                    draggable={false}
                    className="absolute inset-0 w-full h-full object-cover rounded-2xl pointer-events-none"
                    style={{ imageRendering: 'pixelated', clipPath: 'inset(0 0 86% 0)' }}
                    animate={
                      revealStage === 'ripping'
                        ? { x: 64, y: -92, rotate: 24, opacity: 0 }
                        : { x: 0, y: 0, rotate: 0, opacity: 1 }
                    }
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  />
                  {/* Bottom pouch dropping away */}
                  <motion.img
                    src={getCcgArtUrl(activePackMeta.coverFile)}
                    alt={activePackMeta.name}
                    draggable={false}
                    className="absolute inset-0 w-full h-full object-cover rounded-2xl shadow-2xl"
                    style={{
                      imageRendering: 'pixelated',
                      clipPath: 'inset(14% 0 0 0)',
                      boxShadow: `0 22px 60px -12px ${bestPullColor}AA`
                    }}
                    animate={
                      revealStage === 'ripping'
                        ? { y: 54, opacity: 0, scale: 0.92 }
                        : { y: 0, opacity: 1, scale: 1 }
                    }
                    transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
                  />
                  {/* Glowing perforated rip line */}
                  <motion.div
                    className="absolute left-0 right-0 h-[3px] rounded-full pointer-events-none"
                    style={{
                      top: '14%',
                      background: `linear-gradient(90deg, transparent 0%, #FFFFFF 50%, ${bestPullColor} 100%)`,
                      boxShadow: `0 0 18px ${bestPullColor}`
                    }}
                    animate={
                      revealStage === 'ripping'
                        ? { scaleX: [0, 1.3], opacity: [1, 0] }
                        : { opacity: [0.35, 0.95, 0.35] }
                    }
                    transition={{ duration: revealStage === 'ripping' ? 0.3 : 1.4, repeat: revealStage === 'ripping' ? 0 : Infinity }}
                  />
                </motion.button>

                {/* Confetti sparkles exploding outward on rip */}
                {revealStage === 'ripping' &&
                  Array.from({ length: 28 }).map((_, i) => {
                    const ang = (i / 28) * Math.PI * 2 + (ripBurstSeed % 5) * 0.1
                    const dist = 110 + (i % 5) * 32
                    return (
                      <motion.span
                        key={`sp-${ripBurstSeed}-${i}`}
                        initial={{ x: 0, y: -30, scale: 0, opacity: 1 }}
                        animate={{
                          x: Math.cos(ang) * dist,
                          y: Math.sin(ang) * dist - 20,
                          scale: [0, 1.3, 0],
                          opacity: [1, 1, 0]
                        }}
                        transition={{ duration: 0.55, ease: 'easeOut' }}
                        className="pointer-events-none absolute top-1/2 left-1/2 w-2.5 h-2.5 rounded-sm"
                        style={{ backgroundColor: i % 2 === 0 ? bestPullColor : '#FFFFFF' }}
                      />
                    )
                  })}

                <button
                  onClick={() => setRevealStage('cards')}
                  className="text-[11px] font-semibold text-zinc-400 hover:text-white underline underline-offset-4 transition-colors"
                >
                  Salta animazione
                </button>
              </div>
            ) : (
              <div className="relative z-10 flex flex-col items-center gap-6 w-full max-w-5xl">
                <div className="text-center">
                  <div className="text-lg font-bold text-white">Pacchetto Aperto!</div>
                  <div className="text-xs text-zinc-300 mt-1">
                    Clicca ogni figurina per svelarla con effetto 3D
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4">
                  {lastOpenedPack.map((pulled, idx) => {
                    const card = CCG_CARDS_BY_ID[pulled.cardId] ?? CCG_CARDS[0]
                    const isRev = revealed.has(idx)
                    const meta = CCG_RARITY_META[card.rarity]
                    const wClass = lastOpenedPack.length <= 3 ? 'w-[178px] h-[222px]' : 'w-[152px] h-[190px]'
                    return (
                      <motion.div
                        key={`${pulled.cardId}-${idx}`}
                        initial={{ y: 50, opacity: 0, scale: 0.78 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        transition={{ delay: idx * 0.075, type: 'spring', stiffness: 320, damping: 22 }}
                        className="flex flex-col items-center gap-2.5"
                      >
                        <div
                          className={cn('relative cursor-pointer', wClass)}
                          style={{ perspective: '1100px' }}
                          onClick={() => {
                            if (!isRev) {
                              setRevealed((prev) => new Set(prev).add(idx))
                            } else {
                              openCardShowcase(card.id)
                            }
                          }}
                        >
                          {/* Starburst ring pop when flipping */}
                          {isRev && (
                            <motion.div
                              initial={{ scale: 0.6, opacity: 0.9 }}
                              animate={{ scale: 1.55, opacity: 0 }}
                              transition={{ duration: 0.55, ease: 'easeOut' }}
                              className="pointer-events-none absolute -inset-2 rounded-2xl border-2"
                              style={{ borderColor: meta.color }}
                            />
                          )}
                          <motion.div
                            animate={{ rotateY: isRev ? 180 : 0 }}
                            whileHover={!isRev ? { y: -8, scale: 1.05 } : { scale: 1.03 }}
                            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                            className="relative w-full h-full"
                            style={{ transformStyle: 'preserve-3d' }}
                          >
                            {/* Face-down Back */}
                            <div
                              className="absolute inset-0 rounded-xl overflow-hidden border shadow-2xl"
                              style={{
                                backfaceVisibility: 'hidden',
                                borderColor: meta.order >= 3 ? `${meta.color}AA` : 'rgba(192,132,252,0.45)',
                                boxShadow: meta.order >= 3 ? `0 0 24px -4px ${meta.glow}` : undefined
                              }}
                            >
                              <img
                                src={getCcgArtUrl('card_back.png')}
                                alt="Svela"
                                draggable={false}
                                className="w-full h-full object-cover"
                                style={{ imageRendering: 'pixelated' }}
                              />
                            </div>

                            {/* Face-up Card */}
                            <div
                              className="absolute inset-0 flex items-center justify-center"
                              style={{
                                backfaceVisibility: 'hidden',
                                transform: 'rotateY(180deg)'
                              }}
                            >
                              <HoloCard card={card} ownedCount={1} />
                            </div>
                          </motion.div>
                        </div>

                        <div
                          className="text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: isRev ? meta.color : '#CBD5E1' }}
                        >
                          {isRev ? (pulled.isNew ? 'NUOVA! • Clicca 3D' : 'DOPPIA • Clicca 3D') : 'Clicca per svelare'}
                        </div>
                      </motion.div>
                    )
                  })}
                </div>

                <div className="flex items-center gap-3">
                  {revealed.size < lastOpenedPack.length && (
                    <button
                      onClick={handleRevealAllCascade}
                      className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-colors"
                    >
                      Rivela Tutte
                    </button>
                  )}
                  <button
                    onClick={clearLastOpenedPack}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
                  >
                    {revealed.size < lastOpenedPack.length ? 'Chiudi' : 'Continua'}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* CoD-Style Horizontal Roulette Wheel Modal */}
      <AnimatePresence>
        {activeWheelSpin && activeWheelSpin.ok && (
          <CodWheelModal
            spin={activeWheelSpin}
            canRespin={
              Boolean(
                activeWheelSpin.setId &&
                  coins >=
                    ((snapshot?.sets ?? []).find((s) => s.id === activeWheelSpin.setId)?.reSpinCost ?? 999999)
              )
            }
            respinCost={
              (snapshot?.sets ?? []).find((s) => s.id === activeWheelSpin.setId)?.reSpinCost ?? 1000
            }
            onRespin={() => {
              if (activeWheelSpin.setId) handleSpinWheel(activeWheelSpin.setId)
            }}
            onClose={clearWheelSpin}
          />
        )}
      </AnimatePresence>

      {/* Fullscreen Interactive 3D Card Showcase Modal */}
      <AnimatePresence>
        {showcaseCard && (
          <CardShowcaseModal
            card={showcaseCard}
            ownedCount={owned[showcaseCard.id] ?? 0}
            flipped={showcaseFlipped}
            onToggleFlip={() => setShowcaseFlipped((f) => !f)}
            onClose={() => setShowcaseCardId(null)}
            onPrev={() => stepShowcase(-1)}
            onNext={() => stepShowcase(1)}
            onSalvage={handleSalvage}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
