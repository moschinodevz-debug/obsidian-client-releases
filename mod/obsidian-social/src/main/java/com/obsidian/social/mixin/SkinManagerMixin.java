package com.obsidian.social.mixin;

import com.mojang.authlib.GameProfile;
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

import java.nio.file.Path;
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

    @Unique
    private record CachedEntry(long expiresAt, CompletableFuture<Optional<PlayerSkin>> future) {}

    /**
     * Never discard unsigned SkinsRestorer or custom textures when servers set requireSecure=true.
     */
    @ModifyVariable(method = "createLookup", at = @At("HEAD"), argsOnly = true, remap = false)
    private boolean obsidian$allowUnverifiedServerSkins(boolean requireSecure) {
        return false;
    }

    /**
     * Preserves server-sent SkinsRestorer / Mojang skins while attaching Obsidian capes and
     * resolving offline/missing skins cleanly with secure=true so they always render.
     */
    @Inject(method = "get", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$resolveOrEnhanceSkin(
            GameProfile profile,
            CallbackInfoReturnable<CompletableFuture<Optional<PlayerSkin>>> cir
    ) {
        if (profile == null || profile.name() == null || profile.name().isBlank()) return;

        CompletableFuture<Optional<PlayerSkin>> vanillaFuture = cir.getReturnValue();
        if (vanillaFuture == null) return;

        String name = profile.name();
        boolean hasServerTextures = !profile.properties().get("textures").isEmpty();

        if (hasServerTextures) {
            // Server (e.g. SkinsRestorer / Premium) supplied real textures: ALWAYS keep the server skin!
            // Only ensure secure=true and optionally attach an Obsidian cape if the server didn't send one.
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
            boolean wantsObsidianCape = peer != null && peer.capeId != null && !peer.capeId.isBlank();

            CompletableFuture<Optional<PlayerSkin>> enhanced = vanillaFuture.thenCompose(optSkin -> {
                if (optSkin == null || optSkin.isEmpty()) {
                    // Server texture failed to unpack/download -> fall back to Obsidian/Mojang resolver
                    return obsidian$resolveFallbackSkin(profile, name);
                }

                PlayerSkin serverSkin = optSkin.get();
                if (!wantsObsidianCape || serverSkin.cape() != null) {
                    // Keep exact SkinsRestorer skin and mark secure=true so createLookup never drops it
                    if (serverSkin.secure()) {
                        return CompletableFuture.completedFuture(optSkin);
                    }
                    PlayerSkin safeSkin = new PlayerSkin(
                            serverSkin.body(),
                            serverSkin.cape(),
                            serverSkin.elytra(),
                            serverSkin.model(),
                            true
                    );
                    return CompletableFuture.completedFuture(Optional.of(safeSkin));
                }

                // Attach Obsidian cape on top of the real SkinsRestorer body skin!
                return CompletableFuture
                        .supplyAsync(() -> ObsidianSocialClient.resolveSkin(name), ObsidianSocialClient.IO_POOL)
                        .thenCompose(resolved -> {
                            if (resolved == null || resolved.capeUrl == null || resolved.capeUrl.isBlank()) {
                                PlayerSkin safeSkin = new PlayerSkin(
                                        serverSkin.body(), serverSkin.cape(), serverSkin.elytra(), serverSkin.model(), true
                                );
                                return CompletableFuture.completedFuture(Optional.of(safeSkin));
                            }
                            String safeKey = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_]", "_");
                            String hashPart = (resolved.hash != null ? resolved.hash : "cape").replaceAll("[^a-z0-9]", "");
                            if (hashPart.isEmpty()) hashPart = "cape";
                            Path capePath = ObsidianSocialClient.getCacheDir().resolve("cape_" + safeKey + "_" + hashPart + ".png");
                            Identifier capeId = Identifier.fromNamespaceAndPath("obsidian_social", "capes/" + safeKey + "_" + hashPart);
                            return this.skinTextureDownloader
                                    .downloadAndRegisterSkin(capeId, capePath, resolved.capeUrl, false)
                                    .thenApply(capeTex -> Optional.of(new PlayerSkin(
                                            serverSkin.body(),
                                            capeTex,
                                            capeTex,
                                            serverSkin.model(),
                                            true
                                    )))
                                    .exceptionally(err -> Optional.of(new PlayerSkin(
                                            serverSkin.body(), serverSkin.cape(), serverSkin.elytra(), serverSkin.model(), true
                                    )));
                        })
                        .exceptionally(err -> Optional.of(new PlayerSkin(
                                serverSkin.body(), serverSkin.cape(), serverSkin.elytra(), serverSkin.model(), true
                        )));
            });

            cir.setReturnValue(enhanced);
            return;
        }

        // No server textures (singleplayer cracked or server without SkinsRestorer): resolve via local/Obsidian/Mojang
        cir.setReturnValue(obsidian$resolveFallbackSkin(profile, name));
    }

    @Unique
    private CompletableFuture<Optional<PlayerSkin>> obsidian$resolveFallbackSkin(GameProfile profile, String name) {
        String key = name.toLowerCase(Locale.ROOT);
        CachedEntry existing = OBSIDIAN_SKIN_CACHE.get(key);
        if (existing != null && existing.expiresAt() > System.currentTimeMillis()) {
            return existing.future();
        }

        CompletableFuture<Optional<PlayerSkin>> future = CompletableFuture
                .supplyAsync(() -> ObsidianSocialClient.resolveSkin(name), ObsidianSocialClient.IO_POOL)
                .thenCompose(resolved -> {
                    if (resolved == null || !resolved.found || (resolved.skinUrl == null && resolved.capeUrl == null)) {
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
                        if (bodyTex == null) return Optional.<PlayerSkin>empty();
                        return Optional.of(new PlayerSkin(bodyTex, capeTex, capeTex, modelType, true));
                    }).exceptionally(err -> Optional.empty());
                })
                .exceptionally(err -> Optional.empty());

        OBSIDIAN_SKIN_CACHE.put(key, new CachedEntry(System.currentTimeMillis() + OBSIDIAN_CACHE_TTL_MS, future));
        return future;
    }
}
