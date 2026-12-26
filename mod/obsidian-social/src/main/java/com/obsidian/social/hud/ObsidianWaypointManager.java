package com.obsidian.social.hud;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.IrisBridge;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Camera;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.LevelRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.Identifier;
import net.minecraft.world.phys.Vec3;
import org.joml.Vector3fc;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Full-featured waypoint system for Obsidian Client's native minimap & fullscreen map:
 * - Persisted per world/server + dimension in config/obsidian/waypoints.json (async I/O)
 * - Automatic Last-Death waypoint creation
 * - 3D world beacon beams (shader-safe & Vulkan-safe emissive translucent quads)
 * - 2D projected HUD distance markers
 */
public final class ObsidianWaypointManager {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Identifier TEX_WHITE =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/white.png");
    private static final double MAX_BEAM_DIST_SQ = 512.0 * 512.0;

    public static final int[] PRESET_COLORS = {
            0xA855F7, // Violet
            0x06B6D4, // Cyan
            0x10B981, // Emerald
            0xF59E0B, // Gold
            0xF43F5E, // Crimson
            0xEC4899, // Pink
            0x3B82F6, // Blue
            0xF8FAFC  // White
    };

    public static final class Waypoint {
        public final String id;
        public String name;
        public String initials;
        public int x;
        public int y;
        public int z;
        public String dimension;
        public String worldKey;
        public int colorRgb;
        public boolean enabled;
        public boolean deathPoint;

        public Waypoint(
                String id, String name, String initials,
                int x, int y, int z,
                String dimension, String worldKey,
                int colorRgb, boolean enabled, boolean deathPoint
        ) {
            this.id = id;
            this.name = name;
            this.initials = initials;
            this.x = x;
            this.y = y;
            this.z = z;
            this.dimension = dimension;
            this.worldKey = worldKey;
            this.colorRgb = colorRgb & 0xFFFFFF;
            this.enabled = enabled;
            this.deathPoint = deathPoint;
        }
    }

    private static final List<Waypoint> ALL_WAYPOINTS = Collections.synchronizedList(new ArrayList<>());
    private static volatile boolean loaded = false;
    private static volatile boolean wasDead = false;
    private static volatile boolean saveScheduled = false;
    private static volatile String cachedContextKey = "";
    private static volatile List<Waypoint> cachedContextWaypoints = Collections.emptyList();
    private static volatile boolean cachedHasEnabledWaypoints = false;

    private ObsidianWaypointManager() {}

    private static void invalidateCache() {
        cachedContextKey = "";
        cachedContextWaypoints = Collections.emptyList();
        cachedHasEnabledWaypoints = false;
    }

    public static void ensureLoaded() {
        if (loaded) return;
        synchronized (ObsidianWaypointManager.class) {
            if (loaded) return;
            loaded = true;
            loadFromDisk();
        }
    }

    public static String getCurrentWorldKey(Minecraft mc) {
        if (mc == null) return "global";
        try {
            ServerData srv = mc.getCurrentServer();
            if (srv != null && srv.ip != null && !srv.ip.isBlank()) {
                return "mp:" + srv.ip.trim().toLowerCase(Locale.ROOT);
            }
            if (mc.hasSingleplayerServer() && mc.getSingleplayerServer() != null) {
                String lvl = mc.getSingleplayerServer().getWorldData().getLevelName();
                if (lvl != null && !lvl.isBlank()) {
                    return "sp:" + lvl.trim().toLowerCase(Locale.ROOT);
                }
            }
        } catch (Throwable ignored) {}
        return "local";
    }

    public static String getCurrentDimension(Minecraft mc) {
        if (mc == null || mc.level == null) return "minecraft:overworld";
        try {
            return mc.level.dimension().identifier().toString();
        } catch (Throwable ignored) {
            return "minecraft:overworld";
        }
    }

    public static List<Waypoint> getWaypointsForCurrentContext(Minecraft mc) {
        ensureLoaded();
        String wk = getCurrentWorldKey(mc);
        String dim = getCurrentDimension(mc);
        String key = wk + "|" + dim;
        if (key.equals(cachedContextKey)) {
            return cachedContextWaypoints;
        }
        List<Waypoint> out = new ArrayList<>();
        boolean anyEnabled = false;
        synchronized (ALL_WAYPOINTS) {
            for (Waypoint w : ALL_WAYPOINTS) {
                if (wk.equals(w.worldKey) && dim.equals(w.dimension)) {
                    out.add(w);
                    if (w.enabled) anyEnabled = true;
                }
            }
        }
        List<Waypoint> immutable = out.isEmpty() ? Collections.emptyList() : Collections.unmodifiableList(out);
        cachedContextWaypoints = immutable;
        cachedHasEnabledWaypoints = anyEnabled;
        cachedContextKey = key;
        return immutable;
    }

    public static Waypoint addWaypoint(Minecraft mc, String rawName, int x, int y, int z, int colorRgb, boolean deathPoint) {
        ensureLoaded();
        String wk = getCurrentWorldKey(mc);
        String dim = getCurrentDimension(mc);
        String name = (rawName == null || rawName.isBlank()) ? ("Waypoint " + (getWaypointsForCurrentContext(mc).size() + 1)) : rawName.trim();
        String initials = buildInitials(name);
        Waypoint wp = new Waypoint(
                UUID.randomUUID().toString().substring(0, 8),
                name, initials, x, y, z, dim, wk, colorRgb, true, deathPoint
        );
        synchronized (ALL_WAYPOINTS) {
            if (deathPoint) {
                ALL_WAYPOINTS.removeIf(w -> w.deathPoint && wk.equals(w.worldKey) && dim.equals(w.dimension));
            }
            ALL_WAYPOINTS.add(wp);
        }
        invalidateCache();
        scheduleSave();
        return wp;
    }

    public static void updateWaypoint(String id, String rawName, int x, int y, int z, int colorRgb) {
        if (id == null || id.isBlank()) return;
        ensureLoaded();
        synchronized (ALL_WAYPOINTS) {
            for (Waypoint w : ALL_WAYPOINTS) {
                if (w.id.equals(id)) {
                    String nextName = (rawName == null || rawName.isBlank()) ? w.name : rawName.trim();
                    w.name = nextName;
                    w.initials = buildInitials(nextName);
                    w.x = x;
                    w.y = y;
                    w.z = z;
                    w.colorRgb = colorRgb & 0xFFFFFF;
                    break;
                }
            }
        }
        invalidateCache();
        scheduleSave();
    }

    public static void copyCoordsToClipboard(Minecraft mc, String label, int x, int y, int z) {
        if (mc == null) return;
        String coords = x + " " + y + " " + z;
        try {
            if (mc.keyboardHandler != null) {
                mc.keyboardHandler.setClipboard(coords);
            }
        } catch (Throwable ignored) {}
        String safeLabel = (label == null || label.isBlank()) ? "Coordinate" : label.trim();
        ObsidianDynamicIsland.pushQuickNotice(
                "COORDINATE COPIATE",
                safeLabel + " (" + x + ", " + y + ", " + z + ")",
                0x38BDF8,
                2800L
        );
    }

    public static void shareWaypointInChat(Minecraft mc, String name, int x, int y, int z) {
        if (mc == null) return;
        String dimShort = getCurrentDimension(mc).replace("minecraft:", "").replace('_', ' ');
        String safeName = (name == null || name.isBlank()) ? "Posizione" : name.trim();
        String msg = "[Waypoint] " + safeName + ": X: " + x + ", Y: " + y + ", Z: " + z + " (" + dimShort + ")";
        try {
            if (mc.getConnection() != null) {
                mc.getConnection().sendChat(msg);
            } else if (mc.gui != null && mc.gui.hud != null && mc.gui.hud.getChat() != null) {
                mc.gui.hud.getChat().addClientSystemMessage(net.minecraft.network.chat.Component.literal(msg));
            }
        } catch (Throwable ignored) {}
        ObsidianDynamicIsland.pushQuickNotice(
                "COORDINATE INVIATE",
                safeName + " (" + x + ", " + y + ", " + z + ")",
                0x10B981,
                2400L
        );
    }

    public static void toggleWaypoint(String id) {
        ensureLoaded();
        synchronized (ALL_WAYPOINTS) {
            for (Waypoint w : ALL_WAYPOINTS) {
                if (w.id.equals(id)) {
                    w.enabled = !w.enabled;
                    break;
                }
            }
        }
        invalidateCache();
        scheduleSave();
    }

    public static void deleteWaypoint(String id) {
        ensureLoaded();
        synchronized (ALL_WAYPOINTS) {
            ALL_WAYPOINTS.removeIf(w -> w.id.equals(id));
        }
        invalidateCache();
        scheduleSave();
    }

    public static void tick(Minecraft mc) {
        ensureLoaded();
        if (mc == null || mc.player == null || mc.level == null) {
            wasDead = false;
            return;
        }
        getWaypointsForCurrentContext(mc);
        boolean isDead = mc.player.isDeadOrDying() || mc.player.getHealth() <= 0.0f;
        if (isDead && !wasDead) {
            int dx = (int) Math.floor(mc.player.getX());
            int dy = (int) Math.floor(mc.player.getY());
            int dz = (int) Math.floor(mc.player.getZ());
            addWaypoint(mc, "Morte", dx, dy, dz, 0xF43F5E, true);
            ObsidianDynamicIsland.pushQuickNotice(
                    "WAYPOINT MORTE",
                    "Salvato a " + dx + ", " + dy + ", " + dz,
                    0xF43F5E,
                    4500L
            );
        }
        wasDead = isDead;
    }

    public static void renderWorldBeams(PoseStack ps, LevelRenderState levelState, SubmitNodeCollector col) {
        if (!cachedHasEnabledWaypoints && !cachedContextKey.isEmpty()) return;
        if (!ObsidianHudConfig.isWaypointsEnabled()) return;
        if (ps == null || levelState == null || levelState.cameraRenderState == null || col == null) return;
        if (IrisBridge.isRenderingShadowPass()) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null || mc.player == null) return;
        Vec3 cam = levelState.cameraRenderState.pos;
        if (cam == null) return;

        List<Waypoint> wps = getWaypointsForCurrentContext(mc);
        if (wps.isEmpty()) return;

        double pulse = 0.5 + 0.5 * Math.sin(System.currentTimeMillis() * 0.004);
        int baseBeamAlpha = (int) Math.round(68 + pulse * 30);

        col.submitCustomGeometry(ps, RenderTypes.entityTranslucentEmissive(TEX_WHITE), (pose, vc) -> {
            for (Waypoint w : wps) {
                if (!w.enabled) continue;
                double cx = w.x + 0.5;
                double cz = w.z + 0.5;
                double dx = cx - cam.x;
                double dz = cz - cam.z;
                double distSq = dx * dx + dz * dz;
                if (distSq > MAX_BEAM_DIST_SQ) continue;

                float dist = (float) Math.sqrt(distSq);
                // Distance-aware fade so beams stay sleek & subtle when standing near your base
                float nearFade = Math.max(0.0f, Math.min(1.0f, (dist - 5.0f) / 10.0f));
                int beamAlpha = Math.round(baseBeamAlpha * nearFade);
                if (beamAlpha < 6) continue;

                float rx = (float) (cx - cam.x);
                float ry = (float) (w.y - cam.y);
                float rz = (float) (cz - cam.z);

                int r = (w.colorRgb >> 16) & 0xFF;
                int g = (w.colorRgb >> 8) & 0xFF;
                int b = w.colorRgb & 0xFF;

                float halfW = Math.max(0.12f, Math.min(0.60f, 0.12f + dist * 0.0026f));
                float beamTop = ry + 180.0f;
                float beamBot = Math.min(ry - 16.0f, (float) (mc.level.getMinY() - cam.y));

                emitBox(pose, vc, rx - halfW, beamBot, rz - halfW, rx + halfW, beamTop, rz + halfW, r, g, b, beamAlpha);
                float coreW = halfW * 0.40f;
                emitBox(pose, vc, rx - coreW, ry, rz - coreW, rx + coreW, beamTop, rz + coreW, 255, 255, 255, Math.min(170, Math.round((baseBeamAlpha + 42) * nearFade)));
                float mW = halfW * 2.0f;
                emitBox(pose, vc, rx - mW, ry + 0.4f, rz - mW, rx + mW, ry + 0.95f, rz + mW, r, g, b, Math.round(205 * nearFade));
            }
        });
    }

    public static void renderHudLabels(GuiGraphicsExtractor g, Minecraft mc) {
        if (!cachedHasEnabledWaypoints && !cachedContextKey.isEmpty()) return;
        if (!ObsidianHudConfig.isWaypointsEnabled()) return;
        if (g == null || mc == null || mc.level == null || mc.player == null || mc.gui.screen() != null) return;

        List<Waypoint> wps = getWaypointsForCurrentContext(mc);
        if (wps.isEmpty()) return;

        Font font = mc.font;
        int sw = g.guiWidth();
        int sh = g.guiHeight();
        Vec3 camPos = mc.gameRenderer.mainCamera().position();

        for (Waypoint w : wps) {
            if (!w.enabled) continue;
            Vec3 target = new Vec3(w.x + 0.5, w.y + 1.8, w.z + 0.5);
            double dist = camPos.distanceTo(target);
            if (dist < 2.0 || dist > 1500.0) continue;

            float[] proj = projectWorldToScreen(target, mc, sw, sh);
            if (proj == null) continue;

            int sx = Math.round(proj[0]);
            int sy = Math.round(proj[1]);
            if (sx < -40 || sx > sw + 40 || sy < -20 || sy > sh + 20) continue;

            String distStr = dist >= 1000.0
                    ? String.format(Locale.ROOT, "%.1fkm", dist / 1000.0)
                    : Math.round(dist) + "m";
            int nameW = font.width(w.name);
            int distW = font.width(distStr);
            int pillW = 14 + nameW + 5 + distW + 6;
            int pillH = 14;
            int px = Math.max(4, Math.min(sw - pillW - 4, sx - pillW / 2));
            int py = Math.max(18, Math.min(sh - 22, sy - 10));

            ObsidianDynamicIsland.drawSmoothRoundedPill(g, px, py, pillW, pillH, 0xCC0D1018);
            g.outline(px, py, pillW, pillH, 0x66000000 | w.colorRgb);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, px + 4.0f, py + 4.0f, 6.0f, 0xFF000000 | w.colorRgb);
            g.text(font, w.name, px + 13, py + 3, 0xFFF8FAFC, true);
            g.text(font, distStr, px + 13 + nameW + 5, py + 3, 0xFF93C5FD, true);
        }
    }

    /**
     * Shared world-to-screen projection using Camera basis vectors & vertical FOV.
     * Returns {screenX, screenY, depthZ} or null if behind the camera plane.
     */
    public static float[] projectWorldToScreen(Vec3 worldPos, Minecraft mc, int screenW, int screenH) {
        if (worldPos == null || mc == null || mc.gameRenderer == null || screenW <= 0 || screenH <= 0) return null;
        Camera cam = mc.gameRenderer.mainCamera();
        if (cam == null) return null;

        Vec3 camPos = cam.position();
        Vector3fc fwd = cam.forwardVector();
        Vector3fc up = cam.upVector();
        Vector3fc left = cam.leftVector();

        double dx = worldPos.x - camPos.x;
        double dy = worldPos.y - camPos.y;
        double dz = worldPos.z - camPos.z;

        double zCam = dx * fwd.x() + dy * fwd.y() + dz * fwd.z();
        if (zCam <= 0.15) return null;

        double xCam = -(dx * left.x() + dy * left.y() + dz * left.z());
        double yCam = dx * up.x() + dy * up.y() + dz * up.z();

        double fovDeg = 70.0;
        try {
            if (mc.options != null && mc.options.fov() != null) {
                fovDeg = mc.options.fov().get();
            }
        } catch (Throwable ignored) {}
        double halfRad = Math.toRadians(Math.max(25.0, Math.min(125.0, fovDeg)) * 0.5);
        double focal = (screenH * 0.5) / Math.tan(halfRad);

        float sx = (float) (screenW * 0.5 + (xCam / zCam) * focal);
        float sy = (float) (screenH * 0.5 - (yCam / zCam) * focal);
        return new float[]{sx, sy, (float) zCam};
    }

    private static String buildInitials(String name) {
        String clean = name.trim();
        if (clean.isEmpty()) return "W";
        String[] parts = clean.split("\\s+");
        if (parts.length >= 2) {
            return ("" + parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase(Locale.ROOT);
        }
        return clean.substring(0, Math.min(2, clean.length())).toUpperCase(Locale.ROOT);
    }

    private static Path getWaypointsPath() {
        Path gameDir;
        try {
            gameDir = Minecraft.getInstance().gameDirectory.toPath();
        } catch (Throwable t) {
            gameDir = FabricLoader.getInstance().getGameDir();
        }
        return gameDir.resolve("config").resolve("obsidian").resolve("waypoints.json");
    }

    private static void loadFromDisk() {
        try {
            Path p = getWaypointsPath();
            if (!Files.exists(p)) return;
            String raw = Files.readString(p, StandardCharsets.UTF_8);
            JsonArray arr = GSON.fromJson(raw, JsonArray.class);
            if (arr == null) return;
            synchronized (ALL_WAYPOINTS) {
                ALL_WAYPOINTS.clear();
                for (JsonElement el : arr) {
                    if (!el.isJsonObject()) continue;
                    JsonObject o = el.getAsJsonObject();
                    String id = o.has("id") ? o.get("id").getAsString() : UUID.randomUUID().toString().substring(0, 8);
                    String name = o.has("name") ? o.get("name").getAsString() : "Waypoint";
                    String init = o.has("initials") ? o.get("initials").getAsString() : buildInitials(name);
                    int x = o.has("x") ? o.get("x").getAsInt() : 0;
                    int y = o.has("y") ? o.get("y").getAsInt() : 64;
                    int z = o.has("z") ? o.get("z").getAsInt() : 0;
                    String dim = o.has("dimension") ? o.get("dimension").getAsString() : "minecraft:overworld";
                    String wk = o.has("worldKey") ? o.get("worldKey").getAsString() : "local";
                    int color = o.has("colorRgb") ? o.get("colorRgb").getAsInt() : 0xA855F7;
                    boolean en = !o.has("enabled") || o.get("enabled").getAsBoolean();
                    boolean death = o.has("deathPoint") && o.get("deathPoint").getAsBoolean();
                    ALL_WAYPOINTS.add(new Waypoint(id, name, init, x, y, z, dim, wk, color, en, death));
                }
            }
            invalidateCache();
        } catch (Throwable ignored) {}
    }

    private static void scheduleSave() {
        if (saveScheduled) return;
        saveScheduled = true;
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                Thread.sleep(150L);
                saveScheduled = false;
                JsonArray arr = new JsonArray();
                synchronized (ALL_WAYPOINTS) {
                    for (Waypoint w : ALL_WAYPOINTS) {
                        JsonObject o = new JsonObject();
                        o.addProperty("id", w.id);
                        o.addProperty("name", w.name);
                        o.addProperty("initials", w.initials);
                        o.addProperty("x", w.x);
                        o.addProperty("y", w.y);
                        o.addProperty("z", w.z);
                        o.addProperty("dimension", w.dimension);
                        o.addProperty("worldKey", w.worldKey);
                        o.addProperty("colorRgb", w.colorRgb);
                        o.addProperty("enabled", w.enabled);
                        o.addProperty("deathPoint", w.deathPoint);
                        arr.add(o);
                    }
                }
                Path p = getWaypointsPath();
                Files.createDirectories(p.getParent());
                Files.writeString(p, GSON.toJson(arr), StandardCharsets.UTF_8);
            } catch (Throwable ignored) {
                saveScheduled = false;
            }
        });
    }

    private static void emitBox(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            int r, int g, int b, int a
    ) {
        int L = 0x00F000F0;
        quad(pose, vc, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1, r, g, b, a, L, 0, 0, 1);
        quad(pose, vc, x1, y0, z0, x0, y0, z0, x0, y1, z0, x1, y1, z0, r, g, b, a, L, 0, 0, -1);
        quad(pose, vc, x0, y1, z1, x1, y1, z1, x1, y1, z0, x0, y1, z0, r, g, b, a, L, 0, 1, 0);
        quad(pose, vc, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1, r, g, b, a, L, 0, -1, 0);
        quad(pose, vc, x1, y0, z1, x1, y0, z0, x1, y1, z0, x1, y1, z1, r, g, b, a, L, 1, 0, 0);
        quad(pose, vc, x0, y0, z0, x0, y0, z1, x0, y1, z1, x0, y1, z0, r, g, b, a, L, -1, 0, 0);
    }

    private static void quad(
            PoseStack.Pose pose, VertexConsumer vc,
            float x0, float y0, float z0, float x1, float y1, float z1,
            float x2, float y2, float z2, float x3, float y3, float z3,
            int r, int g, int b, int a, int light, float nx, float ny, float nz
    ) {
        vc.addVertex(pose, x0, y0, z0).setColor(r, g, b, a).setUv(0, 0).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x1, y1, z1).setColor(r, g, b, a).setUv(1, 0).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x2, y2, z2).setColor(r, g, b, a).setUv(1, 1).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
        vc.addVertex(pose, x3, y3, z3).setColor(r, g, b, a).setUv(0, 1).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, nx, ny, nz);
    }
}
