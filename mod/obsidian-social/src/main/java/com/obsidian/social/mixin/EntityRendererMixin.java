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

import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

@Mixin(value = EntityRenderer.class, remap = false)
public abstract class EntityRendererMixin {

    private record CachedTag(
            Component original,
            String style,
            int logoRgb,
            String badge,
            String badgeId,
            Component formatted
    ) {}

    private static final Map<String, CachedTag> OBSIDIAN_TAG_CACHE = new ConcurrentHashMap<>();

    @Inject(method = "getNameTag", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$appendObsidianBadge(Entity entity, CallbackInfoReturnable<Component> cir) {
        if (!(entity instanceof Player player)) return;

        String playerName = player.getScoreboardName();
        Component original = cir.getReturnValue();
        // Record remaining health for EVERY rendered player (Obsidian & non-Obsidian) for toggleable hearts above heads
        if (com.obsidian.social.hud.ObsidianHudConfig.isPlayerHealthIndicatorEnabled() && !player.isSpectator()) {
            String rawOrig = original != null ? original.getString() : null;
            ObsidianSocialClient.rememberPlayerHealth(
                    rawOrig,
                    playerName,
                    player.getHealth(),
                    player.getMaxHealth(),
                    player.getAbsorptionAmount()
            );
        }
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(playerName);
        if (peer == null && player.getGameProfile() != null) {
            playerName = player.getGameProfile().name();
            peer = ObsidianSocialClient.getPeer(playerName);
        }
        if (peer == null) return;

        Component namePart = original != null ? original : player.getDisplayName();
        String style = peer.nametagStyle != null ? peer.nametagStyle : "minimal";
        int logoRgb = ObsidianSocialClient.resolveNametagIconRgb(peer.logoColor);

        CachedTag cached = OBSIDIAN_TAG_CACHE.get(playerName);
        if (cached != null
                && (cached.original == namePart || Objects.equals(cached.original, namePart))
                && Objects.equals(cached.style, style)
                && cached.logoRgb == logoRgb
                && Objects.equals(cached.badge, peer.badge)
                && Objects.equals(cached.badgeId, peer.badgeId)) {
            cir.setReturnValue(cached.formatted);
            return;
        }

        // Put only \uE900 and badge glyphs inside obsidian_social:icons and separating spaces in default font.
        MutableComponent formatted = Component.empty()
                .append(Component.literal("\uE900").withStyle(
                        Style.EMPTY
                                .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                                .withColor(logoRgb)
                                .withBold(false)
                ))
                .append(Component.literal(" ").withStyle(Style.EMPTY.withBold(false)));

        if ("pill".equalsIgnoreCase(style)) {
            formatted.append(Component.literal(peer.badge).withStyle(Style.EMPTY.withColor(0xFFF3E8FF).withBold(true)))
                    .append(Component.literal("  ").withStyle(Style.EMPTY.withBold(false)));
        }

        formatted.append(namePart);

        String badgeGlyph = ObsidianSocialClient.resolveBadgeGlyph(peer.badgeId);
        if (badgeGlyph != null) {
            formatted.append(Component.literal(" ").withStyle(Style.EMPTY.withBold(false)))
                    .append(Component.literal(badgeGlyph).withStyle(
                            Style.EMPTY
                                    .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                                    .withColor(0xFFFFFF)
                                    .withBold(false)
                    ));
        }

        ObsidianSocialClient.rememberTagPeer(formatted.getString(), peer);
        if (com.obsidian.social.hud.ObsidianHudConfig.isPlayerHealthIndicatorEnabled() && !player.isSpectator()) {
            ObsidianSocialClient.rememberPlayerHealth(
                    formatted.getString(),
                    playerName,
                    player.getHealth(),
                    player.getMaxHealth(),
                    player.getAbsorptionAmount()
            );
        }
        if (OBSIDIAN_TAG_CACHE.size() > 128) {
            OBSIDIAN_TAG_CACHE.clear();
        }
        OBSIDIAN_TAG_CACHE.put(playerName, new CachedTag(namePart, style, logoRgb, peer.badge, peer.badgeId, formatted));
        cir.setReturnValue(formatted);
    }
}
