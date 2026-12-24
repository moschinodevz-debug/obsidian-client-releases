package com.obsidian.social.mixin;

import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.LoadingOverlay;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(LoadingOverlay.class)
public class LoadingOverlayMixin {

    @Shadow
    private float currentProgress;

    @Inject(
            method = "extractProgressBar",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private void obsidian$customLoadingBar(GuiGraphicsExtractor g, int minX, int minY, int maxX, int maxY, float opacity, CallbackInfo ci) {
        int alpha = Math.max(0, Math.min(255, Math.round(opacity * 255.0f)));
        if (alpha <= 4) {
            ci.cancel();
            return;
        }

        int barW = Math.max(24, maxX - minX);
        int barH = Math.max(8, maxY - minY);
        int fillW = Math.max(0, Math.min(barW - 4, Math.round((barW - 4) * this.currentProgress)));

        // Anti-aliased liquid-glass capsule track
        ObsidianThemeRenderer.drawSmoothPill(g, minX - 1, minY - 1, barW + 2, barH + 2, false, (alpha << 24) | 0xD8DCF0);

        // Smooth illuminated purple capsule fill
        if (fillW >= 6) {
            ObsidianThemeRenderer.drawSmoothPill(g, minX + 1, minY + 1, fillW, barH - 2, true, (alpha << 24) | 0xFFFFFF);
        } else if (fillW > 0) {
            g.fill(minX + 2, minY + 2, minX + 2 + fillW, maxY - 2, (alpha << 24) | 0xA855F7);
        }

        // Obsidian block emblem + branding text above progress bar (zero emojis)
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.font != null) {
            int pct = Math.min(100, Math.max(0, Math.round(this.currentProgress * 100.0f)));
            String msg = "OBSIDIAN CLIENT v5.0.12  •  VULKAN NATIVO & ULTRA-FPS (" + pct + "%)";
            int textW = mc.font.width(msg);
            int totalW = 16 + textW;
            int centerX = (minX + maxX) / 2;
            int startX = centerX - totalW / 2;
            ObsidianThemeRenderer.renderLogoIcon(g, startX, minY - 19, 13);
            g.text(mc.font, msg, startX + 17, minY - 16, (alpha << 24) | 0xF3E8FF, true);
        }

        ci.cancel();
    }
}
