package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.resources.Identifier;

import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * Lunar-Client-grade Blockbench pixel-art 3D Suits and Companions renderer (v6.5.0).
 * Uses dedicated crisp 64x64 4-quadrant pixel-art atlases (0,0 Face/Helm | 1,0 Body/Chest | 0,1 Trim/Emissive | 1,1 Limbs)
 * and batched drawVoxelBox calls for zero smooth ellipsoids and razor-sharp performance.
 */
public final class ObsidianSuitsCompanionsRenderer {
    private static final Identifier TEX_SUIT_VOID = tex("suit_void.png");
    private static final Identifier TEX_SUIT_FIRE = tex("suit_fire.png");
    private static final Identifier TEX_SUIT_AIR = tex("suit_air.png");
    private static final Identifier TEX_SUIT_EARTH = tex("suit_earth.png");
    private static final Identifier TEX_SUIT_PLAGUE = tex("suit_plague.png");
    private static final Identifier TEX_SUIT_SAMURAI = tex("suit_samurai.png");
    private static final Identifier TEX_SUIT_CYBER = tex("suit_cyber.png");
    private static final Identifier TEX_SUIT_REAPER = tex("suit_reaper.png");

    private static final Identifier TEX_COMP_YETI = tex("comp_yeti.png");
    private static final Identifier TEX_COMP_TIGER = tex("comp_lava_tiger.png");
    private static final Identifier TEX_COMP_SLED = tex("comp_santa_sled.png");
    private static final Identifier TEX_COMP_CAT = tex("comp_black_cat.png");
    private static final Identifier TEX_COMP_OWL = tex("comp_snow_owl.png");
    private static final Identifier TEX_COMP_HOUND = tex("comp_death_hound.png");
    private static final Identifier TEX_COMP_MINIME = tex("comp_mini_me.png");
    private static final Identifier TEX_COMP_SPIDER = tex("comp_black_spider.png");

    private ObsidianSuitsCompanionsRenderer() {}

    private static Identifier tex(String name) {
        return Identifier.fromNamespaceAndPath("obsidian_social", "textures/cosmetics/" + name);
    }

    private static Identifier suitTex(String suitId) {
        return switch (suitId) {
            case "suit-void" -> TEX_SUIT_VOID;
            case "suit-elemental-fire" -> TEX_SUIT_FIRE;
            case "suit-elemental-air" -> TEX_SUIT_AIR;
            case "suit-elemental-earth" -> TEX_SUIT_EARTH;
            case "suit-plague-doctor" -> TEX_SUIT_PLAGUE;
            case "suit-samurai-gold" -> TEX_SUIT_SAMURAI;
            case "suit-cyber-exosuit" -> TEX_SUIT_CYBER;
            case "suit-reaper-cloak" -> TEX_SUIT_REAPER;
            default -> null;
        };
    }

    private static Identifier compTex(String compId) {
        return switch (compId) {
            case "comp-yeti" -> TEX_COMP_YETI;
            case "comp-lava-tiger" -> TEX_COMP_TIGER;
            case "comp-santa-sled" -> TEX_COMP_SLED;
            case "comp-black-cat" -> TEX_COMP_CAT;
            case "comp-snow-owl" -> TEX_COMP_OWL;
            case "comp-death-hound" -> TEX_COMP_HOUND;
            case "comp-mini-me" -> TEX_COMP_MINIME;
            case "comp-black-spider" -> TEX_COMP_SPIDER;
            default -> null;
        };
    }

    public static void renderSuit3D(
            PoseStack ps,
            SubmitNodeCollector col,
            PlayerModel model,
            int light,
            String suitId,
            double t
    ) {
        if (suitId == null || suitId.isBlank()) return;
        Identifier atlas = suitTex(suitId);
        if (atlas == null) return;
        RenderType rt = RenderTypes.entityCutout(atlas);
        RenderType em = RenderTypes.entityTranslucentEmissive(atlas);

        // 1. HEADPIECE (tight Blockbench voxel helmet/hood mapped to quadrant 0,0)
        ps.pushPose();
        model.head.translateAndRotate(ps);
        col.submitCustomGeometry(ps, rt, (pose, vc) -> {
            // Helmet outer voxel shell (head is -0.25..0.25, -0.50..0, -0.25..0.25)
            drawVoxelBox(pose, vc, -0.295f, -0.545f, -0.295f, 0.295f, -0.34f, 0.295f, 1, 1, 255, 255, 255, 255, light);
            drawVoxelBox(pose, vc, -0.295f, -0.34f, 0.14f, 0.295f, 0.02f, 0.295f, 1, 1, 255, 255, 255, 255, light);
            drawVoxelBox(pose, vc, -0.295f, -0.34f, -0.29f, -0.24f, 0.02f, 0.16f, 1, 1, 255, 255, 255, 255, light);
            drawVoxelBox(pose, vc, 0.24f, -0.34f, -0.29f, 0.295f, 0.02f, 0.16f, 1, 1, 255, 255, 255, 255, light);
            // Crisp front face visor/mask mapped cleanly to quadrant (0,0)
            drawVoxelBox(pose, vc, -0.285f, -0.49f, -0.305f, 0.285f, -0.01f, -0.255f, 0, 0, 255, 255, 255, 255, light);

            // Signature crisp Blockbench head silhouettes per Suit
            switch (suitId) {
                case "suit-void" -> {
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.21f - 0.045f, -0.64f, -0.04f, s * 0.21f + 0.045f, -0.52f, 0.06f, 1, 1, 255, 255, 255, 255, light);
                        drawVoxelBox(pose, vc, s * 0.28f - 0.032f, -0.76f, 0.02f, s * 0.28f + 0.032f, -0.62f, 0.12f, 1, 1, 255, 255, 255, 255, light);
                    }
                }
                case "suit-elemental-fire" -> {
                    drawVoxelBox(pose, vc, -0.07f, -0.68f, -0.14f, 0.07f, -0.54f, 0.04f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.22f - 0.045f, -0.65f, -0.04f, s * 0.22f + 0.045f, -0.52f, 0.08f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    }
                }
                case "suit-elemental-air" -> {
                    drawVoxelBox(pose, vc, -0.045f, -0.64f, -0.18f, 0.045f, -0.54f, 0.12f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.30f - 0.03f, -0.56f, -0.02f, s * 0.30f + 0.03f, -0.44f, 0.28f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    }
                }
                case "suit-elemental-earth" -> {
                    drawVoxelBox(pose, vc, -0.06f, -0.67f, -0.08f, 0.06f, -0.54f, 0.06f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    drawVoxelBox(pose, vc, -0.22f, -0.61f, -0.04f, -0.12f, -0.54f, 0.06f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    drawVoxelBox(pose, vc, 0.12f, -0.61f, -0.04f, 0.22f, -0.54f, 0.06f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                }
                case "suit-plague-doctor" -> {
                    // Classic Blockbench wide-brim hat & tiered pixel beak
                    drawVoxelBox(pose, vc, -0.44f, -0.55f, -0.44f, 0.44f, -0.49f, 0.44f, 1, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.26f, -0.77f, -0.26f, 0.26f, -0.55f, 0.26f, 1, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.27f, -0.60f, -0.27f, 0.27f, -0.55f, 0.27f, 0, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.09f, -0.25f, -0.44f, 0.09f, -0.13f, -0.29f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.055f, -0.19f, -0.57f, 0.055f, -0.10f, -0.43f, 1, 0, 255, 255, 255, 255, light);
                }
                case "suit-samurai-gold" -> {
                    // Iconic Kabuto wide brim + gold horned crest
                    drawVoxelBox(pose, vc, -0.36f, -0.38f, -0.20f, 0.36f, -0.28f, 0.35f, 1, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.08f, -0.60f, -0.33f, 0.08f, -0.48f, -0.28f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.14f - 0.04f, -0.68f, -0.34f, s * 0.14f + 0.04f, -0.52f, -0.29f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                        drawVoxelBox(pose, vc, s * 0.25f - 0.04f, -0.80f, -0.34f, s * 0.25f + 0.04f, -0.64f, -0.29f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    }
                }
                case "suit-cyber-exosuit" -> {
                    drawVoxelBox(pose, vc, -0.31f, -0.36f, -0.32f, 0.31f, -0.20f, -0.27f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    drawVoxelBox(pose, vc, -0.32f, -0.35f, -0.10f, -0.28f, -0.20f, 0.10f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    drawVoxelBox(pose, vc, 0.28f, -0.35f, -0.10f, 0.32f, -0.20f, 0.10f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                }
                case "suit-reaper-cloak" -> {
                    drawVoxelBox(pose, vc, -0.24f, -0.64f, 0.06f, 0.24f, -0.50f, 0.34f, 1, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.15f, -0.74f, 0.22f, 0.15f, -0.58f, 0.42f, 1, 1, 255, 255, 255, 255, light);
                }
                default -> {}
            }
        });
        ps.popPose();

        // 2. TORSO (crisp Blockbench armored cuirass, quadrant 1,0 chest + 0,1 trim)
        ps.pushPose();
        model.body.translateAndRotate(ps);
        col.submitCustomGeometry(ps, rt, (pose, vc) -> {
            drawVoxelBox(pose, vc, -0.285f, -0.02f, -0.165f, 0.285f, 0.77f, 0.165f, 1, 0, 255, 255, 255, 255, light);
            drawVoxelBox(pose, vc, -0.24f, 0.06f, -0.21f, 0.24f, 0.40f, -0.16f, 1, 0, 255, 255, 255, 255, light);
            drawVoxelBox(pose, vc, -0.295f, 0.56f, -0.18f, 0.295f, 0.64f, 0.18f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
            if ("suit-samurai-gold".equals(suitId)) {
                drawVoxelBox(pose, vc, -0.32f, 0.62f, -0.21f, -0.06f, 0.90f, 0.21f, 1, 0, 255, 255, 255, 255, light);
                drawVoxelBox(pose, vc, 0.06f, 0.62f, -0.21f, 0.32f, 0.90f, 0.21f, 1, 0, 255, 255, 255, 255, light);
            } else if ("suit-plague-doctor".equals(suitId) || "suit-reaper-cloak".equals(suitId) || "suit-void".equals(suitId)) {
                drawVoxelBox(pose, vc, -0.30f, 0.64f, -0.17f, 0.30f, 1.05f, 0.19f, 1, 1, 255, 255, 255, 255, light);
            }
        });
        col.submitCustomGeometry(ps, em, (pose, vc) -> {
            float p = 0.005f * (float) Math.sin(t * 4.0);
            drawVoxelBox(pose, vc, -0.08f, 0.14f - p, -0.22f, 0.08f, 0.30f + p, -0.20f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
        });
        ps.popPose();

        // 3. ARMS (layered pauldrons + gauntlets)
        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            if (side < 0) model.rightArm.translateAndRotate(ps);
            else model.leftArm.translateAndRotate(ps);
            final int s = side;
            col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                // Blockbench chunky shoulder pauldron + trim
                drawVoxelBox(pose, vc, -0.225f, -0.165f, -0.195f, 0.225f, 0.15f, 0.195f, 1, 0, 255, 255, 255, 255, light);
                drawVoxelBox(pose, vc, s > 0 ? 0.15f : -0.27f, -0.20f, -0.14f, s > 0 ? 0.27f : -0.15f, 0.02f, 0.14f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                // Gauntlet sleeve + glowing cuff
                drawVoxelBox(pose, vc, -0.165f, 0.30f, -0.165f, 0.165f, 0.62f, 0.165f, 1, 1, 255, 255, 255, 255, light);
                drawVoxelBox(pose, vc, -0.175f, 0.30f, -0.175f, 0.175f, 0.365f, 0.175f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
            });
            ps.popPose();
        }

        // 4. LEGS (thigh armor + knee pad + boots)
        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            if (side < 0) model.rightLeg.translateAndRotate(ps);
            else model.leftLeg.translateAndRotate(ps);
            col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                drawVoxelBox(pose, vc, -0.155f, 0.02f, -0.155f, 0.155f, 0.33f, 0.155f, 1, 0, 255, 255, 255, 255, light);
                drawVoxelBox(pose, vc, -0.165f, 0.42f, -0.165f, 0.165f, 0.77f, 0.165f, 1, 1, 255, 255, 255, 255, light);
                drawVoxelBox(pose, vc, -0.075f, 0.30f, -0.185f, 0.075f, 0.44f, -0.15f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
            });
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
        Identifier atlas = compTex(companionId);
        if (atlas == null) return;
        RenderType rt = RenderTypes.entityCutout(atlas);

        double freq = fastMotion ? 9.0 : 4.2;
        float bob = (float) Math.abs(Math.sin(t * freq * 0.5)) * 0.055f;
        float swing = (float) Math.sin(t * freq) * 24.0f;
        float tailWag = (float) Math.sin(t * 5.0) * 16.0f;

        ps.pushPose();
        // Grounded neatly beside player's LEFT side (player feet ~ y=1.50 in PlayerModel space)
        ps.translate(-0.88f, "comp-snow-owl".equals(companionId) ? (0.28f - bob * 2.0f) : (1.12f - bob), 0.18f);

        switch (companionId) {
            case "comp-yeti" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Chunky arctic Yeti torso + wide brow head + curved pixel horns
                    drawVoxelBox(pose, vc, -0.22f, -0.28f, -0.15f, 0.22f, 0.14f, 0.15f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.17f, -0.58f, -0.15f, 0.17f, -0.28f, 0.15f, 0, 0, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.17f - 0.03f, -0.56f, -0.04f, s * 0.17f + 0.03f, -0.46f, 0.04f, 0, 1, 255, 255, 255, 255, light);
                        drawVoxelBox(pose, vc, s * 0.24f - 0.025f, -0.68f, -0.08f, s * 0.24f + 0.025f, -0.54f, 0.02f, 0, 1, 255, 255, 255, 255, light);
                    }
                });
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.29f, -0.22f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(s * swing));
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            drawVoxelBox(pose, vc, -0.075f, -0.04f, -0.085f, 0.075f, 0.42f, 0.085f, 1, 1, 255, 255, 255, 255, light)
                    );
                    ps.popPose();
                    ps.pushPose();
                    ps.translate(s * 0.10f, 0.14f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(-s * swing * 0.8f));
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            drawVoxelBox(pose, vc, -0.07f, 0f, -0.08f, 0.07f, 0.24f, 0.08f, 1, 1, 255, 255, 255, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-lava-tiger", "comp-black-cat", "comp-death-hound" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    drawVoxelBox(pose, vc, -0.14f, -0.06f, -0.26f, 0.14f, 0.16f, 0.26f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.13f, -0.20f, -0.44f, 0.13f, 0.04f, -0.22f, 0, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.065f, -0.09f, -0.52f, 0.065f, 0.02f, -0.43f, 1, 1, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.095f - 0.028f, -0.29f, -0.34f, s * 0.095f + 0.028f, -0.20f, -0.28f, 1, 1, 255, 255, 255, 255, light);
                    }
                });
                float[][] legs = {{-0.085f, -0.16f}, {0.085f, -0.16f}, {-0.085f, 0.18f}, {0.085f, 0.18f}};
                for (int i = 0; i < legs.length; i++) {
                    float dir = (i == 0 || i == 3) ? 1f : -1f;
                    ps.pushPose();
                    ps.translate(legs[i][0], 0.16f, legs[i][1]);
                    ps.rotate(Axis.XP.rotationDegrees(swing * dir));
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            drawVoxelBox(pose, vc, -0.04f, 0f, -0.04f, 0.04f, 0.22f, 0.04f, 1, 1, 255, 255, 255, 255, light)
                    );
                    ps.popPose();
                }
                ps.pushPose();
                ps.translate(0f, -0.02f, 0.26f);
                ps.rotate(Axis.YP.rotationDegrees(tailWag));
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    drawVoxelBox(pose, vc, -0.028f, -0.06f, 0f, 0.028f, 0.02f, 0.18f, 0, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.025f, -0.22f, 0.14f, 0.025f, -0.04f, 0.20f, 0, 1, 255, 255, 255, 255, light);
                });
                ps.popPose();
            }
            case "comp-santa-sled" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Gold runners
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.22f - 0.025f, 0.30f, -0.34f, s * 0.22f + 0.025f, 0.36f, 0.34f, 0, 1, 255, 255, 255, 255, light);
                        drawVoxelBox(pose, vc, s * 0.22f - 0.025f, 0.20f, -0.42f, s * 0.22f + 0.025f, 0.33f, -0.32f, 0, 1, 255, 255, 255, 255, light);
                    }
                    // Red/gold sleigh body + sack + mini Santa rider
                    drawVoxelBox(pose, vc, -0.24f, 0.08f, -0.28f, 0.24f, 0.30f, 0.32f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.25f, 0.06f, -0.29f, 0.25f, 0.10f, 0.33f, 0, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.15f, -0.12f, 0.06f, 0.15f, 0.08f, 0.28f, 1, 1, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.11f, -0.16f, -0.20f, 0.11f, 0.08f, -0.02f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.095f, -0.34f, -0.19f, 0.095f, -0.16f, -0.01f, 0, 0, 255, 255, 255, 255, light);
                });
            }
            case "comp-snow-owl" -> {
                float flap = (float) Math.sin(t * 7.2) * 26.0f;
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    drawVoxelBox(pose, vc, -0.15f, -0.18f, -0.13f, 0.15f, 0.18f, 0.13f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.13f, -0.40f, -0.12f, 0.13f, -0.18f, 0.12f, 0, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.03f, -0.28f, -0.165f, 0.03f, -0.22f, -0.115f, 0, 1, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        drawVoxelBox(pose, vc, s * 0.10f - 0.025f, -0.46f, -0.04f, s * 0.10f + 0.025f, -0.39f, 0.04f, 1, 1, 255, 255, 255, 255, light);
                    }
                });
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    ps.translate(side * 0.16f, -0.10f, 0f);
                    ps.rotate(Axis.ZP.rotationDegrees(side * (14f + flap)));
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            drawVoxelBox(pose, vc, 0f, -0.04f, -0.09f, side * 0.34f, 0.06f, 0.12f, 1, 0, 255, 255, 255, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-mini-me" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    drawVoxelBox(pose, vc, -0.13f, -0.22f, -0.08f, 0.13f, 0.12f, 0.08f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.145f, -0.51f, -0.145f, 0.145f, -0.22f, 0.145f, 0, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.155f, -0.57f, -0.155f, 0.155f, -0.51f, 0.155f, 0, 1, 255, 255, 255, 255, FULL_BRIGHT);
                });
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.18f, -0.19f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(s * swing));
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            drawVoxelBox(pose, vc, -0.05f, -0.02f, -0.05f, 0.05f, 0.28f, 0.05f, 1, 1, 255, 255, 255, 255, light)
                    );
                    ps.popPose();
                    ps.pushPose();
                    ps.translate(s * 0.065f, 0.12f, 0f);
                    ps.rotate(Axis.XP.rotationDegrees(-s * swing));
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            drawVoxelBox(pose, vc, -0.05f, 0f, -0.05f, 0.05f, 0.26f, 0.05f, 1, 1, 255, 255, 255, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-black-spider" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    drawVoxelBox(pose, vc, -0.18f, 0.02f, 0.02f, 0.18f, 0.28f, 0.36f, 1, 0, 255, 255, 255, 255, light);
                    drawVoxelBox(pose, vc, -0.12f, 0.05f, -0.22f, 0.12f, 0.24f, 0.02f, 0, 0, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        for (int li = 0; li < 4; li++) {
                            float lz = -0.14f + li * 0.11f;
                            float lift = (float) Math.sin(t * 10.0 + li * 1.4 + (s > 0 ? Math.PI : 0)) * 0.035f;
                            drawVoxelBox(pose, vc, s * 0.11f, 0.08f + lift, lz - 0.025f, s * 0.30f, 0.14f + lift, lz + 0.025f, 1, 1, 255, 255, 255, 255, light);
                            drawVoxelBox(pose, vc, s * 0.28f, 0.12f + lift, lz - 0.025f, s * 0.36f, 0.36f + lift, lz + 0.025f, 1, 1, 255, 255, 255, 255, light);
                        }
                    }
                });
            }
            default -> {}
        }

        ps.popPose();
    }
}
