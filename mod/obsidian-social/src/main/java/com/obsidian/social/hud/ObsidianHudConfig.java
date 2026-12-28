package com.obsidian.social.hud;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ObsidianSocialClient;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class ObsidianHudConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();
    private static final Map<String, WidgetConfig> WIDGETS = new LinkedHashMap<>();
    private static volatile long lastReloadCheckMs = 0L;
    private static volatile long lastFileModifiedMs = -1L;
    private static volatile boolean xaeroLoaded = false;
    private static volatile boolean smoothZoomEnabled = true;
    private static volatile boolean freelookEnabled = true;
    private static volatile boolean freelookInvertPitch = false;
    private static volatile boolean freelookThirdPersonBack = true;

    // v6.8.0 Fair-Play Spectator-Style Free Camera
    private static volatile boolean freecamEnabled = true;
    private static volatile String freecamHotkey = "F6";
    private static volatile double freecamBaseSpeed = 1.0;
    private static volatile boolean freecamSmoothInertia = true;
    private static volatile boolean freecamHorizontalOnly = false;
    private static volatile boolean freecamExitOnDamage = true;
    private static volatile boolean freecamShowHudPill = true;
    private static volatile boolean freecamInvertPitch = false;
    private static volatile boolean freecamSpNoclip = false;
    private static volatile int freecamMaxDistance = 48;

    // v3.7.0 Epic 3D Visuals & Liquid Glass UI Toggles (hot-reloaded from lunar-client-config.json)
    private static volatile boolean epic3dArmorEnabled = true;
    private static volatile boolean epicArmorSculpted3D = true;
    private static volatile boolean epicArmorGlowingTrims = true;
    private static volatile double epicArmorEmissiveBoost = 0.9;
    private static volatile boolean sword3dSlashEnabled = true;
    private static volatile String swordSlashStyle = "obsidian";
    private static volatile boolean swordSlashFirstPerson = true;
    private static volatile boolean enhancedEnchantGlintEnabled = true;
    private static volatile boolean reactiveAurasEnabled = true;
    private static volatile boolean reactiveFallAura = true;
    private static volatile boolean reactiveCombatAura = true;
    private static volatile boolean reactiveLandingShockwave = true;
    private static volatile boolean dynamicIslandEnabled = true;
    private static volatile boolean islandShowMedia = true;
    private static volatile boolean islandShowFriends = true;
    private static volatile boolean islandShowAdvancements = true;
    private static volatile boolean islandShowCooldowns = true;
    private static volatile boolean kawaseBlurEnabled = true;
    private static volatile int kawaseBlurRadius = 8;
    private static volatile boolean kawaseBlurMenus = true;
    private static volatile boolean kawaseBlurHud = false;
    private static volatile boolean holographicTooltipsEnabled = true;
    private static volatile boolean tooltipRarityBorder = true;
    private static volatile boolean tooltipCursorSheen = true;
    private static volatile boolean liquidGlassChatEnabled = true;
    private static volatile boolean chatTimestamps = true;
    private static volatile boolean chatHighlightMentions = true;
    private static volatile boolean chatClickToCopy = true;
    private static volatile boolean chatSlideAnimation = true;
    private static volatile boolean chatCompact = true;
    private static volatile boolean liquidGlassTabListEnabled = true;
    private static volatile boolean tabNumericPing = true;
    private static volatile boolean tabRoundedHeads = true;
    private static volatile boolean tabObsidianBadge = true;
    private static volatile boolean proximityVoiceHudEnabled = true;
    private static volatile boolean partyHudEnabled = true;
    private static volatile boolean foodMaterialHudEnabled = true;
    private static volatile boolean potatoMode = false;
    private static volatile boolean lowEndGpu = false;

    // v6.1.0 Combat Auto-Optimizer & Client-Side Chest Item Search
    private static volatile boolean combatOptimizerEnabled = true;
    private static volatile boolean combatDisableShaders = true;
    private static volatile boolean combatDisableAuras = true;
    private static volatile boolean combatDisableKillEffects = true;
    private static volatile boolean combatTriggerOnBosses = true;
    private static volatile boolean combatTriggerOnHeavyPvp = true;
    private static volatile int combatRestoreDelaySec = 12;

    private static volatile boolean chestSearchEnabled = true;
    private static volatile int chestSearchHighlightSeconds = 18;
    private static volatile int chestSearchMaxDistance = 64;
    private static volatile boolean chestSearchThroughWalls = true;

    // v6.2.0 Super Brightness (Fullbright) & Real Gameplay Features
    private static volatile boolean fullbrightEnabled = false;
    private static volatile String fullbrightMode = "super-bright";
    private static volatile double fullbrightGamma = 1500.0;
    private static volatile boolean dynamicLightsEnabled = true;
    private static volatile String dynamicLightsMode = "fast";
    private static volatile boolean dynamicLightsWaterSensitive = false;
    private static volatile boolean playerHealthIndicatorEnabled = false;
    private static volatile boolean suitHideArmorAndSkinLayers = true;
    private static volatile String playerHealthStyle = "hearts";
    private static volatile boolean playerHealthShowAbsorption = true;
    private static volatile String playerHealthPosition = "above";
    private static volatile boolean waypointsExplicitlyDisabled = false;
    private static volatile boolean noHurtCamEnabled = true;
    private static volatile double noHurtCamIntensity = 15.0;
    private static volatile boolean lowFireEnabled = true;
    private static volatile double lowFireOffset = -0.35;
    private static volatile boolean weatherClearEnabled = true;
    private static volatile boolean armorAlertEnabled = true;
    private static volatile int armorAlertThreshold = 20;
    private static volatile boolean modernFontEnabled = true;

    public static boolean isModernFontEnabled() { return modernFontEnabled; }
    public static void setModernFontEnabled(boolean v) {
        modernFontEnabled = v;
        setModValue("obsidian-modern-font", null, v);
    }

    public static boolean isProximityVoiceHudEnabled() { return proximityVoiceHudEnabled; }
    public static void setProximityVoiceHudEnabled(boolean v) { proximityVoiceHudEnabled = v; }
    public static boolean isPartyHudEnabled() { return partyHudEnabled; }
    public static void setPartyHudEnabled(boolean v) { partyHudEnabled = v; }
    public static boolean isFoodMaterialHudEnabled() { return foodMaterialHudEnabled; }
    public static void setFoodMaterialHudEnabled(boolean v) { foodMaterialHudEnabled = v; }
    public static boolean isPotatoMode() { return potatoMode; }
    public static boolean isLowEndGpu() { return lowEndGpu; }

    public static boolean isCombatOptimizerEnabled() { return combatOptimizerEnabled; }
    public static boolean isCombatDisableShaders() { return combatOptimizerEnabled && combatDisableShaders; }
    public static boolean isCombatDisableAuras() { return combatOptimizerEnabled && combatDisableAuras; }
    public static boolean isCombatDisableKillEffects() { return combatOptimizerEnabled && combatDisableKillEffects; }
    public static boolean isCombatTriggerOnBosses() { return combatOptimizerEnabled && combatTriggerOnBosses; }
    public static boolean isCombatTriggerOnHeavyPvp() { return combatOptimizerEnabled && combatTriggerOnHeavyPvp; }
    public static int getCombatRestoreDelaySec() { return combatRestoreDelaySec; }

    public static boolean isChestSearchEnabled() { return chestSearchEnabled; }
    public static int getChestSearchHighlightSeconds() { return chestSearchHighlightSeconds; }
    public static int getChestSearchMaxDistance() { return chestSearchMaxDistance; }
    public static boolean isChestSearchThroughWalls() { return chestSearchThroughWalls; }

    public static boolean isFullbrightEnabled() { return fullbrightEnabled; }
    public static String getFullbrightMode() { return fullbrightMode; }
    public static double getFullbrightGamma() { return fullbrightGamma; }
    public static boolean isDynamicLightsEnabled() { return dynamicLightsEnabled; }
    public static String getDynamicLightsMode() { return dynamicLightsMode; }
    public static boolean isDynamicLightsWaterSensitive() { return dynamicLightsWaterSensitive; }
    public static boolean isPlayerHealthIndicatorEnabled() { return playerHealthIndicatorEnabled; }
    public static String getPlayerHealthStyle() { return playerHealthStyle; }
    public static boolean isPlayerHealthShowAbsorption() { return playerHealthShowAbsorption; }
    public static String getPlayerHealthPosition() { return playerHealthPosition; }
    public static boolean isNoHurtCamEnabled() { return noHurtCamEnabled; }
    public static boolean isWaypointsEnabled() {
        WidgetConfig cfg = WIDGETS.get("minimap-xaero");
        boolean minimapWp = cfg != null && cfg.enabled && cfg.minimapWaypoints;
        return minimapWp || !waypointsExplicitlyDisabled;
    }
    public static double getNoHurtCamScale() { return clamp(noHurtCamIntensity / 100.0, 0.0, 1.0); }
    public static boolean isLowFireEnabled() { return lowFireEnabled; }
    public static double getLowFireOffset() { return clamp(lowFireOffset, -0.6, 0.0); }
    public static boolean isWeatherClearEnabled() { return weatherClearEnabled; }
    public static boolean isArmorAlertEnabled() { return armorAlertEnabled; }
    public static int getArmorAlertThreshold() { return armorAlertThreshold; }

    public static boolean isNativeMinimapActive() {
        WidgetConfig cfg = WIDGETS.get("minimap-xaero");
        return cfg != null && cfg.enabled && (!xaeroLoaded || "obsidian".equalsIgnoreCase(cfg.minimapEngine));
    }

    public static final class WidgetConfig {
        public final String id;
        public final String label;
        public boolean enabled;
        public double xPercent;
        public double yPercent;
        public double scale;
        public int colorRgb;
        public boolean chroma;
        public double bgOpacity;
        public boolean borderEnabled;
        public boolean textShadow;
        public String minimapEngine;
        public double minimapZoom;
        public boolean minimapCaveMode;
        public boolean minimapRadar;
        public boolean minimapCoords;
        public String minimapShape;
        public boolean minimapLockNorth;
        public boolean minimapWaypoints;

        public WidgetConfig(
                String id,
                String label,
                boolean enabled,
                double xPercent,
                double yPercent,
                double scale,
                int colorRgb,
                boolean chroma,
                double bgOpacity,
                boolean borderEnabled,
                boolean textShadow
        ) {
            this.id = id;
            this.label = label;
            this.enabled = enabled;
            this.xPercent = xPercent;
            this.yPercent = yPercent;
            this.scale = scale;
            this.colorRgb = colorRgb;
            this.chroma = chroma;
            this.bgOpacity = bgOpacity;
            this.borderEnabled = borderEnabled;
            this.textShadow = textShadow;
            this.minimapEngine = "obsidian";
            this.minimapZoom = 2.0;
            this.minimapCaveMode = true;
            this.minimapRadar = true;
            this.minimapCoords = true;
            this.minimapShape = "circle";
            this.minimapLockNorth = false;
            this.minimapWaypoints = true;
        }

        public void resetFrom(WidgetConfig def) {
            this.enabled = def.enabled;
            this.xPercent = def.xPercent;
            this.yPercent = def.yPercent;
            this.scale = def.scale;
            this.colorRgb = def.colorRgb;
            this.chroma = def.chroma;
            this.bgOpacity = def.bgOpacity;
            this.borderEnabled = def.borderEnabled;
            this.textShadow = def.textShadow;
            this.minimapEngine = def.minimapEngine;
            this.minimapZoom = def.minimapZoom;
            this.minimapCaveMode = def.minimapCaveMode;
            this.minimapRadar = def.minimapRadar;
            this.minimapCoords = def.minimapCoords;
            this.minimapShape = def.minimapShape;
            this.minimapLockNorth = def.minimapLockNorth;
            this.minimapWaypoints = def.minimapWaypoints;
        }
    }

    private ObsidianHudConfig() {}

    public static void init() {
        xaeroLoaded = FabricLoader.getInstance().isModLoaded("xaerominimap");
        initDefaults();
        reloadIfChanged(true);
    }

    public static boolean isXaeroLoaded() {
        return xaeroLoaded;
    }

    private static List<WidgetConfig> createDefaultList() {
        List<WidgetConfig> list = new ArrayList<>();
        list.add(new WidgetConfig("fps-counter", "FPS", true, 2.0, 3.0, 1.0, 0x10B981, false, 0.55, true, true));
        list.add(new WidgetConfig("cps-counter", "CPS", true, 2.0, 10.0, 1.0, 0x06B6D4, false, 0.55, true, true));
        list.add(new WidgetConfig("ping-display", "Ping", true, 16.0, 3.0, 1.0, 0x10B981, false, 0.55, true, true));
        list.add(new WidgetConfig("coordinates-hud", "Coordinate", true, 2.0, 17.0, 0.95, 0xE2E8F0, false, 0.55, true, true));
        list.add(new WidgetConfig("speedometer-bps", "Velocita", false, 2.0, 29.0, 0.95, 0x34D399, false, 0.55, true, true));
        list.add(new WidgetConfig("potion-effects", "Pozioni", true, 2.0, 38.0, 0.95, 0xA855F7, false, 0.55, true, true));
        list.add(new WidgetConfig("armor-status", "Armatura", true, 96.0, 96.0, 1.0, 0xFFFFFF, false, 0.0, false, true));
        list.add(new WidgetConfig("togglesprint-sneak", "ToggleSprint", true, 2.0, 88.0, 0.95, 0x06B6D4, false, 0.55, true, true));
        list.add(new WidgetConfig("minimap-xaero", "Minimappa", true, 80.0, 2.0, 1.0, 0x10B981, false, 0.55, true, true));
        list.add(new WidgetConfig("keystrokes", "Keystrokes", true, 84.0, 26.0, 1.0, 0x7C3AED, true, 0.55, true, true));
        list.add(new WidgetConfig("memory-usage-bar", "RAM JVM", false, 29.0, 3.0, 0.9, 0x818CF8, false, 0.55, true, true));
        list.add(new WidgetConfig("clock-session-timer", "Orologio", false, 82.0, 78.0, 0.9, 0xE2E8F0, false, 0.55, true, true));
        list.add(new WidgetConfig("server-ip-display", "Server IP", false, 76.0, 86.0, 0.9, 0xCBD5E1, false, 0.55, true, true));
        list.add(new WidgetConfig("reach-display", "Reach", false, 2.0, 56.0, 0.95, 0xF59E0B, false, 0.55, true, true));
        list.add(new WidgetConfig("combo-counter", "Combo", false, 2.0, 64.0, 0.95, 0xEC4899, false, 0.55, true, true));
        return list;
    }

    private static synchronized void initDefaults() {
        WIDGETS.clear();
        for (WidgetConfig w : createDefaultList()) {
            WIDGETS.put(w.id, w);
        }
    }

    /**
     * Writes a mod toggle (or one of its boolean settings) to lunar-client-config.json
     * and hot-reloads it immediately. Used by the in-game Obsidian Options screen.
     */
    public static synchronized void setModValue(String modId, String settingKey, boolean value) {
        try {
            Path path = getConfigPath();
            Files.createDirectories(path.getParent());

            JsonObject root;
            if (Files.exists(path)) {
                root = GSON.fromJson(Files.readString(path, StandardCharsets.UTF_8), JsonObject.class);
                if (root == null) root = new JsonObject();
            } else {
                root = new JsonObject();
                root.addProperty("schemaVersion", 2);
                root.addProperty("client", "Obsidian Client");
            }

            JsonObject modsObj = root.has("mods") && root.get("mods").isJsonObject()
                    ? root.getAsJsonObject("mods")
                    : new JsonObject();
            JsonObject mod = modsObj.has(modId) && modsObj.get(modId).isJsonObject()
                    ? modsObj.getAsJsonObject(modId)
                    : new JsonObject();

            if (settingKey == null || settingKey.isBlank()) {
                mod.addProperty("enabled", value);
                WidgetConfig w = WIDGETS.get(modId);
                if (w != null) {
                    w.enabled = value;
                }
            } else {
                JsonObject settings = mod.has("settings") && mod.get("settings").isJsonObject()
                        ? mod.getAsJsonObject("settings")
                        : new JsonObject();
                settings.addProperty(settingKey, value);
                mod.add("settings", settings);
            }

            modsObj.add(modId, mod);
            root.add("mods", modsObj);

            // Mirror the choice into the persistent "ingameOverrides" block. The
            // launcher preserves that block when it rewrites the file at boot, so
            // options set from the pause menu survive a restart.
            JsonObject overrides = root.has("ingameOverrides") && root.get("ingameOverrides").isJsonObject()
                    ? root.getAsJsonObject("ingameOverrides")
                    : new JsonObject();
            JsonObject omod = overrides.has(modId) && overrides.get(modId).isJsonObject()
                    ? overrides.getAsJsonObject(modId)
                    : new JsonObject();
            if (settingKey == null || settingKey.isBlank()) {
                omod.addProperty("enabled", value);
            } else {
                JsonObject os = omod.has("settings") && omod.get("settings").isJsonObject()
                        ? omod.getAsJsonObject("settings")
                        : new JsonObject();
                os.addProperty(settingKey, value);
                omod.add("settings", os);
            }
            overrides.add(modId, omod);
            root.add("ingameOverrides", overrides);

            root.addProperty("updatedAt", System.currentTimeMillis());
            Files.writeString(path, GSON.toJson(root), StandardCharsets.UTF_8);

            pushOverridesToElectronAsync(overrides);
            lastFileModifiedMs = -1L;
            reloadIfChanged(true);
        } catch (Exception ignored) {
        }
    }

    public static synchronized void setModStringValue(String modId, String settingKey, String value) {
        if (modId == null || settingKey == null || value == null) return;
        try {
            Path path = getConfigPath();
            Files.createDirectories(path.getParent());

            JsonObject root;
            if (Files.exists(path)) {
                root = GSON.fromJson(Files.readString(path, StandardCharsets.UTF_8), JsonObject.class);
                if (root == null) root = new JsonObject();
            } else {
                root = new JsonObject();
                root.addProperty("schemaVersion", 2);
                root.addProperty("client", "Obsidian Client");
            }

            JsonObject modsObj = root.has("mods") && root.get("mods").isJsonObject()
                    ? root.getAsJsonObject("mods")
                    : new JsonObject();
            JsonObject mod = modsObj.has(modId) && modsObj.get(modId).isJsonObject()
                    ? modsObj.getAsJsonObject(modId)
                    : new JsonObject();
            JsonObject settings = mod.has("settings") && mod.get("settings").isJsonObject()
                    ? mod.getAsJsonObject("settings")
                    : new JsonObject();
            settings.addProperty(settingKey, value);
            mod.add("settings", settings);
            modsObj.add(modId, mod);
            root.add("mods", modsObj);

            JsonObject overrides = root.has("ingameOverrides") && root.get("ingameOverrides").isJsonObject()
                    ? root.getAsJsonObject("ingameOverrides")
                    : new JsonObject();
            JsonObject omod = overrides.has(modId) && overrides.get(modId).isJsonObject()
                    ? overrides.getAsJsonObject(modId)
                    : new JsonObject();
            JsonObject os = omod.has("settings") && omod.get("settings").isJsonObject()
                    ? omod.getAsJsonObject("settings")
                    : new JsonObject();
            os.addProperty(settingKey, value);
            omod.add("settings", os);
            overrides.add(modId, omod);
            root.add("ingameOverrides", overrides);

            root.addProperty("updatedAt", System.currentTimeMillis());
            Files.writeString(path, GSON.toJson(root), StandardCharsets.UTF_8);

            pushOverridesToElectronAsync(overrides);
            lastFileModifiedMs = -1L;
            reloadIfChanged(true);
        } catch (Exception ignored) {
        }
    }

    public static synchronized void setModDoubleValue(String modId, String settingKey, double value) {
        if (modId == null || settingKey == null || !Double.isFinite(value)) return;
        double rounded = Math.round(value * 100.0) / 100.0;
        try {
            Path path = getConfigPath();
            Files.createDirectories(path.getParent());

            JsonObject root;
            if (Files.exists(path)) {
                root = GSON.fromJson(Files.readString(path, StandardCharsets.UTF_8), JsonObject.class);
                if (root == null) root = new JsonObject();
            } else {
                root = new JsonObject();
                root.addProperty("schemaVersion", 2);
                root.addProperty("client", "Obsidian Client");
            }

            JsonObject modsObj = root.has("mods") && root.get("mods").isJsonObject()
                    ? root.getAsJsonObject("mods")
                    : new JsonObject();
            JsonObject mod = modsObj.has(modId) && modsObj.get(modId).isJsonObject()
                    ? modsObj.getAsJsonObject(modId)
                    : new JsonObject();
            JsonObject settings = mod.has("settings") && mod.get("settings").isJsonObject()
                    ? mod.getAsJsonObject("settings")
                    : new JsonObject();
            settings.addProperty(settingKey, rounded);
            mod.add("settings", settings);
            modsObj.add(modId, mod);
            root.add("mods", modsObj);

            JsonObject overrides = root.has("ingameOverrides") && root.get("ingameOverrides").isJsonObject()
                    ? root.getAsJsonObject("ingameOverrides")
                    : new JsonObject();
            JsonObject omod = overrides.has(modId) && overrides.get(modId).isJsonObject()
                    ? overrides.getAsJsonObject(modId)
                    : new JsonObject();
            JsonObject os = omod.has("settings") && omod.get("settings").isJsonObject()
                    ? omod.getAsJsonObject("settings")
                    : new JsonObject();
            os.addProperty(settingKey, rounded);
            omod.add("settings", os);
            overrides.add(modId, omod);
            root.add("ingameOverrides", overrides);

            root.addProperty("updatedAt", System.currentTimeMillis());
            Files.writeString(path, GSON.toJson(root), StandardCharsets.UTF_8);

            pushOverridesToElectronAsync(overrides);
            lastFileModifiedMs = -1L;
            reloadIfChanged(true);
        } catch (Exception ignored) {
        }
    }

    private static void pushOverridesToElectronAsync(JsonObject overrides) {
        if (overrides == null) return;
        JsonObject payload = new JsonObject();
        payload.addProperty("updatedAt", System.currentTimeMillis());
        payload.add("overrides", overrides.deepCopy());
        String body = GSON.toJson(payload);
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/save-overrides"))
                        .header("Content-Type", "application/json")
                        .timeout(Duration.ofSeconds(2))
                        .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Throwable ignored) {}
        });
    }

    public static synchronized void resetToDefaults() {
        for (WidgetConfig def : createDefaultList()) {
            WidgetConfig cur = WIDGETS.get(def.id);
            if (cur != null) cur.resetFrom(def);
        }
        save();
    }

    private static Path getConfigPath() {
        Path gameDir;
        try {
            gameDir = Minecraft.getInstance().gameDirectory.toPath();
        } catch (Throwable t) {
            gameDir = FabricLoader.getInstance().getGameDir();
        }
        return gameDir.resolve("config").resolve("obsidian").resolve("lunar-client-config.json");
    }

    public static void tickHotReload() {
        long now = System.currentTimeMillis();
        if (now - lastReloadCheckMs < 1000L) return;
        lastReloadCheckMs = now;
        reloadIfChanged(false);
    }

    private static synchronized void reloadIfChanged(boolean force) {
        try {
            Path path = getConfigPath();
            if (!Files.exists(path)) return;
            long modTime = Files.getLastModifiedTime(path).toMillis();
            if (!force && modTime == lastFileModifiedMs) return;
            lastFileModifiedMs = modTime;

            String json = Files.readString(path, StandardCharsets.UTF_8);
            JsonObject root = GSON.fromJson(json, JsonObject.class);
            if (root == null || !root.has("mods") || !root.get("mods").isJsonObject()) return;

            JsonObject modsObj = root.getAsJsonObject("mods");
            potatoMode = root.has("potatoMode") && !root.get("potatoMode").isJsonNull()
                    && root.get("potatoMode").getAsBoolean();
            lowEndGpu = root.has("lowEndGpu") && !root.get("lowEndGpu").isJsonNull()
                    && root.get("lowEndGpu").getAsBoolean();
            applyIngameOverrides(root, modsObj);
            if (modsObj.has("smooth-zoom") && modsObj.get("smooth-zoom").isJsonObject()) {
                JsonObject sz = modsObj.getAsJsonObject("smooth-zoom");
                if (sz.has("enabled") && !sz.get("enabled").isJsonNull()) {
                    smoothZoomEnabled = sz.get("enabled").getAsBoolean();
                }
            }
            if (modsObj.has("freelook-360") && modsObj.get("freelook-360").isJsonObject()) {
                JsonObject fl = modsObj.getAsJsonObject("freelook-360");
                if (fl.has("enabled") && !fl.get("enabled").isJsonNull()) {
                    freelookEnabled = fl.get("enabled").getAsBoolean();
                }
                if (fl.has("settings") && fl.get("settings").isJsonObject()) {
                    JsonObject fs = fl.getAsJsonObject("settings");
                    if (fs.has("invertPitch") && !fs.get("invertPitch").isJsonNull()) {
                        freelookInvertPitch = fs.get("invertPitch").getAsBoolean();
                    }
                    if (fs.has("thirdPersonBack") && !fs.get("thirdPersonBack").isJsonNull()) {
                        freelookThirdPersonBack = fs.get("thirdPersonBack").getAsBoolean();
                    }
                }
            }

            // Parse v3.7.0 Feature & Liquid Glass UI toggles
            JsonObject mArmor = getModObj(modsObj, "epic-3d-armor");
            if (mArmor != null) {
                epic3dArmorEnabled = getBool(mArmor, "enabled", true);
                JsonObject s = getSettingsObj(mArmor);
                epicArmorSculpted3D = getBool(s, "sculpted3D", true);
                epicArmorGlowingTrims = getBool(s, "glowingTrims", true);
                epicArmorEmissiveBoost = clamp(getDouble(s, "emissiveBoost", 0.9), 0.2, 1.0);
            }
            JsonObject mSlash = getModObj(modsObj, "sword-3d-slash");
            if (mSlash != null) {
                sword3dSlashEnabled = getBool(mSlash, "enabled", true);
                JsonObject s = getSettingsObj(mSlash);
                swordSlashStyle = getStr(s, "style", "obsidian");
                swordSlashFirstPerson = getBool(s, "firstPerson", true);
            }
            JsonObject mGlint = getModObj(modsObj, "enhanced-enchant-glint");
            if (mGlint != null) {
                enhancedEnchantGlintEnabled = getBool(mGlint, "enabled", true);
            }
            JsonObject mAura = getModObj(modsObj, "reactive-auras");
            if (mAura != null) {
                reactiveAurasEnabled = getBool(mAura, "enabled", true);
                JsonObject s = getSettingsObj(mAura);
                reactiveFallAura = getBool(s, "fallAura", true);
                reactiveCombatAura = getBool(s, "combatAura", true);
                reactiveLandingShockwave = getBool(s, "landingShockwave", true);
            }
            JsonObject mIsland = getModObj(modsObj, "obsidian-dynamic-island");
            if (mIsland != null) {
                dynamicIslandEnabled = getBool(mIsland, "enabled", true);
                JsonObject s = getSettingsObj(mIsland);
                islandShowMedia = getBool(s, "showMedia", true);
                islandShowFriends = getBool(s, "showFriendsAndInvites", true);
                islandShowAdvancements = getBool(s, "showAdvancements", true);
                islandShowCooldowns = getBool(s, "showCooldowns", true);
            }
            JsonObject mBlur = getModObj(modsObj, "kawase-blur-ui");
            if (mBlur != null) {
                kawaseBlurEnabled = getBool(mBlur, "enabled", true);
                JsonObject s = getSettingsObj(mBlur);
                kawaseBlurRadius = (int) clamp(getInt(s, "blurRadius", 8), 4, 14);
                kawaseBlurMenus = getBool(s, "blurMenus", true);
                kawaseBlurHud = getBool(s, "blurHudPanels", false);
            }
            JsonObject mTip = getModObj(modsObj, "holographic-tooltips");
            if (mTip != null) {
                holographicTooltipsEnabled = getBool(mTip, "enabled", true);
                JsonObject s = getSettingsObj(mTip);
                tooltipRarityBorder = getBool(s, "rarityBorder", true);
                tooltipCursorSheen = getBool(s, "cursorSheen", true);
            }
            JsonObject mChat = getModObj(modsObj, "liquid-glass-chat");
            if (mChat != null) {
                liquidGlassChatEnabled = getBool(mChat, "enabled", true);
                JsonObject s = getSettingsObj(mChat);
                chatTimestamps = getBool(s, "timestamps", true);
                chatHighlightMentions = getBool(s, "highlightMentions", true);
                chatClickToCopy = getBool(s, "clickToCopy", true);
                chatSlideAnimation = getBool(s, "slideAnimation", true);
                chatCompact = getBool(s, "compact", true);
            }
            JsonObject mTab = getModObj(modsObj, "liquid-glass-tablist");
            if (mTab != null) {
                liquidGlassTabListEnabled = getBool(mTab, "enabled", true);
                JsonObject s = getSettingsObj(mTab);
                tabNumericPing = getBool(s, "numericPing", true);
                tabRoundedHeads = getBool(s, "roundedHeads", true);
                tabObsidianBadge = getBool(s, "obsidianBadge", true);
            }
            JsonObject mFood = getModObj(modsObj, "food-material-hud");
            if (mFood != null) {
                foodMaterialHudEnabled = getBool(mFood, "enabled", true);
            }
            JsonObject mCombat = getModObj(modsObj, "combat-auto-optimizer");
            if (mCombat != null) {
                combatOptimizerEnabled = getBool(mCombat, "enabled", true);
                JsonObject s = getSettingsObj(mCombat);
                combatDisableShaders = getBool(s, "disableShaders", true);
                combatDisableAuras = getBool(s, "disableAuras", true);
                combatDisableKillEffects = getBool(s, "disableKillEffects", true);
                combatTriggerOnBosses = getBool(s, "triggerOnBosses", true);
                combatTriggerOnHeavyPvp = getBool(s, "triggerOnHeavyPvp", true);
                combatRestoreDelaySec = (int) clamp(getInt(s, "restoreDelaySec", 12), 5, 30);
            }
            JsonObject mChest = getModObj(modsObj, "chest-item-search");
            if (mChest != null) {
                chestSearchEnabled = getBool(mChest, "enabled", true);
                JsonObject s = getSettingsObj(mChest);
                chestSearchHighlightSeconds = (int) clamp(getInt(s, "highlightSeconds", 18), 5, 60);
                chestSearchMaxDistance = (int) clamp(getInt(s, "maxDistance", 64), 16, 128);
                chestSearchThroughWalls = getBool(s, "showThroughWalls", true);
            }
            JsonObject mBright = getModObj(modsObj, "fullbright");
            if (mBright != null) {
                fullbrightEnabled = getBool(mBright, "enabled", false);
                JsonObject s = getSettingsObj(mBright);
                fullbrightMode = getStr(s, "mode", "super-bright");
                fullbrightGamma = clamp(getDouble(s, "gammaPercent", 1500.0), 100.0, 1600.0);
            }
            JsonObject mDyn = getModObj(modsObj, "dynamic-lights");
            if (mDyn != null) {
                dynamicLightsEnabled = getBool(mDyn, "enabled", true);
                JsonObject s = getSettingsObj(mDyn);
                dynamicLightsMode = getStr(s, "mode", "fast");
                dynamicLightsWaterSensitive = getBool(s, "waterSensitive", false);
            }
            JsonObject mHealth = getModObj(modsObj, "player-health-indicator");
            if (mHealth != null) {
                playerHealthIndicatorEnabled = getBool(mHealth, "enabled", false);
                JsonObject s = getSettingsObj(mHealth);
                playerHealthStyle = getStr(s, "style", "hearts");
                playerHealthShowAbsorption = getBool(s, "showAbsorption", true);
                playerHealthPosition = getStr(s, "position", "above");
            }
            JsonObject mSuitHide = getModObj(modsObj, "suit-hide-armor");
            if (mSuitHide != null) {
                suitHideArmorAndSkinLayers = getBool(mSuitHide, "enabled", true);
            }
            JsonObject mWp = getModObj(modsObj, "waypoints-manager");
            if (mWp != null) {
                waypointsExplicitlyDisabled = !getBool(mWp, "enabled", true);
            }
            JsonObject mHurt = getModObj(modsObj, "no-hurt-cam");
            if (mHurt != null) {
                noHurtCamEnabled = getBool(mHurt, "enabled", true);
                JsonObject s = getSettingsObj(mHurt);
                noHurtCamIntensity = clamp(getDouble(s, "intensityPercent", 15.0), 0.0, 100.0);
            }
            JsonObject mFire = getModObj(modsObj, "low-fire-shield");
            if (mFire != null) {
                lowFireEnabled = getBool(mFire, "enabled", true);
                JsonObject s = getSettingsObj(mFire);
                lowFireOffset = clamp(getDouble(s, "fireHeightOffset", -0.35), -0.6, 0.0);
            }
            JsonObject mWeather = getModObj(modsObj, "time-weather-changer");
            if (mWeather != null) {
                boolean enabled = getBool(mWeather, "enabled", true);
                JsonObject s = getSettingsObj(mWeather);
                String weather = getStr(s, "weather", "clear");
                weatherClearEnabled = enabled && "clear".equalsIgnoreCase(weather);
            }
            JsonObject mArmorAlert = getModObj(modsObj, "obsidian-armor-alert");
            if (mArmorAlert != null) {
                armorAlertEnabled = getBool(mArmorAlert, "enabled", true);
                JsonObject s = getSettingsObj(mArmorAlert);
                armorAlertThreshold = (int) clamp(getInt(s, "thresholdPercent", 20), 5, 45);
            }
            JsonObject mModernFont = getModObj(modsObj, "obsidian-modern-font");
            if (mModernFont != null) {
                modernFontEnabled = getBool(mModernFont, "enabled", true);
            }
            JsonObject mFreecam = getModObj(modsObj, "freecam");
            if (mFreecam != null) {
                freecamEnabled = getBool(mFreecam, "enabled", true);
                JsonObject s = getSettingsObj(mFreecam);
                String hk = getStr(s, "hotkey", "F6").trim().toUpperCase(java.util.Locale.ROOT);
                if ("F6".equals(hk) || "F8".equals(hk) || "H".equals(hk) || "X".equals(hk)) {
                    freecamHotkey = hk;
                } else {
                    freecamHotkey = "F6";
                }
                freecamBaseSpeed = clamp(getDouble(s, "baseSpeed", 1.0), 0.3, 3.0);
                freecamSmoothInertia = getBool(s, "smoothInertia", true);
                freecamHorizontalOnly = getBool(s, "horizontalOnly", false);
                freecamExitOnDamage = getBool(s, "exitOnDamage", true);
                freecamShowHudPill = getBool(s, "showHudPill", true);
                freecamInvertPitch = getBool(s, "invertPitch", false);
                freecamSpNoclip = getBool(s, "spNoclip", false);
                freecamMaxDistance = (int) clamp(getInt(s, "maxDistance", 48), 16, 160);
                if (!freecamEnabled && ObsidianFreecamController.isActive()) {
                    ObsidianFreecamController.deactivate(Minecraft.getInstance(), null);
                }
            }
            for (WidgetConfig w : WIDGETS.values()) {
                if (!modsObj.has(w.id) || !modsObj.get(w.id).isJsonObject()) continue;
                JsonObject m = modsObj.getAsJsonObject(w.id);

                if (m.has("enabled") && !m.get("enabled").isJsonNull()) {
                    w.enabled = m.get("enabled").getAsBoolean();
                }
                if (m.has("chroma") && !m.get("chroma").isJsonNull()) {
                    w.chroma = m.get("chroma").getAsBoolean();
                }
                if (m.has("backgroundOpacity") && !m.get("backgroundOpacity").isJsonNull()) {
                    w.bgOpacity = Math.max(0.0, Math.min(1.0, m.get("backgroundOpacity").getAsDouble()));
                }
                if (m.has("borderEnabled") && !m.get("borderEnabled").isJsonNull()) {
                    w.borderEnabled = m.get("borderEnabled").getAsBoolean();
                }
                if (m.has("textShadow") && !m.get("textShadow").isJsonNull()) {
                    w.textShadow = m.get("textShadow").getAsBoolean();
                }
                if (m.has("color") && !m.get("color").isJsonNull()) {
                    w.colorRgb = parseHexRgb(m.get("color").getAsString(), w.colorRgb);
                }
                if (m.has("hud") && m.get("hud").isJsonObject()) {
                    JsonObject hud = m.getAsJsonObject("hud");
                    if (hud.has("x") && !hud.get("x").isJsonNull()) {
                        w.xPercent = clamp(hud.get("x").getAsDouble(), 0.0, 96.0);
                    }
                    if (hud.has("y") && !hud.get("y").isJsonNull()) {
                        w.yPercent = clamp(hud.get("y").getAsDouble(), 0.0, 96.0);
                    }
                    if (hud.has("scale") && !hud.get("scale").isJsonNull()) {
                        w.scale = clamp(hud.get("scale").getAsDouble(), 0.5, 2.5);
                    }
                }
                if ("armor-status".equals(w.id)
                        && !hasIngameOverrideFor(root, "armor-status")
                        && Math.abs(w.xPercent - 2.0) < 0.1
                        && Math.abs(w.yPercent - 66.0) < 0.1) {
                    w.xPercent = 96.0;
                    w.yPercent = 96.0;
                    w.bgOpacity = 0.0;
                    w.borderEnabled = false;
                    w.colorRgb = 0xFFFFFF;
                }
                if ("minimap-xaero".equals(w.id) && m.has("settings") && m.get("settings").isJsonObject()) {
                    JsonObject s = m.getAsJsonObject("settings");
                    if (s.has("engine") && !s.get("engine").isJsonNull()) {
                        w.minimapEngine = s.get("engine").getAsString();
                    }
                    if (s.has("zoom") && !s.get("zoom").isJsonNull()) {
                        w.minimapZoom = clamp(s.get("zoom").getAsDouble(), 1.0, 4.0);
                    }
                    if (s.has("caveMode") && !s.get("caveMode").isJsonNull()) {
                        w.minimapCaveMode = s.get("caveMode").getAsBoolean();
                    }
                    if (s.has("entityRadar") && !s.get("entityRadar").isJsonNull()) {
                        w.minimapRadar = s.get("entityRadar").getAsBoolean();
                    }
                    if (s.has("showCoords") && !s.get("showCoords").isJsonNull()) {
                        w.minimapCoords = s.get("showCoords").getAsBoolean();
                    }
                    if (s.has("shape") && !s.get("shape").isJsonNull()) {
                        w.minimapShape = s.get("shape").getAsString();
                    }
                    if (s.has("lockNorth") && !s.get("lockNorth").isJsonNull()) {
                        w.minimapLockNorth = s.get("lockNorth").getAsBoolean();
                    }
                    if (s.has("waypoints") && !s.get("waypoints").isJsonNull()) {
                        w.minimapWaypoints = s.get("waypoints").getAsBoolean();
                    }
                }
            }
        } catch (Exception ignored) {
        }
    }

    public static synchronized void save() {
        try {
            Path path = getConfigPath();
            Files.createDirectories(path.getParent());

            JsonObject root;
            if (Files.exists(path)) {
                String existing = Files.readString(path, StandardCharsets.UTF_8);
                root = GSON.fromJson(existing, JsonObject.class);
                if (root == null) root = new JsonObject();
            } else {
                root = new JsonObject();
                root.addProperty("schemaVersion", 2);
                root.addProperty("client", "Obsidian Client");
            }
            root.addProperty("updatedAt", System.currentTimeMillis());

            JsonObject modsObj = root.has("mods") && root.get("mods").isJsonObject()
                    ? root.getAsJsonObject("mods")
                    : new JsonObject();
            JsonObject overrides = root.has("ingameOverrides") && root.get("ingameOverrides").isJsonObject()
                    ? root.getAsJsonObject("ingameOverrides")
                    : new JsonObject();

            for (WidgetConfig w : WIDGETS.values()) {
                JsonElement el = modsObj.get(w.id);
                JsonObject m = el != null && el.isJsonObject() ? el.getAsJsonObject() : new JsonObject();
                m.addProperty("enabled", w.enabled);
                m.addProperty("chroma", w.chroma);
                m.addProperty("backgroundOpacity", w.bgOpacity);
                m.addProperty("borderEnabled", w.borderEnabled);
                m.addProperty("textShadow", w.textShadow);
                m.addProperty("color", String.format("#%06X", w.colorRgb & 0xFFFFFF));
                m.addProperty("isHud", true);

                JsonObject hud = m.has("hud") && m.get("hud").isJsonObject()
                        ? m.getAsJsonObject("hud")
                        : new JsonObject();
                hud.addProperty("x", Math.round(w.xPercent * 10.0) / 10.0);
                hud.addProperty("y", Math.round(w.yPercent * 10.0) / 10.0);
                hud.addProperty("scale", Math.round(w.scale * 100.0) / 100.0);
                m.add("hud", hud);

                modsObj.add(w.id, m);

                // Mirror every widget state into ingameOverrides so launcher restarts keep it permanently
                JsonObject ov = overrides.has(w.id) && overrides.get(w.id).isJsonObject()
                        ? overrides.getAsJsonObject(w.id)
                        : new JsonObject();
                ov.addProperty("enabled", w.enabled);
                ov.addProperty("chroma", w.chroma);
                ov.addProperty("backgroundOpacity", w.bgOpacity);
                ov.addProperty("borderEnabled", w.borderEnabled);
                ov.addProperty("textShadow", w.textShadow);
                ov.addProperty("color", String.format("#%06X", w.colorRgb & 0xFFFFFF));
                ov.addProperty("isHud", true);
                ov.add("hud", hud.deepCopy());
                overrides.add(w.id, ov);
            }
            root.add("mods", modsObj);
            root.add("ingameOverrides", overrides);

            Files.writeString(path, GSON.toJson(root), StandardCharsets.UTF_8);
            lastFileModifiedMs = Files.getLastModifiedTime(path).toMillis();
            pushOverridesToElectronAsync(overrides);
        } catch (Exception ignored) {
        }
    }

    public static WidgetConfig get(String id) {
        return WIDGETS.get(id);
    }

    public static List<WidgetConfig> getAllWidgets() {
        return new ArrayList<>(WIDGETS.values());
    }

    /** Live allocation-free view used by the per-frame HUD renderer. */
    public static java.util.Collection<WidgetConfig> getWidgetsDirect() {
        return WIDGETS.values();
    }

    public static boolean isEnabled(String id) {
        WidgetConfig w = WIDGETS.get(id);
        return w != null && w.enabled;
    }

    public static boolean isSmoothZoomEnabled() {
        return smoothZoomEnabled;
    }

    public static boolean isFreelookEnabled() {
        return freelookEnabled;
    }

    public static boolean isFreelookInvertPitch() {
        return freelookInvertPitch;
    }

    public static boolean isFreelookThirdPersonBack() {
        return freelookThirdPersonBack;
    }

    public static boolean isFreecamEnabled() { return freecamEnabled; }
    public static String getFreecamHotkey() { return freecamHotkey; }
    public static int getFreecamKeyCode() {
        return switch (freecamHotkey) {
            case "F8" -> InputConstants.KEY_F8;
            case "H" -> InputConstants.KEY_H;
            case "X" -> InputConstants.KEY_X;
            default -> InputConstants.KEY_F6;
        };
    }
    public static double getFreecamBaseSpeed() { return freecamBaseSpeed; }
    public static boolean isFreecamSmoothInertia() { return freecamSmoothInertia; }
    public static boolean isFreecamHorizontalOnly() { return freecamHorizontalOnly; }
    public static boolean isFreecamExitOnDamage() { return freecamExitOnDamage; }
    public static boolean isFreecamShowHudPill() { return freecamShowHudPill; }
    public static boolean isFreecamInvertPitch() { return freecamInvertPitch; }
    public static boolean isFreecamSpNoclip() { return freecamSpNoclip; }
    public static int getFreecamMaxDistance() { return freecamMaxDistance; }

    public static boolean isEpic3dArmorEnabled() { return epic3dArmorEnabled; }
    public static boolean isSuitHideArmorAndSkinLayers() { return suitHideArmorAndSkinLayers; }
    public static boolean isEpicArmorSculpted3D() { return epic3dArmorEnabled && epicArmorSculpted3D; }
    public static boolean isEpicArmorSculpted3DRaw() { return epicArmorSculpted3D; }
    public static boolean isEpicArmorGlowingTrimsEnabled() { return epic3dArmorEnabled && epicArmorGlowingTrims; }
    public static boolean isEpicArmorGlowingTrimsRaw() { return epicArmorGlowingTrims; }
    public static double getEpicArmorEmissiveBoost() { return epicArmorEmissiveBoost; }
    public static boolean isSword3dSlashEnabled() { return sword3dSlashEnabled; }
    public static String getSwordSlashStyle() { return swordSlashStyle; }
    public static boolean isSwordSlashFirstPerson() { return swordSlashFirstPerson; }
    public static boolean isEnhancedEnchantGlintEnabled() { return enhancedEnchantGlintEnabled; }
    public static boolean isReactiveAurasEnabled() { return reactiveAurasEnabled; }
    public static boolean isReactiveFallAura() { return reactiveAurasEnabled && reactiveFallAura; }
    public static boolean isReactiveCombatAura() { return reactiveAurasEnabled && reactiveCombatAura; }
    public static boolean isReactiveLandingShockwave() { return reactiveAurasEnabled && reactiveLandingShockwave; }
    public static boolean isDynamicIslandEnabled() { return dynamicIslandEnabled; }
    public static boolean isIslandShowMedia() { return dynamicIslandEnabled && islandShowMedia; }
    public static boolean isIslandShowFriends() { return dynamicIslandEnabled && islandShowFriends; }
    public static boolean isIslandShowAdvancements() { return dynamicIslandEnabled && islandShowAdvancements; }
    public static boolean isIslandShowCooldowns() { return dynamicIslandEnabled && islandShowCooldowns; }
    public static boolean isKawaseBlurEnabled() { return kawaseBlurEnabled; }
    public static int getKawaseBlurRadius() { return kawaseBlurRadius; }
    public static boolean isKawaseBlurMenus() { return kawaseBlurEnabled && kawaseBlurMenus; }
    public static boolean isKawaseBlurHud() { return kawaseBlurEnabled && kawaseBlurHud; }
    public static boolean isHolographicTooltipsEnabled() { return holographicTooltipsEnabled; }
    public static boolean isTooltipRarityBorder() { return holographicTooltipsEnabled && tooltipRarityBorder; }
    public static boolean isTooltipCursorSheen() { return holographicTooltipsEnabled && tooltipCursorSheen; }
    public static boolean isLiquidGlassChatEnabled() { return liquidGlassChatEnabled; }
    public static boolean isChatTimestamps() { return liquidGlassChatEnabled && chatTimestamps; }
    public static boolean isChatHighlightMentions() { return liquidGlassChatEnabled && chatHighlightMentions; }
    public static boolean isChatClickToCopy() { return liquidGlassChatEnabled && chatClickToCopy; }
    public static boolean isChatSlideAnimation() { return liquidGlassChatEnabled && chatSlideAnimation; }
    public static boolean isChatCompact() { return liquidGlassChatEnabled && chatCompact; }
    public static boolean isChatCompactRaw() { return chatCompact; }
    public static boolean isLiquidGlassTabListEnabled() { return liquidGlassTabListEnabled; }
    public static boolean isTabNumericPing() { return liquidGlassTabListEnabled && tabNumericPing; }
    public static boolean isTabRoundedHeads() { return liquidGlassTabListEnabled && tabRoundedHeads; }
    public static boolean isTabObsidianBadge() { return liquidGlassTabListEnabled && tabObsidianBadge; }

    /**
     * Applies the "ingameOverrides" block written by the Obsidian Options screen
     * on top of the launcher-synchronized mod entries.
     */
    private static void applyIngameOverrides(JsonObject root, JsonObject modsObj) {
        if (root == null || modsObj == null) return;
        if (!root.has("ingameOverrides") || !root.get("ingameOverrides").isJsonObject()) return;

        JsonObject overrides = root.getAsJsonObject("ingameOverrides");
        for (Map.Entry<String, JsonElement> entry : overrides.entrySet()) {
            if (entry.getValue() == null || !entry.getValue().isJsonObject()) continue;
            String modId = entry.getKey();
            JsonObject src = entry.getValue().getAsJsonObject();
            JsonObject target = modsObj.has(modId) && modsObj.get(modId).isJsonObject()
                    ? modsObj.getAsJsonObject(modId)
                    : new JsonObject();

            if (src.has("enabled") && !src.get("enabled").isJsonNull()) {
                target.addProperty("enabled", src.get("enabled").getAsBoolean());
            }
            if (src.has("chroma") && !src.get("chroma").isJsonNull()) {
                target.addProperty("chroma", src.get("chroma").getAsBoolean());
            }
            if (src.has("backgroundOpacity") && !src.get("backgroundOpacity").isJsonNull()) {
                target.addProperty("backgroundOpacity", src.get("backgroundOpacity").getAsDouble());
            }
            if (src.has("borderEnabled") && !src.get("borderEnabled").isJsonNull()) {
                target.addProperty("borderEnabled", src.get("borderEnabled").getAsBoolean());
            }
            if (src.has("textShadow") && !src.get("textShadow").isJsonNull()) {
                target.addProperty("textShadow", src.get("textShadow").getAsBoolean());
            }
            if (src.has("color") && !src.get("color").isJsonNull()) {
                target.addProperty("color", src.get("color").getAsString());
            }
            if (src.has("hud") && src.get("hud").isJsonObject()) {
                JsonObject targetHud = target.has("hud") && target.get("hud").isJsonObject()
                        ? target.getAsJsonObject("hud")
                        : new JsonObject();
                JsonObject srcHud = src.getAsJsonObject("hud");
                for (Map.Entry<String, JsonElement> hEntry : srcHud.entrySet()) {
                    targetHud.add(hEntry.getKey(), hEntry.getValue());
                }
                target.add("hud", targetHud);
            }
            if (src.has("settings") && src.get("settings").isJsonObject()) {
                JsonObject targetSettings = target.has("settings") && target.get("settings").isJsonObject()
                        ? target.getAsJsonObject("settings")
                        : new JsonObject();
                for (Map.Entry<String, JsonElement> setting : src.getAsJsonObject("settings").entrySet()) {
                    targetSettings.add(setting.getKey(), setting.getValue());
                }
                target.add("settings", targetSettings);
            }
            modsObj.add(modId, target);
        }
    }

    private static boolean hasIngameOverrideFor(JsonObject root, String modId) {
        if (root == null || modId == null) return false;
        if (!root.has("ingameOverrides") || !root.get("ingameOverrides").isJsonObject()) return false;
        JsonObject ov = root.getAsJsonObject("ingameOverrides");
        return ov.has(modId) && ov.get(modId).isJsonObject();
    }

    private static JsonObject getModObj(JsonObject modsObj, String id) {
        if (modsObj == null || !modsObj.has(id) || !modsObj.get(id).isJsonObject()) return null;
        return modsObj.getAsJsonObject(id);
    }

    private static JsonObject getSettingsObj(JsonObject modObj) {
        if (modObj == null || !modObj.has("settings") || !modObj.get("settings").isJsonObject()) return null;
        return modObj.getAsJsonObject("settings");
    }

    private static boolean getBool(JsonObject obj, String key, boolean fallback) {
        if (obj != null && obj.has(key) && !obj.get(key).isJsonNull()) {
            try {
                return obj.get(key).getAsBoolean();
            } catch (Exception ignored) {}
        }
        return fallback;
    }

    private static int getInt(JsonObject obj, String key, int fallback) {
        if (obj != null && obj.has(key) && !obj.get(key).isJsonNull()) {
            try {
                return obj.get(key).getAsInt();
            } catch (Exception ignored) {}
        }
        return fallback;
    }

    private static double getDouble(JsonObject obj, String key, double fallback) {
        if (obj != null && obj.has(key) && !obj.get(key).isJsonNull()) {
            try {
                return obj.get(key).getAsDouble();
            } catch (Exception ignored) {}
        }
        return fallback;
    }

    private static String getStr(JsonObject obj, String key, String fallback) {
        if (obj != null && obj.has(key) && !obj.get(key).isJsonNull()) {
            try {
                String v = obj.get(key).getAsString();
                if (v != null && !v.isBlank()) return v;
            } catch (Exception ignored) {}
        }
        return fallback;
    }

    private static int parseHexRgb(String hex, int fallback) {
        if (hex == null || hex.isBlank()) return fallback;
        try {
            String clean = hex.startsWith("#") ? hex.substring(1) : hex;
            return Integer.parseInt(clean, 16) & 0xFFFFFF;
        } catch (Exception e) {
            return fallback;
        }
    }

    private static double clamp(double v, double min, double max) {
        return Math.max(min, Math.min(max, v));
    }
}
