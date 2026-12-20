package com.obsidian.social.schematic;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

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
    public void extractRenderState(GuiGraphicsExtractor g) {
        if (g == null) return;
        g.fill(0, 0, this.width, this.height, 0x8806060A);
        this.buttons.clear();

        int pw = Math.min(440, this.width - 28);
        int ph = Math.min(256, this.height - 28);
        int px = (this.width - pw) / 2;
        int py = (this.height - ph) / 2;

        ObsidianDynamicIsland.drawSmoothRoundedPill(g, px, py, pw, ph, 0xF0101017);
        g.fill(px + 10, py, px + pw - 10, py + 1, 0xAA06B6D4);

        ObsidianSchematicManager.ActiveSchematic s = ObsidianSchematicManager.getActive();
        g.text(this.font, "Obsidian Schematics — Builder Survival", px + 16, py + 12, 0xFFFFFFFF, true);

        addBtn(px + pw - 28, py + 9, 18, 16, "x", 0x272732, this::onClose);

        if (s == null) {
            g.text(this.font, "Nessuna schematica attiva.", px + 16, py + 54, 0xFFE2E8F0, false);
            g.text(this.font, "Apri il Launcher > Schematics e premi", px + 16, py + 70, 0xFF94A3B8, false);
            g.text(this.font, "\"Invia in Gioco (Hologram 3D)\".", px + 16, py + 84, 0xFF67E8F9, false);
            super.extractRenderState(g);
            return;
        }

        // Left column: Controls
        int lx = px + 16;
        int bw = (pw / 2) - 24;
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, s.name, bw), lx, py + 32, 0xFFC084FC, true);
        g.text(this.font,
                s.width + "x" + s.height + "x" + s.length + "  |  " + s.blocks.size() + " blocchi",
                lx, py + 44, 0xFF94A3B8, false);

        int y = py + 62;
        addBtn(lx, y, bw, 20, "Ancora davanti a me [N]", 0x0E7490, () -> {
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
        addBtn(lx, y, 42, 20, "Y -", 0x272732, () -> ObsidianSchematicManager.stepLayer(-1));
        String yInfo = "Liv. " + (ObsidianSchematicManager.getCurrentLayerY() + 1) + "/" + s.height;
        g.text(this.font, yInfo, lx + (bw - this.font.width(yInfo)) / 2, y + 6, 0xFFFFFFFF, true);
        addBtn(lx + bw - 42, y, 42, 20, "Y +", 0x272732, () -> ObsidianSchematicManager.stepLayer(1));
        y += 24;
        addBtn(lx, y, bw / 2 - 2, 20, "Ruota 90 (" + ObsidianSchematicManager.getRotationDeg() + ")", 0x272732,
                ObsidianSchematicManager::rotate90);
        addBtn(lx + bw / 2 + 2, y, bw / 2 - 2, 20,
                ObsidianSchematicManager.isLocked() ? "Sblocca Pos." : "Blocca Pos.",
                ObsidianSchematicManager.isLocked() ? 0xB45309 : 0x272732,
                ObsidianSchematicManager::toggleLocked);
        y += 24;
        // Nudge row
        int nb = (bw - 10) / 6;
        addBtn(lx, y, nb, 18, "X-", 0x1F1F29, () -> ObsidianSchematicManager.nudge(-1, 0, 0));
        addBtn(lx + nb + 2, y, nb, 18, "X+", 0x1F1F29, () -> ObsidianSchematicManager.nudge(1, 0, 0));
        addBtn(lx + (nb + 2) * 2, y, nb, 18, "Y-", 0x1F1F29, () -> ObsidianSchematicManager.nudge(0, -1, 0));
        addBtn(lx + (nb + 2) * 3, y, nb, 18, "Y+", 0x1F1F29, () -> ObsidianSchematicManager.nudge(0, 1, 0));
        addBtn(lx + (nb + 2) * 4, y, nb, 18, "Z-", 0x1F1F29, () -> ObsidianSchematicManager.nudge(0, 0, -1));
        addBtn(lx + (nb + 2) * 5, y, nb, 18, "Z+", 0x1F1F29, () -> ObsidianSchematicManager.nudge(0, 0, 1));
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
        int my = py + 48;
        int maxRows = Math.min(10, list.size());
        for (int i = 0; i < maxRows; i++) {
            ObsidianSchematicManager.MaterialCount mc = list.get(i);
            if (mc.stack() != null && !mc.stack().isEmpty()) {
                g.pose().pushMatrix();
                g.pose().translate(rx, my - 1);
                g.pose().scale(0.75f, 0.75f);
                g.fakeItem(mc.stack(), 0, 0);
                g.pose().popMatrix();
            }
            String lbl = ObsidianDynamicIsland.truncate(this.font, mc.name(), rw - 52);
            g.text(this.font, lbl, rx + 16, my + 2, 0xFFE2E8F0, false);
            String qty = String.valueOf(mc.remaining());
            g.text(this.font, qty, rx + rw - this.font.width(qty), my + 2, 0xFFFDE68A, true);
            my += 16;
        }
        if (list.isEmpty()) {
            g.text(this.font, "Build completata al 100%!", rx, py + 56, 0xFF34D399, true);
        }

        // Render buttons
        for (Btn b : this.buttons) {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, b.x, b.y, b.w, b.h, 0xFF000000 | b.rgb);
            int tw = this.font.width(b.label);
            g.text(this.font, b.label, b.x + (b.w - tw) / 2, b.y + (b.h - 8) / 2, 0xFFFFFFFF, false);
        }

        super.extractRenderState(g);
    }

    private void addBtn(int x, int y, int w, int h, String label, int rgb, Runnable action) {
        this.buttons.add(new Btn(x, y, w, h, label, rgb, action));
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        if (event != null && event.button() == 0) {
            for (Btn b : this.buttons) {
                if (b.hit(event.x(), event.y())) {
                    b.action.run();
                    return true;
                }
            }
        }
        return super.mouseClicked(event, doubled);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event != null && (event.key() == InputConstants.KEY_ESCAPE || event.key() == InputConstants.KEY_U)) {
            onClose();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
