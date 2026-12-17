package com.obsidian.social.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.emote.ObsidianEmoteWheelScreen;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianHudEditorScreen;
import com.obsidian.social.hud.ObsidianInputTracker;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianExpandedIslandScreen;
import com.obsidian.social.ui.ObsidianFriendsScreen;
import net.minecraft.client.KeyboardHandler;
import net.minecraft.client.Minecraft;
import net.minecraft.client.input.KeyEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = KeyboardHandler.class, remap = false)
public abstract class KeyboardHandlerMixin {

    @Inject(method = "keyPress", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$handleLunarHotkeys(long window, int action, KeyEvent keyEvent, CallbackInfo ci) {
        if (action != 1 || keyEvent == null) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        // Right Shift (SDL3 InputConstants.KEY_RSHIFT = 229) opens in-game Lunar HUD Editor
        if (keyEvent.key() == InputConstants.KEY_RSHIFT && mc.gui.screen() == null) {
            mc.execute(() -> mc.gui.setScreen(new ObsidianHudEditorScreen()));
            ci.cancel();
            return;
        }

        // Hold B (SDL3 InputConstants.KEY_B = 5) opens ONLY the Obsidian Radial Emote Wheel (blocks Xaero's B waypoint bind)
        if (keyEvent.key() == InputConstants.KEY_B && mc.gui.screen() == null) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianEmoteWheelScreen());
                }
            });
            ci.cancel();
            return;
        }

        // Key O opens Obsidian Friends & Host World Hub
        if (keyEvent.key() == InputConstants.KEY_O && mc.gui.screen() == null) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianFriendsScreen(null));
                }
            });
            ci.cancel();
            return;
        }

        // Key I expands the interactive iPhone-style Dynamic Island (Music, DM reply, Invites)
        if (keyEvent.key() == InputConstants.KEY_I
                && mc.gui.screen() == null
                && ObsidianHudConfig.isDynamicIslandEnabled()) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianExpandedIslandScreen());
                }
            });
            ci.cancel();
            return;
        }

        // Key J accepts a pending Host World Invite shown on the Dynamic Island
        if (keyEvent.key() == InputConstants.KEY_J && mc.gui.screen() == null) {
            if (ObsidianDynamicIsland.tryAcceptPendingInvite(mc)) {
                return;
            }
        }

        // ToggleSprint hotkey tracking
        if (mc.gui.screen() == null && ObsidianHudConfig.isEnabled("togglesprint-sneak")) {
            if (mc.options != null && mc.options.keySprint != null && mc.options.keySprint.matches(keyEvent)) {
                ObsidianInputTracker.toggleSprint();
            }
        }
    }
}
