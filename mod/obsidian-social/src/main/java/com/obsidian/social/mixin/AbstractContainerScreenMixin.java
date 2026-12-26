package com.obsidian.social.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.chest.ObsidianChestSearchManager;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.inventory.SlotWidget;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = AbstractContainerScreen.class, remap = false)
public abstract class AbstractContainerScreenMixin extends Screen {

    protected AbstractContainerScreenMixin(Component title) {
        super(title);
    }

    @Shadow(remap = false)
    protected abstract SlotWidget getHoveredSlot();

    @Inject(method = "keyPressed", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$searchHoveredItemInChests(KeyEvent keyEvent, CallbackInfoReturnable<Boolean> cir) {
        if (keyEvent == null || keyEvent.key() != InputConstants.KEY_G) return;
        if (!ObsidianHudConfig.isChestSearchEnabled()) return;
        if (this.getFocused() instanceof EditBox) return;

        SlotWidget hovered = this.getHoveredSlot();
        if (hovered == null) return;
        Slot slot = hovered.slot();
        if (slot == null) return;
        ItemStack stack = slot.getItem();
        if (stack == null || stack.isEmpty()) return;

        Minecraft mc = Minecraft.getInstance();
        ObsidianChestSearchManager.searchByItemStack(mc, stack);
        this.onClose();
        cir.setReturnValue(true);
    }

    @Inject(method = "removed", at = @At("HEAD"), remap = false)
    private void obsidian$snapshotContainerOnClose(CallbackInfo ci) {
        ObsidianChestSearchManager.onContainerClose(Minecraft.getInstance());
    }
}
