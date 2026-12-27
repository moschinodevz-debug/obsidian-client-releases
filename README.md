# Obsidian Client v6.6.1

Desktop Minecraft Launcher & Performance Client built with Electron, React, TypeScript, and Fabric.

## Download (Windows x64)
Download the latest installer from **[GitHub Releases](https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest)** (`ObsidianClient-Setup-6.6.1.exe`).
Automatic background updates are enabled inside the desktop application.

## Key Features (v6.6.1)
- **Locker 3D in-game (`[L]`) & sync live con il Launcher**: anteprima 3D ruotabile, 9 categorie, texture cosmetiche HD 128x128 per Suits/Companions, Menu Opzioni scorrevole e aggiornamento istantaneo di cosmetici/HUD tra Minecraft e Launcher.
- **Dischi «Le Basi» con MP3 automatico**: inserisci `.ogg` o `.mp3` in `config/obsidian/le-basi-discs/` (`01.mp3`…`13.mp3` o `<nome_disco>.mp3`); il Launcher converte gli MP3 in OGG Vorbis una sola volta con ffmpeg portatile e **F9** ricarica in gioco. Nessun audio e' distribuito.
- **Black, Violet & Optical Liquid Glass UI**: redesigned desktop launcher with crisp glass depth and zero legacy cyan/slate styling.
- **Proxy Compatibility Fix (CoralMC & Large Networks)**: read-only bound-only registry tag merging + pre-freeze unbound holder sweep; **ViaFabricPlus** removed and stale JARs auto-cleaned.
- **HyperFPS 6.0 Engine (Zero Visual Loss)**: adds ModernFix, Enhanced Block Entities, Exordium, ScalableLux, ThreadTweak, FastQuit, RRLS, conditional Nvidium, tuned Java 25 ZGC, Sodium 0.9.4, ImmediatelyFast HUD/screen batching, and C2ME tuning.
- **12 Verified Default Schematics**: mechanically accurate farms & detailed Survival builds with Italian step-by-step build guides.
- **Smart Crash Doctor**: deep scan of crash reports, `hs_err_pid`, `debug/disconnect-*.txt`, and `latest.log` with 1-click Auto-Fix & Relaunch.
- **Modular Profiles & Modrinth Marketplace**: multi-profile isolation with templates & JSON import/export; `.mrpack` modpacks, categories, sorting, details modal, auto-dependencies, and SHA-1 update checker.
- **Cloud Sync 6.0 & F2 Media Gallery**: debounced auto-sync for HUD/mods/keybinds/Locker/profiles/video settings (local vault, Obsidian Cloud API, encrypted WSS, `OBS6-` sync codes) + built-in screenshot/clip gallery with 1-click clipboard copy & Friends DM sharing.
- **Custom jukebox discs ("Le Basi")**: a bundled Fabric mod redirects vanilla music disc sound events to `.ogg` files you place in `config/obsidian/le-basi-discs/` (`01.ogg`..`13.ogg` or `<disc>.ogg`). No copyrighted audio is included; press F9 in game to reload tracks without restarting.

- **Measured stutter fixes**: auto-skin restorer no longer serializes the entire server command tree at 20 Hz (O(1) root command lookup instead), and the minimap merges same-color cells into 2D rectangles so the GUI quadtree processes fewer draw calls. On a controlled 30 s single-player benchmark (i5-12500H, MC 26.4.1, render distance 2, ~315 FPS), median FPS went from 306 to 317 and FPS standard deviation from 30.0 to 9.2; minimap render-thread samples went from 79/1041 to 65/1026. On the earlier multiplayer JFR the command-tree serialization accounted for 180 `CommandDispatcher.addPaths` top samples plus 87 `ArrayList.grow`, now 0.
- **Lighter launcher during gameplay**: automatic launcher minimize when Minecraft starts, paused telemetry when hidden, throttled updates while playing, and frozen background animations.
- **Optimized HUD**: cached HUD measurements/colors, precomputed pixel-identical 2D minimap rectangles with 10 Hz radar cache, throttled allocation-free schematic scanning, and 20 Hz Dynamic Island polling with payload deduplication.
- **No visual cuts**: shaders and graphics stay intact outside the explicit Potato PC Turbo preset.
- **Discord Rich Presence, In-game Obsidian Options, Dynamic Island, 3D Armor, Compact Chat, Turbo FPS Engine** remain available from previous releases.

## Local Development
```bash
npm install
npm run dev
```

Build Fabric companion mod and Windows installer:
```bash
npm run build:social-mod
npm run dist:win
```
