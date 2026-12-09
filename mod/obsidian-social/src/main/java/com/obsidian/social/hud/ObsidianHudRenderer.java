package com.obsidian.social.hud;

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

import java.awt.Color;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

public final class ObsidianHudRenderer {
    private static final DateTimeFormatter CLOCK_FMT = DateTimeFormatter.ofPattern("HH:mm");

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
        float hue = (System.currentTimeMillis() % 4000L) / 4000.0f;
        return Color.HSBtoRGB(hue, 0.78f, 1.0f) & 0xFFFFFF;
    }

    public static void renderHud(GuiGraphicsExtractor g) {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        ObsidianHudConfig.tickHotReload();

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
        List<WidgetBounds> boundsList = new ArrayList<>();

        for (ObsidianHudConfig.WidgetConfig cfg : ObsidianHudConfig.getAllWidgets()) {
            if (!editorPreview && !cfg.enabled) continue;

            if ("minimap-xaero".equals(cfg.id)) {
                boolean useBuiltIn = !ObsidianHudConfig.isXaeroLoaded() || "obsidian".equalsIgnoreCase(cfg.minimapEngine);
                if (!editorPreview && !useBuiltIn) continue;
            }

            int[] size = measureWidget(cfg, font, mc, editorPreview);
            int rawW = size[0];
            int rawH = size[1];
            double scale = cfg.scale;
            int scaledW = Math.max(8, (int) Math.round(rawW * scale));
            int scaledH = Math.max(8, (int) Math.round(rawH * scale));

            int px = Math.max(2, Math.min(screenW - scaledW - 2, (int) Math.round((cfg.xPercent / 100.0) * screenW)));
            int py = Math.max(2, Math.min(screenH - scaledH - 2, (int) Math.round((cfg.yPercent / 100.0) * screenH)));

            boundsList.add(new WidgetBounds(cfg, px, py, scaledW, scaledH));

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

    private static void drawPillBox(GuiGraphicsExtractor g, Font font, ObsidianHudConfig.WidgetConfig cfg, String text, int textColor, int w, int h) {
        int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
        if (bgAlpha > 0) {
            g.fill(0, 0, w, h, (bgAlpha << 24) | 0x090A0F);
        }
        if (cfg.borderEnabled) {
            int border = (cfg.chroma ? getChromaColor() : cfg.colorRgb);
            g.outline(0, 0, w, h, 0x55000000 | border);
        }
        g.text(font, text, 5, 4, textColor, cfg.textShadow);
    }

    private static int[] measureWidget(ObsidianHudConfig.WidgetConfig cfg, Font font, Minecraft mc, boolean preview) {
        switch (cfg.id) {
            case "fps-counter": {
                String txt = "[" + (mc != null ? mc.getFps() : 240) + " FPS]";
                return new int[]{font.width(txt) + 10, 16};
            }
            case "cps-counter": {
                String txt = "[" + ObsidianInputTracker.getLeftCps() + " | " + ObsidianInputTracker.getRightCps() + " CPS]";
                return new int[]{font.width(txt) + 10, 16};
            }
            case "ping-display": {
                String txt = "[" + getPingMs(mc) + " ms]";
                return new int[]{font.width(txt) + 10, 16};
            }
            case "speedometer-bps": {
                double bps = mc.player != null ? ObsidianInputTracker.updateAndGetBps(mc.player) : 0.0;
                String txt = String.format("[%.2f b/s]", bps);
                return new int[]{font.width(txt) + 10, 16};
            }
            case "togglesprint-sneak": {
                String txt = ObsidianInputTracker.isSprintToggled() ? "[Sprinting (Toggled)]" : "[Walking]";
                return new int[]{font.width(txt) + 10, 16};
            }
            case "memory-usage-bar": {
                String txt = "[RAM " + getUsedMemoryPct() + "%]";
                return new int[]{Math.max(82, font.width(txt) + 10), 19};
            }
            case "clock-session-timer": {
                String txt = "[" + LocalTime.now().format(CLOCK_FMT) + " • " + ObsidianInputTracker.getSessionDurationFormatted() + "]";
                return new int[]{font.width(txt) + 10, 16};
            }
            case "server-ip-display": {
                ServerData srv = mc.getCurrentServer();
                String txt = srv != null && srv.ip != null ? srv.ip : "Singleplayer";
                return new int[]{font.width(txt) + 10, 16};
            }
            case "coordinates-hud": {
                String[] lines = buildCoordLines(mc);
                int maxW = Math.max(font.width(lines[0]), font.width(lines[1]));
                return new int[]{maxW + 10, 27};
            }
            case "keystrokes":
                return new int[]{82, 74};
            case "armor-status":
                return new int[]{74, 72};
            case "potion-effects": {
                List<String> lines = buildPotionLines(mc, preview);
                int maxW = 76;
                for (String l : lines) maxW = Math.max(maxW, font.width(l) + 10);
                return new int[]{maxW, Math.max(18, lines.size() * 11 + 6)};
            }
            case "minimap-xaero":
                return new int[]{ObsidianMinimapRenderer.getTotalWidth(), ObsidianMinimapRenderer.getTotalHeight(cfg.minimapCoords)};
            default:
                return new int[]{64, 16};
        }
    }

    private static void drawWidgetInternal(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg, int w, int h, boolean preview) {
        switch (cfg.id) {
            case "fps-counter": {
                int fps = mc.getFps();
                int col = cfg.chroma
                        ? resolveAccentColor(cfg)
                        : (fps >= 120 ? 0xFF10B981 : fps >= 60 ? 0xFFF59E0B : 0xFFF43F5E);
                drawPillBox(g, font, cfg, "[" + fps + " FPS]", col, w, h);
                break;
            }
            case "cps-counter": {
                String txt = "[" + ObsidianInputTracker.getLeftCps() + " | " + ObsidianInputTracker.getRightCps() + " CPS]";
                drawPillBox(g, font, cfg, txt, resolveAccentColor(cfg), w, h);
                break;
            }
            case "ping-display": {
                int ping = getPingMs(mc);
                int col = cfg.chroma
                        ? resolveAccentColor(cfg)
                        : (ping <= 60 ? 0xFF10B981 : ping <= 130 ? 0xFFF59E0B : 0xFFF43F5E);
                drawPillBox(g, font, cfg, "[" + ping + " ms]", col, w, h);
                break;
            }
            case "speedometer-bps": {
                double bps = mc.player != null ? ObsidianInputTracker.updateAndGetBps(mc.player) : 0.0;
                drawPillBox(g, font, cfg, String.format("[%.2f b/s]", bps), resolveAccentColor(cfg), w, h);
                break;
            }
            case "togglesprint-sneak": {
                String txt = ObsidianInputTracker.isSprintToggled() ? "[Sprinting (Toggled)]" : "[Walking]";
                drawPillBox(g, font, cfg, txt, resolveAccentColor(cfg), w, h);
                break;
            }
            case "memory-usage-bar": {
                int pct = getUsedMemoryPct();
                int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
                if (bgAlpha > 0) g.fill(0, 0, w, h, (bgAlpha << 24) | 0x090A0F);
                if (cfg.borderEnabled) g.outline(0, 0, w, h, 0x557C3AED);
                g.text(font, "[RAM " + pct + "%]", 5, 3, resolveAccentColor(cfg), cfg.textShadow);
                g.fill(5, 13, w - 5, 16, 0x44FFFFFF);
                int barFill = (int) Math.round(((w - 10) * pct) / 100.0);
                g.fill(5, 13, 5 + barFill, 16, pct > 85 ? 0xFFF43F5E : 0xFF06B6D4);
                break;
            }
            case "clock-session-timer": {
                String txt = "[" + LocalTime.now().format(CLOCK_FMT) + " • " + ObsidianInputTracker.getSessionDurationFormatted() + "]";
                drawPillBox(g, font, cfg, txt, resolveAccentColor(cfg), w, h);
                break;
            }
            case "server-ip-display": {
                ServerData srv = mc.getCurrentServer();
                String txt = srv != null && srv.ip != null ? srv.ip : "Singleplayer";
                drawPillBox(g, font, cfg, txt, resolveAccentColor(cfg), w, h);
                break;
            }
            case "coordinates-hud": {
                String[] lines = buildCoordLines(mc);
                int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
                if (bgAlpha > 0) g.fill(0, 0, w, h, (bgAlpha << 24) | 0x090A0F);
                if (cfg.borderEnabled) g.outline(0, 0, w, h, 0x5506B6D4);
                g.text(font, lines[0], 5, 4, resolveAccentColor(cfg), cfg.textShadow);
                g.text(font, lines[1], 5, 15, 0xFF94A3B8, cfg.textShadow);
                break;
            }
            case "keystrokes": {
                drawKeystrokes(g, font, mc, cfg);
                break;
            }
            case "armor-status": {
                drawArmorStatus(g, font, mc, cfg, w, h);
                break;
            }
            case "potion-effects": {
                List<String> lines = buildPotionLines(mc, preview);
                int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
                if (bgAlpha > 0) g.fill(0, 0, w, h, (bgAlpha << 24) | 0x090A0F);
                if (cfg.borderEnabled) g.outline(0, 0, w, h, 0x55A855F7);
                int y = 4;
                for (String l : lines) {
                    g.text(font, l, 5, y, resolveAccentColor(cfg), cfg.textShadow);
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
        int bg = active ? ((0xAA << 24) | (accent & 0xFFFFFF)) : (((int) Math.round(cfg.bgOpacity * 255.0) << 24) | 0x090A0F);
        g.fill(x, y, x + w, y + h, bg);
        if (cfg.borderEnabled) {
            g.outline(x, y, w, h, active ? 0xFFFFFFFF : (0x44FFFFFF));
        }
        int textCol = active ? 0xFF090A0F : accent;
        int tw = font.width(label);
        g.text(font, label, x + (w - tw) / 2, y + (h - 8) / 2, textCol, !active && cfg.textShadow);
    }

    private static void drawArmorStatus(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg, int w, int h) {
        int bgAlpha = (int) Math.round(cfg.bgOpacity * 255.0);
        if (bgAlpha > 0) g.fill(0, 0, w, h, (bgAlpha << 24) | 0x090A0F);
        if (cfg.borderEnabled) g.outline(0, 0, w, h, 0x44F59E0B);

        EquipmentSlot[] slots = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};
        int y = 4;
        for (EquipmentSlot slot : slots) {
            ItemStack stack = mc.player != null ? mc.player.getItemBySlot(slot) : ItemStack.EMPTY;
            if (!stack.isEmpty()) {
                g.item(stack, 4, y);
                if (stack.isDamageableItem()) {
                    int max = Math.max(1, stack.getMaxDamage());
                    int pct = Math.max(0, Math.min(100, (int) Math.round(((max - stack.getDamageValue()) * 100.0) / max)));
                    int col = pct > 50 ? 0xFF10B981 : pct > 20 ? 0xFFF59E0B : 0xFFF43F5E;
                    g.text(font, pct + "%", 24, y + 4, col, cfg.textShadow);
                } else {
                    g.text(font, "100%", 24, y + 4, 0xFFE2E8F0, cfg.textShadow);
                }
            } else {
                g.text(font, "--", 24, y + 4, 0xFF64748B, false);
            }
            y += 17;
        }
    }

    private static String[] buildCoordLines(Minecraft mc) {
        if (mc.player == null) {
            return new String[]{"X: 0  Y: 64  Z: 0 (N)", "Bioma: plains"};
        }
        int x = (int) Math.floor(mc.player.getX());
        int y = (int) Math.floor(mc.player.getY());
        int z = (int) Math.floor(mc.player.getZ());
        String dir = getCardinalDirection(mc.player.getYRot());
        String biome = "overworld";
        if (mc.level != null) {
            try {
                BlockPos pos = mc.player.blockPosition();
                String reg = mc.level.getBiome(pos.getX(), pos.getY(), pos.getZ()).getRegisteredName();
                int colon = reg.indexOf(':');
                biome = colon >= 0 ? reg.substring(colon + 1).replace('_', ' ') : reg;
            } catch (Exception ignored) {
            }
        }
        return new String[]{
                String.format("X: %d  Y: %d  Z: %d (%s)", x, y, z, dir),
                "Bioma: " + biome
        };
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

    private static int getPingMs(Minecraft mc) {
        if (mc.player == null) return 0;
        ClientPacketListener conn = mc.getConnection();
        if (conn == null) return 0;
        PlayerInfo info = conn.getPlayerInfo(mc.player.getUUID());
        return info != null ? Math.max(0, info.getLatency()) : 0;
    }

    private static int getUsedMemoryPct() {
        Runtime rt = Runtime.getRuntime();
        long max = Math.max(1L, rt.maxMemory());
        long used = rt.totalMemory() - rt.freeMemory();
        return (int) Math.max(1, Math.min(100, Math.round((used * 100.0) / max)));
    }
}
