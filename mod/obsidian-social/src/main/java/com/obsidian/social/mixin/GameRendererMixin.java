package com.obsidian.social.mixin;

import com.mojang.blaze3d.pipeline.RenderTarget;
import com.mojang.blaze3d.resource.CrossFrameResourcePool;
import com.obsidian.social.ui.ObsidianBlurController;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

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
}
