# Obsidian Client v4.1.1

Desktop Minecraft Launcher & Performance Client built with Electron, React, TypeScript, and Fabric.

## Download (Windows x64)
Download the latest installer from **[GitHub Releases](https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest)** (`ObsidianClient-Setup-4.1.1.exe`).
Automatic background updates are enabled inside the desktop application.

## Key Features (v4.1.1)
- **Obsidian Options in-game**: new settings hub (title screen + ESC pause menu) to toggle every Obsidian mod live — Dynamic Island, compact chat, Tab List, 3D armor, glowing trims, blur, tooltips, sword slash, auras, freelook and smooth zoom.
- **Dynamic Island Tab List**: pressing `Tab` morphs the top-center Dynamic Island into the full player list — slim glass rows, colored ping, skin heads and Obsidian badges — then melts back into the notch on release.
- **Sculpted 3D Armor**: Model-Foundry-inspired layered plates for Netherite, Diamond, Gold, Iron, Copper, Chainmail, Leather and Turtle, with glowing trims, gem cores and an on/off toggle for the 3D geometry.
- **Compact Minimal Chat**: no more bulky blurred cards — a single slim glass rail appears only while typing, with discreet timestamps, thin mention accents and click-to-copy.
- **BadOptimizations fixed**: the launcher now writes the full `config_version 6` schema, so the "badoptimizations.txt has errors" chat warning no longer appears.
- **Shaders respected**: the launcher no longer force-disables Iris shaders on FPS presets; only the shadow distance is capped.
- **Custom In-Game UI Overhaul**: Animated dark aurora Main Menu, dark neon loading bar, glassmorphic buttons & backdrops across all screens, custom window title.
- **Potato PC Turbo FPS Engine**: Automatic Modrinth optimization stack, automated `options.txt` & mod config tuning, low-core JVM GC tuning, and launcher background throttling while playing.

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
