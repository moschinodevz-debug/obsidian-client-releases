package com.obsidian.social.mixin;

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

        // Dark track with neon border
        g.fill(minX, minY, maxX, maxY, ((alpha * 200 / 255) << 24) | 0x0D101B);
        g.outline(minX, minY, barW, barH, (alpha << 24) | 0x7C3AED);

        // Glowing violet -> cyan progress bar
        if (fillW > 0) {
            int split = Math.min(fillW, barW / 2);
            g.fill(minX + 1, minY + 1, minX + 1 + split, maxY - 1, (alpha << 24) | 0x7C3AED);
            if (fillW > split) {
                g.fill(minX + 1 + split, minY + 1, minX + 1 + fillW, maxY - 1, (alpha << 24) | 0x22D3EE);
            }
        }

        // Obsidian branding text above progress bar
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.font != null) {
            int pct = Math.min(100, Math.max(0, Math.round(this.currentProgress * 100.0f)));
            String msg = "◆ OBSIDIAN CLIENT v2.7.5  •  CARICAMENTO ULTRA-FPS (" + pct + "%)";
            g.centeredText(mc.font, msg, (minX + maxX) / 2, minY - 16, (alpha << 24) | 0xE2E8F0);
        }

        ci.cancel();
    }
}
