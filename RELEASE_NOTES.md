# Obsidian Client v7.1.0

La **Ruota della Fortuna per Set Completati** ora assegna **esclusivamente veri oggetti Minecraft usabili in gioco** (zero cosmetici del Locker), con icone reali degli item nella roulette in-game e consegna automatica nell'inventario.

## Novita principali
- **Solo Item Minecraft Usabili (Zero Locker) in tutte le 6 Ruote**:
  - **Set Comune (12/12)**: Razione Survival, Ferro + Scudo, XP + Lapislazzuli, 8x Diamanti, Piccone Diamante (Eff. III), Mele d'Oro + Perle dell'End.
  - **Set Raro (10/10)**: 16x Diamanti + Carote d'Oro, Spada Diamante (Affil. IV, Saccheggio II), Arco Infinito + Frecce Spettrali, Set Pozioni PvP (Forza II, Velocita II, Res. Fuoco, Splash Cura II), Kit Sopravvivenza PvP e Totem + Ossidiana.
  - **Set Epico (7/7)**: Armatura Diamante Prot. III completa, Tridente (Lealta III, Impalamento IV), 2x Shulker Box + 64 Razzi, Forgia Netherite (2 Template + 4 Lingotti), Libri Ripristino + Fortuna III + Incudine ed Elytra incantata.
  - **Set Leggendario (5/5)**: Spada & Piccone Netherite God Maxed, 8x Lingotti Netherite + 32x XP, Faro (Beacon) + 18x Blocchi Diamante, 3x Totem + Mela d'Oro Incantata e Mazza Pesante + 32 Cariche di Vento.
  - **Set Mitico (2/2) & Album Completo (36/36)**: Armatura Netherite Prot. IV completa, Mazza God (Densita V, Breccia IV, Wind Burst II, Ripristino), Arsenale Crystal/Anchor PvP, Reliquie dei Boss (Heavy Core + Stella Nether + Blocchi Netherite), Kit Divino Maxed e 8x Mele d'Oro Incantate + 6x Totem.
- **Consegna in Singleplayer, Mondi Hostati e Server**:
  - **Singleplayer & Host World (Host e Guest)**: gli oggetti reali entrano subito nell'inventario (`IntegratedServer`), salvati su mondo anche con cheat disattivati, e anche gli amici connessi a un Mondo Hostato Obsidian li ricevono direttamente dall'Host.
  - **Server OP / Aternos**: se hai il permesso `/give` sul server, i comandi vengono inviati in coda in sicurezza con sintassi Data Components 26.4.
  - **Deposito Premi sempre al sicuro**: eventuali giri fatti dal Launcher o su server pubblici senza OP (dove i client non possono generare item server-side) salvano i kit nel **Deposito Premi** pronti per essere riscattati con 1 click in `[Y]` -> `RUOTA` non appena entri in Singleplayer, Host World o Server OP.

# Obsidian Client v7.0.0

Nuova **Ruota della Fortuna per Set Completati (stile apertura CoD)** nelle Figurine Obsidian CCG — disponibile sia **in-game (`[Y]` -> `RUOTA`)** che nel **Launcher (`Figurine CCG` -> `Ruota Set`)** — con premi crescenti per ogni rarita e **cosmetici 3D attivi e visibili anche sui server multiplayer**.

## Novita principali
- **6 Ruote Dedicate in base al Set Completato**:
  - Completa il **Set Comune (12/12)**, **Set Raro (10/10)**, **Set Epico (7/7)**, **Set Leggendario (5/5)**, **Set Mitico (2/2)** oppure l'**Album Completo (36/36)** per sbloccare la relativa Ruota.
  - Il **primo giro di ogni set completato e GRATIS** (`GIRA RUOTA GRATIS!`); dopo averlo riscattato, la ruota di quel tier resta sbloccata in modo permanente per ulteriori giri con Obsidian Coins (`400C` - `4000C`).
  - Notifica automatica sulla **Dynamic Island** non appena completi un nuovo set da pack o scambi.
- **Animazione Roulette Orizzontale Stile Apertura CoD / Supply Drop**:
  - Striscia orizzontale da 48 caselle con mirino laser dorato centrale, decelerazione quartica realistica (`5.2s`), effetto near-miss sui premi top adiacenti, tick meccanico sincronizzato a ogni casella, pulsante **Salta Animazione**, esplosione particellare + raggi rotanti e fanfara celebrativa alla vincita.
- **Premi scalati per tier e visibili anche sui server multiplayer**:
  - **Comune / Raro**: Obsidian Coins, Pack Overworld / Nether & End, Badge Stella & Cristallo, Logo Smeraldo, Scia Aurora / Fulmine PvP + Kill Fulmine, Mantello Cyber Pulse, Pet Slime Smeraldo 3D e Ali Ghiaccio Frost 3D.
  - **Epico**: 1200 Coins, 2x Pack Mitico, Pet Kitsune 3D + Scia Sakura + Kill Vortex, Ali Liquid Obsidian Glass + Halo Glitch, Suit Plague Doctor + Compagno Gatto Nero e Figurina Leggendaria garantita.
  - **Leggendario**: 2200 Coins, 3x Pack Mitico, Loadout Samurai Oro 3D (Suit + Ali Valkyrie + Corona + Logo Oro), Set Paladino Celeste (Serafino + Excalibur + Aura Spade), Suit Elemental Fire + Tigre Lava 3D e Figurina Mitica garantita.
  - **Mitico & Album Completo (36/36)**: 3500-6000 Coins, 4x-6x Pack Mitico, doppia Mitica+Leggendaria e Loadout Supremi 3D completi con **Logo Chroma** (**Overlord del Vuoto**, **Cyber Titan**, **Reaper del Nether + Corna thasup + Yeti**, **Bundle Supremo Obsidian con Mini-Me**, **Imperatore Dorato Supremo**).
  - I cosmetici 3D, le scie, i Kill FX, i badge e il colore del logo vinti vengono equipaggiati all'istante, salvati su disco e sincronizzati via MQTT su tutti i server multiplayer (CoralMC, Aternos, SMP, Mondi Hostati).

# Obsidian Client v6.9.1

Risolto il taglio delle figurine negli **scambi live P2P (`[Y]` -> `SCAMBI`)**: ora vengono mostrate tutte le figurine possedute senza limiti.

## Novita principali
- **Griglia scambi completa e scorrevole (`ObsidianCcgScreen`)**:
  - Rimosso il vecchio limite di 12 carte su una sola riga che tagliava fuori Rare, Epiche, Leggendarie e Mitiche durante gli scambi live.
  - Nuova griglia multi-riga con scorrimento fluido a rotellina, barra di scorrimento dedicata e ordinamento automatico per rarita (**Mitiche -> Leggendarie -> Epiche -> Rare -> Comuni**).
  - Aggiunti filtri rapidi per rarita direttamente nello scambio (`TUTTE`, `MIT`, `LEG`, `EPI`, `RAR`, `COM`).
  - Indicatore live delle copie rimanenti (`xN`) al netto di quelle gia inserite nell'offerta, cornici luminose su Leggendarie/Mitiche e blocco automatico dei click quando le copie disponibili di una carta sono esaurite.

# Obsidian Client v6.9.0

Nuova **Ispezione 3D cliccabile su tutte le Figurine Obsidian CCG** (sia in-game `[Y]` che nel Launcher) con **effetti visivi e sonori dedicati per ogni rarita e per tutte le Leggendarie e Mitiche**.

## Novita principali
- **Licenza GNU GPL v3.0**: Obsidian Client (Launcher e mod) e ora distribuito con licenza **GPL-3.0** (testo completo nel file `LICENSE`, incluso nell'installer come `LICENSE.txt` e nei metadati di `package.json` e `fabric.mod.json`). Il codice sorgente e disponibile nel repository GitHub del progetto. Nota: la GPL e una licenza di distribuzione e non sostituisce la firma digitale Authenticode dell'installer.
- **Clicca qualsiasi figurina per ispezionarla in grande (In-Game `[Y]` + Launcher)**:
  - Clicca una figurina nell'**Album**, nella **rivelazione dei Pacchetti** (una volta svelata) oppure nella scheda **Scambi** (Mercante e offerte P2P) per aprire il nuovo **Modal Showcase 3D**.
  - Tilt e parallasse 3D reattivi al cursore, **flip 180 gradi** cliccando la carta o premendo `Spazio` per ammirare il retro Obsidian, descrizione completa (`lore`), barre animate **ATK / DEF**, riciclo doppie diretto e navigazione rapida `< Precedente` / `Successiva >` (anche con frecce `Sinistra` / `Destra`).
- **Effetti speciali dedicati per Leggendarie, Mitiche, Epiche e Rare**:
  - **Mitiche (`Drago Obsidian`, `Warden Sonico`)**: bordo prismatico arcobaleno animato, doppi raggi cosmici controrotanti, foil olografico multi-banda reattivo al mouse, **Fulmini del Vuoto** animati per il *Drago Obsidian* e **onde concentriche Sonic Boom Sculk** con suono dedicato per il *Warden Sonico*.
  - **Leggendarie (5 effetti unici)**: raggi dorati rotanti, cornice oro pulsante, scintille angolari ed effetti su misura per ciascuna carta — *Wither* (scariche elettriche dell'anima), *Ender Dragon* (raggi di cristallo dell'End), *Lingotto Netherite* (braci di magma ascendenti), *Faro Massimo* (fascio di luce celeste verticale) e *Uovo di Drago* (anelli di teletrasporto dell'End).
  - **Epiche & Rare**: riflesso olografico arcano viola/ciano e bagliore zaffiro con particelle ambientali e suoni dedicati all'apertura.
  - Anche nell'**Album** e durante l'**apertura pacchetti**, le carte Leggendarie e Mitiche risaltano subito con cornici animate, scintille, doppie onde d'urto e suono celebrativo.

# Obsidian Client v6.8.0

Nuova **Free Camera Fair-Play (`[F6]`)** con comandi e fluidita identici alla modalita Spectator, progettata fin dall'inizio per essere **non-cheat e sicura sui server multiplayer**.

## Novita principali
- **Free Camera stile Spectator (`[F6]`, personalizzabile in `F6` / `F8` / `H` / `X`)**:
  - Volo 3D fluido lungo la direzione dello sguardo (`W/A/S/D`), salita/discesa verticale (`Spazio` / `Shift`), boost `2x` (`Ctrl` / Sprint), **regolazione velocita con la rotellina del mouse (`0.15x` - `4.0x`)**, reset rapido a `1.0x` con click centrale e inerzia morbida in stile Spectator (`144Hz/240Hz` frame-rate-independent).
  - Il tuo personaggio resta visibile in terza persona con skin, armatura, cosmetici 3D, Suits, Companions e perfino Emote attive (`[B]`) mentre voli intorno per screenshot o controllo build/schematiche.
  - Nasconde automaticamente mano in prima persona, bobbing, outline blocchi e overlay fuoco/suffocazione sulla telecamera libera; la pillola di stato HUD rispetta `F1` per screenshot `F2` completamente puliti.
  - Compatibile con Smooth Zoom (`[C]` + rotellina) mentre sei in Free Camera.
- **Protezione Fair-Play & Anti-Cheat (Non-Cheat)**:
  - **Zero modifica pacchetti di rete**: il giocatore riceve input neutri (`KeyboardInputMixin`) senza mai cancellare o falsificare pacchetti di movimento (`100%` compatibile con GrimAC, Vulcan, Matrix, CoralMC).
  - **Collisione solida anti-XRay**: la telecamera ha un volume di collisione (`0.48^3`) gestito da `Entity.collideBoundingBox` che scivola sui muri impedendo di entrare nei blocchi o vedere grotte/casse nascoste. Il noclip opzionale e disponibile **solo** in Singleplayer/Creative e bloccato automaticamente nei server multiplayer Survival/Adventure.
  - **Limite raggio & chunk**: raggio massimo `48m` nei server multiplayer Survival (`160m` in Singleplayer/Creative) e blocco ingresso nei chunk non caricati.
  - **Zero interazioni remote & uscita su danno**: attacchi, piazzamento e uso blocchi sono bloccati durante la Free Camera; se il personaggio subisce danno, muore o cambia dimensione, la visuale torna istantaneamente al corpo con avviso sulla Dynamic Island.
- **Configurazione completa in-game e nel Launcher**:
  - Modulo `Free Camera (Fair-Play)` disponibile in **Moduli Client -> Mondo & QoL** nel Launcher e in **Opzioni Obsidian -> MODS / IMPOSTAZIONI** in-game con selettore tasto, slider velocita base (`0.3x - 3.0x`), inerzia, volo orizzontale, uscita su danno, pillola HUD, inversione asse Y e noclip solo SP/Creative.

# Obsidian Client v6.7.1

Grafiche ridisegnate e animazioni ultra fluide per l'apertura dei booster pack e il flip 3D delle **Figurine Obsidian CCG** (sia in-game che nel Launcher), con effetti sonori dedicati e barra del **menu ESC** Liquid Glass completamente responsive.

## Novita principali
- **Artwork Figurine CCG ridisegnate (`128x160` pixel-art, 42 asset aggiornati)**:
  - Compositing a 3 passaggi per tutte le 36 figurine con ombra d'appoggio, contorno dark ink definito (`#07090F`), aura laterale per rarita e highlight speculare in alto a sinistra.
  - Sfondi bioma arricchiti con raggi volumetrici angolati, nubi/luna, elementi iconici (torri ossidiana dell'End con cristalli magenta, cascate di lava e guglie di basalto del Nether, pilastri prismarine oceanici, viticci sculk del Deep Dark), nebbia all'orizzonte e scintille starburst per Epiche, Leggendarie e Mitiche.
  - Nuove buste pack cilindriche 3D con banda superiore perforata da strappo, doppi riflessi diagonali e stemmi centrali dedicati (`Esploratore`, `Overworld`, `Nether & End`, `Mitico Obsidian`).
  - Retro carta ridisegnato con doppia cornice smussata viola/ciano, pattern romboidale, anello runico concentrico e cubo Obsidian 3D luminoso.
- **Animazioni fluide di apertura pack e flip 3D (In-Game `[Y]` + Launcher)**:
  - In-game (`ObsidianCcgScreen`): nuova sequenza fisica `PACK_INTRO` -> `PACK_CHARGING` -> `PACK_BURST` -> `CARDS_FAN_OUT` con vibrazione crescente, lampo sulla linea di strappo perforata, separazione animata della fascia superiore, flash additivo, onde d'urto concentriche, particelle con gravita, ventaglio elastico delle carte, **flip 3D a coseno**, effetto `"RIVELA TUTTE"` a cascata (`0.13s`), alone pulsante e riflesso olografico diagonale su Epiche/Leggendarie/Mitiche.
  - Effetti sonori dedicati di apertura, strappo, flip e ritrovamento Leggendario/Mitico integrati con `SimpleSoundInstance`.
  - Launcher (`CcgView`): nuova apertura a 2 fasi con Framer Motion — busta interattiva con linea di strappo, separazione del top foil, aura radiale di rarita e 28 scintille; poi ventaglio spring e **flip CSS 3D `rotateY(180deg)`** con onda a cascata `"Rivela Tutte"` (`130ms`).
- **Menu ESC Liquid Glass responsive**:
  - `PauseScreenMixin` ricalcola dinamicamente dimensioni e layout della dock superiore: ogni pulsante ha larghezza minima `>= 58px` (render uniforme come pillola SDF Liquid Glass tramite `AbstractButtonMixin`), su singola riga centrata con finestre larghe (`>= 510px`) e doppia riga ordinata su finestre strette, senza tagli o sovrapposizioni.
  - `ObsidianCcgScreen` si integra col menu `ESC` mantenendo in pausa il singleplayer (`isPauseScreen()` attivo quando aperto da `PauseScreen`) con pulsante rapido `<- ESC`, sfondo glass e Kawase blur.

# Obsidian Client v6.7.0

Nuovo **Figurine Obsidian CCG** (Card Collecting Game stile Minecraft con 36 figurine illustrate, 4 booster pack, missioni Survival per Coins, **Posti Scambi Survival** selezionabili in-game e scambi P2P live o col Mercante del Banco), piu fix definitivo per **Suits con armatura/3D skin** e per la **rimozione cosmetici da `[L]`**.

## Novita principali
- **Figurine Obsidian CCG (Launcher + In-Game `[Y]`)**:
  - **36 Figurine Minecraft-style** (`128x160` pixel-art con sfondi bioma, illuminazione e cornici olografiche per rarita: 12 Comuni, 10 Rare, 7 Epiche, 5 Leggendarie, 2 Mitiche tra cui *Warden Sonico* e *Drago del Vuoto Obsidian*).
  - **4 Booster Pack + Pack Gratis Giornaliero**: *Pack Esploratore* (`100C`), *Pack Overworld* (`250C`), *Pack Nether & End* (`500C`, 1 R+ garantita) e *Pack Mitico Obsidian* (`1000C`, 1 E+ garantita), con animazione di apertura e rivelazione delle carte sia in-game che nel Launcher (tilt 3D e riflesso olografico interattivo).
  - **Missioni Survival per Obsidian Coins**: missioni giornaliere e traguardi automatici (blocchi scavati/piazzati, camminata, combattimento, apertura pack, creazione Posti Scambi e scambi completati) con riciclo delle figurine doppie (`x2+`).
  - **Posti Scambi Survival & Scambi P2P Live**: costruisci il tuo banco in qualsiasi mondo Survival, guardalo e premi **`[Y]`** -> **SCAMBI** -> **`+ IMPOSTA BLOCCO MIRATO`**. Appare un emblema 3D fluttuante visibile in gioco (sincronizzato via MQTT con gli altri utenti Obsidian); entrando nel raggio del banco puoi scambiare figurine e Coins live P2P (con reset anti-truffa del `Pronto` a ogni modifica) o col **Mercante del Banco** (3 scambi giornalieri anche in solo).
  - Accessibile da tasto **`Y`**, dal menu Pausa (**`FIGURINE (Y)`**), da **Opzioni Obsidian** e dalla nuova scheda **`Figurine CCG`** del Launcher.
- **Fix rimozione cosmetici da `[L]` (non si rimettono piu dopo pochi secondi)**:
  - `ObsidianSocialClient` serializza ora esplicitamente i campi `null` (`GSON_NULLS`) su `cosmetics.json` e `POST /obsidian/set-cosmetics` con flag `fullReplace: true`.
  - `skinCapeServer.ts` tratta lo stato locale dell'account come autorevole in `/obsidian/peers.json` e cancella correttamente ogni slot rimosso; `obsidianPresenceService.ts` ignora gli eco MQTT ritardati del proprio stesso peer locale.
- **Fix Suits 3D con armatura e layer 3D della skin**:
  - Quando una Suit 3D e attiva (e il nuovo toggle **`Suit copre Armatura/3D Skin`** in Opzioni Obsidian e abilitato, attivo di default), vengono nascosti automaticamente l'armatura umana vanilla/3D (lasciando intatte le Elytra) e i layer esterni della skin (`hat`, `jacket`, `sleeves`, `pants`, inclusi quelli estrusi da `3dskinlayers`) in `AvatarRendererMixin`, `PlayerModelMixin`, `EquipmentLayerRendererMixin` e `Obsidian3DArmorLayer`.
  - Aumentata leggermente la clearance di elmi, busto, maniche e gambali in `ObsidianSuitsCompanionsRenderer` per impedire affioramenti della skin base.

# Obsidian Client v6.6.1

**Supporto MP3 automatico per i dischi «Le Basi»**: ora puoi mettere direttamente i tuoi `.mp3` in `config/obsidian/le-basi-discs/` (come `01.mp3`…`13.mp3` oppure `<nome_disco>.mp3`) senza convertirli a mano.

## Novita principali
- **Conversione MP3 → OGG Vorbis locale e automatica**:
  - Al lancio del gioco, il Launcher rileva gli `.mp3` presenti nella cartella dei dischi e li converte in `.ogg` (stereo 44100 Hz, `libvorbis`, qualita' `-q:a 4`) prima di avviare Minecraft.
  - `ffmpeg` portatile viene scaricato **una sola volta** e memorizzato in `%LOCALAPPDATA%\obsidian-client\ffmpeg\ffmpeg.exe` (archivio ufficiale gyan.dev ~35 MB verificato via SHA-256), **solo se usi file MP3**; se `ffmpeg` e' gia' nel PATH viene usato quello. Nessun download per chi usa solo `.ogg`.
  - Premendo **F9** in gioco puoi aggiungere o sostituire `.mp3` senza riavvio: la mod converte i file nuovi su un thread secondario (senza bloccare il render) e ricarica il resource pack.
  - Priorita' e mappa slot invariate: `<nome_disco>.ogg/.mp3` prevale sullo slot numerato `01`..`13`, ordine modificabile in `slots.txt`, 23 dischi vanilla supportati. Gli `.ogg` esistenti non vengono riscritti se il `.mp3` non e' piu' recente.
  - **Nessun audio distribuito**: la conversione avviene solo in locale sui file che possiedi; i dischi senza file restano originali.
- Include tutte le funzioni di **v6.6.0** (Locker 3D in-game `[L]`, sync live Launcher ↔ Minecraft, texture cosmetiche HD 128x128, Menu Opzioni scorrevole).
- **Nessun taglio grafico**: shader e qualita' invariati fuori dalla modalita' esplicita Potato PC Turbo.

# Obsidian Client v6.6.0

Nuovo **Locker 3D direttamente in-game (`[L]`)** con anteprima live del giocatore e **sincronizzazione istantanea con il Launcher**, **texture cosmetiche HD 128x128** per Suits e Companions e **Menu Opzioni scorrevole** con navigazione da tastiera.

## Novita principali
- **Locker 3D in-game (`[L]`) e sync live Launcher ↔ Minecraft**:
  - Nuova schermata `ObsidianLockerScreen`, apribile con **`L`** in gioco oppure dai pulsanti `LOCKER 3D (L)` nel menu Pausa, dal Menu Opzioni e dalla schermata titolo. Anteprima **entity 3D live** ruotabile a 360° trascinando, zoom con la rotella, toggle `SPIN ON`, selettore `Classic`/`Slim` e `Rimuovi Tutto`.
  - Catalogo con 9 categorie, ricerca live, griglia di card con swatch bicolore, badge e indicatore `● ATTIVO`, barra di scorrimento trascinabile e rimozione rapida dell'equipaggiamento attivo.
  - L'equipaggiamento viene salvato in `config/obsidian/cosmetics.json` e inviato al Launcher tramite endpoint locale `/obsidian/set-cosmetics` (solo `127.0.0.1`), che aggiorna account, skin/cape, Presence e lo stato dell'Armadietto/HUD senza riavviare. Nuovi canali IPC `locker:ingame-sync` e `hud:ingame-sync` sincronizzano la UI del Launcher in tempo reale.
- **16 texture cosmetiche HD 128x128 (Suits & Companions 3D)**:
  - Rigenerati gli atlanti 4-quadranti di `suit_void`, `suit_fire`, `suit_air`, `suit_earth`, `suit_plague`, `suit_samurai`, `suit_cyber`, `suit_reaper`, `comp_yeti`, `comp_lava_tiger`, `comp_santa_sled`, `comp_black_cat`, `comp_snow_owl`, `comp_death_hound`, `comp_mini_me` e `comp_black_spider`, distribuiti 1:1 tra Launcher (`src/assets/cosmetics/`) e mod (`textures/cosmetics/`).
  - Modelli voxel 3D affinati sia in Java (`ObsidianMeshBuilder`, `ObsidianSuitsCompanionsRenderer`, `ObsidianExtraCosmetics`) sia in Three.js (`cosmeticSuitsCompanions3D.ts`, `cosmeticExtraMeshes3D.ts`), con filtro `NearestFilter` e anteprima Locker del Launcher più luminosa e zoomata.
- **Menu Opzioni in-game piu' comodo**: scorrimento continuo con barra trascinabile e scissor dei contenuti, hit-test clippato, navigazione da tastiera (frecce Su/Giu, PgUp/PgDn, Home/End, Esc per tornare indietro/chiudere) e barra dei pulsanti del menu Pausa compatta con accesso diretto a Locker 3D.
- **Dischi musicali "Le Basi"** (mod inclusa): metti i tuoi `.ogg` in `config/obsidian/le-basi-discs/` come `01.ogg`..`13.ogg` oppure `<nome_disco>.ogg`, modifica `slots.txt` per cambiare ordine e premi **F9** in gioco per ricaricare i suoni senza riavvio. Nessun file audio protetto e' distribuito con il client.
- **Nessun taglio grafico**: shader e qualita' invariati fuori dalla modalita' esplicita Potato PC Turbo.

# Obsidian Client v6.5.0

Recupero completo degli **FPS**, nuova suite di **cosmetici, ali, Suits e Companions 3D pixel-art stile Lunar Client** con texture nitide 64x64 sincronizzate 1:1 tra Launcher e client in-game, **Menu Opzioni, HUD Editor e widget HUD ridisegnati in stile Lunar Client** e nuova mod attivabile **Cuori sopra i Player**.

## Novita principali
- **Recupero FPS in-game (stop ai cali delle v6.3/v6.4)**:
  - `lambdynamiclights` rimosso dall'installazione predefinita sui profili standard (rimane opzionale solo con `Auto-OptiFine + Shader`; pulizia automatica dei file gestiti obsoleti nei profili esistenti). Le torce in mano continuano a funzionare tramite `ObsidianDynamicLights` nativo a overhead nullo quando inattivo.
  - `config/lambdynlights.toml` predefinito su `mode = "fast"` (`"fastest"` su Potato PC/GPU deboli), con entita e block-entity disattivate di default.
  - `kawaseBlurHud` disattivato di default (nessuna copia del framebuffer mondo dietro i pannelli HUD e la Scoreboard; la sfocatura resta attiva nei menu aperti).
  - Scansione della minimappa nativa (`ObsidianMinimapRenderer.tick`) spostata dal render thread al client tick a 20 Hz (2 righe/tick) con upload texture di rotazione limitato (`>= 100 ms` e `>= 4 deg`) e zero trigonometria con Nord fisso.
  - Migrazione automatica `fpsRecoveryMigratedV65` nello store per aggiornare le installazioni esistenti senza sovrascrivere i gusti HUD.
- **24 Texture Pixel-Art 64x64 + Modelli Voxel 3D stile Lunar Client (Java + Three.js 1:1)**:
  - Generate e distribuite sia nel Launcher (`src/assets/cosmetics/`) che nella mod (`textures/cosmetics/`): 8 ali cutout articolate a 2 segmenti (`wing_dragon_emerald`, `wing_demon_crimson`, `wing_earth_elemental`, `wing_crystal_amethyst`, `wing_cyber_orange`, `wing_ice_frost`, `wing_eye_seraph`, `wing_galaxy_black`), 8 atlanti 4-quadranti per **Companions 3D** (`comp_yeti`, `comp_lava_tiger`, `comp_santa_sled`, `comp_black_cat`, `comp_snow_owl`, `comp_death_hound`, `comp_mini_me`, `comp_black_spider`) e 8 atlanti 4-quadranti per **Suits 3D** (`suit_void`, `suit_fire`, `suit_air`, `suit_earth`, `suit_plague`, `suit_samurai`, `suit_cyber`, `suit_reaper`).
  - Rendering voxel nitido con `THREE.NearestFilter` (zero mipmap/sfocatura) nel Launcher e `drawVoxelBox` / quad cutout in-game, con i 6 nuovi pet (`pet-dragon-black`, `pet-capybara`, `pet-cockatiel`, `pet-black-hole`, `pet-grim-reaper`, `pet-bunny`) convertiti in geometria voxel compatta.
- **Menu Opzioni, HUD Editor e HUD in-game stile Lunar Client**:
  - `ObsidianOptionsScreen` riscritto con card matte scure (`#101218`), tab superiori (`MODS | SETTINGS | WAYPOINTS | EMOTES`), barra di ricerca live, filtri per categoria (`TUTTE | HUD | PVP | VISUAL | MONDO | FPS`), ispettore inline per ogni mod (slider, toggle, swatch colore, shape minimappa, stili indicatori vita, armatura 3D, luci dinamiche) e interruttori fluidi nella tab `SETTINGS`.
  - `ObsidianHudEditorScreen` riscritto con barra flottante centrale (`OBSIDIAN HUD`, `MODS`, `OPZIONI`, `WAYPOINTS`, `RESET`, `FATTO`), guide magnetiche centrali e bordo-widget, marker ai 4 angoli, zoom con rotellina e pulsante rapido `O` per aprire l'ispettore della mod selezionata.
  - Pannelli HUD e Scoreboard semplificati a un singolo `fill` matte traslucido (`#0B0D14`) senza parentesi quadre superflue e Keystrokes piatti ad alto contrasto.
- **Nuova mod `Cuori sopra i Player` (`player-health-indicator`, disattivata di default)**:
  - Mostra i cuori o la vita rimanente (piu eventuale assorbimento in oro) sopra o sotto il nametag sia per utenti Obsidian che per altri giocatori, tramite cache per-entity in `EntityRendererMixin` e rendering in `NameTagSubmitMixin` senza alterare il nametag vanilla altrui.
  - Stili disponibili da Opzioni Obsidian: `hearts` (numero cuori), `hp` (punti vita) e `bar` (cuori pixel colorati + assorbimento oro).

# Obsidian Client v6.4.0

Grande espansione dell'Armadietto Cosmetici 3D: nuove categorie **Suits 3D** e **Companions 3D**, **28 nuovi modelli 3D** tra Ali, Pet, Maschere/Halo, Accessori Schiena e Aure, **L Dance (Take the L)** riprogettata con loop 0.8s nitido e **12 nuove emote iconiche** sincronizzate 1:1 tra Launcher e client in-game.

## Novita principali
- **Nuova categoria Suits 3D (`suitId`)**: 8 completi 3D articolati che avvolgono testa, busto, braccia e gambe in tempo reale sia nell'anteprima Three.js del Launcher che in-game tramite `ObsidianSuitsCompanionsRenderer` (sincronizzati anche via MQTT tra utenti Obsidian):
  - `Void Suit`, `Elemental Fire Suit`, `Elemental Air Suit`, `Elemental Earth Suit`, `Plague Doctor Suit`, `Samurai Gold Suit`, `Cyber Exosuit` e `Shadow Reaper Suit`.
- **Nuova categoria Companions 3D (`companionId`)**: 8 compagni 3D animati a terra/in volo accanto al lato sinistro del giocatore (senza sovrapporsi ai Pet sulla spalla):
  - `Yeti`, `Lava Tiger`, `Mini Sled`, `Shadow Cat`, `Snow Owl`, `Phantom Hound`, `Tiny Mini-Me` e `Obsidian Arachnid`.
- **28 nuovi modelli 3D nelle categorie esistenti**:
  - **Ali (+8)**: Drago Smeraldo, Demone Cremisi, Elemento Terra, Schegge Ametista, Lame Cyber Arancio, Ghiaccio Boreale, Serafino Occhi e Cosmo Notturno.
  - **Pet da spalla (+6)**: Drago Nero Spalla, Capibara Chill, Calopsite Crestata, Buco Nero Mini, Mini Mietitore 3D e Coniglietto Neo.
  - **Halo & Maschere (+6)**: Maschera Glitch 3D, Maschera Teschio Oro, Maschera Samurai Menpo, Casco Astronauta 3D, Corna Devil Nero e Cappello di Paglia.
  - **Schiena (+4)**: Katana Fodero Blu, Zaino Astronauta 3D, Coda Demone Articolata e Palloncino Cuore 3D.
  - **Aure (+4)**: Orbita Mini Draghi, Teschi Spettrali 3D, Carpe Koi Dorate e Ciclone Vento Oscuro.
- **Emote — L Dance (Take the L) e 12 nuove emote iconiche (Java + Three.js 1:1)**:
  - **`L Dance (Take the L)`** aggiornata con loop continuo da `0.8s` (`0.4s` per calcio alternato + hop sincronizzato, saluto a L bloccato alla fronte e torso inclinato con testa dritta), ora nello **Slot #1** della ruota predefinita `[B]`.
  - **12 nuove emote**: `Billy Bounce`, `Infinite Dab`, `Gangnam Style`, `Hype`, `Squat Kick`, `Naruto Run`, `Head Spin`, `Laughing`, `Disco Fever`, `Fresh`, `Blow Kiss` e `Make It Rain`.

# Obsidian Client v6.3.0

Minimappa e **Waypoints moderni stile Lunar Client**, copia/condivisione **coordinate direttamente in chat e dal menu `[K]`**, e **Luci Dinamiche reali (torcia in mano)** identiche a OptiFine.

## Novita principali
- **Luci Dinamiche reali (Torcia in mano — OptiFine parity)**:
  - Nuova mod dedicata `Luci Dinamiche (Torcia in Mano)` attiva di default: installa automaticamente `LambDynamicLights 4.x` (`lambdynamiclights`) sui profili OpenGL/Sodium/Iris e genera/sincronizza `config/lambdynlights.toml` in automatico (`fancy`, `fast` su GPU deboli, `off` se disattivata).
  - Aggiunto bridge runtime `ObsidianDynamicLights` per cambiare stato/modalita al volo da **Opzioni Obsidian** senza riavviare, piu un motore **fallback nativo** (`LightCoordsUtilMixin` + `ClientLevel.setSectionRangeDirty`) per VulkanMod, Potato PC e avvii offline: illumini caverne e ambienti bui tenendo in mano principale o secondaria Torce, Lanterne, Secchi di Lava, Glowstone, Blaze Rod, Bacche Luminose e tutti i blocchi emissivi.
  - `Super Brightness [F7]` ora parte disattivato di default sui nuovi profili per valorizzare subito la torcia in mano e le shader (sempre attivabile istantaneamente con **F7**).
- **Minimappa moderna stile Lunar Client** (`Obsidian Minimap & Waypoints` predefinita, forma **Circolare**):
  - Doppia ghiera circolare anti-aliased (bordo esterno scuro `#090B12` + anello interno accentato), puntatore direzionale a chevron ruotante, badge bussola compatti con `N` rosso-corallo, marker waypoint circolari con centro bianco e pillola arrotondata con **Coordinate + Bioma** sotto la mappa.
  - Migrazione automatica v6.3.0 al motore `obsidian` circolare (rimane sempre possibile scegliere `Xaero's Minimap` dalla pagina Mod).
- **Waypoints `[K]` e Mappa `[M]` ridisegnati stile Lunar Client**:
  - Pannello moderno matte obsidian con ricerca live, pannello crea/modifica inline con tasto `Q` (usa posizione attuale) e swatch circolari, righe waypoint con badge iniziali, distanza live in metri e 6 pulsanti rapidi (`ON/OFF`, `Copia`, `Chat`, `Mod`, `TP`, `Elimina`).
  - Il tasto **`K`** funziona ora sempre indipendentemente dal motore minimappa; i raggi 3D si attenuano dolcemente sotto i 12 blocchi per non abbagliare vicino alla base; i tag flottanti in-game usano pillole arrotondate con pallino colorato e distanza.
  - Nella **Mappa a schermo intero `[M]`**: tasto `Copia Coords`, scorciatoia **`C`** per copiare le coordinate esatte sotto il cursore e popover interattivo cliccando un waypoint (`Copia Coords`, `Invia in Chat`, `ON/OFF`, `TP`, `Elimina`).
- **Coordinate cliccabili direttamente in chat**:
  - Barra rapida matte in basso a destra nella chat aperta con **`Copia Coords`**, **`Invia Coords`** (Shift+click per inserirle nel campo di testo) e **`+ Waypoint`**.
  - Riconoscimento automatico delle coordinate nei messaggi in chat (sia `X: ... Y: ... Z: ...` che `x, y, z`) con pillole inline **`[Copia]`** e **`[+ WP]`** cliccabili con un solo click, mantenendo la chat completamente priva di sfondo.

# Obsidian Client v6.2.0

Nuova sezione **Social & Satellite stile Lunar Client**, recupero ed ottimizzazione **FPS** sui renderer introdotti nella v6.1.0, **Chat completamente senza sfondo**, icona **lente di ricerca cliccabile** sulle casse aperte, **Super Brightness [F7]** + nuove feature reali in-game e fix completo delle **Schematiche 3D**.

## Novita principali
- **Social Hub & Satellite stile Lunar Client**: layout professionale matte obsidian (`#0B0D12` / `#101218` / `#161922`) con rail laterale `Amici | Richieste`, pulsante `+` espandibile per aggiungere amici, liste `Online` / `Offline` con quick-join emerald, workspace a schede **Messaggi**, **Party & Voice** (controlli completi, diagnostica TX/RX, dispositivi mic, VAD/AEC) e **Hosted Worlds** (card mondi attivi degli amici + join rapido con codice stanza).
- **Recupero FPS in-game (fix cali v6.1.0)**:
  - `ObsidianMinimapRenderer`: precalcolate LUT statiche per maschera circolare e vignettatura (zero `Math.hypot` per frame), fast-path shift bit senza trigonometria con Nord fisso e throttle upload texture rotazione a 15 Hz.
  - `ObsidianWaypointManager`: cache volatile zero-allocazione del contesto attivo con early-exit O(1) quando non ci sono waypoint abilitati.
  - `ObsidianChestSearchManager`: snapshot immutabile volatile al posto di lock e copie `ArrayList` ogni frame.
  - `ObsidianCombatOptimizer`: scansione entita portata a 2 Hz (`tick % 10`).
  - `ObsidianSchematicRenderer`: aggiunto guard `IrisBridge.isRenderingShadowPass()` e ridotta di ~90% la geometria eliminando i 12 prismi wireframe su ogni singolo blocco fantasma.
- **Chat completamente senza sfondo**: rimossi la sfocatura Kawase e qualsiasi riquadro/card scuro dietro i messaggi (sia a chat chiusa che aperta). Restano solo testo nitido con ombra, orario discreto, mini logo Obsidian, sottile barra laterale viola sulle menzioni e copia rapida al click.
- **Lente di ricerca sulle casse aperte**: ogni cassa o container aperto (escluso l'inventario personale) mostra un pulsante cliccabile con icona lente anti-aliased `di_search.png` in alto a destra e tooltip `Cerca item nelle casse [G]`, che indicizza subito la cassa corrente e apre la ricerca senza dover premere `G`.
- **Super Brightness [F7] + nuove feature reali in-game**:
  - **Super Brightness (Fullbright)** agganciata a `LightmapRenderStateExtractor` (compatibile OpenGL, Sodium, Iris e Vulkan a zero costo FPS), attivabile istantaneamente con **F7** o da Opzioni Obsidian (`Super Brightness`, `Gamma Boost`, `Night Vision`).
  - **No Hurt Cam** reale via `damageTiltStrength` + `bobHurt`.
  - **Low Fire** reale via `ScreenEffectRenderer.submitFire`.
  - **Meteo Sereno client-side** reale via `Level.getRainLevel` / `getThunderLevel`.
  - **Reach Display** & **Combo Counter** HUD reali, piu **Armor Break Alert** acustico e su Dynamic Island quando un pezzo di armatura scende sotto soglia.
- **Fix & upgrade Schematiche 3D**: sincronizzazione bidirezionale tra `config/obsidian/active-schematic.json` locale e condiviso (`shared/`), ricaricamento su modifiche allo stesso `id` tramite `updatedAt`, centratura corretta in tutte e 4 le direzioni cardinali davanti al giocatore, conteggio scorte in inventario (`hai/serve` colorato verde/ambra/rosso), callout `"Mirato: <Blocco>"` nell'HUD e 4 preset survival integrati caricabili direttamente dal menu `[U]` senza uscire dal gioco.

# Obsidian Client v6.1.0

Nuova UI desktop ispirata a Lunar Client, Xaero's Minimap e World Map di default (con minimappa nativa Obsidian completa come fallback), **Combat Turbo automatico** per Boss/PvP pesante e **Ricerca Item nelle Casse client-side**.

## Novita principali
- **Xaero's Minimap & World Map + Minimappa Nativa Obsidian completa**: migrata automaticamente la preferenza predefinita su `xaero` (`xaeros-minimap` + `xaeros-world-map` disponibili su MC 26.4/26.4.1 fuori da Potato PC), sincronizzata la forma circolare/quadrata in `xaerominimap.txt` e rimappati i tasti (`K` nuovo waypoint, `H` lista waypoint, `B` riservato esclusivamente alle Emote). La minimappa nativa Obsidian include ora forma **Circolare / Quadrata** anti-aliased, rotazione dinamica o Nord fisso, ingrandimento tenendo premuto **Z**, **Waypoints [K]** con raggi 3D e punto morte automatico, e **Mappa a schermo intero [M]** con pan, zoom e click destro per creare waypoint.
- **Combat Turbo (Boss & PvP Pesante)**: rileva automaticamente combattimenti con Wither, Ender Dragon, Warden o PvP intenso con esplosioni, sospendendo temporaneamente Shader Iris, aure 3D ed effetti di uccisione con notifica Dynamic Island e ripristino automatico a fine scontro (configurabile da Opzioni Obsidian o pagina Mod).
- **Cerca Item nelle Casse [G] (client-side)**: indicizza localmente in `config/obsidian/chest-cache.json` casse, doppie casse, barili, shulker, ender chest, hopper e fornaci aperte. Premi **G** in gioco per aprire la ricerca con icone e conteggi oppure **G** passando il cursore su un item in inventario/cassa per illuminare subito tutte le casse corrispondenti attraverso i muri.
- **Launcher UI stile Lunar Client**: shell opaca matte `#0B0C10` / `#101218` a basso overdraw GPU, rail laterale compatta con espansione, barra superiore con navigazione avanti/indietro e breadcrumb, saluto personalizzato, CTA di avvio verde smeraldo e status footer snello.

# Obsidian Client v6.0.0

Grande major release: design **Black & Violet Liquid Glass**, fix definitivo per l'ingresso nei server grandi (CoralMC), rimozione di ViaFabricPlus, **HyperFPS 6.0 Engine**, 12 schematiche default davvero funzionanti, **Smart Crash Doctor**, **Profili Modulari & Marketplace Modrinth**, **Cloud Sync 6.0** e **Galleria Screenshot F2 & Clip**.

## Novita principali
- **Fix ingresso server grandi (es. CoralMC — `Network Protocol Error`)**: `ObsidianRegistryFallback.mergeDynamicVanillaTags()` non crea piu holder unbound in `MappedRegistry.byKey` (lookup strettamente read-only + sweep pre-`freeze()`).
- **Rimozione completa di ViaFabricPlus**: eliminato dallo stack gestito e ripulito automaticamente dai profili esistenti (`viafabricplus`/`viaversion`), riducendo overhead di rete e packet reset sui proxy multi-versione.
- **HyperFPS 6.0 Engine (zero tagli grafici fuori da Low-End Max)**: aggiunte `modernfix`, `ebe` (Enhanced Block Entities), `exordium` (HUD decoupling 60 Hz), `scalablelux`, `threadtweak`, `fastquit`, `rrls` e `nvidium` condizionale; tuning Java 25 ZGC (`SoftMaxHeapSize`, `OptimizeStringConcat`, `UseFastUnorderedTimeStamps`, `NoChecks`), Sodium 0.9.4, ImmediatelyFast HUD/screen batching e C2ME; ridotte allocazioni render in-game in `Obsidian3DArmorLayer` e `ObsidianSchematicRenderer`.
- **12 Schematiche Default Dettagliate & Funzionanti**: Iron Farm con lava blade sospesa su cartelli/cancelletti (zero ossidiana), Sugar Cane/Bamboo 10x tileabile Java, Melon/Pumpkin checkerboard con Hopper Minecart, Mob Grinder 22 blocchi, Super Smelter 8 fornaci con binari alimentati, Auto Item Sorter ImpulseSV 6 moduli senza collisioni, Farm Lana 4x, Sala Incantesimi Lv.30, Trading Hall 10 villager, Casa Medievale 2 piani, Torre Fortificata e Hub Portale Nether — tutte con badge difficolta e guida passo-passo.
- **Smart Crash Doctor (Auto-Fix 1-Click)**: diagnostica automatica di `crash-reports/`, `hs_err_pid*.log`, `debug/disconnect-*.txt` e `latest.log`, identificazione mod/Mixin sospettata, quarantena `.disabled`, switch OpenGL sicuro, tuning RAM/G1GC, pulizia natives e pulsante **Ripara & Rilancia**.
- **Profili Modulari & Marketplace Modrinth Integrato**: multi-profilo con template (HyperFPS 6.0, PvP, Survival Shaders, Modpack Isolato), cartelle mod isolate, export/import JSON; Marketplace con tab **Modpack (.mrpack)**, filtri categoria, ordinamento, modale dettagli con selettore versioni, auto-installazione dipendenze e controllo aggiornamenti SHA-1.
- **Cloud Sync 6.0 & Galleria Screenshot F2 / Clip**: auto-backup (debounced 4s) di HUD, moduli, keybind, outfit del Locker, profili e impostazioni video portatili su Vault locale, Obsidian Cloud API e canale cifrato AES-256-GCM WSS, piu Codici Sync `OBS6-`; nuova **Galleria F2** con lightbox, copia negli appunti 1-click e condivisione inline nella chat DM Amici.

# Obsidian Client v5.0.17

Nuova mod inclusa per sostituire la musica dei dischi vanilla con le tue tracce (Tha Supreme — Le Basi), senza distribuire audio protetto.

## Novita principali
- **Mod "Obsidian Le Basi Discs"** (`obsidian-le-basi-26x.jar`, iniettata automaticamente dal launcher nei profili MC 26.x): legge i file `.ogg` dalla cartella `config/obsidian/le-basi-discs/` del profilo e genera un resource pack in `resourcepacks/obsidian-le-basi/` che redirige gli eventi `minecraft:music_disc.*` sui tuoi file. Al primo avvio crea `README.txt` e `slots.txt` con i 13 slot di default (`01.ogg`..`13.ogg`, mappati nell'ordine `13, cat, blocks, chirp, far, mall, mellohi, stal, strad, ward, 11, pigstep, otherside`). Supporta anche `<nome_disco>.ogg` per tutti i 23 dischi di MC 26.4.x, con priorita' sullo slot numerato. Premendo **F9** in gioco i file vengono riscansionati e i suoni ricaricati senza riavviare. I dischi senza `.ogg` restano originali; nessun file audio e' incluso nel client.
- **Nessun taglio grafico**: shader e qualita' invariati fuori da Potato PC Turbo; i fix di stutter della v5.0.16 restano inclusi.

# Obsidian Client v5.0.16

Fix mirati allo stutter misurati con JFR in gioco, senza tagliare shader ne modificare la grafica fuori da Potato PC Turbo.

## Novita principali
- **Auto-skin restorer senza serializzazione dell'albero comandi**: `tickAutoSkinsRestorer()` non chiama piu `SuggestionBox.dumpReport()` a 20 Hz (che serializzava l'intero albero comandi del server con centinaia di oggetti JSON sul render thread). Ora verifica la presenza di `/skin` o `/skins` con un lookup O(1) sulla radice del dispatcher e memorizza il risultato per istanza dell'albero comandi, con fallback alla vecchia via solo in caso di riflessione non disponibile. Nel JFR multiplayer di baseline questa voce occupava 180 campioni principali di `CommandDispatcher.addPaths` e 87 di `ArrayList.grow` su 1443 campioni del render thread; dopo il fix la nuova build non genera piu campioni di `addPaths`.
- **Minimap pixel-identica con meno chiamate GUI**: le run orizzontali di colore sono state sostituite da rettangoli 2D uniti anche verticalmente (stessi pixel, meno `fill()` e meno lavoro per il quadtree di ImmediatelyFast). In un benchmark controllato single-player di 30 s a regime (MC 26.4.1, distanza rendering 2, ~315 FPS), i campioni del render thread in `ObsidianMinimapRenderer.render` sono scesi da 79/1041 a 65/1026, `ScreenRectangleQuadTree$Node.intersects` da 50 a 42, FPS mediani da 306 a 317, deviazione standard da 30,0 a 9,2.
- **Verifica sull'ipotesi ViaFabricPlus**: A/B con e senza `ViaFabricPlus 5.2.2` su protocollo nativo 26.4.1, stessa scena e impostazioni, 30 s a regime: con VFP 313 FPS mediani (308,2 medi, dev. 15,9) contro 317 (315,4 medi, dev. 9,2) senza; gli stack VFP representano ~2,2% dei campioni del render thread (principalmente `Entity.revertCalculation` -> `ProtocolVersion.compareTo`). ViaFabricPlus introduce quindi un costo misurabile ma ridotto, non la causa dominante dello stutter; il peso maggiore resta nel rendering HUD/gui per-frame.
- **Nessun GC nello stutter**: in tutte le registrazioni ZGC ha pause massime inferiori a 0,05 ms.

# Obsidian Client v5.0.15

Aggiornamento di ottimizzazione generale: piu fluidita e meno stutter in gioco, con launcher piu leggero mentre Minecraft gira. Nessun taglio grafico, nessuno shader rimosso e nessuna modifica visiva fuori dalla modalita esplicita Potato PC Turbo.

## Novita principali
- **JVM piu stabile con Generational ZGC automatico**: con profilo Ultra-Smooth (o GC ZGC selezionato) su Java 21+ con hardware adeguato viene usato Generational ZGC al posto di G1GC, con heap iniziale `-Xms` piu alto (fino a 2048 MB con ZGC, fino a 1024 MB con G1 non-Potato) per ridurre pause GC e ridimensionamenti durante il gioco. Restano G1GC su Potato PC / Low-End Max / Competitive PvP e fallback sicuro su macchine con poca RAM. `-XX:+ZGenerational` viene aggiunto solo su Java 21-23 e omesso su Java 24+.
- **Launcher minimizzato all'avvio del gioco**: la finestra del launcher viene ridotta automaticamente quando Minecraft entra in esecuzione (e ripristinata su crash/uscita), liberando CPU e GPU per il gioco. Telemetria in pausa quando la finestra e nascosta e aggiornata ogni 15s mentre il gioco e attivo; animazioni di sfondo del launcher congelate durante la partita.
- **Tick di gioco spostati dal render per-frame al client tick 20 Hz**: nuova `MinecraftTickMixin` esegue Dynamic Island polling, voce/party, emote, world FX, schematici, auto-skin restorer, host world saver e hot-reload a 20 Hz invece che a ogni frame. `HudMixin` ora contiene solo rendering.
- **HUD piu leggero**: cache di metriche testo/colori/stato armatura e pozioni, percorsi senza allocazioni, iterazione widget senza lista temporanea; minimap con run di colore precalcolati, scansione diluita e radar in cache a 10 Hz; schematici con scansione a 10 tick e zero allocazioni per blocco; Dynamic Island con polling a 20 Hz, controllo LAN ridotto a 500 ms, deduplica dei payload e cache/ricerca binaria per i testi troncati.
- **Correzioni di affidabilita**: deduplica Dynamic Island sicura anche quando i dati vengono richiesti forzatamente o durante i controlli media, senza perdere annunci di Room Code o aggiornamenti dello stato Spotify/SMTC.
