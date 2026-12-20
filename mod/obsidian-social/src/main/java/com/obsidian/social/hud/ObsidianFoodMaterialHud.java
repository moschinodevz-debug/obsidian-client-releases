package com.obsidian.social.hud;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.food.FoodData;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.ItemStack;

import java.util.Locale;

/**
 * Minimal Golden Saturation Outline overlay over the vanilla hunger bar (AppleSkin-style):
 * - Zero extra HUD pills, zero clutter on the hotbar
 * - Subtle pulsing preview when holding food
 * - Food nutrition & golden duration info is displayed cleanly inside the inventory tooltip
 */
public final class ObsidianFoodMaterialHud {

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

        // 1. Current golden saturation outline (AppleSkin-style slots along the 10 drumsticks, right-to-left)
        for (int i = 0; i < 10; i++) {
            float slotSat = satLevel - (i * 2.0f);
            if (slotSat <= 0.01f) break;
            int sx = rightX - i * 8 - 9;
            float frac = Math.min(1.0f, slotSat / 2.0f);
            int fillW = Math.max(1, Math.round(frac * 9.0f));
            int gold = slotSat >= 1.5f ? 0xFFFACC15 : 0xFFEAB308;
            g.fill(sx + (9 - fillW), barY + 8, sx + 9, barY + 9, gold);
            g.fill(sx + (9 - fillW), barY, sx + 9, barY + 1, 0xCCFEF08A);
            if (fillW >= 9) {
                g.fill(sx, barY, sx + 1, barY + 9, 0xAAFACC15);
            }
            if (i == 0 || slotSat >= 2.0f) {
                g.fill(sx + 8, barY, sx + 9, barY + 9, 0xAAFACC15);
            }
        }

        // 2. Subtle pulsing golden preview when holding food
        if (heldFood != null && !heldFood.isEmpty()) {
            FoodProperties fp = heldFood.get(DataComponents.FOOD);
            if (fp != null) {
                float pulse = 0.45f + 0.40f * (float) (0.5 + 0.5 * Math.sin(System.currentTimeMillis() / 260.0));
                int alpha = Math.max(40, Math.min(230, Math.round(pulse * 255.0f)));
                int newFood = Math.min(20, foodLevel + fp.nutrition());
                float newSat = Math.min((float) newFood, satLevel + fp.saturation());

                for (int i = 0; i < 10; i++) {
                    int slotStart = i * 2;
                    if (newFood <= slotStart) break;
                    if (foodLevel >= slotStart + 2) continue;
                    int sx = rightX - i * 8 - 9;
                    boolean fullGain = (newFood >= slotStart + 2);
                    int x0 = fullGain ? sx + 1 : sx + 4;
                    g.fill(x0, barY + 2, sx + 8, barY + 7, (alpha << 24) | 0xFB923C);
                }

                for (int i = 0; i < 10; i++) {
                    float slotStart = i * 2.0f;
                    if (newSat <= slotStart + 0.01f) break;
                    if (satLevel >= slotStart + 1.99f) continue;
                    int sx = rightX - i * 8 - 9;
                    float frac = Math.min(1.0f, (newSat - slotStart) / 2.0f);
                    int fillW = Math.max(2, Math.round(frac * 9.0f));
                    g.fill(sx + (9 - fillW), barY + 7, sx + 9, barY + 9, (alpha << 24) | 0xFACC15);
                    g.fill(sx + (9 - fillW), barY, sx + 9, barY + 1, (alpha << 24) | 0xFEF08A);
                }
            }
        }
    }
}
