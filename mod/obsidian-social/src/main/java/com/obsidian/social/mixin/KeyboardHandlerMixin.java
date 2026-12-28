package com.obsidian.social.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ccg.ObsidianCcgScreen;
import com.obsidian.social.chest.ObsidianChestSearchScreen;
import com.obsidian.social.cosmetics.ObsidianLockerScreen;
import com.obsidian.social.emote.ObsidianEmoteWheelScreen;
import com.obsidian.social.hud.ObsidianFreecamController;
import com.obsidian.social.hud.ObsidianFullscreenMapScreen;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianHudEditorScreen;
import com.obsidian.social.hud.ObsidianInputTracker;
import com.obsidian.social.hud.ObsidianMinimapRenderer;
import com.obsidian.social.hud.ObsidianWaypointScreen;
import com.obsidian.social.schematic.ObsidianSchematicManager;
import com.obsidian.social.schematic.ObsidianSchematicScreen;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianExpandedIslandScreen;
import com.obsidian.social.ui.ObsidianFriendsScreen;
import com.obsidian.social.voice.ObsidianPartyManager;
import com.obsidian.social.voice.ObsidianVoiceEngine;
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
        if (keyEvent == null) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        // Key V: Push-to-Talk hold (action 1=press, 0=release) or toggle Proximity Voice Mic Mute
        if (keyEvent.key() == InputConstants.KEY_V && mc.gui.screen() == null) {
            if (ObsidianVoiceEngine.isPushToTalk()) {
                if (action == 1) {
                    ObsidianVoiceEngine.setPttHeld(true);
                } else if (action == 0) {
                    ObsidianVoiceEngine.setPttHeld(false);
                }
                return;
            }
            if (action == 1) {
                ObsidianVoiceEngine.toggleMute();
                return;
            }
        }

        // Key Z: Hold to enlarge native Obsidian minimap
        if (keyEvent.key() == InputConstants.KEY_Z && mc.gui.screen() == null && ObsidianHudConfig.isNativeMinimapActive()) {
            if (action == 1) ObsidianMinimapRenderer.setEnlarged(true);
            else if (action == 0) ObsidianMinimapRenderer.setEnlarged(false);
        }

        if (action != 1) return;

        // Free Camera (Fair-Play Spectator-style) toggle hotkey (default F6)
        if (keyEvent.key() == ObsidianHudConfig.getFreecamKeyCode()
                && mc.gui.screen() == null
                && ObsidianHudConfig.isFreecamEnabled()) {
            ObsidianFreecamController.toggle(mc);
            ci.cancel();
            return;
        }

        // Key F7 toggles Super Brightness (Fullbright) instantly with Dynamic Island toast
        if (keyEvent.key() == InputConstants.KEY_F7 && mc.gui.screen() == null) {
            boolean next = !ObsidianHudConfig.isFullbrightEnabled();
            ObsidianHudConfig.setModValue("fullbright", null, next);
            ObsidianDynamicIsland.pushQuickNotice(
                    "SUPER BRIGHTNESS",
                    next ? "ATTIVA [F7]" : "DISATTIVATA [F7]",
                    next ? 0xFDE047 : 0x94A3B8,
                    2600L
            );
            ci.cancel();
            return;
        }

        // Key G opens Client-Side Chest Item Search overlay
        if (keyEvent.key() == InputConstants.KEY_G && mc.gui.screen() == null && ObsidianHudConfig.isChestSearchEnabled()) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianChestSearchScreen());
                }
            });
            ci.cancel();
            return;
        }

        // Key K opens modern Lunar Waypoints Manager (available with both Obsidian and Xaero minimap)
        if (keyEvent.key() == InputConstants.KEY_K && mc.gui.screen() == null && ObsidianHudConfig.isWaypointsEnabled()) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianWaypointScreen(null));
                }
            });
            ci.cancel();
            return;
        }

        // Key M opens Fullscreen Interactive Map when native Obsidian minimap is active
        if (keyEvent.key() == InputConstants.KEY_M && mc.gui.screen() == null && ObsidianHudConfig.isNativeMinimapActive()) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianFullscreenMapScreen(null));
                }
            });
            ci.cancel();
            return;
        }

        // Right Shift (SDL3 InputConstants.KEY_RSHIFT = 229) opens in-game Lunar HUD Editor
        if (keyEvent.key() == InputConstants.KEY_RSHIFT && mc.gui.screen() == null) {
            mc.execute(() -> mc.gui.setScreen(new ObsidianHudEditorScreen()));
            ci.cancel();
            return;
        }

        // Key Y opens Obsidian Figurine CCG (Album, Packs, Missions, Survival Trading Posts)
        if (keyEvent.key() == InputConstants.KEY_Y && mc.gui.screen() == null) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianCcgScreen(null));
                }
            });
            ci.cancel();
            return;
        }

        // Key L opens In-Game 3D Cosmetics Locker
        if (keyEvent.key() == InputConstants.KEY_L && mc.gui.screen() == null) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianLockerScreen(null));
                }
            });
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

        // Key J accepts a pending Host World Invite or Party Invite shown on the Dynamic Island
        if (keyEvent.key() == InputConstants.KEY_J && mc.gui.screen() == null) {
            if (ObsidianDynamicIsland.tryAcceptPendingInvite(mc) || ObsidianPartyManager.tryAcceptLatestPartyInvite()) {
                return;
            }
        }

        // Key P opens Expanded Dynamic Island directly on Party & Voice tab
        if (keyEvent.key() == InputConstants.KEY_P
                && mc.gui.screen() == null
                && ObsidianHudConfig.isDynamicIslandEnabled()) {
            ObsidianDynamicIsland.openExpandedIslandOnTab(mc, "PARTY");
            ci.cancel();
            return;
        }

        // Key U opens Obsidian Schematics Builder Controls
        if (keyEvent.key() == InputConstants.KEY_U && mc.gui.screen() == null) {
            mc.execute(() -> {
                if (mc.gui.screen() == null) {
                    mc.gui.setScreen(new ObsidianSchematicScreen());
                }
            });
            ci.cancel();
            return;
        }

        // Key N quick-anchors active schematic in front of player
        if (keyEvent.key() == InputConstants.KEY_N && mc.gui.screen() == null && ObsidianSchematicManager.hasActiveSchematic()) {
            ObsidianSchematicManager.anchorInFrontOfPlayer(mc);
            ci.cancel();
            return;
        }

        // PageUp / PageDown adjusts active schematic Y layer on the fly
        if (keyEvent.key() == InputConstants.KEY_PAGEUP && mc.gui.screen() == null && ObsidianSchematicManager.hasActiveSchematic()) {
            ObsidianSchematicManager.stepLayer(1);
            ObsidianSchematicManager.ActiveSchematic active = ObsidianSchematicManager.getActive();
            if (active != null) {
                ObsidianDynamicIsland.showNotice(
                        "Livello Schematica",
                        "Livello Y " + (ObsidianSchematicManager.getCurrentLayerY() + 1) + "/" + active.height,
                        0x06B6D4
                );
            }
            ci.cancel();
            return;
        }
        if (keyEvent.key() == InputConstants.KEY_PAGEDOWN && mc.gui.screen() == null && ObsidianSchematicManager.hasActiveSchematic()) {
            ObsidianSchematicManager.stepLayer(-1);
            ObsidianSchematicManager.ActiveSchematic active = ObsidianSchematicManager.getActive();
            if (active != null) {
                ObsidianDynamicIsland.showNotice(
                        "Livello Schematica",
                        "Livello Y " + (ObsidianSchematicManager.getCurrentLayerY() + 1) + "/" + active.height,
                        0x06B6D4
                );
            }
            ci.cancel();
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
