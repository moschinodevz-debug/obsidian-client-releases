package com.obsidian.social.mixin;

import com.obsidian.social.ui.ObsidianTitleScreen;
import net.minecraft.client.gui.Gui;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.TitleScreen;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.ModifyVariable;

@Mixin(Gui.class)
public class GuiMixin {

    @ModifyVariable(
            method = "setScreen",
            at = @At("HEAD"),
            argsOnly = true,
            remap = false
    )
    private Screen obsidian$replaceTitleScreen(Screen screen) {
        if (screen instanceof TitleScreen) {
            return new ObsidianTitleScreen();
        }
        return screen;
    }
}
