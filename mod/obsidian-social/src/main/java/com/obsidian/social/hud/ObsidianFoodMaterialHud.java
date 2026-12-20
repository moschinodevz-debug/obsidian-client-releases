package com.obsidian.social.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.core.component.DataComponents;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.food.FoodData;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.ItemStack;

import java.util.Locale;

/**
 * Pixel-exact AppleSkin-style Golden Drumstick Saturation Outline overlay on the hunger bar:
 * - Zero rectangular boxes, zero extra HUD pills
 * - 4-stage 9x9 golden silhouette outline tracing the exact vanilla drumstick mask
 * - Subtle pulsing preview (vanilla drumstick + golden outline) when holding food
 */
public final class ObsidianFoodMaterialHud {
    public static final Identifier TEX_APPLESKIN_SAT =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/appleskin_sat.png");
    public static final Identifier SPRITE_FOOD_EMPTY = Identifier.withDefaultNamespace("hud/food_empty");
    public static final Identifier SPRITE_FOOD_HALF = Identifier.withDefaultNamespace("hud/food_half");
    public static final Identifier SPRITE_FOOD_FULL = Identifier.withDefaultNamespace("hud/food_full");

    private ObsidianFoodMaterialHud() {}

    public static void render(GuiGraphicsExtractor g) {
        if (g == null || !ObsidianHudConfig.isFoodMaterialHudEnabled()) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player == null || mc.level == null) return;
        if (mc.gui != null && mc.gui.screen() != null) return;

        Player player = mc.player;
        if (player.isSpectator() || player.isCreative()) return;

        ItemStack heldFood = findHeldFood(player.getMainHandItem(), player.getOffhandItem());
        renderHungerSaturationOverlay(g, player, heldFood);
    }

    public static void drawSaturationIcon(GuiGraphicsExtractor g, int x, int y, float slotSat, int tintArgb) {
        if (slotSat <= 0.01f) return;
        int stage = slotSat >= 1.5f ? 3 : (slotSat >= 1.0f ? 2 : (slotSat >= 0.5f ? 1 : 0));
        g.blit(GuiPipeline.TEXTURED, TEX_APPLESKIN_SAT, x, y, (float) (stage * 9), 0.0f, 9, 9, 9, 9, 36, 9, tintArgb);
    }

    public static ItemStack findHeldFood(ItemStack main, ItemStack off) {
        if (main != null && !main.isEmpty() && main.get(DataComponents.FOOD) != null) {
            return main;
        }
        if (off != null && !off.isEmpty() && off.get(DataComponents.FOOD) != null) {
            return off;
        }
        return null;
    }

    public static String getSaturationTier(float satGain) {
        if (satGain >= 12.0f) return "ORO";
        if (satGain >= 7.0f) return "ALTA";
        if (satGain >= 4.0f) return "MEDIA";
        return "BASSA";
    }

    public static int getSaturationColor(float satGain) {
        if (satGain >= 12.0f) return 0xFFFACC15;
        if (satGain >= 7.0f) return 0xFF34D399;
        if (satGain >= 4.0f) return 0xFF38BDF8;
        return 0xFF94A3B8;
    }

    public static String formatHalfUnits(float value) {
        float halves = value * 0.5f;
        if (Math.abs(halves - Math.round(halves)) < 0.05f) {
            return String.valueOf(Math.round(halves));
        }
        return String.format(Locale.ROOT, "%.1f", halves);
    }

    private static void renderHungerSaturationOverlay(GuiGraphicsExtractor g, Player player, ItemStack heldFood) {
        FoodData fd = player.getFoodData();
        int foodLevel = Math.max(0, Math.min(20, fd.getFoodLevel()));
        float satLevel = Math.max(0.0f, Math.min(20.0f, fd.getSaturationLevel()));

        int rightX = g.guiWidth() / 2 + 91;
        int barY = g.guiHeight() - 39;

        // 1. Active golden drumstick outlines tracing the exact vanilla hunger bar (right-to-left)
        for (int i = 0; i < 10; i++) {
            float slotSat = satLevel - (i * 2.0f);
            if (slotSat <= 0.01f) break;
            int sx = rightX - i * 8 - 9;
            drawSaturationIcon(g, sx, barY, Math.min(2.0f, slotSat), 0xFFFFFFFF);
        }

        // 2. Subtle pulsing preview when holding food
        if (heldFood != null && !heldFood.isEmpty()) {
            FoodProperties fp = heldFood.get(DataComponents.FOOD);
            if (fp != null) {
                float pulse = 0.35f + 0.50f * (float) (0.5 + 0.5 * Math.sin(System.currentTimeMillis() / 280.0));
                int alpha = Math.max(35, Math.min(220, Math.round(pulse * 255.0f)));
                int tint = (alpha << 24) | 0xFFFFFF;
                int newFood = Math.min(20, foodLevel + fp.nutrition());
                float newSat = Math.min((float) newFood, satLevel + fp.saturation());

                // Projected vanilla drumsticks
                for (int i = 0; i < 10; i++) {
                    int slotStart = i * 2;
                    if (newFood <= slotStart) break;
                    if (foodLevel >= slotStart + 2) continue;
                    int sx = rightX - i * 8 - 9;
                    Identifier sprite = (newFood >= slotStart + 2) ? SPRITE_FOOD_FULL : SPRITE_FOOD_HALF;
                    g.blitSprite(GuiPipeline.TEXTURED, sprite, sx, barY, 9, 9, tint);
                }

                // Projected golden saturation drumstick outlines
                for (int i = 0; i < 10; i++) {
                    float slotStart = i * 2.0f;
                    if (newSat <= slotStart + 0.01f) break;
                    if (satLevel >= slotStart + 1.99f) continue;
                    int sx = rightX - i * 8 - 9;
                    drawSaturationIcon(g, sx, barY, Math.min(2.0f, newSat - slotStart), tint);
                }
            }
        }
    }
}
