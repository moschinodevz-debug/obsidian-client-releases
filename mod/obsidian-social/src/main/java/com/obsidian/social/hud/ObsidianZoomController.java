package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.Minecraft;

public final class ObsidianZoomController {
    private static final float DEFAULT_ZOOM_DIVISOR = 4.0f;
    private static final float MIN_ZOOM_DIVISOR = 1.5f;
    private static final float MAX_ZOOM_DIVISOR = 12.0f;

    private static volatile boolean wasZoomActive = false;
    private static volatile float targetZoomDivisor = DEFAULT_ZOOM_DIVISOR;
    private static float currentZoomFactor = 1.0f;
    private static long lastFrameNs = 0L;

    private ObsidianZoomController() {}

    /**
     * Polls SDL3 keyboard state directly via InputConstants.isKeyDown(InputConstants.KEY_C)
     * so Zoom works reliably on both MC 26.3 and 26.4 and can never get stuck.
     */
    public static boolean isZoomActive() {
        if (!ObsidianHudConfig.isSmoothZoomEnabled()) {
            if (wasZoomActive) {
                wasZoomActive = false;
                targetZoomDivisor = DEFAULT_ZOOM_DIVISOR;
            }
            return false;
        }
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null || mc.gui.screen() != null) {
            if (wasZoomActive) {
                wasZoomActive = false;
                targetZoomDivisor = DEFAULT_ZOOM_DIVISOR;
            }
            return false;
        }

        boolean pressed = InputConstants.isKeyDown(InputConstants.KEY_C);
        if (!pressed && wasZoomActive) {
            targetZoomDivisor = DEFAULT_ZOOM_DIVISOR;
        }
        wasZoomActive = pressed;
        return pressed;
    }

    /**
     * Adjusts zoom level when scrolling the mouse wheel while holding C.
     * Returns true when consumed so hotbar slot switching is suppressed.
     */
    public static boolean handleScroll(double yOffset) {
        if (!isZoomActive() || yOffset == 0.0) {
            return false;
        }
        float next = yOffset > 0.0
                ? targetZoomDivisor * 1.18f
                : targetZoomDivisor / 1.18f;
        targetZoomDivisor = Math.max(MIN_ZOOM_DIVISOR, Math.min(MAX_ZOOM_DIVISOR, next));
        return true;
    }

    /**
     * Smoothly interpolates camera FOV toward the optical zoom target at any framerate.
     */
    public static float applySmoothZoomToFov(float vanillaFov) {
        long now = System.nanoTime();
        float dt = lastFrameNs == 0L ? 0.016f : (now - lastFrameNs) / 1_000_000_000.0f;
        lastFrameNs = now;
        if (dt < 0.0005f) dt = 0.0005f;
        if (dt > 0.05f) dt = 0.05f;

        boolean active = isZoomActive();
        float targetFactor = active ? (1.0f / targetZoomDivisor) : 1.0f;

        // Smooth cinematic exponential interpolation (frame-rate independent)
        float alpha = 1.0f - (float) Math.exp(-18.0 * dt);
        currentZoomFactor += (targetFactor - currentZoomFactor) * alpha;

        if (!active && Math.abs(1.0f - currentZoomFactor) < 0.0015f) {
            currentZoomFactor = 1.0f;
            return vanillaFov;
        }

        return Math.max(4.0f, vanillaFov * currentZoomFactor);
    }

    /**
     * Scales mouse turn speed proportionally while zoomed in (OptiFine/Lunar smooth feel).
     */
    public static double getMouseSensitivityScale() {
        if (!isZoomActive()) {
            return 1.0;
        }
        return Math.max(0.16, Math.min(1.0, currentZoomFactor * 0.92));
    }
}
