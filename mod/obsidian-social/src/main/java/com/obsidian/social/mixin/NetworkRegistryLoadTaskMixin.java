package com.obsidian.social.mixin;

import com.obsidian.social.net.ObsidianNetworkLoadTaskBridge;
import net.minecraft.core.HolderGetter;
import net.minecraft.resources.NetworkRegistryLoadTask;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;

@Mixin(value = NetworkRegistryLoadTask.class, remap = false)
public abstract class NetworkRegistryLoadTaskMixin {

    @Inject(method = "load", at = @At("HEAD"), remap = false)
    private void obsidian$captureProvider(
            HolderGetter.Provider provider,
            Executor executor,
            CallbackInfoReturnable<CompletableFuture<?>> cir
    ) {
        if (this instanceof ObsidianNetworkLoadTaskBridge bridge) {
            bridge.obsidian$setProvider(provider);
        }
    }
}
