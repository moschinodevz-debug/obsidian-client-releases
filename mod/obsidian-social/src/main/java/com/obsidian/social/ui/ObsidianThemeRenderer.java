package com.obsidian.social.ui;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.resources.Identifier;

public final class ObsidianThemeRenderer {
    public static final Identifier TEX_BG_BLUR =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/background_obs_blur.png");
    public static final Identifier TEX_SCRITTA =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/scritta.png");
    public static final Identifier TEX_LOGO_BLOCK =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/logo_block.png");

    private static final int PANO_W = 2048;
    private static final int PANO_H = 576;
    private static final int SCRITTA_W = 512;
    private static final int SCRITTA_H = 214;
    private static final int LOGO_W = 128;
    private static final int LOGO_H = 128;

    private ObsidianThemeRenderer() {}

    /**
     * Renders the blurred Obsidian twilight village panorama panning smoothly in a seamless loop,
     * layered with an elegant translucent purple semi-liquid glass atmospheric veil.
     */
    public static void renderAnimatedBackground(GuiGraphicsExtractor g, int width, int height, boolean fullIntensity) {
        double t = System.currentTimeMillis() / 1000.0;

        // 1. Deep obsidian plum fallback under panorama
        g.fillGradient(0, 0, width, height, 0xFF0A0516, 0xFF14092B);

        // 2. Seamlessly looping horizontal rotation across background_obs_blur.png (2048x576)
        // Compute cropped panorama slice proportional to screen aspect ratio for crisp cover fit
        int sliceTexW = Math.max(320, Math.min(1150, (int) Math.round(PANO_H * (width / (double) Math.max(1, height)))));
        double speedPxPerSec = fullIntensity ? 18.0 : 10.0;
        int offsetPx = ((int) Math.floor(t * speedPxPerSec)) % PANO_W;
        if (offsetPx < 0) offsetPx += PANO_W;

        // Gentle subtle vertical breathing pan (+-6px in texture space)
        int vY = (int) Math.round(6.0 + Math.sin(t * 0.45) * 6.0);
        int vH = PANO_H - 12;

        if (offsetPx + sliceTexW <= PANO_W) {
            g.blit(GuiPipeline.TEXTURED, TEX_BG_BLUR,
                    0, 0, (float) offsetPx, (float) vY,
                    width, height, sliceTexW, vH, PANO_W, PANO_H, 0xFFFFFFFF);
        } else {
            int firstTexW = PANO_W - offsetPx;
            int secondTexW = sliceTexW - firstTexW;
            int firstScreenW = (int) Math.round(width * (firstTexW / (double) sliceTexW));
            int secondScreenW = Math.max(0, width - firstScreenW);

            if (firstScreenW > 0 && firstTexW > 0) {
                g.blit(GuiPipeline.TEXTURED, TEX_BG_BLUR,
                        0, 0, (float) offsetPx, (float) vY,
                        firstScreenW, height, firstTexW, vH, PANO_W, PANO_H, 0xFFFFFFFF);
            }
            if (secondScreenW > 0 && secondTexW > 0) {
                g.blit(GuiPipeline.TEXTURED, TEX_BG_BLUR,
                        firstScreenW, 0, 0.0f, (float) vY,
                        secondScreenW, height, secondTexW, vH, PANO_W, PANO_H, 0xFFFFFFFF);
            }
        }

        // 3. Purple Semi-Liquid Glass atmospheric scrim (richer depth on TitleScreen, darker readability scrim on sub-screens)
        int topScrim = fullIntensity ? 0x620C061C : 0x9E090514;
        int botScrim = fullIntensity ? 0x8C15092D : 0xB8110724;
        g.fillGradient(0, 0, width, height, topScrim, botScrim);

        // 4. Soft ambient purple aurora sheen at top & bottom
        int auraAlpha = fullIntensity ? 0x26 : 0x16;
        g.fillGradient(0, 0, width, Math.max(72, height / 3), (auraAlpha << 24) | 0x9333EA, 0x00100720);
        g.fillGradient(0, Math.max(0, height * 2 / 3), width, height, 0x00100720, (auraAlpha << 24) | 0x7C3AED);

        // 5. Sleek 1px top specular purple highlight
        g.fill(0, 0, width, 1, 0x88C084FC);
    }

    /**
     * Renders translucent purple semi-liquid glass overlay for in-world menus (Pause, Options, etc.).
     */
    public static void renderInWorldGlassBackdrop(GuiGraphicsExtractor g, int width, int height) {
        g.fillGradient(0, 0, width, height, 0x9A0A0519, 0xB814092E);
        g.fillGradient(0, 0, width, Math.min(90, height / 4), 0x249333EA, 0x00100720);
        g.fill(0, 0, width, 1, 0x88C084FC);
    }

    /**
     * Renders a sleek rounded purple semi-liquid glass panel with subtle drop shadow and specular top highlight.
     */
    public static void renderGlassCard(GuiGraphicsExtractor g, int x, int y, int w, int h, int borderColor) {
        if (w < 6 || h < 6) return;

        // Soft ambient drop shadow
        g.fill(x + 2, y + 2, x + w - 1, y + h + 1, 0x44030108);

        // Frosted semi-liquid plum glass fill with trimmed rounded corners
        g.fillGradient(x + 1, y, x + w - 1, y + 1, 0xBB1C1036, 0xBB1C1036);
        g.fillGradient(x, y + 1, x + w, y + h - 1, 0xC2180E30, 0xCC0D071D);
        g.fill(x + 1, y + h - 1, x + w - 1, y + h, 0xCC0D071D);

        // Soft upper liquid reflection sheen
        int glossH = Math.max(4, Math.min(28, h / 3));
        g.fillGradient(x + 1, y + 1, x + w - 1, y + 1 + glossH, 0x22F3E8FF, 0x00A855F7);

        // Crisp rounded glass border
        g.fill(x + 1, y, x + w - 1, y + 1, borderColor);
        g.fill(x + 1, y + h - 1, x + w - 1, y + h, (borderColor & 0x00FFFFFF) | 0x66000000);
        g.fill(x, y + 1, x + 1, y + h - 1, borderColor);
        g.fill(x + w - 1, y + 1, x + w, y + h - 1, borderColor);

        // Top specular glass rim line
        g.fill(x + 2, y + 1, x + w - 2, y + 2, 0x4CE9D5FF);
    }

    /**
     * Computes the responsive display height of `scritta.png` so Title Screen elements never overlap at any GUI scale.
     */
    public static int getObsidianLogoWidth(int screenWidth, int screenHeight) {
        int byH = (int) Math.round(screenHeight * 0.62);
        int byW = Math.max(132, screenWidth - 64);
        return Math.max(132, Math.min(224, Math.min(byH, byW)));
    }

    public static int getObsidianLogoHeight(int screenWidth, int screenHeight) {
        int drawW = getObsidianLogoWidth(screenWidth, screenHeight);
        return Math.max(54, (int) Math.round(drawW * (SCRITTA_H / (double) SCRITTA_W)));
    }

    /**
     * Renders the official Obsidian `scritta.png` wordmark cleanly with subtle floating motion.
     */
    public static void renderObsidianLogo(GuiGraphicsExtractor g, Font font, int centerX, int topY) {
        double t = System.currentTimeMillis() / 1000.0;
        int floatY = (int) Math.round(Math.sin(t * 2.0) * 1.8);

        int drawW = getObsidianLogoWidth(g.guiWidth(), g.guiHeight());
        int drawH = getObsidianLogoHeight(g.guiWidth(), g.guiHeight());
        int drawX = centerX - drawW / 2;
        int drawY = topY + floatY;

        g.blit(GuiPipeline.TEXTURED, TEX_SCRITTA,
                drawX, drawY, 0.0f, 0.0f,
                drawW, drawH, SCRITTA_W, SCRITTA_H, SCRITTA_W, SCRITTA_H, 0xFFFFFFFF);
    }

    /**
     * Renders the official crying-obsidian cube emblem (`logo_block.png`) at explicit size.
     */
    public static void renderLogoIcon(GuiGraphicsExtractor g, int x, int y, int size) {
        g.blit(GuiPipeline.TEXTURED, TEX_LOGO_BLOCK,
                x, y, 0.0f, 0.0f,
                size, size, LOGO_W, LOGO_H, LOGO_W, LOGO_H, 0xFFFFFFFF);
    }
}
