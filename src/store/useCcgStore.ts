import { create } from 'zustand'
import type {
  CcgOpenPackResult,
  CcgProfileSnapshot,
  CcgRarity,
  CcgSetId,
  CcgWheelSpinResult
} from '@/types/client'

export interface PulledCardEntry {
  cardId: string
  isNew: boolean
  rarity: CcgRarity
}

interface CcgStoreState {
  snapshot: CcgProfileSnapshot | null
  loading: boolean
  error: string | null
  lastOpenedPack: PulledCardEntry[] | null
  lastOpenedPackId: string | null
  activeWheelSpin: CcgWheelSpinResult | null
  refresh: () => Promise<void>
  applySnapshot: (snap: CcgProfileSnapshot) => void
  openPack: (packId: string, freeDaily?: boolean) => Promise<CcgOpenPackResult>
  clearLastOpenedPack: () => void
  spinWheel: (setId: CcgSetId) => Promise<CcgWheelSpinResult>
  clearWheelSpin: () => void
  claimMission: (missionId: string) => Promise<{ ok: boolean; error?: string; reward?: number }>
  salvageCard: (cardId: string) => Promise<{ ok: boolean; error?: string }>
  deleteSpot: (spotId: string) => Promise<{ ok: boolean; error?: string }>
}

const FALLBACK_SNAPSHOT: CcgProfileSnapshot = {
  username: 'Player',
  coins: 300,
  owned: {},
  uniqueCount: 0,
  totalCards: 36,
  canClaimDailyPack: true,
  missions: [],
  tradingSpots: [],
  nearbySpotPlayers: [],
  incomingTradeInvites: [],
  activeTrade: null,
  npcDailyDeals: [],
  inTradingSpot: false,
  activeSpotId: null,
  activeSpotName: null,
  pendingItemRewards: [],
  isHostingWorld: false,
  hostingRoomCode: null,
  joinedHostRoomCode: null,
  sets: [],
  availableFreeWheels: 0,
  wheelHistory: [],
  updatedAt: Date.now()
}

export const useCcgStore = create<CcgStoreState>((set, get) => ({
  snapshot: null,
  loading: false,
  error: null,
  lastOpenedPack: null,
  lastOpenedPackId: null,
  activeWheelSpin: null,

  refresh: async () => {
    if (!window.clientAPI?.ccgGetState) {
      set({ snapshot: get().snapshot ?? FALLBACK_SNAPSHOT, loading: false })
      return
    }
    set({ loading: true, error: null })
    try {
      const snap = await window.clientAPI.ccgGetState()
      set({ snapshot: snap, loading: false })
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Errore caricamento Figurine CCG'
      })
    }
  },

  applySnapshot: (snap) => set({ snapshot: snap }),

  openPack: async (packId, freeDaily = false) => {
    if (!window.clientAPI?.ccgOpenPack) {
      return { ok: false, error: 'Avvia il launcher desktop per aprire i pacchetti' }
    }
    const res = await window.clientAPI.ccgOpenPack(packId, freeDaily)
    if (res.ok && res.cards) {
      set({ lastOpenedPack: res.cards, lastOpenedPackId: packId })
      await get().refresh()
    }
    return res
  },

  clearLastOpenedPack: () => set({ lastOpenedPack: null, lastOpenedPackId: null }),

  spinWheel: async (setId) => {
    if (!window.clientAPI?.ccgSpinWheel) {
      return { ok: false, error: 'Avvia il launcher desktop per girare la Ruota Set' }
    }
    const res = await window.clientAPI.ccgSpinWheel(setId)
    if (res.ok && res.reel && res.prize) {
      set({ activeWheelSpin: res })
      await get().refresh()
    }
    return res
  },

  clearWheelSpin: () => set({ activeWheelSpin: null }),

  claimMission: async (missionId) => {
    if (!window.clientAPI?.ccgClaimMission) {
      return { ok: false, error: 'Client API non disponibile' }
    }
    const res = await window.clientAPI.ccgClaimMission(missionId)
    if (res.ok) await get().refresh()
    return res
  },

  salvageCard: async (cardId) => {
    if (!window.clientAPI?.ccgSalvage) {
      return { ok: false, error: 'Client API non disponibile' }
    }
    const res = await window.clientAPI.ccgSalvage(cardId)
    if (res.ok) await get().refresh()
    return res
  },

  deleteSpot: async (spotId) => {
    if (!window.clientAPI?.ccgDeleteSpot) {
      return { ok: false, error: 'Client API non disponibile' }
    }
    const res = await window.clientAPI.ccgDeleteSpot(spotId)
    if (res.ok) await get().refresh()
    return res
  }
}))
