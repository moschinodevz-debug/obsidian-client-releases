package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.advancements.AdvancementHolder;
import net.minecraft.client.gui.components.toasts.AdvancementToast;
import net.minecraft.client.gui.components.toasts.Toast;
import net.minecraft.client.gui.components.toasts.ToastManager;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(value = ToastManager.class, remap = false)
public class ToastManagerMixin {

    @Inject(method = "addToast", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$routeAdvancementToDynamicIsland(Toast toast, CallbackInfo ci) {
        if (!ObsidianHudConfig.isIslandShowAdvancements()) return;
        if (toast instanceof AdvancementToast advToast) {
            AdvancementToastAccessor acc = (AdvancementToastAccessor) advToast;
            AdvancementHolder holder = acc.obsidian$getAdvancement();
            ItemStack icon = acc.obsidian$getIconItem();
            String title = "Progresso Sbloccato";
            if (holder != null && holder.value() != null && holder.value().display().isPresent()) {
                title = holder.value().display().get().title().getString();
            }
            ObsidianDynamicIsland.onAdvancementUnlocked(title, icon);
            ci.cancel();
        }
    }
}
