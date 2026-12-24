package com.obsidian.social.auth;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.reflect.TypeToken;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.mixin.MinecraftUserAccessor;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianTitleScreen;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.User;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import net.minecraft.network.DisconnectionDetails;
import net.minecraft.network.chat.contents.TranslatableContents;

import java.lang.reflect.Type;
import java.net.URI;
import java.net.URLEncoder;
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
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * Solves "Failed to log in: Invalid session" on hybrid SP/Premium servers (e.g. CoralMC)
 * where a Cracked user's nickname collides with an existing Mojang Premium account.
 *
 * - Hot-swaps Minecraft.user in memory with a per-server Mojang-free SP alias (no restart needed).
 * - Persists aliases per server in config/obsidian/sp-server-nicks.json so future joins work on click 1.
 * - Restores the original username automatically for Singleplayer, Aternos, and Host World.
 * - Coordinates with Electron skinCapeServer so skin, cape, nametag badge & 3D cosmetics remain visible.
 */
public final class ObsidianSpSessionManager {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().create();
    private static final Type MAP_TYPE = new TypeToken<LinkedHashMap<String, String>>() {}.getType();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .build();

    private static volatile User originalUser = null;
    private static volatile String activeAlias = null;
    private static volatile Screen lastParent = null;
    private static volatile ServerAddress lastAddress = null;
    private static volatile ServerData lastServerData = null;
    private static volatile String lastHostKey = "";
    private static Map<String, String> savedAliases = null;

    private ObsidianSpSessionManager() {}

    public static synchronized void captureOriginalUser(Minecraft mc) {
        if (originalUser == null && mc != null && mc.getUser() != null) {
            originalUser = mc.getUser();
        }
    }

    public static User getOriginalUser(Minecraft mc) {
        captureOriginalUser(mc);
        return originalUser;
    }

    public static String getOriginalUsername(Minecraft mc) {
        User u = getOriginalUser(mc);
        return (u != null && u.getName() != null) ? u.getName() : "Player";
    }

    public static String getOriginalUsernameLower() {
        User u = originalUser;
        return (u != null && u.getName() != null) ? u.getName().toLowerCase(Locale.ROOT) : "";
    }

    public static String getActiveAlias() {
        return activeAlias;
    }

    public static boolean isActiveAlias(String username) {
        if (username == null || username.isBlank() || activeAlias == null) return false;
        return activeAlias.equalsIgnoreCase(username.trim());
    }

    public static String getLastHostKey() {
        return lastHostKey;
    }

    public static boolean hasLastTarget() {
        return lastAddress != null && lastServerData != null;
    }

    public static boolean isCrackedOriginal(Minecraft mc) {
        User u = getOriginalUser(mc);
        if (u == null) return true;
        String tok = u.getAccessToken();
        return tok == null || tok.isBlank() || "0".equals(tok) || tok.length() < 16;
    }

    public static String normalizeHostKey(ServerAddress addr, ServerData data) {
        String raw = "";
        if (addr != null && addr.getHost() != null && !addr.getHost().isBlank()) {
            raw = addr.getHost();
        } else if (data != null && data.ip != null) {
            raw = data.ip;
        }
        String host = raw.trim().toLowerCase(Locale.ROOT);
        if (host.endsWith(":25565")) {
            host = host.substring(0, host.length() - 6);
        }
        int colonIdx = host.indexOf(':');
        if (colonIdx > 0 && host.indexOf(']') < 0) {
            host = host.substring(0, colonIdx);
        }
        host = host.trim();
        // Never swap nicknames for local Obsidian World Host relay tunnels
        if (host.isEmpty() || "127.0.0.1".equals(host) || "localhost".equals(host) || "::1".equals(host) || host.startsWith("192.168.") || host.startsWith("10.")) {
            return "";
        }
        return host;
    }

    public static boolean isValidMcUsername(String s) {
        return s != null && s.matches("^[A-Za-z0-9_]{3,16}$");
    }

    public static void onBeforeServerConnect(Minecraft mc, Screen parent, ServerAddress addr, ServerData data) {
        if (mc == null) return;
        captureOriginalUser(mc);
        lastParent = parent;
        lastAddress = addr;
        lastServerData = data;
        lastHostKey = normalizeHostKey(addr, data);

        if (!isCrackedOriginal(mc)) return;

        if (!lastHostKey.isEmpty()) {
            String alias = getSavedAlias(lastHostKey);
            if (isValidMcUsername(alias) && originalUser != null && !alias.equals(originalUser.getName())) {
                applySessionAlias(mc, alias);
                ObsidianDynamicIsland.pushQuickNotice(
                        "Accesso SP \u2022 " + alias,
                        "Nick SP salvato per " + lastHostKey,
                        0xA855F7,
                        3400L
                );
                return;
            }
        }
        restoreOriginalUser(mc);
    }

    public static void applySessionAlias(Minecraft mc, String alias) {
        if (mc == null || !isValidMcUsername(alias)) return;
        captureOriginalUser(mc);
        UUID offlineId = UUID.nameUUIDFromBytes(("OfflinePlayer:" + alias).getBytes(StandardCharsets.UTF_8));
        User aliasedUser = new User(alias, offlineId, "0", Optional.empty(), Optional.empty());
        ((MinecraftUserAccessor) mc).obsidian$setUser(aliasedUser);
        activeAlias = alias;
        notifyElectronAliasAsync(alias);
        ObsidianSocialClient.bumpSkinRevision();
    }

    public static void applyRefreshedMicrosoftUser(
            Minecraft mc,
            String username,
            String uuidStr,
            String accessToken,
            String xuid
    ) {
        if (mc == null || username == null || username.isBlank() || accessToken == null || accessToken.length() < 16) {
            return;
        }
        UUID id;
        try {
            id = UUID.fromString(uuidStr);
        } catch (Throwable t) {
            id = originalUser != null ? originalUser.getProfileId() : UUID.nameUUIDFromBytes(("OfflinePlayer:" + username).getBytes(StandardCharsets.UTF_8));
        }
        Optional<String> optXuid = (xuid != null && !xuid.isBlank()) ? Optional.of(xuid) : Optional.empty();
        User fresh = new User(username, id, accessToken, optXuid, Optional.empty());
        originalUser = fresh;
        activeAlias = null;
        ((MinecraftUserAccessor) mc).obsidian$setUser(fresh);
        notifyElectronAliasAsync("");
        ObsidianSocialClient.bumpSkinRevision();
    }

    public static void restoreOriginalUser(Minecraft mc) {
        if (originalUser == null || mc == null) return;
        if (mc.getUser() != originalUser || activeAlias != null) {
            ((MinecraftUserAccessor) mc).obsidian$setUser(originalUser);
            activeAlias = null;
            notifyElectronAliasAsync("");
            ObsidianSocialClient.bumpSkinRevision();
        }
    }

    public static void reconnectWithAlias(Minecraft mc, String chosenAlias) {
        if (mc == null || !hasLastTarget() || !isValidMcUsername(chosenAlias)) return;
        String clean = chosenAlias.trim();
        if (!lastHostKey.isEmpty()) {
            saveServerAlias(lastHostKey, clean);
        }
        applySessionAlias(mc, clean);
        Screen targetParent = lastParent != null ? lastParent : new ObsidianTitleScreen();
        ConnectScreen.startConnecting(targetParent, mc, lastAddress, lastServerData, false, null);
    }

    public static void reconnectWithCurrentUser(Minecraft mc) {
        if (mc == null || !hasLastTarget()) return;
        Screen targetParent = lastParent != null ? lastParent : new ObsidianTitleScreen();
        ConnectScreen.startConnecting(targetParent, mc, lastAddress, lastServerData, false, null);
    }

    public static boolean isPremiumOnlyHost(String hostKey) {
        if (hostKey == null || hostKey.isBlank()) return false;
        String h = hostKey.trim().toLowerCase(Locale.ROOT);
        String[] premiumHosts = {
                "hypixel.net",
                "cubecraft.net",
                "donutsmp.net",
                "mccisland.net",
                "minemen.club",
                "wynncraft.com",
                "2b2t.org",
                "hoplite.gg",
                "pvplegacy.net",
                "lunar.gg",
                "tubnet.gg"
        };
        for (String ph : premiumHosts) {
            if (h.equals(ph) || h.endsWith("." + ph)) {
                return true;
            }
        }
        return false;
    }

    public static boolean isInvalidSessionDisconnect(DisconnectionDetails details) {
        if (details == null || details.reason() == null) return false;
        if (details.reason().getContents() instanceof TranslatableContents tc) {
            String key = tc.getKey();
            if (key != null && (key.contains("invalidSession") || key.contains("notAuthenticated"))) {
                return true;
            }
        }
        String msg = details.reason().getString();
        if (msg == null || msg.isBlank()) return false;
        String low = msg.toLowerCase(Locale.ROOT);
        return low.contains("invalid session")
                || low.contains("sessione non valida")
                || low.contains("failed to verify username")
                || low.contains("not authenticated with minecraft.net")
                || low.contains("bad login")
                || low.contains("non autenticato")
                || low.contains("account premium")
                || low.contains("premium account")
                || (low.contains("failed to log in") && low.contains("session"));
    }

    public static void checkMojangFreeAsync(String candidate, Consumer<Boolean> callback) {
        if (callback == null) return;
        if (!isValidMcUsername(candidate)) {
            Minecraft.getInstance().execute(() -> callback.accept(false));
            return;
        }
        ObsidianSocialClient.IO_POOL.execute(() -> {
            boolean free = isMojangFreeSync(candidate.trim());
            Minecraft.getInstance().execute(() -> callback.accept(free));
        });
    }

    public static void suggestFreeSpNickAsync(String baseName, Consumer<String> callback) {
        if (callback == null) return;
        ObsidianSocialClient.IO_POOL.execute(() -> {
            String base = (baseName != null ? baseName.trim() : "Player").replaceAll("[^A-Za-z0-9_]", "");
            if (base.length() < 3) base = "ObsPlayer";
            List<String> candidates = new ArrayList<>();
            candidates.add(trimWithSuffix(base, "_"));
            candidates.add(trimWithSuffix(base, "__"));
            candidates.add(trimWithSuffix(base, "SP"));
            candidates.add(trimWithPrefix("_", base));
            candidates.add(trimWithSuffix(base, "IT"));
            candidates.add(trimWithSuffix(base, "01"));

            String picked = candidates.get(0);
            for (String cand : candidates) {
                if (isValidMcUsername(cand) && isMojangFreeSync(cand)) {
                    picked = cand;
                    break;
                }
            }
            final String finalPick = picked;
            Minecraft.getInstance().execute(() -> callback.accept(finalPick));
        });
    }

    private static String trimWithSuffix(String base, String suffix) {
        int maxBase = Math.max(1, 16 - suffix.length());
        String b = base.length() > maxBase ? base.substring(0, maxBase) : base;
        return b + suffix;
    }

    private static String trimWithPrefix(String prefix, String base) {
        int maxBase = Math.max(1, 16 - prefix.length());
        String b = base.length() > maxBase ? base.substring(0, maxBase) : base;
        return prefix + b;
    }

    private static boolean isMojangFreeSync(String username) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.mojang.com/users/profiles/minecraft/" + URLEncoder.encode(username, StandardCharsets.UTF_8)))
                    .timeout(Duration.ofSeconds(4))
                    .GET()
                    .build();
            HttpResponse<Void> resp = HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            // 200 means registered official Mojang Premium account; 404/204 means free for SP!
            return resp.statusCode() != 200;
        } catch (Throwable ignored) {
            return true;
        }
    }

    private static void notifyElectronAliasAsync(String alias) {
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String q = URLEncoder.encode(alias != null ? alias : "", StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/session-alias?alias=" + q))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Throwable ignored) {}
        });
    }

    private static Path getAliasesFile() {
        Path gameDir;
        try {
            gameDir = Minecraft.getInstance().gameDirectory.toPath();
        } catch (Throwable t) {
            gameDir = FabricLoader.getInstance().getGameDir();
        }
        return gameDir.resolve("config").resolve("obsidian").resolve("sp-server-nicks.json");
    }

    private static synchronized void ensureLoaded() {
        if (savedAliases != null) return;
        savedAliases = new LinkedHashMap<>();
        try {
            Path p = getAliasesFile();
            if (Files.exists(p)) {
                Map<String, String> loaded = GSON.fromJson(Files.readString(p, StandardCharsets.UTF_8), MAP_TYPE);
                if (loaded != null) {
                    savedAliases.putAll(loaded);
                }
            }
        } catch (Throwable ignored) {}
    }

    public static synchronized String getSavedAlias(String hostKey) {
        if (hostKey == null || hostKey.isBlank()) return null;
        ensureLoaded();
        return savedAliases.get(hostKey.toLowerCase(Locale.ROOT));
    }

    public static synchronized void saveServerAlias(String hostKey, String alias) {
        if (hostKey == null || hostKey.isBlank() || !isValidMcUsername(alias)) return;
        ensureLoaded();
        savedAliases.put(hostKey.toLowerCase(Locale.ROOT), alias.trim());
        persistAliases();
    }

    public static synchronized void removeServerAlias(String hostKey) {
        if (hostKey == null || hostKey.isBlank()) return;
        ensureLoaded();
        if (savedAliases.remove(hostKey.toLowerCase(Locale.ROOT)) != null) {
            persistAliases();
        }
    }

    private static void persistAliases() {
        try {
            Path p = getAliasesFile();
            Files.createDirectories(p.getParent());
            Files.writeString(p, GSON.toJson(savedAliases), StandardCharsets.UTF_8);
        } catch (Throwable ignored) {}
    }
}
