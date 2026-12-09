package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudEditorScreen;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(PauseScreen.class)
public abstract class PauseScreenMixin extends Screen {

    protected PauseScreenMixin(Component title) {
        super(title);
    }

    @Inject(method = "init", at = @At("TAIL"), remap = false)
    private void obsidian$addHudButtonToPauseMenu(CallbackInfo ci) {
        int btnW = 204;
        int btnX = (this.width - btnW) / 2;
        int btnY = 14;
        this.addRenderableWidget(
                Button.builder(
                                Component.literal("◆ OBSIDIAN HUD & MINIMAPPA (Right Shift)").withColor(0xFFFFFF),
                                btn -> Minecraft.getInstance().gui.setScreen(new ObsidianHudEditorScreen((Screen) (Object) this))
                        )
                        .bounds(btnX, btnY, btnW, 20)
                        .build()
        );
    }
}
