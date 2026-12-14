package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianChatController;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.input.MouseButtonEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = ChatScreen.class, remap = false)
public class ChatScreenMixin {

    @Inject(method = "mouseClicked", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$clickToCopyChatCard(MouseButtonEvent event, boolean doubleClick, CallbackInfoReturnable<Boolean> cir) {
        if (!ObsidianHudConfig.isChatClickToCopy() || event == null) return;
        if (cir.getReturnValueZ() && !event.isRightMouse()) return;

        String text = ObsidianChatController.findCardTextAt(event.x(), event.y());
        if (text != null && !text.isBlank()) {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.keyboardHandler != null) {
                mc.keyboardHandler.setClipboard(text);
                String preview = text.length() > 36 ? text.substring(0, 36) + "..." : text;
                ObsidianDynamicIsland.pushQuickNotice("MESSAGGIO COPIATO", preview, 0xA855F7, 2500L);
                cir.setReturnValue(true);
            }
        }
    }
}
