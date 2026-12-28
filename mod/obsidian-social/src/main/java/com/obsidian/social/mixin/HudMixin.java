package com.obsidian.social.mixin;

import com.obsidian.social.ccg.ObsidianCcgWorldRenderer;
import com.obsidian.social.chest.ObsidianChestHighlightRenderer;
import com.obsidian.social.hud.ObsidianFoodMaterialHud;
import com.obsidian.social.hud.ObsidianFreecamController;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.hud.ObsidianHudRenderer;
import com.obsidian.social.hud.ObsidianMinimapRenderer;
import com.obsidian.social.hud.ObsidianPartyVoiceHud;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.schematic.ObsidianSchematicHud;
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

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;

@Mixin(value = Hud.class, remap = false)
public abstract class HudMixin {

    private record CachedSbRow(Component name, Component score, int scoreW) {}

    private Objective obsidian$sbObjective = null;
    private Font obsidian$sbFont = null;
    private long obsidian$sbLastRefreshMs = 0L;
    private Component obsidian$sbTitle = null;
    private int obsidian$sbTitleW = 0;
    private List<CachedSbRow> obsidian$sbRows = Collections.emptyList();
    private int obsidian$sbCardW = 0;
    private int obsidian$sbCardH = 0;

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
        if (g == null || objective == null) return;

        Font font = this.getFont();
        if (font == null) return;

        int padX = 8;
        int padY = 6;
        int rowH = 10;
        long now = System.currentTimeMillis();
        if (objective != obsidian$sbObjective || font != obsidian$sbFont || obsidian$sbTitle == null || (now - obsidian$sbLastRefreshMs) >= 100L) {
            obsidian$sbObjective = objective;
            obsidian$sbFont = font;
            obsidian$sbLastRefreshMs = now;

            Scoreboard sb = objective.getScoreboard();
            NumberFormat numFmt = objective.numberFormatOrDefault(StyledFormat.SIDEBAR_DEFAULT);
            List<PlayerScoreEntry> entries = sb.listPlayerScores(objective).stream()
                    .filter(e -> !e.isHidden())
                    .sorted(Comparator.comparingInt(PlayerScoreEntry::value).reversed()
                            .thenComparing(PlayerScoreEntry::owner, String.CASE_INSENSITIVE_ORDER))
                    .limit(15)
                    .toList();

            Component title = objective.getDisplayName();
            int titleW = font.width(title);
            int maxW = titleW;
            List<CachedSbRow> rows = new ArrayList<>(entries.size());
            int spacerW = font.width(": ");
            for (PlayerScoreEntry e : entries) {
                PlayerTeam team = sb.getPlayersTeam(e.owner());
                Component nameComp = PlayerTeam.formatNameForTeam(team, e.ownerName());
                Component scoreComp = e.formatValue(numFmt);
                int sw = font.width(scoreComp);
                rows.add(new CachedSbRow(nameComp, scoreComp, sw));
                maxW = Math.max(maxW, font.width(nameComp) + (sw > 0 ? spacerW + sw : 0));
            }
            obsidian$sbTitle = title;
            obsidian$sbTitleW = titleW;
            obsidian$sbRows = rows;
            obsidian$sbCardW = maxW + padX * 2;
            obsidian$sbCardH = padY * 2 + 12 + rows.size() * rowH;
        }

        int cardW = obsidian$sbCardW;
        int cardH = obsidian$sbCardH;
        int x = g.guiWidth() - cardW - 6;
        int y = (g.guiHeight() - cardH) / 2;

        if (ObsidianHudConfig.isKawaseBlurEnabled() && ObsidianHudConfig.isKawaseBlurHud()) {
            ObsidianBlurController.drawHudBlurredBackdrop(g, x, y, cardW, cardH, 0xC80B0719);
            g.fill(x + 8, y, x + cardW - 8, y + 1, 0xBBA855F7);
        } else {
            g.fill(x, y, x + cardW, y + cardH, 0x720B0D14);
        }

        g.text(font, obsidian$sbTitle, x + (cardW - obsidian$sbTitleW) / 2, y + padY, 0xFFFFFFFF, true);
        g.fill(x + padX, y + padY + 10, x + cardW - padX, y + padY + 11, 0x30C084FC);

        int ry = y + padY + 13;
        for (CachedSbRow r : obsidian$sbRows) {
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
            ObsidianMinimapRenderer.renderEnlargedOverlay(graphics, mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianWaypointManager.renderHudLabels(graphics, mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianChestHighlightRenderer.renderHudMarkers(graphics, mc);
        } catch (Throwable ignored) {}
        try {
            ObsidianCcgWorldRenderer.renderHudLabels(graphics, mc);
        } catch (Throwable ignored) {}
        try {
            if (!this.isHidden) {
                ObsidianFreecamController.renderHudOverlay(graphics, mc);
                ObsidianDynamicIsland.render(graphics);
            }
        } catch (Throwable ignored) {}
    }
}
