package com.obsidian.social.ccg;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.core.BlockPos;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Consumer;

public final class ObsidianCcgManager {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .build();

    public static final class MissionItem {
        public final String id, title, description, metric;
        public final int progress, target, rewardCoins;
        public final boolean daily, claimed;
        public MissionItem(String id, String title, String description, String metric,
                           int progress, int target, int rewardCoins, boolean daily, boolean claimed) {
            this.id = id; this.title = title; this.description = description; this.metric = metric;
            this.progress = progress; this.target = target; this.rewardCoins = rewardCoins;
            this.daily = daily; this.claimed = claimed;
        }
    }

    public static final class TradingSpot {
        public final String id, name, owner, worldKey, dimension;
        public final int x, y, z, radius;
        public final double distance;
        public final boolean inRange;
        public TradingSpot(String id, String name, String owner, String worldKey, String dimension,
                           int x, int y, int z, int radius, double distance, boolean inRange) {
            this.id = id; this.name = name; this.owner = owner; this.worldKey = worldKey;
            this.dimension = dimension; this.x = x; this.y = y; this.z = z;
            this.radius = radius; this.distance = distance; this.inRange = inRange;
        }
    }

    public static final class SpotPlayer {
        public final String username, spotId, worldKey;
        public SpotPlayer(String username, String spotId, String worldKey) {
            this.username = username; this.spotId = spotId; this.worldKey = worldKey;
        }
    }

    public static final class NpcDeal {
        public final String id, title, wantCardId, giveCardId;
        public final int wantCount, wantCoins;
        public final boolean completed;
        public NpcDeal(String id, String title, String wantCardId, int wantCount, int wantCoins,
                       String giveCardId, boolean completed) {
            this.id = id; this.title = title; this.wantCardId = wantCardId; this.wantCount = wantCount;
            this.wantCoins = wantCoins; this.giveCardId = giveCardId; this.completed = completed;
        }
    }

    public static final class TradeInvite {
        public final String tradeId, from, spotId, spotName;
        public TradeInvite(String tradeId, String from, String spotId, String spotName) {
            this.tradeId = tradeId; this.from = from; this.spotId = spotId; this.spotName = spotName;
        }
    }

    public static final class TradeOffer {
        public final List<String> cards;
        public final int coins;
        public final boolean ready;
        public TradeOffer(List<String> cards, int coins, boolean ready) {
            this.cards = cards; this.coins = coins; this.ready = ready;
        }
    }

    public static final class TradeSession {
        public final String tradeId, partner, spotId, spotName, status;
        public final TradeOffer mine, theirs;
        public TradeSession(String tradeId, String partner, String spotId, String spotName,
                            TradeOffer mine, TradeOffer theirs, String status) {
            this.tradeId = tradeId; this.partner = partner; this.spotId = spotId; this.spotName = spotName;
            this.mine = mine; this.theirs = theirs; this.status = status;
        }
    }

    public static final class PulledCard {
        public final String cardId, rarity;
        public final boolean isNew;
        public PulledCard(String cardId, boolean isNew, String rarity) {
            this.cardId = cardId; this.isNew = isNew; this.rarity = rarity;
        }
    }

    public static final class WheelItemDrop {
        public final String itemId, label, potionId;
        public final int count;
        public final Map<String, Integer> enchantments;
        public WheelItemDrop(String itemId, int count, String label,
                             Map<String, Integer> enchantments, String potionId) {
            this.itemId = itemId;
            this.count = Math.max(1, count);
            this.label = label;
            this.enchantments = enchantments != null ? Collections.unmodifiableMap(enchantments) : Collections.emptyMap();
            this.potionId = potionId;
        }
    }

    public static final class WheelPrize {
        public final String id, title, subtitle, category, rarity, kind, displayItemId;
        public final int accentRgb, displayCount;
        public final List<WheelItemDrop> items;
        public WheelPrize(String id, String title, String subtitle, String category, String rarity,
                          String kind, int accentRgb, String displayItemId, int displayCount,
                          List<WheelItemDrop> items) {
            this.id = id; this.title = title; this.subtitle = subtitle; this.category = category;
            this.rarity = rarity; this.kind = kind; this.accentRgb = accentRgb;
            this.displayItemId = displayItemId; this.displayCount = Math.max(1, displayCount);
            this.items = items != null ? Collections.unmodifiableList(items) : Collections.emptyList();
        }

        public WheelItemDrop primaryDrop() {
            if (!items.isEmpty()) return items.get(0);
            return new WheelItemDrop(displayItemId, displayCount, title, null, null);
        }
    }

    public static final class PendingItemReward {
        public final String rewardId, setId, prizeId, prizeTitle, rarity;
        public final int accentRgb;
        public final List<WheelItemDrop> items;
        public PendingItemReward(String rewardId, String setId, String prizeId, String prizeTitle,
                                 String rarity, int accentRgb, List<WheelItemDrop> items) {
            this.rewardId = rewardId; this.setId = setId; this.prizeId = prizeId;
            this.prizeTitle = prizeTitle; this.rarity = rarity; this.accentRgb = accentRgb;
            this.items = items != null ? Collections.unmodifiableList(items) : Collections.emptyList();
        }
    }

    public static final class HostGrantRequest {
        public final String reqId, fromGuest, roomCode;
        public final List<String> rewardIds;
        public final List<WheelItemDrop> items;
        public HostGrantRequest(String reqId, String fromGuest, String roomCode,
                                List<String> rewardIds, List<WheelItemDrop> items) {
            this.reqId = reqId; this.fromGuest = fromGuest; this.roomCode = roomCode;
            this.rewardIds = rewardIds; this.items = items;
        }
    }

    public static final class SetProgress {
        public final String id, name, subtitle, rarity;
        public final int accentRgb, ownedCount, totalCount, spinsCount, reSpinCost;
        public final boolean completed, freeSpinAvailable;
        public final List<WheelPrize> prizePool;
        public SetProgress(String id, String name, String subtitle, String rarity, int accentRgb,
                           int ownedCount, int totalCount, boolean completed, boolean freeSpinAvailable,
                           int spinsCount, int reSpinCost, List<WheelPrize> prizePool) {
            this.id = id; this.name = name; this.subtitle = subtitle; this.rarity = rarity;
            this.accentRgb = accentRgb; this.ownedCount = ownedCount; this.totalCount = totalCount;
            this.completed = completed; this.freeSpinAvailable = freeSpinAvailable;
            this.spinsCount = spinsCount; this.reSpinCost = reSpinCost; this.prizePool = prizePool;
        }
    }

    public static final class WheelHistoryItem {
        public final String id, setId, prizeTitle, prizeSubtitle, rarity;
        public final int accentRgb;
        public WheelHistoryItem(String id, String setId, String prizeTitle, String prizeSubtitle,
                                String rarity, int accentRgb) {
            this.id = id; this.setId = setId; this.prizeTitle = prizeTitle;
            this.prizeSubtitle = prizeSubtitle; this.rarity = rarity; this.accentRgb = accentRgb;
        }
    }

    public static final class WheelSpinResult {
        public final boolean ok, wasFree;
        public final String error, setId, setName, summaryText, rewardId;
        public final int winnerIndex, costCoins, coins;
        public final List<WheelPrize> reel;
        public final WheelPrize prize;
        public final List<WheelItemDrop> items;
        public WheelSpinResult(boolean ok, String error, String setId, String setName, boolean wasFree,
                               int costCoins, int coins, int winnerIndex, List<WheelPrize> reel,
                               WheelPrize prize, String rewardId, List<WheelItemDrop> items, String summaryText) {
            this.ok = ok; this.error = error; this.setId = setId; this.setName = setName;
            this.wasFree = wasFree; this.costCoins = costCoins; this.coins = coins;
            this.winnerIndex = winnerIndex; this.reel = reel; this.prize = prize;
            this.rewardId = rewardId;
            this.items = items != null ? Collections.unmodifiableList(items) : Collections.emptyList();
            this.summaryText = summaryText;
        }
    }

    public static final class Snapshot {
        public final String username;
        public final int coins;
        public final Map<String, Integer> owned;
        public final int uniqueCount;
        public final int totalCards;
        public final boolean canClaimDailyPack;
        public final List<MissionItem> missions;
        public final List<TradingSpot> tradingSpots;
        public final List<SpotPlayer> nearbySpotPlayers;
        public final List<TradeInvite> incomingInvites;
        public final TradeSession activeTrade;
        public final List<NpcDeal> npcDailyDeals;
        public final boolean inTradingSpot;
        public final String activeSpotId;
        public final String activeSpotName;
        public final List<PendingItemReward> pendingItemRewards;
        public final boolean isHostingWorld;
        public final String hostingRoomCode;
        public final String joinedHostRoomCode;
        public final List<SetProgress> sets;
        public final int availableFreeWheels;
        public final List<WheelHistoryItem> wheelHistory;

        public Snapshot(String username, int coins, Map<String, Integer> owned, int uniqueCount, int totalCards,
                        boolean canClaimDailyPack, List<MissionItem> missions, List<TradingSpot> tradingSpots,
                        List<SpotPlayer> nearbySpotPlayers, List<TradeInvite> incomingInvites,
                        TradeSession activeTrade, List<NpcDeal> npcDailyDeals,
                        boolean inTradingSpot, String activeSpotId, String activeSpotName,
                        List<PendingItemReward> pendingItemRewards, boolean isHostingWorld,
                        String hostingRoomCode, String joinedHostRoomCode,
                        List<SetProgress> sets, int availableFreeWheels, List<WheelHistoryItem> wheelHistory) {
            this.username = username;
            this.coins = coins;
            this.owned = owned;
            this.uniqueCount = uniqueCount;
            this.totalCards = totalCards;
            this.canClaimDailyPack = canClaimDailyPack;
            this.missions = missions;
            this.tradingSpots = tradingSpots;
            this.nearbySpotPlayers = nearbySpotPlayers;
            this.incomingInvites = incomingInvites;
            this.activeTrade = activeTrade;
            this.npcDailyDeals = npcDailyDeals;
            this.inTradingSpot = inTradingSpot;
            this.activeSpotId = activeSpotId;
            this.activeSpotName = activeSpotName;
            this.pendingItemRewards = pendingItemRewards;
            this.isHostingWorld = isHostingWorld;
            this.hostingRoomCode = hostingRoomCode;
            this.joinedHostRoomCode = joinedHostRoomCode;
            this.sets = sets;
            this.availableFreeWheels = availableFreeWheels;
            this.wheelHistory = wheelHistory;
        }
    }

    private static volatile Snapshot snapshot = new Snapshot(
            "Player", 300, Collections.emptyMap(), 0, ObsidianCcgCatalog.CARDS.size(), true,
            Collections.emptyList(), Collections.emptyList(), Collections.emptyList(),
            Collections.emptyList(), null, Collections.emptyList(), false, null, null,
            Collections.emptyList(), false, null, null,
            Collections.emptyList(), 0, Collections.emptyList()
    );
    private static volatile String lastToastMessage = "";
    private static volatile long lastToastUntilMs = 0L;
    private static final AtomicBoolean POLL_IN_FLIGHT = new AtomicBoolean(false);
    private static final Set<String> SEEN_NOTICES = Collections.synchronizedSet(new HashSet<>());

    private static int tickCounter = 0;
    private static long lastPollMs = 0L;
    private static long lastFlushMs = 0L;
    private static long lastPresenceMs = 0L;
    private static String lastEnteredSpotId = null;

    // Pending survival mission counters (flushed every 5s off render thread)
    private static volatile int pendingMine = 0;
    private static volatile int pendingPlace = 0;
    private static volatile int pendingCombat = 0;
    private static volatile int pendingPlaySeconds = 0;
    private static double pendingWalkMeters = 0.0;
    private static double lastPlayerX = Double.NaN;
    private static double lastPlayerZ = Double.NaN;

    private ObsidianCcgManager() {}

    public static Snapshot getSnapshot() {
        return snapshot;
    }

    public static List<TradingSpot> getCurrentWorldSpots() {
        return snapshot.tradingSpots;
    }

    public static String getActiveToast() {
        return System.currentTimeMillis() <= lastToastUntilMs ? lastToastMessage : "";
    }

    public static void showToast(String msg, long durationMs) {
        lastToastMessage = msg == null ? "" : msg;
        lastToastUntilMs = System.currentTimeMillis() + durationMs;
    }

    public static void onBlockMined() {
        pendingMine++;
    }

    public static void onBlockPlaced() {
        pendingPlace++;
    }

    public static void onCombatHit(Entity target) {
        if (target != null) {
            pendingCombat++;
        }
    }

    public static void tick(Minecraft mc) {
        if (mc == null || mc.player == null || mc.level == null) {
            lastPlayerX = Double.NaN;
            lastPlayerZ = Double.NaN;
            lastEnteredSpotId = null;
            return;
        }
        ObsidianCcgItemGrant.tick(mc);
        tickCounter++;
        if (tickCounter % 20 != 0) return; // 1 Hz lightweight tick

        // Accumulate survival walk distance & play seconds
        double px = mc.player.getX();
        double pz = mc.player.getZ();
        if (!Double.isNaN(lastPlayerX)) {
            double dx = px - lastPlayerX;
            double dz = pz - lastPlayerZ;
            double dist = Math.hypot(dx, dz);
            if (dist > 0.25 && dist < 12.0) {
                pendingWalkMeters += dist;
            }
        }
        lastPlayerX = px;
        lastPlayerZ = pz;
        pendingPlaySeconds++;

        long now = System.currentTimeMillis();
        boolean fastPoll = (mc.gui.screen() instanceof ObsidianCcgScreen) || (snapshot.activeTrade != null);
        long pollInterval = fastPoll ? 1200L : 4000L;
        if (now - lastPollMs >= pollInterval) {
            lastPollMs = now;
            pollStateAsync(mc);
        }

        if (now - lastFlushMs >= 5000L) {
            lastFlushMs = now;
            flushProgressAsync();
        }

        // Dynamic Island notification when stepping inside a Survival Trading Post
        Snapshot snap = snapshot;
        if (snap.inTradingSpot && snap.activeSpotId != null) {
            if (!snap.activeSpotId.equals(lastEnteredSpotId)) {
                lastEnteredSpotId = snap.activeSpotId;
                ObsidianDynamicIsland.pushQuickNotice(
                        "POSTO SCAMBI",
                        (snap.activeSpotName != null ? snap.activeSpotName : "Banco") + " - Premi [Y]",
                        0x10B981,
                        3600L
                );
            }
            if (now - lastPresenceMs >= 5000L) {
                lastPresenceMs = now;
                reportSpotPresenceAsync(mc, snap.activeSpotId);
            }
        } else {
            lastEnteredSpotId = null;
        }
    }

    public static void requestRefreshNow() {
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.player != null) {
            pollStateAsync(mc);
        }
    }

    private static void pollStateAsync(Minecraft mc) {
        if (!POLL_IN_FLIGHT.compareAndSet(false, true)) return;
        final String wk = ObsidianWaypointManager.getCurrentWorldKey(mc);
        final String dim = ObsidianWaypointManager.getCurrentDimension(mc);
        final double px = mc.player != null ? mc.player.getX() : 0.0;
        final double py = mc.player != null ? mc.player.getY() : 64.0;
        final double pz = mc.player != null ? mc.player.getZ() : 0.0;

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String url = ObsidianSocialClient.getServerBaseUrl()
                        + "/obsidian/ccg/state?worldKey=" + enc(wk)
                        + "&dim=" + enc(dim)
                        + "&x=" + String.format(java.util.Locale.ROOT, "%.2f", px)
                        + "&y=" + String.format(java.util.Locale.ROOT, "%.2f", py)
                        + "&z=" + String.format(java.util.Locale.ROOT, "%.2f", pz);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null) {
                    JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
                    if (root != null) {
                        snapshot = parseSnapshot(root);
                        if (root.has("notices") && root.get("notices").isJsonArray()) {
                            for (JsonElement el : root.getAsJsonArray("notices")) {
                                if (!el.isJsonObject()) continue;
                                JsonObject n = el.getAsJsonObject();
                                String id = str(n, "id", "");
                                if (!id.isEmpty() && SEEN_NOTICES.add(id)) {
                                    if (SEEN_NOTICES.size() > 64) SEEN_NOTICES.clear();
                                    ObsidianDynamicIsland.pushQuickNotice(
                                            str(n, "title", "OBSIDIAN CCG"),
                                            str(n, "subtitle", ""),
                                            n.has("color") ? n.get("color").getAsInt() : 0x10B981,
                                            3800L
                                    );
                                }
                            }
                        }
                        if (root.has("hostGrants") && root.get("hostGrants").isJsonArray()) {
                            for (JsonElement el : root.getAsJsonArray("hostGrants")) {
                                if (!el.isJsonObject()) continue;
                                JsonObject hgObj = el.getAsJsonObject();
                                List<String> rIds = new ArrayList<>();
                                if (hgObj.has("rewardIds") && hgObj.get("rewardIds").isJsonArray()) {
                                    for (JsonElement re : hgObj.getAsJsonArray("rewardIds")) {
                                        if (re != null && !re.isJsonNull()) rIds.add(re.getAsString());
                                    }
                                }
                                List<WheelItemDrop> drops = parseItemDrops(hgObj.has("items") ? hgObj.get("items") : null);
                                if (!drops.isEmpty()) {
                                    ObsidianCcgItemGrant.grantFromHostWorldRequest(mc, new HostGrantRequest(
                                            str(hgObj, "reqId", ""),
                                            str(hgObj, "fromGuest", ""),
                                            str(hgObj, "roomCode", ""),
                                            rIds,
                                            drops
                                    ));
                                }
                            }
                        }
                    }
                }
            } catch (Throwable ignored) {
            } finally {
                POLL_IN_FLIGHT.set(false);
            }
        });
    }

    private static void flushProgressAsync() {
        int m = pendingMine; pendingMine = 0;
        int p = pendingPlace; pendingPlace = 0;
        int c = pendingCombat; pendingCombat = 0;
        int s = pendingPlaySeconds; pendingPlaySeconds = 0;
        int w = (int) Math.floor(pendingWalkMeters);
        pendingWalkMeters -= w;
        if (m <= 0 && p <= 0 && c <= 0 && s <= 0 && w <= 0) return;

        JsonObject deltas = new JsonObject();
        if (m > 0) deltas.addProperty("mine", m);
        if (p > 0) deltas.addProperty("place", p);
        if (c > 0) deltas.addProperty("combat", c);
        if (s > 0) deltas.addProperty("play_seconds", s);
        if (w > 0) deltas.addProperty("walk", w);
        postJsonAsync("/obsidian/ccg/progress", deltas, null);
    }

    private static void reportSpotPresenceAsync(Minecraft mc, String spotId) {
        if (mc == null || mc.player == null) return;
        JsonObject body = new JsonObject();
        body.addProperty("worldKey", ObsidianWaypointManager.getCurrentWorldKey(mc));
        body.addProperty("dimension", ObsidianWaypointManager.getCurrentDimension(mc));
        body.addProperty("spotId", spotId);
        body.addProperty("x", mc.player.getX());
        body.addProperty("y", mc.player.getY());
        body.addProperty("z", mc.player.getZ());
        postJsonAsync("/obsidian/ccg/spot-presence", body, null);
    }

    public static void openPackAsync(String packId, boolean freeDaily, Consumer<List<PulledCard>> onSuccess) {
        JsonObject body = new JsonObject();
        body.addProperty("packId", packId);
        body.addProperty("freeDaily", freeDaily);
        postJsonAsync("/obsidian/ccg/open-pack", body, resp -> {
            if (resp != null && bool(resp, "ok", false) && resp.has("cards") && resp.get("cards").isJsonArray()) {
                List<PulledCard> pulled = new ArrayList<>();
                for (JsonElement el : resp.getAsJsonArray("cards")) {
                    if (!el.isJsonObject()) continue;
                    JsonObject o = el.getAsJsonObject();
                    pulled.add(new PulledCard(str(o, "cardId", "creeper"), bool(o, "isNew", false), str(o, "rarity", "common")));
                }
                requestRefreshNow();
                if (onSuccess != null) onSuccess.accept(pulled);
            } else {
                showToast(resp != null ? str(resp, "error", "Errore apertura pack") : "Connessione launcher assente", 3200L);
            }
        });
    }

    public static void claimMissionAsync(String missionId) {
        JsonObject body = new JsonObject();
        body.addProperty("missionId", missionId);
        postJsonAsync("/obsidian/ccg/claim-mission", body, resp -> {
            if (resp != null && bool(resp, "ok", false)) {
                int reward = resp.has("reward") ? resp.get("reward").getAsInt() : 0;
                showToast("+" + reward + " Coins riscattati!", 2800L);
                requestRefreshNow();
            } else if (resp != null) {
                showToast(str(resp, "error", "Impossibile riscattare"), 2800L);
            }
        });
    }

    public static void salvageCardAsync(String cardId) {
        JsonObject body = new JsonObject();
        body.addProperty("cardId", cardId);
        postJsonAsync("/obsidian/ccg/salvage", body, resp -> {
            if (resp != null && bool(resp, "ok", false)) {
                ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(cardId);
                int c = def != null ? def.salvageCoins : 15;
                showToast("Doppia riciclata: +" + c + " Coins", 2600L);
                requestRefreshNow();
            } else if (resp != null) {
                showToast(str(resp, "error", "Impossibile riciclare"), 2600L);
            }
        });
    }

    public static void createSpotAtLookedBlock(Minecraft mc, String customName) {
        if (mc == null || mc.player == null) return;
        BlockPos pos = mc.player.blockPosition();
        try {
            if (mc.hitResult instanceof BlockHitResult bhr && bhr.getType() == HitResult.Type.BLOCK) {
                pos = bhr.getBlockPos();
            }
        } catch (Throwable ignored) {}
        String name = (customName == null || customName.isBlank()) ? "Banco di " + mc.player.getScoreboardName() : customName.trim();
        JsonObject body = new JsonObject();
        body.addProperty("name", name);
        body.addProperty("worldKey", ObsidianWaypointManager.getCurrentWorldKey(mc));
        body.addProperty("dimension", ObsidianWaypointManager.getCurrentDimension(mc));
        body.addProperty("x", pos.getX());
        body.addProperty("y", pos.getY());
        body.addProperty("z", pos.getZ());
        body.addProperty("radius", 8);
        postJsonAsync("/obsidian/ccg/spot-create", body, resp -> {
            if (resp != null && bool(resp, "ok", false)) {
                showToast("Posto Scambi salvato!", 3000L);
                requestRefreshNow();
            } else {
                showToast(resp != null ? str(resp, "error", "Errore creazione") : "Errore rete", 3000L);
            }
        });
    }

    public static void deleteSpotAsync(String spotId) {
        JsonObject body = new JsonObject();
        body.addProperty("spotId", spotId);
        postJsonAsync("/obsidian/ccg/spot-delete", body, resp -> {
            if (resp != null && bool(resp, "ok", false)) {
                showToast("Posto Scambi rimosso", 2400L);
                requestRefreshNow();
            } else if (resp != null) {
                showToast(str(resp, "error", "Impossibile rimuovere"), 2600L);
            }
        });
    }

    public static void npcTradeAsync(String dealId) {
        Snapshot snap = snapshot;
        JsonObject body = new JsonObject();
        body.addProperty("dealId", dealId);
        body.addProperty("atTradingSpot", snap.inTradingSpot);
        postJsonAsync("/obsidian/ccg/npc-trade", body, resp -> {
            if (resp != null && bool(resp, "ok", false)) {
                String cid = str(resp, "cardId", "");
                ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(cid);
                showToast("Scambio riuscito: " + (def != null ? def.name : cid) + "!", 3200L);
                requestRefreshNow();
            } else if (resp != null) {
                showToast(str(resp, "error", "Scambio non disponibile"), 3000L);
            }
        });
    }

    public static void tradeActionAsync(JsonObject body) {
        postJsonAsync("/obsidian/ccg/trade-action", body, resp -> {
            if (resp != null && !bool(resp, "ok", false)) {
                showToast(str(resp, "error", "Errore scambio"), 2800L);
            }
            requestRefreshNow();
        });
    }

    public static void spinSetWheelAsync(String setId, Consumer<WheelSpinResult> onResult) {
        JsonObject body = new JsonObject();
        body.addProperty("setId", setId == null ? "" : setId);
        postJsonAsync("/obsidian/ccg/spin-wheel", body, resp -> {
            WheelSpinResult parsed;
            if (resp == null || !bool(resp, "ok", false)) {
                String err = resp != null ? str(resp, "error", "Impossibile girare la Ruota") : "Connessione launcher assente";
                showToast(err, 3200L);
                parsed = new WheelSpinResult(false, err, setId, "", false, 0, 0, 0,
                        Collections.emptyList(), null, null, Collections.emptyList(), "");
            } else {
                List<WheelPrize> reel = new ArrayList<>();
                if (resp.has("reel") && resp.get("reel").isJsonArray()) {
                    for (JsonElement el : resp.getAsJsonArray("reel")) {
                        if (el.isJsonObject()) reel.add(parseWheelPrize(el.getAsJsonObject()));
                    }
                }
                WheelPrize prize = (resp.has("prize") && resp.get("prize").isJsonObject())
                        ? parseWheelPrize(resp.getAsJsonObject("prize"))
                        : (!reel.isEmpty() ? reel.get(Math.min(reel.size() - 1, num(resp, "winnerIndex", 0))) : null);
                List<WheelItemDrop> items = parseItemDrops(resp.has("items") ? resp.get("items") : null);
                parsed = new WheelSpinResult(
                        true,
                        null,
                        str(resp, "setId", setId),
                        str(resp, "setName", "Set"),
                        bool(resp, "wasFree", false),
                        num(resp, "costCoins", 0),
                        num(resp, "coins", 0),
                        num(resp, "winnerIndex", Math.max(0, reel.size() - 10)),
                        Collections.unmodifiableList(reel),
                        prize,
                        str(resp, "rewardId", null),
                        items,
                        str(resp, "summaryText", "")
                );
                requestRefreshNow();
            }
            if (onResult != null) {
                Minecraft mc = Minecraft.getInstance();
                if (mc != null) {
                    mc.execute(() -> onResult.accept(parsed));
                } else {
                    onResult.accept(parsed);
                }
            }
        });
    }

    public static void ackRewardsAsync(List<String> rewardIds) {
        if (rewardIds == null || rewardIds.isEmpty()) return;
        JsonObject body = new JsonObject();
        JsonArray arr = new JsonArray();
        for (String id : rewardIds) {
            if (id != null && !id.isBlank()) arr.add(id);
        }
        body.add("rewardIds", arr);
        postJsonAsync("/obsidian/ccg/ack-rewards", body, resp -> requestRefreshNow());
    }

    public static void requestHostGrantAsync(List<String> rewardIds) {
        JsonObject body = new JsonObject();
        JsonArray arr = new JsonArray();
        if (rewardIds != null) {
            for (String id : rewardIds) {
                if (id != null && !id.isBlank()) arr.add(id);
            }
        }
        body.add("rewardIds", arr);
        postJsonAsync("/obsidian/ccg/request-host-grant", body, resp -> {
            if (resp != null && !bool(resp, "ok", false)) {
                showToast(str(resp, "error", "Errore consegna Host World"), 3200L);
            }
        });
    }

    public static void confirmHostGrantDoneAsync(String reqId, String guest, List<String> rewardIds) {
        JsonObject body = new JsonObject();
        body.addProperty("reqId", reqId == null ? "" : reqId);
        body.addProperty("guest", guest == null ? "" : guest);
        JsonArray arr = new JsonArray();
        if (rewardIds != null) {
            for (String id : rewardIds) arr.add(id);
        }
        body.add("rewardIds", arr);
        postJsonAsync("/obsidian/ccg/host-grant-done", body, null);
    }

    private static void postJsonAsync(String path, JsonObject body, Consumer<JsonObject> cb) {
        String raw = GSON.toJson(body);
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + path))
                        .header("Content-Type", "application/json")
                        .timeout(Duration.ofSeconds(4))
                        .POST(HttpRequest.BodyPublishers.ofString(raw, StandardCharsets.UTF_8))
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (cb != null) {
                    JsonObject obj = (resp.statusCode() == 200 && resp.body() != null)
                            ? GSON.fromJson(resp.body(), JsonObject.class)
                            : null;
                    cb.accept(obj);
                }
            } catch (Throwable ignored) {
                if (cb != null) cb.accept(null);
            }
        });
    }

    private static Snapshot parseSnapshot(JsonObject root) {
        Map<String, Integer> owned = new HashMap<>();
        if (root.has("owned") && root.get("owned").isJsonObject()) {
            for (Map.Entry<String, JsonElement> e : root.getAsJsonObject("owned").entrySet()) {
                try {
                    owned.put(e.getKey(), e.getValue().getAsInt());
                } catch (Throwable ignored) {}
            }
        }
        List<MissionItem> missions = new ArrayList<>();
        if (root.has("missions") && root.get("missions").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("missions")) {
                if (!el.isJsonObject()) continue;
                JsonObject m = el.getAsJsonObject();
                missions.add(new MissionItem(
                        str(m, "id", ""), str(m, "title", ""), str(m, "description", ""),
                        str(m, "metric", ""), num(m, "progress", 0), num(m, "target", 1),
                        num(m, "rewardCoins", 0), bool(m, "daily", false), bool(m, "claimed", false)
                ));
            }
        }
        List<TradingSpot> spots = new ArrayList<>();
        if (root.has("tradingSpots") && root.get("tradingSpots").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("tradingSpots")) {
                if (!el.isJsonObject()) continue;
                JsonObject s = el.getAsJsonObject();
                spots.add(new TradingSpot(
                        str(s, "id", ""), str(s, "name", "Banco Scambi"), str(s, "owner", ""),
                        str(s, "worldKey", ""), str(s, "dimension", "minecraft:overworld"),
                        num(s, "x", 0), num(s, "y", 64), num(s, "z", 0), num(s, "radius", 8),
                        s.has("distance") ? s.get("distance").getAsDouble() : 999.0,
                        bool(s, "inRange", false)
                ));
            }
        }
        List<SpotPlayer> nearby = new ArrayList<>();
        if (root.has("nearbySpotPlayers") && root.get("nearbySpotPlayers").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("nearbySpotPlayers")) {
                if (!el.isJsonObject()) continue;
                JsonObject p = el.getAsJsonObject();
                nearby.add(new SpotPlayer(str(p, "username", ""), str(p, "spotId", ""), str(p, "worldKey", "")));
            }
        }
        List<TradeInvite> invites = new ArrayList<>();
        if (root.has("incomingTradeInvites") && root.get("incomingTradeInvites").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("incomingTradeInvites")) {
                if (!el.isJsonObject()) continue;
                JsonObject inv = el.getAsJsonObject();
                invites.add(new TradeInvite(str(inv, "tradeId", ""), str(inv, "from", ""),
                        str(inv, "spotId", ""), str(inv, "spotName", "Posto Scambi")));
            }
        }
        TradeSession active = null;
        if (root.has("activeTrade") && root.get("activeTrade").isJsonObject()) {
            JsonObject tr = root.getAsJsonObject("activeTrade");
            active = new TradeSession(
                    str(tr, "tradeId", ""), str(tr, "partner", ""),
                    str(tr, "spotId", ""), str(tr, "spotName", "Posto Scambi"),
                    parseOffer(tr.has("mine") && tr.get("mine").isJsonObject() ? tr.getAsJsonObject("mine") : null),
                    parseOffer(tr.has("theirs") && tr.get("theirs").isJsonObject() ? tr.getAsJsonObject("theirs") : null),
                    str(tr, "status", "active")
            );
        }
        List<NpcDeal> deals = new ArrayList<>();
        if (root.has("npcDailyDeals") && root.get("npcDailyDeals").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("npcDailyDeals")) {
                if (!el.isJsonObject()) continue;
                JsonObject d = el.getAsJsonObject();
                deals.add(new NpcDeal(
                        str(d, "id", ""), str(d, "title", ""),
                        str(d, "wantCardId", "creeper"), num(d, "wantCount", 1),
                        num(d, "wantCoins", 0), str(d, "giveCardId", "enderman_grass"),
                        bool(d, "completed", false)
                ));
            }
        }
        List<SetProgress> sets = new ArrayList<>();
        if (root.has("sets") && root.get("sets").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("sets")) {
                if (!el.isJsonObject()) continue;
                JsonObject s = el.getAsJsonObject();
                List<WheelPrize> pool = new ArrayList<>();
                if (s.has("prizePool") && s.get("prizePool").isJsonArray()) {
                    for (JsonElement pel : s.getAsJsonArray("prizePool")) {
                        if (pel.isJsonObject()) pool.add(parseWheelPrize(pel.getAsJsonObject()));
                    }
                }
                sets.add(new SetProgress(
                        str(s, "id", ""),
                        str(s, "name", "Set"),
                        str(s, "subtitle", ""),
                        str(s, "rarity", "common"),
                        parseHexRgb(str(s, "accentHex", "#A855F7"), 0xA855F7),
                        num(s, "ownedCount", 0),
                        num(s, "totalCount", 1),
                        bool(s, "completed", false),
                        bool(s, "freeSpinAvailable", false),
                        num(s, "spinsCount", 0),
                        num(s, "reSpinCost", 500),
                        Collections.unmodifiableList(pool)
                ));
            }
        }
        List<WheelHistoryItem> wheelHistory = new ArrayList<>();
        if (root.has("wheelHistory") && root.get("wheelHistory").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("wheelHistory")) {
                if (!el.isJsonObject()) continue;
                JsonObject h = el.getAsJsonObject();
                wheelHistory.add(new WheelHistoryItem(
                        str(h, "id", ""),
                        str(h, "setId", ""),
                        str(h, "prizeTitle", ""),
                        str(h, "prizeSubtitle", ""),
                        str(h, "rarity", "common"),
                        parseHexRgb(str(h, "accentHex", "#A855F7"), 0xA855F7)
                ));
            }
        }
        List<PendingItemReward> pendingRewards = new ArrayList<>();
        if (root.has("pendingItemRewards") && root.get("pendingItemRewards").isJsonArray()) {
            for (JsonElement el : root.getAsJsonArray("pendingItemRewards")) {
                if (!el.isJsonObject()) continue;
                JsonObject pr = el.getAsJsonObject();
                String rar = str(pr, "rarity", "common");
                pendingRewards.add(new PendingItemReward(
                        str(pr, "rewardId", ""),
                        str(pr, "setId", ""),
                        str(pr, "prizeId", ""),
                        str(pr, "prizeTitle", "Premio"),
                        rar,
                        parseHexRgb(str(pr, "accentHex", ""), ObsidianCcgCatalog.rarityColor(rar)),
                        parseItemDrops(pr.has("items") ? pr.get("items") : null)
                ));
            }
        }
        return new Snapshot(
                str(root, "username", "Player"),
                num(root, "coins", 0),
                Collections.unmodifiableMap(owned),
                num(root, "uniqueCount", 0),
                num(root, "totalCards", ObsidianCcgCatalog.CARDS.size()),
                bool(root, "canClaimDailyPack", false),
                Collections.unmodifiableList(missions),
                Collections.unmodifiableList(spots),
                Collections.unmodifiableList(nearby),
                Collections.unmodifiableList(invites),
                active,
                Collections.unmodifiableList(deals),
                bool(root, "inTradingSpot", false),
                str(root, "activeSpotId", null),
                str(root, "activeSpotName", null),
                Collections.unmodifiableList(pendingRewards),
                bool(root, "isHostingWorld", false),
                str(root, "hostingRoomCode", null),
                str(root, "joinedHostRoomCode", null),
                Collections.unmodifiableList(sets),
                num(root, "availableFreeWheels", 0),
                Collections.unmodifiableList(wheelHistory)
        );
    }

    private static List<WheelItemDrop> parseItemDrops(JsonElement arrEl) {
        List<WheelItemDrop> drops = new ArrayList<>();
        if (arrEl == null || !arrEl.isJsonArray()) return drops;
        for (JsonElement el : arrEl.getAsJsonArray()) {
            if (!el.isJsonObject()) continue;
            JsonObject o = el.getAsJsonObject();
            Map<String, Integer> ench = new HashMap<>();
            if (o.has("enchantments") && o.get("enchantments").isJsonObject()) {
                for (Map.Entry<String, JsonElement> e : o.getAsJsonObject("enchantments").entrySet()) {
                    try {
                        ench.put(e.getKey(), e.getValue().getAsInt());
                    } catch (Throwable ignored) {}
                }
            }
            drops.add(new WheelItemDrop(
                    str(o, "itemId", "diamond"),
                    num(o, "count", 1),
                    str(o, "label", null),
                    ench,
                    str(o, "potionId", null)
            ));
        }
        return Collections.unmodifiableList(drops);
    }

    private static WheelPrize parseWheelPrize(JsonObject o) {
        String rar = str(o, "rarity", "common");
        return new WheelPrize(
                str(o, "id", ""),
                str(o, "title", "Premio"),
                str(o, "subtitle", ""),
                str(o, "category", "ITEM"),
                rar,
                str(o, "kind", "item"),
                parseHexRgb(str(o, "accentHex", ""), ObsidianCcgCatalog.rarityColor(rar)),
                str(o, "displayItemId", "diamond"),
                num(o, "displayCount", 1),
                parseItemDrops(o.has("items") ? o.get("items") : null)
        );
    }

    private static int parseHexRgb(String hex, int fallback) {
        if (hex == null || hex.isBlank()) return fallback;
        try {
            String clean = hex.startsWith("#") ? hex.substring(1) : hex;
            return Integer.parseInt(clean, 16) & 0xFFFFFF;
        } catch (Throwable ignored) {
            return fallback;
        }
    }

    private static TradeOffer parseOffer(JsonObject o) {
        if (o == null) return new TradeOffer(Collections.emptyList(), 0, false);
        List<String> cards = new ArrayList<>();
        if (o.has("cards") && o.get("cards").isJsonArray()) {
            for (JsonElement el : o.getAsJsonArray("cards")) {
                if (el != null && !el.isJsonNull()) cards.add(el.getAsString());
            }
        }
        return new TradeOffer(cards, num(o, "coins", 0), bool(o, "ready", false));
    }

    private static String enc(String s) {
        return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8);
    }

    private static String str(JsonObject o, String k, String fallback) {
        return (o.has(k) && !o.get(k).isJsonNull()) ? o.get(k).getAsString() : fallback;
    }

    private static int num(JsonObject o, String k, int fallback) {
        try {
            return (o.has(k) && !o.get(k).isJsonNull()) ? o.get(k).getAsInt() : fallback;
        } catch (Throwable ignored) {
            return fallback;
        }
    }

    private static boolean bool(JsonObject o, String k, boolean fallback) {
        try {
            return (o.has(k) && !o.get(k).isJsonNull()) ? o.get(k).getAsBoolean() : fallback;
        } catch (Throwable ignored) {
            return fallback;
        }
    }
}
