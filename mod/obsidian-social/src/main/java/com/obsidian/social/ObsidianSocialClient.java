package com.obsidian.social;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.commands.SuggestionBox;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.awt.Color;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class ObsidianSocialClient implements ClientModInitializer {
    public static final Logger LOGGER = LoggerFactory.getLogger("ObsidianSocial");
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .build();
    public static final ExecutorService IO_POOL = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "ObsidianSocial-IO");
        t.setDaemon(true);
        return t;
    });

    private static volatile String serverBaseUrl = resolveBaseUrl();
    private static final Map<String, PeerInfo> PEERS = new ConcurrentHashMap<>();
    private static final Map<String, PeerInfo> TAG_PEER_CACHE =
            Collections.synchronizedMap(new LinkedHashMap<String, PeerInfo>(256, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, PeerInfo> eldest) {
                    return size() > 256;
                }
            });
    private static volatile Path cacheDir;
    private static volatile String skinPriority = "server";
    private static volatile long skinRevision = 1L;
    private static volatile boolean autoSyncSkinsRestorer = true;
    private static volatile String selfSkinUsername = null;
    private static volatile String selfSkinHash = null;
    private static volatile String selfSkinCommand = null;

    private static final Map<String, String> APPLIED_SERVER_SKIN_HASH = new ConcurrentHashMap<>();
    private static volatile String activeServerKey = null;
    private static volatile long joinedServerAtMs = 0L;
    private static volatile long lastSkinCmdSentAtMs = 0L;
    private static volatile long lastAutoSkinCheckAtMs = 0L;

    public static final class PeerInfo {
        public final String username;
        public final String badge;
        public final int badgeColorInt;
        public final String logoColor;
        public final String badgeId;
        public final String nametagStyle;
        public final boolean hasCustomSkin;
        public final String capeId;
        public final String wingsId;
        public final String haloId;
        public final String bandanaId;
        public final String petId;
        public final String auraId;
        public final String backId;
        public final String skinModel;

        public PeerInfo(
                String username,
                String badge,
                int badgeColorInt,
                String logoColor,
                String badgeId,
                String nametagStyle,
                boolean hasCustomSkin,
                String capeId,
                String wingsId,
                String haloId,
                String bandanaId,
                String petId,
                String auraId,
                String backId,
                String skinModel
        ) {
            this.username = username;
            this.badge = badge;
            this.badgeColorInt = badgeColorInt;
            this.logoColor = logoColor != null && !logoColor.isBlank() ? logoColor : "purple";
            this.badgeId = sanitizeBadgeId(badgeId);
            this.nametagStyle = nametagStyle != null && !nametagStyle.isBlank() ? nametagStyle : "minimal";
            this.hasCustomSkin = hasCustomSkin;
            this.capeId = capeId;
            this.wingsId = wingsId;
            this.haloId = haloId;
            this.bandanaId = bandanaId;
            this.petId = petId;
            this.auraId = auraId;
            this.backId = backId;
            this.skinModel = skinModel;
        }

        public boolean hasAny3DCosmetic() {
            return notBlank(wingsId) || notBlank(haloId) || notBlank(bandanaId)
                    || notBlank(petId) || notBlank(auraId) || notBlank(backId);
        }

        private static boolean notBlank(String s) {
            return s != null && !s.isBlank();
        }
    }

    public static final class ResolvedSkin {
        public final boolean found;
        public final String skinUrl;
        public final String capeUrl;
        public final String model;
        public final String hash;

        public ResolvedSkin(boolean found, String skinUrl, String capeUrl, String model, String hash) {
            this.found = found;
            this.skinUrl = skinUrl;
            this.capeUrl = capeUrl;
            this.model = model;
            this.hash = hash;
        }
    }

    private static String sanitizeBadgeId(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String clean = raw.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_]", "");
        return clean.isEmpty() ? null : clean;
    }

    public static int resolveLogoTintRgb(String logoColor) {
        if (logoColor == null || logoColor.isBlank()) return 0xA855F7;
        return switch (logoColor.toLowerCase(Locale.ROOT)) {
            case "admin" -> 0xEF4444;
            case "agent" -> 0xD946EF;
            case "tester" -> 0xFACC15;
            case "support" -> 0x06B6D4;
            case "emerald" -> 0x10B981;
            case "none" -> 0xFFFFFF;
            case "chroma" -> {
                float hue = (System.currentTimeMillis() % 3000L) / 3000.0f;
                yield Color.HSBtoRGB(hue, 0.78f, 1.0f) & 0xFFFFFF;
            }
            default -> 0xA855F7;
        };
    }

    private static String resolveBaseUrl() {
        String prop = System.getProperty("obsidian.skin.server");
        if (prop == null || prop.isBlank()) {
            prop = System.getenv("OBSIDIAN_SKIN_SERVER");
        }
        if (prop == null || prop.isBlank()) {
            prop = "http://127.0.0.1:25586";
        }
        return prop.endsWith("/") ? prop.substring(0, prop.length() - 1) : prop;
    }

    @Override
    public void onInitializeClient() {
        ObsidianHudConfig.init();
        serverBaseUrl = resolveBaseUrl();
        try {
            cacheDir = Files.createTempDirectory("obsidian-skin-cache");
            cacheDir.toFile().deleteOnExit();
        } catch (Exception e) {
            cacheDir = Path.of(System.getProperty("java.io.tmpdir"), "obsidian-skin-cache");
        }

        LOGGER.info("[ObsidianSocial] Initialized with local resolver {}", serverBaseUrl);

        Thread poller = new Thread(() -> {
            while (true) {
                try {
                    refreshPeers();
                } catch (Exception ignored) {
                }
                try {
                    Thread.sleep(3000L);
                } catch (InterruptedException e) {
                    return;
                }
            }
        }, "ObsidianSocial-PeersPoller");
        poller.setDaemon(true);
        poller.start();
    }

    public static Path getCacheDir() {
        if (cacheDir == null) {
            cacheDir = Path.of(System.getProperty("java.io.tmpdir"), "obsidian-skin-cache");
            try {
                Files.createDirectories(cacheDir);
            } catch (Exception ignored) {
            }
        }
        return cacheDir;
    }

    public static String getSkinPriority() {
        return skinPriority;
    }

    public static long getSkinRevision() {
        return skinRevision;
    }

    public static void bumpSkinRevision() {
        skinRevision++;
    }

    public static void rememberTagPeer(String rawTagText, PeerInfo peer) {
        if (rawTagText != null && peer != null) {
            TAG_PEER_CACHE.put(rawTagText, peer);
        }
    }

    public static PeerInfo findTagPeer(String rawTagText) {
        if (rawTagText == null) return null;
        return TAG_PEER_CACHE.get(rawTagText);
    }

    private static int parseHexColor(String hex, int fallback) {
        if (hex == null || hex.isBlank()) return fallback;
        try {
            String clean = hex.startsWith("#") ? hex.substring(1) : hex;
            return Integer.parseInt(clean, 16) & 0xFFFFFF;
        } catch (Exception e) {
            return fallback;
        }
    }

    private static String optStr(JsonObject obj, String key) {
        return obj.has(key) && !obj.get(key).isJsonNull() ? obj.get(key).getAsString() : null;
    }

    private static void refreshPeers() throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(serverBaseUrl + "/obsidian/peers.json"))
                .timeout(Duration.ofSeconds(3))
                .GET()
                .build();
        HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() != 200 || resp.body() == null) return;

        JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
        if (root == null || !root.has("peers") || !root.get("peers").isJsonArray()) return;

        boolean skinStateChanged = false;
        String nextPriority = optStr(root, "skinPriority");
        if (nextPriority != null && !nextPriority.isBlank() && !nextPriority.equalsIgnoreCase(skinPriority)) {
            skinPriority = nextPriority.toLowerCase(Locale.ROOT);
            skinStateChanged = true;
        }

        if (root.has("autoSyncSkinsRestorer") && !root.get("autoSyncSkinsRestorer").isJsonNull()) {
            autoSyncSkinsRestorer = root.get("autoSyncSkinsRestorer").getAsBoolean();
        }
        if (root.has("selfSkinSync") && root.get("selfSkinSync").isJsonObject()) {
            JsonObject ss = root.getAsJsonObject("selfSkinSync");
            selfSkinUsername = optStr(ss, "username");
            selfSkinHash = optStr(ss, "hash");
            selfSkinCommand = optStr(ss, "command");
        } else {
            selfSkinUsername = null;
            selfSkinHash = null;
            selfSkinCommand = null;
        }

        JsonArray arr = root.getAsJsonArray("peers");
        Map<String, PeerInfo> next = new ConcurrentHashMap<>();
        for (JsonElement el : arr) {
            if (!el.isJsonObject()) continue;
            JsonObject obj = el.getAsJsonObject();
            String username = optStr(obj, "username");
            if (username == null || username.isBlank()) continue;
            String badge = optStr(obj, "badge");
            if (badge == null || badge.isBlank()) badge = "OBSIDIAN";
            String colorStr = optStr(obj, "badgeColor");
            String logoColor = optStr(obj, "logoColor");
            String badgeId = optStr(obj, "badgeId");
            String nametagStyle = optStr(obj, "nametagStyle");
            boolean hasCustomSkin = obj.has("hasCustomSkin") && !obj.get("hasCustomSkin").isJsonNull() && obj.get("hasCustomSkin").getAsBoolean();
            String capeId = optStr(obj, "capeId");
            String wingsId = optStr(obj, "wingsId");
            String haloId = optStr(obj, "haloId");
            String bandanaId = optStr(obj, "bandanaId");
            String petId = optStr(obj, "petId");
            String auraId = optStr(obj, "auraId");
            String backId = optStr(obj, "backId");
            String skinModel = optStr(obj, "skinModel");
            if (skinModel == null || skinModel.isBlank()) skinModel = "classic";

            String k = username.toLowerCase(Locale.ROOT);
            PeerInfo prev = PEERS.get(k);
            if (prev == null
                    || prev.hasCustomSkin != hasCustomSkin
                    || !Objects.equals(prev.capeId, capeId)
                    || !Objects.equals(prev.skinModel, skinModel)) {
                skinStateChanged = true;
                ObsidianSkinBridge.clearUser(username);
            }

            next.put(
                    k,
                    new PeerInfo(
                            username,
                            badge,
                            parseHexColor(colorStr, 0xA855F7),
                            logoColor,
                            badgeId,
                            nametagStyle,
                            hasCustomSkin,
                            capeId,
                            wingsId,
                            haloId,
                            bandanaId,
                            petId,
                            auraId,
                            backId,
                            skinModel
                    )
            );
        }

        PEERS.clear();
        PEERS.putAll(next);

        if (skinStateChanged) {
            ObsidianSkinBridge.clearAll();
            bumpSkinRevision();
        }
    }

    public static PeerInfo getPeer(String username) {
        if (username == null || username.isBlank()) return null;
        return PEERS.get(username.toLowerCase(Locale.ROOT));
    }

    public static int getPeerCount() {
        return PEERS.size();
    }

    public static boolean hasCustomOverride(String username) {
        PeerInfo p = getPeer(username);
        return p != null && (p.hasCustomSkin || (p.capeId != null && !p.capeId.isBlank()));
    }

    public static ResolvedSkin resolveSkin(String username) {
        if (username == null || username.isBlank()) return null;
        try {
            String encoded = java.net.URLEncoder.encode(username.trim(), java.nio.charset.StandardCharsets.UTF_8);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(serverBaseUrl + "/obsidian/resolve-skin?name=" + encoded))
                    .timeout(Duration.ofSeconds(8))
                    .GET()
                    .build();
            HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200 || resp.body() == null) return null;

            JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
            if (obj == null) return null;

            boolean found = obj.has("found") && obj.get("found").getAsBoolean();
            String skinUrl = optStr(obj, "skinUrl");
            String capeUrl = optStr(obj, "capeUrl");
            String model = optStr(obj, "model");
            if (model == null || model.isBlank()) model = "WIDE";
            String hash = optStr(obj, "hash");
            if (hash == null || hash.isBlank()) hash = "default";
            return new ResolvedSkin(found, skinUrl, capeUrl, model, hash);
        } catch (Exception e) {
            return null;
        }
    }

    public static void tickAutoSkinsRestorer() {
        try {
            if (!autoSyncSkinsRestorer) return;
            Minecraft mc = Minecraft.getInstance();
            if (mc == null || mc.player == null || mc.level == null) {
                activeServerKey = null;
                joinedServerAtMs = 0L;
                return;
            }

            ClientPacketListener conn = mc.getConnection();
            if (conn == null) {
                activeServerKey = null;
                joinedServerAtMs = 0L;
                return;
            }

            ServerData serverData = conn.getServerData();
            if (serverData == null || serverData.ip == null || serverData.ip.isBlank()) {
                activeServerKey = null;
                joinedServerAtMs = 0L;
                return;
            }

            String playerName = mc.player.getScoreboardName();
            if (playerName == null || playerName.isBlank()) return;

            String serverKey = serverData.ip.trim().toLowerCase(Locale.ROOT)
                    + "|" + playerName.toLowerCase(Locale.ROOT);
            long now = System.currentTimeMillis();
            if (!serverKey.equals(activeServerKey)) {
                activeServerKey = serverKey;
                joinedServerAtMs = now;
                return;
            }

            if (now - joinedServerAtMs < 2500L) return;

            String targetUser = selfSkinUsername;
            String targetHash = selfSkinHash;
            String targetCmd = selfSkinCommand;
            if (targetUser == null || targetHash == null || targetHash.isBlank()
                    || targetCmd == null || targetCmd.isBlank()) {
                return;
            }
            if (!targetUser.equalsIgnoreCase(playerName)) {
                return;
            }

            if (targetHash.equals(APPLIED_SERVER_SKIN_HASH.get(serverKey))) {
                return;
            }
            if (now - lastSkinCmdSentAtMs < 6000L || now - lastAutoSkinCheckAtMs < 500L) {
                return;
            }
            lastAutoSkinCheckAtMs = now;

            SuggestionBox suggestions = conn.commandSuggestions();
            if (suggestions == null) return;
            JsonElement reportEl = suggestions.dumpReport();
            if (reportEl == null || !reportEl.isJsonObject()) return;
            JsonObject reportObj = reportEl.getAsJsonObject();
            if (!reportObj.has("children") || !reportObj.get("children").isJsonObject()) return;
            JsonObject children = reportObj.getAsJsonObject("children");
            if (!children.has("skin")) return;

            String cleanCmd = targetCmd.startsWith("/") ? targetCmd.substring(1) : targetCmd;
            if (cleanCmd.isBlank()) return;

            APPLIED_SERVER_SKIN_HASH.put(serverKey, targetHash);
            lastSkinCmdSentAtMs = now;
            conn.sendCommand(cleanCmd);
            LOGGER.info("[ObsidianSocial] Auto-synced server skin on {} via /{}", serverData.ip, cleanCmd);
        } catch (Throwable ignored) {
        }
    }
}
