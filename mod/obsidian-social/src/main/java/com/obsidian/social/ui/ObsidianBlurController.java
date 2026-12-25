package com.obsidian.social.ui;

import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.pipeline.TextureTarget;
import com.mojang.blaze3d.resource.CrossFrameResourcePool;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.GpuFormat;
import com.mojang.renderpearl.api.textures.FilterMode;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.renderer.LevelTargetBundle;
import net.minecraft.client.renderer.PostChain;
import net.minecraft.resources.Identifier;

/**
 * Real-time GPU Kawase Blur controller for Obsidian Client (v3.8.0 Ultra-FPS + Vulkan-safe).
 * - Automatically detects VulkanMod and degrades cleanly to frosted translucent glass (zero crash).
 * - Downsamples localized HUD blur target to 1/4 resolution + updates every 2nd frame (~32x lower GPU cost
 *   than full-resolution per-frame blur, preserving full FPS under both Sodium and Iris Shaders).
 */
public final class ObsidianBlurController {
    private static final Identifier BLUR_POST_CHAIN_ID = Identifier.withDefaultNamespace("blur");
    private static final boolean VULKAN_LOADED = FabricLoader.getInstance().isModLoaded("vulkanmod");
    private static final boolean IRIS_LOADED = FabricLoader.getInstance().isModLoaded("iris");
    private static final boolean LOW_CORE_CPU = Runtime.getRuntime().availableProcessors() <= 4;

    private static volatile boolean fullScreenBlurIssuedThisFrame = false;
    private static volatile boolean hudRegionBlurRequestedThisFrame = false;
    private static volatile boolean hasValidBlurFrame = false;
    private static volatile boolean blurCaptureDisabledDueToError = VULKAN_LOADED;
    private static long lastHudBlurCaptureMs = 0L;

    private static TextureTarget blurredWorldTarget = null;
    private static int targetW = 0;
    private static int targetH = 0;

    private static long lastBackendCheckMs = 0L;
    private static boolean cachedFastPathSkipHudCopy = VULKAN_LOADED;

    private static boolean shouldSkipHudFramebufferCopy() {
        if (VULKAN_LOADED || LOW_CORE_CPU || blurCaptureDisabledDueToError) return true;
        if (ObsidianHudConfig.isPotatoMode() || ObsidianHudConfig.isLowEndGpu()) return true;
        if (IrisBridge.isShaderPackInUse()) return true;
        long now = System.currentTimeMillis();
        if (now - lastBackendCheckMs > 1500L) {
            lastBackendCheckMs = now;
            boolean nativeVk = false;
            try {
                Minecraft mc = Minecraft.getInstance();
                if (mc != null && mc.options != null && mc.options.preferredGraphicsBackend() != null) {
                    Object val = mc.options.preferredGraphicsBackend().get();
                    if (val != null && val.toString().toLowerCase().contains("vulkan")) {
                        nativeVk = true;
                    }
                }
            } catch (Throwable ignored) {}
            cachedFastPathSkipHudCopy = nativeVk;
        }
        return cachedFastPathSkipHudCopy;
    }

    private ObsidianBlurController() {}

    public static void onHudFrameStart() {
        fullScreenBlurIssuedThisFrame = false;
        hudRegionBlurRequestedThisFrame = false;
    }

    public static void markFullScreenBlurIssued() {
        fullScreenBlurIssuedThisFrame = true;
    }

    public static void requestFullScreenMenuBlur(GuiGraphicsExtractor g) {
        if (g == null || VULKAN_LOADED || ObsidianHudConfig.isPotatoMode() || ObsidianHudConfig.isLowEndGpu()) return;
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

        if (!shouldSkipHudFramebufferCopy()
                && ObsidianHudConfig.isKawaseBlurEnabled()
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
     * Captures and blurs a 1/4-resolution copy of the world framebuffer every 2nd frame
     * whenever at least one HUD panel requested localized Kawase blur.
     */
    public static void captureWorldBlurAfterPostEffects(
            Minecraft mc,
            RenderTarget mainTarget,
            CrossFrameResourcePool pool
    ) {
        if (shouldSkipHudFramebufferCopy() || mc == null || mainTarget == null || pool == null) {
            hasValidBlurFrame = false;
            return;
        }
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

        // Throttle by wall-clock time (30 Hz default, 20 Hz with Iris) instead of frame cadence
        // so high-FPS runs (300-500+ FPS) avoid burning GPU post-chain passes every few ms.
        long nowMs = System.currentTimeMillis();
        long minIntervalMs = IRIS_LOADED ? 50L : 33L;
        if (hasValidBlurFrame && (nowMs - lastHudBlurCaptureMs) < minIntervalMs) {
            return;
        }
        lastHudBlurCaptureMs = nowMs;

        // 1/4-resolution blur target = 16x fewer pixels shaded + creamier Kawase softness
        int desiredW = Math.max(64, mainTarget.width / 4);
        int desiredH = Math.max(36, mainTarget.height / 4);

        try {
            if (blurredWorldTarget == null || targetW != desiredW || targetH != desiredH) {
                if (blurredWorldTarget != null) {
                    try {
                        blurredWorldTarget.destroyBuffers();
                    } catch (Throwable ignored) {}
                }
                blurredWorldTarget = new TextureTarget(
                        "obsidian_hud_blur_qtr",
                        desiredW,
                        desiredH,
                        GpuFormat.RGBA8_UNORM,
                        null
                );
                targetW = desiredW;
                targetH = desiredH;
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
