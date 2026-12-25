package com.obsidian.lebas.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.lebas.LeBasiDiscsMod;
import net.minecraft.client.KeyboardHandler;
import net.minecraft.client.Minecraft;
import net.minecraft.client.input.KeyEvent;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** F9 hotkey to pick up newly added or replaced .ogg files while playing. */
@Mixin(value = KeyboardHandler.class, remap = false)
public abstract class KeyboardHandlerMixin {
    @Inject(method = "keyPress", at = @At("HEAD"), remap = false)
    private void obsidianLeBasi$hotkey(long window, int action, KeyEvent keyEvent, CallbackInfo ci) {
        if (action != 1 || keyEvent == null || keyEvent.key() != InputConstants.KEY_F9) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null) return;
        mc.execute(() -> LeBasiDiscsMod.reloadInGame(mc));
    }
}
