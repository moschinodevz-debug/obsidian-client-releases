package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.renderer.LightmapRenderStateExtractor;
import net.minecraft.client.renderer.state.LightmapRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Super Brightness (Fullbright) hook compatible with OpenGL, Sodium, Iris, and Vulkan
 * at zero per-frame FPS cost. Forces a lightmap refresh immediately whenever F7 or
 * the configuration changes.
 */
@Mixin(value = LightmapRenderStateExtractor.class, remap = false)
public class LightmapRenderStateExtractorMixin {

    @Shadow(remap = false)
    private boolean needsUpdate;

    @Unique
    private boolean obsidian$lastEnabled = false;

    @Unique
    private String obsidian$lastMode = "";

    @Unique
    private double obsidian$lastGamma = -1.0;

    @Inject(method = "extract", at = @At("HEAD"), remap = false)
    private void obsidian$dirtyLightmapOnConfigChange(LightmapRenderState state, float partialTick, CallbackInfo ci) {
        boolean enabled = ObsidianHudConfig.isFullbrightEnabled();
        String mode = ObsidianHudConfig.getFullbrightMode();
        double gamma = ObsidianHudConfig.getFullbrightGamma();
        if (enabled != obsidian$lastEnabled || !mode.equals(obsidian$lastMode) || Math.abs(gamma - obsidian$lastGamma) > 0.5) {
            obsidian$lastEnabled = enabled;
            obsidian$lastMode = mode;
            obsidian$lastGamma = gamma;
            this.needsUpdate = true;
        }
    }

    @Inject(method = "extract", at = @At("TAIL"), remap = false)
    private void obsidian$applySuperBrightness(LightmapRenderState state, float partialTick, CallbackInfo ci) {
        if (state == null || !state.needsUpdate || !ObsidianHudConfig.isFullbrightEnabled()) return;

        String mode = ObsidianHudConfig.getFullbrightMode();
        float gamma = (float) Math.max(1.5, Math.min(16.0, ObsidianHudConfig.getFullbrightGamma() / 100.0));

        if ("gamma".equalsIgnoreCase(mode)) {
            state.brightness = Math.max(state.brightness, gamma);
            state.darknessEffectScale = 0.0f;
            state.bossOverlayWorldDarkening = 0.0f;
        } else if ("night-vision".equalsIgnoreCase(mode)) {
            state.nightVisionEffectIntensity = 1.0f;
            state.darknessEffectScale = 0.0f;
            state.nightVisionColor = LightmapRenderStateExtractor.WHITE;
        } else {
            // super-bright (default): full gamma + night vision clarity + zero darkness/fog darkening
            state.brightness = Math.max(state.brightness, gamma);
            state.nightVisionEffectIntensity = 1.0f;
            state.darknessEffectScale = 0.0f;
            state.bossOverlayWorldDarkening = 0.0f;
            state.ambientColor = LightmapRenderStateExtractor.WHITE;
            state.nightVisionColor = LightmapRenderStateExtractor.WHITE;
        }
    }
}
