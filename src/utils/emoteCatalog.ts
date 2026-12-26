import type { PlayerObject } from 'skinview3d'

export type EmoteCategory = 'danze' | 'fun' | 'acrobazie' | 'stile' | 'chill'

export interface EmoteCatalogItem {
  id: string
  name: string
  subtitle: string
  category: EmoteCategory
  accentColor: string
  looping: boolean
  durationMs: number
  iconKey: string
}

export type AnimationPackId = 'default' | 'mage' | 'ninja' | 'knight' | 'cyber' | 'phantom'

export interface AnimationPackItem {
  id: AnimationPackId
  name: string
  tagline: string
  description: string
  accentColor: string
  highlights: string[]
}

export interface TrailCatalogItem {
  id: string
  name: string
  subtitle: string
  primaryColor: string
  secondaryColor: string
  rarity: string
}

export interface KillEffectCatalogItem {
  id: string
  name: string
  subtitle: string
  accentColor: string
  secondaryColor: string
  rarity: string
}

export const TRAIL_CATALOG: TrailCatalogItem[] = [
  { id: 'trail-liquid-obsidian', name: 'Nastro Ossidiana Liquida', subtitle: 'Scia a nastro fluida viola & ametista iridescente', primaryColor: '#9333EA', secondaryColor: '#E879F9', rarity: 'Leggendario' },
  { id: 'trail-aurora-cyan', name: 'Nastro Aurora Ciano', subtitle: 'Seta luminosa ciano-viola a doppia onda', primaryColor: '#22D3EE', secondaryColor: '#818CF8', rarity: 'Epico' },
  { id: 'trail-crimson-silk', name: 'Nastro Seta Cremisi', subtitle: 'Flusso scarlatto ad alta scia dinamica', primaryColor: '#F43F5E', secondaryColor: '#FB923C', rarity: 'Epico' },
  { id: 'trail-golden-solar', name: 'Nastro Oro Solare', subtitle: 'Seta dorata celeste con nucleo brillante', primaryColor: '#F59E0B', secondaryColor: '#FEF08A', rarity: 'Epico' },
  { id: 'trail-sculk-soul', name: 'Nastro Anima Sculk', subtitle: 'Energia bioluminescente Deep Dark verdeacqua', primaryColor: '#14B8A6', secondaryColor: '#22D3EE', rarity: 'Leggendario' },
  { id: 'trail-chroma-prism', name: 'Nastro Prisma RGB', subtitle: 'Spettro arcobaleno fluido continuo a 60fps', primaryColor: '#A855F7', secondaryColor: '#06B6D4', rarity: 'Mitico' },
  { id: 'trail-sakura-petals', name: 'Scia Petali Sakura', subtitle: 'Vortice di petali rosa ciliegio e seta luminosa', primaryColor: '#F472B6', secondaryColor: '#FBCFE8', rarity: 'Leggendario' },
  { id: 'trail-lightning-arc', name: 'Arco Elettrico Neon', subtitle: 'Scintille e scariche ciano-viola ad alta tensione', primaryColor: '#38BDF8', secondaryColor: '#C084FC', rarity: 'Mitico' }
]

export const KILL_EFFECT_CATALOG: KillEffectCatalogItem[] = [
  { id: 'kill-obsidian-shatter', name: 'Tempesta Ossidiana', subtitle: 'Schegge 3D di cristallo + onda d urto viola su kill player/mob', accentColor: '#A855F7', secondaryColor: '#E879F9', rarity: 'Leggendario' },
  { id: 'kill-lightning-strike', name: 'Fulmine Celeste', subtitle: 'Saetta al plasma dal cielo con anello elettrico all impatto', accentColor: '#38BDF8', secondaryColor: '#BAE6FD', rarity: 'Mitico' },
  { id: 'kill-soul-ascension', name: 'Ascensione Spettrale', subtitle: 'Tre nastri spirituali ad elica che salgono verso il cielo', accentColor: '#2DD4BF', secondaryColor: '#C084FC', rarity: 'Leggendario' },
  { id: 'kill-crimson-nova', name: 'Supernova Cremisi', subtitle: 'Esplosione di lame rubino & onda radiale infuocata', accentColor: '#F43F5E', secondaryColor: '#FB923C', rarity: 'Epico' },
  { id: 'kill-sakura-vortex', name: 'Vortice Sakura', subtitle: 'Tornado ascendente di petali e cristalli rosa-viola', accentColor: '#F472B6', secondaryColor: '#FBCFE8', rarity: 'Epico' }
]

export const DEFAULT_EMOTE_WHEEL: string[] = [
  'take_the_l',
  'floss',
  'griddy',
  'billy_bounce',
  'infinite_dab',
  'gangnam_style',
  'orange_justice',
  'backflip'
]

export const EMOTE_CATALOG: EmoteCatalogItem[] = [
  { id: 'meditate', name: 'Levita Ossidiana', subtitle: 'Fluttuazione zen & cristalli', category: 'chill', accentColor: '#C084FC', looping: true, durationMs: 60000, iconKey: 'levitate' },
  { id: 'take_the_l', name: 'L Dance (Take the L)', subtitle: 'L netta alla fronte & calci 0.8s', category: 'danze', accentColor: '#EC4899', looping: true, durationMs: 60000, iconKey: 'takel' },
  { id: 'floss', name: 'Floss', subtitle: 'Oscillazione fianchi & braccia 4-beat', category: 'danze', accentColor: '#38BDF8', looping: true, durationMs: 60000, iconKey: 'floss' },
  { id: 'wave', name: 'Saluto', subtitle: 'Braccio alzato & cenno amichevole', category: 'stile', accentColor: '#A855F7', looping: false, durationMs: 2600, iconKey: 'wave' },
  { id: 'victory_dance', name: 'Ballo Vittoria', subtitle: 'Groove festoso con braccia su', category: 'danze', accentColor: '#22D3EE', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'backflip', name: 'Salto Indietro', subtitle: 'Capriola aerea 360 gradi', category: 'acrobazie', accentColor: '#F472B6', looping: false, durationMs: 1400, iconKey: 'flip' },
  { id: 'frontflip', name: 'Capriola Avanti', subtitle: 'Rovesciata atletica in avanti', category: 'acrobazie', accentColor: '#FB7185', looping: false, durationMs: 1350, iconKey: 'flip' },
  { id: 'dab', name: 'Dab', subtitle: 'Posa iconica rapida e pulita', category: 'fun', accentColor: '#FACC15', looping: false, durationMs: 2100, iconKey: 'dab' },
  { id: 'griddy', name: 'Griddy', subtitle: 'Passo scivolato con gomiti ritmici', category: 'danze', accentColor: '#A78BFA', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 'orange_justice', name: 'Orange Justice', subtitle: 'Braccia incrociate & ginocchia scatenate', category: 'danze', accentColor: '#FB923C', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'default_dance', name: 'Classic Groove', subtitle: 'Battito mani & passo iconico', category: 'danze', accentColor: '#4ADE80', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'moonwalk', name: 'Moonwalk', subtitle: 'Camminata scivolata all indietro', category: 'danze', accentColor: '#60A5FA', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 'breakdance', name: 'Windmill', subtitle: 'Rotazione busto & stile b-boy', category: 'acrobazie', accentColor: '#38BDF8', looping: true, durationMs: 60000, iconKey: 'flip' },
  { id: 'bow', name: 'Inchino Reale', subtitle: 'Saluto nobile con rispetto', category: 'stile', accentColor: '#34D399', looping: false, durationMs: 2400, iconKey: 'bow' },
  { id: 'hype_clap', name: 'Applauso Hype', subtitle: 'Applausi energici a ritmo', category: 'fun', accentColor: '#FB923C', looping: true, durationMs: 60000, iconKey: 'clap' },
  { id: 'salute', name: 'Saluto Militare', subtitle: 'Scatto d attenti & mano alla visiera', category: 'stile', accentColor: '#94A3B8', looping: false, durationMs: 2400, iconKey: 'combat' },
  { id: 'facepalm', name: 'Facepalm', subtitle: 'Mano in fronte incredulo', category: 'fun', accentColor: '#F87171', looping: false, durationMs: 2500, iconKey: 'wave' },
  { id: 'shrug', name: 'Spallucce', subtitle: 'Braccia larghe & testa inclinata', category: 'fun', accentColor: '#CBD5E1', looping: false, durationMs: 2300, iconKey: 'wave' },
  { id: 'pushups', name: 'Flessioni', subtitle: 'Serie rapida di piegamenti a terra', category: 'acrobazie', accentColor: '#2DD4BF', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 'jumping_jacks', name: 'Jumping Jacks', subtitle: 'Saltelli fitness coordinati', category: 'acrobazie', accentColor: '#34D399', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 't_pose', name: 'T-Pose', subtitle: 'Dominazione assoluta immobile', category: 'fun', accentColor: '#E879F9', looping: true, durationMs: 60000, iconKey: 'star' },
  { id: 'sit_chill', name: 'Relax Seduto', subtitle: 'Seduto comodo in sospensione', category: 'chill', accentColor: '#818CF8', looping: true, durationMs: 60000, iconKey: 'chill' },
  { id: 'sleep_nap', name: 'Riposino', subtitle: 'Pisolino flottante ad occhi chiusi', category: 'chill', accentColor: '#64748B', looping: true, durationMs: 60000, iconKey: 'chill' },
  { id: 'air_guitar', name: 'Air Guitar', subtitle: 'Assolo rock scatenato', category: 'fun', accentColor: '#F43F5E', looping: true, durationMs: 60000, iconKey: 'hype' },
  { id: 'dj_scratch', name: 'DJ Scratch', subtitle: 'Mix alla console con cuffie', category: 'danze', accentColor: '#22D3EE', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'boxing_shadow', name: 'Shadow Box', subtitle: 'Combinazione jab e ganci rapidi', category: 'stile', accentColor: '#EF4444', looping: true, durationMs: 60000, iconKey: 'combat' },
  { id: 'sword_flourish', name: 'Scherma Pro', subtitle: 'Roteamento spada da maestro', category: 'stile', accentColor: '#C084FC', looping: false, durationMs: 2400, iconKey: 'combat' },
  { id: 'arcane_charge', name: 'Carica Arcana', subtitle: 'Concentrazione mana & levitazione', category: 'chill', accentColor: '#8B5CF6', looping: true, durationMs: 60000, iconKey: 'magic' },
  { id: 'robot_dance', name: 'Robot Dance', subtitle: 'Movimenti meccanici a scatti', category: 'danze', accentColor: '#06B6D4', looping: true, durationMs: 60000, iconKey: 'star' },
  { id: 'cheer_jump', name: 'Esultanza', subtitle: 'Salti di gioia con braccia al cielo', category: 'acrobazie', accentColor: '#FBBF24', looping: true, durationMs: 60000, iconKey: 'hype' },
  { id: 'electro_shuffle', name: 'Electro Shuffle', subtitle: 'Passo incrociato techno ad alta energia', category: 'danze', accentColor: '#22D3EE', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'renegade', name: 'Renegade', subtitle: 'Coreografia virale braccia & wave', category: 'danze', accentColor: '#F472B6', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'hype_whip', name: 'Hype Whip', subtitle: 'Slancio alternato con rimbalzo rapido', category: 'danze', accentColor: '#FB923C', looping: true, durationMs: 60000, iconKey: 'hype' },
  { id: 'get_sturdy', name: 'Get Sturdy', subtitle: 'Bounce urbano ginocchia & braccia basse', category: 'danze', accentColor: '#A855F7', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 'waltz_spin', name: 'Royal Spin', subtitle: 'Piroetta elegante a 360 gradi', category: 'danze', accentColor: '#FACC15', looping: true, durationMs: 60000, iconKey: 'bow' },
  { id: 'salsa_groove', name: 'Salsa Groove', subtitle: 'Passi latini & oscillazione spalle', category: 'danze', accentColor: '#F43F5E', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'robot_lock', name: 'Cyber Pop-Lock', subtitle: 'Freeze meccanici e wave elettriche', category: 'danze', accentColor: '#38BDF8', looping: true, durationMs: 60000, iconKey: 'star' },
  { id: 'obsidian_throne', name: 'Obsidian Throne', subtitle: 'Posa sovrana sospesa con braccia aperte', category: 'stile', accentColor: '#C084FC', looping: true, durationMs: 60000, iconKey: 'levitate' },
  { id: 'shuffle_glide', name: 'Shuffle Glide', subtitle: 'Scivolata fluida laterale stile club', category: 'danze', accentColor: '#34D399', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 'samba_wave', name: 'Samba Wave', subtitle: 'Ritmo brasiliano fluido e festoso', category: 'danze', accentColor: '#FDE047', looping: true, durationMs: 60000, iconKey: 'hype' },
  { id: 'billy_bounce', name: 'Billy Bounce', subtitle: 'Mani dietro la testa & ginocchia alte', category: 'danze', accentColor: '#A855F7', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'infinite_dab', name: 'Infinite Dab', subtitle: 'Doppio dab rapidissimo alternato 0.9s', category: 'danze', accentColor: '#FACC15', looping: true, durationMs: 60000, iconKey: 'dab' },
  { id: 'gangnam_style', name: 'Gangnam Style', subtitle: 'Passo a cavallo & mani incrociate', category: 'danze', accentColor: '#38BDF8', looping: true, durationMs: 60000, iconKey: 'hype' },
  { id: 'hype_dance', name: 'Hype', subtitle: 'Rimbalzo energico & spinte al petto', category: 'danze', accentColor: '#F43F5E', looping: true, durationMs: 60000, iconKey: 'hype' },
  { id: 'squat_kick', name: 'Squat Kick', subtitle: 'Calci cosacchi rapidi in accosciata', category: 'acrobazie', accentColor: '#EF4444', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 'naruto_run', name: 'Naruto Run', subtitle: 'Corsa shinobi con braccia indietro', category: 'acrobazie', accentColor: '#06B6D4', looping: true, durationMs: 60000, iconKey: 'sport' },
  { id: 'head_spin', name: 'Head Spin', subtitle: 'Rotazione continua invertita b-boy', category: 'acrobazie', accentColor: '#C084FC', looping: true, durationMs: 60000, iconKey: 'flip' },
  { id: 'laughing', name: 'Laughing', subtitle: 'Risata incontrollabile piegato in due', category: 'fun', accentColor: '#FB923C', looping: true, durationMs: 60000, iconKey: 'clap' },
  { id: 'disco_fever', name: 'Disco Fever', subtitle: 'Punta cielo e terra con fianchi groovy', category: 'danze', accentColor: '#E879F9', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'fresh_dance', name: 'Fresh', subtitle: 'Groove spalle & oscillazione fluida', category: 'danze', accentColor: '#34D399', looping: true, durationMs: 60000, iconKey: 'dance' },
  { id: 'blow_kiss', name: 'Blow Kiss', subtitle: 'Bacio inviato con elegante slancio', category: 'stile', accentColor: '#F472B6', looping: false, durationMs: 2400, iconKey: 'wave' },
  { id: 'make_it_rain', name: 'Make It Rain', subtitle: 'Pioggia di banconote rapida', category: 'stile', accentColor: '#10B981', looping: true, durationMs: 60000, iconKey: 'star' }
]

export const ANIMATION_PACK_CATALOG: AnimationPackItem[] = [
  {
    id: 'default',
    name: 'Vanilla Classico',
    tagline: 'Animazioni standard Minecraft',
    description: 'Movimenti originali di Minecraft senza modifiche a camminata, corsa o attacco.',
    accentColor: '#94A3B8',
    highlights: ['Idle standard', 'Corsa originale', 'Zero alterazioni']
  },
  {
    id: 'mage',
    name: 'Mago / Arcano',
    tagline: 'Levitazione & incantesimi fluidi',
    description: 'Fluttua dolcemente sopra il suolo, scivola in sprint e lancia incantesimi con entrambe le mani.',
    accentColor: '#A855F7',
    highlights: ['Levitazione in idle & camminata', 'Glide aereo in sprint', 'Dual-cast in attacco']
  },
  {
    id: 'ninja',
    name: 'Ninja / Shinobi',
    tagline: 'Sprint Naruto & guardia furtiva',
    description: 'Posa bassa da combattimento, corsa inclinata con braccia indietro stile shinobi e fendenti rapidi.',
    accentColor: '#22D3EE',
    highlights: ['Guardia furtiva', 'Corsa shinobi braccia dietro', 'Slash diagonale rapido']
  },
  {
    id: 'knight',
    name: 'Cavaliere Reale',
    tagline: 'Portamento fiero & fendente pesante',
    description: 'Marcia solenne con braccio destro in guardia armata e colpi dall alto potenti.',
    accentColor: '#F59E0B',
    highlights: ['Postura eroica', 'Marcia pesante', 'Fendente verticale']
  },
  {
    id: 'cyber',
    name: 'Cyber / Parkour',
    tagline: 'Slancio atletico & sprint aggressivo',
    description: 'Rimbalzo ritmico in idle, corsa ad alta inclinazione con ginocchia alte e salti acrobatici.',
    accentColor: '#10B981',
    highlights: ['Bounce energetico', 'Corsa parkour veloce', 'Salto vault raccolto']
  },
  {
    id: 'phantom',
    name: 'Spettro / Phantom',
    tagline: 'Deriva spettrale senza peso',
    description: 'Sospensione eterea stile fantasma, gambe trascinate all indietro e artigli protesi in attacco.',
    accentColor: '#C084FC',
    highlights: ['Fluttuazione spettrale', 'Deriva oscillante', 'Artigli protesi']
  }
]

export function resetPlayerPoseForPreview(player: PlayerObject): void {
  player.position.set(0, 0, 0)
  player.rotation.set(0, 0, 0)
  player.skin.position.set(0, 8, 0)
  player.skin.rotation.set(0, 0, 0)
  player.cape.position.set(0, 8, -2)
  player.skin.head.rotation.set(0, 0, 0)
  player.skin.body.rotation.set(0, 0, 0)
  player.skin.rightArm.rotation.set(0, 0, 0)
  player.skin.leftArm.rotation.set(0, 0, 0)
  player.skin.rightLeg.rotation.set(0, 0, 0)
  player.skin.leftLeg.rotation.set(0, 0, 0)
}

export function applyEmotePoseToSkinViewer(player: PlayerObject, emoteId: string, sec: number): void {
  resetPlayerPoseForPreview(player)
  const s = player.skin

  switch (emoteId) {
    case 'take_the_l': {
      const omega = sec * (Math.PI / 0.4)
      const step = Math.sin(omega)
      const hop = Math.pow(Math.abs(step), 0.72)
      const kickR = Math.pow(Math.max(0, step), 1.05)
      const kickL = Math.pow(Math.max(0, -step), 1.05)
      player.position.y = hop * 2.55
      player.position.x = -step * 1.1
      player.rotation.x = -0.10 - hop * 0.04
      player.rotation.z = step * 0.19
      player.rotation.y = step * 0.12
      s.head.rotation.x = -0.05 + hop * 0.08
      s.head.rotation.y = -step * 0.12
      s.head.rotation.z = -step * 0.16
      s.rightArm.rotation.x = -2.28
      s.rightArm.rotation.y = -0.35
      s.rightArm.rotation.z = -0.62 + player.rotation.z * 0.25
      s.leftArm.rotation.x = -0.68 - hop * 0.06
      s.leftArm.rotation.y = 0.42
      s.leftArm.rotation.z = 0.78
      s.rightLeg.rotation.x = -kickR * 1.18 + kickL * 0.22
      s.rightLeg.rotation.y = kickR * 0.28
      s.rightLeg.rotation.z = -0.14 - kickR * 0.42
      s.leftLeg.rotation.x = -kickL * 1.18 + kickR * 0.22
      s.leftLeg.rotation.y = -kickL * 0.28
      s.leftLeg.rotation.z = 0.14 + kickL * 0.42
      break
    }
    case 'wave': {
      const wv = Math.sin(sec * 8.5)
      s.rightArm.rotation.x = -2.45
      s.rightArm.rotation.z = -0.25 - wv * 0.38
      s.leftArm.rotation.z = 0.14
      s.head.rotation.z = 0.14 - wv * 0.06
      player.rotation.z = 0.05
      break
    }
    case 'victory_dance': {
      const beat = Math.sin(sec * 7.2)
      player.position.y = Math.abs(beat) * 1.4
      player.rotation.z = Math.sin(sec * 3.6) * 0.12
      s.head.rotation.x = -0.12 + beat * 0.12
      s.rightArm.rotation.x = -1.9 + beat * 0.65
      s.rightArm.rotation.z = -0.55 - Math.cos(sec * 7.2) * 0.25
      s.leftArm.rotation.x = -1.9 - beat * 0.65
      s.leftArm.rotation.z = 0.55 + Math.cos(sec * 7.2) * 0.25
      s.rightLeg.rotation.x = beat * 0.35
      s.leftLeg.rotation.x = -beat * 0.35
      break
    }
    case 'backflip': {
      const p = (sec % 1.4) / 1.4
      if (p < 0.18) {
        const c = p / 0.18
        player.rotation.x = 0.32 * c
        player.position.y = -1.6 * c
      } else if (p < 0.85) {
        const ap = (p - 0.18) / 0.67
        player.position.y = Math.sin(ap * Math.PI) * 8.0
        player.rotation.x = -ap * Math.PI * 2.0
        s.rightLeg.rotation.x = -0.75
        s.leftLeg.rotation.x = -0.75
      }
      break
    }
    case 'frontflip': {
      const p = (sec % 1.35) / 1.35
      if (p > 0.15 && p < 0.86) {
        const ap = (p - 0.15) / 0.71
        player.position.y = Math.sin(ap * Math.PI) * 7.5
        player.rotation.x = ap * Math.PI * 2.0
        s.rightLeg.rotation.x = -0.75
        s.leftLeg.rotation.x = -0.75
      }
      break
    }
    case 'dab': {
      s.head.rotation.x = 0.45
      s.head.rotation.y = 0.42
      s.rightArm.rotation.x = -1.25
      s.rightArm.rotation.y = 0.82
      s.leftArm.rotation.x = -1.95
      s.leftArm.rotation.z = 1.2
      break
    }
    case 'floss': {
      // Continuous unbroken figure-8 pendulum (zero discontinuities)
      const omega = sec * 8.2
      const hip = Math.sin(omega)
      const weave = Math.cos(omega)
      player.position.x = hip * 1.55
      player.position.y = -0.55 + Math.abs(hip) * 0.55
      player.rotation.x = 0.04 * weave
      player.rotation.y = -hip * 0.16
      player.rotation.z = -hip * 0.22
      s.head.rotation.x = -0.04 * weave
      s.head.rotation.y = hip * 0.14
      s.head.rotation.z = hip * 0.14
      const sweep = -hip * 0.88
      const depth = -0.48 * weave
      s.rightArm.rotation.x = depth - 0.08 * hip
      s.leftArm.rotation.x = depth + 0.08 * hip
      s.rightArm.rotation.y = -0.12 * weave
      s.leftArm.rotation.y = 0.12 * weave
      s.rightArm.rotation.z = -0.16 - sweep
      s.leftArm.rotation.z = 0.16 - sweep
      s.rightLeg.rotation.x = 0.07 * weave
      s.leftLeg.rotation.x = -0.07 * weave
      s.rightLeg.rotation.z = -0.16 + hip * 0.20
      s.leftLeg.rotation.z = 0.16 + hip * 0.20
      break
    }
    case 'griddy': {
      const walk = Math.sin(sec * 8.0)
      const armCycle = Math.sin(sec * 4.0)
      player.position.y = Math.abs(walk) * 1.4
      player.rotation.x = 0.18
      s.rightArm.rotation.x = armCycle > 0 ? -1.45 : 0.75
      s.leftArm.rotation.x = armCycle > 0 ? 0.75 : -1.45
      s.rightLeg.rotation.x = walk * 0.78
      s.leftLeg.rotation.x = -walk * 0.78
      break
    }
    case 'orange_justice': {
      const p = sec * 8.6
      const armSwing = Math.sin(p)
      const knee = Math.abs(Math.cos(p * 0.5))
      player.position.y = knee * 1.5
      player.rotation.x = 0.14
      s.rightArm.rotation.x = -1.15 + armSwing * 0.95
      s.leftArm.rotation.x = -1.15 - armSwing * 0.95
      s.rightLeg.rotation.x = -knee * 0.42
      s.leftLeg.rotation.x = knee * 0.38
      break
    }
    case 'default_dance': {
      const beat = sec * 6.5
      const st = Math.sin(beat)
      const clap = Math.max(0, Math.cos(beat * 2.0))
      player.position.y = Math.abs(st) * 1.1
      player.rotation.y = st * 0.25
      s.rightArm.rotation.x = -1.25 + clap * 0.2
      s.leftArm.rotation.x = -1.25 + clap * 0.2
      s.rightArm.rotation.z = -0.35
      s.leftArm.rotation.z = 0.35
      s.rightLeg.rotation.x = st * 0.42
      s.leftLeg.rotation.x = -st * 0.42
      break
    }
    case 'moonwalk': {
      const gl = Math.sin(sec * 5.2)
      player.rotation.x = -0.12
      s.head.rotation.x = 0.2
      s.rightArm.rotation.x = gl * 0.55
      s.leftArm.rotation.x = -gl * 0.55
      s.rightLeg.rotation.x = -gl * 0.72
      s.leftLeg.rotation.x = gl * 0.72
      break
    }
    case 'breakdance': {
      const spin = sec * 5.2
      player.rotation.y = spin
      s.rightArm.rotation.x = -1.55 + Math.sin(spin) * 0.6
      s.leftArm.rotation.x = -1.55 - Math.sin(spin) * 0.6
      s.rightArm.rotation.z = -0.95
      s.leftArm.rotation.z = 0.95
      s.rightLeg.rotation.x = Math.sin(sec * 8.0) * 0.65
      s.leftLeg.rotation.x = -Math.sin(sec * 8.0) * 0.65
      break
    }
    case 'meditate': {
      player.position.y = 4.0 + Math.sin(sec * 2.4) * 1.2
      s.rightArm.rotation.x = -1.05
      s.leftArm.rotation.x = -1.05
      s.rightArm.rotation.y = -0.52
      s.leftArm.rotation.y = 0.52
      s.rightLeg.rotation.x = -1.05
      s.leftLeg.rotation.x = -1.05
      s.rightLeg.rotation.z = -0.55
      s.leftLeg.rotation.z = 0.55
      break
    }
    case 'bow': {
      const p = 0.5 + 0.5 * Math.sin(sec * 2.6)
      player.rotation.x = 0.52 * p
      s.head.rotation.x = 0.35 * p
      s.rightArm.rotation.x = -0.95 * p
      s.leftArm.rotation.x = 0.35 * p
      break
    }
    case 'hype_clap': {
      const clap = Math.abs(Math.sin(sec * 9.5))
      player.position.y = clap * 0.9
      s.rightArm.rotation.x = -1.18
      s.leftArm.rotation.x = -1.18
      s.rightArm.rotation.y = -0.55 + clap * 0.32
      s.leftArm.rotation.y = 0.55 - clap * 0.32
      break
    }
    case 'salute': {
      s.rightArm.rotation.x = -2.25
      s.rightArm.rotation.y = -0.45
      s.leftArm.rotation.z = 0.12
      break
    }
    case 'facepalm': {
      s.head.rotation.x = 0.35
      s.rightArm.rotation.x = -2.05
      s.rightArm.rotation.y = -0.42
      break
    }
    case 'shrug': {
      const w = 0.6 + 0.4 * Math.sin(sec * 2.8)
      s.head.rotation.z = 0.22 * w
      s.rightArm.rotation.x = -0.68 * w
      s.leftArm.rotation.x = -0.68 * w
      s.rightArm.rotation.z = -0.82 * w
      s.leftArm.rotation.z = 0.82 * w
      break
    }
    case 'pushups': {
      const rep = 0.5 + 0.5 * Math.sin(sec * 5.4)
      player.position.y = -6.0 - rep * 2.2
      player.rotation.x = 1.25
      s.head.rotation.x = -0.55
      s.rightArm.rotation.x = -1.35 - rep * 0.45
      s.leftArm.rotation.x = -1.35 - rep * 0.45
      break
    }
    case 'jumping_jacks': {
      const j = 0.5 + 0.5 * Math.sin(sec * 7.5)
      player.position.y = j * 3.0
      s.rightArm.rotation.z = -0.15 - j * 2.35
      s.leftArm.rotation.z = 0.15 + j * 2.35
      s.rightLeg.rotation.z = -j * 0.48
      s.leftLeg.rotation.z = j * 0.48
      break
    }
    case 't_pose': {
      s.rightArm.rotation.z = -1.54
      s.leftArm.rotation.z = 1.54
      break
    }
    case 'sit_chill': {
      player.position.y = -5.5 + Math.sin(sec * 2.0) * 0.3
      s.rightArm.rotation.x = -0.48
      s.leftArm.rotation.x = -0.48
      s.rightLeg.rotation.x = -1.42
      s.leftLeg.rotation.x = -1.42
      break
    }
    case 'sleep_nap': {
      player.position.y = -8.0
      player.rotation.x = 1.45
      s.head.rotation.z = 0.26
      s.rightArm.rotation.x = -0.55
      s.leftArm.rotation.x = -0.35
      break
    }
    case 'air_guitar': {
      const strum = Math.sin(sec * 14.0)
      const rock = Math.sin(sec * 4.5)
      player.rotation.z = rock * 0.14
      s.head.rotation.x = rock * 0.25
      s.rightArm.rotation.x = -0.95 + strum * 0.45
      s.leftArm.rotation.x = -1.35
      s.leftArm.rotation.z = 0.42
      break
    }
    case 'dj_scratch': {
      const scr = Math.sin(sec * 12.0)
      const bob = Math.abs(Math.sin(sec * 6.0))
      player.position.y = bob * 0.8
      s.head.rotation.z = 0.24
      s.leftArm.rotation.x = -1.55
      s.rightArm.rotation.x = -0.95 + scr * 0.28
      break
    }
    case 'boxing_shadow': {
      const punch = Math.sin(sec * 11.0)
      player.rotation.y = punch * 0.35
      s.rightArm.rotation.x = -1.55 - Math.max(0, punch) * 0.45
      s.leftArm.rotation.x = -1.55 - Math.max(0, -punch) * 0.45
      s.rightLeg.rotation.x = 0.24
      s.leftLeg.rotation.x = -0.24
      break
    }
    case 'sword_flourish': {
      player.rotation.y = sec * 2.8
      s.rightArm.rotation.x = -1.85 + Math.sin(sec * 5.6) * 0.7
      s.rightArm.rotation.z = -0.55
      s.leftArm.rotation.z = 0.45
      break
    }
    case 'arcane_charge': {
      const pulse = Math.sin(sec * 5.0)
      player.position.y = 2.8 + pulse * 0.9
      s.head.rotation.x = -0.26
      s.rightArm.rotation.x = -1.95 + pulse * 0.12
      s.leftArm.rotation.x = -1.95 - pulse * 0.12
      s.rightArm.rotation.z = -0.52
      s.leftArm.rotation.z = 0.52
      break
    }
    case 'robot_dance': {
      const step = Math.floor(sec * 3.5)
      const ph = step * 1.7
      s.head.rotation.y = Math.sin(ph) * 0.45
      player.rotation.y = Math.cos(ph) * 0.22
      s.rightArm.rotation.x = step % 2 === 0 ? -1.57 : -0.45
      s.leftArm.rotation.x = step % 2 === 1 ? -1.57 : -0.45
      break
    }
    case 'cheer_jump': {
      const jmp = Math.abs(Math.sin(sec * 5.8))
      player.position.y = jmp * 4.2
      s.rightArm.rotation.x = -2.75 + Math.sin(sec * 11.6) * 0.25
      s.leftArm.rotation.x = -2.75 - Math.sin(sec * 11.6) * 0.25
      s.rightLeg.rotation.x = jmp * 0.32
      s.leftLeg.rotation.x = jmp * 0.32
      break
    }
    case 'electro_shuffle':
    case 'shuffle_glide': {
      const w = Math.sin(sec * 7.6)
      const c = Math.cos(sec * 7.6)
      player.rotation.y = w * 0.24
      player.position.y = Math.abs(c) * 1.2
      s.rightArm.rotation.x = -0.6 + w * 0.85
      s.leftArm.rotation.x = -0.6 - w * 0.85
      s.rightLeg.rotation.x = w * 0.58
      s.leftLeg.rotation.x = -w * 0.58
      break
    }
    case 'renegade':
    case 'hype_whip': {
      const b = Math.sin(sec * 7.0)
      player.position.y = Math.abs(b) * 1.6
      s.rightArm.rotation.x = -1.55 + b * 0.85
      s.leftArm.rotation.x = -1.35 - b * 0.85
      s.rightLeg.rotation.x = b * 0.32
      s.leftLeg.rotation.x = -b * 0.32
      break
    }
    case 'get_sturdy': {
      const b = Math.sin(sec * 7.4)
      player.position.y = -Math.abs(Math.cos(sec * 7.4)) * 1.3
      player.rotation.x = 0.18
      s.rightArm.rotation.x = -0.85 + b * 0.72
      s.leftArm.rotation.x = -0.85 - b * 0.72
      s.rightLeg.rotation.x = b * 0.45
      s.leftLeg.rotation.x = -b * 0.45
      break
    }
    case 'waltz_spin': {
      player.rotation.y = sec * 3.1
      s.rightArm.rotation.z = -0.85
      s.leftArm.rotation.z = 0.85
      s.rightArm.rotation.x = -1.2
      s.leftArm.rotation.x = -1.2
      break
    }
    case 'salsa_groove':
    case 'samba_wave': {
      const s0 = Math.sin(sec * 7.2)
      player.rotation.y = s0 * 0.32
      s.rightArm.rotation.x = -1.6 + Math.cos(sec * 7.2) * 0.38
      s.leftArm.rotation.x = -1.6 - Math.cos(sec * 7.2) * 0.38
      s.rightLeg.rotation.x = s0 * 0.38
      s.leftLeg.rotation.x = -s0 * 0.38
      break
    }
    case 'robot_lock': {
      const idx = Math.floor(sec * 3.5) % 4
      s.rightArm.rotation.x = idx === 0 ? -1.57 : idx === 1 ? -0.45 : -2.1
      s.leftArm.rotation.x = idx === 1 ? -1.57 : idx === 2 ? -0.45 : -1.1
      s.head.rotation.y = idx === 1 ? 0.3 : idx === 3 ? -0.3 : 0
      break
    }
    case 'obsidian_throne': {
      player.position.y = 3.6 + Math.sin(sec * 2.2) * 1.1
      s.rightArm.rotation.z = -0.85
      s.leftArm.rotation.z = 0.85
      s.rightArm.rotation.x = -0.45
      s.leftArm.rotation.x = -0.45
      s.rightLeg.rotation.x = -0.42
      s.leftLeg.rotation.x = -0.18
      break
    }
    case 'billy_bounce': {
      const b = Math.sin(sec * 7.8)
      player.position.y = Math.abs(b) * 1.85
      player.rotation.z = -b * 0.16
      s.head.rotation.z = b * 0.14
      s.rightArm.rotation.x = -2.35
      s.rightArm.rotation.z = -0.72
      s.leftArm.rotation.x = -2.35
      s.leftArm.rotation.z = 0.72
      s.rightLeg.rotation.x = -Math.max(0, b) * 0.92
      s.leftLeg.rotation.x = -Math.max(0, -b) * 0.92
      break
    }
    case 'infinite_dab': {
      const right = Math.sin(sec * (Math.PI / 0.45)) >= 0
      player.rotation.y = right ? 0.32 : -0.32
      s.head.rotation.x = 0.48
      s.head.rotation.y = right ? 0.52 : -0.52
      s.rightArm.rotation.x = right ? -1.45 : -2.05
      s.rightArm.rotation.z = right ? 0.45 : -1.15
      s.leftArm.rotation.x = right ? -2.05 : -1.45
      s.leftArm.rotation.z = right ? 1.15 : -0.45
      break
    }
    case 'gangnam_style': {
      const hop = Math.abs(Math.sin(sec * (Math.PI / 0.45)))
      const pump = Math.sin(sec * (Math.PI / 0.225))
      player.position.y = hop * 2.1
      player.rotation.x = 0.12
      s.rightArm.rotation.x = -1.15 + pump * 0.25
      s.rightArm.rotation.y = -0.72
      s.leftArm.rotation.x = -1.05 + pump * 0.25
      s.leftArm.rotation.y = 0.72
      s.rightLeg.rotation.z = -0.34
      s.leftLeg.rotation.z = 0.34
      s.rightLeg.rotation.x = -0.28 * hop
      s.leftLeg.rotation.x = -0.28 * hop
      break
    }
    case 'hype_dance': {
      const b = Math.sin(sec * 8.4)
      player.position.y = Math.abs(b) * 2.0
      player.rotation.x = 0.22
      s.head.rotation.x = -0.15
      s.rightArm.rotation.x = -1.25 + b * 0.65
      s.rightArm.rotation.y = -0.52
      s.leftArm.rotation.x = -1.25 - b * 0.65
      s.leftArm.rotation.y = 0.52
      s.rightLeg.rotation.x = -Math.max(0, b) * 0.95
      s.leftLeg.rotation.x = -Math.max(0, -b) * 0.95
      break
    }
    case 'squat_kick': {
      const k = Math.sin(sec * 9.0)
      player.position.y = -5.6 + Math.abs(k) * 0.8
      player.rotation.x = 0.18
      s.rightArm.rotation.z = -1.15
      s.leftArm.rotation.z = 1.15
      s.rightLeg.rotation.x = -Math.max(0, k) * 1.48 - 0.32
      s.leftLeg.rotation.x = -Math.max(0, -k) * 1.48 - 0.32
      break
    }
    case 'naruto_run': {
      const stride = Math.sin(sec * 13.0)
      player.position.y = Math.abs(stride) * 0.9
      player.rotation.x = 0.62
      s.head.rotation.x = -0.52
      s.rightArm.rotation.x = 1.28 + stride * 0.1
      s.leftArm.rotation.x = 1.28 - stride * 0.1
      s.rightLeg.rotation.x = stride * 1.15
      s.leftLeg.rotation.x = -stride * 1.15
      break
    }
    case 'head_spin': {
      player.position.y = 0.5
      player.rotation.x = Math.PI
      player.rotation.y = sec * 8.2
      s.rightArm.rotation.z = -0.95
      s.leftArm.rotation.z = 0.95
      s.rightLeg.rotation.z = -0.62
      s.leftLeg.rotation.z = 0.62
      break
    }
    case 'laughing': {
      const chuckle = Math.sin(sec * 12.0)
      player.rotation.x = 0.52 + chuckle * 0.18
      s.head.rotation.x = 0.36 - chuckle * 0.18
      s.rightArm.rotation.x = -0.95
      s.rightArm.rotation.y = -0.45
      s.leftArm.rotation.x = -0.95
      s.leftArm.rotation.y = 0.45
      break
    }
    case 'disco_fever': {
      const s0 = Math.sin(sec * 5.2)
      const highR = s0 >= 0
      player.rotation.z = -s0 * 0.18
      player.rotation.y = s0 * 0.25
      s.rightArm.rotation.x = highR ? -2.65 : -0.35
      s.rightArm.rotation.z = highR ? -0.55 : -0.22
      s.leftArm.rotation.x = highR ? -0.35 : -2.65
      s.leftArm.rotation.z = highR ? 0.22 : 0.55
      break
    }
    case 'fresh_dance': {
      const s0 = Math.sin(sec * 6.6)
      player.position.y = Math.abs(s0) * 1.4
      player.rotation.z = -s0 * 0.16
      s.head.rotation.z = s0 * 0.14
      s.rightArm.rotation.x = -0.82 + s0 * 0.55
      s.rightArm.rotation.z = -0.48
      s.leftArm.rotation.x = -0.82 - s0 * 0.55
      s.leftArm.rotation.z = 0.48
      s.rightLeg.rotation.x = s0 * 0.34
      s.leftLeg.rotation.x = -s0 * 0.34
      break
    }
    case 'blow_kiss': {
      const p = (sec % 2.4) / 1.4
      player.rotation.x = Math.min(1, p) * 0.18
      s.rightArm.rotation.x = p < 0.45 ? -2.18 : -1.55
      s.rightArm.rotation.y = p < 0.45 ? -0.38 : 0.05
      break
    }
    case 'make_it_rain': {
      const flick = Math.sin(sec * 11.5)
      s.leftArm.rotation.x = -1.15
      s.leftArm.rotation.y = 0.28
      s.rightArm.rotation.x = -1.35 + flick * 0.42
      player.rotation.y = flick * 0.08
      break
    }
  }
}

export function applyAnimPackPoseToSkinViewer(
  player: PlayerObject,
  packId: AnimationPackId,
  mode: 'walk' | 'run' | 'idle',
  sec: number
): void {
  resetPlayerPoseForPreview(player)
  const s = player.skin
  const isRun = mode === 'run'
  const isWalk = mode === 'walk'
  const moveW = mode === 'idle' ? 0 : isRun ? 1 : 0.65
  const freq = isRun ? 12.0 : 7.5
  const cyc = Math.sin(sec * freq)

  switch (packId) {
    case 'mage': {
      player.position.y = 2.4 + Math.sin(sec * 2.8) * 1.1
      player.rotation.x = moveW * (isRun ? 0.32 : 0.15)
      s.rightArm.rotation.x = -0.48 - moveW * 0.35 + Math.sin(sec * 1.8) * 0.12
      s.leftArm.rotation.x = -0.48 - moveW * 0.35 - Math.sin(sec * 1.8) * 0.12
      s.rightArm.rotation.z = -0.28 - moveW * 0.24
      s.leftArm.rotation.z = 0.28 + moveW * 0.24
      s.rightLeg.rotation.x = 0.28 * moveW + Math.sin(sec * 3.1) * 0.12
      s.leftLeg.rotation.x = 0.42 * moveW - Math.sin(sec * 3.1) * 0.12
      break
    }
    case 'ninja': {
      player.position.y = -1.2 * (1 - moveW * 0.3)
      player.rotation.x = isRun ? 0.45 : isWalk ? 0.2 : 0.16
      s.head.rotation.x = -player.rotation.x * 0.55
      if (isRun) {
        s.rightArm.rotation.x = 1.25 + cyc * 0.12
        s.leftArm.rotation.x = 1.25 - cyc * 0.12
        s.rightArm.rotation.z = -0.32
        s.leftArm.rotation.z = 0.32
      } else {
        s.rightArm.rotation.x = -0.78 - cyc * 0.45 * moveW
        s.leftArm.rotation.x = 0.35 + cyc * 0.45 * moveW
      }
      s.rightLeg.rotation.x = cyc * 1.05 * moveW
      s.leftLeg.rotation.x = -cyc * 1.05 * moveW
      break
    }
    case 'knight': {
      player.rotation.x = moveW * 0.09
      player.rotation.y = (1 - moveW) * 0.12
      s.rightArm.rotation.x = -0.72 + cyc * 0.48 * moveW
      s.rightArm.rotation.z = -0.24
      s.leftArm.rotation.x = -0.32 - cyc * 0.42 * moveW
      s.leftArm.rotation.z = 0.28
      s.rightLeg.rotation.x = cyc * 0.85 * moveW
      s.leftLeg.rotation.x = -cyc * 0.85 * moveW
      break
    }
    case 'cyber': {
      player.position.y = mode === 'idle' ? Math.abs(Math.sin(sec * 5.2)) * 0.7 : Math.abs(cyc) * 1.1
      player.rotation.x = isRun ? 0.30 : isWalk ? 0.12 : 0
      s.rightArm.rotation.x = -0.55 * (1 - moveW) - cyc * 1.25 * moveW
      s.leftArm.rotation.x = -0.42 * (1 - moveW) + cyc * 1.25 * moveW
      s.rightLeg.rotation.x = cyc * 1.15 * moveW
      s.leftLeg.rotation.x = -cyc * 1.15 * moveW
      break
    }
    case 'phantom': {
      player.position.y = 3.2 + Math.sin(sec * 2.3) * 1.4
      player.rotation.x = 0.16 + moveW * 0.34
      player.rotation.z = Math.cos(sec * 1.9) * 0.08
      s.rightArm.rotation.x = -0.82 + Math.sin(sec * 3.1) * 0.14
      s.leftArm.rotation.x = -0.82 + Math.cos(sec * 3.1) * 0.14
      s.rightLeg.rotation.x = 0.36 + moveW * 0.42 + Math.sin(sec * 2.7) * 0.12
      s.leftLeg.rotation.x = 0.44 + moveW * 0.42 - Math.sin(sec * 2.7) * 0.12
      break
    }
    default:
      break
  }
}
