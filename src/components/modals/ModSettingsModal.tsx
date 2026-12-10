import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Keyboard, Sparkles, Plus, Trash2, RotateCcw, Crosshair } from 'lucide-react'
import { useClientStore } from '@/store/useClientStore'
import {
  useLunarModsStore,
  CROSSHAIR_PRESETS,
  DEFAULT_CROSSHAIR_GRID
} from '@/store/useLunarModsStore'

const QUICK_COLORS = ['#FFFFFF', '#7C3AED', '#06B6D4', '#10B981', '#F59E0B', '#F43F5E', '#EC4899', '#38BDF8']

export const ModSettingsModal: React.FC = () => {
  const modId = useClientStore((s) => s.selectedModIdForModal)
  const setModId = useClientStore((s) => s.setSelectedModIdForModal)
  const mod = useLunarModsStore((s) => s.mods.find((m) => m.id === modId))
  const updateMod = useLunarModsStore((s) => s.updateMod)
  const updateModSetting = useLunarModsStore((s) => s.updateModSetting)

  const [recordingKey, setRecordingKey] = useState(false)
  const [newMacroKey, setNewMacroKey] = useState('KEY_V')
  const [newMacroCmd, setNewMacroCmd] = useState('/lobby')

  useEffect(() => {
    if (!recordingKey || !mod) return
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault()
      if (e.key === 'Escape') {
        updateMod(mod.id, { keybind: 'NONE' })
      } else {
        const clean = `KEY_${e.code.replace(/^Key|^Digit/, '').toUpperCase()}`
        updateMod(mod.id, { keybind: clean })
      }
      setRecordingKey(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [recordingKey, mod, updateMod])

  return (
    <AnimatePresence>
      {mod && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => setModId(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] rounded-2xl liquid-glass border border-purple-300/30 shadow-lunar flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-purple-300/15 flex items-center justify-between bg-gradient-to-r from-purple-700/30 via-transparent to-fuchsia-600/15">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-extrabold text-white">{mod.name}</h2>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/[0.07] text-slate-300">
                    {mod.category}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{mod.description}</p>
              </div>
              <button
                onClick={() => setModId(null)}
                className="w-8 h-8 rounded-xl bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center text-slate-300 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 smooth-scroll space-y-6">
              {/* Universal Controls: Status, Keybind, Color, Chroma */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">Stato Modulo</span>
                    <button
                      onClick={() => updateMod(mod.id, { enabled: !mod.enabled })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                        mod.enabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-white/[0.06] text-slate-400 border border-white/10'
                      }`}
                    >
                      {mod.enabled ? 'ATTIVO' : 'DISATTIVATO'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Keyboard className="w-3.5 h-3.5 text-cyan-400" />
                      Keybind Rapido
                    </span>
                    <button
                      onClick={() => setRecordingKey(true)}
                      className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border transition-all ${
                        recordingKey
                          ? 'bg-violet-500/30 border-violet-400 text-white animate-pulse'
                          : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-cyan-300'
                      }`}
                    >
                      {recordingKey ? 'Premi un tasto... (ESC reset)' : mod.keybind}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                      Modalità RGB Chroma
                    </span>
                    <input
                      type="checkbox"
                      checked={mod.chroma}
                      onChange={(e) => updateMod(mod.id, { chroma: e.target.checked })}
                      className="w-4 h-4 accent-violet-500 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Color & HUD Style */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">Colore Principale</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={mod.color}
                        onChange={(e) => updateMod(mod.id, { color: e.target.value })}
                        className="w-7 h-7 rounded-lg bg-transparent border border-white/15 cursor-pointer"
                      />
                      <span className="text-xs font-mono text-slate-300">{mod.color.toUpperCase()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {QUICK_COLORS.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => updateMod(mod.id, { color: hex, chroma: false })}
                        className={`w-5 h-5 rounded-md border transition-transform hover:scale-110 ${
                          mod.color.toLowerCase() === hex.toLowerCase()
                            ? 'border-white scale-110'
                            : 'border-white/20'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>

                  {mod.isHud && (
                    <div className="pt-1 space-y-2 border-t border-white/[0.06]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Opacità Sfondo HUD</span>
                        <span className="font-mono text-cyan-300">
                          {Math.round(mod.backgroundOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={mod.backgroundOpacity}
                        onChange={(e) =>
                          updateMod(mod.id, { backgroundOpacity: parseFloat(e.target.value) })
                        }
                        className="w-full lunar-slider"
                      />
                      <div className="flex items-center gap-4 text-xs text-slate-300">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={mod.borderEnabled}
                            onChange={(e) => updateMod(mod.id, { borderEnabled: e.target.checked })}
                            className="accent-violet-500"
                          />
                          Bordo
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={mod.textShadow}
                            onChange={(e) => updateMod(mod.id, { textShadow: e.target.checked })}
                            className="accent-violet-500"
                          />
                          Ombra Testo
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Mod-Specific Dynamic Schema Controls */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Opzioni Specifiche del Modulo
                </h3>

                {mod.schema.map((field) => {
                  const val = mod.settings[field.key]

                  if (field.type === 'boolean') {
                    return (
                      <div
                        key={field.key}
                        className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05]"
                      >
                        <span className="text-sm font-medium text-slate-200">{field.label}</span>
                        <button
                          onClick={() => updateModSetting(mod.id, field.key, !val)}
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-150 ${
                            val ? 'bg-lunar-gradient' : 'bg-white/10'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-white shadow transition-transform duration-150 ${
                              val ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    )
                  }

                  if (field.type === 'slider') {
                    const numVal = typeof val === 'number' ? val : field.min ?? 0
                    return (
                      <div
                        key={field.key}
                        className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05] space-y-2"
                      >
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-slate-200">{field.label}</span>
                          <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-violet-500/20 text-violet-200">
                            {numVal}
                            {field.unit ?? ''}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={field.min ?? 0}
                          max={field.max ?? 100}
                          step={field.step ?? 1}
                          value={numVal}
                          onChange={(e) =>
                            updateModSetting(mod.id, field.key, parseFloat(e.target.value))
                          }
                          className="w-full lunar-slider"
                        />
                      </div>
                    )
                  }

                  if (field.type === 'select' && field.options) {
                    return (
                      <div
                        key={field.key}
                        className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <span className="text-sm font-medium text-slate-200">{field.label}</span>
                        <select
                          value={String(val ?? '')}
                          onChange={(e) => updateModSetting(mod.id, field.key, e.target.value)}
                          className="bg-[#090A0F] border border-white/15 rounded-lg px-3 py-1.5 text-xs font-semibold text-white outline-none focus:border-violet-500"
                        >
                          {field.options.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )
                  }

                  if (field.type === 'color') {
                    return (
                      <div
                        key={field.key}
                        className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05] flex items-center justify-between"
                      >
                        <span className="text-sm font-medium text-slate-200">{field.label}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={String(val || '#7C3AED')}
                            onChange={(e) => updateModSetting(mod.id, field.key, e.target.value)}
                            className="w-8 h-7 rounded bg-transparent border border-white/15 cursor-pointer"
                          />
                          <span className="text-xs font-mono text-slate-300">
                            {String(val || '#7C3AED').toUpperCase()}
                          </span>
                        </div>
                      </div>
                    )
                  }

                  if (field.type === 'text') {
                    return (
                      <div
                        key={field.key}
                        className="p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.05] space-y-1.5"
                      >
                        <label className="text-sm font-medium text-slate-200">{field.label}</label>
                        <input
                          type="text"
                          value={String(val ?? '')}
                          onChange={(e) => updateModSetting(mod.id, field.key, e.target.value)}
                          className="w-full bg-[#090A0F] border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white outline-none focus:border-cyan-400"
                        />
                      </div>
                    )
                  }

                  if (field.type === 'crosshair') {
                    const matrix = Array.isArray(val) && val.length === 121 ? (val as number[]) : DEFAULT_CROSSHAIR_GRID
                    return (
                      <div
                        key={field.key}
                        className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-4"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-white flex items-center gap-2">
                            <Crosshair className="w-4 h-4 text-cyan-400" />
                            {field.label}
                          </span>
                          <button
                            onClick={() => updateModSetting(mod.id, field.key, new Array(121).fill(0))}
                            className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                          >
                            <RotateCcw className="w-3 h-3" /> Pulisci
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {Object.entries(CROSSHAIR_PRESETS).map(([pKey, preset]) => (
                            <button
                              key={pKey}
                              onClick={() => updateModSetting(mod.id, field.key, [...preset.grid])}
                              className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-violet-500/25 border border-white/10 text-[11px] font-semibold text-slate-200 transition-colors"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-col sm:flex-row items-center gap-6">
                          <div
                            className="grid gap-1 p-3 rounded-xl bg-[#090A0F] border border-white/10"
                            style={{ gridTemplateColumns: 'repeat(11, 20px)' }}
                          >
                            {matrix.map((cell, idx) => (
                              <button
                                key={idx}
                                onClick={() => {
                                  const next = [...matrix]
                                  next[idx] = cell ? 0 : 1
                                  updateModSetting(mod.id, field.key, next)
                                }}
                                className={`w-5 h-5 rounded-[3px] border transition-colors ${
                                  cell
                                    ? 'border-white/50 shadow-[0_0_8px_rgba(34,211,238,0.6)]'
                                    : idx === 60
                                      ? 'bg-white/10 border-cyan-500/40'
                                      : 'bg-white/[0.03] border-white/[0.06] hover:bg-white/10'
                                }`}
                                style={cell ? { backgroundColor: mod.color } : undefined}
                              />
                            ))}
                          </div>
                          <div className="flex-1 text-center space-y-2">
                            <div className="text-xs text-slate-400">Anteprima In-Game</div>
                            <div className="w-28 h-28 mx-auto rounded-xl bg-gradient-to-br from-sky-900/50 via-slate-800 to-emerald-950/60 border border-white/10 flex items-center justify-center">
                              <div
                                className="grid"
                                style={{ gridTemplateColumns: 'repeat(11, 4px)' }}
                              >
                                {matrix.map((cell, idx) => (
                                  <div
                                    key={idx}
                                    className="w-1 h-1"
                                    style={{
                                      backgroundColor: cell ? mod.color : 'transparent'
                                    }}
                                  />
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  }

                  if (field.type === 'macros') {
                    const list = Array.isArray(val) ? (val as string[]) : []
                    return (
                      <div
                        key={field.key}
                        className="p-4 rounded-xl bg-white/[0.025] border border-white/[0.08] space-y-3"
                      >
                        <div className="text-sm font-semibold text-white">{field.label}</div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={newMacroKey}
                            onChange={(e) => setNewMacroKey(e.target.value.toUpperCase())}
                            placeholder="KEY_H"
                            className="w-28 bg-[#090A0F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-cyan-300"
                          />
                          <input
                            type="text"
                            value={newMacroCmd}
                            onChange={(e) => setNewMacroCmd(e.target.value)}
                            placeholder="/spawn"
                            className="flex-1 bg-[#090A0F] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                          />
                          <button
                            onClick={() => {
                              if (!newMacroKey.trim() || !newMacroCmd.trim() || list.length >= 20) return
                              updateModSetting(mod.id, field.key, [
                                ...list,
                                `${newMacroKey.trim()}:${newMacroCmd.trim()}`
                              ])
                            }}
                            className="px-3 py-1.5 rounded-lg bg-lunar-gradient text-xs font-bold text-white flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" /> Aggiungi
                          </button>
                        </div>
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {list.map((entry, idx) => {
                            const [k, ...rest] = entry.split(':')
                            return (
                              <div
                                key={`${entry}-${idx}`}
                                className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#090A0F] border border-white/[0.06] text-xs font-mono"
                              >
                                <div className="flex items-center gap-3">
                                  <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300">
                                    {k}
                                  </span>
                                  <span className="text-slate-200">{rest.join(':')}</span>
                                </div>
                                <button
                                  onClick={() =>
                                    updateModSetting(
                                      mod.id,
                                      field.key,
                                      list.filter((_, i) => i !== idx)
                                    )
                                  }
                                  className="text-slate-500 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  }

                  return null
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3.5 border-t border-white/[0.08] bg-[#0B0D14] flex items-center justify-between text-xs text-slate-400">
              <span>Le modifiche vengono sincronizzate in tempo reale su WebSocket Bridge (25585).</span>
              <button
                onClick={() => setModId(null)}
                className="px-4 py-2 rounded-xl bg-lunar-gradient text-white font-bold text-xs shadow-lunar-sm"
              >
                Salva &amp; Chiudi
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
