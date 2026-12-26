package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.textures.FilterMode;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.renderer.texture.TextureResources;
import net.minecraft.network.chat.Component;

import java.util.List;

/**
 * Interactive fullscreen world map for Obsidian Client's native minimap (Key M).
 * - Renders all explored chunks onto a single GPU texture (re-uploaded only when panned/zoomed/updated)
 * - Drag to pan, scroll wheel to zoom (0.5x..6.0x)
 * - Right-click anywhere to create a Waypoint at that exact coordinate
 * - Live toolbar toggles: Shape (Circular/Square), Cave Mode, Radar, Lock North, Waypoints [K], Center Player
 */
public class ObsidianFullscreenMapScreen extends Screen {
    private static final int MAP_RES = 240;

    private final Screen parent;
    private double viewCenterX = 0.0;
    private double viewCenterZ = 0.0;
    private double zoom = 2.0; // pixels per block
    private boolean dragging = false;

    private NativeImage mapImg = null;
    private TextureResources mapTex = null;
    private boolean dirty = true;
    private long lastRevision = -1L;
    private double lastCenterX = Double.NaN;
    private double lastCenterZ = Double.NaN;
    private double lastZoom = Double.NaN;

    public ObsidianFullscreenMapScreen(Screen parent) {
        super(Component.literal("Mappa del Mondo"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        super.init();
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.player != null && Double.isNaN(lastCenterX)) {
            viewCenterX = mc.player.getX();
            viewCenterZ = mc.player.getZ();
        }
        rebuildButtons();
    }

    private void rebuildButtons() {
        this.clearWidgets();
        ObsidianHudConfig.WidgetConfig cfg = ObsidianHudConfig.get("minimap-xaero");
        boolean isCircle = cfg != null && "circle".equalsIgnoreCase(cfg.minimapShape);
        boolean cave = cfg != null && cfg.minimapCaveMode;
        boolean radar = cfg != null && cfg.minimapRadar;
        boolean north = cfg != null && cfg.minimapLockNorth;

        int y = 8;
        int x = 10;

        this.addRenderableWidget(
                Button.builder(Component.literal(isCircle ? "Forma: Cerchio" : "Forma: Quadrata").withColor(0xD8B4FE), btn -> {
                    String next = isCircle ? "square" : "circle";
                    if (cfg != null) cfg.minimapShape = next;
                    ObsidianHudConfig.setModStringValue("minimap-xaero", "shape", next);
                    rebuildButtons();
                }).bounds(x, y, 98, 18).build()
        );
        x += 102;

        this.addRenderableWidget(
                Button.builder(Component.literal("Grotta: " + (cave ? "ON" : "OFF")), btn -> {
                    if (cfg != null) {
                        cfg.minimapCaveMode = !cfg.minimapCaveMode;
                        ObsidianHudConfig.setModValue("minimap-xaero", "caveMode", cfg.minimapCaveMode);
                    }
                    rebuildButtons();
                }).bounds(x, y, 74, 18).build()
        );
        x += 78;

        this.addRenderableWidget(
                Button.builder(Component.literal("Radar: " + (radar ? "ON" : "OFF")), btn -> {
                    if (cfg != null) {
                        cfg.minimapRadar = !cfg.minimapRadar;
                        ObsidianHudConfig.setModValue("minimap-xaero", "entityRadar", cfg.minimapRadar);
                    }
                    rebuildButtons();
                }).bounds(x, y, 72, 18).build()
        );
        x += 76;

        this.addRenderableWidget(
                Button.builder(Component.literal("Nord: " + (north ? "Fisso" : "Ruota")), btn -> {
                    if (cfg != null) {
                        cfg.minimapLockNorth = !cfg.minimapLockNorth;
                        ObsidianHudConfig.setModValue("minimap-xaero", "lockNorth", cfg.minimapLockNorth);
                    }
                    rebuildButtons();
                }).bounds(x, y, 78, 18).build()
        );
        x += 82;

        this.addRenderableWidget(
                Button.builder(Component.literal("Waypoints [K]").withColor(0x6EE7B7), btn -> {
                    if (this.minecraft != null) {
                        this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this));
                    }
                }).bounds(x, y, 86, 18).build()
        );

        this.addRenderableWidget(
                Button.builder(Component.literal("Centra"), btn -> {
                    if (this.minecraft != null && this.minecraft.player != null) {
                        viewCenterX = this.minecraft.player.getX();
                        viewCenterZ = this.minecraft.player.getZ();
                        dirty = true;
                    }
                }).bounds(this.width - 118, y, 52, 18).build()
        );

        this.addRenderableWidget(
                Button.builder(Component.literal("Chiudi"), btn -> this.onClose())
                        .bounds(this.width - 62, y, 52, 18)
                        .build()
        );
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderMap(graphics);
        super.extractRenderState(graphics);
    }

    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderMap(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianFullscreenMapScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {}
    }

    private void renderMap(GuiGraphicsExtractor g) {
        g.fill(0, 0, this.width, this.height, 0xFF0A0C12);
        int topBar = 32;
        int botBar = 24;
        int viewW = this.width;
        int viewH = Math.max(40, this.height - topBar - botBar);

        long rev = ObsidianMinimapRenderer.getExploredRevision();
        if (dirty || rev != lastRevision || viewCenterX != lastCenterX || viewCenterZ != lastCenterZ || zoom != lastZoom) {
            rebuildMapTexture(viewW, viewH);
            lastRevision = rev;
            lastCenterX = viewCenterX;
            lastCenterZ = viewCenterZ;
            lastZoom = zoom;
            dirty = false;
        }

        if (mapTex != null) {
            g.blit(mapTex.textureView(), mapTex.sampler(), 0, topBar, viewW, topBar + viewH, 0f, 1f, 0f, 1f);
        }

        // Render Waypoints onto fullscreen map
        Minecraft mc = Minecraft.getInstance();
        double blocksPerScreenPx = 1.0 / zoom;
        if (mc != null) {
            List<ObsidianWaypointManager.Waypoint> wps = ObsidianWaypointManager.getWaypointsForCurrentContext(mc);
            for (ObsidianWaypointManager.Waypoint w : wps) {
                int sx = (int) Math.round(viewW * 0.5 + (w.x + 0.5 - viewCenterX) * zoom);
                int sy = topBar + (int) Math.round(viewH * 0.5 + (w.z + 0.5 - viewCenterZ) * zoom);
                if (sx < -20 || sx > viewW + 20 || sy < topBar - 10 || sy > topBar + viewH + 10) continue;
                g.fill(sx - 4, sy - 4, sx + 4, sy + 4, 0xFF090A0F);
                g.fill(sx - 3, sy - 3, sx + 3, sy + 3, 0xFF000000 | w.colorRgb);
                int tw = this.font.width(w.name);
                g.fill(sx - tw / 2 - 3, sy + 5, sx + tw / 2 + 3, sy + 16, 0xC8090B12);
                g.centeredText(this.font, w.name, sx, sy + 7, 0xFFF8FAFC);
            }

            // Player marker
            if (mc.player != null) {
                int px = (int) Math.round(viewW * 0.5 + (mc.player.getX() - viewCenterX) * zoom);
                int py = topBar + (int) Math.round(viewH * 0.5 + (mc.player.getZ() - viewCenterZ) * zoom);
                g.fill(px - 3, py - 3, px + 3, py + 3, 0xFF090A0F);
                g.fill(px - 2, py - 2, px + 2, py + 2, 0xFF22D3EE);
            }
        }

        // Top & bottom Obsidian bars
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, 0, 0, this.width, topBar, 0xE60B0D16);
        g.fill(0, this.height - botBar, this.width, this.height, 0xE60B0D16);
        g.fill(0, this.height - botBar, this.width, this.height - botBar + 1, 0x44A855F7);

        // Hover coordinate readout
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : viewW / 2;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : topBar + viewH / 2;
        int hoverWX = (int) Math.floor(viewCenterX + (mouseX - viewW * 0.5) * blocksPerScreenPx);
        int hoverWZ = (int) Math.floor(viewCenterZ + (mouseY - (topBar + viewH * 0.5)) * blocksPerScreenPx);
        int defY = mc != null && mc.player != null ? (int) Math.floor(mc.player.getY()) : 64;
        int hoverWY = ObsidianMinimapRenderer.sampleExploredHeight(hoverWX, hoverWZ, defY);

        String leftInfo = "Cursore: " + hoverWX + ", " + hoverWY + ", " + hoverWZ
                + "  |  Zoom: " + String.format("%.1fx", zoom)
                + "  |  Chunk esplorati: " + ObsidianMinimapRenderer.getExploredChunkCount();
        g.text(this.font, leftInfo, 10, this.height - 16, 0xFFCBD5E1, false);
        String hint = "Trascina = Sposta  •  Rotellina = Zoom  •  Click Destro = Nuovo Waypoint";
        g.text(this.font, hint, this.width - 10 - this.font.width(hint), this.height - 16, 0xFF94A3B8, false);
    }

    private void rebuildMapTexture(int viewW, int viewH) {
        try {
            if (mapImg == null || mapImg.isClosed()) {
                mapImg = new NativeImage(NativeImage.Format.RGBA, MAP_RES, MAP_RES, false);
            }
            double halfSpanX = (viewW * 0.5) / zoom;
            double halfSpanZ = (viewH * 0.5) / zoom;

            for (int py = 0; py < MAP_RES; py++) {
                double wzD = viewCenterZ + ((py + 0.5) / MAP_RES * 2.0 - 1.0) * halfSpanZ;
                int wz = (int) Math.floor(wzD);
                int cz = wz >> 4;
                int lz = wz & 15;
                for (int px = 0; px < MAP_RES; px++) {
                    double wxD = viewCenterX + ((px + 0.5) / MAP_RES * 2.0 - 1.0) * halfSpanX;
                    int wx = (int) Math.floor(wxD);
                    ObsidianMinimapRenderer.ChunkTile tile = ObsidianMinimapRenderer.getExploredChunk(wx >> 4, cz);
                    int col = 0;
                    if (tile != null) {
                        col = tile.argb[(lz << 4) | (wx & 15)];
                    }
                    if (col == 0) {
                        boolean grid = ((Math.floorDiv(wx, 16) + Math.floorDiv(wz, 16)) & 1) == 0;
                        col = grid ? 0xFF0E121B : 0xFF121622;
                    }
                    mapImg.setPixel(px, py, col);
                }
            }
            if (mapTex == null) {
                mapTex = TextureResources.from2dImage(
                        () -> "obsidian_world_map_240",
                        mapImg,
                        RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST)
                );
            } else {
                mapImg.writeToGpuTexture(RenderSystem.getDevice().createCommandEncoder(), mapTex.texture());
            }
        } catch (Throwable ignored) {}
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (super.mouseClicked(event, doubleClick)) return true;
        int topBar = 32;
        int botBar = 24;
        if (event.y() < topBar || event.y() > this.height - botBar) return false;

        if (event.isRightMouse() && this.minecraft != null) {
            int viewW = this.width;
            int viewH = Math.max(40, this.height - topBar - botBar);
            int wx = (int) Math.floor(viewCenterX + (event.x() - viewW * 0.5) / zoom);
            int wz = (int) Math.floor(viewCenterZ + (event.y() - (topBar + viewH * 0.5)) / zoom);
            int defY = this.minecraft.player != null ? (int) Math.floor(this.minecraft.player.getY()) : 64;
            int wy = ObsidianMinimapRenderer.sampleExploredHeight(wx, wz, defY);
            this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this, wx, wy, wz));
            return true;
        }
        if (event.isLeftMouse()) {
            dragging = true;
            return true;
        }
        return false;
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dx, double dy) {
        if (dragging) {
            viewCenterX -= dx / zoom;
            viewCenterZ -= dy / zoom;
            dirty = true;
            return true;
        }
        return super.mouseDragged(event, dx, dy);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        dragging = false;
        return super.mouseReleased(event);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        double factor = scrollY > 0 ? 1.2 : 0.84;
        zoom = Math.max(0.5, Math.min(6.0, zoom * factor));
        dirty = true;
        return true;
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == InputConstants.KEY_M) {
            this.onClose();
            return true;
        }
        if (event.key() == InputConstants.KEY_K && this.minecraft != null) {
            this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this));
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void onClose() {
        if (this.parent != null && this.minecraft != null) {
            this.minecraft.gui.setScreen(this.parent);
            return;
        }
        super.onClose();
    }
}
