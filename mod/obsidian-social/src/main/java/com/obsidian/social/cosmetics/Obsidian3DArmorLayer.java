package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.IrisBridge;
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
 * Obsidian Epic 3D Armor (v4.1) — chunky, layered, Model-Foundry-inspired plates.
 *
 * <p>Every vanilla armor material gets its own sculpted silhouette, palette and accent:
 * netherite war-plates with horns, diamond crystal-guard, ornate gold filigree,
 * copper verdigris, chainmail rings, leather straps and clean iron plates.
 * Everything is tinted from a neutral HD armor texture, so gold stays gold and
 * copper stays copper (no more blue-steel wash).</p>
 */
public final class Obsidian3DArmorLayer extends RenderLayer<AvatarRenderState, PlayerModel> {

    private record ArmorStyle(
            int[] pal,
            int accentRgb,
            float thickness,
            boolean spikes,
            boolean chain,
            boolean leather,
            boolean ornate,
            boolean netherite
    ) {}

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
        if (IrisBridge.isRenderingShadowPass()) return;

        PlayerModel model = this.getParentModel();
        RenderType glowType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        if (state.headEquipment != null && !state.headEquipment.isEmpty()) {
            render3DHelmet(ps, col, model, lightCoords, state.headEquipment, glowType);
        }
        if (state.chestEquipment != null && !state.chestEquipment.isEmpty()) {
            render3DChestplate(ps, col, model, lightCoords, state.chestEquipment, glowType);
        }
        if (state.legsEquipment != null && !state.legsEquipment.isEmpty()) {
            render3DLeggings(ps, col, model, lightCoords, state.legsEquipment, glowType);
        }
        if (state.feetEquipment != null && !state.feetEquipment.isEmpty()) {
            render3DBoots(ps, col, model, lightCoords, state.feetEquipment, glowType);
        }
    }

    // =====================================================================
    // HELMET — crown band, cheek guards, crest fin, nape guard, horns
    // =====================================================================
    private static void render3DHelmet(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType glowType
    ) {
        ArmorStyle st = resolveArmorStyle(stack);
        RenderType plateType = plateType(st);
        RenderType accentType = accentType(plateType, glowType);
        int glowA = glowAlpha();

        ps.pushPose();
        model.head.translateAndRotate(ps);

        // Nape / neck guard
        plate(ps, col, plateType, light, st, 0.90f, -0.23f, -0.14f, 0.20f, 0.23f, 0.055f, 0.31f);
        // Main forehead crown band (leaves the face open)
        plate(ps, col, plateType, light, st, 1.00f, -0.295f, -0.345f, -0.30f, 0.295f, -0.225f, 0.295f);
        // Raised top crown plate
        plate(ps, col, plateType, light, st, 1.06f, -0.25f, -0.505f, -0.235f, 0.25f, -0.36f, 0.255f);
        // Thin brow ridge
        plate(ps, col, plateType, light, st, 1.12f, -0.235f, -0.31f, -0.318f, 0.235f, -0.265f, -0.278f);
        // Central crest fin
        plate(ps, col, plateType, light, st, 0.88f, -0.032f, -0.645f, -0.18f, 0.032f, -0.455f, 0.305f);

        // Cheek guards (two sculpted side plates, slightly flared out)
        for (int s = -1; s <= 1; s += 2) {
            final int side = s;
            ps.pushPose();
            ps.translate(side * 0.278f, -0.205f, -0.035f);
            ps.rotate(Axis.ZP.rotationDegrees(side * -9.0f));
            ps.rotate(Axis.YP.rotationDegrees(side * 17.0f));
            plate(ps, col, plateType, light, st, 0.98f, -0.034f, -0.155f, -0.155f, 0.034f, 0.105f, 0.16f);
            // Side rivet
            stud(ps, col, plateType, light, st, 1.28f, side * 0.036f, -0.02f, 0.02f, 0.012f);
            ps.popPose();
        }

        // Glowing trim: brow line + crest spine
        glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                {-0.225f, -0.292f, -0.323f, 0.014f},
                {0f, -0.305f, -0.332f, 0.017f},
                {0.225f, -0.292f, -0.323f, 0.014f}
        });
        glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                {0f, -0.605f, -0.12f, 0.015f},
                {0f, -0.55f, 0.03f, 0.019f},
                {0f, -0.475f, 0.245f, 0.012f}
        });

        // Forehead gem
        crystal(ps, col, accentType, st, glowA, 0f, -0.382f, -0.345f, 0.034f, 0.052f, 6);

        if (st.spikes) {
            // Netherite / diamond war-horns
            for (int s = -1; s <= 1; s += 2) {
                final int side = s;
                int r = st.pal[0] + 14, g = st.pal[1] + 12, b = st.pal[2] + 18;
                col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {side * 0.245f, -0.44f, 0.015f, 0.038f},
                                {side * 0.33f, -0.56f, -0.03f, 0.026f},
                                {side * 0.395f, -0.665f, -0.075f, 0.006f}
                        }, 7, clampColor(r), clampColor(g), clampColor(b), 252, light)
                );
                glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                        {side * 0.29f, -0.50f, -0.01f, 0.008f},
                        {side * 0.35f, -0.60f, -0.05f, 0.005f}
                });
            }
        }

        if (st.ornate) {
            // Gold / copper filigree arcs over the crown
            for (int s = -1; s <= 1; s += 2) {
                final int side = s;
                glowTube(ps, col, accentType, st, Math.min(255, glowA - 25), light, new float[][]{
                        {side * 0.06f, -0.50f, -0.23f, 0.008f},
                        {side * 0.18f, -0.47f, -0.155f, 0.011f},
                        {side * 0.26f, -0.40f, -0.03f, 0.008f}
                });
            }
        }

        if (st.chain) {
            // Chainmail rings hanging from the nape
            for (int i = 0; i < 3; i++) {
                float z = 0.26f - i * 0.055f;
                ps.pushPose();
                ps.translate(0f, 0.045f, z);
                ps.rotate(Axis.XP.rotationDegrees(90f));
                col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.026f, 0.007f, 12, 5,
                                st.pal[0], st.pal[1], st.pal[2], 252, light)
                );
                ps.popPose();
            }
        }

        if (st.leather) {
            // Gold studs on the brow band
            for (int s = -1; s <= 1; s += 2) {
                stud(ps, col, accentType, light, st, 1.0f, s * 0.19f, -0.30f, -0.30f, 0.014f);
            }
        }

        ps.popPose();
    }

    // =====================================================================
    // CHEST — collar, breastplate, segmented abdomen, backplate, pauldrons
    // =====================================================================
    private static void render3DChestplate(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType glowType
    ) {
        ArmorStyle st = resolveArmorStyle(stack);
        RenderType plateType = plateType(st);
        RenderType accentType = accentType(plateType, glowType);
        int glowA = glowAlpha();

        ps.pushPose();
        model.body.translateAndRotate(ps);

        // Neck collar ring
        ps.pushPose();
        ps.translate(0f, 0.018f, 0f);
        int collarR = st.chain ? st.pal[0] : st.accentRgb >>> 16 & 0xFF;
        int collarG = st.chain ? st.pal[1] : st.accentRgb >>> 8 & 0xFF;
        int collarB = st.chain ? st.pal[2] : st.accentRgb & 0xFF;
        col.submitCustomGeometry(ps, accentType, (pose, vc) ->
                drawSmoothTorus(pose, vc, 0.148f, st.chain ? 0.013f : 0.018f, 18, 6,
                        collarR, collarG, collarB, glowA, FULL_BRIGHT)
        );
        ps.popPose();

        // Main upper breastplate (wide, beveled)
        plate(ps, col, plateType, light, st, 1.00f, -0.26f, 0.045f, -0.195f, 0.26f, 0.31f, -0.095f);
        // Lower abdominal plate
        plate(ps, col, plateType, light, st, 0.92f, -0.225f, 0.315f, -0.185f, 0.225f, 0.52f, -0.10f);
        // Waist / belt wrap
        plate(ps, col, plateType, light, st, 1.06f, -0.25f, 0.53f, -0.175f, 0.25f, 0.675f, 0.175f);
        // Backplate
        plate(ps, col, plateType, light, st, 0.82f, -0.235f, 0.06f, 0.10f, 0.235f, 0.52f, 0.18f);
        // Side rib plates
        for (int s = -1; s <= 1; s += 2) {
            final int side = s;
            plate(ps, col, plateType, light, st, 0.88f,
                    side * 0.255f, 0.10f, -0.16f, side * 0.285f, 0.50f, 0.145f);
        }

        // Segmented abdominal bands (chunky layered look)
        for (int i = 0; i < 3; i++) {
            float y0 = 0.33f + i * 0.058f;
            plate(ps, col, plateType, light, st, 1.02f - i * 0.05f,
                    -0.19f + i * 0.006f, y0, -0.202f,
                    0.19f - i * 0.006f, y0 + 0.041f, -0.168f);
        }

        // Sternum ridge
        plate(ps, col, plateType, light, st, 1.14f, -0.04f, 0.06f, -0.215f, 0.04f, 0.49f, -0.19f);

        // Glowing V-trim across the chest
        glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                {-0.205f, 0.285f, -0.20f, 0.013f},
                {0f, 0.20f, -0.218f, 0.017f},
                {0.205f, 0.285f, -0.20f, 0.013f}
        });
        // Belt trim
        glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                {-0.215f, 0.545f, -0.183f, 0.011f},
                {0f, 0.53f, -0.19f, 0.014f},
                {0.215f, 0.545f, -0.183f, 0.011f}
        });

        // Sternum energy core
        crystal(ps, col, accentType, st, glowA, 0f, 0.235f, -0.215f, 0.052f, 0.078f, 6);

        if (st.ornate) {
            for (int s = -1; s <= 1; s += 2) {
                final int side = s;
                glowTube(ps, col, accentType, st, Math.min(255, glowA - 30), light, new float[][]{
                        {side * 0.055f, 0.30f, -0.208f, 0.007f},
                        {side * 0.14f, 0.39f, -0.192f, 0.009f},
                        {side * 0.19f, 0.50f, -0.176f, 0.006f}
                });
            }
        }

        if (st.chain) {
            // Chain skirt rings along the belt
            for (int s = -1; s <= 1; s += 2) {
                for (int i = 0; i < 3; i++) {
                    float z = -0.10f + i * 0.085f;
                    ps.pushPose();
                    ps.translate(s * 0.19f, 0.68f, z);
                    ps.rotate(Axis.XP.rotationDegrees(90f));
                    col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                            drawSmoothTorus(pose, vc, 0.027f, 0.007f, 12, 5,
                                    st.pal[0], st.pal[1], st.pal[2], 252, light)
                    );
                    ps.popPose();
                }
            }
        }

        if (st.leather) {
            // Stitched gold studs across the chest
            for (int s = -1; s <= 1; s += 2) {
                stud(ps, col, accentType, light, st, 1.0f, s * 0.175f, 0.12f, -0.205f, 0.014f);
                stud(ps, col, accentType, light, st, 1.0f, s * 0.16f, 0.46f, -0.198f, 0.013f);
            }
        }

        ps.popPose();

        // -------------------------------------------------------------
        // Layered pauldrons on both arms
        // -------------------------------------------------------------
        for (int armIdx = 0; armIdx < 2; armIdx++) {
            final int side = armIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (armIdx == 0) {
                model.leftArm.translateAndRotate(ps);
            } else {
                model.rightArm.translateAndRotate(ps);
            }
            ps.pushPose();
            ps.translate(side * 0.02f, -0.10f, 0f);
            ps.rotate(Axis.ZP.rotationDegrees(side * -12.0f));

            // Three overlapping shoulder plates
            plate(ps, col, plateType, light, st, 1.04f, -0.185f, -0.11f, -0.19f, 0.185f, 0.00f, 0.19f);
            plate(ps, col, plateType, light, st, 0.96f, -0.205f, 0.005f, -0.17f, 0.205f, 0.085f, 0.17f);
            plate(ps, col, plateType, light, st, 0.88f, -0.20f, 0.08f, -0.15f, 0.20f, 0.145f, 0.15f);

            // Outer rim trim
            glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                    {-0.19f, 0.115f, -0.155f, 0.010f},
                    {0f, 0.15f, -0.17f, 0.013f},
                    {0.19f, 0.115f, -0.155f, 0.010f}
            });

            // Outer shoulder gem
            crystal(ps, col, accentType, st, glowA,
                    side * 0.155f, -0.035f, 0.10f, 0.033f, 0.055f, 5);

            // Rivets along the outer edge
            for (int i = 0; i < 3; i++) {
                stud(ps, col, plateType, light, st, 1.30f,
                        side * 0.185f, 0.055f, -0.11f + i * 0.11f, 0.013f);
            }

            if (st.spikes) {
                // Upward war-spike
                col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {side * 0.14f, -0.045f, 0.02f, 0.030f},
                                {side * 0.195f, -0.16f, 0.045f, 0.019f},
                                {side * 0.225f, -0.275f, 0.065f, 0.004f}
                        }, 6, clampColor(st.pal[0] + 16), clampColor(st.pal[1] + 12),
                                clampColor(st.pal[2] + 20), 252, light)
                );
            }

            if (st.chain) {
                for (int i = 0; i < 3; i++) {
                    float z = -0.09f + i * 0.085f;
                    ps.pushPose();
                    ps.translate(side * 0.185f, 0.16f, z);
                    ps.rotate(Axis.XP.rotationDegrees(90f));
                    col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                            drawSmoothTorus(pose, vc, 0.028f, 0.007f, 12, 5,
                                    st.pal[0], st.pal[1], st.pal[2], 252, light)
                    );
                    ps.popPose();
                }
            }

            ps.popPose();
            ps.popPose();
        }
    }

    // =====================================================================
    // LEGGINGS — layered hip tassets, thigh plate, knee cop & gem
    // =====================================================================
    private static void render3DLeggings(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType glowType
    ) {
        ArmorStyle st = resolveArmorStyle(stack);
        RenderType plateType = plateType(st);
        RenderType accentType = accentType(plateType, glowType);
        int glowA = glowAlpha();

        for (int legIdx = 0; legIdx < 2; legIdx++) {
            final int side = legIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (legIdx == 0) {
                model.leftLeg.translateAndRotate(ps);
            } else {
                model.rightLeg.translateAndRotate(ps);
            }

            // Top hip tasset, slightly flared outward
            ps.pushPose();
            ps.translate(side * 0.012f, 0f, 0f);
            ps.rotate(Axis.ZP.rotationDegrees(side * 7.0f));
            plate(ps, col, plateType, light, st, 1.02f, -0.15f, -0.015f, -0.16f, 0.15f, 0.135f, 0.16f);
            plate(ps, col, plateType, light, st, 0.94f, -0.138f, 0.115f, -0.152f, 0.138f, 0.235f, 0.152f);
            ps.popPose();

            // Front thigh plate
            plate(ps, col, plateType, light, st, 0.98f, -0.118f, 0.20f, -0.176f, 0.118f, 0.345f, -0.085f);
            // Knee cop
            plate(ps, col, plateType, light, st, 1.06f, -0.138f, 0.335f, -0.19f, 0.138f, 0.445f, -0.08f);
            // Outer fin
            plate(ps, col, plateType, light, st, 0.90f,
                    side * 0.118f, 0.19f, -0.115f, side * 0.165f, 0.37f, 0.12f);
            // Back thigh band
            plate(ps, col, plateType, light, st, 0.80f, -0.112f, 0.21f, 0.09f, 0.112f, 0.36f, 0.158f);

            // Tasset trim
            glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                    {-0.145f, 0.225f, -0.127f, 0.009f},
                    {0f, 0.245f, -0.140f, 0.011f},
                    {0.145f, 0.225f, -0.127f, 0.009f}
            });
            // Knee gem
            crystal(ps, col, accentType, st, glowA, 0f, 0.385f, -0.205f, 0.030f, 0.048f, 5);

            if (st.chain) {
                for (int i = 0; i < 2; i++) {
                    ps.pushPose();
                    ps.translate(side * 0.16f, 0.25f - i * 0.06f, -0.02f);
                    ps.rotate(Axis.XP.rotationDegrees(90f));
                    col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                            drawSmoothTorus(pose, vc, 0.025f, 0.0065f, 12, 5,
                                    st.pal[0], st.pal[1], st.pal[2], 252, light)
                    );
                    ps.popPose();
                }
            }

            if (st.leather) {
                stud(ps, col, accentType, light, st, 1.0f, side * 0.128f, 0.245f, -0.14f, 0.012f);
            }

            ps.popPose();
        }
    }

    // =====================================================================
    // BOOTS — layered sabatons, ankle cuff, heel, toe rim & spur
    // =====================================================================
    private static void render3DBoots(
            PoseStack ps, SubmitNodeCollector col, PlayerModel model, int light,
            ItemStack stack, RenderType glowType
    ) {
        ArmorStyle st = resolveArmorStyle(stack);
        RenderType plateType = plateType(st);
        RenderType accentType = accentType(plateType, glowType);
        int glowA = glowAlpha();

        for (int legIdx = 0; legIdx < 2; legIdx++) {
            final int side = legIdx == 0 ? 1 : -1;
            ps.pushPose();
            if (legIdx == 0) {
                model.leftLeg.translateAndRotate(ps);
            } else {
                model.rightLeg.translateAndRotate(ps);
            }

            // Ankle cuff
            plate(ps, col, plateType, light, st, 1.02f, -0.142f, 0.47f, -0.155f, 0.142f, 0.585f, 0.155f);
            // Sabaton toe cap
            plate(ps, col, plateType, light, st, 1.06f, -0.125f, 0.55f, -0.205f, 0.125f, 0.72f, -0.015f);
            // Heel guard
            plate(ps, col, plateType, light, st, 0.90f, -0.12f, 0.55f, 0.02f, 0.12f, 0.72f, 0.15f);
            // Sole rim
            plate(ps, col, plateType, light, st, 1.14f, -0.13f, 0.70f, -0.215f, 0.13f, 0.745f, 0.155f);
            // Shin flare above the cuff
            plate(ps, col, plateType, light, st, 0.84f, -0.11f, 0.34f, -0.165f, 0.11f, 0.49f, -0.055f);

            // Toe cap trim + ankle ring
            glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                    {-0.112f, 0.585f, -0.207f, 0.008f},
                    {0f, 0.60f, -0.214f, 0.010f},
                    {0.112f, 0.585f, -0.207f, 0.008f}
            });
            glowTube(ps, col, accentType, st, glowA, light, new float[][]{
                    {-0.13f, 0.535f, -0.15f, 0.007f},
                    {0f, 0.53f, -0.16f, 0.009f},
                    {0.13f, 0.535f, -0.15f, 0.007f}
            });

            if (st.spikes) {
                // Heel spur
                col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {side * 0.10f, 0.62f, 0.12f, 0.020f},
                                {side * 0.15f, 0.56f, 0.20f, 0.013f},
                                {side * 0.19f, 0.50f, 0.275f, 0.003f}
                        }, 5, clampColor(st.pal[0] + 14), clampColor(st.pal[1] + 10),
                                clampColor(st.pal[2] + 16), 252, light)
                );
            }

            if (st.chain) {
                ps.pushPose();
                ps.translate(side * 0.13f, 0.60f, 0.09f);
                ps.rotate(Axis.XP.rotationDegrees(90f));
                col.submitCustomGeometry(ps, plateType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.026f, 0.0065f, 12, 5,
                                st.pal[0], st.pal[1], st.pal[2], 252, light)
                );
                ps.popPose();
            }

            if (st.leather) {
                stud(ps, col, accentType, light, st, 1.0f, side * 0.12f, 0.53f, -0.155f, 0.012f);
            }

            ps.popPose();
        }
    }

    // =====================================================================
    // MATERIAL PROFILES
    // =====================================================================
    private static ArmorStyle resolveArmorStyle(ItemStack stack) {
        String path = BuiltInRegistries.ITEM.getKey(stack.getItem()).getPath();
        // [plateR, plateG, plateB, glowR, glowG, glowB]
        int[] pal;
        int accent;
        float thickness;
        boolean spikes = false;
        boolean chain = false;
        boolean leather = false;
        boolean ornate = false;
        boolean netherite = false;

        if (path.contains("netherite")) {
            pal = new int[]{62, 52, 72, 192, 132, 252};
            accent = 0xC084FC;
            thickness = 1.14f;
            spikes = true;
            netherite = true;
        } else if (path.contains("diamond")) {
            pal = new int[]{68, 205, 220, 125, 245, 255};
            accent = 0x8DF7FF;
            thickness = 1.08f;
            spikes = true;
        } else if (path.contains("gold")) {
            pal = new int[]{246, 192, 48, 255, 232, 128};
            accent = 0xFFE36E;
            thickness = 1.02f;
            ornate = true;
        } else if (path.contains("copper")) {
            pal = new int[]{210, 116, 72, 110, 231, 183};
            accent = 0x5EEAD4;
            thickness = 1.03f;
            ornate = true;
        } else if (path.contains("chainmail")) {
            pal = new int[]{150, 166, 188, 186, 205, 228};
            accent = 0xBCCBE0;
            thickness = 0.86f;
            chain = true;
        } else if (path.contains("turtle")) {
            pal = new int[]{62, 154, 88, 134, 239, 172};
            accent = 0x86EFAC;
            thickness = 1.06f;
        } else if (path.contains("leather")) {
            pal = new int[]{152, 98, 60, 251, 191, 36};
            accent = 0xFBBF24;
            thickness = 0.90f;
            leather = true;
        } else {
            pal = new int[]{198, 210, 224, 176, 205, 255};
            accent = 0xBFD7FF;
            thickness = 1.00f;
        }

        // ArmorTrim overrides the glow accent (Amethyst, Emerald, Redstone, ...)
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

        return new ArmorStyle(pal, accent, thickness, spikes, chain, leather, ornate, netherite);
    }

    private static RenderType plateType(ArmorStyle st) {
        net.minecraft.resources.Identifier tex = st.chain
                ? TEX_ARMOR_CHAIN
                : (st.leather ? TEX_ARMOR_LEATHER : TEX_ARMOR_PLATE);
        return RenderTypes.entityTranslucent(tex);
    }

    private static RenderType accentType(RenderType plateType, RenderType glowType) {
        return ObsidianHudConfig.isEpicArmorGlowingTrimsEnabled() ? glowType : plateType;
    }

    private static int glowAlpha() {
        double boost = ObsidianHudConfig.getEpicArmorEmissiveBoost();
        return (int) Math.round(Math.max(150.0, Math.min(255.0, 165.0 + 95.0 * boost)));
    }

    // =====================================================================
    // SMALL GEOMETRY HELPERS
    // =====================================================================
    private static void plate(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType type,
            int light,
            ArmorStyle st,
            float tone,
            float x1, float y1, float z1,
            float x2, float y2, float z2
    ) {
        float minX = Math.min(x1, x2);
        float minY = Math.min(y1, y2);
        float minZ = Math.min(z1, z2);
        float maxX = Math.max(x1, x2);
        float maxY = Math.max(y1, y2);
        float maxZ = Math.max(z1, z2);
        int r = clampColor((int) (st.pal[0] * tone));
        int g = clampColor((int) (st.pal[1] * tone));
        int b = clampColor((int) (st.pal[2] * tone));
        col.submitCustomGeometry(ps, type, (pose, vc) ->
                drawTexturedBox(pose, vc, minX, minY, minZ, maxX, maxY, maxZ, r, g, b, 252, light)
        );
    }

    private static void stud(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType type,
            int light,
            ArmorStyle st,
            float tone,
            float x, float y, float z, float s
    ) {
        int r = clampColor((int) (st.pal[0] * tone));
        int g = clampColor((int) (st.pal[1] * tone));
        int b = clampColor((int) (st.pal[2] * tone));
        col.submitCustomGeometry(ps, type, (pose, vc) ->
                drawTexturedBox(pose, vc, x - s, y - s, z - s, x + s, y + s, z + s, r, g, b, 255, light)
        );
    }

    private static void glowTube(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType type,
            ArmorStyle st,
            int alpha,
            int light,
            float[][] knots
    ) {
        int r = st.pal[3], g = st.pal[4], b = st.pal[5];
        col.submitCustomGeometry(ps, type, (pose, vc) ->
                drawSplineTube(pose, vc, knots, 6, r, g, b, alpha, light)
        );
    }

    private static void crystal(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType type,
            ArmorStyle st,
            int alpha,
            float x, float y, float z,
            float radius, float halfHeight, int sides
    ) {
        int r = st.pal[3], g = st.pal[4], b = st.pal[5];
        col.submitCustomGeometry(ps, type, (pose, vc) ->
                drawDiamondCrystal(pose, vc, x, y, z, radius, halfHeight, sides, r, g, b, alpha, FULL_BRIGHT)
        );
    }

    private static int clampColor(int v) {
        return Math.max(0, Math.min(255, v));
    }
}
