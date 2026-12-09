package com.obsidian.social.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.renderer.SubmitNodeCollection;
import net.minecraft.client.renderer.state.level.CameraRenderState;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.Style;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.util.LightCoordsUtil;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = SubmitNodeCollection.class, remap = false)
public abstract class NameTagSubmitMixin {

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

    @Inject(method = "submitNameTag", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$renderCompactAnimatedTag(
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
        if (!raw.contains("\u25C6 ")) return;

        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null) return;

        Font font = mc.font;
        int totalW = font.width(text);
        float startX = -totalW / 2.0f;
        float startY = (float) yOffset;

        // Measure ONLY the "◆ OBSIDIAN" badge part (the player name after "  " stays unboxed!)
        int splitIdx = raw.indexOf("  ");
        float badgeW;
        if (splitIdx > 0) {
            String badgePart = raw.substring(0, splitIdx);
            badgeW = font.width(Component.literal(badgePart).withStyle(Style.EMPTY.withBold(true)));
        } else {
            badgeW = Math.min(totalW, font.width(Component.literal("\u25C6 OBSIDIAN").withStyle(Style.EMPTY.withBold(true))));
        }

        // Smooth animated violet/orchid pulse + sweeping shimmer highlight ONLY on the OBSIDIAN tag
        long now = System.currentTimeMillis();
        double wave = 0.5 + 0.5 * Math.sin(now / 420.0);
        int fillR = (int) (109 + wave * 64); // #6D -> #AD
        int fillG = (int) (40 + wave * 34);  // #28 -> #4A
        int fillB = (int) (217 + wave * 34); // #D9 -> #FB
        int animatedVioletFill = (0xF0 << 24) | (fillR << 16) | (fillG << 8) | fillB;
        int animatedBorder = (0xFF << 24) | (Math.min(255, fillR + 40) << 16) | (Math.min(255, fillG + 75) << 8) | 0xFF;

        int fullBright = LightCoordsUtil.lightCoordsWithEmission(lightCoords, 2);
        FormattedCharSequence visual = text.getVisualOrderText();

        poseStack.pushPose();
        poseStack.translate(attachment.x, attachment.y + 0.44, attachment.z);
        poseStack.rotate(camera.orientation);
        // Compact, sleek scale (~22% smaller than default 0.025f)
        poseStack.scale(0.0195f, -0.0195f, 0.0195f);

        float bx0 = startX - 2.2f;
        float by0 = startY - 1.5f;
        float bx1 = startX + badgeW + 2.2f;
        float by1 = startY + 9.2f;

        if (notDiscrete) {
            // Subtle see-through silhouette through walls (standard MC visibility)
            this.submitText(poseStack, startX, startY, visual, false, Font.DisplayMode.SEE_THROUGH, lightCoords, 0x55FFFFFF, 0x26000000, 0);

            // 1. Subtle vanilla-like transparent tint ONLY behind the player's name (NOT solid, NOT bordered!)
            float nameX0 = bx1 + 2.0f;
            float nameX1 = startX + totalW + 2.0f;
            if (nameX1 > nameX0) {
                this.submitTextBackground(poseStack, nameX0, by0, nameX1, by1, 0x38000000, Font.DisplayMode.NORMAL, lightCoords);
            }

            // 2. Animated glowing border ONLY around the OBSIDIAN badge
            this.submitTextBackground(poseStack, bx0 - 0.8f, by0 - 0.8f, bx1 + 0.8f, by1 + 0.8f, animatedBorder, Font.DisplayMode.NORMAL, fullBright);

            // 3. Animated filled violet pill ONLY behind "◆ OBSIDIAN"
            poseStack.translate(0.0f, 0.0f, -0.015f);
            this.submitTextBackground(poseStack, bx0, by0, bx1, by1, animatedVioletFill, Font.DisplayMode.NORMAL, fullBright);

            // 4. Sweeping luminous shimmer highlight moving smoothly across the violet pill
            poseStack.translate(0.0f, 0.0f, -0.015f);
            float pillSpan = Math.max(4.0f, bx1 - bx0);
            float shimmerPos = (float) ((now % 2000L) / 2000.0) * (pillSpan + 12.0f) - 6.0f;
            float sx0 = Math.max(bx0, bx0 + shimmerPos - 4.0f);
            float sx1 = Math.min(bx1, bx0 + shimmerPos + 4.0f);
            if (sx1 > sx0) {
                this.submitTextBackground(poseStack, sx0, by0, sx1, by1, 0x52E0F2FE, Font.DisplayMode.NORMAL, fullBright);
            }

            // 5. Crisp drop-shadowed text on top
            poseStack.translate(0.0f, 0.0f, -0.025f);
            this.submitText(poseStack, startX, startY, visual, true, Font.DisplayMode.NORMAL, fullBright, 0xFFFFFFFF, 0, 0);
        } else {
            // Sneaking: translucent animated violet pill only on badge
            int sneakViolet = (0x90 << 24) | (fillR << 16) | (fillG << 8) | fillB;
            this.submitTextBackground(poseStack, bx0, by0, bx1, by1, sneakViolet, Font.DisplayMode.NORMAL, fullBright);
            poseStack.translate(0.0f, 0.0f, -0.025f);
            this.submitText(poseStack, startX, startY, visual, true, Font.DisplayMode.NORMAL, fullBright, 0xAAFFFFFF, 0, 0);
        }

        poseStack.popPose();
        ci.cancel();
    }
}
