package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.core.component.DataComponents;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.equipment.trim.ArmorTrim;

import static com.obsidian.social.cosmetics.ObsidianCosmeticsLayer.*;
import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * Adds epic sculpted 3D armor pauldrons, helm crests, sternum energy cores,
 * waist tassets, knee plates & ankle greaves with glowing trims that adapt automatically
 * to armor material (Netherite, Diamond, Gold, Iron, Copper, Chainmail) and ArmorTrims.
 */
public final class Obsidian3DArmorLayer extends RenderLayer<AvatarRenderState, PlayerModel> {

    public Obsidian3DArmorLayer(RenderLayerParent<AvatarRenderState, PlayerModel> parent) {
        super(parent);
    }

    @Override
    public void submit(
            PoseStack ps,
            SubmitNodeCollector col,
            int lightCoords,
            AvatarRenderState state,
            float yRot,
            float xRot
    ) {
        if (!ObsidianHudConfig.isEpicArmorSculpted3D()) return;
        if (state == null || state.isSpectator || state.isInvisible) return;
        if (state.distanceToCameraSq > 40.0 * 40.0) return;

        PlayerModel model = this.getParentModel();
        RenderType metalType = RenderTypes.entityTranslucent(TEX_TECH_SAFE());
        RenderType glowType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        if (state.headEquipment != null && !state.headEquipment.isEmpty()) {
            render3DHelmet(ps, col, model, lightCoords, state.headEquipment, metalType, glowType);
        }
        if (state.chestEquipment != null && !state.chestEquipment.isEmpty()) {
            render3DChestplate(ps, col, model, lightCoords, state.chestEquipment, metalType, glowType);
        }
        if (state.legsEquipment != null && !state.legsEquipment.isEmpty()) {
            render3DLeggings(ps, col, model, lightCoords, state.legsEquipment, metalType, glowType);
        }
        if (state.feetEquipment != null && !state.feetEquipment.isEmpty()) {
            render3DBoots(ps, col, model, lightCoords, state.feetEquipment, metalType, glowType);
        }
    }

    private static net.minecraft.resources.Identifier TEX_TECH_SAFE() {
        return TEX_PET_TECH;
    }

    private static void render3DHelmet(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType plateType, RenderType glowType
    ) {
        int[] pal = resolveArmorPalette(stack);
        ps.pushPose();
        model.head.translateAndRotate(ps);
        // Sculpted Valkyrie armored side wings + glowing brow visor bar
        for (int s = -1; s <= 1; s += 2) {
            final int side = s;
            ps.pushPose();
            ps.translate(side * 0.27f, -0.34f, -0.02f);
            ps.rotate(Axis.ZP.rotationDegrees(side * -18.0f));
            ps.rotate(Axis.YP.rotationDegrees(side * 16.0f));
            col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, 0.08f, 0f, 0.028f},
                            {side * 0.05f, -0.08f, 0.06f, 0.022f},
                            {side * 0.09f, -0.22f, 0.14f, 0.008f}
                    }, 6, pal[0], pal[1], pal[2], 255, light)
            );
            col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                    drawDiamondCrystal(pose, vc, side * 0.03f, -0.04f, -0.02f, 0.024f, 0.045f, 5, pal[3], pal[4], pal[5], 240, FULL_BRIGHT)
            );
            ps.popPose();
        }
        // Central glowing helm crest gem above brow
        col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                drawDiamondCrystal(pose, vc, 0f, -0.44f, -0.28f, 0.028f, 0.065f, 6, pal[3], pal[4], pal[5], 245, FULL_BRIGHT)
        );
        ps.popPose();
    }

    private static void render3DChestplate(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType plateType, RenderType glowType
    ) {
        int[] pal = resolveArmorPalette(stack);
        // 3D Torso chestplate breastplate relief + glowing sternum core
        ps.pushPose();
        model.body.translateAndRotate(ps);
        col.submitCustomGeometry(ps, plateType, (pose, vc) -> {
            drawTexturedBox(pose, vc, -0.21f, 0.08f, -0.17f, 0.21f, 0.34f, -0.12f, pal[0], pal[1], pal[2], 248, light);
            drawTexturedBox(pose, vc, -0.17f, 0.36f, -0.16f, 0.17f, 0.62f, -0.12f, (int) (pal[0] * 0.85), (int) (pal[1] * 0.85), (int) (pal[2] * 0.85), 246, light);
        });
        col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                drawDiamondCrystal(pose, vc, 0f, 0.21f, -0.18f, 0.045f, 0.075f, 6, pal[3], pal[4], pal[5], 250, FULL_BRIGHT)
        );
        ps.popPose();

        // Sculpted 3D Shoulder Pauldrons on both arms
        for (int armIdx = 0; armIdx < 2; armIdx++) {
            final int side = armIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (armIdx == 0) {
                model.leftArm.translateAndRotate(ps);
            } else {
                model.rightArm.translateAndRotate(ps);
            }
            ps.pushPose();
            ps.translate(side * 0.03f, -0.08f, 0f);
            ps.rotate(Axis.ZP.rotationDegrees(side * -14.0f));
            col.submitCustomGeometry(ps, plateType, (pose, vc) -> {
                drawTexturedBox(pose, vc, -0.17f, -0.13f, -0.17f, 0.17f, 0.10f, 0.17f, pal[0], pal[1], pal[2], 252, light);
                drawSplineTube(pose, vc, new float[][]{
                        {-0.16f, -0.13f, 0f, 0.022f},
                        {side * 0.02f, -0.16f, 0f, 0.026f},
                        {0.16f, -0.13f, 0f, 0.022f}
                }, 6, pal[3], pal[4], pal[5], 240, FULL_BRIGHT);
            });
            col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                    drawDiamondCrystal(pose, vc, side * 0.16f, -0.02f, 0f, 0.026f, 0.052f, 5, pal[3], pal[4], pal[5], 245, FULL_BRIGHT)
            );
            ps.popPose();
            ps.popPose();
        }
    }

    private static void render3DLeggings(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType plateType, RenderType glowType
    ) {
        int[] pal = resolveArmorPalette(stack);
        for (int legIdx = 0; legIdx < 2; legIdx++) {
            final int side = legIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (legIdx == 0) {
                model.leftLeg.translateAndRotate(ps);
            } else {
                model.rightLeg.translateAndRotate(ps);
            }
            // Side Hip Tasset + Knee Armor Plate + Glowing Knee Jewel
            col.submitCustomGeometry(ps, plateType, (pose, vc) -> {
                drawTexturedBox(pose, vc, side * 0.07f, 0.02f, -0.14f, side * 0.17f, 0.24f, 0.14f, pal[0], pal[1], pal[2], 248, light);
                drawTexturedBox(pose, vc, -0.11f, 0.27f, -0.17f, 0.11f, 0.40f, -0.12f, pal[0], pal[1], pal[2], 248, light);
            });
            col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                    drawDiamondCrystal(pose, vc, 0f, 0.335f, -0.175f, 0.022f, 0.038f, 5, pal[3], pal[4], pal[5], 240, FULL_BRIGHT)
            );
            ps.popPose();
        }
    }

    private static void render3DBoots(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType plateType, RenderType glowType
    ) {
        int[] pal = resolveArmorPalette(stack);
        for (int legIdx = 0; legIdx < 2; legIdx++) {
            final int side = legIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (legIdx == 0) {
                model.leftLeg.translateAndRotate(ps);
            } else {
                model.rightLeg.translateAndRotate(ps);
            }
            // Armored toe cap + glowing ankle trim spur
            col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                    drawTexturedBox(pose, vc, -0.12f, 0.56f, -0.18f, 0.12f, 0.72f, 0.14f, pal[0], pal[1], pal[2], 248, light)
            );
            col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                    drawSplineTube(pose, vc, new float[][]{
                            {side * 0.12f, 0.62f, -0.02f, 0.016f},
                            {side * 0.16f, 0.55f, 0.08f, 0.014f},
                            {side * 0.19f, 0.48f, 0.18f, 0.005f}
                    }, 5, pal[3], pal[4], pal[5], 240, FULL_BRIGHT)
            );
            ps.popPose();
        }
    }

    private static int[] resolveArmorPalette(ItemStack stack) {
        String path = BuiltInRegistries.ITEM.getKey(stack.getItem()).getPath();
        // [plateR, plateG, plateB, glowR, glowG, glowB]
        int[] pal;
        if (path.contains("netherite")) {
            pal = new int[]{46, 38, 56, 192, 132, 252};
        } else if (path.contains("diamond")) {
            pal = new int[]{34, 192, 212, 165, 243, 252};
        } else if (path.contains("gold")) {
            pal = new int[]{245, 190, 46, 254, 240, 138};
        } else if (path.contains("copper")) {
            pal = new int[]{208, 114, 70, 110, 231, 183};
        } else if (path.contains("chainmail")) {
            pal = new int[]{140, 155, 175, 168, 85, 247};
        } else if (path.contains("turtle")) {
            pal = new int[]{34, 197, 94, 134, 239, 172};
        } else if (path.contains("leather")) {
            pal = new int[]{142, 92, 58, 251, 191, 36};
        } else {
            pal = new int[]{198, 208, 222, 192, 132, 252};
        }

        // Override glowing trim accent dynamically when player equips an ArmorTrim!
        if (ObsidianHudConfig.isEpicArmorGlowingTrimsEnabled()) {
            ArmorTrim trim = stack.get(DataComponents.TRIM);
            if (trim != null && trim.material() != null && trim.material().value() != null) {
                String pId = trim.material().value().paletteId().getPath();
                if (pId.contains("amethyst")) { pal[3] = 192; pal[4] = 84; pal[5] = 252; }
                else if (pId.contains("emerald")) { pal[3] = 52; pal[4] = 211; pal[5] = 153; }
                else if (pId.contains("redstone")) { pal[3] = 248; pal[4] = 63; pal[5] = 74; }
                else if (pId.contains("diamond")) { pal[3] = 34; pal[4] = 211; pal[5] = 238; }
                else if (pId.contains("gold")) { pal[3] = 250; pal[4] = 204; pal[5] = 21; }
                else if (pId.contains("lapis")) { pal[3] = 59; pal[4] = 130; pal[5] = 246; }
                else if (pId.contains("copper")) { pal[3] = 249; pal[4] = 115; pal[5] = 22; }
                else if (pId.contains("quartz")) { pal[3] = 248; pal[4] = 250; pal[5] = 252; }
                else if (pId.contains("resin")) { pal[3] = 251; pal[4] = 146; pal[5] = 60; }
                else if (pId.contains("netherite")) { pal[3] = 168; pal[4] = 85; pal[5] = 247; }
            }
        }
        return pal;
    }
}
