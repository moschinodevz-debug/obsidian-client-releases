# Obsidian Client v4.2.3

Desktop Minecraft Launcher & Performance Client built with Electron, React, TypeScript, and Fabric.

## Download (Windows x64)
Download the latest installer from **[GitHub Releases](https://github.com/moschinodevz-debug/obsidian-client-releases/releases/latest)** (`ObsidianClient-Setup-4.2.3.exe`).
Automatic background updates are enabled inside the desktop application.

## Key Features (v4.2.3)
- **Discord Rich Presence fixed**: Discord now shows **"Playing Obsidian Client"** to everyone. Live details include Minecraft version/loader, in-game / server / main menu state and elapsed time.
- **Real-time presence**: automatic reconnect if Discord starts/stops, toggle in Settings → *Discord Rich Presence* actually works, safe fallback if Rich Presence art assets aren't uploaded.
- **In-game Obsidian Options**: title screen + ESC pause menu settings hub; toggles apply live, persist across restarts and sync with the launcher Mods page.
- **Dynamic Island Tab List + Music**: expandable iPhone-style Dynamic Island (media, DMs, invites, player list, badges).
- **Sculpted / Model Foundry 3D Armor**: layered 3D armor sets with glowing trims, plus crisp 2D fallback when disabled.
- **Compact Minimal Chat + Liquid Glass UI**: slim glass chat rail, redesigned menus, HUD editor, tooltips and auras.
- **Turbo FPS Engine**: automatic Modrinth optimization stack, tuned `options.txt` & mod configs, low-core JVM GC tuning, BadOptimizations v6 schema and shader-preserving presets.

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
