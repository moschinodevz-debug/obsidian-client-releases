package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.net.ObsidianRegistryFallback;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.RegistryDataCollector;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistrySynchronization;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.packs.resources.ResourceProvider;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.ModifyVariable;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Intercepts server-sent registry collection during Configuration to backfill any mandatory
 * vanilla registries omitted by ViaVersion proxies (fixes "Network Protocol Error" on CoralMC).
 */
@Mixin(value = RegistryDataCollector.class, remap = false)
public abstract class RegistryDataCollectorMixin {

    @Shadow(remap = false)
    public abstract void appendContents(
            ResourceKey<? extends Registry<?>> key,
            List<RegistrySynchronization.PackedRegistryEntry> entries
    );

    @Unique
    private final Set<ResourceKey<? extends Registry<?>>> obsidian$nonEmptyKeys = new HashSet<>();

    @Unique
    private boolean obsidian$sawAnyContents = false;

    @Inject(method = "appendContents", at = @At("HEAD"), remap = false)
    private void obsidian$trackServerRegistry(
            ResourceKey<? extends Registry<?>> key,
            List<RegistrySynchronization.PackedRegistryEntry> entries,
            CallbackInfo ci
    ) {
        this.obsidian$sawAnyContents = true;
        if (key != null && entries != null && !entries.isEmpty()) {
            this.obsidian$nonEmptyKeys.add(key);
        }
    }

    @ModifyVariable(
            method = "collectGameRegistries",
            at = @At("HEAD"),
            argsOnly = true,
            index = 1,
            remap = false
    )
    private ResourceProvider obsidian$backfillAndWrapProvider(ResourceProvider originalProvider) {
        if (!this.obsidian$sawAnyContents) return originalProvider;
        try {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.getSingleplayerServer() != null) {
                return originalProvider;
            }
            ObsidianRegistryFallback.backfillMissingRegistries(this.obsidian$nonEmptyKeys, this::appendContents);
            return ObsidianRegistryFallback.wrapProvider(originalProvider);
        } catch (Throwable t) {
            ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Registry fallback failed: {}", t.getMessage());
            return originalProvider;
        }
    }
}
