package com.obsidian.social.mixin;

import com.mojang.authlib.GameProfile;
import com.mojang.authlib.properties.Property;
import com.obsidian.social.ObsidianSkinBridge;
import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.multiplayer.ClientPacketListener;
import net.minecraft.client.multiplayer.PlayerInfo;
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
