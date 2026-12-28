package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianFreecamController;
import com.obsidian.social.hud.ObsidianFreelookController;
import com.obsidian.social.hud.ObsidianInputTracker;
import com.obsidian.social.hud.ObsidianZoomController;
import net.minecraft.client.MouseHandler;
import net.minecraft.client.input.MouseButtonInfo;
import net.minecraft.client.player.LocalPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = MouseHandler.class, remap = false)
public abstract class MouseHandlerMixin {

    @Shadow(remap = false)
    private double accumulatedDX;

    @Shadow(remap = false)
    private double accumulatedDY;

    @Inject(method = "onButton", at = @At("HEAD"), remap = false)
    private void obsidian$trackMouseButtons(long window, MouseButtonInfo buttonInfo, int action, CallbackInfo ci) {
        if (buttonInfo != null) {
            ObsidianInputTracker.onMouseButton(buttonInfo.button(), action);
        }
    }

    @Inject(method = "onScroll", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$handleZoomScroll(long window, double xOffset, double yOffset, CallbackInfo ci) {
        if (ObsidianZoomController.handleScroll(yOffset)) {
            ci.cancel();
            return;
        }
        if (ObsidianFreecamController.handleScroll(yOffset)) {
            ci.cancel();
        }
    }

    @Inject(method = "turnPlayer", at = @At("HEAD"), remap = false)
    private void obsidian$scaleZoomMouseSensitivity(double movementTime, CallbackInfo ci) {
        double scale = ObsidianZoomController.getMouseSensitivityScale();
        if (scale < 0.999) {
            this.accumulatedDX *= scale;
            this.accumulatedDY *= scale;
        }
    }

    @Redirect(
            method = "turnPlayer",
            at = @At(value = "INVOKE", target = "Lnet/minecraft/client/player/LocalPlayer;turn(DD)V"),
            remap = false
    )
    private void obsidian$routeTurnForFreelook(LocalPlayer player, double yawDelta, double pitchDelta) {
        if (ObsidianFreecamController.handleMouseTurn(yawDelta, pitchDelta)) {
            return;
        }
        if (ObsidianFreelookController.handleMouseTurn(yawDelta, pitchDelta)) {
            return;
        }
        player.turn(yawDelta, pitchDelta);
    }
}
