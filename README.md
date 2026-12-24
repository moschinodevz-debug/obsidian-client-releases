# Obsidian Client v5.0.15

Desktop Minecraft Launcher & Performance Client built with Electron, React, TypeScript, and Fabric.

## Download (Windows x64)
Download the latest installer from **[GitHub Releases](https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest)** (`ObsidianClient-Setup-5.0.15.exe`).
Automatic background updates are enabled inside the desktop application.

## Key Features (v5.0.15)
- **Smoother FPS & less stutter**: Generational ZGC on capable Java 21+ systems, larger initial JVM heap, and game logic moved from per-frame HUD rendering to the native 20 Hz client tick.
- **Lighter launcher during gameplay**: automatic launcher minimize when Minecraft starts, paused telemetry when hidden, throttled updates while playing, and frozen background animations.
- **Optimized HUD**: cached HUD measurements/colors, precomputed minimap color runs with 10 Hz radar cache, throttled allocation-free schematic scanning, and 20 Hz Dynamic Island polling with payload deduplication.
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
