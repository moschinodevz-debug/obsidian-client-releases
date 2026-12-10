package com.obsidian.social.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import com.obsidian.social.cosmetics.ObsidianMeshBuilder;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.SubmitNodeCollection;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.rendertype.RenderType;
import net.minecraft.client.renderer.rendertype.RenderTypes;
import net.minecraft.client.renderer.state.level.CameraRenderState;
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
        if (!raw.startsWith("\u200B")) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null) return;

        Font font = mc.font;
        int totalW = font.width(text);
        float startX = -totalW / 2.0f;
        float startY = (float) yOffset;

        // Measure ONLY the [<logo_block> OBSIDIAN] badge part (the player name stays clean & unboxed!)
        int splitIdx = raw.indexOf("  ", 4);
        float badgeW;
        if (splitIdx > 0) {
            String badgePart = raw.substring(0, splitIdx);
            badgeW = Math.max(22.0f, font.width(Component.literal(badgePart).withStyle(Style.EMPTY.withBold(true))));
        } else {
            badgeW = Math.min(totalW, font.width(Component.literal("   OBSIDIAN").withStyle(Style.EMPTY.withBold(true))));
        }

        // Smooth animated semi-liquid royal purple glass pill + subtle lavender rim shimmer
        long now = System.currentTimeMillis();
        double wave = 0.5 + 0.5 * Math.sin(now / 460.0);
        int fillR = (int) (96 + wave * 56);   // #60 -> #98
        int fillG = (int) (30 + wave * 28);   // #1E -> #3A
        int fillB = (int) (196 + wave * 48);  // #C4 -> #F4
        int animatedPurpleFill = (0xE2 << 24) | (fillR << 16) | (fillG << 8) | fillB;
        int animatedBorder = (0xF0 << 24) | (Math.min(255, fillR + 75) << 16) | (Math.min(255, fillG + 100) << 8) | 0xFF;

        int fullBright = LightCoordsUtil.lightCoordsWithEmission(lightCoords, 2);
        FormattedCharSequence visual = text.getVisualOrderText();

        poseStack.pushPose();
        poseStack.translate(attachment.x, attachment.y + 0.44, attachment.z);
        poseStack.rotate(camera.orientation);
        // Compact, sleek scale (~22% smaller than default 0.025f)
        poseStack.scale(0.0195f, -0.0195f, 0.0195f);

        float bx0 = startX - 2.2f;
        float by0 = startY - 1.6f;
        float bx1 = startX + badgeW + 2.4f;
        float by1 = startY + 9.4f;

        if (notDiscrete) {
            this.submitText(poseStack, startX, startY, visual, false, Font.DisplayMode.SEE_THROUGH, lightCoords, 0x55FFFFFF, 0x26000000, 0);

            // Subtle vanilla-like tint behind player's own name (unboxed)
            float nameX0 = bx1 + 2.2f;
            float nameX1 = startX + totalW + 2.0f;
            if (nameX1 > nameX0) {
                this.submitTextBackground(poseStack, nameX0, by0, nameX1, by1, 0x36000000, Font.DisplayMode.NORMAL, lightCoords);
            }

            // Luminous purple glass border around badge ONLY
            this.submitTextBackground(poseStack, bx0 - 0.7f, by0 - 0.7f, bx1 + 0.7f, by1 + 0.7f, animatedBorder, Font.DisplayMode.NORMAL, fullBright);

            // Semi-liquid purple fill
            poseStack.translate(0.0f, 0.0f, -0.015f);
            this.submitTextBackground(poseStack, bx0, by0, bx1, by1, animatedPurpleFill, Font.DisplayMode.NORMAL, fullBright);

            // Top specular liquid-glass sheen
            poseStack.translate(0.0f, 0.0f, -0.006f);
            this.submitTextBackground(poseStack, bx0 + 0.4f, by0 + 0.3f, bx1 - 0.4f, by0 + 1.8f, 0x42F3E8FF, Font.DisplayMode.NORMAL, fullBright);

            // Soft sweeping lavender shimmer across the purple pill
            float pillSpan = Math.max(4.0f, bx1 - bx0);
            float shimmerPos = (float) ((now % 2200L) / 2200.0) * (pillSpan + 12.0f) - 6.0f;
            float sx0 = Math.max(bx0, bx0 + shimmerPos - 4.0f);
            float sx1 = Math.min(bx1, bx0 + shimmerPos + 4.0f);
            if (sx1 > sx0) {
                this.submitTextBackground(poseStack, sx0, by0, sx1, by1, 0x38E9D5FF, Font.DisplayMode.NORMAL, fullBright);
            }

            // Obsidian block emblem (`logo_block.png`) inside the left slot of the badge
            poseStack.translate(0.0f, 0.0f, -0.014f);
            float ix0 = startX - 0.2f;
            float iy0 = startY - 0.8f;
            float ix1 = startX + 9.4f;
            float iy1 = startY + 8.8f;
            this.submitCustomGeometry(poseStack, RenderTypes.entityTranslucent(OBSIDIAN_TAG_ICON), (pose, vc) ->
                    ObsidianMeshBuilder.quadDoubleSided(
                            pose, vc,
                            ix0, iy0, 0f, 0f, 0f,
                            ix1, iy0, 0f, 1f, 0f,
                            ix1, iy1, 0f, 1f, 1f,
                            ix0, iy1, 0f, 0f, 1f,
                            255, 255, 255, 255, fullBright
                    )
            );

            // Crisp text over badge + player name
            poseStack.translate(0.0f, 0.0f, -0.018f);
            this.submitText(poseStack, startX, startY, visual, true, Font.DisplayMode.NORMAL, fullBright, 0xFFFFFFFF, 0, 0);
        } else {
            int sneakPurple = (0x88 << 24) | (fillR << 16) | (fillG << 8) | fillB;
            this.submitTextBackground(poseStack, bx0, by0, bx1, by1, sneakPurple, Font.DisplayMode.NORMAL, fullBright);
            poseStack.translate(0.0f, 0.0f, -0.015f);
            float ix0 = startX - 0.2f;
            float iy0 = startY - 0.8f;
            float ix1 = startX + 9.4f;
            float iy1 = startY + 8.8f;
            this.submitCustomGeometry(poseStack, RenderTypes.entityTranslucent(OBSIDIAN_TAG_ICON), (pose, vc) ->
                    ObsidianMeshBuilder.quadDoubleSided(
                            pose, vc,
                            ix0, iy0, 0f, 0f, 0f,
                            ix1, iy0, 0f, 1f, 0f,
                            ix1, iy1, 0f, 1f, 1f,
                            ix0, iy1, 0f, 0f, 1f,
                            255, 255, 255, 170, fullBright
                    )
            );
            poseStack.translate(0.0f, 0.0f, -0.018f);
            this.submitText(poseStack, startX, startY, visual, true, Font.DisplayMode.NORMAL, fullBright, 0xAAFFFFFF, 0, 0);
        }

        poseStack.popPose();
        ci.cancel();
    }
}
