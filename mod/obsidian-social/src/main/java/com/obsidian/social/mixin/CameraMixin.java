package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianZoomController;
import net.minecraft.client.Camera;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = Camera.class, remap = false)
public abstract class CameraMixin {

    @Inject(method = "calculateFov", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$applySmoothZoomFov(float partialTick, CallbackInfoReturnable<Float> cir) {
        Float baseFov = cir.getReturnValue();
        if (baseFov == null) return;
        float zoomed = ObsidianZoomController.applySmoothZoomToFov(baseFov);
        if (zoomed != baseFov) {
            cir.setReturnValue(zoomed);
        }
    }
}
