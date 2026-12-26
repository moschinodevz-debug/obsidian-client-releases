package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;

import static com.obsidian.social.cosmetics.ObsidianCosmeticsLayer.*;
import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * Full-body articulated 3D Suits and beside-player animated 3D Companions
 * for Obsidian Client v6.4.0.
 *
 * PlayerModel space: +Y is DOWN, -Z is FRONT, +Z is BACK.
 * - head: (-0.25..0.25, -0.50..0.0, -0.25..0.25)
 * - body: (-0.25..0.25,  0.00..0.75, -0.125..0.125)
 * - arms: (-0.18..0.18, -0.12..0.62, -0.125..0.125)
 * - legs: (-0.125..0.125, 0.00..0.75, -0.125..0.125)
 */
public final class ObsidianSuitsCompanionsRenderer {
    private ObsidianSuitsCompanionsRenderer() {}

    public static void renderSuit3D(
            PoseStack ps,
            SubmitNodeCollector col,
            PlayerModel model,
            int light,
            String suitId,
            double t
    ) {
        if (suitId == null || suitId.isBlank()) return;
        RenderType plate = RenderTypes.entityTranslucent(TEX_ARMOR_PLATE);
        RenderType horn = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType fabric = RenderTypes.entityTranslucent(TEX_FABRIC);
        RenderType gold = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType tech = RenderTypes.entityTranslucent(TEX_PET_TECH);
        RenderType glow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        RenderType whiteGlow = RenderTypes.entityTranslucentEmissive(TEX_WHITE);

        int headR = 16, headG = 12, headB = 28;
        int bodyR = 20, bodyG = 16, bodyB = 34;
        int accR = 168, accG = 85, accB = 247;
        RenderType mainMat = plate;

        switch (suitId) {
            case "suit-void" -> {
                mainMat = horn;
                headR = 10; headG = 6; headB = 18;
                bodyR = 14; bodyG = 9; bodyB = 24;
                accR = 255; accG = 255; accB = 255;
            }
            case "suit-elemental-fire" -> {
                mainMat = plate;
                headR = 46; headG = 16; headB = 20;
                bodyR = 54; bodyG = 18; bodyB = 20;
                accR = 251; accG = 146; accB = 60;
            }
            case "suit-elemental-air" -> {
                mainMat = fabric;
                headR = 226; headG = 232; headB = 240;
                bodyR = 203; bodyG = 213; bodyB = 225;
                accR = 56; accG = 189; accB = 248;
            }
            case "suit-elemental-earth" -> {
                mainMat = plate;
                headR = 30; headG = 41; headB = 59;
                bodyR = 38; bodyG = 48; bodyB = 64;
                accR = 16; accG = 185; accB = 129;
            }
            case "suit-plague-doctor" -> {
                mainMat = fabric;
                headR = 17; headG = 24; headB = 39;
                bodyR = 22; bodyG = 28; bodyB = 42;
                accR = 34; accG = 197; accB = 94;
            }
            case "suit-samurai-gold" -> {
                mainMat = gold;
                headR = 153; headG = 27; headB = 27;
                bodyR = 136; bodyG = 24; bodyB = 24;
                accR = 250; accG = 204; accB = 21;
            }
            case "suit-cyber-exosuit" -> {
                mainMat = tech;
                headR = 15; headG = 23; headB = 42;
                bodyR = 24; bodyG = 34; bodyB = 58;
                accR = 6; accG = 182; accB = 212;
            }
            case "suit-reaper-cloak" -> {
                mainMat = fabric;
                headR = 11; headG = 6; headB = 19;
                bodyR = 15; bodyG = 8; bodyB = 26;
                accR = 192; accG = 132; accB = 252;
            }
            default -> {
                return;
            }
        }

        final int fHeadR = headR, fHeadG = headG, fHeadB = headB;
        final int fBodyR = bodyR, fBodyG = bodyG, fBodyB = bodyB;
        final int fAccR = accR, fAccG = accG, fAccB = accB;
        final float pulse = 0.88f + (float) Math.sin(t * 4.0) * 0.12f;

        // 1. HEADPIECE
        ps.pushPose();
        model.head.translateAndRotate(ps);
        final RenderType headMat = mainMat;
        col.submitCustomGeometry(ps, headMat, (pose, vc) -> {
            // Hood / Helmet shell with snug inflation (0.04f)
            drawTexturedBox(pose, vc, -0.29f, -0.54f, -0.285f, 0.29f, -0.34f, 0.29f, fHeadR, fHeadG, fHeadB, 255, light);
            drawTexturedBox(pose, vc, -0.295f, -0.34f, 0.08f, 0.295f, 0.02f, 0.295f, fHeadR, fHeadG, fHeadB, 255, light);
            drawTexturedBox(pose, vc, -0.295f, -0.34f, -0.285f, -0.24f, 0.01f, 0.28f, fHeadR, fHeadG, fHeadB, 255, light);
            drawTexturedBox(pose, vc, 0.24f, -0.34f, -0.285f, 0.295f, 0.01f, 0.28f, fHeadR, fHeadG, fHeadB, 255, light);
        });

        switch (suitId) {
            case "suit-void" -> {
                col.submitCustomGeometry(ps, horn, (pose, vc) -> {
                    // Front shadow veil + peaked hood horns
                    drawTexturedBox(pose, vc, -0.28f, -0.50f, -0.295f, 0.28f, 0.00f, -0.265f, 6, 4, 10, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.22f, -0.49f, 0.02f, 0.052f},
                                {s * 0.34f, -0.64f, 0.06f, 0.030f},
                                {s * 0.38f, -0.78f, 0.14f, 0.006f}
                        }, 6, 10, 6, 18, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, whiteGlow, (pose, vc) -> {
                    // Jagged grinning white eyes & teeth
                    for (int s = -1; s <= 1; s += 2) {
                        drawTexturedBox(pose, vc, s * 0.15f - 0.048f, -0.31f, -0.308f, s * 0.15f + 0.048f, -0.245f, -0.296f, 255, 255, 255, 255, FULL_BRIGHT);
                        drawTexturedBox(pose, vc, s * 0.11f - 0.02f, -0.245f, -0.308f, s * 0.11f + 0.02f, -0.22f, -0.296f, 255, 255, 255, 255, FULL_BRIGHT);
                    }
                    for (int i = -2; i <= 2; i++) {
                        float tx = i * 0.065f;
                        float th = (i == 0) ? 0.055f : 0.038f;
                        drawTexturedBox(pose, vc, tx - 0.020f, -0.135f, -0.308f, tx + 0.020f, -0.135f + th, -0.296f, 255, 255, 255, 255, FULL_BRIGHT);
                    }
                });
            }
            case "suit-elemental-fire" -> col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                drawDiamondCrystal(pose, vc, 0f, -0.60f, -0.18f, 0.055f, 0.13f * pulse, 5, 249, 115, 22, 255, FULL_BRIGHT);
                for (int s = -1; s <= 1; s += 2) {
                    drawDiamondCrystal(pose, vc, s * 0.17f, -0.58f, -0.05f, 0.04f, 0.11f, 5, 253, 224, 71, 255, FULL_BRIGHT);
                    drawTexturedBox(pose, vc, s * 0.13f - 0.04f, -0.29f, -0.305f, s * 0.13f + 0.04f, -0.24f, -0.285f, 251, 146, 60, 255, FULL_BRIGHT);
                }
            });
            case "suit-elemental-air" -> col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                for (int s = -1; s <= 1; s += 2) {
                    drawSplineTube(pose, vc, new float[][]{
                            {s * 0.27f, -0.44f, 0f, 0.030f},
                            {s * 0.42f, -0.56f, 0.14f, 0.018f},
                            {s * 0.48f, -0.62f, 0.30f, 0.005f}
                    }, 6, 56, 189, 248, 250, FULL_BRIGHT);
                }
                drawDiamondCrystal(pose, vc, 0f, -0.57f, -0.24f, 0.045f, 0.095f, 4, 186, 230, 253, 255, FULL_BRIGHT);
            });
            case "suit-elemental-earth" -> col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                drawDiamondCrystal(pose, vc, 0f, -0.60f, -0.10f, 0.055f, 0.11f, 6, 16, 185, 129, 255, FULL_BRIGHT);
                drawDiamondCrystal(pose, vc, -0.16f, -0.56f, 0.02f, 0.038f, 0.085f, 5, 52, 211, 153, 255, FULL_BRIGHT);
                drawDiamondCrystal(pose, vc, 0.16f, -0.56f, 0.02f, 0.038f, 0.085f, 5, 52, 211, 153, 255, FULL_BRIGHT);
            });
            case "suit-plague-doctor" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    // Wide-brimmed hat
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.51f, 0f, 0.46f}, {0f, -0.54f, 0f, 0.46f}}, 16, 17, 24, 39, 255, light);
                    drawSplineTube(pose, vc, new float[][]{{0f, -0.54f, 0f, 0.25f}, {0f, -0.78f, 0f, 0.21f}}, 12, 17, 24, 39, 255, light);
                    // Sculpted plague beak mask
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, -0.22f, -0.26f, 0.075f},
                            {0f, -0.16f, -0.44f, 0.045f},
                            {0f, -0.10f, -0.56f, 0.014f}
                    }, 8, 226, 232, 240, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.12f, -0.28f, -0.295f, 0.052f, 0.042f, 0.022f, 8, 8, 34, 197, 94, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0.12f, -0.28f, -0.295f, 0.052f, 0.042f, 0.022f, 8, 8, 34, 197, 94, 255, FULL_BRIGHT);
                });
            }
            case "suit-samurai-gold" -> col.submitCustomGeometry(ps, gold, (pose, vc) -> {
                // Kabuto horned crest
                for (int s = -1; s <= 1; s += 2) {
                    drawSplineTube(pose, vc, new float[][]{
                            {0f, -0.49f, -0.28f, 0.026f},
                            {s * 0.18f, -0.62f, -0.32f, 0.032f},
                            {s * 0.34f, -0.80f, -0.31f, 0.008f}
                    }, 6, 250, 204, 21, 255, FULL_BRIGHT);
                }
                drawTexturedBox(pose, vc, -0.33f, -0.35f, -0.18f, 0.33f, -0.26f, 0.31f, 153, 27, 27, 255, light);
            });
            case "suit-cyber-exosuit" -> col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                drawTexturedBox(pose, vc, -0.27f, -0.33f, -0.31f, 0.27f, -0.21f, -0.26f, 6, 182, 212, 240, FULL_BRIGHT);
                drawSmoothTorus(pose, vc, 0.29f, 0.015f, 20, 6, 34, 211, 238, 250, FULL_BRIGHT);
            });
            case "suit-reaper-cloak" -> {
                col.submitCustomGeometry(ps, fabric, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, -0.52f, 0.02f, 0.28f}, {0f, -0.72f, 0.16f, 0.14f}, {0f, -0.84f, 0.30f, 0.02f}}, 10, 12, 6, 22, 255, light)
                );
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawEllipsoid(pose, vc, s * 0.11f, -0.26f, -0.30f, 0.044f, 0.026f, 0.016f, 6, 6, 192, 132, 252, 255, FULL_BRIGHT);
                    }
                });
            }
            default -> {}
        }
        ps.popPose();

        // 2. TORSO / CUIRASS / CLOAK
        ps.pushPose();
        model.body.translateAndRotate(ps);
        final RenderType bodyMat = mainMat;
        col.submitCustomGeometry(ps, bodyMat, (pose, vc) -> {
            drawTexturedBox(pose, vc, -0.285f, -0.02f, -0.165f, 0.285f, 0.77f, 0.165f, fBodyR, fBodyG, fBodyB, 255, light);
            // Layered chest guard
            drawTexturedBox(pose, vc, -0.255f, 0.04f, -0.205f, 0.255f, 0.38f, -0.155f, fBodyR, fBodyG, fBodyB, 255, light);
        });
        col.submitCustomGeometry(ps, glow, (pose, vc) -> {
            if ("suit-void".equals(suitId)) {
                drawDiamondCrystal(pose, vc, 0f, 0.20f, -0.22f, 0.068f, 0.095f, 6, 255, 255, 255, 255, FULL_BRIGHT);
            } else {
                drawDiamondCrystal(pose, vc, 0f, 0.21f, -0.22f, 0.072f * pulse, 0.098f * pulse, 6, fAccR, fAccG, fAccB, 255, FULL_BRIGHT);
            }
            // Waist glowing trim
            drawTexturedBox(pose, vc, -0.295f, 0.56f, -0.18f, 0.295f, 0.61f, 0.18f, fAccR, fAccG, fAccB, 240, FULL_BRIGHT);
        });
        if ("suit-reaper-cloak".equals(suitId) || "suit-void".equals(suitId)) {
            col.submitCustomGeometry(ps, fabric, (pose, vc) ->
                    drawWavySpiritCloak(pose, vc, 0.02f, 1.08f, 0.30f, 0.44f, 14, t, fBodyR, fBodyG, fBodyB, 238, light)
            );
        }
        ps.popPose();

        // 3. LEFT & RIGHT ARMS (PAULDRONS + GAUNTLETS)
        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            if (side < 0) model.rightArm.translateAndRotate(ps);
            else model.leftArm.translateAndRotate(ps);
            final int s = side;
            col.submitCustomGeometry(ps, bodyMat, (pose, vc) -> {
                // Shoulder pauldron
                drawTexturedBox(pose, vc, -0.22f, -0.17f, -0.19f, 0.22f, 0.14f, 0.19f, fBodyR, fBodyG, fBodyB, 255, light);
                // Forearm gauntlet
                drawTexturedBox(pose, vc, -0.165f, 0.30f, -0.165f, 0.165f, 0.60f, 0.165f, fBodyR, fBodyG, fBodyB, 255, light);
            });
            col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                drawDiamondCrystal(pose, vc, s * 0.20f, -0.14f, 0f, 0.052f, 0.088f, 5, fAccR, fAccG, fAccB, 245, FULL_BRIGHT);
                drawTexturedBox(pose, vc, -0.175f, 0.32f, -0.175f, 0.175f, 0.365f, 0.175f, fAccR, fAccG, fAccB, 240, FULL_BRIGHT);
            });
            ps.popPose();
        }

        // 4. LEFT & RIGHT LEGS (TASSETS + GREAVES + BOOTS)
        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            if (side < 0) model.rightLeg.translateAndRotate(ps);
            else model.leftLeg.translateAndRotate(ps);
            col.submitCustomGeometry(ps, bodyMat, (pose, vc) -> {
                // Upper thigh armor
                drawTexturedBox(pose, vc, -0.155f, 0.02f, -0.155f, 0.155f, 0.32f, 0.155f, fBodyR, fBodyG, fBodyB, 255, light);
                // Lower greave / boot
                drawTexturedBox(pose, vc, -0.165f, 0.44f, -0.165f, 0.165f, 0.77f, 0.165f, fHeadR, fHeadG, fHeadB, 255, light);
            });
            col.submitCustomGeometry(ps, glow, (pose, vc) ->
                    drawDiamondCrystal(pose, vc, 0f, 0.34f, -0.17f, 0.042f, 0.062f, 4, fAccR, fAccG, fAccB, 250, FULL_BRIGHT)
            );
            ps.popPose();
        }
    }

    public static void renderCompanion3D(
            PoseStack ps,
            SubmitNodeCollector col,
            int light,
            String companionId,
            double t,
            boolean fastMotion
    ) {
        if (companionId == null || companionId.isBlank()) return;
        double freq = fastMotion ? 9.0 : 4.2;
        float bob = (float) Math.abs(Math.sin(t * freq * 0.5)) * 0.075f;
        float swing = (float) Math.sin(t * freq) * 26.0f;
        float tailWag = (float) Math.sin(t * 5.2) * 18.0f;

        RenderType horn = RenderTypes.entityTranslucent(TEX_HORN_OBSIDIAN);
        RenderType fabric = RenderTypes.entityTranslucent(TEX_FABRIC);
        RenderType gold = RenderTypes.entityTranslucent(TEX_METAL_GOLD);
        RenderType plate = RenderTypes.entityTranslucent(TEX_ARMOR_PLATE);
        RenderType feather = RenderTypes.entityTranslucent(TEX_WING_FEATHER);
        RenderType glow = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);

        ps.pushPose();
        // Grounded beside player's LEFT side so shoulder Pets on RIGHT never overlap!
        ps.translate(-0.92f, 0.88f - bob, 0.22f);

        switch (companionId) {
            case "comp-yeti" -> {
                ps.translate(0f, -0.05f, 0f);
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    // Broad white-ice torso & horned head
                    drawTexturedBox(pose, vc, -0.24f, -0.26f, -0.16f, 0.24f, 0.18f, 0.16f, 224, 242, 254, 255, light);
                    drawTexturedBox(pose, vc, -0.18f, -0.56f, -0.15f, 0.18f, -0.26f, 0.15f, 240, 249, 255, 255, light);
                });
                col.submitCustomGeometry(ps, horn, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{{s * 0.16f, -0.52f, 0f, 0.042f}, {s * 0.28f, -0.62f, -0.04f, 0.025f}, {s * 0.26f, -0.72f, -0.12f, 0.008f}}, 6, 125, 211, 252, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.11f, -0.44f, -0.168f, -0.04f, -0.39f, -0.15f, 56, 189, 248, 255, FULL_BRIGHT);
                    drawTexturedBox(pose, vc, 0.04f, -0.44f, -0.168f, 0.11f, -0.39f, -0.15f, 56, 189, 248, 255, FULL_BRIGHT);
                });
                // Oversized muscular swinging forearms
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.30f, -0.20f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(s * swing));
                    col.submitCustomGeometry(ps, fabric, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.09f, -0.04f, -0.10f, 0.09f, 0.44f, 0.10f, 186, 230, 253, 255, light)
                    );
                    ps.popPose();
                }
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.11f, 0.18f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(-s * swing * 0.8f));
                    col.submitCustomGeometry(ps, fabric, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.08f, 0f, -0.09f, 0.08f, 0.32f, 0.09f, 186, 230, 253, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-lava-tiger", "comp-black-cat", "comp-death-hound" -> {
                boolean isTiger = "comp-lava-tiger".equals(companionId);
                boolean isHound = "comp-death-hound".equals(companionId);
                int bR = isHound ? 28 : 16, bG = isHound ? 32 : 16, bB = isHound ? 46 : 22;
                int eR = isTiger ? 251 : (isHound ? 34 : 245);
                int eG = isTiger ? 146 : (isHound ? 211 : 158);
                int eB = isTiger ? 60 : (isHound ? 238 : 11);

                ps.translate(0f, 0.16f, 0f);
                col.submitCustomGeometry(ps, horn, (pose, vc) -> {
                    // Body + head + snout + ears
                    drawTexturedBox(pose, vc, -0.15f, -0.12f, -0.26f, 0.15f, 0.12f, 0.28f, bR, bG, bB, 255, light);
                    drawTexturedBox(pose, vc, -0.135f, -0.24f, -0.44f, 0.135f, -0.02f, -0.20f, bR, bG, bB, 255, light);
                    drawTexturedBox(pose, vc, -0.07f, -0.14f, -0.52f, 0.07f, -0.04f, -0.42f, bR + 12, bG + 12, bB + 14, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawDiamondCrystal(pose, vc, s * 0.09f, -0.30f, -0.30f, 0.036f, 0.068f, 4, bR + 10, bG + 10, bB + 12, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    // Glowing eyes
                    drawTexturedBox(pose, vc, -0.095f, -0.18f, -0.452f, -0.035f, -0.135f, -0.435f, eR, eG, eB, 255, FULL_BRIGHT);
                    drawTexturedBox(pose, vc, 0.035f, -0.18f, -0.452f, 0.095f, -0.135f, -0.435f, eR, eG, eB, 255, FULL_BRIGHT);
                    if (isTiger) {
                        for (int i = -1; i <= 1; i++) {
                            drawTexturedBox(pose, vc, -0.16f, -0.10f, i * 0.15f - 0.022f, 0.16f, 0.08f, i * 0.15f + 0.022f, 251, 146, 60, 240, FULL_BRIGHT);
                        }
                    } else if (isHound) {
                        for (int i = -1; i <= 1; i++) {
                            drawTexturedBox(pose, vc, -0.158f, -0.05f, i * 0.12f - 0.015f, 0.158f, 0.09f, i * 0.12f + 0.015f, 226, 232, 240, 240, FULL_BRIGHT);
                        }
                    }
                });
                // 4 Trotting legs
                float[][] legs = {{-0.09f, -0.16f}, {0.09f, -0.16f}, {-0.09f, 0.18f}, {0.09f, 0.18f}};
                for (int i = 0; i < legs.length; i++) {
                    float dir = (i == 0 || i == 3) ? 1f : -1f;
                    ps.pushPose();
                    ps.translate(legs[i][0], 0.12f, legs[i][1]);
                    ps.rotate(Axis.XP.rotationDegrees(swing * dir));
                    col.submitCustomGeometry(ps, horn, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.042f, 0f, -0.042f, 0.042f, 0.24f, 0.042f, bR, bG, bB, 255, light)
                    );
                    ps.popPose();
                }
                // Curling animated tail
                ps.pushPose();
                ps.translate(0f, -0.04f, 0.28f);
                ps.rotate(Axis.YP.rotationDegrees(tailWag));
                col.submitCustomGeometry(ps, isTiger ? glow : horn, (pose, vc) ->
                        drawSplineTube(pose, vc, new float[][]{{0f, 0f, 0f, 0.032f}, {0f, -0.12f, 0.18f, 0.025f}, {0f, -0.28f, 0.26f, 0.014f}}, 6,
                                isTiger ? 251 : bR + 12, isTiger ? 146 : bG + 12, isTiger ? 60 : bB + 16, 255, isTiger ? FULL_BRIGHT : light)
                );
                ps.popPose();
            }
            case "comp-santa-sled" -> {
                float glide = (float) Math.sin(t * 2.8) * 0.06f;
                ps.translate(0f, 0.04f + glide, 0f);
                col.submitCustomGeometry(ps, gold, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawSplineTube(pose, vc, new float[][]{
                                {s * 0.24f, 0.34f, 0.38f, 0.024f},
                                {s * 0.24f, 0.34f, -0.28f, 0.024f},
                                {s * 0.24f, 0.22f, -0.44f, 0.020f}
                        }, 6, 250, 204, 21, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.25f, 0.08f, -0.30f, 0.25f, 0.32f, 0.34f, 185, 28, 28, 255, light);
                    // Mini gift sack & hooded rider
                    drawEllipsoid(pose, vc, 0f, -0.02f, 0.16f, 0.16f, 0.16f, 0.14f, 8, 8, 133, 77, 14, 255, light);
                    drawTexturedBox(pose, vc, -0.11f, -0.18f, -0.22f, 0.11f, 0.08f, -0.04f, 220, 38, 38, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.26f, -0.13f, 0.10f, 0.10f, 0.10f, 8, 8, 248, 250, 252, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) ->
                        drawTexturedBox(pose, vc, -0.26f, 0.06f, -0.31f, 0.26f, 0.10f, 0.35f, 250, 204, 21, 255, FULL_BRIGHT)
                );
            }
            case "comp-snow-owl" -> {
                ps.translate(0f, -0.68f + (float) Math.sin(t * 3.0) * 0.12f, 0f);
                col.submitCustomGeometry(ps, fabric, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0f, 0.19f, 0.24f, 0.19f, 10, 12, 248, 250, 252, 255, light);
                    drawEllipsoid(pose, vc, 0f, -0.22f, -0.04f, 0.15f, 0.14f, 0.15f, 10, 10, 226, 232, 240, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawEllipsoid(pose, vc, -0.065f, -0.24f, -0.175f, 0.036f, 0.036f, 0.02f, 6, 6, 253, 224, 71, 255, FULL_BRIGHT);
                    drawEllipsoid(pose, vc, 0.065f, -0.24f, -0.175f, 0.036f, 0.036f, 0.02f, 6, 6, 253, 224, 71, 255, FULL_BRIGHT);
                    drawDiamondCrystal(pose, vc, 0f, -0.19f, -0.20f, 0.03f, 0.045f, 4, 245, 158, 11, 255, FULL_BRIGHT);
                });
                float flap = (float) Math.sin(t * 7.5) * 28.0f;
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.18f, -0.06f, 0.02f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * (16f + flap)));
                    if (s < 0) ps.rotate(Axis.YP.rotationDegrees(180f));
                    col.submitCustomGeometry(ps, feather, (pose, vc) ->
                            drawSculptedFeather(pose, vc, 0.48f, 0.14f, 0.04f, 0.02f, 241, 245, 249, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-mini-me" -> {
                ps.translate(0f, 0.02f, 0f);
                col.submitCustomGeometry(ps, plate, (pose, vc) -> {
                    drawTexturedBox(pose, vc, -0.14f, -0.24f, -0.09f, 0.14f, 0.14f, 0.09f, 59, 7, 100, 255, light);
                    drawTexturedBox(pose, vc, -0.16f, -0.56f, -0.16f, 0.16f, -0.24f, 0.16f, 46, 16, 101, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    drawSmoothTorus(pose, vc, 0.165f, 0.018f, 16, 6, 192, 132, 252, 255, FULL_BRIGHT);
                    drawTexturedBox(pose, vc, -0.10f, -0.42f, -0.172f, -0.03f, -0.37f, -0.155f, 34, 211, 238, 255, FULL_BRIGHT);
                    drawTexturedBox(pose, vc, 0.03f, -0.42f, -0.172f, 0.10f, -0.37f, -0.155f, 34, 211, 238, 255, FULL_BRIGHT);
                });
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.19f, -0.20f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(s * swing));
                    col.submitCustomGeometry(ps, plate, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.055f, -0.02f, -0.055f, 0.055f, 0.28f, 0.055f, 88, 28, 135, 255, light)
                    );
                    ps.popPose();
                    ps.pushPose();
                    ps.translate(s * 0.07f, 0.14f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(-s * swing));
                    col.submitCustomGeometry(ps, plate, (pose, vc) ->
                            drawTexturedBox(pose, vc, -0.055f, 0f, -0.055f, 0.055f, 0.28f, 0.055f, 30, 27, 75, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-black-spider" -> {
                ps.translate(0f, 0.30f, 0f);
                col.submitCustomGeometry(ps, horn, (pose, vc) -> {
                    drawEllipsoid(pose, vc, 0f, 0f, 0.18f, 0.20f, 0.15f, 0.23f, 8, 10, 12, 10, 18, 255, light);
                    drawEllipsoid(pose, vc, 0f, 0.02f, -0.10f, 0.13f, 0.11f, 0.13f, 8, 8, 18, 14, 24, 255, light);
                });
                col.submitCustomGeometry(ps, glow, (pose, vc) -> {
                    for (int i = -2; i <= 2; i++) {
                        if (i == 0) continue;
                        drawEllipsoid(pose, vc, i * 0.042f, -0.01f, -0.22f, 0.018f, 0.018f, 0.014f, 6, 6, 239, 68, 68, 255, FULL_BRIGHT);
                    }
                });
                for (int s = -1; s <= 1; s += 2) {
                    for (int li = 0; li < 4; li++) {
                        final int side = s;
                        final float lz = -0.14f + li * 0.10f;
                        final float stepY = (float) Math.sin(t * 10.0 + li * 1.4 + (s > 0 ? Math.PI : 0)) * 0.05f;
                        col.submitCustomGeometry(ps, horn, (pose, vc) ->
                                drawSplineTube(pose, vc, new float[][]{
                                        {side * 0.11f, 0.02f, lz, 0.022f},
                                        {side * 0.28f, -0.10f + stepY * 0.4f, lz * 1.3f, 0.017f},
                                        {side * 0.42f, 0.20f + stepY, lz * 1.6f, 0.008f}
                                }, 5, 18, 14, 24, 255, light)
                        );
                    }
                }
            }
            default -> {}
        }

        ps.popPose();
    }
}
