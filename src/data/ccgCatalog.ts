import type { CcgCardDef, CcgPackDef, CcgRarity } from '@/types/client'

const CCG_PNG_MODULES = import.meta.glob<string>('@/assets/ccg/*.png', {
  eager: true,
  import: 'default'
})

const CCG_ART_BY_NAME: Record<string, string> = {}
for (const [k, v] of Object.entries(CCG_PNG_MODULES)) {
  const file = k.split('/').pop() || ''
  if (file) CCG_ART_BY_NAME[file] = v
}

export function getCcgArtUrl(filename: string): string {
  return CCG_ART_BY_NAME[filename] || CCG_ART_BY_NAME['card_back.png'] || ''
}

export const CCG_RARITY_META: Record<
  CcgRarity,
  { label: string; color: string; glow: string; bg: string; salvageCoins: number; order: number }
> = {
  common: {
    label: 'Comune',
    color: '#94A3B8',
    glow: 'rgba(148, 163, 184, 0.30)',
    bg: 'rgba(71, 85, 105, 0.25)',
    salvageCoins: 15,
    order: 1
  },
  rare: {
    label: 'Rara',
    color: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.38)',
    bg: 'rgba(3, 105, 161, 0.28)',
    salvageCoins: 40,
    order: 2
  },
  epic: {
    label: 'Epica',
    color: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.45)',
    bg: 'rgba(109, 40, 217, 0.28)',
    salvageCoins: 100,
    order: 3
  },
  legendary: {
    label: 'Leggendaria',
    color: '#FBBF24',
    glow: 'rgba(251, 191, 36, 0.50)',
    bg: 'rgba(180, 83, 9, 0.30)',
    salvageCoins: 250,
    order: 4
  },
  mythic: {
    label: 'Mitica',
    color: '#F472B6',
    glow: 'rgba(244, 114, 182, 0.60)',
    bg: 'rgba(134, 25, 143, 0.35)',
    salvageCoins: 600,
    order: 5
  }
}

export const CCG_CARDS: CcgCardDef[] = [
  // 12 COMMON
  { id: 'creeper', number: 1, name: 'Creeper', rarity: 'common', biome: 'Pianura', atk: 3, def: 2, salvageCoins: 15, lore: 'Silenzioso tra l erba alta fino al soffio fatale.', accentHex: '#4ADE80' },
  { id: 'zombie_knight', number: 2, name: 'Zombie Cavaliere', rarity: 'common', biome: 'Foresta', atk: 3, def: 4, salvageCoins: 15, lore: 'Elmo di ferro incrinato e spada pronta al tramonto.', accentHex: '#22C55E' },
  { id: 'skeleton_archer', number: 3, name: 'Scheletro Arciere', rarity: 'common', biome: 'Caverne', atk: 4, def: 2, salvageCoins: 15, lore: 'Mira impeccabile nel buio totale delle miniere.', accentHex: '#E2E8F0' },
  { id: 'spider_cave', number: 4, name: 'Ragno delle Grotte', rarity: 'common', biome: 'Caverne', atk: 4, def: 2, salvageCoins: 15, lore: 'Sei occhi rossi in agguato sulle pareti di pietra.', accentHex: '#F43F5E' },
  { id: 'villager_emerald', number: 5, name: 'Mercante Smeraldo', rarity: 'common', biome: 'Villaggio', atk: 1, def: 5, salvageCoins: 15, lore: 'Conosce sempre il prezzo giusto di ogni smeraldo.', accentHex: '#10B981' },
  { id: 'slime_king', number: 6, name: 'Re Slime', rarity: 'common', biome: 'Palude', atk: 2, def: 5, salvageCoins: 15, lore: 'Rimbalza fiero con una corona d oro lucente.', accentHex: '#84CC16' },
  { id: 'sheep_rainbow', number: 7, name: 'Pecora Jeb', rarity: 'common', biome: 'Pianura', atk: 1, def: 4, salvageCoins: 15, lore: 'La sua lana riflette tutti i colori del cielo.', accentHex: '#F472B6' },
  { id: 'fox_berry', number: 8, name: 'Volpe delle Bacche', rarity: 'common', biome: 'Taiga', atk: 3, def: 2, salvageCoins: 15, lore: 'Non molla mai una bacca dolce, nemmeno correndo.', accentHex: '#FB923C' },
  { id: 'bee_honey', number: 9, name: 'Ape Dorata', rarity: 'common', biome: 'Prato Fiorito', atk: 2, def: 3, salvageCoins: 15, lore: 'Custode instancabile degli alveari di miele.', accentHex: '#FACC15' },
  { id: 'wolf_armored', number: 10, name: 'Lupo Corazzato', rarity: 'common', biome: 'Taiga', atk: 4, def: 4, salvageCoins: 15, lore: 'Fedele scudo d armadillo al fianco del padrone.', accentHex: '#CBD5E1' },
  { id: 'chicken_jockey', number: 11, name: 'Chicken Jockey', rarity: 'common', biome: 'Pianura', atk: 4, def: 2, salvageCoins: 15, lore: 'Veloce, improbabile e assolutamente caotico.', accentHex: '#F97316' },
  { id: 'iron_pickaxe', number: 12, name: 'Piccone di Ferro', rarity: 'common', biome: 'Miniera', atk: 3, def: 3, salvageCoins: 15, lore: 'Il primo vero passo verso i diamanti.', accentHex: '#94A3B8' },

  // 10 RARE
  { id: 'enderman_grass', number: 13, name: 'Enderman', rarity: 'rare', biome: 'End', atk: 6, def: 5, salvageCoins: 40, lore: 'Non guardarlo negli occhi se tieni al tuo blocco d erba.', accentHex: '#C084FC' },
  { id: 'blaze_inferno', number: 14, name: 'Blaze Infernale', rarity: 'rare', biome: 'Nether', atk: 7, def: 4, salvageCoins: 40, lore: 'Barre incandescenti in orbita tra le fortezze di fuoco.', accentHex: '#F97316' },
  { id: 'iron_golem', number: 15, name: 'Iron Golem', rarity: 'rare', biome: 'Villaggio', atk: 6, def: 8, salvageCoins: 40, lore: 'Forza colossale con un papavero rosso nel cuore.', accentHex: '#E2E8F0' },
  { id: 'axolotl_lush', number: 16, name: 'Axolotl Rosa', rarity: 'rare', biome: 'Lush Caves', atk: 4, def: 6, salvageCoins: 40, lore: 'Piccolo campione delle grotte fiorite sommerse.', accentHex: '#F472B6' },
  { id: 'witch_alchemist', number: 17, name: 'Strega Alchimista', rarity: 'rare', biome: 'Palude', atk: 5, def: 5, salvageCoins: 40, lore: 'Miscela pozioni esplosive nella notte nebbiosa.', accentHex: '#A855F7' },
  { id: 'ghast_tear', number: 18, name: 'Ghast del Nether', rarity: 'rare', biome: 'Nether', atk: 6, def: 5, salvageCoins: 40, lore: 'Lacrime rare tra nuvole di lava e zolfo.', accentHex: '#F8FAFC' },
  { id: 'guardian_laser', number: 19, name: 'Guardiano Abissale', rarity: 'rare', biome: 'Oceano', atk: 7, def: 6, salvageCoins: 40, lore: 'Il suo raggio solca il silenzio dei monumenti sommersi.', accentHex: '#22D3EE' },
  { id: 'phantom_moon', number: 20, name: 'Phantom Lunare', rarity: 'rare', biome: 'Cielo Notturno', atk: 6, def: 4, salvageCoins: 40, lore: 'Caccia chi dimentica il letto per tre notti.', accentHex: '#38BDF8' },
  { id: 'diamond_sword', number: 21, name: 'Spada di Diamante', rarity: 'rare', biome: 'Miniera', atk: 8, def: 3, salvageCoins: 40, lore: 'Lama forgiata negli strati piu profondi della terra.', accentHex: '#22D3EE' },
  { id: 'allay_melody', number: 22, name: 'Allay Melodico', rarity: 'rare', biome: 'Foresta', atk: 3, def: 7, salvageCoins: 40, lore: 'Segue la musica e riporta sempre i tesori perduti.', accentHex: '#38BDF8' },

  // 7 EPIC
  { id: 'piglin_brute', number: 23, name: 'Piglin Bruto', rarity: 'epic', biome: 'Bastione', atk: 9, def: 7, salvageCoins: 100, lore: 'Ascia d oro e furore cieco a guardia del tesoro.', accentHex: '#F59E0B' },
  { id: 'shulker_violet', number: 24, name: 'Shulker Viola', rarity: 'epic', biome: 'End City', atk: 6, def: 10, salvageCoins: 100, lore: 'Guscio impenetrabile e colpi che sfidano la gravita.', accentHex: '#C084FC' },
  { id: 'breeze_wind', number: 25, name: 'Breeze Tempesta', rarity: 'epic', biome: 'Trial Chambers', atk: 8, def: 7, salvageCoins: 100, lore: 'Vortice vivente che spezza ogni difesa con il vento.', accentHex: '#67E8F9' },
  { id: 'sniffer_ancient', number: 26, name: 'Sniffer Antico', rarity: 'epic', biome: 'Foresta', atk: 5, def: 11, salvageCoins: 100, lore: 'Risvegliato dagli oceani antichi per ritrovare semi rari.', accentHex: '#14B8A6' },
  { id: 'totem_undying', number: 27, name: 'Totem dell Immortalita', rarity: 'epic', biome: 'Magione', atk: 4, def: 12, salvageCoins: 100, lore: 'Un battito d oro che ribalta l istante finale.', accentHex: '#FACC15' },
  { id: 'mace_heavy', number: 28, name: 'Mazza Pesante', rarity: 'epic', biome: 'Trial Chambers', atk: 12, def: 5, salvageCoins: 100, lore: 'Piu alta e la caduta, piu devastante e il colpo.', accentHex: '#818CF8' },
  { id: 'enchanted_gapple', number: 29, name: 'Mela d Oro Incantata', rarity: 'epic', biome: 'Ancient City', atk: 6, def: 12, salvageCoins: 100, lore: 'Luce viola e rigenerazione leggendaria in battaglia.', accentHex: '#F472B6' },

  // 5 LEGENDARY
  { id: 'wither_boss', number: 30, name: 'Wither', rarity: 'legendary', biome: 'Nether', atk: 14, def: 11, salvageCoins: 250, lore: 'Tre teschi neri evocati dalla sabbia delle anime.', accentHex: '#38BDF8' },
  { id: 'ender_dragon', number: 31, name: 'Ender Dragon', rarity: 'legendary', biome: 'End', atk: 15, def: 13, salvageCoins: 250, lore: 'Sovrano delle isole di ossidiana e cristallo.', accentHex: '#E879F9' },
  { id: 'netherite_forge', number: 32, name: 'Lingotto Netherite', rarity: 'legendary', biome: 'Nether', atk: 12, def: 14, salvageCoins: 250, lore: 'Forgiato dalle fiamme antiche, indistruttibile dalla lava.', accentHex: '#F97316' },
  { id: 'beacon_pyramid', number: 33, name: 'Faro Massimo', rarity: 'legendary', biome: 'Cielo', atk: 10, def: 15, salvageCoins: 250, lore: 'Un fascio puro verso le stelle che potenzia la base.', accentHex: '#67E8F9' },
  { id: 'dragon_egg', number: 34, name: 'Uovo di Drago', rarity: 'legendary', biome: 'End', atk: 11, def: 15, salvageCoins: 250, lore: 'Unico trofeo di chi ha conquistato la dimensione finale.', accentHex: '#C084FC' },

  // 2 MYTHIC
  { id: 'warden_sonic_lord', number: 35, name: 'Warden Sonico', rarity: 'mythic', biome: 'Deep Dark', atk: 18, def: 16, salvageCoins: 600, lore: 'Non vede nulla, eppure domina il battito di ogni grotta.', accentHex: '#2DD4BF' },
  { id: 'obsidian_void_dragon', number: 36, name: 'Drago del Vuoto Obsidian', rarity: 'mythic', biome: 'Vuoto', atk: 20, def: 18, salvageCoins: 600, lore: 'La figurina suprema forgiata nel cuore di Obsidian Client.', accentHex: '#F472B6' }
]

export const CCG_CARDS_BY_ID: Record<string, CcgCardDef> = Object.fromEntries(
  CCG_CARDS.map((c) => [c.id, c])
)

export type CcgCardFxKind =
  | 'classic'
  | 'sapphire'
  | 'arcane'
  | 'wither'
  | 'ender'
  | 'netherite'
  | 'beacon'
  | 'dragon_egg'
  | 'warden_sonic'
  | 'void_dragon'

export function getCcgCardFxMeta(card: CcgCardDef): {
  label: string
  kind: CcgCardFxKind
  secondaryColor: string
} {
  switch (card.id) {
    case 'obsidian_void_dragon':
      return { label: 'FULMINI DEL VUOTO & AURA COSMICA', kind: 'void_dragon', secondaryColor: '#38BDF8' }
    case 'warden_sonic_lord':
      return { label: 'ONDE SONIC BOOM SCULK', kind: 'warden_sonic', secondaryColor: '#67E8F9' }
    case 'wither_boss':
      return { label: 'SCARICHE ANIMA & CENERE', kind: 'wither', secondaryColor: '#0EA5E9' }
    case 'ender_dragon':
      return { label: "RAGGI CRISTALLO DELL'END", kind: 'ender', secondaryColor: '#A855F7' }
    case 'netherite_forge':
      return { label: 'BRACI DI MAGMA & CALORE', kind: 'netherite', secondaryColor: '#FACC15' }
    case 'beacon_pyramid':
      return { label: 'FASCIO DI LUCE CELESTE', kind: 'beacon', secondaryColor: '#E0F2FE' }
    case 'dragon_egg':
      return { label: 'ANELLI TELETRASPORTO END', kind: 'dragon_egg', secondaryColor: '#E879F9' }
    default:
      if (card.rarity === 'epic') {
        return { label: 'RIFLESSO OLOGRAFICO ARCANO', kind: 'arcane', secondaryColor: '#38BDF8' }
      }
      if (card.rarity === 'rare') {
        return { label: 'BAGLIORE ZAFFIRO', kind: 'sapphire', secondaryColor: '#93C5FD' }
      }
      return { label: 'FINITURA CLASSICA', kind: 'classic', secondaryColor: '#E2E8F0' }
  }
}

export const CCG_PACKS: CcgPackDef[] = [
  {
    id: 'starter',
    name: 'Pack Esploratore',
    subtitle: '3 Figurine • Ottimo per iniziare la raccolta',
    costCoins: 100,
    cardCount: 3,
    coverFile: 'pack_starter.png',
    oddsLabel: '65% C • 26% R • 7% E • 1.8% L • 0.2% M',
    accentHex: '#94A3B8'
  },
  {
    id: 'overworld',
    name: 'Pack Overworld',
    subtitle: '4 Figurine • Probabilita Rare aumentate',
    costCoins: 250,
    cardCount: 4,
    coverFile: 'pack_overworld.png',
    oddsLabel: '45% C • 38% R • 13% E • 3.5% L • 0.5% M',
    accentHex: '#34D399'
  },
  {
    id: 'nether_end',
    name: 'Pack Nether & End',
    subtitle: '5 Figurine • 1 Rara o superiore garantita',
    costCoins: 500,
    cardCount: 5,
    coverFile: 'pack_nether_end.png',
    oddsLabel: '1 R+ garantita • 24% E • 7% L • 1.5% M',
    accentHex: '#FB923C'
  },
  {
    id: 'mythic_obsidian',
    name: 'Pack Mitico Obsidian',
    subtitle: '5 Figurine • 1 Epica+ garantita & caccia alle Mitiche',
    costCoins: 1000,
    cardCount: 5,
    coverFile: 'pack_mythic_obsidian.png',
    oddsLabel: '1 E+ garantita • 18% L • 5% M',
    accentHex: '#67E8F9'
  }
]
