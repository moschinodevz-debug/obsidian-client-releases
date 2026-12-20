package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.cosmetics.ObsidianWorldFxRenderer;
import com.obsidian.social.emote.ObsidianEmoteController;
import com.obsidian.social.hud.ObsidianFoodMaterialHud;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianHudRenderer;
import com.obsidian.social.hud.ObsidianPartyVoiceHud;
import com.obsidian.social.schematic.ObsidianSchematicHud;
import com.obsidian.social.schematic.ObsidianSchematicManager;
import com.obsidian.social.voice.ObsidianPartyManager;
import com.obsidian.social.voice.ObsidianVoiceEngine;
import com.obsidian.social.ui.ObsidianBlurController;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.Hud;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.numbers.NumberFormat;
import net.minecraft.network.chat.numbers.StyledFormat;
import net.minecraft.world.scores.Objective;
import net.minecraft.world.scores.PlayerScoreEntry;
import net.minecraft.world.scores.PlayerTeam;
import net.minecraft.world.scores.Scoreboard;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.Comparator;
import java.util.List;

@Mixin(value = Hud.class, remap = false)
public abstract class HudMixin {

    @Shadow(remap = false)
    private boolean isHidden;

    @Shadow(remap = false)
    public abstract Font getFont();

    @Inject(method = "extractRenderState", at = @At("HEAD"), remap = false)
    private void obsidian$beginHudBlurFrame(GuiGraphicsExtractor graphics, CallbackInfo ci) {
        ObsidianBlurController.onHudFrameStart();
    }

    @Inject(method = "displayScoreboardSidebar", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$renderLiquidGlassScoreboard(GuiGraphicsExtractor g, Objective objective, CallbackInfo ci) {
        if (!ObsidianHudConfig.isKawaseBlurEnabled() || !ObsidianHudConfig.isKawaseBlurHud()) return;
        if (g == null || objective == null) return;

        Font font = this.getFont();
        if (font == null) return;

        Scoreboard sb = objective.getScoreboard();
        NumberFormat numFmt = objective.numberFormatOrDefault(StyledFormat.SIDEBAR_DEFAULT);
        List<PlayerScoreEntry> entries = sb.listPlayerScores(objective).stream()
                .filter(e -> !e.isHidden())
                .sorted(Comparator.comparingInt(PlayerScoreEntry::value).reversed()
                        .thenComparing(PlayerScoreEntry::owner, String.CASE_INSENSITIVE_ORDER))
                .limit(15)
                .toList();

        Component title = objective.getDisplayName();
        int maxW = font.width(title);
        record Row(Component name, Component score, int scoreW) {}
        List<Row> rows = new java.util.ArrayList<>(entries.size());
        int spacerW = font.width(": ");
        for (PlayerScoreEntry e : entries) {
            PlayerTeam team = sb.getPlayersTeam(e.owner());
            Component nameComp = PlayerTeam.formatNameForTeam(team, e.ownerName());
            Component scoreComp = e.formatValue(numFmt);
            int sw = font.width(scoreComp);
            rows.add(new Row(nameComp, scoreComp, sw));
            maxW = Math.max(maxW, font.width(nameComp) + (sw > 0 ? spacerW + sw : 0));
        }

        int padX = 8;
        int padY = 6;
        int rowH = 10;
        int cardW = maxW + padX * 2;
        int cardH = padY * 2 + 12 + rows.size() * rowH;
        int x = g.guiWidth() - cardW - 6;
        int y = (g.guiHeight() - cardH) / 2;

        ObsidianBlurController.drawHudBlurredBackdrop(g, x, y, cardW, cardH, 0xC80B0719);
        g.fill(x + 8, y, x + cardW - 8, y + 1, 0xBBA855F7);

        int titleW = font.width(title);
        g.text(font, title, x + (cardW - titleW) / 2, y + padY, 0xFFFFFFFF, true);
        g.fill(x + padX, y + padY + 10, x + cardW - padX, y + padY + 11, 0x30C084FC);

        int ry = y + padY + 13;
        for (Row r : rows) {
            g.text(font, r.name(), x + padX, ry, 0xFFF1F5F9, true);
            if (r.scoreW() > 0) {
                g.text(font, r.score(), x + cardW - padX - r.scoreW(), ry, 0xFFF87171, true);
            }
            ry += rowH;
        }
        ci.cancel();
    }

    @Inject(method = "extractDebugOverlay", at = @At("RETURN"), remap = false)
    private void obsidian$renderLunarHud(GuiGraphicsExtractor graphics, CallbackInfo ci) {
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.level == null || mc.player == null) return;
        try {
            ObsidianHudRenderer.renderHud(graphics);
        } catch (Throwable ignored) {}
        try {
            ObsidianFoodMaterialHud.render(graphics);
        } catch (Throwable ignored) {}
        try {
            ObsidianPartyVoiceHud.render(graphics);
        } catch (Throwable ignored) {}
        try {
            ObsidianSchematicHud.render(graphics);
        } catch (Throwable ignored) {}
        try {
            if (!this.isHidden) {
                ObsidianDynamicIsland.render(graphics);
            }
        } catch (Throwable ignored) {}
        try {
            ObsidianSocialClient.tickAutoSkinsRestorer();
            ObsidianEmoteController.tick();
            ObsidianWorldFxRenderer.tick();
            ObsidianVoiceEngine.tick();
            ObsidianPartyManager.tick(mc);
            ObsidianSchematicManager.tick(mc);
            com.obsidian.social.ui.ObsidianHostWorldSaver.tick(mc);
        } catch (Throwable ignored) {}
    }
}
