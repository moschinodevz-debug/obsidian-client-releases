package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.textures.FilterMode;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.renderer.texture.TextureResources;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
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
    private String selectedWaypointId = null;
    private int lastHoverWX = 0;
    private int lastHoverWY = 64;
    private int lastHoverWZ = 0;
    private record PopBtn(int x, int y, int w, int h, String label, int bgRgb, int fgRgb, Runnable action) {
        boolean hit(double mx, double my) { return mx >= x && mx <= x + w && my >= y && my <= y + h; }
    }
    private final List<PopBtn> popButtons = new ArrayList<>();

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
        x += 90;

        this.addRenderableWidget(
                Button.builder(Component.literal("Copia Coords").withColor(0x7DD3FC), btn -> {
                    if (this.minecraft != null && this.minecraft.player != null) {
                        ObsidianWaypointManager.copyCoordsToClipboard(
                                this.minecraft,
                                "Posizione",
                                (int) Math.floor(this.minecraft.player.getX()),
                                (int) Math.floor(this.minecraft.player.getY()),
                                (int) Math.floor(this.minecraft.player.getZ())
                        );
                    }
                }).bounds(x, y, 78, 18).build()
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

        // Render Waypoints onto fullscreen map + interactive popover
        this.popButtons.clear();
        Minecraft mc = Minecraft.getInstance();
        double blocksPerScreenPx = 1.0 / zoom;
        if (mc != null) {
            List<ObsidianWaypointManager.Waypoint> wps = ObsidianWaypointManager.getWaypointsForCurrentContext(mc);
            ObsidianWaypointManager.Waypoint selectedWp = null;
            int selSx = 0, selSy = 0;
            for (ObsidianWaypointManager.Waypoint w : wps) {
                int sx = (int) Math.round(viewW * 0.5 + (w.x + 0.5 - viewCenterX) * zoom);
                int sy = topBar + (int) Math.round(viewH * 0.5 + (w.z + 0.5 - viewCenterZ) * zoom);
                if (sx < -20 || sx > viewW + 20 || sy < topBar - 10 || sy > topBar + viewH + 10) continue;
                boolean isSel = w.id.equals(selectedWaypointId);
                ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, sx - 5.0f, sy - 5.0f, 10.0f, 0xFF090B12);
                ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, sx - 4.0f, sy - 4.0f, 8.0f, 0xFF000000 | w.colorRgb);
                if (isSel) {
                    ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, sx - 1.5f, sy - 1.5f, 3.0f, 0xFFFFFFFF);
                    selectedWp = w;
                    selSx = sx;
                    selSy = sy;
                }
                int tw = this.font.width(w.name);
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, sx - tw / 2 - 4, sy + 6, tw + 8, 12, 0xD80D1017);
                g.centeredText(this.font, w.name, sx, sy + 8, 0xFFF8FAFC);
            }

            if (selectedWp != null) {
                final ObsidianWaypointManager.Waypoint wp = selectedWp;
                int popW = 128;
                int popH = 86;
                int px = Math.min(viewW - popW - 6, Math.max(6, selSx + 10));
                int py = Math.min(topBar + viewH - popH - 6, Math.max(topBar + 6, selSy - popH / 2));
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, px, py, popW, popH, 0xF20D1017);
                g.outline(px, py, popW, popH, 0x88000000 | wp.colorRgb);
                g.text(this.font, ObsidianDynamicIsland.truncate(this.font, wp.name, popW - 14), px + 7, py + 6, 0xFFF8FAFC, true);
                g.text(this.font, wp.x + ", " + wp.y + ", " + wp.z, px + 7, py + 17, 0xFF94A3B8, false);
                popButtons.add(new PopBtn(px + 6, py + 29, popW - 12, 16, "Copia Coords", 0x0E2A3A, 0xFF7DD3FC,
                        () -> ObsidianWaypointManager.copyCoordsToClipboard(mc, wp.name, wp.x, wp.y, wp.z)));
                popButtons.add(new PopBtn(px + 6, py + 47, popW - 12, 16, "Invia in Chat", 0x261742, 0xFFD8B4FE,
                        () -> ObsidianWaypointManager.shareWaypointInChat(mc, wp.name, wp.x, wp.y, wp.z)));
                popButtons.add(new PopBtn(px + 6, py + 65, 36, 15, wp.enabled ? "ON" : "OFF",
                        wp.enabled ? 0x124729 : 0x1C202B, wp.enabled ? 0xFF6EE7B7 : 0xFF94A3B8,
                        () -> ObsidianWaypointManager.toggleWaypoint(wp.id)));
                popButtons.add(new PopBtn(px + 44, py + 65, 30, 15, "TP", 0x1C202B, 0xFFE2E8F0, () -> {
                    ClientPacketListener conn = mc.getConnection();
                    if (conn != null) conn.sendCommand("tp " + wp.x + " " + wp.y + " " + wp.z);
                    this.onClose();
                }));
                popButtons.add(new PopBtn(px + 76, py + 65, 46, 15, "Elimina", 0x2B151D, 0xFFFDA4AF, () -> {
                    ObsidianWaypointManager.deleteWaypoint(wp.id);
                    selectedWaypointId = null;
                }));
                for (PopBtn b : popButtons) {
                    ObsidianDynamicIsland.drawSmoothRoundedPill(g, b.x, b.y, b.w, b.h, 0xFF000000 | b.bgRgb);
                    g.centeredText(this.font, b.label, b.x + b.w / 2, b.y + (b.h - 8) / 2, b.fgRgb);
                }
            }

            // Player marker
            if (mc.player != null) {
                int px = (int) Math.round(viewW * 0.5 + (mc.player.getX() - viewCenterX) * zoom);
                int py = topBar + (int) Math.round(viewH * 0.5 + (mc.player.getZ() - viewCenterZ) * zoom);
                ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, px - 4.0f, py - 4.0f, 8.0f, 0xFF090B12);
                ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, px - 2.5f, py - 2.5f, 5.0f, 0xFF38BDF8);
            }
        }

        // Top & bottom matte Lunar bars
        g.fill(0, 0, this.width, topBar, 0xEE0D1017);
        g.fill(0, topBar - 1, this.width, topBar, 0x22FFFFFF);
        g.fill(0, this.height - botBar, this.width, this.height, 0xEE0D1017);
        g.fill(0, this.height - botBar, this.width, this.height - botBar + 1, 0x448B5CF6);

        // Hover coordinate readout
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : viewW / 2;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : topBar + viewH / 2;
        int hoverWX = (int) Math.floor(viewCenterX + (mouseX - viewW * 0.5) * blocksPerScreenPx);
        int hoverWZ = (int) Math.floor(viewCenterZ + (mouseY - (topBar + viewH * 0.5)) * blocksPerScreenPx);
        int defY = mc != null && mc.player != null ? (int) Math.floor(mc.player.getY()) : 64;
        int hoverWY = ObsidianMinimapRenderer.sampleExploredHeight(hoverWX, hoverWZ, defY);
        lastHoverWX = hoverWX;
        lastHoverWY = hoverWY;
        lastHoverWZ = hoverWZ;

        String leftInfo = "Cursore: " + hoverWX + ", " + hoverWY + ", " + hoverWZ
                + "  |  Zoom: " + String.format("%.1fx", zoom)
                + "  |  Chunk: " + ObsidianMinimapRenderer.getExploredChunkCount();
        g.text(this.font, leftInfo, 10, this.height - 16, 0xFFCBD5E1, false);
        String hint = "Trascina = Sposta  •  [C] Copia Coords  •  Click Destro = Nuovo Waypoint";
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
            for (int i = popButtons.size() - 1; i >= 0; i--) {
                PopBtn b = popButtons.get(i);
                if (b.hit(event.x(), event.y())) {
                    b.action.run();
                    return true;
                }
            }
            if (this.minecraft != null) {
                List<ObsidianWaypointManager.Waypoint> wps = ObsidianWaypointManager.getWaypointsForCurrentContext(this.minecraft);
                int viewW = this.width;
                int viewH = Math.max(40, this.height - topBar - botBar);
                for (ObsidianWaypointManager.Waypoint w : wps) {
                    int sx = (int) Math.round(viewW * 0.5 + (w.x + 0.5 - viewCenterX) * zoom);
                    int sy = topBar + (int) Math.round(viewH * 0.5 + (w.z + 0.5 - viewCenterZ) * zoom);
                    if (Math.hypot(event.x() - sx, event.y() - sy) <= 9.0) {
                        selectedWaypointId = w.id.equals(selectedWaypointId) ? null : w.id;
                        return true;
                    }
                }
            }
            selectedWaypointId = null;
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
        if (event.key() == InputConstants.KEY_C && this.minecraft != null) {
            ObsidianWaypointManager.copyCoordsToClipboard(this.minecraft, "Mappa", lastHoverWX, lastHoverWY, lastHoverWZ);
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
