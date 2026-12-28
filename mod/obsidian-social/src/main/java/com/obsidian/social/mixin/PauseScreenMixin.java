package com.obsidian.social.mixin;

import com.obsidian.social.ccg.ObsidianCcgScreen;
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

import java.util.ArrayList;
import java.util.List;

@Mixin(PauseScreen.class)
public abstract class PauseScreenMixin extends Screen {

    private record DockItem(String label, int color, int weight, Runnable action) {}

    protected PauseScreenMixin(Component title) {
        super(title);
    }

    @Inject(method = "init", at = @At("TAIL"), remap = false)
    private void obsidian$addHudButtonToPauseMenu(CallbackInfo ci) {
        Minecraft mc = Minecraft.getInstance();
        boolean inSingleplayer = mc != null && mc.getSingleplayerServer() != null;
        String activeCode = ObsidianFriendsScreen.getActiveRoomCode();
        boolean hosting = activeCode != null && !activeCode.isBlank();
        Screen self = (Screen) (Object) this;

        List<DockItem> items = new ArrayList<>(6);
        items.add(new DockItem("OPTIONS", 0xC084FC, 72,
                () -> mc.gui.setScreen(new ObsidianOptionsScreen(self))));
        items.add(new DockItem("LOCKER (L)", 0xE879F9, 80,
                () -> mc.gui.setScreen(new ObsidianLockerScreen(self))));
        items.add(new DockItem("FIGURINE (Y)", 0xFDE047, 88,
                () -> mc.gui.setScreen(new ObsidianCcgScreen(self))));
        items.add(new DockItem("HUD (RShift)", 0xF3E8FF, 82,
                () -> mc.gui.setScreen(new ObsidianHudEditorScreen(self))));
        if (inSingleplayer) {
            items.add(new DockItem(
                    hosting ? "STOP (" + activeCode + ")" : "HOST MONDO",
                    hosting ? 0xFDA4AF : 0x6EE7B7,
                    hosting ? 104 : 88,
                    () -> ObsidianFriendsScreen.startOrStopWorldHost(mc, () -> {
                        if (mc.gui.screen() == self) {
                            mc.gui.setScreen(new PauseScreen(true));
                        }
                    })
            ));
        }
        items.add(new DockItem("AMICI (O)", 0xE9D5FF, 76,
                () -> mc.gui.setScreen(new ObsidianFriendsScreen(self))));

        // Ensure every pill stays >= 58px so AbstractButtonMixin always draws matching SDF pills
        final int gap = 4;
        final int rowH = 20;
        if (this.width >= 510) {
            int maxTotal = Math.max(300, this.width - 16);
            int sumW = 0;
            for (DockItem d : items) sumW += d.weight;
            int avail = maxTotal - gap * (items.size() - 1);
            double scale = sumW > avail ? (avail / (double) sumW) : 1.0;

            int[] widths = new int[items.size()];
            int totalW = gap * (items.size() - 1);
            for (int i = 0; i < items.size(); i++) {
                widths[i] = Math.max(58, (int) Math.round(items.get(i).weight * scale));
                totalW += widths[i];
            }
            int curX = (this.width - totalW) / 2;
            int btnY = 10;
            for (int i = 0; i < items.size(); i++) {
                DockItem d = items.get(i);
                this.addRenderableWidget(
                        Button.builder(Component.literal(d.label).withColor(d.color), btn -> d.action.run())
                                .bounds(curX, btnY, widths[i], rowH)
                                .build()
                );
                curX += widths[i] + gap;
            }
        } else {
            // Compact window: wrap cleanly into 2 centered Liquid Glass pill rows well above vanilla PauseScreen buttons
            int split = 3;
            List<DockItem> row1 = items.subList(0, Math.min(split, items.size()));
            List<DockItem> row2 = items.size() > split ? items.subList(split, items.size()) : List.of();
            layoutCenteredRow(row1, 6, rowH, gap);
            if (!row2.isEmpty()) {
                layoutCenteredRow(row2, 29, rowH, gap);
            }
        }
    }

    private void layoutCenteredRow(List<DockItem> row, int y, int h, int gap) {
        int maxTotal = Math.max(200, this.width - 16);
        int sumW = 0;
        for (DockItem d : row) sumW += Math.max(66, d.weight + 8);
        int avail = maxTotal - gap * (row.size() - 1);
        double scale = sumW > avail ? (avail / (double) sumW) : 1.0;

        int[] widths = new int[row.size()];
        int totalW = gap * (row.size() - 1);
        for (int i = 0; i < row.size(); i++) {
            widths[i] = Math.max(58, (int) Math.round(Math.max(66, row.get(i).weight + 8) * scale));
            totalW += widths[i];
        }
        int curX = (this.width - totalW) / 2;
        for (int i = 0; i < row.size(); i++) {
            DockItem d = row.get(i);
            this.addRenderableWidget(
                    Button.builder(Component.literal(d.label).withColor(d.color), btn -> d.action.run())
                            .bounds(curX, y, widths[i], h)
                            .build()
            );
            curX += widths[i] + gap;
        }
    }
}
