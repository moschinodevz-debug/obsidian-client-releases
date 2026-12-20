package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianFoodTooltipComponent;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.inventory.tooltip.TooltipComponent;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.Optional;

/**
 * Attaches AppleSkin-style graphical drumstick + golden saturation outline icons
 * directly inside the inventory food tooltip (right below the item name).
 */
@Mixin(value = ItemStack.class, remap = false)
public class ItemStackTooltipMixin {

    @Inject(
            method = "getTooltipImage()Ljava/util/Optional;",
            at = @At("RETURN"),
            cancellable = true,
            remap = false
    )
    private void obsidian$attachFoodTooltipImage(CallbackInfoReturnable<Optional<TooltipComponent>> cir) {
        if (!ObsidianHudConfig.isFoodMaterialHudEnabled()) return;
        if (cir.getReturnValue() != null && cir.getReturnValue().isPresent()) return;
        ItemStack self = (ItemStack) (Object) this;
        if (self == null || self.isEmpty()) return;
        FoodProperties fp = self.get(DataComponents.FOOD);
        if (fp == null) return;
        if (fp.nutrition() <= 0 && fp.saturation() <= 0.0f) return;
        cir.setReturnValue(Optional.of(new ObsidianFoodTooltipComponent(fp.nutrition(), fp.saturation())));
    }
}
