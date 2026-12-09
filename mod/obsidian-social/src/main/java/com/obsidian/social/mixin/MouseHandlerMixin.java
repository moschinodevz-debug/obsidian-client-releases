package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianInputTracker;
import net.minecraft.client.MouseHandler;
import net.minecraft.client.input.MouseButtonInfo;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = MouseHandler.class, remap = false)
public abstract class MouseHandlerMixin {

    @Inject(method = "onButton", at = @At("HEAD"), remap = false)
    private void obsidian$trackMouseButtons(long window, MouseButtonInfo buttonInfo, int action, CallbackInfo ci) {
        if (buttonInfo != null) {
            ObsidianInputTracker.onMouseButton(buttonInfo.button(), action);
        }
    }
}
