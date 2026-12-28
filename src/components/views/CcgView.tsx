import React, { useEffect, useMemo, useState } from 'react'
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
  ArrowLeftRight
} from 'lucide-react'
import { CCG_CARDS, CCG_CARDS_BY_ID, CCG_PACKS, CCG_RARITY_META, getCcgArtUrl } from '@/data/ccgCatalog'
import { useCcgStore } from '@/store/useCcgStore'
import { useClientStore } from '@/store/useClientStore'
import type { CcgCardDef, CcgRarity } from '@/types/client'
import { cn } from '@/utils/cn'

type CcgTab = 'album' | 'packs' | 'missions' | 'spots'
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
  const isHolo = owned && (card.rarity === 'epic' || card.rarity === 'legendary' || card.rarity === 'mythic')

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
          'relative rounded-xl overflow-hidden border transition-[transform,box-shadow] duration-150 ease-out bg-[#10121A]',
          large ? 'w-[220px] h-[275px]' : 'w-full aspect-[4/5]',
          selected && 'ring-2 ring-offset-2 ring-offset-[#0B0C10]'
        )}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.hovering ? 1.03 : 1})`,
          borderColor: owned ? meta.color : 'rgba(255,255,255,0.08)',
          boxShadow: owned && (tilt.hovering || selected || large) ? `0 12px 32px -8px ${meta.glow}` : undefined,
          ['--tw-ring-color' as string]: meta.color
        }}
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

        {/* Dynamic holographic glare */}
        {isHolo && (
          <div
            className="pointer-events-none absolute inset-0 transition-opacity duration-150"
            style={{
              opacity: tilt.hovering ? 0.55 : 0.16,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.65) 0%, rgba(192,132,252,0.22) 28%, rgba(56,189,248,0.16) 52%, transparent 72%)`,
              mixBlendMode: 'screen'
            }}
          />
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
  )
}

export const CcgView: React.FC = () => {
  const snapshot = useCcgStore((s) => s.snapshot)
  const loading = useCcgStore((s) => s.loading)
  const lastOpenedPack = useCcgStore((s) => s.lastOpenedPack)
  const lastOpenedPackId = useCcgStore((s) => s.lastOpenedPackId)
  const refresh = useCcgStore((s) => s.refresh)
  const openPack = useCcgStore((s) => s.openPack)
  const clearLastOpenedPack = useCcgStore((s) => s.clearLastOpenedPack)
  const claimMission = useCcgStore((s) => s.claimMission)
  const salvageCard = useCcgStore((s) => s.salvageCard)
  const deleteSpot = useCcgStore((s) => s.deleteSpot)
  const pushToast = useClientStore((s) => s.pushToast)

  const [tab, setTab] = useState<CcgTab>('album')
  const [rarityFilter, setRarityFilter] = useState<CcgRarity | 'all'>('all')
  const [selectedCardId, setSelectedCardId] = useState<string>('obsidian_void_dragon')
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

  const owned = snapshot?.owned ?? {}
  const coins = snapshot?.coins ?? 0
  const selectedCard = CCG_CARDS_BY_ID[selectedCardId] ?? CCG_CARDS[0]
  const selectedCount = owned[selectedCard.id] ?? 0
  const selectedMeta = CCG_RARITY_META[selectedCard.rarity]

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
                  onClick={() => setSelectedCardId(card.id)}
                />
              ))}
            </div>
          </div>

          {/* Sticky 3D Inspector */}
          <div className="sticky top-4 rounded-2xl bg-[#11131D] border border-white/[0.08] p-4 flex flex-col items-center gap-3">
            <HoloCard card={selectedCard} ownedCount={selectedCount} large />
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
                            if (!isRev) setRevealed((prev) => new Set(prev).add(idx))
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
                          {isRev ? (pulled.isNew ? 'NUOVA!' : 'DOPPIA') : 'Clicca per svelare'}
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
    </div>
  )
}
