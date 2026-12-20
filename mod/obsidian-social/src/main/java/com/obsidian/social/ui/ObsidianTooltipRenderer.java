package com.obsidian.social.ui;

import com.obsidian.social.hud.ObsidianFoodMaterialHud;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Rarity;

/**
 * Renders Holographic Liquid Glass Inventory Tooltips:
 * - Dark frosted glass background
 * - Thin colored border dynamically matched to Item Rarity or animated Enchantment iridescence
 * - Diagonal holographic specular reflection ("sheen") tracking the live mouse cursor
 */
public final class ObsidianTooltipRenderer {
    private static ItemStack hoveredStack = null;

    private ObsidianTooltipRenderer() {}

    public static void setHoveredStack(ItemStack stack) {
        hoveredStack = (stack != null && !stack.isEmpty()) ? stack : null;
    }

    public static void clearHoveredStack() {
        hoveredStack = null;
    }

    public static void renderHolographicTooltip(GuiGraphicsExtractor g, int x, int y, int width, int height) {
        if (g == null) return;
        int bx = x - 8;
        int by = y - 8;
        int bw = width + 16;
        int bh = height + 16;

        // 1. Soft ambient drop shadow & dark frosted Liquid Glass body
        g.fill(bx - 1, by + 2, bx + bw + 1, by + bh + 2, 0x4A04020B);
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, bx, by, bw, bh, 0xEB0E091E);
        g.fillGradient(bx + 2, by + 2, bx + bw - 2, by + bh - 2, 0xDC0B0718, 0xE6140D28);

        // 2. Cursor-tracked diagonal holographic specular sheen
        if (ObsidianHudConfig.isTooltipCursorSheen()) {
            g.enableScissor(bx + 2, by + 2, bx + bw - 2, by + bh - 2);
            try {
                int relX = g.mouseX() - bx;
                int relY = g.mouseY() - by;
                float sweepCenter = (relX * 0.65f + relY * 0.45f) + (float) Math.sin(System.currentTimeMillis() / 900.0) * 14.0f;
                int bandHalf = Math.max(12, Math.min(28, bw / 5));

                for (int sy = by + 2; sy < by + bh - 2; sy += 2) {
                    int dy = sy - by;
                    int diagX = bx + Math.round(sweepCenter - dy * 0.72f);
                    // Outer cyan-lilac holographic halo
                    g.fill(diagX - bandHalf, sy, diagX + bandHalf, sy + 2, 0x1022D3EE);
                    // Crisp inner white-amethyst reflection streak
                    g.fill(diagX - bandHalf / 3, sy, diagX + bandHalf / 3, sy + 2, 0x1AF5EBFF);
                }
            } finally {
                g.disableScissor();
            }
        }

        // 3. Thin Rarity / Enchantment border frame
        int borderTop;
        int borderBot;
        if (ObsidianHudConfig.isTooltipRarityBorder() && hoveredStack != null && !hoveredStack.isEmpty()) {
            if (hoveredStack.hasFoil()) {
                double phase = 0.5 + 0.5 * Math.sin(System.currentTimeMillis() / 420.0);
                int r = (int) Math.round(168 * (1.0 - phase) + 34 * phase);
                int gr = (int) Math.round(85 * (1.0 - phase) + 211 * phase);
                int b = (int) Math.round(247 * (1.0 - phase) + 238 * phase);
                borderTop = 0xE8000000 | (r << 16) | (gr << 8) | b;
                borderBot = 0xD8000000 | ((200 - r / 2) << 16) | ((190 - gr / 3) << 8) | 252;
            } else {
                Rarity rarity = hoveredStack.getRarity();
                if (rarity == Rarity.EPIC) {
                    borderTop = 0xEFE879F9;
                    borderBot = 0xC89333EA;
                } else if (rarity == Rarity.RARE) {
                    borderTop = 0xEF38BDF8;
                    borderBot = 0xC80284C7;
                } else if (rarity == Rarity.UNCOMMON) {
                    borderTop = 0xEFFACC15;
                    borderBot = 0xC8D97706;
                } else {
                    borderTop = 0xAA9D7FEA;
                    borderBot = 0x776D28D9;
                }
            }
        } else {
            borderTop = 0xB8A855F7;
            borderBot = 0x886D28D9;
        }

        // Crisp 1px rounded-corner border
        g.fill(bx + 2, by + 1, bx + bw - 2, by + 2, borderTop);
        g.fill(bx + 2, by + bh - 2, bx + bw - 2, by + bh - 1, borderBot);
        g.fillGradient(bx + 1, by + 2, bx + 2, by + bh - 2, borderTop, borderBot);
        g.fillGradient(bx + bw - 2, by + 2, bx + bw - 1, by + bh - 2, borderTop, borderBot);

        // 4. Food Saturation/Duration & Durability footer pill below hovered tooltip
        if (hoveredStack != null && !hoveredStack.isEmpty()) {
            renderTooltipFooterPill(g, bx, by, bw, bh, hoveredStack);
        }
    }

    private static void renderTooltipFooterPill(GuiGraphicsExtractor g, int bx, int by, int bw, int bh, ItemStack stack) {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null) return;
        Font font = mc.font;

        FoodProperties fp = stack.get(DataComponents.FOOD);
        String line = null;
        int accentCol = 0xFFC084FC;
        float barRatio = 0.0f;

        if (fp != null) {
            float satGain = fp.saturation();
            String tier = ObsidianFoodMaterialHud.getSaturationTier(satGain);
            accentCol = ObsidianFoodMaterialHud.getSaturationColor(satGain);
            line = "Sfama: +" + ObsidianFoodMaterialHud.formatHalfUnits(fp.nutrition())
                    + " cosciotti \u2022 Durata: " + ObsidianFoodMaterialHud.formatHalfUnits(satGain)
                    + " (" + tier + ")";
            barRatio = Math.max(0.10f, Math.min(1.0f, satGain / 14.4f));
        } else if (stack.isDamageableItem() && stack.getMaxDamage() > 0) {
            int max = stack.getMaxDamage();
            int rem = Math.max(0, max - stack.getDamageValue());
            int pct = Math.max(0, Math.min(100, Math.round((rem * 100.0f) / max)));
            accentCol = pct < 15 ? 0xFFF43F5E : (pct < 40 ? 0xFFFACC15 : 0xFF34D399);
            line = "Usi rimasti: " + rem + " / " + max + " (" + pct + "%)";
            barRatio = Math.max(0.02f, Math.min(1.0f, rem / (float) max));
        }

        if (line == null) return;

        int fw = Math.max(bw, font.width(line) + 14);
        int fh = 18;
        int fx = Math.max(4, Math.min(g.guiWidth() - fw - 4, bx));
        int fy = by + bh + 3;
        if (fy + fh > g.guiHeight() - 2) {
            fy = Math.max(2, by - fh - 3);
        }

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, fx, fy, fw, fh, 0xEC0E091E);
        g.fill(fx + 2, fy, fx + fw - 2, fy + 1, (accentCol & 0x00FFFFFF) | 0xAA000000);
        g.text(font, line, fx + 7, fy + 4, accentCol, true);

        int barX0 = fx + 6;
        int barX1 = fx + fw - 6;
        int barW = Math.max(12, barX1 - barX0);
        int fillW = Math.max(1, Math.round(barW * barRatio));
        g.fill(barX0, fy + fh - 4, barX1, fy + fh - 2, 0x33FFFFFF);
        g.fill(barX0, fy + fh - 4, barX0 + fillW, fy + fh - 2, accentCol);
    }
}
