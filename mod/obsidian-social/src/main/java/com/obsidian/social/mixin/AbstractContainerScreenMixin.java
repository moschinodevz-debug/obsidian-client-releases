package com.obsidian.social.mixin;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.chest.ObsidianChestSearchManager;
import com.obsidian.social.chest.ObsidianChestSearchScreen;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.components.inventory.SlotWidget;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.InventoryMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = AbstractContainerScreen.class, remap = false)
public abstract class AbstractContainerScreenMixin extends Screen {

    @Shadow(remap = false)
    protected int leftPos;

    @Shadow(remap = false)
    protected int topPos;

    @Shadow(remap = false)
    protected int imageWidth;

    @Shadow(remap = false)
    protected int imageHeight;

    @Shadow(remap = false)
    protected AbstractContainerMenu menu;

    protected AbstractContainerScreenMixin(Component title) {
        super(title);
    }

    @Shadow(remap = false)
    protected abstract SlotWidget getHoveredSlot();

    @Unique
    private boolean obsidian$shouldShowSearchBtn() {
        return ObsidianHudConfig.isChestSearchEnabled()
                && this.menu != null
                && !(this.menu instanceof InventoryMenu);
    }

    @Unique
    private int[] obsidian$searchBtnBounds() {
        int size = 20;
        int bx = this.leftPos + this.imageWidth + 4;
        if (bx + size > this.width - 4) {
            bx = Math.max(4, this.leftPos - size - 4);
        }
        int by = Math.max(4, this.topPos);
        return new int[]{bx, by, size};
    }

    @Inject(method = "extractRenderState", at = @At("TAIL"), remap = false)
    private void obsidian$renderChestSearchButton(GuiGraphicsExtractor g, CallbackInfo ci) {
        if (g == null || !obsidian$shouldShowSearchBtn()) return;
        Minecraft mc = this.minecraft != null ? this.minecraft : Minecraft.getInstance();
        if (mc == null) return;

        int[] b = obsidian$searchBtnBounds();
        int bx = b[0];
        int by = b[1];
        int size = b[2];

        double mx = mc.mouseHandler != null ? mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        double my = mc.mouseHandler != null ? mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;
        boolean hovered = mx >= bx && mx <= bx + size && my >= by && my <= by + size;

        int bg = hovered ? 0xF0251C3D : 0xDC10121A;
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, bx, by, size, size, bg);
        g.outline(bx, by, size, size, hovered ? 0xFFFBBF24 : 0x88A855F7);
        ObsidianDynamicIsland.drawIcon(
                g,
                ObsidianDynamicIsland.TEX_SEARCH,
                bx + 4.0f,
                by + 4.0f,
                12.0f,
                hovered ? 0xFFFDE68A : 0xFFE2E8F0
        );

        if (hovered && this.font != null) {
            String tip = "Cerca item nelle casse [G]";
            int tw = this.font.width(tip);
            int padX = 6;
            int tipW = tw + padX * 2;
            int tipH = 16;
            int tx = bx + size + 5;
            if (tx + tipW > this.width - 4) {
                tx = Math.max(4, bx - tipW - 5);
            }
            int ty = by + (size - tipH) / 2;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, ty, tipW, tipH, 0xF20B0D12);
            g.outline(tx, ty, tipW, tipH, 0x99FBBF24);
            g.text(this.font, tip, tx + padX, ty + 4, 0xFFF8FAFC, true);
        }
    }

    @Inject(method = "mouseClicked", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$handleChestSearchButtonClick(MouseButtonEvent event, boolean doubled, CallbackInfoReturnable<Boolean> cir) {
        if (event == null || !event.isLeftMouse() || !obsidian$shouldShowSearchBtn()) return;
        int[] b = obsidian$searchBtnBounds();
        double mx = event.x();
        double my = event.y();
        if (mx < b[0] || mx > b[0] + b[2] || my < b[1] || my > b[1] + b[2]) return;

        Minecraft mc = this.minecraft != null ? this.minecraft : Minecraft.getInstance();
        if (mc != null) {
            try {
                if (mc.getSoundManager() != null) {
                    mc.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK));
                }
            } catch (Throwable ignored) {}
            // Snapshot and index the currently open container right before opening the search screen
            ObsidianChestSearchManager.onContainerClose(mc);
            mc.gui.setScreen(new ObsidianChestSearchScreen());
        }
        cir.setReturnValue(true);
    }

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
