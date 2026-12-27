package com.obsidian.social.hud;

import com.obsidian.social.ui.ObsidianThemeRenderer;
import com.obsidian.social.ui.ObsidianUiFont;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.core.BlockPos;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

import java.awt.Color;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.List;

public final class ObsidianHudRenderer {
    private static final DateTimeFormatter CLOCK_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static String[] cachedCoordLines = new String[]{"X: 0  Y: 64  Z: 0 (N)", "Bioma: plains"};
    private static int lastCoordX = Integer.MIN_VALUE;
    private static int lastCoordY = Integer.MIN_VALUE;
    private static int lastCoordZ = Integer.MIN_VALUE;
    private static int lastCoordOctant = -1;
    private static long lastBiomeQueryMs = 0L;
    private static String cachedBiomeName = "overworld";
    private static long lastAuxMetricsMs = 0L;
    private static int cachedPingMs = 0;
    private static int cachedMemPct = 25;
    private static String cachedClockStr = "";

    // Per-frame allocation-free HUD caches (refreshed only when values change)
    private static final int[] MEASURE_SCRATCH = new int[2];
    private static long chromaCacheMs = -1L;
    private static int chromaCacheRgb = 0xA855F7;
    private static Font metricCacheFont = null;
    private static boolean metricCacheModernFont = true;
    private static boolean armorCacheModernFont = true;
    private static boolean potionCacheModernFont = true;
    private static int lastFpsTextValue = Integer.MIN_VALUE;
    private static String fpsTextCache = "240 FPS";
    private static int fpsTextWidth = 0;
    private static int lastPingTextValue = Integer.MIN_VALUE;
    private static String pingTextCache = "0 ms";
    private static int pingTextWidth = 0;
    private static int lastLeftCpsCache = Integer.MIN_VALUE;
    private static int lastRightCpsCache = Integer.MIN_VALUE;
    private static String cpsTextCache = "0 | 0 CPS";
    private static int cpsTextWidth = 0;
    private static int lastBpsCentiCache = Integer.MIN_VALUE;
    private static String bpsTextCache = "0.00 b/s";
    private static int bpsTextWidth = 0;
    private static boolean lastSprintCacheInit = false;
    private static boolean lastSprintToggledCache = false;
    private static String sprintTextCache = "Walking";
    private static int sprintTextWidth = 0;
    private static int lastRamPctCache = Integer.MIN_VALUE;
    private static String ramTextCache = "RAM 25%";
    private static int ramTextWidth = 0;
    private static String lastClockTextCache = "";
    private static int clockTextWidth = 0;
    private static String lastServerTextCache = "";
    private static int serverTextWidth = 0;
    private static int lastReachCentiCache = Integer.MIN_VALUE;
    private static String reachTextCache = "0.00 blocks";
    private static int reachTextWidth = 0;
    private static int lastComboCountCache = Integer.MIN_VALUE;
    private static String comboTextCache = "0 Combo";
    private static int comboTextWidth = 0;
    private static String[] lastMeasuredCoordLines = null;
    private static int coordLinesMaxWidth = 0;
    private static boolean potionCacheValid = false;
    private static long potionCacheMs = 0L;
    private static boolean potionCachePreview = false;
    private static List<String> potionLinesCache = Collections.emptyList();
    private static int potionMaxWidth = 76;
    private static boolean armorCacheValid = false;
    private static long armorCacheMs = 0L;
    private static boolean armorCachePreview = false;
    private static final ItemStack[] armorRowsCache = new ItemStack[6];
    private static int armorRowCount = 0;
    private static final String[] armorTextCache = new String[6];
    private static final int[] armorWidthCache = new int[6];
    private static final int[] armorColorCache = new int[6];
    private static int armorMaxNumWidth = 12;

    public static final class WidgetBounds {
        public final ObsidianHudConfig.WidgetConfig config;
        public final int x;
        public final int y;
        public final int width;
        public final int height;

        public WidgetBounds(ObsidianHudConfig.WidgetConfig config, int x, int y, int width, int height) {
            this.config = config;
            this.x = x;
            this.y = y;
            this.width = width;
            this.height = height;
        }
    }

    private ObsidianHudRenderer() {}

    public static int getChromaColor() {
        long now = System.currentTimeMillis();
        if (chromaCacheMs >= 0L && (now == chromaCacheMs || now - chromaCacheMs < 16L)) {
            return chromaCacheRgb;
        }
        chromaCacheMs = now;
        float hue = (now % 4000L) / 4000.0f;
        chromaCacheRgb = Color.HSBtoRGB(hue, 0.78f, 1.0f) & 0xFFFFFF;
        return chromaCacheRgb;
    }

    private static String getFpsText(Minecraft mc) {
        int fps = mc != null ? mc.getFps() : 240;
        if (fps != lastFpsTextValue) {
            lastFpsTextValue = fps;
            fpsTextCache = fps + " FPS";
            fpsTextWidth = 0;
        }
        return fpsTextCache;
    }

    private static int getFpsTextWidth(Font font, Minecraft mc) {
        getFpsText(mc);
        ensureMetricFont(font);
        if (fpsTextWidth == 0) {
            fpsTextWidth = ObsidianUiFont.width(font, fpsTextCache);
        }
        return fpsTextWidth;
    }

    private static String getPingText(Minecraft mc) {
        int ping = getPingMs(mc);
        if (ping != lastPingTextValue) {
            lastPingTextValue = ping;
            pingTextCache = ping + " ms";
            pingTextWidth = 0;
        }
        return pingTextCache;
    }

    private static int getPingTextWidth(Font font, Minecraft mc) {
        getPingText(mc);
        ensureMetricFont(font);
        if (pingTextWidth == 0) {
            pingTextWidth = ObsidianUiFont.width(font, pingTextCache);
        }
        return pingTextWidth;
    }

    private static void ensureMetricFont(Font font) {
        boolean modern = ObsidianUiFont.isModern();
        if (metricCacheFont != font || metricCacheModernFont != modern) {
            metricCacheFont = font;
            metricCacheModernFont = modern;
            fpsTextWidth = 0;
            pingTextWidth = 0;
            cpsTextWidth = 0;
            bpsTextWidth = 0;
            sprintTextWidth = 0;
            ramTextWidth = 0;
            clockTextWidth = 0;
            serverTextWidth = 0;
            reachTextWidth = 0;
            comboTextWidth = 0;
            coordLinesMaxWidth = 0;
            lastMeasuredCoordLines = null;
        }
    }

    private static String getCpsText() {
        int l = ObsidianInputTracker.getLeftCps();
        int r = ObsidianInputTracker.getRightCps();
        if (l != lastLeftCpsCache || r != lastRightCpsCache) {
            lastLeftCpsCache = l;
            lastRightCpsCache = r;
            cpsTextCache = l + " | " + r + " CPS";
            cpsTextWidth = 0;
        }
        return cpsTextCache;
    }

    private static int getCpsTextWidth(Font font) {
        getCpsText();
        ensureMetricFont(font);
        if (cpsTextWidth == 0) cpsTextWidth = ObsidianUiFont.width(font, cpsTextCache);
        return cpsTextWidth;
    }

    private static String getBpsText(Minecraft mc) {
        double bps = mc != null && mc.player != null ? ObsidianInputTracker.updateAndGetBps(mc.player) : 0.0;
        int centi = (int) Math.round(bps * 100.0);
        if (centi != lastBpsCentiCache) {
            lastBpsCentiCache = centi;
            bpsTextCache = String.format("%.2f b/s", centi / 100.0);
            bpsTextWidth = 0;
        }
        return bpsTextCache;
    }

    private static int getBpsTextWidth(Font font, Minecraft mc) {
        getBpsText(mc);
        ensureMetricFont(font);
        if (bpsTextWidth == 0) bpsTextWidth = ObsidianUiFont.width(font, bpsTextCache);
        return bpsTextWidth;
    }

    private static String getSprintText() {
        boolean on = ObsidianInputTracker.isSprintToggled();
        if (!lastSprintCacheInit || on != lastSprintToggledCache) {
            lastSprintCacheInit = true;
            lastSprintToggledCache = on;
            sprintTextCache = on ? "Sprinting (Toggled)" : "Walking";
            sprintTextWidth = 0;
        }
        return sprintTextCache;
    }

    private static int getSprintTextWidth(Font font) {
        getSprintText();
        ensureMetricFont(font);
        if (sprintTextWidth == 0) sprintTextWidth = ObsidianUiFont.width(font, sprintTextCache);
        return sprintTextWidth;
    }

    private static String getRamText() {
        int pct = getUsedMemoryPct();
        if (pct != lastRamPctCache) {
            lastRamPctCache = pct;
            ramTextCache = "RAM " + pct + "%";
            ramTextWidth = 0;
        }
        return ramTextCache;
    }

    private static int getRamTextWidth(Font font) {
        getRamText();
        ensureMetricFont(font);
        if (ramTextWidth == 0) ramTextWidth = ObsidianUiFont.width(font, ramTextCache);
        return ramTextWidth;
    }

    private static int getClockTextWidth(Font font) {
        String txt = getCachedClockTimerText();
        ensureMetricFont(font);
        if (!txt.equals(lastClockTextCache) || clockTextWidth == 0) {
            lastClockTextCache = txt;
            clockTextWidth = ObsidianUiFont.width(font, txt);
        }
        return clockTextWidth;
    }

    private static String getServerText(Minecraft mc) {
        ServerData srv = mc != null ? mc.getCurrentServer() : null;
        return srv != null && srv.ip != null ? srv.ip : "Singleplayer";
    }

    private static int getServerTextWidth(Font font, Minecraft mc) {
        String txt = getServerText(mc);
        ensureMetricFont(font);
        if (!txt.equals(lastServerTextCache) || serverTextWidth == 0) {
            lastServerTextCache = txt;
            serverTextWidth = ObsidianUiFont.width(font, txt);
        }
        return serverTextWidth;
    }

    private static String getReachText() {
        double reach = ObsidianInputTracker.getLastReachBlocks();
        int centi = (int) Math.round(reach * 100.0);
        if (centi != lastReachCentiCache) {
            lastReachCentiCache = centi;
            reachTextCache = String.format("%.2f blocks", centi / 100.0);
            reachTextWidth = 0;
        }
        return reachTextCache;
    }

    private static int getReachTextWidth(Font font) {
        getReachText();
        ensureMetricFont(font);
        if (reachTextWidth == 0) reachTextWidth = ObsidianUiFont.width(font, reachTextCache);
        return reachTextWidth;
    }

    private static String getComboText() {
        int combo = ObsidianInputTracker.getComboCount();
        if (combo != lastComboCountCache) {
            lastComboCountCache = combo;
            comboTextCache = combo + " Combo";
            comboTextWidth = 0;
        }
        return comboTextCache;
    }

    private static int getComboTextWidth(Font font) {
        getComboText();
        ensureMetricFont(font);
        if (comboTextWidth == 0) comboTextWidth = ObsidianUiFont.width(font, comboTextCache);
        return comboTextWidth;
    }

    private static int getCoordLinesMaxWidth(Font font, Minecraft mc) {
        String[] lines = buildCoordLines(mc);
        ensureMetricFont(font);
        if (lines != lastMeasuredCoordLines || coordLinesMaxWidth == 0) {
            lastMeasuredCoordLines = lines;
            coordLinesMaxWidth = Math.max(ObsidianUiFont.width(font, lines[0]), ObsidianUiFont.width(font, lines[1]));
        }
        return coordLinesMaxWidth;
    }

    private static void refreshArmorCache(Minecraft mc, Font font, boolean preview, long now) {
        boolean modern = ObsidianUiFont.isModern();
        if (armorCacheValid && armorCachePreview == preview && armorCacheModernFont == modern && now - armorCacheMs < 180L) return;
        armorCacheValid = true;
        armorCachePreview = preview;
        armorCacheModernFont = modern;
        armorCacheMs = now;
        int count = 0;
        if (mc != null && mc.player != null) {
            EquipmentSlot[] slots = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};
            for (EquipmentSlot slot : slots) {
                ItemStack st = mc.player.getItemBySlot(slot);
                if (st != null && !st.isEmpty() && count < armorRowsCache.length) {
                    armorRowsCache[count++] = st;
                }
            }
            ItemStack main = mc.player.getMainHandItem();
            if (main != null && !main.isEmpty() && main.isDamageableItem() && count < armorRowsCache.length) {
                armorRowsCache[count++] = main;
            }
            ItemStack off = mc.player.getOffhandItem();
            if (off != null && !off.isEmpty() && off.isDamageableItem() && count < armorRowsCache.length) {
                armorRowsCache[count++] = off;
            }
        }
        if (count == 0 && preview) {
            armorRowsCache[count++] = new ItemStack(Items.DIAMOND_HELMET);
            armorRowsCache[count++] = new ItemStack(Items.DIAMOND_CHESTPLATE);
            armorRowsCache[count++] = new ItemStack(Items.DIAMOND_LEGGINGS);
            armorRowsCache[count++] = new ItemStack(Items.DIAMOND_BOOTS);
            armorRowsCache[count++] = new ItemStack(Items.DIAMOND_PICKAXE);
        }
        armorRowCount = count;
        int maxNumW = 12;
        for (int i = 0; i < count; i++) {
            ItemStack stack = armorRowsCache[i];
            String txt = getDurabilityPointsText(stack);
            armorTextCache[i] = txt;
            if (!txt.isEmpty()) {
                int tw = ObsidianUiFont.width(font, txt);
                armorWidthCache[i] = tw;
                if (tw > maxNumW) maxNumW = tw;
                int max = Math.max(1, stack.getMaxDamage());
                int rem = Math.max(0, max - stack.getDamageValue());
                float ratio = rem / (float) max;
                armorColorCache[i] = ratio < 0.07f ? 0xFFF43F5E : (ratio < 0.15f ? 0xFFFACC15 : 0xFFFFFFFF);
            } else {
                armorWidthCache[i] = 0;
                armorColorCache[i] = 0xFFFFFFFF;
            }
        }
        for (int i = count; i < armorRowsCache.length; i++) {
            armorRowsCache[i] = null;
            armorTextCache[i] = "";
            armorWidthCache[i] = 0;
        }
        armorMaxNumWidth = maxNumW;
    }

    private static void refreshPotionCache(Minecraft mc, Font font, boolean preview, long now) {
        boolean modern = ObsidianUiFont.isModern();
        if (potionCacheValid && potionCachePreview == preview && potionCacheModernFont == modern && now - potionCacheMs < 200L) return;
        potionCacheValid = true;
        potionCachePreview = preview;
        potionCacheModernFont = modern;
        potionCacheMs = now;
        List<String> lines = new ArrayList<>(4);
        if (mc != null && mc.player != null) {
            Collection<MobEffectInstance> effects = mc.player.getActiveEffects();
            for (MobEffectInstance inst : effects) {
                String name = inst.getEffect().value().getDisplayName().getString();
                int amp = inst.getAmplifier() + 1;
                int sec = Math.max(0, inst.getDuration() / 20);
                lines.add(String.format("%s %d  %d:%02d", name, amp, sec / 60, sec % 60));
            }
        }
        if (lines.isEmpty() && preview) {
            lines.add("Velocita 2  02:14");
            lines.add("Forza 2  01:42");
        }
        int maxW = 76;
        for (String l : lines) {
            int w = ObsidianUiFont.width(font, l) + 10;
            if (w > maxW) maxW = w;
        }
        potionLinesCache = lines;
        potionMaxWidth = maxW;
    }

    public static void renderHud(GuiGraphicsExtractor g) {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        // Apply real ToggleSprint while playing
        if (mc.player != null && mc.gui.screen() == null && ObsidianHudConfig.isEnabled("togglesprint-sneak")) {
            if (ObsidianInputTracker.isSprintToggled() && mc.options != null && mc.options.keyUp.isDown() && !mc.player.isShiftKeyDown()) {
                mc.player.setSprinting(true);
            }
        }

        // Only draw HUD during active gameplay (never cover pause/inventory/HUD editor screens)
        if (mc.gui.screen() != null) return;

        renderAllWidgets(g, mc, false);
    }

    public static List<WidgetBounds> renderAllWidgets(GuiGraphicsExtractor g, Minecraft mc, boolean editorPreview) {
        Font font = mc.font;
        int screenW = g.guiWidth();
        int screenH = g.guiHeight();
        List<WidgetBounds> boundsList = editorPreview ? new ArrayList<>() : Collections.emptyList();
        final int[] size = MEASURE_SCRATCH;

        for (ObsidianHudConfig.WidgetConfig cfg : ObsidianHudConfig.getWidgetsDirect()) {
            if (!editorPreview && !cfg.enabled) continue;

            if ("minimap-xaero".equals(cfg.id)) {
                boolean useBuiltIn = !ObsidianHudConfig.isXaeroLoaded() || "obsidian".equalsIgnoreCase(cfg.minimapEngine);
                if (!editorPreview && (!useBuiltIn || ObsidianMinimapRenderer.isEnlarged())) continue;
            }

            measureWidget(cfg, font, mc, editorPreview, size);
            int rawW = size[0];
            int rawH = size[1];
            if (rawW <= 0 || rawH <= 0) continue;
            double scale = cfg.scale;
            int scaledW = Math.max(8, (int) Math.round(rawW * scale));
            int scaledH = Math.max(8, (int) Math.round(rawH * scale));

            int px = Math.max(2, Math.min(screenW - scaledW - 2, (int) Math.round((cfg.xPercent / 100.0) * screenW)));
            int py = Math.max(2, Math.min(screenH - scaledH - 2, (int) Math.round((cfg.yPercent / 100.0) * screenH)));

            if (editorPreview) boundsList.add(new WidgetBounds(cfg, px, py, scaledW, scaledH));

            if (!cfg.enabled && editorPreview) {
                continue;
            }

            g.pose().pushMatrix();
            g.pose().translate((float) px, (float) py);
            g.pose().scale((float) scale, (float) scale);

            drawWidgetInternal(g, font, mc, cfg, rawW, rawH, editorPreview);

            g.pose().popMatrix();
        }

        return boundsList;
    }

    private static int resolveAccentColor(ObsidianHudConfig.WidgetConfig cfg) {
        return 0xFF000000 | (cfg.chroma ? getChromaColor() : cfg.colorRgb);
    }

    private static void drawGlassPanel(GuiGraphicsExtractor g, int w, int h, int bgAlpha, int borderColor, boolean borderEnabled) {
        if (w < 4 || h < 4) return;
        int alpha = Math.max(0, Math.min(255, bgAlpha));
        if (alpha <= 5 && !borderEnabled) return;
        if (alpha > 5) {
            // Crisp single-fill Lunar Client matte translucent box (much faster than 9-slice/3-blit textures)
            g.fill(0, 0, w, h, (Math.min(185, alpha) << 24) | 0x0B0D14);
        }
        if (borderEnabled) {
            g.outline(0, 0, w, h, borderColor);
        }
    }

    private static void drawPillBox(GuiGraphicsExtractor g, Font font, ObsidianHudConfig.WidgetConfig cfg, String text, int textColor, int w, int h) {
        int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
        int border = cfg.chroma ? (0x99000000 | getChromaColor()) : 0x33FFFFFF;
        drawGlassPanel(g, w, h, bgAlpha, border, cfg.borderEnabled);
        ObsidianUiFont.text(g, font, text, 5, 4, textColor, cfg.textShadow);
    }

    private static void measureWidget(ObsidianHudConfig.WidgetConfig cfg, Font font, Minecraft mc, boolean preview, int[] out) {
        long now = System.currentTimeMillis();
        switch (cfg.id) {
            case "fps-counter": {
                out[0] = getFpsTextWidth(font, mc) + 10;
                out[1] = 16;
                return;
            }
            case "cps-counter": {
                out[0] = getCpsTextWidth(font) + 10;
                out[1] = 16;
                return;
            }
            case "ping-display": {
                out[0] = getPingTextWidth(font, mc) + 10;
                out[1] = 16;
                return;
            }
            case "speedometer-bps": {
                out[0] = getBpsTextWidth(font, mc) + 10;
                out[1] = 16;
                return;
            }
            case "togglesprint-sneak": {
                out[0] = getSprintTextWidth(font) + 10;
                out[1] = 16;
                return;
            }
            case "memory-usage-bar": {
                out[0] = Math.max(82, getRamTextWidth(font) + 10);
                out[1] = 19;
                return;
            }
            case "clock-session-timer": {
                out[0] = getClockTextWidth(font) + 10;
                out[1] = 16;
                return;
            }
            case "server-ip-display": {
                out[0] = getServerTextWidth(font, mc) + 10;
                out[1] = 16;
                return;
            }
            case "reach-display": {
                out[0] = getReachTextWidth(font) + 10;
                out[1] = 16;
                return;
            }
            case "combo-counter": {
                out[0] = getComboTextWidth(font) + 10;
                out[1] = 16;
                return;
            }
            case "coordinates-hud": {
                out[0] = getCoordLinesMaxWidth(font, mc) + 10;
                out[1] = 27;
                return;
            }
            case "keystrokes":
                out[0] = 82;
                out[1] = 74;
                return;
            case "armor-status": {
                refreshArmorCache(mc, font, preview, now);
                if (armorRowCount == 0) {
                    out[0] = 0;
                    out[1] = 0;
                    return;
                }
                out[0] = armorMaxNumWidth + 22;
                out[1] = armorRowCount * 17;
                return;
            }
            case "potion-effects": {
                refreshPotionCache(mc, font, preview, now);
                out[0] = potionMaxWidth;
                out[1] = Math.max(18, potionLinesCache.size() * 11 + 6);
                return;
            }
            case "minimap-xaero":
                out[0] = ObsidianMinimapRenderer.getTotalWidth();
                out[1] = ObsidianMinimapRenderer.getTotalHeight(cfg.minimapCoords);
                return;
            default:
                out[0] = 64;
                out[1] = 16;
        }
    }

    private static void drawWidgetInternal(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg, int w, int h, boolean preview) {
        switch (cfg.id) {
            case "fps-counter": {
                int fps = mc.getFps();
                int col = cfg.chroma
                        ? resolveAccentColor(cfg)
                        : (fps >= 120 ? 0xFF10B981 : fps >= 60 ? 0xFFF59E0B : 0xFFF43F5E);
                drawPillBox(g, font, cfg, getFpsText(mc), col, w, h);
                break;
            }
            case "cps-counter": {
                drawPillBox(g, font, cfg, getCpsText(), resolveAccentColor(cfg), w, h);
                break;
            }
            case "ping-display": {
                int ping = getPingMs(mc);
                int col = cfg.chroma
                        ? resolveAccentColor(cfg)
                        : (ping <= 60 ? 0xFF10B981 : ping <= 130 ? 0xFFF59E0B : 0xFFF43F5E);
                drawPillBox(g, font, cfg, getPingText(mc), col, w, h);
                break;
            }
            case "speedometer-bps": {
                drawPillBox(g, font, cfg, getBpsText(mc), resolveAccentColor(cfg), w, h);
                break;
            }
            case "togglesprint-sneak": {
                drawPillBox(g, font, cfg, getSprintText(), resolveAccentColor(cfg), w, h);
                break;
            }
            case "memory-usage-bar": {
                int pct = getUsedMemoryPct();
                int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
                drawGlassPanel(g, w, h, bgAlpha, 0x66A855F7, cfg.borderEnabled);
                ObsidianUiFont.text(g, font, getRamText(), 5, 3, resolveAccentColor(cfg), cfg.textShadow);
                g.fill(5, 13, w - 5, 16, 0x38E9D5FF);
                int barFill = (int) Math.round(((w - 10) * pct) / 100.0);
                g.fill(5, 13, 5 + barFill, 16, pct > 85 ? 0xFFF43F5E : 0xFFC084FC);
                break;
            }
            case "clock-session-timer": {
                drawPillBox(g, font, cfg, getCachedClockTimerText(), resolveAccentColor(cfg), w, h);
                break;
            }
            case "server-ip-display": {
                drawPillBox(g, font, cfg, getServerText(mc), resolveAccentColor(cfg), w, h);
                break;
            }
            case "reach-display": {
                drawPillBox(g, font, cfg, getReachText(), resolveAccentColor(cfg), w, h);
                break;
            }
            case "combo-counter": {
                drawPillBox(g, font, cfg, getComboText(), resolveAccentColor(cfg), w, h);
                break;
            }
            case "coordinates-hud": {
                String[] lines = buildCoordLines(mc);
                int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
                drawGlassPanel(g, w, h, bgAlpha, 0x66A855F7, cfg.borderEnabled);
                ObsidianUiFont.text(g, font, lines[0], 5, 4, resolveAccentColor(cfg), cfg.textShadow);
                ObsidianUiFont.text(g, font, lines[1], 5, 15, 0xFFCBD5E1, cfg.textShadow);
                break;
            }
            case "keystrokes": {
                drawKeystrokes(g, font, mc, cfg);
                break;
            }
            case "armor-status": {
                drawArmorStatus(g, font, mc, cfg, w, h, preview);
                break;
            }
            case "potion-effects": {
                refreshPotionCache(mc, font, preview, System.currentTimeMillis());
                int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
                drawGlassPanel(g, w, h, bgAlpha, 0x66A855F7, cfg.borderEnabled);
                int y = 4;
                for (String l : potionLinesCache) {
                    ObsidianUiFont.text(g, font, l, 5, y, resolveAccentColor(cfg), cfg.textShadow);
                    y += 11;
                }
                break;
            }
            case "minimap-xaero": {
                ObsidianMinimapRenderer.render(g, font, mc, cfg);
                break;
            }
            default:
                break;
        }
    }

    private static void drawKeystrokes(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg) {
        int accent = resolveAccentColor(cfg);
        boolean wDown = mc.options.keyUp.isDown();
        boolean aDown = mc.options.keyLeft.isDown();
        boolean sDown = mc.options.keyDown.isDown();
        boolean dDown = mc.options.keyRight.isDown();
        boolean spaceDown = mc.options.keyJump.isDown();
        boolean lmbDown = ObsidianInputTracker.isLeftPressed();
        boolean rmbDown = ObsidianInputTracker.isRightPressed();

        drawKeyCell(g, font, "W", 28, 0, 26, 20, wDown, accent, cfg);
        drawKeyCell(g, font, "A", 0, 22, 26, 20, aDown, accent, cfg);
        drawKeyCell(g, font, "S", 28, 22, 26, 20, sDown, accent, cfg);
        drawKeyCell(g, font, "D", 56, 22, 26, 20, dDown, accent, cfg);

        drawKeyCell(g, font, "LMB", 0, 44, 40, 16, lmbDown, accent, cfg);
        drawKeyCell(g, font, "RMB", 42, 44, 40, 16, rmbDown, accent, cfg);
        drawKeyCell(g, font, "----", 0, 62, 82, 12, spaceDown, accent, cfg);
    }

    private static void drawKeyCell(
            GuiGraphicsExtractor g, Font font, String label,
            int x, int y, int w, int h,
            boolean active, int accent, ObsidianHudConfig.WidgetConfig cfg
    ) {
        int alpha = Math.max(70, Math.min(200, (int) Math.round(cfg.bgOpacity * 255.0)));
        int bg = active ? 0xD8FFFFFF : ((alpha << 24) | 0x0B0D14);
        g.fill(x, y, x + w, y + h, bg);
        if (cfg.borderEnabled) {
            int bc = active ? 0xFFFFFFFF : (cfg.chroma ? (0x88000000 | (accent & 0xFFFFFF)) : 0x33FFFFFF);
            g.outline(x, y, w, h, bc);
        }
        int textCol = active ? 0xFF0B0D14 : 0xFFFFFFFF;
        if ("----".equals(label)) {
            g.fill(x + 18, y + h / 2 - 1, x + w - 18, y + h / 2 + 1, textCol);
            return;
        }
        int tw = ObsidianUiFont.width(font, label);
        ObsidianUiFont.text(g, font, label, x + (w - tw) / 2, y + (h - 9) / 2, textCol, !active && cfg.textShadow);
    }

    private static List<ItemStack> collectArmorAndToolRows(Minecraft mc, boolean preview) {
        List<ItemStack> rows = new ArrayList<>(6);
        if (mc != null && mc.player != null) {
            EquipmentSlot[] slots = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};
            for (EquipmentSlot slot : slots) {
                ItemStack st = mc.player.getItemBySlot(slot);
                if (st != null && !st.isEmpty()) rows.add(st);
            }
            ItemStack main = mc.player.getMainHandItem();
            if (main != null && !main.isEmpty() && main.isDamageableItem()) {
                rows.add(main);
            }
            ItemStack off = mc.player.getOffhandItem();
            if (off != null && !off.isEmpty() && off.isDamageableItem()) {
                rows.add(off);
            }
        }
        if (rows.isEmpty() && preview) {
            rows.add(new ItemStack(Items.DIAMOND_HELMET));
            rows.add(new ItemStack(Items.DIAMOND_CHESTPLATE));
            rows.add(new ItemStack(Items.DIAMOND_LEGGINGS));
            rows.add(new ItemStack(Items.DIAMOND_BOOTS));
            rows.add(new ItemStack(Items.DIAMOND_PICKAXE));
        }
        return rows;
    }

    private static String getDurabilityPointsText(ItemStack stack) {
        if (stack == null || stack.isEmpty() || !stack.isDamageableItem()) return "";
        return String.valueOf(Math.max(0, stack.getMaxDamage() - stack.getDamageValue()));
    }

    private static void drawArmorStatus(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg, int w, int h, boolean preview) {
        refreshArmorCache(mc, font, preview, System.currentTimeMillis());
        if (armorRowCount == 0) return;

        // Clean transparent Lunar Client bottom-right stack: right-aligned durability integer + 16x16 icon
        int iconX = w - 17;
        int y = 0;
        for (int i = 0; i < armorRowCount; i++) {
            ItemStack stack = armorRowsCache[i];
            String numText = armorTextCache[i];
            if (numText != null && !numText.isEmpty()) {
                int tx = iconX - 4 - armorWidthCache[i];
                ObsidianUiFont.text(g, font, numText, tx, y + 4, armorColorCache[i], true);
            }
            if (stack != null && !stack.isEmpty()) {
                g.item(stack, iconX, y);
            }
            y += 17;
        }
    }

    private static String[] buildCoordLines(Minecraft mc) {
        if (mc.player == null) {
            return cachedCoordLines;
        }
        int x = (int) Math.floor(mc.player.getX());
        int y = (int) Math.floor(mc.player.getY());
        int z = (int) Math.floor(mc.player.getZ());
        float norm = ((mc.player.getYRot() % 360.0f) + 360.0f) % 360.0f;
        int octant = Math.round(norm / 45.0f) % 8;
        long now = System.currentTimeMillis();
        if (x == lastCoordX && y == lastCoordY && z == lastCoordZ && octant == lastCoordOctant && (now - lastBiomeQueryMs) < 1000L) {
            return cachedCoordLines;
        }
        if ((x != lastCoordX || z != lastCoordZ || (now - lastBiomeQueryMs) >= 1000L) && mc.level != null) {
            lastBiomeQueryMs = now;
            try {
                String reg = mc.level.getBiome(x, y, z).getRegisteredName();
                int colon = reg.indexOf(':');
                cachedBiomeName = colon >= 0 ? reg.substring(colon + 1).replace('_', ' ') : reg;
            } catch (Exception ignored) {
            }
        }
        lastCoordX = x;
        lastCoordY = y;
        lastCoordZ = z;
        lastCoordOctant = octant;
        String[] dirs = {"S", "SW", "W", "NW", "N", "NE", "E", "SE"};
        cachedCoordLines = new String[]{
                "X: " + x + "  Y: " + y + "  Z: " + z + " (" + dirs[octant] + ")",
                "Bioma: " + cachedBiomeName
        };
        return cachedCoordLines;
    }

    private static List<String> buildPotionLines(Minecraft mc, boolean preview) {
        List<String> lines = new ArrayList<>();
        if (mc.player != null) {
            Collection<MobEffectInstance> effects = mc.player.getActiveEffects();
            for (MobEffectInstance inst : effects) {
                String name = inst.getEffect().value().getDisplayName().getString();
                int amp = inst.getAmplifier() + 1;
                int sec = Math.max(0, inst.getDuration() / 20);
                lines.add(String.format("%s %d  %d:%02d", name, amp, sec / 60, sec % 60));
            }
        }
        if (lines.isEmpty() && preview) {
            lines.add("Velocita 2  02:14");
            lines.add("Forza 2  01:42");
        }
        return lines;
    }

    private static String getCardinalDirection(float yaw) {
        float norm = ((yaw % 360.0f) + 360.0f) % 360.0f;
        String[] dirs = {"S", "SW", "W", "NW", "N", "NE", "E", "SE"};
        int idx = Math.round(norm / 45.0f) % 8;
        return dirs[idx];
    }

    private static void refreshAuxMetricsIfNeeded(Minecraft mc) {
        long now = System.currentTimeMillis();
        if (now - lastAuxMetricsMs < 350L && !cachedClockStr.isEmpty()) return;
        lastAuxMetricsMs = now;
        cachedClockStr = "[" + LocalTime.now().format(CLOCK_FMT) + " • " + ObsidianInputTracker.getSessionDurationFormatted() + "]";
        if (mc != null && mc.player != null) {
            ClientPacketListener conn = mc.getConnection();
            if (conn != null) {
                PlayerInfo info = conn.getPlayerInfo(mc.player.getUUID());
                cachedPingMs = info != null ? Math.max(0, info.getLatency()) : 0;
            } else {
                cachedPingMs = 0;
            }
        }
        Runtime rt = Runtime.getRuntime();
        long max = Math.max(1L, rt.maxMemory());
        long used = rt.totalMemory() - rt.freeMemory();
        cachedMemPct = (int) Math.max(1, Math.min(100, Math.round((used * 100.0) / max)));
    }

    private static String getCachedClockTimerText() {
        refreshAuxMetricsIfNeeded(Minecraft.getInstance());
        return cachedClockStr;
    }

    private static int getPingMs(Minecraft mc) {
        refreshAuxMetricsIfNeeded(mc);
        return cachedPingMs;
    }

    private static int getUsedMemoryPct() {
        refreshAuxMetricsIfNeeded(null);
        return cachedMemPct;
    }
}
