package com.obsidian.social.schematic;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Loads active-schematic.json from config/obsidian/ (hot-reloaded every second),
 * tracks anchor/rotation/layer state, scans world blocks against the blueprint,
 * auto-advances layers on completion, and computes Survival material checklists.
 */
public final class ObsidianSchematicManager {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();

    public record SchematicBlock(int lx, int ly, int lz, int paletteIndex) {}
    public record PaletteEntry(String blockId, Block block, ItemStack stack, int rgb, String shortName) {}
    public record MaterialCount(String blockId, String name, ItemStack stack, int rgb, int remaining) {}

    public static final class ActiveSchematic {
        public final String id;
        public final String name;
        public final String category;
        public final int width;
        public final int height;
        public final int length;
        public final List<PaletteEntry> palette;
        public final List<SchematicBlock> blocks;

        public ActiveSchematic(String id, String name, String category, int width, int height, int length,
                               List<PaletteEntry> palette, List<SchematicBlock> blocks) {
            this.id = id;
            this.name = name;
            this.category = category;
            this.width = width;
            this.height = height;
            this.length = length;
            this.palette = palette;
            this.blocks = blocks;
        }
    }

    private static volatile ActiveSchematic active = null;
    private static volatile long lastFileCheckMs = 0L;
    private static volatile long lastFileMtime = -1L;

    private static volatile boolean visible = true;
    private static volatile boolean locked = false;
    private static volatile boolean layerOnly = true;
    private static volatile boolean autoAdvance = true;
    private static volatile int originX = 0;
    private static volatile int originY = 64;
    private static volatile int originZ = 0;
    private static volatile int rotationDeg = 0; // 0, 90, 180, 270
    private static volatile int currentLayerY = 0;
    private static volatile boolean anchored = false;

    private static final int SCAN_INTERVAL_TICKS = 10; // 2 scans/sec at 20 Hz client tick (was 50+/sec at 300+ FPS)
    private static volatile int lastScanTick = 0;
    private static volatile int layerTotal = 0;
    private static volatile int layerPlaced = 0;
    private static volatile int layerWrong = 0;
    private static volatile int totalPlaced = 0;
    private static volatile List<MaterialCount> layerMaterials = Collections.emptyList();
    private static volatile List<MaterialCount> totalMaterials = Collections.emptyList();

    private ObsidianSchematicManager() {}

    public static boolean hasActiveSchematic() { return active != null; }
    public static ActiveSchematic getActive() { return active; }
    public static boolean isVisible() { return visible; }
    public static void toggleVisible() { visible = !visible; saveState(); }
    public static boolean isLocked() { return locked; }
    public static void toggleLocked() { locked = !locked; saveState(); }
    public static boolean isLayerOnly() { return layerOnly; }
    public static void toggleLayerOnly() { layerOnly = !layerOnly; saveState(); }
    public static boolean isAutoAdvance() { return autoAdvance; }
    public static void toggleAutoAdvance() { autoAdvance = !autoAdvance; saveState(); }
    public static int getOriginX() { return originX; }
    public static int getOriginY() { return originY; }
    public static int getOriginZ() { return originZ; }
    public static int getRotationDeg() { return rotationDeg; }
    public static int getCurrentLayerY() { return currentLayerY; }
    public static boolean isAnchored() { return anchored; }
    public static int getLayerTotal() { return layerTotal; }
    public static int getLayerPlaced() { return layerPlaced; }
    public static int getLayerWrong() { return layerWrong; }
    public static int getTotalPlaced() { return totalPlaced; }
    public static List<MaterialCount> getLayerMaterials() { return layerMaterials; }
    public static List<MaterialCount> getTotalMaterials() { return totalMaterials; }

    public static void forceReload(Minecraft mc) {
        if (mc == null || mc.level == null || mc.player == null) return;
        lastFileCheckMs = 0L;
        lastFileMtime = -1L;
        reloadIfChanged(mc);
        if (active != null && anchored) {
            lastScanTick = SCAN_INTERVAL_TICKS;
        }
    }

    public static void rotate90() {
        if (locked) {
            ObsidianDynamicIsland.showNotice("Posizione Bloccata", "Premi Sblocca Pos. nel menu [U]", 0xF59E0B);
            return;
        }
        rotationDeg = (rotationDeg + 90) % 360;
        lastScanTick = SCAN_INTERVAL_TICKS;
        saveState();
    }

    public static void nudge(int dx, int dy, int dz) {
        if (locked) {
            ObsidianDynamicIsland.showNotice("Posizione Bloccata", "Premi Sblocca Pos. nel menu [U]", 0xF59E0B);
            return;
        }
        originX += dx;
        originY += dy;
        originZ += dz;
        anchored = true;
        lastScanTick = SCAN_INTERVAL_TICKS;
        saveState();
    }

    public static void stepLayer(int delta) {
        ActiveSchematic s = active;
        if (s == null) return;
        int next = Math.max(0, Math.min(Math.max(0, s.height - 1), currentLayerY + delta));
        if (next != currentLayerY) {
            currentLayerY = next;
            lastScanTick = SCAN_INTERVAL_TICKS;
            saveState();
        }
    }

    public static void clearSchematic() {
        active = null;
        anchored = false;
        layerMaterials = Collections.emptyList();
        totalMaterials = Collections.emptyList();
        layerTotal = 0;
        layerPlaced = 0;
        layerWrong = 0;
        totalPlaced = 0;
        try {
            Path p = getSchematicFile();
            if (Files.exists(p)) Files.delete(p);
        } catch (Throwable ignored) {}
    }

    public static void anchorInFrontOfPlayer(Minecraft mc) {
        if (mc == null || mc.player == null || active == null) return;
        if (locked) {
            ObsidianDynamicIsland.showNotice("Posizione Bloccata", "Premi Sblocca Pos. nel menu [U]", 0xF59E0B);
            return;
        }
        Direction dir = mc.player.getDirection();
        int dist = 2;
        originX = mc.player.getBlockX() + dir.getStepX() * dist;
        originY = mc.player.getBlockY();
        originZ = mc.player.getBlockZ() + dir.getStepZ() * dist;
        rotationDeg = switch (dir) {
            case SOUTH -> 0;
            case WEST -> 90;
            case NORTH -> 180;
            case EAST -> 270;
            default -> 0;
        };
        anchored = true;
        visible = true;
        lastScanTick = SCAN_INTERVAL_TICKS;
        saveState();
        ObsidianDynamicIsland.showNotice("Schematica Ancorata", active.name + " posizionata davanti a te", 0x06B6D4);
    }

    public static int[] toWorldPos(int lx, int ly, int lz) {
        int rx = lx, rz = lz;
        switch (rotationDeg) {
            case 90 -> { rx = -lz; rz = lx; }
            case 180 -> { rx = -lx; rz = -lz; }
            case 270 -> { rx = lz; rz = -lx; }
            default -> {}
        }
        return new int[]{originX + rx, originY + ly, originZ + rz};
    }

    public static void tick(Minecraft mc) {
        if (mc == null || mc.level == null || mc.player == null) return;
        long now = System.currentTimeMillis();
        if (now - lastFileCheckMs > 1000L) {
            lastFileCheckMs = now;
            reloadIfChanged(mc);
        }

        ActiveSchematic s = active;
        if (s == null || !anchored) return;

        lastScanTick++;
        if (lastScanTick < SCAN_INTERVAL_TICKS) return;
        lastScanTick = 0;

        int lt = 0, lp = 0, lw = 0, tp = 0;
        Map<String, Integer> layerCounts = new LinkedHashMap<>();
        Map<String, Integer> totalCounts = new LinkedHashMap<>();
        Map<String, PaletteEntry> entryMap = new LinkedHashMap<>();

        BlockPos.MutableBlockPos mpos = new BlockPos.MutableBlockPos();
        final int rot = rotationDeg;
        final int ox = originX, oy = originY, oz = originZ;
        for (SchematicBlock sb : s.blocks) {
            if (sb.paletteIndex < 0 || sb.paletteIndex >= s.palette.size()) continue;
            PaletteEntry pe = s.palette.get(sb.paletteIndex);
            if (pe.block == Blocks.AIR) continue;
            entryMap.putIfAbsent(pe.blockId, pe);

            int wx, wz;
            switch (rot) {
                case 90 -> { wx = ox - sb.lz; wz = oz + sb.lx; }
                case 180 -> { wx = ox - sb.lx; wz = oz - sb.lz; }
                case 270 -> { wx = ox + sb.lz; wz = oz - sb.lx; }
                default -> { wx = ox + sb.lx; wz = oz + sb.lz; }
            }
            mpos.set(wx, oy + sb.ly, wz);
            BlockState ws = mc.level.getBlockState(mpos);
            boolean matched = ws.getBlock() == pe.block;
            boolean occupied = !ws.isAir() && !ws.canBeReplaced();

            if (matched) {
                tp++;
            } else {
                totalCounts.merge(pe.blockId, 1, Integer::sum);
            }

            if (sb.ly == currentLayerY) {
                lt++;
                if (matched) {
                    lp++;
                } else {
                    if (occupied) lw++;
                    layerCounts.merge(pe.blockId, 1, Integer::sum);
                }
            }
        }

        layerTotal = lt;
        layerPlaced = lp;
        layerWrong = lw;
        totalPlaced = tp;
        layerMaterials = toSortedCounts(layerCounts, entryMap);
        totalMaterials = toSortedCounts(totalCounts, entryMap);

        if (autoAdvance && layerOnly && lt > 0 && lp == lt && currentLayerY < s.height - 1) {
            currentLayerY++;
            saveState();
            mc.player.playSound(SoundEvents.EXPERIENCE_ORB_PICKUP, 0.55f, 1.35f);
            ObsidianDynamicIsland.showNotice(
                    "Livello Completato!",
                    s.name + " -> Y+" + (currentLayerY + 1) + "/" + s.height,
                    0x10B981
            );
        }
    }

    private static List<MaterialCount> toSortedCounts(Map<String, Integer> map, Map<String, PaletteEntry> entries) {
        List<MaterialCount> out = new ArrayList<>();
        for (Map.Entry<String, Integer> e : map.entrySet()) {
            PaletteEntry pe = entries.get(e.getKey());
            if (pe == null) continue;
            out.add(new MaterialCount(pe.blockId, pe.shortName, pe.stack, pe.rgb, e.getValue()));
        }
        out.sort((a, b) -> Integer.compare(b.remaining, a.remaining));
        return Collections.unmodifiableList(out);
    }

    private static Path getSchematicFile() {
        return FabricLoader.getInstance().getConfigDir().resolve("obsidian").resolve("active-schematic.json");
    }

    private static Path getStateFile() {
        return FabricLoader.getInstance().getConfigDir().resolve("obsidian").resolve("schematic-state.json");
    }

    private static void reloadIfChanged(Minecraft mc) {
        try {
            Path p = getSchematicFile();
            if (!Files.exists(p)) {
                if (active != null) {
                    active = null;
                    lastFileMtime = -1L;
                }
                return;
            }
            long mtime = Files.getLastModifiedTime(p).toMillis();
            if (mtime == lastFileMtime && active != null) return;
            lastFileMtime = mtime;

            String json = Files.readString(p, StandardCharsets.UTF_8);
            JsonObject root = GSON.fromJson(json, JsonObject.class);
            if (root == null || !root.has("palette") || !root.has("blocks")) return;

            String id = root.has("id") ? root.get("id").getAsString() : "schem";
            String name = root.has("name") ? root.get("name").getAsString() : "Schematica";
            String category = root.has("category") ? root.get("category").getAsString() : "build";
            int width = root.has("width") ? root.get("width").getAsInt() : 1;
            int height = root.has("height") ? root.get("height").getAsInt() : 1;
            int length = root.has("length") ? root.get("length").getAsInt() : 1;

            JsonArray palArr = root.getAsJsonArray("palette");
            JsonArray colArr = root.has("paletteColors") && root.get("paletteColors").isJsonArray()
                    ? root.getAsJsonArray("paletteColors") : new JsonArray();

            List<PaletteEntry> palette = new ArrayList<>();
            for (int i = 0; i < palArr.size(); i++) {
                String blockId = palArr.get(i).getAsString();
                Block block = resolveBlock(blockId);
                int rgb = 0x7C3AED;
                if (i < colArr.size()) {
                    try {
                        String hex = colArr.get(i).getAsString().replace("#", "");
                        rgb = Integer.parseInt(hex, 16) & 0xFFFFFF;
                    } catch (Throwable ignored) {}
                }
                ItemStack stack = ItemStack.EMPTY;
                try {
                    if (block != Blocks.AIR && block.asItem() != null) {
                        stack = new ItemStack(block.asItem());
                    }
                } catch (Throwable ignored) {}
                String shortName = prettyBlockName(blockId);
                palette.add(new PaletteEntry(blockId, block, stack, rgb, shortName));
            }

            List<SchematicBlock> blocks = new ArrayList<>();
            for (JsonElement el : root.getAsJsonArray("blocks")) {
                if (!el.isJsonArray()) continue;
                JsonArray b = el.getAsJsonArray();
                if (b.size() < 4) continue;
                blocks.add(new SchematicBlock(b.get(0).getAsInt(), b.get(1).getAsInt(), b.get(2).getAsInt(), b.get(3).getAsInt()));
            }

            boolean isNew = active == null || !id.equals(active.id);
            active = new ActiveSchematic(id, name, category, width, height, length, palette, blocks);
            if (isNew) {
                loadStateForId(id);
                if (!locked) {
                    if (!anchored) {
                        anchorInFrontOfPlayer(mc);
                    } else if (mc != null && mc.player != null) {
                        double dx = originX - mc.player.getX();
                        double dy = originY - mc.player.getY();
                        double dz = originZ - mc.player.getZ();
                        if (dx * dx + dy * dy + dz * dz > 64.0 * 64.0) {
                            anchorInFrontOfPlayer(mc);
                        }
                    }
                }
                visible = true;
                currentLayerY = Math.max(0, Math.min(Math.max(0, height - 1), currentLayerY));
                lastScanTick = SCAN_INTERVAL_TICKS;
                ObsidianDynamicIsland.showNotice("Schematica Caricata", name + " (" + blocks.size() + " blocchi) [U]", 0x06B6D4);
            }
        } catch (Throwable ignored) {
            // keep running cleanly
        }
    }

    private static Block resolveBlock(String blockId) {
        try {
            String clean = blockId;
            int bracketIdx = clean.indexOf('[');
            if (bracketIdx > 0) clean = clean.substring(0, bracketIdx);
            Identifier id = Identifier.parse(clean.trim());
            Block b = BuiltInRegistries.BLOCK.getValue(id);
            if (b != null && b != Blocks.AIR) return b;
        } catch (Throwable ignored) {}
        return Blocks.STONE;
    }

    private static String prettyBlockName(String blockId) {
        String s = blockId.replace("minecraft:", "").replace('_', ' ');
        if (s.isEmpty()) return blockId;
        String[] parts = s.split(" ");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (p.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append(' ');
            sb.append(Character.toUpperCase(p.charAt(0))).append(p.substring(1));
        }
        return sb.toString();
    }

    private static void saveState() {
        try {
            ActiveSchematic s = active;
            if (s == null) return;
            Path p = getStateFile();
            Files.createDirectories(p.getParent());
            JsonObject o = new JsonObject();
            o.addProperty("id", s.id);
            o.addProperty("originX", originX);
            o.addProperty("originY", originY);
            o.addProperty("originZ", originZ);
            o.addProperty("rotationDeg", rotationDeg);
            o.addProperty("currentLayerY", currentLayerY);
            o.addProperty("layerOnly", layerOnly);
            o.addProperty("autoAdvance", autoAdvance);
            o.addProperty("visible", visible);
            o.addProperty("locked", locked);
            o.addProperty("anchored", anchored);
            Files.writeString(p, GSON.toJson(o), StandardCharsets.UTF_8);
        } catch (Throwable ignored) {}
    }

    private static void loadStateForId(String id) {
        currentLayerY = 0;
        anchored = false;
        try {
            Path p = getStateFile();
            if (!Files.exists(p)) return;
            JsonObject o = GSON.fromJson(Files.readString(p, StandardCharsets.UTF_8), JsonObject.class);
            if (o == null || !o.has("id") || !id.equals(o.get("id").getAsString())) return;
            originX = o.has("originX") ? o.get("originX").getAsInt() : originX;
            originY = o.has("originY") ? o.get("originY").getAsInt() : originY;
            originZ = o.has("originZ") ? o.get("originZ").getAsInt() : originZ;
            rotationDeg = o.has("rotationDeg") ? o.get("rotationDeg").getAsInt() : 0;
            currentLayerY = o.has("currentLayerY") ? o.get("currentLayerY").getAsInt() : 0;
            layerOnly = !o.has("layerOnly") || o.get("layerOnly").getAsBoolean();
            autoAdvance = !o.has("autoAdvance") || o.get("autoAdvance").getAsBoolean();
            visible = !o.has("visible") || o.get("visible").getAsBoolean();
            locked = o.has("locked") && o.get("locked").getAsBoolean();
            anchored = o.has("anchored") && o.get("anchored").getAsBoolean();
        } catch (Throwable ignored) {}
    }
}
