package com.obsidian.social.net;

import com.mojang.datafixers.util.Either;
import com.mojang.serialization.Decoder;
import com.mojang.serialization.JsonOps;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.mixin.MappedRegistryAccessor;
import it.unimi.dsi.fastutil.ints.IntArrayList;
import it.unimi.dsi.fastutil.ints.IntList;
import net.minecraft.client.multiplayer.ClientRegistryLayer;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderGetter;
import net.minecraft.core.HolderSet;
import net.minecraft.core.RegistrationInfo;
import net.minecraft.core.Registry;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.RegistrySynchronization;
import net.minecraft.core.WritableRegistry;
import net.minecraft.resources.FileToIdConverter;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.resources.RegistryOps;
import net.minecraft.resources.ResourceKey;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.PackRepository;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.CloseableResourceManager;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.server.packs.resources.ResourceProvider;
import net.minecraft.tags.TagKey;
import net.minecraft.tags.TagLoader;
import net.minecraft.tags.TagNetworkSerialization;

import java.lang.reflect.Constructor;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.BiConsumer;
import java.util.function.Consumer;

/**
 * Server-side proxy / hybrid network compatibility helper:
 * 1) Backfills missing mandatory dynamic registries omitted by older proxies during Configuration.
 * 2) Backfills missing static registry tags (e.g. minecraft:block infiniburn_*) from vanilla SERVER_DATA.
 * 3) Merges missing dynamic registry tags using a strictly read-only bound-only lookup so older
 *    proxies (CoralMC, Velocity, BungeeCord) never leave unbound Holder.Reference stubs in byKey.
 * 4) Recovers individual malformed/missing registry elements from the local vanilla trusted pack.
 */
public final class ObsidianRegistryFallback {
    private static volatile CloseableResourceManager cachedVanillaData = null;
    private static volatile boolean initAttempted = false;
    private static volatile Map<ResourceKey<? extends Registry<?>>, Map<Identifier, IntList>> cachedVanillaStaticTags = null;

    private ObsidianRegistryFallback() {}

    public static CloseableResourceManager getVanillaDataManager() {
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
                        "[ObsidianSocial] Backfilled missing server registry {} ({} vanilla entries) for proxy compatibility",
                        key.identifier(),
                        entries.size()
                );
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Failed backfilling registry {}: {}", key.identifier(), t.getMessage());
            }
        }
    }

    @SuppressWarnings("unchecked")
    private static <T> Map<Identifier, IntList> loadStaticVanillaTagsForRegistry(ResourceManager mgr, Registry<T> reg) {
        ResourceKey<? extends Registry<T>> key = reg.key();
        TagLoader.ElementLookup<Holder<T>> lookup = (Identifier id, boolean required) -> reg.get(id);
        Map<TagKey<T>, List<Holder<T>>> loaded = TagLoader.loadTagsForRegistry(mgr, key, lookup);
        if (loaded == null || loaded.isEmpty()) return Map.of();

        Map<Identifier, IntList> serialized = new HashMap<>(loaded.size());
        for (Map.Entry<TagKey<T>, List<Holder<T>>> e : loaded.entrySet()) {
            List<Holder<T>> holders = e.getValue();
            IntArrayList ids = new IntArrayList(holders != null ? holders.size() : 0);
            if (holders != null) {
                for (Holder<T> h : holders) {
                    if (h != null && h.isBound()) {
                        int rawId = reg.getId(h.value());
                        if (rawId >= 0) {
                            ids.add(rawId);
                        }
                    }
                }
            }
            serialized.put(e.getKey().location(), ids);
        }
        return serialized;
    }

    private static Map<ResourceKey<? extends Registry<?>>, Map<Identifier, IntList>> getVanillaStaticTags() {
        Map<ResourceKey<? extends Registry<?>>, Map<Identifier, IntList>> cached = cachedVanillaStaticTags;
        if (cached != null) return cached;
        synchronized (ObsidianRegistryFallback.class) {
            if (cachedVanillaStaticTags != null) return cachedVanillaStaticTags;
            CloseableResourceManager vanillaMgr = getVanillaDataManager();
            if (vanillaMgr == null) return Map.of();

            Map<ResourceKey<? extends Registry<?>>, Map<Identifier, IntList>> map = new HashMap<>();
            try {
                RegistryAccess.Frozen staticAccess = ClientRegistryLayer.createRegistryAccess()
                        .getAccessForLoading(ClientRegistryLayer.REMOTE);
                staticAccess.registries().forEach(regEntry -> {
                    ResourceKey<? extends Registry<?>> key = regEntry.key();
                    if (RegistrySynchronization.isNetworkable(key)) return;
                    try {
                        Map<Identifier, IntList> tags = loadStaticVanillaTagsForRegistry(vanillaMgr, regEntry.value());
                        if (!tags.isEmpty()) {
                            map.put(key, tags);
                        }
                    } catch (Throwable t) {
                        ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Failed loading vanilla static tags for {}: {}", key.identifier(), t.getMessage());
                    }
                });
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Failed enumerating static registries for tags: {}", t.getMessage());
            }
            cachedVanillaStaticTags = map;
            return map;
        }
    }

    public static void backfillMissingStaticTags(
            Map<ResourceKey<? extends Registry<?>>, TagNetworkSerialization.NetworkPayload> serverTagPayloads,
            Consumer<Map<ResourceKey<? extends Registry<?>>, TagNetworkSerialization.NetworkPayload>> appendTagsFn
    ) {
        if (appendTagsFn == null) return;
        Map<ResourceKey<? extends Registry<?>>, Map<Identifier, IntList>> vanillaByReg = getVanillaStaticTags();
        if (vanillaByReg.isEmpty()) return;

        Map<ResourceKey<? extends Registry<?>>, TagNetworkSerialization.NetworkPayload> toAppend = new HashMap<>();
        for (Map.Entry<ResourceKey<? extends Registry<?>>, Map<Identifier, IntList>> entry : vanillaByReg.entrySet()) {
            ResourceKey<? extends Registry<?>> regKey = entry.getKey();
            Map<Identifier, IntList> vanillaTags = entry.getValue();
            if (vanillaTags == null || vanillaTags.isEmpty()) continue;

            TagNetworkSerialization.NetworkPayload existing = serverTagPayloads != null ? serverTagPayloads.get(regKey) : null;
            if (existing == null || existing.isEmpty()) {
                toAppend.put(regKey, new TagNetworkSerialization.NetworkPayload(new HashMap<>(vanillaTags)));
            } else {
                Map<Identifier, IntList> serverMap = existing.tags();
                boolean missingAny = false;
                for (Identifier tagId : vanillaTags.keySet()) {
                    if (!serverMap.containsKey(tagId)) {
                        missingAny = true;
                        break;
                    }
                }
                if (missingAny) {
                    Map<Identifier, IntList> merged = new HashMap<>(vanillaTags);
                    merged.putAll(serverMap);
                    toAppend.put(regKey, new TagNetworkSerialization.NetworkPayload(merged));
                }
            }
        }

        if (!toAppend.isEmpty()) {
            appendTagsFn.accept(toAppend);
            ObsidianSocialClient.LOGGER.info(
                    "[ObsidianSocial] Backfilled/merged vanilla static tags for {} registries (proxy compatibility)",
                    toAppend.size()
            );
        }
    }

    @SuppressWarnings("unchecked")
    public static <T> Map<TagKey<T>, List<Holder<T>>> mergeDynamicVanillaTags(
            WritableRegistry<T> registry,
            Map<TagKey<T>, List<Holder<T>>> networkTags
    ) {
        Map<TagKey<T>, List<Holder<T>>> merged = new HashMap<>();
        int vanillaAdded = 0;
        int emptyBound = 0;
        int prunedUnbound = 0;

        CloseableResourceManager vanillaMgr = getVanillaDataManager();
        if (vanillaMgr != null && registry != null) {
            try {
                // Strictly read-only bound-only lookup: never use fromWritableRegistry() because
                // createRegistrationLookup().get(key) allocates unbound Holder.Reference entries in
                // MappedRegistry.byKey for 26.4 vanilla IDs omitted by older server proxies (CoralMC),
                // causing MappedRegistry.freeze() to throw IllegalStateException: Unbound values!
                TagLoader.ElementLookup<Holder<T>> lookup = (Identifier id, boolean required) ->
                        registry.get(id).filter(Holder::isBound).map(h -> (Holder<T>) h);
                Map<TagKey<T>, List<Holder<T>>> vanillaTags = TagLoader.loadTagsForRegistry(vanillaMgr, registry.key(), lookup);
                if (vanillaTags != null && !vanillaTags.isEmpty()) {
                    for (Map.Entry<TagKey<T>, List<Holder<T>>> e : vanillaTags.entrySet()) {
                        List<Holder<T>> rawList = e.getValue();
                        if (rawList == null || rawList.isEmpty()) {
                            merged.put(e.getKey(), List.of());
                            continue;
                        }
                        List<Holder<T>> boundOnly = new ArrayList<>(rawList.size());
                        for (Holder<T> h : rawList) {
                            if (h != null && h.isBound()) boundOnly.add(h);
                        }
                        merged.put(e.getKey(), boundOnly);
                    }
                    vanillaAdded = vanillaTags.size();
                }
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Failed loading vanilla dynamic tags for {}: {}",
                        registry.key().identifier(), t.getMessage());
            }
        }

        if (networkTags != null && !networkTags.isEmpty()) {
            for (Map.Entry<TagKey<T>, List<Holder<T>>> e : networkTags.entrySet()) {
                List<Holder<T>> rawList = e.getValue();
                if (rawList == null || rawList.isEmpty()) {
                    merged.put(e.getKey(), List.of());
                    continue;
                }
                List<Holder<T>> boundOnly = new ArrayList<>(rawList.size());
                for (Holder<T> h : rawList) {
                    if (h != null && h.isBound()) boundOnly.add(h);
                }
                merged.put(e.getKey(), boundOnly);
            }
        }

        // Unbound-tag & unbound-holder safety net before MappedRegistry.freeze()
        if (registry instanceof MappedRegistryAccessor<?>) {
            MappedRegistryAccessor<T> acc = (MappedRegistryAccessor<T>) registry;
            try {
                Map<TagKey<T>, HolderSet.Named<T>> frozenTags = acc.obsidian$getFrozenTags();
                if (frozenTags != null) {
                    for (Map.Entry<TagKey<T>, HolderSet.Named<T>> e : frozenTags.entrySet()) {
                        TagKey<T> tk = e.getKey();
                        HolderSet.Named<T> named = e.getValue();
                        if (tk != null && !merged.containsKey(tk) && (named == null || !named.isBound())) {
                            merged.put(tk, List.of());
                            emptyBound++;
                        }
                    }
                }
            } catch (Throwable ignored) {}

            try {
                Map<ResourceKey<T>, Holder.Reference<T>> byKey = acc.obsidian$getByKey();
                Map<Identifier, Holder.Reference<T>> byLocation = acc.obsidian$getByLocation();
                if (byKey != null && !byKey.isEmpty()) {
                    List<ResourceKey<T>> unboundKeys = new ArrayList<>();
                    for (Map.Entry<ResourceKey<T>, Holder.Reference<T>> e : byKey.entrySet()) {
                        Holder.Reference<T> holder = e.getValue();
                        if (holder == null || !holder.isBound()) {
                            unboundKeys.add(e.getKey());
                        }
                    }
                    for (ResourceKey<T> rk : unboundKeys) {
                        byKey.remove(rk);
                        if (byLocation != null && rk != null) {
                            byLocation.remove(rk.identifier());
                        }
                        prunedUnbound++;
                    }
                }
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] Failed pruning unbound holders in {}: {}",
                        registry.key().identifier(), t.getMessage());
            }
        }

        if ((vanillaAdded > 0 || emptyBound > 0 || prunedUnbound > 0) && registry != null) {
            int serverCount = networkTags != null ? networkTags.size() : 0;
            ObsidianSocialClient.LOGGER.info(
                    "[ObsidianSocial] Merged dynamic tags for {} (server={}, vanilla={}, emptyFallback={}, prunedUnbound={})",
                    registry.key().identifier(),
                    serverCount,
                    vanillaAdded,
                    emptyBound,
                    prunedUnbound
            );
        }
        return merged;
    }

    private static volatile boolean pendingRegResolved = false;
    private static volatile Constructor<?> pendingRegCtor = null;
    private static volatile Method pendingRegKey = null;
    private static volatile Method pendingRegValue = null;
    private static volatile Method pendingRegInfo = null;
    private static volatile Method pendingRegFindAndLoad = null;

    private static boolean ensurePendingRegReflection() {
        if (pendingRegResolved) return pendingRegCtor != null;
        synchronized (ObsidianRegistryFallback.class) {
            if (pendingRegResolved) return pendingRegCtor != null;
            pendingRegResolved = true;
            try {
                Class<?> cls = Class.forName("net.minecraft.resources.RegistryLoadTask$PendingRegistration");
                Constructor<?> ctor = cls.getDeclaredConstructor(ResourceKey.class, Either.class, RegistrationInfo.class);
                ctor.setAccessible(true);
                Method mKey = cls.getMethod("key");
                Method mVal = cls.getMethod("value");
                Method mInfo = cls.getMethod("registrationInfo");
                Method mFind = cls.getMethod(
                        "findAndLoadFromResource",
                        Decoder.class,
                        RegistryOps.class,
                        ResourceKey.class,
                        FileToIdConverter.class,
                        ResourceProvider.class
                );
                mKey.setAccessible(true);
                mVal.setAccessible(true);
                mInfo.setAccessible(true);
                mFind.setAccessible(true);
                pendingRegCtor = ctor;
                pendingRegKey = mKey;
                pendingRegValue = mVal;
                pendingRegInfo = mInfo;
                pendingRegFindAndLoad = mFind;
                return true;
            } catch (Throwable t) {
                ObsidianSocialClient.LOGGER.warn("[ObsidianSocial] PendingRegistration reflection unavailable: {}", t.getMessage());
                return false;
            }
        }
    }

    @SuppressWarnings("unchecked")
    public static <T> Object recoverFailedElement(
            RegistryDataLoader.RegistryData<T> data,
            WritableRegistry<T> registry,
            HolderGetter.Provider provider,
            Object entry
    ) {
        if (entry == null || provider == null || data == null || registry == null) {
            return entry;
        }
        if (!ensurePendingRegReflection()) return entry;

        try {
            Either<T, Exception> currentVal = (Either<T, Exception>) pendingRegValue.invoke(entry);
            if (currentVal != null && currentVal.left().isPresent()) {
                return entry;
            }
            CloseableResourceManager vanillaMgr = getVanillaDataManager();
            if (vanillaMgr == null) return entry;

            ResourceKey<T> entryKey = (ResourceKey<T>) pendingRegKey.invoke(entry);
            RegistrationInfo regInfo = (RegistrationInfo) pendingRegInfo.invoke(entry);
            Either<T, Exception> fallback = (Either<T, Exception>) pendingRegFindAndLoad.invoke(
                    null,
                    data.elementCodec(),
                    provider.createSerializationContext(JsonOps.INSTANCE),
                    entryKey,
                    FileToIdConverter.registry(registry.key()),
                    vanillaMgr
            );
            if (fallback != null && fallback.left().isPresent()) {
                ObsidianSocialClient.LOGGER.warn(
                        "[ObsidianSocial] Recovered failed server registry element {} from vanilla pack",
                        entryKey.identifier()
                );
                return pendingRegCtor.newInstance(entryKey, fallback, regInfo);
            }
        } catch (Throwable t) {
            ObsidianSocialClient.LOGGER.warn(
                    "[ObsidianSocial] Could not recover registry element: {}",
                    t.getMessage()
            );
        }
        return entry;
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
