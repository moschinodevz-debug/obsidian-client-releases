package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

/**
 * Client-side Clear Weather hook (zero FPS cost, visually removes rain & thunder locally).
 */
@Mixin(value = Level.class, remap = false)
public abstract class LevelMixin {

    @Shadow(remap = false)
    public abstract boolean isClientSide();

    @Inject(method = "getRainLevel", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$clearClientRain(float partialTick, CallbackInfoReturnable<Float> cir) {
        if (this.isClientSide() && ObsidianHudConfig.isWeatherClearEnabled()) {
            cir.setReturnValue(0.0f);
        }
    }

    @Inject(method = "getThunderLevel", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$clearClientThunder(float partialTick, CallbackInfoReturnable<Float> cir) {
        if (this.isClientSide() && ObsidianHudConfig.isWeatherClearEnabled()) {
            cir.setReturnValue(0.0f);
        }
    }
}
