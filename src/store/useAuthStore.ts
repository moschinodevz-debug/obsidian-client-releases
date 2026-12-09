import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Account, CosmeticEquip, SkinModel } from '@/types/client'

export interface CapeCatalogItem {
  id: string
  name: string
  rarity: 'Leggendario' | 'Epico' | 'Esclusivo' | 'Classico'
  animated: boolean
  primaryColor: string
  secondaryColor: string
  accentColor: string
  pattern: 'lunar-eclipse' | 'neon-cyber' | 'obsidian-flame' | 'aurora' | 'dragon-wings' | 'migrator' | 'optifine-pro' | 'void-galaxy'
}

export interface WingCatalogItem {
  id: string
  name: string
  color: string
  glowColor: string
  style: 'dragon' | 'cyber' | 'angel' | 'crystal'
}

export interface HaloCatalogItem {
  id: string
  name: string
  color: string
  style: 'ring' | 'crown' | 'orbit'
}

export interface BandanaCatalogItem {
  id: string
  name: string
  color: string
  accentColor: string
}

export const CAPE_CATALOG: CapeCatalogItem[] = [
  {
    id: 'cape-christmas-festive',
    name: 'Mantello Natale Innevato',
    rarity: 'Esclusivo',
    animated: true,
    primaryColor: '#B91C1C',
    secondaryColor: '#15803D',
    accentColor: '#FFFFFF',
    pattern: 'aurora'
  },
  {
    id: 'cape-obsidian-eclipse',
    name: 'Obsidian Eclipse',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#1E1038',
    secondaryColor: '#7C3AED',
    accentColor: '#06B6D4',
    pattern: 'lunar-eclipse'
  },
  {
    id: 'cape-cyber-pulse',
    name: 'Cyber Neon Pulse',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#081826',
    secondaryColor: '#06B6D4',
    accentColor: '#22D3EE',
    pattern: 'neon-cyber'
  },
  {
    id: 'cape-void-galaxy',
    name: 'Void Nebula 26.3',
    rarity: 'Esclusivo',
    animated: true,
    primaryColor: '#0B0820',
    secondaryColor: '#9333EA',
    accentColor: '#F472B6',
    pattern: 'void-galaxy'
  },
  {
    id: 'cape-obsidian-flame',
    name: 'Inferno Crimson',
    rarity: 'Epico',
    animated: true,
    primaryColor: '#26080D',
    secondaryColor: '#F43F5E',
    accentColor: '#F59E0B',
    pattern: 'obsidian-flame'
  },
  {
    id: 'cape-emerald-aurora',
    name: 'Emerald Aurora',
    rarity: 'Epico',
    animated: true,
    primaryColor: '#06201A',
    secondaryColor: '#10B981',
    accentColor: '#34D399',
    pattern: 'aurora'
  },
  {
    id: 'cape-dragon-emblem',
    name: 'Ender Sovereign',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#12081F',
    secondaryColor: '#A855F7',
    accentColor: '#E879F9',
    pattern: 'dragon-wings'
  },
  {
    id: 'cape-optifine-classic',
    name: 'OptiPro Minimal',
    rarity: 'Classico',
    animated: false,
    primaryColor: '#1F2433',
    secondaryColor: '#6366F1',
    accentColor: '#FFFFFF',
    pattern: 'optifine-pro'
  },
  {
    id: 'cape-migrator-gold',
    name: 'Royal Vanguard',
    rarity: 'Classico',
    animated: false,
    primaryColor: '#5B1118',
    secondaryColor: '#D97706',
    accentColor: '#FDE68A',
    pattern: 'migrator'
  }
]

export const WINGS_CATALOG: WingCatalogItem[] = [
  { id: 'wings-obsidian-dragon', name: 'Ali Drago Obsidian', color: '#7C3AED', glowColor: '#06B6D4', style: 'dragon' },
  { id: 'wings-cyber-holo', name: 'Ali Cyber Olografiche', color: '#06B6D4', glowColor: '#38BDF8', style: 'cyber' },
  { id: 'wings-seraphim', name: 'Ali Celesti Luminose', color: '#E2E8F0', glowColor: '#FDE047', style: 'angel' },
  { id: 'wings-crystal-prism', name: 'Ali Prisma Cristallo', color: '#EC4899', glowColor: '#A855F7', style: 'crystal' }
]

export const HALO_CATALOG: HaloCatalogItem[] = [
  { id: 'halo-lunar-ring', name: 'Halo Viola Neon', color: '#8B5CF6', style: 'ring' },
  { id: 'halo-solar-crown', name: 'Corona Solare 3D', color: '#F59E0B', style: 'crown' },
  { id: 'halo-cyber-orbit', name: 'Orbita Ciano Quantica', color: '#06B6D4', style: 'orbit' }
]

export const BANDANA_CATALOG: BandanaCatalogItem[] = [
  { id: 'bandana-shadow', name: 'Bandana Shadow PvP', color: '#7C3AED', accentColor: '#06B6D4' },
  { id: 'bandana-crimson', name: 'Bandana Crimson Ace', color: '#F43F5E', accentColor: '#FBBF24' },
  { id: 'bandana-emerald', name: 'Bandana Emerald Ghost', color: '#10B981', accentColor: '#A7F3D0' }
]

function computeOfflineUuidSync(username: string): string {
  // Deterministic fallback UUID for browser preview; Electron backend generates exact Java UUID v3 (MD5)
  let h1 = 0xdeadbeef ^ username.length
  let h2 = 0x41c6ce57 ^ username.length
  for (let i = 0; i < username.length; i++) {
    const ch = username.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0')
  const raw = `${hex(h1)}${hex(h2)}${hex(h1 ^ h2)}${hex(h1 + h2)}`
  return `${raw.slice(0, 8)}-${raw.slice(8, 12)}-3${raw.slice(13, 16)}-8${raw.slice(17, 20)}-${raw.slice(20, 32)}`
}

const DEFAULT_ACCOUNT: Account = {
  id: 'acc-default-cracked',
  username: 'ObsidianPlayer',
  uuid: computeOfflineUuidSync('ObsidianPlayer'),
  type: 'cracked',
  accessToken: '0',
  skinUrl: null,
  skinDataUrl: null,
  skinModel: 'classic',
  skinSourceName: 'Technoblade',
  cosmetics: {
    capeId: 'cape-obsidian-eclipse',
    wingsId: 'wings-obsidian-dragon',
    haloId: null,
    bandanaId: null,
    auraColor: '#7C3AED'
  },
  createdAt: Date.now(),
  lastUsedAt: Date.now()
}

interface AuthStoreState {
  accounts: Account[]
  activeAccountId: string

  getActiveAccount: () => Account
  addAccount: (account: Account) => void
  removeAccount: (id: string) => void
  setActiveAccount: (id: string) => void
  updateActiveAccountSkin: (params: {
    skinDataUrl: string | null
    skinModel?: SkinModel
    skinSourceName?: string
  }) => void
  updateActiveCosmetics: (partial: Partial<CosmeticEquip>) => void
  setSkinModel: (model: SkinModel) => void
}

export const useAuthStore = create<AuthStoreState>()(
  persist(
    (set, get) => ({
      accounts: [DEFAULT_ACCOUNT],
      activeAccountId: DEFAULT_ACCOUNT.id,

      getActiveAccount: () => {
        const state = get()
        return state.accounts.find((a) => a.id === state.activeAccountId) ?? state.accounts[0] ?? DEFAULT_ACCOUNT
      },

      addAccount: (account) =>
        set((state) => {
          const exists = state.accounts.find(
            (a) => a.username.toLowerCase() === account.username.toLowerCase() && a.type === account.type
          )
          const nextAccounts = exists
            ? state.accounts.map((a) => (a.id === exists.id ? { ...a, ...account, id: exists.id } : a))
            : [account, ...state.accounts]
          const activeId = exists ? exists.id : account.id
          if (window.clientAPI) {
            window.clientAPI.configSet('accounts', nextAccounts).catch(() => {})
            window.clientAPI.configSet('activeAccountId', activeId).catch(() => {})
          }
          return { accounts: nextAccounts, activeAccountId: activeId }
        }),

      removeAccount: (id) =>
        set((state) => {
          if (state.accounts.length <= 1) return state
          const filtered = state.accounts.filter((a) => a.id !== id)
          const nextActive = state.activeAccountId === id ? filtered[0].id : state.activeAccountId
          if (window.clientAPI) {
            window.clientAPI.configSet('accounts', filtered).catch(() => {})
            window.clientAPI.configSet('activeAccountId', nextActive).catch(() => {})
          }
          return { accounts: filtered, activeAccountId: nextActive }
        }),

      setActiveAccount: (id) =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) =>
            a.id === id ? { ...a, lastUsedAt: Date.now() } : a
          )
          if (window.clientAPI) {
            window.clientAPI.configSet('activeAccountId', id).catch(() => {})
          }
          return { accounts: nextAccounts, activeAccountId: id }
        }),

      updateActiveAccountSkin: ({ skinDataUrl, skinModel, skinSourceName }) =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) =>
            a.id === state.activeAccountId
              ? {
                  ...a,
                  skinDataUrl,
                  skinModel: skinModel ?? a.skinModel,
                  skinSourceName: skinSourceName ?? a.skinSourceName
                }
              : a
          )
          if (window.clientAPI) {
            window.clientAPI.configSet('accounts', nextAccounts).catch(() => {})
            const active = nextAccounts.find((a) => a.id === state.activeAccountId)
            if (active) {
              window.clientAPI.syncLiveBridge('UPDATE_COSMETICS', {
                username: active.username,
                skinModel: active.skinModel,
                cosmetics: active.cosmetics
              }).catch(() => {})
            }
          }
          return { accounts: nextAccounts }
        }),

      updateActiveCosmetics: (partial) =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) =>
            a.id === state.activeAccountId
              ? { ...a, cosmetics: { ...a.cosmetics, ...partial } }
              : a
          )
          const active = nextAccounts.find((a) => a.id === state.activeAccountId)
          if (window.clientAPI && active) {
            window.clientAPI.configSet('accounts', nextAccounts).catch(() => {})
            window.clientAPI
              .syncLiveBridge('UPDATE_COSMETICS', {
                username: active.username,
                cosmetics: active.cosmetics
              })
              .catch(() => {})
          }
          return { accounts: nextAccounts }
        }),

      setSkinModel: (model) =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) =>
            a.id === state.activeAccountId ? { ...a, skinModel: model } : a
          )
          return { accounts: nextAccounts }
        })
    }),
    {
      name: 'obsidian-auth-store-v2',
      storage: createJSONStorage(() => localStorage)
    }
  )
)
