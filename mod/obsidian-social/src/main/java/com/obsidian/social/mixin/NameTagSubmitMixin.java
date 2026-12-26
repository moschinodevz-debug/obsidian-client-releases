package com.obsidian.social.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.voice.ObsidianVoiceEngine;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.SubmitNodeCollection;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import net.minecraft.resources.Identifier;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.util.LightCoordsUtil;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = SubmitNodeCollection.class, remap = false)
public abstract class NameTagSubmitMixin {

    @Unique
    private static final Identifier OBSIDIAN_TAG_ICON =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/logo_block.png");

    @Shadow(remap = false)
    public abstract void submitText(
            PoseStack poseStack,
            float x,
            float y,
            FormattedCharSequence text,
            boolean dropShadow,
            Font.DisplayMode displayMode,
            int lightCoords,
            int color,
            int backgroundColor,
            int outlineColor
    );

    @Shadow(remap = false)
    public abstract void submitTextBackground(
            PoseStack poseStack,
            float x0,
            float y0,
            float x1,
            float y1,
            int color,
            Font.DisplayMode displayMode,
            int lightCoords
    );

    @Shadow(remap = false)
    public abstract void submitCustomGeometry(
            PoseStack poseStack,
            RenderType renderType,
            SubmitNodeCollector.CustomGeometryRenderer renderer
    );

    @Unique
    private void obsidian$submitTextQuad(
            PoseStack poseStack,
            Identifier tex,
            float x0,
            float y0,
            float x1,
            float y1,
            int rgb,
            int alpha,
            int light
    ) {
        int r = (rgb >> 16) & 0xFF;
        int g = (rgb >> 8) & 0xFF;
        int b = rgb & 0xFF;
        // EntityTranslucentEmissive uses the full entity vertex pipeline, which reliably renders
        // textured quads on nametags under Vanilla, Sodium, ImmediatelyFast, and Iris Shaders.
        this.submitCustomGeometry(poseStack, RenderTypes.entityTranslucentEmissive(tex), (pose, vc) ->
                obsidian$emitTextQuad(pose, vc, x0, y0, x1, y1, r, g, b, alpha, 0x00F000F0)
        );
    }

    @Unique
    private static void obsidian$emitTextQuad(
            PoseStack.Pose pose,
            VertexConsumer vc,
            float x0,
            float y0,
            float x1,
            float y1,
            int r,
            int g,
            int b,
            int a,
            int light
    ) {
        vc.addVertex(pose, x0, y0, 0.0f).setColor(r, g, b, a).setUv(0.0f, 0.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, 1.0f);
        vc.addVertex(pose, x0, y1, 0.0f).setColor(r, g, b, a).setUv(0.0f, 1.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, 1.0f);
        vc.addVertex(pose, x1, y1, 0.0f).setColor(r, g, b, a).setUv(1.0f, 1.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, 1.0f);
        vc.addVertex(pose, x1, y0, 0.0f).setColor(r, g, b, a).setUv(1.0f, 0.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, 1.0f);

        vc.addVertex(pose, x1, y0, 0.0f).setColor(r, g, b, a).setUv(1.0f, 0.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, -1.0f);
        vc.addVertex(pose, x1, y1, 0.0f).setColor(r, g, b, a).setUv(1.0f, 1.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, -1.0f);
        vc.addVertex(pose, x0, y1, 0.0f).setColor(r, g, b, a).setUv(0.0f, 1.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, -1.0f);
        vc.addVertex(pose, x0, y0, 0.0f).setColor(r, g, b, a).setUv(0.0f, 0.0f).setOverlay(OverlayTexture.NO_OVERLAY).setLight(light).setNormal(pose, 0.0f, 0.0f, -1.0f);
    }

    @Inject(method = "submitNameTag", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$renderCompactLiquidBadge(
            PoseStack poseStack,
            Vec3 attachment,
            int yOffset,
            Component text,
            boolean notDiscrete,
            int lightCoords,
            CameraRenderState camera,
            CallbackInfo ci
    ) {
        if (attachment == null || text == null || camera == null) return;
        String raw = text.getString();
        boolean hasMarker = raw.contains("\uE900");
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.findTagPeer(raw);
        if (peer == null) {
            peer = ObsidianSocialClient.findPeerInRawNameTag(raw);
        }
        if (!hasMarker && peer == null) {
            // Non-Obsidian players: render ONLY optional Player Health Hearts line without replacing vanilla nametag!
            if (com.obsidian.social.hud.ObsidianHudConfig.isPlayerHealthIndicatorEnabled()) {
                ObsidianSocialClient.HealthSnap snap = ObsidianSocialClient.findPlayerHealth(raw, null);
                if (snap != null) {
                    Minecraft mcH = Minecraft.getInstance();
                    if (mcH != null && mcH.font != null) {
                        int fullBrightH = LightCoordsUtil.lightCoordsWithEmission(lightCoords, 2);
                        poseStack.pushPose();
                        poseStack.translate(attachment.x, attachment.y + 0.44, attachment.z);
                        poseStack.rotate(camera.orientation);
                        poseStack.scale(0.0208f, -0.0208f, 0.0208f);
                        obsidian$renderPlayerHealthLine(poseStack, mcH.font, yOffset, notDiscrete, lightCoords, fullBrightH, snap);
                        poseStack.popPose();
                    }
                }
            }
            return;
        }

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null) return;

        String style = peer != null && peer.nametagStyle != null ? peer.nametagStyle : "minimal";
        int logoRgb = ObsidianSocialClient.resolveNametagIconRgb(peer != null ? peer.logoColor : "purple");
        int barRgb = ObsidianSocialClient.resolveLogoTintRgb(peer != null ? peer.logoColor : "purple");

        // Check if this player is active on Proximity Voice Chat
        double camDist = mc.player != null
                ? Math.sqrt(mc.player.distanceToSqr(attachment.x, attachment.y, attachment.z))
                : 999.0;
        String peerName = peer != null ? peer.username : null;
        if (peerName == null) {
            String stripped = raw.replaceAll("\u00A7[0-9a-fk-orA-FK-OR]", "")
                    .replaceAll("[\uE900-\uE93F]", "").trim();
            String[] toks = stripped.split("\\s+");
            if (toks.length > 0) peerName = toks[0];
        }
        boolean showVoiceWave = peerName != null && ObsidianVoiceEngine.isInProximity(peerName, camDist);
        float voiceLevel = showVoiceWave ? ObsidianVoiceEngine.getSpeakerLevel(peerName) : 0.0f;

        // If a server plugin replaced/prefixed the nametag text after EntityRendererMixin, prepend clean \uE900 icon + default-font space
        Component finalText = text;
        if (!raw.contains("\uE900")) {
            finalText = Component.empty()
                    .append(Component.literal("\uE900").withStyle(
                            Style.EMPTY
                                    .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                                    .withColor(logoRgb)
                                    .withBold(false)
                    ))
                    .append(Component.literal(" ").withStyle(Style.EMPTY.withBold(false)))
                    .append(text);
        }
        String badgeGlyph = peer != null ? ObsidianSocialClient.resolveBadgeGlyph(peer.badgeId) : null;
        if (badgeGlyph != null && !raw.contains(badgeGlyph)) {
            finalText = Component.empty()
                    .append(finalText)
                    .append(Component.literal(" ").withStyle(Style.EMPTY.withBold(false)))
                    .append(Component.literal(badgeGlyph).withStyle(
                            Style.EMPTY
                                    .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                                    .withColor(0xFFFFFF)
                                    .withBold(false)
                    ));
        }
        if (showVoiceWave) {
            String distBadge = String.format(java.util.Locale.ROOT, " \u2022 %.1fm", camDist);
            finalText = Component.empty()
                    .append(finalText)
                    .append(Component.literal(distBadge).withStyle(Style.EMPTY.withColor(0xFFB8B2CE).withBold(false)));
        }

        Font font = mc.font;
        int totalW = font.width(finalText);
        float wavePadL = showVoiceWave ? 13.5f : 0.0f;
        float startX = -totalW / 2.0f + wavePadL * 0.5f;
        float startY = (float) yOffset;

        int fullBright = LightCoordsUtil.lightCoordsWithEmission(lightCoords, 2);
        FormattedCharSequence visual = finalText.getVisualOrderText();

        poseStack.pushPose();
        poseStack.translate(attachment.x, attachment.y + 0.44, attachment.z);
        poseStack.rotate(camera.orientation);
        // Clean Lunar-proportioned nametag scale
        poseStack.scale(0.0208f, -0.0208f, 0.0208f);

        float bx0 = startX - 2.6f - wavePadL;
        float by0 = startY - 1.8f;
        float fullX1 = startX + totalW + 2.6f;
        float by1 = startY + 9.6f;

        // NOTE: After camera.orientation rotation, +Z points TOWARDS the camera!
        if (notDiscrete) {
            this.submitText(poseStack, startX, startY, visual, false, Font.DisplayMode.SEE_THROUGH, lightCoords, 0x55FFFFFF, 0x26000000, 0);
        }

        if ("pill".equalsIgnoreCase(style)) {
            int splitIdx = raw.indexOf("  ", 2);
            float pillW = splitIdx > 0
                    ? Math.max(22.0f, font.width(finalText) * 0.45f)
                    : Math.min(totalW, 56.0f);
            float px1 = startX + pillW + 2.2f;

            long now = System.currentTimeMillis();
            double wave = 0.5 + 0.5 * Math.sin(now / 460.0);
            int fillR = (int) (88 + wave * 52);
            int fillG = (int) (28 + wave * 24);
            int fillB = (int) (186 + wave * 48);
            int animatedPurpleFill = ((notDiscrete ? 0xD8 : 0x80) << 24) | (fillR << 16) | (fillG << 8) | fillB;
            int animatedBorder = ((notDiscrete ? 0xE8 : 0x88) << 24)
                    | (Math.min(255, fillR + 70) << 16)
                    | (Math.min(255, fillG + 95) << 8)
                    | 0xFF;

            float nameX0 = px1 + 2.2f;
            if (fullX1 > nameX0) {
                this.submitTextBackground(poseStack, nameX0, by0, fullX1, by1, notDiscrete ? 0x58090714 : 0x30090714, Font.DisplayMode.NORMAL, lightCoords);
            }
            this.submitTextBackground(poseStack, bx0 - 0.6f, by0 - 0.6f, px1 + 0.6f, by1 + 0.6f, animatedBorder, Font.DisplayMode.NORMAL, fullBright);

            poseStack.translate(0.0f, 0.0f, 0.025f);
            this.submitTextBackground(poseStack, bx0, by0, px1, by1, animatedPurpleFill, Font.DisplayMode.NORMAL, fullBright);

            poseStack.translate(0.0f, 0.0f, 0.02f);
            this.submitTextBackground(poseStack, bx0 + 0.4f, by0 + 0.3f, px1 - 0.4f, by0 + 1.6f, 0x3CF3E8FF, Font.DisplayMode.NORMAL, fullBright);
        } else {
            int bgColor = notDiscrete ? 0x620A0716 : 0x360A0716;
            this.submitTextBackground(poseStack, bx0, by0, fullX1, by1, bgColor, Font.DisplayMode.NORMAL, lightCoords);
            if (notDiscrete) {
                poseStack.translate(0.0f, 0.0f, 0.02f);
                int accentLine = (0xA8 << 24) | barRgb;
                this.submitTextBackground(poseStack, bx0, by0, fullX1, by0 + 0.65f, accentLine, Font.DisplayMode.NORMAL, fullBright);
            }
        }

        // Layer 3 (+Z): Proximity Voice waveform bars on left (no right-side extra badge)
        if (showVoiceWave) {
            poseStack.translate(0.0f, 0.0f, 0.04f);
            long tNow = System.currentTimeMillis();
            float amp = Math.max(0.24f, Math.min(1.0f, voiceLevel * 1.6f));
            float wyMid = (by0 + by1) * 0.5f;
            for (int b = 0; b < 5; b++) {
                float wave = (float) Math.abs(Math.sin(tNow * 0.015 + b * 0.92));
                float bh = (1.8f + wave * 5.2f) * amp;
                float wx0 = bx0 + 2.2f + b * 2.1f;
                int barColor = (b == 2 ? 0xFFE9D5FF : 0xFFA855F7);
                this.submitTextBackground(poseStack, wx0, wyMid - bh * 0.5f, wx0 + 1.3f, wyMid + bh * 0.5f, barColor, Font.DisplayMode.NORMAL, fullBright);
            }
        }

        // Layer 4 (+Z): Crisp foreground text + native \uE900 Obsidian Logo glyph!
        poseStack.translate(0.0f, 0.0f, 0.04f);
        this.submitText(
                poseStack,
                startX,
                startY,
                visual,
                true,
                Font.DisplayMode.NORMAL,
                fullBright,
                notDiscrete ? 0xFFFFFFFF : 0xB8FFFFFF,
                0,
                0
        );

        // Layer 5: Optional toggleable remaining Hearts / HP indicator above or below player nametag
        if (com.obsidian.social.hud.ObsidianHudConfig.isPlayerHealthIndicatorEnabled()) {
            ObsidianSocialClient.HealthSnap snap = ObsidianSocialClient.findPlayerHealth(raw, peerName);
            if (snap != null) {
                obsidian$renderPlayerHealthLine(poseStack, font, yOffset, notDiscrete, lightCoords, fullBright, snap);
            }
        }

        poseStack.popPose();
        ci.cancel();
    }

    @Unique
    private void obsidian$renderPlayerHealthLine(
            PoseStack poseStack,
            Font font,
            int yOffset,
            boolean notDiscrete,
            int lightCoords,
            int fullBright,
            ObsidianSocialClient.HealthSnap snap
    ) {
        String mode = com.obsidian.social.hud.ObsidianHudConfig.getPlayerHealthStyle();
        boolean showAbs = com.obsidian.social.hud.ObsidianHudConfig.isPlayerHealthShowAbsorption();
        boolean below = "below".equalsIgnoreCase(com.obsidian.social.hud.ObsidianHudConfig.getPlayerHealthPosition());
        float yLine = below ? (yOffset + 11.4f) : (yOffset - 11.4f);

        float ratio = Math.max(0.0f, Math.min(1.0f, snap.hp() / Math.max(1.0f, snap.maxHp())));
        int numCol = ratio > 0.70f ? 0xFFFFFFFF : (ratio > 0.35f ? 0xFFFACC15 : 0xFFF87171);

        net.minecraft.network.chat.MutableComponent line = Component.empty();
        if ("bar".equalsIgnoreCase(mode)) {
            int maxHearts = Math.max(1, Math.min(10, (int) Math.ceil(snap.maxHp() / 2.0f)));
            int filled = (int) Math.ceil(Math.min(snap.maxHp(), snap.hp()) / 2.0f);
            for (int i = 0; i < maxHearts; i++) {
                line.append(Component.literal("\uE922").withStyle(
                        Style.EMPTY
                                .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                                .withColor(i < filled ? 0xEF4444 : 0x475569)
                ));
            }
            if (showAbs && snap.absorption() > 0.05f) {
                int absHearts = Math.min(5, (int) Math.ceil(snap.absorption() / 2.0f));
                for (int i = 0; i < absHearts; i++) {
                    line.append(Component.literal("\uE922").withStyle(
                            Style.EMPTY
                                    .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                                    .withColor(0xFACC15)
                    ));
                }
            }
        } else {
            boolean isHp = "hp".equalsIgnoreCase(mode);
            float val = isHp ? snap.hp() : (snap.hp() / 2.0f);
            String numStr = Math.abs(val - Math.round(val)) < 0.08f
                    ? String.valueOf(Math.round(val))
                    : String.format(java.util.Locale.ROOT, "%.1f", val);
            line.append(Component.literal(numStr + " ").withStyle(Style.EMPTY.withColor(numCol).withBold(false)));
            line.append(Component.literal("\uE922").withStyle(
                    Style.EMPTY
                            .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                            .withColor(0xEF4444)
            ));
            if (showAbs && snap.absorption() > 0.05f) {
                float absVal = isHp ? snap.absorption() : (snap.absorption() / 2.0f);
                String absStr = Math.abs(absVal - Math.round(absVal)) < 0.08f
                        ? String.valueOf(Math.round(absVal))
                        : String.format(java.util.Locale.ROOT, "%.1f", absVal);
                line.append(Component.literal(" +" + absStr + " ").withStyle(Style.EMPTY.withColor(0xFFFACC15).withBold(false)));
                line.append(Component.literal("\uE922").withStyle(
                        Style.EMPTY
                                .withFont(ObsidianSocialClient.OBSIDIAN_ICON_FONT)
                                .withColor(0xFACC15)
                ));
            }
        }

        int tw = font.width(line);
        float hx = -tw / 2.0f;
        FormattedCharSequence hVis = line.getVisualOrderText();
        int bg = notDiscrete ? 0x620B0D14 : 0x360B0D14;
        this.submitTextBackground(poseStack, hx - 2.4f, yLine - 1.5f, hx + tw + 2.4f, yLine + 9.2f, bg, Font.DisplayMode.NORMAL, lightCoords);
        poseStack.pushPose();
        poseStack.translate(0.0f, 0.0f, 0.03f);
        this.submitText(poseStack, hx, yLine, hVis, true, Font.DisplayMode.NORMAL, fullBright, notDiscrete ? 0xFFFFFFFF : 0xB8FFFFFF, 0, 0);
        poseStack.popPose();
    }
}
