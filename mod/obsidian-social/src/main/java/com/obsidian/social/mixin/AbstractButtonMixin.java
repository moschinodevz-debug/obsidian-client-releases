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
    private void obsidian$renderGlassButton(GuiGraphicsExtractor g, CallbackInfo ci) {
        AbstractWidget self = (AbstractWidget) (Object) this;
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
            bgTop = 0x77090A10;
            bgBot = 0x770D0F18;
            borderCol = 0x26FFFFFF;
        } else if (isPrimaryCta) {
            bgTop = hovered ? 0xF07C3AED : 0xCC6D28D9;
            bgBot = hovered ? 0xF00891B2 : 0xCC3B1D8E;
            borderCol = hovered ? 0xFF22D3EE : 0xAA8B5CF6;
        } else if (hovered) {
            bgTop = 0xE61A1E34;
            bgBot = 0xE613172A;
            borderCol = 0xFF7C3AED;
        } else {
            bgTop = 0xCC111422;
            bgBot = 0xCC0B0D18;
            borderCol = 0x38FFFFFF;
        }

        // Glass body with subtle gradient
        g.fillGradient(x, y, x + w, y + h, bgTop, bgBot);

        // Crisp top specular highlight
        if (active) {
            g.fill(x + 1, y + 1, x + w - 1, y + 2, hovered ? 0x38FFFFFF : 0x14FFFFFF);
        }

        // Neon hover bottom accent strip
        if (hovered && h >= 16) {
            int mid = x + w / 2;
            g.fill(x + 1, y + h - 2, mid, y + h - 1, 0xFF7C3AED);
            g.fill(mid, y + h - 2, x + w - 1, y + h - 1, 0xFF22D3EE);
        }

        // Sleek 1px frame outline
        g.outline(x, y, w, h, borderCol);

        ci.cancel();
    }
}
