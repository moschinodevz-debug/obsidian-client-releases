# Obsidian Client v5.0.11

## Correzioni v5.0.11
- **HUD Cibo identico ad AppleSkin (outline d'oro pixel-perfect sui cosciotti)**:
  - Generato lo sprite `appleskin_sat.png` (`36x9`, 4 livelli da `9x9`) sulla maschera esatta della silhouette vanilla di Minecraft: contorno d'oro nitido attorno ai cosciotti sulla barra fame e anteprima pulsante discreta (cosciotto vanilla + contorno oro) quando tieni un cibo in mano.
- **Tooltip Cibo grafico nativo nell'inventario**:
  - Sostituite le righe di testo nel tooltip con due righe grafiche native stile AppleSkin posizionate subito sotto il nome del cibo (sopra la categoria `Food & Drinks`): cosciotti vanilla per la fame e sagome cave dorate per la saturazione/durata (`ObsidianFoodTooltipComponent` + `ObsidianClientFoodTooltip` + `ClientTooltipComponentMixin`).
- **Armor & Tool Durability HUD minimale in basso a destra (stile Lunar Client)**:
  - Spostato in basso a destra senza alcun riquadro o bordo: solo numero bianco allineato a destra della durabilita residua (`363`, `528`, `495`, `429`, `1561`) accanto all'icona `16x16` di elmo, corazza, gambali, stivali e strumento/oggetto danneggiabile in mano principale o secondaria (con colore giallo/rosso solo sotto il 15%/7%).

# Obsidian Client v5.0.10

## Correzioni v5.0.10
- **Fix definitivo salvataggio Obsidian Options, HUD e Minimappa**:
  - `ObsidianHudConfig.save()` salva ora ogni modifica (stato attivo/disattivo, posizione X/Y, scala, chroma, ombra e bordi di tutti i widget tra cui la **Minimappa**) sia dentro `ingameOverrides` in `lunar-client-config.json` sia istantaneamente nel file condiviso `shared/ingame-overrides.json` tramite endpoint locale `/obsidian/save-overrides`.
  - L'editor HUD (`ObsidianHudEditorScreen`) salva immediatamente a ogni spostamento, ridimensionamento, toggle e cambio chroma, non solo alla chiusura.
  - Rimosso il blocco `launcherHash` in `lunarCoreBuilder.ts` che cancellava silenziosamente tutte le opzioni in-game al riavvio successivo.
  - Aggiunto il toggle rapido **`Minimappa`** direttamente dentro **Obsidian Options**.
- **Fix `Network Protocol Error` entrando su CoralMC e server ViaVersion con MC 26.4.1**:
  - Dopo il login SP automatico (`MrMainnn_`), il proxy ViaVersion di CoralMC ometteva 9 registri obbligatori di Minecraft 26.4.1 (`cat_sound_variant`, `cat_variant`, `chicken_sound_variant`, `chicken_variant`, `cow_sound_variant`, `painting_variant`, `pig_sound_variant`, `wolf_sound_variant`, `wolf_variant`), causando la disconnessione immediata con `Registry must be non-empty`.
  - Aggiunti `RegistryDataCollectorMixin` e `ObsidianRegistryFallback`, che rilevano e ripristinano automaticamente eventuali registri vanilla mancanti leggendoli dal pacchetto dati vanilla integrato nel client (solo su server multiplayer, zero impatto su Singleplayer / Host World).

# Obsidian Client v5.0.9

## Correzioni v5.0.9
- **HUD Cibo minimale & info in stile armatura nell'inventario**:
  - Rimossi tutti i riquadri ingombranti attorno alla hotbar (`-N usati`, pillola del cibo in mano e footer staccato sotto i tooltip).
  - Mantenuto esclusivamente il **contorno d'oro della saturazione** direttamente sopra la barra dei cosciotti (con anteprima discreta quando tieni un cibo in mano).
  - Le info di quanti cosciotti sfama un cibo e della sua durata (evidenziata in **oro** per Carote d'oro, Bistecca e simili) compaiono ora direttamente **dentro il tooltip dell'inventario**, pulite nello stile classico delle statistiche armatura.
- **Risolto `Failed to log in: Invalid session` su CoralMC e server SP/ibridi**:
  - Quando un nickname Cracked collide con un account Minecraft Premium ufficiale (come su CoralMC), appare automaticamente una schermata dedicata **in-game** che suggerisce e verifica in tempo reale un nick SP libero su Mojang (es. `Nick_`), permettendo di entrare **con 1 click senza riavviare** e salvando il nick solo per quel server (`sp-server-nicks.json`).
  - Su Aternos, Host World e Singleplayer il tuo nickname originale rimane invariato, e la tua **skin Obsidian, il mantello e i cosmetici 3D restano attivi** anche col nick SP tramite alias automatico.
  - Per gli account Microsoft con token scaduto e stato aggiunto il pulsante di rinnovo sessione 1-click direttamente in-game.
- **Salvataggio automatico completo di Mondi & Progressi (Host World e cambio versione)**:
  - La cartella `saves` e ora condivisa tra tutte le versioni di Minecraft (`26.3`, `26.4`, `26.4.1`, ecc.) con migrazione sicura che preserva i mondi piu recenti senza mescolare o perdere mondi omonimi.
  - Nuovo salvataggio automatico silenzioso ogni `45s` durante l'Host World, salvataggio immediato ogni volta che un ospite entra o esce, alla chiusura di `STOP HOST` e allo spegnimento di Minecraft.

# Obsidian Client v5.0.8

## Correzioni v5.0.8
- **Fix definitivo errore auto-updater (`is not signed by the application owner`)**:
  - Rimosso `publisherName` da `build.win` in `package.json` e impostato `verifyUpdateCodeSignature: false`, cosi `resources/app-update.yml` non blocca piu l'installazione automatica degli aggiornamenti senza certificato CA commerciale.
  - Il nome editore `Obsidian Client` resta comunque nei metadati dell'eseguibile Windows (`CompanyName` via `scripts/embed-win-icon.cjs`).
  - Aggiunto messaggio chiaro in italiano e link diretto al sito/release in `updater.ts` in caso di incompatibilita di firma.
  - Include tutte le novita della `v5.0.7` (fix `Invalid session`, schematiche 3D olografiche, voice chat binaria MQTT `v2/vbin/` fluida e HUD Cibo/Saturazione/Materiali).
  - Nota: chi si trova attualmente su `v5.0.6` o `v5.0.7` deve scaricare e avviare questa versione `v5.0.8` una sola volta; da `v5.0.8` in poi tutti gli aggiornamenti torneranno a installarsi automaticamente.

# Obsidian Client v5.0.7

## Correzioni v5.0.7
- **Fix errore `Failed to log in: Invalid session` su mondi Self-Host e server**:
  - Disattivata l'autenticazione Mojang sull'`IntegratedServer` durante l'avvio di mondi Self-Host e LAN pubblicati (`setUsesAuthentication(false)`), consentendo l'accesso sia a giocatori Premium che Cracked senza errori di sessione.
  - Aggiunto rinnovo automatico del token Microsoft OAuth2 prima del lancio (salvataggio di `msRefreshToken` e `tokenExpiresAt` + controllo in `processRunner.ts`) e messaggio chiaro in italiano quando si tenta di entrare con un account Cracked su server ibridi come CoralMC.
- **Schematiche 3D finalmente visibili e ultra-nitide**:
  - Collegato `ObsidianSchematicRenderer.render(...)` direttamente in `LevelRendererMixin` (prima non veniva mai invocato!).
  - Auto-ancoraggio immediato di ogni nuova schematica davanti al giocatore (con ri-ancoraggio automatico se oltre 64 blocchi e non bloccata), wireframe olografici a 12 spigoli con facce ombreggiate direzionali, anteprima viola `curY + 1`, cornice del layer attivo e beacon smeraldo di ancoraggio.
- **Party & Voice Chat fluide come una chiamata WhatsApp / Discord**:
  - Aggiunto canale MQTT WebSocket **binario puro dedicato** (`obsidian-mc-net/v2/vbin/<channel>`, zero JSON, zero Base64, completamente isolato dal traffico skin/presenza).
  - Risolti scatti e tagli in `ObsidianVoiceEngine` grazie a buffer DirectSound compatto (`120ms`), clock monotonico `40ms` (`System.nanoTime()`), crossfade morbido di `2ms` tra frame, tolleranza PLC fino a `160ms` e continuita di chiamata Party anche nei menu/schermate di caricamento (`CHIAMATA PARTY • N`).
- **Nuovo HUD Cibo, Saturazione & Utilizzo Materiali**:
  - Indicatore dorato della saturazione sopra la barra dei cosciotti (stile AppleSkin) con anteprima pulsante del cibo in mano e pillola glassmorfica `[Icona] Nome +X cosciotti • Durata Y [ORO/ALTA/MEDIA/BASSA]` (es. Carota d'oro evidenziata in **ORO**).
  - Pillola a destra della hotbar per durabilita degli strumenti (`rem/max (%)` con avviso rosso pulsante sotto il 15%) o quantita totale in inventario + consumo recente (`-N usati` negli ultimi 10s, scansione cache 150ms a zero impatto FPS).
  - Footer informativo automatico anche sotto i tooltip olografici degli oggetti (toggle `HUD Cibo & Materiali` in Obsidian Options).

# Obsidian Client v5.0.6

## Correzioni v5.0.6
- **Bridge vocale binario UDP localhost (zero calo FPS, 0% CPU a riposo)**:
  - Eliminate le ~61 richieste HTTP/JSON/Base64 al secondo su localhost: la voce viaggia ora in binario puro su UDP `127.0.0.1:25587` con push istantaneo (`<1ms` di latenza) e sincronizzazione impostazioni ogni `2.5s`.
  - Aggiunti snapshot thread-safe delle posizioni dei giocatori eseguiti solo sul main thread (nessun accesso concorrente a `mc.level.players()` dai thread audio, zero stutter o crash `ConcurrentModificationException`).
  - Microfono chiuso automaticamente in Singleplayer in solitaria (CPU `0%` quando non sei in un server, in un Party o in Test Eco).
- **Audio prossimita fluido con PLC (Packet-Loss Concealment)**:
  - Risolto il taglio continuo e l'effetto tremolante sulle pause brevi MQTT: il buffer non si resetta piu quando la coda tocca `0` per un singolo frame; una coda morbida PLC di `16ms` copre qualsiasi micro-ritardo senza silenzi ne ri-buffering.
  - Sostituito `Math.tanh` (96.000 chiamate/sec) con un soft-clipper lineare ultra-veloce (`< 0.85` trasparente) e AGC piu naturale (`0.85x - 2.2x`).
- **Pipeline firma digitale Authenticode & SHA-256**:
  - Rafforzati i metadati PE di Windows (`publisherName`, `requestedExecutionLevel: asInvoker`, `copyright`).
  - La pipeline cloud firma automaticamente gli eseguibili con `osslsigncode` + timestamp RFC3161 appena vengono forniti un certificato `.pfx` (`WIN_CSC_LINK` e `WIN_CSC_KEY_PASSWORD`) e pubblica sempre `SHA256SUMS.txt` nella release.

# Obsidian Client v5.0.5

## Correzioni v5.0.5
- **Eliminazione eco costante & loop audio (3 livelli anti-eco + AEC)**:
  - **Self-Echo Lock #1/#2/#3**: il `mid` del pacchetto vocale viene registrato nella cache dedup *prima* del publish MQTT e viene salvato anche lo username Minecraft reale, cosi la propria voce non puo mai tornare indietro dal broker neppure con account/nome diversi.
  - **Cancellazione Eco Acustico (AEC / Double-Talk Ducker)** integrata: alza automaticamente la soglia di apertura del microfono in base al livello reale dell'audio degli amici in cuffia/casse, spezzando i loop microfono-casse. Disponibile toggle **`AEC ON`** sia nella Dynamic Island espansa (`P`) sia nel Launcher.
  - **DirectSound Clean Flush**: alla fine di una frase vengono scritti 2 frame di silenzio seguiti da `flush()` su inattivita, eliminando completamente la ripetizione/eco del ring buffer Windows.
- **Qualita vocale HD Wideband 24 kHz IMA-ADPCM**:
  - Sostituito il vecchio codec telefonico 8-bit 16 kHz G.711 mu-law (`80ms`, `1708` B) con **IMA-ADPCM 24 kHz (`40ms`, `484` B)**: voce molto piu nitida, meno rumore e latenza dimezzata (piena retrocompatibilita in ricezione con `ulaw16`).
  - Nuova catena DSP: decimazione box-averaged (zero aliasing da 48 kHz), filtro passa-alto 110 Hz (taglia ventole e ronzii), noise floor adattivo, **Auto Gain Control (AGC)** per amici col microfono basso e coda TX non bloccante che non perde sillabe.
  - Playback nativo **48 kHz stereo Windows** con pre-buffer jitter da 2 frame (`80ms`), fade-in/fade-out di `4ms` (zero click/pop), attenuazione di distanza piu morbida, pavimento **Voce Party Globale** alzato a `75%` e nuovi slider **Volume Amici** (`0%-200%`) e **Distanza** (`8m-64m`) nel Launcher.

# Obsidian Client v5.0.4

## Correzioni v5.0.4
- **Fix completo Proximity Voice Chat 3D (pipeline a 3 thread + selezione microfono + eco test)**:
  - Pipeline audio completamente disaccoppiata: `Obsidian-Voice-TX` (cattura non bloccante), `Obsidian-Voice-RX` (polling adattivo con recovery automatico se `nextSeq < lastRxSeq` dopo un riavvio) e `Obsidian-Voice-PLAY` (mixer stereo 3D dedicato a 80ms continui, zero underrun).
  - Rilevamento e selezione esplicita dei mixer microfono Windows reali (escludendo `Port` e driver virtuali silenziosi) con logging diagnostico chiaro in console.
  - Nuovo **Test Eco locale (`Test Eco`)**, **barra livello microfono live**, **menu scelta microfono** e **slider soglia VAD** sia nel Launcher che nella Dynamic Island espansa (`I` / `P`).
  - Dual-publish della voce su canale Party dedicato (`voice/p_<partyId>`) e canale Server/Host condiviso (inclusa mappatura per join diretti World Host) con opzione **Voce Party Ovunque** (membri party udibili anche oltre la distanza o in un altra dimensione).
  - Pill `PROSSIMITA` sempre visibile quando mutato, in Test Eco o in Party.
- **Fix completo Inviti & Sincronizzazione Party**:
  - Inviti Party migrati su topic MQTT **retained** (`obsidian-mc-net/v1/pinv/<target>/<partyId>`) + ping live `inbox/` con pulizia automatica su accetta/rifiuta/uscita (gli inviti non vanno piu persi durante il cambio broker, il caricamento di MC o il riavvio).
  - Heartbeat Party ogni `5s` + stati membro `retained` e risposta automatica immediata quando un nuovo membro entra (nessun membro sparisce piu dopo 20 secondi).
  - Annuncio immediato dell account locale su Electron all avvio (sync anche da renderer) e broker primario passato a HiveMQ (`wss://broker.hivemq.com:8884/mqtt`) per consegna retained completa e burst voce 80ms al 100%, con re-ping periodico degli inviti su `inbox/` e fallback automatico su EMQX.
  - Nuovo campo **Invita per nickname** e chip di invito rapido sia nel Launcher che nella Dynamic Island espansa (`P`, funzionanti anche prima di creare il party), tasto rapido `PARTY` in `ObsidianFriendsScreen` (`O`), banner inviti in alto nel Launcher e accettazione rapida con `J`.

# Obsidian Client v5.0.3

## Correzioni v5.0.3
- **Fix drastico FPS con "Shader & Qualita" su PC mediocri / GPU integrate** (risolve i 12 FPS senza shader e 10 FPS con shader):
  - Aggiunto rilevamento automatico istantaneo della GPU Windows (`detectHardwareTier()` via registro di sistema): distingue correttamente PC `potato`, `mediocre` (Intel UHD / Iris Xe / AMD Vega / MX / GT / GTX 1050 / RX 560) e `strong` (RTX / RX 570+ / Arc A580+).
  - Corretto il bug in `jvmOptimizer.ts` che lasciava `shaderPotatoBoost` disattivo anche sui PC deboli e sovrascriveva `maxShadowRenderDistance` a `32` chunk.
  - Sostituiti i valori pesanti di `options.txt` su `Shader & Qualita` per PC mediocri (`biomeBlendRadius: 5` -> `1`, `cloudRange: 128` -> `32`, `renderDistance` -> max `8`, `simulationDistance` -> max `5`, `mipmapLevels` -> `2`, `clouds: fast`, `weatherRadius` -> `5`) mantenendo `Fancy` e smooth lighting attivi.
  - Aggiornato il profilo shader `#ObsidianShaderTurbo v5.0.3` (supporto sia `.zip` che cartelle estratte): ombre reali mantenute ON (`SHADOW_QUALITY=1`, `768px` su iGPU / `1024px` su entry-level dGPU, `shadowDistance=56.0`, `maxShadowRenderDistance=5`) eliminando caustiche, lightshafts, riflessi pesanti, SSAO, bloom e foglie animate.
  - Su MC 26.4 con **GPU esclusivamente integrata** e Iris attivo, switch automatico a **OpenGL + Sodium + Iris** per evitare i gravi cali di FPS dei driver Vulkan integrati; le GPU dedicate NVIDIA/AMD restano su Vulkan nativo.
  - Rimossi automaticamente `continuity`, `c2me-fabric`, `xaeros-world-map`, `3dskinlayers`, `lambdynamiclights`, `ETF` ed `EMF` sui PC mediocri/integrati (Iris resta sempre attivo per le shader), disattivato `ONE_FRAME` defer e `quad_splitting_mode` in Sodium, e disattivato il blur framebuffer/PostChain Kawase tramite flag `lowEndGpu`.

## Correzioni v5.0.2
- **Fix completo Proximity Voice Chat 3D**:
  - Risolto il routing MQTT in `obsidianPresenceService` che scartava silenziosamente i topic `voice/` e `party/` e aggiunto pacchetto `UNSUBSCRIBE` reale.
  - Normalizzato il canale vocale per indirizzi server con porta `:25565`, LAN, `e4mc`, mondi Self-Host (stanza condivisa host/ospiti) e chat vocale dedicata di Party con deduplica pacchetti.
  - Riprogettato `ObsidianVoiceEngine` con probing multi-formato Windows (`16/48/44.1 kHz` mono/stereo + resampling lineare), coda FIFO per speaker (zero audio sovrapposto), soglia VAD con hangover, auto-chiusura del microfono quando mutato/inattivo e avviso `"Nessun Mic rilevato"` nella Dynamic Island.
  - Ripristinato il Push-to-Talk reale tenendo premuto `V` e risolto il conflitto di sincronizzazione su Mute/PTT.
  - Polling adattivo a bassissimo consumo CPU sia per Voice RX (`75ms / 350ms / 1500ms`) sia per Party Manager (`700ms / 2500ms` solo GET fuori dal party).
- **Recupero e Boost FPS PC Patata senza shader**:
  - `Auto-OptiFine` reso opt-in (`OFF` di default) ed escluso automaticamente su `Potato PC Turbo` e su PC con hardware leggero senza shader attive (eliminando il carico di `lambdynamiclights`, `ETF`, `EMF`, `continuity`, `iris`, `c2me-fabric` e `xaeros-world-map`).
  - Potenziato il profilo `Potato PC Turbo`: `simulationDistance: 4`, `entityDistanceScaling: 0.5`, `mipmapLevels: 0`, `ao: false`, `biomeBlendRadius: 0`, `quad_splitting_mode: OFF`, limite thread chunk builder per CPU <=4 core, disattivazione animazioni superflue in `sodium-extra` e `tracingDistance: 48` in `entityculling`.
  - Disattivato automaticamente il blur framebuffer/PostChain Kawase su `Potato PC Turbo` e su CPU `<= 4` core (usando vetro satinato a costo zero).

## Correzioni v5.0.1
- **Fix controlli e pulsanti menu Schematics (`U`) e Dynamic Island espansa (`I` / `P`)**: risolto il mancato riconoscimento dei click sinistri su Minecraft 26.4 (migrato a SDL3 dove il tasto sinistro usa `isLeftMouse()` / `1` invece di `0`). Tutti i pulsanti di entrambi i menu ora rispondono immediatamente con feedback sonoro, stato hover e animazione alla pressione.
- **Miglioramenti menu Obsidian Schematics (`U`)**: ricaricamento automatico all apertura, pulsante `Ricarica` se nessuna schematica e attiva, pulsante `x` sempre visibile, coordinate ancora in vista, notifiche Dynamic Island quando la posizione e bloccata o al cambio livello con `PgUp`/`PgDn`, scorciatoie rapide in-menu (`N`, `PgUp`, `PgDn`, `R`, `L`, `H`) e sincronizzazione della schematica attiva tra versioni diverse di Minecraft.
- **Miglioramenti Dynamic Island espansa (`I` / `P`) e controlli media**: click sull intera barra di risposta DM per focalizzare la scrittura, chiusura con `ESC`, `I` o `P`, chip di invito rapido `+ <amico>` nel tab `Party & Voice`, doppio aggiornamento automatico dopo `Next`/`Previous`/`PlayPause` e selezione intelligente della sessione Windows attualmente in riproduzione.
- **Fix tracciamento CPS e Keystrokes su MC 26.4 (SDL3)**: aggiornato `ObsidianInputTracker` a `InputConstants.MOUSE_BUTTON_LEFT` e `MOUSE_BUTTON_RIGHT`.

## Novita incluse da v5.0.0
- **Proximity Voice Chat 3D e Party Mode**: voce spaziale in tempo reale con attenuazione sulla distanza e panning stereo, waveform animata sopra la testa dei giocatori e HUD in vetro dedicato (`PROSSIMITA` in alto a sinistra e `PARTY` in alto a destra con corona leader, cuori HP e `+ Invita [P]`). Tasto `V` per mutare il microfono, tasto `P` per gestire Party & Voice dalla Dynamic Island.
- **Nuova mod Obsidian Schematics (3D Hologram Builder)**: trasforma qualsiasi immagine in una build Survival oppure scegli una delle 10 farm e costruzioni incluse (Iron Farm, Sugar Cane, Super Smelter, Mob Grinder, Villager Trading Hall e altro). Supporta importazione `.schem` e `.json`, vista ologramma livello per livello, controllo automatico blocchi errati in rosso e lista materiali live. Comandi rapidi: `U` menu, `N` ancora davanti a te, `PgUp`/`PgDn` cambia livello Y.
- **Dynamic Island con copertine album e layout ridisegnato**: fix estrazione copertine musicali su Windows con fallback automatico, bagliore dinamico dal colore dell album e pannello espanso a 3 schede (`DM`, `Party & Voice`, `Inviti`).
- **Auto-OptiFine 1-Click e Shader Boost per PC leggeri**: sincronizzazione automatica della parity OptiFine su Fabric (`Iris`, `ETF`, `EMF`, `LambDynamicLights`, `Continuity`) e profilo shader ottimizzato che mantiene attive le ombre reali (`SHADOW_QUALITY=1`, `1024px`, `64m`) riducendo il carico di riflessi, SSAO ed erba/foglie animate.
- **Account Obsidian ID Cloud reale**: registrazione, accesso e cambio password reali con cifratura `scrypt` + `AES-256-GCM`, condivisi tra launcher e sito ufficiale.
- **Sito ufficiale Obsidian Client**: sempre aggiornato automaticamente all ultima release `.exe` con galleria screenshot e portale gestione account su https://obsidian-client-web.vercel.app
- **Nuovi balli, cosmetici 3D e Social Hub rinnovato**: 10 nuovi balli articolati fluidi, 12 nuovi modelli/scie 3D scolpiti e schermata Amici & Party completamente riprogettata con avatar, ricerca, inviti rapidi e chat DM.
