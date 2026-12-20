package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.player.LocalPlayer;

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
