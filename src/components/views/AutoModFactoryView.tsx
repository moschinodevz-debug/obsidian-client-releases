import React, { useState } from 'react'
import {
  Cpu,
  Sparkles,
  Download,
  Trash2,
  Plus,
  Flame,
  Wrench,
  Gauge,
  CheckCircle2,
  Loader2,
  PackageCheck,
  Share2,
  Eye,
  Terminal,
  LayoutTemplate
} from 'lucide-react'
import { useAutoModStore } from '@/store/useAutoModStore'
import { useClientStore } from '@/store/useClientStore'
import type { AutoHudCondition, AutoMacroStep, AutoModRecipe } from '@/types/client'

const HUD_VARIABLES = [
  '{fps}',
  '{cps}',
  '{ping}',
  '{x}',
  '{y}',
  '{z}',
  '{bps}',
  '{biome}',
  '{facing}',
  '{durability}',
  '{ram}',
  '{time}'
]

type StudioTab = 'hud' | 'macro' | 'visual'

export const AutoModFactoryView: React.FC = () => {
  const recipes = useAutoModStore((s) => s.recipes)
  const buildingId = useAutoModStore((s) => s.buildingId)
  const addOrUpdateRecipe = useAutoModStore((s) => s.addOrUpdateRecipe)
  const removeRecipe = useAutoModStore((s) => s.removeRecipe)
  const toggleRecipe = useAutoModStore((s) => s.toggleRecipe)
  const setBuildingId = useAutoModStore((s) => s.setBuildingId)
  const setLastPackApplied = useAutoModStore((s) => s.setLastPackApplied)

  const profile = useClientStore((s) => s.profile)
  const pushToast = useClientStore((s) => s.pushToast)

  const [studioTab, setStudioTab] = useState<StudioTab>('hud')
  const [modName, setModName] = useState('Obsidian Smart HUD')
  const [accentColor, setAccentColor] = useState('#7C3AED')

  // HUD Studio state
  const [hudTemplate, setHudTemplate] = useState('[{fps} FPS | {ping}ms | {x} {y} {z} ({facing})]')
  const [hudChroma, setHudChroma] = useState(false)
  const [hudConditions, setHudConditions] = useState<AutoHudCondition[]>([
    { variable: 'fps', operator: '<', threshold: 60, alertColor: '#F43F5E' },
    { variable: 'durability', operator: '<', threshold: 20, alertColor: '#F59E0B' }
  ])

  // Macro Studio state
  const [triggerType, setTriggerType] = useState<'keybind' | 'low-health' | 'inventory-full' | 'on-join' | 'on-kill'>('low-health')
  const [triggerKey, setTriggerKey] = useState('KEY_R')
  const [healthThreshold, setHealthThreshold] = useState(6)
  const [playSoundAlert, setPlaySoundAlert] = useState(true)
  const [highlightBorder, setHighlightBorder] = useState(true)
  const [macroSteps, setMacroSteps] = useState<AutoMacroStep[]>([
    { command: '/heal', delayMs: 0 },
    { command: '/spawn', delayMs: 450 }
  ])

  // Visual Studio state
  const [skyColor, setSkyColor] = useState('#1E1B4B')
  const [fogDensity, setFogDensity] = useState(0.25)
  const [waterColor, setWaterColor] = useState('#06B6D4')
  const [particleScale, setParticleScale] = useState(1.2)
  const [animationSpeed, setAnimationSpeed] = useState(1.15)
  const [removeNausea, setRemoveNausea] = useState(true)
  const [removeDarkness, setRemoveDarkness] = useState(true)
  const [removeBlindness, setRemoveBlindness] = useState(true)
  const [removePumpkinBlur, setRemovePumpkinBlur] = useState(true)
  const [customHitSound, setCustomHitSound] = useState<'none' | 'orb' | 'anvil' | 'bell' | 'arrow'>('orb')
  const [hitSoundPitch, setHitSoundPitch] = useState(1.25)

  const handleBuildAutoPack = async (
    presetId: 'bedwars-pvp' | 'smp-redstone' | 'ultra-low-end',
    title: string
  ) => {
    setBuildingId(presetId)
    try {
      if (window.clientAPI) {
        const res = await window.clientAPI.buildAutoPack(
          presetId,
          profile.version,
          profile.gameDirectory
        )
        if (res.success && res.recipe) {
          addOrUpdateRecipe(res.recipe)
          setLastPackApplied(presetId)
          pushToast({
            type: 'success',
            title: `${title} Compilato & Iniettato!`,
            description: `${res.installedCount} mod Modrinth + .jar custom generato per MC ${profile.version}.`
          })
        } else {
          pushToast({ type: 'error', title: 'Errore Auto-Pack', description: res.error })
        }
      } else {
        const mock: AutoModRecipe = {
          id: `pack-${presetId}-${Date.now()}`,
          modId: `obsidian_pack_${presetId.replace(/-/g, '_')}`,
          name: title,
          version: '1.0.0',
          mcVersion: profile.version,
          kind: 'pack',
          description: `Auto-Pack generato per Minecraft ${profile.version}`,
          enabled: true,
          accentColor: '#7C3AED',
          builtAt: Date.now(),
          jarSizeBytes: 8420
        }
        addOrUpdateRecipe(mock)
        pushToast({ type: 'success', title: `${title} preparato (Anteprima)` })
      }
    } finally {
      setBuildingId(null)
    }
  }

  const handleBuildProceduralMod = async () => {
    const slug =
      modName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '') || `obsidian_custom_${Date.now()}`

    const recipe: AutoModRecipe = {
      id: `auto-${slug}-${Date.now()}`,
      modId: `obs_${slug.slice(0, 28)}`,
      name: modName.trim() || 'Obsidian Custom Mod',
      version: '1.0.0',
      mcVersion: profile.version,
      kind: studioTab,
      description:
        studioTab === 'hud'
          ? `HUD procedurale live con ${hudConditions.length} condizioni automatiche.`
          : studioTab === 'macro'
            ? `Automazione evento "${triggerType}" con ${macroSteps.length} azioni concatenate.`
            : `Mod grafica & ambiente procedurale (Sky, Fog, Anti-Overlay, HitSound ${customHitSound}).`,
      enabled: true,
      accentColor,
      hudConfig:
        studioTab === 'hud'
          ? {
              template: hudTemplate,
              variables: HUD_VARIABLES.filter((v) => hudTemplate.includes(v)).map((v) =>
                v.slice(1, -1)
              ),
              posX: 50,
              posY: 8,
              scale: 1,
              color: accentColor,
              chroma: hudChroma,
              conditions: hudConditions
            }
          : undefined,
      macroConfig:
        studioTab === 'macro'
          ? {
              triggerType,
              triggerKey,
              healthThreshold,
              playSoundAlert,
              highlightBorder,
              steps: macroSteps
            }
          : undefined,
      visualConfig:
        studioTab === 'visual'
          ? {
              skyColor,
              fogDensity,
              waterColor,
              particleScale,
              animationSpeed,
              removeNausea,
              removeDarkness,
              removeBlindness,
              removePumpkinBlur,
              customHitSound,
              hitSoundPitch
            }
          : undefined
    }

    setBuildingId('procedural')
    try {
      if (window.clientAPI) {
        const res = await window.clientAPI.buildProceduralMod(recipe, profile.gameDirectory)
        if (res.success && res.recipe) {
          addOrUpdateRecipe(res.recipe)
          pushToast({
            type: 'success',
            title: `Mod "${res.recipe.name}" Compilata in .JAR!`,
            description: `Iniettata in profiles/${profile.version}/mods/ (${Math.round(
              (res.recipe.jarSizeBytes ?? 0) / 1024
            )} KB, Bytecode JVM valido).`
          })
        } else {
          pushToast({ type: 'error', title: 'Compilazione fallita', description: res.error })
        }
      } else {
        addOrUpdateRecipe({ ...recipe, builtAt: Date.now(), jarSizeBytes: 6144 })
        pushToast({ type: 'success', title: `Mod "${recipe.name}" creata!` })
      }
    } finally {
      setBuildingId(null)
    }
  }

  const handleExportJar = async (recipe: AutoModRecipe) => {
    if (!recipe.jarPath || !window.clientAPI) {
      pushToast({
        type: 'info',
        title: 'Compila prima la mod',
        description: 'Rigenera la mod per salvarla su disco prima di esportare il .jar.'
      })
      return
    }
    const res = await window.clientAPI.exportAutoModJar(
      recipe.jarPath,
      `${recipe.modId}-${recipe.mcVersion}.jar`
    )
    if (res.exported) {
      pushToast({
        type: 'success',
        title: 'File .JAR Esportato!',
        description: `Salvato in ${res.destination} — pronto da inviare agli amici.`
      })
    }
  }

  const previewHudText = hudTemplate
    .replace('{fps}', '642')
    .replace('{cps}', '14')
    .replace('{ping}', '16')
    .replace('{x}', '142')
    .replace('{y}', '68')
    .replace('{z}', '-319')
    .replace('{bps}', '5.61')
    .replace('{biome}', 'Cherry Grove')
    .replace('{facing}', 'NE')
    .replace('{durability}', '92')
    .replace('{ram}', '38%')
    .replace('{time}', '20:45')

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-white flex items-center gap-2.5">
            <Cpu className="w-6 h-6 text-cyan-400" />
            Autonomous Mod Factory (Zero Codice • Zero AI)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Genera, compila in vero <code>.jar</code> Fabric con bytecode JVM e inietta mod personalizzate per{' '}
            <span className="text-cyan-300 font-mono font-bold">Minecraft {profile.version}</span> in 1 click.
          </p>
        </div>
        <span className="text-[11px] font-mono px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-500/35 text-violet-200 self-start">
          Target Profilo: MC {profile.version} (Java {profile.version.startsWith('26.') ? '25' : '21'})
        </span>
      </div>

      {/* SECTION 1: 1-CLICK AUTO-PACK GENERATOR */}
      <section className="space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
          1-Click Auto-Pack Generator (Modrinth + Options.txt + Mod Custom .JAR)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              id: 'bedwars-pvp' as const,
              title: 'Modpack BedWars / PvP Estremo',
              desc: 'Risolve dipendenze Fabric, scarica Sodium/ImmediatelyFast/EntityCulling, configura FOV & input lag 0ms e compila il .jar PvP.',
              icon: Flame,
              color: 'from-rose-600/25 to-orange-500/15 border-rose-500/35 text-rose-300'
            },
            {
              id: 'smp-redstone' as const,
              title: 'Modpack SMP & Redstone Technical',
              desc: 'Stack completo Survival + Iris Shaders + Continuity Connected Textures + Lithium + ModMenu preconfigurato per 26.4.',
              icon: Wrench,
              color: 'from-violet-600/25 to-cyan-500/15 border-violet-500/35 text-violet-300'
            },
            {
              id: 'ultra-low-end' as const,
              title: 'Modpack Ultra Low-End (+500 FPS)',
              desc: 'Massima fluidità su portatili: taglio RAM -45% (FerriteCore), Dynamic FPS, culling totale e options.txt ultra-leggero.',
              icon: Gauge,
              color: 'from-emerald-600/25 to-teal-500/15 border-emerald-500/35 text-emerald-300'
            }
          ].map((pack) => {
            const Icon = pack.icon
            const busy = buildingId === pack.id
            return (
              <div
                key={pack.id}
                className={`rounded-2xl p-5 bg-gradient-to-br border ${pack.color} flex flex-col justify-between gap-4`}
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <Icon className="w-5 h-5" />
                    <h3 className="text-sm font-extrabold text-white">{pack.title}</h3>
                  </div>
                  <p className="text-xs text-slate-300/90 leading-relaxed">{pack.desc}</p>
                </div>
                <button
                  onClick={() => handleBuildAutoPack(pack.id, pack.title)}
                  disabled={buildingId !== null}
                  className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {busy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Compilazione &amp; Download...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" /> Auto-Crea &amp; Inietta Pack
                    </>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      </section>

      {/* SECTION 2: PROCEDURAL MOD STUDIO */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 lunar-card rounded-2xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-white">Procedural Mod Studio (.JAR Builder)</h2>
              <p className="text-xs text-slate-400">
                Componi comportamenti con blocchi visuali e slider — il motore emette il file <code>.jar</code> pronto all’uso.
              </p>
            </div>
            <div className="flex items-center p-1 rounded-xl bg-[#090A0F] border border-white/10">
              {[
                { id: 'hud' as const, label: 'Auto-HUD', icon: LayoutTemplate },
                { id: 'macro' as const, label: 'Auto-Macro', icon: Terminal },
                { id: 'visual' as const, label: 'Auto-Grafica', icon: Eye }
              ].map((t) => {
                const Icon = t.icon
                return (
                  <button
                    key={t.id}
                    onClick={() => setStudioTab(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all ${
                      studioTab === t.id
                        ? 'bg-lunar-gradient text-white shadow-lunar-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {t.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Common Name & Accent Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Nome della Nuova Mod
              </label>
              <input
                type="text"
                value={modName}
                onChange={(e) => setModName(e.target.value)}
                className="w-full bg-[#090A0F] border border-white/10 focus:border-cyan-400 rounded-xl px-3.5 py-2 text-sm font-semibold text-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Colore Icona &amp; Accento
              </label>
              <div className="flex items-center gap-2 bg-[#090A0F] border border-white/10 rounded-xl px-3 py-1.5">
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-7 h-7 bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-300">{accentColor.toUpperCase()}</span>
              </div>
            </div>
          </div>

          {/* STUDIO TAB A: AUTO-HUD */}
          {studioTab === 'hud' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Inserisci Variabili Live nel Template HUD
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {HUD_VARIABLES.map((v) => (
                    <button
                      key={v}
                      onClick={() => setHudTemplate((prev) => `${prev} ${v}`)}
                      className="px-2 py-1 rounded-lg bg-violet-500/15 hover:bg-violet-500/30 border border-violet-500/30 text-[11px] font-mono text-violet-200 transition-colors"
                    >
                      +{v}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={hudTemplate}
                  onChange={(e) => setHudTemplate(e.target.value)}
                  className="w-full bg-[#090A0F] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-mono text-cyan-300 outline-none focus:border-violet-500"
                />
              </div>

              {/* Live HUD Preview */}
              <div className="p-4 rounded-xl bg-[#090A0F] border border-white/10 flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Anteprima Live In-Game
                  </div>
                  <div
                    className={`font-mono text-sm font-bold ${hudChroma ? 'chroma-text' : ''}`}
                    style={hudChroma ? undefined : { color: accentColor }}
                  >
                    {previewHudText}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hudChroma}
                    onChange={(e) => setHudChroma(e.target.checked)}
                    className="accent-violet-500"
                  />
                  RGB Chroma
                </label>
              </div>

              {/* Dynamic Conditions */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">
                    Regole Automatiche Cambio Colore (Condizioni)
                  </span>
                  <button
                    onClick={() =>
                      setHudConditions((prev) => [
                        ...prev,
                        { variable: 'ping', operator: '>', threshold: 100, alertColor: '#F43F5E' }
                      ])
                    }
                    className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Aggiungi Regola
                  </button>
                </div>
                {hudConditions.map((cond, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs"
                  >
                    <span className="text-slate-400">SE</span>
                    <select
                      value={cond.variable}
                      onChange={(e) =>
                        setHudConditions((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, variable: e.target.value } : c))
                        )
                      }
                      className="bg-[#090A0F] border border-white/10 rounded-lg px-2 py-1 font-mono text-cyan-300"
                    >
                      <option value="fps">FPS</option>
                      <option value="ping">Ping (ms)</option>
                      <option value="durability">Armatura (%)</option>
                      <option value="cps">CPS</option>
                      <option value="ram">RAM (%)</option>
                    </select>
                    <select
                      value={cond.operator}
                      onChange={(e) =>
                        setHudConditions((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, operator: e.target.value as AutoHudCondition['operator'] } : c
                          )
                        )
                      }
                      className="bg-[#090A0F] border border-white/10 rounded-lg px-2 py-1 font-mono text-white"
                    >
                      <option value="<">&lt;</option>
                      <option value=">">&gt;</option>
                      <option value="<=">&le;</option>
                      <option value=">=">&ge;</option>
                    </select>
                    <input
                      type="number"
                      value={cond.threshold}
                      onChange={(e) =>
                        setHudConditions((prev) =>
                          prev.map((c, i) =>
                            i === idx ? { ...c, threshold: Number(e.target.value) } : c
                          )
                        )
                      }
                      className="w-20 bg-[#090A0F] border border-white/10 rounded-lg px-2 py-1 font-mono text-white"
                    />
                    <span className="text-purple-200/75">-&gt; Colore</span>
                    <input
                      type="color"
                      value={cond.alertColor}
                      onChange={(e) =>
                        setHudConditions((prev) =>
                          prev.map((c, i) => (i === idx ? { ...c, alertColor: e.target.value } : c))
                        )
                      }
                      className="w-6 h-6 bg-transparent cursor-pointer"
                    />
                    <button
                      onClick={() => setHudConditions((prev) => prev.filter((_, i) => i !== idx))}
                      className="ml-auto text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STUDIO TAB B: AUTO-MACRO */}
          {studioTab === 'macro' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Evento Scatenante (Trigger)
                  </label>
                  <select
                    value={triggerType}
                    onChange={(e) => setTriggerType(e.target.value as typeof triggerType)}
                    className="w-full bg-[#090A0F] border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white"
                  >
                    <option value="low-health">Vita scende sotto X cuori</option>
                    <option value="keybind">Pressione Tasto Rapido</option>
                    <option value="inventory-full">Inventario Pieno (Avviso Automatico)</option>
                    <option value="on-join">Ingresso su un Server</option>
                    <option value="on-kill">Dopo una Kill in PvP</option>
                  </select>
                </div>

                {triggerType === 'low-health' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Soglia Vita: <span className="text-rose-400 font-mono">{healthThreshold} Cuori</span>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      step={0.5}
                      value={healthThreshold}
                      onChange={(e) => setHealthThreshold(parseFloat(e.target.value))}
                      className="w-full lunar-slider mt-2"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Tasto Associato
                    </label>
                    <input
                      type="text"
                      value={triggerKey}
                      onChange={(e) => setTriggerKey(e.target.value.toUpperCase())}
                      className="w-full bg-[#090A0F] border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-cyan-300"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={playSoundAlert}
                    onChange={(e) => setPlaySoundAlert(e.target.checked)}
                    className="accent-violet-500"
                  />
                  Emetti Allarme Sonoro Nitido
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={highlightBorder}
                    onChange={(e) => setHighlightBorder(e.target.checked)}
                    className="accent-violet-500"
                  />
                  Evidenzia Bordo Schermo Rosso/Ciano
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">Sequenza Comandi &amp; Delay</span>
                  <button
                    onClick={() =>
                      setMacroSteps((prev) => [...prev, { command: '/rejoin', delayMs: 300 }])
                    }
                    className="text-xs text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" /> Aggiungi Azione
                  </button>
                </div>
                {macroSteps.map((step, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06]"
                  >
                    <span className="text-[11px] font-mono text-slate-500 w-6">#{idx + 1}</span>
                    <input
                      type="text"
                      value={step.command}
                      onChange={(e) =>
                        setMacroSteps((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, command: e.target.value } : s))
                        )
                      }
                      className="flex-1 bg-[#090A0F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                    <input
                      type="number"
                      value={step.delayMs}
                      onChange={(e) =>
                        setMacroSteps((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, delayMs: Number(e.target.value) } : s))
                        )
                      }
                      className="w-24 bg-[#090A0F] border border-white/10 rounded-lg px-2 py-1.5 text-xs font-mono text-cyan-300"
                    />
                    <span className="text-[11px] text-slate-400">ms</span>
                    <button
                      onClick={() => setMacroSteps((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STUDIO TAB C: AUTO-VISUALS */}
          {studioTab === 'visual' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-1.5">
                  <span className="text-[11px] text-slate-400">Colore Cielo</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={skyColor}
                      onChange={(e) => setSkyColor(e.target.value)}
                      className="w-7 h-7 bg-transparent cursor-pointer"
                    />
                    <span className="text-xs font-mono">{skyColor}</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-1.5">
                  <span className="text-[11px] text-slate-400">Colore Acqua</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={waterColor}
                      onChange={(e) => setWaterColor(e.target.value)}
                      className="w-7 h-7 bg-transparent cursor-pointer"
                    />
                    <span className="text-xs font-mono">{waterColor}</span>
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-1.5">
                  <span className="text-[11px] text-slate-400">Densità Nebbia ({Math.round(fogDensity * 100)}%)</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={fogDensity}
                    onChange={(e) => setFogDensity(parseFloat(e.target.value))}
                    className="w-full lunar-slider"
                  />
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-1.5">
                  <span className="text-[11px] text-slate-400">Scala Particelle ({particleScale}x)</span>
                  <input
                    type="range"
                    min={0.3}
                    max={3}
                    step={0.1}
                    value={particleScale}
                    onChange={(e) => setParticleScale(parseFloat(e.target.value))}
                    className="w-full lunar-slider"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Velocità Animazioni</span>
                    <span className="font-mono text-cyan-300">{animationSpeed}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={animationSpeed}
                    onChange={(e) => setAnimationSpeed(parseFloat(e.target.value))}
                    className="w-full lunar-slider"
                  />
                </div>

                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-300">Suono Colpi</span>
                  <select
                    value={customHitSound}
                    onChange={(e) => setCustomHitSound(e.target.value as typeof customHitSound)}
                    className="bg-[#090A0F] border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white"
                  >
                    <option value="none">Nessuno</option>
                    <option value="orb">XP Orb Ding</option>
                    <option value="arrow">Bow Hit</option>
                    <option value="bell">Campana</option>
                    <option value="anvil">Incudine</option>
                  </select>
                  <span className="text-[11px] font-mono text-cyan-300">{hitSoundPitch}x</span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-300">
                {[
                  { label: 'No Nausea', val: removeNausea, set: setRemoveNausea },
                  { label: 'No Darkness', val: removeDarkness, set: setRemoveDarkness },
                  { label: 'No Blindness', val: removeBlindness, set: setRemoveBlindness },
                  { label: 'No Pumpkin Blur', val: removePumpkinBlur, set: setRemovePumpkinBlur }
                ].map((opt) => (
                  <label
                    key={opt.label}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={opt.val}
                      onChange={(e) => opt.set(e.target.checked)}
                      className="accent-cyan-400"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* COMPILE BUTTON */}
          <button
            onClick={handleBuildProceduralMod}
            disabled={buildingId !== null}
            className="w-full py-3.5 rounded-2xl bg-lunar-gradient hover:bg-lunar-gradient-hover text-white font-extrabold text-sm flex items-center justify-center gap-2.5 shadow-lunar transition-all disabled:opacity-50"
          >
            {buildingId === 'procedural' ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" /> Compilazione Bytecode JVM &amp; Impacchettamento .JAR...
              </>
            ) : (
              <>
                <PackageCheck className="w-5 h-5" /> AUTO-GENERA E INIETTA MOD (.JAR) PER MC {profile.version}
              </>
            )}
          </button>
        </div>

        {/* SECTION 3: GENERATED JARS LIST */}
        <div className="lunar-card rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-white">Mod .JAR Auto-Create ({recipes.length})</h2>
            <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Fabric Ready
            </span>
          </div>

          <div className="space-y-2.5 flex-1 smooth-scroll max-h-[460px] pr-1">
            {recipes.map((r) => (
              <div
                key={r.id}
                className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.07] space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: r.accentColor }}
                      />
                      <span className="text-xs font-bold text-white truncate">{r.name}</span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                      {r.modId}.jar • MC {r.mcVersion}
                      {r.jarSizeBytes ? ` • ${(r.jarSizeBytes / 1024).toFixed(1)} KB` : ''}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleRecipe(r.id)}
                    className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                      r.enabled ? 'bg-lunar-gradient' : 'bg-white/10'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        r.enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 line-clamp-2">{r.description}</p>

                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06]">
                  <button
                    onClick={() => handleExportJar(r)}
                    className="text-[11px] font-bold text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
                  >
                    <Share2 className="w-3 h-3" /> Esporta .JAR
                  </button>
                  <button
                    onClick={() => removeRecipe(r.id)}
                    className="text-[11px] text-slate-500 hover:text-rose-400 flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" /> Rimuovi
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-[11px] text-cyan-200 flex items-start gap-2">
            <Download className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Ogni file <code>.jar</code> include <code>fabric.mod.json</code>, icona PNG e classe JVM <code>ClientModInitializer</code> condivisibile con gli amici.
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}
