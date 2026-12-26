package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.IrisBridge;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;

import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * Lunar-grade textured & articulated 3D cosmetics renderer for Obsidian Client.
 * Uses 12 custom HD textures + multi-jointed bones, feathered fans, smooth tori,
 * curved spline horns, UV-spheres, billowing dragon membranes, and multi-part 3D pets.
 */
public final class ObsidianCosmeticsLayer extends RenderLayer<AvatarRenderState, PlayerModel> {
    static final Identifier TEX_WHITE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/white.png");
    static final Identifier TEX_WING_DRAGON = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_dragon.png");
    static final Identifier TEX_WING_FEATHER = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_feather.png");
    static final Identifier TEX_WING_CYBER = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_cyber.png");
    static final Identifier TEX_METAL_GOLD = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/metal_gold.png");
    static final Identifier TEX_ARMOR_PLATE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_plate.png");
    static final Identifier TEX_ARMOR_CHAIN = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_chain.png");
    static final Identifier TEX_ARMOR_LEATHER = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_leather.png");
    static final Identifier TEX_ARMOR_MF_GOLD = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_mf_gold.png");
    static final Identifier TEX_ARMOR_MF_DIAMOND = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_mf_diamond.png");
    static final Identifier TEX_ARMOR_MF_LEATHER = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_mf_leather.png");
    static final Identifier TEX_ARMOR_MF_IRON = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_mf_iron.png");
    static final Identifier TEX_ARMOR_MF_NETHERITE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_mf_netherite.png");
    static final Identifier TEX_ARMOR_MF_CHAINMAIL = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_mf_chainmail.png");
    static final Identifier TEX_ARMOR_MF_COPPER = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/armor_mf_copper.png");
    static final Identifier TEX_HORN_OBSIDIAN = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/horn_obsidian.png");
    static final Identifier TEX_HALO_RUNE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/halo_rune.png");
    static final Identifier TEX_CRYSTAL = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/crystal_facet.png");
    static final Identifier TEX_FABRIC = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/fabric_weave.png");
    static final Identifier TEX_PET_SCALES = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/pet_scales.png");
    static final Identifier TEX_PET_TECH = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/pet_tech.png");
    static final Identifier TEX_PET_BEE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/pet_bee_fur.png");
    static final Identifier TEX_PET_SLIME = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/pet_slime_gel.png");
    static final Identifier TEX_THASUP_HORN = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/thasup_horn.png");
    static final Identifier TEX_THASUP_HALO = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/thasup_halo.png");
    static final Identifier TEX_OBSIDIAN_PET = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/obsidian_block_pet.png");
    static final Identifier TEX_WING_BUTTERFLY = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_butterfly.png");
    static final Identifier TEX_BLADE_AMETHYST = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/blade_amethyst.png");
    static final Identifier TEX_PET_WARDEN = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/pet_warden_sculk.png");
    static final Identifier TEX_WING_LIQUID_GLASS = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_liquid_glass.png");
    static final Identifier TEX_WING_NETHER_PORTAL = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_nether_portal.png");
    static final Identifier TEX_WING_DRAGON_EMERALD = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_dragon_emerald.png");
    static final Identifier TEX_WING_DEMON_CRIMSON = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_demon_crimson.png");
    static final Identifier TEX_WING_EARTH_ELEMENTAL = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_earth_elemental.png");
    static final Identifier TEX_WING_CRYSTAL_AMETHYST = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_crystal_amethyst.png");
    static final Identifier TEX_WING_CYBER_ORANGE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_cyber_orange.png");
    static final Identifier TEX_WING_ICE_FROST = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_ice_frost.png");
    static final Identifier TEX_WING_EYE_SERAPH = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_eye_seraph.png");
    static final Identifier TEX_WING_GALAXY_BLACK = Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/wing_galaxy_black.png");

    /**
     * Authentic Lunar Client 2-segment articulated pixel-art cutout wing (only 2 double-sided quads per side!).
     */
    static void renderCrispPixelWing(
            PoseStack ps,
            SubmitNodeCollector col,
            int s,
            float outerFlap,
            int light,
            Identifier tex,
            boolean emissive
    ) {
        RenderType rt = emissive
                ? RenderTypes.entityTranslucentEmissive(tex)
                : RenderTypes.entityCutout(tex);
        int l = emissive ? FULL_BRIGHT : light;
        final float splitU = 0.46f;
        final float innerSpan = 0.56f;
        final float outerSpan = 0.66f;
        final float yTop = -0.44f;
        final float yBot = 0.52f;

        // Inner panel (root -> elbow)
        col.submitCustomGeometry(ps, rt, (pose, vc) ->
                quadDoubleSided(
                        pose, vc,
                        0f, yTop, 0f, 0f, 0f,
                        s * innerSpan, yTop - 0.04f, 0.04f, splitU, 0f,
                        s * innerSpan, yBot - 0.02f, 0.04f, splitU, 1f,
                        0f, yBot, 0f, 0f, 1f,
                        255, 255, 255, 255, l
                )
        );
        // Hinged outer panel (elbow -> wingtip)
        ps.pushPose();
        ps.translate(s * innerSpan, 0f, 0.04f);
        ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap * 0.72f));
        col.submitCustomGeometry(ps, rt, (pose, vc) ->
                quadDoubleSided(
                        pose, vc,
                        0f, yTop - 0.04f, 0f, splitU, 0f,
                        s * outerSpan, yTop - 0.06f, 0.02f, 1f, 0f,
                        s * outerSpan, yBot - 0.04f, 0.02f, 1f, 1f,
                        0f, yBot - 0.02f, 0f, splitU, 1f,
                        255, 255, 255, 255, l
                )
        );
        ps.popPose();
    }

    public ObsidianCosmeticsLayer(RenderLayerParent<AvatarRenderState, PlayerModel> parent) {
        super(parent);
    }

    @Override
    public void submit(
            PoseStack poseStack,
            SubmitNodeCollector collector,
            int lightCoords,
            AvatarRenderState state,
            float yRot,
            float xRot
    ) {
        if (state == null || state.isSpectator || state.isInvisible) return;
        if (state.distanceToCameraSq > 48.0 * 48.0) return;
        if (IrisBridge.isRenderingShadowPass()) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        Entity ent = mc.level.getEntity(state.id);
        if (!(ent instanceof Player player)) return;

        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(player.getScoreboardName());
        if (peer == null || !peer.hasAny3DCosmetic()) return;

        double t = System.currentTimeMillis() / 1000.0;
        PlayerModel model = this.getParentModel();
        boolean fastMotion = player.isSprinting() || state.fallFlyingTimeInTicks > 0;

        if (peer.wingsId != null && !peer.wingsId.isBlank()) {
            renderWings3D(poseStack, collector, model, lightCoords, peer.wingsId, t, fastMotion);
        }
        if (peer.haloId != null && !peer.haloId.isBlank()) {
            renderHalo3D(poseStack, collector, model, lightCoords, peer.haloId, t);
        }
        if (peer.bandanaId != null && !peer.bandanaId.isBlank()) {
            renderBandana3D(poseStack, collector, model, lightCoords, peer.bandanaId, t);
        }
        if (peer.petId != null && !peer.petId.isBlank()) {
            renderPet3D(poseStack, collector, lightCoords, peer.petId, t);
        }
        if (peer.auraId != null && !peer.auraId.isBlank()
                && !com.obsidian.social.combat.ObsidianCombatOptimizer.shouldSuppressAuras()) {
            renderAura3D(poseStack, collector, peer.auraId, t);
        }
        if (peer.backId != null && !peer.backId.isBlank()) {
            renderBackGear3D(poseStack, collector, model, lightCoords, peer.backId, t, fastMotion);
        }
        if (peer.suitId != null && !peer.suitId.isBlank()) {
            ObsidianSuitsCompanionsRenderer.renderSuit3D(poseStack, collector, model, lightCoords, peer.suitId, t);
        }
        if (peer.companionId != null && !peer.companionId.isBlank()) {
            ObsidianSuitsCompanionsRenderer.renderCompanion3D(poseStack, collector, lightCoords, peer.companionId, t, fastMotion);
        }
    }

    // =========================================================================
    // 1. MULTI-JOINTED TEXTURED 3D WINGS (DRAGON MEMBRANE / 21 FEATHERS / CYBER)
    // =========================================================================
    private static void renderWings3D(
            PoseStack ps,
            SubmitNodeCollector col,
            PlayerModel model,
            int light,
            String wingsId,
            double t,
            boolean fastFlap
    ) {
        float speed = fastFlap ? 6.4f : 2.5f;
        float amp = fastFlap ? 24.0f : 12.5f;
        float innerFlap = (float) Math.sin(t * speed) * amp;
        // Outer wrist joint lags behind shoulder joint for organic folding wing motion!
        float outerFlap = (float) Math.sin(t * speed - 0.72) * (amp * 0.92f);
        float billow = (float) Math.cos(t * speed) * 0.055f;

        for (int side = -1; side <= 1; side += 2) {
            final int s = side;
            ps.pushPose();
            model.body.translateAndRotate(ps);
            ps.translate(s * 0.075f, 0.14f, 0.145f);
            ps.rotate(Axis.YP.rotationDegrees(-s * (25.0f + innerFlap)));
            ps.rotate(Axis.ZP.rotationDegrees(s * -7.0f));

            if (ObsidianExtraCosmetics.renderExtraWing(ps, col, s, outerFlap, billow, t, light, wingsId)) {
                ps.popPose();
                continue;
            }
            if ("wings-obsidian-dragon".equals(wingsId)) {
                renderArticulatedDragonWing(ps, col, s, outerFlap, billow, light, 118, 56, 225, 34, 211, 238);
            } else if ("wings-obsidian-amethyst".equals(wingsId)) {
                renderArticulatedDragonWing(ps, col, s, outerFlap, billow, light, 147, 51, 234, 233, 213, 255);
            } else if ("wings-butterfly-monarch".equals(wingsId)) {
                renderButterflyWing(ps, col, s, outerFlap, t, light);
            } else if ("wings-void-tentacles".equals(wingsId)) {
                renderVoidTentacles(ps, col, s, t, light);
            } else if ("wings-cyber-holo".equals(wingsId)) {
                renderCyberHoloWing(ps, col, s, outerFlap, t, light);
            } else {
                // Sculpted 21-feather 3-layer anatomical wings (Seraphim, Crystal Prism, Inferno Phoenix)
                int mainR = 248, mainG = 250, mainB = 255;
                int tipR = 253, tipG = 224, tipB = 71;
                if ("wings-crystal-prism".equals(wingsId)) {
                    mainR = 244; mainG = 114; mainB = 182;
                    tipR = 192; tipG = 132; tipB = 252;
                } else if ("wings-inferno-phoenix".equals(wingsId)) {
                    mainR = 244; mainG = 63; mainB = 94;
                    tipR = 251; tipG = 191; tipB = 36;
                }
                renderFeatheredAngelWing(ps, col, s, outerFlap, t, light, mainR, mainG, mainB, tipR, tipG, tipB);
            }

            ps.popPose();
        }
    }

    static void renderArticulatedDragonWing(
            PoseStack ps,
            SubmitNodeCollector col,
            int s,
            float outerFlap,
            float billow,
            int light,
            int mR, int mG, int mB,
            int gR, int gG, int gB
    ) {
        RenderType boneType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType membraneType = RenderTypes.entityTranslucent(TEX_WING_DRAGON);
        RenderType veinGlowType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        float elbowX = s * 0.42f;
        float elbowY = -0.22f;
        float elbowZ = 0.03f;

        // Inner shoulder -> elbow bone tube + inner propatagium membrane
        col.submitCustomGeometry(ps, boneType, (pose, vc) -> {
            float[][] armKnots = {
                    {0.0f, 0.02f, 0.0f, 0.036f},
                    {s * 0.20f, -0.11f, 0.015f, 0.030f},
                    {elbowX, elbowY, elbowZ, 0.028f}
            };
            drawSplineTube(pose, vc, armKnots, 8, 55, 38, 82, 255, light);
        });
        col.submitCustomGeometry(ps, membraneType, (pose, vc) ->
                drawWingMembraneWeb(
                        pose, vc,
                        0.0f, 0.02f, 0.0f,
                        0.0f, 0.34f, 0.02f,
                        elbowX, elbowY, elbowZ,
                        s * 0.36f, 0.28f, 0.03f,
                        billow * 0.7f, 0.0f, 0.33f,
                        mR, mG, mB, 240, light
                )
        );

        // Articulated Outer Joint (Elbow -> Wrist + 4 Curved Wing Fingers + Billowing Scaled Webbing!)
        ps.pushPose();
        ps.translate(elbowX, elbowY, elbowZ);
        ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap));

        float wristX = s * 0.22f;
        float wristY = -0.10f;
        float[][] fingers = {
                {s * 0.74f, -0.22f, 0.02f}, // Leading outer primary finger
                {s * 0.68f, 0.04f, 0.03f},  // Finger 2
                {s * 0.52f, 0.28f, 0.03f},  // Finger 3
                {s * 0.24f, 0.44f, 0.02f}   // Trailing inner finger
        };

        col.submitCustomGeometry(ps, boneType, (pose, vc) -> {
            // Forearm bone
            drawSplineTube(pose, vc, new float[][]{
                    {0f, 0f, 0f, 0.027f},
                    {wristX, wristY, 0.01f, 0.023f}
            }, 8, 62, 42, 95, 255, light);

            // Curved thumb talon claw at wrist
            drawSplineTube(pose, vc, new float[][]{
                    {wristX, wristY, 0.01f, 0.018f},
                    {wristX + s * 0.06f, wristY - 0.08f, -0.02f, 0.011f},
                    {wristX + s * 0.09f, wristY - 0.13f, -0.04f, 0.002f}
            }, 6, 220, 230, 245, 255, light);

            // 4 tapering curved wing finger bones
            for (float[] tip : fingers) {
                float midX = (wristX + tip[0]) * 0.52f;
                float midY = (wristY + tip[1]) * 0.48f - 0.03f;
                drawSplineTube(pose, vc, new float[][]{
                        {wristX, wristY, 0.01f, 0.018f},
                        {midX, midY, 0.025f, 0.012f},
                        {tip[0], tip[1], tip[2], 0.004f}
                }, 7, 72, 48, 112, 255, light);
            }
        });

        // glowing joint crystal at wrist
        col.submitCustomGeometry(ps, veinGlowType, (pose, vc) ->
                drawDiamondCrystal(pose, vc, wristX, wristY, 0.01f, 0.032f, 0.055f, 6, gR, gG, gB, 245, FULL_BRIGHT)
        );

        // 3 Curved Billowing Scaled Membranes stretched between the 4 fingers + forearm web
        col.submitCustomGeometry(ps, membraneType, (pose, vc) -> {
            drawWingMembraneWeb(pose, vc,
                    0f, 0f, 0f, -s * 0.06f, 0.50f, 0f,
                    wristX, wristY, 0.01f, fingers[3][0], fingers[3][1], fingers[3][2],
                    billow, 0.33f, 0.50f, mR, mG, mB, 242, light);
            for (int f = 0; f < 3; f++) {
                float uA = 0.50f + f * 0.165f;
                float uB = uA + 0.165f;
                drawWingMembraneWeb(pose, vc,
                        wristX, wristY, 0.01f, fingers[f + 1][0], fingers[f + 1][1], fingers[f + 1][2],
                        wristX, wristY, 0.01f, fingers[f][0], fingers[f][1], fingers[f][2],
                        billow * (1.1f - f * 0.15f), uA, uB, mR, mG, mB, 242, light);
            }
        });

        ps.popPose();
    }

    static void renderFeatheredAngelWing(
            PoseStack ps,
            SubmitNodeCollector col,
            int s,
            float outerFlap,
            double t,
            int light,
            int mainR, int mainG, int mainB,
            int tipR, int tipG, int tipB
    ) {
        RenderType featherType = RenderTypes.entityTranslucent(TEX_WING_FEATHER);
        RenderType featherGlow = RenderTypes.entityTranslucentEmissive(TEX_WING_FEATHER);
        RenderType archType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);

        // Sculpted upper golden/pearlescent wing arch bone
        col.submitCustomGeometry(ps, archType, (pose, vc) ->
                drawSplineTube(pose, vc, new float[][]{
                        {0f, 0.02f, 0f, 0.032f},
                        {s * 0.22f, -0.14f, 0.01f, 0.028f},
                        {s * 0.44f, -0.20f, 0.02f, 0.022f}
                }, 8, tipR, tipG, tipB, 255, light)
        );

        // Inner Secondary Feathers (7 overlapping curved textured feathers)
        for (int i = 0; i < 7; i++) {
            float frac = i / 6.0f;
            ps.pushPose();
            ps.translate(s * (0.06f + frac * 0.34f), -0.02f - frac * 0.15f, 0.01f);
            float angleZ = s * (58.0f - frac * 26.0f + (float) Math.sin(t * 3.2 + i * 0.4) * 2.5f);
            ps.rotate(Axis.ZP.rotationDegrees(angleZ));
            if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
            float len = 0.38f + (1.0f - Math.abs(frac - 0.4f)) * 0.14f;
            col.submitCustomGeometry(ps, featherType, (pose, vc) ->
                    drawSculptedFeather(pose, vc, len, 0.068f, 0.04f, 0.016f, mainR, mainG, mainB, 250, light)
            );
            ps.popPose();
        }

        // Upper Covert Feathers (5 glowing accent feathers layered in front/back)
        for (int i = 0; i < 5; i++) {
            float frac = i / 4.0f;
            ps.pushPose();
            ps.translate(s * (0.05f + frac * 0.32f), -0.04f - frac * 0.14f, 0.026f);
            ps.rotate(Axis.ZP.rotationDegrees(s * (52.0f - frac * 24.0f)));
            if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
            col.submitCustomGeometry(ps, featherGlow, (pose, vc) ->
                    drawSculptedFeather(pose, vc, 0.24f, 0.056f, 0.025f, 0.014f, tipR, tipG, tipB, 235, FULL_BRIGHT)
            );
            ps.popPose();
        }

        // Articulated Outer Joint: 9 Long Primary Flight Feathers fanning smoothly!
        ps.pushPose();
        ps.translate(s * 0.44f, -0.20f, 0.02f);
        ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap));

        col.submitCustomGeometry(ps, archType, (pose, vc) ->
                drawSplineTube(pose, vc, new float[][]{
                        {0f, 0f, 0f, 0.021f},
                        {s * 0.24f, -0.06f, 0.01f, 0.013f},
                        {s * 0.42f, -0.04f, 0.0f, 0.005f}
                }, 7, tipR, tipG, tipB, 255, light)
        );

        for (int i = 0; i < 9; i++) {
            float frac = i / 8.0f;
            ps.pushPose();
            ps.translate(s * (frac * 0.36f), -frac * 0.04f, 0.005f * (i % 2));
            // Fan from steep downward inner primary to sweeping horizontal outer tip primary!
            float fanDeg = 34.0f - frac * 46.0f + (float) Math.sin(t * 3.6 - i * 0.3) * 2.2f;
            ps.rotate(Axis.ZP.rotationDegrees(s * fanDeg));
            if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
            float len = 0.44f + (float) Math.sin(frac * Math.PI * 0.85) * 0.22f;
            final boolean isOuterTip = i >= 6;
            col.submitCustomGeometry(ps, isOuterTip ? featherGlow : featherType, (pose, vc) ->
                    drawSculptedFeather(
                            pose, vc, len, 0.064f, 0.05f, 0.016f,
                            isOuterTip ? tipR : mainR,
                            isOuterTip ? tipG : mainG,
                            isOuterTip ? tipB : mainB,
                            252, isOuterTip ? FULL_BRIGHT : light
                    )
            );
            ps.popPose();
        }
        ps.popPose();
    }

    private static void renderCyberHoloWing(
            PoseStack ps,
            SubmitNodeCollector col,
            int s,
            float outerFlap,
            double t,
            int light
    ) {
        RenderType techType = RenderTypes.entityTranslucent(TEX_PET_TECH);
        RenderType bladeGlow = RenderTypes.entityTranslucentEmissive(TEX_WING_CYBER);
        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        // Mechanical shoulder pylon + glowing plasma core
        col.submitCustomGeometry(ps, techType, (pose, vc) ->
                drawEllipsoid(pose, vc, s * 0.07f, -0.02f, 0.01f, 0.08f, 0.13f, 0.055f, 8, 10, 45, 58, 86, 255, light)
        );
        col.submitCustomGeometry(ps, crystalGlow, (pose, vc) ->
                drawDiamondCrystal(pose, vc, s * 0.09f, -0.02f, 0.03f, 0.042f, 0.075f, 6, 34, 211, 238, 250, FULL_BRIGHT)
        );

        // 6 Articulated Holographic Energy Blades with circuit texture
        ps.pushPose();
        ps.translate(s * 0.14f, -0.06f, 0.01f);
        ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap * 0.65f));
        for (int i = 0; i < 6; i++) {
            float frac = i / 5.0f;
            float hover = (float) Math.sin(t * 4.5 + i * 0.7) * 0.018f;
            ps.pushPose();
            ps.translate(s * (0.04f + frac * 0.12f), -0.14f + frac * 0.34f + hover, 0f);
            ps.rotate(Axis.ZP.rotationDegrees(s * (-18.0f + frac * 44.0f)));
            if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
            float bladeLen = 0.68f - frac * 0.22f;
            float bladeH = 0.085f - frac * 0.015f;
            final boolean accent = (i % 2 == 0);
            col.submitCustomGeometry(ps, bladeGlow, (pose, vc) ->
                    quadDoubleSided(
                            pose, vc,
                            0f, -bladeH, 0f, 0f, 0f,
                            bladeLen, -bladeH * 0.65f, 0.015f, 1f, 0f,
                            bladeLen * 0.92f, bladeH * 0.65f, -0.015f, 1f, 1f,
                            0f, bladeH, 0f, 0f, 1f,
                            accent ? 34 : 129, accent ? 211 : 140, accent ? 238 : 248, 235, FULL_BRIGHT
                    )
            );
            ps.popPose();
        }
        ps.popPose();
    }

    private static void renderButterflyWing(
            PoseStack ps,
            SubmitNodeCollector col,
            int s,
            float outerFlap,
            double t,
            int light
    ) {
        RenderType butterflyType = RenderTypes.entityTranslucent(TEX_WING_BUTTERFLY);
        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        ps.pushPose();
        ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap * 0.45f));
        col.submitCustomGeometry(ps, butterflyType, (pose, vc) -> {
            // Upper forewing panel
            quadDoubleSided(pose, vc,
                    0f, -0.32f, 0f, 0f, 0f,
                    s * 0.72f, -0.52f, 0.06f, 1f, 0f,
                    s * 0.68f, 0.14f, 0.04f, 1f, 1f,
                    0f, 0.08f, 0f, 0f, 1f,
                    255, 255, 255, 248, FULL_BRIGHT);
            // Lower hindwing panel
            quadDoubleSided(pose, vc,
                    0f, 0.05f, 0.01f, 0f, 0f,
                    s * 0.56f, 0.10f, 0.05f, 1f, 0f,
                    s * 0.44f, 0.54f, 0.02f, 1f, 1f,
                    0f, 0.40f, 0f, 0f, 1f,
                    235, 210, 255, 240, light);
        });
        col.submitCustomGeometry(ps, crystalGlow, (pose, vc) ->
                drawDiamondCrystal(pose, vc, s * 0.08f, 0.02f, -0.02f, 0.032f, 0.052f, 6, 253, 224, 71, 245, FULL_BRIGHT)
        );
        ps.popPose();
    }

    private static void renderVoidTentacles(
            PoseStack ps,
            SubmitNodeCollector col,
            int s,
            double t,
            int light
    ) {
        RenderType darkTent = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType tipGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        for (int i = 0; i < 3; i++) {
            float yOff = -0.08f + i * 0.18f;
            float w1 = (float) Math.sin(t * 3.4 + i * 1.3 + s) * 0.08f;
            float w2 = (float) Math.cos(t * 3.8 + i * 1.7 + s) * 0.11f;
            final float tipX = s * (0.68f - i * 0.06f) + w1;
            final float tipY = yOff - 0.14f + i * 0.08f + w2;
            final float tipZ = 0.22f + i * 0.05f;
            final float rBase = 0.048f - i * 0.007f;
            col.submitCustomGeometry(ps, darkTent, (pose, vc) ->
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, yOff, 0f, rBase},
                            {s * 0.24f, yOff - 0.10f + w1 * 0.5f, 0.14f, rBase * 0.78f},
                            {s * 0.48f + w1, yOff + 0.06f + w2 * 0.6f, 0.26f, rBase * 0.52f},
                            {tipX, tipY, tipZ, 0.012f}
                    }, 8, 96, 36, 175, 255, light)
            );
            col.submitCustomGeometry(ps, tipGlow, (pose, vc) ->
                    drawDiamondCrystal(pose, vc, tipX, tipY, tipZ, 0.032f, 0.055f, 6, 232, 121, 249, 250, FULL_BRIGHT)
            );
        }
    }

    // =========================================================================
    // 2. SMOOTH 3D HALOS, ROYAL CROWN, CURVED DEMON HORNS & SCULPTED CAT EARS
    // =========================================================================
    private static void renderHalo3D(
            PoseStack ps,
            SubmitNodeCollector col,
            PlayerModel model,
            int light,
            String haloId,
            double t
    ) {
        ps.pushPose();
        model.head.translateAndRotate(ps);

        if (ObsidianExtraCosmetics.renderExtraHalo(ps, col, light, haloId, t)) {
            ps.popPose();
            return;
        }

        switch (haloId) {
            case "halo-solar-crown" -> {
                // Sculpted 16-sided Royal Golden Crown + 8 Tapered Spires + Velvet Cap + 3D Faceted Gems
                ps.translate(0.0f, -0.525f, 0.0f);
                RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
                RenderType velvetType = RenderTypes.entityTranslucent(TEX_FABRIC);
                RenderType gemType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

                col.submitCustomGeometry(ps, velvetType, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, -0.025f, 0f, 0.235f, 0.055f, 0.235f, 8, 14, 159, 18, 57, 255, light)
                );
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    // Lower & upper golden torus rims
                    drawSmoothTorus(pose, vc, 0.268f, 0.020f, 20, 8, 250, 204, 21, 255, light);
                    // Cylindrical engraved gold band (16-sided tube)
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, 0.005f, 0f, 0.265f},
                            {0f, -0.085f, 0f, 0.278f}
                    }, 16, 245, 188, 28, 255, light);

                    // 8 Sculpted tapered 3D royal spires with golden pearl finials
                    for (int i = 0; i < 8; i++) {
                        double a = (i * Math.PI * 2.0) / 8.0;
                        float cx = (float) Math.cos(a);
                        float cz = (float) Math.sin(a);
                        float h = (i % 2 == 0) ? 0.135f : 0.095f;
                        drawSplineTube(pose, vc, new float[][]{
                                {cx * 0.272f, -0.082f, cz * 0.272f, 0.036f},
                                {cx * 0.286f, -0.082f - h * 0.6f, cz * 0.286f, 0.020f},
                                {cx * 0.292f, -0.082f - h, cz * 0.292f, 0.006f}
                        }, 6, 253, 224, 71, 255, light);
                        drawEllipsoid(pose, vc, cx * 0.294f, -0.090f - h, cz * 0.294f, 0.018f, 0.018f, 0.018f, 6, 8, 255, 245, 190, 255, light);
                    }
                });
                // 8 Faceted 3D Gemstones around the crown band
                col.submitCustomGeometry(ps, gemType, (pose, vc) -> {
                    for (int i = 0; i < 8; i++) {
                        double a = (i * Math.PI * 2.0) / 8.0;
                        float gx = (float) Math.cos(a) * 0.282f;
                        float gz = (float) Math.sin(a) * 0.282f;
                        boolean ruby = (i % 2 == 0);
                        drawDiamondCrystal(pose, vc, gx, -0.045f, gz, 0.024f, 0.034f, 6,
                                ruby ? 244 : 56, ruby ? 63 : 189, ruby ? 94 : 248, 255, FULL_BRIGHT);
                    }
                });
            }
            case "halo-cyber-orbit" -> {
                // Dual Orthogonal Spinning Smooth 3D Tori + 4 Faceted Quantum Crystals
                float bob = (float) Math.sin(t * 3.0) * 0.028f;
                ps.translate(0.0f, -0.68f + bob, 0.0f);
                RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
                RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(16.0f));
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 72.0) % 360.0)));
                col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.34f, 0.020f, 28, 10, 34, 211, 238, 235, FULL_BRIGHT)
                );
                col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
                    for (int i = 0; i < 4; i++) {
                        double a = i * (Math.PI / 2.0);
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.34f, 0f, (float) Math.sin(a) * 0.34f,
                                0.030f, 0.052f, 6, 165, 243, 252, 255, FULL_BRIGHT);
                    }
                });
                ps.popPose();

                ps.pushPose();
                ps.rotate(Axis.XP.rotationDegrees(-22.0f));
                ps.rotate(Axis.YP.rotationDegrees((float) ((-t * 54.0) % 360.0)));
                col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.25f, 0.013f, 24, 8, 168, 85, 247, 215, FULL_BRIGHT)
                );
                ps.popPose();
            }
            case "halo-demon-horns" -> {
                // 9-Ring Smooth 3D Spline-Curved Ribbed Demon Horns (horn_obsidian.png)
                RenderType hornType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
                RenderType tipGlow = RenderTypes.entityTranslucentEmissive(TEX_HORN_OBSIDIAN);
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    float[][] hornCurve = {
                            {s * 0.17f, -0.43f, -0.14f, 0.062f},
                            {s * 0.25f, -0.49f, -0.13f, 0.054f},
                            {s * 0.32f, -0.56f, -0.09f, 0.046f},
                            {s * 0.36f, -0.64f, -0.02f, 0.038f},
                            {s * 0.37f, -0.73f, 0.06f, 0.030f},
                            {s * 0.34f, -0.81f, 0.12f, 0.022f},
                            {s * 0.29f, -0.88f, 0.15f, 0.013f},
                            {s * 0.24f, -0.93f, 0.16f, 0.003f}
                    };
                    col.submitCustomGeometry(ps, hornType, (pose, vc) ->
                            drawSplineTube(pose, vc, hornCurve, 10, 235, 220, 235, 255, light)
                    );
                    float[][] tipCurve = {
                            hornCurve[4], hornCurve[5], hornCurve[6], hornCurve[7]
                    };
                    col.submitCustomGeometry(ps, tipGlow, (pose, vc) ->
                            drawSplineTube(pose, vc, tipCurve, 10, 255, 90, 120, 185, FULL_BRIGHT)
                    );
                }
            }
            case "halo-cat-ears" -> {
                // Sculpted 3D Curved Cat/Kitsune Ears with Fluffy Shell & Glowing Inner Canal
                RenderType furType = RenderTypes.entityTranslucent(TEX_FABRIC);
                RenderType innerGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
                float twitch = (float) Math.sin(t * 2.4) * 3.5f;

                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    ps.pushPose();
                    ps.translate(s * 0.165f, -0.49f, -0.06f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * (14.0f + (s > 0 ? twitch : 0f))));

                    col.submitCustomGeometry(ps, furType, (pose, vc) -> {
                        // Sculpted 3D tapered triangular ear shell
                        drawSplineTube(pose, vc, new float[][]{
                                {0f, 0.02f, 0f, 0.088f},
                                {0f, -0.07f, 0.005f, 0.072f},
                                {0f, -0.16f, -0.005f, 0.042f},
                                {0f, -0.23f, -0.015f, 0.008f}
                        }, 5, 36, 28, 64, 255, light);
                    });
                    col.submitCustomGeometry(ps, innerGlow, (pose, vc) ->
                            triSingle(pose, vc,
                                    0f, -0.19f, -0.048f, 0.5f, 0f,
                                    -0.048f, -0.01f, -0.065f, 0f, 1f,
                                    0.048f, -0.01f, -0.065f, 1f, 1f,
                                    244, 114, 182, 245, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
            }
            case "halo-kitsune-mask" -> {
                // Sculpted Contoured Japanese Porcelain Kitsune Mask angled outside upper brow (zero hat clipping)
                RenderType maskMat = RenderTypes.entityTranslucent(TEX_FABRIC);
                RenderType glowMat = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
                RenderType darkMat = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
                RenderType goldMat = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
                float sway = (float) Math.sin(t * 2.1) * 1.8f;

                ps.pushPose();
                ps.translate(-0.185f, -0.475f, -0.265f);
                ps.rotate(Axis.YP.rotationDegrees(-22.0f));
                ps.rotate(Axis.XP.rotationDegrees(-14.0f));
                ps.rotate(Axis.ZP.rotationDegrees(14.0f + sway));

                col.submitCustomGeometry(ps, maskMat, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.145f, 0.118f, 0.052f, 10, 12, 248, 250, 255, 255, light);
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, 0.032f, -0.025f, 0.058f},
                            {0f, 0.044f, -0.125f, 0.015f}
                    }, 6, 248, 250, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.080f, -0.092f, 0f, 0.050f},
                                {s * 0.102f, -0.215f, 0f, 0.008f}
                        }, 5, 248, 250, 255, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    drawDiamondCrystal(pose, vc, 0f, -0.07f, -0.055f, 0.018f, 0.028f, 4, 192, 132, 252, 250, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s += 2) {
                        drawDiamondCrystal(pose, vc, s * 0.094f, -0.145f, -0.018f, 0.022f, 0.052f, 4, 192, 132, 252, 250, FULL_BRIGHT);
                    }
                });
                col.submitCustomGeometry(ps, darkMat, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.052f, -0.012f, -0.055f, 0.026f, 0.012f, 0.012f, 6, 6, 24, 16, 48, 255, light);
                    drawEllipsoid(pose, vc, 0.052f, -0.012f, -0.055f, 0.026f, 0.012f, 0.012f, 6, 6, 24, 16, 48, 255, light);
                    drawEllipsoid(pose, vc, 0f, 0.044f, -0.128f, 0.016f, 0.016f, 0.016f, 6, 6, 18, 12, 32, 255, light);
                });
                col.submitCustomGeometry(ps, goldMat, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.088f, 0.026f, -0.048f, 0.032f, 0.008f, 0.012f, 4, 6, 225, 29, 72, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0.088f, 0.026f, -0.048f, 0.032f, 0.008f, 0.012f, 4, 6, 225, 29, 72, 255, FULL_BRIGHT);
                });
                ps.popPose();
            }
            case "halo-cyber-visor" -> {
                // Futuristic Wrap-Around Holographic Visor + Side Pods + Animated Scanline
                RenderType techType = RenderTypes.entityTranslucent(TEX_PET_TECH);
                RenderType glassGlow = RenderTypes.entityTranslucentEmissive(TEX_WING_CYBER);
                RenderType scanGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
                float scanY = (float) Math.sin(t * 4.2) * 0.036f;

                col.submitCustomGeometry(ps, glassGlow, (pose, vc) ->
                        drawTexturedBox(pose, vc, -0.268f, -0.34f, -0.285f, 0.268f, -0.21f, -0.258f, 34, 211, 238, 205, FULL_BRIGHT)
                );
                col.submitCustomGeometry(ps, scanGlow, (pose, vc) ->
                        drawTexturedBox(pose, vc, -0.24f, -0.28f + scanY, -0.292f, 0.24f, -0.266f + scanY, -0.282f, 232, 121, 249, 250, FULL_BRIGHT)
                );
                col.submitCustomGeometry(ps, techType, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawTexturedBox(pose, vc, s > 0 ? 0.255f : -0.282f, -0.31f, -0.26f, s > 0 ? 0.282f : -0.255f, -0.23f, 0.14f, 55, 68, 98, 255, light);
                    }
                });
            }
            case "halo-thasup" -> {
                // Iconic tha Supreme Sculpted 3D Deep Royal Purple Curved Horns + Floating Tilted Yellow Oval Halo
                RenderType hornType = RenderTypes.entityTranslucent(TEX_THASUP_HORN);
                RenderType haloType = RenderTypes.entityTranslucentEmissive(TEX_THASUP_HALO);

                // 1. Pair of chunky crescent deep purple horns curving outward & cleanly upward
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    float[][] thasupHornCurve = {
                            {s * 0.165f, -0.445f, -0.040f, 0.068f},
                            {s * 0.230f, -0.482f, -0.052f, 0.065f},
                            {s * 0.292f, -0.538f, -0.055f, 0.058f},
                            {s * 0.335f, -0.608f, -0.045f, 0.046f},
                            {s * 0.338f, -0.688f, -0.025f, 0.032f},
                            {s * 0.305f, -0.758f, -0.010f, 0.017f},
                            {s * 0.258f, -0.808f, -0.005f, 0.004f}
                    };
                    col.submitCustomGeometry(ps, hornType, (pose, vc) -> {
                        drawEllipsoid(pose, vc, s * 0.162f, -0.445f, -0.040f, 0.072f, 0.034f, 0.072f, 6, 10, 44, 10, 82, 255, light);
                        drawSplineTube(pose, vc, thasupHornCurve, 12, 255, 255, 255, 255, light);
                    });
                }

                // 2. Floating slightly tilted vibrant canary-yellow oval halo above the purple horns
                float bob = (float) Math.sin(t * 2.6) * 0.024f;
                float tiltSway = (float) Math.sin(t * 1.8) * 2.6f;
                ps.pushPose();
                ps.translate(0.0f, -0.78f + bob, -0.02f);
                ps.rotate(Axis.ZP.rotationDegrees(-9.5f + tiltSway));
                ps.scale(1.08f, 1.0f, 0.88f);
                col.submitCustomGeometry(ps, haloType, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.280f, 0.029f, 32, 14, 255, 245, 118, 255, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.280f, 0.014f, 28, 10, 255, 252, 205, 255, FULL_BRIGHT);
                });
                ps.popPose();
            }
            case "halo-amethyst-crown" -> {
                // Liquid Amethyst Ring + 6 Floating Faceted Lavender Shards
                float bob = (float) Math.sin(t * 2.8) * 0.028f;
                ps.translate(0.0f, -0.66f + bob, 0.0f);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 48.0) % 360.0)));
                RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
                RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

                col.submitCustomGeometry(ps, runeGlow, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.295f, 0.022f, 28, 10, 147, 51, 234, 235, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.295f, 0.010f, 24, 8, 233, 213, 255, 245, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
                    for (int i = 0; i < 6; i++) {
                        double a = i * (Math.PI / 3.0);
                        float lift = (float) Math.sin(t * 3.5 + i) * 0.022f;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.33f, -0.02f + lift, (float) Math.sin(a) * 0.33f,
                                0.024f, 0.052f, 6, 192, 132, 252, 250, FULL_BRIGHT);
                    }
                });
            }
            default -> {
                // halo-lunar-ring: True 28x12 Smooth 3D Glowing Torus + Inner Core + 4 Floating Runes
                float bob = (float) Math.sin(t * 2.8) * 0.032f;
                ps.translate(0.0f, -0.68f + bob, 0.0f);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 42.0) % 360.0)));
                RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
                RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

                col.submitCustomGeometry(ps, runeGlow, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.285f, 0.026f, 28, 12, 147, 78, 250, 230, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.285f, 0.012f, 24, 8, 235, 248, 255, 245, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
                    for (int i = 0; i < 4; i++) {
                        double a = i * (Math.PI / 2.0);
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.34f, 0f, (float) Math.sin(a) * 0.34f,
                                0.018f, 0.032f, 6, 56, 189, 248, 240, FULL_BRIGHT);
                    }
                });
            }
        }

        ps.popPose();
    }

    // =========================================================================
    // 3. TEXTURED WOVEN 3D BANDANA WITH CURVED KNOT & FLUTTERING RIBBONS
    // =========================================================================
    private static void renderBandana3D(
            PoseStack ps,
            SubmitNodeCollector col,
            PlayerModel model,
            int light,
            String bandanaId,
            double t
    ) {
        int[] bCols = new int[2];
        ObsidianExtraCosmetics.resolveBandanaColors(bandanaId, bCols);
        int mainHex = bCols[0], accentHex = bCols[1];
        int mR = (mainHex >> 16) & 0xFF, mG = (mainHex >> 8) & 0xFF, mB = mainHex & 0xFF;
        int aR = (accentHex >> 16) & 0xFF, aG = (accentHex >> 8) & 0xFF, aB = accentHex & 0xFF;

        RenderType clothType = RenderTypes.entityTranslucent(TEX_FABRIC);
        RenderType metalType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType gemGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        ps.pushPose();
        model.head.translateAndRotate(ps);

        col.submitCustomGeometry(ps, clothType, (pose, vc) -> {
            float r = 0.276f;
            drawTexturedBox(pose, vc, -r, -0.395f, -r, r, -0.295f, -r + 0.028f, mR, mG, mB, 255, light);
            drawTexturedBox(pose, vc, -r, -0.395f, r - 0.028f, r, -0.295f, r, mR, mG, mB, 255, light);
            drawTexturedBox(pose, vc, -r, -0.395f, -r, -r + 0.028f, -0.295f, r, mR, mG, mB, 255, light);
            drawTexturedBox(pose, vc, r - 0.028f, -0.395f, -r, r, -0.295f, r, mR, mG, mB, 255, light);
            // Sculpted rounded knot sphere at back of head
            drawEllipsoid(pose, vc, 0f, -0.345f, r + 0.032f, 0.052f, 0.045f, 0.042f, 8, 10, mR, mG, mB, 255, light);

            // Multi-segment waving cloth ribbon tails
            for (int s = -1; s <= 1; s += 2) {
                float w1 = (float) Math.sin(t * 4.6 + s) * 0.045f;
                float w2 = (float) Math.sin(t * 4.6 + s - 0.9) * 0.085f;
                drawSplineTube(pose, vc, new float[][]{
                        {s * 0.025f, -0.34f, r + 0.035f, 0.026f},
                        {s * 0.065f + w1, -0.21f, r + 0.075f, 0.022f},
                        {s * 0.105f + w2, -0.06f, r + 0.115f, 0.015f},
                        {s * 0.125f + w2 * 1.2f, 0.05f, r + 0.135f, 0.004f}
                }, 6, mR, mG, mB, 255, light);
            }
        });

        // Engraved metallic forehead plate + glowing central diamond
        col.submitCustomGeometry(ps, metalType, (pose, vc) ->
                drawTexturedBox(pose, vc, -0.095f, -0.385f, -0.292f, 0.095f, -0.305f, -0.272f, 226, 232, 240, 255, light)
        );
        col.submitCustomGeometry(ps, gemGlow, (pose, vc) ->
                drawDiamondCrystal(pose, vc, 0f, -0.345f, -0.295f, 0.028f, 0.028f, 4, aR, aG, aB, 255, FULL_BRIGHT)
        );

        ps.popPose();
    }

    // =========================================================================
    // 4. HIGH-DETAIL SCULPTED & TEXTURED 3D COMPANION PETS (12–18 PARTS EACH!)
    // =========================================================================
    private static void renderPet3D(
            PoseStack ps,
            SubmitNodeCollector col,
            int light,
            String petId,
            double t
    ) {
        float bob = (float) Math.sin(t * 3.1) * 0.075f;
        float swayYaw = (float) Math.sin(t * 1.3) * 12.0f;

        ps.pushPose();
        ps.translate(0.72f, -0.22f + bob, -0.08f);
        ps.rotate(Axis.YP.rotationDegrees(swayYaw));

        if (!ObsidianExtraCosmetics.renderExtraPet(ps, col, light, petId, t)) {
            switch (petId) {
                case "pet-baby-axolotl" -> renderAxolotlPet(ps, col, light, t);
                case "pet-mini-phoenix" -> renderMiniPhoenixPet(ps, col, light, t);
                case "pet-obsidian-cube" -> renderObsidianBlockPet(ps, col, light, t);
                case "pet-cyber-drone" -> renderCyberDronePet(ps, col, light, t);
                case "pet-void-ghost" -> renderVoidSpiritGhostPet(ps, col, light, t);
                case "pet-emerald-slime" -> renderRoyalEmeraldSlimePet(ps, col, light, t);
                case "pet-golden-bee" -> renderFluffyRoyalBeePet(ps, col, light, t);
                default -> renderMiniObsidianDragonPet(ps, col, light, t);
            }
        }

        ps.popPose();
    }

    private static void renderObsidianBlockPet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType cubeType = RenderTypes.entityTranslucent(TEX_OBSIDIAN_PET);
        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);

        ps.pushPose();
        ps.rotate(Axis.YP.rotationDegrees((float) ((t * 46.0) % 360.0)));
        ps.rotate(Axis.XP.rotationDegrees(14.0f));
        ps.rotate(Axis.ZP.rotationDegrees(-10.0f));
        col.submitCustomGeometry(ps, cubeType, (pose, vc) ->
                drawTexturedBox(pose, vc, -0.145f, -0.145f, -0.145f, 0.145f, 0.145f, 0.145f, 255, 255, 255, 255, FULL_BRIGHT)
        );
        col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                drawSmoothTorus(pose, vc, 0.24f, 0.011f, 24, 8, 192, 132, 252, 220, FULL_BRIGHT)
        );
        ps.popPose();

        col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
            for (int i = 0; i < 3; i++) {
                double a = t * 2.4 + (i * Math.PI * 2.0) / 3.0;
                float oy = (float) Math.sin(t * 3.8 + i) * 0.06f;
                drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.28f, oy, (float) Math.sin(a) * 0.28f,
                        0.022f, 0.038f, 6, 217, 70, 239, 250, FULL_BRIGHT);
            }
        });
    }

    private static void renderAxolotlPet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType skinMat = RenderTypes.entityTranslucent(TEX_FABRIC);
        RenderType gillGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType eyeDark = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        float tailWag = (float) Math.sin(t * 5.2) * 0.055f;

        col.submitCustomGeometry(ps, skinMat, (pose, vc) -> {
            drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.095f, 0.075f, 0.145f, 10, 12, 233, 213, 255, 255, light);
            drawEllipsoid(pose, vc, 0f, -0.03f, -0.14f, 0.115f, 0.082f, 0.095f, 10, 12, 243, 232, 255, 255, light);
            drawSplineTube(pose, vc, new float[][]{
                    {0f, 0f, 0.13f, 0.052f},
                    {tailWag * 0.5f, 0f, 0.24f, 0.032f},
                    {tailWag, -0.01f, 0.34f, 0.008f}
            }, 6, 216, 180, 254, 255, light);
        });
        col.submitCustomGeometry(ps, gillGlow, (pose, vc) -> {
            for (int s = -1; s <= 1; s += 2) {
                for (int g = 0; g < 3; g++) {
                    float gy = -0.05f + g * 0.032f;
                    drawDiamondCrystal(pose, vc, s * 0.145f, gy, -0.12f, 0.016f, 0.048f, 4, 244, 114, 182, 245, FULL_BRIGHT);
                }
            }
        });
        col.submitCustomGeometry(ps, eyeDark, (pose, vc) -> {
            drawEllipsoid(pose, vc, -0.062f, -0.04f, -0.225f, 0.018f, 0.018f, 0.012f, 6, 6, 15, 23, 42, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.062f, -0.04f, -0.225f, 0.018f, 0.018f, 0.012f, 6, 6, 15, 23, 42, 255, FULL_BRIGHT);
        });
    }

    private static void renderMiniPhoenixPet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType featherGlow = RenderTypes.entityTranslucentEmissive(TEX_WING_FEATHER);
        RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        float flap = (float) Math.sin(t * 11.0) * 28.0f;

        col.submitCustomGeometry(ps, featherGlow, (pose, vc) -> {
            drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.088f, 0.082f, 0.138f, 10, 12, 244, 63, 94, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0f, -0.09f, -0.11f, 0.065f, 0.062f, 0.068f, 8, 10, 251, 113, 133, 255, FULL_BRIGHT);
        });
        col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
            drawSplineTube(pose, vc, new float[][]{
                    {0f, -0.09f, -0.16f, 0.022f},
                    {0f, -0.085f, -0.23f, 0.004f}
            }, 6, 253, 224, 71, 255, FULL_BRIGHT);
            for (int i = -1; i <= 1; i++) {
                float sway = (float) Math.sin(t * 4.5 + i) * 0.03f;
                drawSplineTube(pose, vc, new float[][]{
                        {i * 0.032f, 0f, 0.12f, 0.020f},
                        {i * 0.055f + sway, -0.02f, 0.25f, 0.012f},
                        {i * 0.07f + sway * 1.4f, 0.01f, 0.36f, 0.003f}
                }, 5, 250, 204, 21, 255, FULL_BRIGHT);
            }
        });
        for (int s = -1; s <= 1; s += 2) {
            ps.pushPose();
            ps.translate(s * 0.07f, -0.03f, -0.01f);
            ps.rotate(Axis.ZP.rotationDegrees(s * (15.0f + flap)));
            if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
            col.submitCustomGeometry(ps, featherGlow, (pose, vc) ->
                    drawSculptedFeather(pose, vc, 0.28f, 0.085f, 0.03f, 0.015f, 253, 224, 71, 245, FULL_BRIGHT)
            );
            ps.popPose();
        }
    }

    private static void renderMiniObsidianDragonPet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType scalesType = RenderTypes.entityTranslucent(TEX_PET_SCALES);
        RenderType hornType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType wingMembrane = RenderTypes.entityTranslucent(TEX_WING_DRAGON);
        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        float flap = (float) Math.sin(t * 8.5) * 28.0f;
        float tailWag = (float) Math.sin(t * 4.2) * 0.065f;
        float jawOpen = (float) (0.5 + 0.5 * Math.sin(t * 2.5)) * 0.022f;

        col.submitCustomGeometry(ps, scalesType, (pose, vc) -> {
            // Sculpted scaled dragon torso & chest
            drawEllipsoid(pose, vc, 0f, 0.01f, 0.02f, 0.115f, 0.095f, 0.165f, 10, 14, 235, 225, 255, 255, light);
            // Curved S-shaped neck
            drawSplineTube(pose, vc, new float[][]{
                    {0f, -0.01f, -0.10f, 0.068f},
                    {0f, -0.06f, -0.17f, 0.056f},
                    {0f, -0.10f, -0.22f, 0.052f}
            }, 8, 230, 220, 255, 255, light);
            // Sculpted dragon skull, upper snout & animated lower jaw
            drawEllipsoid(pose, vc, 0f, -0.115f, -0.25f, 0.088f, 0.072f, 0.095f, 8, 12, 240, 230, 255, 255, light);
            drawEllipsoid(pose, vc, 0f, -0.105f, -0.34f, 0.056f, 0.040f, 0.075f, 8, 10, 245, 235, 255, 255, light);
            drawEllipsoid(pose, vc, 0f, -0.065f + jawOpen, -0.32f, 0.046f, 0.022f, 0.065f, 6, 8, 195, 180, 230, 255, light);

            // 4 Tucked flight legs with little claws
            for (int s = -1; s <= 1; s += 2) {
                drawSplineTube(pose, vc, new float[][]{
                        {s * 0.085f, 0.06f, -0.07f, 0.028f},
                        {s * 0.095f, 0.12f, -0.04f, 0.020f},
                        {s * 0.085f, 0.14f, -0.08f, 0.010f}
                }, 6, 210, 200, 240, 255, light);
                drawSplineTube(pose, vc, new float[][]{
                        {s * 0.090f, 0.06f, 0.09f, 0.032f},
                        {s * 0.100f, 0.13f, 0.13f, 0.022f},
                        {s * 0.090f, 0.15f, 0.09f, 0.011f}
                }, 6, 210, 200, 240, 255, light);
            }

            // Sinuous 5-segment wagging dragon tail
            drawSplineTube(pose, vc, new float[][]{
                    {0f, 0.01f, 0.15f, 0.062f},
                    {tailWag * 0.4f, 0.02f, 0.25f, 0.046f},
                    {tailWag * 0.9f, 0.01f, 0.35f, 0.032f},
                    {tailWag * 1.3f, -0.01f, 0.44f, 0.018f},
                    {tailWag * 1.5f, -0.02f, 0.51f, 0.005f}
            }, 8, 230, 220, 255, 255, light);
        });

        // Curved twin swept dragon horns
        col.submitCustomGeometry(ps, hornType, (pose, vc) -> {
            for (int s = -1; s <= 1; s += 2) {
                drawSplineTube(pose, vc, new float[][]{
                        {s * 0.052f, -0.165f, -0.23f, 0.022f},
                        {s * 0.078f, -0.215f, -0.17f, 0.015f},
                        {s * 0.092f, -0.255f, -0.10f, 0.004f}
                }, 6, 235, 210, 255, 255, light);
            }
        });

        // Glowing cyan slitted eyes, dorsal crystal spine plates & diamond tail spade
        col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
            drawEllipsoid(pose, vc, -0.072f, -0.122f, -0.285f, 0.018f, 0.020f, 0.024f, 6, 8, 34, 211, 238, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.072f, -0.122f, -0.285f, 0.018f, 0.020f, 0.024f, 6, 8, 34, 211, 238, 255, FULL_BRIGHT);
            for (int i = 0; i < 5; i++) {
                float sz = -0.12f + i * 0.075f;
                drawDiamondCrystal(pose, vc, 0f, -0.095f + Math.abs(i - 2) * 0.012f, sz, 0.016f, 0.032f, 4, 168, 85, 247, 245, FULL_BRIGHT);
            }
            drawDiamondCrystal(pose, vc, tailWag * 1.5f, -0.02f, 0.52f, 0.032f, 0.048f, 4, 34, 211, 238, 245, FULL_BRIGHT);
        });

        // Twin Textured Dragon Wings with Bones & Scaled Membrane!
        for (int s = -1; s <= 1; s += 2) {
            final int side = s;
            ps.pushPose();
            ps.translate(side * 0.09f, -0.04f, -0.02f);
            ps.rotate(Axis.ZP.rotationDegrees(side * (8.0f + flap)));
            col.submitCustomGeometry(ps, hornType, (pose, vc) -> {
                drawSplineTube(pose, vc, new float[][]{
                        {0f, 0f, 0f, 0.018f},
                        {side * 0.18f, -0.08f, -0.02f, 0.013f},
                        {side * 0.36f, -0.04f, 0.01f, 0.005f}
                }, 6, 120, 80, 190, 255, light);
            });
            col.submitCustomGeometry(ps, wingMembrane, (pose, vc) ->
                    drawWingMembraneWeb(
                            pose, vc,
                            0f, 0f, 0f, 0f, 0.02f, 0.18f,
                            side * 0.18f, -0.08f, -0.02f, side * 0.36f, -0.04f, 0.15f,
                            0.025f, 0f, 1f, 139, 92, 246, 240, light
                    )
            );
            ps.popPose();
        }
    }

    private static void renderCyberDronePet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType techType = RenderTypes.entityTranslucent(TEX_PET_TECH);
        RenderType wingType = RenderTypes.entityTranslucentEmissive(TEX_WING_CYBER);
        RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        float eyeScanX = (float) Math.sin(t * 2.2) * 0.032f;

        col.submitCustomGeometry(ps, techType, (pose, vc) -> {
            // Smooth 14x16 3D Spherical Titanium Hull!
            drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.155f, 0.148f, 0.155f, 12, 16, 235, 242, 255, 255, light);
            // Dark recessed equatorial visor band
            drawSmoothTorus(pose, vc, 0.146f, 0.026f, 20, 8, 20, 26, 42, 255, light);
            // Top radar dish & antenna mast
            drawSplineTube(pose, vc, new float[][]{
                    {0f, -0.14f, 0.02f, 0.018f},
                    {0f, -0.23f, 0.04f, 0.008f}
            }, 6, 180, 195, 215, 255, light);
            // Bottom thruster nozzle
            drawSplineTube(pose, vc, new float[][]{
                    {0f, 0.13f, 0f, 0.065f},
                    {0f, 0.18f, 0f, 0.045f}
            }, 10, 45, 55, 78, 255, light);
        });

        // Animated glowing optical lens eye + pupil + bottom plasma flame + antenna beacon
        col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
            drawEllipsoid(pose, vc, eyeScanX, -0.005f, -0.152f, 0.052f, 0.036f, 0.022f, 8, 10, 34, 211, 238, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, eyeScanX, -0.005f, -0.168f, 0.020f, 0.020f, 0.012f, 6, 8, 240, 253, 255, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0f, -0.24f, 0.04f, 0.020f, 0.020f, 0.020f, 6, 8, 56, 189, 248, 255, FULL_BRIGHT);
            float jetPulse = 0.05f + (float) Math.sin(t * 18.0) * 0.02f;
            drawDiamondCrystal(pose, vc, 0f, 0.19f + jetPulse * 0.5f, 0f, 0.038f, jetPulse, 8, 139, 92, 246, 220, FULL_BRIGHT);
        });

        // Side holographic winglets
        col.submitCustomGeometry(ps, wingType, (pose, vc) -> {
            for (int s = -1; s <= 1; s += 2) {
                quadDoubleSided(pose, vc,
                        s * 0.15f, -0.04f, -0.03f, 0f, 0f,
                        s * 0.29f, -0.09f, 0.06f, 1f, 0f,
                        s * 0.27f, 0.04f, 0.09f, 1f, 1f,
                        s * 0.15f, 0.04f, 0.03f, 0f, 1f,
                        34, 211, 238, 230, FULL_BRIGHT);
            }
        });

        // Spinning tilted gyroscopic halo ring around the drone
        ps.pushPose();
        ps.rotate(Axis.ZP.rotationDegrees(18.0f));
        ps.rotate(Axis.YP.rotationDegrees((float) ((t * 105.0) % 360.0)));
        col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                drawSmoothTorus(pose, vc, 0.225f, 0.012f, 22, 8, 56, 189, 248, 215, FULL_BRIGHT)
        );
        ps.popPose();
    }

    private static void renderVoidSpiritGhostPet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType cloakGlow = RenderTypes.entityTranslucentEmissive(TEX_FABRIC);
        RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType eyeDark = RenderTypes.entityTranslucent(TEX_WHITE);

        col.submitCustomGeometry(ps, cloakGlow, (pose, vc) -> {
            // Smooth rounded 3D spirit head dome
            drawEllipsoid(pose, vc, 0f, -0.08f, 0f, 0.132f, 0.128f, 0.132f, 10, 14, 216, 180, 254, 225, FULL_BRIGHT);
            // Flowing 16-segment wavy 3D spirit cloak rippling dynamically!
            drawWavySpiritCloak(pose, vc, -0.03f, 0.22f, 0.118f, 0.175f, 16, t, 168, 85, 247, 215, FULL_BRIGHT);
            // Cute waving rounded arms
            float armBob = (float) Math.sin(t * 4.0) * 0.025f;
            drawEllipsoid(pose, vc, -0.135f, 0.01f + armBob, -0.07f, 0.036f, 0.055f, 0.036f, 6, 8, 233, 213, 255, 220, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.135f, 0.01f - armBob, -0.07f, 0.036f, 0.055f, 0.036f, 6, 8, 233, 213, 255, 220, FULL_BRIGHT);
        });

        // Expressive dark eyes with white sparkle catchlights + rosy cheeks
        col.submitCustomGeometry(ps, eyeDark, (pose, vc) -> {
            drawEllipsoid(pose, vc, -0.052f, -0.082f, -0.122f, 0.024f, 0.034f, 0.015f, 6, 8, 18, 12, 36, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.052f, -0.082f, -0.122f, 0.024f, 0.034f, 0.015f, 6, 8, 18, 12, 36, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, -0.058f, -0.095f, -0.132f, 0.009f, 0.009f, 0.008f, 4, 6, 255, 255, 255, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.046f, -0.095f, -0.132f, 0.009f, 0.009f, 0.008f, 4, 6, 255, 255, 255, 255, FULL_BRIGHT);
        });

        // Mini halo above spirit + spinning soul crystal lantern held in front
        ps.pushPose();
        ps.translate(0f, -0.255f, 0f);
        ps.rotate(Axis.YP.rotationDegrees((float) ((t * 60.0) % 360.0)));
        col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                drawSmoothTorus(pose, vc, 0.085f, 0.010f, 16, 6, 240, 171, 252, 230, FULL_BRIGHT)
        );
        ps.popPose();
        ps.pushPose();
        ps.translate(0f, 0.04f, -0.175f);
        ps.rotate(Axis.YP.rotationDegrees((float) ((t * 95.0) % 360.0)));
        col.submitCustomGeometry(ps, crystalGlow, (pose, vc) ->
                drawDiamondCrystal(pose, vc, 0f, 0f, 0f, 0.034f, 0.056f, 6, 34, 211, 238, 245, FULL_BRIGHT)
        );
        ps.popPose();
    }

    private static void renderRoyalEmeraldSlimePet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType gelType = RenderTypes.entityTranslucent(TEX_PET_SLIME);
        RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType eyeType = RenderTypes.entityTranslucent(TEX_WHITE);

        float squash = 1.0f + (float) Math.sin(t * 5.0) * 0.09f;
        ps.scale(1.0f / (float) Math.sqrt(squash), squash, 1.0f / (float) Math.sqrt(squash));

        // Spinning inner faceted emerald crystal nucleus + cute eyes
        ps.pushPose();
        ps.rotate(Axis.YP.rotationDegrees((float) ((t * 70.0) % 360.0)));
        col.submitCustomGeometry(ps, crystalGlow, (pose, vc) ->
                drawDiamondCrystal(pose, vc, 0f, 0.01f, 0f, 0.068f, 0.092f, 6, 110, 231, 183, 250, FULL_BRIGHT)
        );
        ps.popPose();

        col.submitCustomGeometry(ps, eyeType, (pose, vc) -> {
            drawEllipsoid(pose, vc, -0.058f, -0.025f, -0.132f, 0.024f, 0.028f, 0.016f, 6, 8, 6, 46, 30, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.058f, -0.025f, -0.132f, 0.024f, 0.028f, 0.016f, 6, 8, 6, 46, 30, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, -0.063f, -0.034f, -0.142f, 0.008f, 0.008f, 0.008f, 4, 6, 255, 255, 255, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.053f, -0.034f, -0.142f, 0.008f, 0.008f, 0.008f, 4, 6, 255, 255, 255, 255, FULL_BRIGHT);
        });

        // Smooth rounded 3D translucent bubbly emerald jelly body
        col.submitCustomGeometry(ps, gelType, (pose, vc) ->
                drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.155f, 0.142f, 0.155f, 12, 16, 235, 255, 245, 215, light)
        );

        // Jaunty miniature 3D Golden Royal Crown on top of King Slime!
        ps.pushPose();
        ps.translate(0.02f, -0.145f, -0.01f);
        ps.rotate(Axis.ZP.rotationDegrees(9.0f));
        col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
            drawSmoothTorus(pose, vc, 0.072f, 0.010f, 12, 6, 250, 204, 21, 255, light);
            drawSplineTube(pose, vc, new float[][]{
                    {0f, 0f, 0f, 0.072f},
                    {0f, -0.042f, 0f, 0.078f}
            }, 10, 245, 188, 28, 255, light);
            for (int i = 0; i < 5; i++) {
                double a = (i * Math.PI * 2.0) / 5.0;
                float cx = (float) Math.cos(a) * 0.075f;
                float cz = (float) Math.sin(a) * 0.075f;
                drawSplineTube(pose, vc, new float[][]{
                        {cx, -0.04f, cz, 0.016f},
                        {cx * 1.05f, -0.085f, cz * 1.05f, 0.003f}
                }, 5, 253, 224, 71, 255, light);
            }
        });
        ps.popPose();
    }

    private static void renderFluffyRoyalBeePet(PoseStack ps, SubmitNodeCollector col, int light, double t) {
        RenderType furType = RenderTypes.entityTranslucent(TEX_PET_BEE);
        RenderType darkType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType wingType = RenderTypes.entityTranslucentEmissive(TEX_WING_FEATHER);
        RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType eyeGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        float flutter = (float) Math.sin(t * 32.0) * 30.0f;

        col.submitCustomGeometry(ps, furType, (pose, vc) ->
                // Plump rounded furry striped bee body (pet_bee_fur.png maps stripes along latitude!)
                drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.125f, 0.115f, 0.168f, 12, 14, 255, 250, 240, 255, light)
        );

        // Curved feeler antennae, 6 dangling little legs & rear stinger
        col.submitCustomGeometry(ps, darkType, (pose, vc) -> {
            for (int s = -1; s <= 1; s += 2) {
                drawSplineTube(pose, vc, new float[][]{
                        {s * 0.045f, -0.065f, -0.145f, 0.011f},
                        {s * 0.065f, -0.115f, -0.205f, 0.008f},
                        {s * 0.075f, -0.105f, -0.245f, 0.012f}
                }, 5, 40, 32, 52, 255, light);
                for (int leg = -1; leg <= 1; leg++) {
                    float lz = leg * 0.055f;
                    drawSplineTube(pose, vc, new float[][]{
                            {s * 0.075f, 0.095f, lz, 0.011f},
                            {s * 0.088f, 0.145f, lz + 0.018f, 0.006f}
                    }, 5, 40, 32, 52, 255, light);
                }
            }
            // Rear stinger
            drawSplineTube(pose, vc, new float[][]{
                    {0f, 0.01f, 0.16f, 0.020f},
                    {0f, 0.015f, 0.22f, 0.002f}
            }, 6, 45, 35, 55, 255, light);
        });

        // Glossy cyan-rimmed bee eyes + miniature royal crown
        col.submitCustomGeometry(ps, eyeGlow, (pose, vc) -> {
            drawEllipsoid(pose, vc, -0.072f, -0.015f, -0.148f, 0.026f, 0.036f, 0.020f, 6, 8, 34, 211, 238, 255, FULL_BRIGHT);
            drawEllipsoid(pose, vc, 0.072f, -0.015f, -0.148f, 0.026f, 0.036f, 0.020f, 6, 8, 34, 211, 238, 255, FULL_BRIGHT);
        });
        // Miniature golden royal crown perched cleanly on top of bee's head
        ps.pushPose();
        ps.translate(0f, -0.125f, -0.045f);
        ps.rotate(Axis.XP.rotationDegrees(-8.0f));
        col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
            drawSmoothTorus(pose, vc, 0.048f, 0.009f, 12, 6, 250, 204, 21, 255, light);
            for (int i = 0; i < 4; i++) {
                double a = (i * Math.PI * 2.0) / 4.0 + Math.PI / 4.0;
                float cx = (float) Math.cos(a) * 0.046f;
                float cz = (float) Math.sin(a) * 0.046f;
                drawSplineTube(pose, vc, new float[][]{
                        {cx, -0.004f, cz, 0.011f},
                        {cx * 1.04f, -0.042f, cz * 1.04f, 0.002f}
                }, 5, 253, 224, 71, 255, light);
            }
        });
        ps.popPose();

        // Twin Sculpted Translucent Veined Wings fluttering rapidly!
        for (int s = -1; s <= 1; s += 2) {
            ps.pushPose();
            ps.translate(s * 0.065f, -0.098f, -0.02f);
            ps.rotate(Axis.YP.rotationDegrees(s * -18.0f));
            ps.rotate(Axis.ZP.rotationDegrees(s * (-15.0f + flutter)));
            if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
            col.submitCustomGeometry(ps, wingType, (pose, vc) ->
                    drawSculptedFeather(pose, vc, 0.23f, 0.075f, -0.02f, 0.012f, 240, 249, 255, 210, FULL_BRIGHT)
            );
            ps.popPose();
        }
    }

    // =========================================================================
    // 5. TRUE FACETED 3D ORBITING AURAS (CRYSTALS, FLAME SPIRES, 3D STARS, SHIELDS)
    // =========================================================================
    private static void renderAura3D(
            PoseStack ps,
            SubmitNodeCollector col,
            String auraId,
            double t
    ) {
        ps.pushPose();
        ps.translate(0.0f, 0.44f, 0.0f);

        RenderType crystalGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
        RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);

        if (ObsidianExtraCosmetics.renderExtraAura(ps, col, auraId, t)) {
            ps.popPose();
            return;
        }

        switch (auraId) {
            case "aura-arcane-circle" -> {
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 62.0) % 360.0)));
                col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.72f, 0.012f, 32, 6, 168, 85, 247, 225, FULL_BRIGHT)
                );
                ps.popPose();
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees((float) ((-t * 88.0) % 360.0)));
                col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.54f, 0.009f, 28, 6, 233, 213, 255, 230, FULL_BRIGHT)
                );
                ps.popPose();
                col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
                    for (int i = 0; i < 6; i++) {
                        double a = (i * Math.PI * 2.0) / 6.0 + t * 1.1;
                        float lift = (float) Math.sin(t * 3.4 + i) * 0.12f;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.63f, lift, (float) Math.sin(a) * 0.63f,
                                0.024f, 0.11f, 6, 216, 180, 254, 240, FULL_BRIGHT);
                    }
                });
            }
            case "aura-lightning-storm" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 115.0) % 360.0)));
                col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
                    for (int i = 0; i < 6; i++) {
                        double a = (i * Math.PI * 2.0) / 6.0;
                        float cx = (float) Math.cos(a) * 0.65f;
                        float cz = (float) Math.sin(a) * 0.65f;
                        float cy = (float) Math.sin(t * 8.0 + i * 1.5) * 0.09f;
                        boolean cyan = (i % 2 == 0);
                        drawSplineTube(pose, vc, new float[][]{
                                {cx, cy - 0.19f, cz, 0.015f},
                                {cx + 0.05f, cy - 0.08f, cz + 0.03f, 0.014f},
                                {cx - 0.05f, cy + 0.02f, cz - 0.03f, 0.012f},
                                {cx + 0.04f, cy + 0.12f, cz + 0.02f, 0.010f},
                                {cx - 0.01f, cy + 0.21f, cz, 0.004f}
                        }, 5, cyan ? 34 : 192, cyan ? 211 : 132, cyan ? 238 : 252, 245, FULL_BRIGHT);
                    }
                });
            }
            case "aura-flame-ring" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 82.0) % 360.0)));
                col.submitCustomGeometry(ps, crystalGlow, (pose, vc) -> {
                    for (int i = 0; i < 8; i++) {
                        double a = (i * Math.PI * 2.0) / 8.0;
                        float cx = (float) Math.cos(a) * 0.64f;
                        float cz = (float) Math.sin(a) * 0.64f;
                        float cy = (float) Math.sin(t * 4.8 + i) * 0.12f;
                        boolean gold = (i % 2 == 0);
                        // Twisted 3D flame spire tube
                        drawSplineTube(pose, vc, new float[][]{
                                {cx, cy + 0.09f, cz, 0.012f},
                                {cx * 1.03f, cy + 0.02f, cz * 1.03f, 0.044f},
                                {cx * 0.98f, cy - 0.07f, cz * 0.98f, 0.024f},
                                {cx * 1.02f, cy - 0.15f, cz * 1.02f, 0.003f}
                        }, 6, 250, gold ? 185 : 75, 36, 235, FULL_BRIGHT);
                    }
                });
            }
            case "aura-galaxy-stars" -> {
                ps.rotate(Axis.ZP.rotationDegrees(18.0f));
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 58.0) % 360.0)));
                col.submitCustomGeometry(ps, runeGlow, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.70f, 0.009f, 32, 6, 168, 85, 247, 155, FULL_BRIGHT)
                );
                for (int i = 0; i < 6; i++) {
                    double a = (i * Math.PI * 2.0) / 6.0;
                    ps.pushPose();
                    ps.translate((float) Math.cos(a) * 0.70f, (float) Math.sin(t * 3.0 + i) * 0.05f, (float) Math.sin(a) * 0.70f);
                    ps.rotate(Axis.YP.rotationDegrees((float) ((-a * 180.0 / Math.PI) + 90.0 + (t * 120.0) % 360.0)));
                    final boolean pink = (i % 2 == 0);
                    col.submitCustomGeometry(ps, crystalGlow, (pose, vc) ->
                            draw3DStar(pose, vc, 0f, 0f, 0f, 0.085f, 0.036f, 0.024f,
                                    pink ? 244 : 56, pink ? 114 : 211, pink ? 182 : 248, 245, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
            }
            case "aura-emerald-shield" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 48.0) % 360.0)));
                for (int i = 0; i < 3; i++) {
                    double a = (i * Math.PI * 2.0) / 3.0;
                    float yOff = (float) Math.sin(t * 2.8 + i * 2.1) * 0.07f;
                    ps.pushPose();
                    ps.translate((float) Math.cos(a) * 0.66f, yOff, (float) Math.sin(a) * 0.66f);
                    ps.rotate(Axis.YP.rotationDegrees((float) (-a * 180.0 / Math.PI - 90.0)));
                    // Golden buckler ring + faceted emerald shield crystal
                    ps.pushPose();
                    ps.rotate(Axis.XP.rotationDegrees(90.0f));
                    col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                            drawSmoothTorus(pose, vc, 0.13f, 0.014f, 6, 6, 250, 204, 21, 255, FULL_BRIGHT)
                    );
                    col.submitCustomGeometry(ps, crystalGlow, (pose, vc) ->
                            drawDiamondCrystal(pose, vc, 0f, 0f, 0f, 0.12f, 0.032f, 6, 16, 185, 129, 225, FULL_BRIGHT)
                    );
                    ps.popPose();
                    ps.popPose();
                }
            }
            default -> {
                // aura-obsidian-crystals: 6 True Faceted 3D Bipyramid Gemstones spinning on their own axes!
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 54.0) % 360.0)));
                for (int i = 0; i < 6; i++) {
                    double a = (i * Math.PI * 2.0) / 6.0;
                    float yOff = (float) Math.sin(t * 3.0 + i * 1.1) * 0.14f;
                    ps.pushPose();
                    ps.translate((float) Math.cos(a) * 0.65f, yOff, (float) Math.sin(a) * 0.65f);
                    ps.rotate(Axis.YP.rotationDegrees((float) ((t * 140.0 + i * 60.0) % 360.0)));
                    ps.rotate(Axis.ZP.rotationDegrees(12.0f));
                    final boolean cyan = (i % 2 == 1);
                    col.submitCustomGeometry(ps, crystalGlow, (pose, vc) ->
                            drawDiamondCrystal(pose, vc, 0f, 0f, 0f, 0.052f, 0.115f, 6,
                                    cyan ? 34 : 168, cyan ? 211 : 85, cyan ? 238 : 247, 240, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
            }
        }

        ps.popPose();
    }

    // =========================================================================
    // 6. SCULPTED 3D BACK GEAR & WEAPONS (KATANAS / SCYTHE / JETPACK / GREATSWORD)
    // =========================================================================
    private static void renderBackGear3D(
            PoseStack ps,
            SubmitNodeCollector col,
            PlayerModel model,
            int light,
            String backId,
            double t,
            boolean boostFlame
    ) {
        ps.pushPose();
        model.body.translateAndRotate(ps);
        ps.translate(0.0f, 0.34f, 0.155f);

        RenderType bladeMat = RenderTypes.entityTranslucent(TEX_BLADE_AMETHYST);
        RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType darkType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType techType = RenderTypes.entityTranslucent(TEX_PET_TECH);
        RenderType glowMat = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        String normBackId = "back-crystal-greatsword".equals(backId) ? "back-amethyst-greatsword" : backId;
        if (ObsidianExtraCosmetics.renderExtraBackGear(ps, col, light, normBackId, t)) {
            ps.popPose();
            return;
        }

        switch (normBackId) {
            case "back-dual-katanas" -> {
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    ps.pushPose();
                    ps.translate(s * 0.04f, -0.02f, s > 0 ? 0.02f : 0.05f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * 32.0f));
                    // Symmetrical lacquered saya scabbard below tsuba + partially exposed razor blade above
                    col.submitCustomGeometry(ps, darkType, (pose, vc) -> {
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.008f, 0.58f, 0f, 0.022f},
                                {s * 0.015f, 0.22f, 0f, 0.026f},
                                {s * 0.026f, -0.14f, 0f, 0.027f}
                        }, 8, 22, 14, 38, 255, light);
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.036f, -0.32f, 0f, 0.021f},
                                {s * 0.052f, -0.56f, 0f, 0.021f}
                        }, 8, 32, 18, 52, 255, light);
                    });
                    col.submitCustomGeometry(ps, bladeMat, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{
                                    {s * 0.026f, -0.12f, 0f, 0.020f},
                                    {s * 0.034f, -0.30f, 0f, 0.020f}
                            }, 6, 240, 225, 255, 255, light)
                    );
                    ps.pushPose();
                    ps.translate(s * 0.035f, -0.31f, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * -4.0f));
                    col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                            drawSmoothTorus(pose, vc, 0.056f, 0.013f, 10, 6, 250, 204, 21, 255, light)
                    );
                    ps.popPose();
                    float swing = (float) Math.sin(t * 4.5 + s) * 0.035f;
                    col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                        drawDiamondCrystal(pose, vc, s * 0.008f, 0.59f, 0f, 0.026f, 0.032f, 6, 250, 204, 21, 255, light);
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.052f, -0.56f, 0f, 0.012f},
                                {s * 0.054f + swing, -0.68f, 0.02f, 0.004f}
                        }, 5, 192, 132, 252, 240, FULL_BRIGHT);
                    });
                    ps.popPose();
                }
            }
            case "back-void-scythe" -> {
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-28.0f));
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {0f, 0.62f, 0.03f, 0.025f},
                                {0.01f, 0f, 0.02f, 0.025f},
                                {-0.02f, -0.66f, 0.03f, 0.025f}
                        }, 8, 46, 20, 82, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {-0.02f, -0.62f, 0.03f, 0.055f},
                                {0.26f, -0.70f, 0.04f, 0.042f},
                                {0.52f, -0.56f, 0.05f, 0.022f},
                                {0.68f, -0.34f, 0.04f, 0.005f}
                        }, 6, 232, 121, 249, 250, FULL_BRIGHT)
                );
                ps.translate(-0.02f, -0.62f, 0.03f);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 105.0) % 360.0)));
                col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.125f, 0.011f, 18, 6, 192, 132, 252, 235, FULL_BRIGHT)
                );
                ps.popPose();
            }
            case "back-obsidian-jetpack" -> {
                col.submitCustomGeometry(ps, techType, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.17f, -0.22f, 0f, 0.17f, 0.22f, 0.14f, 75, 85, 110, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.16f, -0.24f, 0.08f, 0.082f},
                                {s * 0.16f, 0.24f, 0.08f, 0.086f}
                        }, 10, 62, 74, 98, 255, light);
                    }
                });
                float flameLen = (boostFlame ? 0.28f : 0.18f) + (float) Math.sin(t * 18.0) * 0.045f;
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    drawDiamondCrystal(pose, vc, 0f, -0.02f, 0.15f, 0.065f, 0.095f, 6, 192, 132, 252, 250, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s += 2) {
                        drawDiamondCrystal(pose, vc, s * 0.16f, 0.26f + flameLen * 0.5f, 0.08f,
                                boostFlame ? 0.068f : 0.052f, flameLen, 8, 34, 211, 238, 240, FULL_BRIGHT);
                    }
                });
            }
            default -> {
                // Sculpted Beveled Amethyst Greatsword 3D (gapless tapered 4-faceted blade + glowing fuller + winged crossguard)
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-26.0f));
                col.submitCustomGeometry(ps, bladeMat, (pose, vc) -> {
                    // Beveled double-edge blade + continuous tapered diamond point
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, -0.32f, 0.035f, 0.092f},
                            {0f, 0.14f, 0.035f, 0.086f},
                            {0f, 0.56f, 0.035f, 0.072f},
                            {0f, 0.78f, 0.035f, 0.004f}
                    }, 4, 235, 200, 255, 255, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    // Glowing rune fuller channel & amethyst heart gem at crossguard
                    drawTexturedBox(pose, vc, -0.018f, -0.26f, 0.012f, 0.018f, 0.48f, 0.058f, 232, 121, 249, 250, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, 0f, -0.32f, 0.068f, 0.048f, 0.065f, 6, 217, 70, 239, 255, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.10f, -0.355f, 0.01f, 0.10f, -0.295f, 0.062f, 250, 204, 21, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.09f, -0.325f, 0.035f, 0.026f},
                                {s * 0.18f, -0.305f, 0.035f, 0.018f},
                                {s * 0.24f, -0.255f, 0.035f, 0.008f}
                        }, 6, 253, 224, 71, 255, light);
                    }
                    drawDiamondCrystal(pose, vc, 0f, -0.61f, 0.036f, 0.046f, 0.055f, 6, 250, 204, 21, 255, light);
                });
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {0f, -0.355f, 0.036f, 0.024f},
                                {0f, -0.57f, 0.036f, 0.022f}
                        }, 6, 24, 16, 46, 255, light)
                );
                ps.popPose();
            }
        }

        ps.popPose();
    }
}
