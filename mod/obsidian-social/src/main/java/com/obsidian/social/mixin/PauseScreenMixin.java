package com.obsidian.social.mixin;

import com.obsidian.social.cosmetics.ObsidianLockerScreen;
import com.obsidian.social.hud.ObsidianHudEditorScreen;
import com.obsidian.social.hud.ObsidianOptionsScreen;
import com.obsidian.social.ui.ObsidianFriendsScreen;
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
        Minecraft mc = Minecraft.getInstance();
        boolean inSingleplayer = mc != null && mc.getSingleplayerServer() != null;
        String activeCode = ObsidianFriendsScreen.getActiveRoomCode();
        boolean hosting = activeCode != null && !activeCode.isBlank();

        if (inSingleplayer) {
            int totalW = 468;
            int startX = (this.width - totalW) / 2;
            int btnY = 12;

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("OPTIONS").withColor(0xC084FC),
                                    btn -> mc.gui.setScreen(new ObsidianOptionsScreen((Screen) (Object) this))
                            )
                            .bounds(startX, btnY, 74, 20)
                            .build()
            );

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("LOCKER 3D (L)").withColor(0xE879F9),
                                    btn -> mc.gui.setScreen(new ObsidianLockerScreen((Screen) (Object) this))
                            )
                            .bounds(startX + 79, btnY, 92, 20)
                            .build()
            );

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("HUD (RShift)").withColor(0xF3E8FF),
                                    btn -> mc.gui.setScreen(new ObsidianHudEditorScreen((Screen) (Object) this))
                            )
                            .bounds(startX + 176, btnY, 84, 20)
                            .build()
            );

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal(hosting ? "STOP (" + activeCode + ")" : "HOST MONDO")
                                            .withColor(hosting ? 0xFDA4AF : 0x6EE7B7),
                                    btn -> ObsidianFriendsScreen.startOrStopWorldHost(mc, () -> {
                                        if (mc.gui.screen() == (Screen) (Object) this) {
                                            mc.gui.setScreen(new PauseScreen(true));
                                        }
                                    })
                            )
                            .bounds(startX + 265, btnY, 118, 20)
                            .build()
            );

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("AMICI (O)").withColor(0xE9D5FF),
                                    btn -> mc.gui.setScreen(new ObsidianFriendsScreen((Screen) (Object) this))
                            )
                            .bounds(startX + 388, btnY, 80, 20)
                            .build()
            );
        } else {
            int totalW = 456;
            int startX = (this.width - totalW) / 2;
            int btnY = 12;

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("OPTIONS").withColor(0xC084FC),
                                    btn -> mc.gui.setScreen(new ObsidianOptionsScreen((Screen) (Object) this))
                            )
                            .bounds(startX, btnY, 86, 20)
                            .build()
            );

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("LOCKER 3D (L)").withColor(0xE879F9),
                                    btn -> mc.gui.setScreen(new ObsidianLockerScreen((Screen) (Object) this))
                            )
                            .bounds(startX + 92, btnY, 112, 20)
                            .build()
            );

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("HUD (RShift)").withColor(0xF3E8FF),
                                    btn -> mc.gui.setScreen(new ObsidianHudEditorScreen((Screen) (Object) this))
                            )
                            .bounds(startX + 210, btnY, 126, 20)
                            .build()
            );

            this.addRenderableWidget(
                    Button.builder(
                                    Component.literal("AMICI (O)").withColor(0xE9D5FF),
                                    btn -> mc.gui.setScreen(new ObsidianFriendsScreen((Screen) (Object) this))
                            )
                            .bounds(startX + 342, btnY, 114, 20)
                            .build()
            );
        }
    }
}
