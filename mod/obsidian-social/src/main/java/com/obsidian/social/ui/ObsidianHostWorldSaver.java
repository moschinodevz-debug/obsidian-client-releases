package com.obsidian.social.ui;

import com.obsidian.social.auth.ObsidianSpSessionManager;
import net.minecraft.client.Minecraft;
import net.minecraft.client.server.IntegratedServer;

/**
 * Ensures Obsidian Host World saves both chunks and player progress reliably:
 * - Silent auto-save every 45 seconds while published
 * - Immediate flush whenever a guest joins or leaves
 * - Explicit flush on STOP HOST and Minecraft shutdown
 */
public final class ObsidianHostWorldSaver {
    private static final long AUTO_SAVE_INTERVAL_MS = 45_000L;
    private static volatile long lastAutoSaveMs = 0L;
    private static volatile int lastPublishedPlayerCount = -1;

    private ObsidianHostWorldSaver() {}

    public static void tick(Minecraft mc) {
        if (mc == null) return;
        IntegratedServer srv = mc.getSingleplayerServer();
        if (srv == null) {
            lastPublishedPlayerCount = -1;
            return;
        }
        if (mc.getCurrentServer() == null) {
            ObsidianSpSessionManager.restoreOriginalUser(mc);
        }
        if (!srv.isPublished()) {
            lastPublishedPlayerCount = -1;
            return;
        }

        int count = srv.getPlayerCount();
        long now = System.currentTimeMillis();
        if (lastAutoSaveMs == 0L) {
            lastAutoSaveMs = now;
        }

        if (lastPublishedPlayerCount >= 0 && count != lastPublishedPlayerCount) {
            // Guest joined or disconnected — save player data & world chunks immediately
            flushAsync(srv, false);
        } else if (now - lastAutoSaveMs >= AUTO_SAVE_INTERVAL_MS) {
            flushAsync(srv, false);
        }
        lastPublishedPlayerCount = count;
    }

    public static void flushAsync(IntegratedServer srv, boolean flushDisk) {
        if (srv == null) return;
        lastAutoSaveMs = System.currentTimeMillis();
        try {
            srv.execute(() -> {
                try {
                    if (srv.getPlayerList() != null) {
                        srv.getPlayerList().saveAll();
                    }
                    srv.saveEverything(true, flushDisk, false);
                } catch (Throwable ignored) {}
            });
        } catch (Throwable ignored) {}
    }

    public static void flushOnShutdown(Minecraft mc) {
        if (mc == null) return;
        IntegratedServer srv = mc.getSingleplayerServer();
        if (srv == null) return;
        try {
            srv.executeBlocking(() -> {
                try {
                    if (srv.getPlayerList() != null) {
                        srv.getPlayerList().saveAll();
                    }
                    srv.saveEverything(true, true, true);
                } catch (Throwable ignored) {}
            });
        } catch (Throwable ignored) {
            flushAsync(srv, true);
        }
    }
}
