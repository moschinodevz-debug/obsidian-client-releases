package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.IrisBridge;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.tags.ItemTags;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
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

    private static final long SLASH_DURATION_MS = 310L;
    private static final long SHOCKWAVE_DURATION_MS = 650L;

    private static final class SwordSlashArc {
        final double x, y, z;
        final float yaw, pitch, roll;
        final String style;
        final long startMs;

        SwordSlashArc(double x, double y, double z, float yaw, float pitch, float roll, String style, long startMs) {
            this.x = x; this.y = y; this.z = z;
            this.yaw = yaw; this.pitch = pitch; this.roll = roll;
            this.style = style; this.startMs = startMs;
        }
    }

    private static final class LandingShockwave {
        final double x, y, z;
        final float intensity;
        final long startMs;

        LandingShockwave(double x, double y, double z, float intensity, long startMs) {
            this.x = x; this.y = y; this.z = z;
            this.intensity = intensity; this.startMs = startMs;
        }
    }

    private static final List<SwordSlashArc> ACTIVE_SLASHES = new ArrayList<>();
    private static final List<LandingShockwave> ACTIVE_SHOCKWAVES = new ArrayList<>();
    private static final Map<Integer, Boolean> PREV_SWINGING = new ConcurrentHashMap<>();
    private static final Map<Integer, Integer> SLASH_SEQUENCE = new ConcurrentHashMap<>();
    private static final Map<Integer, Double> PREV_FALL_DIST = new ConcurrentHashMap<>();
    private static final Map<Integer, Long> LAST_COMBAT_MS = new ConcurrentHashMap<>();
    private static volatile long lastWorldFxTickMs = 0L;

    private ObsidianWorldFxRenderer() {}

    public static void tick() {
        long nowCheck = System.currentTimeMillis();
        if (nowCheck - lastWorldFxTickMs < 40L) return;
        lastWorldFxTickMs = nowCheck;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null || mc.player == null) {
            TRAILS.clear();
            ENGAGED_TARGETS.clear();
            PREV_SWINGING.clear();
            PREV_FALL_DIST.clear();
            LAST_COMBAT_MS.clear();
            synchronized (ACTIVE_KILLS) { ACTIVE_KILLS.clear(); }
            synchronized (ACTIVE_SLASHES) { ACTIVE_SLASHES.clear(); }
            synchronized (ACTIVE_SHOCKWAVES) { ACTIVE_SHOCKWAVES.clear(); }
            return;
        }

        long now = System.currentTimeMillis();

        // Track 3D Sword Slashes & Reactive Fall/Combat states for all players
        for (Player p : mc.level.players()) {
            if (p == null || p.isSpectator()) continue;
            int id = p.getId();

            // 1a. Detect melee weapon swing start for 3D Sword Slash
            if (ObsidianHudConfig.isSword3dSlashEnabled()) {
                boolean nowSwinging = p.isSwinging();
                boolean prevSw = Boolean.TRUE.equals(PREV_SWINGING.get(id));
                if (nowSwinging && !prevSw && isSlashWeapon(p.getMainHandItem())) {
                    boolean firstPersonSelf = (p == mc.player && mc.options != null && mc.options.getCameraType().isFirstPerson());
                    if (!firstPersonSelf || ObsidianHudConfig.isSwordSlashFirstPerson()) {
                        Vec3 look = p.getLookAngle();
                        double fwd = firstPersonSelf ? 1.05 : 0.82;
                        double sx = p.getX() + look.x * fwd;
                        double sy = p.getEyeY() - 0.16 + look.y * fwd * 0.72;
                        double sz = p.getZ() + look.z * fwd;
                        int seq = SLASH_SEQUENCE.merge(id, 1, Integer::sum);
                        float[] rolls = { 34.0f, -36.0f, 12.0f };
                        float roll = rolls[seq % rolls.length];
                        synchronized (ACTIVE_SLASHES) {
                            if (ACTIVE_SLASHES.size() >= 10) ACTIVE_SLASHES.remove(0);
                            ACTIVE_SLASHES.add(new SwordSlashArc(
                                    sx, sy, sz, p.getYRot(), p.getXRot(), roll,
                                    ObsidianHudConfig.getSwordSlashStyle(), now
                            ));
                        }
                    }
                }
                PREV_SWINGING.put(id, nowSwinging);
            }

            // 1b. Track Fall Aura & Landing Shockwave
            if (ObsidianHudConfig.isReactiveAurasEnabled()
                    && !com.obsidian.social.combat.ObsidianCombatOptimizer.shouldSuppressAuras()) {
                double prevFall = PREV_FALL_DIST.getOrDefault(id, 0.0);
                double curFall = p.fallDistance;
                if (p.onGround()) {
                    if (prevFall > 3.2 && ObsidianHudConfig.isReactiveLandingShockwave()) {
                        float scale = (float) Math.min(2.2, 0.8 + (prevFall - 3.0) * 0.14);
                        synchronized (ACTIVE_SHOCKWAVES) {
                            if (ACTIVE_SHOCKWAVES.size() >= 6) ACTIVE_SHOCKWAVES.remove(0);
                            ACTIVE_SHOCKWAVES.add(new LandingShockwave(p.getX(), p.getY() + 0.04, p.getZ(), scale, now));
                        }
                    }
                    PREV_FALL_DIST.put(id, 0.0);
                } else {
                    PREV_FALL_DIST.put(id, Math.max(prevFall, curFall));
                }

                if (p.hurtTime > 0 || (p == mc.player && p.isSwinging() && mc.hitResult instanceof EntityHitResult)) {
                    LAST_COMBAT_MS.put(id, now);
                }
            }
        }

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
        if (com.obsidian.social.combat.ObsidianCombatOptimizer.shouldSuppressKillEffects()) {
            ENGAGED_TARGETS.clear();
            return;
        }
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
        if (IrisBridge.isRenderingShadowPass()) return;

        boolean hasTrails = !TRAILS.isEmpty();
        boolean hasKills;
        synchronized (ACTIVE_KILLS) {
            hasKills = !ACTIVE_KILLS.isEmpty()
                    && !com.obsidian.social.combat.ObsidianCombatOptimizer.shouldSuppressKillEffects();
        }
        boolean hasSlashes;
        synchronized (ACTIVE_SLASHES) {
            hasSlashes = !ACTIVE_SLASHES.isEmpty();
        }
        boolean hasShockwaves;
        synchronized (ACTIVE_SHOCKWAVES) {
            hasShockwaves = !ACTIVE_SHOCKWAVES.isEmpty()
                    && !com.obsidian.social.combat.ObsidianCombatOptimizer.shouldSuppressAuras();
        }
        boolean mayHaveReactiveAuras = ObsidianHudConfig.isReactiveAurasEnabled()
                && !com.obsidian.social.combat.ObsidianCombatOptimizer.shouldSuppressAuras()
                && (ObsidianHudConfig.isReactiveFallAura()
                || (ObsidianHudConfig.isReactiveCombatAura() && !LAST_COMBAT_MS.isEmpty()));
        if (!hasTrails && !hasKills && !hasSlashes && !hasShockwaves && !mayHaveReactiveAuras) {
            return;
        }

        Vec3 cam = levelState.cameraRenderState.pos;
        if (cam == null) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null) return;
        long now = System.currentTimeMillis();

        RenderType ribbonType = null;
        RenderType crystalType = null;

        // 1. Render Liquid Ribbon Trails (Scia a Nastro)
        if (hasTrails) {
            ribbonType = RenderTypes.entityTranslucentEmissive(TEX_WHITE);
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
        }

        // 2. Render Reactive Kill FX bursts
        final List<KillBurst> bursts;
        if (hasKills) {
            synchronized (ACTIVE_KILLS) {
                ACTIVE_KILLS.removeIf(b -> now - b.startMs >= KILL_DURATION_MS);
                bursts = ACTIVE_KILLS.isEmpty() ? null : new ArrayList<>(ACTIVE_KILLS);
            }
        } else {
            bursts = null;
        }

        if (bursts != null) {
            if (ribbonType == null) ribbonType = RenderTypes.entityTranslucentEmissive(TEX_WHITE);
            crystalType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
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

        // 3. Render 3D Sword Slashes & Sparks
        if (hasSlashes && ObsidianHudConfig.isSword3dSlashEnabled()) {
            if (ribbonType == null) ribbonType = RenderTypes.entityTranslucentEmissive(TEX_WHITE);
            if (crystalType == null) crystalType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
            renderSwordSlashes(ps, col, cam, ribbonType, crystalType, now);
        }

        // 4. Render Reactive Auras (Free-Fall Slipstream, Combat Runes & Landing Shockwaves)
        if (hasShockwaves || mayHaveReactiveAuras) {
            if (ribbonType == null) ribbonType = RenderTypes.entityTranslucentEmissive(TEX_WHITE);
            if (crystalType == null) crystalType = RenderTypes.entityTranslucentEmissive(TEX_CRYSTAL);
            renderReactiveAurasAndShockwaves(ps, col, mc, cam, ribbonType, crystalType, now);
        }
    }

    private static boolean isSlashWeapon(ItemStack stack) {
        if (stack == null || stack.isEmpty()) return false;
        if (stack.is(ItemTags.SWORDS) || stack.is(ItemTags.AXES) || stack.is(Items.TRIDENT) || stack.is(Items.MACE)) {
            return true;
        }
        String p = BuiltInRegistries.ITEM.getKey(stack.getItem()).getPath();
        return p.contains("sword") || p.contains("axe") || p.contains("blade") || p.contains("katana");
    }

    private static void renderSwordSlashes(
            PoseStack ps, SubmitNodeCollector col, Vec3 cam,
            RenderType ribbonType, RenderType crystalType, long now
    ) {
        if (!ObsidianHudConfig.isSword3dSlashEnabled()) return;
        List<SwordSlashArc> slashes;
        synchronized (ACTIVE_SLASHES) {
            ACTIVE_SLASHES.removeIf(s -> now - s.startMs >= SLASH_DURATION_MS);
            if (ACTIVE_SLASHES.isEmpty()) return;
            slashes = new ArrayList<>(ACTIVE_SLASHES);
        }

        for (SwordSlashArc arc : slashes) {
            float t = Math.max(0f, Math.min(1f, (now - arc.startMs) / (float) SLASH_DURATION_MS));
            int alpha = Math.round((1.0f - t * t) * 245);
            if (alpha <= 8) continue;

            int[] cols = resolveSlashPalette(arc.style);
            ps.pushPose();
            ps.translate((float) (arc.x - cam.x), (float) (arc.y - cam.y), (float) (arc.z - cam.z));
            ps.rotate(Axis.YP.rotationDegrees(-arc.yaw));
            ps.rotate(Axis.XP.rotationDegrees(arc.pitch));
            ps.rotate(Axis.ZP.rotationDegrees(arc.roll));

            col.submitCustomGeometry(ps, ribbonType, (pose, vc) -> {
                int segs = 16;
                float radius = 0.72f + t * 0.24f;
                float sweep = (float) Math.toRadians(135.0);
                float maxHead = Math.min(1.0f, t * 2.4f);
                for (int i = 0; i < segs; i++) {
                    float f0 = i / (float) segs;
                    float f1 = (i + 1) / (float) segs;
                    if (f0 > maxHead) break;
                    f1 = Math.min(f1, maxHead);

                    float a0 = -sweep * 0.5f + f0 * sweep;
                    float a1 = -sweep * 0.5f + f1 * sweep;
                    float w0 = (float) Math.sin(f0 * Math.PI) * 0.22f * (1f - t * 0.35f);
                    float w1 = (float) Math.sin(f1 * Math.PI) * 0.22f * (1f - t * 0.35f);

                    float c0 = (float) Math.sin(a0), s0 = (float) Math.cos(a0);
                    float c1 = (float) Math.sin(a1), s1 = (float) Math.cos(a1);

                    // Outer luminous crescent ribbon
                    quadDoubleSided(pose, vc,
                            c0 * (radius - w0), 0f, s0 * (radius - w0), f0, 0f,
                            c0 * (radius + w0 * 0.6f), 0f, s0 * (radius + w0 * 0.6f), f0, 1f,
                            c1 * (radius + w1 * 0.6f), 0f, s1 * (radius + w1 * 0.6f), f1, 1f,
                            c1 * (radius - w1), 0f, s1 * (radius - w1), f1, 0f,
                            cols[0], cols[1], cols[2], alpha, FULL_BRIGHT);
                    // Hot white-violet inner core streak
                    quadDoubleSided(pose, vc,
                            c0 * (radius - w0 * 0.35f), 0.01f, s0 * (radius - w0 * 0.35f), f0, 0f,
                            c0 * (radius + w0 * 0.15f), 0.01f, s0 * (radius + w0 * 0.15f), f0, 1f,
                            c1 * (radius + w1 * 0.15f), 0.01f, s1 * (radius + w1 * 0.15f), f1, 1f,
                            c1 * (radius - w1 * 0.35f), 0.01f, s1 * (radius - w1 * 0.35f), f1, 0f,
                            cols[3], cols[4], cols[5], Math.min(255, alpha + 20), FULL_BRIGHT);
                }
            });

            // 5 flying diamond sparks outward along the slash
            col.submitCustomGeometry(ps, crystalType, (pose, vc) -> {
                for (int sp = 0; sp < 5; sp++) {
                    double ang = Math.toRadians(-52.0 + sp * 26.0);
                    float rad = 0.78f + t * (0.45f + (sp % 2) * 0.25f);
                    float sy = (sp % 2 == 0 ? 0.06f : -0.05f) * (1f + t);
                    drawDiamondCrystal(pose, vc,
                            (float) Math.sin(ang) * rad, sy, (float) Math.cos(ang) * rad,
                            0.032f, 0.075f, 4, cols[3], cols[4], cols[5], alpha, FULL_BRIGHT);
                }
            });
            ps.popPose();
        }
    }

    private static int[] resolveSlashPalette(String style) {
        if ("cyber".equals(style)) return new int[]{6, 182, 212, 224, 242, 254};
        if ("crimson".equals(style)) return new int[]{225, 29, 72, 253, 186, 116};
        return new int[]{147, 51, 234, 233, 213, 255};
    }

    private static void renderReactiveAurasAndShockwaves(
            PoseStack ps, SubmitNodeCollector col, Minecraft mc, Vec3 cam,
            RenderType ribbonType, RenderType crystalType, long now
    ) {
        if (!ObsidianHudConfig.isReactiveAurasEnabled()) return;

        // 4a. Per-player active reactive Fall & Combat Auras
        for (Player p : mc.level.players()) {
            if (p == null || p.isInvisible() || p.isSpectator()) continue;
            if (mc.player == p && mc.options != null && mc.options.getCameraType().isFirstPerson()) continue;
            if (p.distanceToSqr(cam.x, cam.y, cam.z) > 40.0 * 40.0) continue;

            boolean isFalling = ObsidianHudConfig.isReactiveFallAura()
                    && !p.onGround()
                    && (p.fallDistance > 2.6f || p.getDeltaMovement().y < -0.55);
            long lastCombat = LAST_COMBAT_MS.getOrDefault(p.getId(), 0L);
            boolean inCombat = ObsidianHudConfig.isReactiveCombatAura() && (now - lastCombat) < 4200L;

            if (!isFalling && !inCombat) continue;

            ps.pushPose();
            ps.translate((float) (p.getX() - cam.x), (float) (p.getY() - cam.y), (float) (p.getZ() - cam.z));

            if (isFalling) {
                col.submitCustomGeometry(ps, ribbonType, (pose, vc) -> {
                    for (int k = 0; k < 3; k++) {
                        float[][] helix = new float[8][4];
                        double baseA = k * (Math.PI * 2.0 / 3.0) + (now * 0.009);
                        for (int i = 0; i < 8; i++) {
                            float f = i / 7.0f;
                            double ang = baseA + f * 3.4;
                            float r = 0.72f - f * 0.14f;
                            helix[i][0] = (float) Math.cos(ang) * r;
                            helix[i][1] = f * 2.15f;
                            helix[i][2] = (float) Math.sin(ang) * r;
                            helix[i][3] = 0.036f * (1f - f * 0.45f);
                        }
                        drawSplineTube(pose, vc, helix, 5, 56, 189, 248, 210, FULL_BRIGHT);
                    }
                    drawSmoothTorus(pose, vc, 0.76f, 0.035f, 20, 6, 165, 243, 252, 185, FULL_BRIGHT);
                });
            }

            if (inCombat) {
                float fade = Math.max(0f, Math.min(1f, 1.0f - (now - lastCombat) / 4200.0f));
                int alpha = Math.round(fade * 215);
                if (alpha > 12) {
                    ps.pushPose();
                    ps.translate(0f, 0.08f, 0f);
                    ps.rotate(Axis.YP.rotationDegrees((now % 3600L) * 0.12f));
                    col.submitCustomGeometry(ps, crystalType, (pose, vc) -> {
                        drawSmoothTorus(pose, vc, 0.85f, 0.028f, 24, 6, 192, 38, 211, alpha, FULL_BRIGHT);
                        for (int b = 0; b < 4; b++) {
                            double a = b * (Math.PI * 0.5);
                            drawDiamondCrystal(pose, vc,
                                    (float) Math.cos(a) * 0.85f, 0.45f + (float) Math.sin(now * 0.007 + b) * 0.16f, (float) Math.sin(a) * 0.85f,
                                    0.055f, 0.14f, 5, 244, 63, 94, alpha, FULL_BRIGHT);
                        }
                    });
                    ps.popPose();
                }
            }
            ps.popPose();
        }

        // 4b. Landing Shockwaves
        List<LandingShockwave> waves;
        synchronized (ACTIVE_SHOCKWAVES) {
            ACTIVE_SHOCKWAVES.removeIf(w -> now - w.startMs >= SHOCKWAVE_DURATION_MS);
            if (ACTIVE_SHOCKWAVES.isEmpty()) return;
            waves = new ArrayList<>(ACTIVE_SHOCKWAVES);
        }
        for (LandingShockwave w : waves) {
            float p = Math.max(0f, Math.min(1f, (now - w.startMs) / (float) SHOCKWAVE_DURATION_MS));
            float ease = 1.0f - (float) Math.pow(1.0f - p, 2.5);
            int alpha = Math.round((1.0f - p) * 230);
            if (alpha <= 8) continue;

            ps.pushPose();
            ps.translate((float) (w.x - cam.x), (float) (w.y - cam.y), (float) (w.z - cam.z));
            ps.pushPose();
            ps.scale(0.35f + ease * 1.9f * w.intensity, 0.22f, 0.35f + ease * 1.9f * w.intensity);
            col.submitCustomGeometry(ps, crystalType, (pose, vc) ->
                    drawSmoothTorus(pose, vc, 0.9f, 0.06f, 24, 6, 168, 85, 247, alpha, FULL_BRIGHT)
            );
            ps.popPose();
            col.submitCustomGeometry(ps, crystalType, (pose, vc) -> {
                for (int i = 0; i < 8; i++) {
                    double a = i * (Math.PI * 2.0 / 8.0);
                    float r = 0.25f + ease * 1.65f * w.intensity;
                    drawDiamondCrystal(pose, vc, (float) Math.cos(a) * r, (1f - p) * 0.18f, (float) Math.sin(a) * r,
                            0.065f, 0.14f, 5, 192, 132, 252, alpha, FULL_BRIGHT);
                }
            });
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
            case "trail-sakura-petals" -> new int[]{244, (int) (114 + f * 75), (int) (182 + f * 50)};
            case "trail-lightning-arc" -> new int[]{56, (int) (189 + ((now / 40) % 2 == 0 ? 55 : 0)), 255};
            case "trail-chroma-prism" -> {
                float hue = ((now % 2400L) / 2400.0f + f * 0.55f) % 1.0f;
                int rgb = Color.HSBtoRGB(hue, 0.85f, 1.0f);
                yield new int[]{(rgb >> 16) & 0xFF, (rgb >> 8) & 0xFF, rgb & 0xFF};
            }
            default -> new int[]{(int) (147 + f * 65), (int) (51 + f * 80), 252};
        };
    }
}
