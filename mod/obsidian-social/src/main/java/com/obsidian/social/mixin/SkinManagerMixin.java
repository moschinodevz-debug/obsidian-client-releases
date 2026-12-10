package com.obsidian.social.mixin;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.authlib.GameProfile;
import com.mojang.authlib.properties.Property;
import com.obsidian.social.ObsidianSkinBridge;
import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.renderer.texture.SkinTextureDownloader;
import net.minecraft.client.resources.DefaultPlayerSkin;
import net.minecraft.client.resources.SkinManager;
import net.minecraft.core.ClientAsset;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.PlayerModelType;
import net.minecraft.world.entity.player.PlayerSkin;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

@Mixin(value = SkinManager.class, remap = false)
public abstract class SkinManagerMixin {

    @Shadow(remap = false)
    @Final
    private SkinTextureDownloader skinTextureDownloader;

    @Unique
    private static final long OBSIDIAN_CACHE_TTL_MS = 120_000L;

    @Unique
    private static final Map<String, CachedEntry> OBSIDIAN_SKIN_CACHE = new ConcurrentHashMap<>();

    static {
        ObsidianSkinBridge.registerCacheHandlers(
                OBSIDIAN_SKIN_CACHE::clear,
                user -> {
                    String prefix = user.toLowerCase(Locale.ROOT);
                    OBSIDIAN_SKIN_CACHE.keySet().removeIf(k -> k.equals(prefix) || k.startsWith(prefix + "|"));
                }
        );
    }

    @Unique
    private record CachedEntry(long expiresAt, CompletableFuture<Optional<PlayerSkin>> future) {}

    @Unique
    private record ServerTextures(String skinUrl, String capeUrl, PlayerModelType model, String hash) {}

    /**
     * Never discard unsigned SkinsRestorer or custom textures when servers set requireSecure=true.
     */
    @ModifyVariable(method = "createLookup", at = @At("HEAD"), argsOnly = true, remap = false)
    private boolean obsidian$allowUnverifiedServerSkins(boolean requireSecure) {
        return false;
    }

    /**
     * Injects at HEAD so offline/cracked sessions never stall or fail in authlib's
     * MinecraftServicesDiscoveryService, while giving full support for:
     * 1) "obsidian" Skin Priority: forces custom Obsidian PNG skins even on SkinsRestorer servers.
     * 2) "server" Skin Priority (default): decodes server/SkinsRestorer Base64 textures directly,
     *    downloads from textures.minecraft.net, and layers Obsidian capes when missing.
     * 3) Offline/Singleplayer fallback: resolves via local Obsidian server, MQTT peers, Mojang, Ely.by, Minotar.
     */
    @Inject(method = "get", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$resolveOrEnhanceSkin(
            GameProfile profile,
            CallbackInfoReturnable<CompletableFuture<Optional<PlayerSkin>>> cir
    ) {
        if (profile == null || profile.name() == null || profile.name().isBlank()) return;

        String name = profile.name();
        String safeKey = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_]", "_");

        // 1. Optional "Obsidian Priority" mode: let user's custom Obsidian skin override SkinsRestorer/default skins
        if ("obsidian".equalsIgnoreCase(ObsidianSocialClient.getSkinPriority())
                && ObsidianSocialClient.hasCustomOverride(name)) {
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
            if (peer != null && peer.hasCustomSkin) {
                cir.setReturnValue(obsidian$resolveFallbackSkin(profile, name));
                return;
            }
        }

        // 2. Decode server-sent textures property (SkinsRestorer on Aternos/Paper/Velocity, online servers)
        ServerTextures srv = obsidian$decodeServerTextures(profile);
        if (srv != null && srv.skinUrl() != null && !srv.skinUrl().isBlank()) {
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
            String peerCapeId = (peer != null && peer.capeId != null) ? peer.capeId : "";
            String cacheKey = safeKey + "|srv|" + srv.hash() + "|cape|" + peerCapeId;

            CachedEntry existing = OBSIDIAN_SKIN_CACHE.get(cacheKey);
            if (existing != null && existing.expiresAt() > System.currentTimeMillis()) {
                cir.setReturnValue(existing.future());
                return;
            }

            Path dir = ObsidianSocialClient.getCacheDir();
            Identifier skinLoc = Identifier.fromNamespaceAndPath("obsidian_social", "srv_skins/" + safeKey + "_" + srv.hash());
            Path skinPath = dir.resolve("srv_skin_" + safeKey + "_" + srv.hash() + ".png");

            CompletableFuture<ClientAsset.Texture> bodyFut = this.skinTextureDownloader
                    .downloadAndRegisterSkin(skinLoc, skinPath, srv.skinUrl(), true);

            CompletableFuture<ClientAsset.Texture> capeFut;
            if (srv.capeUrl() != null && !srv.capeUrl().isBlank()) {
                Identifier capeLoc = Identifier.fromNamespaceAndPath("obsidian_social", "srv_capes/" + safeKey + "_" + srv.hash());
                Path capePath = dir.resolve("srv_cape_" + safeKey + "_" + srv.hash() + ".png");
                capeFut = this.skinTextureDownloader
                        .downloadAndRegisterSkin(capeLoc, capePath, srv.capeUrl(), false)
                        .exceptionally(err -> null);
            } else if (!peerCapeId.isBlank()) {
                capeFut = CompletableFuture
                        .supplyAsync(() -> ObsidianSocialClient.resolveSkin(name), ObsidianSocialClient.IO_POOL)
                        .thenCompose(resolved -> {
                            if (resolved == null || resolved.capeUrl == null || resolved.capeUrl.isBlank()) {
                                return CompletableFuture.completedFuture(null);
                            }
                            String h = (resolved.hash != null ? resolved.hash : "cape").replaceAll("[^a-z0-9]", "");
                            if (h.isEmpty()) h = "cape";
                            Identifier capeLoc = Identifier.fromNamespaceAndPath("obsidian_social", "capes/" + safeKey + "_" + h);
                            Path capePath = dir.resolve("cape_" + safeKey + "_" + h + ".png");
                            return this.skinTextureDownloader
                                    .downloadAndRegisterSkin(capeLoc, capePath, resolved.capeUrl, false)
                                    .exceptionally(err -> null);
                        })
                        .exceptionally(err -> null);
            } else {
                capeFut = CompletableFuture.completedFuture(null);
            }

            CompletableFuture<Optional<PlayerSkin>> directFuture = bodyFut
                    .thenCombine(capeFut, (bodyTex, capeTex) -> {
                        if (bodyTex == null) {
                            return Optional.<PlayerSkin>empty();
                        }
                        ObsidianSocialClient.LOGGER.info("[ObsidianSocial] Resolved server skin for {} -> {}", name, srv.skinUrl());
                        return Optional.of(new PlayerSkin(bodyTex, capeTex, capeTex, srv.model(), true));
                    })
                    .exceptionallyCompose(err -> {
                        ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Direct download failed for server skin {} ({}): {}", name, srv.skinUrl(), String.valueOf(err));
                        OBSIDIAN_SKIN_CACHE.remove(cacheKey);
                        return obsidian$resolveFallbackSkin(profile, name);
                    })
                    .thenCompose(opt -> {
                        if (opt == null || opt.isEmpty()) {
                            OBSIDIAN_SKIN_CACHE.remove(cacheKey);
                            return obsidian$resolveFallbackSkin(profile, name);
                        }
                        return CompletableFuture.completedFuture(opt);
                    });

            OBSIDIAN_SKIN_CACHE.put(cacheKey, new CachedEntry(System.currentTimeMillis() + OBSIDIAN_CACHE_TTL_MS, directFuture));
            cir.setReturnValue(directFuture);
            return;
        }

        // 3. No server textures (offline server without SkinsRestorer / singleplayer): resolve via local Obsidian / Mojang / Ely.by / Minotar
        cir.setReturnValue(obsidian$resolveFallbackSkin(profile, name));
    }

    @Unique
    private static ServerTextures obsidian$decodeServerTextures(GameProfile profile) {
        try {
            for (Property prop : profile.properties().get("textures")) {
                if (prop == null || prop.value() == null || prop.value().isBlank()) continue;
                byte[] raw = Base64.getMimeDecoder().decode(prop.value().trim());
                String json = new String(raw, StandardCharsets.UTF_8);
                JsonElement parsed = JsonParser.parseString(json);
                if (!parsed.isJsonObject()) continue;

                JsonObject root = parsed.getAsJsonObject();
                if (!root.has("textures") || !root.get("textures").isJsonObject()) continue;
                JsonObject textures = root.getAsJsonObject("textures");

                String skinUrl = null;
                PlayerModelType model = PlayerModelType.WIDE;
                if (textures.has("SKIN") && textures.get("SKIN").isJsonObject()) {
                    JsonObject skinObj = textures.getAsJsonObject("SKIN");
                    if (skinObj.has("url") && skinObj.get("url").isJsonPrimitive()) {
                        skinUrl = obsidian$normalizeTextureUrl(skinObj.get("url").getAsString());
                    }
                    if (skinObj.has("metadata") && skinObj.get("metadata").isJsonObject()) {
                        JsonObject meta = skinObj.getAsJsonObject("metadata");
                        if (meta.has("model") && "slim".equalsIgnoreCase(meta.get("model").getAsString())) {
                            model = PlayerModelType.SLIM;
                        }
                    }
                }

                String capeUrl = null;
                if (textures.has("CAPE") && textures.get("CAPE").isJsonObject()) {
                    JsonObject capeObj = textures.getAsJsonObject("CAPE");
                    if (capeObj.has("url") && capeObj.get("url").isJsonPrimitive()) {
                        capeUrl = obsidian$normalizeTextureUrl(capeObj.get("url").getAsString());
                    }
                }

                if (skinUrl != null || capeUrl != null) {
                    String hash = obsidian$shortHash((skinUrl != null ? skinUrl : "") + "|" + (capeUrl != null ? capeUrl : "") + "|" + model.name());
                    return new ServerTextures(skinUrl, capeUrl, model, hash);
                }
            }
        } catch (Throwable err) {
            ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Could not decode profile textures for {}: {}", profile.name(), String.valueOf(err));
        }
        return null;
    }

    @Unique
    private static String obsidian$normalizeTextureUrl(String rawUrl) {
        if (rawUrl == null) return null;
        String url = rawUrl.trim();
        if (url.startsWith("http://textures.minecraft.net/")) {
            url = "https://textures.minecraft.net/" + url.substring("http://textures.minecraft.net/".length());
        }
        if (url.startsWith("https://") || url.startsWith("http://")) {
            return url;
        }
        return null;
    }

    @Unique
    private static String obsidian$shortHash(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest).substring(0, 16);
        } catch (Exception e) {
            return Integer.toHexString(input.hashCode());
        }
    }

    @Unique
    private CompletableFuture<Optional<PlayerSkin>> obsidian$resolveFallbackSkin(GameProfile profile, String name) {
        String key = name.toLowerCase(Locale.ROOT);
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
        String peerCape = (peer != null && peer.capeId != null) ? peer.capeId : "";
        String cacheKey = key + "|fb|" + ObsidianSocialClient.getSkinPriority() + "|" + peerCape;

        CachedEntry existing = OBSIDIAN_SKIN_CACHE.get(cacheKey);
        if (existing != null && existing.expiresAt() > System.currentTimeMillis()) {
            return existing.future();
        }

        CompletableFuture<Optional<PlayerSkin>> future = CompletableFuture
                .supplyAsync(() -> ObsidianSocialClient.resolveSkin(name), ObsidianSocialClient.IO_POOL)
                .thenCompose(resolved -> {
                    if (resolved == null || !resolved.found || (resolved.skinUrl == null && resolved.capeUrl == null)) {
                        OBSIDIAN_SKIN_CACHE.remove(cacheKey);
                        return CompletableFuture.completedFuture(Optional.<PlayerSkin>empty());
                    }

                    String safeKey = key.replaceAll("[^a-z0-9_]", "_");
                    String hashPart = (resolved.hash != null ? resolved.hash : "0").replaceAll("[^a-z0-9]", "");
                    if (hashPart.isEmpty()) hashPart = "0";
                    Path dir = ObsidianSocialClient.getCacheDir();

                    CompletableFuture<ClientAsset.Texture> skinFut;
                    if (resolved.skinUrl != null && !resolved.skinUrl.isBlank()) {
                        Identifier skinId = Identifier.fromNamespaceAndPath("obsidian_social", "skins/" + safeKey + "_" + hashPart);
                        Path skinPath = dir.resolve("skin_" + safeKey + "_" + hashPart + ".png");
                        skinFut = this.skinTextureDownloader.downloadAndRegisterSkin(skinId, skinPath, resolved.skinUrl, true);
                    } else {
                        skinFut = CompletableFuture.completedFuture(DefaultPlayerSkin.get(profile).body());
                    }

                    CompletableFuture<ClientAsset.Texture> capeFut;
                    if (resolved.capeUrl != null && !resolved.capeUrl.isBlank()) {
                        Identifier capeId = Identifier.fromNamespaceAndPath("obsidian_social", "capes/" + safeKey + "_" + hashPart);
                        Path capePath = dir.resolve("cape_" + safeKey + "_" + hashPart + ".png");
                        capeFut = this.skinTextureDownloader
                                .downloadAndRegisterSkin(capeId, capePath, resolved.capeUrl, false)
                                .exceptionally(err -> null);
                    } else {
                        capeFut = CompletableFuture.completedFuture(null);
                    }

                    PlayerModelType modelType = "SLIM".equalsIgnoreCase(resolved.model)
                            ? PlayerModelType.SLIM
                            : PlayerModelType.WIDE;

                    return skinFut.thenCombine(capeFut, (bodyTex, capeTex) -> {
                        if (bodyTex == null) {
                            OBSIDIAN_SKIN_CACHE.remove(cacheKey);
                            return Optional.<PlayerSkin>empty();
                        }
                        ObsidianSocialClient.LOGGER.info("[ObsidianSocial] Resolved fallback skin for {}", name);
                        return Optional.of(new PlayerSkin(bodyTex, capeTex, capeTex, modelType, true));
                    }).exceptionally(err -> {
                        ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Fallback skin download failed for {}: {}", name, String.valueOf(err));
                        OBSIDIAN_SKIN_CACHE.remove(cacheKey);
                        return Optional.empty();
                    });
                })
                .exceptionally(err -> {
                    ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Fallback skin resolution failed for {}: {}", name, String.valueOf(err));
                    OBSIDIAN_SKIN_CACHE.remove(cacheKey);
                    return Optional.empty();
                });

        OBSIDIAN_SKIN_CACHE.put(cacheKey, new CachedEntry(System.currentTimeMillis() + OBSIDIAN_CACHE_TTL_MS, future));
        return future;
    }
}
