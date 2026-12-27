package com.obsidian.social.ui;

import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;

/**
 * Vector TrueType anti-pixel typography helper for Obsidian Client 26.4+.
 * Routes all UI/HUD text through assets/obsidian_social/font/ui.json (Noto Sans TTF, oversample 6.0)
 * when "Font Moderno Anti-Pixel (HD)" is enabled, falling back cleanly to Minecraft's bitmap font.
 */
public final class ObsidianUiFont {
    public static final Identifier FONT_ID = Identifier.fromNamespaceAndPath("obsidian_social", "ui");
    public static final FontDescription.Resource FONT_DESC = new FontDescription.Resource(FONT_ID);
    private static final Style BASE_STYLE = Style.EMPTY.withFont(FONT_DESC);
    private static final Style BOLD_STYLE = Style.EMPTY.withFont(FONT_DESC).withBold(true);

    private ObsidianUiFont() {}

    public static boolean isModern() {
        return ObsidianHudConfig.isModernFontEnabled();
    }

    public static Component comp(String text) {
        String safe = text == null ? "" : text;
        if (!isModern()) return Component.literal(safe);
        MutableComponent c = Component.literal(safe);
        c.setStyle(BASE_STYLE);
        return c;
    }

    public static Component bold(String text) {
        String safe = text == null ? "" : text;
        if (!isModern()) return Component.literal(safe);
        MutableComponent c = Component.literal(safe);
        c.setStyle(BOLD_STYLE);
        return c;
    }

    public static void text(GuiGraphicsExtractor g, Font font, String text, int x, int y, int color, boolean shadow) {
        if (g == null || font == null || text == null || text.isEmpty()) return;
        g.text(font, comp(text), x, y, color, shadow);
    }

    public static void textBold(GuiGraphicsExtractor g, Font font, String text, int x, int y, int color, boolean shadow) {
        if (g == null || font == null || text == null || text.isEmpty()) return;
        g.text(font, bold(text), x, y, color, shadow);
    }

    public static void centered(GuiGraphicsExtractor g, Font font, String text, int cx, int y, int color) {
        if (g == null || font == null || text == null || text.isEmpty()) return;
        Component c = comp(text);
        int w = font.width(c);
        g.text(font, c, cx - w / 2, y, color, false);
    }

    public static void centeredShadow(GuiGraphicsExtractor g, Font font, String text, int cx, int y, int color) {
        if (g == null || font == null || text == null || text.isEmpty()) return;
        Component c = comp(text);
        int w = font.width(c);
        g.text(font, c, cx - w / 2, y, color, true);
    }

    public static void centeredBold(GuiGraphicsExtractor g, Font font, String text, int cx, int y, int color, boolean shadow) {
        if (g == null || font == null || text == null || text.isEmpty()) return;
        Component c = bold(text);
        int w = font.width(c);
        g.text(font, c, cx - w / 2, y, color, shadow);
    }

    public static int width(Font font, String text) {
        if (font == null || text == null || text.isEmpty()) return 0;
        return font.width(comp(text));
    }

    public static int widthBold(Font font, String text) {
        if (font == null || text == null || text.isEmpty()) return 0;
        return font.width(bold(text));
    }

    public static String truncate(Font font, String text, int maxW) {
        if (text == null || text.isEmpty() || font == null || maxW <= 8) return "";
        if (width(font, text) <= maxW) return text;
        String ellipsis = "...";
        int ellW = width(font, ellipsis);
        int avail = Math.max(0, maxW - ellW);
        int len = text.length();
        while (len > 0 && width(font, text.substring(0, len)) > avail) {
            len--;
        }
        return len <= 0 ? ellipsis : text.substring(0, len) + ellipsis;
    }
}
