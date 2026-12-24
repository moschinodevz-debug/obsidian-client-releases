package com.obsidian.social.mixin;

import com.obsidian.social.auth.ObsidianSpSessionManager;
import com.obsidian.social.net.ObsidianAutoProtocolManager;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ConnectScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.multiplayer.ServerData;
import net.minecraft.client.multiplayer.TransferState;
import net.minecraft.client.multiplayer.resolver.ServerAddress;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = ConnectScreen.class, remap = false)
public class ConnectScreenMixin {

    @Inject(method = "startConnecting", at = @At("HEAD"), remap = false)
    private static void obsidian$prepareServerSession(
            Screen parent,
            Minecraft mc,
            ServerAddress address,
            ServerData data,
            boolean isQuickPlay,
            TransferState transferState,
            CallbackInfo ci
    ) {
        try {
            ObsidianSpSessionManager.onBeforeServerConnect(mc, parent, address, data);
        } catch (Throwable ignored) {}
        try {
            ObsidianAutoProtocolManager.onBeforeServerConnect(mc, parent, address, data);
        } catch (Throwable ignored) {}
    }
}
