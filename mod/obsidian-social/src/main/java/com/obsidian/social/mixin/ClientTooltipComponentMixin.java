package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianClientFoodTooltip;
import com.obsidian.social.hud.ObsidianFoodTooltipComponent;
import net.minecraft.client.gui.screens.inventory.tooltip.ClientTooltipComponent;
import net.minecraft.world.inventory.tooltip.TooltipComponent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = ClientTooltipComponent.class, remap = false)
public interface ClientTooltipComponentMixin {

    @Inject(
            method = "create(Lnet/minecraft/world/inventory/tooltip/TooltipComponent;)Lnet/minecraft/client/gui/screens/inventory/tooltip/ClientTooltipComponent;",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private static void obsidian$createFoodClientTooltip(
            TooltipComponent component,
            CallbackInfoReturnable<ClientTooltipComponent> cir
    ) {
        if (component instanceof ObsidianFoodTooltipComponent food) {
            cir.setReturnValue(new ObsidianClientFoodTooltip(food));
        }
    }
}
