package com.obsidian.social.mixin;

import com.obsidian.social.auth.ObsidianSpSessionManager;
import com.obsidian.social.net.ObsidianAutoProtocolManager;
import com.obsidian.social.ui.ObsidianSpSessionScreen;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.DisconnectedScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.DisconnectionDetails;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = DisconnectedScreen.class, remap = false)
public class DisconnectedScreenMixin {

    @Shadow(remap = false)
    private Screen parent;

    @Shadow(remap = false)
    private DisconnectionDetails details;

    @Inject(method = "init", at = @At("TAIL"), remap = false)
    private void obsidian$handleDisconnect(CallbackInfo ci) {
        try {
            Minecraft mc = Minecraft.getInstance();
            if (mc == null) return;
            final Screen targetParent = this.parent;
            if (ObsidianAutoProtocolManager.tryAutoReconnectWithCompatibleVersion(mc, targetParent, this.details)) {
                return;
            }
            if (ObsidianSpSessionManager.hasLastTarget() && ObsidianSpSessionManager.isInvalidSessionDisconnect(this.details)) {
                mc.execute(() -> mc.gui.setScreen(new ObsidianSpSessionScreen(targetParent)));
            }
        } catch (Throwable ignored) {}
    }
}
