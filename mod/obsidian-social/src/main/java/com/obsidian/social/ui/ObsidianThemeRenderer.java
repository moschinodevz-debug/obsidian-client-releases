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
    public static final Identifier TEX_PANEL_GLASS =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/panel_glass.png");
    public static final Identifier TEX_PILL_GLASS =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/pill_glass.png");
    public static final Identifier TEX_PILL_PRIMARY =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/pill_primary.png");
    public static final Identifier TEX_WHEEL_RING =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/wheel_ring.png");
    public static final Identifier TEX_WHEEL_WEDGE =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/wheel_wedge.png");
    public static final Identifier TEX_WHEEL_HUB =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/wheel_hub.png");

    public static Identifier emoteIcon(String iconKey) {
        String clean = (iconKey == null || iconKey.isBlank()) ? "star" : iconKey;
        return Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/emote_" + clean + ".png");
    }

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
     * Smooth SDF anti-aliased 3-slice pill/capsule using TEX_PILL_PRIMARY or TEX_PILL_GLASS (zero pixel stair-steps).
     */
    public static void drawSmoothPill(
            GuiGraphicsExtractor g,
            int x, int y, int w, int h,
            boolean primary,
            int tintArgb
    ) {
        if (w < 4 || h < 4) return;
        Identifier tex = primary ? TEX_PILL_PRIMARY : TEX_PILL_GLASS;
        int cap = Math.min(w / 2, Math.max(4, Math.round(h * (36.0f / 64.0f))));
        int midW = w - cap * 2;

        g.blit(GuiPipeline.TEXTURED, tex, x, y, 0.0f, 0.0f, cap, h, 36, 64, 256, 64, tintArgb);
        if (midW > 0) {
            g.blit(GuiPipeline.TEXTURED, tex, x + cap, y, 36.0f, 0.0f, midW, h, 184, 64, 256, 64, tintArgb);
        }
        g.blit(GuiPipeline.TEXTURED, tex, x + w - cap, y, 220.0f, 0.0f, cap, h, 36, 64, 256, 64, tintArgb);
    }

    /**
     * Smooth SDF anti-aliased 9-slice rounded glass card using TEX_PANEL_GLASS (256x256, zero jagged corners).
     */
    public static void drawSmoothGlassPanel(
            GuiGraphicsExtractor g,
            int x, int y, int w, int h,
            int tintArgb
    ) {
        if (w < 4 || h < 4) return;
        int capX = Math.min(12, Math.max(3, w / 3));
        int capY = Math.min(12, Math.max(3, h / 3));
        int midW = Math.max(0, w - capX * 2);
        int midH = Math.max(0, h - capY * 2);
        final int srcCap = 42;
        final int srcMid = 256 - srcCap * 2;

        // Top row
        g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x, y, 0f, 0f, capX, capY, srcCap, srcCap, 256, 256, tintArgb);
        if (midW > 0) {
            g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x + capX, y, srcCap, 0f, midW, capY, srcMid, srcCap, 256, 256, tintArgb);
        }
        g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x + w - capX, y, 256 - srcCap, 0f, capX, capY, srcCap, srcCap, 256, 256, tintArgb);

        // Middle row
        if (midH > 0) {
            g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x, y + capY, 0f, srcCap, capX, midH, srcCap, srcMid, 256, 256, tintArgb);
            if (midW > 0) {
                g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x + capX, y + capY, srcCap, srcCap, midW, midH, srcMid, srcMid, 256, 256, tintArgb);
            }
            g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x + w - capX, y + capY, 256 - srcCap, srcCap, capX, midH, srcCap, srcMid, 256, 256, tintArgb);
        }

        // Bottom row
        g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x, y + h - capY, 0f, 256 - srcCap, capX, capY, srcCap, srcCap, 256, 256, tintArgb);
        if (midW > 0) {
            g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x + capX, y + h - capY, srcCap, 256 - srcCap, midW, capY, srcMid, srcCap, 256, 256, tintArgb);
        }
        g.blit(GuiPipeline.TEXTURED, TEX_PANEL_GLASS, x + w - capX, y + h - capY, 256 - srcCap, 256 - srcCap, capX, capY, srcCap, srcCap, 256, 256, tintArgb);
    }

    /**
     * Draws a true anti-aliased stadium pill / capsule button (smooth SDF texture backed).
     */
    public static void drawStadiumCapsule(
            GuiGraphicsExtractor g,
            int x, int y, int w, int h,
            int topArgb, int botArgb,
            int borderArgb, int outerGlowArgb
    ) {
        if (w < 6 || h < 6) return;
        int topR = (topArgb >>> 16) & 0xFF;
        int topB = topArgb & 0xFF;
        boolean primary = (outerGlowArgb != 0 && topR >= 0x70 && topB >= 0xC0);
        int alpha = Math.max(165, (topArgb >>> 24) & 0xFF);
        int tint = primary
                ? ((alpha << 24) | 0xFFFFFF)
                : ((alpha << 24) | ((outerGlowArgb != 0) ? 0xF5E8FF : 0xDCE2F2));
        drawSmoothPill(g, x, y, w, h, primary, tint);
    }

    /**
     * Draws a rounded-square translucent glass icon button for top-right title screen utilities.
     */
    public static void drawRoundedGlassSquare(GuiGraphicsExtractor g, int x, int y, int size, boolean hovered) {
        int tint = hovered ? 0xFFFFFFFF : 0xD2DDE4F5;
        drawSmoothGlassPanel(g, x, y, size, Math.max(8, size), tint);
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
     * Renders translucent purple semi-liquid glass overlay for in-world menus (Pause, Inventory, Options).
     * When Kawase Blur is enabled, keeps alpha airy so the real-time world blur shines cleanly underneath.
     */
    public static void renderInWorldGlassBackdrop(GuiGraphicsExtractor g, int width, int height) {
        boolean blurOn = com.obsidian.social.hud.ObsidianHudConfig.isKawaseBlurEnabled()
                && com.obsidian.social.hud.ObsidianHudConfig.isKawaseBlurMenus();
        int topCol = blurOn ? 0x580A0518 : 0x9A0A0519;
        int botCol = blurOn ? 0x7A13092B : 0xB814092E;
        g.fillGradient(0, 0, width, height, topCol, botCol);
        g.fillGradient(0, 0, width, Math.min(90, height / 4), 0x229333EA, 0x00100720);
        g.fill(0, 0, width, 1, 0x88C084FC);
    }

    /**
     * Renders a sleek SDF anti-aliased rounded purple semi-liquid glass panel with subtle drop shadow.
     */
    public static void renderGlassCard(GuiGraphicsExtractor g, int x, int y, int w, int h, int borderColor) {
        if (w < 6 || h < 6) return;
        int alpha = Math.max(210, (borderColor >>> 24) & 0xFF);
        int rgb = 0x241642;
        if ((borderColor & 0x00FFFFFF) == 0xFFFFFFFF || ((borderColor >>> 16) & 0xFF) >= 0xC0) {
            rgb = 0x321F5A;
        }
        drawSmoothGlassPanel(g, x - 1, y - 1, w + 2, h + 2, (alpha << 24) | rgb);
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
