package com.obsidian.social.chest;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.AbstractFurnaceBlock;
import net.minecraft.world.level.block.BarrelBlock;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.ChestBlock;
import net.minecraft.world.level.block.CrafterBlock;
import net.minecraft.world.level.block.DispenserBlock;
import net.minecraft.world.level.block.DoubleBlockCombiner;
import net.minecraft.world.level.block.EnderChestBlock;
import net.minecraft.world.level.block.HopperBlock;
import net.minecraft.world.level.block.ShulkerBoxBlock;
import net.minecraft.world.level.block.entity.BaseContainerBlockEntity;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 100% client-side container indexer & item search engine:
 * - Captures contents of Chests, Double Chests, Barrels, Shulker Boxes, Ender Chests,
 *   Hoppers, Furnaces, Dispensers and Crafters opened by the player.
 * - Persists per world/server + dimension to config/obsidian/chest-cache.json asynchronously.
 * - Highlights matching containers with 3D glow + through-walls screen markers.
 */
public final class ObsidianChestSearchManager {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final int MAX_CONTAINERS_PER_CTX = 1200;

    public static final class ItemEntry {
        public final String itemId;
        public String displayName;
        public int count;

        public ItemEntry(String itemId, String displayName, int count) {
            this.itemId = itemId;
            this.displayName = displayName != null && !displayName.isBlank() ? displayName : itemId;
            this.count = count;
        }
    }

    public static final class CachedContainer {
        public final BlockPos pos;
        public final BlockPos partnerPos;
        public final String blockType;
        public final Map<String, ItemEntry> items = new LinkedHashMap<>();
        public long updatedAt;

        public CachedContainer(BlockPos pos, BlockPos partnerPos, String blockType, long updatedAt) {
            this.pos = pos;
            this.partnerPos = partnerPos;
            this.blockType = blockType;
            this.updatedAt = updatedAt;
        }
    }

    public record ItemSummary(
            String itemId,
            String displayName,
            int totalCount,
            int chestCount,
            double nearestDist,
            ItemStack iconStack
    ) {}

    public record HighlightedChest(
            BlockPos pos,
            BlockPos partnerPos,
            String itemId,
            String label,
            int count,
            long expiresAtMs
    ) {}

    private static final Map<String, Map<BlockPos, CachedContainer>> CACHE_BY_CTX = new ConcurrentHashMap<>();
    private static final List<HighlightedChest> ACTIVE_HIGHLIGHTS = Collections.synchronizedList(new ArrayList<>());
    private static volatile List<HighlightedChest> activeHighlightsSnapshot = Collections.emptyList();
    private static volatile boolean hasHighlightsFast = false;

    private static volatile boolean loaded = false;
    private static volatile boolean saveScheduled = false;

    private static volatile BlockPos pendingPos = null;
    private static volatile BlockPos pendingPartnerPos = null;
    private static volatile String pendingBlockType = null;
    private static volatile long pendingClickMs = 0L;

    private static volatile int activeContainerId = -1;
    private static volatile BlockPos activePos = null;
    private static volatile BlockPos activePartnerPos = null;
    private static volatile String activeBlockType = null;
    private static volatile String activeCtxKey = null;
    private static volatile int tickCounter = 0;

    private ObsidianChestSearchManager() {}

    public static void ensureLoaded() {
        if (loaded) return;
        synchronized (ObsidianChestSearchManager.class) {
            if (loaded) return;
            loaded = true;
            loadFromDisk();
        }
    }

    private static void refreshHighlightSnapshotLocked() {
        List<HighlightedChest> snap = ACTIVE_HIGHLIGHTS.isEmpty() ? Collections.emptyList() : List.copyOf(ACTIVE_HIGHLIGHTS);
        activeHighlightsSnapshot = snap;
        hasHighlightsFast = !snap.isEmpty();
    }

    public static List<HighlightedChest> getActiveHighlights() {
        return activeHighlightsSnapshot;
    }

    public static boolean hasActiveHighlights() {
        return hasHighlightsFast;
    }

    public static void clearHighlights() {
        synchronized (ACTIVE_HIGHLIGHTS) {
            ACTIVE_HIGHLIGHTS.clear();
            refreshHighlightSnapshotLocked();
        }
    }

    public static int getIndexedContainerCount(Minecraft mc) {
        ensureLoaded();
        Map<BlockPos, CachedContainer> map = CACHE_BY_CTX.get(contextKey(mc));
        return map != null ? map.size() : 0;
    }

    private static String contextKey(Minecraft mc) {
        return ObsidianWaypointManager.getCurrentWorldKey(mc) + "|" + ObsidianWaypointManager.getCurrentDimension(mc);
    }

    public static void onInteractBlock(Minecraft mc, BlockPos rawPos) {
        if (!ObsidianHudConfig.isChestSearchEnabled()) return;
        if (mc == null || mc.level == null || rawPos == null) return;
        ensureLoaded();

        try {
            BlockState state = mc.level.getBlockState(rawPos);
            Block block = state.getBlock();
            BlockEntity be = mc.level.getBlockEntity(rawPos);
            if (!isTrackableContainer(block, be)) return;

            BlockPos primary = rawPos.immutable();
            BlockPos partner = null;
            if (block instanceof ChestBlock) {
                try {
                    DoubleBlockCombiner.BlockType bt = ChestBlock.getBlockType(state);
                    if (bt != DoubleBlockCombiner.BlockType.SINGLE) {
                        BlockPos other = rawPos.relative(ChestBlock.getConnectedDirection(state)).immutable();
                        if (comparePos(other, primary) < 0) {
                            partner = primary;
                            primary = other;
                        } else {
                            partner = other;
                        }
                    }
                } catch (Throwable ignored) {}
            }

            // Clear highlight for this container as soon as player opens it
            final BlockPos clearA = primary;
            final BlockPos clearB = partner;
            synchronized (ACTIVE_HIGHLIGHTS) {
                if (ACTIVE_HIGHLIGHTS.removeIf(h ->
                        h.pos().equals(clearA)
                                || (h.partnerPos() != null && h.partnerPos().equals(clearA))
                                || (clearB != null && (h.pos().equals(clearB) || (h.partnerPos() != null && h.partnerPos().equals(clearB))))
                )) {
                    refreshHighlightSnapshotLocked();
                }
            }

            pendingPos = primary;
            pendingPartnerPos = partner;
            pendingBlockType = BuiltInRegistries.BLOCK.getKey(block).getPath();
            pendingClickMs = System.currentTimeMillis();
        } catch (Throwable ignored) {}
    }

    public static void onOpenScreen(Minecraft mc, int containerId, Component title) {
        if (!ObsidianHudConfig.isChestSearchEnabled() || mc == null) return;
        long now = System.currentTimeMillis();
        if (pendingPos != null && (now - pendingClickMs) <= 2500L) {
            activeContainerId = containerId;
            activePos = pendingPos;
            activePartnerPos = pendingPartnerPos;
            activeBlockType = pendingBlockType;
            activeCtxKey = contextKey(mc);
            pendingPos = null;
            pendingPartnerPos = null;
        }
    }

    public static void onContainerUpdate(Minecraft mc, int containerId) {
        if (!ObsidianHudConfig.isChestSearchEnabled()) return;
        if (containerId <= 0 || containerId != activeContainerId || activePos == null || activeCtxKey == null) return;
        if (mc == null || mc.player == null) return;
        captureOpenMenu(mc.player.containerMenu);
    }

    public static void onContainerClose(Minecraft mc) {
        if (activeContainerId > 0 && activePos != null && activeCtxKey != null && mc != null && mc.player != null) {
            AbstractContainerMenu menu = mc.player.containerMenu;
            if (menu != null && menu.containerId == activeContainerId) {
                captureOpenMenu(menu);
            }
        }
        activeContainerId = -1;
        activePos = null;
        activePartnerPos = null;
        activeBlockType = null;
        activeCtxKey = null;
    }

    private static void captureOpenMenu(AbstractContainerMenu menu) {
        if (menu == null || menu.containerId != activeContainerId || activePos == null || activeCtxKey == null) return;
        ensureLoaded();
        Map<String, ItemEntry> aggregated = new LinkedHashMap<>();
        try {
            for (Slot slot : menu.slots) {
                if (slot == null || slot.container instanceof Inventory) continue;
                ItemStack stack = slot.getItem();
                if (stack == null || stack.isEmpty()) continue;
                Identifier key = BuiltInRegistries.ITEM.getKey(stack.getItem());
                if (key == null) continue;
                String itemId = key.toString();
                if ("minecraft:air".equals(itemId)) continue;
                String name = stack.getHoverName().getString();
                ItemEntry existing = aggregated.get(itemId);
                if (existing == null) {
                    aggregated.put(itemId, new ItemEntry(itemId, name, stack.getCount()));
                } else {
                    existing.count += stack.getCount();
                }
            }
        } catch (Throwable ignored) {
            return;
        }

        Map<BlockPos, CachedContainer> map = CACHE_BY_CTX.computeIfAbsent(activeCtxKey, k -> new ConcurrentHashMap<>());
        if (map.size() >= MAX_CONTAINERS_PER_CTX && !map.containsKey(activePos)) {
            BlockPos oldest = null;
            long oldestTs = Long.MAX_VALUE;
            for (CachedContainer cc : map.values()) {
                if (cc.updatedAt < oldestTs) {
                    oldestTs = cc.updatedAt;
                    oldest = cc.pos;
                }
            }
            if (oldest != null) map.remove(oldest);
        }

        CachedContainer entry = new CachedContainer(
                activePos, activePartnerPos, activeBlockType != null ? activeBlockType : "chest", System.currentTimeMillis()
        );
        entry.items.putAll(aggregated);
        map.put(activePos, entry);
        scheduleSave();
    }

    public static void tick(Minecraft mc) {
        if (hasHighlightsFast) {
            long now = System.currentTimeMillis();
            synchronized (ACTIVE_HIGHLIGHTS) {
                if (ACTIVE_HIGHLIGHTS.removeIf(h -> now >= h.expiresAtMs())) {
                    refreshHighlightSnapshotLocked();
                }
            }
        }
        if (mc == null || mc.level == null || mc.player == null) return;
        // Periodically purge destroyed containers inside loaded chunks (every 2s)
        if ((++tickCounter % 40) != 0) return;
        String ctx = contextKey(mc);
        Map<BlockPos, CachedContainer> map = CACHE_BY_CTX.get(ctx);
        if (map == null || map.isEmpty()) return;
        boolean changed = false;
        for (Map.Entry<BlockPos, CachedContainer> e : new ArrayList<>(map.entrySet())) {
            BlockPos p = e.getKey();
            if (p.distSqr(mc.player.blockPosition()) > 96.0 * 96.0) continue;
            if (!mc.level.hasChunkAt(p)) continue;
            BlockState st = mc.level.getBlockState(p);
            if (st.isAir() || (!isTrackableContainer(st.getBlock(), mc.level.getBlockEntity(p)))) {
                map.remove(p);
                changed = true;
            }
        }
        if (changed) scheduleSave();
    }

    public static List<ItemSummary> listAllIndexedItems(Minecraft mc, String rawQuery) {
        ensureLoaded();
        if (mc == null || mc.player == null) return Collections.emptyList();
        Map<BlockPos, CachedContainer> map = CACHE_BY_CTX.get(contextKey(mc));
        if (map == null || map.isEmpty()) return Collections.emptyList();

        double maxDist = Math.max(16, ObsidianHudConfig.getChestSearchMaxDistance());
        double maxDistSq = maxDist * maxDist;
        String q = rawQuery == null ? "" : rawQuery.trim().toLowerCase(Locale.ROOT);

        double px = mc.player.getX();
        double py = mc.player.getY();
        double pz = mc.player.getZ();

        Map<String, int[]> counts = new HashMap<>(); // [totalCount, chestCount]
        Map<String, String> names = new HashMap<>();
        Map<String, Double> nearest = new HashMap<>();

        for (CachedContainer cc : map.values()) {
            double dSq = distSqTo(cc.pos, px, py, pz);
            if (dSq > maxDistSq) continue;
            double dist = Math.sqrt(dSq);
            for (ItemEntry ie : cc.items.values()) {
                if (!q.isEmpty()) {
                    boolean matchName = ie.displayName.toLowerCase(Locale.ROOT).contains(q);
                    boolean matchId = ie.itemId.toLowerCase(Locale.ROOT).contains(q);
                    if (!matchName && !matchId) continue;
                }
                int[] arr = counts.computeIfAbsent(ie.itemId, k -> new int[2]);
                arr[0] += ie.count;
                arr[1] += 1;
                names.putIfAbsent(ie.itemId, ie.displayName);
                nearest.merge(ie.itemId, dist, Math::min);
            }
        }

        List<ItemSummary> out = new ArrayList<>(counts.size());
        for (Map.Entry<String, int[]> e : counts.entrySet()) {
            String itemId = e.getKey();
            int[] arr = e.getValue();
            ItemStack icon = resolveIconStack(itemId);
            out.add(new ItemSummary(
                    itemId,
                    names.getOrDefault(itemId, itemId),
                    arr[0],
                    arr[1],
                    nearest.getOrDefault(itemId, 0.0),
                    icon
            ));
        }
        out.sort(Comparator.comparingInt(ItemSummary::totalCount).reversed()
                .thenComparingDouble(ItemSummary::nearestDist));
        return out;
    }

    public static int searchByItemStack(Minecraft mc, ItemStack stack) {
        if (mc == null || stack == null || stack.isEmpty()) return 0;
        Identifier key = BuiltInRegistries.ITEM.getKey(stack.getItem());
        if (key == null) return 0;
        return searchByItemId(mc, key.toString(), stack.getHoverName().getString());
    }

    public static int searchByItemId(Minecraft mc, String itemId, String displayLabel) {
        ensureLoaded();
        if (mc == null || mc.player == null || itemId == null || itemId.isBlank()) return 0;
        Map<BlockPos, CachedContainer> map = CACHE_BY_CTX.get(contextKey(mc));
        String label = displayLabel != null && !displayLabel.isBlank() ? displayLabel : itemId;
        if (map == null || map.isEmpty()) {
            ObsidianDynamicIsland.pushQuickNotice("CERCA CASSE", "Nessuna cassa indicizzata ancora", 0xF59E0B, 3200L);
            return 0;
        }

        double maxDist = Math.max(16, ObsidianHudConfig.getChestSearchMaxDistance());
        double maxDistSq = maxDist * maxDist;
        double px = mc.player.getX();
        double py = mc.player.getY();
        double pz = mc.player.getZ();
        long expiresAt = System.currentTimeMillis() + Math.max(5, ObsidianHudConfig.getChestSearchHighlightSeconds()) * 1000L;

        List<HighlightedChest> found = new ArrayList<>();
        int totalItems = 0;
        for (CachedContainer cc : map.values()) {
            double dSq = distSqTo(cc.pos, px, py, pz);
            if (dSq > maxDistSq) continue;
            ItemEntry ie = cc.items.get(itemId);
            if (ie == null || ie.count <= 0) continue;
            totalItems += ie.count;
            found.add(new HighlightedChest(cc.pos, cc.partnerPos, itemId, label, ie.count, expiresAt));
        }

        synchronized (ACTIVE_HIGHLIGHTS) {
            ACTIVE_HIGHLIGHTS.clear();
            ACTIVE_HIGHLIGHTS.addAll(found);
            refreshHighlightSnapshotLocked();
        }

        if (found.isEmpty()) {
            ObsidianDynamicIsland.pushQuickNotice(
                    "CERCA CASSE",
                    "Nessuna cassa trovata con " + label,
                    0xF43F5E,
                    3200L
            );
        } else {
            ObsidianDynamicIsland.pushQuickNotice(
                    "CERCA CASSE",
                    "Trovati " + totalItems + "x " + label + " in " + found.size() + (found.size() == 1 ? " cassa" : " casse"),
                    0xF59E0B,
                    4000L
            );
        }
        return found.size();
    }

    public static ItemStack resolveIconStack(String itemId) {
        try {
            Identifier id = Identifier.tryParse(itemId);
            if (id != null && BuiltInRegistries.ITEM.containsKey(id)) {
                Item item = BuiltInRegistries.ITEM.getValue(id);
                if (item != null && item != Items.AIR) {
                    return new ItemStack(item);
                }
            }
        } catch (Throwable ignored) {}
        return new ItemStack(Items.CHEST);
    }

    private static boolean isTrackableContainer(Block block, BlockEntity be) {
        if (block instanceof ChestBlock
                || block instanceof BarrelBlock
                || block instanceof ShulkerBoxBlock
                || block instanceof EnderChestBlock
                || block instanceof HopperBlock
                || block instanceof AbstractFurnaceBlock
                || block instanceof DispenserBlock
                || block instanceof CrafterBlock) {
            return true;
        }
        return be instanceof BaseContainerBlockEntity;
    }

    private static int comparePos(BlockPos a, BlockPos b) {
        int c = Integer.compare(a.getX(), b.getX());
        if (c != 0) return c;
        c = Integer.compare(a.getY(), b.getY());
        if (c != 0) return c;
        return Integer.compare(a.getZ(), b.getZ());
    }

    private static double distSqTo(BlockPos p, double x, double y, double z) {
        double dx = (p.getX() + 0.5) - x;
        double dy = (p.getY() + 0.5) - y;
        double dz = (p.getZ() + 0.5) - z;
        return dx * dx + dy * dy + dz * dz;
    }

    private static Path getCachePath() {
        Path gameDir;
        try {
            gameDir = Minecraft.getInstance().gameDirectory.toPath();
        } catch (Throwable t) {
            gameDir = FabricLoader.getInstance().getGameDir();
        }
        return gameDir.resolve("config").resolve("obsidian").resolve("chest-cache.json");
    }

    private static void loadFromDisk() {
        try {
            Path p = getCachePath();
            if (!Files.exists(p)) return;
            String raw = Files.readString(p, StandardCharsets.UTF_8);
            JsonObject root = GSON.fromJson(raw, JsonObject.class);
            if (root == null) return;
            CACHE_BY_CTX.clear();
            for (Map.Entry<String, JsonElement> ctxEntry : root.entrySet()) {
                if (!ctxEntry.getValue().isJsonArray()) continue;
                Map<BlockPos, CachedContainer> map = new ConcurrentHashMap<>();
                for (JsonElement el : ctxEntry.getValue().getAsJsonArray()) {
                    if (!el.isJsonObject()) continue;
                    JsonObject o = el.getAsJsonObject();
                    BlockPos pos = new BlockPos(o.get("x").getAsInt(), o.get("y").getAsInt(), o.get("z").getAsInt());
                    BlockPos partner = null;
                    if (o.has("px") && !o.get("px").isJsonNull()) {
                        partner = new BlockPos(o.get("px").getAsInt(), o.get("py").getAsInt(), o.get("pz").getAsInt());
                    }
                    String type = o.has("t") ? o.get("t").getAsString() : "chest";
                    long ts = o.has("u") ? o.get("u").getAsLong() : 0L;
                    CachedContainer cc = new CachedContainer(pos, partner, type, ts);
                    if (o.has("i") && o.get("i").isJsonArray()) {
                        for (JsonElement iel : o.getAsJsonArray("i")) {
                            if (!iel.isJsonObject()) continue;
                            JsonObject io = iel.getAsJsonObject();
                            String iid = io.get("id").getAsString();
                            String dn = io.has("n") ? io.get("n").getAsString() : iid;
                            int cnt = io.get("c").getAsInt();
                            if (cnt > 0) cc.items.put(iid, new ItemEntry(iid, dn, cnt));
                        }
                    }
                    map.put(pos, cc);
                }
                CACHE_BY_CTX.put(ctxEntry.getKey(), map);
            }
        } catch (Throwable ignored) {}
    }

    private static void scheduleSave() {
        if (saveScheduled) return;
        saveScheduled = true;
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                Thread.sleep(500L);
                saveScheduled = false;
                JsonObject root = new JsonObject();
                for (Map.Entry<String, Map<BlockPos, CachedContainer>> ctx : CACHE_BY_CTX.entrySet()) {
                    JsonArray arr = new JsonArray();
                    for (CachedContainer cc : ctx.getValue().values()) {
                        JsonObject o = new JsonObject();
                        o.addProperty("x", cc.pos.getX());
                        o.addProperty("y", cc.pos.getY());
                        o.addProperty("z", cc.pos.getZ());
                        if (cc.partnerPos != null) {
                            o.addProperty("px", cc.partnerPos.getX());
                            o.addProperty("py", cc.partnerPos.getY());
                            o.addProperty("pz", cc.partnerPos.getZ());
                        }
                        o.addProperty("t", cc.blockType);
                        o.addProperty("u", cc.updatedAt);
                        JsonArray itemsArr = new JsonArray();
                        for (ItemEntry ie : cc.items.values()) {
                            JsonObject io = new JsonObject();
                            io.addProperty("id", ie.itemId);
                            io.addProperty("n", ie.displayName);
                            io.addProperty("c", ie.count);
                            itemsArr.add(io);
                        }
                        o.add("i", itemsArr);
                        arr.add(o);
                    }
                    root.add(ctx.getKey(), arr);
                }
                Path p = getCachePath();
                Files.createDirectories(p.getParent());
                Files.writeString(p, GSON.toJson(root), StandardCharsets.UTF_8);
            } catch (Throwable ignored) {
                saveScheduled = false;
            }
        });
    }
}
