package com.obsidian.social.net;

import net.minecraft.core.HolderGetter;

/**
 * Bridge interface between RegistryLoadTaskMixin and NetworkRegistryLoadTaskMixin
 * so the HolderGetter.Provider is captured without cross-mixin @Unique inheritance.
 */
public interface ObsidianNetworkLoadTaskBridge {
    void obsidian$setProvider(HolderGetter.Provider provider);
}
