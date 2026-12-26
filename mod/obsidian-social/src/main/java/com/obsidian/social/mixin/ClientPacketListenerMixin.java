package com.obsidian.social.mixin;

import com.mojang.authlib.GameProfile;
import com.mojang.authlib.properties.Property;
import com.obsidian.social.ObsidianSkinBridge;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.chest.ObsidianChestSearchManager;
import com.obsidian.social.combat.ObsidianCombatOptimizer;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.network.protocol.game.ClientboundContainerClosePacket;
import net.minecraft.network.protocol.game.ClientboundContainerSetContentPacket;
import net.minecraft.network.protocol.game.ClientboundContainerSetSlotPacket;
import net.minecraft.network.protocol.game.ClientboundDamageEventPacket;
import net.minecraft.network.protocol.game.ClientboundEntityEventPacket;
import net.minecraft.network.protocol.game.ClientboundOpenScreenPacket;
import net.minecraft.network.protocol.game.ClientboundPlayerInfoUpdatePacket;
import net.minecraft.network.protocol.game.ClientboundSystemChatPacket;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Mixin(value = ClientPacketListener.class, remap = false)
public abstract class ClientPacketListenerMixin {

    @Shadow(remap = false)
    private Map<UUID, PlayerInfo> playerInfoMap;

    @Shadow(remap = false)
    public abstract boolean enforcesSecureChat();

    /**
     * When SkinsRestorer updates an already-joined player's GameProfile textures property
     * via PlayerInfoUpdatePacket, vanilla putIfAbsent keeps the stale PlayerInfo/skinLookup.
     * Replacing it cleanly forces an instant live skin refresh without relogging.
     */
    @Inject(method = "handlePlayerInfoUpdate", at = @At("HEAD"), remap = false)
    private void obsidian$applyLiveSkinsRestorerUpdates(ClientboundPlayerInfoUpdatePacket packet, CallbackInfo ci) {
        if (packet == null || this.playerInfoMap == null) return;
        for (ClientboundPlayerInfoUpdatePacket.Entry entry : packet.newEntries()) {
            if (entry == null || entry.profile() == null || entry.profileId() == null) continue;
            PlayerInfo existing = this.playerInfoMap.get(entry.profileId());
            if (existing == null) continue;

            String oldTex = obsidian$firstTextureValue(existing.getProfile());
            String newTex = obsidian$firstTextureValue(entry.profile());
            if (newTex != null && !Objects.equals(oldTex, newTex)) {
                this.playerInfoMap.put(entry.profileId(), new PlayerInfo(entry.profile(), this.enforcesSecureChat()));
                String name = entry.profile().name();
                if (name != null) {
                    ObsidianSkinBridge.clearUser(name);
                }
                ObsidianSocialClient.bumpSkinRevision();
            }
        }
    }

    @Inject(method = "handleSystemChat", at = @At("TAIL"), remap = false)
    private void obsidian$observeSkinsRestorerChat(ClientboundSystemChatPacket packet, CallbackInfo ci) {
        if (packet != null && packet.content() != null) {
            ObsidianSocialClient.onSystemChatMessage(packet.content().getString());
        }
    }

    @Inject(method = "handleEntityEvent", at = @At("TAIL"), remap = false)
    private void obsidian$detectTotemPop(ClientboundEntityEventPacket packet, CallbackInfo ci) {
        if (packet == null || packet.getEventId() != 35) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.level != null && mc.player != null && packet.getEntity(mc.level) == mc.player) {
            ObsidianDynamicIsland.onTotemPop();
        }
    }

    @Inject(method = "handleDamageEvent", at = @At("TAIL"), remap = false)
    private void obsidian$trackCombatDamage(ClientboundDamageEventPacket packet, CallbackInfo ci) {
        if (packet == null) return;
        ObsidianCombatOptimizer.onDamageEvent(Minecraft.getInstance(), packet.entityId());
    }

    @Inject(method = "handleOpenScreen", at = @At("TAIL"), remap = false)
    private void obsidian$trackOpenContainer(ClientboundOpenScreenPacket packet, CallbackInfo ci) {
        if (packet == null) return;
        ObsidianChestSearchManager.onOpenScreen(Minecraft.getInstance(), packet.getContainerId(), packet.getTitle());
    }

    @Inject(method = "handleContainerContent", at = @At("TAIL"), remap = false)
    private void obsidian$trackContainerContent(ClientboundContainerSetContentPacket packet, CallbackInfo ci) {
        if (packet == null) return;
        ObsidianChestSearchManager.onContainerUpdate(Minecraft.getInstance(), packet.containerId());
    }

    @Inject(method = "handleContainerSetSlot", at = @At("TAIL"), remap = false)
    private void obsidian$trackContainerSlot(ClientboundContainerSetSlotPacket packet, CallbackInfo ci) {
        if (packet == null) return;
        ObsidianChestSearchManager.onContainerUpdate(Minecraft.getInstance(), packet.getContainerId());
    }

    @Inject(method = "handleContainerClose", at = @At("HEAD"), remap = false)
    private void obsidian$trackContainerClose(ClientboundContainerClosePacket packet, CallbackInfo ci) {
        ObsidianChestSearchManager.onContainerClose(Minecraft.getInstance());
    }

    @Unique
    private static String obsidian$firstTextureValue(GameProfile profile) {
        if (profile == null) return null;
        for (Property p : profile.properties().get("textures")) {
            if (p != null && p.value() != null && !p.value().isBlank()) {
                return p.value();
            }
        }
        return null;
    }
}
