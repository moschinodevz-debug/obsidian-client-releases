package com.obsidian.social.mixin;

import com.obsidian.social.net.ObsidianNetworkLoadTaskBridge;
import com.obsidian.social.net.ObsidianRegistryFallback;
import net.minecraft.client.Minecraft;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderGetter;
import net.minecraft.core.WritableRegistry;
import net.minecraft.resources.NetworkRegistryLoadTask;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.resources.RegistryLoadTask;
import net.minecraft.tags.TagKey;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

@Mixin(value = RegistryLoadTask.class, remap = false)
public abstract class RegistryLoadTaskMixin<T> implements ObsidianNetworkLoadTaskBridge {

    @Shadow(remap = false)
    protected RegistryDataLoader.RegistryData<T> data;

    @Shadow(remap = false)
    private WritableRegistry<T> registry;

    @Unique
    private volatile HolderGetter.Provider obsidian$networkProvider = null;

    @Override
    public void obsidian$setProvider(HolderGetter.Provider provider) {
        this.obsidian$networkProvider = provider;
    }

    @ModifyVariable(
            method = "registerElements",
            at = @At("HEAD"),
            argsOnly = true,
            index = 1,
            remap = false
    )
    private Stream<?> obsidian$recoverNetworkElements(Stream<?> elements) {
        if (elements == null || !((Object) this instanceof NetworkRegistryLoadTask<?>)) return elements;
        HolderGetter.Provider provider = this.obsidian$networkProvider;
        if (provider == null) return elements;
        try {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.getSingleplayerServer() != null) return elements;
        } catch (Throwable ignored) {}

        return elements.map(entry ->
                ObsidianRegistryFallback.recoverFailedElement(this.data, this.registry, provider, entry)
        );
    }

    @ModifyVariable(
            method = "registerTags",
            at = @At("HEAD"),
            argsOnly = true,
            index = 1,
            remap = false
    )
    private Map<TagKey<T>, List<Holder<T>>> obsidian$mergeNetworkTags(
            Map<TagKey<T>, List<Holder<T>>> tags
    ) {
        if (!((Object) this instanceof NetworkRegistryLoadTask<?>)) return tags;
        try {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.getSingleplayerServer() != null) return tags;
        } catch (Throwable ignored) {}

        return ObsidianRegistryFallback.mergeDynamicVanillaTags(this.registry, tags);
    }
}
