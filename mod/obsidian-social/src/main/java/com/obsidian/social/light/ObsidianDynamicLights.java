package com.obsidian.social.light;

import com.obsidian.social.hud.ObsidianHudConfig;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;

import java.lang.reflect.Method;
import java.util.Locale;

/**
 * Unified Dynamic Lights controller (OptiFine parity for held torches, lanterns, lava buckets, etc.):
 * 1) When LambDynamicLights 4.x is loaded, live-syncs mode changes reflectively with zero restart.
 * 2) When LambDynamicLights is NOT loaded (e.g. VulkanMod, Potato PC, offline), provides a lightweight
 *    native fallback lighting hook through LightCoordsUtilMixin + ClientLevel.setSectionRangeDirty.
 */
public final class ObsidianDynamicLights {
    private static final boolean LAMB_LOADED = FabricLoader.getInstance().isModLoaded("lambdynlights");

    private static boolean lastSyncedEnabled = true;
    private static String lastSyncedMode = "";
    private static boolean lambSyncAttempted = false;
    private static boolean lambSyncSupported = true;

    private static volatile int activeLightLevel = 0;
    private static volatile double playerX = 0.0;
    private static volatile double playerY = 64.0;
    private static volatile double playerZ = 0.0;
    private static volatile double lastDirtyX = Double.NaN;
    private static volatile double lastDirtyY = Double.NaN;
    private static volatile double lastDirtyZ = Double.NaN;
    private static volatile int lastDirtyLevel = 0;
    private static volatile long lastDirtyMs = 0L;

    private ObsidianDynamicLights() {}

    public static boolean isLambLoaded() {
        return LAMB_LOADED;
    }

    public static boolean isFallbackActive() {
        return !LAMB_LOADED && activeLightLevel > 0 && ObsidianHudConfig.isDynamicLightsEnabled();
    }

    public static void tick(Minecraft mc) {
        boolean enabled = ObsidianHudConfig.isDynamicLightsEnabled();
        String mode = ObsidianHudConfig.getDynamicLightsMode();

        if (LAMB_LOADED) {
            if (!lambSyncAttempted || enabled != lastSyncedEnabled || !mode.equals(lastSyncedMode)) {
                lambSyncAttempted = true;
                lastSyncedEnabled = enabled;
                lastSyncedMode = mode;
                syncLambDynamicLights(enabled ? mode : "off");
            }
            activeLightLevel = 0;
            return;
        }

        if (mc == null || mc.player == null || mc.level == null || !enabled) {
            if (lastDirtyLevel > 0 && mc != null && mc.level != null && !Double.isNaN(lastDirtyX)) {
                markDirtyAround(mc, lastDirtyX, lastDirtyY, lastDirtyZ);
                lastDirtyLevel = 0;
                lastDirtyX = Double.NaN;
            }
            activeLightLevel = 0;
            return;
        }

        boolean waterSensitive = ObsidianHudConfig.isDynamicLightsWaterSensitive();
        boolean submerged = mc.player.isUnderWater();

        int mainLv = itemLightEmission(mc.player.getMainHandItem(), waterSensitive, submerged);
        int offLv = itemLightEmission(mc.player.getOffhandItem(), waterSensitive, submerged);
        int fireLv = mc.player.isOnFire() ? 15 : 0;
        int nextLevel = Math.max(fireLv, Math.max(mainLv, offLv));

        double px = mc.player.getX();
        double py = mc.player.getY();
        double pz = mc.player.getZ();

        activeLightLevel = nextLevel;
        playerX = px;
        playerY = py;
        playerZ = pz;

        long now = System.currentTimeMillis();
        boolean levelChanged = nextLevel != lastDirtyLevel;
        boolean movedEnough = Double.isNaN(lastDirtyX)
                || distSq(px, py, pz, lastDirtyX, lastDirtyY, lastDirtyZ) >= 0.75 * 0.75;

        if ((levelChanged || (nextLevel > 0 && movedEnough)) && (now - lastDirtyMs) >= 100L) {
            if (lastDirtyLevel > 0 && !Double.isNaN(lastDirtyX)) {
                markDirtyAround(mc, lastDirtyX, lastDirtyY, lastDirtyZ);
            }
            if (nextLevel > 0) {
                markDirtyAround(mc, px, py, pz);
            }
            lastDirtyX = px;
            lastDirtyY = py;
            lastDirtyZ = pz;
            lastDirtyLevel = nextLevel;
            lastDirtyMs = now;
        }
    }

    public static int computeDynamicBlockLight(BlockPos pos) {
        int lv = activeLightLevel;
        if (LAMB_LOADED || lv <= 0 || pos == null || !ObsidianHudConfig.isDynamicLightsEnabled()) return 0;

        double dx = (pos.getX() + 0.5) - playerX;
        double dy = (pos.getY() + 0.5) - (playerY + 1.1);
        double dz = (pos.getZ() + 0.5) - playerZ;
        double dSq = dx * dx + dy * dy + dz * dz;
        if (dSq >= (double) lv * lv) return 0;

        int out = (int) Math.floor(lv - Math.sqrt(dSq));
        return Math.max(0, Math.min(15, out));
    }

    private static int itemLightEmission(ItemStack stack, boolean waterSensitive, boolean submerged) {
        if (stack == null || stack.isEmpty()) return 0;
        Item item = stack.getItem();
        if (item == null) return 0;

        if (waterSensitive && submerged) {
            if (item == Items.TORCH || item == Items.SOUL_TORCH || item == Items.REDSTONE_TORCH
                    || item == Items.CAMPFIRE || item == Items.SOUL_CAMPFIRE) {
                return 0;
            }
        }

        if (item == Items.LAVA_BUCKET || item == Items.LANTERN || item == Items.GLOWSTONE
                || item == Items.SEA_LANTERN || item == Items.SHROOMLIGHT || item == Items.JACK_O_LANTERN
                || item == Items.CAMPFIRE || item == Items.BEACON || item == Items.CONDUIT
                || item == Items.OCHRE_FROGLIGHT || item == Items.VERDANT_FROGLIGHT
                || item == Items.PEARLESCENT_FROGLIGHT) {
            return 15;
        }
        if (item == Items.TORCH || item == Items.END_ROD || item == Items.GLOWSTONE_DUST) return 14;
        if (item == Items.GLOW_BERRIES || item == Items.NETHER_STAR) return 12;
        if (item == Items.BLAZE_ROD || item == Items.SPECTRAL_ARROW || item == Items.SOUL_TORCH
                || item == Items.SOUL_LANTERN || item == Items.SOUL_CAMPFIRE) {
            return 10;
        }
        if (item == Items.GLOW_INK_SAC) return 9;
        if (item == Items.BLAZE_POWDER || item == Items.ENCHANTED_GOLDEN_APPLE) return 8;
        if (item == Items.REDSTONE_TORCH) return 7;

        try {
            Block b = Block.byItem(item);
            if (b != null && b != Blocks.AIR) {
                int em = b.defaultBlockState().getLightEmission();
                if (em > 0) return Math.min(15, em);
            }
        } catch (Throwable ignored) {}
        return 0;
    }

    private static void markDirtyAround(Minecraft mc, double x, double y, double z) {
        if (mc == null || mc.level == null) return;
        int cx = ((int) Math.floor(x)) >> 4;
        int cy = ((int) Math.floor(y)) >> 4;
        int cz = ((int) Math.floor(z)) >> 4;
        try {
            mc.level.setSectionRangeDirty(cx - 1, cy - 1, cz - 1, cx + 1, cy + 1, cz + 1);
        } catch (Throwable ignored) {}
    }

    private static double distSq(double x0, double y0, double z0, double x1, double y1, double z1) {
        double dx = x0 - x1;
        double dy = y0 - y1;
        double dz = z0 - z1;
        return dx * dx + dy * dy + dz * dz;
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static void syncLambDynamicLights(String rawMode) {
        if (!lambSyncSupported) return;
        try {
            String enumName = switch (rawMode == null ? "fancy" : rawMode.trim().toLowerCase(Locale.ROOT)) {
                case "off" -> "OFF";
                case "fastest" -> "FASTEST";
                case "fast" -> "FAST";
                default -> "FANCY";
            };
            Class<?> modCls = Class.forName("dev.lambdaurora.lambdynlights.LambDynLights");
            Method getMod = modCls.getMethod("get");
            Object modInstance = getMod.invoke(null);
            if (modInstance == null) return;
            Object config = modCls.getField("config").get(modInstance);
            if (config == null) return;
            Class<? extends Enum> modeCls = (Class<? extends Enum>) Class.forName("dev.lambdaurora.lambdynlights.DynamicLightsMode");
            Object modeVal = Enum.valueOf(modeCls, enumName);
            Method setMode = config.getClass().getMethod("setDynamicLightsMode", modeCls);
            setMode.invoke(config, modeVal);
        } catch (Throwable ignored) {
            lambSyncSupported = false;
        }
    }
}
