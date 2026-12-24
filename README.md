# Obsidian Client v5.0.16

Desktop Minecraft Launcher & Performance Client built with Electron, React, TypeScript, and Fabric.

## Download (Windows x64)
Download the latest installer from **[GitHub Releases](https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest)** (`ObsidianClient-Setup-5.0.16.exe`).
Automatic background updates are enabled inside the desktop application.

## Key Features (v5.0.16)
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
