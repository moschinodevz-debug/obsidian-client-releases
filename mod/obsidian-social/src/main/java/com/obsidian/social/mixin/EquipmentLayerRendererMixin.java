package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.renderer.entity.layers.EquipmentLayerRenderer;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

@Mixin(value = EquipmentLayerRenderer.class, remap = false)
public class EquipmentLayerRendererMixin {

    /**
     * Makes epic auto-textured armor glow subtly and causes trimmed armor & trims to illuminate
     * vividly in the dark when "Armature 3D Epiche & Trim Luminescenti" is enabled.
     */
    @ModifyVariable(
            method = "renderLayers(Lnet/minecraft/client/resources/model/EquipmentClientInfo$LayerType;Lnet/minecraft/resources/ResourceKey;Lnet/minecraft/client/model/Model;Ljava/lang/Object;Lnet/minecraft/world/item/ItemStack;Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;ILnet/minecraft/resources/Identifier;II)I",
            at = @At("HEAD"),
            ordinal = 0,
            argsOnly = true,
            remap = false
    )
    private int obsidian$boostArmorAndTrimLight(
            int lightCoords,
            net.minecraft.client.resources.model.EquipmentClientInfo.LayerType layerType,
            net.minecraft.resources.ResourceKey<?> assetKey,
            net.minecraft.client.model.Model<?> model,
            Object renderState,
            ItemStack itemStack
    ) {
        if (!ObsidianHudConfig.isEpic3dArmorEnabled()) return lightCoords;
        if (itemStack != null && itemStack.get(DataComponents.TRIM) != null && ObsidianHudConfig.isEpicArmorGlowingTrimsEnabled()) {
            return 0x00F000F0; // Full-bright emissive trim & armor boost
        }
        int block = lightCoords & 0xFFFF;
        int sky = (lightCoords >>> 16) & 0xFFFF;
        return (Math.max(sky, 0xC0) << 16) | Math.max(block, 0xB0);
    }
}
