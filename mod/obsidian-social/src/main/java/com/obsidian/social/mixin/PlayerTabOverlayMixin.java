package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.components.PlayerTabOverlay;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = PlayerTabOverlay.class, remap = false)
public abstract class PlayerTabOverlayMixin {

    @Shadow(remap = false)
    private Minecraft minecraft;

    @Shadow(remap = false)
    public abstract Component getNameForDisplay(PlayerInfo playerInfo);

    @Unique
    private static final Identifier OBSIDIAN_LOGO_BLOCK =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/logo_block.png");

    @Inject(method = "getNameForDisplay", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$reserveTabIconSpace(PlayerInfo playerInfo, CallbackInfoReturnable<Component> cir) {
        if (playerInfo == null || playerInfo.getProfile() == null) return;
        String name = playerInfo.getProfile().name();
        if (name == null) return;
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
        if (peer == null) return;

        Component original = cir.getReturnValue();
        if (original == null) return;

        // Reserve ~12px leading width for tinted Obsidian block icon + optional trailing space for Badge
        var updated = Component.literal("   ").append(original);
        if (!"clean".equalsIgnoreCase(peer.nametagStyle) && peer.badgeId != null && !peer.badgeId.isBlank()) {
            updated = updated.append(Component.literal("   "));
        }
        cir.setReturnValue(updated);
    }

    @Inject(method = "extractPingIcon", at = @At("HEAD"), remap = false)
    private void obsidian$renderTabBlockIcon(
            GuiGraphicsExtractor g,
            int slotWidth,
            int slotLeft,
            int y,
            PlayerInfo playerInfo,
            CallbackInfo ci
    ) {
        if (g == null || playerInfo == null || playerInfo.getProfile() == null) return;
        String name = playerInfo.getProfile().name();
        if (name == null) return;
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
        if (peer == null) return;

        boolean hasFace = this.minecraft != null
                && this.minecraft.getConnection() != null
                && this.minecraft.getConnection().onlineMode();
        int textStartX = slotLeft + (hasFace ? 9 : 0);
        int iconX = textStartX + 1;
        int tintArgb = 0xFF000000 | ObsidianSocialClient.resolveLogoTintRgb(peer.logoColor);

        g.blit(GuiPipeline.TEXTURED, OBSIDIAN_LOGO_BLOCK, iconX, y, 0.0f, 0.0f, 8, 8, 8, 8, 8, 8, tintArgb);

        if (!"clean".equalsIgnoreCase(peer.nametagStyle)
                && peer.badgeId != null
                && !peer.badgeId.isBlank()
                && this.minecraft != null
                && this.minecraft.font != null) {
            Component displayName = this.getNameForDisplay(playerInfo);
            int fullTextW = displayName != null ? this.minecraft.font.width(displayName) : 48;
            int maxBadgeX = slotLeft + slotWidth - 20;
            int badgeX = Math.min(maxBadgeX, textStartX + fullTextW - 9);
            if (badgeX > iconX + 10) {
                Identifier badgeTex = Identifier.fromNamespaceAndPath(
                        "obsidian_social",
                        "textures/badges/" + peer.badgeId + ".png"
                );
                g.blit(GuiPipeline.TEXTURED, badgeTex, badgeX, y, 0.0f, 0.0f, 8, 8, 8, 8, 8, 8, 0xFFFFFFFF);
            }
        }
    }
}
