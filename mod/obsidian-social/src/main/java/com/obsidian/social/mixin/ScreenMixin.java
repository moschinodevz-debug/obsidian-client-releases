package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianBlurController;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Screen.class)
public abstract class ScreenMixin {

    @Shadow
    public int width;

    @Shadow
    public int height;

    @Inject(
            method = "extractBlurredBackground(Lnet/minecraft/client/gui/GuiGraphicsExtractor;)V",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private void obsidian$customBlurredBackground(GuiGraphicsExtractor g, CallbackInfo ci) {
        if (ObsidianHudConfig.isKawaseBlurEnabled() && ObsidianHudConfig.isKawaseBlurMenus()) {
            ObsidianBlurController.requestFullScreenMenuBlur(g);
            ci.cancel();
        }
    }

    @Inject(
            method = "extractMenuBackground(Lnet/minecraft/client/gui/GuiGraphicsExtractor;)V",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private void obsidian$customMenuBackground(GuiGraphicsExtractor g, CallbackInfo ci) {
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.level != null) {
            ObsidianBlurController.requestFullScreenMenuBlur(g);
            ObsidianThemeRenderer.renderInWorldGlassBackdrop(g, this.width, this.height);
        } else {
            ObsidianThemeRenderer.renderAnimatedBackground(g, this.width, this.height, false);
        }
        ci.cancel();
    }

    @Inject(
            method = "extractTransparentBackground(Lnet/minecraft/client/gui/GuiGraphicsExtractor;)V",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private void obsidian$blurInventoryContainers(GuiGraphicsExtractor g, CallbackInfo ci) {
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.level != null && ObsidianHudConfig.isKawaseBlurEnabled() && ObsidianHudConfig.isKawaseBlurMenus()) {
            ObsidianBlurController.requestFullScreenMenuBlur(g);
            ObsidianThemeRenderer.renderInWorldGlassBackdrop(g, this.width, this.height);
            ci.cancel();
        }
    }
}
