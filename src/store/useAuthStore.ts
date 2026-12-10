import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Account, CosmeticEquip, SavedOutfit, SkinModel } from '@/types/client'

export interface NametagLogoColorItem {
  id: 'purple' | 'admin' | 'agent' | 'tester' | 'support' | 'emerald' | 'chroma' | 'none'
  label: string
  hex: string
}

export interface NametagBadgeItem {
  id: string
  name: string
  category: 'pvp' | 'obsidian' | 'fun' | 'gem'
  url: string
}

const BADGE_MODULES = import.meta.glob<string>('@/assets/badges/*.png', {
  eager: true,
  import: 'default'
})

function resolveBadgeUrl(id: string): string {
  for (const [k, url] of Object.entries(BADGE_MODULES)) {
    if (k.endsWith(`/${id}.png`)) return url
  }
  return ''
}

export const NAMETAG_LOGO_COLORS: NametagLogoColorItem[] = [
  { id: 'purple', label: 'Obsidian', hex: '#A855F7' },
  { id: 'admin', label: 'Admin', hex: '#EF4444' },
  { id: 'agent', label: 'Agent', hex: '#D946EF' },
  { id: 'tester', label: 'Tester', hex: '#FACC15' },
  { id: 'support', label: 'Support', hex: '#06B6D4' },
  { id: 'emerald', label: 'Emerald', hex: '#10B981' },
  { id: 'chroma', label: 'Chroma', hex: 'chroma' },
  { id: 'none', label: 'None', hex: '#FFFFFF' }
]

const RAW_BADGES: { id: string; name: string; category: NametagBadgeItem['category'] }[] = [
  { id: 'sword', name: 'Spada PvP', category: 'pvp' },
  { id: 'obsidian_plus', name: 'Obsidian Plus', category: 'obsidian' },
  { id: 'crown', name: 'Corona Reale', category: 'pvp' },
  { id: 'diamond', name: 'Diamante', category: 'gem' },
  { id: 'shield', name: 'Scudo', category: 'pvp' },
  { id: 'trophy', name: 'Trofeo', category: 'pvp' },
  { id: 'flame', name: 'Fiamma', category: 'pvp' },
  { id: 'star', name: 'Stella', category: 'fun' },
  { id: 'heart', name: 'Cuore', category: 'fun' },
  { id: 'snowflake', name: 'Fiocco di Neve', category: 'fun' },
  { id: 'wrench', name: 'Builder', category: 'obsidian' },
  { id: 'bolt', name: 'Fulmine', category: 'pvp' },
  { id: 'dragon', name: 'Drago Ender', category: 'obsidian' },
  { id: 'ghost', name: 'Fantasma', category: 'fun' },
  { id: 'crystal', name: 'Cristallo', category: 'gem' },
  { id: 'potion', name: 'Pozione', category: 'pvp' },
  { id: 'gapple', name: 'Mela d Oro', category: 'pvp' },
  { id: 'emerald', name: 'Smeraldo', category: 'gem' },
  { id: 'compass', name: 'Bussola', category: 'obsidian' },
  { id: 'skull', name: 'Teschio', category: 'pvp' },
  { id: 'cat', name: 'Gatto', category: 'fun' },
  { id: 'music', name: 'Musica', category: 'fun' },
  { id: 'tux', name: 'Pinguino', category: 'fun' },
  { id: 'rocket', name: 'Razzo', category: 'obsidian' },
  { id: 'check', name: 'Verificato', category: 'obsidian' },
  { id: 'infinity', name: 'Infinito', category: 'obsidian' },
  { id: 'moon', name: 'Luna', category: 'fun' },
  { id: 'sun', name: 'Sole', category: 'fun' },
  { id: 'globe', name: 'Mondo', category: 'fun' },
  { id: 'gamepad', name: 'Controller', category: 'fun' },
  { id: 'wings', name: 'Ali 3D', category: 'obsidian' },
  { id: 'halo', name: 'Halo', category: 'obsidian' },
  { id: 'amethyst', name: 'Ametista', category: 'gem' },
  { id: 'pickaxe', name: 'Piccone', category: 'pvp' },
  { id: 'bow', name: 'Arco', category: 'pvp' },
  { id: 'ender_eye', name: 'Occhio Ender', category: 'gem' }
]

export const NAMETAG_BADGE_CATALOG: NametagBadgeItem[] = RAW_BADGES.map((b) => ({
  ...b,
  url: resolveBadgeUrl(b.id)
}))

export interface CapeCatalogItem {
  id: string
  name: string
  rarity: 'Leggendario' | 'Epico' | 'Esclusivo' | 'Classico'
  animated: boolean
  primaryColor: string
  secondaryColor: string
  accentColor: string
  pattern:
    | 'obsidian-block'
    | 'thasup-purple'
    | 'liquid-amethyst'
    | 'crying-obsidian'
    | 'royal-monarch'
    | 'aurora-village'
    | 'lunar-eclipse'
    | 'neon-cyber'
    | 'obsidian-flame'
    | 'aurora'
    | 'dragon-wings'
    | 'migrator'
    | 'optifine-pro'
    | 'void-galaxy'
}

export interface WingCatalogItem {
  id: string
  name: string
  color: string
  glowColor: string
  style: 'dragon' | 'amethyst' | 'cyber' | 'angel' | 'crystal' | 'phoenix' | 'butterfly' | 'tentacles'
}

export interface HaloCatalogItem {
  id: string
  name: string
  color: string
  style: 'ring' | 'crown' | 'orbit' | 'horns' | 'ears' | 'thasup' | 'amethyst-crown' | 'kitsune' | 'visor'
}

export interface BandanaCatalogItem {
  id: string
  name: string
  color: string
  accentColor: string
}

export interface PetCatalogItem {
  id: string
  name: string
  subtitle: string
  color: string
  accentColor: string
  style: 'obsidian-cube' | 'dragon' | 'drone' | 'ghost' | 'slime' | 'bee' | 'axolotl' | 'phoenix'
}

export interface AuraCatalogItem {
  id: string
  name: string
  subtitle: string
  color: string
  accentColor: string
  style: 'crystals' | 'flame' | 'galaxy' | 'shield' | 'arcane' | 'lightning'
}

export interface BackGearCatalogItem {
  id: string
  name: string
  subtitle: string
  color: string
  accentColor: string
  style: 'katanas' | 'scythe' | 'jetpack' | 'greatsword'
}

export const CAPE_CATALOG: CapeCatalogItem[] = [
  {
    id: 'cape-obsidian-block',
    name: 'Obsidian Block Signature',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#13091F',
    secondaryColor: '#6D28D9',
    accentColor: '#D946EF',
    pattern: 'obsidian-block'
  },
  {
    id: 'cape-thasup-purple',
    name: 'tha Supreme Purple & Gold',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#3B0764',
    secondaryColor: '#7E22CE',
    accentColor: '#FDE047',
    pattern: 'thasup-purple'
  },
  {
    id: 'cape-liquid-amethyst',
    name: 'Liquid Amethyst Glass',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#1A0B2E',
    secondaryColor: '#9333EA',
    accentColor: '#E9D5FF',
    pattern: 'liquid-amethyst'
  },
  {
    id: 'cape-crying-obsidian',
    name: 'Crying Obsidian Tears',
    rarity: 'Epico',
    animated: true,
    primaryColor: '#0D0718',
    secondaryColor: '#581C87',
    accentColor: '#C084FC',
    pattern: 'crying-obsidian'
  },
  {
    id: 'cape-royal-monarch',
    name: 'Void Monarch',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#140B29',
    secondaryColor: '#7C3AED',
    accentColor: '#DDD6FE',
    pattern: 'royal-monarch'
  },
  {
    id: 'cape-aurora-village',
    name: 'Obsidian Twilight Aurora',
    rarity: 'Esclusivo',
    animated: true,
    primaryColor: '#171036',
    secondaryColor: '#8B5CF6',
    accentColor: '#F0ABFC',
    pattern: 'aurora-village'
  },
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
  { id: 'wings-obsidian-amethyst', name: 'Ali Liquid Amethyst', color: '#9333EA', glowColor: '#E9D5FF', style: 'amethyst' },
  { id: 'wings-obsidian-dragon', name: 'Ali Drago Obsidian', color: '#7C3AED', glowColor: '#06B6D4', style: 'dragon' },
  { id: 'wings-butterfly-monarch', name: 'Ali Farfalla Neon 3D', color: '#C026D3', glowColor: '#FDE047', style: 'butterfly' },
  { id: 'wings-void-tentacles', name: 'Tentacoli Void 3D', color: '#581C87', glowColor: '#D946EF', style: 'tentacles' },
  { id: 'wings-cyber-holo', name: 'Ali Cyber Olografiche', color: '#06B6D4', glowColor: '#38BDF8', style: 'cyber' },
  { id: 'wings-seraphim', name: 'Ali Celesti Luminose', color: '#E2E8F0', glowColor: '#FDE047', style: 'angel' },
  { id: 'wings-crystal-prism', name: 'Ali Prisma Cristallo', color: '#EC4899', glowColor: '#A855F7', style: 'crystal' },
  { id: 'wings-inferno-phoenix', name: 'Ali Fenice Inferno', color: '#E11D48', glowColor: '#F59E0B', style: 'phoenix' }
]

export const HALO_CATALOG: HaloCatalogItem[] = [
  { id: 'halo-thasup', name: 'tha Supreme 3D (Corna Viola + Halo)', color: '#7E22CE', style: 'thasup' },
  { id: 'halo-kitsune-mask', name: 'Maschera Kitsune 3D', color: '#F8FAFC', style: 'kitsune' },
  { id: 'halo-cyber-visor', name: 'Visiera Cyberpunk 3D', color: '#06B6D4', style: 'visor' },
  { id: 'halo-amethyst-crown', name: 'Corona Liquid Ametista', color: '#C084FC', style: 'amethyst-crown' },
  { id: 'halo-lunar-ring', name: 'Halo Viola Neon', color: '#8B5CF6', style: 'ring' },
  { id: 'halo-solar-crown', name: 'Corona Reale 3D', color: '#F59E0B', style: 'crown' },
  { id: 'halo-cyber-orbit', name: 'Orbita Ciano Quantica', color: '#06B6D4', style: 'orbit' },
  { id: 'halo-demon-horns', name: 'Corna Demone Obsidian', color: '#F43F5E', style: 'horns' },
  { id: 'halo-cat-ears', name: 'Orecchie Cyber Neon', color: '#EC4899', style: 'ears' }
]

export const PET_CATALOG: PetCatalogItem[] = [
  { id: 'pet-obsidian-cube', name: 'Mini Blocco Obsidian 3D', subtitle: 'Cubo Crying Obsidian con cristalli viola', color: '#2E1065', accentColor: '#D946EF', style: 'obsidian-cube' },
  { id: 'pet-baby-axolotl', name: 'Axolotl Viola 3D', subtitle: 'Branchie piumate e coda fluttuante ametista', color: '#C084FC', accentColor: '#F472B6', style: 'axolotl' },
  { id: 'pet-mini-phoenix', name: 'Mini Fenice 3D', subtitle: 'Uccello di fuoco con piume dorate animate', color: '#F43F5E', accentColor: '#FACC15', style: 'phoenix' },
  { id: 'pet-obsidian-dragon', name: 'Mini Drago Obsidian', subtitle: 'Vola con ali battenti & occhi ciano', color: '#4C1D95', accentColor: '#22D3EE', style: 'dragon' },
  { id: 'pet-cyber-drone', name: 'Drone Cyber AI', subtitle: 'Scanner olografico + anello rotante', color: '#0F172A', accentColor: '#38BDF8', style: 'drone' },
  { id: 'pet-void-ghost', name: 'Fantasmino Void', subtitle: 'Spirito ametista luminescente', color: '#A855F7', accentColor: '#F0ABFC', style: 'ghost' },
  { id: 'pet-emerald-slime', name: 'Mini Slime Smeraldo', subtitle: 'Slime coronato traslucido con nucleo cristallo', color: '#10B981', accentColor: '#6EE7B7', style: 'slime' },
  { id: 'pet-golden-bee', name: 'Ape Dorata Reale', subtitle: 'Ali velocissime + strisce oro', color: '#FACC15', accentColor: '#22D3EE', style: 'bee' }
]

export const AURA_CATALOG: AuraCatalogItem[] = [
  { id: 'aura-obsidian-crystals', name: 'Cristalli Obsidian 3D', subtitle: '6 cristalli sfaccettati viola e ciano orbitanti', color: '#7C3AED', accentColor: '#22D3EE', style: 'crystals' },
  { id: 'aura-arcane-circle', name: 'Cerchio Runico 3D', subtitle: 'Doppio anello arcano rotante + pilastri di cristallo', color: '#9333EA', accentColor: '#E9D5FF', style: 'arcane' },
  { id: 'aura-lightning-storm', name: 'Tempesta Fulmini 3D', subtitle: 'Saette 3D elettriche ciano e viola orbitanti', color: '#22D3EE', accentColor: '#A855F7', style: 'lightning' },
  { id: 'aura-flame-ring', name: 'Anello Fiamma Solare', subtitle: 'Sfere di fuoco ondeggianti', color: '#F43F5E', accentColor: '#F59E0B', style: 'flame' },
  { id: 'aura-galaxy-stars', name: 'Stelle Galassia Void', subtitle: 'Anello galattico inclinato', color: '#EC4899', accentColor: '#22D3EE', style: 'galaxy' },
  { id: 'aura-emerald-shield', name: 'Scudo Runico Smeraldo', subtitle: '3 piastre runiche rotanti', color: '#10B981', accentColor: '#A7F3D0', style: 'shield' }
]

export const BACK_CATALOG: BackGearCatalogItem[] = [
  { id: 'back-dual-katanas', name: 'Doppie Katane Obsidian 3D', subtitle: 'Lame curve incrociate con guardia oro & nappe viola', color: '#581C87', accentColor: '#FACC15', style: 'katanas' },
  { id: 'back-void-scythe', name: 'Falce del Vuoto 3D', subtitle: 'Falce energetica viola/magenta con anello runico rotante', color: '#9333EA', accentColor: '#F472B6', style: 'scythe' },
  { id: 'back-obsidian-jetpack', name: 'Jetpack Plasma 3D', subtitle: 'Doppio propulsore al plasma con scarico reattivo', color: '#334155', accentColor: '#22D3EE', style: 'jetpack' },
  { id: 'back-amethyst-greatsword', name: 'Spadone Amethyst 3D', subtitle: 'Spadone sfaccettato ametista con guardia alata dorata', color: '#7C3AED', accentColor: '#E9D5FF', style: 'greatsword' }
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
    haloId: 'halo-lunar-ring',
    bandanaId: null,
    petId: 'pet-obsidian-dragon',
    auraId: 'aura-obsidian-crystals',
    backId: null,
    auraColor: '#7C3AED',
    logoColor: 'purple',
    badgeId: 'obsidian_plus',
    nametagStyle: 'minimal'
  },
  createdAt: Date.now(),
  lastUsedAt: Date.now()
}

interface AuthStoreState {
  accounts: Account[]
  activeAccountId: string
  savedOutfits: SavedOutfit[]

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
  saveCurrentOutfit: (name: string) => void
  applySavedOutfit: (id: string) => void
  deleteSavedOutfit: (id: string) => void
}

function readStoredLaunchMeta(): { version: string; gameDirectory: string } {
  try {
    const raw = localStorage.getItem('obsidian-client-store-v2')
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: { profile?: { version?: string; gameDirectory?: string } } }
      return {
        version: parsed?.state?.profile?.version || '26.4',
        gameDirectory: parsed?.state?.profile?.gameDirectory || ''
      }
    }
  } catch {
    // ignore
  }
  return { version: '26.4', gameDirectory: '' }
}

function syncActiveAccountEverywhere(active: Account | undefined, nextAccounts: Account[]): void {
  if (!window.clientAPI) return
  window.clientAPI.configSet('accounts', nextAccounts).catch(() => {})
  if (!active) return
  const meta = readStoredLaunchMeta()
  window.clientAPI.syncSkinAndCosmetics(active, meta.version, meta.gameDirectory).catch(() => {})
}

export const useAuthStore = create<AuthStoreState>()(
  persist(
    (set, get) => ({
      accounts: [DEFAULT_ACCOUNT],
      activeAccountId: DEFAULT_ACCOUNT.id,
      savedOutfits: [],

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
            const active = nextAccounts.find((a) => a.id === activeId)
            syncActiveAccountEverywhere(active, nextAccounts)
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
            const active = nextAccounts.find((a) => a.id === id)
            syncActiveAccountEverywhere(active, nextAccounts)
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
          const active = nextAccounts.find((a) => a.id === state.activeAccountId)
          syncActiveAccountEverywhere(active, nextAccounts)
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
          syncActiveAccountEverywhere(active, nextAccounts)
          return { accounts: nextAccounts }
        }),

      setSkinModel: (model) =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) =>
            a.id === state.activeAccountId ? { ...a, skinModel: model } : a
          )
          const active = nextAccounts.find((a) => a.id === state.activeAccountId)
          syncActiveAccountEverywhere(active, nextAccounts)
          return { accounts: nextAccounts }
        }),

      saveCurrentOutfit: (name) =>
        set((state) => {
          const active = state.accounts.find((a) => a.id === state.activeAccountId) ?? state.accounts[0]
          if (!active) return state
          const cleanName = name.trim() || `Outfit ${state.savedOutfits.length + 1}`
          const outfit: SavedOutfit = {
            id: `outfit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: cleanName,
            createdAt: Date.now(),
            skinDataUrl: active.skinDataUrl,
            skinModel: active.skinModel,
            skinSourceName: active.skinSourceName,
            cosmetics: { ...active.cosmetics }
          }
          return { savedOutfits: [outfit, ...state.savedOutfits].slice(0, 24) }
        }),

      applySavedOutfit: (id) =>
        set((state) => {
          const outfit = state.savedOutfits.find((o) => o.id === id)
          if (!outfit) return state
          const nextAccounts = state.accounts.map((a) =>
            a.id === state.activeAccountId
              ? {
                  ...a,
                  skinDataUrl: outfit.skinDataUrl,
                  skinModel: outfit.skinModel,
                  skinSourceName: outfit.skinSourceName,
                  cosmetics: { ...a.cosmetics, ...outfit.cosmetics }
                }
              : a
          )
          const active = nextAccounts.find((a) => a.id === state.activeAccountId)
          syncActiveAccountEverywhere(active, nextAccounts)
          return { accounts: nextAccounts }
        }),

      deleteSavedOutfit: (id) =>
        set((state) => ({
          savedOutfits: state.savedOutfits.filter((o) => o.id !== id)
        }))
    }),
    {
      name: 'obsidian-auth-store-v2',
      storage: createJSONStorage(() => localStorage)
    }
  )
)
