import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AutoModRecipe } from '@/types/client'

interface AutoModStoreState {
  recipes: AutoModRecipe[]
  buildingId: string | null
  lastPackApplied: string | null

  addOrUpdateRecipe: (recipe: AutoModRecipe) => void
  removeRecipe: (id: string) => void
  toggleRecipe: (id: string) => void
  setBuildingId: (id: string | null) => void
  setLastPackApplied: (pack: string | null) => void
}

const STARTER_RECIPES: AutoModRecipe[] = [
  {
    id: 'starter-pvp-hud',
    modId: 'obsidian_autohud_pro',
    name: 'PvP Telemetry Pro HUD',
    version: '1.0.0',
    mcVersion: '26.4',
    kind: 'hud',
    description: 'Mod HUD procedurale con allerta automatica FPS < 60 e Armatura < 20%.',
    enabled: true,
    accentColor: '#7C3AED',
    hudConfig: {
      template: '⚡ {fps} FPS • 🖱 {cps} CPS • 📡 {ping}ms • 🛡 {durability}%',
      variables: ['fps', 'cps', 'ping', 'durability'],
      posX: 50,
      posY: 94,
      scale: 1,
      color: '#22D3EE',
      chroma: false,
      conditions: [
        { variable: 'fps', operator: '<', threshold: 60, alertColor: '#F43F5E' },
        { variable: 'durability', operator: '<', threshold: 20, alertColor: '#F59E0B' }
      ]
    }
  }
]

export const useAutoModStore = create<AutoModStoreState>()(
  persist(
    (set) => ({
      recipes: STARTER_RECIPES,
      buildingId: null,
      lastPackApplied: null,

      addOrUpdateRecipe: (recipe) =>
        set((state) => {
          const exists = state.recipes.some((r) => r.id === recipe.id || r.modId === recipe.modId)
          const recipes = exists
            ? state.recipes.map((r) => (r.id === recipe.id || r.modId === recipe.modId ? recipe : r))
            : [recipe, ...state.recipes]
          if (window.clientAPI) {
            window.clientAPI.configSet('autoMods', recipes).catch(() => {})
            window.clientAPI.syncLiveBridge('RELOAD_AUTOMODS', { recipes }).catch(() => {})
          }
          return { recipes }
        }),

      removeRecipe: (id) =>
        set((state) => {
          const target = state.recipes.find((r) => r.id === id)
          if (target?.jarPath && window.clientAPI) {
            window.clientAPI.deleteAutoMod(target.jarPath).catch(() => {})
          }
          const recipes = state.recipes.filter((r) => r.id !== id)
          if (window.clientAPI) {
            window.clientAPI.configSet('autoMods', recipes).catch(() => {})
          }
          return { recipes }
        }),

      toggleRecipe: (id) =>
        set((state) => {
          const recipes = state.recipes.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
          const target = recipes.find((r) => r.id === id)
          if (target?.jarPath && window.clientAPI) {
            window.clientAPI.toggleAddon(target.jarPath, target.enabled).catch(() => {})
          }
          if (window.clientAPI) {
            window.clientAPI.configSet('autoMods', recipes).catch(() => {})
          }
          return { recipes }
        }),

      setBuildingId: (buildingId) => set({ buildingId }),
      setLastPackApplied: (lastPackApplied) => set({ lastPackApplied })
    }),
    {
      name: 'obsidian-automod-store-v2',
      storage: createJSONStorage(() => localStorage)
    }
  )
)
