package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.resources.Identifier;

import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * Lunar-Client-grade Sculpted 3D Suits and Companions renderer (v6.1.0).
 * Uses dedicated HD 128x128 4x4 multi-region shaded UV atlases:
 *   (0,0) Face/Visor | (1,0) Helm/Hood/Shell | (2,0) Chest Front | (3,0) Back/Cloak/Spine
 *   (0,1) Limb Plate | (1,1) Emissive/Gold/Horn/Beak | (2,1) Drape/Tasset | (3,1) Undersuit/Void/Joints
 *
 * Uses pixel-space helpers with exact 1:1 coordinate mapping to Three.js (cosmeticSuitsCompanions3D.ts):
 *   x_mc = x_t * PX, y_mc = -y_t * PX, z_mc = -z_t * PX
 *   Rotation conjugation: (rx, ry, rz)_mc = (+rx, -ry, -rz)_three
 */
public final class ObsidianSuitsCompanionsRenderer {
    private static final float PX = 0.0625f;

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

    // =========================================================================
    // 1:1 Three.js Pixel-Space Helpers (x=right/left, y=UP, z=FRONT)
    // =========================================================================
    private static void platePx(
            PoseStack.Pose pose, VertexConsumer vc,
            float topW, float topD, float topOx, float topOz, float yTop,
            float botW, float botD, float botOx, float botOz, float yBot,
            int ftx, int fty, int btx, int bty, int stx, int sty,
            int r, int g, int b, int a, int light
    ) {
        drawSculptedPlate(pose, vc,
                topW * PX, topD * PX, topOx * PX, -topOz * PX, -yTop * PX,
                botW * PX, botD * PX, botOx * PX, -botOz * PX, -yBot * PX,
                ftx, fty, btx, bty, stx, sty, r, g, b, a, light);
    }

    private static void boxPx(
            PoseStack.Pose pose, VertexConsumer vc,
            float cx, float cy, float cz, float w, float h, float d,
            int ftx, int fty, int btx, int bty, int stx, int sty,
            int r, int g, int b, int a, int light
    ) {
        platePx(pose, vc, w, d, cx, cz, cy + h * 0.5f, w, d, cx, cz, cy - h * 0.5f,
                ftx, fty, btx, bty, stx, sty, r, g, b, a, light);
    }

    private static void ellPx(
            PoseStack.Pose pose, VertexConsumer vc,
            float cx, float cy, float cz, float rx, float ry, float rz,
            int lat, int lon, int tx, int ty,
            int r, int g, int b, int a, int light
    ) {
        drawTileEllipsoid(pose, vc, cx * PX, -cy * PX, -cz * PX, rx * PX, ry * PX, rz * PX,
                lat, lon, tx, ty, r, g, b, a, light);
    }

    private static void splinePx(
            PoseStack.Pose pose, VertexConsumer vc,
            float[][] threeKnots, int sides, int tx, int ty,
            int r0, int g0, int b0, int r1, int g1, int b1, int a, int light
    ) {
        float[][] mc = new float[threeKnots.length][4];
        for (int i = 0; i < threeKnots.length; i++) {
            mc[i][0] = threeKnots[i][0] * PX;
            mc[i][1] = -threeKnots[i][1] * PX;
            mc[i][2] = -threeKnots[i][2] * PX;
            mc[i][3] = threeKnots[i][3] * PX;
        }
        drawTileSplineTube(pose, vc, mc, sides, tx, ty, r0, g0, b0, r1, g1, b1, a, light);
    }

    private static void torusXZPx(
            PoseStack.Pose pose, VertexConsumer vc,
            float cx, float cy, float cz, float majR, float tubeR,
            int majSeg, int minSeg, int tx, int ty,
            int r, int g, int b, int a, int light
    ) {
        drawTileTorus(pose, vc, cx * PX, -cy * PX, -cz * PX, majR * PX, tubeR * PX,
                majSeg, minSeg, tx, ty, r, g, b, a, light);
    }

    private static void crystalPx(
            PoseStack.Pose pose, VertexConsumer vc,
            float cx, float cy, float cz, float rad, float halfH, int sides,
            int tx, int ty, int r, int g, int b, int a, int light
    ) {
        drawTileDiamondCrystal(pose, vc, cx * PX, -cy * PX, -cz * PX, rad * PX, halfH * PX,
                sides, tx, ty, r, g, b, a, light);
    }

    private static void trPx(PoseStack ps, float x, float y, float z) {
        ps.translate(x * PX, -y * PX, -z * PX);
    }

    private static void rotThree(PoseStack ps, float rxDeg, float ryDeg, float rzDeg) {
        if (ryDeg != 0f) ps.rotate(Axis.YP.rotationDegrees(-ryDeg));
        if (rxDeg != 0f) ps.rotate(Axis.XP.rotationDegrees(rxDeg));
        if (rzDeg != 0f) ps.rotate(Axis.ZP.rotationDegrees(-rzDeg));
    }

    public static boolean hasActiveSuit(net.minecraft.world.entity.Entity entity) {
        if (!(entity instanceof net.minecraft.world.entity.player.Player player)) return false;
        com.obsidian.social.ObsidianSocialClient.PeerInfo peer =
                com.obsidian.social.ObsidianSocialClient.getPeer(player.getScoreboardName());
        return peer != null && peer.suitId != null && !peer.suitId.isBlank();
    }

    public static boolean hasActiveSuit(net.minecraft.client.renderer.entity.state.AvatarRenderState state) {
        if (state == null || state.isSpectator || state.isInvisible) return false;
        net.minecraft.client.Minecraft mc = net.minecraft.client.Minecraft.getInstance();
        if (mc == null || mc.level == null) return false;
        return hasActiveSuit(mc.level.getEntity(state.id));
    }

    // =========================================================================
    // SCULPTED 3D SUITS (Lunar-Client-Grade Multi-Angle Geometry)
    // =========================================================================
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

        // 1. HEADPIECE
        ps.pushPose();
        model.head.translateAndRotate(ps);
        renderSuitHead(ps, col, rt, em, light, suitId, t);
        ps.popPose();

        // 2. TORSO (translate +6px down so torso origin matches Three.js center!)
        ps.pushPose();
        model.body.translateAndRotate(ps);
        ps.translate(0f, 6f * PX, 0f);
        renderSuitBody(ps, col, rt, em, light, suitId, t);
        ps.popPose();

        // 3. ARMS (critical 1px pivot centering matching Obsidian3DArmorLayer!)
        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            if (side < 0) model.rightArm.translateAndRotate(ps);
            else model.leftArm.translateAndRotate(ps);
            ps.translate(side * PX, 0f, 0f);
            renderSuitArm(ps, col, rt, em, light, suitId, side);
            ps.popPose();
        }

        // 4. LEGS
        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            if (side < 0) model.rightLeg.translateAndRotate(ps);
            else model.leftLeg.translateAndRotate(ps);
            renderSuitLeg(ps, col, rt, em, light, suitId, side);
            ps.popPose();
        }
    }

    private static void renderSuitHead(PoseStack ps, SubmitNodeCollector col, RenderType rt, RenderType em, int light, String suitId, double t) {
        switch (suitId) {
            case "suit-void" -> {
                // Pitch-black shadow cavity walls sealing chin down to y=-0.2
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    boxPx(pose, vc, 0f, 3.85f, -1.6f, 8.65f, 8.5f, 5.2f, 3, 1, 1, 0, 3, 1, 255, 255, 255, 255, light);
                    // Overhanging sculpted cowl top & flared sides
                    platePx(pose, vc, 8.8f, 9.8f, 0f, 0.3f, 9.1f, 10.8f, 11.4f, 0f, 0.7f, 6.2f, 1, 0, 1, 0, 1, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 10.4f, 9.6f, 0f, -0.3f, 6.6f, 10.8f, 7.6f, 0f, -1.1f, -0.4f, 3, 1, 1, 0, 1, 0, 255, 255, 255, 255, light);
                    // Left & right thick angled cowl drapes framing the face
                    for (int s = -1; s <= 1; s += 2) {
                        platePx(pose, vc, 1.5f, 8.8f, s * 4.5f, 0.8f, 7.2f, 1.9f, 9.4f, s * 4.8f, 0.4f, -0.3f, 1, 0, 1, 0, 2, 1, 255, 255, 255, 255, light);
                    }
                    // Curved pointed hood tail sweeping back
                    splinePx(pose, vc, new float[][]{
                            {0f, 8.1f, -1.2f, 3.3f},
                            {0f, 9.0f, -4.2f, 2.3f},
                            {0f, 8.0f, -6.9f, 1.15f},
                            {0f, 6.4f, -8.5f, 0.25f}
                    }, 8, 1, 0, 255, 255, 255, 190, 150, 240, 255, light);
                    // Twin swept S-curved Void Horns
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{
                                {s * 3.1f, 7.6f, 0.8f, 1.05f},
                                {s * 4.9f, 9.4f, -0.4f, 0.72f},
                                {s * 5.8f, 11.4f, -2.0f, 0.44f},
                                {s * 5.3f, 13.0f, -3.2f, 0.14f}
                        }, 8, 1, 1, 46, 26, 82, 255, 255, 255, 255, light);
                    }
                });
                // Recessed glowing white eyes & crescent grin inside the dark void cavity (sealed at chin!)
                col.submitCustomGeometry(ps, em, (pose, vc) ->
                        boxPx(pose, vc, 0f, 3.85f, 4.28f, 8.75f, 8.3f, 0.42f, 0, 0, 3, 1, 3, 1, 255, 255, 255, 255, FULL_BRIGHT)
                );
            }
            case "suit-elemental-fire" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Contoured volcanic dome + angled cheek guards
                    ellPx(pose, vc, 0f, 5.4f, -0.1f, 4.8f, 3.8f, 4.8f, 8, 12, 1, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 9.2f, 9.0f, 0f, 0.1f, 6.2f, 8.95f, 8.8f, 0f, -0.15f, 0.0f, 0, 0, 3, 0, 1, 0, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        platePx(pose, vc, 1.5f, 5.4f, s * 4.4f, 0.6f, 5.4f, 1.7f, 4.8f, s * 3.9f, 1.2f, 0.2f, 1, 0, 1, 0, 0, 1, 255, 255, 255, 255, light);
                    }
                    // Twin sweeping magma dragon horns
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{
                                {s * 3.0f, 7.3f, 1.0f, 1.15f},
                                {s * 5.0f, 9.3f, 0.1f, 0.80f},
                                {s * 5.8f, 11.7f, -1.6f, 0.48f},
                                {s * 5.1f, 13.4f, -2.8f, 0.14f}
                        }, 8, 1, 1, 68, 22, 18, 255, 210, 80, 255, FULL_BRIGHT);
                    }
                });
                col.submitCustomGeometry(ps, em, (pose, vc) -> {
                    // Central blazing flame crest + molten visor eyes
                    boxPx(pose, vc, 0f, 3.8f, 4.35f, 8.2f, 7.0f, 0.3f, 0, 0, 3, 1, 3, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    splinePx(pose, vc, new float[][]{
                            {0f, 7.9f, 2.2f, 1.1f},
                            {0f, 10.2f, 0.8f, 0.75f},
                            {0f, 12.1f, -1.4f, 0.18f}
                    }, 6, 1, 1, 255, 160, 40, 255, 245, 180, 255, FULL_BRIGHT);
                });
            }
            case "suit-elemental-air" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Streamlined silver-pearl Valkyrie aero-helm
                    ellPx(pose, vc, 0f, 4.8f, 0.0f, 4.75f, 4.3f, 4.85f, 9, 12, 1, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 9.1f, 8.9f, 0f, 0.15f, 6.2f, 8.95f, 8.75f, 0f, -0.1f, 0.0f, 0, 0, 3, 0, 1, 0, 255, 255, 255, 255, light);
                    // Central swept aero dorsal fin
                    platePx(pose, vc, 0.9f, 5.2f, 0f, 0.4f, 10.6f, 1.2f, 6.4f, 0f, -0.2f, 7.6f, 1, 1, 1, 1, 0, 1, 255, 255, 255, 255, light);
                });
                // Twin swept feathered Valkyrie temple wing-fins
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    trPx(ps, s * 4.5f, 5.8f, 0.4f);
                    rotThree(ps, 12f, s * 108f, s * 22f);
                    col.submitCustomGeometry(ps, em, (pose, vc) -> {
                        drawTileFeatherBlade(pose, vc, 6.2f * PX, 2.5f * PX, -1.0f * PX, 0.4f * PX, 1, 1, 240, 249, 255, 255, FULL_BRIGHT);
                        drawTileFeatherBlade(pose, vc, 4.6f * PX, 1.8f * PX, 0.4f * PX, 0.3f * PX, 2, 1, 200, 238, 255, 255, FULL_BRIGHT);
                    });
                    ps.popPose();
                }
                col.submitCustomGeometry(ps, em, (pose, vc) ->
                        boxPx(pose, vc, 0f, 4.0f, 4.45f, 7.8f, 2.6f, 0.38f, 0, 0, 1, 1, 1, 1, 255, 255, 255, 255, FULL_BRIGHT)
                );
            }
            case "suit-elemental-earth" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Faceted beveled basalt knight helm
                    platePx(pose, vc, 8.2f, 8.2f, 0f, 0f, 8.8f, 9.5f, 9.4f, 0f, 0.1f, 5.4f, 1, 0, 1, 0, 1, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 9.4f, 9.2f, 0f, 0.1f, 5.6f, 8.95f, 8.85f, 0f, -0.1f, -0.1f, 0, 0, 3, 0, 1, 0, 255, 255, 255, 255, light);
                });
                // 3 radiating 3D faceted emerald bipyramid crown crystals
                float[][] shards = {{0f, 9.7f, 0.4f, 1.35f, 2.8f, 0f}, {-2.8f, 9.1f, -0.3f, 0.95f, 2.1f, 24f}, {2.8f, 9.1f, -0.3f, 0.95f, 2.1f, -24f}};
                for (float[] sh : shards) {
                    ps.pushPose();
                    trPx(ps, sh[0], sh[1], sh[2]);
                    rotThree(ps, -10f, 0f, sh[5]);
                    col.submitCustomGeometry(ps, em, (pose, vc) ->
                            crystalPx(pose, vc, 0f, 0f, 0f, sh[3], sh[4], 6, 1, 1, 255, 255, 255, 255, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
            }
            case "suit-plague-doctor" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Snug stitched dark leather hood cowl (stops at z=+4.25 so goggles & beak sit cleanly OUTSIDE!)
                    ellPx(pose, vc, 0f, 4.2f, -0.15f, 4.45f, 4.35f, 4.35f, 8, 12, 1, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 8.6f, 8.2f, 0f, 0.05f, 6.2f, 8.8f, 8.2f, 0f, 0.0f, -0.2f, 0, 0, 3, 0, 1, 0, 255, 255, 255, 255, light);
                    // Wide curved cavalier leather brim + tapered crown + gleaming brass band
                    splinePx(pose, vc, new float[][]{{0f, 7.85f, 0f, 7.6f}, {0f, 8.45f, 0f, 7.4f}}, 16, 1, 0, 255, 255, 255, 235, 235, 240, 255, light);
                    splinePx(pose, vc, new float[][]{{0f, 8.35f, 0f, 4.7f}, {0f, 11.4f, -0.3f, 4.1f}}, 14, 1, 0, 255, 255, 255, 215, 215, 225, 255, light);
                    torusXZPx(pose, vc, 0f, 8.95f, -0.05f, 4.68f, 0.42f, 16, 6, 1, 1, 242, 198, 72, 255, light);
                    // True smooth 5-knot curved downward ivory Plague Doctor bird beak (cleanly projecting from z=4.15 -> 10.3!)
                    splinePx(pose, vc, new float[][]{
                            {0f, 3.65f, 4.15f, 1.55f},
                            {0f, 3.25f, 6.0f, 1.25f},
                            {0f, 2.35f, 7.8f, 0.90f},
                            {0f, 1.2f, 9.25f, 0.52f},
                            {0f, 0.25f, 10.2f, 0.22f}
                    }, 8, 1, 1, 245, 240, 222, 185, 178, 158, 255, light);
                });
                // Brass-rimmed 3D glowing vivid emerald goggle lenses (sitting clearly OUTSIDE mask at z=4.68/4.82!)
                for (int s = -1; s <= 1; s += 2) {
                    final int side = s;
                    ps.pushPose();
                    trPx(ps, side * 2.0f, 4.75f, 4.68f);
                    rotThree(ps, 90f, side * 8f, 0f);
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            torusXZPx(pose, vc, 0f, 0f, 0f, 1.38f, 0.28f, 14, 6, 1, 1, 242, 198, 72, 255, light)
                    );
                    ps.popPose();
                    col.submitCustomGeometry(ps, em, (pose, vc) ->
                            ellPx(pose, vc, side * 2.0f, 4.75f, 4.82f, 1.18f, 1.18f, 0.45f, 6, 8, 1, 1, 34, 255, 118, 255, FULL_BRIGHT)
                    );
                }
            }
            case "suit-samurai-gold" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Domed lacquered crimson Kabuto bowl
                    ellPx(pose, vc, 0f, 5.8f, 0.0f, 4.95f, 3.6f, 4.95f, 8, 12, 1, 0, 255, 255, 255, 255, light);
                    // 3-tier flared Shikoro neck-guard plates sweeping around back and sides
                    for (int tier = 0; tier < 3; tier++) {
                        float yT = 5.4f - tier * 1.45f;
                        float spread = 10.2f + tier * 1.35f;
                        float d = 7.4f + tier * 0.9f;
                        platePx(pose, vc, spread - 0.6f, d - 0.4f, 0f, -1.6f, yT, spread, d, 0f, -2.0f - tier * 0.35f, yT - 1.3f,
                                1, 0, 3, 0, 2, 1, 255, 255, 255, 255, light);
                    }
                    // Crimson Menpo demon half-mask + recessed face shadow
                    boxPx(pose, vc, 0f, 3.9f, 4.25f, 8.75f, 7.6f, 0.5f, 0, 0, 3, 1, 1, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 8.8f, 1.8f, 0f, 4.25f, 3.3f, 7.8f, 1.6f, 0f, 4.55f, 0.2f, 0, 0, 1, 0, 0, 1, 255, 255, 255, 255, light);
                    // Twin curved ivory Menpo tusks
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{
                                {s * 1.9f, 1.6f, 4.7f, 0.42f},
                                {s * 2.9f, 2.3f, 5.4f, 0.28f},
                                {s * 3.4f, 3.2f, 5.6f, 0.08f}
                        }, 6, 1, 1, 255, 250, 235, 255, 255, 255, 255, light);
                    }
                });
                // Sweeping golden crescent Kuwagata horns + central sun Maedate jewel
                col.submitCustomGeometry(ps, em, (pose, vc) -> {
                    crystalPx(pose, vc, 0f, 8.5f, 4.85f, 1.15f, 1.45f, 6, 1, 1, 255, 240, 150, 255, FULL_BRIGHT);
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{
                                {s * 0.7f, 8.2f, 4.75f, 0.62f},
                                {s * 2.6f, 9.1f, 4.9f, 0.56f},
                                {s * 4.5f, 11.1f, 4.7f, 0.42f},
                                {s * 5.4f, 13.5f, 4.2f, 0.12f}
                        }, 7, 1, 1, 250, 204, 21, 255, 250, 195, 255, FULL_BRIGHT);
                    }
                });
            }
            case "suit-cyber-exosuit" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Sculpted angular titanium Mecha helm
                    platePx(pose, vc, 8.0f, 8.2f, 0f, -0.1f, 9.0f, 9.4f, 9.2f, 0f, 0.1f, 5.4f, 1, 0, 3, 0, 1, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 9.4f, 9.0f, 0f, 0.1f, 5.6f, 8.9f, 8.85f, 0f, 0.0f, 0.0f, 0, 0, 3, 0, 0, 1, 255, 255, 255, 255, light);
                    // Side ear comms pods + swept-back cyber antennae blades
                    for (int s = -1; s <= 1; s += 2) {
                        platePx(pose, vc, 1.3f, 3.0f, s * 4.8f, -0.2f, 6.2f, 1.4f, 3.4f, s * 4.9f, -0.2f, 2.8f, 0, 1, 0, 1, 3, 1, 255, 255, 255, 255, light);
                        splinePx(pose, vc, new float[][]{
                                {s * 4.9f, 5.8f, -0.4f, 0.36f},
                                {s * 5.6f, 8.4f, -2.1f, 0.24f},
                                {s * 5.9f, 10.8f, -3.9f, 0.09f}
                        }, 6, 1, 1, 34, 211, 238, 224, 242, 254, 255, FULL_BRIGHT);
                    }
                });
                // Curved protruding glowing holographic cyan visor
                col.submitCustomGeometry(ps, em, (pose, vc) ->
                        ellPx(pose, vc, 0f, 4.45f, 3.55f, 4.3f, 1.45f, 1.55f, 6, 12, 1, 1, 180, 252, 255, 255, FULL_BRIGHT)
                );
            }
            case "suit-reaper-cloak" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Pitch-black shadow cavity sealed down to y=-0.2
                    boxPx(pose, vc, 0f, 3.85f, -1.5f, 8.65f, 8.5f, 5.2f, 3, 1, 1, 0, 3, 1, 255, 255, 255, 255, light);
                    platePx(pose, vc, 8.0f, 10.2f, 0f, 0.9f, 9.6f, 11.0f, 11.8f, 0f, 0.6f, 6.0f, 1, 0, 1, 0, 2, 1, 255, 255, 255, 255, light);
                    platePx(pose, vc, 10.6f, 9.8f, 0f, -0.3f, 6.4f, 11.2f, 7.8f, 0f, -1.1f, -0.4f, 3, 1, 1, 0, 2, 1, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        platePx(pose, vc, 1.6f, 9.2f, s * 4.5f, 0.9f, 7.4f, 2.0f, 9.6f, s * 4.9f, 0.3f, -0.4f, 1, 0, 1, 0, 2, 1, 255, 255, 255, 255, light);
                    }
                    // Long curved drooping Grim Reaper hood point
                    splinePx(pose, vc, new float[][]{
                            {0f, 8.8f, 0.2f, 3.6f},
                            {0f, 10.8f, -2.5f, 2.4f},
                            {0f, 10.4f, -6.2f, 1.25f},
                            {0f, 8.2f, -8.9f, 0.22f}
                    }, 8, 1, 0, 255, 255, 255, 192, 132, 252, 255, light);
                });
                col.submitCustomGeometry(ps, em, (pose, vc) ->
                        boxPx(pose, vc, 0f, 3.85f, 4.28f, 8.75f, 8.3f, 0.42f, 0, 0, 3, 1, 3, 1, 255, 255, 255, 255, FULL_BRIGHT)
                );
            }
            default -> {}
        }
    }

    private static void renderSuitBody(PoseStack ps, SubmitNodeCollector col, RenderType rt, RenderType em, int light, String suitId, double t) {
        float pulse = 1.0f + 0.08f * (float) Math.sin(t * 4.2);
        boolean isVoid = "suit-void".equals(suitId);
        boolean isFire = "suit-elemental-fire".equals(suitId);
        boolean isAir = "suit-elemental-air".equals(suitId);
        boolean isEarth = "suit-elemental-earth".equals(suitId);
        boolean isPlague = "suit-plague-doctor".equals(suitId);
        boolean isSamurai = "suit-samurai-gold".equals(suitId);
        boolean isCyber = "suit-cyber-exosuit".equals(suitId);
        boolean isReaper = "suit-reaper-cloak".equals(suitId);

        col.submitCustomGeometry(ps, rt, (pose, vc) -> {
            // V-tapered contoured breastplate/cuirass (wider chest shoulders -> fitted waist, guaranteed >8x4 base torso!)
            float topW = isEarth ? 10.2f : (isFire || isCyber) ? 9.8f : 9.4f;
            float botW = isEarth ? 8.85f : 8.55f;
            platePx(pose, vc, topW, 5.6f, 0f, 0.1f, 6.2f, botW, 5.05f, 0f, 0.0f, -6.1f, 2, 0, 3, 0, 0, 1, 255, 255, 255, 255, light);
            // Sculpted raised sternum pectoral armor plate
            if (!isPlague) {
                platePx(pose, vc, 7.6f, 1.3f, 0f, 2.75f, 5.0f, 5.2f, 0.7f, 0f, 2.35f, -0.5f, 2, 0, 2, 0, 0, 1, 255, 255, 255, 255, light);
            }
            // Fitted waist belt / obi sash
            platePx(pose, vc, 9.0f, 5.4f, 0f, 0.0f, -4.4f, 9.2f, 5.6f, 0f, 0.0f, -6.1f, 0, 1, 0, 1, 1, 1, 255, 255, 255, 255, light);

            if (isVoid) {
                // Draped shadow shoulder mantle collar
                platePx(pose, vc, 10.6f, 6.8f, 0f, -0.2f, 6.7f, 11.4f, 7.4f, 0f, -0.6f, 4.2f, 2, 1, 2, 1, 1, 0, 255, 255, 255, 255, light);
                // 4 flared split void coat tails swaying gently
                float sway = (float) Math.sin(t * 2.8) * 0.55f;
                for (int s = -1; s <= 1; s += 2) {
                    platePx(pose, vc, 3.8f, 2.6f, s * 2.6f, -1.6f, -5.8f, 5.2f, 2.2f, s * 3.6f, -2.5f + sway, -13.6f, 2, 1, 2, 1, 3, 1, 255, 255, 255, 255, light);
                    platePx(pose, vc, 3.0f, 4.4f, s * 3.6f, 0.2f, -5.8f, 3.8f, 4.8f, s * 4.8f, 0.0f, -12.6f, 2, 1, 2, 1, 3, 1, 255, 255, 255, 255, light);
                }
            } else if (isPlague) {
                // High upturned flared Victorian trench-coat collar
                platePx(pose, vc, 10.2f, 7.0f, 0f, -0.7f, 8.2f, 8.8f, 5.8f, 0f, -0.2f, 5.3f, 3, 1, 2, 1, 0, 1, 255, 255, 255, 255, light);
                // Flared split 3-panel trench coat tails down past knees
                platePx(pose, vc, 8.6f, 1.4f, 0f, -2.1f, -5.8f, 11.4f, 1.8f, 0f, -3.5f, -14.8f, 2, 1, 2, 1, 3, 1, 255, 255, 255, 255, light);
                for (int s = -1; s <= 1; s += 2) {
                    platePx(pose, vc, 3.8f, 4.8f, s * 2.8f, 0.2f, -5.8f, 4.9f, 5.4f, s * 4.2f, 0.0f, -14.2f, 2, 1, 2, 1, 3, 1, 255, 255, 255, 255, light);
                }
            } else if (isSamurai) {
                // 4 outward-flared hinged Kusazuri armored waist tassets
                for (int s = -1; s <= 1; s += 2) {
                    platePx(pose, vc, 4.0f, 1.2f, s * 2.2f, 2.5f, -5.8f, 4.6f, 1.0f, s * 2.7f, 3.4f, -11.4f, 2, 1, 2, 1, 1, 1, 255, 255, 255, 255, light);
                    platePx(pose, vc, 1.4f, 5.2f, s * 4.5f, 0.0f, -5.8f, 1.6f, 6.2f, s * 5.7f, 0.0f, -11.2f, 2, 1, 2, 1, 1, 1, 255, 255, 255, 255, light);
                }
            } else if (isReaper) {
                // Draped wraith shoulder shroud + flowing wavy tattered robe skirt mapped cleanly to cloth drape tile (2,1)!
                platePx(pose, vc, 11.2f, 7.2f, 0f, -0.3f, 6.8f, 11.8f, 7.8f, 0f, -0.6f, 3.8f, 2, 1, 2, 1, 1, 0, 255, 255, 255, 255, light);
                drawTileWavySpiritCloak(pose, vc, 5.6f * PX, 14.8f * PX, 4.6f * PX, 7.4f * PX, 14, t, 2, 1, 255, 255, 255, 255, light);
            } else if (isCyber) {
                // Dorsal spine power-node pack on back
                for (int i = 0; i < 3; i++) {
                    platePx(pose, vc, 3.2f, 1.6f, 0f, -3.2f, 4.4f - i * 3.1f, 2.4f, 1.2f, 0f, -3.0f, 2.2f - i * 3.1f, 0, 1, 0, 1, 3, 1, 255, 255, 255, 255, light);
                }
            } else if (isFire || isAir || isEarth) {
                // Angled side battle tassets
                for (int s = -1; s <= 1; s += 2) {
                    platePx(pose, vc, 1.6f, 4.8f, s * 4.3f, 0.0f, -5.6f, 1.8f, 5.6f, s * 5.4f, 0.0f, -10.0f, 0, 1, 0, 1, 1, 1, 255, 255, 255, 255, light);
                }
            }
        });

        // Emissive chest core centerpiece
        if (isPlague) {
            // 2 glowing green alchemist potion vials mounted diagonally on chest strap
            for (int i = 0; i < 2; i++) {
                ps.pushPose();
                trPx(ps, -1.6f + i * 2.8f, 2.8f - i * 2.6f, 3.05f);
                rotThree(ps, 0f, 0f, -38f);
                col.submitCustomGeometry(ps, em, (pose, vc) ->
                        ellPx(pose, vc, 0f, 0f, 0f, 0.65f, 1.25f, 0.65f, 6, 8, 1, 1, 60, 255, 130, 255, FULL_BRIGHT)
                );
                ps.popPose();
            }
        } else {
            col.submitCustomGeometry(ps, em, (pose, vc) -> {
                crystalPx(pose, vc, 0f, 2.4f, 3.45f, 1.35f * pulse, 1.85f * pulse, 6, 1, 1, 255, 255, 255, 255, FULL_BRIGHT);
                if (isEarth) {
                    crystalPx(pose, vc, -1.65f, 1.8f, 3.2f, 0.72f, 1.2f, 5, 1, 1, 140, 255, 210, 255, FULL_BRIGHT);
                    crystalPx(pose, vc, 1.65f, 1.8f, 3.2f, 0.72f, 1.2f, 5, 1, 1, 140, 255, 210, 255, FULL_BRIGHT);
                }
            });
            if (isCyber || isAir || isVoid) {
                ps.pushPose();
                trPx(ps, 0f, 2.4f, 3.25f);
                rotThree(ps, 90f, 0f, (float) (t * 40.0));
                col.submitCustomGeometry(ps, em, (pose, vc) ->
                        torusXZPx(pose, vc, 0f, 0f, 0f, isVoid ? 2.15f : 1.95f, 0.28f, 14, 6, 1, 1, 255, 255, 255, 255, FULL_BRIGHT)
                );
                ps.popPose();
            }
        }
    }

    private static void renderSuitArm(PoseStack ps, SubmitNodeCollector col, RenderType rt, RenderType em, int light, String suitId, int side) {
        boolean isFire = "suit-elemental-fire".equals(suitId);
        boolean isAir = "suit-elemental-air".equals(suitId);
        boolean isEarth = "suit-elemental-earth".equals(suitId);
        boolean isSamurai = "suit-samurai-gold".equals(suitId);
        boolean isCyber = "suit-cyber-exosuit".equals(suitId);

        // Angled 2-tier sloped shoulder pauldron
        ps.pushPose();
        trPx(ps, side * 0.45f, 0.6f, 0f);
        rotThree(ps, 0f, 0f, side * (isAir ? 20f : 15f));
        col.submitCustomGeometry(ps, rt, (pose, vc) -> {
            if (isSamurai) {
                // Iconic 3-tier cascading Sode shoulder shields
                for (int t = 0; t < 3; t++) {
                    platePx(pose, vc, 5.4f, 5.8f, side * (0.4f + t * 0.45f), 0f, 2.2f - t * 1.9f,
                            5.8f, 6.2f, side * (0.85f + t * 0.45f), 0f, 0.4f - t * 1.9f,
                            0, 1, 0, 1, 1, 1, 255, 255, 255, 255, light);
                }
            } else {
                platePx(pose, vc, 5.6f, 5.8f, 0f, 0f, 2.3f, 6.8f, 6.4f, side * 0.6f, 0f, -1.5f,
                        0, 1, 0, 1, 0, 1, 255, 255, 255, 255, light);
                platePx(pose, vc, 5.0f, 5.2f, side * 0.7f, 0f, -1.4f, 5.8f, 5.6f, side * 1.1f, 0f, -3.3f,
                        0, 1, 0, 1, 1, 1, 255, 255, 255, 255, light);
            }
        });
        // Signature per-suit shoulder crests
        if (isAir) {
            ps.pushPose();
            trPx(ps, side * 2.2f, 1.6f, 0.0f);
            rotThree(ps, 0f, side * 100f, side * 22f);
            col.submitCustomGeometry(ps, em, (pose, vc) ->
                    drawTileFeatherBlade(pose, vc, 4.6f * PX, 2.0f * PX, -0.8f * PX, 0.3f * PX, 1, 1, 240, 250, 255, 255, FULL_BRIGHT)
            );
            ps.popPose();
        } else {
            col.submitCustomGeometry(ps, em, (pose, vc) -> {
                if (isFire) {
                    splinePx(pose, vc, new float[][]{
                            {side * 2.2f, 1.8f, 0f, 0.9f},
                            {side * 3.8f, 3.8f, -0.4f, 0.55f},
                            {side * 4.5f, 5.8f, -1.1f, 0.14f}
                    }, 6, 1, 1, 255, 130, 30, 255, 240, 160, 255, FULL_BRIGHT);
                } else if (isEarth) {
                    crystalPx(pose, vc, side * 2.8f, 2.4f, 0.3f, 1.0f, 2.4f, 5, 1, 1, 255, 255, 255, 255, FULL_BRIGHT);
                    crystalPx(pose, vc, side * 3.5f, 0.2f, -0.8f, 0.75f, 1.8f, 5, 1, 1, 180, 255, 220, 255, FULL_BRIGHT);
                } else {
                    torusXZPx(pose, vc, side * 0.2f, -1.25f, 0f, 2.65f, 0.16f, 12, 6, 1, 1, 255, 255, 255, 255, FULL_BRIGHT);
                }
            });
        }
        ps.popPose();

        // Fitted dark undersuit full-arm sleeve (prevents ANY exposed player skin at elbows!) + tapered gauntlet
        col.submitCustomGeometry(ps, rt, (pose, vc) -> {
            platePx(pose, vc, 4.72f, 4.72f, 0f, 0f, 1.8f, 4.72f, 4.72f, 0f, 0f, -9.95f,
                    3, 1, 3, 1, 3, 1, 255, 255, 255, 255, light);
            platePx(pose, vc, 4.9f, 4.9f, 0f, 0f, -4.6f, 5.2f, 5.2f, 0f, 0f, -9.85f,
                    0, 1, 0, 1, 3, 1, 255, 255, 255, 255, light);
        });
        col.submitCustomGeometry(ps, em, (pose, vc) -> {
            torusXZPx(pose, vc, 0f, -4.8f, 0f, 2.38f, 0.18f, 10, 6, 1, 1, 255, 255, 255, 255, FULL_BRIGHT);
            if (isCyber) {
                // Sleek glowing cyan forearm energy blade sweeping back from wrist
                platePx(pose, vc, 0.45f, 1.8f, side * 2.75f, -0.6f, -4.6f, 0.18f, 0.9f, side * 2.9f, -4.5f, -10.8f,
                        1, 1, 1, 1, 1, 1, 200, 255, 255, 255, FULL_BRIGHT);
            }
        });
    }

    private static void renderSuitLeg(PoseStack ps, SubmitNodeCollector col, RenderType rt, RenderType em, int light, String suitId, int side) {
        boolean isAir = "suit-elemental-air".equals(suitId);
        col.submitCustomGeometry(ps, rt, (pose, vc) -> {
            // Fitted thigh armor + tapered armored greave boot
            platePx(pose, vc, 4.9f, 4.9f, 0f, 0f, -0.3f, 4.75f, 4.75f, 0f, 0f, -5.2f, 0, 1, 0, 1, 3, 1, 255, 255, 255, 255, light);
            platePx(pose, vc, 5.05f, 5.05f, 0f, 0.05f, -5.5f, 5.4f, 5.8f, 0f, 0.45f, -12.1f, 3, 1, 0, 1, 0, 1, 255, 255, 255, 255, light);
        });
        col.submitCustomGeometry(ps, em, (pose, vc) -> {
            // Sculpted diamond knee crest
            crystalPx(pose, vc, 0f, -5.8f, 2.7f, 1.05f, 1.25f, 5, 1, 1, 255, 255, 255, 255, FULL_BRIGHT);
            if (isAir) {
                // Hermes winged ankle boot fin
                splinePx(pose, vc, new float[][]{
                        {side * 2.5f, -10.2f, -0.4f, 0.55f},
                        {side * 3.8f, -9.2f, -2.5f, 0.36f},
                        {side * 4.4f, -8.2f, -4.4f, 0.12f}
                }, 5, 1, 1, 235, 248, 255, 56, 189, 248, 255, FULL_BRIGHT);
            }
        });
    }

    // =========================================================================
    // SCULPTED 3D COMPANIONS (Species-Distinct Smooth Geometry)
    // =========================================================================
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
        RenderType em = RenderTypes.entityTranslucentEmissive(atlas);

        double freq = fastMotion ? 9.0 : 4.2;
        float bob = (float) Math.abs(Math.sin(t * freq * 0.5)) * 0.055f;
        float swing = (float) Math.sin(t * freq) * 24.0f;
        float tailWag = (float) Math.sin(t * 4.8) * 18.0f;

        ps.pushPose();
        ps.translate(-0.90f, "comp-snow-owl".equals(companionId) ? (0.28f - bob * 2.0f) : (1.12f - bob), 0.12f);

        switch (companionId) {
            case "comp-yeti" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Broad muscular rounded Arctic Yeti torso + furry head + jaw brow
                    ellPx(pose, vc, 0f, 0.2f, 0f, 4.1f, 3.8f, 3.0f, 8, 12, 2, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 5.4f, 0.3f, 3.1f, 2.8f, 2.8f, 8, 12, 1, 0, 255, 255, 255, 255, light);
                    boxPx(pose, vc, 0f, 5.3f, 2.75f, 4.4f, 3.6f, 0.7f, 0, 0, 1, 0, 1, 0, 255, 255, 255, 255, light);
                    // Curved cyan spline ice horns
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{
                                {s * 2.3f, 6.8f, 0.4f, 0.82f},
                                {s * 3.8f, 8.2f, 0.2f, 0.55f},
                                {s * 4.0f, 9.8f, 1.3f, 0.18f}
                        }, 7, 1, 1, 224, 242, 254, 14, 165, 233, 255, FULL_BRIGHT);
                    }
                });
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    trPx(ps, s * 4.6f, 1.6f, 0f);
                    rotThree(ps, s * swing, 0f, 0f);
                    col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                        splinePx(pose, vc, new float[][]{{0f, 0f, 0f, 1.25f}, {0f, -5.6f, 0.4f, 1.55f}}, 7, 0, 1, 255, 255, 255, 210, 235, 255, 255, light);
                    });
                    ps.popPose();
                    ps.pushPose();
                    trPx(ps, s * 1.8f, -3.0f, 0f);
                    rotThree(ps, -s * swing * 0.8f, 0f, 0f);
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            splinePx(pose, vc, new float[][]{{0f, 0f, 0f, 1.2f}, {0f, -3.8f, 0.2f, 1.35f}}, 7, 3, 1, 255, 255, 255, 200, 225, 245, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-black-cat" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Sleek lithe feline torso + rounded head + pointed ears + golden eyes
                    ellPx(pose, vc, 0f, -1.6f, 0f, 2.0f, 1.8f, 4.1f, 8, 12, 3, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 0.8f, 4.5f, 2.1f, 1.85f, 1.9f, 8, 10, 1, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 0.25f, 6.2f, 1.0f, 0.72f, 0.9f, 6, 8, 3, 1, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{{s * 1.2f, 2.1f, 4.3f, 0.65f}, {s * 1.65f, 3.8f, 4.2f, 0.1f}}, 5, 1, 0, 255, 255, 255, 200, 200, 220, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, em, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        ellPx(pose, vc, s * 0.82f, 1.15f, 6.1f, 0.44f, 0.36f, 0.22f, 5, 6, 1, 1, 255, 225, 60, 255, FULL_BRIGHT);
                    }
                });
                renderQuadLegs(ps, col, rt, light, swing, 1.2f, -2.5f, 2.6f, -2.9f, 0.55f, 3.5f);
                // Sinuous S-curved spline tail
                ps.pushPose();
                trPx(ps, 0f, -1.0f, -3.7f);
                rotThree(ps, 0f, tailWag, 0f);
                col.submitCustomGeometry(ps, rt, (pose, vc) ->
                        splinePx(pose, vc, new float[][]{{0f, 0f, 0f, 0.48f}, {0f, 1.4f, -2.0f, 0.42f}, {0f, 3.8f, -2.6f, 0.36f}, {0f, 5.2f, -1.2f, 0.26f}}, 6, 2, 1, 255, 255, 255, 220, 200, 255, 255, light)
                );
                ps.popPose();
            }
            case "comp-lava-tiger" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Broad muscular prowling tiger chest/shoulders + wide jaw & cheek ruffs
                    ellPx(pose, vc, 0f, -1.2f, 1.4f, 2.8f, 2.5f, 3.2f, 8, 12, 2, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, -1.5f, -1.8f, 2.4f, 2.15f, 3.0f, 8, 12, 3, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 0.9f, 5.0f, 2.55f, 2.15f, 2.15f, 8, 12, 1, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 0.2f, 6.9f, 1.25f, 0.9f, 1.0f, 6, 8, 3, 1, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{{s * 1.6f, 2.4f, 4.7f, 0.62f}, {s * 2.1f, 3.7f, 4.5f, 0.14f}}, 5, 1, 0, 255, 255, 255, 255, 140, 40, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, em, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        ellPx(pose, vc, s * 1.0f, 1.35f, 6.85f, 0.50f, 0.36f, 0.24f, 5, 6, 1, 1, 255, 180, 40, 255, FULL_BRIGHT);
                    }
                    // Glowing magma back stripes
                    for (int i = -1; i <= 1; i++) {
                        torusXZPx(pose, vc, 0f, -0.4f, i * 1.6f, 2.15f, 0.18f, 10, 5, 1, 1, 255, 140, 28, 255, FULL_BRIGHT);
                    }
                });
                renderQuadLegs(ps, col, rt, light, swing, 1.75f, -3.0f, 2.7f, -2.9f, 0.78f, 3.8f);
                ps.pushPose();
                trPx(ps, 0f, -0.8f, -4.4f);
                rotThree(ps, 0f, tailWag, 0f);
                col.submitCustomGeometry(ps, em, (pose, vc) ->
                        splinePx(pose, vc, new float[][]{{0f, 0f, 0f, 0.62f}, {0f, 1.0f, -2.5f, 0.50f}, {0f, 3.1f, -3.8f, 0.32f}}, 6, 1, 1, 80, 24, 18, 255, 160, 40, 255, FULL_BRIGHT)
                );
                ps.popPose();
            }
            case "comp-death-hound" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Gaunt spectral Hellhound with long wolf snout & swept ears
                    ellPx(pose, vc, 0f, -1.2f, 0.0f, 2.0f, 1.95f, 4.4f, 8, 12, 2, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 1.0f, 4.8f, 1.95f, 1.75f, 2.2f, 8, 10, 1, 0, 255, 255, 255, 255, light);
                    splinePx(pose, vc, new float[][]{{0f, 0.6f, 6.2f, 1.15f}, {0f, 0.45f, 8.6f, 0.52f}}, 7, 3, 1, 255, 255, 255, 200, 220, 240, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{{s * 1.15f, 2.2f, 4.4f, 0.62f}, {s * 1.45f, 4.4f, 3.3f, 0.12f}}, 5, 1, 0, 255, 255, 255, 34, 211, 238, 255, light);
                    }
                });
                col.submitCustomGeometry(ps, em, (pose, vc) -> {
                    for (int s = -1; s <= 1; s += 2) {
                        ellPx(pose, vc, s * 0.85f, 1.4f, 6.55f, 0.46f, 0.32f, 0.22f, 5, 6, 1, 1, 60, 245, 255, 255, FULL_BRIGHT);
                    }
                    // Glowing cyan spectral ribs + wispy flame tail
                    for (int i = -1; i <= 1; i++) {
                        torusXZPx(pose, vc, 0f, -1.1f, i * 1.55f, 1.95f, 0.19f, 10, 5, 1, 1, 56, 225, 255, 255, FULL_BRIGHT);
                    }
                    splinePx(pose, vc, new float[][]{{0f, -0.4f, -4.0f, 0.58f}, {0f, 1.2f, -6.2f, 0.42f}, {0f, 2.8f, -7.2f, 0.12f}}, 6, 1, 1, 34, 211, 238, 236, 254, 255, 255, FULL_BRIGHT);
                });
                renderQuadLegs(ps, col, rt, light, swing, 1.3f, -2.7f, 2.7f, -2.9f, 0.58f, 3.7f);
            }
            case "comp-santa-sled" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Curved golden spline sleigh runners with front spiral curls
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{
                                {s * 3.5f, -5.4f, -5.4f, 0.38f},
                                {s * 3.5f, -5.4f, 4.4f, 0.38f},
                                {s * 3.5f, -4.1f, 6.4f, 0.34f},
                                {s * 3.5f, -2.4f, 6.0f, 0.24f},
                                {s * 3.5f, -2.2f, 4.9f, 0.14f}
                        }, 6, 1, 1, 250, 204, 21, 255, 240, 150, 255, light);
                        boxPx(pose, vc, s * 3.2f, -4.4f, -2.4f, 0.45f, 2.0f, 0.5f, 1, 1, 1, 1, 1, 1, 250, 204, 21, 255, light);
                        boxPx(pose, vc, s * 3.2f, -4.4f, 2.4f, 0.45f, 2.0f, 0.5f, 1, 1, 1, 1, 1, 1, 250, 204, 21, 255, light);
                    }
                    // Flared contoured crimson sleigh hull + gold rim
                    platePx(pose, vc, 8.6f, 10.6f, 0f, -0.2f, -1.0f, 6.6f, 8.2f, 0f, 0.0f, -4.5f, 2, 0, 2, 0, 2, 0, 255, 255, 255, 255, light);
                    platePx(pose, vc, 9.0f, 11.0f, 0f, -0.2f, -0.6f, 8.6f, 10.6f, 0f, -0.2f, -1.2f, 1, 1, 1, 1, 1, 1, 250, 204, 21, 255, light);
                    // Plump burlap gift sack + colorful gift box
                    ellPx(pose, vc, 0f, 0.8f, -2.4f, 2.6f, 2.3f, 2.3f, 8, 10, 2, 1, 220, 195, 165, 255, light);
                    boxPx(pose, vc, 1.5f, 2.3f, -2.2f, 1.8f, 1.6f, 1.8f, 1, 1, 1, 1, 1, 1, 60, 220, 120, 255, light);
                    // Sculpted mini Santa rider + curved hat & white pom-pom
                    ellPx(pose, vc, 0f, 1.1f, 2.0f, 2.1f, 2.1f, 1.7f, 7, 10, 2, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 3.8f, 2.0f, 1.55f, 1.55f, 1.55f, 8, 10, 0, 0, 255, 255, 255, 255, light);
                    torusXZPx(pose, vc, 0f, 4.9f, 2.0f, 1.48f, 0.34f, 12, 6, 3, 1, 255, 255, 255, 255, light);
                    splinePx(pose, vc, new float[][]{{0f, 5.0f, 2.0f, 1.35f}, {0f, 6.8f, 1.4f, 0.65f}, {0f, 6.4f, 0.1f, 0.18f}}, 7, 2, 0, 255, 255, 255, 220, 38, 38, 255, light);
                    ellPx(pose, vc, 0f, 6.3f, -0.1f, 0.45f, 0.45f, 0.45f, 6, 6, 3, 1, 255, 255, 255, 255, light);
                });
            }
            case "comp-snow-owl" -> {
                float flap = (float) Math.sin(t * 7.2) * 28.0f;
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Plump feathered ellipsoid body & rounded owl head + ear tufts + hooked beak
                    ellPx(pose, vc, 0f, 0.0f, 0f, 2.45f, 3.1f, 2.25f, 8, 12, 3, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 3.8f, 0.15f, 2.25f, 1.95f, 2.1f, 8, 12, 1, 0, 255, 255, 255, 255, light);
                    boxPx(pose, vc, 0f, 3.85f, 1.95f, 3.4f, 2.2f, 0.55f, 0, 0, 1, 0, 1, 0, 255, 255, 255, 255, light);
                    splinePx(pose, vc, new float[][]{{0f, 3.6f, 2.15f, 0.52f}, {0f, 3.1f, 3.0f, 0.12f}}, 5, 1, 1, 250, 204, 21, 217, 119, 6, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{{s * 1.4f, 5.2f, 0.2f, 0.48f}, {s * 2.1f, 6.4f, -0.3f, 0.10f}}, 5, 3, 0, 255, 255, 255, 180, 200, 220, 255, light);
                    }
                });
                // Sculpted 3-feather flapping wings (NOT thick slabs!)
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    trPx(ps, s * 2.2f, 1.4f, -0.1f);
                    rotThree(ps, 0f, s > 0 ? 0f : 180f, s * (16f + flap));
                    col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                        for (int fi = 0; fi < 3; fi++) {
                            drawTileFeatherBlade(pose, vc, (6.2f - fi * 1.0f) * PX, (2.2f - fi * 0.25f) * PX,
                                    -0.5f * PX, (-0.3f - fi * 0.7f) * PX, 2, 1, 255, 255, 255, 255, light);
                        }
                    });
                    ps.popPose();
                }
            }
            case "comp-mini-me" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Chibi Obsidian Knight with tapered cuirass, mini cape & rounded helmet
                    platePx(pose, vc, 4.4f, 2.8f, 0f, 0f, 2.8f, 3.6f, 2.4f, 0f, 0f, -2.5f, 2, 0, 3, 0, 0, 1, 255, 255, 255, 255, light);
                    platePx(pose, vc, 3.6f, 0.45f, 0f, -1.6f, 2.4f, 4.8f, 0.55f, 0f, -2.8f, -4.5f, 2, 1, 2, 1, 2, 1, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, 5.2f, 0f, 2.5f, 2.4f, 2.5f, 8, 12, 1, 0, 255, 255, 255, 255, light);
                    boxPx(pose, vc, 0f, 5.1f, 2.25f, 3.9f, 3.4f, 0.5f, 0, 0, 1, 0, 1, 0, 255, 255, 255, 255, light);
                });
                // Floating spiked amethyst crown
                col.submitCustomGeometry(ps, em, (pose, vc) -> {
                    torusXZPx(pose, vc, 0f, 7.6f, 0f, 2.1f, 0.25f, 12, 6, 1, 1, 255, 225, 110, 255, FULL_BRIGHT);
                    for (int i = 0; i < 4; i++) {
                        double a = i * Math.PI * 0.5;
                        crystalPx(pose, vc, (float) Math.cos(a) * 2.1f, 8.3f, (float) Math.sin(a) * 2.1f, 0.45f, 0.75f, 4, 1, 1, 210, 145, 255, 255, FULL_BRIGHT);
                    }
                });
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    trPx(ps, s * 2.9f, 1.8f, 0f);
                    rotThree(ps, s * swing, 0f, 0f);
                    final int side = s;
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            splinePx(pose, vc, new float[][]{{0f, 0f, 0f, 0.72f}, {0f, -4.0f, 0f, 0.68f}}, 6, 0, 1, 255, 255, 255, 220, 200, 255, 255, light)
                    );
                    if (side < 0) {
                        // Mini glowing amethyst sword in right hand!
                        col.submitCustomGeometry(ps, em, (pose, vc) ->
                                platePx(pose, vc, 0.3f, 0.9f, 0f, 2.2f, -3.8f, 0.1f, 0.2f, 0f, 5.4f, -3.6f, 1, 1, 1, 1, 1, 1, 224, 150, 255, 255, FULL_BRIGHT)
                        );
                    }
                    ps.popPose();
                    ps.pushPose();
                    trPx(ps, s * 1.1f, -2.5f, 0f);
                    rotThree(ps, -s * swing, 0f, 0f);
                    col.submitCustomGeometry(ps, rt, (pose, vc) ->
                            splinePx(pose, vc, new float[][]{{0f, 0f, 0f, 0.74f}, {0f, -3.8f, 0f, 0.68f}}, 6, 3, 1, 255, 255, 255, 210, 200, 240, 255, light)
                    );
                    ps.popPose();
                }
            }
            case "comp-black-spider" -> {
                col.submitCustomGeometry(ps, rt, (pose, vc) -> {
                    // Bulbous rounded 3D abdomen (crimson hourglass!) + cephalothorax + curved fangs
                    ellPx(pose, vc, 0f, -2.2f, -2.6f, 3.1f, 2.5f, 3.4f, 9, 12, 3, 0, 255, 255, 255, 255, light);
                    ellPx(pose, vc, 0f, -2.5f, 1.9f, 2.0f, 1.65f, 2.0f, 8, 10, 1, 0, 255, 255, 255, 255, light);
                    for (int s = -1; s <= 1; s += 2) {
                        splinePx(pose, vc, new float[][]{{s * 0.65f, -2.9f, 3.6f, 0.34f}, {s * 0.45f, -3.8f, 4.3f, 0.08f}}, 5, 1, 1, 255, 255, 255, 220, 40, 40, 255, light);
                    }
                    // 8 true 2-joint arched articulated spline arachnid legs!
                    for (int s = -1; s <= 1; s += 2) {
                        for (int li = 0; li < 4; li++) {
                            float lz = 2.0f - li * 1.4f;
                            float lift = (float) Math.sin(t * 10.0 + li * 1.5 + (s > 0 ? Math.PI : 0)) * 0.65f;
                            float spreadZ = (li - 1.5f) * -1.35f;
                            splinePx(pose, vc, new float[][]{
                                    {s * 1.5f, -2.4f, lz, 0.42f},
                                    {s * 4.4f, -0.5f + lift * 0.6f, lz + spreadZ * 0.65f, 0.30f},
                                    {s * 6.5f, -5.6f + Math.max(0f, lift), lz + spreadZ * 1.3f, 0.12f}
                            }, 6, 3, 1, 255, 255, 255, 200, 180, 210, 255, light);
                        }
                    }
                });
                // 6 glowing ruby eyes clustered on cephalothorax front
                col.submitCustomGeometry(ps, em, (pose, vc) -> {
                    float[][] eyes = {{-0.9f, -2.0f, 3.65f}, {-0.38f, -1.9f, 3.8f}, {0.38f, -1.9f, 3.8f}, {0.9f, -2.0f, 3.65f}, {-0.65f, -2.55f, 3.72f}, {0.65f, -2.55f, 3.72f}};
                    for (float[] e : eyes) {
                        ellPx(pose, vc, e[0], e[1], e[2], 0.25f, 0.25f, 0.22f, 5, 5, 1, 1, 255, 50, 50, 255, FULL_BRIGHT);
                    }
                });
            }
            default -> {}
        }

        ps.popPose();
    }

    private static void renderQuadLegs(PoseStack ps, SubmitNodeCollector col, RenderType rt, int light, float swing, float xOff, float zBack, float zFront, float yTop, float rad, float len) {
        float[][] legs = {{-xOff, zFront}, {xOff, zFront}, {-xOff, zBack}, {xOff, zBack}};
        for (int i = 0; i < legs.length; i++) {
            float dir = (i == 0 || i == 3) ? 1f : -1f;
            ps.pushPose();
            trPx(ps, legs[i][0], yTop, legs[i][1]);
            rotThree(ps, swing * dir, 0f, 0f);
            col.submitCustomGeometry(ps, rt, (pose, vc) ->
                    splinePx(pose, vc, new float[][]{{0f, 0f, 0f, rad * 1.15f}, {0f, -len, 0.1f, rad * 0.92f}}, 6, 3, 1, 255, 255, 255, 200, 200, 220, 255, light)
            );
            ps.popPose();
        }
    }
}
