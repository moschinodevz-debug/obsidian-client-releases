package com.obsidian.social;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.fabricmc.api.ClientModInitializer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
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
    private static volatile Path cacheDir;

    public static final class PeerInfo {
        public final String username;
        public final String badge;
        public final int badgeColorInt;
        public final boolean hasCustomSkin;
        public final String capeId;
        public final String skinModel;

        public PeerInfo(String username, String badge, int badgeColorInt, boolean hasCustomSkin, String capeId, String skinModel) {
            this.username = username;
            this.badge = badge;
            this.badgeColorInt = badgeColorInt;
            this.hasCustomSkin = hasCustomSkin;
            this.capeId = capeId;
            this.skinModel = skinModel;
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
                    Thread.sleep(5000L);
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

    private static int parseHexColor(String hex, int fallback) {
        if (hex == null || hex.isBlank()) return fallback;
        try {
            String clean = hex.startsWith("#") ? hex.substring(1) : hex;
            return Integer.parseInt(clean, 16) & 0xFFFFFF;
        } catch (Exception e) {
            return fallback;
        }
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

        JsonArray arr = root.getAsJsonArray("peers");
        Map<String, PeerInfo> next = new ConcurrentHashMap<>();
        for (JsonElement el : arr) {
            if (!el.isJsonObject()) continue;
            JsonObject obj = el.getAsJsonObject();
            String username = obj.has("username") && !obj.get("username").isJsonNull() ? obj.get("username").getAsString() : "";
            if (username.isBlank()) continue;
            String badge = obj.has("badge") && !obj.get("badge").isJsonNull() ? obj.get("badge").getAsString() : "OBSIDIAN";
            String colorStr = obj.has("badgeColor") && !obj.get("badgeColor").isJsonNull() ? obj.get("badgeColor").getAsString() : "#A855F7";
            boolean hasCustomSkin = obj.has("hasCustomSkin") && obj.get("hasCustomSkin").getAsBoolean();
            String capeId = obj.has("capeId") && !obj.get("capeId").isJsonNull() ? obj.get("capeId").getAsString() : null;
            String skinModel = obj.has("skinModel") && !obj.get("skinModel").isJsonNull() ? obj.get("skinModel").getAsString() : "classic";

            next.put(
                    username.toLowerCase(Locale.ROOT),
                    new PeerInfo(username, badge, parseHexColor(colorStr, 0xA855F7), hasCustomSkin, capeId, skinModel)
            );
        }

        PEERS.clear();
        PEERS.putAll(next);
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
            String skinUrl = obj.has("skinUrl") && !obj.get("skinUrl").isJsonNull() ? obj.get("skinUrl").getAsString() : null;
            String capeUrl = obj.has("capeUrl") && !obj.get("capeUrl").isJsonNull() ? obj.get("capeUrl").getAsString() : null;
            String model = obj.has("model") && !obj.get("model").isJsonNull() ? obj.get("model").getAsString() : "WIDE";
            String hash = obj.has("hash") && !obj.get("hash").isJsonNull() ? obj.get("hash").getAsString() : "default";
            return new ResolvedSkin(found, skinUrl, capeUrl, model, hash);
        } catch (Exception e) {
            return null;
        }
    }
}
