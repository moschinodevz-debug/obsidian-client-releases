import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Account, CosmeticEquip, SavedOutfit, SkinModel } from '@/types/client'
import { DEFAULT_EMOTE_WHEEL } from '@/utils/emoteCatalog'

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
    | 'sakura'
    | 'glacier'
    | 'blood-moon'
    | 'imperium'
    | 'matrix'
    | 'cosmos'
    | 'samurai'
    | 'thunder'
    | 'kraken'
    | 'diamond'
}

export interface WingCatalogItem {
  id: string
  name: string
  color: string
  glowColor: string
  style:
    | 'dragon'
    | 'amethyst'
    | 'cyber'
    | 'angel'
    | 'crystal'
    | 'phoenix'
    | 'butterfly'
    | 'tentacles'
    | 'valkyrie'
    | 'archangel'
    | 'frost'
    | 'mecha'
    | 'vampire'
    | 'galaxy'
    | 'fairy'
    | 'thunder'
    | 'reaper'
    | 'cherub'
    | 'liquid-glass'
    | 'nether-portal'
    | 'crying-seraph'
    | 'celestial-seraph'
    | 'cyber-valkyrie'
    | 'butterfly-prism'
    | 'dragon-emerald'
    | 'demon-crimson'
    | 'earth-elemental'
    | 'crystal-amethyst'
    | 'cyber-blade-orange'
    | 'ice-frost'
    | 'eye-seraph'
    | 'galaxy-black'
}

export interface HaloCatalogItem {
  id: string
  name: string
  color: string
  style:
    | 'ring'
    | 'crown'
    | 'orbit'
    | 'horns'
    | 'ears'
    | 'thasup'
    | 'amethyst-crown'
    | 'kitsune'
    | 'visor'
    | 'oni'
    | 'mage-hat'
    | 'valkyrie'
    | 'ice-crown'
    | 'angel-double'
    | 'ram-horns'
    | 'headphones'
    | 'eclipse'
    | 'laurel'
    | 'diadem'
    | 'eclipse-rings'
    | 'amethyst-antlers'
    | 'starlight-crown'
    | 'glitched-mask'
    | 'skull-mask'
    | 'samurai-mask'
    | 'astronaut-helm'
    | 'devil-horns-black'
    | 'straw-hat'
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
  style:
    | 'obsidian-cube'
    | 'dragon'
    | 'drone'
    | 'ghost'
    | 'slime'
    | 'bee'
    | 'axolotl'
    | 'phoenix'
    | 'kitsune'
    | 'warden'
    | 'owl'
    | 'penguin'
    | 'golem'
    | 'jellyfish'
    | 'shiba'
    | 'imp'
    | 'whale'
    | 'turtle'
    | 'kitsune-spirit'
    | 'mini-astronaut'
    | 'dragon-black'
    | 'capybara'
    | 'cockatiel'
    | 'black-hole'
    | 'grim-reaper'
    | 'bunny'
}

export interface AuraCatalogItem {
  id: string
  name: string
  subtitle: string
  color: string
  accentColor: string
  style:
    | 'crystals'
    | 'flame'
    | 'galaxy'
    | 'shield'
    | 'arcane'
    | 'lightning'
    | 'dna'
    | 'sakura'
    | 'blackhole'
    | 'frost'
    | 'swords'
    | 'music'
    | 'planets'
    | 'bats'
    | 'dragon-spirit'
    | 'lotus'
    | 'mini-dragons'
    | 'floating-skulls'
    | 'koi-fish'
    | 'wind-cyclone'
}

export interface BackGearCatalogItem {
  id: string
  name: string
  subtitle: string
  color: string
  accentColor: string
  style:
    | 'katanas'
    | 'scythe'
    | 'jetpack'
    | 'greatsword'
    | 'excalibur'
    | 'daggers'
    | 'hammer'
    | 'shield'
    | 'staff'
    | 'quiver'
    | 'cyber-spine'
    | 'trident'
    | 'harp'
    | 'cannons'
    | 'dual-scythes'
    | 'arcane-grimoire'
    | 'katana-sheathed'
    | 'astronaut-pack'
    | 'devil-tail'
    | 'heart-balloon'
}

export interface SuitCatalogItem {
  id: string
  name: string
  subtitle: string
  rarity: 'Mitico' | 'Leggendario' | 'Epico'
  animated?: boolean
  primaryColor: string
  accentColor: string
  style:
    | 'void'
    | 'elemental-fire'
    | 'elemental-air'
    | 'elemental-earth'
    | 'plague-doctor'
    | 'samurai-gold'
    | 'cyber-exosuit'
    | 'reaper-cloak'
}

export interface CompanionCatalogItem {
  id: string
  name: string
  subtitle: string
  rarity: 'Mitico' | 'Leggendario' | 'Epico'
  primaryColor: string
  accentColor: string
  style:
    | 'yeti'
    | 'lava-tiger'
    | 'santa-sled'
    | 'black-cat'
    | 'snow-owl'
    | 'death-hound'
    | 'mini-me'
    | 'black-spider'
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
  },
  {
    id: 'cape-sakura-night',
    name: 'Sakura Blossom Night',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#1E0B24',
    secondaryColor: '#BE185D',
    accentColor: '#F9A8D4',
    pattern: 'sakura'
  },
  {
    id: 'cape-frost-glacier',
    name: 'Frostbite Glacier',
    rarity: 'Epico',
    animated: true,
    primaryColor: '#082F49',
    secondaryColor: '#0284C7',
    accentColor: '#BAE6FD',
    pattern: 'glacier'
  },
  {
    id: 'cape-blood-moon',
    name: 'Crimson Blood Moon',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#1A0509',
    secondaryColor: '#991B1B',
    accentColor: '#FB7185',
    pattern: 'blood-moon'
  },
  {
    id: 'cape-golden-imperium',
    name: 'Golden Imperium',
    rarity: 'Esclusivo',
    animated: true,
    primaryColor: '#271705',
    secondaryColor: '#B45309',
    accentColor: '#FEF08A',
    pattern: 'imperium'
  },
  {
    id: 'cape-cyber-matrix',
    name: 'Cyber Matrix Grid',
    rarity: 'Epico',
    animated: true,
    primaryColor: '#031912',
    secondaryColor: '#059669',
    accentColor: '#6EE7B7',
    pattern: 'matrix'
  },
  {
    id: 'cape-starlight-cosmos',
    name: 'Starlight Cosmos',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#070B1E',
    secondaryColor: '#4338CA',
    accentColor: '#E0E7FF',
    pattern: 'cosmos'
  },
  {
    id: 'cape-samurai-ronin',
    name: 'Samurai Ronin Crest',
    rarity: 'Esclusivo',
    animated: true,
    primaryColor: '#18181B',
    secondaryColor: '#7F1D1D',
    accentColor: '#FBBF24',
    pattern: 'samurai'
  },
  {
    id: 'cape-thunder-storm',
    name: 'Thunder Volt Storm',
    rarity: 'Epico',
    animated: true,
    primaryColor: '#0C1427',
    secondaryColor: '#1D4ED8',
    accentColor: '#38BDF8',
    pattern: 'thunder'
  },
  {
    id: 'cape-abyssal-kraken',
    name: 'Abyssal Deep Kraken',
    rarity: 'Leggendario',
    animated: true,
    primaryColor: '#041C1F',
    secondaryColor: '#0F766E',
    accentColor: '#5EEAD4',
    pattern: 'kraken'
  },
  {
    id: 'cape-diamond-prestige',
    name: 'Diamond Prestige',
    rarity: 'Esclusivo',
    animated: true,
    primaryColor: '#0F172A',
    secondaryColor: '#06B6D4',
    accentColor: '#E0F2FE',
    pattern: 'diamond'
  }
]

export const WINGS_CATALOG: WingCatalogItem[] = [
  { id: 'wings-liquid-obsidian-glass', name: 'Ali Liquid Glass Ossidiana', color: '#A855F7', glowColor: '#E9D5FF', style: 'liquid-glass' },
  { id: 'wings-nether-portal-abyss', name: 'Ali Portale del Nether', color: '#7E22CE', glowColor: '#F0ABFC', style: 'nether-portal' },
  { id: 'wings-crying-obsidian-seraph', name: 'Ali Ossidiana Piangente Reale', color: '#6D28D9', glowColor: '#C084FC', style: 'crying-seraph' },
  { id: 'wings-obsidian-amethyst', name: 'Ali Liquid Amethyst', color: '#9333EA', glowColor: '#E9D5FF', style: 'amethyst' },
  { id: 'wings-obsidian-dragon', name: 'Ali Drago Obsidian', color: '#7C3AED', glowColor: '#06B6D4', style: 'dragon' },
  { id: 'wings-butterfly-monarch', name: 'Ali Farfalla Neon 3D', color: '#C026D3', glowColor: '#FDE047', style: 'butterfly' },
  { id: 'wings-void-tentacles', name: 'Tentacoli Void 3D', color: '#581C87', glowColor: '#D946EF', style: 'tentacles' },
  { id: 'wings-cyber-holo', name: 'Ali Cyber Olografiche', color: '#06B6D4', glowColor: '#38BDF8', style: 'cyber' },
  { id: 'wings-seraphim', name: 'Ali Celesti Luminose', color: '#E2E8F0', glowColor: '#FDE047', style: 'angel' },
  { id: 'wings-crystal-prism', name: 'Ali Prisma Cristallo', color: '#EC4899', glowColor: '#A855F7', style: 'crystal' },
  { id: 'wings-inferno-phoenix', name: 'Ali Fenice Inferno', color: '#E11D48', glowColor: '#F59E0B', style: 'phoenix' },
  { id: 'wings-valkyrie-gold', name: 'Ali Valchiria Oro 3D', color: '#FACC15', glowColor: '#FEF08A', style: 'valkyrie' },
  { id: 'wings-void-archangel', name: 'Ali Arcangelo Void', color: '#3B0764', glowColor: '#C084FC', style: 'archangel' },
  { id: 'wings-frost-wyvern', name: 'Ali Viverna Glaciale', color: '#0284C7', glowColor: '#BAE6FD', style: 'frost' },
  { id: 'wings-mecha-gundam', name: 'Ali Mecha Thruster', color: '#334155', glowColor: '#38BDF8', style: 'mecha' },
  { id: 'wings-blood-vampire', name: 'Ali Pipistrello Cremisi', color: '#7F1D1D', glowColor: '#FB7185', style: 'vampire' },
  { id: 'wings-galaxy-nebula', name: 'Ali Nebulosa Cosmica', color: '#4F46E5', glowColor: '#F472B6', style: 'galaxy' },
  { id: 'wings-emerald-fairy', name: 'Ali Fata Smeraldo', color: '#10B981', glowColor: '#A7F3D0', style: 'fairy' },
  { id: 'wings-thunder-raijin', name: 'Ali Tempesta Raijin', color: '#2563EB', glowColor: '#22D3EE', style: 'thunder' },
  { id: 'wings-fallen-reaper', name: 'Ali Mietitore Oscuro', color: '#18181B', glowColor: '#A855F7', style: 'reaper' },
  { id: 'wings-solar-cherub', name: 'Ali Cherubino Solare', color: '#FB923C', glowColor: '#FDE047', style: 'cherub' },
  { id: 'wings-celestial-seraph', name: 'Ali Serafino Celeste', color: '#E0F2FE', glowColor: '#FDE047', style: 'celestial-seraph' },
  { id: 'wings-cyber-valkyrie', name: 'Ali Valchiria Cyber', color: '#0EA5E9', glowColor: '#A855F7', style: 'cyber-valkyrie' },
  { id: 'wings-butterfly-prism', name: 'Ali Farfalla Prisma', color: '#F472B6', glowColor: '#38BDF8', style: 'butterfly-prism' },
  { id: 'wings-dragon-emerald', name: 'Ali Drago Smeraldo', color: '#10B981', glowColor: '#6EE7B7', style: 'dragon-emerald' },
  { id: 'wings-demon-crimson', name: 'Ali Demone Cremisi', color: '#991B1B', glowColor: '#F43F5E', style: 'demon-crimson' },
  { id: 'wings-earth-elemental', name: 'Ali Elemento Terra', color: '#334155', glowColor: '#84CC16', style: 'earth-elemental' },
  { id: 'wings-crystal-amethyst', name: 'Ali Schegge Ametista', color: '#D946EF', glowColor: '#F5D0FE', style: 'crystal-amethyst' },
  { id: 'wings-cyber-blade-orange', name: 'Ali Lame Cyber Arancio', color: '#1E293B', glowColor: '#FB923C', style: 'cyber-blade-orange' },
  { id: 'wings-ice-frost', name: 'Ali Ghiaccio Boreale', color: '#38BDF8', glowColor: '#E0F2FE', style: 'ice-frost' },
  { id: 'wings-eye-seraph', name: 'Ali Serafino Occhi', color: '#F8FAFC', glowColor: '#A855F7', style: 'eye-seraph' },
  { id: 'wings-galaxy-black', name: 'Ali Cosmo Notturno', color: '#09090B', glowColor: '#818CF8', style: 'galaxy-black' }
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
  { id: 'halo-cat-ears', name: 'Orecchie Cyber Neon', color: '#EC4899', style: 'ears' },
  { id: 'halo-oni-mask', name: 'Maschera Oni Demone 3D', color: '#DC2626', style: 'oni' },
  { id: 'halo-archmage-hat', name: 'Cappello Arcimago 3D', color: '#581C87', style: 'mage-hat' },
  { id: 'halo-valkyrie-circlet', name: 'Elmo Alato Valchiria', color: '#FACC15', style: 'valkyrie' },
  { id: 'halo-ice-crown', name: 'Corona Cristalli Ghiaccio', color: '#38BDF8', style: 'ice-crown' },
  { id: 'halo-angelic-double', name: 'Doppio Halo Angelico', color: '#FEF08A', style: 'angel-double' },
  { id: 'halo-ram-horns', name: 'Corna Ariete Spirale', color: '#4C1D95', style: 'ram-horns' },
  { id: 'halo-cyber-headphones', name: 'Cuffie Gaming Cyber RGB', color: '#22D3EE', style: 'headphones' },
  { id: 'halo-void-eclipse', name: 'Eclissi Void Rotante', color: '#7C3AED', style: 'eclipse' },
  { id: 'halo-laurel-wreath', name: 'Corona Alloro Imperiale', color: '#EAB308', style: 'laurel' },
  { id: 'halo-lightning-diadem', name: 'Diadema Saette Ciano', color: '#06B6D4', style: 'diadem' },
  { id: 'halo-eclipse-rings', name: 'Anelli Eclissi 3D', color: '#C084FC', style: 'eclipse-rings' },
  { id: 'halo-amethyst-antlers', name: 'Palchi Ametista 3D', color: '#9333EA', style: 'amethyst-antlers' },
  { id: 'halo-starlight-crown', name: 'Corona Stellare 3D', color: '#FDE047', style: 'starlight-crown' },
  { id: 'halo-glitched-mask', name: 'Maschera Glitch 3D', color: '#06B6D4', style: 'glitched-mask' },
  { id: 'halo-skull-mask', name: 'Maschera Teschio Oro', color: '#2563EB', style: 'skull-mask' },
  { id: 'halo-samurai-mask', name: 'Maschera Samurai Menpo', color: '#DC2626', style: 'samurai-mask' },
  { id: 'halo-astronaut-helm', name: 'Casco Astronauta 3D', color: '#F8FAFC', style: 'astronaut-helm' },
  { id: 'halo-devil-horns-black', name: 'Corna Devil Nero', color: '#18181B', style: 'devil-horns-black' },
  { id: 'halo-straw-hat', name: 'Cappello di Paglia', color: '#EAB308', style: 'straw-hat' }
]

export const PET_CATALOG: PetCatalogItem[] = [
  { id: 'pet-obsidian-cube', name: 'Mini Blocco Obsidian 3D', subtitle: 'Cubo Crying Obsidian con cristalli viola', color: '#2E1065', accentColor: '#D946EF', style: 'obsidian-cube' },
  { id: 'pet-baby-axolotl', name: 'Axolotl Viola 3D', subtitle: 'Branchie piumate e coda fluttuante ametista', color: '#C084FC', accentColor: '#F472B6', style: 'axolotl' },
  { id: 'pet-mini-phoenix', name: 'Mini Fenice 3D', subtitle: 'Uccello di fuoco con piume dorate animate', color: '#F43F5E', accentColor: '#FACC15', style: 'phoenix' },
  { id: 'pet-obsidian-dragon', name: 'Mini Drago Obsidian', subtitle: 'Vola con ali battenti & occhi ciano', color: '#4C1D95', accentColor: '#22D3EE', style: 'dragon' },
  { id: 'pet-cyber-drone', name: 'Drone Cyber AI', subtitle: 'Scanner olografico + anello rotante', color: '#0F172A', accentColor: '#38BDF8', style: 'drone' },
  { id: 'pet-void-ghost', name: 'Fantasmino Void', subtitle: 'Spirito ametista luminescente', color: '#A855F7', accentColor: '#F0ABFC', style: 'ghost' },
  { id: 'pet-emerald-slime', name: 'Mini Slime Smeraldo', subtitle: 'Slime coronato traslucido con nucleo cristallo', color: '#10B981', accentColor: '#6EE7B7', style: 'slime' },
  { id: 'pet-golden-bee', name: 'Ape Dorata Reale', subtitle: 'Ali velocissime + strisce oro', color: '#FACC15', accentColor: '#22D3EE', style: 'bee' },
  { id: 'pet-kitsune-fox', name: 'Volpe Kitsune 9-Code 3D', subtitle: 'Volpina spirituale con code a ventaglio', color: '#F8FAFC', accentColor: '#C084FC', style: 'kitsune' },
  { id: 'pet-mini-warden', name: 'Mini Warden Sculk 3D', subtitle: 'Corna sensori sculk & nucleo battente', color: '#0F172A', accentColor: '#2DD4BF', style: 'warden' },
  { id: 'pet-crystal-owl', name: 'Gufo Cristallo Notturno', subtitle: 'Ali articolate + occhi dorati luminosi', color: '#312E81', accentColor: '#FACC15', style: 'owl' },
  { id: 'pet-baby-penguin', name: 'Pinguino Imperiale 3D', subtitle: 'Sciarpa viola & pinne sventolanti', color: '#1E293B', accentColor: '#F97316', style: 'penguin' },
  { id: 'pet-mini-golem', name: 'Mini Golem di Ferro 3D', subtitle: 'Braccia massicce & fiore di loto', color: '#CBD5E1', accentColor: '#F43F5E', style: 'golem' },
  { id: 'pet-ender-jellyfish', name: 'Medusa Ender Luminosa', subtitle: 'Campana pulsante & 6 tentacoli ondeggianti', color: '#7E22CE', accentColor: '#F0ABFC', style: 'jellyfish' },
  { id: 'pet-cyber-shiba', name: 'Cyber Shiba Inu 3D', subtitle: 'Visore neon ciano & coda arrotolata', color: '#F59E0B', accentColor: '#22D3EE', style: 'shiba' },
  { id: 'pet-flame-imp', name: 'Folletto Fuoco Infernale', subtitle: 'Corna ardenti & orbita di braci', color: '#DC2626', accentColor: '#FDE047', style: 'imp' },
  { id: 'pet-star-whale', name: 'Balena Cosmica Stellare', subtitle: 'Pinne eteree & anello planetario', color: '#1D4ED8', accentColor: '#F472B6', style: 'whale' },
  { id: 'pet-amethyst-turtle', name: 'Tartaruga Geode Ametista', subtitle: 'Guscio con 7 punte cristalline viola', color: '#065F46', accentColor: '#C084FC', style: 'turtle' },
  { id: 'pet-kitsune-spirit', name: 'Spirito Kitsune Blu', subtitle: 'Volpe eterea ciano-viola con 3 code luminose', color: '#E0F2FE', accentColor: '#38BDF8', style: 'kitsune-spirit' },
  { id: 'pet-mini-astronaut', name: 'Mini Astronauta 3D', subtitle: 'Casco a visore dorato e jetpack orbitante', color: '#F8FAFC', accentColor: '#FACC15', style: 'mini-astronaut' },
  { id: 'pet-dragon-black', name: 'Drago Nero Spalla', subtitle: 'Compatto drago voxel d ossidiana con ali mobili', color: '#18181B', accentColor: '#A855F7', style: 'dragon-black' },
  { id: 'pet-capybara', name: 'Capibara Chill', subtitle: 'Morbido capibara marrone dal muso squadrato', color: '#92400E', accentColor: '#FCD34D', style: 'capybara' },
  { id: 'pet-cockatiel', name: 'Calopsite Crestata', subtitle: 'Uccellino da spalla con cresta gialla & guance', color: '#FEF08A', accentColor: '#FB923C', style: 'cockatiel' },
  { id: 'pet-black-hole', name: 'Buco Nero Mini', subtitle: 'Sfera d orizzonte degli eventi con anello viola', color: '#09090B', accentColor: '#C084FC', style: 'black-hole' },
  { id: 'pet-grim-reaper', name: 'Mini Mietitore 3D', subtitle: 'Spirito incappucciato con falce in miniatura', color: '#1E1B4B', accentColor: '#22D3EE', style: 'grim-reaper' },
  { id: 'pet-bunny', name: 'Coniglietto Neo', subtitle: 'Compagno con lunghe orecchie mobili e coda batuffolo', color: '#F8FAFC', accentColor: '#F472B6', style: 'bunny' }
]

export const AURA_CATALOG: AuraCatalogItem[] = [
  { id: 'aura-obsidian-crystals', name: 'Cristalli Obsidian 3D', subtitle: '6 cristalli sfaccettati viola e ciano orbitanti', color: '#7C3AED', accentColor: '#22D3EE', style: 'crystals' },
  { id: 'aura-arcane-circle', name: 'Cerchio Runico 3D', subtitle: 'Doppio anello arcano rotante + pilastri di cristallo', color: '#9333EA', accentColor: '#E9D5FF', style: 'arcane' },
  { id: 'aura-lightning-storm', name: 'Tempesta Fulmini 3D', subtitle: 'Saette 3D elettriche ciano e viola orbitanti', color: '#22D3EE', accentColor: '#A855F7', style: 'lightning' },
  { id: 'aura-flame-ring', name: 'Anello Fiamma Solare', subtitle: 'Sfere di fuoco ondeggianti', color: '#F43F5E', accentColor: '#F59E0B', style: 'flame' },
  { id: 'aura-galaxy-stars', name: 'Stelle Galassia Void', subtitle: 'Anello galattico inclinato', color: '#EC4899', accentColor: '#22D3EE', style: 'galaxy' },
  { id: 'aura-emerald-shield', name: 'Scudo Runico Smeraldo', subtitle: '3 piastre runiche rotanti', color: '#10B981', accentColor: '#A7F3D0', style: 'shield' },
  { id: 'aura-dna-helix', name: 'Doppia Elica DNA Neon', subtitle: 'Elica energetica viola/ciano a spirale', color: '#7C3AED', accentColor: '#22D3EE', style: 'dna' },
  { id: 'aura-sakura-vortex', name: 'Vortice Petali Sakura', subtitle: 'Petali rosa lucenti in orbita ascendente', color: '#EC4899', accentColor: '#FBCFE8', style: 'sakura' },
  { id: 'aura-void-blackhole', name: 'Buco Nero Event Horizon', subtitle: 'Dischi relativistici viola & ciano alla base', color: '#3B0764', accentColor: '#E879F9', style: 'blackhole' },
  { id: 'aura-frost-blizzard', name: 'Tormenta Cristalli Ghiaccio', subtitle: 'Prismi glaciali rotanti ad alta quota', color: '#0284C7', accentColor: '#BAE6FD', style: 'frost' },
  { id: 'aura-floating-swords', name: '6 Spade Spettro Rotanti', subtitle: 'Lame olografiche puntate verso l esterno', color: '#9333EA', accentColor: '#FDE047', style: 'swords' },
  { id: 'aura-musical-symphony', name: 'Sinfonia Note Musicali', subtitle: 'Pentagramma orbitante & note prismatiche', color: '#D946EF', accentColor: '#38BDF8', style: 'music' },
  { id: 'aura-solar-planets', name: 'Sistema Solare Orbitante', subtitle: 'Pianeti colorati con anelli intorno a te', color: '#F59E0B', accentColor: '#38BDF8', style: 'planets' },
  { id: 'aura-blood-bats', name: 'Sciame Pipistrelli Ombra', subtitle: 'Pipistrelli 3D svolazzanti intorno al player', color: '#991B1B', accentColor: '#F43F5E', style: 'bats' },
  { id: 'aura-dragon-spirit', name: 'Spirito Drago Serpente', subtitle: 'Serpente energetico ametista in orbita', color: '#6D28D9', accentColor: '#22D3EE', style: 'dragon-spirit' },
  { id: 'aura-emerald-lotus', name: 'Loto Smeraldo Fiorito', subtitle: 'Petali verdi & corona floreale sacra', color: '#059669', accentColor: '#6EE7B7', style: 'lotus' },
  { id: 'aura-mini-dragons', name: 'Orbita Mini Draghi', subtitle: 'Piccoli draghi smeraldo che volano in cerchio', color: '#10B981', accentColor: '#6EE7B7', style: 'mini-dragons' },
  { id: 'aura-floating-skulls', name: 'Teschi Spettrali 3D', subtitle: 'Teschi fluttuanti dagli occhi ciano incandescenti', color: '#1E293B', accentColor: '#22D3EE', style: 'floating-skulls' },
  { id: 'aura-koi-fish', name: 'Carpe Koi Dorate', subtitle: 'Pesci koi oro-arancio in danza orbitale fluida', color: '#F97316', accentColor: '#FDE047', style: 'koi-fish' },
  { id: 'aura-wind-cyclone', name: 'Ciclone Vento Oscuro', subtitle: 'Nastri d aria neri e ciano avvolti a spirale', color: '#0F172A', accentColor: '#38BDF8', style: 'wind-cyclone' }
]

export const BACK_CATALOG: BackGearCatalogItem[] = [
  { id: 'back-dual-katanas', name: 'Doppie Katane Obsidian 3D', subtitle: 'Lame curve simmetriche con tsuba oro & saya', color: '#581C87', accentColor: '#FACC15', style: 'katanas' },
  { id: 'back-void-scythe', name: 'Falce del Vuoto 3D', subtitle: 'Falce energetica viola/magenta con anello runico rotante', color: '#9333EA', accentColor: '#F472B6', style: 'scythe' },
  { id: 'back-obsidian-jetpack', name: 'Jetpack Plasma 3D', subtitle: 'Doppio propulsore al plasma con scarico reattivo', color: '#334155', accentColor: '#22D3EE', style: 'jetpack' },
  { id: 'back-amethyst-greatsword', name: 'Spadone Amethyst 3D', subtitle: 'Lama bisellata ametista con guardia alata dorata', color: '#7C3AED', accentColor: '#E9D5FF', style: 'greatsword' },
  { id: 'back-excalibur-paladin', name: 'Spada Excalibur Oro 3D', subtitle: 'Spada sacra dorata con lama di luce azzurra', color: '#F59E0B', accentColor: '#BAE6FD', style: 'excalibur' },
  { id: 'back-shadow-daggers', name: 'Doppi Pugnali Ombra 3D', subtitle: 'Pugnali curvi incrociati viola & veleno', color: '#4C1D95', accentColor: '#E879F9', style: 'daggers' },
  { id: 'back-thunder-hammer', name: 'Martello Tempesta 3D', subtitle: 'Testa runica con archi elettrici ciano', color: '#334155', accentColor: '#22D3EE', style: 'hammer' },
  { id: 'back-dragon-shield', name: 'Scudo Drago Obsidian', subtitle: 'Scudo esagonale con nucleo cristallino viola', color: '#1E1B4B', accentColor: '#C084FC', style: 'shield' },
  { id: 'back-arcane-staff', name: 'Scettro Arcano Galassia', subtitle: 'Bastone con anelli giroscopici e sfera cosmica', color: '#7E22CE', accentColor: '#F472B6', style: 'staff' },
  { id: 'back-ranger-quiver', name: 'Faretra & Arco Elfico', subtitle: 'Faretra con 4 frecce impennate & arco dorato', color: '#78350F', accentColor: '#10B981', style: 'quiver' },
  { id: 'back-cyber-spine', name: 'Esoscheletro Spinale Cyber', subtitle: 'Vertebre titanio con reattori luminosi ciano', color: '#0F172A', accentColor: '#06B6D4', style: 'cyber-spine' },
  { id: 'back-demon-trident', name: 'Tridente Infernale 3D', subtitle: '3 punte affilate cremisi incise al fuoco', color: '#991B1B', accentColor: '#FB923C', style: 'trident' },
  { id: 'back-angel-harp', name: 'Arpa Angelica Dorata', subtitle: 'Cornice d oro alata con corde luminescenti', color: '#EAB308', accentColor: '#FEF9C3', style: 'harp' },
  { id: 'back-mecha-cannons', name: 'Cannoni Spalla Mecha', subtitle: 'Doppi cannoni a rotaia montati sulle spalle', color: '#1E293B', accentColor: '#38BDF8', style: 'cannons' },
  { id: 'back-dual-scythes', name: 'Doppie Falci Void 3D', subtitle: 'Due falci incrociate con lame ametista', color: '#6D28D9', accentColor: '#E879F9', style: 'dual-scythes' },
  { id: 'back-arcane-grimoire', name: 'Grimorio Arcano 3D', subtitle: 'Libro magico fluttuante con anello runico', color: '#4C1D95', accentColor: '#38BDF8', style: 'arcane-grimoire' },
  { id: 'back-katana-sheathed', name: 'Katana Fodero Blu', subtitle: 'Katana diagonale con fodero blu notte e tsuba oro', color: '#1E3A8A', accentColor: '#FACC15', style: 'katana-sheathed' },
  { id: 'back-astronaut-pack', name: 'Zaino Astronauta 3D', subtitle: 'Modulo spaziale bianco con nucleo circolare', color: '#F8FAFC', accentColor: '#38BDF8', style: 'astronaut-pack' },
  { id: 'back-devil-tail', name: 'Coda Demone Articolata', subtitle: 'Coda sinuosa nero lucido con punta a lancia', color: '#18181B', accentColor: '#EF4444', style: 'devil-tail' },
  { id: 'back-heart-balloon', name: 'Palloncino Cuore 3D', subtitle: 'Cuore cremisi lucido legato a un filo fluttuante', color: '#E11D48', accentColor: '#FDA4AF', style: 'heart-balloon' }
]

export const SUIT_CATALOG: SuitCatalogItem[] = [
  { id: 'suit-void', name: 'Void Suit', subtitle: 'Cappuccio d ombra, occhi e sorriso bianco luminescente', rarity: 'Mitico', animated: true, primaryColor: '#0F0A1E', accentColor: '#FFFFFF', style: 'void' },
  { id: 'suit-elemental-fire', name: 'Elemental Fire Suit', subtitle: 'Corazza ossidiana con magma incandescente e cresta fiamma', rarity: 'Mitico', animated: true, primaryColor: '#2B0B0E', accentColor: '#F97316', style: 'elemental-fire' },
  { id: 'suit-elemental-air', name: 'Elemental Air Suit', subtitle: 'Armatura bianco-ciano aerodinamica con pinne di vento', rarity: 'Leggendario', animated: true, primaryColor: '#E2E8F0', accentColor: '#38BDF8', style: 'elemental-air' },
  { id: 'suit-elemental-earth', name: 'Elemental Earth Suit', subtitle: 'Piastre di basalto con cristalli di smeraldo sfaccettati', rarity: 'Leggendario', primaryColor: '#1E293B', accentColor: '#10B981', style: 'elemental-earth' },
  { id: 'suit-plague-doctor', name: 'Plague Doctor Suit', subtitle: 'Cappello a tesa larga, maschera a becco e lenti verdi', rarity: 'Leggendario', primaryColor: '#111827', accentColor: '#22C55E', style: 'plague-doctor' },
  { id: 'suit-samurai-gold', name: 'Samurai Gold Suit', subtitle: 'Armatura lamellare rosso-oro con elmo kabuto cornuto', rarity: 'Leggendario', primaryColor: '#991B1B', accentColor: '#FACC15', style: 'samurai-gold' },
  { id: 'suit-cyber-exosuit', name: 'Cyber Exosuit', subtitle: 'Esoscheletro titanio con visore olografico e reattori ciano', rarity: 'Mitico', animated: true, primaryColor: '#0F172A', accentColor: '#06B6D4', style: 'cyber-exosuit' },
  { id: 'suit-reaper-cloak', name: 'Shadow Reaper Suit', subtitle: 'Mantello fluttuante oscuro con nucleo d anima ametista', rarity: 'Mitico', animated: true, primaryColor: '#09050F', accentColor: '#A855F7', style: 'reaper-cloak' }
]

export const COMPANION_CATALOG: CompanionCatalogItem[] = [
  { id: 'comp-yeti', name: 'Yeti', subtitle: 'Compagno artico muscoloso con corna ricurve', rarity: 'Leggendario', primaryColor: '#E0F2FE', accentColor: '#38BDF8', style: 'yeti' },
  { id: 'comp-lava-tiger', name: 'Lava Tiger', subtitle: 'Tigre nera a strisce di magma incandescenti', rarity: 'Mitico', primaryColor: '#111116', accentColor: '#FB923C', style: 'lava-tiger' },
  { id: 'comp-santa-sled', name: 'Mini Sled', subtitle: 'Slitta rosso-oro con pattini ricurvi e sacco regali', rarity: 'Leggendario', primaryColor: '#DC2626', accentColor: '#FACC15', style: 'santa-sled' },
  { id: 'comp-black-cat', name: 'Shadow Cat', subtitle: 'Gatto nero elegante dagli occhi ambrati e coda sinuosa', rarity: 'Epico', primaryColor: '#18181B', accentColor: '#F59E0B', style: 'black-cat' },
  { id: 'comp-snow-owl', name: 'Snow Owl', subtitle: 'Gufo delle nevi con ali piumate in volo stazionario', rarity: 'Epico', primaryColor: '#F8FAFC', accentColor: '#FDE047', style: 'snow-owl' },
  { id: 'comp-death-hound', name: 'Phantom Hound', subtitle: 'Segugio spettrale monocromo con sguardo ciano', rarity: 'Leggendario', primaryColor: '#0F172A', accentColor: '#22D3EE', style: 'death-hound' },
  { id: 'comp-mini-me', name: 'Tiny Mini-Me', subtitle: 'Mini guerriero Obsidian con corona ametista e mantello', rarity: 'Mitico', primaryColor: '#3B0764', accentColor: '#C084FC', style: 'mini-me' },
  { id: 'comp-black-spider', name: 'Obsidian Arachnid', subtitle: 'Ragno d ossidiana con 8 zampe articolate e occhi rossi', rarity: 'Epico', primaryColor: '#09090B', accentColor: '#EF4444', style: 'black-spider' }
]

export const BANDANA_CATALOG: BandanaCatalogItem[] = [
  { id: 'bandana-shadow', name: 'Bandana Shadow PvP', color: '#7C3AED', accentColor: '#06B6D4' },
  { id: 'bandana-crimson', name: 'Bandana Crimson Ace', color: '#F43F5E', accentColor: '#FBBF24' },
  { id: 'bandana-emerald', name: 'Bandana Emerald Ghost', color: '#10B981', accentColor: '#A7F3D0' },
  { id: 'bandana-obsidian-gold', name: 'Bandana Obsidian & Oro', color: '#3B0764', accentColor: '#FACC15' },
  { id: 'bandana-cyber-neon', name: 'Bandana Cyber Glitch', color: '#0284C7', accentColor: '#22D3EE' },
  { id: 'bandana-white-samurai', name: 'Fascia Ronin Bianca', color: '#F8FAFC', accentColor: '#EF4444' },
  { id: 'bandana-pirate-corsair', name: 'Bandana Corsaro Nero', color: '#18181B', accentColor: '#F59E0B' },
  { id: 'bandana-frost-ice', name: 'Fascia Glaciale Ciano', color: '#0369A1', accentColor: '#BAE6FD' },
  { id: 'bandana-void-assassin', name: 'Fascia Assassino Void', color: '#4C1D95', accentColor: '#E879F9' },
  { id: 'bandana-sakura-pink', name: 'Bandana Sakura Rosa', color: '#EC4899', accentColor: '#FDF2F8' },
  { id: 'bandana-inferno-flame', name: 'Bandana Fiamma Solare', color: '#DC2626', accentColor: '#FDE047' },
  { id: 'bandana-royal-amethyst', name: 'Fascia Ametista Reale', color: '#7E22CE', accentColor: '#E9D5FF' },
  { id: 'bandana-monochrome-pro', name: 'Fascia Monochrome Pro', color: '#27272A', accentColor: '#F8FAFC' }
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
    suitId: null,
    companionId: null,
    trailId: 'trail-liquid-obsidian',
    killEffectId: 'kill-obsidian-shatter',
    emoteWheel: [...DEFAULT_EMOTE_WHEEL],
    animationPack: 'default',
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
  updateAccountById: (id: string, partial: Partial<Account>) => void
  removeAccount: (id: string) => void
  setActiveAccount: (id: string) => void
  updateActiveAccountSkin: (params: {
    skinDataUrl: string | null
    skinModel?: SkinModel
    skinSourceName?: string
  }) => void
  updateActiveCosmetics: (partial: Partial<CosmeticEquip>) => void
  setEmoteWheelSlot: (slotIndex: number, emoteId: string) => void
  resetEmoteWheel: () => void
  setSkinModel: (model: SkinModel) => void
  saveCurrentOutfit: (name: string) => void
  applySavedOutfit: (id: string) => void
  deleteSavedOutfit: (id: string) => void
  importLockerBundle: (bundle: {
    savedOutfits?: SavedOutfit[]
    activeCosmetics?: CosmeticEquip
    skinModel?: SkinModel
    skinSourceName?: string
  }) => void
  applyIngameCosmeticsSync: (cosmetics: Partial<CosmeticEquip>, skinModel?: SkinModel) => void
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

      updateAccountById: (id, partial) =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) =>
            a.id === id ? { ...a, ...partial } : a
          )
          const active = nextAccounts.find((a) => a.id === state.activeAccountId)
          syncActiveAccountEverywhere(active, nextAccounts)
          return { accounts: nextAccounts }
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

      setEmoteWheelSlot: (slotIndex, emoteId) =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) => {
            if (a.id !== state.activeAccountId) return a
            const currentWheel = Array.isArray(a.cosmetics.emoteWheel) && a.cosmetics.emoteWheel.length === 8
              ? [...a.cosmetics.emoteWheel]
              : [...DEFAULT_EMOTE_WHEEL]
            const existingIdx = currentWheel.indexOf(emoteId)
            const idx = Math.max(0, Math.min(7, slotIndex))
            if (existingIdx >= 0 && existingIdx !== idx) {
              const prevTarget = currentWheel[idx]
              currentWheel[idx] = emoteId
              currentWheel[existingIdx] = prevTarget
            } else {
              currentWheel[idx] = emoteId
            }
            return { ...a, cosmetics: { ...a.cosmetics, emoteWheel: currentWheel } }
          })
          const active = nextAccounts.find((a) => a.id === state.activeAccountId)
          syncActiveAccountEverywhere(active, nextAccounts)
          return { accounts: nextAccounts }
        }),

      resetEmoteWheel: () =>
        set((state) => {
          const nextAccounts = state.accounts.map((a) =>
            a.id === state.activeAccountId
              ? { ...a, cosmetics: { ...a.cosmetics, emoteWheel: [...DEFAULT_EMOTE_WHEEL] } }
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
        })),

      importLockerBundle: (bundle) =>
        set((state) => {
          const nextOutfits = Array.isArray(bundle.savedOutfits)
            ? bundle.savedOutfits.slice(0, 24)
            : state.savedOutfits
          const nextAccounts = state.accounts.map((a) =>
            a.id === state.activeAccountId
              ? {
                  ...a,
                  skinModel: bundle.skinModel ?? a.skinModel,
                  skinSourceName: bundle.skinSourceName ?? a.skinSourceName,
                  cosmetics: bundle.activeCosmetics
                    ? { ...a.cosmetics, ...bundle.activeCosmetics }
                    : a.cosmetics
                }
              : a
          )
          const active = nextAccounts.find((a) => a.id === state.activeAccountId)
          syncActiveAccountEverywhere(active, nextAccounts)
          return { savedOutfits: nextOutfits, accounts: nextAccounts }
        }),

      applyIngameCosmeticsSync: (cosmetics, skinModel) =>
        set((state) => ({
          accounts: state.accounts.map((a) =>
            a.id === state.activeAccountId
              ? {
                  ...a,
                  skinModel: skinModel ?? a.skinModel,
                  cosmetics: { ...a.cosmetics, ...cosmetics }
                }
              : a
          )
        }))
    }),
    {
      name: 'obsidian-auth-store-v2',
      storage: createJSONStorage(() => localStorage)
    }
  )
)
