package com.obsidian.social.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.obsidian.social.cosmetics.Obsidian3DArmorLayer;
import com.obsidian.social.cosmetics.ObsidianSuitsCompanionsRenderer;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.model.Model;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.layers.EquipmentLayerRenderer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.client.resources.model.EquipmentClientInfo;
import net.minecraft.core.component.DataComponents;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = EquipmentLayerRenderer.class, remap = false)
public class EquipmentLayerRendererMixin {

    /**
     * When Model Foundry 3D Armor is active for players, suppress vanilla flat armor geometry
     * ONLY for supported player humanoid pieces (never Elytra wings, armor stands, mobs, or modded armor)
     * so there is zero Z-fighting and zero silhouette clipping.
     */
    @Inject(
            method = "renderLayers(Lnet/minecraft/client/resources/model/EquipmentClientInfo$LayerType;Lnet/minecraft/resources/ResourceKey;Lnet/minecraft/client/model/Model;Ljava/lang/Object;Lnet/minecraft/world/item/ItemStack;Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;ILnet/minecraft/resources/Identifier;II)I",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private void obsidian$replaceVanillaHumanoidArmorWith3DVoxel(
            EquipmentClientInfo.LayerType layerType,
            ResourceKey<?> assetKey,
            Model<?> model,
            Object renderState,
            ItemStack itemStack,
            PoseStack poseStack,
            SubmitNodeCollector collector,
            int lightCoords,
            Identifier outlineColor,
            int dyeFallback,
            int initialOrder,
            CallbackInfoReturnable<Integer> cir
    ) {
        if (renderState instanceof AvatarRenderState ars
                && (layerType == EquipmentClientInfo.LayerType.HUMANOID
                    || layerType == EquipmentClientInfo.LayerType.HUMANOID_LEGGINGS)
                && ObsidianHudConfig.isSuitHideArmorAndSkinLayers()
                && ObsidianSuitsCompanionsRenderer.hasActiveSuit(ars)) {
            cir.setReturnValue(initialOrder);
            return;
        }
        if (!ObsidianHudConfig.isEpicArmorSculpted3D()) return;
        if (!(renderState instanceof AvatarRenderState)) return;
        if (layerType != EquipmentClientInfo.LayerType.HUMANOID
                && layerType != EquipmentClientInfo.LayerType.HUMANOID_LEGGINGS) {
            return;
        }
        if (Obsidian3DArmorLayer.isSupported3DArmor(itemStack)) {
            cir.setReturnValue(initialOrder);
        }
    }

    /**
     * When Model Foundry 3D Armor is active, boosts armor trim luminescence.
     * When 3D armor is disabled, leaves vanilla Minecraft armor completely untouched
     * with default textures and default lighting.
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
            EquipmentClientInfo.LayerType layerType,
            ResourceKey<?> assetKey,
            Model<?> model,
            Object renderState,
            ItemStack itemStack
    ) {
        if (!ObsidianHudConfig.isEpicArmorSculpted3D()) return lightCoords;
        if (itemStack != null && itemStack.get(DataComponents.TRIM) != null && ObsidianHudConfig.isEpicArmorGlowingTrimsEnabled()) {
            return 0x00F000F0; // Full-bright emissive trim & armor boost
        }
        int block = lightCoords & 0xFFFF;
        int sky = (lightCoords >>> 16) & 0xFFFF;
        return (Math.max(sky, 0xC0) << 16) | Math.max(block, 0xB0);
    }
}
