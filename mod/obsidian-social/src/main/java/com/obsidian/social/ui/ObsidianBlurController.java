package com.obsidian.social.ui;

import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.pipeline.TextureTarget;
import com.mojang.blaze3d.resource.CrossFrameResourcePool;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.GpuFormat;
import com.mojang.renderpearl.api.textures.FilterMode;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.LevelTargetBundle;
import net.minecraft.client.renderer.PostChain;
import net.minecraft.resources.Identifier;

/**
 * Real-time GPU Kawase Blur controller for Obsidian Client.
 * - Full-screen menus (Pause, Inventory, Options): routes cleanly through MC's PostChain blur stratum
 *   with a translucent Liquid Glass purple veil.
 * - Floating HUD panels (Chat, Tab List, Scoreboard, Dynamic Island): captures a single downsampled/world
 *   blur pass into a persistent TextureTarget and samples localized regions behind glass panels with
 *   negligible FPS impact.
 */
public final class ObsidianBlurController {
    private static final Identifier BLUR_POST_CHAIN_ID = Identifier.withDefaultNamespace("blur");

    private static volatile boolean fullScreenBlurIssuedThisFrame = false;
    private static volatile boolean hudRegionBlurRequestedThisFrame = false;
    private static volatile boolean hasValidBlurFrame = false;
    private static volatile boolean blurCaptureDisabledDueToError = false;

    private static TextureTarget blurredWorldTarget = null;
    private static int targetW = 0;
    private static int targetH = 0;

    private ObsidianBlurController() {}

    public static void onHudFrameStart() {
        fullScreenBlurIssuedThisFrame = false;
        hudRegionBlurRequestedThisFrame = false;
    }

    public static void markFullScreenBlurIssued() {
        fullScreenBlurIssuedThisFrame = true;
    }

    public static void requestFullScreenMenuBlur(GuiGraphicsExtractor g) {
        if (g == null) return;
        if (!ObsidianHudConfig.isKawaseBlurEnabled() || !ObsidianHudConfig.isKawaseBlurMenus()) return;
        if (fullScreenBlurIssuedThisFrame) return;
        try {
            g.blurBeforeThisStratum();
            fullScreenBlurIssuedThisFrame = true;
        } catch (IllegalStateException ignored) {
            fullScreenBlurIssuedThisFrame = true;
        }
    }

    /**
     * Draws a localized Kawase-blurred Liquid Glass panel onto any HUD/overlay surface
     * (Dynamic Island, Chat cards, Tab List window, Scoreboard sidebar).
     */
    public static void drawHudBlurredBackdrop(
            GuiGraphicsExtractor g,
            int x,
            int y,
            int w,
            int h,
            int glassTintArgb
    ) {
        if (g == null || w <= 2 || h <= 2) return;

        if (ObsidianHudConfig.isKawaseBlurEnabled()
                && ObsidianHudConfig.isKawaseBlurHud()
                && !fullScreenBlurIssuedThisFrame
                && !blurCaptureDisabledDueToError) {
            hudRegionBlurRequestedThisFrame = true;
            if (hasValidBlurFrame
                    && blurredWorldTarget != null
                    && blurredWorldTarget.getColorTextureView() != null) {
                int guiW = Math.max(1, g.guiWidth());
                int guiH = Math.max(1, g.guiHeight());
                int bx = Math.max(0, x + 1);
                int by = Math.max(0, y + 1);
                int bx2 = Math.min(guiW, x + w - 1);
                int by2 = Math.min(guiH, y + h - 1);
                if (bx2 > bx && by2 > by) {
                    float u0 = clamp01(bx / (float) guiW);
                    float u1 = clamp01(bx2 / (float) guiW);
                    float v0 = clamp01(1.0f - (by / (float) guiH));
                    float v1 = clamp01(1.0f - (by2 / (float) guiH));
                    g.blit(
                            blurredWorldTarget.getColorTextureView(),
                            RenderSystem.getSamplerCache().getClampToEdge(FilterMode.LINEAR),
                            bx, by, bx2, by2,
                            u0, u1, v0, v1
                    );
                }
            }
        }

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, y, w, h, glassTintArgb);
    }

    /**
     * Captures and blurs the live world framebuffer right after applyPostEffects()
     * whenever at least one HUD panel requested localized Kawase blur this frame.
     */
    public static void captureWorldBlurAfterPostEffects(
            Minecraft mc,
            RenderTarget mainTarget,
            CrossFrameResourcePool pool
    ) {
        if (blurCaptureDisabledDueToError || mc == null || mainTarget == null || pool == null) return;
        if (!ObsidianHudConfig.isKawaseBlurEnabled() || !ObsidianHudConfig.isKawaseBlurHud()) {
            hasValidBlurFrame = false;
            return;
        }
        if (mc.level == null || fullScreenBlurIssuedThisFrame || !hudRegionBlurRequestedThisFrame) {
            return;
        }
        if (mainTarget.width < 16 || mainTarget.height < 16 || mainTarget.getColorTexture() == null) {
            return;
        }

        try {
            if (blurredWorldTarget == null || targetW != mainTarget.width || targetH != mainTarget.height) {
                if (blurredWorldTarget != null) {
                    try {
                        blurredWorldTarget.destroyBuffers();
                    } catch (Throwable ignored) {}
                }
                blurredWorldTarget = new TextureTarget(
                        "obsidian_hud_blur",
                        mainTarget.width,
                        mainTarget.height,
                        GpuFormat.RGBA8_UNORM,
                        null
                );
                targetW = mainTarget.width;
                targetH = mainTarget.height;
            }

            blurredWorldTarget.copyColorFrom(mainTarget);
            PostChain chain = mc.getShaderManager().getPostChain(BLUR_POST_CHAIN_ID, LevelTargetBundle.MAIN_TARGETS);
            if (chain != null) {
                chain.process(blurredWorldTarget, pool);
                hasValidBlurFrame = true;
            }
        } catch (Throwable t) {
            hasValidBlurFrame = false;
            blurCaptureDisabledDueToError = true;
        }
    }

    private static float clamp01(float v) {
        return v < 0.0f ? 0.0f : (Math.min(v, 1.0f));
    }
}
