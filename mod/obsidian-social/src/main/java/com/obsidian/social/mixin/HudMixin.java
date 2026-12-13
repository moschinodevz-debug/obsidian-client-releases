package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.cosmetics.ObsidianWorldFxRenderer;
import com.obsidian.social.emote.ObsidianEmoteController;
import com.obsidian.social.hud.ObsidianHudRenderer;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = Hud.class, remap = false)
public abstract class HudMixin {

    @Inject(method = "extractDebugOverlay", at = @At("RETURN"), remap = false)
    private void obsidian$renderLunarHud(GuiGraphicsExtractor graphics, CallbackInfo ci) {
        ObsidianHudRenderer.renderHud(graphics);
        ObsidianSocialClient.tickAutoSkinsRestorer();
        ObsidianEmoteController.tick();
        ObsidianWorldFxRenderer.tick();
    }
}
