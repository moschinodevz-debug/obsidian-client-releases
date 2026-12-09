# Obsidian Client v2.7.3

Desktop Minecraft Launcher & Performance Client built with Electron, React, TypeScript, and Fabric.

## Download (Windows x64)
Download the latest installer from **[GitHub Releases](https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest)** (`ObsidianClient-Setup-2.7.3.exe`).
Automatic background updates are enabled inside the desktop application.

## Key Features (v2.7.3)
- **Custom In-Game UI Overhaul**: Animated dark aurora Main Menu, dark neon loading bar, glassmorphic buttons & backdrops across all screens, custom window title, and quick HUD button in the Pause Menu.
- **Potato PC Turbo FPS Engine**: Automatic Modrinth optimization stack (`Sodium`, `Lithium`, `BadOptimizations`, `Sodium Extra`, `Reese's Sodium Options`, `EntityCulling`, `ImmediatelyFast`, `MoreCulling`, `Dynamic FPS`, `FerriteCore`, `Krypton`), automated `options.txt` & mod config tuning, low-core JVM GC tuning, and launcher background throttling while playing.
- **Customizable HUD & Xaero Minimap**: Drag-and-drop HUD editor in both launcher and in-game (`Right Shift`), plus run-length optimized minimap rendering.
- **Profile & Runtime Management**: Automatic Eclipse Temurin Java 8 / 17 / 21 / 25 setup, isolated per-version profiles, skin & cosmetic previewer, and built-in server pinger.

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
