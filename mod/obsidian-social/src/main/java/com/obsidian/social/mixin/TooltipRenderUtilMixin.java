package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianTooltipRenderer;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.inventory.tooltip.TooltipRenderUtil;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = TooltipRenderUtil.class, remap = false)
public class TooltipRenderUtilMixin {

    @Inject(method = "extractTooltipBackground", at = @At("HEAD"), cancellable = true, remap = false)
    private static void obsidian$holographicTooltipBackground(
            GuiGraphicsExtractor g,
            int x,
            int y,
            int width,
            int height,
            Identifier style,
            CallbackInfo ci
    ) {
        if (!ObsidianHudConfig.isHolographicTooltipsEnabled()) return;
        ObsidianTooltipRenderer.renderHolographicTooltip(g, x, y, width, height);
        ci.cancel();
    }
}
