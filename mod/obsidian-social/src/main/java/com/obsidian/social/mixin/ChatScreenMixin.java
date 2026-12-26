package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.hud.ObsidianWaypointScreen;
import com.obsidian.social.ui.ObsidianChatController;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.ChatScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvents;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(value = ChatScreen.class, remap = false)
public abstract class ChatScreenMixin extends Screen {

    @Shadow(remap = false)
    protected EditBox input;

    protected ChatScreenMixin(Component title) {
        super(title);
    }

    @Unique
    private int[][] obsidian$quickBarBounds() {
        int h = 15;
        int y = this.height - 32;
        int wWp = 68;
        int wSend = 72;
        int wCopy = 72;
        int gap = 4;
        int xWp = this.width - 6 - wWp;
        int xSend = xWp - gap - wSend;
        int xCopy = xSend - gap - wCopy;
        return new int[][]{
                {xCopy, y, wCopy, h},
                {xSend, y, wSend, h},
                {xWp, y, wWp, h}
        };
    }

    @Unique
    private void obsidian$playClick(Minecraft mc) {
        try {
            if (mc != null && mc.getSoundManager() != null) {
                mc.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK));
            }
        } catch (Throwable ignored) {}
    }

    @Inject(method = "extractRenderState", at = @At("TAIL"), remap = false)
    private void obsidian$renderCoordQuickBar(GuiGraphicsExtractor g, CallbackInfo ci) {
        if (g == null || this.font == null) return;
        Minecraft mc = this.minecraft != null ? this.minecraft : Minecraft.getInstance();
        if (mc == null || mc.player == null) return;

        double mx = mc.mouseHandler != null ? mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        double my = mc.mouseHandler != null ? mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        int[][] bounds = obsidian$quickBarBounds();
        String[] labels = {"Copia Coords", "Invia Coords", "+ Waypoint"};
        Identifier[] icons = {
                ObsidianDynamicIsland.TEX_COPY,
                ObsidianDynamicIsland.TEX_SEND,
                ObsidianDynamicIsland.TEX_PIN
        };
        int[] bgs = {0xDD0E2A3A, 0xDD261742, 0xDD124729};
        int[] fgs = {0xFF7DD3FC, 0xFFD8B4FE, 0xFF6EE7B7};
        int[] borders = {0x6638BDF8, 0x66A855F7, 0x6622C55E};

        for (int i = 0; i < 3; i++) {
            int x = bounds[i][0], y = bounds[i][1], w = bounds[i][2], h = bounds[i][3];
            boolean hovered = mx >= x && mx <= x + w && my >= y && my <= y + h;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, x, y, w, h, hovered ? (bgs[i] | 0xFF000000) : bgs[i]);
            g.outline(x, y, w, h, hovered ? fgs[i] : borders[i]);
            ObsidianDynamicIsland.drawIcon(g, icons[i], x + 5.0f, y + 3.5f, 8.0f, fgs[i]);
            g.text(this.font, labels[i], x + 15, y + 4, hovered ? 0xFFFFFFFF : fgs[i], false);
        }
    }

    @Inject(method = "mouseClicked", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$handleCoordActionsHead(MouseButtonEvent event, boolean doubleClick, CallbackInfoReturnable<Boolean> cir) {
        if (event == null || !event.isLeftMouse()) return;
        Minecraft mc = this.minecraft != null ? this.minecraft : Minecraft.getInstance();
        if (mc == null) return;

        double mx = event.x();
        double my = event.y();

        // 1) Check bottom-right chat quick-action bar
        if (mc.player != null) {
            int px = (int) Math.floor(mc.player.getX());
            int py = (int) Math.floor(mc.player.getY());
            int pz = (int) Math.floor(mc.player.getZ());
            int[][] bounds = obsidian$quickBarBounds();
            for (int i = 0; i < 3; i++) {
                int x = bounds[i][0], y = bounds[i][1], w = bounds[i][2], h = bounds[i][3];
                if (mx >= x && mx <= x + w && my >= y && my <= y + h) {
                    obsidian$playClick(mc);
                    if (i == 0) {
                        ObsidianWaypointManager.copyCoordsToClipboard(mc, "Posizione", px, py, pz);
                    } else if (i == 1) {
                        String dim = ObsidianWaypointManager.getCurrentDimension(mc).replace("minecraft:", "").replace('_', ' ');
                        String text = "X: " + px + ", Y: " + py + ", Z: " + pz + " (" + dim + ")";
                        if (event.hasShiftDown() && this.input != null) {
                            this.input.setValue(text);
                            this.input.setCursorPosition(text.length());
                        } else {
                            ObsidianWaypointManager.shareWaypointInChat(mc, "Posizione", px, py, pz);
                            this.onClose();
                        }
                    } else {
                        mc.gui.setScreen(new ObsidianWaypointScreen(null, px, py, pz));
                    }
                    cir.setReturnValue(true);
                    return;
                }
            }
        }

        // 2) Check inline [Copia] / [+ WP] pills on chat lines containing coordinates
        ObsidianChatController.ActionHitbox action = ObsidianChatController.findActionAt(mx, my);
        if (action != null) {
            obsidian$playClick(mc);
            if (action.kind == ObsidianChatController.ActionKind.COPY_COORDS) {
                ObsidianWaypointManager.copyCoordsToClipboard(mc, action.label, action.x, action.y, action.z);
            } else {
                ObsidianWaypointManager.addWaypoint(mc, action.label, action.x, action.y, action.z, 0x38BDF8, false);
                ObsidianDynamicIsland.pushQuickNotice(
                        "WAYPOINT CREATO",
                        action.label + " (" + action.x + ", " + action.y + ", " + action.z + ")",
                        0x10B981,
                        2800L
                );
            }
            cir.setReturnValue(true);
        }
    }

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
