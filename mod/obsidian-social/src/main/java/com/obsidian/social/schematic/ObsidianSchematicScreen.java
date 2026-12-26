package com.obsidian.social.schematic;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;

import java.util.ArrayList;
import java.util.List;

/**
 * In-game control screen for Obsidian Schematics (hotkey U):
 * anchor, lock, layer-by-layer vs full build, rotate 90 deg, nudge X/Y/Z, material list.
 */
public class ObsidianSchematicScreen extends Screen {
    private record Btn(int x, int y, int w, int h, String label, int rgb, Runnable action) {
        boolean hit(double mx, double my) {
            return mx >= x && mx <= x + w && my >= y && my <= y + h;
        }
    }

    private final List<Btn> buttons = new ArrayList<>();

    public ObsidianSchematicScreen() {
        super(Component.literal("Obsidian Schematics"));
    }

    @Override
    protected void init() {
        super.init();
        ObsidianSchematicManager.forceReload(this.minecraft);
    }

    private void playClickSound() {
        try {
            if (this.minecraft != null && this.minecraft.getSoundManager() != null) {
                this.minecraft.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK));
            }
        } catch (Throwable ignored) {}
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        if (g == null) return;
        g.fill(0, 0, this.width, this.height, 0x8806060A);
        this.buttons.clear();

        double mx = this.minecraft != null && this.minecraft.mouseHandler != null
                ? this.minecraft.mouseHandler.getScaledXPos(this.minecraft.getWindow())
                : -1;
        double my = this.minecraft != null && this.minecraft.mouseHandler != null
                ? this.minecraft.mouseHandler.getScaledYPos(this.minecraft.getWindow())
                : -1;

        int pw = Math.min(440, this.width - 28);
        int ph = Math.min(256, this.height - 28);
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;

        ObsidianDynamicIsland.drawSmoothRoundedPill(g, px, py, pw, ph, 0xF0101017);
        g.fill(px + 10, py, px + pw - 10, py + 1, 0xAA06B6D4);

        ObsidianSchematicManager.ActiveSchematic s = ObsidianSchematicManager.getActive();
        g.text(this.font, "Obsidian Schematics - Builder Survival", px + 16, py + 12, 0xFFFFFFFF, true);

        addBtn(px + pw - 28, py + 9, 18, 16, "x", 0x272732, this::onClose);

        if (s == null) {
            g.text(this.font, "Nessuna schematica attiva.", px + 16, py + 44, 0xFFE2E8F0, false);
            g.text(this.font, "Carica un preset rapido qui sotto oppure premi", px + 16, py + 58, 0xFF94A3B8, false);
            g.text(this.font, "\"Invia in Gioco (Hologram 3D)\" dal Launcher.", px + 16, py + 70, 0xFF67E8F9, false);

            int pbw = (pw - 44) / 2;
            int py0 = py + 94;
            addBtn(px + 16, py0, pbw, 24, "Casa Survival 7x6x7", 0x1E293B,
                    () -> ObsidianSchematicManager.loadBuiltinPreset(this.minecraft, "casa"));
            addBtn(px + 28 + pbw, py0, pbw, 24, "Torre di Guardia 5x11", 0x1E293B,
                    () -> ObsidianSchematicManager.loadBuiltinPreset(this.minecraft, "torre"));
            addBtn(px + 16, py0 + 30, pbw, 24, "Farm Grano 9x9", 0x1E293B,
                    () -> ObsidianSchematicManager.loadBuiltinPreset(this.minecraft, "farm"));
            addBtn(px + 28 + pbw, py0 + 30, pbw, 24, "Portale Nether", 0x3B0764,
                    () -> ObsidianSchematicManager.loadBuiltinPreset(this.minecraft, "portale"));

            addBtn(px + 16, py0 + 70, 140, 20, "Ricarica dal Launcher", 0x0E7490,
                    () -> ObsidianSchematicManager.forceReload(this.minecraft));
            renderButtons(g, mx, my);
            super.extractRenderState(g);
            return;
        }

        boolean locked = ObsidianSchematicManager.isLocked();
        int moveTint = locked ? 0x1E242E : 0x0E7490;
        int rotTint = locked ? 0x1E222B : 0x272732;
        int nudgeTint = locked ? 0x171A21 : 0x1F1F29;

        // Left column: Controls
        int lx = px + 16;
        int bw = (pw / 2) - 24;
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, s.name, bw), lx, py + 32, 0xFFC084FC, true);
        String anchorInfo = locked
                ? "Bloccata (" + ObsidianSchematicManager.getOriginX() + ", "
                        + ObsidianSchematicManager.getOriginY() + ", " + ObsidianSchematicManager.getOriginZ() + ")"
                : (ObsidianSchematicManager.isAnchored()
                        ? "Pos: " + ObsidianSchematicManager.getOriginX() + ", "
                                + ObsidianSchematicManager.getOriginY() + ", " + ObsidianSchematicManager.getOriginZ()
                        : (s.width + "x" + s.height + "x" + s.length + " | " + s.blocks.size() + " blocchi"));
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, anchorInfo, bw), lx, py + 44,
                locked ? 0xFFFBBF24 : 0xFF94A3B8, false);

        int y = py + 62;
        addBtn(lx, y, bw, 20, "Ancora davanti a me [N]", moveTint, () -> {
            if (this.minecraft != null) ObsidianSchematicManager.anchorInFrontOfPlayer(this.minecraft);
        });
        y += 24;
        addBtn(lx, y, bw / 2 - 2, 20,
                ObsidianSchematicManager.isLayerOnly() ? "Solo Liv. Y" : "Tutta Build",
                0x6D28D9, ObsidianSchematicManager::toggleLayerOnly);
        addBtn(lx + bw / 2 + 2, y, bw / 2 - 2, 20,
                ObsidianSchematicManager.isAutoAdvance() ? "Auto: ON" : "Auto: OFF",
                0x1F2937, ObsidianSchematicManager::toggleAutoAdvance);
        y += 24;
        addBtn(lx, y, 44, 20, "Liv -", 0x272732, () -> ObsidianSchematicManager.stepLayer(-1));
        String yInfo = "Liv. " + (ObsidianSchematicManager.getCurrentLayerY() + 1) + "/" + s.height;
        g.text(this.font, yInfo, lx + (bw - this.font.width(yInfo)) / 2, y + 6, 0xFFFFFFFF, true);
        addBtn(lx + bw - 44, y, 44, 20, "Liv +", 0x272732, () -> ObsidianSchematicManager.stepLayer(1));
        y += 24;
        addBtn(lx, y, bw / 2 - 2, 20, "Ruota 90 (" + ObsidianSchematicManager.getRotationDeg() + ")", rotTint,
                ObsidianSchematicManager::rotate90);
        addBtn(lx + bw / 2 + 2, y, bw / 2 - 2, 20,
                locked ? "Sblocca Pos." : "Blocca Pos.",
                locked ? 0xB45309 : 0x272732,
                ObsidianSchematicManager::toggleLocked);
        y += 24;
        // Nudge row
        int nb = (bw - 10) / 6;
        addBtn(lx, y, nb, 18, "X-", nudgeTint, () -> ObsidianSchematicManager.nudge(-1, 0, 0));
        addBtn(lx + nb + 2, y, nb, 18, "X+", nudgeTint, () -> ObsidianSchematicManager.nudge(1, 0, 0));
        addBtn(lx + (nb + 2) * 2, y, nb, 18, "Y-", nudgeTint, () -> ObsidianSchematicManager.nudge(0, -1, 0));
        addBtn(lx + (nb + 2) * 3, y, nb, 18, "Y+", nudgeTint, () -> ObsidianSchematicManager.nudge(0, 1, 0));
        addBtn(lx + (nb + 2) * 4, y, nb, 18, "Z-", nudgeTint, () -> ObsidianSchematicManager.nudge(0, 0, -1));
        addBtn(lx + (nb + 2) * 5, y, nb, 18, "Z+", nudgeTint, () -> ObsidianSchematicManager.nudge(0, 0, 1));
        y += 24;
        addBtn(lx, y, bw / 2 - 2, 20,
                ObsidianSchematicManager.isVisible() ? "Nascondi" : "Mostra",
                0x272732, ObsidianSchematicManager::toggleVisible);
        addBtn(lx + bw / 2 + 2, y, bw / 2 - 2, 20, "Rimuovi", 0x7F1D1D, () -> {
            ObsidianSchematicManager.clearSchematic();
            onClose();
        });

        // Right column: Live material list
        int rx = px + pw / 2 + 8;
        int rw = pw / 2 - 24;
        g.fill(rx - 8, py + 32, rx - 7, py + ph - 16, 0x28FFFFFF);
        g.text(this.font, "Materiali Rimanenti (Totale)", rx, py + 32, 0xFFFFFFFF, true);

        List<ObsidianSchematicManager.MaterialCount> list = ObsidianSchematicManager.getTotalMaterials();
        int myRow = py + 48;
        int maxRows = Math.min(10, list.size());
        for (int i = 0; i < maxRows; i++) {
            ObsidianSchematicManager.MaterialCount mc = list.get(i);
            if (mc.stack() != null && !mc.stack().isEmpty()) {
                g.pose().pushMatrix();
                g.pose().translate(rx, myRow - 1);
                g.pose().scale(0.75f, 0.75f);
                g.fakeItem(mc.stack(), 0, 0);
                g.pose().popMatrix();
            }
            String qty = mc.inInventory() + "/" + mc.remaining();
            int qtyW = this.font.width(qty);
            int qtyCol = mc.inInventory() >= mc.remaining()
                    ? 0xFF34D399
                    : (mc.inInventory() > 0 ? 0xFFFBBF24 : 0xFFF87171);
            String lbl = ObsidianDynamicIsland.truncate(this.font, mc.name(), Math.max(40, rw - 24 - qtyW));
            g.text(this.font, lbl, rx + 16, myRow + 2, 0xFFE2E8F0, false);
            g.text(this.font, qty, rx + rw - qtyW, myRow + 2, qtyCol, true);
            myRow += 16;
        }
        if (list.isEmpty()) {
            g.text(this.font, "Build completata al 100%!", rx, py + 56, 0xFF34D399, true);
        }

        renderButtons(g, mx, my);
        super.extractRenderState(g);
    }

    private void renderButtons(GuiGraphicsExtractor g, double mx, double my) {
        for (Btn b : this.buttons) {
            boolean hovered = b.hit(mx, my);
            int rgb = hovered ? brightenRgb(b.rgb, 28) : b.rgb;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, b.x, b.y, b.w, b.h, 0xFF000000 | rgb);
            if (hovered && b.w > 12) {
                g.fill(b.x + 4, b.y, b.x + b.w - 4, b.y + 1, 0x55FFFFFF);
            }
            int tw = this.font.width(b.label);
            g.text(this.font, b.label, b.x + (b.w - tw) / 2, b.y + (b.h - 8) / 2, 0xFFFFFFFF, false);
        }
    }

    private static int brightenRgb(int rgb, int delta) {
        int r = Math.min(255, ((rgb >> 16) & 0xFF) + delta);
        int gr = Math.min(255, ((rgb >> 8) & 0xFF) + delta);
        int b = Math.min(255, (rgb & 0xFF) + delta);
        return (r << 16) | (gr << 8) | b;
    }

    private void addBtn(int x, int y, int w, int h, String label, int rgb, Runnable action) {
        this.buttons.add(new Btn(x, y, w, h, label, rgb, action));
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        if (event != null && event.isLeftMouse()) {
            for (int i = this.buttons.size() - 1; i >= 0; i--) {
                Btn b = this.buttons.get(i);
                if (b.hit(event.x(), event.y())) {
                    playClickSound();
                    b.action.run();
                    return true;
                }
            }
        }
        return super.mouseClicked(event, doubled);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event != null) {
            int k = event.key();
            if (k == InputConstants.KEY_ESCAPE || k == InputConstants.KEY_U) {
                onClose();
                return true;
            }
            if (ObsidianSchematicManager.hasActiveSchematic()) {
                if (k == InputConstants.KEY_N) {
                    playClickSound();
                    if (this.minecraft != null) ObsidianSchematicManager.anchorInFrontOfPlayer(this.minecraft);
                    return true;
                }
                if (k == InputConstants.KEY_PAGEUP) {
                    playClickSound();
                    ObsidianSchematicManager.stepLayer(1);
                    return true;
                }
                if (k == InputConstants.KEY_PAGEDOWN) {
                    playClickSound();
                    ObsidianSchematicManager.stepLayer(-1);
                    return true;
                }
                if (k == InputConstants.KEY_R) {
                    playClickSound();
                    ObsidianSchematicManager.rotate90();
                    return true;
                }
                if (k == InputConstants.KEY_L) {
                    playClickSound();
                    ObsidianSchematicManager.toggleLocked();
                    return true;
                }
                if (k == InputConstants.KEY_H) {
                    playClickSound();
                    ObsidianSchematicManager.toggleVisible();
                    return true;
                }
            }
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
