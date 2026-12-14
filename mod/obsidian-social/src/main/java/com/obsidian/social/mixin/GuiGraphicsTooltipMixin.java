package com.obsidian.social.mixin;

import com.obsidian.social.ui.ObsidianTooltipRenderer;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.inventory.tooltip.ClientTooltipPositioner;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = GuiGraphicsExtractor.class, remap = false)
public class GuiGraphicsTooltipMixin {

    @Inject(
            method = "setTooltipForNextFrame(Lnet/minecraft/client/gui/Font;Lnet/minecraft/world/item/ItemStack;II)V",
            at = @At("HEAD"),
            remap = false
    )
    private void obsidian$captureTooltipStackA(Font font, ItemStack stack, int x, int y, CallbackInfo ci) {
        ObsidianTooltipRenderer.setHoveredStack(stack);
    }

    @Inject(
            method = "setTooltipForNextFrame(Lnet/minecraft/client/gui/Font;Lnet/minecraft/world/item/ItemStack;Lnet/minecraft/client/gui/screens/inventory/tooltip/ClientTooltipPositioner;II)V",
            at = @At("HEAD"),
            remap = false
    )
    private void obsidian$captureTooltipStackB(Font font, ItemStack stack, ClientTooltipPositioner pos, int x, int y, CallbackInfo ci) {
        ObsidianTooltipRenderer.setHoveredStack(stack);
    }

    @Inject(method = "extractDeferredElements", at = @At("RETURN"), remap = false)
    private void obsidian$clearTooltipStackAfterDraw(CallbackInfo ci) {
        ObsidianTooltipRenderer.clearHoveredStack();
    }
}
