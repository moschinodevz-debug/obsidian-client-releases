package com.obsidian.social.mixin;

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
        boolean isPrimaryCta = label.contains("GIOCATORE SINGOLO") || label.contains("OBSIDIAN HUD");

        int bgTop;
        int bgBot;
        int borderCol;
        if (!active) {
            bgTop = 0x6E0F091E;
            bgBot = 0x6E090512;
            borderCol = 0x2EE9D5FF;
        } else if (isPrimaryCta) {
            bgTop = hovered ? 0xEE9333EA : 0xD47C3AED;
            bgBot = hovered ? 0xEE6D28D9 : 0xD4581C87;
            borderCol = hovered ? 0xFFF3E8FF : 0xAAC084FC;
        } else if (hovered) {
            bgTop = 0xD82B1954;
            bgBot = 0xDC1B0F3A;
            borderCol = 0xFFC084FC;
        } else {
            bgTop = 0xB0170E2E;
            bgBot = 0xBC0F0821;
            borderCol = 0x55A855F7;
        }

        if (w < 4 || h < 4) {
            g.fillGradient(x, y, x + w, y + h, bgTop, bgBot);
            ci.cancel();
            return;
        }

        // Smooth rounded-corner liquid glass body (1px corner trim removes boxy pixelated edge)
        g.fill(x + 1, y, x + w - 1, y + 1, bgTop);
        g.fillGradient(x, y + 1, x + w, y + h - 1, bgTop, bgBot);
        g.fill(x + 1, y + h - 1, x + w - 1, y + h, bgBot);

        // Translucent liquid-glass top specular reflection
        if (active) {
            int sheenTop = hovered ? 0x48F3E8FF : 0x22E9D5FF;
            int glossH = Math.max(2, h / 3);
            g.fillGradient(x + 1, y + 1, x + w - 1, y + 1 + glossH, sheenTop, 0x00A855F7);
            g.fill(x + 2, y + 1, x + w - 2, y + 2, hovered ? 0x66FFFFFF : 0x2EE9D5FF);
        }

        // Subtle luminous purple bottom lip when hovered
        if (hovered && h >= 14) {
            g.fill(x + 2, y + h - 2, x + w - 2, y + h - 1, 0xAA9333EA);
        }

        // Rounded glass frame outline
        g.fill(x + 1, y, x + w - 1, y + 1, borderCol);
        g.fill(x + 1, y + h - 1, x + w - 1, y + h, (borderCol & 0x00FFFFFF) | 0x66000000);
        g.fill(x, y + 1, x + 1, y + h - 1, borderCol);
        g.fill(x + w - 1, y + 1, x + w, y + h - 1, borderCol);

        ci.cancel();
    }
}
