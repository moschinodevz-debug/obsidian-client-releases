package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import com.obsidian.social.ui.ObsidianUiFont;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import java.util.Collections;
import java.util.Locale;

/**
 * Fair-Play Spectator-style Free Camera controller for MC 26.x.
 *
 * Controls mirror vanilla Spectator mode:
 * - WASD flies along the 3D look vector (or horizontal plane if configured)
 * - Space / Left Shift ascends / descends vertically
 * - Sprint / Left Ctrl boosts speed 2.0x
 * - Mouse Scroll Wheel adjusts flight speed (0.15x - 4.0x); Middle-Click resets to 1.0x
 * - Smooth exponential inertia glide
 *
 * Non-Cheat / Fair-Play guarantees:
 * - Zero C2S packet tampering: LocalPlayer simply receives empty input and stays stationary.
 * - Solid block collision (0.48^3 AABB via Entity.collideBoundingBox) prevents wall/cave X-Ray.
 * - Distance tether (max 48m on public Survival/Adventure servers; 160m in SP/Creative).
 * - Remote block/entity interactions blocked while active.
 * - Instant auto-exit if the real player takes damage, dies, or changes dimension.
 */
public final class ObsidianFreecamController {
    private static final double HALF_EXTENT = 0.24;
    private static final float MIN_SCROLL_MULT = 0.15f;
    private static final float MAX_SCROLL_MULT = 4.0f;
    private static final double BASE_FLY_BLOCKS_PER_SEC = 11.0;

    private static volatile boolean active = false;
    private static double camX = 0.0;
    private static double camY = 0.0;
    private static double camZ = 0.0;
    private static double velX = 0.0;
    private static double velY = 0.0;
    private static double velZ = 0.0;
    private static volatile float camYaw = 0.0f;
    private static volatile float camPitch = 0.0f;
    private static volatile float scrollSpeedMultiplier = 1.0f;

    private static float anchorHealth = 20.0f;
    private static ClientLevel anchorLevel = null;
    private static boolean savedSmartCull = true;
    private static boolean smartCullOverridden = false;
    private static long lastFrameNs = 0L;

    private ObsidianFreecamController() {}

    public static boolean isActive() {
        return active;
    }

    public static double getCameraX() {
        return camX;
    }

    public static double getCameraY() {
        return camY;
    }

    public static double getCameraZ() {
        return camZ;
    }

    public static float getCameraYaw() {
        return camYaw;
    }

    public static float getCameraPitch() {
        return camPitch;
    }

    public static float getScrollSpeedMultiplier() {
        return scrollSpeedMultiplier;
    }

    /**
     * Fair-Play rules (solid wall collision, 48m max radius, mandatory exit on damage)
     * are ALWAYS enforced on remote Multiplayer servers unless the player is already
     * in Creative or Spectator mode.
     */
    public static boolean isFairPlayEnforced(Minecraft mc) {
        if (mc == null || mc.player == null) return true;
        if (mc.isLocalServer()) return false;
        return !mc.player.isCreative() && !mc.player.isSpectator();
    }

    public static boolean isEffectiveNoclip(Minecraft mc) {
        return !isFairPlayEnforced(mc) && ObsidianHudConfig.isFreecamSpNoclip();
    }

    public static double getEffectiveMaxDistance(Minecraft mc) {
        if (isFairPlayEnforced(mc)) {
            return Math.min(48.0, ObsidianHudConfig.getFreecamMaxDistance());
        }
        return 160.0;
    }

    public static void toggle(Minecraft mc) {
        if (active) {
            deactivate(mc, null);
        } else {
            activate(mc);
        }
    }

    public static void activate(Minecraft mc) {
        if (!ObsidianHudConfig.isFreecamEnabled()) return;
        if (mc == null || mc.player == null || mc.level == null) return;
        if (!mc.player.isAlive()) return;

        Vec3 eye = mc.player.getEyePosition();
        camX = eye.x;
        camY = eye.y;
        camZ = eye.z;
        velX = 0.0;
        velY = 0.0;
        velZ = 0.0;
        camYaw = mc.player.getYRot();
        camPitch = mc.player.getXRot();
        scrollSpeedMultiplier = 1.0f;
        anchorHealth = mc.player.getHealth();
        anchorLevel = mc.level;
        lastFrameNs = System.nanoTime();
        active = true;

        syncSmartCull(mc);
        playClickSound(mc, 1.15f);
        String hk = ObsidianHudConfig.getFreecamHotkey();
        ObsidianDynamicIsland.pushQuickNotice(
                "FREE CAMERA",
                "ATTIVA [" + hk + "] - Rotellina: Velocita",
                0x38BDF8,
                2400L
        );
    }

    public static void deactivate(Minecraft mc, String reasonNotice) {
        boolean wasActive = active;
        active = false;
        velX = 0.0;
        velY = 0.0;
        velZ = 0.0;
        anchorLevel = null;

        if (smartCullOverridden && mc != null) {
            mc.smartCull = savedSmartCull;
            smartCullOverridden = false;
        } else if (mc == null) {
            smartCullOverridden = false;
        }

        if (wasActive && mc != null && mc.player != null) {
            playClickSound(mc, 0.90f);
            String msg = (reasonNotice != null && !reasonNotice.isBlank())
                    ? reasonNotice
                    : "DISATTIVATA [" + ObsidianHudConfig.getFreecamHotkey() + "]";
            int accent = (reasonNotice != null && !reasonNotice.isBlank()) ? 0xEF4444 : 0x94A3B8;
            ObsidianDynamicIsland.pushQuickNotice("FREE CAMERA", msg, accent, 2400L);
        }
    }

    public static void tick(Minecraft mc) {
        if (!active) return;
        checkSafety(mc);
    }

    private static boolean checkSafety(Minecraft mc) {
        if (!active) return false;
        if (mc == null || mc.player == null || mc.level == null
                || !mc.player.isAlive()
                || mc.level != anchorLevel
                || !ObsidianHudConfig.isFreecamEnabled()) {
            deactivate(mc, null);
            return false;
        }

        float currentHealth = mc.player.getHealth();
        if (currentHealth > anchorHealth) {
            anchorHealth = currentHealth;
        }
        boolean mustExitOnDamage = isFairPlayEnforced(mc) || ObsidianHudConfig.isFreecamExitOnDamage();
        if (mustExitOnDamage && (mc.player.hurtTime > 0 || currentHealth < anchorHealth - 0.05f)) {
            deactivate(mc, "USCITA AUTO (DANNO SUBITO)");
            return false;
        }

        syncSmartCull(mc);
        return true;
    }

    private static void syncSmartCull(Minecraft mc) {
        if (mc == null) return;
        boolean noclip = isEffectiveNoclip(mc);
        if (noclip && !smartCullOverridden) {
            savedSmartCull = mc.smartCull;
            mc.smartCull = false;
            smartCullOverridden = true;
        } else if (!noclip && smartCullOverridden) {
            mc.smartCull = savedSmartCull;
            smartCullOverridden = false;
        }
    }

    /**
     * Frame-rate-independent Spectator flight integration called at HEAD of Camera.update.
     */
    public static void updateFrame() {
        if (!active) return;
        Minecraft mc = Minecraft.getInstance();
        if (!checkSafety(mc)) return;

        long now = System.nanoTime();
        double dt = lastFrameNs == 0L ? 0.016 : (now - lastFrameNs) / 1_000_000_000.0;
        lastFrameNs = now;
        if (dt < 0.0005) dt = 0.0005;
        if (dt > 0.05) dt = 0.05;

        boolean acceptInput = mc.gui != null
                && mc.gui.screen() == null
                && mc.isWindowActive()
                && mc.options != null;

        double fwd = 0.0;
        double str = 0.0;
        double vert = 0.0;
        boolean sprint = false;

        if (acceptInput) {
            boolean up = mc.options.keyUp != null && mc.options.keyUp.isDown();
            boolean down = mc.options.keyDown != null && mc.options.keyDown.isDown();
            boolean left = mc.options.keyLeft != null && mc.options.keyLeft.isDown();
            boolean right = mc.options.keyRight != null && mc.options.keyRight.isDown();
            boolean jump = mc.options.keyJump != null && mc.options.keyJump.isDown();
            boolean shift = mc.options.keyShift != null && mc.options.keyShift.isDown();
            sprint = (mc.options.keySprint != null && mc.options.keySprint.isDown())
                    || InputConstants.isKeyDown(InputConstants.KEY_LCONTROL);

            fwd = (up ? 1.0 : 0.0) - (down ? 1.0 : 0.0);
            str = (left ? 1.0 : 0.0) - (right ? 1.0 : 0.0);
            vert = (jump ? 1.0 : 0.0) - (shift ? 1.0 : 0.0);
        }

        double yawRad = Math.toRadians(camYaw);
        double pitchRad = Math.toRadians(camPitch);
        double fx = -Math.sin(yawRad);
        double fz = Math.cos(yawRad);
        double lx = Math.cos(yawRad);
        double lz = Math.sin(yawRad);

        double ix;
        double iy;
        double iz;
        if (ObsidianHudConfig.isFreecamHorizontalOnly()) {
            ix = fx * fwd + lx * str;
            iy = vert;
            iz = fz * fwd + lz * str;
        } else {
            double cosP = Math.cos(pitchRad);
            double sinP = -Math.sin(pitchRad);
            ix = (fx * cosP) * fwd + lx * str;
            iy = sinP * fwd + vert;
            iz = (fz * cosP) * fwd + lz * str;
        }

        double tx = 0.0;
        double ty = 0.0;
        double tz = 0.0;
        double len = Math.sqrt(ix * ix + iy * iy + iz * iz);
        if (len > 1.0e-4) {
            double speed = BASE_FLY_BLOCKS_PER_SEC
                    * ObsidianHudConfig.getFreecamBaseSpeed()
                    * scrollSpeedMultiplier
                    * (sprint ? 2.0 : 1.0);
            double inv = speed / len;
            tx = ix * inv;
            ty = iy * inv;
            tz = iz * inv;
        }

        if (ObsidianHudConfig.isFreecamSmoothInertia()) {
            double alpha = 1.0 - Math.exp(-13.5 * dt);
            velX += (tx - velX) * alpha;
            velY += (ty - velY) * alpha;
            velZ += (tz - velZ) * alpha;
            if (Math.abs(velX) < 0.002 && tx == 0.0) velX = 0.0;
            if (Math.abs(velY) < 0.002 && ty == 0.0) velY = 0.0;
            if (Math.abs(velZ) < 0.002 && tz == 0.0) velZ = 0.0;
        } else {
            velX = tx;
            velY = ty;
            velZ = tz;
        }

        double dx = velX * dt;
        double dy = velY * dt;
        double dz = velZ * dt;

        boolean noclip = isEffectiveNoclip(mc);
        if (!noclip && (dx != 0.0 || dy != 0.0 || dz != 0.0)) {
            AABB camBox = new AABB(
                    camX - HALF_EXTENT, camY - HALF_EXTENT, camZ - HALF_EXTENT,
                    camX + HALF_EXTENT, camY + HALF_EXTENT, camZ + HALF_EXTENT
            );
            Vec3 allowed = Entity.collideBoundingBox((Entity) null, new Vec3(dx, dy, dz), camBox, mc.level, Collections.emptyList());
            if (Math.abs(allowed.x - dx) > 1.0e-5) velX = 0.0;
            if (Math.abs(allowed.y - dy) > 1.0e-5) velY = 0.0;
            if (Math.abs(allowed.z - dz) > 1.0e-5) velZ = 0.0;
            dx = allowed.x;
            dy = allowed.y;
            dz = allowed.z;
        }

        double nx = camX + dx;
        double ny = camY + dy;
        double nz = camZ + dz;

        int chunkX = ((int) Math.floor(nx)) >> 4;
        int chunkZ = ((int) Math.floor(nz)) >> 4;
        if (!mc.level.hasChunk(chunkX, chunkZ)) {
            nx = camX;
            nz = camZ;
            velX = 0.0;
            velZ = 0.0;
        }

        Vec3 anchor = mc.player.getEyePosition();
        double maxDist = getEffectiveMaxDistance(mc);
        double rx = nx - anchor.x;
        double ry = ny - anchor.y;
        double rz = nz - anchor.z;
        double distSq = rx * rx + ry * ry + rz * rz;
        if (distSq > maxDist * maxDist) {
            double dist = Math.sqrt(distSq);
            double scale = maxDist / dist;
            double cx = anchor.x + rx * scale;
            double cy = anchor.y + ry * scale;
            double cz = anchor.z + rz * scale;
            boolean ok = noclip || mc.level.noCollision(new AABB(
                    cx - HALF_EXTENT, cy - HALF_EXTENT, cz - HALF_EXTENT,
                    cx + HALF_EXTENT, cy + HALF_EXTENT, cz + HALF_EXTENT
            ));
            if (ok) {
                nx = cx;
                ny = cy;
                nz = cz;
            } else {
                nx = camX;
                ny = camY;
                nz = camZ;
            }
            // Project out outward radial velocity component
            double ux = rx / dist;
            double uy = ry / dist;
            double uz = rz / dist;
            double radial = velX * ux + velY * uy + velZ * uz;
            if (radial > 0.0) {
                velX -= radial * ux;
                velY -= radial * uy;
                velZ -= radial * uz;
            }
        }

        camX = nx;
        camY = ny;
        camZ = nz;
    }

    public static boolean handleMouseTurn(double yawDelta, double pitchDelta) {
        if (!active) return false;
        camYaw += (float) (yawDelta * 0.15);
        float pitchStep = (float) (pitchDelta * 0.15);
        if (ObsidianHudConfig.isFreecamInvertPitch()) {
            pitchStep = -pitchStep;
        }
        camPitch = Math.max(-90.0f, Math.min(90.0f, camPitch + pitchStep));
        return true;
    }

    public static boolean handleScroll(double yOffset) {
        if (!active || yOffset == 0.0) return false;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.gui == null || mc.gui.screen() != null) return false;

        float next = yOffset > 0.0
                ? scrollSpeedMultiplier * 1.15f
                : scrollSpeedMultiplier / 1.15f;
        scrollSpeedMultiplier = Math.max(MIN_SCROLL_MULT, Math.min(MAX_SCROLL_MULT, next));
        return true;
    }

    public static boolean handleMiddleClickReset() {
        if (!active) return false;
        scrollSpeedMultiplier = 1.0f;
        Minecraft mc = Minecraft.getInstance();
        if (mc != null) {
            playClickSound(mc, 1.30f);
        }
        return true;
    }

    public static void renderHudOverlay(GuiGraphicsExtractor g, Minecraft mc) {
        if (!active || g == null || mc == null || mc.player == null || mc.font == null) return;
        if (!ObsidianHudConfig.isFreecamShowHudPill()) return;

        double dist = mc.player.getEyePosition().distanceTo(new Vec3(camX, camY, camZ));
        double maxDist = getEffectiveMaxDistance(mc);
        boolean noclip = isEffectiveNoclip(mc);
        String modeBadge = noclip ? "SP NOCLIP" : "FAIR-PLAY";
        String label = String.format(
                Locale.ROOT,
                "FREE CAM [%s]  |  %.2fx  |  %.1fm / %.0fm  |  %s",
                ObsidianHudConfig.getFreecamHotkey(),
                scrollSpeedMultiplier,
                dist,
                maxDist,
                modeBadge
        );

        int pw = ObsidianUiFont.width(mc.font, label) + 26;
        int ph = 18;
        int px = (g.guiWidth() - pw) / 2;
        int py = g.guiHeight() - 58;
        int accent = noclip ? 0xAAF59E0B : 0xAA38BDF8;

        ObsidianThemeRenderer.drawSmoothPill(g, px, py, pw, ph, false, 0xCC0D0A1A);
        g.fill(px + 8, py, px + pw - 8, py + 1, accent);
        g.fill(px + 8, py + 7, px + 12, py + 11, 0xFF000000 | (noclip ? 0xF59E0B : 0x38BDF8));
        ObsidianUiFont.centered(g, mc.font, label, px + pw / 2 + 3, py + 5, 0xFFF8FAFC);
    }

    private static void playClickSound(Minecraft mc, float pitch) {
        try {
            if (mc != null && mc.getSoundManager() != null) {
                mc.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK, pitch, 0.35f));
            }
        } catch (Throwable ignored) {}
    }
}
