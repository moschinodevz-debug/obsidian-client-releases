package com.obsidian.social.hud;

import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.core.component.DataComponents;
import net.minecraft.tags.FluidTags;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.food.FoodData;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

import java.util.ArrayDeque;
import java.util.Locale;

/**
 * Obsidian Food Saturation/Duration & Material Usage HUD:
 * - AppleSkin-style golden saturation outline over the vanilla hunger bar
 * - Pulsing preview of held food (nutrition + golden saturation duration)
 * - Liquid-glass pill above hunger bar: "[Icon] <Name> +X cosciotti • Durata Y [ORO/ALTA/MEDIA/BASSA]"
 * - Right-of-hotbar pill: durability bar + rem/max (%) for tools, OR total inventory count
 *   + recent consumption (-N usati in the last 10s, cached every 150ms for zero FPS overhead).
 */
public final class ObsidianFoodMaterialHud {
    private static final long INV_SCAN_INTERVAL_MS = 150L;
    private static final long USAGE_WINDOW_MS = 10_000L;

    private static final class UsageEvent {
        final long tsMs;
        final int amount;
        UsageEvent(long tsMs, int amount) {
            this.tsMs = tsMs;
            this.amount = amount;
        }
    }

    private static Item cachedItem = null;
    private static int cachedTotalCount = 0;
    private static int prevTotalCount = -1;
    private static long lastInvScanMs = 0L;
    private static final ArrayDeque<UsageEvent> RECENT_USAGE = new ArrayDeque<>();

    private ObsidianFoodMaterialHud() {}

    public static void render(GuiGraphicsExtractor g) {
        if (g == null || !ObsidianHudConfig.isFoodMaterialHudEnabled()) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.player == null || mc.level == null || mc.font == null) return;
        if (mc.gui != null && mc.gui.screen() != null) return;
        if (mc.player.isSpectator()) return;

        Player player = mc.player;
        Font font = mc.font;
        boolean survivalHud = !player.isCreative();

        ItemStack main = player.getMainHandItem();
        ItemStack off = player.getOffhandItem();
        ItemStack heldFood = findHeldFood(main, off);

        if (survivalHud) {
            renderHungerSaturationOverlay(g, player, heldFood);
        }

        if (heldFood != null && !heldFood.isEmpty()) {
            renderHeldFoodPill(g, font, player, heldFood, survivalHud);
        }

        // Right-of-hotbar Material Usage / Tool Durability pill
        ItemStack target = (!main.isEmpty()) ? main : off;
        if (!target.isEmpty()) {
            renderMaterialUsagePill(g, font, player, target);
        }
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
        if (satGain >= 12.0f) return 0xFFFACC15; // Gold (Golden Carrot 14.4, Steak 12.8)
        if (satGain >= 7.0f) return 0xFF34D399;  // Emerald
        if (satGain >= 4.0f) return 0xFF38BDF8;  // Sky
        return 0xFF94A3B8;                       // Muted Slate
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

        // 1. Current golden saturation bar (AppleSkin-style slots along the 10 drumsticks, right-to-left)
        for (int i = 0; i < 10; i++) {
            float slotSat = satLevel - (i * 2.0f);
            if (slotSat <= 0.01f) break;
            int sx = rightX - i * 8 - 9;
            float frac = Math.min(1.0f, slotSat / 2.0f);
            int fillW = Math.max(1, Math.round(frac * 9.0f));
            // Gold outline + crisp bottom shimmer bar per drumstick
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

        // 2. Pulsing preview when holding food
        if (heldFood != null && !heldFood.isEmpty()) {
            FoodProperties fp = heldFood.get(DataComponents.FOOD);
            if (fp != null) {
                float pulse = 0.45f + 0.40f * (float) (0.5 + 0.5 * Math.sin(System.currentTimeMillis() / 260.0));
                int alpha = Math.max(40, Math.min(230, Math.round(pulse * 255.0f)));
                int newFood = Math.min(20, foodLevel + fp.nutrition());
                float newSat = Math.min((float) newFood, satLevel + fp.saturation());

                // Highlight projected nutrition drumsticks
                for (int i = 0; i < 10; i++) {
                    int slotStart = i * 2;
                    if (newFood <= slotStart) break;
                    if (foodLevel >= slotStart + 2) continue;
                    int sx = rightX - i * 8 - 9;
                    boolean fullGain = (newFood >= slotStart + 2);
                    int x0 = fullGain ? sx + 1 : sx + 4;
                    g.fill(x0, barY + 2, sx + 8, barY + 7, (alpha << 24) | 0xFB923C);
                }

                // Highlight projected golden saturation gain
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

    private static void renderHeldFoodPill(GuiGraphicsExtractor g, Font font, Player player, ItemStack heldFood, boolean survivalHud) {
        FoodProperties fp = heldFood.get(DataComponents.FOOD);
        if (fp == null) return;

        int nutrition = fp.nutrition();
        float satGain = fp.saturation();
        String tier = getSaturationTier(satGain);
        int tierCol = getSaturationColor(satGain);

        String itemName = heldFood.getHoverName().getString();
        if (itemName.length() > 16) itemName = itemName.substring(0, 15) + ".";

        String nutPart = " +" + formatHalfUnits(nutrition) + " cosc";
        String satPart = " \u2022 Durata " + formatHalfUnits(satGain) + " ";
        int textW = font.width(itemName) + font.width(nutPart) + font.width(satPart) + font.width(tier);
        int pillW = Math.max(122, textW + 28);
        int pillH = 18;

        int rightX = g.guiWidth() / 2 + 91;
        int px = Math.min(g.guiWidth() - pillW - 6, rightX - pillW);
        int barY = g.guiHeight() - 39;
        boolean underwater = player.isEyeInFluid(FluidTags.WATER) || player.getAirSupply() < player.getMaxAirSupply();
        int py = survivalHud ? (underwater ? barY - 32 : barY - 22) : (g.guiHeight() - 48);

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, pillW, pillH, 0xCC0D091D);
        // Subtle tier-colored bottom accent strip (gold for Golden Carrot/Steak)
        float ratio = Math.max(0.12f, Math.min(1.0f, satGain / 14.4f));
        int accentW = Math.round((pillW - 6) * ratio);
        g.fill(px + 3, py + pillH - 2, px + pillW - 3, py + pillH - 1, 0x26FFFFFF);
        g.fill(px + 3, py + pillH - 2, px + 3 + accentW, py + pillH - 1, tierCol);

        // Mini item icon
        g.item(heldFood, px + 2, py + 1);

        int tx = px + 20;
        int ty = py + 5;
        g.text(font, itemName, tx, ty, 0xFFF1F5F9, true);
        tx += font.width(itemName);
        g.text(font, nutPart, tx, ty, 0xFFFB923C, true);
        tx += font.width(nutPart);
        g.text(font, satPart, tx, ty, 0xFFCBD5E1, false);
        tx += font.width(satPart);
        g.text(font, tier, tx, ty, tierCol, true);
    }

    private static void renderMaterialUsagePill(GuiGraphicsExtractor g, Font font, Player player, ItemStack target) {
        int px = g.guiWidth() / 2 + 98;
        int py = g.guiHeight() - 22;
        if (px + 72 > g.guiWidth()) return; // Avoid clipping on very narrow windows

        if (target.isDamageableItem() && target.getMaxDamage() > 0) {
            int max = target.getMaxDamage();
            int rem = Math.max(0, max - target.getDamageValue());
            int pct = Math.max(0, Math.min(100, Math.round((rem * 100.0f) / max)));
            boolean warn = pct < 15;
            int barCol = warn ? 0xFFF43F5E : (pct < 40 ? 0xFFFACC15 : 0xFF34D399);

            String label = warn
                    ? (rem + "/" + max + " ATTENZIONE")
                    : (rem + "/" + max + " (" + pct + "%)");
            int pillW = Math.min(g.guiWidth() - px - 4, Math.max(84, font.width(label) + 26));
            int pillH = 18;

            int bg = warn ? 0xD42A0A14 : 0xCC0D091D;
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, pillW, pillH, bg);
            if (warn) {
                float p = 0.5f + 0.5f * (float) Math.sin(System.currentTimeMillis() / 160.0);
                int a = Math.round((0.35f + 0.55f * p) * 255.0f);
                g.fill(px + 2, py, px + pillW - 2, py + 1, (a << 24) | 0xF43F5E);
                g.fill(px + 2, py + pillH - 1, px + pillW - 2, py + pillH, (a << 24) | 0xF43F5E);
            }

            g.item(target, px + 2, py + 1);
            g.text(font, label, px + 20, py + 3, warn ? 0xFFFCA5A5 : 0xFFE2E8F0, true);

            // Mini durability bar
            int bx0 = px + 20;
            int bx1 = px + pillW - 5;
            int bw = Math.max(10, bx1 - bx0);
            int fillW = Math.max(1, Math.round(bw * (rem / (float) max)));
            g.fill(bx0, py + 13, bx1, py + 15, 0x44FFFFFF);
            g.fill(bx0, py + 13, bx0 + fillW, py + 15, barCol);
            return;
        }

        // Blocks / Consumables: cached inventory count + recent usage (-N usati in last 10s)
        long now = System.currentTimeMillis();
        Item item = target.getItem();
        if (item != cachedItem) {
            cachedItem = item;
            prevTotalCount = -1;
            RECENT_USAGE.clear();
            lastInvScanMs = 0L;
        }

        if (now - lastInvScanMs >= INV_SCAN_INTERVAL_MS) {
            lastInvScanMs = now;
            int total = countItemInInventory(player.getInventory(), item);
            if (prevTotalCount >= 0 && total < prevTotalCount) {
                RECENT_USAGE.addLast(new UsageEvent(now, prevTotalCount - total));
            }
            prevTotalCount = total;
            cachedTotalCount = total;
            while (!RECENT_USAGE.isEmpty() && now - RECENT_USAGE.peekFirst().tsMs > USAGE_WINDOW_MS) {
                RECENT_USAGE.pollFirst();
            }
        }

        if (cachedTotalCount <= 1 && RECENT_USAGE.isEmpty()) return;

        int usedRecent = 0;
        for (UsageEvent ev : RECENT_USAGE) usedRecent += ev.amount;

        String countStr = formatStackCount(cachedTotalCount, target.getMaxStackSize());
        String usageStr = usedRecent > 0 ? (" -" + usedRecent + " usati") : "";
        int pillW = Math.min(g.guiWidth() - px - 4, Math.max(70, font.width(countStr) + font.width(usageStr) + 26));
        int pillH = 18;

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, pillW, pillH, 0xCC0D091D);
        g.item(target, px + 2, py + 1);
        g.text(font, countStr, px + 20, py + 5, 0xFFE2E8F0, true);
        if (!usageStr.isEmpty()) {
            g.text(font, usageStr, px + 20 + font.width(countStr), py + 5, 0xFFFB923C, true);
        }
    }

    private static int countItemInInventory(Inventory inv, Item target) {
        if (inv == null || target == null) return 0;
        int total = 0;
        int size = inv.getContainerSize();
        for (int i = 0; i < size; i++) {
            ItemStack st = inv.getItem(i);
            if (!st.isEmpty() && st.getItem() == target) {
                total += st.getCount();
            }
        }
        return total;
    }

    private static String formatStackCount(int total, int maxStack) {
        if (maxStack <= 1 || total < maxStack) return String.valueOf(total);
        int stacks = total / maxStack;
        int rem = total % maxStack;
        if (rem == 0) return total + " (" + stacks + "s)";
        return total + " (" + stacks + "s+" + rem + ")";
    }
}
