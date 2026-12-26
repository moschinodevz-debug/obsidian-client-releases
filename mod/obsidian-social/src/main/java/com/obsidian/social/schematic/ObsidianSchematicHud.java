package com.obsidian.social.schematic;

import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;

import java.util.List;

/**
 * Compact Survival Material Checklist & Layer Progress HUD for Obsidian Schematics.
 */
public final class ObsidianSchematicHud {
    private ObsidianSchematicHud() {}

    public static void render(GuiGraphicsExtractor g) {
        if (g == null || !ObsidianSchematicManager.hasActiveSchematic() || !ObsidianSchematicManager.isVisible()) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null || mc.level == null || mc.player == null) return;
        if (mc.gui != null && mc.gui.screen() != null) return;

        ObsidianSchematicManager.ActiveSchematic s = ObsidianSchematicManager.getActive();
        if (s == null) return;
        Font font = mc.font;

        List<ObsidianSchematicManager.MaterialCount> mats = ObsidianSchematicManager.getLayerMaterials();
        int rows = Math.min(5, mats.size());
        int wrong = ObsidianSchematicManager.getLayerWrong();
        String aimed = ObsidianSchematicManager.getAimedBlockName();
        boolean hasAimed = aimed != null && !aimed.isEmpty();

        int cardW = 178;
        int cardH = 44 + (hasAimed ? 13 : 0) + rows * 16 + (wrong > 0 ? 13 : 0) + 12;
        int x = 8;
        int y = g.guiHeight() - cardH - 54;
        if (y < 60) y = 60;

        ObsidianDynamicIsland.drawSmoothRoundedPill(g, x, y, cardW, cardH, 0xC80D1017);
        g.fill(x + 6, y, x + cardW - 6, y + 1, 0x9906B6D4);

        // Header
        String title = ObsidianDynamicIsland.truncate(font, s.name, 118);
        g.text(font, title, x + 8, y + 6, 0xFFFFFFFF, true);
        String layerLbl = "Y " + (ObsidianSchematicManager.getCurrentLayerY() + 1) + "/" + s.height;
        g.text(font, layerLbl, x + cardW - 8 - font.width(layerLbl), y + 6, 0xFF67E8F9, false);

        // Progress bar
        int lt = Math.max(1, ObsidianSchematicManager.getLayerTotal());
        int lp = ObsidianSchematicManager.getLayerPlaced();
        float pct = Math.max(0.0f, Math.min(1.0f, (float) lp / lt));
        int barX = x + 8;
        int barY = y + 19;
        int barW = cardW - 16;
        g.fill(barX, barY, barX + barW, barY + 4, 0xFF272736);
        g.fill(barX, barY, barX + Math.round(barW * pct), barY + 4, pct >= 1.0f ? 0xFF10B981 : 0xFF7C3AED);

        String pTxt = lp + "/" + ObsidianSchematicManager.getLayerTotal() + " blocchi (" + Math.round(pct * 100) + "%)";
        g.text(font, pTxt, x + 8, y + 26, 0xFFCBD5E1, false);

        // Crosshair ghost block callout
        int ry = y + 39;
        if (hasAimed) {
            int have = ObsidianSchematicManager.getAimedBlockHave();
            String aimLine = ObsidianDynamicIsland.truncate(font, "Mirato: " + aimed + " (hai " + have + ")", cardW - 16);
            g.text(font, aimLine, x + 8, ry + 1, have > 0 ? 0xFF67E8F9 : 0xFFFCA5A5, true);
            ry += 13;
        }

        // Remaining materials list with inventory stock (hai/serve)
        for (int i = 0; i < rows; i++) {
            ObsidianSchematicManager.MaterialCount m = mats.get(i);
            if (m.stack() != null && !m.stack().isEmpty()) {
                g.pose().pushMatrix();
                g.pose().translate(x + 7, ry);
                g.pose().scale(0.75f, 0.75f);
                g.fakeItem(m.stack(), 0, 0);
                g.pose().popMatrix();
            } else {
                g.fill(x + 9, ry + 3, x + 17, ry + 11, 0xFF000000 | m.rgb());
            }
            String cnt = m.inInventory() + "/" + m.remaining();
            int cntW = font.width(cnt);
            int cntColor = m.inInventory() >= m.remaining()
                    ? 0xFF34D399
                    : (m.inInventory() > 0 ? 0xFFFBBF24 : 0xFFF87171);
            String nm = ObsidianDynamicIsland.truncate(font, m.name(), Math.max(40, cardW - 36 - cntW));
            g.text(font, nm, x + 23, ry + 3, 0xFFE2E8F0, false);
            g.text(font, cnt, x + cardW - 8 - cntW, ry + 3, cntColor, true);
            ry += 16;
        }

        if (wrong > 0) {
            g.text(font, wrong + " blocchi errati (in rosso)", x + 8, ry + 1, 0xFFF87171, false);
            ry += 13;
        }

        g.text(font, "[U] Menu  [N] Ancora  [PgUp/Dn]", x + 8, ry + 1, 0xFF94A3B8, false);
    }
}
