package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianHudEditorScreen;
import com.obsidian.social.hud.ObsidianInputTracker;
import com.obsidian.social.hud.ObsidianZoomController;
import net.minecraft.client.KeyboardHandler;
import net.minecraft.client.Minecraft;
import net.minecraft.client.input.KeyEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = KeyboardHandler.class, remap = false)
public abstract class KeyboardHandlerMixin {

    @Inject(method = "keyPress", at = @At("HEAD"), remap = false)
    private void obsidian$handleLunarHotkeys(long window, int action, KeyEvent keyEvent, CallbackInfo ci) {
        if (keyEvent == null) return;

        // Smooth Zoom on C (GLFW_KEY_C = 67): hold to zoom, release to smoothly ease back
        if (keyEvent.key() == 67) {
            if (action == 0) {
                ObsidianZoomController.setZoomHeld(false);
                return;
            }
            if (action == 1) {
                Minecraft mc = Minecraft.getInstance();
                if (mc != null && mc.level != null && mc.gui.screen() == null) {
                    ObsidianZoomController.setZoomHeld(true);
                }
                return;
            }
        }

        if (action != 1) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        // Right Shift (GLFW_KEY_RIGHT_SHIFT = 344) opens in-game Lunar HUD Editor
        if (keyEvent.key() == 344 && mc.gui.screen() == null) {
            mc.execute(() -> mc.gui.setScreen(new ObsidianHudEditorScreen()));
            return;
        }

        // ToggleSprint hotkey tracking
        if (mc.gui.screen() == null && ObsidianHudConfig.isEnabled("togglesprint-sneak")) {
            if (mc.options != null && mc.options.keySprint != null && mc.options.keySprint.matches(keyEvent)) {
                ObsidianInputTracker.toggleSprint();
            }
        }
    }
}
