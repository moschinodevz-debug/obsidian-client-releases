package com.obsidian.social.ui;

import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.resources.Identifier;

public final class ObsidianThemeRenderer {
    public static final Identifier TEX_BG_BLUR =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/background_obs_blur.png");
    public static final Identifier TEX_BG_SHARP =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/background_obs.png");
    public static final Identifier TEX_SCRITTA =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/scritta.png");
    public static final Identifier TEX_LOGO_BLOCK =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/logo_block.png");
    public static final Identifier TEX_ICON_PLAY =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/icon_play.png");
    public static final Identifier TEX_ICON_SOCIAL =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/icon_social.png");
    public static final Identifier TEX_ICON_SETTINGS =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/icon_settings.png");
    public static final Identifier TEX_ICON_POWER =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/icon_power.png");

    private static final int SHARP_W = 1024;
    private static final int SHARP_H = 576;
    private static final int PANO_W = 2048;
    private static final int PANO_H = 576;
    private static final int SCRITTA_W = 512;
    private static final int SCRITTA_H = 214;
    private static final int LOGO_W = 128;
    private static final int LOGO_H = 128;

    private ObsidianThemeRenderer() {}

    /**
     * Renders the sharp full-art Obsidian twilight village backdrop (1024x576) with cover framing
     * so the integrated "OBSIDIAN CLIENT" centerpiece aligns crisply at any aspect ratio.
     */
    public static void renderCrispTitleBackground(GuiGraphicsExtractor g, int width, int height) {
        g.fillGradient(0, 0, width, height, 0xFF0A0516, 0xFF14092B);

        double t = System.currentTimeMillis() / 1000.0;
        double screenAspect = width / (double) Math.max(1, height);
        double texAspect = SHARP_W / (double) SHARP_H;

        float srcU = 0.0f;
        float srcV = 0.0f;
        int srcW = SHARP_W;
        int srcH = SHARP_H;

        if (screenAspect > texAspect) {
            srcH = Math.max(240, Math.min(SHARP_H, (int) Math.round(SHARP_W / screenAspect)));
            srcV = (SHARP_H - srcH) * 0.42f;
        } else if (screenAspect < texAspect) {
            srcW = Math.max(320, Math.min(SHARP_W, (int) Math.round(SHARP_H * screenAspect)));
            srcU = (SHARP_W - srcW) * 0.5f;
        }

        // Subtle breathing micro-pan (+-1.5px) keeping the integrated logo rock-steady
        srcU = Math.max(0.0f, Math.min(SHARP_W - srcW, srcU + (float) Math.sin(t * 0.35) * 1.5f));
        srcV = Math.max(0.0f, Math.min(SHARP_H - srcH, srcV + (float) Math.cos(t * 0.28) * 1.0f));

        g.blit(GuiPipeline.TEXTURED, TEX_BG_SHARP,
                0, 0, srcU, srcV,
                width, height, srcW, srcH, SHARP_W, SHARP_H, 0xFFFFFFFF);

        // Gentle bottom gradient vignette so bottom-left watermark & lower capsules remain readable
        g.fillGradient(0, Math.max(0, (int) (height * 0.65)), width, height, 0x00070410, 0x52070410);
    }

    /**
     * Draws a true stadium pill / capsule button with vertical gradient, top liquid specular rim,
     * crisp 1px rounded border, and optional soft outer glow halo.
     */
    public static void drawStadiumCapsule(
            GuiGraphicsExtractor g,
            int x, int y, int w, int h,
            int topArgb, int botArgb,
            int borderArgb, int outerGlowArgb
    ) {
        if (w < 6 || h < 6) return;
        double r = h / 2.0;
        double cy = r - 0.5;
        int flatMargin = (int) Math.ceil(r);

        int tA = (topArgb >>> 24) & 0xFF, tR = (topArgb >>> 16) & 0xFF, tG = (topArgb >>> 8) & 0xFF, tB = topArgb & 0xFF;
        int bA = (botArgb >>> 24) & 0xFF, bR = (botArgb >>> 16) & 0xFF, bG = (botArgb >>> 8) & 0xFF, bB = botArgb & 0xFF;

        if (outerGlowArgb != 0) {
            int gA = (outerGlowArgb >>> 24) & 0xFF;
            int gRgb = outerGlowArgb & 0x00FFFFFF;
            for (int dy = -2; dy < h + 2; dy++) {
                double relY = Math.max(0.0, Math.min(h - 1, dy)) - cy;
                int baseInset = (int) Math.round(r - Math.sqrt(Math.max(0.0, r * r - relY * relY)));
                int pad = (dy < 0 || dy >= h) ? 1 : -2;
                int x1 = x + baseInset + pad;
                int x2 = x + w - baseInset - pad;
                if (x2 > x1) {
                    int rowAlpha = (dy == -2 || dy == h + 1) ? (gA / 3) : gA;
                    g.fill(x1, y + dy, x2, y + dy + 1, (rowAlpha << 24) | gRgb);
                }
            }
        }

        for (int dy = 0; dy < h; dy++) {
            double distY = dy - cy;
            int inset = (int) Math.round(r - Math.sqrt(Math.max(0.0, r * r - distY * distY)));
            int left = x + inset;
            int right = x + w - inset;
            if (right <= left) continue;

            float frac = dy / (float) Math.max(1, h - 1);
            int ca = Math.round(tA + (bA - tA) * frac);
            int cr = Math.round(tR + (bR - tR) * frac);
            int cg = Math.round(tG + (bG - tG) * frac);
            int cb = Math.round(tB + (bB - tB) * frac);
            int fillCol = (ca << 24) | (cr << 16) | (cg << 8) | cb;
            g.fill(left, y + dy, right, y + dy + 1, fillCol);

            // Top frosted liquid reflection in upper third
            if (dy >= 1 && dy <= h / 3) {
                int sheenAlpha = Math.round(0x28 * (1.0f - dy / (float) Math.max(1, h / 3)));
                if (sheenAlpha > 2 && right - left > 4) {
                    g.fill(left + 1, y + dy, right - 1, y + dy + 1, (sheenAlpha << 24) | 0xF5E8FF);
                }
            }

            // Crisp border along stadium perimeter
            if (dy == 0 || dy == h - 1) {
                g.fill(Math.max(left, x + flatMargin / 2), y + dy, Math.min(right, x + w - flatMargin / 2), y + dy + 1, borderArgb);
            } else {
                g.fill(left, y + dy, left + 1, y + dy + 1, borderArgb);
                g.fill(right - 1, y + dy, right, y + dy + 1, borderArgb);
            }
        }
    }

    /**
     * Draws a rounded-square translucent glass icon button for top-right title screen utilities.
     */
    public static void drawRoundedGlassSquare(GuiGraphicsExtractor g, int x, int y, int size, boolean hovered) {
        int topCol = hovered ? 0xCE4A2885 : 0xA81D1633;
        int botCol = hovered ? 0xCE2F175B : 0xB8110C22;
        int borderCol = hovered ? 0xEED8B4FE : 0x62CBD5E1;
        drawStadiumCapsule(g, x, y, size, Math.max(8, size), topCol, botCol, borderCol, hovered ? 0x3A9333EA : 0);
    }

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
