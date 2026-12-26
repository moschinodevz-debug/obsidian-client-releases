package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.network.chat.Component;

import java.util.List;

/**
 * Clean Obsidian Glass Waypoint Manager Screen (Key K when native minimap is active).
 * Supports create/toggle/delete/TP and pre-filled coordinates from right-clicking the Fullscreen Map.
 */
public class ObsidianWaypointScreen extends Screen {
    private final Screen parent;
    private final Integer initX;
    private final Integer initY;
    private final Integer initZ;

    private EditBox nameBox;
    private EditBox xBox;
    private EditBox yBox;
    private EditBox zBox;
    private int selectedColorIdx = 0;
    private int scrollOffset = 0;

    public ObsidianWaypointScreen(Screen parent) {
        this(parent, null, null, null);
    }

    public ObsidianWaypointScreen(Screen parent, Integer x, Integer y, Integer z) {
        super(Component.literal("Waypoints"));
        this.parent = parent;
        this.initX = x;
        this.initY = y;
        this.initZ = z;
    }

    @Override
    protected void init() {
        super.init();
        Minecraft mc = Minecraft.getInstance();
        int px = Math.max(16, (this.width - 420) / 2);
        int pw = Math.min(420, this.width - 32);
        int py = 18;

        int defX = initX != null ? initX : (mc != null && mc.player != null ? (int) Math.floor(mc.player.getX()) : 0);
        int defY = initY != null ? initY : (mc != null && mc.player != null ? (int) Math.floor(mc.player.getY()) : 64);
        int defZ = initZ != null ? initZ : (mc != null && mc.player != null ? (int) Math.floor(mc.player.getZ()) : 0);
        int nextIdx = ObsidianWaypointManager.getWaypointsForCurrentContext(mc).size() + 1;

        this.nameBox = new EditBox(this.font, px + 14, py + 42, pw - 208, 18, Component.literal("Nome"));
        this.nameBox.setMaxLength(32);
        this.nameBox.setValue("Waypoint " + nextIdx);
        this.nameBox.setHint(Component.literal("Nome waypoint..."));
        this.addRenderableWidget(this.nameBox);

        int coordX = px + pw - 188;
        this.xBox = new EditBox(this.font, coordX, py + 42, 54, 18, Component.literal("X"));
        this.xBox.setValue(String.valueOf(defX));
        this.addRenderableWidget(this.xBox);

        this.yBox = new EditBox(this.font, coordX + 58, py + 42, 46, 18, Component.literal("Y"));
        this.yBox.setValue(String.valueOf(defY));
        this.addRenderableWidget(this.yBox);

        this.zBox = new EditBox(this.font, coordX + 108, py + 42, 54, 18, Component.literal("Z"));
        this.zBox.setValue(String.valueOf(defZ));
        this.addRenderableWidget(this.zBox);

        this.addRenderableWidget(
                Button.builder(Component.literal("AGGIUNGI").withColor(0x6EE7B7), btn -> {
                    int x = parseIntSafe(xBox.getValue(), defX);
                    int y = parseIntSafe(yBox.getValue(), defY);
                    int z = parseIntSafe(zBox.getValue(), defZ);
                    int color = ObsidianWaypointManager.PRESET_COLORS[selectedColorIdx % ObsidianWaypointManager.PRESET_COLORS.length];
                    ObsidianWaypointManager.addWaypoint(this.minecraft, nameBox.getValue(), x, y, z, color, false);
                    this.rebuildListWidgets();
                }).bounds(px + pw - 110, py + 66, 96, 18).build()
        );

        this.addRenderableWidget(
                Button.builder(Component.literal("CHIUDI"), btn -> this.onClose())
                        .bounds(px + pw - 82, this.height - 32, 68, 18)
                        .build()
        );

        rebuildListWidgets();
    }

    private void rebuildListWidgets() {
        if (this.minecraft == null) return;
        this.clearWidgets();

        int px = Math.max(16, (this.width - 420) / 2);
        int pw = Math.min(420, this.width - 32);
        int py = 18;

        this.addRenderableWidget(this.nameBox);
        this.addRenderableWidget(this.xBox);
        this.addRenderableWidget(this.yBox);
        this.addRenderableWidget(this.zBox);

        this.addRenderableWidget(
                Button.builder(Component.literal("AGGIUNGI").withColor(0x6EE7B7), btn -> {
                    int x = parseIntSafe(xBox.getValue(), 0);
                    int y = parseIntSafe(yBox.getValue(), 64);
                    int z = parseIntSafe(zBox.getValue(), 0);
                    int color = ObsidianWaypointManager.PRESET_COLORS[selectedColorIdx % ObsidianWaypointManager.PRESET_COLORS.length];
                    ObsidianWaypointManager.addWaypoint(this.minecraft, nameBox.getValue(), x, y, z, color, false);
                    int n = ObsidianWaypointManager.getWaypointsForCurrentContext(this.minecraft).size() + 1;
                    nameBox.setValue("Waypoint " + n);
                    this.rebuildListWidgets();
                }).bounds(px + pw - 110, py + 66, 96, 18).build()
        );

        List<ObsidianWaypointManager.Waypoint> list = ObsidianWaypointManager.getWaypointsForCurrentContext(this.minecraft);
        int rowTop = py + 102;
        int rowH = 24;
        int maxRows = Math.max(1, (this.height - 46 - rowTop) / rowH);
        scrollOffset = Math.max(0, Math.min(scrollOffset, Math.max(0, list.size() - maxRows)));

        for (int i = 0; i < maxRows && (i + scrollOffset) < list.size(); i++) {
            ObsidianWaypointManager.Waypoint w = list.get(i + scrollOffset);
            int ry = rowTop + i * rowH;

            this.addRenderableWidget(
                    Button.builder(Component.literal(w.enabled ? "ON" : "OFF").withColor(w.enabled ? 0x6EE7B7 : 0x94A3B8), btn -> {
                        ObsidianWaypointManager.toggleWaypoint(w.id);
                        this.rebuildListWidgets();
                    }).bounds(px + pw - 122, ry + 2, 34, 18).build()
            );

            this.addRenderableWidget(
                    Button.builder(Component.literal("TP"), btn -> {
                        if (this.minecraft != null) {
                            ClientPacketListener conn = this.minecraft.getConnection();
                            if (conn != null) {
                                conn.sendCommand("tp " + w.x + " " + w.y + " " + w.z);
                            }
                            this.onClose();
                        }
                    }).bounds(px + pw - 84, ry + 2, 30, 18).build()
            );

            this.addRenderableWidget(
                    Button.builder(Component.literal("X").withColor(0xFDA4AF), btn -> {
                        ObsidianWaypointManager.deleteWaypoint(w.id);
                        this.rebuildListWidgets();
                    }).bounds(px + pw - 50, ry + 2, 24, 18).build()
            );
        }

        this.addRenderableWidget(
                Button.builder(Component.literal("MAPPA [M]"), btn -> {
                    if (this.minecraft != null) {
                        this.minecraft.gui.setScreen(new ObsidianFullscreenMapScreen(this.parent));
                    }
                }).bounds(px + 14, this.height - 32, 86, 18).build()
        );
        this.addRenderableWidget(
                Button.builder(Component.literal("CHIUDI"), btn -> this.onClose())
                        .bounds(px + pw - 82, this.height - 32, 68, 18)
                        .build()
        );
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderBody(graphics);
        super.extractRenderState(graphics);
    }

    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderBody(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianWaypointScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {}
    }

    private void renderBody(GuiGraphicsExtractor g) {
        g.fill(0, 0, this.width, this.height, 0xCC07090F);
        int px = Math.max(16, (this.width - 420) / 2);
        int pw = Math.min(420, this.width - 32);
        int py = 18;
        int ph = this.height - 36;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, pw, ph, 0xEA0D101B);
        g.fill(px + 14, py + 32, px + pw - 14, py + 33, 0x44A855F7);

        g.text(this.font, "WAYPOINTS", px + 14, py + 12, 0xFFF8FAFC, true);
        String dim = ObsidianWaypointManager.getCurrentDimension(this.minecraft).replace("minecraft:", "");
        g.text(this.font, dim, px + pw - 14 - this.font.width(dim), py + 12, 0xFF94A3B8, false);

        // Color swatches row
        g.text(this.font, "Colore:", px + 14, py + 71, 0xFF94A3B8, false);
        for (int i = 0; i < ObsidianWaypointManager.PRESET_COLORS.length; i++) {
            int sx = px + 60 + i * 22;
            int sy = py + 67;
            int col = 0xFF000000 | ObsidianWaypointManager.PRESET_COLORS[i];
            g.fill(sx, sy, sx + 16, sy + 16, col);
            if (i == selectedColorIdx) {
                g.outline(sx - 1, sy - 1, 18, 18, 0xFFFFFFFF);
            }
        }

        // Waypoints list rows
        List<ObsidianWaypointManager.Waypoint> list = ObsidianWaypointManager.getWaypointsForCurrentContext(this.minecraft);
        int rowTop = py + 102;
        int rowH = 24;
        int maxRows = Math.max(1, (this.height - 46 - rowTop) / rowH);

        if (list.isEmpty()) {
            g.centeredText(this.font, "Nessun waypoint salvato in questa dimensione.", px + pw / 2, rowTop + 20, 0xFF64748B);
            return;
        }

        for (int i = 0; i < maxRows && (i + scrollOffset) < list.size(); i++) {
            ObsidianWaypointManager.Waypoint w = list.get(i + scrollOffset);
            int ry = rowTop + i * rowH;
            g.fill(px + 14, ry, px + pw - 14, ry + 21, 0x88151926);
            g.fill(px + 14, ry, px + 18, ry + 21, 0xFF000000 | w.colorRgb);
            String title = w.name;
            String coords = w.x + ", " + w.y + ", " + w.z;
            g.text(this.font, title, px + 24, ry + 3, w.enabled ? 0xFFF8FAFC : 0xFF64748B, true);
            g.text(this.font, coords, px + 24, ry + 12, 0xFF94A3B8, false);
        }
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (event.isLeftMouse()) {
            int px = Math.max(16, (this.width - 420) / 2);
            int py = 18;
            for (int i = 0; i < ObsidianWaypointManager.PRESET_COLORS.length; i++) {
                int sx = px + 60 + i * 22;
                int sy = py + 67;
                if (event.x() >= sx && event.x() <= sx + 16 && event.y() >= sy && event.y() <= sy + 16) {
                    selectedColorIdx = i;
                    return true;
                }
            }
        }
        return super.mouseClicked(event, doubleClick);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if (scrollY < 0) scrollOffset++;
        else if (scrollY > 0) scrollOffset = Math.max(0, scrollOffset - 1);
        rebuildListWidgets();
        return true;
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == InputConstants.KEY_K && !(this.getFocused() instanceof EditBox)) {
            this.onClose();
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

    private static int parseIntSafe(String raw, int fallback) {
        if (raw == null || raw.isBlank()) return fallback;
        try {
            return Integer.parseInt(raw.trim());
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }
}
