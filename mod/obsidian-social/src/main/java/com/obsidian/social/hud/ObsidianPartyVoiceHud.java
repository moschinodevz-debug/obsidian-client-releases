package com.obsidian.social.hud;

import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.voice.ObsidianPartyManager;
import com.obsidian.social.voice.ObsidianVoiceEngine;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.resources.Identifier;

import java.util.List;
import java.util.Locale;

/**
 * Glassmorphic Proximity Voice Chat & Party Mode HUD matching the reference design:
 * - Top-Left: "PROSSIMITA • N" header pill + stacked speaking player pills with live purple waveforms
 * - Top-Right: "PARTY • X/Y" header pill + member pills (Leader crown, HP hearts) + "+ Invita [P]"
 */
public final class ObsidianPartyVoiceHud {
    private static final int GLASS_BG = 0xBC120E21;
    private static final int GLASS_BORDER = 0x55A855F7;
    private static final int TEXT_WHITE = 0xFFFFFFFF;
    private static final int TEXT_MUTED = 0xFFB8B2CE;
    private static final int WAVE_PURPLE = 0xFFA855F7;
    private static final int WAVE_LIGHT = 0xFFE9D5FF;
    private static final int HEART_RED = 0xFFF43F5E;
    private static final int CROWN_GOLD = 0xFFFACC15;
    private static final Identifier TEX_MIC_ON =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_mic_on.png");
    private static final Identifier TEX_PARTY =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_party.png");

    private ObsidianPartyVoiceHud() {}

    public static void render(GuiGraphicsExtractor g) {
        if (g == null) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null || mc.level == null || mc.player == null) return;
        if (mc.gui != null && mc.gui.screen() != null) return;

        long now = System.currentTimeMillis();
        if (ObsidianHudConfig.isProximityVoiceHudEnabled()) {
            renderProximityList(g, mc, mc.font, now);
        }
        if (ObsidianHudConfig.isPartyHudEnabled()) {
            renderPartyList(g, mc, mc.font);
        }
    }

    private static void renderProximityList(GuiGraphicsExtractor g, Minecraft mc, Font font, long now) {
        if (!ObsidianVoiceEngine.isVoiceEnabled()) return;
        List<ObsidianVoiceEngine.ProximitySpeaker> speakers = ObsidianVoiceEngine.getActiveProximitySpeakers(mc);
        boolean muted = ObsidianVoiceEngine.isMuted();
        boolean loopback = ObsidianVoiceEngine.isLoopbackEnabled();
        // Muted status is displayed exclusively on the Dynamic Island (never clutter top-left HUD).
        boolean showIdleBadge = loopback || ObsidianPartyManager.isInParty()
                || (!muted && mc.getCurrentServer() != null && ObsidianVoiceEngine.isSpeakingSelf());
        if (speakers.isEmpty() && !showIdleBadge) return;

        int x = 8;
        int y = 8;

        // Header Pill: mic icon + CHIAMATA PARTY / PROSSIMITA • status/count
        boolean inPartyCall = ObsidianPartyManager.isInParty() && !loopback;
        String hdr = loopback
                ? "PROSSIMITA \u2022 TEST ECO"
                : (inPartyCall
                        ? "CHIAMATA PARTY \u2022 " + speakers.size()
                        : ("PROSSIMITA \u2022 " + speakers.size()));
        int micCol = loopback ? 0xFF22D3EE : 0xFFC084FC;
        int hw = Math.max(96, font.width(hdr) + 26);
        drawGlassPill(g, x, y, hw, 16);
        ObsidianDynamicIsland.drawIcon(g, TEX_MIC_ON, x + 6, y + 3.5f, 9.0f, micCol);
        g.text(font, hdr, x + 18, y + 4, TEXT_WHITE, true);
        y += 20;

        int maxRows = Math.min(5, speakers.size());
        for (int i = 0; i < maxRows; i++) {
            ObsidianVoiceEngine.ProximitySpeaker sp = speakers.get(i);
            String distStr = sp.isSelf()
                    ? "(Tu)"
                    : String.format(Locale.ROOT, "(%.1fm)", sp.distance());
            String line = sp.username() + " " + distStr;
            int rw = Math.max(122, font.width(line) + 38);
            drawGlassPill(g, x, y, rw, 16);

            // Status dot
            int dotCol = sp.speaking() ? 0xFFFFFFFF : 0xFF94A3B8;
            g.fill(x + 6, y + 7, x + 9, y + 10, dotCol);

            // Name + muted distance
            int nameCol = sp.speaking() ? TEXT_WHITE : 0xFFE2E8F0;
            int nx = x + 13;
            g.text(font, sp.username(), nx, y + 4, nameCol, true);
            int dw = font.width(sp.username()) + 4;
            g.text(font, distStr, nx + dw, y + 4, TEXT_MUTED, false);

            // Animated 5-bar purple waveform on the right
            drawMiniWaveform(g, x + rw - 20, y + 8, sp.level(), now + i * 170L);
            y += 19;
        }
    }

    private static void renderPartyList(GuiGraphicsExtractor g, Minecraft mc, Font font) {
        if (!ObsidianPartyManager.isInParty()) return;
        List<ObsidianPartyManager.PartyMemberState> members = ObsidianPartyManager.getPartyMembers();
        if (members.isEmpty()) return;

        int rightEdge = g.guiWidth() - 8;
        int y = 8;

        // Avoid overlapping top-right minimap if user put Obsidian minimap in top-right
        ObsidianHudConfig.WidgetConfig mm = ObsidianHudConfig.get("minimap-xaero");
        if (mm != null && mm.enabled && mm.xPercent > 65.0 && mm.yPercent < 25.0) {
            y = Math.min(g.guiHeight() / 2, 118);
        }

        // Header Pill: PARTY • X/Y
        String hdr = "PARTY \u2022 " + members.size() + "/" + ObsidianPartyManager.getMaxMembers();
        int hw = Math.max(82, font.width(hdr) + 24);
        int hx = rightEdge - hw;
        drawGlassPill(g, hx, y, hw, 16);
        ObsidianDynamicIsland.drawIcon(g, TEX_PARTY, hx + 6, y + 3.5f, 9.0f, 0xFFC084FC);
        g.text(font, hdr, hx + 18, y + 4, TEXT_WHITE, true);
        y += 20;

        String selfName = mc.player.getGameProfile() != null ? mc.player.getGameProfile().name() : "";
        int maxRows = Math.min(4, members.size());
        for (int i = 0; i < maxRows; i++) {
            ObsidianPartyManager.PartyMemberState m = members.get(i);
            boolean isLeader = "leader".equalsIgnoreCase(m.role());
            boolean isSelf = !selfName.isBlank() && m.username().equalsIgnoreCase(selfName);
            String roleStr = isSelf ? "(Tu)" : (isLeader ? "\u2022 Leader" : "\u2022 Membro");
            String hpStr = String.valueOf(m.hp());

            int contentW = 14 + font.width(m.username()) + 4 + font.width(roleStr) + 18 + font.width(hpStr) + 8;
            int rw = Math.max(118, contentW);
            int rx = rightEdge - rw;
            drawGlassPill(g, rx, y, rw, 16);

            // Leader crown or simple member square
            if (isLeader) {
                drawCrownGlyph(g, rx + 6, y + 5, CROWN_GOLD);
            } else {
                int avCol = isSelf ? 0xFF7C3AED : 0xFF38BDF8;
                g.fill(rx + 6, y + 5, rx + 12, y + 11, avCol);
                g.fill(rx + 7, y + 6, rx + 11, y + 10, 0xFFE2E8F0);
            }

            int nx = rx + 16;
            g.text(font, m.username(), nx, y + 4, TEXT_WHITE, true);
            g.text(font, roleStr, nx + font.width(m.username()) + 4, y + 4, TEXT_MUTED, false);

            // Red heart glyph + HP value aligned right
            int hpW = font.width(hpStr);
            int hpX = rightEdge - 7 - hpW;
            drawHeartGlyph(g, hpX - 9, y + 5, HEART_RED);
            g.text(font, hpStr, hpX, y + 4, TEXT_WHITE, true);
            y += 19;
        }

        // Bottom "+ Invita [P]" button pill
        String inv = "+ Invita [P]";
        int iw = font.width(inv) + 14;
        drawGlassPill(g, rightEdge - iw, y, iw, 15);
        g.text(font, inv, rightEdge - iw + 7, y + 4, 0xFFE9D5FF, false);
    }

    private static void drawGlassPill(GuiGraphicsExtractor g, int x, int y, int w, int h) {
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, x, y, w, h, GLASS_BG);
        g.fill(x + 4, y, x + w - 4, y + 1, GLASS_BORDER);
        g.fill(x + 4, y + h - 1, x + w - 4, y + h, 0x26FFFFFF);
    }

    private static void drawMiniWaveform(GuiGraphicsExtractor g, int x, int centerY, float level, long tMs) {
        float amp = Math.max(0.18f, Math.min(1.0f, level * 1.45f));
        for (int b = 0; b < 5; b++) {
            float wave = (float) Math.abs(Math.sin(tMs * 0.014 + b * 0.95));
            int bh = Math.max(2, Math.round((2.5f + wave * 7.5f) * amp));
            int bx = x + b * 3;
            int col = (b == 2) ? WAVE_LIGHT : WAVE_PURPLE;
            g.fill(bx, centerY - bh / 2, bx + 2, centerY + (bh + 1) / 2, col);
        }
    }

    private static void drawMicGlyph(GuiGraphicsExtractor g, int x, int y, int color) {
        g.fill(x + 2, y, x + 5, y + 5, color);
        g.fill(x + 1, y + 4, x + 2, y + 6, color);
        g.fill(x + 5, y + 4, x + 6, y + 6, color);
        g.fill(x + 2, y + 6, x + 5, y + 7, color);
        g.fill(x + 3, y + 7, x + 4, y + 9, color);
    }

    private static void drawUsersGlyph(GuiGraphicsExtractor g, int x, int y, int color) {
        g.fill(x + 1, y, x + 4, y + 3, color);
        g.fill(x, y + 4, x + 5, y + 6, color);
        g.fill(x + 5, y + 1, x + 7, y + 3, 0xAAFFFFFF);
        g.fill(x + 5, y + 4, x + 8, y + 6, 0xAAFFFFFF);
    }

    private static void drawCrownGlyph(GuiGraphicsExtractor g, int x, int y, int color) {
        g.fill(x, y + 1, x + 1, y + 5, color);
        g.fill(x + 3, y, x + 4, y + 5, color);
        g.fill(x + 6, y + 1, x + 7, y + 5, color);
        g.fill(x, y + 4, x + 7, y + 6, color);
    }

    private static void drawHeartGlyph(GuiGraphicsExtractor g, int x, int y, int color) {
        g.fill(x + 1, y, x + 3, y + 2, color);
        g.fill(x + 4, y, x + 6, y + 2, color);
        g.fill(x, y + 1, x + 7, y + 4, color);
        g.fill(x + 1, y + 4, x + 6, y + 5, color);
        g.fill(x + 2, y + 5, x + 5, y + 6, color);
        g.fill(x + 3, y + 6, x + 4, y + 7, color);
    }
}
