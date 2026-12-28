package com.obsidian.social.mixin;

import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.resource.CrossFrameResourcePool;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.renderpearl.api.textures.GpuTextureView;
import com.obsidian.social.hud.ObsidianFreecamController;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianBlurController;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.GameRenderer;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.state.level.PlayerRenderState;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = GameRenderer.class, remap = false)
public class GameRendererMixin {

    @Shadow(remap = false)
    @Final
    private Minecraft minecraft;

    @Shadow(remap = false)
    @Final
    private RenderTarget mainRenderTarget;

    @Shadow(remap = false)
    @Final
    private CrossFrameResourcePool resourcePool;

    @Inject(method = "applyPostEffects", at = @At("RETURN"), remap = false)
    private void obsidian$captureHudKawaseBlur(CallbackInfo ci) {
        ObsidianBlurController.captureWorldBlurAfterPostEffects(this.minecraft, this.mainRenderTarget, this.resourcePool);
    }

    @Inject(method = "bobHurt", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$applyNoHurtCam(CameraRenderState camState, PoseStack poseStack, CallbackInfo ci) {
        if (ObsidianFreecamController.isActive()
                || (ObsidianHudConfig.isNoHurtCamEnabled() && ObsidianHudConfig.getNoHurtCamScale() <= 0.05)) {
            ci.cancel();
        }
    }

    @Inject(method = "bobView", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$suppressBobViewDuringFreecam(CameraRenderState camState, PoseStack poseStack, CallbackInfo ci) {
        if (ObsidianFreecamController.isActive()) {
            ci.cancel();
        }
    }

    @Inject(method = "renderItemInHand", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$hideHandDuringFreecam(
            CameraRenderState camState,
            PlayerRenderState playerState,
            GpuTextureView depthView,
            CallbackInfo ci
    ) {
        if (ObsidianFreecamController.isActive()) {
            ci.cancel();
        }
    }

    @Inject(method = "shouldRenderBlockOutline", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$hideBlockOutlineDuringFreecam(CallbackInfoReturnable<Boolean> cir) {
        if (ObsidianFreecamController.isActive()) {
            cir.setReturnValue(false);
        }
    }
}
