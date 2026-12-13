package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;

import java.awt.Color;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import static com.obsidian.social.cosmetics.ObsidianCosmeticsLayer.TEX_CRYSTAL;
import static com.obsidian.social.cosmetics.ObsidianCosmeticsLayer.TEX_WHITE;
import static com.obsidian.social.cosmetics.ObsidianMeshBuilder.*;

/**
 * World-Space Reactive VFX Engine for Obsidian Client:
 * 1) Liquid Ribbon Trails ("Scia a Nastro") trailing smoothly behind Obsidian players
 * 2) Reactive Kill Effects triggered on Player & Mob kills by the local player
 */
public final class ObsidianWorldFxRenderer {
    private static final int MAX_TRAIL_NODES = 26;
    private static final long TRAIL_MAX_AGE_MS = 780L;
    private static final long KILL_DURATION_MS = 1350L;

    private static final class TrailPoint {
        final double x, y, z;
        final long ts;

        TrailPoint(double x, double y, double z, long ts) {
            this.x = x;
            this.y = y;
            this.z = z;
            this.ts = ts;
        }
    }

    private static final class KillBurst {
        final double x, y, z;
        final String styleId;
        final long startMs;

        KillBurst(double x, double y, double z, String styleId, long startMs) {
            this.x = x;
            this.y = y;
            this.z = z;
            this.styleId = styleId;
            this.startMs = startMs;
        }
    }

    private static final Map<Integer, List<TrailPoint>> TRAILS = new ConcurrentHashMap<>();
    private static final Map<Integer, Long> ENGAGED_TARGETS = new ConcurrentHashMap<>();
    private static final List<KillBurst> ACTIVE_KILLS = new ArrayList<>();

    private ObsidianWorldFxRenderer() {}

    public static void tick() {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null || mc.player == null) {
            TRAILS.clear();
            ENGAGED_TARGETS.clear();
            synchronized (ACTIVE_KILLS) {
                ACTIVE_KILLS.clear();
            }
            return;
        }

        long now = System.currentTimeMillis();

        // 1. Sample Liquid Ribbon Trail points for every player equipping a trail
        for (Player p : mc.level.players()) {
            if (p == null || p.isInvisible() || p.isSpectator()) continue;
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(p.getScoreboardName());
            if (peer == null || peer.trailId == null || peer.trailId.isBlank()) continue;

            List<TrailPoint> pts = TRAILS.computeIfAbsent(p.getId(), k -> new ArrayList<>(MAX_TRAIL_NODES + 2));
            synchronized (pts) {
                while (!pts.isEmpty() && now - pts.get(0).ts > TRAIL_MAX_AGE_MS) {
                    pts.remove(0);
                }
                double px = p.getX();
                double py = p.getY() + 0.88;
                double pz = p.getZ();
                boolean append = pts.isEmpty();
                if (!append) {
                    TrailPoint last = pts.get(pts.size() - 1);
                    double distSq = (px - last.x) * (px - last.x) + (py - last.y) * (py - last.y) + (pz - last.z) * (pz - last.z);
                    append = distSq >= 0.0045;
                }
                if (append) {
                    pts.add(new TrailPoint(px, py, pz, now));
                    if (pts.size() > MAX_TRAIL_NODES) {
                        pts.remove(0);
                    }
                }
            }
        }

        // 2. Reactive Kill Detection for BOTH Players and Mobs
        ObsidianSocialClient.PeerInfo selfPeer = ObsidianSocialClient.getPeer(mc.player.getScoreboardName());
        String killFx = (selfPeer != null && selfPeer.killEffectId != null && !selfPeer.killEffectId.isBlank())
                ? selfPeer.killEffectId
                : null;
        if (killFx == null) {
            ENGAGED_TARGETS.clear();
            return;
        }

        boolean swingingNow = mc.player.isSwinging()
                || (mc.options != null && mc.options.keyAttack != null && mc.options.keyAttack.isDown());

        if (mc.hitResult instanceof EntityHitResult ehr && ehr.getEntity() instanceof LivingEntity hitEnt && swingingNow) {
            if (hitEnt != mc.player) {
                ENGAGED_TARGETS.put(hitEnt.getId(), now);
            }
        }

        // Track recently hurt nearby living entities (covers melee sweep, bow/crossbow/projectile, crystal kills)
        for (Entity e : mc.level.entitiesForRendering()) {
            if (e instanceof LivingEntity le && le != mc.player) {
                double dSq = mc.player.distanceToSqr(le);
                if (le.getLastHurtByMob() == mc.player || (dSq < 42.0 && swingingNow && le.hurtTime > 0)) {
                    ENGAGED_TARGETS.put(le.getId(), now);
                }
            }
        }

        Iterator<Map.Entry<Integer, Long>> it = ENGAGED_TARGETS.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<Integer, Long> entry = it.next();
            if (now - entry.getValue() > 4500L) {
                it.remove();
                continue;
            }
            Entity ent = mc.level.getEntity(entry.getKey());
            if (ent == null || (ent instanceof LivingEntity le && (le.isDeadOrDying() || le.getHealth() <= 0.0f))) {
                if (ent != null) {
                    spawnKillBurst(ent.getX(), ent.getY() + ent.getBbHeight() * 0.5, ent.getZ(), killFx, now);
                }
                it.remove();
            }
        }
    }

    private static void spawnKillBurst(double x, double y, double z, String styleId, long now) {
        synchronized (ACTIVE_KILLS) {
            if (ACTIVE_KILLS.size() >= 6) ACTIVE_KILLS.remove(0);
            ACTIVE_KILLS.add(new KillBurst(x, y, z, styleId, now));
        }
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.player != null) {
            mc.player.playSound(SoundEvents.AMETHYST_BLOCK_CHIME, 0.55f, 1.35f);
        }
    }

    public static void renderWorldFx(PoseStack ps, LevelRenderState levelState, SubmitNodeCollector col) {
        if (ps == null || levelState == null || levelState.cameraRenderState == null || col == null) return;
        Vec3 cam = levelState.cameraRenderState.pos;
        if (cam == null) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;
        long now = System.currentTimeMillis();

        // 1. Render Liquid Ribbon Trails (Scia a Nastro)
        RenderType ribbonType = RenderTypes.entityTranslucentEmissive(TEX_WHITE);
        for (Player p : mc.level.players()) {
            if (p == null || p.isInvisible() || p.isSpectator()) continue;
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(p.getScoreboardName());
            if (peer == null || peer.trailId == null || peer.trailId.isBlank()) continue;
            if (mc.player == p && mc.options != null && mc.options.getCameraType().isFirstPerson()) continue;
            if (p.distanceToSqr(cam.x, cam.y, cam.z) > 48.0 * 48.0) continue;

            List<TrailPoint> pts = TRAILS.get(p.getId());
            if (pts == null) continue;
            final List<TrailPoint> snapshot;
            synchronized (pts) {
                if (pts.size() < 2) continue;
                snapshot = new ArrayList<>(pts);
            }

            final String trailStyle = peer.trailId;
            final double camX = cam.x, camY = cam.y, camZ = cam.z;
            col.submitCustomGeometry(ps, ribbonType, (pose, vc) -> {
                int count = snapshot.size();
                for (int i = 0; i < count - 1; i++) {
                    TrailPoint a = snapshot.get(i);
                    TrailPoint b = snapshot.get(i + 1);
                    float f0 = (float) i / (count - 1);
                    float f1 = (float) (i + 1) / (count - 1);
                    float ageAlpha0 = Math.max(0.0f, 1.0f - (now - a.ts) / (float) TRAIL_MAX_AGE_MS);
                    float ageAlpha1 = Math.max(0.0f, 1.0f - (now - b.ts) / (float) TRAIL_MAX_AGE_MS);
                    float wave0 = (float) Math.sin(now * 0.008 - i * 0.55) * 0.09f;
                    float wave1 = (float) Math.sin(now * 0.008 - (i + 1) * 0.55) * 0.09f;

                    float x0 = (float) (a.x - camX), y0 = (float) (a.y - camY) + wave0, z0 = (float) (a.z - camZ);
                    float x1 = (float) (b.x - camX), y1 = (float) (b.y - camY) + wave1, z1 = (float) (b.z - camZ);

                    int[] col0 = resolveTrailColor(trailStyle, f0, now);
                    float halfH0 = 0.24f * (0.25f + f0 * 0.75f);
                    float halfH1 = 0.24f * (0.25f + f1 * 0.75f);
                    int alpha = Math.round(Math.min(ageAlpha0, ageAlpha1) * 195);
                    if (alpha < 6) continue;

                    // Outer silk ribbon
                    quadDoubleSided(pose, vc,
                            x0, y0 - halfH0, z0, f0, 0f,
                            x1, y1 - halfH1, z1, f1, 0f,
                            x1, y1 + halfH1, z1, f1, 1f,
                            x0, y0 + halfH0, z0, f0, 1f,
                            col0[0], col0[1], col0[2], alpha, FULL_BRIGHT);

                    // Luminous core filament inside ribbon
                    quadDoubleSided(pose, vc,
                            x0, y0 - halfH0 * 0.34f, z0, f0, 0f,
                            x1, y1 - halfH1 * 0.34f, z1, f1, 0f,
                            x1, y1 + halfH1 * 0.34f, z1, f1, 1f,
                            x0, y0 + halfH0 * 0.34f, z0, f0, 1f,
                            250, 245, 255, Math.min(255, alpha + 45), FULL_BRIGHT);
                }
            });
        }

        // 2. Render Reactive Kill FX bursts
        final List<KillBurst> bursts;
        synchronized (ACTIVE_KILLS) {
            ACTIVE_KILLS.removeIf(b -> now - b.startMs >= KILL_DURATION_MS);
            if (ACTIVE_KILLS.isEmpty()) return;
            bursts = new ArrayList<>(ACTIVE_KILLS);
        }

        RenderType crystalType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
        for (KillBurst kb : bursts) {
            float p = Math.max(0.0f, Math.min(1.0f, (now - kb.startMs) / (float) KILL_DURATION_MS));
            float ease = 1.0f - (float) Math.pow(1.0f - p, 3.0);
            int alpha = Math.round((1.0f - p * p) * 255);
            if (alpha <= 6) continue;

            ps.pushPose();
            ps.translate((float) (kb.x - cam.x), (float) (kb.y - cam.y), (float) (kb.z - cam.z));
            renderKillBurstGeometry(ps, col, crystalType, ribbonType, kb.styleId, p, ease, alpha);
            ps.popPose();
        }
    }

    private static void renderKillBurstGeometry(
            PoseStack ps,
            SubmitNodeCollector col,
            RenderType crystalType,
            RenderType ribbonType,
            String styleId,
            float p,
            float ease,
            int alpha
    ) {
        switch (styleId) {
            case "kill-lightning-strike" -> {
                col.submitCustomGeometry(ps, ribbonType, (pose, vc) -> {
                    float[][] bolt = new float[6][4];
                    for (int i = 0; i < 6; i++) {
                        float f = i / 5.0f;
                        bolt[i][0] = (float) Math.sin(i * 3.1 + p * 8f) * 0.32f * (1f - f * 0.5f);
                        bolt[i][1] = 8.5f * (1.0f - f) - 0.6f;
                        bolt[i][2] = (float) Math.cos(i * 2.7 + p * 8f) * 0.32f * (1f - f * 0.5f);
                        bolt[i][3] = 0.085f * (1f - p * 0.5f);
                    }
                    drawSplineTube(pose, vc, bolt, 6, 56, 189, 248, alpha, FULL_BRIGHT);
                });
                ps.pushPose();
                ps.translate(0f, -0.45f, 0f);
                ps.scale(0.6f + ease * 2.4f, 0.25f, 0.6f + ease * 2.4f);
                col.submitCustomGeometry(ps, crystalType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.85f, 0.06f, 24, 6, 34, 211, 238, alpha, FULL_BRIGHT)
                );
                ps.popPose();
            }
            case "kill-soul-ascension" -> {
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees(p * 420.0f));
                col.submitCustomGeometry(ps, ribbonType, (pose, vc) -> {
                    for (int k = 0; k < 3; k++) {
                        float[][] helix = new float[8][4];
                        double baseAng = k * (Math.PI * 2.0 / 3.0);
                        for (int i = 0; i < 8; i++) {
                            float f = i / 7.0f;
                            double a = baseAng + f * 3.8;
                            float rad = 0.9f * (1.0f - f * 0.55f);
                            helix[i][0] = (float) Math.cos(a) * rad;
                            helix[i][1] = f * 3.2f * ease - 0.5f;
                            helix[i][2] = (float) Math.sin(a) * rad;
                            helix[i][3] = 0.06f * (1f - f * 0.4f);
                        }
                        drawSplineTube(pose, vc, helix, 6, 45, 212, 191, alpha, FULL_BRIGHT);
                    }
                });
                ps.popPose();
            }
            case "kill-crimson-nova" -> {
                ps.pushPose();
                ps.scale(0.5f + ease * 2.8f, 0.3f, 0.5f + ease * 2.8f);
                col.submitCustomGeometry(ps, crystalType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.9f, 0.07f, 24, 6, 244, 63, 94, alpha, FULL_BRIGHT)
                );
                ps.popPose();
                col.submitCustomGeometry(ps, crystalType, (pose, vc) -> {
                    for (int i = 0; i < 8; i++) {
                        double a = (i * Math.PI * 2.0) / 8.0 + p * 2.4f;
                        float rad = 0.4f + ease * 2.1f;
                        drawDiamondCrystal(pose, vc,
                                (float) Math.cos(a) * rad, ease * 1.4f, (float) Math.sin(a) * rad,
                                0.14f, 0.28f, 5, 251, 146, 60, alpha, FULL_BRIGHT);
                    }
                });
            }
            case "kill-sakura-vortex" -> {
                ps.pushPose();
                ps.rotate(Axis.YP.rotationDegrees(p * 360.0f));
                col.submitCustomGeometry(ps, crystalType, (pose, vc) -> {
                    for (int i = 0; i < 12; i++) {
                        double a = (i * Math.PI * 2.0) / 12.0 + i * 0.4;
                        float h = (i / 12.0f) * 2.5f * ease - 0.3f;
                        float rad = 0.5f + (i / 12.0f) * 1.15f;
                        drawDiamondCrystal(pose, vc,
                                (float) Math.cos(a) * rad, h, (float) Math.sin(a) * rad,
                                0.12f, 0.18f, 4, 244, 114, 182, alpha, FULL_BRIGHT);
                    }
                });
                ps.popPose();
            }
            default -> {
                // kill-obsidian-shatter: explosive obsidian & amethyst crystal shards + expanding ring
                ps.pushPose();
                ps.scale(0.45f + ease * 2.3f, 0.28f, 0.45f + ease * 2.3f);
                col.submitCustomGeometry(ps, crystalType, (pose, vc) ->
                        drawSmoothTorus(pose, vc, 0.9f, 0.065f, 24, 6, 168, 85, 247, alpha, FULL_BRIGHT)
                );
                ps.popPose();
                col.submitCustomGeometry(ps, crystalType, (pose, vc) -> {
                    for (int i = 0; i < 10; i++) {
                        double a = (i * Math.PI * 2.0) / 10.0 + p * 1.8;
                        float rad = 0.3f + ease * (1.3f + (i % 3) * 0.45f);
                        float h = (float) Math.sin(p * Math.PI) * (0.9f + (i % 2) * 0.8f);
                        int r = i % 2 == 0 ? 192 : 126;
                        int g = i % 2 == 0 ? 132 : 34;
                        int b = 252;
                        drawDiamondCrystal(pose, vc,
                                (float) Math.cos(a) * rad, h, (float) Math.sin(a) * rad,
                                0.14f, 0.25f, 6, r, g, b, alpha, FULL_BRIGHT);
                    }
                });
            }
        }
    }

    private static int[] resolveTrailColor(String trailId, float f, long now) {
        return switch (trailId) {
            case "trail-aurora-cyan" -> new int[]{
                    (int) (34 + f * 120),
                    (int) (211 - f * 90),
                    245
            };
            case "trail-crimson-silk" -> new int[]{244, (int) (63 + f * 80), 94};
            case "trail-golden-solar" -> new int[]{251, (int) (191 + f * 40), 36};
            case "trail-sculk-soul" -> new int[]{20, 218, 200};
            case "trail-chroma-prism" -> {
                float hue = ((now % 2400L) / 2400.0f + f * 0.55f) % 1.0f;
                int rgb = Color.HSBtoRGB(hue, 0.85f, 1.0f);
                yield new int[]{(rgb >> 16) & 0xFF, (rgb >> 8) & 0xFF, rgb & 0xFF};
            }
            default -> new int[]{(int) (147 + f * 65), (int) (51 + f * 80), 252};
        };
    }
}
