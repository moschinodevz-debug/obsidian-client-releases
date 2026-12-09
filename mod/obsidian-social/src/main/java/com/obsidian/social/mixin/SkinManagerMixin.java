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

    @Inject(method = "get", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$resolveServerSkin(
            GameProfile profile,
            CallbackInfoReturnable<CompletableFuture<Optional<PlayerSkin>>> cir
    ) {
        if (profile == null || profile.name() == null || profile.name().isBlank()) return;

        String name = profile.name();
        boolean noServerTextures = profile.properties().get("textures").isEmpty();
        boolean hasOverride = ObsidianSocialClient.hasCustomOverride(name);
        if (!noServerTextures && !hasOverride) {
            return;
        }

        String key = name.toLowerCase(Locale.ROOT) + ":" + (hasOverride ? "1" : "0");
        CachedEntry existing = OBSIDIAN_SKIN_CACHE.get(key);
        if (existing != null && existing.expiresAt() > System.currentTimeMillis()) {
            cir.setReturnValue(existing.future());
            return;
        }

        CompletableFuture<Optional<PlayerSkin>> future = CompletableFuture
                .supplyAsync(() -> ObsidianSocialClient.resolveSkin(name), ObsidianSocialClient.IO_POOL)
                .thenCompose(resolved -> {
                    if (resolved == null || !resolved.found || (resolved.skinUrl == null && resolved.capeUrl == null)) {
                        return CompletableFuture.completedFuture(Optional.<PlayerSkin>empty());
                    }

                    String safeKey = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9_]", "_");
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
                        return Optional.of(PlayerSkin.insecure(bodyTex, capeTex, capeTex, modelType));
                    }).exceptionally(err -> Optional.empty());
                })
                .exceptionally(err -> Optional.empty());

        OBSIDIAN_SKIN_CACHE.put(key, new CachedEntry(System.currentTimeMillis() + OBSIDIAN_CACHE_TTL_MS, future));
        cir.setReturnValue(future);
    }
}
