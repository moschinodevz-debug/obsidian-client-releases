package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.network.chat.Style;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.player.Player;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = EntityRenderer.class, remap = false)
public abstract class EntityRendererMixin {

    @Inject(method = "getNameTag", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$appendObsidianBadge(Entity entity, CallbackInfoReturnable<Component> cir) {
        if (!(entity instanceof Player player)) return;

        String playerName = player.getScoreboardName();
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(playerName);
        if (peer == null && player.getGameProfile() != null) {
            peer = ObsidianSocialClient.getPeer(player.getGameProfile().name());
        }
        if (peer == null) return;

        Component original = cir.getReturnValue();
        Component namePart = original != null ? original : player.getDisplayName();
        String style = peer.nametagStyle != null ? peer.nametagStyle : "minimal";
        boolean hasBadge = !"clean".equalsIgnoreCase(style) && peer.badgeId != null && !peer.badgeId.isBlank();

        // Leading zero-width marker + 4 spaces reserve generous room for logo_block.png inside NameTagSubmitMixin
        MutableComponent formatted = Component.literal("\u200B    ").withStyle(Style.EMPTY.withBold(false));

        if ("pill".equalsIgnoreCase(style)) {
            formatted.append(Component.literal(peer.badge).withStyle(Style.EMPTY.withColor(0xFFF3E8FF).withBold(true)))
                    .append(Component.literal("  ").withStyle(Style.EMPTY.withBold(false)));
        }

        formatted.append(namePart);

        if (hasBadge) {
            formatted.append(Component.literal("   ").withStyle(Style.EMPTY.withBold(false)));
        }

        ObsidianSocialClient.rememberTagPeer(formatted.getString(), peer);
        cir.setReturnValue(formatted);
    }
}
