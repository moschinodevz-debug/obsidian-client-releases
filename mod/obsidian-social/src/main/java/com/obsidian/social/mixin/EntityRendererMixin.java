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
        if (peer == null) return;

        Component original = cir.getReturnValue();
        // Compact crisp white/cyan bold badge prefix; player's own name stays clean & unboxed
        MutableComponent prefixed = Component.literal("\u25C6 ").withStyle(Style.EMPTY.withColor(0xE0F2FE).withBold(true))
                .append(Component.literal(peer.badge).withStyle(Style.EMPTY.withColor(0xFFFFFF).withBold(true)))
                .append(Component.literal("  ").withStyle(Style.EMPTY.withBold(false)));

        if (original != null) {
            prefixed.append(original);
        } else {
            prefixed.append(player.getDisplayName());
        }

        cir.setReturnValue(prefixed);
    }
}
