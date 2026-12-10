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

        int barW = Math.max(20, maxX - minX);
        int barH = Math.max(6, maxY - minY);
        int fillW = Math.max(0, Math.min(barW - 2, Math.round((barW - 2) * this.currentProgress)));

        // Frosted purple liquid-glass track
        g.fill(minX + 1, minY, maxX - 1, maxY, ((alpha * 195 / 255) << 24) | 0x110924);
        g.fill(minX, minY + 1, maxX, maxY - 1, ((alpha * 195 / 255) << 24) | 0x110924);

        int borderCol = (alpha << 24) | 0xA855F7;
        g.fill(minX + 1, minY, maxX - 1, minY + 1, borderCol);
        g.fill(minX + 1, maxY - 1, maxX - 1, maxY, borderCol);
        g.fill(minX, minY + 1, minX + 1, maxY - 1, borderCol);
        g.fill(maxX - 1, minY + 1, maxX, maxY - 1, borderCol);

        // Smooth royal violet -> lavender liquid-glass progress fill
        if (fillW > 0) {
            int split = Math.min(fillW, barW / 2);
            g.fill(minX + 1, minY + 1, minX + 1 + split, maxY - 1, (alpha << 24) | 0x7C3AED);
            if (fillW > split) {
                g.fill(minX + 1 + split, minY + 1, minX + 1 + fillW, maxY - 1, (alpha << 24) | 0xC084FC);
            }
            // Top specular highlight inside progress fill
            g.fill(minX + 1, minY + 1, minX + 1 + fillW, minY + 2, ((alpha * 140 / 255) << 24) | 0xF3E8FF);
        }

        // Obsidian block emblem + branding text above progress bar (zero emojis)
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.font != null) {
            int pct = Math.min(100, Math.max(0, Math.round(this.currentProgress * 100.0f)));
            String msg = "OBSIDIAN CLIENT v3.0.0  •  CARICAMENTO ULTRA-FPS (" + pct + "%)";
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
