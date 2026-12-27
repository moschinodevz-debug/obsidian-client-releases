package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ccg.ObsidianCcgManager;
import com.obsidian.social.chest.ObsidianChestSearchManager;
import com.obsidian.social.combat.ObsidianCombatOptimizer;
import com.obsidian.social.cosmetics.ObsidianWorldFxRenderer;
import com.obsidian.social.emote.ObsidianEmoteController;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianMinimapRenderer;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.light.ObsidianDynamicLights;
import com.obsidian.social.schematic.ObsidianSchematicManager;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianHostWorldSaver;
import com.obsidian.social.voice.ObsidianPartyManager;
import com.obsidian.social.voice.ObsidianVoiceEngine;
import net.minecraft.client.Minecraft;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Runs all Obsidian gameplay/social logic at the native 20 Hz client tick instead of
 * inside the per-frame HUD render hook. This keeps 300+ FPS frames light and deterministic.
 */
@Mixin(Minecraft.class)
public class MinecraftTickMixin {

    @Inject(method = "tick", at = @At("TAIL"), remap = false)
    private void obsidian$tickSystems(CallbackInfo ci) {
        Minecraft mc = (Minecraft) (Object) this;
        try {
            ObsidianHudConfig.tickHotReload();
        } catch (Throwable ignored) {}

        if (mc.level == null || mc.player == null) return;

        try {
            ObsidianDynamicIsland.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianSocialClient.tickAutoSkinsRestorer();
        } catch (Throwable ignored) {}
        try {
            ObsidianEmoteController.tick();
        } catch (Throwable ignored) {}
        try {
            ObsidianWorldFxRenderer.tick();
        } catch (Throwable ignored) {}
        try {
            ObsidianVoiceEngine.tick();
        } catch (Throwable ignored) {}
        try {
            ObsidianPartyManager.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianSchematicManager.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianHostWorldSaver.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianCombatOptimizer.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianCombatOptimizer.tickArmorBreakAlert(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianChestSearchManager.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianWaypointManager.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianDynamicLights.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianMinimapRenderer.tick(mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianCcgManager.tick(mc);
        } catch (Throwable ignored) {}
    }
}
