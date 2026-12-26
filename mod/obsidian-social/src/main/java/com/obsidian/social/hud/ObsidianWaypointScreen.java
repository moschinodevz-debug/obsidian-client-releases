package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvents;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Modern Lunar Client-style Waypoint Manager (hotkey K):
 * - Clean matte obsidian surface, rounded pill buttons, zero bulky vanilla grey widgets
 * - Live search filter, Create / Edit inline panel, circular color swatches
 * - 1-click Copy Coords, Share in Chat, Toggle ON/OFF, Edit, TP, and Delete
 */
public class ObsidianWaypointScreen extends Screen {
    private record PillBtn(int x, int y, int w, int h, String label, Identifier icon, int bgRgb, int fgRgb, Runnable action) {
        boolean hit(double mx, double my) {
            return mx >= x && mx <= x + w && my >= y && my <= y + h;
        }
    }

    private final Screen parent;
    private final Integer initX;
    private final Integer initY;
    private final Integer initZ;

    private EditBox searchBox;
    private EditBox nameBox;
    private EditBox xBox;
    private EditBox yBox;
    private EditBox zBox;

    private boolean formOpen = false;
    private boolean formAttached = false;
    private String editingId = null;
    private int selectedColorIdx = 0;
    private int scrollOffset = 0;
    private final List<PillBtn> buttons = new ArrayList<>();

    public ObsidianWaypointScreen(Screen parent) {
        this(parent, null, null, null);
    }

    public ObsidianWaypointScreen(Screen parent, Integer x, Integer y, Integer z) {
        super(Component.literal("Waypoints"));
        this.parent = parent;
        this.initX = x;
        this.initY = y;
        this.initZ = z;
        this.formOpen = (x != null || y != null || z != null);
    }

    @Override
    protected void init() {
        super.init();
        Minecraft mc = Minecraft.getInstance();
        int pw = Math.min(488, this.width - 28);
        int px = (this.width - pw) / 2;
        int py = 16;

        int defX = initX != null ? initX : (mc != null && mc.player != null ? (int) Math.floor(mc.player.getX()) : 0);
        int defY = initY != null ? initY : (mc != null && mc.player != null ? (int) Math.floor(mc.player.getY()) : 64);
        int defZ = initZ != null ? initZ : (mc != null && mc.player != null ? (int) Math.floor(mc.player.getZ()) : 0);
        int nextIdx = ObsidianWaypointManager.getWaypointsForCurrentContext(mc).size() + 1;

        this.searchBox = new EditBox(this.font, px + 14, py + 40, pw - 110, 18, Component.literal("Cerca"));
        this.searchBox.setMaxLength(32);
        this.searchBox.setHint(Component.literal("Cerca waypoint..."));
        this.addRenderableWidget(this.searchBox);

        this.nameBox = new EditBox(this.font, px + 20, py + 72, pw - 210, 18, Component.literal("Nome"));
        this.nameBox.setMaxLength(32);
        this.nameBox.setValue("Waypoint " + nextIdx);
        this.nameBox.setHint(Component.literal("Nome waypoint..."));

        int cx = px + pw - 184;
        this.xBox = new EditBox(this.font, cx, py + 72, 48, 18, Component.literal("X"));
        this.xBox.setValue(String.valueOf(defX));

        this.yBox = new EditBox(this.font, cx + 52, py + 72, 42, 18, Component.literal("Y"));
        this.yBox.setValue(String.valueOf(defY));

        this.zBox = new EditBox(this.font, cx + 98, py + 72, 48, 18, Component.literal("Z"));
        this.zBox.setValue(String.valueOf(defZ));

        this.formAttached = false;
        syncFormVisibility();
    }

    private void syncFormVisibility() {
        if (this.nameBox == null || this.xBox == null || this.yBox == null || this.zBox == null) return;
        if (this.formOpen && !this.formAttached) {
            this.addRenderableWidget(this.nameBox);
            this.addRenderableWidget(this.xBox);
            this.addRenderableWidget(this.yBox);
            this.addRenderableWidget(this.zBox);
            this.formAttached = true;
        } else if (!this.formOpen && this.formAttached) {
            this.removeWidget(this.nameBox);
            this.removeWidget(this.xBox);
            this.removeWidget(this.yBox);
            this.removeWidget(this.zBox);
            this.formAttached = false;
        }
    }

    private void openNewForm() {
        Minecraft mc = this.minecraft;
        this.editingId = null;
        this.formOpen = true;
        int nextIdx = ObsidianWaypointManager.getWaypointsForCurrentContext(mc).size() + 1;
        this.nameBox.setValue("Waypoint " + nextIdx);
        if (mc != null && mc.player != null) {
            this.xBox.setValue(String.valueOf((int) Math.floor(mc.player.getX())));
            this.yBox.setValue(String.valueOf((int) Math.floor(mc.player.getY())));
            this.zBox.setValue(String.valueOf((int) Math.floor(mc.player.getZ())));
        }
        syncFormVisibility();
    }

    private void openEditForm(ObsidianWaypointManager.Waypoint w) {
        this.editingId = w.id;
        this.formOpen = true;
        this.nameBox.setValue(w.name);
        this.xBox.setValue(String.valueOf(w.x));
        this.yBox.setValue(String.valueOf(w.y));
        this.zBox.setValue(String.valueOf(w.z));
        for (int i = 0; i < ObsidianWaypointManager.PRESET_COLORS.length; i++) {
            if ((ObsidianWaypointManager.PRESET_COLORS[i] & 0xFFFFFF) == (w.colorRgb & 0xFFFFFF)) {
                this.selectedColorIdx = i;
                break;
            }
        }
        syncFormVisibility();
    }

    private void playClick() {
        try {
            if (this.minecraft != null && this.minecraft.getSoundManager() != null) {
                this.minecraft.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK));
            }
        } catch (Throwable ignored) {}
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
        if (g == null) return;
        this.buttons.clear();
        syncFormVisibility();

        Minecraft mc = this.minecraft;
        double mx = mc != null && mc.mouseHandler != null ? mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        double my = mc != null && mc.mouseHandler != null ? mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        g.fill(0, 0, this.width, this.height, 0xA807090F);
        int pw = Math.min(488, this.width - 28);
        int px = (this.width - pw) / 2;
        int py = 16;
        int ph = Math.max(220, this.height - 32);

        ObsidianDynamicIsland.drawSmoothRoundedPill(g, px, py, pw, ph, 0xF20D1017);
        g.outline(px, py, pw, ph, 0x33FFFFFF);
        g.fill(px + 12, py, px + pw - 12, py + 1, 0xBB8B5CF6);

        // Header
        ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_PIN, px + 14.0f, py + 10.0f, 13.0f, 0xFFA855F7);
        g.text(this.font, "WAYPOINTS", px + 31, py + 12, 0xFFF8FAFC, true);

        String dimRaw = ObsidianWaypointManager.getCurrentDimension(mc).replace("minecraft:", "");
        String dimLabel = switch (dimRaw) {
            case "overworld" -> "Overworld";
            case "the_nether" -> "Nether";
            case "the_end" -> "End";
            default -> dimRaw;
        };
        int dimW = this.font.width(dimLabel) + 10;
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, px + 92, py + 9, dimW, 14, 0xFF161922);
        g.text(this.font, dimLabel, px + 97, py + 12, 0xFF94A3B8, false);

        // Header right quick buttons: Copia Coords, Invia in Chat, Close
        int hx = px + pw - 14;
        addBtn(hx - 18, py + 8, 18, 18, "x", null, 0x1A1F2C, 0xFFE2E8F0, this::onClose);
        hx -= 22;
        addBtn(hx - 74, py + 8, 74, 18, "Invia Chat", ObsidianDynamicIsland.TEX_SEND, 0x261742, 0xFFD8B4FE, () -> {
            if (mc != null && mc.player != null) {
                ObsidianWaypointManager.shareWaypointInChat(
                        mc,
                        "Posizione",
                        (int) Math.floor(mc.player.getX()),
                        (int) Math.floor(mc.player.getY()),
                        (int) Math.floor(mc.player.getZ())
                );
            }
        });
        hx -= 78;
        addBtn(hx - 82, py + 8, 82, 18, "Copia Coords", ObsidianDynamicIsland.TEX_COPY, 0x0E2A3A, 0xFF7DD3FC, () -> {
            if (mc != null && mc.player != null) {
                ObsidianWaypointManager.copyCoordsToClipboard(
                        mc,
                        "Posizione",
                        (int) Math.floor(mc.player.getX()),
                        (int) Math.floor(mc.player.getY()),
                        (int) Math.floor(mc.player.getZ())
                );
            }
        });

        g.fill(px + 14, py + 32, px + pw - 14, py + 33, 0x1CFFFFFF);

        // "+ Nuovo" pill right beside search input
        addBtn(px + pw - 90, py + 40, 76, 18, this.formOpen ? "Chiudi Form" : "+ Nuovo", null,
                this.formOpen ? 0x1C202B : 0x124729,
                this.formOpen ? 0xFFCBD5E1 : 0xFF6EE7B7, () -> {
                    if (this.formOpen) {
                        this.formOpen = false;
                        this.editingId = null;
                        syncFormVisibility();
                    } else {
                        openNewForm();
                    }
                });

        int listTop = py + 66;
        if (this.formOpen) {
            int formY = py + 64;
            int formH = 56;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, px + 14, formY, pw - 28, formH, 0xFF141824);
            g.outline(px + 14, formY, pw - 28, formH, 0x33A855F7);

            // "Qui" button right of Z box
            int quiX = px + pw - 36;
            addBtn(quiX, py + 72, 18, 18, "Q", null, 0x1C202B, 0xFF38BDF8, () -> {
                if (mc != null && mc.player != null) {
                    xBox.setValue(String.valueOf((int) Math.floor(mc.player.getX())));
                    yBox.setValue(String.valueOf((int) Math.floor(mc.player.getY())));
                    zBox.setValue(String.valueOf((int) Math.floor(mc.player.getZ())));
                }
            });

            // Color swatches (circles)
            for (int i = 0; i < ObsidianWaypointManager.PRESET_COLORS.length; i++) {
                int sx = px + 22 + i * 20;
                int sy = formY + 34;
                int col = 0xFF000000 | ObsidianWaypointManager.PRESET_COLORS[i];
                if (i == selectedColorIdx) {
                    ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, sx - 2.0f, sy - 2.0f, 16.0f, 0xFFFFFFFF);
                }
                ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, sx, sy, 12.0f, col);
            }

            addBtn(px + pw - 144, formY + 32, 60, 18, "Annulla", null, 0x1C202B, 0xFFCBD5E1, () -> {
                this.formOpen = false;
                this.editingId = null;
                syncFormVisibility();
            });
            addBtn(px + pw - 80, formY + 32, 60, 18, this.editingId != null ? "Aggiorna" : "Salva", null, 0x16A34A, 0xFFFFFFFF, () -> {
                int defX = mc != null && mc.player != null ? (int) Math.floor(mc.player.getX()) : 0;
                int defY = mc != null && mc.player != null ? (int) Math.floor(mc.player.getY()) : 64;
                int defZ = mc != null && mc.player != null ? (int) Math.floor(mc.player.getZ()) : 0;
                int wx = parseIntSafe(xBox.getValue(), defX);
                int wy = parseIntSafe(yBox.getValue(), defY);
                int wz = parseIntSafe(zBox.getValue(), defZ);
                int color = ObsidianWaypointManager.PRESET_COLORS[selectedColorIdx % ObsidianWaypointManager.PRESET_COLORS.length];
                if (this.editingId != null) {
                    ObsidianWaypointManager.updateWaypoint(this.editingId, nameBox.getValue(), wx, wy, wz, color);
                } else {
                    ObsidianWaypointManager.addWaypoint(mc, nameBox.getValue(), wx, wy, wz, color, false);
                }
                this.editingId = null;
                this.formOpen = false;
                syncFormVisibility();
            });

            listTop = formY + formH + 8;
        }

        // Filtered waypoint rows
        String q = this.searchBox != null ? this.searchBox.getValue().trim().toLowerCase(Locale.ROOT) : "";
        List<ObsidianWaypointManager.Waypoint> all = ObsidianWaypointManager.getWaypointsForCurrentContext(mc);
        List<ObsidianWaypointManager.Waypoint> filtered = new ArrayList<>();
        for (ObsidianWaypointManager.Waypoint w : all) {
            if (q.isEmpty()
                    || w.name.toLowerCase(Locale.ROOT).contains(q)
                    || (w.x + " " + w.y + " " + w.z).contains(q)) {
                filtered.add(w);
            }
        }

        int footerTop = py + ph - 30;
        int rowH = 34;
        int maxRows = Math.max(1, (footerTop - 4 - listTop) / rowH);
        scrollOffset = Math.max(0, Math.min(scrollOffset, Math.max(0, filtered.size() - maxRows)));

        if (filtered.isEmpty()) {
            g.centeredText(
                    this.font,
                    all.isEmpty()
                            ? "Nessun waypoint salvato. Premi \"+ Nuovo\" o click destro sulla Mappa [M]."
                            : "Nessun waypoint corrisponde alla ricerca.",
                    px + pw / 2,
                    listTop + 26,
                    0xFF6B7280
            );
        } else {
            double plX = mc != null && mc.player != null ? mc.player.getX() : 0;
            double plY = mc != null && mc.player != null ? mc.player.getY() : 64;
            double plZ = mc != null && mc.player != null ? mc.player.getZ() : 0;

            for (int i = 0; i < maxRows && (i + scrollOffset) < filtered.size(); i++) {
                ObsidianWaypointManager.Waypoint w = filtered.get(i + scrollOffset);
                int ry = listTop + i * rowH;
                boolean rowHover = mx >= px + 14 && mx <= px + pw - 14 && my >= ry && my <= ry + 30;
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, px + 14, ry, pw - 28, 30, rowHover ? 0xFF1A2030 : 0xFF131722);
                g.outline(px + 14, ry, pw - 28, 30, rowHover ? 0x33FFFFFF : 0x12FFFFFF);

                // Colored circular badge + initials
                ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, px + 21.0f, ry + 5.0f, 20.0f, 0xFF000000 | w.colorRgb);
                String init = (w.initials != null && !w.initials.isEmpty()) ? w.initials : "W";
                g.centeredText(this.font, init, px + 31, ry + 11, 0xFFFFFFFF);

                double dist = Math.sqrt(
                        (w.x + 0.5 - plX) * (w.x + 0.5 - plX)
                                + (w.y + 0.5 - plY) * (w.y + 0.5 - plY)
                                + (w.z + 0.5 - plZ) * (w.z + 0.5 - plZ)
                );
                String meta = "X:" + w.x + " Y:" + w.y + " Z:" + w.z + "  •  " + Math.round(dist) + "m";
                g.text(this.font, ObsidianDynamicIsland.truncate(this.font, w.name, 165), px + 47, ry + 6, w.enabled ? 0xFFF8FAFC : 0xFF6B7280, true);
                g.text(this.font, ObsidianDynamicIsland.truncate(this.font, meta, 190), px + 47, ry + 17, 0xFF94A3B8, false);

                // Right action pills
                int bx = px + pw - 20;
                addBtn(bx - 18, ry + 6, 18, 18, "x", null, 0x2B151D, 0xFFFDA4AF, () -> ObsidianWaypointManager.deleteWaypoint(w.id));
                bx -= 22;
                addBtn(bx - 24, ry + 6, 24, 18, "TP", null, 0x1C202B, 0xFFE2E8F0, () -> {
                    if (mc != null) {
                        ClientPacketListener conn = mc.getConnection();
                        if (conn != null) conn.sendCommand("tp " + w.x + " " + w.y + " " + w.z);
                        this.onClose();
                    }
                });
                bx -= 28;
                addBtn(bx - 30, ry + 6, 30, 18, "Mod", null, 0x1C202B, 0xFFCBD5E1, () -> openEditForm(w));
                bx -= 34;
                addBtn(bx - 34, ry + 6, 34, 18, "Chat", null, 0x261742, 0xFFD8B4FE, () -> ObsidianWaypointManager.shareWaypointInChat(mc, w.name, w.x, w.y, w.z));
                bx -= 38;
                addBtn(bx - 38, ry + 6, 38, 18, "Copia", null, 0x0E2A3A, 0xFF7DD3FC, () -> ObsidianWaypointManager.copyCoordsToClipboard(mc, w.name, w.x, w.y, w.z));
                bx -= 42;
                addBtn(bx - 28, ry + 6, 28, 18, w.enabled ? "ON" : "OFF", null,
                        w.enabled ? 0x124729 : 0x1C202B,
                        w.enabled ? 0xFF6EE7B7 : 0xFF94A3B8,
                        () -> ObsidianWaypointManager.toggleWaypoint(w.id));
            }
        }

        // Footer
        g.fill(px + 14, footerTop, px + pw - 14, footerTop + 1, 0x1CFFFFFF);
        addBtn(px + 14, footerTop + 6, 76, 18, "Mappa [M]", null, 0x1C202B, 0xFF6EE7B7, () -> {
            if (mc != null) mc.gui.setScreen(new ObsidianFullscreenMapScreen(this.parent));
        });
        g.centeredText(this.font, "Click Copia/Chat per condividere le coordinate", px + pw / 2, footerTop + 11, 0xFF6B7280);
        addBtn(px + pw - 72, footerTop + 6, 58, 18, "Chiudi", null, 0x1C202B, 0xFFE2E8F0, this::onClose);

        // Render all custom rounded buttons
        for (PillBtn b : this.buttons) {
            boolean hovered = b.hit(mx, my);
            int bg = hovered ? brighten(b.bgRgb, 24) : b.bgRgb;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, b.x, b.y, b.w, b.h, 0xFF000000 | bg);
            if (hovered) g.outline(b.x, b.y, b.w, b.h, 0x44FFFFFF);
            int tw = this.font.width(b.label);
            if (b.icon != null) {
                int totalW = 10 + 3 + tw;
                int sx = b.x + (b.w - totalW) / 2;
                ObsidianDynamicIsland.drawIcon(g, b.icon, sx, b.y + (b.h - 9.0f) / 2.0f, 9.0f, b.fgRgb);
                g.text(this.font, b.label, sx + 13, b.y + (b.h - 8) / 2, b.fgRgb, false);
            } else {
                g.text(this.font, b.label, b.x + (b.w - tw) / 2, b.y + (b.h - 8) / 2, b.fgRgb, false);
            }
        }
    }

    private void addBtn(int x, int y, int w, int h, String label, Identifier icon, int bgRgb, int fgRgb, Runnable action) {
        this.buttons.add(new PillBtn(x, y, w, h, label, icon, bgRgb, fgRgb, action));
    }

    private static int brighten(int rgb, int d) {
        int r = Math.min(255, ((rgb >> 16) & 0xFF) + d);
        int g = Math.min(255, ((rgb >> 8) & 0xFF) + d);
        int b = Math.min(255, (rgb & 0xFF) + d);
        return (r << 16) | (g << 8) | b;
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (event != null && event.isLeftMouse()) {
            // Color swatch click when form is open
            if (this.formOpen) {
                int pw = Math.min(488, this.width - 28);
                int px = (this.width - pw) / 2;
                int formY = 16 + 64;
                for (int i = 0; i < ObsidianWaypointManager.PRESET_COLORS.length; i++) {
                    int sx = px + 22 + i * 20;
                    int sy = formY + 34;
                    if (event.x() >= sx - 2 && event.x() <= sx + 14 && event.y() >= sy - 2 && event.y() <= sy + 14) {
                        selectedColorIdx = i;
                        playClick();
                        return true;
                    }
                }
            }
            for (int i = this.buttons.size() - 1; i >= 0; i--) {
                PillBtn b = this.buttons.get(i);
                if (b.hit(event.x(), event.y())) {
                    playClick();
                    b.action.run();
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
        return true;
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event != null && event.key() == InputConstants.KEY_K && !(this.getFocused() instanceof EditBox)) {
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
