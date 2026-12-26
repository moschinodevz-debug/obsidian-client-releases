package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import java.util.ArrayDeque;
import java.util.Deque;

public final class ObsidianInputTracker {
    private static final Deque<Long> LEFT_CLICKS = new ArrayDeque<>();
    private static final Deque<Long> RIGHT_CLICKS = new ArrayDeque<>();
    private static final long SESSION_START_MS = System.currentTimeMillis();

    private static volatile boolean leftPressed = false;
    private static volatile boolean rightPressed = false;
    private static volatile boolean sprintToggled = true;

    private static double lastX = 0.0;
    private static double lastZ = 0.0;
    private static long lastPosTimeMs = 0L;
    private static double smoothedBps = 0.0;

    private static volatile double lastReachBlocks = 0.0;
    private static volatile int comboCount = 0;
    private static volatile long lastHitMs = 0L;

    private ObsidianInputTracker() {}

    public static synchronized void onMouseButton(int button, int action) {
        long now = System.currentTimeMillis();
        boolean pressed = action == 1;
        if (button == InputConstants.MOUSE_BUTTON_LEFT) {
            leftPressed = pressed;
            if (pressed) LEFT_CLICKS.addLast(now);
        } else if (button == InputConstants.MOUSE_BUTTON_RIGHT) {
            rightPressed = pressed;
            if (pressed) RIGHT_CLICKS.addLast(now);
        }
        pruneOld(now);
    }

    private static void pruneOld(long now) {
        long cutoff = now - 1000L;
        while (!LEFT_CLICKS.isEmpty() && LEFT_CLICKS.peekFirst() < cutoff) {
            LEFT_CLICKS.removeFirst();
        }
        while (!RIGHT_CLICKS.isEmpty() && RIGHT_CLICKS.peekFirst() < cutoff) {
            RIGHT_CLICKS.removeFirst();
        }
    }

    public static synchronized int getLeftCps() {
        pruneOld(System.currentTimeMillis());
        return LEFT_CLICKS.size();
    }

    public static synchronized int getRightCps() {
        pruneOld(System.currentTimeMillis());
        return RIGHT_CLICKS.size();
    }

    public static boolean isLeftPressed() {
        return leftPressed;
    }

    public static boolean isRightPressed() {
        return rightPressed;
    }

    public static boolean isSprintToggled() {
        return sprintToggled;
    }

    public static void toggleSprint() {
        sprintToggled = !sprintToggled;
    }

    public static void onAttackEntity(Player attacker, Entity target) {
        if (attacker == null || target == null) return;
        try {
            Vec3 eye = attacker.getEyePosition();
            AABB box = target.getBoundingBox();
            double cx = Math.max(box.minX, Math.min(eye.x, box.maxX));
            double cy = Math.max(box.minY, Math.min(eye.y, box.maxY));
            double cz = Math.max(box.minZ, Math.min(eye.z, box.maxZ));
            double dist = eye.distanceTo(new Vec3(cx, cy, cz));
            if (dist >= 0.0 && dist <= 10.0) {
                lastReachBlocks = dist;
            }
            long now = System.currentTimeMillis();
            if (now - lastHitMs > 3000L) {
                comboCount = 1;
            } else {
                comboCount = Math.min(999, comboCount + 1);
            }
            lastHitMs = now;
        } catch (Throwable ignored) {}
    }

    public static void resetCombo() {
        comboCount = 0;
    }

    public static double getLastReachBlocks() {
        if (System.currentTimeMillis() - lastHitMs > 4500L) return 0.0;
        return lastReachBlocks;
    }

    public static int getComboCount() {
        if (System.currentTimeMillis() - lastHitMs > 3000L) return 0;
        return comboCount;
    }

    public static double updateAndGetBps(LocalPlayer player) {
        if (player == null) return 0.0;
        long now = System.currentTimeMillis();
        double x = player.getX();
        double z = player.getZ();

        if (lastPosTimeMs == 0L) {
            lastX = x;
            lastZ = z;
            lastPosTimeMs = now;
            return 0.0;
        }

        long dt = now - lastPosTimeMs;
        if (dt >= 50L) {
            double dx = x - lastX;
            double dz = z - lastZ;
            double dist = Math.sqrt(dx * dx + dz * dz);
            double instant = dist / (dt / 1000.0);
            if (instant > 120.0) instant = 0.0; // ignore teleports
            smoothedBps = smoothedBps * 0.65 + instant * 0.35;
            lastX = x;
            lastZ = z;
            lastPosTimeMs = now;
        }
        return smoothedBps;
    }

    public static String getSessionDurationFormatted() {
        long totalSec = Math.max(0L, (System.currentTimeMillis() - SESSION_START_MS) / 1000L);
        long h = totalSec / 3600L;
        long m = (totalSec % 3600L) / 60L;
        long s = totalSec % 60L;
        if (h > 0) {
            return String.format("%d:%02d:%02d", h, m, s);
        }
        return String.format("%02d:%02d", m, s);
    }
}
