package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianFreelookController;
import com.obsidian.social.hud.ObsidianZoomController;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = Camera.class, remap = false)
public abstract class CameraMixin {

    @Inject(method = "update", at = @At("HEAD"), remap = false)
    private void obsidian$pollFreelookState(DeltaTracker deltaTracker, CallbackInfo ci) {
        ObsidianFreelookController.poll();
    }

    @Redirect(
            method = "alignWithEntity",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/world/entity/Entity;getViewYRot(F)F"),
            remap = false
    )
    private float obsidian$overrideCameraYaw(Entity entity, float partialTick) {
        if (ObsidianFreelookController.isActive()) {
            return ObsidianFreelookController.getCameraYaw();
        }
        return entity.getViewYRot(partialTick);
    }

    @Redirect(
            method = "alignWithEntity",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/world/entity/Entity;getViewXRot(F)F"),
            remap = false
    )
    private float obsidian$overrideCameraPitch(Entity entity, float partialTick) {
        if (ObsidianFreelookController.isActive()) {
            return ObsidianFreelookController.getCameraPitch();
        }
        return entity.getViewXRot(partialTick);
    }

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
