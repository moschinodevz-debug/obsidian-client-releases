import { useClientStore } from '@/store/useClientStore'
import { useAuthStore } from '@/store/useAuthStore'
import { useLunarModsStore } from '@/store/useLunarModsStore'
import { useAutoModStore } from '@/store/useAutoModStore'

/**
 * Unified game launcher trigger used by HomeView, StatusFooter, and ServersView ("Entra Subito").
 * Supports full native Electron launching (Java 25 for 26.3, Mojang assets, Fabric, FPS Boost, Auto-Mods)
 * and gracefully runs a visual simulation if previewed outside Electron in a browser.
 */
export async function triggerMinecraftLaunch(quickJoinServer?: {
  address: string
  port: number
  serverName?: string
}): Promise<void> {
  const client = useClientStore.getState()
  const auth = useAuthStore.getState()
  const lunar = useLunarModsStore.getState()
  const automod = useAutoModStore.getState()

  if (client.isLaunching) return

  if (client.isGameRunning) {
    if (window.clientAPI) {
      await window.clientAPI.killGame()
      client.setGameRunning(false)
      client.pushToast({
        type: 'info',
        title: 'Processo Minecraft terminato',
        description: `Minecraft ${client.profile.version} è stato chiuso correttamente.`
      })
    } else {
      client.setGameRunning(false)
    }
    return
  }

  const account = auth.getActiveAccount()
  client.setCrashReport(null)

  if (window.clientAPI) {
    client.setLaunchProgress({
      stage: 'checking-java',
      message: `Inizializzazione avvio Minecraft ${client.profile.version}...`,
      detail: quickJoinServer ? `Quick Join -> ${quickJoinServer.address}` : `Account: ${account.username}`,
      percent: 4
    })

    const result = await window.clientAPI.launchGame({
      profile: client.profile,
      account,
      mods: lunar.mods,
      autoMods: automod.recipes,
      quickJoinServer: quickJoinServer
        ? { address: quickJoinServer.address, port: quickJoinServer.port }
        : undefined
    })

    if (!result.success && result.error) {
      const isAuthLocked = result.error.startsWith('[ACCOUNT_LOCKED]')
      const cleanError = result.error.replace(/^\[ACCOUNT_LOCKED\]\s*/, '')
      client.pushToast({
        type: 'error',
        title: isAuthLocked ? 'Account Bloccato — Obsidian ID' : 'Avvio interrotto',
        description: cleanError
      })
      client.setLaunchProgress({
        stage: isAuthLocked ? 'idle' : 'error',
        message: isAuthLocked ? 'Inserisci la password per sbloccare l’account' : 'Errore durante l’avvio',
        detail: cleanError,
        percent: 0
      })
      if (isAuthLocked) {
        client.setAccountModalOpen(true)
      }
    } else if (result.success) {
      client.pushToast({
        type: 'success',
        title: `Minecraft ${client.profile.version} avviato!`,
        description: quickJoinServer
          ? `Connessione diretta a ${quickJoinServer.serverName ?? quickJoinServer.address} (PID ${result.pid ?? 'attivo'})`
          : `Processo attivo (PID ${result.pid ?? 'OK'}) • Engine FPS Boost + ${lunar.mods.filter((m) => m.enabled).length} mod attive.`
      })
    }
    return
  }

  // Smooth interactive preview fallback when inspected in browser dev server without Electron
  const steps: { stage: typeof client.launchProgress.stage; message: string; percent: number }[] = [
    { stage: 'checking-java', message: `Controllo Java 25 per Minecraft ${client.profile.version}...`, percent: 18 },
    { stage: 'verifying-assets', message: `Verifica Asset Mojang ${client.profile.version}...`, percent: 42 },
    { stage: 'injecting-fps', message: 'Iniezione Engine FPS Boost (Sodium/Lithium/FerriteCore)...', percent: 68 },
    { stage: 'building-automods', message: 'Auto-Compilazione Mod Attive e HUD...', percent: 88 },
    { stage: 'launching', message: `Avvio Client Minecraft ${client.profile.version} in corso...`, percent: 96 }
  ]

  for (const s of steps) {
    useClientStore.getState().setLaunchProgress({
      stage: s.stage,
      message: s.message,
      percent: s.percent,
      speedMBps: 24.6
    })
    await new Promise((r) => setTimeout(r, 380))
  }

  useClientStore.getState().setGameRunning(true, 14820)
  useClientStore.getState().pushToast({
    type: 'info',
    title: 'Modalità Anteprima Browser',
    description: 'Avvia con Electron (`npm run dev`) per eseguire il processo nativo Java 25 / Minecraft 26.3.'
  })
}
