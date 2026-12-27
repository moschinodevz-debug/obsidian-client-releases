package com.obsidian.social.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.obsidian.social.ccg.ObsidianCcgWorldRenderer;
import com.obsidian.social.chest.ObsidianChestHighlightRenderer;
import com.obsidian.social.cosmetics.ObsidianWorldFxRenderer;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.schematic.ObsidianSchematicRenderer;
import net.minecraft.client.renderer.LevelRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = LevelRenderer.class, remap = false)
public abstract class LevelRendererMixin {

    @Inject(method = "submitEntities", at = @At("TAIL"), remap = false)
    private void obsidian$renderWorldRibbonTrailsAndKillFx(
            PoseStack poseStack,
            LevelRenderState levelRenderState,
            SubmitNodeCollector collector,
            CallbackInfo ci
    ) {
        ObsidianWorldFxRenderer.renderWorldFx(poseStack, levelRenderState, collector);
        ObsidianSchematicRenderer.render(poseStack, levelRenderState, collector);
        ObsidianWaypointManager.renderWorldBeams(poseStack, levelRenderState, collector);
        ObsidianChestHighlightRenderer.render(poseStack, levelRenderState, collector);
        ObsidianCcgWorldRenderer.renderWorldSpots(poseStack, levelRenderState, collector);
    }
}
