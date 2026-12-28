package com.obsidian.social.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.obsidian.social.hud.ObsidianFreecamController;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.renderer.ScreenEffectRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.state.level.PlayerRenderState;
import net.minecraft.client.renderer.texture.TextureAtlasSprite;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Low Fire overlay hook: lowers the first-person burning flames so combat visibility stays clear.
 */
@Mixin(value = ScreenEffectRenderer.class, remap = false)
public class ScreenEffectRendererMixin {

    @Unique
    private static boolean obsidian$firePushed = false;

    @Inject(method = "submit", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$hideBodyOverlaysDuringFreecam(
            float partialTick,
            SubmitNodeCollector collector,
            PlayerRenderState playerState,
            CameraRenderState cameraState,
            boolean isHudHidden,
            CallbackInfo ci
    ) {
        if (ObsidianFreecamController.isActive()) {
            ci.cancel();
        }
    }

    @Inject(method = "submitFire", at = @At("HEAD"), remap = false)
    private static void obsidian$lowerFireHead(
            PoseStack poseStack,
            SubmitNodeCollector collector,
            TextureAtlasSprite sprite,
            CallbackInfo ci
    ) {
        if (ObsidianHudConfig.isLowFireEnabled() && poseStack != null) {
            poseStack.pushPose();
            poseStack.translate(0.0f, (float) ObsidianHudConfig.getLowFireOffset(), 0.0f);
            obsidian$firePushed = true;
        } else {
            obsidian$firePushed = false;
        }
    }

    @Inject(method = "submitFire", at = @At("RETURN"), remap = false)
    private static void obsidian$lowerFireReturn(
            PoseStack poseStack,
            SubmitNodeCollector collector,
            TextureAtlasSprite sprite,
            CallbackInfo ci
    ) {
        if (obsidian$firePushed && poseStack != null) {
            poseStack.popPose();
            obsidian$firePushed = false;
        }
    }
}
