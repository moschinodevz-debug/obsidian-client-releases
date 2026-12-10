package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSkinBridge;
import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.world.entity.player.PlayerSkin;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.function.Supplier;

@Mixin(value = PlayerInfo.class, remap = false)
public abstract class PlayerInfoMixin {

    @Shadow(remap = false)
    private Supplier<PlayerSkin> skinLookup;

    @Shadow(remap = false)
    public abstract com.mojang.authlib.GameProfile getProfile();

    @Unique
    private long obsidian$lastSkinRevision = -1L;

    @Inject(method = "getSkin", at = @At("HEAD"), remap = false)
    private void obsidian$refreshSkinOnRevisionChange(CallbackInfoReturnable<PlayerSkin> cir) {
        long rev = ObsidianSocialClient.getSkinRevision();
        if (this.obsidian$lastSkinRevision != rev) {
            this.obsidian$lastSkinRevision = rev;
            this.skinLookup = null;
            if (this.getProfile() != null && this.getProfile().name() != null) {
                ObsidianSkinBridge.clearUser(this.getProfile().name());
            }
        }
    }
}
