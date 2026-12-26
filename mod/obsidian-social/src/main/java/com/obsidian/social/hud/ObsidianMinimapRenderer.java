package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.textures.FilterMode;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.multiplayer.ClientLevel;
import net.minecraft.client.player.LocalPlayer;
import net.minecraft.client.renderer.texture.TextureResources;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.animal.Animal;
import net.minecraft.world.entity.monster.Monster;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.material.MapColor;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Full-feature Obsidian native minimap (Xaero parity):
 * - Circular (anti-aliased SDF alpha mask + colored rim) & Square shapes
 * - Rotating player-facing mode or North-locked mode
 * - Enlarged hold-[Z] centered view with wider span
 * - Live waypoints (diamond markers + clamped rim pointers)
 * - Entity / Player / Obsidian-peer radar & cave mode
 * - Explored chunk tile cache shared with ObsidianFullscreenMapScreen [M]
 */
public final class ObsidianMinimapRenderer {
    public static final int GRID_SIZE = 56;
    public static final int PIXEL_STEP = 2;
    public static final int MAP_SIZE = GRID_SIZE * PIXEL_STEP; // 112px
    private static final int TEX_SIZE = 112;
    private static final int MAX_EXPLORED_CHUNKS = 1024;

    public static final class ChunkTile {
        public final int[] argb = new int[256];
        public final short[] heights = new short[256];
    }

    private static final int[] COLOR_GRID = new int[GRID_SIZE * GRID_SIZE];
    private static final int[] HEIGHTS_BUF = new int[GRID_SIZE * GRID_SIZE];
    private static final int[] BASE_COLORS_BUF = new int[GRID_SIZE * GRID_SIZE];
    private static final BlockPos.MutableBlockPos MUT_POS = new BlockPos.MutableBlockPos();
    private static volatile long lastScanMs = 0L;
    private static volatile int centerBlockX = 0;
    private static volatile int centerBlockZ = 0;
    private static volatile int blocksPerCell = 1;
    private static int scanSliceCursor = GRID_SIZE;
    private static boolean cachedUnderground = false;
    private static int cachedScanPlayerY = 64;
    private static volatile boolean enlarged = false;

    // Explored chunk cache keyed by (worldKey + dim) -> LRU chunk tiles
    private static String exploredContextKey = "";
    private static final Map<Long, ChunkTile> EXPLORED_CHUNKS =
            Collections.synchronizedMap(new LinkedHashMap<Long, ChunkTile>(256, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<Long, ChunkTile> eldest) {
                    return size() > MAX_EXPLORED_CHUNKS;
                }
            });
    private static volatile long exploredRevision = 1L;

    // Radar entity cache refreshed at 10 Hz
    private static final int RADAR_MAX = 256;
    private static final double[] RADAR_WX = new double[RADAR_MAX];
    private static final double[] RADAR_WZ = new double[RADAR_MAX];
    private static final int[] RADAR_COLOR = new int[RADAR_MAX];
    private static final boolean[] RADAR_PLAYER = new boolean[RADAR_MAX];
    private static int radarCount = 0;
    private static long lastRadarScanMs = 0L;
    private static ClientLevel lastRadarLevel = null;

    private static String cachedCoordText = "0, 64, 0";
    private static String cachedBiomeText = "";
    private static int lastCoordTextX = Integer.MIN_VALUE;
    private static int lastCoordTextY = Integer.MIN_VALUE;
    private static int lastCoordTextZ = Integer.MIN_VALUE;
    private static long lastBiomeTextMs = 0L;

    // Single 112x112 GPU texture supporting crisp double-ring Lunar circular bezel + smooth rotation
    private static final float[] VIGNETTE_MUL_LUT = new float[TEX_SIZE * TEX_SIZE];
    private static final byte[] CIRCLE_KIND_LUT = new byte[TEX_SIZE * TEX_SIZE]; // 0=out, 1=accent rim, 2=in, 3=outer dark bezel
    private static final int[] CIRCLE_BORDER_ALPHA_LUT = new int[TEX_SIZE * TEX_SIZE];

    static {
        double half = TEX_SIZE * 0.5;
        for (int py = 0; py < TEX_SIZE; py++) {
            double dy = py + 0.5 - half;
            int rowOff = py * TEX_SIZE;
            for (int px = 0; px < TEX_SIZE; px++) {
                double dx = px + 0.5 - half;
                double dist = Math.hypot(dx, dy);
                int idx = rowOff + px;
                if (dist > half) {
                    CIRCLE_KIND_LUT[idx] = 0;
                    CIRCLE_BORDER_ALPHA_LUT[idx] = 0;
                    VIGNETTE_MUL_LUT[idx] = 1.0f;
                } else if (dist >= half - 1.4) {
                    // Crisp outer obsidian bezel frame (#090B12)
                    CIRCLE_KIND_LUT[idx] = 3;
                    float cov = dist > half - 0.9 ? (float) Math.max(0.0, Math.min(1.0, half - dist)) : 1.0f;
                    CIRCLE_BORDER_ALPHA_LUT[idx] = Math.round(cov * 255.0f);
                    VIGNETTE_MUL_LUT[idx] = 1.0f;
                } else if (dist >= half - 2.9) {
                    // Inner colored accent ring
                    CIRCLE_KIND_LUT[idx] = 1;
                    CIRCLE_BORDER_ALPHA_LUT[idx] = 255;
                    VIGNETTE_MUL_LUT[idx] = 1.0f;
                } else {
                    CIRCLE_KIND_LUT[idx] = 2;
                    CIRCLE_BORDER_ALPHA_LUT[idx] = 255;
                    if (dist > half - 9.0) {
                        float t = (float) ((dist - (half - 9.0)) / 6.1);
                        VIGNETTE_MUL_LUT[idx] = Math.max(0.70f, 1.0f - t * 0.30f);
                    } else {
                        VIGNETTE_MUL_LUT[idx] = 1.0f;
                    }
                }
            }
        }
    }

    private static NativeImage minimapImage = null;
    private static TextureResources minimapTexture = null;
    private static volatile boolean minimapTextureDirty = true;
    private static boolean minimapTextureFailed = false;
    private static float lastRenderedYaw = Float.NaN;
    private static boolean lastRenderedCircle = false;
    private static int lastRenderedBorderRgb = 0;
    private static long lastTextureUploadMs = 0L;

    private ObsidianMinimapRenderer() {}

    public static void setEnlarged(boolean value) {
        enlarged = value;
    }

    public static boolean isEnlarged() {
        return enlarged;
    }

    public static int getTotalWidth() {
        return MAP_SIZE + 4;
    }

    public static int getTotalHeight(boolean showCoords) {
        return MAP_SIZE + (showCoords ? 26 : 4);
    }

    public static long getExploredRevision() {
        return exploredRevision;
    }

    public static int getExploredChunkCount() {
        return EXPLORED_CHUNKS.size();
    }

    public static ChunkTile getExploredChunk(int chunkX, int chunkZ) {
        long key = (((long) chunkX) << 32) | (chunkZ & 0xFFFFFFFFL);
        return EXPLORED_CHUNKS.get(key);
    }

    public static int sampleExploredHeight(int worldX, int worldZ, int fallbackY) {
        ChunkTile tile = getExploredChunk(worldX >> 4, worldZ >> 4);
        if (tile == null) return fallbackY;
        int idx = ((worldZ & 15) << 4) | (worldX & 15);
        int h = tile.heights[idx];
        return h != 0 ? h : fallbackY;
    }

    public static void renderEnlargedOverlay(GuiGraphicsExtractor g, Minecraft mc) {
        if (!enlarged || g == null || mc == null || mc.level == null || mc.player == null) return;
        if (mc.gui.screen() != null || !ObsidianHudConfig.isNativeMinimapActive()) return;
        ObsidianHudConfig.WidgetConfig cfg = ObsidianHudConfig.get("minimap-xaero");
        if (cfg == null) return;

        int sw = g.guiWidth();
        int sh = g.guiHeight();
        float scale = Math.min(1.85f, (Math.min(sw, sh) * 0.62f) / (MAP_SIZE + 4));
        int drawW = Math.round(getTotalWidth() * scale);
        int drawH = Math.round(getTotalHeight(cfg.minimapCoords) * scale);
        int ox = (sw - drawW) / 2;
        int oy = Math.max(20, (sh - drawH) / 2);

        g.pose().pushMatrix();
        g.pose().translate((float) ox, (float) oy);
        g.pose().scale(scale, scale);
        renderInternal(g, mc.font, mc, cfg, true);
        g.pose().popMatrix();
    }

    public static void render(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg) {
        renderInternal(g, font, mc, cfg, false);
    }

    public static void tick(Minecraft mc) {
        if (mc == null || mc.level == null || mc.player == null) return;
        if (!ObsidianHudConfig.isNativeMinimapActive()) return;
        ObsidianHudConfig.WidgetConfig cfg = ObsidianHudConfig.get("minimap-xaero");
        if (cfg == null) return;

        ClientLevel level = mc.level;
        LocalPlayer player = mc.player;
        String ctxKey = ObsidianWaypointManager.getCurrentWorldKey(mc) + "|" + ObsidianWaypointManager.getCurrentDimension(mc);
        if (!ctxKey.equals(exploredContextKey)) {
            exploredContextKey = ctxKey;
            EXPLORED_CHUNKS.clear();
            exploredRevision++;
        }

        blocksPerCell = enlarged ? 2 : (cfg.minimapZoom <= 1.25 ? 2 : 1);
        long now = System.currentTimeMillis();
        int bx = (int) Math.floor(player.getX());
        int bz = (int) Math.floor(player.getZ());
        boolean movedBlock = bx != centerBlockX || bz != centerBlockZ;
        long interval = movedBlock ? 320L : 850L;
        if (scanSliceCursor >= GRID_SIZE && now - lastScanMs > interval) {
            lastScanMs = now;
            beginIncrementalScan(level, player, cfg.minimapCaveMode);
        }
        if (scanSliceCursor < GRID_SIZE) {
            stepIncrementalScan(level, blocksPerCell, 2);
        }
        if (cfg.minimapRadar) {
            refreshRadar(level, player, blocksPerCell, now);
        }
    }

    private static void renderInternal(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg, boolean forceWide) {
        ClientLevel level = mc != null ? mc.level : null;
        LocalPlayer player = mc != null ? mc.player : null;
        boolean isCircle = "circle".equalsIgnoreCase(cfg.minimapShape);
        boolean lockNorth = cfg.minimapLockNorth;
        int borderRgb = cfg.chroma ? ObsidianHudRenderer.getChromaColor() : cfg.colorRgb;
        int borderArgb = 0xFF000000 | borderRgb;

        int boxW = getTotalWidth();
        int boxH = getTotalHeight(cfg.minimapCoords);

        if (!isCircle) {
            int bgAlpha = Math.max(150, Math.min(242, (int) (cfg.bgOpacity * 255.0)));
            g.fill(0, 0, boxW, boxH, (bgAlpha << 24) | 0x090A0F);
        }

        if (level != null && player != null) {
            long now = System.currentTimeMillis();
            if (forceWide) {
                blocksPerCell = 2;
            }

            // Compute rotation angle (when lockNorth is false, rotate so UP = player look direction)
            // Player yaw: 0=South(+Z), 90=West(-X), 180=North(-Z), 270=East(+X)
            float mapYaw = lockNorth ? 180.0f : player.getYRot();
            double rotRad = lockNorth ? 0.0 : Math.toRadians(180.0f - mapYaw);
            double cosA = lockNorth ? 1.0 : Math.cos(rotRad);
            double sinA = lockNorth ? 0.0 : Math.sin(rotRad);

            boolean rotChanged = !lockNorth && (Float.isNaN(lastRenderedYaw)
                    || (Math.abs(mapYaw - lastRenderedYaw) >= 4.0f && (now - lastTextureUploadMs) >= 100L));
            if (minimapTextureDirty || rotChanged || lastRenderedCircle != isCircle || lastRenderedBorderRgb != borderRgb) {
                rebuildMinimapTexture(isCircle, borderRgb, cosA, sinA);
                lastRenderedYaw = mapYaw;
                lastRenderedCircle = isCircle;
                lastRenderedBorderRgb = borderRgb;
                lastTextureUploadMs = now;
            }

            if (!drawMinimapTexture(g)) {
                // Simple square fallback if GPU upload ever fails
                int fallbackBg = 0xDD090A0F;
                g.fill(2, 2, 2 + MAP_SIZE, 2 + MAP_SIZE, fallbackBg);
            }

            double halfSpan = (GRID_SIZE / 2.0) * blocksPerCell;
            double mapCenterPx = 2 + MAP_SIZE / 2.0;
            double maxRadiusPx = MAP_SIZE / 2.0 - 4.0;
            double px = player.getX();
            double pz = player.getZ();

            // Waypoints inside minimap or clamped to rim
            if (cfg.minimapWaypoints) {
                List<ObsidianWaypointManager.Waypoint> wps = ObsidianWaypointManager.getWaypointsForCurrentContext(mc);
                for (ObsidianWaypointManager.Waypoint w : wps) {
                    if (!w.enabled) continue;
                    double dx = w.x + 0.5 - px;
                    double dz = w.z + 0.5 - pz;
                    double rdx = dx * cosA - dz * sinA;
                    double rdz = dx * sinA + dz * cosA;
                    double offX = (rdx / halfSpan) * (MAP_SIZE / 2.0);
                    double offY = (rdz / halfSpan) * (MAP_SIZE / 2.0);

                    if (isCircle) {
                        double d = Math.hypot(offX, offY);
                        if (d > maxRadiusPx) {
                            offX = (offX / d) * maxRadiusPx;
                            offY = (offY / d) * maxRadiusPx;
                        }
                    } else {
                        offX = Math.max(-maxRadiusPx, Math.min(maxRadiusPx, offX));
                        offY = Math.max(-maxRadiusPx, Math.min(maxRadiusPx, offY));
                    }

                    int wx = (int) Math.round(mapCenterPx + offX);
                    int wy = (int) Math.round(mapCenterPx + offY);
                    ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, wx - 4.0f, wy - 4.0f, 8.0f, 0xFF090B12);
                    ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, wx - 3.0f, wy - 3.0f, 6.0f, 0xFF000000 | w.colorRgb);
                    ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, wx - 1.0f, wy - 1.0f, 2.0f, 0xFFFFFFFF);
                    if (forceWide && w.initials != null && !w.initials.isEmpty()) {
                        g.text(font, w.initials, wx + 5, wy - 4, 0xFFFFFFFF, true);
                    }
                }
            }

            // Entity radar dots (clipped to circle or square; populated at 20 Hz by tick())
            if (cfg.minimapRadar) {
                for (int i = 0; i < radarCount; i++) {
                    double dx = RADAR_WX[i] - px;
                    double dz = RADAR_WZ[i] - pz;
                    double rdx = dx * cosA - dz * sinA;
                    double rdz = dx * sinA + dz * cosA;
                    double offX = (rdx / halfSpan) * (MAP_SIZE / 2.0);
                    double offY = (rdz / halfSpan) * (MAP_SIZE / 2.0);

                    if (isCircle) {
                        if (offX * offX + offY * offY > maxRadiusPx * maxRadiusPx) continue;
                    } else {
                        if (Math.abs(offX) > maxRadiusPx || Math.abs(offY) > maxRadiusPx) continue;
                    }

                    int dotX = (int) Math.round(mapCenterPx + offX);
                    int dotY = (int) Math.round(mapCenterPx + offY);
                    if (RADAR_PLAYER[i]) {
                        g.fill(dotX - 2, dotY - 2, dotX + 2, dotY + 2, 0xFF090A0F);
                        g.fill(dotX - 1, dotY - 1, dotX + 1, dotY + 1, RADAR_COLOR[i]);
                    } else {
                        g.fill(dotX - 1, dotY - 1, dotX + 1, dotY + 1, RADAR_COLOR[i]);
                    }
                }
            }

            // Sleek rotating Lunar-style directional chevron pointer
            int cx = 2 + MAP_SIZE / 2;
            int cy = 2 + MAP_SIZE / 2;
            double pointerAngle = lockNorth ? Math.toRadians(player.getYRot() + 90.0) : -Math.PI * 0.5;
            double pCos = Math.cos(pointerAngle);
            double pSin = Math.sin(pointerAngle);
            int tipX = cx + (int) Math.round(pCos * 5.2);
            int tipY = cy + (int) Math.round(pSin * 5.2);
            int wingLx = cx + (int) Math.round(-pCos * 3.0 - pSin * 3.2);
            int wingLy = cy + (int) Math.round(-pSin * 3.0 + pCos * 3.2);
            int wingRx = cx + (int) Math.round(-pCos * 3.0 + pSin * 3.2);
            int wingRy = cy + (int) Math.round(-pSin * 3.0 - pCos * 3.2);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, wingLx - 1.5f, wingLy - 1.5f, 3.0f, 0xFF090B12);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, wingRx - 1.5f, wingRy - 1.5f, 3.0f, 0xFF090B12);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, cx - 2.5f, cy - 2.5f, 5.0f, 0xFFFFFFFF);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, tipX - 2.0f, tipY - 2.0f, 4.0f, 0xFF090B12);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, tipX - 1.3f, tipY - 1.3f, 2.6f, 0xFF38BDF8);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, wingLx - 0.9f, wingLy - 0.9f, 1.8f, 0xFFE2E8F0);
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_CIRCLE, wingRx - 0.9f, wingRy - 0.9f, 1.8f, 0xFFE2E8F0);

            // Compass labels (rotate dynamically when lockNorth is false)
            drawCompassLabels(g, font, mapCenterPx, isCircle, cosA, sinA);
        } else {
            // Preview pattern when level is null (HUD editor)
            for (int gz = 0; gz < GRID_SIZE; gz++) {
                for (int gx = 0; gx < GRID_SIZE; gx++) {
                    int idx = gz * GRID_SIZE + gx;
                    int c = ((gx + gz) % 4 == 0) ? 0xFF2D6A3E : 0xFF367C49;
                    if (Math.abs(gx - gz) < 4) c = 0xFF2563EB;
                    COLOR_GRID[idx] = c;
                }
            }
            rebuildMinimapTexture(isCircle, borderRgb, 1.0, 0.0);
            drawMinimapTexture(g);
            drawCompassLabels(g, font, 2 + MAP_SIZE / 2.0, isCircle, 1.0, 0.0);
        }

        if (!isCircle) {
            g.outline(0, 0, boxW, boxH, borderArgb);
            g.horizontalLine(1, boxW - 2, MAP_SIZE + 2, 0x55FFFFFF);
        }

        // Modern rounded coordinates + biome pill underneath
        if (cfg.minimapCoords) {
            long nowMs = System.currentTimeMillis();
            if (player != null) {
                int bx = (int) Math.floor(player.getX());
                int by = (int) Math.floor(player.getY());
                int bz = (int) Math.floor(player.getZ());
                if (bx != lastCoordTextX || by != lastCoordTextY || bz != lastCoordTextZ) {
                    lastCoordTextX = bx;
                    lastCoordTextY = by;
                    lastCoordTextZ = bz;
                    cachedCoordText = bx + ", " + by + ", " + bz;
                }
                if (level != null && (nowMs - lastBiomeTextMs) >= 1200L) {
                    lastBiomeTextMs = nowMs;
                    try {
                        String raw = level.getBiome(bx, by, bz).getRegisteredName();
                        int colon = raw.indexOf(':');
                        String clean = (colon >= 0 ? raw.substring(colon + 1) : raw).replace('_', ' ');
                        cachedBiomeText = clean.isEmpty() ? "" : (Character.toUpperCase(clean.charAt(0)) + clean.substring(1));
                    } catch (Throwable ignored) {}
                }
            } else {
                cachedCoordText = "0, 64, 0";
                cachedBiomeText = "Plains";
            }
            int cw = font.width(cachedCoordText);
            int bw = cachedBiomeText.isEmpty() ? 0 : font.width(cachedBiomeText);
            int pillW = Math.min(boxW + 12, Math.max(cw, bw) + 14);
            int pillH = cachedBiomeText.isEmpty() ? 13 : 21;
            int pillX = (boxW - pillW) / 2;
            int pillY = MAP_SIZE + 4;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, pillX, pillY, pillW, pillH, 0xD40D1018);
            g.outline(pillX, pillY, pillW, pillH, (0x66 << 24) | borderRgb);
            g.centeredText(font, cachedCoordText, boxW / 2, pillY + 2, 0xFFF8FAFC);
            if (!cachedBiomeText.isEmpty()) {
                String bLine = ObsidianDynamicIsland.truncate(font, cachedBiomeText, pillW - 10);
                g.centeredText(font, bLine, boxW / 2, pillY + 11, 0xFF94A3B8);
            }
        }
    }

    private static void drawCompassLabels(
            GuiGraphicsExtractor g, Font font, double centerPx,
            boolean isCircle, double cosA, double sinA
    ) {
        double r = isCircle ? (MAP_SIZE / 2.0 - 1.5) : (MAP_SIZE / 2.0 - 5.0);
        double[][] dirs = {
                {0.0, -1.0},  // N
                {1.0, 0.0},   // E
                {0.0, 1.0},   // S
                {-1.0, 0.0}   // W
        };
        String[] labels = {"N", "E", "S", "W"};
        int[] cols = {0xFFF43F5E, 0xFFE2E8F0, 0xFFE2E8F0, 0xFFE2E8F0};
        for (int i = 0; i < 4; i++) {
            double rx = dirs[i][0] * cosA - dirs[i][1] * sinA;
            double ry = dirs[i][0] * sinA + dirs[i][1] * cosA;
            int lx = (int) Math.round(centerPx + rx * r) - 2;
            int ly = (int) Math.round(centerPx + ry * r) - 4;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, lx - 2, ly - 1, 10, 10, 0xE0090B12);
            g.text(font, labels[i], lx, ly, cols[i], true);
        }
    }

    private static void rebuildMinimapTexture(boolean isCircle, int borderRgb, double cosA, double sinA) {
        try {
            if (minimapImage == null || minimapImage.isClosed()) {
                minimapImage = new NativeImage(NativeImage.Format.RGBA, TEX_SIZE, TEX_SIZE, false);
            }
            double half = TEX_SIZE * 0.5;
            double invCos = cosA;
            double invSin = -sinA; // Inverse rotation to sample COLOR_GRID from screen pixels
            boolean identityRot = Math.abs(cosA - 1.0) < 1e-4 && Math.abs(sinA) < 1e-4;
            int br = (borderRgb >> 16) & 0xFF;
            int bg = (borderRgb >> 8) & 0xFF;
            int bb = borderRgb & 0xFF;
            double scaleToGrid = (double) GRID_SIZE / (double) TEX_SIZE;
            double gridHalf = GRID_SIZE * 0.5;

            for (int py = 0; py < TEX_SIZE; py++) {
                double dy = py + 0.5 - half;
                int rowOff = py * TEX_SIZE;
                for (int px = 0; px < TEX_SIZE; px++) {
                    int lutIdx = rowOff + px;
                    if (isCircle) {
                        byte kind = CIRCLE_KIND_LUT[lutIdx];
                        if (kind == 0) {
                            minimapImage.setPixel(px, py, 0x00000000);
                            continue;
                        }
                        if (kind == 3) {
                            int a = CIRCLE_BORDER_ALPHA_LUT[lutIdx];
                            minimapImage.setPixel(px, py, (a << 24) | 0x090B12);
                            continue;
                        }
                        if (kind == 1) {
                            minimapImage.setPixel(px, py, 0xFF000000 | (br << 16) | (bg << 8) | bb);
                            continue;
                        }
                    }

                    int gx;
                    int gz;
                    if (identityRot) {
                        gx = px >> 1;
                        gz = py >> 1;
                    } else {
                        double dx = px + 0.5 - half;
                        double sx = (dx * invCos - dy * invSin) * scaleToGrid + gridHalf;
                        double sy = (dx * invSin + dy * invCos) * scaleToGrid + gridHalf;
                        gx = (int) Math.floor(sx);
                        gz = (int) Math.floor(sy);
                    }
                    int col;
                    if (gx >= 0 && gx < GRID_SIZE && gz >= 0 && gz < GRID_SIZE) {
                        col = COLOR_GRID[gz * GRID_SIZE + gx];
                    } else {
                        col = 0xFF10131D;
                    }
                    // Precomputed vignette near circular rim
                    if (isCircle) {
                        float mul = VIGNETTE_MUL_LUT[lutIdx];
                        if (mul < 0.999f) {
                            int cr = Math.round(((col >> 16) & 0xFF) * mul);
                            int cg = Math.round(((col >> 8) & 0xFF) * mul);
                            int cb = Math.round((col & 0xFF) * mul);
                            col = 0xFF000000 | (cr << 16) | (cg << 8) | cb;
                        }
                    }
                    minimapImage.setPixel(px, py, col);
                }
            }
            minimapTextureDirty = false;
            if (minimapTexture == null) {
                minimapTexture = TextureResources.from2dImage(
                        () -> "obsidian_minimap_112",
                        minimapImage,
                        RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST)
                );
            } else {
                minimapImage.writeToGpuTexture(
                        RenderSystem.getDevice().createCommandEncoder(),
                        minimapTexture.texture()
                );
            }
        } catch (Throwable ignored) {
            minimapTextureFailed = true;
        }
    }

    private static boolean drawMinimapTexture(GuiGraphicsExtractor g) {
        if (minimapTextureFailed || minimapTexture == null) return false;
        try {
            g.blit(
                    minimapTexture.textureView(),
                    minimapTexture.sampler(),
                    2, 2, 2 + MAP_SIZE, 2 + MAP_SIZE,
                    0.0f, 1.0f, 0.0f, 1.0f
            );
            return true;
        } catch (Throwable ignored) {
            minimapTextureFailed = true;
            return false;
        }
    }

    private static void refreshRadar(ClientLevel level, LocalPlayer player, int step, long now) {
        if (lastRadarLevel == level && now - lastRadarScanMs < 100L) return;
        lastRadarLevel = level;
        lastRadarScanMs = now;
        int count = 0;
        double halfSpan = (GRID_SIZE / 2.0) * step + 4.0;
        double px = player.getX();
        double pz = player.getZ();
        for (Entity ent : level.entitiesForRendering()) {
            if (ent == player || count >= RADAR_MAX) continue;
            double dx = ent.getX() - px;
            double dz = ent.getZ() - pz;
            if (Math.abs(dx) > halfSpan || Math.abs(dz) > halfSpan) continue;

            boolean isPlayer = ent instanceof Player;
            int color;
            if (isPlayer) {
                Player otherPlayer = (Player) ent;
                boolean isObsidian = ObsidianSocialClient.getPeer(otherPlayer.getScoreboardName()) != null;
                color = isObsidian ? 0xFFA855F7 : 0xFF22D3EE;
            } else if (ent instanceof Monster) {
                color = 0xFFF43F5E;
            } else if (ent instanceof Animal) {
                color = 0xFF34D399;
            } else {
                continue;
            }
            RADAR_WX[count] = ent.getX();
            RADAR_WZ[count] = ent.getZ();
            RADAR_COLOR[count] = color;
            RADAR_PLAYER[count] = isPlayer;
            count++;
        }
        radarCount = count;
    }

    private static void beginIncrementalScan(ClientLevel level, LocalPlayer player, boolean caveMode) {
        centerBlockX = (int) Math.floor(player.getX());
        centerBlockZ = (int) Math.floor(player.getZ());
        cachedScanPlayerY = (int) Math.floor(player.getY());
        cachedUnderground = false;
        if (caveMode) {
            BlockPos pPos = player.blockPosition();
            cachedUnderground = !level.canSeeSky(pPos)
                    && player.getY() < level.getHeight(Heightmap.Types.WORLD_SURFACE, pPos.getX(), pPos.getZ()) - 4;
        }
        scanSliceCursor = 0;
    }

    private static void stepIncrementalScan(ClientLevel level, int step, int rowsPerFrame) {
        int half = GRID_SIZE / 2;
        int endRow = Math.min(GRID_SIZE, scanSliceCursor + rowsPerFrame);
        boolean underground = cachedUnderground;
        int playerY = cachedScanPlayerY;

        for (int gz = scanSliceCursor; gz < endRow; gz++) {
            int wz = centerBlockZ + (gz - half) * step;
            for (int gx = 0; gx < GRID_SIZE; gx++) {
                int wx = centerBlockX + (gx - half) * step;
                int idx = gz * GRID_SIZE + gx;

                int topY;
                BlockState state = null;
                if (underground) {
                    topY = playerY;
                    boolean foundSolid = false;
                    for (int dy = 2; dy >= -12; dy--) {
                        MUT_POS.set(wx, playerY + dy, wz);
                        BlockState candidate = level.getBlockState(MUT_POS);
                        if (!candidate.isAir()) {
                            MUT_POS.set(wx, playerY + dy + 1, wz);
                            if (level.getBlockState(MUT_POS).isAir() || dy == 2) {
                                state = candidate;
                                topY = playerY + dy;
                                foundSolid = true;
                                break;
                            }
                        }
                    }
                    if (!foundSolid) {
                        MUT_POS.set(wx, playerY - 1, wz);
                        state = level.getBlockState(MUT_POS);
                    }
                } else {
                    int surfaceY = level.getHeight(Heightmap.Types.WORLD_SURFACE, wx, wz) - 1;
                    topY = surfaceY;
                    MUT_POS.set(wx, surfaceY, wz);
                    state = level.getBlockState(MUT_POS);
                    if (state.isAir() && surfaceY > level.getMinY()) {
                        MUT_POS.set(wx, surfaceY - 1, wz);
                        state = level.getBlockState(MUT_POS);
                        topY = surfaceY - 1;
                    }
                }

                HEIGHTS_BUF[idx] = topY;
                int rgb = 0x1E293B;
                if (state != null && !state.isAir()) {
                    MUT_POS.set(wx, topY, wz);
                    MapColor mcColor = state.getMapColor(level, MUT_POS);
                    if (mcColor != null && mcColor.col != 0) {
                        rgb = mcColor.col;
                    }
                }
                BASE_COLORS_BUF[idx] = rgb;
            }
        }

        scanSliceCursor = endRow;
        if (scanSliceCursor >= GRID_SIZE) {
            boolean updatedExplored = false;
            for (int gz = 0; gz < GRID_SIZE; gz++) {
                int wz = centerBlockZ + (gz - half) * step;
                for (int gx = 0; gx < GRID_SIZE; gx++) {
                    int wx = centerBlockX + (gx - half) * step;
                    int idx = gz * GRID_SIZE + gx;
                    int rgb = BASE_COLORS_BUF[idx];
                    int h = HEIGHTS_BUF[idx];
                    int hNorth = gz > 0 ? HEIGHTS_BUF[(gz - 1) * GRID_SIZE + gx] : h;
                    int hWest = gx > 0 ? HEIGHTS_BUF[gz * GRID_SIZE + (gx - 1)] : h;
                    int slope = (h - hNorth) + (h - hWest);

                    float shade = 1.0f;
                    if (slope > 0) shade = Math.min(1.22f, 1.0f + slope * 0.08f);
                    else if (slope < 0) shade = Math.max(0.72f, 1.0f + slope * 0.08f);

                    int r = Math.min(255, Math.max(0, Math.round(((rgb >> 16) & 0xFF) * shade)));
                    int gr = Math.min(255, Math.max(0, Math.round(((rgb >> 8) & 0xFF) * shade)));
                    int b = Math.min(255, Math.max(0, Math.round((rgb & 0xFF) * shade)));
                    int argb = 0xFF000000 | (r << 16) | (gr << 8) | b;
                    COLOR_GRID[idx] = argb;

                    if (!underground) {
                        long chunkKey = (((long) (wx >> 4)) << 32) | ((wz >> 4) & 0xFFFFFFFFL);
                        ChunkTile tile = EXPLORED_CHUNKS.computeIfAbsent(chunkKey, k -> new ChunkTile());
                        int ci = ((wz & 15) << 4) | (wx & 15);
                        if (tile.argb[ci] != argb) {
                            tile.argb[ci] = argb;
                            tile.heights[ci] = (short) Math.max(Short.MIN_VALUE, Math.min(Short.MAX_VALUE, h));
                            updatedExplored = true;
                        }
                    }
                }
            }
            if (updatedExplored) exploredRevision++;
            minimapTextureDirty = true;
        }
    }
}
