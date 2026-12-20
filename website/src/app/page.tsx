import Link from 'next/link'
import {
  Blocks,
  Cpu,
  Download,
  ExternalLink,
  Layers,
  Mic,
  ShieldCheck,
  Sparkles,
  Users
} from 'lucide-react'
import { Navbar } from '@/components/Navbar'
import { ScreenshotGallery } from '@/components/ScreenshotGallery'
import { fetchLatestRelease, formatBytes } from '@/lib/releases'

export const revalidate = 120

const FEATURES = [
  {
    icon: Cpu,
    title: 'Boost FPS e Auto-OptiFine',
    text: 'Stack Fabric preconfigurato con Sodium, Lithium, FerriteCore, EntityCulling, ImmediatelyFast, Iris e parity OptiFine automatica. Profilo shader leggero che mantiene le ombre reali.'
  },
  {
    icon: Mic,
    title: 'Proximity Voice & Party',
    text: 'Voce spaziale 3D integrata con attenuazione sulla distanza e waveform sopra la testa. Sistema Party con HP in tempo reale, inviti rapidi e Warp del gruppo.'
  },
  {
    icon: Layers,
    title: 'Obsidian Schematics 3D',
    text: 'Carica un immagine o scegli una delle 10 farm Survival incluse. Visualizza l ologramma passo-passo in gioco livello per livello con controllo blocchi e lista materiali.'
  },
  {
    icon: Sparkles,
    title: 'Dynamic Island & HUD',
    text: 'Copertine musicali, controlli media, risposta rapida ai DM, inviti Party e toast di gioco in una pillola compatta espandibile con il tasto I. Minimappa Xaero integrata.'
  },
  {
    icon: Blocks,
    title: 'Cosmetici 3D ed Emote',
    text: 'Ali, halo, pet, accessori dorsali, trail e oltre 30 balli fluidi sincronizzati tra utenti Obsidian. Tutte le modifiche si applicano in tempo reale senza riavviare.'
  },
  {
    icon: ShieldCheck,
    title: 'Obsidian ID Cloud',
    text: 'Account registrato con password cifrata (scrypt + AES-256-GCM) condiviso tra sito e launcher. Proteggi il tuo nickname e cambia password in qualsiasi momento.'
  }
]

function cleanReleaseLines(notes: string): string[] {
  if (!notes.trim()) {
    return [
      'Proximity Voice Chat 3D e Party Mode con HUD dedicato.',
      'Nuova mod Obsidian Schematics per costruire farm e pixel-art passo passo.',
      'Auto-OptiFine 1-click e profilo Shader Boost per PC leggeri.',
      'Copertine album nella Dynamic Island e menu espanso ridisegnato.',
      'Sistema Obsidian ID con registrazione, login e cambio password reali.'
    ]
  }
  return notes
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*#>\s]+/, '').trim())
    .filter((line) => line.length > 0)
    .slice(0, 12)
}

export default async function HomePage() {
  const release = await fetchLatestRelease()
  const version = release?.version ?? '5.0.0'
  const downloadUrl =
    release?.downloadUrl ??
    'https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest'
  const sizeLabel = formatBytes(release?.sizeBytes ?? 0)
  const fileName = release?.fileName ?? `ObsidianClient-Setup-${version}.exe`
  const releaseUrl =
    release?.releaseUrl ??
    'https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest'
  const publishedDate = release?.publishedAt
    ? new Date(release.publishedAt).toLocaleDateString('it-IT', {
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      })
    : 'Ultima build'
  const notes = cleanReleaseLines(release?.notes ?? '')

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA]">
      <Navbar downloadUrl={downloadUrl} version={version} />

      <main className="mx-auto max-w-6xl px-5 sm:px-8">
        {/* Hero */}
        <section id="download" className="pb-16 pt-16 sm:pt-24">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#27272F] bg-[#111114] px-3 py-1 font-mono text-[11px] text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>v{version}</span>
              <span className="text-[#3F3F46]">/</span>
              <span>Windows 10 / 11</span>
              <span className="text-[#3F3F46]">/</span>
              <span>Minecraft 1.8 - 26.4</span>
            </div>

            <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.1]">
              Minecraft, al massimo delle sue prestazioni.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#A1A1AA]">
              Un launcher nativo per Windows con ottimizzazione FPS reale, voce di prossimita,
              party, schematiche 3D e aggiornamenti automatici senza riscaricare file manualmente.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={downloadUrl}
                className="inline-flex h-11 items-center gap-2.5 rounded-md bg-[#7C3AED] px-5 text-sm font-medium text-white transition-colors hover:bg-[#6D28D9]"
              >
                <Download className="h-4 w-4" />
                <span>Scarica Obsidian Client (.exe)</span>
              </a>
              <Link
                href="/account"
                className="inline-flex h-11 items-center gap-2 rounded-md border border-[#27272F] bg-[#111114] px-5 text-sm font-medium text-[#E4E4E7] transition-colors hover:border-[#3F3F4A] hover:text-white"
              >
                <Users className="h-4 w-4" />
                <span>Crea Obsidian ID</span>
              </Link>
            </div>

            <p className="mt-3 font-mono text-xs text-[#71717A]">
              {fileName} &middot; {sizeLabel} &middot; Rilasciato: {publishedDate}
            </p>
          </div>

          <div className="mt-12 overflow-hidden rounded-lg border border-[#1E1E24] bg-[#111114]">
            <img
              src="/screenshots/title-screen.jpg"
              alt="Obsidian Client Schermata Iniziale"
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        </section>

        {/* Screenshots */}
        <section id="screenshot" className="border-t border-[#1A1A20] py-16">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-white">Screenshot reali</h2>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Catture dirette delle funzioni integrate nel client e nell interfaccia di gioco.
              </p>
            </div>
            <span className="font-mono text-xs text-[#71717A]">Clicca un immagine per ingrandire</span>
          </div>
          <ScreenshotGallery />
        </section>

        {/* Features */}
        <section id="funzionalita" className="border-t border-[#1A1A20] py-16">
          <div className="mb-10 max-w-xl">
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Cosa include il client
            </h2>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Tutto configurato in automatico al primo avvio: Java, Fabric, mod FPS e skin.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => {
              const Icon = f.icon
              return (
                <div
                  key={f.title}
                  className="rounded-lg border border-[#1E1E24] bg-[#111114] p-5 transition-colors hover:border-[#2C2C36]"
                >
                  <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#27272F] bg-[#16161B] text-[#C4B5FD]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">{f.text}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Changelog / Latest Release */}
        <section id="changelog" className="border-t border-[#1A1A20] py-16">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-lg border border-[#1E1E24] bg-[#111114] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E1E24] pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">
                    Note di rilascio &middot; v{version}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#71717A]">{publishedDate}</p>
                </div>
                <a
                  href={releaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] hover:text-white"
                >
                  <span>Vedi su GitHub</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <ul className="mt-4 space-y-2.5 text-sm text-[#D4D4D8]">
                {notes.map((line, i) => (
                  <li key={`${i}-${line.slice(0, 12)}`} className="flex gap-2.5">
                    <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#7C3AED]" />
                    <span className="leading-relaxed">{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between rounded-lg border border-[#1E1E24] bg-[#111114] p-6">
              <div>
                <h3 className="text-sm font-semibold text-white">Download sempre aggiornato</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
                  Questo pulsante punta automaticamente all ultima release pubblicata su GitHub.
                  Una volta installato, il client si aggiorna da solo in background.
                </p>

                <dl className="mt-5 space-y-2 border-t border-[#1E1E24] pt-4 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Versione</dt>
                    <dd className="font-mono text-[#E4E4E7]">v{version}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Dimensione</dt>
                    <dd className="font-mono text-[#E4E4E7]">{sizeLabel}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Piattaforma</dt>
                    <dd className="font-mono text-[#E4E4E7]">Windows x64</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#71717A]">Java</dt>
                    <dd className="font-mono text-[#E4E4E7]">Automatico</dd>
                  </div>
                </dl>
              </div>

              <a
                href={downloadUrl}
                className="mt-6 inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#7C3AED] text-xs font-medium text-white transition-colors hover:bg-[#6D28D9]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Scarica v{version}</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1A1A20] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-[#71717A] sm:flex-row sm:px-8">
          <div className="flex items-center gap-2">
            <img src="/logo.png" alt="" className="h-4 w-4 rounded-sm opacity-80" />
            <span>Obsidian Client</span>
          </div>
          <p className="text-center">
            Progetto indipendente, non affiliato con Mojang Studios o Microsoft.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/account" className="hover:text-white">
              Account
            </Link>
            <a href={releaseUrl} target="_blank" rel="noreferrer" className="hover:text-white">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
