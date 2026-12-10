package com.obsidian.social.mixin;

import com.mojang.blaze3d.platform.Window;
import com.mojang.blaze3d.platform.WindowEventHandler;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = Window.class, remap = false)
public abstract class WindowMixin {

    @Shadow
    private WindowEventHandler eventHandler;

    @Shadow
    private int framebufferWidth;

    @Shadow
    private int framebufferHeight;

    @Shadow
    private void refreshFramebufferSize() {}

    @Inject(method = "setMode", at = @At("TAIL"), remap = false)
    private void obsidian$syncFramebufferAfterFullscreenToggle(CallbackInfo ci) {
        try {
            this.refreshFramebufferSize();
            if (this.eventHandler != null && this.framebufferWidth > 0 && this.framebufferHeight > 0) {
                this.eventHandler.framebufferSizeChanged();
            }
        } catch (Throwable ignored) {
            // Never fail fullscreen transition
        }
    }
}
