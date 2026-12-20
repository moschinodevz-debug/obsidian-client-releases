package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianFoodMaterialHud;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.ChatFormatting;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.food.FoodProperties;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.TooltipFlag;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.ArrayList;
import java.util.List;

/**
 * Adds clean vanilla-armor-style food nutrition & golden saturation duration lines
 * directly inside the inventory item tooltip (zero detached boxes or HUD clutter).
 */
@Mixin(value = ItemStack.class, remap = false)
public class ItemStackTooltipMixin {

    @Inject(
            method = "getTooltipLines(Lnet/minecraft/world/item/Item$TooltipContext;Lnet/minecraft/world/entity/player/Player;Lnet/minecraft/world/item/TooltipFlag;)Ljava/util/List;",
            at = @At("RETURN"),
            cancellable = true,
            remap = false
    )
    private void obsidian$appendFoodTooltipLines(
            Item.TooltipContext context,
            Player player,
            TooltipFlag flag,
            CallbackInfoReturnable<List<Component>> cir
    ) {
        if (!ObsidianHudConfig.isFoodMaterialHudEnabled()) return;
        ItemStack self = (ItemStack) (Object) this;
        if (self == null || self.isEmpty()) return;
        FoodProperties fp = self.get(DataComponents.FOOD);
        if (fp == null) return;
        List<Component> orig = cir.getReturnValue();
        if (orig == null) return;

        List<Component> out = new ArrayList<>(orig);
        out.add(Component.empty());
        out.add(Component.literal("Quando consumato:").withStyle(ChatFormatting.GRAY));
        out.add(Component.literal(" +" + ObsidianFoodMaterialHud.formatHalfUnits(fp.nutrition()) + " Cosciotti")
                .withStyle(ChatFormatting.BLUE));
        float sat = fp.saturation();
        boolean gold = sat >= 12.0f;
        String satLabel = " +" + ObsidianFoodMaterialHud.formatHalfUnits(sat)
                + (gold ? " Durata Sfamata (Oro)" : " Durata Sfamata");
        out.add(Component.literal(satLabel).withStyle(gold ? ChatFormatting.GOLD : ChatFormatting.BLUE));
        cir.setReturnValue(out);
    }
}
