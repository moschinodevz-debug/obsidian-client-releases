package com.obsidian.social.mixin;

import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.AbstractButton;
import net.minecraft.client.gui.components.AbstractWidget;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(AbstractButton.class)
public abstract class AbstractButtonMixin {

    @Inject(
            method = "extractDefaultSprite",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private void obsidian$renderLiquidGlassButton(GuiGraphicsExtractor g, CallbackInfo ci) {
        AbstractWidget self = (AbstractWidget) (Object) this;
        if (self instanceof com.obsidian.social.ui.ObsidianTitleScreen.ObsidianCustomButton) {
            ci.cancel();
            return;
        }
        int x = self.getX();
        int y = self.getY();
        int w = self.getWidth();
        int h = self.getHeight();
        boolean active = self.isActive();
        boolean hovered = active && (self.isHovered() || self.isFocused());

        String label = self.getMessage() != null ? self.getMessage().getString() : "";
        boolean isPrimaryCta = label.contains("GIOCATORE SINGOLO") || label.contains("OBSIDIAN HUD") || label.contains("Salva");

        if (h <= 28 && w >= 48) {
            int tint = !active ? 0x8094A3B8 : (hovered ? 0xFFFFFFFF : 0xDDE6ECFA);
            ObsidianThemeRenderer.drawSmoothPill(g, x - 1, y - 1, w + 2, h + 2, isPrimaryCta, tint);
        } else {
            int tint = !active ? 0x7A161028 : (hovered ? 0xEE351E66 : 0xCC1E123B);
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, x - 1, y - 1, w + 2, h + 2, tint);
        }

        ci.cancel();
    }
}
