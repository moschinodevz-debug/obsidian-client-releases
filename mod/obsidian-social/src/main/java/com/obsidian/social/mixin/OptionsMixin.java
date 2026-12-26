package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.Options;
import net.minecraft.client.renderer.state.OptionsRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = Options.class, remap = false)
public class OptionsMixin {

    @Inject(method = "getMenuBackgroundBlurriness", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$applyKawaseBlurRadius(CallbackInfoReturnable<Integer> cir) {
        if (ObsidianHudConfig.isKawaseBlurEnabled()) {
            cir.setReturnValue(ObsidianHudConfig.getKawaseBlurRadius());
        }
    }

    @Inject(method = "extractRenderState", at = @At("TAIL"), remap = false)
    private void obsidian$overrideGlintAndBlurState(OptionsRenderState state, CallbackInfo ci) {
        if (state == null) return;
        if (ObsidianHudConfig.isKawaseBlurEnabled()) {
            state.menuBackgroundBlurriness = ObsidianHudConfig.getKawaseBlurRadius();
        }
        if (ObsidianHudConfig.isEnhancedEnchantGlintEnabled()) {
            state.glintStrength = 1.0;
        }
        if (ObsidianHudConfig.isNoHurtCamEnabled()) {
            state.damageTiltStrength = ObsidianHudConfig.getNoHurtCamScale();
        }
    }
}
