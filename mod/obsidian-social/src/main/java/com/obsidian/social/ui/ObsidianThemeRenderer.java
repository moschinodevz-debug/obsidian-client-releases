package com.obsidian.social.ui;

import com.obsidian.social.hud.ObsidianHudRenderer;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;

public final class ObsidianThemeRenderer {
    private static final int PARTICLE_COUNT = 44;

    private ObsidianThemeRenderer() {}

    /**
     * Renders the signature Obsidian Client dark aurora, tech-grid, and floating nebula particles.
     * Lightweight batched fills (< 0.1ms/frame) so even potato PCs stay at maximum framerate.
     */
    public static void renderAnimatedBackground(GuiGraphicsExtractor g, int width, int height, boolean fullIntensity) {
        long now = System.currentTimeMillis();
        double t = now / 1000.0;

        // 1. Deep midnight obsidian vertical gradient
        g.fillGradient(0, 0, width, height, 0xFF06070E, 0xFF0E1022);

        // 2. Subtle animated aurora glow ribbons (violet top-left, cyan bottom-right)
        int violetShift = (int) (Math.sin(t * 0.55) * 24.0);
        int cyanShift = (int) (Math.cos(t * 0.45) * 28.0);
        int topBandH = Math.max(80, height / 2 + violetShift);
        g.fillGradient(0, 0, width, topBandH, fullIntensity ? 0x367C3AED : 0x207C3AED, 0x00090A12);

        int botStartY = Math.max(0, height / 2 + cyanShift - 30);
        g.fillGradient(0, botStartY, width, height, 0x00090A12, fullIntensity ? 0x2E06B6D4 : 0x1A06B6D4);

        // 3. Subtle geometric cyber grid
        int gridColor = fullIntensity ? 0x0BFFFFFF : 0x07FFFFFF;
        int step = 36;
        for (int x = step; x < width; x += step) {
            g.fill(x, 0, x + 1, height, gridColor);
        }
        for (int y = step; y < height; y += step) {
            g.fill(0, y, width, y + 1, gridColor);
        }

        // 4. Floating luminous star / ember particles
        if (fullIntensity) {
            for (int i = 0; i < PARTICLE_COUNT; i++) {
                // Deterministic pseudo-random seeds per particle (zero allocations)
                double seedX = ((i * 73.137) % 100.0) / 100.0;
                double seedY = ((i * 41.719) % 100.0) / 100.0;
                double speed = 0.012 + (i % 5) * 0.0055;
                double driftX = Math.sin(t * 0.4 + i) * 14.0;
                double ny = (seedY - (t * speed)) % 1.0;
                if (ny < 0) ny += 1.0;

                int px = (int) (seedX * width + driftX);
                int py = (int) (ny * height);
                int size = (i % 7 == 0) ? 2 : 1;

                int alpha = (int) (75 + 95 * (0.5 + 0.5 * Math.sin(t * 1.6 + i * 1.3)));
                int rgb = (i % 3 == 0) ? 0xA855F7 : (i % 3 == 1 ? 0x22D3EE : 0xE2E8F0);
                g.fill(px, py, px + size, py + size, (alpha << 24) | rgb);
            }
        }

        // 5. Crisp 2px top neon accent bar
        int mid = width / 2;
        g.fill(0, 0, mid, 2, 0xFF7C3AED);
        g.fill(mid, 0, width, 2, 0xFF06B6D4);
    }

    /**
     * Renders translucent dark glass overlay for in-world menus (Pause, Options, etc.).
     */
    public static void renderInWorldGlassBackdrop(GuiGraphicsExtractor g, int width, int height) {
        g.fillGradient(0, 0, width, height, 0xB8070812, 0xCC0D1020);
        int mid = width / 2;
        g.fill(0, 0, mid, 2, 0xCC7C3AED);
        g.fill(mid, 0, width, 2, 0xCC06B6D4);
    }

    /**
     * Renders a crisp Lunar/Obsidian glass card panel with border and subtle top highlight.
     */
    public static void renderGlassCard(GuiGraphicsExtractor g, int x, int y, int w, int h, int borderColor) {
        g.fill(x, y, x + w, y + h, 0xD20D101B);
        g.fill(x + 1, y + 1, x + w - 1, y + 2, 0x1AFFFFFF);
        g.outline(x, y, w, h, borderColor);
    }

    /**
     * Renders the signature geometric Obsidian crystal emblem + giant scaled "OBSIDIAN CLIENT" title.
     */
    public static void renderObsidianLogo(GuiGraphicsExtractor g, Font font, int centerX, int topY) {
        // Geometric Obsidian Diamond Crystal Emblem (26x26)
        int ex = centerX - 13;
        int ey = topY;
        g.fill(ex + 9, ey, ex + 17, ey + 3, 0xFF7C3AED);
        g.fill(ex + 5, ey + 3, ex + 21, ey + 7, 0xFF6D28D9);
        g.fill(ex + 2, ey + 7, ex + 24, ey + 15, 0xFF4C1D95);
        g.fill(ex + 5, ey + 15, ex + 21, ey + 20, 0xFF1E1B4B);
        g.fill(ex + 9, ey + 20, ex + 17, ey + 24, 0xFF06B6D4);
        // Inner cyan facet highlight
        g.fill(ex + 10, ey + 5, ex + 16, ey + 15, 0xFF22D3EE);
        g.fill(ex + 12, ey + 7, ex + 14, ey + 13, 0xFFFFFFFF);
        // Subtle outer glow brackets
        g.outline(ex - 2, ey - 2, 30, 28, 0x557C3AED);

        // Giant scaled "OBSIDIAN" title
        String mainTitle = "OBSIDIAN";
        float titleScale = 2.35f;
        int rawTitleW = font.width(mainTitle);
        int scaledTitleW = Math.round(rawTitleW * titleScale);
        int titleX = centerX - scaledTitleW / 2;
        int titleY = topY + 34;

        g.pose().pushMatrix();
        g.pose().translate((float) titleX, (float) titleY);
        g.pose().scale(titleScale, titleScale);
        g.text(font, mainTitle, 1, 1, 0x667C3AED, false);
        g.text(font, mainTitle, 0, 0, 0xFFF8FAFC, true);
        g.pose().popMatrix();

        // Animated neon gradient underline under the title
        int lineW = Math.max(130, scaledTitleW + 18);
        int lx = centerX - lineW / 2;
        int ly = titleY + 24;
        int chroma = 0xFF000000 | ObsidianHudRenderer.getChromaColor();
        g.fill(lx, ly, centerX, ly + 2, 0xFF7C3AED);
        g.fill(centerX, ly, lx + lineW, ly + 2, 0xFF06B6D4);
        g.fill(centerX - 18, ly, centerX + 18, ly + 2, chroma);

        // Crisp spaced subtitle
        g.centeredText(font, "C L I E N T   E D I T I O N", centerX, ly + 6, 0xFF22D3EE);
    }
}
