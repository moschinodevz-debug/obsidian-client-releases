import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { app, BrowserWindow } from 'electron'
import type {
  CcgMinecraftItemDrop,
  CcgMissionState,
  CcgNpcDeal,
  CcgOpenPackResult,
  CcgPendingItemReward,
  CcgProfileSnapshot,
  CcgRarity,
  CcgSetId,
  CcgSetProgress,
  CcgSpotPlayer,
  CcgTradeInvite,
  CcgTradeSession,
  CcgTradingSpot,
  CcgWheelHistoryEntry,
  CcgWheelPrizePreview,
  CcgWheelSpinResult
} from '../../../src/types/client'
import { obsidianPresenceService } from './obsidianPresenceService'
import { worldHostService } from './worldHostService'

const CCG_SPOT_TOPIC_PREFIX = 'obsidian-mc-net/v1/ccg-spot/'
const CCG_TRADE_TOPIC_PREFIX = 'obsidian-mc-net/v1/ccg-trade/'
const CCG_SPOT_PRESENCE_PREFIX = 'obsidian-mc-net/v1/ccg-presence/'
const CCG_HOST_GRANT_PREFIX = 'obsidian-mc-net/v1/ccg-host-grant/'
const CCG_HOST_ACK_PREFIX = 'obsidian-mc-net/v1/ccg-host-ack/'

interface CardMeta {
  id: string
  rarity: CcgRarity
  salvageCoins: number
}

const CARD_META_LIST: CardMeta[] = [
  // 12 common
  { id: 'creeper', rarity: 'common', salvageCoins: 15 },
  { id: 'zombie_knight', rarity: 'common', salvageCoins: 15 },
  { id: 'skeleton_archer', rarity: 'common', salvageCoins: 15 },
  { id: 'spider_cave', rarity: 'common', salvageCoins: 15 },
  { id: 'villager_emerald', rarity: 'common', salvageCoins: 15 },
  { id: 'slime_king', rarity: 'common', salvageCoins: 15 },
  { id: 'sheep_rainbow', rarity: 'common', salvageCoins: 15 },
  { id: 'fox_berry', rarity: 'common', salvageCoins: 15 },
  { id: 'bee_honey', rarity: 'common', salvageCoins: 15 },
  { id: 'wolf_armored', rarity: 'common', salvageCoins: 15 },
  { id: 'chicken_jockey', rarity: 'common', salvageCoins: 15 },
  { id: 'iron_pickaxe', rarity: 'common', salvageCoins: 15 },
  // 10 rare
  { id: 'enderman_grass', rarity: 'rare', salvageCoins: 40 },
  { id: 'blaze_inferno', rarity: 'rare', salvageCoins: 40 },
  { id: 'iron_golem', rarity: 'rare', salvageCoins: 40 },
  { id: 'axolotl_lush', rarity: 'rare', salvageCoins: 40 },
  { id: 'witch_alchemist', rarity: 'rare', salvageCoins: 40 },
  { id: 'ghast_tear', rarity: 'rare', salvageCoins: 40 },
  { id: 'guardian_laser', rarity: 'rare', salvageCoins: 40 },
  { id: 'phantom_moon', rarity: 'rare', salvageCoins: 40 },
  { id: 'diamond_sword', rarity: 'rare', salvageCoins: 40 },
  { id: 'allay_melody', rarity: 'rare', salvageCoins: 40 },
  // 7 epic
  { id: 'piglin_brute', rarity: 'epic', salvageCoins: 100 },
  { id: 'shulker_violet', rarity: 'epic', salvageCoins: 100 },
  { id: 'breeze_wind', rarity: 'epic', salvageCoins: 100 },
  { id: 'sniffer_ancient', rarity: 'epic', salvageCoins: 100 },
  { id: 'totem_undying', rarity: 'epic', salvageCoins: 100 },
  { id: 'mace_heavy', rarity: 'epic', salvageCoins: 100 },
  { id: 'enchanted_gapple', rarity: 'epic', salvageCoins: 100 },
  // 5 legendary
  { id: 'wither_boss', rarity: 'legendary', salvageCoins: 250 },
  { id: 'ender_dragon', rarity: 'legendary', salvageCoins: 250 },
  { id: 'netherite_forge', rarity: 'legendary', salvageCoins: 250 },
  { id: 'beacon_pyramid', rarity: 'legendary', salvageCoins: 250 },
  { id: 'dragon_egg', rarity: 'legendary', salvageCoins: 250 },
  // 2 mythic
  { id: 'warden_sonic_lord', rarity: 'mythic', salvageCoins: 600 },
  { id: 'obsidian_void_dragon', rarity: 'mythic', salvageCoins: 600 }
]

const CARD_META_BY_ID: Record<string, CardMeta> = Object.fromEntries(
  CARD_META_LIST.map((c) => [c.id, c])
)

const CARDS_BY_RARITY: Record<CcgRarity, string[]> = {
  common: CARD_META_LIST.filter((c) => c.rarity === 'common').map((c) => c.id),
  rare: CARD_META_LIST.filter((c) => c.rarity === 'rare').map((c) => c.id),
  epic: CARD_META_LIST.filter((c) => c.rarity === 'epic').map((c) => c.id),
  legendary: CARD_META_LIST.filter((c) => c.rarity === 'legendary').map((c) => c.id),
  mythic: CARD_META_LIST.filter((c) => c.rarity === 'mythic').map((c) => c.id)
}

interface PackSpec {
  id: string
  cost: number
  count: number
  weights: Record<CcgRarity, number>
  guaranteedMinRarity?: CcgRarity
}

const PACK_SPECS: Record<string, PackSpec> = {
  starter: {
    id: 'starter',
    cost: 100,
    count: 3,
    weights: { common: 65, rare: 26, epic: 7, legendary: 1.8, mythic: 0.2 }
  },
  overworld: {
    id: 'overworld',
    cost: 250,
    count: 4,
    weights: { common: 45, rare: 38, epic: 13, legendary: 3.5, mythic: 0.5 }
  },
  nether_end: {
    id: 'nether_end',
    cost: 500,
    count: 5,
    weights: { common: 30, rare: 37.5, epic: 24, legendary: 7, mythic: 1.5 },
    guaranteedMinRarity: 'rare'
  },
  mythic_obsidian: {
    id: 'mythic_obsidian',
    cost: 1000,
    count: 5,
    weights: { common: 12, rare: 28, epic: 37, legendary: 18, mythic: 5 },
    guaranteedMinRarity: 'epic'
  }
}

interface MissionDef {
  id: string
  title: string
  description: string
  metric: string
  target: number
  rewardCoins: number
  daily: boolean
}

const MISSION_DEFS: MissionDef[] = [
  { id: 'd_mine_60', title: 'Minatore Quotidiano', description: 'Scava 60 blocchi in Survival', metric: 'mine', target: 60, rewardCoins: 150, daily: true },
  { id: 'd_place_40', title: 'Architetto del Giorno', description: 'Piazza 40 blocchi nel mondo', metric: 'place', target: 40, rewardCoins: 130, daily: true },
  { id: 'd_walk_600', title: 'Esploratore Attivo', description: 'Percorri 600 blocchi a piedi', metric: 'walk', target: 600, rewardCoins: 140, daily: true },
  { id: 'd_combat_12', title: 'Difensore del Mondo', description: 'Colpisci mob o nemici 12 volte', metric: 'combat', target: 12, rewardCoins: 160, daily: true },
  { id: 'd_open_2', title: 'Collezionista Fresco', description: 'Apri 2 pacchetti Figurine', metric: 'open_pack', target: 2, rewardCoins: 120, daily: true },
  { id: 'm_build_spot', title: 'Fondatore di Scambi', description: 'Costruisci e seleziona 1 Posto Scambi', metric: 'build_spot', target: 1, rewardCoins: 300, daily: false },
  { id: 'm_trade_3', title: 'Mercante Obsidian', description: 'Completa 3 scambi al Posto Scambi', metric: 'complete_trade', target: 3, rewardCoins: 450, daily: false },
  { id: 'm_survive_10m', title: 'Veterano Survival', description: 'Gioca 10 minuti attivi in Survival', metric: 'play_seconds', target: 600, rewardCoins: 350, daily: false }
]

interface WheelPrizeDef extends CcgWheelPrizePreview {
  weight: number
}

interface WheelSetDef {
  id: CcgSetId
  name: string
  subtitle: string
  rarity: CcgRarity
  accentHex: string
  accentInt: number
  reSpinCost: number
  cardIds: string[]
  prizes: WheelPrizeDef[]
}

const WHEEL_SETS: WheelSetDef[] = [
  {
    id: 'common',
    name: 'Set Comune',
    subtitle: 'Completa tutte le 12 figurine Comuni',
    rarity: 'common',
    accentHex: '#94A3B8',
    accentInt: 0x94a3b8,
    reSpinCost: 350,
    cardIds: CARDS_BY_RARITY.common,
    prizes: [
      {
        id: 'w_com_rations',
        title: 'Razione da Campo Survival',
        subtitle: '8x Pane, 8x Bistecche cotte, 16x Torce',
        category: 'CIBO & LUCE',
        rarity: 'common',
        accentHex: '#94A3B8',
        kind: 'kit',
        displayItemId: 'cooked_beef',
        displayCount: 8,
        items: [
          { itemId: 'cooked_beef', count: 8, label: 'Bistecca Cotta' },
          { itemId: 'bread', count: 8, label: 'Pane' },
          { itemId: 'torch', count: 16, label: 'Torce' }
        ],
        weight: 26
      },
      {
        id: 'w_com_iron_kit',
        title: 'Kit Difesa in Ferro',
        subtitle: '24x Lingotti di Ferro + 1x Scudo',
        category: 'RISORSE',
        rarity: 'common',
        accentHex: '#CBD5E1',
        kind: 'kit',
        displayItemId: 'iron_ingot',
        displayCount: 24,
        items: [
          { itemId: 'iron_ingot', count: 24, label: 'Lingotto di Ferro' },
          { itemId: 'shield', count: 1, label: 'Scudo' }
        ],
        weight: 24
      },
      {
        id: 'w_com_xp_pack',
        title: 'Scorta Esperienza & Lapislazzuli',
        subtitle: '16x Bottiglie XP + 16x Lapislazzuli',
        category: 'INCANTESIMI',
        rarity: 'rare',
        accentHex: '#38BDF8',
        kind: 'kit',
        displayItemId: 'experience_bottle',
        displayCount: 16,
        items: [
          { itemId: 'experience_bottle', count: 16, label: 'Ampolla Esperienza' },
          { itemId: 'lapis_lazuli', count: 16, label: 'Lapislazzuli' }
        ],
        weight: 18
      },
      {
        id: 'w_com_diamond_stash',
        title: '8x Diamanti Puri',
        subtitle: '8 Diamanti pronti per crafting e armature',
        category: 'DIAMANTI',
        rarity: 'rare',
        accentHex: '#22D3EE',
        kind: 'item',
        displayItemId: 'diamond',
        displayCount: 8,
        items: [{ itemId: 'diamond', count: 8, label: 'Diamante' }],
        weight: 14
      },
      {
        id: 'w_com_miner_pick',
        title: 'Piccone Diamante (Eff. III)',
        subtitle: 'Efficienza III + Indistruttibilita II',
        category: 'ATTREZZO',
        rarity: 'epic',
        accentHex: '#C084FC',
        kind: 'item',
        displayItemId: 'diamond_pickaxe',
        displayCount: 1,
        items: [
          {
            itemId: 'diamond_pickaxe',
            count: 1,
            label: 'Piccone di Diamante',
            enchantments: { efficiency: 3, unbreaking: 2 }
          }
        ],
        weight: 10
      },
      {
        id: 'w_com_emergency',
        title: 'Kit Emergenza (Gapples & Pearls)',
        subtitle: '4x Mele d Oro + 8x Perle dell End',
        category: 'SURVIVAL',
        rarity: 'epic',
        accentHex: '#FBBF24',
        kind: 'kit',
        displayItemId: 'golden_apple',
        displayCount: 4,
        items: [
          { itemId: 'golden_apple', count: 4, label: 'Mela d Oro' },
          { itemId: 'ender_pearl', count: 8, label: 'Perla dell End' }
        ],
        weight: 8
      }
    ]
  },
  {
    id: 'rare',
    name: 'Set Raro',
    subtitle: 'Completa tutte le 10 figurine Rare',
    rarity: 'rare',
    accentHex: '#38BDF8',
    accentInt: 0x38bdf8,
    reSpinCost: 650,
    cardIds: CARDS_BY_RARITY.rare,
    prizes: [
      {
        id: 'w_rar_diamond_carrot',
        title: '16x Diamanti + 16x Carote d Oro',
        subtitle: 'Risorse preziose e cibo ad alta saturazione',
        category: 'RISORSE',
        rarity: 'rare',
        accentHex: '#38BDF8',
        kind: 'kit',
        displayItemId: 'diamond',
        displayCount: 16,
        items: [
          { itemId: 'diamond', count: 16, label: 'Diamante' },
          { itemId: 'golden_carrot', count: 16, label: 'Carota d Oro' }
        ],
        weight: 24
      },
      {
        id: 'w_rar_duelist_sword',
        title: 'Spada Diamante (Affil. IV, Saccheggio II)',
        subtitle: 'Affilatezza IV, Saccheggio II, Indistruttibilita III',
        category: 'ARMA',
        rarity: 'epic',
        accentHex: '#22D3EE',
        kind: 'item',
        displayItemId: 'diamond_sword',
        displayCount: 1,
        items: [
          {
            itemId: 'diamond_sword',
            count: 1,
            label: 'Spada di Diamante',
            enchantments: { sharpness: 4, looting: 2, unbreaking: 3 }
          }
        ],
        weight: 20
      },
      {
        id: 'w_rar_sniper_bow',
        title: 'Arco Infinito + Frecce Spettrali',
        subtitle: 'Potenza IV, Fiamma, Infinita + 16x Frecce Spettrali',
        category: 'ARMA',
        rarity: 'epic',
        accentHex: '#F97316',
        kind: 'kit',
        displayItemId: 'bow',
        displayCount: 1,
        items: [
          {
            itemId: 'bow',
            count: 1,
            label: 'Arco',
            enchantments: { power: 4, flame: 1, infinity: 1, unbreaking: 3 }
          },
          { itemId: 'spectral_arrow', count: 16, label: 'Freccia Spettrale' }
        ],
        weight: 18
      },
      {
        id: 'w_rar_pvp_potions',
        title: 'Set Pozioni PvP (Forza II / Vel. II)',
        subtitle: 'Forza II, Velocita II, Res. Fuoco 8m, 2x Cura II',
        category: 'POZIONI',
        rarity: 'rare',
        accentHex: '#A855F7',
        kind: 'kit',
        displayItemId: 'potion',
        displayCount: 5,
        items: [
          { itemId: 'potion', count: 1, label: 'Pozione Forza II', potionId: 'strong_strength' },
          { itemId: 'potion', count: 1, label: 'Pozione Velocita II', potionId: 'strong_swiftness' },
          { itemId: 'potion', count: 1, label: 'Resistenza Fuoco', potionId: 'long_fire_resistance' },
          { itemId: 'splash_potion', count: 2, label: 'Splash Cura II', potionId: 'strong_healing' }
        ],
        weight: 16
      },
      {
        id: 'w_rar_pvp_kit',
        title: 'Kit Sopravvivenza PvP',
        subtitle: '6x Mele d Oro, 16x Perle dell End, 3x Splash Cura II',
        category: 'KIT PVP',
        rarity: 'epic',
        accentHex: '#C084FC',
        kind: 'kit',
        displayItemId: 'ender_pearl',
        displayCount: 16,
        items: [
          { itemId: 'golden_apple', count: 6, label: 'Mela d Oro' },
          { itemId: 'ender_pearl', count: 16, label: 'Perla dell End' },
          { itemId: 'splash_potion', count: 3, label: 'Splash Cura II', potionId: 'strong_healing' }
        ],
        weight: 12
      },
      {
        id: 'w_rar_totem_obs',
        title: 'Totem Immortalita + 32x Ossidiana',
        subtitle: '1x Totem dell Immortalita + 32x Ossidiana',
        category: 'RELIQUIA',
        rarity: 'legendary',
        accentHex: '#FBBF24',
        kind: 'kit',
        displayItemId: 'totem_of_undying',
        displayCount: 1,
        items: [
          { itemId: 'totem_of_undying', count: 1, label: 'Totem Immortalita' },
          { itemId: 'obsidian', count: 32, label: 'Ossidiana' }
        ],
        weight: 10
      }
    ]
  },
  {
    id: 'epic',
    name: 'Set Epico',
    subtitle: 'Completa tutte le 7 figurine Epiche',
    rarity: 'epic',
    accentHex: '#C084FC',
    accentInt: 0xc084fc,
    reSpinCost: 1100,
    cardIds: CARDS_BY_RARITY.epic,
    prizes: [
      {
        id: 'w_epi_diamond_armor',
        title: 'Armatura Diamante Prot. III Completa',
        subtitle: 'Set completo 4 pezzi Protezione III + Indistruttibilita III',
        category: 'ARMATURA',
        rarity: 'epic',
        accentHex: '#38BDF8',
        kind: 'kit',
        displayItemId: 'diamond_chestplate',
        displayCount: 1,
        items: [
          { itemId: 'diamond_helmet', count: 1, label: 'Elmo Diamante', enchantments: { protection: 3, unbreaking: 3 } },
          { itemId: 'diamond_chestplate', count: 1, label: 'Corazza Diamante', enchantments: { protection: 3, unbreaking: 3 } },
          { itemId: 'diamond_leggings', count: 1, label: 'Gambali Diamante', enchantments: { protection: 3, unbreaking: 3 } },
          { itemId: 'diamond_boots', count: 1, label: 'Stivali Diamante', enchantments: { protection: 3, feather_falling: 4, unbreaking: 3 } }
        ],
        weight: 22
      },
      {
        id: 'w_epi_trident',
        title: 'Tridente degli Abissi (Lealta III)',
        subtitle: 'Lealta III, Impalamento IV, Indistruttibilita III',
        category: 'ARMA',
        rarity: 'epic',
        accentHex: '#22D3EE',
        kind: 'item',
        displayItemId: 'trident',
        displayCount: 1,
        items: [
          {
            itemId: 'trident',
            count: 1,
            label: 'Tridente',
            enchantments: { loyalty: 3, impaling: 4, unbreaking: 3 }
          }
        ],
        weight: 20
      },
      {
        id: 'w_epi_end_logistics',
        title: '2x Shulker Box + 64x Razzi',
        subtitle: '2 Shulker Box pronte + 64 Razzi Pirotecnici',
        category: 'END & VOLO',
        rarity: 'epic',
        accentHex: '#C084FC',
        kind: 'kit',
        displayItemId: 'shulker_box',
        displayCount: 2,
        items: [
          { itemId: 'shulker_box', count: 2, label: 'Shulker Box' },
          { itemId: 'firework_rocket', count: 64, label: 'Razzi Pirotecnici' }
        ],
        weight: 18
      },
      {
        id: 'w_epi_netherite_forge',
        title: 'Forgia Netherite (2x Template + 4x Lingotti)',
        subtitle: '2 Modelli Forgiatura Netherite + 4 Lingotti Netherite',
        category: 'NETHERITE',
        rarity: 'legendary',
        accentHex: '#F97316',
        kind: 'kit',
        displayItemId: 'netherite_ingot',
        displayCount: 4,
        items: [
          { itemId: 'netherite_upgrade_smithing_template', count: 2, label: 'Modello Netherite' },
          { itemId: 'netherite_ingot', count: 4, label: 'Lingotto Netherite' }
        ],
        weight: 16
      },
      {
        id: 'w_epi_arcane_lib',
        title: 'Ripristino + Fortuna III + Incudine',
        subtitle: '2 Libri Incantati top + 1 Incudine pronta',
        category: 'INCANTESIMI',
        rarity: 'legendary',
        accentHex: '#A855F7',
        kind: 'kit',
        displayItemId: 'enchanted_book',
        displayCount: 2,
        items: [
          { itemId: 'enchanted_book', count: 1, label: 'Libro Ripristino', enchantments: { mending: 1 } },
          { itemId: 'enchanted_book', count: 1, label: 'Libro Fortuna III', enchantments: { fortune: 3 } },
          { itemId: 'anvil', count: 1, label: 'Incudine' }
        ],
        weight: 13
      },
      {
        id: 'w_epi_elytra',
        title: 'Elytra (Indistruttibilita III + Ripristino)',
        subtitle: 'Ali Elytra subito pronte per volare',
        category: 'RELIQUIA',
        rarity: 'legendary',
        accentHex: '#FBBF24',
        kind: 'item',
        displayItemId: 'elytra',
        displayCount: 1,
        items: [
          {
            itemId: 'elytra',
            count: 1,
            label: 'Elytra',
            enchantments: { unbreaking: 3, mending: 1 }
          }
        ],
        weight: 11
      }
    ]
  },
  {
    id: 'legendary',
    name: 'Set Leggendario',
    subtitle: 'Completa tutte le 5 figurine Leggendarie',
    rarity: 'legendary',
    accentHex: '#FBBF24',
    accentInt: 0xfbbf24,
    reSpinCost: 1800,
    cardIds: CARDS_BY_RARITY.legendary,
    prizes: [
      {
        id: 'w_leg_netherite_sword',
        title: 'Spada Netherite God (Affil. V)',
        subtitle: 'Affilatezza V, Aspetto Fuoco II, Saccheggio III, Ripristino',
        category: 'ARMA GOD',
        rarity: 'legendary',
        accentHex: '#FBBF24',
        kind: 'item',
        displayItemId: 'netherite_sword',
        displayCount: 1,
        items: [
          {
            itemId: 'netherite_sword',
            count: 1,
            label: 'Spada di Netherite',
            enchantments: { sharpness: 5, fire_aspect: 2, looting: 3, unbreaking: 3, mending: 1 }
          }
        ],
        weight: 22
      },
      {
        id: 'w_leg_netherite_pick',
        title: 'Piccone Netherite Maxed (Eff. V)',
        subtitle: 'Efficienza V, Fortuna III, Indistruttibilita III, Ripristino',
        category: 'ATTREZZO GOD',
        rarity: 'legendary',
        accentHex: '#F59E0B',
        kind: 'item',
        displayItemId: 'netherite_pickaxe',
        displayCount: 1,
        items: [
          {
            itemId: 'netherite_pickaxe',
            count: 1,
            label: 'Piccone di Netherite',
            enchantments: { efficiency: 5, fortune: 3, unbreaking: 3, mending: 1 }
          }
        ],
        weight: 20
      },
      {
        id: 'w_leg_netherite_stash',
        title: '8x Lingotti Netherite + 32x Ampolle XP',
        subtitle: 'Potenzia un intero set in Netherite',
        category: 'NETHERITE',
        rarity: 'legendary',
        accentHex: '#FB923C',
        kind: 'kit',
        displayItemId: 'netherite_ingot',
        displayCount: 8,
        items: [
          { itemId: 'netherite_ingot', count: 8, label: 'Lingotto Netherite' },
          { itemId: 'experience_bottle', count: 32, label: 'Ampolla Esperienza' }
        ],
        weight: 18
      },
      {
        id: 'w_leg_beacon_pyramid',
        title: 'Faro (Beacon) + 18x Blocchi Diamante',
        subtitle: 'Faro attivo con base di diamanti pronta',
        category: 'BASE',
        rarity: 'legendary',
        accentHex: '#22D3EE',
        kind: 'kit',
        displayItemId: 'beacon',
        displayCount: 1,
        items: [
          { itemId: 'beacon', count: 1, label: 'Faro' },
          { itemId: 'diamond_block', count: 18, label: 'Blocco di Diamante' }
        ],
        weight: 16
      },
      {
        id: 'w_leg_immortal',
        title: '3x Totem + 1x Mela d Oro Incantata',
        subtitle: 'Sopravvivenza estrema PvP & Boss',
        category: 'JACKPOT',
        rarity: 'mythic',
        accentHex: '#FACC15',
        kind: 'kit',
        displayItemId: 'enchanted_golden_apple',
        displayCount: 1,
        items: [
          { itemId: 'totem_of_undying', count: 3, label: 'Totem Immortalita' },
          { itemId: 'enchanted_golden_apple', count: 1, label: 'Mela d Oro Incantata' }
        ],
        weight: 13
      },
      {
        id: 'w_leg_trial_mace',
        title: 'Mazza Pesante + 32x Cariche Vento',
        subtitle: 'Densita IV, Breccia II, Indistruttibilita III + 32 Cariche',
        category: 'ARMA RARA',
        rarity: 'mythic',
        accentHex: '#67E8F9',
        kind: 'kit',
        displayItemId: 'mace',
        displayCount: 1,
        items: [
          {
            itemId: 'mace',
            count: 1,
            label: 'Mazza',
            enchantments: { density: 4, breach: 2, unbreaking: 3 }
          },
          { itemId: 'wind_charge', count: 32, label: 'Carica di Vento' }
        ],
        weight: 11
      }
    ]
  },
  {
    id: 'mythic',
    name: 'Set Mitico',
    subtitle: 'Completa entrambe le 2 figurine Mitiche',
    rarity: 'mythic',
    accentHex: '#F472B6',
    accentInt: 0xf472b6,
    reSpinCost: 2600,
    cardIds: CARDS_BY_RARITY.mythic,
    prizes: [
      {
        id: 'w_myt_netherite_armor',
        title: 'Armatura Netherite Prot. IV Completa',
        subtitle: '4 pezzi Protezione IV, Indistruttibilita III, Ripristino, Spine II',
        category: 'ARMATURA GOD',
        rarity: 'mythic',
        accentHex: '#F472B6',
        kind: 'kit',
        displayItemId: 'netherite_chestplate',
        displayCount: 1,
        items: [
          { itemId: 'netherite_helmet', count: 1, label: 'Elmo Netherite', enchantments: { protection: 4, unbreaking: 3, mending: 1 } },
          { itemId: 'netherite_chestplate', count: 1, label: 'Corazza Netherite', enchantments: { protection: 4, thorns: 2, unbreaking: 3, mending: 1 } },
          { itemId: 'netherite_leggings', count: 1, label: 'Gambali Netherite', enchantments: { protection: 4, unbreaking: 3, mending: 1 } },
          { itemId: 'netherite_boots', count: 1, label: 'Stivali Netherite', enchantments: { protection: 4, feather_falling: 4, depth_strider: 3, unbreaking: 3, mending: 1 } }
        ],
        weight: 22
      },
      {
        id: 'w_myt_cataclysm_mace',
        title: 'Mazza God (Densita V, Wind Burst II)',
        subtitle: 'Densita V, Breccia IV, Raffica Vento II, Ripristino',
        category: 'ARMA MITICA',
        rarity: 'mythic',
        accentHex: '#38BDF8',
        kind: 'item',
        displayItemId: 'mace',
        displayCount: 1,
        items: [
          {
            itemId: 'mace',
            count: 1,
            label: 'Mazza God',
            enchantments: { density: 5, breach: 4, wind_burst: 2, unbreaking: 3, mending: 1 }
          }
        ],
        weight: 20
      },
      {
        id: 'w_myt_notch_arsenal',
        title: '4x Mele Incantate + 4x Totem',
        subtitle: 'Scorta immortale per raid e combattimenti',
        category: 'JACKPOT',
        rarity: 'mythic',
        accentHex: '#FACC15',
        kind: 'kit',
        displayItemId: 'enchanted_golden_apple',
        displayCount: 4,
        items: [
          { itemId: 'enchanted_golden_apple', count: 4, label: 'Mela d Oro Incantata' },
          { itemId: 'totem_of_undying', count: 4, label: 'Totem Immortalita' }
        ],
        weight: 18
      },
      {
        id: 'w_myt_boss_relics',
        title: 'Heavy Core + Stella Nether + 2x Blocchi Netherite',
        subtitle: 'I drop piu rari di tutto Minecraft insieme',
        category: 'RELIQUIE BOSS',
        rarity: 'mythic',
        accentHex: '#E879F9',
        kind: 'kit',
        displayItemId: 'nether_star',
        displayCount: 1,
        items: [
          { itemId: 'heavy_core', count: 1, label: 'Nucleo Pesante' },
          { itemId: 'nether_star', count: 1, label: 'Stella del Nether' },
          { itemId: 'netherite_block', count: 2, label: 'Blocco Netherite' }
        ],
        weight: 15
      },
      {
        id: 'w_myt_sky_crystal',
        title: 'Elytra Ripristino + 64x Razzi + 16x Cristalli',
        subtitle: 'Elytra Mending + 64 Razzi + 16 Cristalli End + 16 Ossidiana',
        category: 'SKY & PVP',
        rarity: 'mythic',
        accentHex: '#22D3EE',
        kind: 'kit',
        displayItemId: 'end_crystal',
        displayCount: 16,
        items: [
          { itemId: 'elytra', count: 1, label: 'Elytra', enchantments: { unbreaking: 3, mending: 1 } },
          { itemId: 'firework_rocket', count: 64, label: 'Razzi Pirotecnici' },
          { itemId: 'end_crystal', count: 16, label: 'Cristallo dell End' },
          { itemId: 'obsidian', count: 16, label: 'Ossidiana' }
        ],
        weight: 14
      },
      {
        id: 'w_myt_anchor_pvp',
        title: 'Arsenal Crystal & Anchor PvP',
        subtitle: '16x Cristalli End, 16x Ancore Rinascita, 32x Pietraluce',
        category: 'CRYSTAL PVP',
        rarity: 'legendary',
        accentHex: '#FB7185',
        kind: 'kit',
        displayItemId: 'respawn_anchor',
        displayCount: 16,
        items: [
          { itemId: 'end_crystal', count: 16, label: 'Cristallo dell End' },
          { itemId: 'respawn_anchor', count: 16, label: 'Ancora della Rinascita' },
          { itemId: 'glowstone', count: 32, label: 'Pietraluce' }
        ],
        weight: 11
      }
    ]
  },
  {
    id: 'complete',
    name: 'Album Completo',
    subtitle: 'Completa tutte le 36 figurine Obsidian',
    rarity: 'mythic',
    accentHex: '#38BDF8',
    accentInt: 0x38bdf8,
    reSpinCost: 3500,
    cardIds: CARD_META_LIST.map((c) => c.id),
    prizes: [
      {
        id: 'w_all_divine_kit',
        title: 'Kit Divino Netherite + Elytra Maxed',
        subtitle: 'Spada & Armatura Netherite Maxed + Elytra Ripristino',
        category: 'SUPREMO',
        rarity: 'mythic',
        accentHex: '#F472B6',
        kind: 'kit',
        displayItemId: 'netherite_sword',
        displayCount: 1,
        items: [
          { itemId: 'netherite_sword', count: 1, label: 'Spada Netherite', enchantments: { sharpness: 5, fire_aspect: 2, looting: 3, unbreaking: 3, mending: 1 } },
          { itemId: 'netherite_helmet', count: 1, label: 'Elmo Netherite', enchantments: { protection: 4, unbreaking: 3, mending: 1 } },
          { itemId: 'netherite_chestplate', count: 1, label: 'Corazza Netherite', enchantments: { protection: 4, thorns: 2, unbreaking: 3, mending: 1 } },
          { itemId: 'netherite_leggings', count: 1, label: 'Gambali Netherite', enchantments: { protection: 4, unbreaking: 3, mending: 1 } },
          { itemId: 'netherite_boots', count: 1, label: 'Stivali Netherite', enchantments: { protection: 4, feather_falling: 4, depth_strider: 3, unbreaking: 3, mending: 1 } },
          { itemId: 'elytra', count: 1, label: 'Elytra', enchantments: { unbreaking: 3, mending: 1 } }
        ],
        weight: 24
      },
      {
        id: 'w_all_immortal_vault',
        title: '8x Mele Incantate + 6x Totem + 32x Carote',
        subtitle: 'Scorta eterna per il giocatore invincibile',
        category: 'SUPREMO',
        rarity: 'mythic',
        accentHex: '#FACC15',
        kind: 'kit',
        displayItemId: 'enchanted_golden_apple',
        displayCount: 8,
        items: [
          { itemId: 'enchanted_golden_apple', count: 8, label: 'Mela d Oro Incantata' },
          { itemId: 'totem_of_undying', count: 6, label: 'Totem Immortalita' },
          { itemId: 'golden_carrot', count: 32, label: 'Carota d Oro' }
        ],
        weight: 22
      },
      {
        id: 'w_all_netherite_empire',
        title: '4x Blocchi Netherite + 2x Stelle + 2x Beacon',
        subtitle: 'Risorse imperiali per la base definitiva',
        category: 'IMPERO',
        rarity: 'mythic',
        accentHex: '#F97316',
        kind: 'kit',
        displayItemId: 'netherite_block',
        displayCount: 4,
        items: [
          { itemId: 'netherite_block', count: 4, label: 'Blocco Netherite' },
          { itemId: 'nether_star', count: 2, label: 'Stella del Nether' },
          { itemId: 'beacon', count: 2, label: 'Faro' }
        ],
        weight: 20
      },
      {
        id: 'w_all_triple_arsenal',
        title: 'Mazza + Tridente + Arco Maxed',
        subtitle: 'Tutte le armi leggendarie di Minecraft al massimo livello',
        category: 'ARSENALE',
        rarity: 'mythic',
        accentHex: '#38BDF8',
        kind: 'kit',
        displayItemId: 'mace',
        displayCount: 1,
        items: [
          { itemId: 'mace', count: 1, label: 'Mazza God', enchantments: { density: 5, breach: 4, wind_burst: 2, unbreaking: 3, mending: 1 } },
          { itemId: 'trident', count: 1, label: 'Tridente God', enchantments: { loyalty: 3, impaling: 5, unbreaking: 3, mending: 1 } },
          { itemId: 'bow', count: 1, label: 'Arco God', enchantments: { power: 5, flame: 1, infinity: 1, unbreaking: 3 } },
          { itemId: 'spectral_arrow', count: 64, label: 'Freccia Spettrale' }
        ],
        weight: 18
      },
      {
        id: 'w_all_conqueror_pack',
        title: '3x Shulker Box + 64x XP + 64x Razzi + 16x Gapples',
        subtitle: 'Logistica, esperienza e combattimento tutto in uno',
        category: 'CONQUISTA',
        rarity: 'mythic',
        accentHex: '#22D3EE',
        kind: 'kit',
        displayItemId: 'shulker_box',
        displayCount: 3,
        items: [
          { itemId: 'shulker_box', count: 3, label: 'Shulker Box' },
          { itemId: 'experience_bottle', count: 64, label: 'Ampolla Esperienza' },
          { itemId: 'firework_rocket', count: 64, label: 'Razzi Pirotecnici' },
          { itemId: 'golden_apple', count: 16, label: 'Mela d Oro' }
        ],
        weight: 16
      }
    ]
  }
]

const WHEEL_SET_BY_ID: Record<string, WheelSetDef> = Object.fromEntries(
  WHEEL_SETS.map((s) => [s.id, s])
)

interface StoredUserProfile {
  coins: number
  owned: Record<string, number>
  dailyKey: string
  dailyPackClaimedDate: string
  dailyCompletedDeals: string[]
  missionProgress: Record<string, number>
  missionClaimed: Record<string, boolean>
  claimedSetWheels?: Record<string, number>
  notifiedCompletedSets?: string[]
  wheelHistory?: CcgWheelHistoryEntry[]
  pendingItemRewards?: CcgPendingItemReward[]
}

interface HostGrantRequest {
  reqId: string
  fromGuest: string
  roomCode: string
  rewardIds: string[]
  items: CcgMinecraftItemDrop[]
}

interface StoredDb {
  profiles: Record<string, StoredUserProfile>
  spots: Record<string, CcgTradingSpot>
}

interface TradePacket {
  action: 'INVITE' | 'ACCEPT' | 'DECLINE' | 'UPDATE' | 'READY' | 'COMMIT' | 'CANCEL'
  tradeId: string
  from: string
  spotId?: string
  spotName?: string
  cards?: string[]
  coins?: number
  ready?: boolean
  seq?: number
}

function todayKey(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function daySeed(dateStr: string): number {
  let h = 2166136261
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

function worldHash(worldKey: string): string {
  return crypto.createHash('sha1').update(worldKey.trim().toLowerCase() || 'global').digest('hex').slice(0, 12)
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function rollRarity(weights: Record<CcgRarity, number>, minRarity?: CcgRarity): CcgRarity {
  const order: CcgRarity[] = ['common', 'rare', 'epic', 'legendary', 'mythic']
  const minIdx = minRarity ? order.indexOf(minRarity) : 0
  const allowed = order.slice(minIdx)
  let total = 0
  for (const r of allowed) total += weights[r] || 0
  let roll = Math.random() * total
  for (const r of allowed) {
    roll -= weights[r] || 0
    if (roll <= 0) return r
  }
  return allowed[allowed.length - 1]
}

function createEmptyProfile(): StoredUserProfile {
  return {
    coins: 300,
    owned: {},
    dailyKey: todayKey(),
    dailyPackClaimedDate: '',
    dailyCompletedDeals: [],
    missionProgress: {},
    missionClaimed: {},
    claimedSetWheels: {},
    notifiedCompletedSets: [],
    wheelHistory: [],
    pendingItemRewards: []
  }
}

class CcgService {
  private started = false
  private db: StoredDb = { profiles: {}, spots: {} }
  private spotPresence = new Map<string, CcgSpotPlayer>()
  private incomingInvites = new Map<string, CcgTradeInvite>()
  private activeTrade: CcgTradeSession | null = null
  private lastTradeEvent: { id: string; title: string; subtitle: string; color: number } | null = null
  private pendingNotices: Array<{ id: string; title: string; subtitle: string; color: number }> = []
  private pendingHostGrants: HostGrantRequest[] = []
  private processedHostReqIds = new Set<string>()
  private lastWorldKey = 'local'
  private lastDim = 'minecraft:overworld'
  private lastPlayerPos: { x: number; y: number; z: number } | null = null

  public start(): void {
    if (this.started) return
    this.started = true
    this.loadDb()
    obsidianPresenceService.subscribeTopic(`${CCG_SPOT_TOPIC_PREFIX}#`)
    obsidianPresenceService.subscribeTopic(`${CCG_SPOT_PRESENCE_PREFIX}#`)
    obsidianPresenceService.subscribeTopic(`${CCG_HOST_GRANT_PREFIX}#`)
    obsidianPresenceService.subscribeTopic(`${CCG_HOST_ACK_PREFIX}#`)
    obsidianPresenceService.onSocialTopicMessage((topic, payload) => {
      this.handleMqttMessage(topic, payload)
    })
  }

  public stop(): void {
    this.saveDb()
  }

  private getDbPath(): string {
    return path.join(app.getPath('userData'), 'obsidian-ccg.json')
  }

  private loadDb(): void {
    try {
      const p = this.getDbPath()
      if (!fs.existsSync(p)) return
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as Partial<StoredDb>
      if (parsed.profiles && typeof parsed.profiles === 'object') {
        this.db.profiles = parsed.profiles
      }
      if (parsed.spots && typeof parsed.spots === 'object') {
        this.db.spots = parsed.spots
      }
    } catch {
      // start fresh
    }
  }

  private saveDb(): void {
    try {
      const p = this.getDbPath()
      fs.mkdirSync(path.dirname(p), { recursive: true })
      fs.writeFileSync(p, JSON.stringify(this.db, null, 2), 'utf-8')
    } catch {
      // ignore
    }
  }

  private getSelfUsername(): string {
    return (obsidianPresenceService.getLocalPeer()?.username || 'Player').trim()
  }

  private getProfile(username?: string): StoredUserProfile {
    const key = (username || this.getSelfUsername()).toLowerCase()
    if (!this.db.profiles[key]) {
      this.db.profiles[key] = createEmptyProfile()
    }
    const p = this.db.profiles[key]
    if (!p.claimedSetWheels) p.claimedSetWheels = {}
    if (!p.notifiedCompletedSets) p.notifiedCompletedSets = []
    if (!p.wheelHistory) p.wheelHistory = []
    if (!p.pendingItemRewards) p.pendingItemRewards = []
    const tk = todayKey()
    if (p.dailyKey !== tk) {
      p.dailyKey = tk
      p.dailyCompletedDeals = []
      for (const m of MISSION_DEFS) {
        if (m.daily) {
          p.missionProgress[m.id] = 0
          p.missionClaimed[m.id] = false
        }
      }
      this.saveDb()
    }
    return p
  }

  private buildNpcDeals(p: StoredUserProfile): CcgNpcDeal[] {
    const seed = daySeed(todayKey())
    const commons = CARDS_BY_RARITY.common
    const rares = CARDS_BY_RARITY.rare
    const epics = CARDS_BY_RARITY.epic
    const legs = CARDS_BY_RARITY.legendary

    const cPick = commons[seed % commons.length]
    const rPick = rares[(seed >> 2) % rares.length]
    const rWant = rares[(seed >> 3) % rares.length]
    const ePick = epics[(seed >> 4) % epics.length]
    const eWant = epics[(seed >> 5) % epics.length]
    const lPick = legs[(seed >> 6) % legs.length]

    const done = new Set(p.dailyCompletedDeals || [])
    return [
      {
        id: 'npc_deal_1',
        title: 'Banco Comune -> Rara',
        wantCardId: cPick,
        wantCount: 2,
        wantCoins: 0,
        giveCardId: rPick,
        completed: done.has('npc_deal_1')
      },
      {
        id: 'npc_deal_2',
        title: 'Banco Rara + Coins -> Epica',
        wantCardId: rWant,
        wantCount: 1,
        wantCoins: 150,
        giveCardId: ePick,
        completed: done.has('npc_deal_2')
      },
      {
        id: 'npc_deal_3',
        title: 'Offerta Leggendaria del Giorno',
        wantCardId: eWant,
        wantCount: 1,
        wantCoins: 350,
        giveCardId: lPick,
        completed: done.has('npc_deal_3')
      }
    ]
  }

  private toPublicPrize(prize: WheelPrizeDef): CcgWheelPrizePreview {
    return {
      id: prize.id,
      title: prize.title,
      subtitle: prize.subtitle,
      category: prize.category,
      rarity: prize.rarity,
      accentHex: prize.accentHex,
      kind: prize.kind,
      displayItemId: prize.displayItemId,
      displayCount: prize.displayCount,
      items: prize.items.map((it) => ({
        ...it,
        enchantments: it.enchantments ? { ...it.enchantments } : undefined
      }))
    }
  }

  private buildSetProgress(p: StoredUserProfile): CcgSetProgress[] {
    const claimed = p.claimedSetWheels || {}
    return WHEEL_SETS.map((def) => {
      let ownedCount = 0
      for (const cid of def.cardIds) {
        if ((p.owned[cid] || 0) > 0) ownedCount++
      }
      const totalCount = def.cardIds.length
      const completed = ownedCount >= totalCount
      const spinsCount = claimed[def.id] || 0
      return {
        id: def.id,
        name: def.name,
        subtitle: def.subtitle,
        rarity: def.rarity,
        accentHex: def.accentHex,
        ownedCount,
        totalCount,
        completed,
        freeSpinAvailable: completed && spinsCount === 0,
        spinsCount,
        reSpinCost: def.reSpinCost,
        prizePool: def.prizes.map((pr) => this.toPublicPrize(pr))
      }
    })
  }

  private checkNewlyCompletedSets(p: StoredUserProfile): void {
    if (!p.notifiedCompletedSets) p.notifiedCompletedSets = []
    const notified = new Set(p.notifiedCompletedSets)
    for (const def of WHEEL_SETS) {
      if (notified.has(def.id)) continue
      let ownedCount = 0
      for (const cid of def.cardIds) {
        if ((p.owned[cid] || 0) > 0) ownedCount++
      }
      if (ownedCount >= def.cardIds.length) {
        p.notifiedCompletedSets.push(def.id)
        notified.add(def.id)
        this.pushNotice(
          'RUOTA FORTUNA SBLOCCATA!',
          `${def.name} completo: Gira GRATIS in [Y] -> RUOTA!`,
          def.accentInt
        )
      }
    }
  }

  private pickWeightedPrize(prizes: WheelPrizeDef[]): WheelPrizeDef {
    let total = 0
    for (const pr of prizes) total += Math.max(1, pr.weight)
    let r = Math.random() * total
    for (const pr of prizes) {
      r -= Math.max(1, pr.weight)
      if (r <= 0) return pr
    }
    return prizes[prizes.length - 1]
  }

  public spinSetWheel(setId: CcgSetId): CcgWheelSpinResult {
    const def = WHEEL_SET_BY_ID[setId]
    if (!def) return { ok: false, error: 'Set Ruota non riconosciuto' }
    const p = this.getProfile()

    let ownedCount = 0
    for (const cid of def.cardIds) {
      if ((p.owned[cid] || 0) > 0) ownedCount++
    }
    if (ownedCount < def.cardIds.length) {
      return {
        ok: false,
        error: `Completa prima il ${def.name} (${ownedCount}/${def.cardIds.length}) per sbloccare la Ruota!`
      }
    }

    if (!p.claimedSetWheels) p.claimedSetWheels = {}
    if (!p.wheelHistory) p.wheelHistory = []
    if (!p.pendingItemRewards) p.pendingItemRewards = []
    const prevSpins = p.claimedSetWheels[def.id] || 0
    const wasFree = prevSpins === 0
    const costCoins = wasFree ? 0 : def.reSpinCost

    if (!wasFree) {
      if (p.coins < costCoins) {
        return {
          ok: false,
          error: `Servono ${costCoins} Obsidian Coins per rigirare la ${def.name}`
        }
      }
      p.coins -= costCoins
    }
    p.claimedSetWheels[def.id] = prevSpins + 1

    const winner = this.pickWeightedPrize(def.prizes)

    // Build 48-tile CoD-style horizontal reel with winner at index 38 and high-tier near-misses at 37 & 39
    const REEL_LEN = 48
    const winnerIndex = 38
    const rarityRank: Record<CcgRarity, number> = {
      common: 0,
      rare: 1,
      epic: 2,
      legendary: 3,
      mythic: 4
    }
    const nearMissCandidates = [...def.prizes]
      .filter((pr) => pr.id !== winner.id)
      .sort((a, b) => rarityRank[b.rarity] - rarityRank[a.rarity])

    const reel: CcgWheelPrizePreview[] = new Array(REEL_LEN)
    for (let i = 0; i < REEL_LEN; i++) {
      if (i === winnerIndex) {
        reel[i] = this.toPublicPrize(winner)
      } else if ((i === winnerIndex - 1 || i === winnerIndex + 1) && nearMissCandidates.length > 0) {
        const pick = nearMissCandidates[(i === winnerIndex - 1 ? 0 : 1) % nearMissCandidates.length]
        reel[i] = this.toPublicPrize(pick)
      } else {
        let candidate = this.pickWeightedPrize(def.prizes)
        if (i >= 2 && reel[i - 1]?.id === candidate.id && reel[i - 2]?.id === candidate.id && def.prizes.length > 1) {
          const alts = def.prizes.filter((pr) => pr.id !== candidate.id)
          candidate = pickRandom(alts)
        }
        reel[i] = this.toPublicPrize(candidate)
      }
    }

    const clonedItems: CcgMinecraftItemDrop[] = winner.items.map((it) => ({
      ...it,
      enchantments: it.enchantments ? { ...it.enchantments } : undefined
    }))
    const rewardId = `rew-${crypto.randomBytes(4).toString('hex')}`
    p.pendingItemRewards.push({
      rewardId,
      setId: def.id,
      prizeId: winner.id,
      prizeTitle: winner.title,
      rarity: winner.rarity,
      accentHex: winner.accentHex,
      items: clonedItems,
      createdAt: Date.now()
    })
    if (p.pendingItemRewards.length > 64) {
      p.pendingItemRewards.splice(0, p.pendingItemRewards.length - 64)
    }

    const histEntry: CcgWheelHistoryEntry = {
      id: crypto.randomBytes(4).toString('hex'),
      setId: def.id,
      prizeId: winner.id,
      prizeTitle: winner.title,
      prizeSubtitle: winner.subtitle,
      rarity: winner.rarity,
      accentHex: winner.accentHex,
      timestamp: Date.now()
    }
    p.wheelHistory.unshift(histEntry)
    if (p.wheelHistory.length > 24) p.wheelHistory.length = 24

    this.checkNewlyCompletedSets(p)
    this.saveDb()
    this.pushNotice('RUOTA FORTUNA', `Vinto: ${winner.title}`, def.accentInt)
    this.emitToRenderers()

    return {
      ok: true,
      setId: def.id,
      setName: def.name,
      wasFree,
      costCoins,
      coins: p.coins,
      winnerIndex,
      reel,
      prize: this.toPublicPrize(winner),
      rewardId,
      items: clonedItems,
      summaryText: `${clonedItems.length} item Minecraft usabili pronti per la consegna`
    }
  }

  public ackItemRewards(rewardIds: string[]): { ok: boolean; remaining: number } {
    const p = this.getProfile()
    const set = new Set((rewardIds || []).map((id) => String(id).trim()).filter(Boolean))
    if (set.size > 0 && p.pendingItemRewards && p.pendingItemRewards.length > 0) {
      p.pendingItemRewards = p.pendingItemRewards.filter((r) => !set.has(r.rewardId))
      this.saveDb()
      this.emitToRenderers()
    }
    return { ok: true, remaining: (p.pendingItemRewards || []).length }
  }

  public requestHostGrant(rewardIds?: string[]): { ok: boolean; error?: string; host?: string } {
    const roomCode =
      worldHostService.getActiveClientProxy()?.roomCode ||
      worldHostService.getLastJoinedDirect()?.roomCode ||
      ''
    if (!roomCode) {
      return { ok: false, error: 'Non sei connesso a un Mondo Hostato Obsidian' }
    }
    const hostPeer = obsidianPresenceService
      .getOnlinePeers()
      .find((peer) => peer.hostingWorld?.roomCode?.toUpperCase() === roomCode.toUpperCase())
    if (!hostPeer) {
      return { ok: false, error: 'Host del Mondo Hostato non raggiungibile su rete Obsidian' }
    }
    const p = this.getProfile()
    const pending = p.pendingItemRewards || []
    const filterSet =
      Array.isArray(rewardIds) && rewardIds.length > 0
        ? new Set(rewardIds.map((id) => String(id).trim()).filter(Boolean))
        : null
    const selected = filterSet ? pending.filter((r) => filterSet.has(r.rewardId)) : pending
    if (selected.length === 0) {
      return { ok: false, error: 'Nessun premio in attesa da consegnare' }
    }

    const combinedItems: CcgMinecraftItemDrop[] = []
    for (const r of selected) {
      for (const it of r.items) combinedItems.push(it)
    }
    const req: HostGrantRequest = {
      reqId: `hg-${crypto.randomBytes(4).toString('hex')}`,
      fromGuest: this.getSelfUsername(),
      roomCode,
      rewardIds: selected.map((r) => r.rewardId),
      items: combinedItems
    }
    obsidianPresenceService.publishRaw(
      `${CCG_HOST_GRANT_PREFIX}${hostPeer.username.toLowerCase()}`,
      JSON.stringify(req),
      false
    )
    return { ok: true, host: hostPeer.username }
  }

  public drainHostGrants(): HostGrantRequest[] {
    if (this.pendingHostGrants.length === 0) return []
    const out = [...this.pendingHostGrants]
    this.pendingHostGrants.length = 0
    return out
  }

  public confirmHostGrantDone(reqId: string, guestUsername: string, rewardIds: string[]): { ok: boolean } {
    if (!guestUsername || !Array.isArray(rewardIds) || rewardIds.length === 0) {
      return { ok: false }
    }
    obsidianPresenceService.publishRaw(
      `${CCG_HOST_ACK_PREFIX}${guestUsername.toLowerCase()}`,
      JSON.stringify({ reqId, rewardIds }),
      false
    )
    return { ok: true }
  }

  private buildMissions(p: StoredUserProfile): CcgMissionState[] {
    return MISSION_DEFS.map((d) => ({
      id: d.id,
      title: d.title,
      description: d.description,
      metric: d.metric,
      progress: Math.min(d.target, Math.floor(p.missionProgress[d.id] || 0)),
      target: d.target,
      rewardCoins: d.rewardCoins,
      daily: d.daily,
      claimed: Boolean(p.missionClaimed[d.id])
    }))
  }

  private emitToRenderers(): void {
    const snap = this.getSnapshot(
      this.lastWorldKey,
      this.lastDim,
      this.lastPlayerPos?.x,
      this.lastPlayerPos?.y,
      this.lastPlayerPos?.z
    )
    for (const win of BrowserWindow.getAllWindows()) {
      if (!win.isDestroyed()) {
        win.webContents.send('ccg:state-updated', snap)
      }
    }
  }

  private pushNotice(title: string, subtitle: string, color: number): void {
    this.pendingNotices.push({
      id: crypto.randomBytes(4).toString('hex'),
      title,
      subtitle,
      color
    })
    if (this.pendingNotices.length > 16) {
      this.pendingNotices.shift()
    }
  }

  public drainNotices(): Array<{ id: string; title: string; subtitle: string; color: number }> {
    if (this.pendingNotices.length === 0) return []
    const out = [...this.pendingNotices]
    this.pendingNotices.length = 0
    return out
  }

  public getSnapshot(
    worldKey?: string,
    dimension?: string,
    px?: number,
    py?: number,
    pz?: number
  ): CcgProfileSnapshot {
    if (worldKey && worldKey.trim()) this.lastWorldKey = worldKey.trim()
    if (dimension && dimension.trim()) this.lastDim = dimension.trim()
    if (typeof px === 'number' && typeof py === 'number' && typeof pz === 'number' && Number.isFinite(px)) {
      this.lastPlayerPos = { x: px, y: py, z: pz }
    }

    const username = this.getSelfUsername()
    const p = this.getProfile(username)
    const activeW = worldKey?.trim() || ''
    const activeD = dimension?.trim() || ''
    const now = Date.now()

    // Prune stale presence (>25s) and old trade invites (>60s)
    for (const [k, sp] of this.spotPresence.entries()) {
      if (now - sp.updatedAt > 25_000) this.spotPresence.delete(k)
    }
    for (const [k, inv] of this.incomingInvites.entries()) {
      if (now - inv.createdAt > 60_000) this.incomingInvites.delete(k)
    }

    const spots: CcgTradingSpot[] = []
    let nearestInRange: CcgTradingSpot | null = null
    let nearestDist = Infinity
    for (const spot of Object.values(this.db.spots)) {
      if (activeW && spot.worldKey.toLowerCase() !== activeW.toLowerCase()) continue
      if (activeD && spot.dimension.toLowerCase() !== activeD.toLowerCase()) continue
      const copy: CcgTradingSpot = { ...spot }
      if (typeof px === 'number' && typeof py === 'number' && typeof pz === 'number' && Number.isFinite(px)) {
        const d = Math.hypot(px - (spot.x + 0.5), py - (spot.y + 0.5), pz - (spot.z + 0.5))
        copy.distance = Math.round(d * 10) / 10
        copy.inRange = d <= spot.radius
        if (copy.inRange && d < nearestDist) {
          nearestDist = d
          nearestInRange = copy
        }
      }
      spots.push(copy)
    }
    spots.sort((a, b) => (a.distance ?? 9999) - (b.distance ?? 9999))

    const selfLow = username.toLowerCase()
    const nearbyPlayers = Array.from(this.spotPresence.values()).filter((sp) => {
      if (sp.username.toLowerCase() === selfLow) return false
      if (activeW && sp.worldKey.toLowerCase() !== activeW.toLowerCase()) return false
      return true
    })

    const uniqueCount = Object.values(p.owned).filter((cnt) => cnt > 0).length
    const sets = this.buildSetProgress(p)
    const availableFreeWheels = sets.filter((s) => s.freeSpinAvailable).length
    const activeHost = worldHostService.getActiveHost()
    const joinedHostRoomCode =
      worldHostService.getActiveClientProxy()?.roomCode ??
      worldHostService.getLastJoinedDirect()?.roomCode ??
      null
    return {
      username,
      coins: p.coins,
      owned: { ...p.owned },
      uniqueCount,
      totalCards: CARD_META_LIST.length,
      canClaimDailyPack: p.dailyPackClaimedDate !== todayKey(),
      missions: this.buildMissions(p),
      tradingSpots: spots,
      nearbySpotPlayers: nearbyPlayers,
      incomingTradeInvites: Array.from(this.incomingInvites.values()),
      activeTrade: this.activeTrade ? { ...this.activeTrade, mine: { ...this.activeTrade.mine, cards: [...this.activeTrade.mine.cards] }, theirs: { ...this.activeTrade.theirs, cards: [...this.activeTrade.theirs.cards] } } : null,
      npcDailyDeals: this.buildNpcDeals(p),
      inTradingSpot: Boolean(nearestInRange),
      activeSpotId: nearestInRange?.id ?? null,
      activeSpotName: nearestInRange?.name ?? null,
      pendingItemRewards: [...(p.pendingItemRewards || [])],
      isHostingWorld: Boolean(activeHost),
      hostingRoomCode: activeHost?.roomCode ?? null,
      joinedHostRoomCode,
      sets,
      availableFreeWheels,
      wheelHistory: [...(p.wheelHistory || [])],
      updatedAt: now
    }
  }

  public openPack(packId: string, freeDaily = false): CcgOpenPackResult {
    const spec = PACK_SPECS[packId]
    if (!spec) return { ok: false, error: 'Pacchetto sconosciuto' }
    const p = this.getProfile()

    if (freeDaily) {
      if (p.dailyPackClaimedDate === todayKey()) {
        return { ok: false, error: 'Pack giornaliero gia riscattato oggi' }
      }
      p.dailyPackClaimedDate = todayKey()
    } else {
      if (p.coins < spec.cost) {
        return { ok: false, error: `Monete insufficienti (servono ${spec.cost} Coins)` }
      }
      p.coins -= spec.cost
    }

    const rolled: Array<{ cardId: string; isNew: boolean; rarity: CcgRarity }> = []
    for (let i = 0; i < spec.count; i++) {
      const guaranteed = i === spec.count - 1 ? spec.guaranteedMinRarity : undefined
      const rarity = rollRarity(spec.weights, guaranteed)
      const pool = CARDS_BY_RARITY[rarity]
      const cardId = pickRandom(pool)
      const prev = p.owned[cardId] || 0
      p.owned[cardId] = prev + 1
      rolled.push({ cardId, isNew: prev === 0, rarity })
    }

    this.recordProgressInternal(p, { open_pack: 1 })
    this.checkNewlyCompletedSets(p)
    this.saveDb()
    this.emitToRenderers()
    return { ok: true, coins: p.coins, cards: rolled }
  }

  public claimMission(missionId: string): { ok: boolean; coins?: number; reward?: number; error?: string } {
    const def = MISSION_DEFS.find((m) => m.id === missionId)
    if (!def) return { ok: false, error: 'Missione non trovata' }
    const p = this.getProfile()
    const prog = Math.floor(p.missionProgress[missionId] || 0)
    if (p.missionClaimed[missionId]) return { ok: false, error: 'Ricompensa gia riscattata' }
    if (prog < def.target) return { ok: false, error: 'Missione non ancora completata' }
    p.missionClaimed[missionId] = true
    p.coins += def.rewardCoins
    this.saveDb()
    this.emitToRenderers()
    return { ok: true, coins: p.coins, reward: def.rewardCoins }
  }

  private recordProgressInternal(p: StoredUserProfile, deltas: Record<string, number>): string[] {
    const newlyCompleted: string[] = []
    for (const def of MISSION_DEFS) {
      const d = Number(deltas[def.metric] || 0)
      if (!Number.isFinite(d) || d <= 0) continue
      const prev = p.missionProgress[def.id] || 0
      if (prev >= def.target) continue
      const next = Math.min(def.target, prev + Math.floor(d))
      p.missionProgress[def.id] = next
      if (prev < def.target && next >= def.target && !p.missionClaimed[def.id]) {
        newlyCompleted.push(def.title)
        this.pushNotice('MISSIONE COMPLETATA', `${def.title} (+${def.rewardCoins} Coins)`, 0xfbbf24)
      }
    }
    return newlyCompleted
  }

  public recordProgress(deltas: Record<string, number>): { ok: boolean; completed: string[] } {
    const p = this.getProfile()
    const completed = this.recordProgressInternal(p, deltas)
    if (Object.keys(deltas).length > 0) {
      this.saveDb()
      if (completed.length > 0) this.emitToRenderers()
    }
    return { ok: true, completed }
  }

  public salvageDuplicate(cardId: string): { ok: boolean; coins?: number; error?: string } {
    const meta = CARD_META_BY_ID[cardId]
    if (!meta) return { ok: false, error: 'Figurina non valida' }
    const p = this.getProfile()
    const cnt = p.owned[cardId] || 0
    if (cnt < 2) return { ok: false, error: 'Puoi riciclare solo figurine doppie (x2+)' }
    p.owned[cardId] = cnt - 1
    p.coins += meta.salvageCoins
    this.saveDb()
    this.emitToRenderers()
    return { ok: true, coins: p.coins }
  }

  public createTradingSpot(input: {
    name: string
    worldKey: string
    dimension: string
    x: number
    y: number
    z: number
    radius?: number
  }): { ok: boolean; spot?: CcgTradingSpot; error?: string } {
    const cleanName = (input.name || 'Banco Scambi').trim().slice(0, 28) || 'Banco Scambi'
    const worldKey = (input.worldKey || 'local').trim()
    const dimension = (input.dimension || 'minecraft:overworld').trim()
    const id = `spot-${crypto.randomBytes(4).toString('hex')}`
    const owner = this.getSelfUsername()
    const spot: CcgTradingSpot = {
      id,
      name: cleanName,
      owner,
      worldKey,
      dimension,
      x: Math.floor(input.x),
      y: Math.floor(input.y),
      z: Math.floor(input.z),
      radius: Math.max(4, Math.min(18, Math.round(input.radius ?? 8))),
      createdAt: Date.now()
    }
    this.db.spots[id] = spot
    const p = this.getProfile()
    this.recordProgressInternal(p, { build_spot: 1 })
    this.saveDb()
    obsidianPresenceService.publishRaw(
      `${CCG_SPOT_TOPIC_PREFIX}${worldHash(worldKey)}/${id}`,
      JSON.stringify(spot),
      true
    )
    this.pushNotice('POSTO SCAMBI CREATO', `${cleanName} (${spot.x}, ${spot.y}, ${spot.z})`, 0x10b981)
    this.emitToRenderers()
    return { ok: true, spot }
  }

  public deleteTradingSpot(spotId: string): { ok: boolean; error?: string } {
    const spot = this.db.spots[spotId]
    if (!spot) return { ok: false, error: 'Posto Scambi non trovato' }
    const selfLow = this.getSelfUsername().toLowerCase()
    if (spot.owner.toLowerCase() !== selfLow) {
      return { ok: false, error: 'Solo il creatore puo eliminare questo Posto Scambi' }
    }
    delete this.db.spots[spotId]
    this.saveDb()
    obsidianPresenceService.publishRaw(
      `${CCG_SPOT_TOPIC_PREFIX}${worldHash(spot.worldKey)}/${spotId}`,
      '',
      true
    )
    this.emitToRenderers()
    return { ok: true }
  }

  public reportSpotPresence(worldKey: string, dimension: string, spotId: string, x: number, y: number, z: number): void {
    this.lastWorldKey = worldKey || this.lastWorldKey
    this.lastDim = dimension || this.lastDim
    this.lastPlayerPos = { x, y, z }
    if (!spotId) return
    const username = this.getSelfUsername()
    const payload: CcgSpotPlayer = {
      username,
      spotId,
      worldKey: worldKey || 'local',
      updatedAt: Date.now()
    }
    obsidianPresenceService.publishRaw(
      `${CCG_SPOT_PRESENCE_PREFIX}${worldHash(worldKey || 'local')}/${username.toLowerCase()}`,
      JSON.stringify(payload),
      false
    )
  }

  public npcTrade(dealId: string, atTradingSpot: boolean): { ok: boolean; cardId?: string; coins?: number; error?: string } {
    if (!atTradingSpot) {
      return { ok: false, error: 'Avvicinati a un Posto Scambi Survival per scambiare!' }
    }
    const p = this.getProfile()
    const deal = this.buildNpcDeals(p).find((d) => d.id === dealId)
    if (!deal) return { ok: false, error: 'Offerta non trovata' }
    if (deal.completed) return { ok: false, error: 'Scambio giornaliero gia completato' }
    if ((p.owned[deal.wantCardId] || 0) < deal.wantCount) {
      return { ok: false, error: `Servono ${deal.wantCount} copie della carta richiesta` }
    }
    if (p.coins < deal.wantCoins) {
      return { ok: false, error: `Servono ${deal.wantCoins} Coins` }
    }
    p.owned[deal.wantCardId] = (p.owned[deal.wantCardId] || 0) - deal.wantCount
    if (p.owned[deal.wantCardId] <= 0) delete p.owned[deal.wantCardId]
    p.coins -= deal.wantCoins
    p.owned[deal.giveCardId] = (p.owned[deal.giveCardId] || 0) + 1
    if (!p.dailyCompletedDeals.includes(dealId)) p.dailyCompletedDeals.push(dealId)
    this.recordProgressInternal(p, { complete_trade: 1 })
    this.checkNewlyCompletedSets(p)
    this.saveDb()
    this.pushNotice('SCAMBIO COMPLETATO', `Hai ricevuto una nuova figurina!`, 0x10b981)
    this.emitToRenderers()
    return { ok: true, cardId: deal.giveCardId, coins: p.coins }
  }

  public handleTradeAction(input: {
    action: 'invite' | 'accept' | 'decline' | 'update' | 'ready' | 'cancel'
    target?: string
    tradeId?: string
    spotId?: string
    spotName?: string
    cards?: string[]
    coins?: number
    ready?: boolean
  }): { ok: boolean; error?: string; trade?: CcgTradeSession | null } {
    const me = this.getSelfUsername()

    if (input.action === 'invite') {
      const target = (input.target || '').trim()
      if (!target || target.toLowerCase() === me.toLowerCase()) {
        return { ok: false, error: 'Giocatore non valido' }
      }
      if (!input.spotId) {
        return { ok: false, error: 'Devi trovarti a un Posto Scambi Survival per invitare' }
      }
      const tradeId = `trd-${crypto.randomBytes(4).toString('hex')}`
      const pkt: TradePacket = {
        action: 'INVITE',
        tradeId,
        from: me,
        spotId: input.spotId,
        spotName: input.spotName || 'Posto Scambi'
      }
      obsidianPresenceService.publishRaw(
        `${CCG_TRADE_TOPIC_PREFIX}${target.toLowerCase()}`,
        JSON.stringify(pkt),
        false
      )
      this.activeTrade = {
        tradeId,
        partner: target,
        spotId: input.spotId,
        spotName: input.spotName || 'Posto Scambi',
        mine: { cards: [], coins: 0, ready: false },
        theirs: { cards: [], coins: 0, ready: false },
        status: 'active',
        updatedAt: Date.now()
      }
      this.emitToRenderers()
      return { ok: true, trade: this.activeTrade }
    }

    if (input.action === 'accept' && input.tradeId) {
      const inv = this.incomingInvites.get(input.tradeId)
      if (!inv) return { ok: false, error: 'Invito scaduto' }
      this.incomingInvites.delete(input.tradeId)
      this.activeTrade = {
        tradeId: inv.tradeId,
        partner: inv.from,
        spotId: inv.spotId,
        spotName: inv.spotName,
        mine: { cards: [], coins: 0, ready: false },
        theirs: { cards: [], coins: 0, ready: false },
        status: 'active',
        updatedAt: Date.now()
      }
      this.sendTradePacket(inv.from, { action: 'ACCEPT', tradeId: inv.tradeId, from: me })
      this.emitToRenderers()
      return { ok: true, trade: this.activeTrade }
    }

    if (input.action === 'decline' && input.tradeId) {
      const inv = this.incomingInvites.get(input.tradeId)
      if (inv) {
        this.incomingInvites.delete(input.tradeId)
        this.sendTradePacket(inv.from, { action: 'DECLINE', tradeId: inv.tradeId, from: me })
      }
      this.emitToRenderers()
      return { ok: true, trade: this.activeTrade }
    }

    if (!this.activeTrade) return { ok: false, error: 'Nessuno scambio attivo' }
    const tr = this.activeTrade

    if (input.action === 'cancel') {
      this.sendTradePacket(tr.partner, { action: 'CANCEL', tradeId: tr.tradeId, from: me })
      this.activeTrade = null
      this.emitToRenderers()
      return { ok: true, trade: null }
    }

    if (input.action === 'update') {
      const p = this.getProfile()
      const cleanCards = Array.isArray(input.cards) ? input.cards.slice(0, 4).filter((c) => Boolean(CARD_META_BY_ID[c])) : []
      // Verify counts owned
      const countReq: Record<string, number> = {}
      for (const c of cleanCards) {
        countReq[c] = (countReq[c] || 0) + 1
        if ((p.owned[c] || 0) < countReq[c]) {
          return { ok: false, error: 'Non possiedi tutte le figurine selezionate' }
        }
      }
      const cleanCoins = Math.max(0, Math.min(p.coins, Math.floor(Number(input.coins || 0))))
      tr.mine = { cards: cleanCards, coins: cleanCoins, ready: false }
      tr.theirs.ready = false // anti-scam reset
      tr.updatedAt = Date.now()
      this.sendTradePacket(tr.partner, {
        action: 'UPDATE',
        tradeId: tr.tradeId,
        from: me,
        cards: cleanCards,
        coins: cleanCoins,
        ready: false
      })
      this.emitToRenderers()
      return { ok: true, trade: tr }
    }

    if (input.action === 'ready') {
      const nextReady = input.ready !== undefined ? Boolean(input.ready) : !tr.mine.ready
      tr.mine.ready = nextReady
      tr.updatedAt = Date.now()
      this.sendTradePacket(tr.partner, {
        action: 'READY',
        tradeId: tr.tradeId,
        from: me,
        ready: nextReady
      })
      if (tr.mine.ready && tr.theirs.ready) {
        this.commitActiveTrade()
      }
      this.emitToRenderers()
      return { ok: true, trade: this.activeTrade }
    }

    return { ok: false, error: 'Azione non valida' }
  }

  private commitActiveTrade(): void {
    const tr = this.activeTrade
    if (!tr || tr.status !== 'active') return
    const p = this.getProfile()
    // Validate my outgoing items one more time
    const countReq: Record<string, number> = {}
    for (const cid of tr.mine.cards) {
      countReq[cid] = (countReq[cid] || 0) + 1
      if ((p.owned[cid] || 0) < countReq[cid]) {
        this.sendTradePacket(tr.partner, { action: 'CANCEL', tradeId: tr.tradeId, from: this.getSelfUsername() })
        this.activeTrade = null
        this.pushNotice('SCAMBIO ANNULLATO', 'Figurine non piu disponibili', 0xf43f5e)
        return
      }
    }
    if (p.coins < tr.mine.coins) {
      this.sendTradePacket(tr.partner, { action: 'CANCEL', tradeId: tr.tradeId, from: this.getSelfUsername() })
      this.activeTrade = null
      this.pushNotice('SCAMBIO ANNULLATO', 'Coins insufficienti', 0xf43f5e)
      return
    }

    for (const cid of tr.mine.cards) {
      p.owned[cid] = (p.owned[cid] || 0) - 1
      if (p.owned[cid] <= 0) delete p.owned[cid]
    }
    for (const cid of tr.theirs.cards) {
      p.owned[cid] = (p.owned[cid] || 0) + 1
    }
    p.coins = p.coins - tr.mine.coins + tr.theirs.coins
    this.recordProgressInternal(p, { complete_trade: 1 })
    this.checkNewlyCompletedSets(p)
    this.saveDb()

    this.sendTradePacket(tr.partner, { action: 'COMMIT', tradeId: tr.tradeId, from: this.getSelfUsername() })
    this.activeTrade = null
    this.pushNotice('SCAMBIO RIUSCITO', `Scambio completato con ${tr.partner}!`, 0x10b981)
  }

  private sendTradePacket(target: string, pkt: TradePacket): void {
    obsidianPresenceService.publishRaw(
      `${CCG_TRADE_TOPIC_PREFIX}${target.toLowerCase()}`,
      JSON.stringify(pkt),
      false
    )
  }

  private handleMqttMessage(topic: string, payload: string): void {
    if (topic.startsWith(CCG_HOST_GRANT_PREFIX)) {
      if (!payload) return
      const targetUser = topic.slice(CCG_HOST_GRANT_PREFIX.length).trim().toLowerCase()
      if (targetUser !== this.getSelfUsername().toLowerCase()) return
      try {
        const req = JSON.parse(payload) as HostGrantRequest
        const activeHost = worldHostService.getActiveHost()
        if (
          !req?.reqId ||
          !req?.fromGuest ||
          !Array.isArray(req.items) ||
          req.items.length === 0 ||
          !activeHost ||
          activeHost.roomCode.toUpperCase() !== String(req.roomCode || '').toUpperCase()
        ) {
          return
        }
        if (this.processedHostReqIds.has(req.reqId)) return
        this.processedHostReqIds.add(req.reqId)
        if (this.processedHostReqIds.size > 128) this.processedHostReqIds.clear()
        this.pendingHostGrants.push(req)
      } catch {
        // ignore malformed
      }
      return
    }

    if (topic.startsWith(CCG_HOST_ACK_PREFIX)) {
      if (!payload) return
      const targetUser = topic.slice(CCG_HOST_ACK_PREFIX.length).trim().toLowerCase()
      if (targetUser !== this.getSelfUsername().toLowerCase()) return
      try {
        const ack = JSON.parse(payload) as { reqId?: string; rewardIds?: string[] }
        if (Array.isArray(ack.rewardIds) && ack.rewardIds.length > 0) {
          this.ackItemRewards(ack.rewardIds)
          this.pushNotice('PREMI CONSEGNATI!', 'Item aggiunti nel Mondo Hostato!', 0x10b981)
        }
      } catch {
        // ignore
      }
      return
    }

    if (topic.startsWith(CCG_SPOT_TOPIC_PREFIX)) {
      const parts = topic.slice(CCG_SPOT_TOPIC_PREFIX.length).split('/')
      const spotId = parts[1]
      if (!spotId) return
      if (!payload) {
        delete this.db.spots[spotId]
        this.saveDb()
        this.emitToRenderers()
        return
      }
      try {
        const parsed = JSON.parse(payload) as CcgTradingSpot
        if (parsed?.id && parsed?.worldKey && typeof parsed.x === 'number') {
          this.db.spots[parsed.id] = parsed
          this.saveDb()
          this.emitToRenderers()
        }
      } catch {
        // ignore malformed
      }
      return
    }

    if (topic.startsWith(CCG_SPOT_PRESENCE_PREFIX)) {
      if (!payload) return
      try {
        const parsed = JSON.parse(payload) as CcgSpotPlayer
        if (parsed?.username && parsed?.spotId) {
          this.spotPresence.set(parsed.username.toLowerCase(), {
            ...parsed,
            updatedAt: Date.now()
          })
        }
      } catch {
        // ignore
      }
      return
    }

    if (topic.startsWith(CCG_TRADE_TOPIC_PREFIX)) {
      if (!payload) return
      try {
        const pkt = JSON.parse(payload) as TradePacket
        if (!pkt?.action || !pkt?.tradeId || !pkt?.from) return
        const selfLow = this.getSelfUsername().toLowerCase()
        if (pkt.from.toLowerCase() === selfLow) return

        if (pkt.action === 'INVITE') {
          this.incomingInvites.set(pkt.tradeId, {
            tradeId: pkt.tradeId,
            from: pkt.from,
            spotId: pkt.spotId || '',
            spotName: pkt.spotName || 'Posto Scambi',
            createdAt: Date.now()
          })
          this.pushNotice('RICHIESTA SCAMBIO', `${pkt.from} ti invita al banco [Y]`, 0x10b981)
          this.emitToRenderers()
          return
        }

        if (!this.activeTrade || this.activeTrade.tradeId !== pkt.tradeId) return

        if (pkt.action === 'DECLINE' || pkt.action === 'CANCEL') {
          this.activeTrade = null
          this.pushNotice('SCAMBIO ANNULLATO', `${pkt.from} ha chiuso lo scambio`, 0x94a3b8)
          this.emitToRenderers()
          return
        }
        if (pkt.action === 'ACCEPT') {
          this.activeTrade.status = 'active'
          this.activeTrade.updatedAt = Date.now()
          this.emitToRenderers()
          return
        }
        if (pkt.action === 'UPDATE') {
          const cards = Array.isArray(pkt.cards) ? pkt.cards.slice(0, 4).filter((c) => Boolean(CARD_META_BY_ID[c])) : []
          this.activeTrade.theirs = {
            cards,
            coins: Math.max(0, Math.floor(Number(pkt.coins || 0))),
            ready: false
          }
          this.activeTrade.mine.ready = false
          this.activeTrade.updatedAt = Date.now()
          this.emitToRenderers()
          return
        }
        if (pkt.action === 'READY') {
          this.activeTrade.theirs.ready = Boolean(pkt.ready)
          this.activeTrade.updatedAt = Date.now()
          if (this.activeTrade.mine.ready && this.activeTrade.theirs.ready) {
            this.commitActiveTrade()
          }
          this.emitToRenderers()
          return
        }
        if (pkt.action === 'COMMIT') {
          if (this.activeTrade.status === 'active') {
            this.commitActiveTrade()
          }
          this.emitToRenderers()
        }
      } catch {
        // ignore malformed
      }
    }
  }
}

export const ccgService = new CcgService()
