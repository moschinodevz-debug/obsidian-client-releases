package com.obsidian.social.hud;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.screens.inventory.tooltip.ClientTooltipComponent;

/**
 * Native AppleSkin-style graphical food tooltip component rendered inside the inventory tooltip:
 * - Row 1: Vanilla brown hunger drumsticks (full/half)
 * - Row 2: Golden hollow saturation drumstick outlines (partial on left, full extending right)
 */
public final class ObsidianClientFoodTooltip implements ClientTooltipComponent {
    private final int nutrition;
    private final float saturation;
    private final int hungerIcons;
    private final int satIcons;

    public ObsidianClientFoodTooltip(ObsidianFoodTooltipComponent data) {
        this.nutrition = Math.max(0, data.nutrition());
        this.saturation = Math.max(0.0f, data.saturation());
        this.hungerIcons = (int) Math.ceil(this.nutrition / 2.0);
        this.satIcons = (int) Math.ceil(this.saturation / 2.0f);
    }

    @Override
    public int getHeight(Font font) {
        return this.satIcons > 0 ? 21 : 11;
    }

    @Override
    public int getWidth(Font font) {
        return Math.max(1, Math.max(this.hungerIcons, this.satIcons)) * 9 + 2;
    }

    @Override
    public void extractImage(Font font, int x, int y, int width, int height, GuiGraphicsExtractor g) {
        if (g == null) return;

        // Row 1: Vanilla hunger drumsticks
        for (int i = 0; i < this.hungerIcons; i++) {
            int rem = this.nutrition - i * 2;
            int ix = x + i * 9;
            g.blitSprite(GuiPipeline.TEXTURED, ObsidianFoodMaterialHud.SPRITE_FOOD_EMPTY, ix, y, 9, 9);
            if (rem >= 2) {
                g.blitSprite(GuiPipeline.TEXTURED, ObsidianFoodMaterialHud.SPRITE_FOOD_FULL, ix, y, 9, 9);
            } else if (rem == 1) {
                g.blitSprite(GuiPipeline.TEXTURED, ObsidianFoodMaterialHud.SPRITE_FOOD_HALF, ix, y, 9, 9);
            }
        }

        // Row 2: Golden saturation drumstick outlines (matches AppleSkin left-to-right layout)
        if (this.satIcons > 0) {
            int sy = y + 10;
            for (int i = 0; i < this.satIcons; i++) {
                float slotSat = Math.min(2.0f, this.saturation - (this.satIcons - 1 - i) * 2.0f);
                if (slotSat > 0.01f) {
                    ObsidianFoodMaterialHud.drawSaturationIcon(g, x + i * 9, sy, slotSat, 0xFFFFFFFF);
                }
            }
        }
    }
}
