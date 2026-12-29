package com.obsidian.social;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.platform.InputConstants;
import com.mojang.brigadier.CommandDispatcher;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.commands.CommandBox;
import net.minecraft.commands.SuggestionBox;
import net.minecraft.network.chat.FontDescription;
import net.minecraft.resources.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.awt.Color;
import java.lang.reflect.Field;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class ObsidianSocialClient implements ClientModInitializer {
    public static final Logger LOGGER = LoggerFactory.getLogger("ObsidianSocial");
    public static final FontDescription OBSIDIAN_ICON_FONT =
            new FontDescription.Resource(Identifier.fromNamespaceAndPath("obsidian_social", "icons"));
    private static final Gson GSON = new Gson();
    private static final Gson GSON_NULLS = new GsonBuilder().serializeNulls().create();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .build();
    public static final ExecutorService IO_POOL = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "ObsidianSocial-IO");
        t.setDaemon(true);
        return t;
    });

    private static final long MOD_BOOT_MS = System.currentTimeMillis();
    private static volatile String serverBaseUrl = resolveBaseUrl();

    public static String getServerBaseUrl() {
        return serverBaseUrl;
    }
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
    private static volatile String selfSkinFallbackCommand = null;
    private static volatile List<String> localEmoteWheel = Collections.emptyList();
    private static volatile String localAnimationPack = "default";
    private static volatile LocalCosmetics localCosmetics = new LocalCosmetics();
    private static volatile long lastLocalCosmeticEditMs = 0L;
    private static volatile boolean xaeroKeysSanitized = false;

    public static final class LocalCosmetics {
        public volatile String capeId = null;
        public volatile String wingsId = null;
        public volatile String haloId = null;
        public volatile String bandanaId = null;
        public volatile String petId = null;
        public volatile String auraId = null;
        public volatile String backId = null;
        public volatile String suitId = null;
        public volatile String companionId = null;
        public volatile String trailId = null;
        public volatile String killEffectId = null;
        public volatile String skinModel = "classic";
        public volatile String auraColor = "#A855F7";
        public volatile String logoColor = "purple";
        public volatile String badgeId = "obsidian_plus";
        public volatile String nametagStyle = "minimal";

        public String get(String slotKey) {
            if (slotKey == null) return null;
            return switch (slotKey) {
                case "capeId" -> capeId;
                case "wingsId" -> wingsId;
                case "haloId" -> haloId;
                case "bandanaId" -> bandanaId;
                case "petId" -> petId;
                case "auraId" -> auraId;
                case "backId" -> backId;
                case "suitId" -> suitId;
                case "companionId" -> companionId;
                case "trailId" -> trailId;
                case "killEffectId" -> killEffectId;
                case "skinModel" -> skinModel;
                case "badgeId" -> badgeId;
                case "logoColor" -> logoColor;
                case "auraColor" -> auraColor;
                default -> null;
            };
        }

        public void set(String slotKey, String value) {
            String clean = (value == null || value.isBlank()) ? null : value.trim();
            if (slotKey == null) return;
            switch (slotKey) {
                case "capeId" -> capeId = clean;
                case "wingsId" -> wingsId = clean;
                case "haloId" -> haloId = clean;
                case "bandanaId" -> bandanaId = clean;
                case "petId" -> petId = clean;
                case "auraId" -> auraId = clean;
                case "backId" -> backId = clean;
                case "suitId" -> suitId = clean;
                case "companionId" -> companionId = clean;
                case "trailId" -> trailId = clean;
                case "killEffectId" -> killEffectId = clean;
                case "skinModel" -> skinModel = "slim".equalsIgnoreCase(clean) ? "slim" : "classic";
                case "badgeId" -> { if (clean != null) badgeId = clean; }
                case "logoColor" -> { if (clean != null) logoColor = clean; }
                case "auraColor" -> { if (clean != null) auraColor = clean; }
                default -> {}
            }
        }

        public void clearAllEquipment() {
            capeId = null;
            wingsId = null;
            haloId = null;
            bandanaId = null;
            petId = null;
            auraId = null;
            backId = null;
            suitId = null;
            companionId = null;
            trailId = null;
            killEffectId = null;
        }
    }
    private static final Pattern MC_COLOR_STRIP = Pattern.compile("\u00A7[0-9a-fklmnorA-FKLMNOR]");

    private static final Map<String, String> CONFIRMED_SERVER_SKIN_HASH = new ConcurrentHashMap<>();
    private static final Map<String, Integer> SERVER_SKIN_ATTEMPTS = new ConcurrentHashMap<>();
    private static final Map<String, Integer> SERVER_AUTHGUARD_ATTEMPTS = new ConcurrentHashMap<>();
    private static volatile String activeServerKey = null;
    private static volatile long joinedServerAtMs = 0L;
    private static volatile double joinedSpawnX = 0.0;
    private static volatile double joinedSpawnZ = 0.0;
    private static volatile long lastSkinCmdSentAtMs = 0L;
    private static volatile long lastAutoSkinCheckAtMs = 0L;
    private static volatile Field suggestionDispatcherField;
    private static volatile boolean suggestionDispatcherChecked = false;
    private static volatile Object cachedCommandTreeOwner = null;
    private static volatile boolean cachedHasSkinCommand = false;
    private static volatile long lastAuthGuardAttemptMs = 0L;
    private static volatile boolean usedFallbackCommand = false;
    private static volatile boolean loginConfirmedInSession = false;
    private static volatile boolean serverRequestedLogin = false;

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
        public final String suitId;
        public final String companionId;
        public final String trailId;
        public final String killEffectId;
        public final String animationPack;
        public final String emoteId;
        public final long emoteStartedAt;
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
                String suitId,
                String companionId,
                String trailId,
                String killEffectId,
                String animationPack,
                String emoteId,
                long emoteStartedAt,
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
            this.suitId = suitId;
            this.companionId = companionId;
            this.trailId = trailId;
            this.killEffectId = killEffectId;
            this.animationPack = (animationPack != null && !animationPack.isBlank()) ? animationPack.toLowerCase(Locale.ROOT) : "default";
            this.emoteId = emoteId;
            this.emoteStartedAt = emoteStartedAt;
            this.skinModel = skinModel;
        }

        public boolean hasAny3DCosmetic() {
            return notBlank(wingsId) || notBlank(haloId) || notBlank(bandanaId)
                    || notBlank(petId) || notBlank(auraId) || notBlank(backId)
                    || notBlank(suitId) || notBlank(companionId);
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

    private static final Map<String, String> BADGE_GLYPHS = createBadgeGlyphMap();
    private static final Map<String, Identifier> BADGE_TEXTURES = new ConcurrentHashMap<>();

    private static Map<String, String> createBadgeGlyphMap() {
        Map<String, String> m = new LinkedHashMap<>();
        m.put("amethyst", "\uE910");
        m.put("bolt", "\uE911");
        m.put("bow", "\uE912");
        m.put("cat", "\uE913");
        m.put("check", "\uE914");
        m.put("compass", "\uE915");
        m.put("crown", "\uE916");
        m.put("crystal", "\uE917");
        m.put("diamond", "\uE918");
        m.put("dragon", "\uE919");
        m.put("emerald", "\uE91A");
        m.put("ender_eye", "\uE91B");
        m.put("flame", "\uE91C");
        m.put("gamepad", "\uE91D");
        m.put("gapple", "\uE91E");
        m.put("ghost", "\uE91F");
        m.put("globe", "\uE920");
        m.put("halo", "\uE921");
        m.put("heart", "\uE922");
        m.put("infinity", "\uE923");
        m.put("moon", "\uE924");
        m.put("music", "\uE925");
        m.put("obsidian_plus", "\uE926");
        m.put("pickaxe", "\uE927");
        m.put("potion", "\uE928");
        m.put("rocket", "\uE929");
        m.put("shield", "\uE92A");
        m.put("skull", "\uE92B");
        m.put("snowflake", "\uE92C");
        m.put("star", "\uE92D");
        m.put("sun", "\uE92E");
        m.put("sword", "\uE92F");
        m.put("trophy", "\uE930");
        m.put("tux", "\uE931");
        m.put("wings", "\uE932");
        m.put("wrench", "\uE933");
        return Collections.unmodifiableMap(m);
    }

    public static String resolveBadgeGlyph(String badgeId) {
        String clean = sanitizeBadgeId(badgeId);
        if (clean == null || "none".equals(clean)) return null;
        return BADGE_GLYPHS.get(clean);
    }

    public static Identifier resolveBadgeTexture(String badgeId) {
        String clean = sanitizeBadgeId(badgeId);
        if (clean == null || "none".equals(clean) || !BADGE_GLYPHS.containsKey(clean)) return null;
        return BADGE_TEXTURES.computeIfAbsent(
                clean,
                id -> Identifier.fromNamespaceAndPath("obsidian_social", "textures/badges/" + id + ".png")
        );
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

    /**
     * Keeps logo_block.png bright and unmistakable above player heads (full color by default,
     * soft pastel mix for rank themes so dark obsidian pixels never vanish).
     */
    public static int resolveNametagIconRgb(String logoColor) {
        if (logoColor == null || logoColor.isBlank()
                || "purple".equalsIgnoreCase(logoColor)
                || "none".equalsIgnoreCase(logoColor)) {
            return 0xFFFFFF;
        }
        int base = resolveLogoTintRgb(logoColor);
        int r = Math.min(255, ((base >> 16) & 0xFF) / 2 + 128);
        int g = Math.min(255, ((base >> 8) & 0xFF) / 2 + 128);
        int b = Math.min(255, (base & 0xFF) / 2 + 128);
        return (r << 16) | (g << 8) | b;
    }

    public static PeerInfo findPeerInRawNameTag(String rawText) {
        if (rawText == null || rawText.isBlank()) return null;
        String clean = MC_COLOR_STRIP.matcher(rawText).replaceAll("").trim().toLowerCase(Locale.ROOT);
        if (clean.isEmpty()) return null;
        for (Map.Entry<String, PeerInfo> entry : PEERS.entrySet()) {
            String uname = entry.getKey();
            if (clean.equals(uname)) return entry.getValue();
            int idx = clean.indexOf(uname);
            if (idx >= 0) {
                boolean leftOk = idx == 0 || !Character.isLetterOrDigit(clean.charAt(idx - 1));
                int endIdx = idx + uname.length();
                boolean rightOk = endIdx >= clean.length() || !Character.isLetterOrDigit(clean.charAt(endIdx));
                if (leftOk && rightOk) {
                    return entry.getValue();
                }
            }
        }
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.getUser() != null && mc.getUser().getName() != null) {
            String selfLow = mc.getUser().getName().toLowerCase(Locale.ROOT);
            int idx = clean.indexOf(selfLow);
            if (idx >= 0) {
                boolean leftOk = idx == 0 || !Character.isLetterOrDigit(clean.charAt(idx - 1));
                int endIdx = idx + selfLow.length();
                boolean rightOk = endIdx >= clean.length() || !Character.isLetterOrDigit(clean.charAt(endIdx));
                if (leftOk && rightOk) {
                    return getPeer(mc.getUser().getName());
                }
            }
        }
        return null;
    }

    public static List<String> getLocalEmoteWheel() {
        return localEmoteWheel;
    }

    public static void setLocalEmoteWheelSlot(int slotIdx, String emoteId) {
        if (emoteId == null || emoteId.isBlank() || slotIdx < 0 || slotIdx >= 8) return;
        List<String> updated = new ArrayList<>(8);
        for (com.obsidian.social.emote.ObsidianEmoteController.EmoteDef def
                : com.obsidian.social.emote.ObsidianEmoteController.getWheelEmotes()) {
            updated.add(def.id);
        }
        while (updated.size() < 8) {
            updated.add(com.obsidian.social.emote.ObsidianEmoteController.EMOTES.get(updated.size()).id);
        }
        int existing = updated.indexOf(emoteId);
        if (existing >= 0 && existing != slotIdx) {
            String prev = updated.get(slotIdx);
            updated.set(slotIdx, emoteId);
            updated.set(existing, prev);
        } else {
            updated.set(slotIdx, emoteId);
        }
        localEmoteWheel = Collections.unmodifiableList(updated);
        String joined = String.join(",", updated);
        IO_POOL.execute(() -> {
            try {
                String encoded = java.net.URLEncoder.encode(joined, java.nio.charset.StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(serverBaseUrl + "/obsidian/set-wheel?ids=" + encoded))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Exception ignored) {
            }
        });
    }

    public static String getLocalAnimationPack() {
        return localAnimationPack;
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
        loadLocalCosmeticsFromDisk();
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

    public record HealthSnap(float hp, float maxHp, float absorption) {}

    private static final Map<String, HealthSnap> PLAYER_HEALTH_CACHE =
            Collections.synchronizedMap(new LinkedHashMap<String, HealthSnap>(256, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, HealthSnap> eldest) {
                    return size() > 256;
                }
            });

    public static void rememberPlayerHealth(String rawTagText, String playerName, float hp, float maxHp, float absorption) {
        HealthSnap snap = new HealthSnap(Math.max(0f, hp), Math.max(1f, maxHp), Math.max(0f, absorption));
        if (rawTagText != null && !rawTagText.isBlank()) {
            PLAYER_HEALTH_CACHE.put(rawTagText, snap);
        }
        if (playerName != null && !playerName.isBlank()) {
            PLAYER_HEALTH_CACHE.put(playerName.trim().toLowerCase(Locale.ROOT), snap);
        }
    }

    public static HealthSnap findPlayerHealth(String rawTagText, String fallbackName) {
        if (rawTagText != null) {
            HealthSnap exact = PLAYER_HEALTH_CACHE.get(rawTagText);
            if (exact != null) return exact;
            String clean = MC_COLOR_STRIP.matcher(rawTagText).replaceAll("")
                    .replaceAll("[\uE900-\uE93F]", "").trim().toLowerCase(Locale.ROOT);
            if (!clean.isEmpty()) {
                HealthSnap byClean = PLAYER_HEALTH_CACHE.get(clean);
                if (byClean != null) return byClean;
                String[] toks = clean.split("\\s+");
                for (String tok : toks) {
                    if (tok.length() >= 3) {
                        HealthSnap byTok = PLAYER_HEALTH_CACHE.get(tok);
                        if (byTok != null) return byTok;
                    }
                }
            }
        }
        if (fallbackName != null && !fallbackName.isBlank()) {
            return PLAYER_HEALTH_CACHE.get(fallbackName.trim().toLowerCase(Locale.ROOT));
        }
        return null;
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
        if (root.has("localAnimationPack") && !root.get("localAnimationPack").isJsonNull()) {
            String pack = root.get("localAnimationPack").getAsString();
            localAnimationPack = (pack != null && !pack.isBlank()) ? pack.trim().toLowerCase(Locale.ROOT) : "default";
        }
        if (root.has("localEmoteWheel") && root.get("localEmoteWheel").isJsonArray()) {
            List<String> wheel = new ArrayList<>();
            for (JsonElement wel : root.getAsJsonArray("localEmoteWheel")) {
                if (wel != null && !wel.isJsonNull()) {
                    String eid = wel.getAsString();
                    if (eid != null && !eid.isBlank()) wheel.add(eid.trim());
                }
            }
            if (!wheel.isEmpty()) {
                localEmoteWheel = Collections.unmodifiableList(wheel);
            }
        }
        if (root.has("selfSkinSync") && root.get("selfSkinSync").isJsonObject()) {
            JsonObject ss = root.getAsJsonObject("selfSkinSync");
            selfSkinUsername = optStr(ss, "username");
            selfSkinHash = optStr(ss, "hash");
            selfSkinCommand = optStr(ss, "command");
            selfSkinFallbackCommand = optStr(ss, "fallbackCommand");
        } else {
            selfSkinUsername = null;
            selfSkinHash = null;
            selfSkinCommand = null;
            selfSkinFallbackCommand = null;
        }

        String selfLowForGuard = null;
        try {
            Minecraft mcGuard = Minecraft.getInstance();
            if (mcGuard != null && mcGuard.getUser() != null && mcGuard.getUser().getName() != null) {
                selfLowForGuard = mcGuard.getUser().getName().toLowerCase(Locale.ROOT);
            }
        } catch (Throwable ignored) {}
        boolean preserveSelfCosmetics = (System.currentTimeMillis() - lastLocalCosmeticEditMs) < 6500L;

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
            String suitId = optStr(obj, "suitId");
            String companionId = optStr(obj, "companionId");
            String trailId = optStr(obj, "trailId");
            String killEffectId = optStr(obj, "killEffectId");
            String animationPack = optStr(obj, "animationPack");
            String emoteId = optStr(obj, "emoteId");
            long emoteStartedAt = (obj.has("emoteStartedAt") && !obj.get("emoteStartedAt").isJsonNull())
                    ? obj.get("emoteStartedAt").getAsLong()
                    : 0L;
            String skinModel = optStr(obj, "skinModel");
            if (skinModel == null || skinModel.isBlank()) skinModel = "classic";

            String k = username.toLowerCase(Locale.ROOT);
            boolean isSelf = selfLowForGuard != null && selfLowForGuard.equals(k);
            if (isSelf) {
                if (preserveSelfCosmetics) {
                    LocalCosmetics lc = localCosmetics;
                    capeId = lc.capeId;
                    wingsId = lc.wingsId;
                    haloId = lc.haloId;
                    bandanaId = lc.bandanaId;
                    petId = lc.petId;
                    auraId = lc.auraId;
                    backId = lc.backId;
                    suitId = lc.suitId;
                    companionId = lc.companionId;
                    trailId = lc.trailId;
                    killEffectId = lc.killEffectId;
                    skinModel = lc.skinModel;
                } else {
                    LocalCosmetics lc = localCosmetics;
                    lc.capeId = capeId;
                    lc.wingsId = wingsId;
                    lc.haloId = haloId;
                    lc.bandanaId = bandanaId;
                    lc.petId = petId;
                    lc.auraId = auraId;
                    lc.backId = backId;
                    lc.suitId = suitId;
                    lc.companionId = companionId;
                    lc.trailId = trailId;
                    lc.killEffectId = killEffectId;
                    lc.skinModel = skinModel;
                    if (logoColor != null) lc.logoColor = logoColor;
                    if (badgeId != null) lc.badgeId = badgeId;
                    if (nametagStyle != null) lc.nametagStyle = nametagStyle;
                }
            }
            PeerInfo prev = PEERS.get(k);
            if (prev == null && (System.currentTimeMillis() - MOD_BOOT_MS) > 10_000L) {
                Minecraft mcSelf = Minecraft.getInstance();
                String selfName = (mcSelf != null && mcSelf.getUser() != null) ? mcSelf.getUser().getName() : null;
                if (selfName == null || !selfName.equalsIgnoreCase(username)) {
                    com.obsidian.social.ui.ObsidianDynamicIsland.onFriendOnline(username);
                }
            }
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
                            suitId,
                            companionId,
                            trailId,
                            killEffectId,
                            animationPack,
                            emoteId,
                            emoteStartedAt,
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
        PeerInfo found = PEERS.get(username.toLowerCase(Locale.ROOT));
        if (found != null) return found;
        if (com.obsidian.social.auth.ObsidianSpSessionManager.isActiveAlias(username)) {
            String origLow = com.obsidian.social.auth.ObsidianSpSessionManager.getOriginalUsernameLower();
            if (!origLow.isEmpty()) {
                PeerInfo origPeer = PEERS.get(origLow);
                if (origPeer != null) return origPeer;
            }
        }
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.getUser() != null && username.equalsIgnoreCase(mc.getUser().getName())) {
            LocalCosmetics lc = localCosmetics;
            return new PeerInfo(
                    username,
                    "OBSIDIAN",
                    0xA855F7,
                    lc.logoColor != null ? lc.logoColor : "purple",
                    lc.badgeId != null ? lc.badgeId : "obsidian_plus",
                    lc.nametagStyle != null ? lc.nametagStyle : "minimal",
                    false,
                    lc.capeId,
                    lc.wingsId,
                    lc.haloId,
                    lc.bandanaId,
                    lc.petId,
                    lc.auraId,
                    lc.backId,
                    lc.suitId,
                    lc.companionId,
                    lc.trailId,
                    lc.killEffectId,
                    localAnimationPack,
                    null,
                    0L,
                    lc.skinModel != null ? lc.skinModel : "classic"
            );
        }
        return null;
    }

    public static LocalCosmetics getSelfCosmetics() {
        return localCosmetics;
    }

    private static Path getLocalCosmeticsPath() {
        Path gameDir;
        try {
            gameDir = Minecraft.getInstance().gameDirectory.toPath();
        } catch (Throwable t) {
            gameDir = net.fabricmc.loader.api.FabricLoader.getInstance().getGameDir();
        }
        return gameDir.resolve("config").resolve("obsidian").resolve("cosmetics.json");
    }

    private static void loadLocalCosmeticsFromDisk() {
        try {
            Path path = getLocalCosmeticsPath();
            if (!Files.exists(path)) return;
            String json = Files.readString(path, java.nio.charset.StandardCharsets.UTF_8);
            JsonObject root = GSON.fromJson(json, JsonObject.class);
            if (root == null) return;
            LocalCosmetics lc = localCosmetics;
            String model = optStr(root, "skinModel");
            if (model != null) lc.skinModel = "slim".equalsIgnoreCase(model) ? "slim" : "classic";
            if (root.has("cosmetics") && root.get("cosmetics").isJsonObject()) {
                JsonObject c = root.getAsJsonObject("cosmetics");
                lc.capeId = optStr(c, "capeId");
                lc.wingsId = optStr(c, "wingsId");
                lc.haloId = optStr(c, "haloId");
                lc.bandanaId = optStr(c, "bandanaId");
                lc.petId = optStr(c, "petId");
                lc.auraId = optStr(c, "auraId");
                lc.backId = optStr(c, "backId");
                lc.suitId = optStr(c, "suitId");
                lc.companionId = optStr(c, "companionId");
                lc.trailId = optStr(c, "trailId");
                lc.killEffectId = optStr(c, "killEffectId");
                String ac = optStr(c, "auraColor");
                if (ac != null) lc.auraColor = ac;
                String lcol = optStr(c, "logoColor");
                if (lcol != null) lc.logoColor = lcol;
                String bid = optStr(c, "badgeId");
                if (bid != null) lc.badgeId = bid;
                String nts = optStr(c, "nametagStyle");
                if (nts != null) lc.nametagStyle = nts;
            }
        } catch (Throwable ignored) {}
    }

    private static void saveLocalCosmeticsToDisk() {
        try {
            Path path = getLocalCosmeticsPath();
            Files.createDirectories(path.getParent());
            JsonObject root;
            if (Files.exists(path)) {
                root = GSON.fromJson(Files.readString(path, java.nio.charset.StandardCharsets.UTF_8), JsonObject.class);
                if (root == null) root = new JsonObject();
            } else {
                root = new JsonObject();
            }
            LocalCosmetics lc = localCosmetics;
            root.addProperty("skinModel", lc.skinModel != null ? lc.skinModel : "classic");
            root.addProperty("updatedAt", System.currentTimeMillis());
            JsonObject c = root.has("cosmetics") && root.get("cosmetics").isJsonObject()
                    ? root.getAsJsonObject("cosmetics")
                    : new JsonObject();
            putOrNull(c, "capeId", lc.capeId);
            putOrNull(c, "wingsId", lc.wingsId);
            putOrNull(c, "haloId", lc.haloId);
            putOrNull(c, "bandanaId", lc.bandanaId);
            putOrNull(c, "petId", lc.petId);
            putOrNull(c, "auraId", lc.auraId);
            putOrNull(c, "backId", lc.backId);
            putOrNull(c, "suitId", lc.suitId);
            putOrNull(c, "companionId", lc.companionId);
            putOrNull(c, "trailId", lc.trailId);
            putOrNull(c, "killEffectId", lc.killEffectId);
            if (lc.auraColor != null) c.addProperty("auraColor", lc.auraColor);
            if (lc.logoColor != null) c.addProperty("logoColor", lc.logoColor);
            if (lc.badgeId != null) c.addProperty("badgeId", lc.badgeId);
            if (lc.nametagStyle != null) c.addProperty("nametagStyle", lc.nametagStyle);
            root.add("cosmetics", c);
            Files.writeString(path, GSON_NULLS.toJson(root), java.nio.charset.StandardCharsets.UTF_8);
        } catch (Throwable ignored) {}
    }

    private static void putOrNull(JsonObject obj, String key, String value) {
        if (value == null || value.isBlank()) {
            obj.add(key, com.google.gson.JsonNull.INSTANCE);
        } else {
            obj.addProperty(key, value);
        }
    }

    private static void rebuildSelfPeerImmediate(boolean invalidateSkin) {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.getUser() == null || mc.getUser().getName() == null) return;
        String username = mc.getUser().getName();
        String key = username.toLowerCase(Locale.ROOT);
        PeerInfo prev = PEERS.get(key);
        LocalCosmetics lc = localCosmetics;
        PEERS.put(key, new PeerInfo(
                username,
                prev != null ? prev.badge : "OBSIDIAN",
                prev != null ? prev.badgeColorInt : 0xA855F7,
                (lc.logoColor != null && !lc.logoColor.isBlank()) ? lc.logoColor : (prev != null ? prev.logoColor : "purple"),
                (lc.badgeId != null && !lc.badgeId.isBlank()) ? lc.badgeId : (prev != null ? prev.badgeId : "obsidian_plus"),
                prev != null ? prev.nametagStyle : lc.nametagStyle,
                prev != null && prev.hasCustomSkin,
                lc.capeId,
                lc.wingsId,
                lc.haloId,
                lc.bandanaId,
                lc.petId,
                lc.auraId,
                lc.backId,
                lc.suitId,
                lc.companionId,
                lc.trailId,
                lc.killEffectId,
                prev != null ? prev.animationPack : localAnimationPack,
                prev != null ? prev.emoteId : null,
                prev != null ? prev.emoteStartedAt : 0L,
                lc.skinModel != null ? lc.skinModel : "classic"
        ));
        if (invalidateSkin) {
            ObsidianSkinBridge.clearUser(username);
            bumpSkinRevision();
        }
    }

    public static void updateLocalCosmetic(String slotKey, String itemId) {
        if (slotKey == null || slotKey.isBlank()) return;
        localCosmetics.set(slotKey, itemId);
        lastLocalCosmeticEditMs = System.currentTimeMillis();
        boolean invalidateSkin = "capeId".equals(slotKey) || "skinModel".equals(slotKey);
        rebuildSelfPeerImmediate(invalidateSkin);
        saveLocalCosmeticsToDisk();
        pushCosmeticsToElectronAsync(false, slotKey, itemId);
    }

    public static void applyCosmeticRewardBundle(Map<String, String> patches) {
        if (patches == null || patches.isEmpty()) return;
        boolean invalidateSkin = false;
        for (Map.Entry<String, String> entry : patches.entrySet()) {
            String k = entry.getKey();
            String v = entry.getValue();
            if (k == null || k.isBlank() || v == null || v.isBlank()) continue;
            localCosmetics.set(k, v);
            if ("capeId".equals(k) || "skinModel".equals(k)) {
                invalidateSkin = true;
            }
        }
        lastLocalCosmeticEditMs = System.currentTimeMillis();
        rebuildSelfPeerImmediate(invalidateSkin);
        saveLocalCosmeticsToDisk();
    }

    public static void clearAllLocalCosmetics() {
        localCosmetics.clearAllEquipment();
        lastLocalCosmeticEditMs = System.currentTimeMillis();
        rebuildSelfPeerImmediate(true);
        saveLocalCosmeticsToDisk();
        pushCosmeticsToElectronAsync(true, null, null);
    }

    private static void pushCosmeticsToElectronAsync(boolean clearAll, String slotKey, String itemId) {
        LocalCosmetics lc = localCosmetics;
        JsonObject payload = new JsonObject();
        payload.addProperty("clearAll", clearAll);
        payload.addProperty("fullReplace", true);
        payload.addProperty("updatedAt", System.currentTimeMillis());
        if (slotKey != null) payload.addProperty("slotKey", slotKey);
        putOrNull(payload, "itemId", itemId);
        payload.addProperty("skinModel", lc.skinModel != null ? lc.skinModel : "classic");
        JsonObject c = new JsonObject();
        putOrNull(c, "capeId", lc.capeId);
        putOrNull(c, "wingsId", lc.wingsId);
        putOrNull(c, "haloId", lc.haloId);
        putOrNull(c, "bandanaId", lc.bandanaId);
        putOrNull(c, "petId", lc.petId);
        putOrNull(c, "auraId", lc.auraId);
        putOrNull(c, "backId", lc.backId);
        putOrNull(c, "suitId", lc.suitId);
        putOrNull(c, "companionId", lc.companionId);
        putOrNull(c, "trailId", lc.trailId);
        putOrNull(c, "killEffectId", lc.killEffectId);
        payload.add("cosmetics", c);
        String body = GSON_NULLS.toJson(payload);
        IO_POOL.execute(() -> {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(serverBaseUrl + "/obsidian/set-cosmetics"))
                        .header("Content-Type", "application/json")
                        .timeout(Duration.ofSeconds(3))
                        .POST(HttpRequest.BodyPublishers.ofString(body, java.nio.charset.StandardCharsets.UTF_8))
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Throwable ignored) {}
        });
    }

    public static int getPeerCount() {
        return PEERS.size();
    }

    public static boolean hasCustomOverride(String username) {
        PeerInfo p = getPeer(username);
        return p != null && (p.hasCustomSkin || (p.capeId != null && !p.capeId.isBlank()));
    }

    public static void sendTriggerEmoteAsync(String emoteId) {
        IO_POOL.execute(() -> {
            try {
                String clean = emoteId != null ? emoteId.trim() : "";
                String encoded = java.net.URLEncoder.encode(clean, java.nio.charset.StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(serverBaseUrl + "/obsidian/trigger-emote?id=" + encoded))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Exception ignored) {
            }
        });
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

    public static void onSystemChatMessage(String msg) {
        if (msg == null || msg.isBlank()) return;
        String lower = msg.toLowerCase(Locale.ROOT);
        String key = activeServerKey;
        String targetHash = selfSkinHash;

        if (lower.contains("unknown or incomplete command")
                || lower.contains("incorrect argument for command")
                || lower.contains("unknown item")
                || lower.contains("you do not have permission")
                || lower.contains("i'm sorry, but you do not have permission")
                || lower.contains("non hai il permesso")
                || lower.contains("nessun permesso")) {
            com.obsidian.social.ccg.ObsidianCcgItemGrant.onPotentialCommandError(msg);
        }

        if (lower.contains("[skinsrestorer]") || lower.contains("skinsrestorer")) {
            if (lower.contains("changed") || lower.contains("has been set")
                    || lower.contains("impostata") || lower.contains("aggiornata")
                    || lower.contains("cambiata") || lower.contains("success")) {
                if (key != null && targetHash != null && !targetHash.isBlank()) {
                    CONFIRMED_SERVER_SKIN_HASH.put(key, targetHash);
                }
            } else if ((lower.contains("error") || lower.contains("usage")
                    || lower.contains("invalid") || lower.contains("unknown")
                    || lower.contains("errore") || lower.contains("comando"))
                    && !usedFallbackCommand
                    && selfSkinFallbackCommand != null
                    && !selfSkinFallbackCommand.isBlank()
                    && !selfSkinFallbackCommand.equals(selfSkinCommand)) {
                usedFallbackCommand = true;
                lastSkinCmdSentAtMs = 0L;
                if (key != null && targetHash != null) {
                    SERVER_SKIN_ATTEMPTS.put(key + "|" + targetHash, 1);
                }
            }
            return;
        }

        if (lower.contains("successfully logged") || lower.contains("logged in")
                || lower.contains("successfully registered") || lower.contains("registered successfully")
                || lower.contains("autenticazione") || lower.contains("login effettuato")
                || lower.contains("registrazione completata")
                || lower.contains("sei entrato") || lower.contains("bentornato")) {
            loginConfirmedInSession = true;
            serverRequestedLogin = false;
            return;
        }

        // Obsidian AuthGuard: silent auto-login/register for cracked servers (AuthMe / nLogin / LoginSecurity)
        if (!loginConfirmedInSession && key != null) {
            boolean wantsRegister = lower.contains("/register") || lower.contains("/reg ")
                    || lower.contains("registrati con /register") || lower.contains("please register");
            boolean wantsLogin = !wantsRegister && (lower.contains("/login") || lower.contains("/l <")
                    || lower.contains("accedi con /login") || lower.contains("please login")
                    || lower.contains("log in with"));
            if (wantsRegister || wantsLogin || lower.contains("authme") || lower.contains("nlogin")) {
                serverRequestedLogin = true;
            }
            if (wantsRegister || wantsLogin) {
                long now = System.currentTimeMillis();
                int tries = SERVER_AUTHGUARD_ATTEMPTS.getOrDefault(key, 0);
                if (tries < 2 && (now - lastAuthGuardAttemptMs) > 8000L) {
                    lastAuthGuardAttemptMs = now;
                    SERVER_AUTHGUARD_ATTEMPTS.put(key, tries + 1);
                    String mode = wantsRegister ? "register" : "login";
                    IO_POOL.submit(() -> runAuthGuardCommand(mode));
                }
            }
        }
    }

    private static void runAuthGuardCommand(String mode) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(serverBaseUrl + "/obsidian/authguard-cmd?mode=" + mode))
                    .timeout(Duration.ofSeconds(3))
                    .GET()
                    .build();
            HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200 || resp.body() == null || resp.body().isBlank()) return;
            JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
            if (obj == null || !obj.has("ok") || !obj.get("ok").getAsBoolean()) return;
            String cmd = optStr(obj, "command");
            if (cmd == null || cmd.isBlank()) return;
            final String cleanCmd = cmd.startsWith("/") ? cmd.substring(1) : cmd;
            Minecraft mc = Minecraft.getInstance();
            if (mc == null) return;
            mc.execute(() -> {
                try {
                    ClientPacketListener conn = mc.getConnection();
                    if (conn != null) {
                        conn.sendCommand(cleanCmd);
                        com.obsidian.social.ui.ObsidianDynamicIsland.pushQuickNotice(
                                "OBSIDIAN AUTHGUARD",
                                "register".equals(mode)
                                        ? "Registrazione server protetta"
                                        : "Accesso server protetto automatico",
                                0xA855F7,
                                4200L
                        );
                    }
                } catch (Throwable ignored) {
                }
            });
        } catch (Throwable ignored) {
        }
    }

    private static void unbindConflictingXaeroKeys(Minecraft mc) {
        if (xaeroKeysSanitized || mc == null || mc.options == null || mc.options.keyMappings == null) return;
        try {
            boolean dirty = false;
            for (KeyMapping km : mc.options.keyMappings) {
                if (km == null) continue;
                String nameLow = km.getName() != null ? km.getName().toLowerCase(Locale.ROOT) : "";
                if (!nameLow.contains("xaero")) continue;
                String bound = km.saveString();
                if (nameLow.contains("new_waypoint")) {
                    if ("key.keyboard.b".equalsIgnoreCase(bound) || "key.keyboard.unknown".equalsIgnoreCase(bound)) {
                        km.setKey(InputConstants.getKey("key.keyboard.k"));
                        dirty = true;
                    }
                } else if (nameLow.contains("waypoints")) {
                    if ("key.keyboard.b".equalsIgnoreCase(bound) || "key.keyboard.u".equalsIgnoreCase(bound)) {
                        km.setKey(InputConstants.getKey("key.keyboard.h"));
                        dirty = true;
                    }
                } else if ("key.keyboard.b".equalsIgnoreCase(bound)) {
                    km.setKey(InputConstants.UNKNOWN);
                    dirty = true;
                }
            }
            if (dirty) {
                KeyMapping.resetMapping();
                mc.options.save();
            }
            xaeroKeysSanitized = true;
        } catch (Throwable ignored) {
        }
    }

    public static void tickAutoSkinsRestorer() {
        try {
            Minecraft mc = Minecraft.getInstance();
            unbindConflictingXaeroKeys(mc);
            if (!autoSyncSkinsRestorer) return;
            if (mc == null || mc.player == null || mc.level == null) {
                activeServerKey = null;
                joinedServerAtMs = 0L;
                loginConfirmedInSession = false;
                serverRequestedLogin = false;
                usedFallbackCommand = false;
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
                joinedSpawnX = mc.player.getX();
                joinedSpawnZ = mc.player.getZ();
                loginConfirmedInSession = false;
                serverRequestedLogin = false;
                usedFallbackCommand = false;
                return;
            }

            if (now - joinedServerAtMs < 2500L) return;

            // Never fire /skin inside AuthMe/nLogin/proxy login lobbies until logged in or player moved >4 blocks
            if (serverRequestedLogin && !loginConfirmedInSession) {
                double movedFromSpawn = Math.hypot(mc.player.getX() - joinedSpawnX, mc.player.getZ() - joinedSpawnZ);
                if (movedFromSpawn <= 4.0) {
                    return;
                }
            }

            String targetUser = selfSkinUsername;
            String targetHash = selfSkinHash;
            String rawCmd = (usedFallbackCommand && selfSkinFallbackCommand != null && !selfSkinFallbackCommand.isBlank())
                    ? selfSkinFallbackCommand
                    : selfSkinCommand;
            if (targetUser == null || targetHash == null || targetHash.isBlank()
                    || rawCmd == null || rawCmd.isBlank()) {
                return;
            }
            if (!targetUser.equalsIgnoreCase(playerName)) {
                return;
            }

            if (targetHash.equals(CONFIRMED_SERVER_SKIN_HASH.get(serverKey))) {
                return;
            }

            String attemptKey = serverKey + "|" + targetHash;
            int attempts = SERVER_SKIN_ATTEMPTS.getOrDefault(attemptKey, 0);
            if (attempts >= 2) {
                return;
            }
            if (attempts == 1) {
                // Retry once after AuthMe login message OR after player moves >2 blocks (passed lobby/login gate)
                double moved = Math.hypot(mc.player.getX() - joinedSpawnX, mc.player.getZ() - joinedSpawnZ);
                boolean readyToRetry = loginConfirmedInSession || (moved > 2.0 && now - lastSkinCmdSentAtMs > 8000L);
                if (!readyToRetry || now - lastSkinCmdSentAtMs < 4000L) {
                    return;
                }
            }

            if (now - lastSkinCmdSentAtMs < 4000L || now - lastAutoSkinCheckAtMs < 500L) {
                return;
            }
            lastAutoSkinCheckAtMs = now;

            if (!hasServerSkinCommand(conn.commandSuggestions())) {
                return;
            }

            String cleanCmd = rawCmd.startsWith("/") ? rawCmd.substring(1) : rawCmd;
            if (cleanCmd.isBlank()) return;

            SERVER_SKIN_ATTEMPTS.put(attemptKey, attempts + 1);
            lastSkinCmdSentAtMs = now;
            conn.sendCommand(cleanCmd);
            LOGGER.info("[ObsidianSocial] Auto-synced server skin (attempt #{}) on {} via /{}",
                    attempts + 1, serverData.ip, cleanCmd);
        } catch (Throwable ignored) {
        }
    }

    /**
     * Checks for a top-level {@code /skin} or {@code /skins} command without serializing
     * the entire server command tree ({@link SuggestionBox#dumpReport()} allocates hundreds
     * of JsonObjects and is far too expensive to run from a 20 Hz tick).
     * Result is cached per SuggestionBox instance so a single tree is inspected at most once.
     */
    private static boolean hasServerCommand(SuggestionBox suggestions, String... names) {
        if (suggestions == null || names == null || names.length == 0) return false;
        try {
            Field field = suggestionDispatcherField;
            if (!suggestionDispatcherChecked) {
                field = CommandBox.class.getDeclaredField("dispatcher");
                field.setAccessible(true);
                suggestionDispatcherField = field;
                suggestionDispatcherChecked = true;
            }
            if (field != null) {
                Object dispatcher = field.get(suggestions);
                if (dispatcher instanceof CommandDispatcher<?> cd) {
                    for (String name : names) {
                        if (cd.getRoot().getChild(name) != null) return true;
                    }
                    return false;
                }
            }
        } catch (Throwable ignored) {
        }
        try {
            JsonElement reportEl = suggestions.dumpReport();
            if (reportEl != null && reportEl.isJsonObject()) {
                JsonObject reportObj = reportEl.getAsJsonObject();
                if (reportObj.has("children") && reportObj.get("children").isJsonObject()) {
                    JsonObject children = reportObj.getAsJsonObject("children");
                    for (String name : names) {
                        if (children.has(name)) return true;
                    }
                }
            }
        } catch (Throwable ignored) {
        }
        return false;
    }

    public static boolean hasServerCommand(String... names) {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.getConnection() == null) return false;
        return hasServerCommand(mc.getConnection().commandSuggestions(), names);
    }

    private static boolean hasServerSkinCommand(SuggestionBox suggestions) {
        if (suggestions == null) return false;
        if (cachedCommandTreeOwner == suggestions) return cachedHasSkinCommand;
        boolean found = hasServerCommand(suggestions, "skin", "skins");
        cachedCommandTreeOwner = suggestions;
        cachedHasSkinCommand = found;
        return found;
    }
}
