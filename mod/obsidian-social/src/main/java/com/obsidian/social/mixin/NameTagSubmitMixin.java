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
    private void obsidian$renderFilledObsidianBadgeTag(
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

        // Measure the exact filled badge pill width (e.g. " ◆ OBSIDIAN ")
        int splitIdx = raw.indexOf("  ");
        float badgeW;
        if (splitIdx > 0) {
            String badgePart = raw.substring(0, splitIdx + 1);
            badgeW = font.width(Component.literal(badgePart).withStyle(Style.EMPTY.withBold(true)));
        } else {
            badgeW = Math.min(totalW, font.width(Component.literal(" \u25C6 OBSIDIAN ").withStyle(Style.EMPTY.withBold(true))));
        }

        int fullBright = LightCoordsUtil.lightCoordsWithEmission(lightCoords, 2);
        FormattedCharSequence visual = text.getVisualOrderText();

        poseStack.pushPose();
        poseStack.translate(attachment.x, attachment.y + 0.5, attachment.z);
        poseStack.rotate(camera.orientation);
        poseStack.scale(0.025f, -0.025f, 0.025f);

        float x0 = startX - 2.5f;
        float y0 = startY - 2.0f;
        float x1 = startX + totalW + 3.0f;
        float y1 = startY + 10.0f;

        if (notDiscrete) {
            // Subtle see-through silhouette behind walls (matches vanilla player tag visibility)
            this.submitTextBackground(poseStack, x0, y0, x1, y1, 0x440D0A1A, Font.DisplayMode.SEE_THROUGH, lightCoords);
            this.submitText(poseStack, startX, startY, visual, false, Font.DisplayMode.SEE_THROUGH, lightCoords, 0x55FFFFFF, 0, 0);

            // 1. Solid outer neon violet border frame
            this.submitTextBackground(poseStack, x0 - 1.0f, y0 - 1.0f, x1 + 1.0f, y1 + 1.0f, 0xEE7C3AED, Font.DisplayMode.NORMAL, fullBright);

            // 2. Solid filled dark obsidian pill behind the whole nametag
            poseStack.translate(0.0f, 0.0f, -0.02f);
            this.submitTextBackground(poseStack, x0, y0, x1, y1, 0xF50E0B1E, Font.DisplayMode.NORMAL, fullBright);

            // 3. Solid filled vibrant violet pill directly behind the "◆ OBSIDIAN" tag + cyan edge accent
            poseStack.translate(0.0f, 0.0f, -0.02f);
            float badgeEndX = Math.min(x1, startX + badgeW + 1.5f);
            this.submitTextBackground(poseStack, x0, y0, badgeEndX, y1, 0xFF7C3AED, Font.DisplayMode.NORMAL, fullBright);
            this.submitTextBackground(poseStack, badgeEndX - 1.0f, y0, badgeEndX, y1, 0xFF22D3EE, Font.DisplayMode.NORMAL, fullBright);

            // 4. Crisp bold drop-shadowed text on top
            poseStack.translate(0.0f, 0.0f, -0.03f);
            this.submitText(poseStack, startX, startY, visual, true, Font.DisplayMode.NORMAL, fullBright, 0xFFFFFFFF, 0, 0);
        } else {
            // Sneaking: softer translucent filled pill
            this.submitTextBackground(poseStack, x0, y0, x1, y1, 0x990E0B1E, Font.DisplayMode.NORMAL, fullBright);
            poseStack.translate(0.0f, 0.0f, -0.02f);
            float badgeEndX = Math.min(x1, startX + badgeW + 1.5f);
            this.submitTextBackground(poseStack, x0, y0, badgeEndX, y1, 0xAA7C3AED, Font.DisplayMode.NORMAL, fullBright);
            poseStack.translate(0.0f, 0.0f, -0.03f);
            this.submitText(poseStack, startX, startY, visual, true, Font.DisplayMode.NORMAL, fullBright, 0xAAFFFFFF, 0, 0);
        }

        poseStack.popPose();
        ci.cancel();
    }
}
