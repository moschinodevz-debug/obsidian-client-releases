package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianFreecamController;
import com.obsidian.social.hud.ObsidianFreelookController;
import com.obsidian.social.hud.ObsidianZoomController;
import net.minecraft.client.Camera;
import net.minecraft.client.DeltaTracker;
import net.minecraft.world.entity.Entity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = Camera.class, remap = false)
public abstract class CameraMixin {

    @Shadow(remap = false)
    private boolean detached;

    @Shadow(remap = false)
    protected abstract void setRotation(float yRot, float xRot);

    @Shadow(remap = false)
    protected abstract void setPosition(double x, double y, double z);

    @Inject(method = "update", at = @At("HEAD"), remap = false)
    private void obsidian$pollFreelookState(DeltaTracker deltaTracker, CallbackInfo ci) {
        ObsidianFreecamController.updateFrame();
        ObsidianFreelookController.poll();
    }

    @Inject(method = "alignWithEntity", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$applyFreecamPose(float partialTick, CallbackInfo ci) {
        if (ObsidianFreecamController.isActive()) {
            this.setRotation(
                    ObsidianFreecamController.getCameraYaw(),
                    ObsidianFreecamController.getCameraPitch()
            );
            this.setPosition(
                    ObsidianFreecamController.getCameraX(),
                    ObsidianFreecamController.getCameraY(),
                    ObsidianFreecamController.getCameraZ()
            );
            this.detached = true;
            ci.cancel();
        }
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
