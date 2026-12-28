import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { HudPosition, ModConfig, ModSettingSchema } from '@/types/client'

// Default 11x11 PvP Crosshair pixel grid (1 = filled pixel, 0 = empty)
export const DEFAULT_CROSSHAIR_GRID: number[] = (() => {
  const g = new Array(121).fill(0)
  // Crisp Lunar cross with 1px center gap
  for (let i = 2; i <= 8; i++) {
    if (i === 5) continue
    g[5 * 11 + i] = 1
    g[i * 11 + 5] = 1
  }
  return g
})()

export const CROSSHAIR_PRESETS: Record<string, { label: string; grid: number[] }> = {
  lunarCross: { label: 'Obsidian Cross', grid: DEFAULT_CROSSHAIR_GRID },
  dot: {
    label: 'Punto Precisione',
    grid: Array.from({ length: 121 }, (_, idx) => (idx === 60 ? 1 : 0))
  },
  plusSolid: {
    label: 'Croce Piena',
    grid: Array.from({ length: 121 }, (_, idx) => {
      const x = idx % 11
      const y = Math.floor(idx / 11)
      return (x === 5 && y >= 2 && y <= 8) || (y === 5 && x >= 2 && x <= 8) ? 1 : 0
    })
  },
  circle: {
    label: 'Cerchio PvP',
    grid: Array.from({ length: 121 }, (_, idx) => {
      const x = (idx % 11) - 5
      const y = Math.floor(idx / 11) - 5
      const d = Math.hypot(x, y)
      return (d >= 2.6 && d <= 3.5) || (x === 0 && y === 0) ? 1 : 0
    })
  },
  arrow: {
    label: 'Freccia Tattica',
    grid: Array.from({ length: 121 }, (_, idx) => {
      const x = idx % 11
      const y = Math.floor(idx / 11)
      return (y === 5 && x === 5) || (y === 6 && (x === 4 || x === 6)) || (y === 7 && (x === 3 || x === 7)) ? 1 : 0
    })
  }
}

function makeMod(
  base: Omit<
    ModConfig,
    'color' | 'backgroundColor' | 'backgroundOpacity' | 'borderEnabled' | 'textShadow' | 'chroma' | 'keybind'
  > &
    Partial<
      Pick<
        ModConfig,
        'color' | 'backgroundColor' | 'backgroundOpacity' | 'borderEnabled' | 'textShadow' | 'chroma' | 'keybind'
      >
    >
): ModConfig {
  return {
    color: '#FFFFFF',
    backgroundColor: '#090A0F',
    backgroundOpacity: 0.55,
    borderEnabled: true,
    textShadow: true,
    chroma: false,
    keybind: 'NONE',
    ...base
  }
}

const hudCommonSchema: ModSettingSchema[] = [
  { key: 'brackets', label: 'Mostra Parentesi [ ]', type: 'boolean' },
  { key: 'padding', label: 'Spaziatura Interna', type: 'slider', min: 2, max: 12, step: 1, unit: 'px' }
]

export const INITIAL_LUNAR_MODS: ModConfig[] = [
  // =========================================================================
  // 1. HUD & INFO SUL DISPLAY (16 MODS)
  // =========================================================================
  makeMod({
    id: 'fps-counter',
    name: 'FPS Counter',
    description: 'Mostra gli FPS attuali, minimi e medi con colorazione dinamica in tempo reale.',
    category: 'hud',
    icon: 'Gauge',
    enabled: true,
    isHud: true,
    hud: { x: 2, y: 3, scale: 1, anchor: 'top-left' },
    color: '#10B981',
    tags: ['fps', 'performance', 'hud'],
    badge: 'CORE',
    settings: { brackets: true, showMinAvg: true, dynamicColor: true, padding: 6 },
    schema: [
      ...hudCommonSchema,
      { key: 'showMinAvg', label: 'Mostra Min / Medi', type: 'boolean' },
      { key: 'dynamicColor', label: 'Colore Dinamico per FPS', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'cps-counter',
    name: 'CPS Counter',
    description: 'Mostra i click al secondo (LMB | RMB) con rilevamento preciso e grafico opzionale.',
    category: 'hud',
    icon: 'MousePointerClick',
    enabled: true,
    isHud: true,
    hud: { x: 2, y: 10, scale: 1, anchor: 'top-left' },
    color: '#06B6D4',
    tags: ['cps', 'pvp', 'click', 'hud'],
    settings: { brackets: true, showRightClick: true, showGraph: false, separator: ' | ', padding: 6 },
    schema: [
      ...hudCommonSchema,
      { key: 'showRightClick', label: 'Mostra Tasto Destro (RMB)', type: 'boolean' },
      { key: 'showGraph', label: 'Mini Grafico CPS', type: 'boolean' },
      { key: 'separator', label: 'Separatore', type: 'text' }
    ]
  }),
  makeMod({
    id: 'minimap-xaero',
    name: 'Obsidian Minimap & Waypoints',
    description:
      'Minimappa moderna stile Lunar Client (Circolare o Quadrata), Waypoints 3D con copia coordinate in chat e menu [K], ingrandimento [Z] e Mappa Interattiva [M].',
    category: 'hud',
    icon: 'Map',
    enabled: true,
    isHud: true,
    hud: { x: 80, y: 2, scale: 1, anchor: 'top-right' },
    color: '#10B981',
    tags: ['minimap', 'xaero', 'radar', 'waypoints', 'map', 'hud', 'lunar'],
    badge: 'LUNAR STYLE',
    settings: {
      engine: 'obsidian',
      includeWorldMap: true,
      caveMode: true,
      entityRadar: true,
      waypoints: true,
      lockNorth: false,
      zoom: 2,
      shape: 'circle',
      showCoords: true
    },
    schema: [
      {
        key: 'engine',
        label: 'Motore Minimappa',
        type: 'select',
        options: [
          { label: 'Obsidian Lunar Minimap (Consigliata)', value: 'obsidian' },
          { label: "Xaero's Minimap (Classica Modrinth)", value: 'xaero' }
        ]
      },
      { key: 'includeWorldMap', label: "Includi Xaero's World Map (Tasto M)", type: 'boolean' },
      { key: 'caveMode', label: 'Modalità Grotta Automatica', type: 'boolean' },
      { key: 'entityRadar', label: 'Radar Entità & Giocatori', type: 'boolean' },
      { key: 'waypoints', label: 'Waypoints & Raggi 3D', type: 'boolean' },
      { key: 'lockNorth', label: 'Blocca Nord in Alto', type: 'boolean' },
      { key: 'zoom', label: 'Livello Zoom', type: 'slider', min: 1, max: 4, step: 0.5, unit: 'x' },
      {
        key: 'shape',
        label: 'Forma Cornice',
        type: 'select',
        options: [
          { label: 'Quadrata', value: 'square' },
          { label: 'Circolare', value: 'circle' }
        ]
      },
      { key: 'showCoords', label: 'Mostra Coordinate sotto la Mappa', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'keystrokes',
    name: 'Keystrokes',
    description: 'Visualizza W, A, S, D, LMB, RMB e SPACE in tempo reale con animazione pressione e Chroma Wave.',
    category: 'hud',
    icon: 'Keyboard',
    enabled: true,
    isHud: true,
    hud: { x: 84, y: 26, scale: 1, anchor: 'top-right' },
    color: '#7C3AED',
    chroma: true,
    tags: ['keystrokes', 'wasd', 'pvp', 'chroma'],
    badge: 'POPOLARE',
    settings: { showSpacebar: true, showMouseButtons: true, cpsInsideButtons: true, fadeSpeed: 8, keyGap: 3 },
    schema: [
      { key: 'showSpacebar', label: 'Mostra Barra Spaziatrice', type: 'boolean' },
      { key: 'showMouseButtons', label: 'Mostra LMB / RMB', type: 'boolean' },
      { key: 'cpsInsideButtons', label: 'CPS nei Tasti Mouse', type: 'boolean' },
      { key: 'fadeSpeed', label: 'Velocità Animazione', type: 'slider', min: 1, max: 20, step: 1 },
      { key: 'keyGap', label: 'Distanza Tasti', type: 'slider', min: 1, max: 8, step: 1, unit: 'px' }
    ]
  }),
  makeMod({
    id: 'armor-status',
    name: 'Armor Status',
    description: 'Mostra elmo, corazza, gambali, stivali e mano secondaria con durabilità residua colorata.',
    category: 'hud',
    icon: 'Shield',
    enabled: true,
    isHud: true,
    hud: { x: 96, y: 96, scale: 1, anchor: 'bottom-right' },
    color: '#FFFFFF',
    backgroundOpacity: 0,
    borderEnabled: false,
    tags: ['armor', 'durability', 'pvp', 'hud'],
    settings: { orientation: 'vertical', durabilityMode: 'points', showHeldItem: true, lowAlertThreshold: 15 },
    schema: [
      {
        key: 'orientation',
        label: 'Orientamento',
        type: 'select',
        options: [
          { label: 'Verticale', value: 'vertical' },
          { label: 'Orizzontale', value: 'horizontal' }
        ]
      },
      {
        key: 'durabilityMode',
        label: 'Formato Durabilità',
        type: 'select',
        options: [
          { label: 'Percentuale (%)', value: 'percent' },
          { label: 'Punti Esatti', value: 'value' },
          { label: 'Barra Compatta', value: 'bar' }
        ]
      },
      { key: 'showHeldItem', label: 'Mostra Oggetto Mano Secondaria', type: 'boolean' },
      { key: 'lowAlertThreshold', label: 'Soglia Avviso Rosso', type: 'slider', min: 5, max: 50, step: 5, unit: '%' }
    ]
  }),
  makeMod({
    id: 'potion-effects',
    name: 'Potion Effects',
    description: 'Lista minimale a schermo delle pozioni attive con icona, amplificatore e timer preciso.',
    category: 'hud',
    icon: 'FlaskConical',
    enabled: true,
    isHud: true,
    hud: { x: 2, y: 38, scale: 0.95, anchor: 'top-left' },
    color: '#A855F7',
    tags: ['potions', 'status', 'pvp', 'hud'],
    settings: { hideVanillaIcons: true, blinkBelowSeconds: 10, compactMode: false, showAmplifier: true },
    schema: [
      { key: 'hideVanillaIcons', label: 'Nascondi Icone Vanilla', type: 'boolean' },
      { key: 'blinkBelowSeconds', label: 'Lampeggio Fine Effetto', type: 'slider', min: 3, max: 20, step: 1, unit: 's' },
      { key: 'compactMode', label: 'Modalità Compatta', type: 'boolean' },
      { key: 'showAmplifier', label: 'Mostra Livello (II, III)', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'coordinates-hud',
    name: 'Coordinates & Direction',
    description: 'Mostra X, Y, Z, Bioma attuale, coordinate convertite Nether/Overworld e punti cardinali.',
    category: 'hud',
    icon: 'Compass',
    enabled: true,
    isHud: true,
    hud: { x: 2, y: 17, scale: 0.95, anchor: 'top-left' },
    color: '#E2E8F0',
    tags: ['coords', 'xyz', 'biome', 'nether'],
    settings: { showBiome: true, showNetherCoords: true, showDirection: true, decimals: 0 },
    schema: [
      { key: 'showBiome', label: 'Mostra Bioma Attuale', type: 'boolean' },
      { key: 'showNetherCoords', label: 'Mostra Coordinate Nether', type: 'boolean' },
      { key: 'showDirection', label: 'Mostra Punto Cardinale', type: 'boolean' },
      { key: 'decimals', label: 'Cifre Decimali', type: 'slider', min: 0, max: 2, step: 1 }
    ]
  }),
  makeMod({
    id: 'bossbar-compass',
    name: 'Compass (Bossbar Bussola)',
    description: 'Bussola orizzontale scorrevole stile Obsidian/Skyrim nella parte alta con indicatori Waypoint.',
    category: 'hud',
    icon: 'Navigation',
    enabled: true,
    isHud: true,
    hud: { x: 35, y: 2, scale: 1, anchor: 'top-center' },
    color: '#22D3EE',
    tags: ['compass', 'waypoints', 'navigation'],
    settings: { width: 220, showDegrees: true, showWaypoints: true, accentMarkerColor: '#7C3AED' },
    schema: [
      { key: 'width', label: 'Larghezza Bussola', type: 'slider', min: 140, max: 360, step: 10, unit: 'px' },
      { key: 'showDegrees', label: 'Mostra Gradi Numerici', type: 'boolean' },
      { key: 'showWaypoints', label: 'Indicatori Waypoint', type: 'boolean' },
      { key: 'accentMarkerColor', label: 'Colore Indicatore Centrale', type: 'color' }
    ]
  }),
  makeMod({
    id: 'reach-display',
    name: 'Reach Display',
    description: 'Mostra la distanza esatta in blocchi (es. 2.94 blocks) dell’ultimo colpo inflitto a un’entità.',
    category: 'hud',
    icon: 'Ruler',
    enabled: true,
    isHud: true,
    hud: { x: 80, y: 34, scale: 0.95, anchor: 'top-right' },
    color: '#38BDF8',
    tags: ['reach', 'pvp', 'distance'],
    settings: { decimals: 2, resetTimeoutSec: 3, brackets: true, padding: 6 },
    schema: [
      { key: 'decimals', label: 'Precisione Decimali', type: 'slider', min: 1, max: 3, step: 1 },
      { key: 'resetTimeoutSec', label: 'Reset dopo Inattività', type: 'slider', min: 1, max: 10, step: 1, unit: 's' },
      ...hudCommonSchema
    ]
  }),
  makeMod({
    id: 'combo-counter',
    name: 'Combo Counter',
    description: 'Conta i colpi consecutivi inflitti a un avversario senza subire danno (es. 5 Combo!).',
    category: 'hud',
    icon: 'Flame',
    enabled: true,
    isHud: true,
    hud: { x: 80, y: 41, scale: 0.95, anchor: 'top-right' },
    color: '#F43F5E',
    tags: ['combo', 'pvp', 'hits'],
    settings: { showNoComboText: true, popAnimation: true, brackets: true, padding: 6 },
    schema: [
      { key: 'showNoComboText', label: 'Mostra "0 Combo" fuori scontro', type: 'boolean' },
      { key: 'popAnimation', label: 'Animazione Pop al Colpo', type: 'boolean' },
      ...hudCommonSchema
    ]
  }),
  makeMod({
    id: 'speedometer-bps',
    name: 'Speedometer (BPS)',
    description: 'Calcola e mostra la velocità istantanea del giocatore in blocchi al secondo (blocks/sec).',
    category: 'hud',
    icon: 'Wind',
    enabled: false,
    isHud: true,
    hud: { x: 2, y: 29, scale: 0.95, anchor: 'top-left' },
    color: '#34D399',
    tags: ['speed', 'bps', 'movement'],
    settings: { includeVerticalY: false, decimals: 2, unitLabel: 'b/s', brackets: true, padding: 6 },
    schema: [
      { key: 'includeVerticalY', label: 'Includi Velocità Verticale (Y)', type: 'boolean' },
      { key: 'decimals', label: 'Decimali', type: 'slider', min: 1, max: 3, step: 1 },
      { key: 'unitLabel', label: 'Etichetta Unità', type: 'text' }
    ]
  }),
  makeMod({
    id: 'ping-display',
    name: 'Ping Display',
    description: 'Mostra la latenza in millisecondi (ms) verso il server attuale con indicatore semaforico.',
    category: 'hud',
    icon: 'Wifi',
    enabled: true,
    isHud: true,
    hud: { x: 16, y: 3, scale: 1, anchor: 'top-left' },
    color: '#10B981',
    tags: ['ping', 'ms', 'network'],
    settings: { trafficLightColor: true, showSignalBars: true, brackets: true, padding: 6 },
    schema: [
      { key: 'trafficLightColor', label: 'Colore Semaforo (Verde/Giallo/Rosso)', type: 'boolean' },
      { key: 'showSignalBars', label: 'Icona Tacche Segnale', type: 'boolean' },
      ...hudCommonSchema
    ]
  }),
  makeMod({
    id: 'server-ip-display',
    name: 'Server IP & Brand',
    description: 'Mostra l’indirizzo e l’icona del server multiplayer in cui si sta giocando.',
    category: 'hud',
    icon: 'Globe',
    enabled: false,
    isHud: true,
    hud: { x: 76, y: 86, scale: 0.9, anchor: 'bottom-right' },
    color: '#CBD5E1',
    tags: ['server', 'ip', 'brand'],
    settings: { showIcon: true, hideInSingleplayer: true, brackets: false, padding: 6 },
    schema: [
      { key: 'showIcon', label: 'Mostra Favicon Server', type: 'boolean' },
      { key: 'hideInSingleplayer', label: 'Nascondi in Singleplayer', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'clock-session-timer',
    name: 'Clock & Session Timer',
    description: 'Mostra l’ora reale del PC e il timer della durata della sessione di gioco attiva.',
    category: 'hud',
    icon: 'Clock',
    enabled: false,
    isHud: true,
    hud: { x: 82, y: 78, scale: 0.9, anchor: 'bottom-right' },
    color: '#E2E8F0',
    tags: ['clock', 'time', 'session'],
    settings: { format24h: true, showSessionDuration: true, showSeconds: false, brackets: true, padding: 6 },
    schema: [
      { key: 'format24h', label: 'Formato 24 Ore', type: 'boolean' },
      { key: 'showSessionDuration', label: 'Mostra Timer Sessione', type: 'boolean' },
      { key: 'showSeconds', label: 'Mostra Secondi', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'memory-usage-bar',
    name: 'Memory Usage Bar',
    description: 'Mostra in tempo reale la percentuale di RAM allocata attualmente usata dalla JVM.',
    category: 'hud',
    icon: 'Cpu',
    enabled: false,
    isHud: true,
    hud: { x: 29, y: 3, scale: 0.9, anchor: 'top-left' },
    color: '#818CF8',
    tags: ['ram', 'memory', 'jvm'],
    settings: { showProgressBar: true, showExactMB: true, warningPercent: 85 },
    schema: [
      { key: 'showProgressBar', label: 'Barra Grafica RAM', type: 'boolean' },
      { key: 'showExactMB', label: 'Mostra MB Utilizzati', type: 'boolean' },
      { key: 'warningPercent', label: 'Soglia Avviso', type: 'slider', min: 60, max: 95, step: 5, unit: '%' }
    ]
  }),
  makeMod({
    id: 'pack-display',
    name: 'Pack Display',
    description: 'Mostra sul lato dello schermo l’icona e il nome del Resource Pack attivo.',
    category: 'hud',
    icon: 'Package',
    enabled: false,
    isHud: true,
    hud: { x: 76, y: 70, scale: 0.9, anchor: 'bottom-right' },
    color: '#F472B6',
    tags: ['pack', 'resourcepack', 'texture'],
    settings: { showThumbnail: true, stripFormatting: false, compactWidth: 160 },
    schema: [
      { key: 'showThumbnail', label: 'Mostra Miniatura Pack', type: 'boolean' },
      { key: 'stripFormatting', label: 'Rimuovi Codici Colore', type: 'boolean' },
      { key: 'compactWidth', label: 'Larghezza Massima', type: 'slider', min: 100, max: 260, step: 10, unit: 'px' }
    ]
  }),
  makeMod({
    id: 'target-hud',
    name: 'Target HUD',
    description: 'Mostra faccia 3D del bersaglio, barra HP animata, distanza, armatura e indicatore vantaggio nello scontro.',
    category: 'hud',
    icon: 'Crosshair',
    enabled: true,
    isHud: true,
    hud: { x: 56, y: 58, scale: 1, anchor: 'bottom-center' },
    color: '#7C3AED',
    tags: ['target', 'pvp', 'hp', 'hud'],
    badge: 'PRO PVP',
    settings: { showWinningBadge: true, smoothHealthLerp: true, showArmorIcons: true, show3DFace: true, rangeBlocks: 12 },
    schema: [
      { key: 'showWinningBadge', label: 'Indicatore "VINCENDO / PERDENDO"', type: 'boolean' },
      { key: 'smoothHealthLerp', label: 'Animazione Barra Vita Fluida', type: 'boolean' },
      { key: 'showArmorIcons', label: 'Mostra Armatura Bersaglio', type: 'boolean' },
      { key: 'show3DFace', label: 'Ritratto Testa 3D', type: 'boolean' },
      { key: 'rangeBlocks', label: 'Raggio Rilevamento', type: 'slider', min: 4, max: 32, step: 1, unit: 'm' }
    ]
  }),
  makeMod({
    id: 'obsidian-totem-counter',
    name: 'Totem & Pop Counter',
    description: 'Conta in tempo reale i Totem dell’Immortalità rimasti in inventario e i Pop inflitti in Crystal PvP.',
    category: 'hud',
    icon: 'ShieldAlert',
    enabled: true,
    isHud: true,
    hud: { x: 2, y: 66, scale: 0.95, anchor: 'bottom-left' },
    color: '#C084FC',
    tags: ['totem', 'pop', 'cpvp', 'obsidian'],
    badge: 'OBSIDIAN',
    settings: { showRemainingTotems: true, showPopAlerts: true, ...{ brackets: true, padding: 6 } },
    schema: [
      { key: 'showRemainingTotems', label: 'Mostra Totem in Inventario', type: 'boolean' },
      { key: 'showPopAlerts', label: 'Contatore Pop Avversari', type: 'boolean' },
      ...hudCommonSchema
    ]
  }),
  makeMod({
    id: 'obsidian-item-counter',
    name: 'Item Counter PvP',
    description: 'Mostra la scorta esatta di Mele d’Oro Enchanted, Perle Ender, Frecce ed XP Bottle sullo schermo.',
    category: 'hud',
    icon: 'Package',
    enabled: true,
    isHud: true,
    hud: { x: 2, y: 74, scale: 0.9, anchor: 'bottom-left' },
    color: '#A855F7',
    tags: ['items', 'gapple', 'pearl', 'obsidian'],
    badge: 'OBSIDIAN',
    settings: { trackGapples: true, trackPearls: true, trackXpBottles: true, compactLayout: true },
    schema: [
      { key: 'trackGapples', label: 'Traccia Mele d’Oro', type: 'boolean' },
      { key: 'trackPearls', label: 'Traccia Perle Ender', type: 'boolean' },
      { key: 'trackXpBottles', label: 'Traccia Ampolle XP', type: 'boolean' },
      { key: 'compactLayout', label: 'Layout Orizzontale Compatto', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'obsidian-entity-health',
    name: 'Entity Health Bar',
    description: 'Mostra cuori ed HP numerici precisi sopra player e mob puntati dal mirino con transizione fluida.',
    category: 'hud',
    icon: 'HeartPulse',
    enabled: true,
    isHud: true,
    hud: { x: 50, y: 8, scale: 0.95, anchor: 'top-center' },
    color: '#E879F9',
    tags: ['health', 'hp', 'entity', 'obsidian'],
    badge: 'NUOVA',
    settings: { showNumbers: true, showAbsorption: true, hidePassives: false },
    schema: [
      { key: 'showNumbers', label: 'Mostra HP Numerici (es. 18.5)', type: 'boolean' },
      { key: 'showAbsorption', label: 'Mostra Cuori Assorbimento Oro', type: 'boolean' },
      { key: 'hidePassives', label: 'Mostra solo Mob Ostili e Player', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'obsidian-media-hud',
    name: 'Now Playing Media HUD',
    description: 'Widget Obsidian Liquid Glass con titolo traccia audio e barra avanzamento sincronizzata da Windows.',
    category: 'hud',
    icon: 'Music2',
    enabled: false,
    isHud: true,
    hud: { x: 80, y: 66, scale: 0.9, anchor: 'bottom-right' },
    color: '#D8B4FE',
    tags: ['spotify', 'music', 'media', 'obsidian'],
    badge: 'OBSIDIAN',
    settings: { showCoverGlow: true, compactMode: true, brackets: false, padding: 6 },
    schema: [
      { key: 'showCoverGlow', label: 'Bagliore Liquid Viola', type: 'boolean' },
      { key: 'compactMode', label: 'Modalità Compatta', type: 'boolean' }
    ]
  }),

  // =========================================================================
  // 2. PVP, MOVIMENTO & MECCANICHE DI GIOCO (16 MODS)
  // =========================================================================
  makeMod({
    id: 'togglesprint-sneak',
    name: 'ToggleSprint & ToggleSneak',
    description: 'Mantiene la corsa attiva senza tenere premuto CTRL, con indicatore personalizzabile e Fly Boost.',
    category: 'pvp',
    icon: 'Zap',
    enabled: true,
    isHud: true,
    hud: { x: 2, y: 88, scale: 0.95, anchor: 'bottom-left' },
    color: '#06B6D4',
    keybind: 'KEY_LCONTROL',
    tags: ['sprint', 'sneak', 'movement', 'pvp'],
    badge: 'ESSENZIALE',
    settings: {
      toggleSneakEnabled: false,
      flyBoost: true,
      flyBoostMultiplier: 2,
      sprintText: '[Sprinting (Toggled)]',
      showHudText: true
    },
    schema: [
      { key: 'toggleSneakEnabled', label: 'Attiva anche ToggleSneak', type: 'boolean' },
      { key: 'flyBoost', label: 'Fly Boost in Creativa', type: 'boolean' },
      { key: 'flyBoostMultiplier', label: 'Moltiplicatore Volo', type: 'slider', min: 1, max: 5, step: 0.5, unit: 'x' },
      { key: 'sprintText', label: 'Testo Personalizzato', type: 'text' },
      { key: 'showHudText', label: 'Mostra Indicatore HUD', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'freelook-360',
    name: 'Freelook (360° Perspective)',
    description: 'Ruota liberamente la telecamera a 360° intorno al personaggio mantenendo la direzione di corsa.',
    category: 'pvp',
    icon: 'Orbit',
    enabled: true,
    isHud: false,
    keybind: 'KEY_LMENU',
    color: '#7C3AED',
    tags: ['freelook', 'camera', '360', 'pvp'],
    settings: { holdMode: true, invertPitch: false, smoothTransition: true, thirdPersonBack: true },
    schema: [
      { key: 'holdMode', label: 'Attiva finché Tasto Premuto', type: 'boolean' },
      { key: 'invertPitch', label: 'Inverti Asse Verticale', type: 'boolean' },
      { key: 'smoothTransition', label: 'Transizione Camera Fluida', type: 'boolean' },
      { key: 'thirdPersonBack', label: 'Parti da Terza Persona Posteriore', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'smooth-zoom',
    name: 'Smooth Zoom',
    description: 'Zoom ottico istantaneo (tasto C) cinematografico con regolazione dinamica tramite rotellina mouse.',
    category: 'pvp',
    icon: 'ZoomIn',
    enabled: true,
    isHud: false,
    keybind: 'KEY_C',
    color: '#06B6D4',
    tags: ['zoom', 'optifine', 'cinematic'],
    settings: { baseZoomLevel: 4, smoothCamera: true, scrollWheelZoom: true, transitionSpeed: 12 },
    schema: [
      { key: 'baseZoomLevel', label: 'Livello Ingrandimento Base', type: 'slider', min: 2, max: 12, step: 0.5, unit: 'x' },
      { key: 'smoothCamera', label: 'Camera Cinematografica Morbida', type: 'boolean' },
      { key: 'scrollWheelZoom', label: 'Regola Zoom con Rotellina', type: 'boolean' },
      { key: 'transitionSpeed', label: 'Fluidità Transizione', type: 'slider', min: 4, max: 24, step: 1 }
    ]
  }),
  makeMod({
    id: 'crosshair-customizer',
    name: 'Crosshair Customizer',
    description: 'Editor a matrice di pixel integrato con 15 preset PvP e cambio colore dinamico sui nemici.',
    category: 'pvp',
    icon: 'Plus',
    enabled: true,
    isHud: false,
    color: '#22D3EE',
    tags: ['crosshair', 'mirino', 'pvp', 'aim'],
    badge: 'EDITOR PIXEL',
    settings: {
      preset: 'lunarCross',
      scale: 1,
      outline: true,
      dynamicEnemyColor: true,
      enemyColor: '#F43F5E',
      visibleInThirdPerson: false,
      matrix: DEFAULT_CROSSHAIR_GRID
    },
    schema: [
      { key: 'matrix', label: 'Editor Matrice Pixel 11×11', type: 'crosshair' },
      { key: 'scale', label: 'Scala Mirino', type: 'slider', min: 0.5, max: 2.5, step: 0.1, unit: 'x' },
      { key: 'outline', label: 'Contorno Nero di Contrasto', type: 'boolean' },
      { key: 'dynamicEnemyColor', label: 'Cambia Colore su Nemico', type: 'boolean' },
      { key: 'enemyColor', label: 'Colore su Nemico', type: 'color' },
      { key: 'visibleInThirdPerson', label: 'Mostra in F5', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'hit-color',
    name: 'HitColor (Damage Tint)',
    description: 'Sostituisce il rosso classico del danno sui giocatori con qualsiasi colore RGB e opacità.',
    category: 'pvp',
    icon: 'Palette',
    enabled: true,
    isHud: false,
    color: '#7C3AED',
    tags: ['hitcolor', 'damage', 'tint', 'pvp'],
    settings: { tintColor: '#A855F7', opacity: 0.45, affectArmor: true, chromaTint: false },
    schema: [
      { key: 'tintColor', label: 'Colore Danno Entità', type: 'color' },
      { key: 'opacity', label: 'Opacità Sovrapposizione', type: 'slider', min: 0.1, max: 0.9, step: 0.05 },
      { key: 'affectArmor', label: 'Colora anche l’Armatura', type: 'boolean' },
      { key: 'chromaTint', label: 'Effetto RGB Chroma', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'advanced-hitboxes',
    name: 'Hitbox Avanzate (F3+B)',
    description: 'Mostra hitbox sempre attive con colore dinamico in base alla distanza di portata e linea sguardo opzionale.',
    category: 'pvp',
    icon: 'Box',
    enabled: false,
    isHud: false,
    keybind: 'KEY_B',
    color: '#06B6D4',
    tags: ['hitbox', 'f3+b', 'pvp'],
    settings: {
      inReachColor: '#10B981',
      outOfReachColor: '#FFFFFF',
      showEyeLine: false,
      showLookVector: false,
      lineWidth: 1.5
    },
    schema: [
      { key: 'inReachColor', label: 'Colore Entro Portata (≤3m)', type: 'color' },
      { key: 'outOfReachColor', label: 'Colore Fuori Portata', type: 'color' },
      { key: 'showEyeLine', label: 'Mostra Linea Altezza Occhi', type: 'boolean' },
      { key: 'showLookVector', label: 'Mostra Vettore Sguardo', type: 'boolean' },
      { key: 'lineWidth', label: 'Spessore Bordi', type: 'slider', min: 1, max: 4, step: 0.5, unit: 'px' }
    ]
  }),
  makeMod({
    id: 'old-animations',
    name: 'Old 1.7 / 1.8 Visuals',
    description: 'Ripristina animazioni di combattimento classiche, block-hitting visivo e posizioni storiche in prima persona.',
    category: 'pvp',
    icon: 'Swords',
    enabled: true,
    isHud: false,
    color: '#F59E0B',
    tags: ['1.7', '1.8', 'animations', 'pvp'],
    settings: { blockHitAnim: true, oldBowPos: true, oldRodPos: true, oldSneakLerp: true, oldHeartFlash: true },
    schema: [
      { key: 'blockHitAnim', label: 'Animazione Block-Hit Classica', type: 'boolean' },
      { key: 'oldBowPos', label: 'Posizione Arco 1.7', type: 'boolean' },
      { key: 'oldRodPos', label: 'Posizione Canna da Pesca 1.7', type: 'boolean' },
      { key: 'oldSneakLerp', label: 'Transizione Sneak Fluida', type: 'boolean' },
      { key: 'oldHeartFlash', label: 'Lampeggio Cuori Classico', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'viewmodel-customizer',
    name: 'ViewModel Customizer',
    description: 'Modifica scala, posizione X/Y/Z e rotazione di spade e totem per massimizzare la visibilità.',
    category: 'pvp',
    icon: 'Hand',
    enabled: true,
    isHud: false,
    color: '#8B5CF6',
    tags: ['viewmodel', 'totem', 'sword', 'hand'],
    settings: { mainScale: 0.85, mainX: 0.05, mainY: -0.06, mainZ: -0.1, offhandScale: 0.72, swingSpeed: 1.0 },
    schema: [
      { key: 'mainScale', label: 'Scala Mano Principale', type: 'slider', min: 0.3, max: 1.4, step: 0.05, unit: 'x' },
      { key: 'mainX', label: 'Posizione X', type: 'slider', min: -0.5, max: 0.5, step: 0.02 },
      { key: 'mainY', label: 'Posizione Y', type: 'slider', min: -0.5, max: 0.5, step: 0.02 },
      { key: 'mainZ', label: 'Profondità Z', type: 'slider', min: -0.5, max: 0.5, step: 0.02 },
      { key: 'offhandScale', label: 'Scala Mano Secondaria (Totem)', type: 'slider', min: 0.3, max: 1.2, step: 0.05, unit: 'x' },
      { key: 'swingSpeed', label: 'Velocità Swing', type: 'slider', min: 0.5, max: 2.0, step: 0.1, unit: 'x' }
    ]
  }),
  makeMod({
    id: 'low-fire-shield',
    name: 'Low Fire & Low Shield',
    description: 'Abbassa fiamme sullo schermo e scudo/totem in prima persona per una visuale completamente libera.',
    category: 'pvp',
    icon: 'FlameKindling',
    enabled: true,
    isHud: false,
    color: '#FB923C',
    tags: ['fire', 'shield', 'lowfire', 'pvp'],
    settings: { fireHeightOffset: -0.35, shieldOffset: -0.25, fireOpacity: 0.65 },
    schema: [
      { key: 'fireHeightOffset', label: 'Altezza Fiamme', type: 'slider', min: -0.6, max: 0, step: 0.05 },
      { key: 'shieldOffset', label: 'Abbassamento Scudo', type: 'slider', min: -0.5, max: 0, step: 0.05 },
      { key: 'fireOpacity', label: 'Opacità Fiamme', type: 'slider', min: 0.15, max: 1.0, step: 0.05 }
    ]
  }),
  makeMod({
    id: 'no-hurt-cam',
    name: 'No Hurt Cam',
    description: 'Riduce o elimina del tutto lo scuotimento della visuale quando subisci un colpo.',
    category: 'pvp',
    icon: 'EyeOff',
    enabled: true,
    isHud: false,
    color: '#34D399',
    tags: ['hurtcam', 'shake', 'pvp', 'aim'],
    settings: { intensityPercent: 15, disableOnFireTick: true },
    schema: [
      { key: 'intensityPercent', label: 'Intensità Scuotimento', type: 'slider', min: 0, max: 100, step: 5, unit: '%' },
      { key: 'disableOnFireTick', label: 'Disattiva del Tutto sul Fuoco', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'autogg-glhf',
    name: 'AutoGG & AutoGLHF',
    description: 'Invia automaticamente messaggi personalizzabili (es. "gg", "glhf") a inizio e fine partita.',
    category: 'pvp',
    icon: 'MessageSquareHeart',
    enabled: true,
    isHud: false,
    color: '#F472B6',
    tags: ['autogg', 'glhf', 'chat', 'minigames'],
    settings: { ggMessage: 'gg', enableGlhf: false, glhfMessage: 'glhf!', delayMs: 650 },
    schema: [
      { key: 'ggMessage', label: 'Messaggio Fine Partita', type: 'text' },
      { key: 'enableGlhf', label: 'Attiva AutoGLHF a Inizio Match', type: 'boolean' },
      { key: 'glhfMessage', label: 'Messaggio Inizio Partita', type: 'text' },
      { key: 'delayMs', label: 'Ritardo Invio', type: 'slider', min: 100, max: 2500, step: 50, unit: 'ms' }
    ]
  }),
  makeMod({
    id: 'autotext-macros',
    name: 'AutoText / Quick Macro',
    description: 'Associa fino a 20 tasti rapidi a comandi server (/spawn, /home, /tpa, /l, /rejoin).',
    category: 'pvp',
    icon: 'Terminal',
    enabled: true,
    isHud: false,
    color: '#38BDF8',
    tags: ['macro', 'autotext', 'commands', 'hotkeys'],
    settings: {
      macros: ['KEY_H:/hub', 'KEY_J:/rejoin', 'KEY_K:/spawn', 'KEY_M:/home']
    },
    schema: [{ key: 'macros', label: 'Lista Macro Rapide (Tasto:Comando)', type: 'macros' }]
  }),
  makeMod({
    id: 'scrollable-tooltips',
    name: 'Scrollable Tooltips',
    description: 'Scorri con la rotellina del mouse le descrizioni lunghe (Lore/Incantesimi) che escono dallo schermo.',
    category: 'pvp',
    icon: 'ScrollText',
    enabled: true,
    isHud: false,
    color: '#A78BFA',
    tags: ['tooltips', 'scroll', 'skyblock', 'qol'],
    settings: { scrollSpeed: 12, horizontalWithShift: true, smoothScroll: true },
    schema: [
      { key: 'scrollSpeed', label: 'Velocità Scorrimento', type: 'slider', min: 4, max: 30, step: 2 },
      { key: 'horizontalWithShift', label: 'Shift + Rotellina = Orizzontale', type: 'boolean' },
      { key: 'smoothScroll', label: 'Scorrimento Fluido', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'inventory-hud',
    name: 'Inventory HUD & Shulker Preview',
    description: 'Miniatura semitrasparente dei 27 slot inventario sullo schermo + anteprima istantanea Shulker Box.',
    category: 'pvp',
    icon: 'Backpack',
    enabled: false,
    isHud: true,
    hud: { x: 35, y: 74, scale: 0.85, anchor: 'bottom-center' },
    color: '#FBBF24',
    tags: ['inventory', 'shulker', 'preview', 'hud'],
    settings: { shulkerTooltipPreview: true, showEmptySlots: true, slotOpacity: 0.65 },
    schema: [
      { key: 'shulkerTooltipPreview', label: 'Anteprima Contenuto Shulker Box', type: 'boolean' },
      { key: 'showEmptySlots', label: 'Mostra Slot Vuoti', type: 'boolean' },
      { key: 'slotOpacity', label: 'Opacità Sfondo Slot', type: 'slider', min: 0.2, max: 1, step: 0.05 }
    ]
  }),
  makeMod({
    id: 'obsidian-armor-alert',
    name: 'Armor Break Alert',
    description: 'Avviso visivo Liquid Glass e segnale acustico immediato quando un pezzo d’armatura scende sotto la soglia.',
    category: 'pvp',
    icon: 'AlertTriangle',
    enabled: true,
    isHud: false,
    color: '#F43F5E',
    tags: ['armor', 'durability', 'alert', 'obsidian'],
    badge: 'NUOVA',
    settings: { thresholdPercent: 20, playAlertSound: true, flashScreenBorder: true },
    schema: [
      { key: 'thresholdPercent', label: 'Soglia Allarme Durabilità', type: 'slider', min: 5, max: 45, step: 5, unit: '%' },
      { key: 'playAlertSound', label: 'Suono Allerta', type: 'boolean' },
      { key: 'flashScreenBorder', label: 'Impulso Visivo Bordo Schermo', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'obsidian-trajectories',
    name: 'Projectile Trajectories',
    description: 'Calcola e visualizza la parabola 3D di Perle Ender, Frecce, Pozioni e Tridente prima del lancio.',
    category: 'pvp',
    icon: 'TrendingUp',
    enabled: false,
    isHud: false,
    color: '#A855F7',
    tags: ['pearl', 'bow', 'trajectory', 'obsidian'],
    badge: 'NUOVA',
    settings: { lineColor: '#C084FC', showImpactRing: true, showPearlsOnly: false },
    schema: [
      { key: 'lineColor', label: 'Colore Traiettoria', type: 'color' },
      { key: 'showImpactRing', label: 'Cerchio Punto d’Impatto', type: 'boolean' },
      { key: 'showPearlsOnly', label: 'Solo Perle Ender & Arco', type: 'boolean' }
    ]
  }),

  // =========================================================================
  // 3. MONDO, GRAFICA, AUDIO & QOL (19 MODS)
  // =========================================================================
  makeMod({
    id: 'fullbright',
    name: 'Super Brightness (Fullbright)',
    description: 'Illuminazione massima istantanea (Super Brightness / Gamma 1500% / Night Vision) per vedere al buio perfetto in caverna, Nether ed End. Tasto rapido [F7].',
    category: 'world',
    icon: 'Sun',
    enabled: false,
    isHud: false,
    keybind: 'KEY_F7',
    color: '#FDE047',
    tags: ['super brightness', 'brightness', 'fullbright', 'gamma', 'bright', 'cave', 'luce'],
    badge: 'OBSIDIAN',
    settings: { mode: 'super-bright', gammaPercent: 1500, smoothToggle: true },
    schema: [
      {
        key: 'mode',
        label: 'Modalità Illuminazione',
        type: 'select',
        options: [
          { label: 'Super Brightness (Consigliato)', value: 'super-bright' },
          { label: 'Gamma Boost', value: 'gamma' },
          { label: 'Night Vision', value: 'night-vision' }
        ]
      },
      { key: 'gammaPercent', label: 'Intensità Gamma', type: 'slider', min: 100, max: 1500, step: 50, unit: '%' },
      { key: 'smoothToggle', label: 'Transizione Graduale', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'dynamic-lights',
    name: 'Luci Dinamiche (Torcia in Mano)',
    description: 'Illumina caverne e ambienti bui in tempo reale tenendo in mano (principale o secondaria) Torce, Lanterne, Secchi di Lava, Glowstone e oggetti luminosi, proprio come OptiFine.',
    category: 'world',
    icon: 'Flame',
    enabled: true,
    isHud: false,
    color: '#F59E0B',
    badge: 'OPTIFINE',
    tags: ['dynamic lights', 'torch', 'torcia', 'optifine', 'luci', 'lanterna', 'lambdynamiclights'],
    settings: { mode: 'fast', waterSensitive: false, entities: false, blockEntities: false },
    schema: [
      {
        key: 'mode',
        label: 'Qualita Luci Dinamiche',
        type: 'select',
        options: [
          { label: 'Fluida (Fancy)', value: 'fancy' },
          { label: 'Veloce (Fast)', value: 'fast' },
          { label: 'Ultra Leggera (Fastest)', value: 'fastest' }
        ]
      },
      { key: 'waterSensitive', label: 'Spegni Torcia Sott\'Acqua', type: 'boolean' },
      { key: 'entities', label: 'Illumina Entita & Oggetti Droppati', type: 'boolean' },
      { key: 'blockEntities', label: 'Illumina Blocchi Emissivi', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'time-weather-changer',
    name: 'Time & Weather Changer',
    description: 'Blocca visivamente l’orario (Alba, Mezzogiorno, Tramonto, Notte) e il meteo solo lato client.',
    category: 'world',
    icon: 'CloudSun',
    enabled: true,
    isHud: false,
    color: '#38BDF8',
    tags: ['time', 'weather', 'sky', 'sunset'],
    settings: { presetTime: 'sunset', customTicks: 12500, weather: 'clear', lockTime: true },
    schema: [
      {
        key: 'presetTime',
        label: 'Orario Preferito',
        type: 'select',
        options: [
          { label: 'Server Originale', value: 'server' },
          { label: 'Alba Dorata', value: 'sunrise' },
          { label: 'Mezzogiorno Luminoso', value: 'noon' },
          { label: 'Tramonto Estetico', value: 'sunset' },
          { label: 'Notte Stellata', value: 'midnight' }
        ]
      },
      { key: 'customTicks', label: 'Tick Orario Manuale', type: 'slider', min: 0, max: 24000, step: 250 },
      {
        key: 'weather',
        label: 'Meteo Client-Side',
        type: 'select',
        options: [
          { label: 'Sempre Sereno', value: 'clear' },
          { label: 'Pioggia Leggera', value: 'rain' },
          { label: 'Neve Invernale', value: 'snow' },
          { label: 'Originale Server', value: 'server' }
        ]
      },
      { key: 'lockTime', label: 'Blocca Ciclo Giorno/Notte', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'waypoints-manager',
    name: 'Waypoints & Beacon Beam',
    description: 'Crea waypoint nel mondo con raggio di luce verticale visibile oltre i blocchi e Waypoint automatico di morte.',
    category: 'world',
    icon: 'MapPin',
    enabled: true,
    isHud: false,
    keybind: 'KEY_N',
    color: '#7C3AED',
    tags: ['waypoints', 'beacon', 'death', 'smp'],
    settings: { autoDeathWaypoint: true, renderBeaconBeam: true, showDistanceMeters: true, maxRenderDist: 2500 },
    schema: [
      { key: 'autoDeathWaypoint', label: 'Waypoint Automatico Ultima Morte', type: 'boolean' },
      { key: 'renderBeaconBeam', label: 'Mostra Raggio Beacon Verticale', type: 'boolean' },
      { key: 'showDistanceMeters', label: 'Mostra Distanza in Metri', type: 'boolean' },
      { key: 'maxRenderDist', label: 'Distanza Massima Render', type: 'slider', min: 200, max: 10000, step: 100, unit: 'm' }
    ]
  }),
  makeMod({
    id: 'motion-blur',
    name: 'Motion Blur',
    description: 'Shader di sfocatura di movimento ultra-fluida proporzionale alla velocità di rotazione del mouse.',
    category: 'world',
    icon: 'Sparkles',
    enabled: false,
    isHud: false,
    color: '#06B6D4',
    tags: ['motionblur', 'shader', 'smooth', 'fluid'],
    settings: { strength: 4, samples: 8, qualityMode: 'balanced' },
    schema: [
      { key: 'strength', label: 'Intensità Sfocatura', type: 'slider', min: 1, max: 10, step: 0.5 },
      { key: 'samples', label: 'Qualità Campioni Shader', type: 'slider', min: 4, max: 16, step: 2 },
      {
        key: 'qualityMode',
        label: 'Profilo Prestazioni',
        type: 'select',
        options: [
          { label: 'Ultra Veloce (+FPS)', value: 'fast' },
          { label: 'Bilanciato', value: 'balanced' },
          { label: 'Cinematografico', value: 'ultra' }
        ]
      }
    ]
  }),
  makeMod({
    id: 'particle-multiplier',
    name: 'Particle Multiplier',
    description: 'Moltiplica le particelle Crit e Sharpness da 1x a 10x con opzione sempre attive a ogni colpo.',
    category: 'world',
    icon: 'Wand2',
    enabled: true,
    isHud: false,
    color: '#F59E0B',
    tags: ['particles', 'crit', 'sharpness', 'pvp'],
    settings: { critMultiplier: 3, sharpMultiplier: 2, alwaysCritParticles: true, alwaysSharpParticles: false },
    schema: [
      { key: 'critMultiplier', label: 'Moltiplicatore Critici', type: 'slider', min: 1, max: 10, step: 1, unit: 'x' },
      { key: 'sharpMultiplier', label: 'Moltiplicatore Sharpness', type: 'slider', min: 1, max: 10, step: 1, unit: 'x' },
      { key: 'alwaysCritParticles', label: 'Particelle Crit ad Ogni Colpo', type: 'boolean' },
      { key: 'alwaysSharpParticles', label: 'Particelle Sharpness Sempre', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'block-outline',
    name: 'Block Outline (Highlight)',
    description: 'Personalizza il bordo del blocco puntato in RGB/Chroma con spessore e riempimento semitrasparente.',
    category: 'world',
    icon: 'SquareDashedMousePointer',
    enabled: true,
    isHud: false,
    color: '#7C3AED',
    chroma: true,
    tags: ['block', 'outline', 'highlight', 'chroma'],
    settings: { outlineWidth: 2.5, fillBlock: true, fillOpacity: 0.16, outlineColor: '#7C3AED' },
    schema: [
      { key: 'outlineWidth', label: 'Spessore Bordo', type: 'slider', min: 1, max: 6, step: 0.5, unit: 'px' },
      { key: 'fillBlock', label: 'Riempimento Semitrasparente', type: 'boolean' },
      { key: 'fillOpacity', label: 'Opacità Riempimento', type: 'slider', min: 0.05, max: 0.6, step: 0.05 },
      { key: 'outlineColor', label: 'Colore Bordo', type: 'color' }
    ]
  }),
  makeMod({
    id: 'tnt-timer',
    name: 'TNT Timer',
    description: 'Mostra un conto alla rovescia preciso in secondi/millisecondi (3.45s) sopra ogni TNT innescata.',
    category: 'world',
    icon: 'Bomb',
    enabled: true,
    isHud: false,
    color: '#F43F5E',
    tags: ['tnt', 'bedwars', 'timer'],
    settings: { showMilliseconds: true, dynamicWarningColor: true, scale: 1.1 },
    schema: [
      { key: 'showMilliseconds', label: 'Precisione Millisecondi', type: 'boolean' },
      { key: 'dynamicWarningColor', label: 'Colore Verde -> Giallo -> Rosso', type: 'boolean' },
      { key: 'scale', label: 'Dimensione Etichetta', type: 'slider', min: 0.6, max: 2, step: 0.1, unit: 'x' }
    ]
  }),
  makeMod({
    id: 'chat-tweaks',
    name: 'Chat Tweaks',
    description: 'Chat infinita senza limite di 100 righe, anti-spam raggruppato ([x4]), sfondo trasparente e copia al click.',
    category: 'world',
    icon: 'MessageSquare',
    enabled: true,
    isHud: false,
    color: '#38BDF8',
    tags: ['chat', 'antispam', 'copy', 'infinite'],
    settings: { infiniteHistory: true, stackSpam: true, transparentBg: true, clickToCopy: true, smoothSlideIn: true },
    schema: [
      { key: 'infiniteHistory', label: 'Cronologia Chat Infinita', type: 'boolean' },
      { key: 'stackSpam', label: 'Raggruppa Messaggi Identici ([xN])', type: 'boolean' },
      { key: 'transparentBg', label: 'Sfondo Chat Trasparente', type: 'boolean' },
      { key: 'clickToCopy', label: 'Copia Messaggio al Click', type: 'boolean' },
      { key: 'smoothSlideIn', label: 'Animazione Entrata Messaggi', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'nametag-tweaks',
    name: 'NameTag Tweaks',
    description: 'Mostra il tuo Nametag in F5, rimuove lo sfondo scuro e aggiunge cuori/ping accanto ai nomi.',
    category: 'world',
    icon: 'Tag',
    enabled: true,
    isHud: false,
    color: '#A78BFA',
    tags: ['nametag', 'f5', 'hearts', 'ping'],
    settings: { showOwnInF5: true, removeBackground: true, showHealthHearts: true, showPlayerPing: true },
    schema: [
      { key: 'showOwnInF5', label: 'Mostra il Tuo Nome in Terza Persona', type: 'boolean' },
      { key: 'removeBackground', label: 'Rimuovi Sfondo Scuro', type: 'boolean' },
      { key: 'showHealthHearts', label: 'Mostra Cuori Sopra Testa', type: 'boolean' },
      { key: 'showPlayerPing', label: 'Mostra Ping Giocatori', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'clear-glass-water',
    name: 'Clear Glass & Clear Water',
    description: 'Rimuove i bordi interni del vetro (Connected Textures) e rende l’acqua cristallina sott’acqua.',
    category: 'world',
    icon: 'Droplets',
    enabled: true,
    isHud: false,
    color: '#06B6D4',
    tags: ['glass', 'water', 'connected', 'clean'],
    settings: { clearGlass: true, clearStainedGlass: true, clearWaterFog: true, waterVisibilityBoost: 80 },
    schema: [
      { key: 'clearGlass', label: 'Vetro Senza Bordi Interni', type: 'boolean' },
      { key: 'clearStainedGlass', label: 'Applica anche al Vetro Colorato', type: 'boolean' },
      { key: 'clearWaterFog', label: 'Rimuovi Nebbia Subacquea', type: 'boolean' },
      { key: 'waterVisibilityBoost', label: 'Limpidezza Acqua', type: 'slider', min: 10, max: 100, step: 10, unit: '%' }
    ]
  }),
  makeMod({
    id: '3d-skin-layers',
    name: '3D Skin Layers',
    description: 'Estrude cappelli, giacche e maniche del secondo strato delle skin in autentici modelli 3D.',
    category: 'world',
    icon: 'Layers',
    enabled: false,
    isHud: false,
    color: '#10B981',
    tags: ['skin', '3d', 'layers', 'visuals'],
    settings: { renderDistance: 32, voxelExtrusion: 1.05, applyToHands: true },
    schema: [
      { key: 'renderDistance', label: 'Distanza Rendering 3D', type: 'slider', min: 8, max: 64, step: 4, unit: 'm' },
      { key: 'voxelExtrusion', label: 'Profondità Estrusione', type: 'slider', min: 1.01, max: 1.15, step: 0.01 },
      { key: 'applyToHands', label: 'Applica in Prima Persona', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'bossbar-customizer',
    name: 'Bossbar Customizer',
    description: 'Sposta, ridimensiona o nascondi la barra dei Boss/Server nella parte alta dello schermo.',
    category: 'world',
    icon: 'SlidersHorizontal',
    enabled: false,
    isHud: true,
    hud: { x: 35, y: 10, scale: 0.9, anchor: 'top-center' },
    color: '#EC4899',
    tags: ['bossbar', 'hud', 'clean'],
    settings: { hideBarKeepText: false, hideCompletely: false, customBarColor: '#7C3AED' },
    schema: [
      { key: 'hideBarKeepText', label: 'Nascondi Barra, Mantieni Testo', type: 'boolean' },
      { key: 'hideCompletely', label: 'Nascondi Completamente', type: 'boolean' },
      { key: 'customBarColor', label: 'Colore Barra Personalizzato', type: 'color' }
    ]
  }),
  makeMod({
    id: 'scoreboard-customizer',
    name: 'Scoreboard Customizer',
    description: 'Sposta la Scoreboard ovunque, nasconde i numeri rossi laterali e rimuove lo sfondo grigio.',
    category: 'world',
    icon: 'ListOrdered',
    enabled: true,
    isHud: true,
    hud: { x: 80, y: 48, scale: 0.95, anchor: 'top-right' },
    color: '#E2E8F0',
    tags: ['scoreboard', 'sidebar', 'hud'],
    settings: { hideRedNumbers: true, removeBackground: false, roundedCorners: true },
    schema: [
      { key: 'hideRedNumbers', label: 'Nascondi Numeri Rossi a Destra', type: 'boolean' },
      { key: 'removeBackground', label: 'Sfondo Trasparente', type: 'boolean' },
      { key: 'roundedCorners', label: 'Angoli Arrotondati Moderni', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'sound-modifier',
    name: 'Sound Modifier & Hit Sound',
    description: 'Regola volumi di esplosioni, portali e pioggia e aggiunge un suono nitido ("Ding") ad ogni colpo.',
    category: 'world',
    icon: 'Volume2',
    enabled: true,
    isHud: false,
    color: '#22D3EE',
    tags: ['sound', 'audio', 'hitsound', 'ding'],
    settings: {
      explosionVolume: 45,
      portalVolume: 20,
      rainVolume: 30,
      customHitSound: 'orb',
      hitSoundPitch: 1.25
    },
    schema: [
      { key: 'explosionVolume', label: 'Volume Esplosioni', type: 'slider', min: 0, max: 100, step: 5, unit: '%' },
      { key: 'portalVolume', label: 'Volume Portali Nether', type: 'slider', min: 0, max: 100, step: 5, unit: '%' },
      { key: 'rainVolume', label: 'Volume Pioggia', type: 'slider', min: 0, max: 100, step: 5, unit: '%' },
      {
        key: 'customHitSound',
        label: 'Suono Colpo (Hit Sound)',
        type: 'select',
        options: [
          { label: 'Disattivato', value: 'none' },
          { label: 'XP Orb Ding (Classico)', value: 'orb' },
          { label: 'Bow Hit Nitido', value: 'arrow' },
          { label: 'Campana Leggera', value: 'bell' },
          { label: 'Incudine Metallico', value: 'anvil' }
        ]
      },
      { key: 'hitSoundPitch', label: 'Tonalità (Pitch) Suono Colpo', type: 'slider', min: 0.5, max: 2.0, step: 0.05 }
    ]
  }),
  makeMod({
    id: 'screenshot-manager',
    name: 'Screenshot Manager',
    description: 'Cattura screenshot asincroni senza cali FPS con miniatura cliccabile e pulsanti Copia/Apri/Elimina.',
    category: 'world',
    icon: 'Camera',
    enabled: true,
    isHud: false,
    keybind: 'KEY_F2',
    color: '#34D399',
    tags: ['screenshot', 'f2', 'async', 'clipboard'],
    settings: { asyncCapture: true, autoCopyClipboard: true, showChatActions: true },
    schema: [
      { key: 'asyncCapture', label: 'Cattura Asincrona (Zero Lag)', type: 'boolean' },
      { key: 'autoCopyClipboard', label: 'Copia Automaticamente negli Appunti', type: 'boolean' },
      { key: 'showChatActions', label: 'Pulsanti Rapidi in Chat', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'borderless-fullscreen',
    name: 'Borderless Fullscreen',
    description: 'Schermo intero istantaneo senza bordi: Alt+Tab immediato a 0ms senza schermo nero.',
    category: 'world',
    icon: 'Maximize2',
    enabled: true,
    isHud: false,
    keybind: 'KEY_F11',
    color: '#7C3AED',
    tags: ['fullscreen', 'borderless', 'alttab', 'fluid'],
    badge: 'SUPER FLUIDO',
    settings: { enableOnStartup: false, keepAboveTaskbar: true },
    schema: [
      { key: 'enableOnStartup', label: 'Attiva Automaticamente all’Avvio', type: 'boolean' },
      { key: 'keepAboveTaskbar', label: 'Copri Barra Applicazioni', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'nick-hider',
    name: 'Nick Hider (Streamer Mode)',
    description: 'Nasconde il tuo vero nickname e l’IP del server sostituendoli con un alias personalizzato.',
    category: 'world',
    icon: 'UserCheck',
    enabled: false,
    isHud: false,
    color: '#F43F5E',
    tags: ['nick', 'streamer', 'privacy', 'hide'],
    settings: { customNick: 'ObsidianPro', hideOtherPlayers: false, hideServerIp: true, protectOwnSkin: false },
    schema: [
      { key: 'customNick', label: 'Nickname Fittizio', type: 'text' },
      { key: 'hideOtherPlayers', label: 'Maschera anche Altri Giocatori', type: 'boolean' },
      { key: 'hideServerIp', label: 'Oscura IP Server', type: 'boolean' },
      { key: 'protectOwnSkin', label: 'Usa Skin Predefinita in Stream', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'obsidian-chunk-borders',
    name: 'Chunk Borders Pro',
    description: 'Griglia chunk pulita viola-ametista senza aprire F3, ideale per Slime Chunk, Redstone e claim SMP.',
    category: 'world',
    icon: 'Grid3x3',
    enabled: false,
    isHud: false,
    keybind: 'KEY_F9',
    color: '#9333EA',
    tags: ['chunk', 'grid', 'redstone', 'obsidian'],
    badge: 'OBSIDIAN',
    settings: { borderColor: '#A855F7', highlightSubChunks: false, lineOpacity: 0.75 },
    schema: [
      { key: 'borderColor', label: 'Colore Linee Chunk', type: 'color' },
      { key: 'highlightSubChunks', label: 'Mostra Sub-Chunk Y (16m)', type: 'boolean' },
      { key: 'lineOpacity', label: 'Opacità Griglia', type: 'slider', min: 0.2, max: 1, step: 0.05 }
    ]
  }),
  makeMod({
    id: 'obsidian-clip-marker',
    name: 'Obsidian Clip & Highlight',
    description: 'Registra automaticamente i timestamp di Kill, Combo e Vittorie per ritrovare subito i momenti migliori.',
    category: 'world',
    icon: 'Clapperboard',
    enabled: true,
    isHud: false,
    keybind: 'KEY_F8',
    color: '#D946EF',
    tags: ['clip', 'replay', 'highlight', 'obsidian'],
    badge: 'NUOVA',
    settings: { autoMarkKills: true, autoMarkMultiKill: true, saveClipToast: true },
    schema: [
      { key: 'autoMarkKills', label: 'Segna Automaticamente le Kill', type: 'boolean' },
      { key: 'autoMarkMultiKill', label: 'Evidenzia Multi-Kill & Bed Break', type: 'boolean' },
      { key: 'saveClipToast', label: 'Mostra Notifica Marker in Gioco', type: 'boolean' }
    ]
  }),

  // =========================================================================
  // 4. STACK PERFORMANCE & FPS BOOST — AUTO-DOWNLOAD MODRINTH (9 MODS)
  // =========================================================================
  makeMod({
    id: 'perf-c2me',
    name: 'C2ME (Multi-Core Chunks)',
    description: 'Generazione e caricamento chunk parallelo su tutti i core CPU: elimina gli scatti quando esplori il mondo o voli con l’Elytra.',
    category: 'performance',
    icon: 'Cpu',
    enabled: true,
    isHud: false,
    color: '#A855F7',
    tags: ['c2me', 'chunks', 'multicore', 'fps', 'modrinth'],
    badge: 'ULTRA-FPS',
    settings: { modrinthSlug: 'c2me-fabric', asyncIO: true, threadedWorldGen: true },
    schema: [
      { key: 'asyncIO', label: 'Chunk I/O Asincrono Multi-Thread', type: 'boolean' },
      { key: 'threadedWorldGen', label: 'Generazione Mondo Parallela', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-vulkanmod',
    name: 'VulkanMod Renderer (Native Vulkan)',
    description: 'Sostituisce OpenGL con la pipeline nativa Vulkan per FPS estremi (seleziona Motore Grafico Vulkan in Home/Impostazioni; auto-gestisce conflitti con Sodium/Iris).',
    category: 'performance',
    icon: 'Flame',
    enabled: false,
    isHud: false,
    color: '#F43F5E',
    tags: ['vulkan', 'vulkanmod', 'fps', 'gpu', 'oneclient'],
    badge: 'VULKAN API',
    settings: { modrinthSlug: 'vulkanmod', uniqueOpaque: true, entityCulling: true },
    schema: [
      { key: 'uniqueOpaque', label: 'Ottimizzazione Unique Opaque', type: 'boolean' },
      { key: 'entityCulling', label: 'Culling Entità GPU Vulkan', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-sodium',
    name: 'Sodium Engine',
    description: 'Motore di rendering OpenGL moderno sostitutivo: fino a +300% FPS e zero micro-stutter sui chunk.',
    category: 'performance',
    icon: 'Rocket',
    enabled: true,
    isHud: false,
    color: '#10B981',
    tags: ['sodium', 'fps', 'opengl', 'modrinth'],
    badge: '+300% FPS',
    settings: { modrinthSlug: 'sodium', chunkBuilderThreads: 0, alwaysDeferChunkUpdates: true, useBlockFaceCulling: true },
    schema: [
      { key: 'chunkBuilderThreads', label: 'Thread Chunk (0 = Automatico)', type: 'slider', min: 0, max: 16, step: 1 },
      { key: 'alwaysDeferChunkUpdates', label: 'Aggiornamenti Chunk Differiti (Fluido)', type: 'boolean' },
      { key: 'useBlockFaceCulling', label: 'Culling Facce Blocchi Nascosti', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-lithium',
    name: 'Lithium',
    description: 'Ottimizzazione generale di fisica, AI dei mob, collisioni e chunk ticking senza alterare il vanilla.',
    category: 'performance',
    icon: 'Cpu',
    enabled: true,
    isHud: false,
    color: '#06B6D4',
    tags: ['lithium', 'physics', 'tps', 'modrinth'],
    badge: 'AUTO-SYNC',
    settings: { modrinthSlug: 'lithium', optimizeAi: true, optimizeCollisions: true },
    schema: [
      { key: 'optimizeAi', label: 'Ottimizza AI Mob', type: 'boolean' },
      { key: 'optimizeCollisions', label: 'Ottimizza Motore Collisioni', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-ferritecore',
    name: 'FerriteCore',
    description: 'Riduce l’uso della memoria RAM fino al 45% eliminando duplicazioni dei BlockState.',
    category: 'performance',
    icon: 'MemoryStick',
    enabled: true,
    isHud: false,
    color: '#8B5CF6',
    tags: ['ferritecore', 'ram', 'memory', 'modrinth'],
    badge: '-45% RAM',
    settings: { modrinthSlug: 'ferrite-core', compactBlockStates: true },
    schema: [{ key: 'compactBlockStates', label: 'Compattazione BlockStates', type: 'boolean' }]
  }),
  makeMod({
    id: 'perf-entityculling',
    name: 'EntityCulling',
    description: 'Usa path-tracing asincrono per non renderizzare mob, chest ed entità nascoste dietro i muri.',
    category: 'performance',
    icon: 'ScanEye',
    enabled: true,
    isHud: false,
    color: '#38BDF8',
    tags: ['entityculling', 'fps', 'culling', 'modrinth'],
    settings: { modrinthSlug: 'entityculling', tracingDistance: 128, skipBlockEntities: true },
    schema: [
      { key: 'tracingDistance', label: 'Distanza Culling', type: 'slider', min: 32, max: 256, step: 16, unit: 'm' },
      { key: 'skipBlockEntities', label: 'Applica anche a Chest/Cartelli', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-immediatelyfast',
    name: 'ImmediatelyFast',
    description: 'Accelera il rendering in modalità immediata per HUD, testo, mappe, particelle ed entità.',
    category: 'performance',
    icon: 'GaugeCircle',
    enabled: true,
    isHud: false,
    color: '#34D399',
    tags: ['immediatelyfast', 'hud', 'batching', 'modrinth'],
    badge: 'ULTRA FLUID',
    settings: { modrinthSlug: 'immediatelyfast', hudBatching: true, fontAtlasResizing: true },
    schema: [
      { key: 'hudBatching', label: 'Batching HUD Accelerato', type: 'boolean' },
      { key: 'fontAtlasResizing', label: 'Ottimizzazione Testo Dinamico', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-dynamicfps',
    name: 'Dynamic FPS',
    description: 'Riduce automaticamente l’uso GPU/CPU all’1% quando Minecraft è in background o minimizzato.',
    category: 'performance',
    icon: 'BatteryCharging',
    enabled: true,
    isHud: false,
    color: '#F59E0B',
    tags: ['dynamicfps', 'background', 'power', 'modrinth'],
    settings: { modrinthSlug: 'dynamic-fps', unfocusedFps: 15, muteWhenMinimized: false },
    schema: [
      { key: 'unfocusedFps', label: 'Limite FPS in Background', type: 'slider', min: 1, max: 60, step: 1 },
      { key: 'muteWhenMinimized', label: 'Silenzia Audio se Minimizzato', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-iris',
    name: 'Iris Shaders',
    description: 'Supporto completo ad alta velocità per tutti gli Shader Pack OptiFine direttamente sopra Sodium.',
    category: 'performance',
    icon: 'Sparkle',
    enabled: true,
    isHud: false,
    color: '#EC4899',
    tags: ['iris', 'shaders', 'sodium', 'modrinth'],
    settings: { modrinthSlug: 'iris', enableShaders: false, maxShadowDistance: 12 },
    schema: [
      { key: 'enableShaders', label: 'Attiva Pipeline Shader', type: 'boolean' },
      { key: 'maxShadowDistance', label: 'Distanza Ombre Shader', type: 'slider', min: 4, max: 32, step: 2, unit: 'chunk' }
    ]
  }),
  makeMod({
    id: 'perf-continuity',
    name: 'Continuity (Connected Textures)',
    description: 'Abilita Connected Textures ed Emissive Textures in stile OptiFine su Fabric + Sodium.',
    category: 'performance',
    icon: 'Grid2x2',
    enabled: true,
    isHud: false,
    color: '#06B6D4',
    tags: ['continuity', 'ctm', 'glass', 'modrinth'],
    settings: { modrinthSlug: 'continuity', connectedTextures: true, emissiveTextures: true },
    schema: [
      { key: 'connectedTextures', label: 'Connected Textures (CTM)', type: 'boolean' },
      { key: 'emissiveTextures', label: 'Texture Emissive Luminose', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'auto-optifine',
    name: 'Auto-OptiFine (Suite Completa)',
    description: 'Installa automaticamente la parity OptiFine moderna su Fabric: Iris Shaders, ETF, EMF, Dynamic Lights e Continuity.',
    category: 'performance',
    icon: 'Sparkles',
    enabled: false,
    isHud: false,
    color: '#A855F7',
    tags: ['optifine', 'iris', 'etf', 'emf', 'dynamic-lights', 'zoom'],
    settings: { dynamicLights: true, entityTextures: true, entityModels: true },
    schema: [
      { key: 'dynamicLights', label: 'Luci Dinamiche (torce in mano)', type: 'boolean' },
      { key: 'entityTextures', label: 'Texture Entita Custom (ETF)', type: 'boolean' },
      { key: 'entityModels', label: 'Modelli Entita Custom (EMF)', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'perf-badoptimizations',
    name: 'BadOptimizations',
    description: 'Elimina calcoli CPU inutili su lightmap, cielo, debug e toasts ad ogni frame (+FPS gratuiti).',
    category: 'performance',
    icon: 'Zap',
    enabled: true,
    isHud: false,
    color: '#22D3EE',
    tags: ['badoptimizations', 'fps', 'cpu', 'modrinth'],
    badge: 'POTATO BOOST',
    settings: { modrinthSlug: 'badoptimizations' },
    schema: []
  }),
  makeMod({
    id: 'perf-sodium-extra',
    name: 'Sodium Extra + Reese Options',
    description: 'Controllo granulare su animazioni, particelle, nebbia e dettagli per aumentare drasticamente gli FPS su GPU integrate.',
    category: 'performance',
    icon: 'SlidersHorizontal',
    enabled: true,
    isHud: false,
    color: '#10B981',
    tags: ['sodium-extra', 'reeses-sodium-options', 'fps', 'potato'],
    badge: 'TURBO GPU',
    settings: { modrinthSlug: 'sodium-extra' },
    schema: []
  }),
  makeMod({
    id: 'perf-moreculling',
    name: 'MoreCulling',
    description: 'Nasconde automaticamente foglie, cornici, quadri, cartelli e chest non visibili dalla telecamera.',
    category: 'performance',
    icon: 'Layers',
    enabled: true,
    isHud: false,
    color: '#34D399',
    tags: ['moreculling', 'culling', 'fps', 'leaves'],
    badge: 'EXTRA CULL',
    settings: { modrinthSlug: 'moreculling' },
    schema: []
  }),
  makeMod({
    id: 'perf-krypton',
    name: 'Krypton Network Stack',
    description: 'Ottimizza la compressione e i buffer di rete Velocity in multiplayer per ping e frame-time più stabili.',
    category: 'performance',
    icon: 'Wifi',
    enabled: true,
    isHud: false,
    color: '#A78BFA',
    tags: ['krypton', 'network', 'ping', 'fps'],
    badge: 'NET BOOST',
    settings: { modrinthSlug: 'krypton' },
    schema: []
  }),
  makeMod({
    id: 'perf-fabric-core',
    name: 'Fabric API + ModMenu + Cloth',
    description: 'Dipendenze core ufficiali scaricate, verificate via SHA-512 e preconfigurate in automatico per la versione scelta.',
    category: 'performance',
    icon: 'Blocks',
    enabled: true,
    isHud: false,
    color: '#7C3AED',
    tags: ['fabric-api', 'modmenu', 'cloth-config', 'core'],
    badge: 'AUTO-DEP',
    settings: { modrinthSlug: 'fabric-api', includeModMenu: true, includeClothConfig: true },
    schema: [
      { key: 'includeModMenu', label: 'Includi ModMenu In-Game', type: 'boolean' },
      { key: 'includeClothConfig', label: 'Includi Cloth Config API', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'epic-3d-armor',
    name: 'Armature 3D Epiche & Trim Luminescenti',
    description:
      'Piastre stratificate HD in stile Model Foundry: corazze, spallacci a 3 strati, creste, tassetti e sabaton per Netherite, Diamante, Oro, Ferro, Rame, Chainmail e Cuoio, con Trim luminescenti.',
    category: 'world',
    icon: 'Shield',
    enabled: true,
    isHud: false,
    color: '#A855F7',
    tags: ['armor', '3d', 'trim', 'emissive', 'auto-texture', 'netherite', 'copper', 'chainmail'],
    badge: '3D + GLOW',
    settings: { sculpted3D: true, glowingTrims: true, emissiveBoost: 0.9 },
    schema: [
      { key: 'sculpted3D', label: 'Armatura 3D Scultorea (disattiva per la vanilla)', type: 'boolean' },
      { key: 'glowingTrims', label: 'Trim & Gemme Luminescenti', type: 'boolean' },
      { key: 'emissiveBoost', label: 'Intensità Bagliore Corazza', type: 'slider', min: 0.2, max: 1.0, step: 0.1 }
    ]
  }),
  makeMod({
    id: 'sword-3d-slash',
    name: 'Slash 3D Spada & Scintille',
    description: 'Genera archi di fendente 3D luminosi a mezza luna con scintille ad ogni attacco con spada o ascia in 1a e 3a persona.',
    category: 'pvp',
    icon: 'Swords',
    enabled: true,
    isHud: false,
    color: '#C084FC',
    tags: ['sword', 'slash', '3d', 'combat', 'pvp'],
    badge: 'VFX 3D',
    settings: { style: 'obsidian', firstPerson: true },
    schema: [
      {
        key: 'style',
        label: 'Stile Fendente',
        type: 'select',
        options: [
          { label: 'Ossidiana Viola', value: 'obsidian' },
          { label: 'Ciano Cyber', value: 'cyber' },
          { label: 'Cremisi Sangue', value: 'crimson' }
        ]
      },
      { key: 'firstPerson', label: 'Visibile in Prima Persona', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'enhanced-enchant-glint',
    name: 'Enchant Ultra-Visibili',
    description: 'Rigenera e potenzia al massimo la brillantezza degli incantamenti su armi, armature e oggetti con doppio riflesso viola-ciano.',
    category: 'world',
    icon: 'Sparkles',
    enabled: true,
    isHud: false,
    color: '#22D3EE',
    tags: ['enchant', 'glint', 'glow', 'auto-texture'],
    badge: 'ULTRA GLINT',
    settings: { intensity: 1.0 },
    schema: [
      { key: 'intensity', label: 'Visibilità Glint', type: 'slider', min: 0.4, max: 1.0, step: 0.1 }
    ]
  }),
  makeMod({
    id: 'reactive-auras',
    name: 'Aure Reattive 3D (Caduta & Combattimento)',
    description: 'Attiva automaticamente scie e anelli 3D attorno al personaggio in caduta libera, all atterraggio e durante i combattimenti.',
    category: 'world',
    icon: 'Flame',
    enabled: true,
    isHud: false,
    color: '#F43F5E',
    tags: ['aura', 'reactive', 'fall', 'combat', '3d'],
    badge: 'REATTIVA',
    settings: { fallAura: true, combatAura: true, landingShockwave: true },
    schema: [
      { key: 'fallAura', label: 'Aura Scia di Caduta Libera', type: 'boolean' },
      { key: 'combatAura', label: 'Aura Runica in Combattimento', type: 'boolean' },
      { key: 'landingShockwave', label: 'Onda d Urto all Atterraggio', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'obsidian-dynamic-island',
    name: 'Dynamic Island (Stile iPhone)',
    description: 'Pillola OLED nera pura stile iPhone in alto al centro (senza blur/liquid glass, senza FPS, nascosta su ESC) per musica PC, inviti Host World, amici, progressi e cooldown.',
    category: 'hud',
    icon: 'Radio',
    enabled: true,
    isHud: false,
    color: '#A855F7',
    tags: ['dynamic-island', 'media', 'notifications', 'hud', 'liquid-glass'],
    badge: 'SMART PILL',
    settings: { showMedia: true, showFriendsAndInvites: true, showAdvancements: true, showCooldowns: true },
    schema: [
      { key: 'showMedia', label: 'Musica PC (Titolo & Copertina)', type: 'boolean' },
      { key: 'showFriendsAndInvites', label: 'Amici & Inviti Host World', type: 'boolean' },
      { key: 'showAdvancements', label: 'Progressi Sbloccati', type: 'boolean' },
      { key: 'showCooldowns', label: 'Timer Ender Pearl & Totem', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'kawase-blur-ui',
    name: 'Sfocatura Reale (Kawase Blur)',
    description: 'Applica una sfocatura GPU fluida in tempo reale dietro menu di pausa, inventario, Tab List, chat e scoreboard in stile Liquid Glass.',
    category: 'world',
    icon: 'Eye',
    enabled: true,
    isHud: false,
    color: '#8B5CF6',
    tags: ['blur', 'kawase', 'liquid-glass', 'ui'],
    badge: 'LIQUID GLASS',
    settings: { blurRadius: 8, blurMenus: true, blurHudPanels: false },
    schema: [
      { key: 'blurRadius', label: 'Intensità Sfocatura', type: 'slider', min: 4, max: 14, step: 1 },
      { key: 'blurMenus', label: 'Sfoca Menu & Inventario', type: 'boolean' },
      { key: 'blurHudPanels', label: 'Sfoca Chat, Tab & Scoreboard', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'holographic-tooltips',
    name: 'Tooltip Olografici Liquid Glass',
    description: 'Riquadri descrizione oggetti con vetro scuro sfocato, bordo colorato dinamico per rarità/incantamento e riflesso diagonale al cursore.',
    category: 'world',
    icon: 'Layers',
    enabled: true,
    isHud: false,
    color: '#E879F9',
    tags: ['tooltip', 'holographic', 'rarity', 'liquid-glass'],
    badge: 'OLOGRAMMA',
    settings: { rarityBorder: true, cursorSheen: true },
    schema: [
      { key: 'rarityBorder', label: 'Bordo Dinamico per Rarità / Enchant', type: 'boolean' },
      { key: 'cursorSheen', label: 'Riflesso Diagonale sul Cursore', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'liquid-glass-chat',
    name: 'Chat Pulita (Senza Sfondo)',
    description:
      'Chat completamente trasparente senza sfocatura ne riquadri scuri: solo testo nitido con ombra, orario discreto, barra laterale viola sulle menzioni e copia rapida al click.',
    category: 'world',
    icon: 'MessageSquare',
    enabled: true,
    isHud: false,
    color: '#A855F7',
    tags: ['chat', 'compact', 'minimal', 'copy', 'mentions'],
    badge: 'SLIM UI',
    settings: { compact: true, timestamps: true, highlightMentions: true, clickToCopy: true, slideAnimation: true },
    schema: [
      { key: 'compact', label: 'Modalità Compatta (testo su una riga, zero card)', type: 'boolean' },
      { key: 'timestamps', label: 'Mostra Orario (HH:mm)', type: 'boolean' },
      { key: 'highlightMentions', label: 'Evidenzia Menzioni Nome', type: 'boolean' },
      { key: 'clickToCopy', label: 'Copia Messaggio al Click', type: 'boolean' },
      { key: 'slideAnimation', label: 'Animazione Ingresso Morbida', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'liquid-glass-tablist',
    name: 'Tab List Liquid Glass',
    description:
      'La lista player si espande direttamente dalla Dynamic Island con una morfosi fluida, righe slim, teste smussate, ping colorato e badge Obsidian.',
    category: 'hud',
    icon: 'Users',
    enabled: true,
    isHud: false,
    color: '#06B6D4',
    tags: ['tab', 'tablist', 'ping', 'liquid-glass', 'obsidian', 'dynamic-island'],
    badge: 'ISLAND MORPH',
    settings: { numericPing: true, roundedHeads: true, obsidianBadge: true },
    schema: [
      { key: 'numericPing', label: 'Ping Numerico Colorato (ms)', type: 'boolean' },
      { key: 'roundedHeads', label: 'Teste Player Smussate', type: 'boolean' },
      { key: 'obsidianBadge', label: 'Icona Obsidian Sui Giocatori', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'combat-auto-optimizer',
    name: 'Combat Turbo (Boss & PvP Pesante)',
    description:
      'Durante boss fight (Wither, Ender Dragon, Warden) o PvP intenso sospende automaticamente Shader Iris, aure 3D ed effetti di uccisione, ripristinandoli a fine scontro.',
    category: 'performance',
    icon: 'ShieldAlert',
    enabled: true,
    isHud: false,
    color: '#F43F5E',
    tags: ['combat', 'turbo', 'fps', 'boss', 'wither', 'pvp', 'shaders', 'auto'],
    badge: 'COMBAT FPS',
    settings: {
      disableShaders: true,
      disableAuras: true,
      disableKillEffects: true,
      triggerOnBosses: true,
      triggerOnHeavyPvp: true,
      restoreDelaySec: 12
    },
    schema: [
      { key: 'disableShaders', label: 'Disattiva Shader Iris in Combat', type: 'boolean' },
      { key: 'disableAuras', label: 'Disattiva Aure 3D in Combat', type: 'boolean' },
      { key: 'disableKillEffects', label: 'Disattiva Effetti Uccisione in Combat', type: 'boolean' },
      { key: 'triggerOnBosses', label: 'Attiva su Boss (Wither / Dragon / Warden)', type: 'boolean' },
      { key: 'triggerOnHeavyPvp', label: 'Attiva su PvP Pesante / Esplosioni', type: 'boolean' },
      { key: 'restoreDelaySec', label: 'Attesa Ripristino Fine Scontro', type: 'slider', min: 5, max: 30, step: 1, unit: 's' }
    ]
  }),
  makeMod({
    id: 'chest-item-search',
    name: 'Cerca Item nelle Casse [G]',
    description:
      'Indicizza localmente (client-side) tutte le casse, barili, shulker e fornaci che apri. Premi G in gioco o passando su un item in inventario per illuminare le casse attraverso i muri.',
    category: 'world',
    icon: 'Search',
    enabled: true,
    isHud: false,
    keybind: 'KEY_G',
    color: '#F59E0B',
    tags: ['chest', 'search', 'highlight', 'casse', 'client-side', 'qol', 'items'],
    badge: 'CLIENT-SIDE',
    settings: {
      highlightSeconds: 18,
      maxDistance: 64,
      showThroughWalls: true
    },
    schema: [
      { key: 'highlightSeconds', label: 'Durata Evidenziazione Casse', type: 'slider', min: 5, max: 60, step: 1, unit: 's' },
      { key: 'maxDistance', label: 'Raggio Massimo Ricerca', type: 'slider', min: 16, max: 128, step: 8, unit: 'm' },
      { key: 'showThroughWalls', label: 'Mostra Badge Attraverso i Muri', type: 'boolean' }
    ]
  }),
  makeMod({
    id: 'player-health-indicator',
    name: 'Cuori sopra i Player',
    description:
      'Mostra i cuori o gli HP rimanenti di ogni giocatore sopra o sotto la sua nametag in stile Lunar Client (con cuori d oro di assorbimento opzionali). Disattivata di default.',
    category: 'pvp',
    icon: 'Heart',
    enabled: false,
    isHud: false,
    color: '#EF4444',
    tags: ['health', 'hearts', 'cuori', 'hp', 'nametag', 'pvp', 'lunar'],
    badge: 'PVP',
    settings: { style: 'hearts', showAbsorption: true, position: 'above' },
    schema: [
      {
        key: 'style',
        label: 'Stile Indicatore',
        type: 'select',
        options: [
          { value: 'hearts', label: 'Cuori Numerici (10)' },
          { value: 'hp', label: 'Punti Vita HP (20)' },
          { value: 'bar', label: 'Barra di Cuori' }
        ]
      },
      { key: 'showAbsorption', label: 'Mostra Cuori Oro (Absorption)', type: 'boolean' },
      {
        key: 'position',
        label: 'Posizione rispetto al Nome',
        type: 'select',
        options: [
          { value: 'above', label: 'Sopra la Nametag' },
          { value: 'below', label: 'Sotto la Nametag' }
        ]
      }
    ]
  }),
  makeMod({
    id: 'freecam',
    name: 'Free Camera (Fair-Play)',
    description:
      'Telecamera libera stile Spectator (tasto F6, rotellina velocita, click centrale reset) con protezione Fair-Play anti-XRay: collisione solida con i muri, limite 48m su server multiplayer, zero packet spoofing e uscita immediata se colpito.',
    category: 'world',
    icon: 'Video',
    enabled: true,
    isHud: false,
    keybind: 'KEY_F6',
    color: '#38BDF8',
    tags: ['freecam', 'camera', 'spectator', 'fairplay', 'cinematic', 'screenshot'],
    badge: 'FAIR-PLAY',
    settings: {
      hotkey: 'F6',
      baseSpeed: 1.0,
      smoothInertia: true,
      horizontalOnly: false,
      exitOnDamage: true,
      showHudPill: true,
      invertPitch: false,
      spNoclip: false,
      maxDistance: 48
    },
    schema: [
      {
        key: 'hotkey',
        label: 'Tasto Attivazione',
        type: 'select',
        options: [
          { value: 'F6', label: 'F6 (Predefinito)' },
          { value: 'F8', label: 'F8' },
          { value: 'H', label: 'H' },
          { value: 'X', label: 'X' }
        ]
      },
      { key: 'baseSpeed', label: 'Velocita Volo Base', type: 'slider', min: 0.3, max: 3.0, step: 0.1, unit: 'x' },
      { key: 'smoothInertia', label: 'Inerzia Fluida Stile Spectator', type: 'boolean' },
      { key: 'horizontalOnly', label: 'Volo Solo Orizzontale (WASD)', type: 'boolean' },
      { key: 'exitOnDamage', label: 'Esci Automaticamente se Colpito', type: 'boolean' },
      { key: 'showHudPill', label: 'Mostra Pillola Stato HUD', type: 'boolean' },
      { key: 'invertPitch', label: 'Inverti Asse Verticale', type: 'boolean' },
      { key: 'spNoclip', label: 'Attraversa Blocchi (Solo SP / Creative)', type: 'boolean' }
    ]
  })
]

interface LunarModsStoreState {
  mods: ModConfig[]
  xaeroDefaultMigratedV61?: boolean
  superBrightnessMigratedV62?: boolean
  lunarMinimapMigratedV63?: boolean
  fpsRecoveryMigratedV65?: boolean
  toggleMod: (id: string) => void
  toggleFavorite: (id: string) => void
  updateMod: (id: string, partial: Partial<ModConfig>) => void
  updateModSetting: (id: string, key: string, value: string | number | boolean | number[] | string[]) => void
  updateHudPosition: (id: string, hud: Partial<HudPosition>) => void
  resetHudLayout: () => void
  enableAllInCategory: (category: ModConfig['category'], enabled: boolean) => void
  applyPresetProfile: (preset: 'pvp' | 'smp' | 'ultra-fps') => void
  replaceAllMods: (incoming: ModConfig[]) => void
  applyIngameHudOverrides: (overrides: Record<string, Record<string, unknown>>) => void
}

function broadcastModsSync(mods: ModConfig[], eventType: string, payload?: unknown): void {
  if (typeof window !== 'undefined' && window.clientAPI) {
    window.clientAPI.syncLiveBridge(eventType, payload ?? { mods }).catch(() => {})
    window.clientAPI.configSet('lunarMods', mods).catch(() => {})
  }
}

export const useLunarModsStore = create<LunarModsStoreState>()(
  persist(
    (set, get) => ({
      mods: INITIAL_LUNAR_MODS,

      toggleMod: (id) =>
        set((state) => {
          const mods = state.mods.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m))
          const target = mods.find((m) => m.id === id)
          broadcastModsSync(mods, 'UPDATE_MOD_CONFIG', target)
          return { mods }
        }),

      toggleFavorite: (id) =>
        set((state) => {
          const mods = state.mods.map((m) => (m.id === id ? { ...m, favorite: !m.favorite } : m))
          broadcastModsSync(mods, 'SYNC_FULL_STATE', { mods })
          return { mods }
        }),

      updateMod: (id, partial) =>
        set((state) => {
          const mods = state.mods.map((m) => (m.id === id ? { ...m, ...partial } : m))
          const target = mods.find((m) => m.id === id)
          broadcastModsSync(mods, 'UPDATE_MOD_CONFIG', target)
          return { mods }
        }),

      updateModSetting: (id, key, value) =>
        set((state) => {
          const mods = state.mods.map((m) =>
            m.id === id ? { ...m, settings: { ...m.settings, [key]: value } } : m
          )
          const target = mods.find((m) => m.id === id)
          broadcastModsSync(mods, 'UPDATE_MOD_CONFIG', target)
          return { mods }
        }),

      updateHudPosition: (id, hud) =>
        set((state) => {
          const mods = state.mods.map((m) =>
            m.id === id && m.hud ? { ...m, hud: { ...m.hud, ...hud } } : m
          )
          const layout = mods
            .filter((m) => m.isHud && m.hud)
            .map((m) => ({ id: m.id, enabled: m.enabled, hud: m.hud }))
          broadcastModsSync(mods, 'UPDATE_HUD_LAYOUT', layout)
          return { mods }
        }),

      resetHudLayout: () =>
        set((state) => {
          const defaults = new Map(INITIAL_LUNAR_MODS.map((m) => [m.id, m.hud]))
          const mods = state.mods.map((m) =>
            m.isHud && defaults.get(m.id) ? { ...m, hud: { ...defaults.get(m.id)! } } : m
          )
          broadcastModsSync(mods, 'UPDATE_HUD_LAYOUT', mods.filter((m) => m.isHud))
          return { mods }
        }),

      enableAllInCategory: (category, enabled) =>
        set((state) => {
          const mods = state.mods.map((m) => (m.category === category ? { ...m, enabled } : m))
          broadcastModsSync(mods, 'SYNC_FULL_STATE', { mods })
          return { mods }
        }),

      applyPresetProfile: (preset) => {
        const pvpIds = new Set([
          'minimap-xaero', 'fps-counter', 'cps-counter', 'keystrokes', 'armor-status', 'potion-effects',
          'reach-display', 'combo-counter', 'ping-display', 'target-hud',
          'togglesprint-sneak', 'freelook-360', 'freecam', 'smooth-zoom', 'crosshair-customizer',
          'hit-color', 'old-animations', 'viewmodel-customizer', 'low-fire-shield',
          'no-hurt-cam', 'autogg-glhf', 'autotext-macros', 'fullbright', 'dynamic-lights', 'time-weather-changer',
          'particle-multiplier', 'block-outline', 'tnt-timer', 'chat-tweaks', 'nametag-tweaks',
          'sound-modifier', 'borderless-fullscreen',
          'epic-3d-armor', 'sword-3d-slash', 'enhanced-enchant-glint', 'reactive-auras',
          'obsidian-dynamic-island', 'kawase-blur-ui', 'holographic-tooltips', 'liquid-glass-chat', 'liquid-glass-tablist',
          'combat-auto-optimizer', 'chest-item-search',
          'perf-sodium', 'perf-lithium', 'perf-ferritecore', 'perf-entityculling',
          'perf-immediatelyfast', 'perf-dynamicfps', 'perf-badoptimizations',
          'perf-sodium-extra', 'perf-moreculling', 'perf-krypton', 'perf-fabric-core'
        ])
        const smpIds = new Set([
          'minimap-xaero', 'fps-counter', 'coordinates-hud', 'bossbar-compass', 'armor-status', 'potion-effects',
          'ping-display', 'clock-session-timer', 'togglesprint-sneak', 'freelook-360', 'freecam', 'smooth-zoom',
          'scrollable-tooltips', 'inventory-hud', 'fullbright', 'dynamic-lights', 'waypoints-manager',
          'clear-glass-water', 'chat-tweaks', 'screenshot-manager',
          'borderless-fullscreen', 'epic-3d-armor', 'sword-3d-slash', 'enhanced-enchant-glint', 'reactive-auras',
          'obsidian-dynamic-island', 'kawase-blur-ui', 'holographic-tooltips', 'liquid-glass-chat', 'liquid-glass-tablist',
          'combat-auto-optimizer', 'chest-item-search',
          'perf-sodium', 'perf-lithium', 'perf-ferritecore',
          'perf-entityculling', 'perf-immediatelyfast', 'perf-dynamicfps',
          'perf-badoptimizations', 'perf-sodium-extra', 'perf-moreculling', 'perf-krypton',
          'perf-iris', 'perf-continuity', 'perf-fabric-core'
        ])
        const ultraFpsIds = new Set([
          'fps-counter', 'ping-display', 'togglesprint-sneak', 'smooth-zoom', 'fullbright',
          'no-hurt-cam', 'low-fire-shield', 'borderless-fullscreen',
          'perf-sodium', 'perf-lithium', 'perf-ferritecore', 'perf-entityculling',
          'perf-immediatelyfast', 'perf-dynamicfps', 'perf-badoptimizations',
          'perf-sodium-extra', 'perf-moreculling', 'perf-krypton', 'perf-fabric-core'
        ])
        const target = preset === 'pvp' ? pvpIds : preset === 'smp' ? smpIds : ultraFpsIds
        const mods = get().mods.map((m) => ({ ...m, enabled: target.has(m.id) }))
        broadcastModsSync(mods, 'SYNC_FULL_STATE', { mods })
        set({ mods })
      },

      replaceAllMods: (incoming) => {
        if (!Array.isArray(incoming) || incoming.length === 0) return
        const savedMap = new Map(incoming.map((m) => [m.id, m]))
        const mergedMods = INITIAL_LUNAR_MODS.map((def) => {
          const saved = savedMap.get(def.id)
          if (!saved) return def
          return {
            ...def,
            enabled: saved.enabled,
            favorite: saved.favorite ?? false,
            color: saved.color ?? def.color,
            backgroundColor: saved.backgroundColor ?? def.backgroundColor,
            backgroundOpacity: saved.backgroundOpacity ?? def.backgroundOpacity,
            borderEnabled: saved.borderEnabled ?? def.borderEnabled,
            textShadow: saved.textShadow ?? def.textShadow,
            chroma: saved.chroma ?? def.chroma,
            keybind: saved.keybind ?? def.keybind,
            hud: saved.hud ? { ...def.hud, ...saved.hud } : def.hud,
            settings: { ...def.settings, ...saved.settings }
          }
        })
        broadcastModsSync(mergedMods, 'SYNC_FULL_STATE', { mods: mergedMods })
        set({ mods: mergedMods })
      },

      applyIngameHudOverrides: (overrides) => {
        if (!overrides || typeof overrides !== 'object') return
        set((state) => ({
          mods: state.mods.map((m) => {
            const ov = overrides[m.id]
            if (!ov || typeof ov !== 'object') return m
            const nextHud =
              ov.hud && typeof ov.hud === 'object' && m.hud
                ? {
                    ...m.hud,
                    ...(typeof (ov.hud as { x?: unknown }).x === 'number'
                      ? { x: (ov.hud as { x: number }).x }
                      : {}),
                    ...(typeof (ov.hud as { y?: unknown }).y === 'number'
                      ? { y: (ov.hud as { y: number }).y }
                      : {}),
                    ...(typeof (ov.hud as { scale?: unknown }).scale === 'number'
                      ? { scale: (ov.hud as { scale: number }).scale }
                      : {})
                  }
                : m.hud
            const nextSettings =
              ov.settings && typeof ov.settings === 'object'
                ? { ...m.settings, ...(ov.settings as ModConfig['settings']) }
                : m.settings
            return {
              ...m,
              enabled: typeof ov.enabled === 'boolean' ? ov.enabled : m.enabled,
              color: typeof ov.color === 'string' ? ov.color : m.color,
              backgroundOpacity:
                typeof ov.backgroundOpacity === 'number' ? ov.backgroundOpacity : m.backgroundOpacity,
              borderEnabled: typeof ov.borderEnabled === 'boolean' ? ov.borderEnabled : m.borderEnabled,
              textShadow: typeof ov.textShadow === 'boolean' ? ov.textShadow : m.textShadow,
              chroma: typeof ov.chroma === 'boolean' ? ov.chroma : m.chroma,
              hud: nextHud,
              settings: nextSettings
            }
          })
        }))
      }
    }),
    {
      name: 'obsidian-lunar-mods-v2',
      storage: createJSONStorage(() => localStorage),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<LunarModsStoreState> | undefined
        if (!persisted?.mods?.length) {
          return {
            ...currentState,
            xaeroDefaultMigratedV61: true,
            superBrightnessMigratedV62: true,
            lunarMinimapMigratedV63: true,
            fpsRecoveryMigratedV65: true
          }
        }
        const needsXaeroMigration = !persisted.xaeroDefaultMigratedV61
        const needsBrightnessMigration = !persisted.superBrightnessMigratedV62
        const needsLunarMinimapMigration = !persisted.lunarMinimapMigratedV63
        const needsFpsRecoveryV65 = !persisted.fpsRecoveryMigratedV65
        // Merge saved user settings into full catalog so new mods never disappear
        const savedMap = new Map(persisted.mods.map((m) => [m.id, m]))
        const mergedMods = INITIAL_LUNAR_MODS.map((def) => {
          const saved = savedMap.get(def.id)
          if (!saved) return def
          const nextSettings = { ...def.settings, ...saved.settings }
          let nextKeybind = saved.keybind ?? def.keybind
          let nextEnabled = saved.enabled
          if (needsXaeroMigration && def.id === 'minimap-xaero') {
            nextSettings.engine = 'xaero'
            nextSettings.includeWorldMap = true
            nextEnabled = true
          }
          if (needsLunarMinimapMigration && def.id === 'minimap-xaero') {
            nextSettings.engine = 'obsidian'
            nextSettings.shape = 'circle'
            nextSettings.waypoints = true
            nextEnabled = true
          }
          if (needsLunarMinimapMigration && def.id === 'dynamic-lights') {
            nextEnabled = true
          }
          if (needsFpsRecoveryV65 && def.id === 'kawase-blur-ui') {
            nextSettings.blurHudPanels = false
          }
          if (needsFpsRecoveryV65 && def.id === 'dynamic-lights') {
            nextSettings.mode = 'fast'
            nextSettings.entities = false
            nextSettings.blockEntities = false
          }
          if (needsBrightnessMigration && def.id === 'fullbright') {
            if (nextKeybind === 'KEY_G') nextKeybind = 'KEY_F7'
            if (nextSettings.mode === 'gamma') {
              nextSettings.mode = 'super-bright'
              nextSettings.gammaPercent = 1500
            }
          }
          return {
            ...def,
            enabled: nextEnabled,
            favorite: saved.favorite ?? false,
            color: saved.color ?? def.color,
            backgroundColor: saved.backgroundColor ?? def.backgroundColor,
            backgroundOpacity: saved.backgroundOpacity ?? def.backgroundOpacity,
            borderEnabled: saved.borderEnabled ?? def.borderEnabled,
            textShadow: saved.textShadow ?? def.textShadow,
            chroma: saved.chroma ?? def.chroma,
            keybind: nextKeybind,
            hud: saved.hud ? { ...def.hud, ...saved.hud } : def.hud,
            settings: nextSettings
          }
        })
        return {
          ...currentState,
          mods: mergedMods,
          xaeroDefaultMigratedV61: true,
          superBrightnessMigratedV62: true,
          lunarMinimapMigratedV63: true,
          fpsRecoveryMigratedV65: true
        }
      }
    }
  )
)
