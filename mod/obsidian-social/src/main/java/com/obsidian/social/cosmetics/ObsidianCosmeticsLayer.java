package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.player.PlayerModel;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.RenderLayerParent;
import net.minecraft.client.renderer.entity.layers.RenderLayer;
import net.minecraft.client.renderer.entity.state.AvatarRenderState;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;

/**
 * Real 3D animated cosmetics rendered directly on every Obsidian Client player in-game
 * (Wings, Halo/Crown/Horns/Ears, Bandana, Floating 3D Pets, Orbiting 3D Crystals/Aura).
 * Visible both in F5 third-person and across all connected Obsidian peers in multiplayer!
 */
public final class ObsidianCosmeticsLayer extends RenderLayer<AvatarRenderState, PlayerModel> {
    private static final Identifier WHITE_TEX = Identifier.fromNamespaceAndPath("obsidian_social", "textures/white.png");
    private static final int FULL_BRIGHT = 0x00F000F0;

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

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;

        Entity ent = mc.level.getEntity(state.id);
        if (!(ent instanceof Player player)) return;

        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(player.getScoreboardName());
        if (peer == null || !peer.hasAny3DCosmetic()) return;

        double t = System.currentTimeMillis() / 1000.0;
        RenderType solidType = RenderTypes.entityTranslucent(WHITE_TEX);
        RenderType glowType = RenderTypes.entityTranslucentEmissive(WHITE_TEX);
        PlayerModel model = this.getParentModel();

        // 1. 3D Animated Wings attached to player torso/back
        if (peer.wingsId != null && !peer.wingsId.isBlank()) {
            renderWings3D(poseStack, collector, solidType, glowType, model, lightCoords, peer.wingsId, t, player.isSprinting() || state.fallFlyingTimeInTicks > 0);
        }

        // 2. 3D Head Cosmetics (Halo, Crown, Cyber Orbit, Demon Horns, Cat Ears)
        if (peer.haloId != null && !peer.haloId.isBlank()) {
            renderHalo3D(poseStack, collector, solidType, glowType, model, lightCoords, peer.haloId, t);
        }

        // 3. 3D Bandana + trailing ribbons attached to head
        if (peer.bandanaId != null && !peer.bandanaId.isBlank()) {
            renderBandana3D(poseStack, collector, solidType, glowType, model, lightCoords, peer.bandanaId, t);
        }

        // 4. 3D Floating Companion Pet beside right shoulder
        if (peer.petId != null && !peer.petId.isBlank()) {
            renderPet3D(poseStack, collector, solidType, glowType, lightCoords, peer.petId, t);
        }

        // 5. 3D Orbiting Aura / Crystals around player body
        if (peer.auraId != null && !peer.auraId.isBlank()) {
            renderAura3D(poseStack, collector, glowType, peer.auraId, t);
        }
    }

    // =========================================================================
    // 1. 3D WINGS (5 DISTINCT STYLES WITH REAL FLAPPING)
    // =========================================================================
    private static void renderWings3D(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType solidType,
            RenderType glowType,
            PlayerModel model,
            int light,
            String wingsId,
            double t,
            boolean fastFlap
    ) {
        int primary;
        int accent;
        int alpha = 235;
        boolean cyber = false;
        boolean angel = false;

        switch (wingsId) {
            case "wings-cyber-holo" -> {
                primary = 0x0891B2;
                accent = 0x38BDF8;
                alpha = 200;
                cyber = true;
            }
            case "wings-seraphim" -> {
                primary = 0xF8FAFC;
                accent = 0xFDE047;
                angel = true;
            }
            case "wings-crystal-prism" -> {
                primary = 0xDB2777;
                accent = 0xC084FC;
                alpha = 215;
            }
            case "wings-inferno-phoenix" -> {
                primary = 0xE11D48;
                accent = 0xF59E0B;
            }
            default -> {
                // wings-obsidian-dragon
                primary = 0x4C1D95;
                accent = 0x22D3EE;
            }
        }

        float flapSpeed = fastFlap ? 7.2f : 2.8f;
        float flapDeg = (float) Math.sin(t * flapSpeed) * (fastFlap ? 26.0f : 13.0f);
        int pR = (primary >> 16) & 0xFF, pG = (primary >> 8) & 0xFF, pB = primary & 0xFF;
        int aR = (accent >> 16) & 0xFF, aG = (accent >> 8) & 0xFF, aB = accent & 0xFF;

        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            model.body.translateAndRotate(ps);
            // Attach neatly to upper back (PlayerModel body +Z is back, +Y is down)
            ps.translate(side * 0.085f, 0.16f, 0.155f);
            ps.rotate(Axis.YP.rotationDegrees(side * (26.0f + flapDeg)));
            ps.rotate(Axis.ZP.rotationDegrees(side * -8.0f));

            final int s = side;
            final boolean isCyber = cyber;
            final boolean isAngel = angel;
            final int aVal = alpha;

            // Main 3D wing structure (shaded solid/translucent panels)
            col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                if (isCyber) {
                    // 4 sleek floating segmented cyber energy blades
                    for (int i = 0; i < 4; i++) {
                        float ox = s * (0.06f + i * 0.16f);
                        float oy = -0.22f + i * 0.11f;
                        float len = 0.24f - i * 0.025f;
                        float h = 0.07f;
                        drawBox(pose, vc,
                                Math.min(ox, ox + s * len), oy, -0.018f,
                                Math.max(ox, ox + s * len), oy + h, 0.018f,
                                pR, pG, pB, aVal, light);
                    }
                } else if (isAngel) {
                    // 5 layered sweeping seraphim feathers
                    float[][] feathers = {
                            {0.02f, -0.24f, 0.62f, 0.11f},
                            {0.05f, -0.14f, 0.72f, 0.10f},
                            {0.08f, -0.03f, 0.64f, 0.10f},
                            {0.07f, 0.08f, 0.50f, 0.09f},
                            {0.05f, 0.19f, 0.34f, 0.08f}
                    };
                    for (float[] f : feathers) {
                        float xA = s * f[0];
                        float xB = s * (f[0] + f[2]);
                        drawBox(pose, vc,
                                Math.min(xA, xB), f[1], -0.022f,
                                Math.max(xA, xB), f[1] + f[3], 0.022f,
                                pR, pG, pB, 245, light);
                    }
                } else {
                    // Articulated Dragon / Prism / Phoenix 3D wing: thick upper spar + 3 swept wing membranes
                    // Upper wing arm / bone spar
                    drawBox(pose, vc,
                            Math.min(0f, s * 0.44f), -0.26f, -0.028f,
                            Math.max(0f, s * 0.44f), -0.18f, 0.028f,
                            Math.max(15, pR - 28), Math.max(10, pG - 20), Math.max(20, pB - 28), 255, light);
                    // Outer diagonal wing tip spar
                    drawBox(pose, vc,
                            Math.min(s * 0.40f, s * 0.78f), -0.34f, -0.024f,
                            Math.max(s * 0.40f, s * 0.78f), -0.24f, 0.024f,
                            Math.max(15, pR - 20), Math.max(10, pG - 15), Math.max(20, pB - 20), 255, light);
                    // Inner membrane
                    drawBox(pose, vc,
                            Math.min(s * 0.04f, s * 0.42f), -0.19f, -0.014f,
                            Math.max(s * 0.04f, s * 0.42f), 0.18f, 0.014f,
                            pR, pG, pB, aVal, light);
                    // Mid swept membrane
                    drawBox(pose, vc,
                            Math.min(s * 0.38f, s * 0.68f), -0.25f, -0.013f,
                            Math.max(s * 0.38f, s * 0.68f), 0.12f, 0.013f,
                            pR, pG, pB, aVal, light);
                    // Outer wing tip membrane
                    drawBox(pose, vc,
                            Math.min(s * 0.64f, s * 0.86f), -0.31f, -0.011f,
                            Math.max(s * 0.64f, s * 0.86f), -0.02f, 0.011f,
                            pR, pG, pB, Math.max(170, aVal - 20), light);
                }
            });

            // Glowing emissive neon accents / veins on the wings
            col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                if (isCyber) {
                    for (int i = 0; i < 4; i++) {
                        float ox = s * (0.09f + i * 0.16f);
                        float oy = -0.20f + i * 0.11f;
                        drawBox(pose, vc,
                                Math.min(ox, ox + s * 0.19f), oy, -0.021f,
                                Math.max(ox, ox + s * 0.19f), oy + 0.025f, 0.021f,
                                aR, aG, aB, 220, FULL_BRIGHT);
                    }
                } else {
                    // Glowing core energy vein + tip highlight
                    drawBox(pose, vc,
                            Math.min(s * 0.10f, s * 0.62f), -0.17f, -0.019f,
                            Math.max(s * 0.10f, s * 0.62f), -0.12f, 0.019f,
                            aR, aG, aB, 225, FULL_BRIGHT);
                    drawBox(pose, vc,
                            Math.min(s * 0.56f, s * 0.84f), -0.32f, -0.018f,
                            Math.max(s * 0.56f, s * 0.84f), -0.26f, 0.018f,
                            aR, aG, aB, 235, FULL_BRIGHT);
                }
            });

            ps.popPose();
        }
    }

    // =========================================================================
    // 2. 3D HALO / CROWN / CYBER ORBIT / DEMON HORNS / CAT EARS
    // =========================================================================
    private static void renderHalo3D(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType solidType,
            RenderType glowType,
            PlayerModel model,
            int light,
            String haloId,
            double t
    ) {
        ps.pushPose();
        model.head.translateAndRotate(ps);
        // PlayerModel head goes from y = -0.50 (top of head) to y = 0.0 (neck), width/depth = 0.50 (-0.25..+0.25)

        switch (haloId) {
            case "halo-solar-crown" -> {
                // 3D Royal Golden Crown sitting right on top of the head
                ps.translate(0.0f, -0.51f, 0.0f);
                col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                    float r = 0.275f;
                    float h = 0.095f;
                    // Base golden band (4 sides)
                    drawBox(pose, vc, -r, -h, -r, r, 0.0f, -r + 0.035f, 245, 185, 32, 255, light);
                    drawBox(pose, vc, -r, -h, r - 0.035f, r, 0.0f, r, 245, 185, 32, 255, light);
                    drawBox(pose, vc, -r, -h, -r, -r + 0.035f, 0.0f, r, 235, 170, 24, 255, light);
                    drawBox(pose, vc, r - 0.035f, -h, -r, r, 0.0f, r, 235, 170, 24, 255, light);
                    // 4 Crown spikes + 4 corner spikes
                    float[] sx = {0f, 0f, -r + 0.02f, r - 0.02f, -r + 0.02f, r - 0.02f, -r + 0.02f, r - 0.02f};
                    float[] sz = {-r + 0.02f, r - 0.02f, 0f, 0f, -r + 0.02f, -r + 0.02f, r - 0.02f, r - 0.02f};
                    for (int i = 0; i < sx.length; i++) {
                        float sh = (i < 4) ? 0.11f : 0.075f;
                        drawBox(pose, vc, sx[i] - 0.035f, -h - sh, sz[i] - 0.035f, sx[i] + 0.035f, -h, sz[i] + 0.035f, 252, 211, 77, 255, light);
                    }
                });
                // Glowing violet/cyan crown jewels
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    float r = 0.285f;
                    drawBox(pose, vc, -0.04f, -0.08f, -r - 0.01f, 0.04f, -0.02f, -r + 0.02f, 168, 85, 247, 255, FULL_BRIGHT);
                    drawBox(pose, vc, -0.04f, -0.08f, r - 0.02f, 0.04f, -0.02f, r + 0.01f, 34, 211, 238, 255, FULL_BRIGHT);
                    drawBox(pose, vc, -r - 0.01f, -0.08f, -0.04f, -r + 0.02f, -0.02f, 0.04f, 244, 63, 94, 255, FULL_BRIGHT);
                    drawBox(pose, vc, r - 0.02f, -0.08f, -0.04f, r + 0.01f, -0.02f, 0.04f, 244, 63, 94, 255, FULL_BRIGHT);
                });
            }
            case "halo-cyber-orbit" -> {
                // Tilted dual-axis spinning 3D quantum cyan orbit ring + 3 glowing nodes
                float bob = (float) Math.sin(t * 3.0) * 0.03f;
                ps.translate(0.0f, -0.66f + bob, 0.0f);
                ps.rotate(Axis.ZP.rotationDegrees(14.0f));
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 75.0) % 360.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    draw3DRing(pose, vc, 0.34f, 0.022f, 14, 6, 182, 212, 235);
                    for (int i = 0; i < 3; i++) {
                        double ang = i * (Math.PI * 2.0 / 3.0);
                        float nx = (float) Math.cos(ang) * 0.34f;
                        float nz = (float) Math.sin(ang) * 0.34f;
                        drawBox(pose, vc, nx - 0.042f, -0.042f, nz - 0.042f, nx + 0.042f, 0.042f, nz + 0.042f, 165, 243, 252, 255, FULL_BRIGHT);
                    }
                });
            }
            case "halo-demon-horns" -> {
                // Curved 3D obsidian-crimson twin demon horns with glowing tips
                ps.translate(0.0f, -0.46f, -0.08f);
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                        // Base horn segment
                        drawBox(pose, vc, s * 0.14f - 0.045f, -0.10f, -0.045f, s * 0.14f + 0.045f, 0.02f, 0.045f, 38, 12, 32, 255, light);
                        // Mid curved segment
                        drawBox(pose, vc, s * 0.21f - 0.038f, -0.20f, -0.01f, s * 0.21f + 0.038f, -0.09f, 0.065f, 127, 29, 29, 255, light);
                    });
                    col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                        // Glowing horn tip
                        drawBox(pose, vc, s * 0.25f - 0.028f, -0.30f, 0.02f, s * 0.25f + 0.028f, -0.19f, 0.08f, 244, 63, 94, 245, FULL_BRIGHT);
                    });
                }
            }
            case "halo-cat-ears" -> {
                // Cute 3D cyber neon cat ears on top of the head
                ps.translate(0.0f, -0.50f, -0.04f);
                for (int side = -1; side <= 1; side += 2) {
                    final int s = side;
                    col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                        float cx = s * 0.16f;
                        drawBox(pose, vc, cx - 0.065f, -0.12f, -0.035f, cx + 0.065f, 0.01f, 0.035f, 24, 20, 42, 255, light);
                        drawBox(pose, vc, cx - 0.042f, -0.19f, -0.028f, cx + 0.042f, -0.11f, 0.028f, 34, 26, 58, 255, light);
                    });
                    col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                        float cx = s * 0.16f;
                        drawBox(pose, vc, cx - 0.032f, -0.13f, -0.04f, cx + 0.032f, -0.02f, -0.02f, 236, 72, 153, 245, FULL_BRIGHT);
                    });
                }
            }
            default -> {
                // halo-lunar-ring: Glowing floating 3D violet neon halo ring
                float bob = (float) Math.sin(t * 2.8) * 0.032f;
                ps.translate(0.0f, -0.66f + bob, 0.0f);
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 48.0) % 360.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    draw3DRing(pose, vc, 0.29f, 0.026f, 14, 139, 92, 246, 240);
                    draw3DRing(pose, vc, 0.29f, 0.013f, 14, 224, 242, 254, 220);
                });
            }
        }

        ps.popPose();
    }

    // =========================================================================
    // 3. 3D BANDANA WITH ANIMATED TRAILING RIBBONS
    // =========================================================================
    private static void renderBandana3D(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType solidType,
            RenderType glowType,
            PlayerModel model,
            int light,
            String bandanaId,
            double t
    ) {
        int mainHex = 0x7C3AED;
        int accentHex = 0x06B6D4;
        if ("bandana-crimson".equals(bandanaId)) {
            mainHex = 0xF43F5E;
            accentHex = 0xFBBF24;
        } else if ("bandana-emerald".equals(bandanaId)) {
            mainHex = 0x10B981;
            accentHex = 0xA7F3D0;
        }
        int mR = (mainHex >> 16) & 0xFF, mG = (mainHex >> 8) & 0xFF, mB = mainHex & 0xFF;
        int aR = (accentHex >> 16) & 0xFF, aG = (accentHex >> 8) & 0xFF, aB = accentHex & 0xFF;

        ps.pushPose();
        model.head.translateAndRotate(ps);
        float sway = (float) Math.sin(t * 4.5) * 10.0f;

        col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
            float r = 0.278f;
            float y0 = -0.39f;
            float y1 = -0.30f;
            drawBox(pose, vc, -r, y0, -r, r, y1, -r + 0.025f, mR, mG, mB, 255, light);
            drawBox(pose, vc, -r, y0, r - 0.025f, r, y1, r, mR, mG, mB, 255, light);
            drawBox(pose, vc, -r, y0, -r, -r + 0.025f, y1, r, mR, mG, mB, 255, light);
            drawBox(pose, vc, r - 0.025f, y0, -r, r, y1, r, mR, mG, mB, 255, light);
            // Back knot
            drawBox(pose, vc, -0.045f, -0.38f, r, 0.045f, -0.31f, r + 0.055f, mR, mG, mB, 255, light);
        });
        col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
            // Front emblem plate
            drawBox(pose, vc, -0.06f, -0.375f, -0.292f, 0.06f, -0.315f, -0.275f, aR, aG, aB, 240, FULL_BRIGHT);
        });

        // Two fluttering 3D bandana tails behind head
        for (int side = -1; side <= 1; side += 2) {
            ps.pushPose();
            ps.translate(side * 0.03f, -0.34f, 0.295f);
            ps.rotate(Axis.XP.rotationDegrees(22.0f + sway * side));
            ps.rotate(Axis.ZP.rotationDegrees(side * 12.0f));
            col.submitCustomGeometry(ps, solidType, (pose, vc) ->
                    drawBox(pose, vc, -0.025f, 0.0f, -0.01f, 0.025f, 0.26f, 0.015f, mR, mG, mB, 245, light)
            );
            ps.popPose();
        }

        ps.popPose();
    }

    // =========================================================================
    // 4. 3D FLOATING COMPANION PETS BESIDE PLAYER SHOULDER
    // =========================================================================
    private static void renderPet3D(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType solidType,
            RenderType glowType,
            int light,
            String petId,
            double t
    ) {
        float bob = (float) Math.sin(t * 3.4) * 0.085f;
        float gentleYaw = (float) Math.sin(t * 1.4) * 14.0f;

        ps.pushPose();
        // Float smoothly beside the player's right shoulder (in model space: +Y is down, -Y is up)
        ps.translate(0.68f, -0.18f + bob, -0.08f);
        ps.rotate(Axis.YP.rotationDegrees(gentleYaw));

        switch (petId) {
            case "pet-cyber-drone" -> {
                float spin = (float) ((t * 110.0) % 360.0);
                col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                    // Main dark chassis
                    drawBox(pose, vc, -0.14f, -0.12f, -0.14f, 0.14f, 0.12f, 0.14f, 22, 26, 44, 255, light);
                    // Side thruster pods
                    drawBox(pose, vc, -0.21f, -0.05f, -0.06f, -0.14f, 0.06f, 0.06f, 40, 48, 72, 255, light);
                    drawBox(pose, vc, 0.14f, -0.05f, -0.06f, 0.21f, 0.06f, 0.06f, 40, 48, 72, 255, light);
                    // Top antenna
                    drawBox(pose, vc, -0.015f, -0.22f, -0.015f, 0.015f, -0.12f, 0.015f, 148, 163, 184, 255, light);
                });
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    // Glowing cyan visor eye on front (-Z)
                    drawBox(pose, vc, -0.09f, -0.04f, -0.155f, 0.09f, 0.04f, -0.135f, 34, 211, 238, 255, FULL_BRIGHT);
                    // Thruster glow under pods + antenna beacon
                    drawBox(pose, vc, -0.195f, 0.06f, -0.035f, -0.155f, 0.10f, 0.035f, 124, 58, 237, 235, FULL_BRIGHT);
                    drawBox(pose, vc, 0.155f, 0.06f, -0.035f, 0.195f, 0.10f, 0.035f, 124, 58, 237, 235, FULL_BRIGHT);
                    drawBox(pose, vc, -0.03f, -0.26f, -0.03f, 0.03f, -0.21f, 0.03f, 34, 211, 238, 255, FULL_BRIGHT);
                });
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees(spin));
                col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                        draw3DRing(pose, vc, 0.22f, 0.015f, 10, 6, 182, 212, 210)
                );
                ps.popPose();
            }
            case "pet-void-ghost" -> {
                // Adorable translucent glowing amethyst wisp ghost
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    drawBox(pose, vc, -0.13f, -0.15f, -0.13f, 0.13f, 0.11f, 0.13f, 192, 132, 252, 200, FULL_BRIGHT);
                    drawBox(pose, vc, -0.09f, 0.11f, -0.09f, 0.09f, 0.20f, 0.09f, 139, 92, 246, 160, FULL_BRIGHT);
                    // Little floating ghost hands
                    drawBox(pose, vc, -0.18f, -0.03f, -0.06f, -0.13f, 0.04f, 0.02f, 233, 213, 255, 200, FULL_BRIGHT);
                    drawBox(pose, vc, 0.13f, -0.03f, -0.06f, 0.18f, 0.04f, 0.02f, 233, 213, 255, 200, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                    // Cute dark eyes on front (-Z)
                    drawBox(pose, vc, -0.075f, -0.06f, -0.145f, -0.025f, 0.01f, -0.125f, 15, 10, 30, 255, FULL_BRIGHT);
                    drawBox(pose, vc, 0.025f, -0.06f, -0.145f, 0.075f, 0.01f, -0.125f, 15, 10, 30, 255, FULL_BRIGHT);
                });
            }
            case "pet-emerald-slime" -> {
                float squash = 1.0f + (float) Math.sin(t * 5.2) * 0.08f;
                ps.scale(1.0f / squash, squash, 1.0f / squash);
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    // Bright inner slime core
                    drawBox(pose, vc, -0.09f, -0.09f, -0.09f, 0.09f, 0.09f, 0.09f, 52, 211, 153, 255, FULL_BRIGHT);
                    // Outer translucent jelly cube
                    drawBox(pose, vc, -0.14f, -0.14f, -0.14f, 0.14f, 0.14f, 0.14f, 16, 185, 129, 135, FULL_BRIGHT);
                });
                col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                    drawBox(pose, vc, -0.08f, -0.05f, -0.145f, -0.03f, 0.0f, -0.125f, 6, 40, 26, 255, FULL_BRIGHT);
                    drawBox(pose, vc, 0.03f, -0.05f, -0.145f, 0.08f, 0.0f, -0.125f, 6, 40, 26, 255, FULL_BRIGHT);
                    drawBox(pose, vc, -0.025f, 0.03f, -0.145f, 0.025f, 0.06f, -0.125f, 6, 40, 26, 255, FULL_BRIGHT);
                });
            }
            case "pet-golden-bee" -> {
                float beeFlap = (float) Math.sin(t * 28.0) * 32.0f;
                col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                    // Striped gold & obsidian bee body
                    drawBox(pose, vc, -0.10f, -0.09f, -0.15f, 0.10f, 0.09f, -0.03f, 250, 204, 21, 255, light);
                    drawBox(pose, vc, -0.10f, -0.09f, -0.03f, 0.10f, 0.09f, 0.05f, 28, 22, 38, 255, light);
                    drawBox(pose, vc, -0.10f, -0.09f, 0.05f, 0.10f, 0.09f, 0.14f, 234, 179, 8, 255, light);
                    // Antennae
                    drawBox(pose, vc, -0.06f, -0.11f, -0.21f, -0.04f, -0.08f, -0.15f, 24, 20, 32, 255, light);
                    drawBox(pose, vc, 0.04f, -0.11f, -0.21f, 0.06f, -0.08f, -0.15f, 24, 20, 32, 255, light);
                });
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    // Glowing cyan cute bee eyes
                    drawBox(pose, vc, -0.09f, -0.05f, -0.16f, -0.04f, 0.02f, -0.14f, 34, 211, 238, 255, FULL_BRIGHT);
                    drawBox(pose, vc, 0.04f, -0.05f, -0.16f, 0.09f, 0.02f, -0.14f, 34, 211, 238, 255, FULL_BRIGHT);
                });
                // Fast flapping translucent wings
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.08f, -0.09f, -0.02f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * (18.0f + beeFlap)));
                    final int side = s;
                    col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                            drawBox(pose, vc, Math.min(0f, side * 0.18f), -0.01f, -0.07f, Math.max(0f, side * 0.18f), 0.01f, 0.07f, 240, 249, 255, 175, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
            }
            default -> {
                // pet-obsidian-dragon: Mini Voxel Obsidian Dragon with flapping wings & glowing cyan eyes
                float wingFlap = (float) Math.sin(t * 9.5) * 28.0f;
                col.submitCustomGeometry(ps, solidType, (pose, vc) -> {
                    // Torso
                    drawBox(pose, vc, -0.09f, -0.07f, -0.10f, 0.09f, 0.07f, 0.13f, 24, 16, 44, 255, light);
                    // Head & Snout
                    drawBox(pose, vc, -0.085f, -0.14f, -0.22f, 0.085f, -0.01f, -0.08f, 34, 20, 62, 255, light);
                    drawBox(pose, vc, -0.055f, -0.09f, -0.29f, 0.055f, -0.02f, -0.22f, 44, 26, 80, 255, light);
                    // Tail
                    drawBox(pose, vc, -0.035f, -0.03f, 0.13f, 0.035f, 0.03f, 0.27f, 24, 16, 44, 255, light);
                    // Mini horns
                    drawBox(pose, vc, -0.07f, -0.19f, -0.13f, -0.04f, -0.14f, -0.09f, 124, 58, 237, 255, light);
                    drawBox(pose, vc, 0.04f, -0.19f, -0.13f, 0.07f, -0.14f, -0.09f, 124, 58, 237, 255, light);
                });
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    // Glowing cyan dragon eyes + spine crest
                    drawBox(pose, vc, -0.088f, -0.10f, -0.21f, -0.05f, -0.06f, -0.17f, 34, 211, 238, 255, FULL_BRIGHT);
                    drawBox(pose, vc, 0.05f, -0.10f, -0.21f, 0.088f, -0.06f, -0.17f, 34, 211, 238, 255, FULL_BRIGHT);
                    drawBox(pose, vc, -0.02f, -0.10f, -0.05f, 0.02f, -0.07f, 0.11f, 168, 85, 247, 245, FULL_BRIGHT);
                });
                // Flapping dragon mini wings
                for (int s = -1; s <= 1; s += 2) {
                    ps.pushPose();
                    ps.translate(s * 0.09f, -0.05f, 0.0f);
                    ps.rotate(Axis.ZP.rotationDegrees(s * (10.0f + wingFlap)));
                    final int side = s;
                    col.submitCustomGeometry(ps, glowType, (pose, vc) ->
                            drawBox(pose, vc, Math.min(0f, side * 0.24f), -0.015f, -0.08f, Math.max(0f, side * 0.24f), 0.015f, 0.09f, 124, 58, 237, 220, FULL_BRIGHT)
                    );
                    ps.popPose();
                }
            }
        }

        ps.popPose();
    }

    // =========================================================================
    // 5. 3D ORBITING AURA / CRYSTALS AROUND PLAYER
    // =========================================================================
    private static void renderAura3D(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType glowType,
            String auraId,
            double t
    ) {
        ps.pushPose();
        // Center around player's waist/chest (model Y ~ 0.45)
        ps.translate(0.0f, 0.45f, 0.0f);

        switch (auraId) {
            case "aura-flame-ring" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 85.0) % 360.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    for (int i = 0; i < 6; i++) {
                        double a = i * (Math.PI * 2.0 / 6.0);
                        float x = (float) Math.cos(a) * 0.62f;
                        float z = (float) Math.sin(a) * 0.62f;
                        float y = (float) Math.sin(t * 4.5 + i) * 0.14f;
                        int gCol = (i % 2 == 0) ? 140 : 63;
                        drawBox(pose, vc, x - 0.045f, y - 0.045f, z - 0.045f, x + 0.045f, y + 0.045f, z + 0.045f, 245, gCol, 38, 235, FULL_BRIGHT);
                    }
                });
            }
            case "aura-galaxy-stars" -> {
                ps.rotate(Axis.ZP.rotationDegrees(18.0f));
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 65.0) % 360.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    for (int i = 0; i < 6; i++) {
                        double a = i * (Math.PI * 2.0 / 6.0);
                        float x = (float) Math.cos(a) * 0.68f;
                        float z = (float) Math.sin(a) * 0.68f;
                        boolean pink = (i % 2 == 0);
                        int r = pink ? 236 : 34, gr = pink ? 72 : 211, b = pink ? 153 : 238;
                        drawBox(pose, vc, x - 0.055f, -0.018f, z - 0.018f, x + 0.055f, 0.018f, z + 0.018f, r, gr, b, 240, FULL_BRIGHT);
                        drawBox(pose, vc, x - 0.018f, -0.055f, z - 0.018f, x + 0.018f, 0.055f, z + 0.018f, r, gr, b, 240, FULL_BRIGHT);
                    }
                });
            }
            case "aura-emerald-shield" -> {
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 45.0) % 360.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    for (int i = 0; i < 3; i++) {
                        double a = i * (Math.PI * 2.0 / 3.0);
                        float x = (float) Math.cos(a) * 0.65f;
                        float z = (float) Math.sin(a) * 0.65f;
                        float y = (float) Math.sin(t * 2.6 + i * 2.0) * 0.08f;
                        drawBox(pose, vc, x - 0.08f, y - 0.14f, z - 0.025f, x + 0.08f, y + 0.14f, z + 0.025f, 16, 185, 129, 175, FULL_BRIGHT);
                        drawBox(pose, vc, x - 0.04f, y - 0.08f, z - 0.03f, x + 0.04f, y + 0.08f, z + 0.03f, 167, 243, 208, 230, FULL_BRIGHT);
                    }
                });
            }
            default -> {
                // aura-obsidian-crystals: 4 floating 3D violet & cyan crystals orbiting smoothly
                ps.rotate(Axis.YP.rotationDegrees((float) ((t * 58.0) % 360.0)));
                col.submitCustomGeometry(ps, glowType, (pose, vc) -> {
                    for (int i = 0; i < 4; i++) {
                        double a = i * (Math.PI / 2.0);
                        float x = (float) Math.cos(a) * 0.64f;
                        float z = (float) Math.sin(a) * 0.64f;
                        float y = (float) Math.sin(t * 3.2 + i * 1.5) * 0.12f;
                        boolean cyan = (i % 2 == 1);
                        int r = cyan ? 34 : 139, gr = cyan ? 211 : 92, b = cyan ? 238 : 246;
                        // Tall crystal core + wider middle facet
                        drawBox(pose, vc, x - 0.03f, y - 0.11f, z - 0.03f, x + 0.03f, y + 0.11f, z + 0.03f, r, gr, b, 235, FULL_BRIGHT);
                        drawBox(pose, vc, x - 0.055f, y - 0.045f, z - 0.055f, x + 0.055f, y + 0.045f, z + 0.055f, r, gr, b, 200, FULL_BRIGHT);
                    }
                });
            }
        }

        ps.popPose();
    }

    // =========================================================================
    // LOW-LEVEL 3D GEOMETRY PRIMITIVES (ZERO ALLOCATIONS, DIRECTIONAL SHADING)
    // =========================================================================
    private static void draw3DRing(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float radius,
            float halfThick,
            int segments,
            int r,
            int g,
            int b,
            int a
    ) {
        for (int i = 0; i < segments; i++) {
            double a0 = (i * Math.PI * 2.0) / segments;
            double a1 = ((i + 1) * Math.PI * 2.0) / segments;
            float inR = radius - halfThick;
            float outR = radius + halfThick;

            float x0i = (float) Math.cos(a0) * inR, z0i = (float) Math.sin(a0) * inR;
            float x0o = (float) Math.cos(a0) * outR, z0o = (float) Math.sin(a0) * outR;
            float x1i = (float) Math.cos(a1) * inR, z1i = (float) Math.sin(a1) * inR;
            float x1o = (float) Math.cos(a1) * outR, z1o = (float) Math.sin(a1) * outR;

            // Top face
            quad(pose, vc, x0i, -halfThick, z0i, x0o, -halfThick, z0o, x1o, -halfThick, z1o, x1i, -halfThick, z1i, r, g, b, a, FULL_BRIGHT, 0, -1, 0);
            // Bottom face
            quad(pose, vc, x0o, halfThick, z0o, x0i, halfThick, z0i, x1i, halfThick, z1i, x1o, halfThick, z1o, r, g, b, a, FULL_BRIGHT, 0, 1, 0);
            // Outer rim
            quad(pose, vc, x0o, -halfThick, z0o, x0o, halfThick, z0o, x1o, halfThick, z1o, x1o, -halfThick, z1o, r, g, b, a, FULL_BRIGHT, 1, 0, 0);
            // Inner rim
            quad(pose, vc, x1i, -halfThick, z1i, x1i, halfThick, z1i, x0i, halfThick, z0i, x0i, -halfThick, z0i, r, g, b, a, FULL_BRIGHT, -1, 0, 0);
        }
    }

    private static void drawBox(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1,
            float x2, float y2, float z2,
            int r, int g, int b, int a,
            int light
    ) {
        int topR = Math.min(255, (int) (r * 1.08f)), topG = Math.min(255, (int) (g * 1.08f)), topB = Math.min(255, (int) (b * 1.08f));
        int sideR = (int) (r * 0.86f), sideG = (int) (g * 0.86f), sideB = (int) (b * 0.86f);
        int botR = (int) (r * 0.72f), botG = (int) (g * 0.72f), botB = (int) (b * 0.72f);

        // Front (-Z)
        quad(pose, vc, x1, y1, z1, x2, y1, z1, x2, y2, z1, x1, y2, z1, r, g, b, a, light, 0, 0, -1);
        // Back (+Z)
        quad(pose, vc, x2, y1, z2, x1, y1, z2, x1, y2, z2, x2, y2, z2, r, g, b, a, light, 0, 0, 1);
        // Top (-Y in PlayerModel space)
        quad(pose, vc, x1, y1, z2, x2, y1, z2, x2, y1, z1, x1, y1, z1, topR, topG, topB, a, light, 0, -1, 0);
        // Bottom (+Y in PlayerModel space)
        quad(pose, vc, x1, y2, z1, x2, y2, z1, x2, y2, z2, x1, y2, z2, botR, botG, botB, a, light, 0, 1, 0);
        // Left (-X)
        quad(pose, vc, x1, y1, z2, x1, y1, z1, x1, y2, z1, x1, y2, z2, sideR, sideG, sideB, a, light, -1, 0, 0);
        // Right (+X)
        quad(pose, vc, x2, y1, z1, x2, y1, z2, x2, y2, z2, x2, y2, z1, sideR, sideG, sideB, a, light, 1, 0, 0);
    }

    private static void quad(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x1, float y1, float z1,
            float x2, float y2, float z2,
            float x3, float y3, float z3,
            float x4, float y4, float z4,
            int r, int g, int b, int a,
            int light,
            float nx, float ny, float nz
    ) {
        vc.addVertex(pose, x1, y1, z1).setColor(r, g, b, a).setUv(0.0f, 0.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x2, y2, z2).setColor(r, g, b, a).setUv(1.0f, 0.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x3, y3, z3).setColor(r, g, b, a).setUv(1.0f, 1.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x4, y4, z4).setColor(r, g, b, a).setUv(0.0f, 1.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
    }
}
