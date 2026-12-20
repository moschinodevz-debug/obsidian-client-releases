package com.obsidian.social.net;

import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistrySynchronization;
import net.minecraft.resources.FileToIdConverter;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.PackRepository;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.CloseableResourceManager;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceProvider;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.BiConsumer;

/**
 * ViaVersion / hybrid server compatibility helper:
 * When an older proxy (e.g. CoralMC on 26.4.1) omits mandatory vanilla registries such as
 * cat_variant, wolf_variant, painting_variant, etc. during Configuration, backfills them from
 * the local vanilla trusted server-data pack so RegistryValidator.NON_EMPTY does not abort login.
 */
public final class ObsidianRegistryFallback {
    private static volatile CloseableResourceManager cachedVanillaData = null;
    private static volatile boolean initAttempted = false;

    private ObsidianRegistryFallback() {}

    private static CloseableResourceManager getVanillaDataManager() {
        CloseableResourceManager mgr = cachedVanillaData;
        if (mgr != null) return mgr;
        synchronized (ObsidianRegistryFallback.class) {
            if (cachedVanillaData != null) return cachedVanillaData;
            if (initAttempted) return null;
            initAttempted = true;
            try {
                PackRepository repo = ServerPacksSource.createVanillaTrustedRepository();
                repo.reload();
                repo.setSelected(repo.getAvailableIds());
                cachedVanillaData = new MultiPackResourceManager(PackType.SERVER_DATA, repo.openAllSelected());
                return cachedVanillaData;
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Could not open vanilla server data fallback: {}", t.getMessage());
                return null;
            }
        }
    }

    public static void backfillMissingRegistries(
            Set<ResourceKey<? extends Registry<?>>> nonEmptyKeys,
            BiConsumer<ResourceKey<? extends Registry<?>>, List<RegistrySynchronization.PackedRegistryEntry>> appender
    ) {
        CloseableResourceManager vanillaMgr = getVanillaDataManager();
        if (vanillaMgr == null || appender == null) return;

        for (RegistryDataLoader.RegistryData<?> regData : RegistryDataLoader.SYNCHRONIZED_REGISTRIES) {
            ResourceKey<? extends Registry<?>> key = regData.key();
            if (nonEmptyKeys != null && nonEmptyKeys.contains(key)) continue;

            try {
                FileToIdConverter conv = FileToIdConverter.registry(key);
                Map<Identifier, Resource> vanillaFiles = conv.listMatchingResources(vanillaMgr);
                if (vanillaFiles == null || vanillaFiles.isEmpty()) continue;

                List<RegistrySynchronization.PackedRegistryEntry> entries = new ArrayList<>(vanillaFiles.size());
                for (Identifier fileId : vanillaFiles.keySet()) {
                    entries.add(new RegistrySynchronization.PackedRegistryEntry(conv.fileToId(fileId), Optional.empty()));
                }
                appender.accept(key, entries);
                ObsidianSocialClient.LOGGER.info(
                        "[ObsidianSocial] Backfilled missing server registry {} ({} vanilla entries) for ViaVersion compatibility",
                        key.identifier(),
                        entries.size()
                );
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Failed backfilling registry {}: {}", key.identifier(), t.getMessage());
            }
        }
    }

    public static ResourceProvider wrapProvider(ResourceProvider original) {
        CloseableResourceManager vanillaMgr = getVanillaDataManager();
        if (vanillaMgr == null) return original;
        return (Identifier loc) -> {
            Optional<Resource> found = original != null ? original.getResource(loc) : Optional.empty();
            return found.isPresent() ? found : vanillaMgr.getResource(loc);
        };
    }
}
