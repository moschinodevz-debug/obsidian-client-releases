package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.NativeImage;
import com.mojang.blaze3d.systems.RenderSystem;
import com.mojang.renderpearl.api.textures.FilterMode;
import com.obsidian.social.ObsidianSocialClient;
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

public final class ObsidianMinimapRenderer {
    public static final int GRID_SIZE = 56;
    public static final int PIXEL_STEP = 2;
    public static final int MAP_SIZE = GRID_SIZE * PIXEL_STEP; // 112px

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

    // Pre-computed 2D color rectangles (rebuilt only when a scan finishes -> no per-frame grid scan)
    private static final int[] RUN_START_X = new int[GRID_SIZE * GRID_SIZE];
    private static final int[] RUN_END_X = new int[GRID_SIZE * GRID_SIZE];
    private static final int[] RUN_ROWS = new int[GRID_SIZE * GRID_SIZE];
    private static final int[] RUN_COLOR = new int[GRID_SIZE * GRID_SIZE];
    private static final int[] ROW_RUN_START = new int[GRID_SIZE + 1];
    private static final int[] VERT_SPAN = new int[GRID_SIZE * GRID_SIZE];
    private static final boolean[] COVERED = new boolean[GRID_SIZE * GRID_SIZE];

    // Radar entity cache refreshed at 10 Hz (positions re-projected relative to the player each frame)
    private static final int RADAR_MAX = 256;
    private static final double[] RADAR_WX = new double[RADAR_MAX];
    private static final double[] RADAR_WZ = new double[RADAR_MAX];
    private static final int[] RADAR_COLOR = new int[RADAR_MAX];
    private static final boolean[] RADAR_PLAYER = new boolean[RADAR_MAX];
    private static int radarCount = 0;
    private static long lastRadarScanMs = 0L;
    private static ClientLevel lastRadarLevel = null;

    private static String cachedCoordText = "0, 64, 0";
    private static int lastCoordTextX = Integer.MIN_VALUE;
    private static int lastCoordTextY = Integer.MIN_VALUE;
    private static int lastCoordTextZ = Integer.MIN_VALUE;

    // Single 56x56 GPU texture upload (1 blit/frame instead of 150-400 fill rects/frame)
    private static NativeImage minimapImage = null;
    private static TextureResources minimapTexture = null;
    private static volatile boolean minimapTextureDirty = true;
    private static boolean minimapTextureFailed = false;

    static {
        rebuildRunsFromColorGrid();
    }

    private ObsidianMinimapRenderer() {}

    public static int getTotalWidth() {
        return MAP_SIZE + 4;
    }

    public static int getTotalHeight(boolean showCoords) {
        return MAP_SIZE + (showCoords ? 16 : 4);
    }

    public static void render(GuiGraphicsExtractor g, Font font, Minecraft mc, ObsidianHudConfig.WidgetConfig cfg) {
        ClientLevel level = mc.level;
        LocalPlayer player = mc.player;

        int boxW = getTotalWidth();
        int boxH = getTotalHeight(cfg.minimapCoords);

        // Background frame
        int bgAlpha = Math.max(140, Math.min(240, (int) (cfg.bgOpacity * 255.0)));
        g.fill(0, 0, boxW, boxH, (bgAlpha << 24) | 0x090A0F);

        if (level != null && player != null) {
            blocksPerCell = cfg.minimapZoom <= 1.25 ? 2 : 1;
            long now = System.currentTimeMillis();
            int bx = (int) Math.floor(player.getX());
            int bz = (int) Math.floor(player.getZ());
            boolean movedBlock = bx != centerBlockX || bz != centerBlockZ;
            long interval = movedBlock ? 280L : 750L;
            if (scanSliceCursor >= GRID_SIZE && now - lastScanMs > interval) {
                lastScanMs = now;
                beginIncrementalScan(level, player, cfg.minimapCaveMode);
            }
            if (scanSliceCursor < GRID_SIZE) {
                stepIncrementalScan(level, blocksPerCell, 3);
            }

            // Draw the 56x56 terrain with 1 single GPU texture blit (pixel-identical NEAREST).
            // Falls back to merged fill rectangles automatically if texture upload fails.
            if (!drawTerrainAsSingleTexture(g)) {
                for (int gz = 0; gz < GRID_SIZE; gz++) {
                    int py = 2 + gz * PIXEL_STEP;
                    int runStart = ROW_RUN_START[gz];
                    int runEndRow = ROW_RUN_START[gz + 1];
                    for (int r = runStart; r < runEndRow; r++) {
                        g.fill(2 + RUN_START_X[r] * PIXEL_STEP, py,
                                2 + RUN_END_X[r] * PIXEL_STEP, py + RUN_ROWS[r] * PIXEL_STEP, RUN_COLOR[r]);
                    }
                }
            }

            // Entity radar dots (entity scan cached at 10 Hz)
            if (cfg.minimapRadar) {
                refreshRadar(level, player, blocksPerCell, now);
                double halfSpan = (GRID_SIZE / 2.0) * blocksPerCell;
                double mapCenterPx = 2 + MAP_SIZE / 2.0;
                double px = player.getX();
                double pz = player.getZ();
                for (int i = 0; i < radarCount; i++) {
                    double dx = RADAR_WX[i] - px;
                    double dz = RADAR_WZ[i] - pz;
                    if (Math.abs(dx) > halfSpan - 1 || Math.abs(dz) > halfSpan - 1) continue;

                    int dotX = (int) Math.round(mapCenterPx + (dx / blocksPerCell) * PIXEL_STEP);
                    int dotY = (int) Math.round(mapCenterPx + (dz / blocksPerCell) * PIXEL_STEP);
                    if (dotX < 3 || dotX > MAP_SIZE - 1 || dotY < 3 || dotY > MAP_SIZE - 1) continue;

                    if (RADAR_PLAYER[i]) {
                        g.fill(dotX - 2, dotY - 2, dotX + 2, dotY + 2, 0xFF090A0F);
                        g.fill(dotX - 1, dotY - 1, dotX + 1, dotY + 1, RADAR_COLOR[i]);
                    } else {
                        g.fill(dotX - 1, dotY - 1, dotX + 1, dotY + 1, RADAR_COLOR[i]);
                    }
                }
            }

            // Player center marker + direction pointer
            int cx = 2 + MAP_SIZE / 2;
            int cy = 2 + MAP_SIZE / 2;
            double yawRad = Math.toRadians(player.getYRot() + 90.0);
            int tipX = cx + (int) Math.round(Math.cos(yawRad) * 5.0);
            int tipY = cy + (int) Math.round(Math.sin(yawRad) * 5.0);
            g.fill(cx - 2, cy - 2, cx + 2, cy + 2, 0xFF090A0F);
            g.fill(cx - 1, cy - 1, cx + 1, cy + 1, 0xFFFFFFFF);
            g.fill(tipX - 1, tipY - 1, tipX + 1, tipY + 1, 0xFF22D3EE);
        } else {
            // Editor / preview fallback pattern when level is null
            for (int gz = 0; gz < GRID_SIZE; gz++) {
                for (int gx = 0; gx < GRID_SIZE; gx++) {
                    int px = 2 + gx * PIXEL_STEP;
                    int py = 2 + gz * PIXEL_STEP;
                    int c = ((gx + gz) % 4 == 0) ? 0xFF2D6A3E : 0xFF367C49;
                    if (Math.abs(gx - gz) < 4) c = 0xFF2563EB;
                    g.fill(px, py, px + PIXEL_STEP, py + PIXEL_STEP, c);
                }
            }
        }

        // Crisp Lunar border
        int borderColor = cfg.chroma
                ? (0xFF000000 | ObsidianHudRenderer.getChromaColor())
                : (0xFF000000 | cfg.colorRgb);
        g.outline(0, 0, boxW, boxH, borderColor);
        g.horizontalLine(1, boxW - 2, MAP_SIZE + 2, 0x66FFFFFF);

        // N / S / W / E compass labels on map edges
        int cx = boxW / 2;
        int cy = 2 + MAP_SIZE / 2 - 4;
        g.text(font, "N", cx - 2, 4, 0xFF22D3EE, true);
        g.text(font, "S", cx - 2, MAP_SIZE - 9, 0xFFE2E8F0, true);
        g.text(font, "W", 4, cy, 0xFFE2E8F0, true);
        g.text(font, "E", MAP_SIZE - 8, cy, 0xFFE2E8F0, true);

        // Coordinates strip underneath (formatted only when the integer block position changes)
        if (cfg.minimapCoords) {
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
            } else {
                cachedCoordText = "0, 64, 0";
            }
            g.centeredText(font, cachedCoordText, boxW / 2, MAP_SIZE + 5, 0xFFF8FAFC);
        }
    }

    private static void refreshRadar(ClientLevel level, LocalPlayer player, int step, long now) {
        if (lastRadarLevel == level && now - lastRadarScanMs < 100L) return;
        lastRadarLevel = level;
        lastRadarScanMs = now;
        int count = 0;
        double halfSpan = (GRID_SIZE / 2.0) * step;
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

    /**
     * Scans only a few rows per frame (zero per-frame grid allocations, zero single-frame terrain spikes).
     */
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
            for (int gz = 0; gz < GRID_SIZE; gz++) {
                for (int gx = 0; gx < GRID_SIZE; gx++) {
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
                    COLOR_GRID[idx] = 0xFF000000 | (r << 16) | (gr << 8) | b;
                }
            }
            minimapTextureDirty = true;
            if (minimapTextureFailed) {
                rebuildRunsFromColorGrid();
            }
        }
    }

    private static boolean drawTerrainAsSingleTexture(GuiGraphicsExtractor g) {
        if (minimapTextureFailed) return false;
        try {
            if (minimapTextureDirty || minimapTexture == null) {
                if (minimapImage == null || minimapImage.isClosed()) {
                    minimapImage = new NativeImage(NativeImage.Format.RGBA, GRID_SIZE, GRID_SIZE, false);
                }
                for (int gz = 0; gz < GRID_SIZE; gz++) {
                    int rowOff = gz * GRID_SIZE;
                    for (int gx = 0; gx < GRID_SIZE; gx++) {
                        minimapImage.setPixel(gx, gz, COLOR_GRID[rowOff + gx]);
                    }
                }
                if (minimapTexture == null) {
                    minimapTexture = TextureResources.from2dImage(
                            () -> "obsidian_minimap_56",
                            minimapImage,
                            RenderSystem.getSamplerCache().getClampToEdge(FilterMode.NEAREST)
                    );
                } else {
                    minimapImage.writeToGpuTexture(
                            RenderSystem.getDevice().createCommandEncoder(),
                            minimapTexture.texture()
                    );
                }
                minimapTextureDirty = false;
            }
            g.blit(
                    minimapTexture.textureView(),
                    minimapTexture.sampler(),
                    2, 2, 2 + MAP_SIZE, 2 + MAP_SIZE,
                    0.0f, 1.0f, 0.0f, 1.0f
            );
            return true;
        } catch (Throwable ignored) {
            minimapTextureFailed = true;
            rebuildRunsFromColorGrid();
            return false;
        }
    }

    /**
     * Merges the 56x56 color grid into non-overlapping rectangles (horizontal + vertical runs).
     * Output is pixel-identical to drawing one fill per cell, but flat terrain / water / sky
     * collapses into a handful of fills instead of hundreds (less work for the GUI quadtree).
     */
    private static void rebuildRunsFromColorGrid() {
        for (int gx = 0; gx < GRID_SIZE; gx++) {
            for (int gz = GRID_SIZE - 1; gz >= 0; gz--) {
                int idx = gz * GRID_SIZE + gx;
                int span = 1;
                if (gz + 1 < GRID_SIZE && COLOR_GRID[idx + GRID_SIZE] == COLOR_GRID[idx]) {
                    span = 1 + VERT_SPAN[idx + GRID_SIZE];
                }
                VERT_SPAN[idx] = span;
            }
        }
        java.util.Arrays.fill(COVERED, false);

        int runIdx = 0;
        for (int gz = 0; gz < GRID_SIZE; gz++) {
            ROW_RUN_START[gz] = runIdx;
            int rowOffset = gz * GRID_SIZE;
            int gx = 0;
            while (gx < GRID_SIZE) {
                int idx = rowOffset + gx;
                if (COVERED[idx]) {
                    gx++;
                    continue;
                }
                int col = COLOR_GRID[idx];
                int h = VERT_SPAN[idx];
                int end = gx + 1;
                while (end < GRID_SIZE) {
                    int eidx = rowOffset + end;
                    if (COVERED[eidx] || COLOR_GRID[eidx] != col || VERT_SPAN[eidx] < h) break;
                    end++;
                }
                if (runIdx < RUN_START_X.length) {
                    RUN_START_X[runIdx] = gx;
                    RUN_END_X[runIdx] = end;
                    RUN_ROWS[runIdx] = h;
                    RUN_COLOR[runIdx] = col;
                    runIdx++;
                }
                for (int rz = gz; rz < gz + h; rz++) {
                    int rOff = rz * GRID_SIZE;
                    for (int rx = gx; rx < end; rx++) {
                        COVERED[rOff + rx] = true;
                    }
                }
                gx = end;
            }
        }
        ROW_RUN_START[GRID_SIZE] = runIdx;
    }
}
