package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;

import static com.obsidian.social.cosmetics.ObsidianCosmeticsLayer.*;
import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * Renders the 60 expanded sculpted & animated 3D cosmetics across Wings, Back Gear,
 * Halos/Masks, Pets, Auras, and Bandana crests for Obsidian Client v3.4.0.
 */
public final class ObsidianExtraCosmetics {
    private ObsidianExtraCosmetics() {}

    public static boolean renderExtraWing(
            PoseStack ps, SubmitNodeCollector col, int s, float outerFlap, float billow,
            double t, int light, String wingsId
    ) {
        switch (wingsId) {
            case "wings-valkyrie-gold" -> {
                ObsidianCosmeticsLayer.renderFeatheredAngelWing(ps, col, s, outerFlap, t, light, 250, 204, 21, 254, 240, 138);
                return true;
            }
            case "wings-celestial-seraph" -> {
                ps.pushPose();
                ps.scale(1.08f, 1.08f, 1.08f);
                ObsidianCosmeticsLayer.renderFeatheredAngelWing(ps, col, s, outerFlap, t, light, 224, 242, 254, 253, 224, 71);
                ps.popPose();
                return true;
            }
            case "wings-cyber-valkyrie" -> {
                ObsidianCosmeticsLayer.renderFeatheredAngelWing(ps, col, s, outerFlap, t, light, 14, 165, 233, 192, 132, 252);
                return true;
            }
            case "wings-butterfly-prism" -> {
                RenderType glassWing = RenderTypes.entityTranslucent(TEX_WING_BUTTERFLY);
                RenderType glowOrb = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap * 0.55f));
                col.submitCustomGeometry(ps, glassWing, (pose, vc) -> {
                    quadDoubleSided(pose, vc, 0f, -0.28f, 0f, 0f, 0f, s * 0.80f, -0.52f, 0.06f, 1f, 0f, s * 0.72f, 0.14f, 0.04f, 1f, 1f, 0f, 0.06f, 0f, 0f, 1f, 244, 114, 182, 205, FULL_BRIGHT);
                    quadDoubleSided(pose, vc, 0f, 0.04f, 0f, 0f, 0f, s * 0.54f, 0.12f, 0.04f, 1f, 0f, s * 0.40f, 0.54f, 0.02f, 1f, 1f, 0f, 0.36f, 0f, 0f, 1f, 56, 189, 248, 195, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, glowOrb, (pose, vc) ->
                        drawDiamondCrystal(pose, vc, s * 0.38f, -0.14f, 0.03f, 0.032f, 0.055f, 6, 192, 132, 252, 245, FULL_BRIGHT)
                );
                ps.popPose();
                return true;
            }
            case "wings-dragon-emerald" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_DRAGON_EMERALD, false);
                return true;
            }
            case "wings-demon-crimson" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_DEMON_CRIMSON, false);
                return true;
            }
            case "wings-earth-elemental" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_EARTH_ELEMENTAL, false);
                return true;
            }
            case "wings-galaxy-black" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_GALAXY_BLACK, true);
                return true;
            }
            case "wings-crystal-amethyst" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_CRYSTAL_AMETHYST, true);
                return true;
            }
            case "wings-cyber-blade-orange" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_CYBER_ORANGE, true);
                return true;
            }
            case "wings-ice-frost" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_ICE_FROST, true);
                return true;
            }
            case "wings-eye-seraph" -> {
                ObsidianCosmeticsLayer.renderCrispPixelWing(ps, col, s, outerFlap, light, TEX_WING_EYE_SERAPH, false);
                return true;
            }
            case "wings-void-archangel" -> {
                ObsidianCosmeticsLayer.renderFeatheredAngelWing(ps, col, s, outerFlap, t, light, 59, 7, 100, 192, 132, 252);
                return true;
            }
            case "wings-solar-cherub" -> {
                ps.pushPose();
                ps.scale(0.70f, 0.70f, 0.70f);
                ObsidianCosmeticsLayer.renderFeatheredAngelWing(ps, col, s, outerFlap, t, light, 251, 146, 60, 253, 224, 71);
                ps.popPose();
                return true;
            }
            case "wings-galaxy-nebula" -> {
                ObsidianCosmeticsLayer.renderFeatheredAngelWing(ps, col, s, outerFlap, t, light, 79, 70, 229, 244, 114, 182);
                return true;
            }
            case "wings-frost-wyvern" -> {
                ObsidianCosmeticsLayer.renderArticulatedDragonWing(ps, col, s, outerFlap, billow, light, 14, 165, 233, 186, 230, 253);
                return true;
            }
            case "wings-blood-vampire" -> {
                ObsidianCosmeticsLayer.renderArticulatedDragonWing(ps, col, s, outerFlap, billow, light, 153, 27, 27, 251, 113, 133);
                return true;
            }
            case "wings-fallen-reaper" -> {
                ObsidianCosmeticsLayer.renderArticulatedDragonWing(ps, col, s, outerFlap, billow, light, 39, 39, 42, 168, 85, 247);
                return true;
            }
            case "wings-mecha-gundam" -> {
                RenderType techType = RenderTypes.entityTranslucent(TEX_PET_TECH);
                RenderType jetGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
                col.submitCustomGeometry(ps, techType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, 0f, 0f, 0.042f}, {s * 0.42f, -0.18f, 0.02f, 0.032f}}, 8, 71, 85, 105, 255, light)
                );
                ps.pushPose();
                ps.translate(s * 0.42f, -0.18f, 0.02f);
                ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap * 0.65f));
                for (int i = 0; i < 4; i++) {
                    float len = 0.56f - i * 0.08f;
                    float y = -0.14f + i * 0.14f;
                    ps.pushPose();
                    ps.translate(s * 0.08f, y, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * (-20.0f + i * 22.0f)));
                    col.submitCustomGeometry(ps, techType, (pose, vc) ->
                            drawTexturedBox(pose, vc, 0f, -0.04f, -0.025f, s * len, 0.04f, 0.025f, 100, 116, 139, 255, light)
                    );
                    col.submitCustomGeometry(ps, jetGlow, (pose, vc) ->
                            drawDiamondCrystal(pose, vc, s * 0.04f, 0.055f, 0f, 0.028f, 0.055f, 6, 56, 189, 248, 240, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
                ps.popPose();
                return true;
            }
            case "wings-emerald-fairy" -> {
                RenderType glassWing = RenderTypes.entityTranslucent(TEX_WING_BUTTERFLY);
                RenderType glowOrb = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap * 0.5f));
                col.submitCustomGeometry(ps, glassWing, (pose, vc) -> {
                    quadDoubleSided(pose, vc, 0f, -0.26f, 0f, 0f, 0f, s * 0.72f, -0.48f, 0.05f, 1f, 0f, s * 0.65f, 0.12f, 0.04f, 1f, 1f, 0f, 0.06f, 0f, 0f, 1f, 52, 211, 153, 195, FULL_BRIGHT);
                    quadDoubleSided(pose, vc, 0f, 0.04f, 0f, 0f, 0f, s * 0.50f, 0.08f, 0.04f, 1f, 0f, s * 0.36f, 0.50f, 0.02f, 1f, 1f, 0f, 0.34f, 0f, 0f, 1f, 110, 231, 183, 185, light);
                });
                col.submitCustomGeometry(ps, glowOrb, (pose, vc) -> {
                    for (int i = 0; i < 3; i++) {
                        drawDiamondCrystal(pose, vc, s * (0.22f + i * 0.16f), -0.16f + i * 0.09f, 0.02f, 0.022f, 0.035f, 6, 167, 243, 208, 240, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "wings-thunder-raijin" -> {
                RenderType boltGlow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
                for (int i = 0; i < 4; i++) {
                    float y = -0.22f + i * 0.16f;
                    float j = (float) Math.sin(t * 9.0 + i * 1.4) * 0.03f;
                    col.submitCustomGeometry(ps, boltGlow, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{
                                    {0f, y, 0f, 0.026f},
                                    {s * (0.28f - y * 0.2f), y - 0.10f + j, 0.03f, 0.020f},
                                    {s * 0.44f, y + 0.05f - j, -0.02f, 0.015f},
                                    {s * (0.72f - y * 0.3f), y - 0.07f + j, 0.02f, 0.005f}
                            }, 5, 56, 189, 248, 250, FULL_BRIGHT)
                    );
                }
                return true;
            }
            case "wings-liquid-obsidian-glass" -> {
                RenderType boneType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
                RenderType glassType = RenderTypes.entityTranslucent(TEX_WING_LIQUID_GLASS);
                RenderType glowType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

                float elbowX = s * 0.44f;
                float elbowY = -0.23f;
                float elbowZ = 0.03f;
                col.submitCustomGeometry(ps, boneType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {0f, 0.02f, 0f, 0.036f},
                                {s * 0.21f, -0.11f, 0.015f, 0.028f},
                                {elbowX, elbowY, elbowZ, 0.026f}
                        }, 8, 32, 18, 56, 255, light)
                );
                col.submitCustomGeometry(ps, glassType, (pose, vc) ->
                        drawWingMembraneWeb(
                                pose, vc,
                                0f, 0.02f, 0f, 0f, 0.34f, 0.02f,
                                elbowX, elbowY, elbowZ, s * 0.36f, 0.28f, 0.03f,
                                billow * 0.75f, 0f, 0.34f, 168, 85, 247, 178, FULL_BRIGHT)
                );

                ps.pushPose();
                ps.translate(elbowX, elbowY, elbowZ);
                ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap));
                float wristX = s * 0.22f;
                float wristY = -0.10f;
                float[][] fingers = {
                        {s * 0.76f, -0.24f, 0.02f},
                        {s * 0.68f, 0.04f, 0.03f},
                        {s * 0.50f, 0.28f, 0.03f},
                        {s * 0.22f, 0.44f, 0.02f}
                };
                col.submitCustomGeometry(ps, boneType, (pose, vc) -> {
                    drawSplineTube(pose, vc, new float[][]{{0f, 0f, 0f, 0.026f}, {wristX, wristY, 0.01f, 0.022f}}, 8, 38, 22, 64, 255, light);
                    for (float[] tip : fingers) {
                        drawSplineTube(pose, vc, new float[][]{
                                {wristX, wristY, 0.01f, 0.017f},
                                {(wristX + tip[0]) * 0.52f, (wristY + tip[1]) * 0.48f - 0.03f, 0.025f, 0.011f},
                                {tip[0], tip[1], tip[2], 0.004f}
                        }, 7, 46, 28, 82, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    float pulse = (float) (Math.sin(t * 3.0) * 0.018);
                    drawDiamondCrystal(pose, vc, wristX, wristY + pulse, 0.01f, 0.035f, 0.065f, 6, 233, 213, 255, 235, FULL_BRIGHT);
                    for (int i = 0; i < fingers.length; i++) {
                        drawDiamondCrystal(pose, vc, fingers[i][0], fingers[i][1] + pulse, fingers[i][2], 0.020f, 0.042f, 6, 192, 132, 252, 225, FULL_BRIGHT);
                    }
                });
                col.submitCustomGeometry(ps, glassType, (pose, vc) -> {
                    drawWingMembraneWeb(pose, vc, 0f, 0f, 0f, -s * 0.06f, 0.50f, 0f, wristX, wristY, 0.01f, fingers[3][0], fingers[3][1], fingers[3][2], billow, 0.34f, 0.50f, 192, 132, 252, 175, FULL_BRIGHT);
                    for (int f = 0; f < 3; f++) {
                        float uA = 0.50f + f * 0.165f;
                        drawWingMembraneWeb(pose, vc, wristX, wristY, 0.01f, fingers[f + 1][0], fingers[f + 1][1], fingers[f + 1][2], wristX, wristY, 0.01f, fingers[f][0], fingers[f][1], fingers[f][2], billow * (1.1f - f * 0.15f), uA, uA + 0.165f, 168, 85, 247, 172, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "wings-nether-portal-abyss" -> {
                RenderType cryType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
                RenderType portalType = RenderTypes.entityTranslucentEmissive(TEX_WING_NETHER_PORTAL);
                RenderType runeType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

                float elbowX = s * 0.40f;
                float elbowY = -0.25f;
                float elbowZ = 0.03f;
                col.submitCustomGeometry(ps, cryType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {0f, 0.02f, 0f, 0.038f},
                                {s * 0.20f, -0.13f, 0.015f, 0.031f},
                                {elbowX, elbowY, elbowZ, 0.028f}
                        }, 8, 52, 16, 88, 255, light)
                );
                col.submitCustomGeometry(ps, portalType, (pose, vc) ->
                        drawWingMembraneWeb(
                                pose, vc,
                                0f, 0.02f, 0f, 0f, 0.33f, 0.02f,
                                elbowX, elbowY, elbowZ, s * 0.34f, 0.27f, 0.03f,
                                billow * 0.7f, 0f, 0.34f, 168, 85, 247, 212, FULL_BRIGHT)
                );

                ps.pushPose();
                ps.translate(elbowX, elbowY, elbowZ);
                ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap));
                float wristX = s * 0.20f;
                float wristY = -0.09f;
                float[][] tips = {
                        {s * 0.70f, -0.24f, 0.02f},
                        {s * 0.62f, 0.03f, 0.03f},
                        {s * 0.46f, 0.27f, 0.03f},
                        {s * 0.20f, 0.42f, 0.02f}
                };
                col.submitCustomGeometry(ps, cryType, (pose, vc) -> {
                    drawSplineTube(pose, vc, new float[][]{{0f, 0f, 0f, 0.026f}, {wristX, wristY, 0.01f, 0.021f}}, 7, 58, 18, 96, 255, light);
                    for (float[] tip : tips) {
                        drawSplineTube(pose, vc, new float[][]{{wristX, wristY, 0.01f, 0.016f}, {tip[0], tip[1], tip[2], 0.005f}}, 6, 74, 24, 120, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, portalType, (pose, vc) -> {
                    drawWingMembraneWeb(pose, vc, 0f, 0f, 0f, -s * 0.05f, 0.46f, 0f, wristX, wristY, 0.01f, tips[3][0], tips[3][1], tips[3][2], billow, 0.33f, 0.50f, 217, 70, 239, 205, FULL_BRIGHT);
                    for (int f = 0; f < 3; f++) {
                        float uA = 0.50f + f * 0.165f;
                        drawWingMembraneWeb(pose, vc, wristX, wristY, 0.01f, tips[f + 1][0], tips[f + 1][1], tips[f + 1][2], wristX, wristY, 0.01f, tips[f][0], tips[f][1], tips[f][2], billow * 0.9f, uA, uA + 0.165f, 192, 38, 211, 205, FULL_BRIGHT);
                    }
                });
                col.submitCustomGeometry(ps, runeType, (pose, vc) -> {
                    for (int r = 0; r < 3; r++) {
                        float bob = (float) Math.sin(t * 3.5 + r * 1.6) * 0.025f;
                        drawDiamondCrystal(pose, vc, s * (0.14f + r * 0.16f), -0.08f + r * 0.12f + bob, 0.055f, 0.026f, 0.052f, 6, 240, 171, 252, 240, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "wings-crying-obsidian-seraph" -> {
                RenderType obsidianType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
                RenderType glassFeather = RenderTypes.entityTranslucent(TEX_WING_LIQUID_GLASS);
                RenderType tearGlow = RenderTypes.entityTranslucentEmissive(TEX_WING_FEATHER);

                col.submitCustomGeometry(ps, obsidianType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {0f, 0.02f, 0f, 0.032f},
                                {s * 0.22f, -0.14f, 0.01f, 0.028f},
                                {s * 0.44f, -0.20f, 0.02f, 0.022f}
                        }, 8, 62, 24, 108, 255, light)
                );
                for (int i = 0; i < 6; i++) {
                    float frac = i / 5.0f;
                    ps.pushPose();
                    ps.translate(s * (0.06f + frac * 0.34f), -0.02f - frac * 0.15f, 0.01f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * (58.0f - frac * 26.0f + (float) Math.sin(t * 3.0 + i * 0.45) * 2.5f)));
                    if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
                    RenderType ft = (i % 2 == 0) ? glassFeather : obsidianType;
                    int r = (i % 2 == 0) ? 168 : 48;
                    int g = (i % 2 == 0) ? 85 : 22;
                    int b = (i % 2 == 0) ? 247 : 78;
                    col.submitCustomGeometry(ps, ft, (pose, vc) ->
                            drawSculptedFeather(pose, vc, 0.42f, 0.070f, 0.04f, 0.016f, r, g, b, 218, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
                ps.pushPose();
                ps.translate(s * 0.44f, -0.20f, 0.02f);
                ps.rotate(Axis.YP.rotationDegrees(-s * outerFlap));
                for (int i = 0; i < 8; i++) {
                    float frac = i / 7.0f;
                    float fLen = 0.46f + (float) Math.sin(frac * Math.PI * 0.85) * 0.22f;
                    ps.pushPose();
                    ps.translate(s * frac * 0.32f, -frac * 0.04f, 0.01f * (i % 2));
                    ps.rotate(Axis.ZP.rotationDegrees(s * (32.0f - frac * 46.0f)));
                    if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
                    boolean isTip = i >= 5;
                    col.submitCustomGeometry(ps, isTip ? tearGlow : glassFeather, (pose, vc) ->
                            drawSculptedFeather(pose, vc, fLen, 0.066f, 0.042f, 0.016f, isTip ? 216 : 147, isTip ? 180 : 51, 254, isTip ? 235 : 196, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
                ps.popPose();
                return true;
            }
            default -> {
                return false;
            }
        }
    }

    public static boolean renderExtraHalo(
            PoseStack ps, SubmitNodeCollector col, int light, String haloId, double t
    ) {
        RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType clothType = RenderTypes.entityTranslucent(TEX_FABRIC);
        RenderType darkType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType techType = RenderTypes.entityTranslucent(TEX_PET_TECH);
        RenderType glowType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType runeGlow = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);
        RenderType featherMat = RenderTypes.entityTranslucent(TEX_WING_FEATHER);

        switch (haloId) {
            case "halo-oni-mask" -> {
                ps.pushPose();
                ps.translate(0.18f, -0.47f, -0.26f);
                ps.rotate(Axis.YP.rotationDegrees(22.0f));
                ps.rotate(Axis.XP.rotationDegrees(-14.0f));
                ps.rotate(Axis.ZP.rotationDegrees(-14.0f));
                col.submitCustomGeometry(ps, clothType, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.135f, 0.12f, 0.055f, 10, 12, 220, 38, 38, 255, light)
                );
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{{s * 0.07f, -0.09f, -0.01f, 0.026f}, {s * 0.10f, -0.22f, -0.03f, 0.004f}}, 6, 254, 242, 242, 255, light);
                        drawSplineTube(pose, vc, new float[][]{{s * 0.05f, 0.08f, -0.04f, 0.018f}, {s * 0.055f, 0.01f, -0.06f, 0.003f}}, 5, 254, 242, 242, 255, light);
                    }
                });
                ps.popPose();
                return true;
            }
            case "halo-archmage-hat" -> {
                ps.pushPose();
                ps.translate(0f, -0.51f, 0f);
                col.submitCustomGeometry(ps, clothType, (pose, vc) -> {
                    drawSplineTube(pose, vc, new float[][]{{0f, 0.01f, 0f, 0.44f}, {0f, -0.02f, 0f, 0.44f}}, 18, 76, 29, 149, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.02f, 0f, 0.245f}, {-0.02f, -0.22f, 0.03f, 0.145f}, {-0.10f, -0.42f, 0.11f, 0.015f}}, 12, 88, 28, 135, 255, light);
                });
                col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.252f, 0.022f, 18, 6, 250, 204, 21, 255, light)
                );
                ps.popPose();
                return true;
            }
            case "halo-valkyrie-circlet" -> {
                ps.pushPose();
                ps.translate(0f, -0.46f, 0f);
                col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.272f, 0.018f, 20, 6, 250, 204, 21, 255, light)
                );
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.275f, -0.01f, 0.02f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * 24.0f));
                    ps.rotate(Axis.YP.rotationDegrees(s * 18.0f));
                    if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
                    col.submitCustomGeometry(ps, featherMat, (pose, vc) ->
                            drawSculptedFeather(pose, vc, 0.34f, 0.085f, 0.03f, 0.015f, 254, 240, 138, 250, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
                ps.popPose();
                return true;
            }
            case "halo-ice-crown" -> {
                ps.pushPose();
                ps.translate(0f, -0.52f, 0f);
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.27f, 0.016f, 20, 6, 186, 230, 253, 240, FULL_BRIGHT);
                    for (int i = 0; i < 8; i++) {
                        double a = (i * Math.PI * 2.0) / 8.0;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.275f, -0.08f, (float) Math.sin(a) * 0.275f,
                                0.028f, i % 2 == 0 ? 0.095f : 0.055f, 5, 186, 230, 253, 245, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "halo-angelic-double" -> {
                float bob = (float) Math.sin(t * 2.5) * 0.026f;
                ps.pushPose();
                ps.translate(0f, -0.68f + bob, 0f);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 52.0) % 360.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.28f, 0.018f, 24, 8, 254, 240, 138, 250, FULL_BRIGHT)
                );
                ps.rotate(Axis.XP.rotationDegrees(22.0f));
                col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.21f, 0.014f, 20, 8, 254, 249, 195, 240, FULL_BRIGHT)
                );
                ps.popPose();
                return true;
            }
            case "halo-ram-horns" -> {
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{
                                    {s * 0.25f, -0.35f, -0.03f, 0.058f},
                                    {s * 0.36f, -0.38f, 0.04f, 0.046f},
                                    {s * 0.40f, -0.28f, 0.13f, 0.034f},
                                    {s * 0.35f, -0.18f, 0.10f, 0.022f},
                                    {s * 0.30f, -0.17f, -0.02f, 0.008f}
                            }, 8, 124, 58, 237, 255, light)
                    );
                }
                return true;
            }
            case "halo-cyber-headphones" -> {
                col.submitCustomGeometry(ps, techType, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{{s * 0.285f, -0.25f, 0f, 0.022f}, {s * 0.27f, -0.49f, 0f, 0.022f}, {0f, -0.55f, 0f, 0.022f}}, 6, 30, 41, 59, 255, light);
                        drawEllipsoid(pose, vc, s * 0.28f, -0.24f, 0f, 0.048f, 0.105f, 0.105f, 8, 10, 51, 65, 85, 255, light);
                    }
                });
                int rgb = java.awt.Color.HSBtoRGB((float) ((t * 0.25) % 1.0), 0.85f, 1.0f);
                int rC = (rgb >> 16) & 0xFF, gC = (rgb >> 8) & 0xFF, bC = rgb & 0xFF;
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawEllipsoid(pose, vc, s * 0.315f, -0.24f, 0f, 0.018f, 0.075f, 0.075f, 6, 8, rC, gC, bC, 250, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "halo-void-eclipse" -> {
                float bob = (float) Math.sin(t * 2.2) * 0.028f;
                ps.pushPose();
                ps.translate(0f, -0.72f + bob, 0.11f);
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.13f, 0.13f, 0.13f, 10, 12, 12, 6, 22, 255, FULL_BRIGHT)
                );
                ps.rotate(Axis.ZP.rotationDegrees((float) ((t * 80.0) % 360.0)));
                col.submitCustomGeometry(ps, runeGlow, (pose, vc) -> {
                    // Vertical corona ring facing camera axis
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, -0.17f, 0f, 0.016f}, {0.17f, 0f, 0f, 0.016f},
                            {0f, 0.17f, 0f, 0.016f}, {-0.17f, 0f, 0f, 0.016f},
                            {0f, -0.17f, 0f, 0.016f}
                    }, 6, 232, 121, 249, 250, FULL_BRIGHT);
                });
                ps.popPose();
                return true;
            }
            case "halo-laurel-wreath" -> {
                ps.pushPose();
                ps.translate(0f, -0.45f, 0f);
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    for (int i = 0; i < 12; i++) {
                        double a = (i / 11.0) * Math.PI * 1.65 - Math.PI * 0.825;
                        float lx = (float) Math.sin(a) * 0.275f;
                        float lz = -(float) Math.cos(a) * 0.275f;
                        drawDiamondCrystal(pose, vc, lx, 0f, lz, 0.026f, 0.042f, 4, 250, 204, 21, 255, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "halo-lightning-diadem" -> {
                ps.pushPose();
                ps.translate(0f, -0.49f, 0f);
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.27f, 0.014f, 20, 6, 34, 211, 238, 245, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s++) {
                        drawDiamondCrystal(pose, vc, s * 0.09f, -0.05f, -0.275f, 0.025f, s == 0 ? 0.068f : 0.045f, 4, 34, 211, 238, 255, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "halo-eclipse-rings" -> {
                ps.pushPose();
                ps.translate(0f, -0.68f, 0f);
                ps.rotate(Axis.YP.rotationDegrees((float) (t * 48.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.32f, 0.016f, 24, 6, 192, 132, 252, 245, FULL_BRIGHT)
                );
                ps.rotate(Axis.XP.rotationDegrees(42f));
                ps.rotate(Axis.ZP.rotationDegrees((float) (-t * 62.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.24f, 0.013f, 20, 6, 56, 189, 248, 240, FULL_BRIGHT)
                );
                ps.popPose();
                return true;
            }
            case "halo-amethyst-antlers" -> {
                RenderType hornMat = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
                for (int s = -1; s <= 1; s += 2) {
                    final int sd = s;
                    col.submitCustomGeometry(ps, hornMat, (pose, vc) -> {
                        drawSplineTube(pose, vc, new float[][]{
                                {sd * 0.16f, -0.45f, 0f, 0.032f},
                                {sd * 0.30f, -0.64f, 0.03f, 0.022f},
                                {sd * 0.44f, -0.82f, 0.06f, 0.012f}
                        }, 8, 126, 34, 206, 255, FULL_BRIGHT);
                        drawSplineTube(pose, vc, new float[][]{
                                {sd * 0.26f, -0.59f, 0.02f, 0.018f},
                                {sd * 0.24f, -0.78f, -0.02f, 0.010f}
                        }, 6, 192, 132, 252, 255, FULL_BRIGHT);
                    });
                }
                return true;
            }
            case "halo-starlight-crown" -> {
                ps.pushPose();
                ps.translate(0f, -0.52f, 0f);
                col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.25f, 0.018f, 20, 6, 250, 204, 21, 255, FULL_BRIGHT)
                );
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    for (int i = 0; i < 6; i++) {
                        double a = (i * Math.PI * 2.0) / 6.0;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.25f, -0.07f, (float) Math.sin(a) * 0.25f,
                                0.028f, i % 2 == 0 ? 0.085f : 0.055f, 4, 253, 224, 71, 255, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "halo-glitched-mask" -> {
                // Contoured 3-plane wrap-around cyberpunk glitch mask
                col.submitCustomGeometry(ps, techType, (pose, vc) -> {
                    drawSculptedPlate(pose, vc, 0.28f, 0.036f, 0f, -0.285f, -0.34f, 0.26f, 0.032f, 0f, -0.292f, -0.10f, 0, 0, 0, 0, 0, 0, 15, 23, 42, 255, light);
                });
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    ps.translate(side * 0.135f, -0.22f, -0.285f);
                    ps.rotate(Axis.YP.rotationDegrees(side * 22f));
                    col.submitCustomGeometry(ps, techType, (pose, vc) ->
                            drawSculptedPlate(pose, vc, 0.18f, 0.03f, side * 0.07f, 0.02f, -0.11f, 0.17f, 0.03f, side * 0.07f, 0.02f, 0.11f, 0, 0, 0, 0, 0, 0, 22, 32, 54, 255, light)
                    );
                    ps.popPose();
                }
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    float shift = (float) Math.sin(t * 14.0) * 0.016f;
                    drawDiamondCrystal(pose, vc, -0.125f + shift, -0.255f, -0.312f, 0.068f, 0.028f, 4, 6, 182, 212, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, 0.125f - shift, -0.255f, -0.312f, 0.068f, 0.028f, 4, 236, 72, 153, 255, FULL_BRIGHT);
                    drawSplineTube(pose, vc, new float[][]{{-0.12f, -0.165f, -0.31f, 0.014f}, {0.12f, -0.165f, -0.31f, 0.014f}}, 5, 255, 255, 255, 240, FULL_BRIGHT);
                });
                return true;
            }
            case "halo-skull-mask" -> {
                // Contoured 3-plane skull war-mask with sculpted gold jaw teeth
                col.submitCustomGeometry(ps, clothType, (pose, vc) ->
                        drawSculptedPlate(pose, vc, 0.28f, 0.042f, 0f, -0.288f, -0.36f, 0.22f, 0.036f, 0f, -0.295f, -0.07f, 0, 0, 0, 0, 0, 0, 37, 99, 235, 255, light)
                );
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    ps.translate(side * 0.13f, -0.22f, -0.286f);
                    ps.rotate(Axis.YP.rotationDegrees(side * 24f));
                    col.submitCustomGeometry(ps, clothType, (pose, vc) ->
                            drawSculptedPlate(pose, vc, 0.18f, 0.035f, side * 0.07f, 0.022f, -0.125f, 0.15f, 0.032f, side * 0.06f, 0.02f, 0.115f, 0, 0, 0, 0, 0, 0, 29, 78, 216, 255, light)
                    );
                    ps.popPose();
                }
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.11f, -0.26f, -0.312f, 0.056f, 0.038f, 0.022f, 6, 8, 250, 204, 21, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0.11f, -0.26f, -0.312f, 0.056f, 0.038f, 0.022f, 6, 8, 250, 204, 21, 255, FULL_BRIGHT);
                    for (int i = -1; i <= 1; i++) {
                        drawDiamondCrystal(pose, vc, i * 0.055f, -0.125f, -0.314f, 0.018f, 0.034f, 4, 254, 240, 138, 255, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "halo-samurai-mask" -> {
                // Contoured 3-plane crimson Menpo demon half-mask with curved ivory tusks
                col.submitCustomGeometry(ps, clothType, (pose, vc) ->
                        drawSculptedPlate(pose, vc, 0.28f, 0.048f, 0f, -0.285f, -0.23f, 0.20f, 0.042f, 0f, -0.305f, -0.015f, 0, 0, 0, 0, 0, 0, 185, 28, 28, 255, light)
                );
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    ps.translate(side * 0.135f, -0.12f, -0.278f);
                    ps.rotate(Axis.YP.rotationDegrees(side * 26f));
                    col.submitCustomGeometry(ps, clothType, (pose, vc) ->
                            drawSculptedPlate(pose, vc, 0.18f, 0.038f, side * 0.07f, 0.022f, -0.095f, 0.14f, 0.035f, side * 0.06f, 0.018f, 0.095f, 0, 0, 0, 0, 0, 0, 153, 27, 27, 255, light)
                    );
                    ps.popPose();
                }
                col.submitCustomGeometry(ps, techType, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{{s * 0.11f, -0.10f, -0.302f, 0.026f}, {s * 0.175f, -0.145f, -0.335f, 0.018f}, {s * 0.21f, -0.205f, -0.345f, 0.006f}}, 6, 250, 245, 232, 255, light);
                    }
                });
                return true;
            }
            case "halo-astronaut-helm" -> {
                col.submitCustomGeometry(ps, clothType, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, -0.26f, 0f, 0.34f, 0.33f, 0.34f, 12, 14, 241, 245, 249, 255, light)
                );
                col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, -0.27f, -0.20f, 0.26f, 0.20f, 0.17f, 10, 12, 56, 189, 248, 215, FULL_BRIGHT)
                );
                return true;
            }
            case "halo-devil-horns-black" -> {
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{
                                    {s * 0.16f, -0.45f, -0.05f, 0.048f},
                                    {s * 0.28f, -0.58f, -0.08f, 0.032f},
                                    {s * 0.34f, -0.74f, -0.02f, 0.008f}
                            }, 8, 18, 18, 22, 255, light)
                    );
                }
                return true;
            }
            case "halo-straw-hat" -> {
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.47f, 0f, 0.50f}, {0f, -0.50f, 0f, 0.50f}}, 20, 234, 179, 8, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.50f, 0f, 0.29f}, {0f, -0.68f, 0f, 0.24f}}, 16, 250, 204, 21, 255, light);
                });
                col.submitCustomGeometry(ps, clothType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.285f, 0.026f, 20, 6, 220, 38, 38, 255, light)
                );
                return true;
            }
            default -> {
                return false;
            }
        }
    }

    public static boolean renderExtraPet(
            PoseStack ps, SubmitNodeCollector col, int light, String petId, double t
    ) {
        RenderType fabric = RenderTypes.entityTranslucent(TEX_FABRIC);
        RenderType dark = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType glow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType feather = RenderTypes.entityTranslucent(TEX_WING_FEATHER);

        switch (petId) {
            case "pet-kitsune-fox" -> {
                float wag = (float) Math.sin(t * 3.8) * 14.0f;
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.09f, 0.08f, 0.135f, 8, 10, 248, 250, 252, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.06f, -0.12f, 0.085f, 0.08f, 0.085f, 8, 10, 248, 250, 252, 255, light);
                });
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees(wag));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = -2; i <= 2; i++) {
                        drawSplineTube(pose, vc, new float[][]{{0f, 0f, 0.11f, 0.028f}, {i * 0.05f, -0.08f, 0.22f, 0.022f}, {i * 0.075f, -0.15f, 0.28f, 0.008f}}, 5,
                                i % 2 == 0 ? 248 : 192, i % 2 == 0 ? 250 : 132, 252, 245, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "pet-mini-warden" -> {
                RenderType wardenTex = RenderTypes.entityTranslucent(TEX_PET_WARDEN);
                float armSwing = (float) Math.sin(t * 2.6) * 14.0f;
                float antlerTwitch = (float) Math.sin(t * 5.2) * 8.0f;
                float legWalk = (float) Math.sin(t * 2.6) * 12.0f;
                float corePulse = 0.85f + (float) Math.sin(t * 5.0) * 0.15f;

                // Broad sculpted sculk torso + pale bone rib ridges + head brow + dark maw
                col.submitCustomGeometry(ps, wardenTex, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.105f, -0.115f, -0.068f, 0.105f, 0.10f, 0.068f, 255, 255, 255, 255, light);
                    // Sculpted bone-tan ribcage plates across chest
                    for (int rb = 0; rb < 3; rb++) {
                        float ry = -0.08f + rb * 0.055f;
                        drawTexturedBox(pose, vc, -0.108f, ry, -0.072f, -0.025f, ry + 0.024f, -0.064f, 224, 216, 184, 255, light);
                        drawTexturedBox(pose, vc, 0.025f, ry, -0.072f, 0.108f, ry + 0.024f, -0.064f, 224, 216, 184, 255, light);
                    }
                    // Wide Deep Dark head + bone brow ridge
                    drawTexturedBox(pose, vc, -0.095f, -0.245f, -0.065f, 0.095f, -0.115f, 0.065f, 255, 255, 255, 255, light);
                    drawTexturedBox(pose, vc, -0.098f, -0.252f, -0.070f, 0.098f, -0.215f, -0.056f, 216, 208, 178, 255, light);
                    drawTexturedBox(pose, vc, -0.048f, -0.175f, -0.070f, 0.048f, -0.132f, -0.058f, 34, 52, 68, 255, light);
                });

                // Articulated swinging Warden arms
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.135f, -0.085f, 0.0f);
                    ps.rotate(Axis.XP.rotationDegrees(s * armSwing));
                    col.submitCustomGeometry(ps, wardenTex, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.036f, -0.01f, -0.036f, 0.036f, 0.21f, 0.036f, 245, 248, 255, 255, light)
                    );
                    ps.popPose();
                }

                // Short articulated legs
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.052f, 0.10f, 0.0f);
                    ps.rotate(Axis.XP.rotationDegrees(-s * legWalk));
                    col.submitCustomGeometry(ps, wardenTex, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.038f, 0.0f, -0.042f, 0.038f, 0.10f, 0.042f, 232, 238, 245, 255, light)
                    );
                    ps.popPose();
                }

                // Pulsing bioluminescent cyan Soul Core + twitching sensory sculk antlers
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    int glowR = Math.min(255, (int) (36 * corePulse));
                    int glowG = Math.min(255, (int) (226 * corePulse));
                    int glowB = Math.min(255, (int) (212 * corePulse));
                    drawDiamondCrystal(pose, vc, 0f, -0.01f, -0.072f, 0.044f * corePulse, 0.058f * corePulse, 6, glowR, glowG, glowB, 255, FULL_BRIGHT);
                });
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    ps.translate(side * 0.09f, -0.20f, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * antlerTwitch));
                    col.submitCustomGeometry(ps, glow, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{{0f, 0f, 0f, 0.025f}, {side * 0.055f, -0.05f, 0.008f, 0.020f}, {side * 0.075f, -0.105f, 0.015f, 0.010f}}, 6, 34, 224, 212, 255, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
                return true;
            }
            case "pet-crystal-owl" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.10f, 0.125f, 0.10f, 10, 12, 49, 46, 129, 255, light)
                );
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.042f, -0.045f, -0.09f, 0.026f, 0.026f, 0.015f, 6, 8, 250, 204, 21, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0.042f, -0.045f, -0.09f, 0.026f, 0.026f, 0.015f, 6, 8, 250, 204, 21, 255, FULL_BRIGHT);
                });
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.09f, -0.03f, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * (15.0f + (float) Math.sin(t * 9.0) * 20.0f)));
                    if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180.0f));
                    col.submitCustomGeometry(ps, feather, (pose, vc) ->
                            drawSculptedFeather(pose, vc, 0.22f, 0.068f, 0.02f, 0.01f, 99, 102, 241, 245, light)
                    );
                    ps.popPose();
                }
                return true;
            }
            case "pet-baby-penguin" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.095f, 0.12f, 0.095f, 10, 12, 30, 41, 59, 255, light);
                    drawEllipsoid(pose, vc, 0f, 0.015f, -0.058f, 0.072f, 0.085f, 0.045f, 8, 10, 248, 250, 252, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.082f, 0.016f, 16, 6, 168, 85, 247, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, 0f, -0.055f, -0.10f, 0.022f, 0.032f, 4, 249, 115, 22, 255, FULL_BRIGHT);
                });
                return true;
            }
            case "pet-mini-golem" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.08f, -0.09f, -0.06f, 0.08f, 0.09f, 0.06f, 203, 213, 225, 255, light);
                    drawTexturedBox(pose, vc, -0.05f, -0.19f, -0.05f, 0.05f, -0.09f, 0.05f, 226, 232, 240, 255, light);
                    drawTexturedBox(pose, vc, -0.135f, -0.08f, -0.03f, -0.08f, 0.13f, 0.03f, 180, 195, 212, 255, light);
                    drawTexturedBox(pose, vc, 0.08f, -0.08f, -0.03f, 0.135f, 0.13f, 0.03f, 180, 195, 212, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) ->
                        drawDiamondCrystal(pose, vc, 0f, -0.01f, -0.07f, 0.028f, 0.036f, 5, 244, 63, 94, 255, FULL_BRIGHT)
                );
                return true;
            }
            case "pet-ender-jellyfish" -> {
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, -0.06f, 0f, 0.13f, 0.09f, 0.13f, 10, 12, 192, 132, 252, 215, FULL_BRIGHT);
                    for (int i = 0; i < 6; i++) {
                        double a = (i * Math.PI * 2.0) / 6.0;
                        float cx = (float) Math.cos(a) * 0.08f;
                        float cz = (float) Math.sin(a) * 0.08f;
                        float w = (float) Math.sin(t * 4.5 + i) * 0.025f;
                        drawSplineTube(pose, vc, new float[][]{{cx, 0f, cz, 0.014f}, {cx + w, 0.13f, cz, 0.010f}, {cx - w, 0.24f, cz, 0.004f}}, 5, 240, 171, 252, 225, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "pet-cyber-shiba" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.09f, 0.082f, 0.14f, 8, 10, 245, 158, 11, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.065f, -0.11f, 0.088f, 0.082f, 0.088f, 8, 10, 251, 191, 36, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) ->
                        drawTexturedBox(pose, vc, -0.072f, -0.09f, -0.205f, 0.072f, -0.055f, -0.185f, 34, 211, 238, 255, FULL_BRIGHT)
                );
                return true;
            }
            case "pet-flame-imp" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.105f, 0.105f, 0.105f, 8, 10, 220, 38, 38, 255, FULL_BRIGHT)
                );
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawDiamondCrystal(pose, vc, s * 0.06f, -0.12f, 0f, 0.025f, 0.055f, 4, 253, 224, 71, 255, FULL_BRIGHT);
                    }
                    drawSmoothTorus(pose, vc, 0.16f, 0.012f, 18, 6, 251, 146, 60, 235, FULL_BRIGHT);
                });
                return true;
            }
            case "pet-star-whale" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.10f, 0.085f, 0.19f, 10, 14, 29, 78, 216, 255, FULL_BRIGHT)
                );
                col.submitCustomGeometry(ps, glow, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.19f, 0.011f, 20, 6, 244, 114, 182, 235, FULL_BRIGHT)
                );
                return true;
            }
            case "pet-amethyst-turtle" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.13f, 0.078f, 0.145f, 8, 12, 6, 95, 70, 255, light);
                    drawEllipsoid(pose, vc, 0f, 0.01f, -0.155f, 0.052f, 0.048f, 0.055f, 8, 8, 16, 185, 129, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = 0; i < 6; i++) {
                        double a = (i * Math.PI * 2.0) / 6.0;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.075f, -0.09f, (float) Math.sin(a) * 0.075f,
                                0.024f, 0.055f, 5, 192, 132, 252, 250, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "pet-kitsune-spirit" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.105f, 0.088f, 0.145f, 10, 12, 224, 242, 254, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, -0.06f, -0.11f, -0.05f, 0.028f, 0.06f, 4, 56, 189, 248, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, 0.06f, -0.11f, -0.05f, 0.028f, 0.06f, 4, 56, 189, 248, 255, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = -1; i <= 1; i++) {
                        float sway = (float) Math.sin(t * 4.5 + i * 0.8) * 0.05f;
                        drawSplineTube(pose, vc, new float[][]{
                                {i * 0.04f, 0.01f, 0.10f, 0.030f},
                                {i * 0.11f + sway, -0.06f, 0.24f, 0.040f},
                                {i * 0.16f + sway, -0.16f, 0.30f, 0.016f}
                        }, 6, 56, 189, 248, 240, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "pet-mini-astronaut" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.08f, -0.06f, -0.06f, 0.08f, 0.11f, 0.06f, 248, 250, 252, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.14f, 0f, 0.10f, 0.10f, 0.10f, 10, 12, 241, 245, 249, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, -0.14f, -0.065f, 0.072f, 0.056f, 0.048f, 8, 8, 250, 204, 21, 255, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.16f, 0.008f, 16, 4, 56, 189, 248, 220, FULL_BRIGHT);
                });
                return true;
            }
            case "pet-dragon-black" -> {
                float flap = (float) Math.sin(t * 7.0) * 28.0f;
                col.submitCustomGeometry(ps, dark, (pose, vc) -> {
                    // Sculpted dragon torso, arched neck, horned snout & sinuous tail (brightened obsidian for crisp silhouette)
                    drawEllipsoid(pose, vc, 0f, 0.01f, 0f, 0.072f, 0.056f, 0.11f, 8, 10, 46, 38, 68, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.01f, -0.08f, 0.044f}, {0f, -0.085f, -0.125f, 0.036f}, {0f, -0.105f, -0.175f, 0.042f}}, 7, 50, 42, 74, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.105f, -0.175f, 0.032f}, {0f, -0.095f, -0.235f, 0.014f}}, 6, 54, 46, 80, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{{s * 0.026f, -0.132f, -0.15f, 0.014f}, {s * 0.05f, -0.185f, -0.11f, 0.005f}}, 5, 92, 58, 138, 255, light);
                    }
                    drawSplineTube(pose, vc, new float[][]{{0f, 0.01f, 0.095f, 0.032f}, {0.02f, 0.03f, 0.185f, 0.020f}, {-0.015f, -0.01f, 0.255f, 0.008f}}, 6, 44, 36, 66, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.032f, -0.11f, -0.195f, 0.014f, 0.012f, 0.012f, 5, 6, 192, 132, 252, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0.032f, -0.11f, -0.195f, 0.014f, 0.012f, 0.012f, 5, 6, 192, 132, 252, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, -0.015f, -0.01f, 0.265f, 0.020f, 0.028f, 4, 168, 85, 247, 255, FULL_BRIGHT);
                });
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    ps.translate(side * 0.055f, -0.02f, -0.02f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * flap));
                    col.submitCustomGeometry(ps, glow, (pose, vc) ->
                            drawWingMembraneWeb(pose, vc,
                                    0f, 0f, -0.04f, side * 0.21f, -0.08f, -0.03f,
                                    0f, 0.02f, 0.07f, side * 0.17f, 0.03f, 0.09f,
                                    0.018f, 0f, 1f, 109, 40, 217, 225, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
                return true;
            }
            case "pet-capybara" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    // Plump rounded capybara body, snout, ears & 4 stubby paws
                    drawEllipsoid(pose, vc, 0f, 0.02f, 0f, 0.095f, 0.078f, 0.135f, 8, 12, 152, 74, 24, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.065f, -0.145f, 0.076f, 0.068f, 0.088f, 8, 10, 164, 86, 30, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.055f, -0.225f, 0.054f, 0.045f, 0.048f, 6, 8, 124, 58, 18, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawEllipsoid(pose, vc, s * 0.058f, -0.125f, -0.115f, 0.024f, 0.022f, 0.018f, 5, 6, 118, 52, 16, 255, light);
                        drawEllipsoid(pose, vc, s * 0.052f, -0.085f, -0.195f, 0.013f, 0.011f, 0.010f, 5, 5, 20, 14, 10, 255, light);
                        for (float pz : new float[]{-0.07f, 0.07f}) {
                            drawEllipsoid(pose, vc, s * 0.06f, 0.092f, pz, 0.026f, 0.032f, 0.028f, 5, 6, 118, 52, 16, 255, light);
                        }
                    }
                    // Spherical yuzu orange + tiny green leaf on head!
                    drawEllipsoid(pose, vc, 0f, -0.158f, -0.145f, 0.038f, 0.034f, 0.038f, 7, 8, 251, 146, 60, 255, light);
                    drawDiamondCrystal(pose, vc, 0.018f, -0.195f, -0.145f, 0.015f, 0.012f, 4, 34, 197, 94, 255, light);
                });
                return true;
            }
            case "pet-cockatiel" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    // Plump rounded bird body, yellow head, curved crest plumes, beak & folded wings
                    drawEllipsoid(pose, vc, 0f, 0.01f, 0f, 0.068f, 0.088f, 0.065f, 8, 10, 226, 232, 240, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.11f, -0.01f, 0.056f, 0.054f, 0.056f, 8, 10, 254, 240, 138, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.16f, -0.01f, 0.014f}, {0f, -0.22f, 0.015f, 0.008f}, {0f, -0.245f, 0.045f, 0.003f}}, 5, 250, 204, 21, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.105f, -0.06f, 0.018f}, {0f, -0.085f, -0.095f, 0.005f}}, 5, 245, 158, 11, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawEllipsoid(pose, vc, s * 0.052f, -0.108f, -0.03f, 0.012f, 0.020f, 0.020f, 5, 6, 251, 146, 60, 255, light);
                        drawEllipsoid(pose, vc, s * 0.068f, 0.0f, 0.01f, 0.020f, 0.062f, 0.042f, 6, 6, 203, 213, 225, 255, light);
                    }
                    drawSplineTube(pose, vc, new float[][]{{0f, 0.065f, 0.045f, 0.022f}, {0f, 0.135f, 0.115f, 0.008f}}, 5, 148, 163, 184, 255, light);
                });
                return true;
            }
            case "pet-black-hole" -> {
                // True spherical pitch-black event horizon + tilted spinning smooth torus accretion disk + photon ring!
                col.submitCustomGeometry(ps, dark, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, -0.04f, 0f, 0.092f, 0.092f, 0.092f, 12, 14, 6, 4, 12, 255, FULL_BRIGHT)
                );
                ps.pushPose();
                ps.translate(0f, -0.04f, 0f);
                ps.rotate(Axis.XP.rotationDegrees(22f));
                ps.rotate(Axis.YP.rotationDegrees((float) (t * 95.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.175f, 0.024f, 24, 8, 192, 132, 252, 245, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.125f, 0.012f, 20, 6, 250, 232, 255, 255, FULL_BRIGHT);
                });
                ps.popPose();
                return true;
            }
            case "pet-grim-reaper" -> {
                // Flowing wavy tattered spirit cloak, rounded cowl hood & curved crescent scythe!
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawWavySpiritCloak(pose, vc, -0.095f, 0.135f, 0.055f, 0.118f, 12, t, 22, 16, 40, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.145f, 0f, 0.072f, 0.072f, 0.072f, 8, 10, 14, 10, 26, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.195f, 0.015f, 0.046f}, {0f, -0.23f, 0.075f, 0.018f}, {0f, -0.20f, 0.125f, 0.005f}}, 6, 18, 12, 34, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0.105f, 0.12f, -0.02f, 0.012f}, {0.115f, -0.20f, -0.02f, 0.012f}}, 6, 148, 163, 184, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.028f, -0.145f, -0.068f, 0.015f, 0.012f, 0.010f, 5, 5, 34, 211, 238, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0.028f, -0.145f, -0.068f, 0.015f, 0.012f, 0.010f, 5, 5, 34, 211, 238, 255, FULL_BRIGHT);
                    drawSplineTube(pose, vc, new float[][]{{0.115f, -0.19f, -0.02f, 0.018f}, {0.03f, -0.24f, -0.02f, 0.022f}, {-0.055f, -0.205f, -0.02f, 0.005f}}, 6, 56, 225, 255, 255, FULL_BRIGHT);
                });
                return true;
            }
            case "pet-bunny" -> {
                float earBob = (float) Math.sin(t * 5.0) * 8.0f;
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    // Plump rounded snowy bunny body, cheeks, pom tail & nose
                    drawEllipsoid(pose, vc, 0f, 0.025f, 0f, 0.082f, 0.072f, 0.095f, 8, 12, 248, 250, 252, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.085f, -0.035f, 0.070f, 0.062f, 0.066f, 8, 12, 255, 255, 255, 255, light);
                    drawEllipsoid(pose, vc, 0f, 0.045f, 0.105f, 0.034f, 0.034f, 0.034f, 6, 8, 255, 255, 255, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.075f, -0.102f, 0.014f, 0.011f, 0.010f, 5, 5, 244, 114, 182, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawEllipsoid(pose, vc, s * 0.034f, -0.095f, -0.095f, 0.012f, 0.012f, 0.010f, 5, 5, 22, 16, 28, 255, light);
                    }
                });
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    ps.translate(side * 0.036f, -0.135f, -0.02f);
                    ps.rotate(Axis.XP.rotationDegrees(earBob * side));
                    col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                        drawSplineTube(pose, vc, new float[][]{{0f, 0f, 0f, 0.022f}, {side * 0.012f, -0.09f, 0.01f, 0.024f}, {side * 0.015f, -0.155f, 0.02f, 0.012f}}, 6, 255, 255, 255, 255, light);
                        drawEllipsoid(pose, vc, side * 0.01f, -0.08f, -0.014f, 0.011f, 0.048f, 0.008f, 5, 6, 244, 114, 182, 255, light);
                    });
                    ps.popPose();
                }
                return true;
            }
            default -> {
                return false;
            }
        }
    }

    public static boolean renderExtraAura(PoseStack ps, SubmitNodeCollector col, String auraId, double t) {
        RenderType glow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType rune = RenderTypes.entityTranslucentEmissive(TEX_HALO_RUNE);

        switch (auraId) {
            case "aura-dna-helix" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 72.0) % 360.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = 0; i < 14; i++) {
                        double a = (i / 14.0) * Math.PI * 3.0;
                        float y = (i - 7) * 0.07f;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.62f, y, (float) Math.sin(a) * 0.62f, 0.028f, 0.028f, 6, 168, 85, 247, 240, FULL_BRIGHT);
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a + Math.PI) * 0.62f, y, (float) Math.sin(a + Math.PI) * 0.62f, 0.028f, 0.028f, 6, 34, 211, 238, 240, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "aura-sakura-vortex", "aura-emerald-lotus" -> {
                boolean isSakura = "aura-sakura-vortex".equals(auraId);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 52.0) % 360.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = 0; i < 10; i++) {
                        double a = (i * Math.PI * 2.0) / 10.0;
                        float lift = (float) Math.sin(t * 3.0 + i) * 0.16f;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.66f, lift, (float) Math.sin(a) * 0.66f,
                                0.055f, 0.032f, 4, isSakura ? 244 : 16, isSakura ? 114 : 185, isSakura ? 182 : 129, 235, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "aura-void-blackhole" -> {
                ps.translate(0f, 0.45f, 0f);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 100.0) % 360.0)));
                col.submitCustomGeometry(ps, rune, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.72f, 0.034f, 30, 8, 88, 28, 135, 235, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.48f, 0.022f, 24, 6, 232, 121, 249, 245, FULL_BRIGHT);
                });
                return true;
            }
            case "aura-frost-blizzard", "aura-floating-swords", "aura-musical-symphony", "aura-solar-planets", "aura-blood-bats" -> {
                int count = "aura-solar-planets".equals(auraId) ? 5 : 6;
                int r1 = 56, g1 = 189, b1 = 248;
                if ("aura-floating-swords".equals(auraId)) { r1 = 192; g1 = 132; b1 = 252; }
                else if ("aura-musical-symphony".equals(auraId)) { r1 = 232; g1 = 121; b1 = 249; }
                else if ("aura-solar-planets".equals(auraId)) { r1 = 250; g1 = 204; b1 = 21; }
                else if ("aura-blood-bats".equals(auraId)) { r1 = 244; g1 = 63; b1 = 94; }
                final int fr = r1, fg = g1, fb = b1;
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 68.0) % 360.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = 0; i < count; i++) {
                        double a = (i * Math.PI * 2.0) / count;
                        float lift = (float) Math.sin(t * 3.4 + i) * 0.14f;
                        float halfH = "aura-floating-swords".equals(auraId) ? 0.16f : 0.075f;
                        drawDiamondCrystal(pose, vc, (float) Math.cos(a) * 0.68f, lift, (float) Math.sin(a) * 0.68f,
                                0.048f, halfH, 6, fr, fg, fb, 245, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "aura-dragon-spirit" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 88.0) % 360.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {0.66f, 0.12f, 0f, 0.045f}, {0.46f, 0.24f, 0.46f, 0.040f},
                                {0f, 0.04f, 0.66f, 0.036f}, {-0.46f, -0.14f, 0.46f, 0.032f},
                                {-0.66f, 0f, 0f, 0.025f}, {-0.46f, 0.16f, -0.46f, 0.015f},
                                {0f, 0.22f, -0.66f, 0.005f}
                        }, 6, 139, 92, 246, 245, FULL_BRIGHT)
                );
                return true;
            }
            case "aura-mini-dragons" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 72.0) % 360.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = 0; i < 3; i++) {
                        double a = (i * Math.PI * 2.0) / 3.0;
                        float cx = (float) Math.cos(a) * 0.72f;
                        float cz = (float) Math.sin(a) * 0.72f;
                        float lift = (float) Math.sin(t * 4.0 + i * 2.1) * 0.14f;
                        drawEllipsoid(pose, vc, cx, lift, cz, 0.07f, 0.055f, 0.12f, 6, 6, 16, 185, 129, 250, FULL_BRIGHT);
                        drawDiamondCrystal(pose, vc, cx, lift - 0.08f, cz, 0.04f, 0.07f, 4, 110, 231, 183, 250, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "aura-floating-skulls" -> {
                RenderType skullMat = RenderTypes.entityTranslucent(TEX_FABRIC);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 58.0) % 360.0)));
                for (int i = 0; i < 4; i++) {
                    double a = (i * Math.PI * 2.0) / 4.0;
                    float cx = (float) Math.cos(a) * 0.74f;
                    float cz = (float) Math.sin(a) * 0.74f;
                    float lift = (float) Math.sin(t * 3.0 + i) * 0.12f;
                    col.submitCustomGeometry(ps, skullMat, (pose, vc) -> {
                        drawEllipsoid(pose, vc, cx, lift - 0.015f, cz, 0.072f, 0.068f, 0.074f, 7, 8, 226, 232, 240, 255, FULL_BRIGHT);
                        drawSculptedPlate(pose, vc, 0.088f, 0.075f, cx, cz - 0.01f, lift + 0.03f, 0.062f, 0.055f, cx, cz - 0.012f, lift + 0.078f, 0, 0, 0, 0, 0, 0, 203, 213, 225, 255, FULL_BRIGHT);
                    });
                    col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                        drawEllipsoid(pose, vc, cx - 0.026f, lift - 0.012f, cz - 0.068f, 0.016f, 0.014f, 0.010f, 5, 5, 34, 211, 238, 255, FULL_BRIGHT);
                        drawEllipsoid(pose, vc, cx + 0.026f, lift - 0.012f, cz - 0.068f, 0.016f, 0.014f, 0.010f, 5, 5, 34, 211, 238, 255, FULL_BRIGHT);
                    });
                }
                return true;
            }
            case "aura-koi-fish" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 64.0) % 360.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = 0; i < 4; i++) {
                        double a = (i * Math.PI * 2.0) / 4.0;
                        float cx = (float) Math.cos(a) * 0.70f;
                        float cz = (float) Math.sin(a) * 0.70f;
                        float lift = (float) Math.sin(t * 3.6 + i * 1.6) * 0.14f;
                        drawEllipsoid(pose, vc, cx, lift, cz, 0.055f, 0.048f, 0.13f, 6, 8, i % 2 == 0 ? 249 : 250, i % 2 == 0 ? 115 : 204, 22, 248, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "aura-wind-cyclone" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 140.0) % 360.0)));
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = 0; i < 3; i++) {
                        float y = -0.35f + i * 0.34f;
                        float rad = 0.56f + i * 0.12f;
                        drawSmoothTorus(pose, vc, rad, 0.020f, 24, 6, i == 1 ? 56 : 15, i == 1 ? 189 : 23, i == 1 ? 248 : 42, 230, FULL_BRIGHT);
                        drawDiamondCrystal(pose, vc, rad, y, 0f, 0.036f, 0.06f, 4, 56, 189, 248, 230, FULL_BRIGHT);
                    }
                });
                return true;
            }
            default -> {
                return false;
            }
        }
    }

    public static boolean renderExtraBackGear(
            PoseStack ps, SubmitNodeCollector col, int light, String backId, double t
    ) {
        RenderType bladeMat = RenderTypes.entityTranslucent(TEX_BLADE_AMETHYST);
        RenderType goldType = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType darkType = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType techType = RenderTypes.entityTranslucent(TEX_PET_TECH);
        RenderType glowMat = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        switch (backId) {
            case "back-excalibur-paladin" -> {
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-26.0f));
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.35f, 0.03f, 0.046f}, {0f, 0.48f, 0.03f, 0.038f}, {0f, 0.66f, 0.03f, 0.004f}}, 4, 186, 230, 253, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, 0f, -0.36f, 0.01f, 0.042f, 0.055f, 6, 56, 189, 248, 255, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.17f, -0.39f, 0.01f, 0.17f, -0.33f, 0.05f, 250, 204, 21, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.39f, 0.03f, 0.022f}, {0f, -0.60f, 0.03f, 0.022f}}, 6, 250, 204, 21, 255, light);
                });
                ps.popPose();
                return true;
            }
            case "back-shadow-daggers" -> {
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    ps.pushPose();
                    ps.translate(s * 0.08f, 0.04f, 0.03f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * 38.0f));
                    col.submitCustomGeometry(ps, bladeMat, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{{0f, -0.22f, 0f, 0.026f}, {s * 0.03f, 0.05f, 0f, 0.018f}, {0f, 0.28f, 0f, 0.004f}}, 5, 240, 171, 252, 255, FULL_BRIGHT)
                    );
                    col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.07f, -0.24f, -0.015f, 0.07f, -0.20f, 0.015f, 250, 204, 21, 255, light)
                    );
                    ps.popPose();
                }
                return true;
            }
            case "back-thunder-hammer" -> {
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-22.0f));
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, 0.45f, 0.03f, 0.026f}, {0f, -0.38f, 0.03f, 0.026f}}, 8, 62, 48, 86, 255, light)
                );
                col.submitCustomGeometry(ps, techType, (pose, vc) ->
                        drawTexturedBox(pose, vc, -0.22f, -0.48f, -0.08f, 0.22f, -0.22f, 0.14f, 100, 116, 139, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.11f, 0.012f, 16, 6, 34, 211, 238, 250, FULL_BRIGHT)
                );
                ps.popPose();
                return true;
            }
            case "back-dragon-shield" -> {
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawEllipsoid(pose, vc, 0f, 0f, 0.02f, 0.30f, 0.34f, 0.035f, 6, 6, 30, 27, 75, 255, light)
                );
                col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.31f, 0.024f, 6, 6, 250, 204, 21, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                        drawDiamondCrystal(pose, vc, 0f, 0f, 0.06f, 0.085f, 0.11f, 6, 192, 132, 252, 255, FULL_BRIGHT)
                );
                return true;
            }
            case "back-arcane-staff" -> {
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-20.0f));
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, 0.62f, 0.02f, 0.022f}, {0f, -0.50f, 0.02f, 0.026f}}, 8, 55, 28, 88, 255, light)
                );
                ps.translate(0f, -0.60f, 0.02f);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 95.0) % 360.0)));
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.08f, 0.08f, 0.08f, 8, 10, 244, 114, 182, 255, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.135f, 0.011f, 18, 6, 250, 204, 21, 255, FULL_BRIGHT);
                });
                ps.popPose();
                return true;
            }
            case "back-ranger-quiver" -> {
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-26.0f));
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, 0.24f, 0.02f, 0.055f}, {0f, -0.26f, 0.02f, 0.075f}}, 10, 120, 53, 15, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    for (int i = -1; i <= 1; i++) {
                        drawDiamondCrystal(pose, vc, i * 0.03f, -0.39f, 0.02f, 0.022f, 0.055f, 3, 52, 211, 153, 250, FULL_BRIGHT);
                    }
                });
                col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0.06f, 0.40f, 0.05f, 0.016f}, {0.22f, 0f, 0.05f, 0.020f}, {0.06f, -0.40f, 0.05f, 0.016f}}, 6, 250, 204, 21, 255, light)
                );
                ps.popPose();
                return true;
            }
            case "back-cyber-spine" -> {
                for (int i = 0; i < 6; i++) {
                    float y = -0.32f + i * 0.13f;
                    col.submitCustomGeometry(ps, techType, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.075f, y - 0.035f, -0.01f, 0.075f, y + 0.035f, 0.05f, 30, 41, 59, 255, light)
                    );
                    col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                            drawEllipsoid(pose, vc, 0f, y, 0.065f, 0.026f, 0.026f, 0.026f, 6, 6, 34, 211, 238, 255, FULL_BRIGHT)
                    );
                }
                return true;
            }
            case "back-demon-trident" -> {
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-22.0f));
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, 0.56f, 0.02f, 0.022f}, {0f, -0.44f, 0.02f, 0.022f}}, 8, 69, 10, 10, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.17f, -0.47f, 0f, 0.17f, -0.42f, 0.04f, 251, 146, 60, 255, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s++) {
                        float top = s == 0 ? -0.74f : -0.66f;
                        drawSplineTube(pose, vc, new float[][]{{s * 0.14f, -0.45f, 0.02f, 0.026f}, {s * 0.14f, top, 0.02f, 0.004f}}, 5, 251, 146, 60, 255, FULL_BRIGHT);
                    }
                });
                ps.popPose();
                return true;
            }
            case "back-angel-harp" -> {
                col.submitCustomGeometry(ps, goldType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.24f, 0.022f, 20, 6, 234, 179, 8, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    for (int i = -2; i <= 2; i++) {
                        drawSplineTube(pose, vc, new float[][]{{i * 0.045f, -0.18f, 0f, 0.005f}, {i * 0.045f, 0.18f, 0f, 0.005f}}, 4, 254, 249, 195, 245, FULL_BRIGHT);
                    }
                });
                return true;
            }
            case "back-mecha-cannons" -> {
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    final float kick = (float) Math.sin(t * 5.0 + (s > 0 ? Math.PI : 0)) * 0.025f;
                    col.submitCustomGeometry(ps, techType, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{{s * 0.28f, -0.34f, -0.14f + kick, 0.045f}, {s * 0.28f, -0.34f, 0.14f + kick, 0.055f}}, 8, 51, 65, 85, 255, light)
                    );
                    col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                            drawSmoothTorus(pose, vc, 0.046f, 0.011f, 12, 5, 56, 189, 248, 250, FULL_BRIGHT)
                    );
                }
                return true;
            }
            case "back-dual-scythes" -> {
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    ps.pushPose();
                    ps.rotate(Axis.ZP.rotationDegrees(s * 28f));
                    col.submitCustomGeometry(ps, bladeMat, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{{0f, -0.45f, 0f, 0.022f}, {0f, 0.55f, 0f, 0.022f}}, 6, 30, 20, 48, 255, light)
                    );
                    col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                            drawSplineTube(pose, vc, new float[][]{
                                    {0f, -0.42f, 0f, 0.032f},
                                    {s * 0.30f, -0.34f, 0.02f, 0.028f},
                                    {s * 0.46f, -0.08f, 0.03f, 0.008f}
                            }, 6, 217, 70, 239, 245, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
                return true;
            }
            case "back-arcane-grimoire" -> {
                float bob = (float) Math.sin(t * 2.8) * 0.05f;
                ps.pushPose();
                ps.translate(0f, -0.18f + bob, 0.14f);
                ps.rotate(Axis.XP.rotationDegrees(-22f));
                col.submitCustomGeometry(ps, bladeMat, (pose, vc) ->
                        drawTexturedBox(pose, vc, -0.22f, -0.15f, -0.035f, 0.22f, 0.15f, 0.035f, 76, 29, 149, 255, FULL_BRIGHT)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.19f, -0.13f, -0.015f, 0.19f, 0.13f, 0.015f, 241, 245, 249, 255, FULL_BRIGHT);
                    drawSmoothTorus(pose, vc, 0.30f, 0.010f, 20, 5, 56, 189, 248, 235, FULL_BRIGHT);
                });
                ps.popPose();
                return true;
            }
            case "back-katana-sheathed" -> {
                ps.pushPose();
                ps.rotate(Axis.ZP.rotationDegrees(-32.0f));
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, -0.34f, 0.03f, 0.028f}, {0.04f, 0.56f, 0.03f, 0.025f}}, 7, 30, 58, 138, 255, light)
                );
                col.submitCustomGeometry(ps, goldType, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.09f, -0.36f, 0.0f, 0.09f, -0.32f, 0.06f, 250, 204, 21, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.36f, 0.03f, 0.020f}, {0f, -0.58f, 0.03f, 0.020f}}, 6, 15, 23, 42, 255, light);
                });
                ps.popPose();
                return true;
            }
            case "back-astronaut-pack" -> {
                RenderType packMat = RenderTypes.entityTranslucent(TEX_FABRIC);
                col.submitCustomGeometry(ps, packMat, (pose, vc) ->
                        drawTexturedBox(pose, vc, -0.22f, -0.18f, 0.0f, 0.22f, 0.28f, 0.20f, 241, 245, 249, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.11f, 0.018f, 16, 6, 56, 189, 248, 250, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0f, 0.04f, 0.21f, 0.08f, 0.08f, 0.03f, 8, 8, 56, 189, 248, 255, FULL_BRIGHT);
                });
                return true;
            }
            case "back-devil-tail" -> {
                float wag = (float) Math.sin(t * 4.4) * 16.0f;
                ps.pushPose();
                ps.translate(0f, 0.42f, 0.06f);
                ps.rotate(Axis.YP.rotationDegrees(wag));
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{
                                {0f, 0f, 0f, 0.032f},
                                {0.06f, 0.12f, 0.26f, 0.025f},
                                {0.14f, 0.04f, 0.50f, 0.018f},
                                {0.10f, -0.14f, 0.62f, 0.010f}
                        }, 6, 20, 18, 24, 255, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) ->
                        drawDiamondCrystal(pose, vc, 0.10f, -0.18f, 0.64f, 0.046f, 0.085f, 4, 239, 68, 68, 255, FULL_BRIGHT)
                );
                ps.popPose();
                return true;
            }
            case "back-heart-balloon" -> {
                float sway = (float) Math.sin(t * 2.6) * 0.06f;
                col.submitCustomGeometry(ps, darkType, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0.08f, 0.10f, 0.04f, 0.006f}, {0.18f + sway, -0.62f, 0.16f, 0.006f}}, 4, 241, 245, 249, 240, light)
                );
                col.submitCustomGeometry(ps, glowMat, (pose, vc) -> {
                    float hx = 0.18f + sway;
                    float hy = -0.74f + (float) Math.sin(t * 3.1) * 0.03f;
                    drawEllipsoid(pose, vc, hx - 0.075f, hy - 0.04f, 0.16f, 0.10f, 0.10f, 0.085f, 8, 8, 225, 29, 72, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, hx + 0.075f, hy - 0.04f, 0.16f, 0.10f, 0.10f, 0.085f, 8, 8, 225, 29, 72, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, hx, hy + 0.07f, 0.16f, 0.13f, 0.14f, 4, 244, 63, 94, 255, FULL_BRIGHT);
                });
                return true;
            }
            default -> {
                return false;
            }
        }
    }

    public static void resolveBandanaColors(String bandanaId, int[] outColors) {
        if ("bandana-crimson".equals(bandanaId)) { outColors[0] = 0xE11D48; outColors[1] = 0xFBBF24; }
        else if ("bandana-emerald".equals(bandanaId)) { outColors[0] = 0x10B981; outColors[1] = 0xA7F3D0; }
        else if ("bandana-obsidian-gold".equals(bandanaId)) { outColors[0] = 0x3B0764; outColors[1] = 0xFACC15; }
        else if ("bandana-cyber-neon".equals(bandanaId)) { outColors[0] = 0x0284C7; outColors[1] = 0x22D3EE; }
        else if ("bandana-white-samurai".equals(bandanaId)) { outColors[0] = 0xF8FAFC; outColors[1] = 0xEF4444; }
        else if ("bandana-pirate-corsair".equals(bandanaId)) { outColors[0] = 0x18181B; outColors[1] = 0xF59E0B; }
        else if ("bandana-frost-ice".equals(bandanaId)) { outColors[0] = 0x0369A1; outColors[1] = 0xBAE6FD; }
        else if ("bandana-void-assassin".equals(bandanaId)) { outColors[0] = 0x4C1D95; outColors[1] = 0xE879F9; }
        else if ("bandana-sakura-pink".equals(bandanaId)) { outColors[0] = 0xEC4899; outColors[1] = 0xFDF2F8; }
        else if ("bandana-inferno-flame".equals(bandanaId)) { outColors[0] = 0xDC2626; outColors[1] = 0xFDE047; }
        else if ("bandana-royal-amethyst".equals(bandanaId)) { outColors[0] = 0x7E22CE; outColors[1] = 0xE9D5FF; }
        else if ("bandana-monochrome-pro".equals(bandanaId)) { outColors[0] = 0x27272A; outColors[1] = 0xF8FAFC; }
        else { outColors[0] = 0x7C3AED; outColors[1] = 0x22D3EE; }
    }
}
