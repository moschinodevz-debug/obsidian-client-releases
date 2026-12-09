# Obsidian Client v2.7.2

**Next-Gen Minecraft Client & Launcher** con parità Lunar Client, supporto **Cracked + Microsoft Premium**, **Minecraft 26.4 / 26.3 / 1.8.9–1.21.4**, motore **Potato PC Turbo (+300% FPS)**, **HUD & Minimappa stile Xaero** personalizzabili e **Auto-Aggiornamento `.exe`** da GitHub Releases.

## Download Rapido (Windows x64)
Scarica l'ultima versione dall'area **[GitHub Releases](https://github.com/Cioccolatin0/obsidian-client-releases/releases/latest)** (`ObsidianClient-Setup-2.7.2.exe`).
Una volta installato, il launcher scarica automaticamente i nuovi aggiornamenti in background senza dover riscaricare pacchetti `.zip`.

## Caratteristiche Principali (v2.7.2)
- **Potato PC Turbo Engine**: stack automatico Modrinth (`Sodium`, `Lithium`, `BadOptimizations`, `Sodium Extra`, `Reese's Sodium Options`, `EntityCulling`, `ImmediatelyFast`, `MoreCulling`, `Dynamic FPS`, `FerriteCore`, `Krypton`), tuning automatico di `options.txt` (zero VSync, Fast graphics, ombre entità disattivate su GPU deboli), configurazioni ottimizzate per tutte le mod FPS, throttling JVM a basso consumo di core e pausa automatica degli effetti UI del launcher mentre giochi.
- **HUD Personalizzabile + Minimappa Xaero HD**: trascina e ridimensiona tutti i widget nel launcher o direttamente in gioco premendo `Right Shift`.
- **Network Social Obsidian & Skin Sui Server**: badge `◆ OBSIDIAN` sopra la testa degli utenti Obsidian e skin/mantelli visibili anche in modalità Cracked su server tramite server locale integrato + `CustomSkinLoader` + mod Java 25 `obsidian-social-26x.jar`.
- **Dual-Auth & Java Auto-Runtime**: switch istantaneo tra account Microsoft e profili Cracked multipli; download automatico di Java 8 / 17 / 21 / 25 Eclipse Temurin senza configurazione manuale e zero conflitti con Lunar Client.

## Sviluppo Locale
```bash
npm install
npm run dev
```

Compilazione mod Java 25 integrata (`obsidian-social-26x.jar`) e build Windows:
```bash
npm run build:social-mod
npm run dist:win
```
