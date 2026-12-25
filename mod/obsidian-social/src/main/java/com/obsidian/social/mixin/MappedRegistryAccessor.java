package com.obsidian.social.mixin;

import net.minecraft.core.Holder;
import net.minecraft.core.HolderSet;
import net.minecraft.core.MappedRegistry;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.tags.TagKey;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

import java.util.Map;

@Mixin(value = MappedRegistry.class, remap = false)
public interface MappedRegistryAccessor<T> {
    @Accessor(value = "frozenTags", remap = false)
    Map<TagKey<T>, HolderSet.Named<T>> obsidian$getFrozenTags();

    @Accessor(value = "byKey", remap = false)
    Map<ResourceKey<T>, Holder.Reference<T>> obsidian$getByKey();

    @Accessor(value = "byLocation", remap = false)
    Map<Identifier, Holder.Reference<T>> obsidian$getByLocation();
}
