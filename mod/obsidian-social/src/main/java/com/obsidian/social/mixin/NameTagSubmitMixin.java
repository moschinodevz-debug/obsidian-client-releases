package com.obsidian.social.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.obsidian.social.ObsidianSocialClient;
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
        boolean hasMarker = raw.contains("\u200B");
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.findTagPeer(raw);
        if (peer == null) {
            peer = ObsidianSocialClient.findPeerInRawNameTag(raw);
        }
        if (!hasMarker && peer == null) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null) return;

        String style = peer != null && peer.nametagStyle != null ? peer.nametagStyle : "minimal";
        String badgeId = (!"clean".equalsIgnoreCase(style) && peer != null) ? peer.badgeId : null;
        int logoRgb = ObsidianSocialClient.resolveNametagIconRgb(peer != null ? peer.logoColor : "purple");
        int barRgb = ObsidianSocialClient.resolveLogoTintRgb(peer != null ? peer.logoColor : "purple");

        Font font = mc.font;
        int totalW = font.width(text);
        float startX = -totalW / 2.0f;
        float startY = (float) yOffset;

        int fullBright = LightCoordsUtil.lightCoordsWithEmission(lightCoords, 2);
        FormattedCharSequence visual = text.getVisualOrderText();

        poseStack.pushPose();
        poseStack.translate(attachment.x, attachment.y + 0.44, attachment.z);
        poseStack.rotate(camera.orientation);
        // Clean Lunar-proportioned nametag scale
        poseStack.scale(0.0205f, -0.0205f, 0.0205f);

        float ix0 = hasMarker ? (startX - 0.6f) : (startX - 11.4f);
        float iy0 = startY - 1.1f;
        float ix1 = hasMarker ? (startX + 9.2f) : (startX - 1.6f);
        float iy1 = startY + 8.7f;

        float bx0 = (hasMarker ? startX : ix0) - 2.4f;
        float by0 = startY - 1.8f;
        float fullX1 = startX + totalW + 2.4f;
        float by1 = startY + 9.6f;

        // Optional badge sits in the trailing "   " slot right beside the player name
        float rx0 = startX + totalW - 9.1f;
        float ry0 = startY - 0.7f;
        float rx1 = startX + totalW + 0.1f;
        float ry1 = startY + 8.5f;
        Identifier badgeTex = badgeId != null
                ? Identifier.fromNamespaceAndPath("obsidian_social", "textures/badges/" + badgeId + ".png")
                : null;

        int iconAlpha = notDiscrete ? 255 : 170;

        // NOTE: After camera.orientation rotation, +Z points TOWARDS the camera!
        // Draw back-to-front using strictly INCREASING positive +Z offsets so Iris Shaders never hide text/icons.
        if (notDiscrete) {
            // See-through pass when behind walls
            this.submitText(poseStack, startX, startY, visual, false, Font.DisplayMode.SEE_THROUGH, lightCoords, 0x55FFFFFF, 0x26000000, 0);
        }

        if ("pill".equalsIgnoreCase(style)) {
            int splitIdx = raw.indexOf("  ", 4);
            float pillW = splitIdx > 0
                    ? Math.max(22.0f, font.width(Component.literal(raw.substring(0, splitIdx)).withStyle(Style.EMPTY.withBold(true))))
                    : Math.min(totalW, font.width(Component.literal("   OBSIDIAN").withStyle(Style.EMPTY.withBold(true))));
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

            // Layer 0 (z=0.0): subtle backdrop behind name + badge AND purple border behind pill
            float nameX0 = px1 + 2.2f;
            if (fullX1 > nameX0) {
                this.submitTextBackground(poseStack, nameX0, by0, fullX1, by1, notDiscrete ? 0x58090714 : 0x30090714, Font.DisplayMode.NORMAL, lightCoords);
            }
            this.submitTextBackground(poseStack, bx0 - 0.6f, by0 - 0.6f, px1 + 0.6f, by1 + 0.6f, animatedBorder, Font.DisplayMode.NORMAL, fullBright);

            // Layer 1 (+Z): purple pill fill (in front of border)
            poseStack.translate(0.0f, 0.0f, 0.025f);
            this.submitTextBackground(poseStack, bx0, by0, px1, by1, animatedPurpleFill, Font.DisplayMode.NORMAL, fullBright);

            // Layer 2 (+Z): specular rim sheen inside pill
            poseStack.translate(0.0f, 0.0f, 0.02f);
            this.submitTextBackground(poseStack, bx0 + 0.4f, by0 + 0.3f, px1 - 0.4f, by0 + 1.6f, 0x3CF3E8FF, Font.DisplayMode.NORMAL, fullBright);
        } else {
            // Minimal Lunar / Clean style: sleek dark purple-tinted vanilla translucent backdrop
            int bgColor = notDiscrete ? 0x620A0716 : 0x360A0716;
            this.submitTextBackground(poseStack, bx0, by0, fullX1, by1, bgColor, Font.DisplayMode.NORMAL, lightCoords);
            if (notDiscrete) {
                poseStack.translate(0.0f, 0.0f, 0.02f);
                int accentLine = (0xA8 << 24) | barRgb;
                this.submitTextBackground(poseStack, bx0, by0, fullX1, by0 + 0.65f, accentLine, Font.DisplayMode.NORMAL, fullBright);
            }
        }

        // Layer 3 (+Z): Colored Obsidian Logo icon + optional right-side Pixel Badge
        poseStack.translate(0.0f, 0.0f, 0.04f);
        obsidian$submitTextQuad(poseStack, OBSIDIAN_TAG_ICON, ix0, iy0, ix1, iy1, logoRgb, iconAlpha, fullBright);
        if (badgeTex != null) {
            obsidian$submitTextQuad(poseStack, badgeTex, rx0, ry0, rx1, ry1, 0xFFFFFF, iconAlpha, fullBright);
        }

        // Layer 4 (+Z): Crisp foreground text strictly in front of backgrounds & icons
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

        poseStack.popPose();
        ci.cancel();
    }
}
