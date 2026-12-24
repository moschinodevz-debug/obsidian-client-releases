package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianBlurController;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.components.PlayerFaceExtractor;
import net.minecraft.client.gui.components.PlayerTabOverlay;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.numbers.NumberFormat;
import net.minecraft.network.chat.numbers.StyledFormat;
import net.minecraft.resources.Identifier;
import net.minecraft.util.FormattedCharSequence;
import net.minecraft.world.level.GameType;
import net.minecraft.world.scores.DisplaySlot;
import net.minecraft.world.scores.Objective;
import net.minecraft.world.scores.ReadOnlyScoreInfo;
import net.minecraft.world.scores.ScoreHolder;
import net.minecraft.world.scores.Scoreboard;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

import java.util.List;

@Mixin(value = PlayerTabOverlay.class, remap = false)
public abstract class PlayerTabOverlayMixin {

    @Shadow(remap = false)
    private Minecraft minecraft;

    @Shadow(remap = false)
    private Component header;

    @Shadow(remap = false)
    private Component footer;

    @Shadow(remap = false)
    public abstract void setVisible(boolean visible);

    @Shadow(remap = false)
    private List<PlayerInfo> getPlayerInfos() { return List.of(); }

    @Shadow(remap = false)
    public abstract Component getNameForDisplay(PlayerInfo playerInfo);

    @Unique
    private static final Identifier OBSIDIAN_LOGO_BLOCK =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/logo_block.png");

    @Unique
    private static long obsidian$tabShownAtMs = 0L;

    @Unique
    private static long obsidian$tabLastSeenMs = 0L;

    @Inject(method = "extractRenderState", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$renderLiquidGlassTabList(GuiGraphicsExtractor g, CallbackInfo ci) {
        if (!ObsidianHudConfig.isLiquidGlassTabListEnabled()) return;
        if (this.minecraft == null || this.minecraft.level == null || this.minecraft.player == null || this.minecraft.font == null) {
            return;
        }

        Scoreboard scoreboard = this.minecraft.level.getScoreboard();
        Objective objective = scoreboard.getDisplayObjective(DisplaySlot.LIST);
        boolean keyDown = this.minecraft.options != null && this.minecraft.options.keyPlayerList.isDown();

        if (!keyDown) {
            this.setVisible(false);
            ci.cancel();
            return;
        }

        this.setVisible(true);
        g.nextStratum();

        List<PlayerInfo> players = this.getPlayerInfos();
        int count = players.size();
        if (count == 0) {
            ci.cancel();
            return;
        }

        // --- Expansion morph timing: the panel literally unfolds straight downward out of the Dynamic Island ---
        long nowMs = System.currentTimeMillis();
        if (nowMs - obsidian$tabLastSeenMs > 280L) {
            obsidian$tabShownAtMs = nowMs;
        }
        obsidian$tabLastSeenMs = nowMs;
        float openRaw = Math.max(0.0f, Math.min(1.0f, (nowMs - obsidian$tabShownAtMs) / 250.0f));
        // Ease-out quart: snappy launch out of the notch, silky settle flush at y = 0.
        float open = 1.0f - (float) Math.pow(1.0f - openRaw, 4.0);
        float contentP = obsidian$smoothstep(0.28f, 0.90f, openRaw);

        Font font = this.minecraft.font;
        int guiW = g.guiWidth();
        int guiH = g.guiHeight();

        // Adaptive columns so the panel always stays on screen without scrolling.
        int maxRows = Math.max(6, Math.min(20, (guiH - 78) / 12));
        int cols = 1;
        int rowsPerCol = count;
        while (rowsPerCol > maxRows) {
            cols++;
            rowsPerCol = (count + cols - 1) / cols;
        }

        boolean showPing = ObsidianHudConfig.isTabNumericPing();
        boolean showHeads = ObsidianHudConfig.isTabRoundedHeads();
        boolean showObsidianBadge = ObsidianHudConfig.isTabObsidianBadge();

        int maxNameW = 76;
        int maxScoreW = 0;
        for (PlayerInfo pi : players) {
            Component rawName = obsidian$rawDisplayName(pi);
            maxNameW = Math.max(maxNameW, font.width(rawName));
            if (objective != null && pi.getProfile() != null) {
                ReadOnlyScoreInfo sInfo = scoreboard.getPlayerScoreInfo(ScoreHolder.fromGameProfile(pi.getProfile()), objective);
                if (sInfo != null) {
                    NumberFormat fmt = objective.numberFormatOrDefault(StyledFormat.PLAYER_LIST_DEFAULT);
                    maxScoreW = Math.max(maxScoreW, font.width(sInfo.formatValue(fmt)) + 6);
                }
            }
        }

        int pingColW = showPing ? 32 : 12;
        int headColW = showHeads ? 14 : 0;
        int iconColW = showObsidianBadge ? 24 : 0;
        int colW = Math.min(228, Math.max(134, headColW + iconColW + maxNameW + maxScoreW + pingColW + 16));
        int colGap = 6;
        int availableGridW = Math.max(160, guiW - 32);
        while (cols > 1 && (cols * colW + (cols - 1) * colGap) > availableGridW && colW > 112) {
            colW--;
        }
        int gridW = cols * colW + (cols - 1) * colGap;

        int maxHeaderW = Math.min(guiW - 40, Math.max(gridW, 180));
        List<FormattedCharSequence> headerLines = this.header != null ? font.split(this.header, maxHeaderW) : List.of();
        List<FormattedCharSequence> footerLines = this.footer != null ? font.split(this.footer, maxHeaderW) : List.of();

        int contentW = gridW;
        for (FormattedCharSequence s : headerLines) contentW = Math.max(contentW, font.width(s));
        for (FormattedCharSequence s : footerLines) contentW = Math.max(contentW, font.width(s));

        // Compact Apple-like metrics anchored flush at y = 0 (unfolds downward out of the Dynamic Island notch).
        int padX = 12;
        int padTop = 10;
        int padBot = 9;
        int topBrandH = 13;
        int rowH = 11;
        int rowGap = 1;
        int headerH = headerLines.isEmpty() ? 0 : (headerLines.size() * 9 + 4);
        int footerH = footerLines.isEmpty() ? 0 : (footerLines.size() * 9 + 5);
        int gridH = rowsPerCol * rowH + Math.max(0, rowsPerCol - 1) * rowGap;

        int winW = Math.min(guiW - 24, contentW + padX * 2);
        int winH = padTop + topBrandH + headerH + gridH + footerH + padBot;
        int winX = (guiW - winW) / 2;
        int winY = 0;

        // Source rect = live Dynamic Island silhouette (flush with the top edge, centered).
        float notchW = Math.max(46.0f, ObsidianDynamicIsland.getIslandWidth());
        float notchH = Math.max(9.5f, ObsidianDynamicIsland.getIslandHeight());

        float rectW = obsidian$lerp(notchW, winW, open);
        float rectH = obsidian$lerp(notchH, winH, open);
        float rectX = guiW * 0.5f - rectW * 0.5f;

        int panelX = Math.round(rectX);
        int panelY = 0;
        int panelW = Math.max(4, Math.round(rectW));
        int panelH = Math.max(4, Math.round(rectH));

        // Unified bezel-merged OLED Dynamic Island silhouette expanding straight downward from y = 0
        ObsidianDynamicIsland.drawBezelMergedNotchSubpixel(g, rectX, rectW, rectH);

        // Hand the currently visible rect to the island so it can retract straight upward on Tab release.
        ObsidianDynamicIsland.captureTabPanel(panelX, 0, panelW, panelH);

        if (contentP <= 0.01f) {
            ci.cancel();
            return;
        }

        int ca = Math.max(0, Math.min(255, Math.round(contentP * 255.0f)));
        int contentShift = Math.round(-10.0f * (1.0f - contentP));

        g.enableScissor(Math.max(0, panelX + 3), 0, Math.min(guiW, panelX + panelW - 3), Math.max(2, panelH - 3));
        g.pose().pushMatrix();
        g.pose().translate(0.0f, contentShift);

        int y = winY + padTop;
        // Top Obsidian Client header bar inside expanded Dynamic Island Tab List
        ObsidianThemeRenderer.renderLogoIcon(g, winX + padX, y, 10);
        g.text(font, "OBSIDIAN CLIENT", winX + padX + 14, y + 1,
                obsidian$fade(0xFFE9D5FF, ca), true);
        String onlineTxt = count + " ONLINE";
        g.text(font, onlineTxt, winX + winW - padX - font.width(onlineTxt), y + 1,
                obsidian$fade(0xFF34D399, ca), true);
        y += topBrandH;
        g.fill(winX + padX, y - 3, winX + winW - padX, y - 2, obsidian$fade(0x66A855F7, ca));

        // Optional Server Header
        if (!headerLines.isEmpty()) {
            for (FormattedCharSequence line : headerLines) {
                int lw = font.width(line);
                g.text(font, line, winX + (winW - lw) / 2, y, obsidian$fade(0xFFF1F5F9, ca), true);
                y += 9;
            }
            y += 4;
        }

        // Player Columns Grid
        int gridLeft = winX + (winW - gridW) / 2;
        for (int idx = 0; idx < count; idx++) {
            int col = idx / rowsPerCol;
            int row = idx % rowsPerCol;
            int rx = gridLeft + col * (colW + colGap);
            int ry = y + row * (rowH + rowGap);

            PlayerInfo pi = players.get(idx);
            String rawUsername = pi.getProfile() != null ? pi.getProfile().name() : "";
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(rawUsername);
            boolean isObsidian = peer != null;

            // Slim glass row (gentle purple sheen for Obsidian users, neutral elsewhere).
            int rowBg = isObsidian ? 0x552B1454 : 0x2E141026;
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, rx, ry, colW, rowH, obsidian$fade(rowBg, ca));
            if (isObsidian) {
                g.fill(rx + 1, ry + 2, rx + 2, ry + rowH - 2, obsidian$fade(0xDDA855F7, ca));
            }

            int cx = rx + 4;
            // Framed/rounded player skin head
            if (showHeads) {
                g.fill(cx - 1, ry + 1, cx + 9, ry + rowH - 1,
                        obsidian$fade(isObsidian ? 0x88A855F7 : 0x44FFFFFF, ca));
                PlayerFaceExtractor.extractRenderState(g, pi.getSkin(), cx, ry + 1, 8);
                cx += 12;
            }

            // Official Obsidian Client solo-block emblem
            if (isObsidian && showObsidianBadge) {
                int tint = 0xFF000000 | ObsidianSocialClient.resolveNametagIconRgb(peer.logoColor);
                g.blit(GuiPipeline.TEXTURED, OBSIDIAN_LOGO_BLOCK, cx, ry + 1, 0f, 0f, 8, 8, 8, 8, 8, 8,
                        obsidian$fade(tint, ca));
                cx += 10;
            }

            // Player Display Name + custom equipped badge icon (e.g. Ghost, Crown, Sword)
            Component displayName = obsidian$rawDisplayName(pi);
            Identifier badgeTex = (isObsidian && showObsidianBadge) ? ObsidianSocialClient.resolveBadgeTexture(peer.badgeId) : null;
            int badgeReserve = badgeTex != null ? 11 : 0;
            int nameColor = pi.getGameMode() == GameType.SPECTATOR ? 0x90FFFFFF : 0xFFFFFFFF;
            int availNameW = Math.max(24, (rx + colW - pingColW - maxScoreW - 6 - badgeReserve) - cx);
            int drawnNameW = Math.min(availNameW, font.width(displayName));
            if (font.width(displayName) > availNameW) {
                g.enableScissor(cx, ry, cx + availNameW, ry + rowH);
                g.text(font, displayName, cx, ry + 2, obsidian$fade(nameColor, ca), true);
                g.disableScissor();
            } else {
                g.text(font, displayName, cx, ry + 2, obsidian$fade(nameColor, ca), true);
            }
            if (badgeTex != null) {
                int bx = cx + drawnNameW + 3;
                g.blit(GuiPipeline.TEXTURED, badgeTex, bx, ry + 1, 0f, 0f, 8, 8, 8, 8, 8, 8,
                        obsidian$fade(0xFFFFFFFF, ca));
            }

            // Optional Objective Score
            if (objective != null && pi.getProfile() != null && pi.getGameMode() != GameType.SPECTATOR) {
                ReadOnlyScoreInfo sInfo = scoreboard.getPlayerScoreInfo(ScoreHolder.fromGameProfile(pi.getProfile()), objective);
                if (sInfo != null) {
                    NumberFormat fmt = objective.numberFormatOrDefault(StyledFormat.PLAYER_LIST_DEFAULT);
                    Component scoreComp = sInfo.formatValue(fmt);
                    int sw = font.width(scoreComp);
                    g.text(font, scoreComp, rx + colW - pingColW - sw - 5, ry + 2,
                            obsidian$fade(0xFFFDE047, ca), true);
                }
            }

            // Colored Numeric Ping Pill ("24ms")
            int latency = pi.getLatency();
            if (showPing) {
                String pTxt = latency > 0 ? (latency + "ms") : "--";
                int pColor = latency <= 0 ? 0xFF94A3B8
                        : (latency < 65 ? 0xFF10B981
                        : (latency < 125 ? 0xFF34D399
                        : (latency < 200 ? 0xFFFBBF24 : 0xFFF87171)));
                int pw = font.width(pTxt) + 6;
                int px = rx + colW - pw - 3;
                g.fill(px, ry + 1, px + pw, ry + rowH - 1, obsidian$fade(0x40000000, ca));
                g.text(font, pTxt, px + 3, ry + 2, obsidian$fade(pColor, ca), false);
            }
        }

        // Optional Server Footer
        if (!footerLines.isEmpty()) {
            int fy = y + gridH + 4;
            g.fill(winX + padX, fy - 3, winX + winW - padX, fy - 2, obsidian$fade(0x26FFFFFF, ca));
            for (FormattedCharSequence line : footerLines) {
                int lw = font.width(line);
                g.text(font, line, winX + (winW - lw) / 2, fy, obsidian$fade(0xFFCBD5E1, ca), true);
                fy += 9;
            }
        }

        g.pose().popMatrix();
        g.disableScissor();
        ci.cancel();
    }

    @Unique
    private static float obsidian$lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }

    @Unique
    private static float obsidian$smoothstep(float edge0, float edge1, float x) {
        float t = Math.max(0.0f, Math.min(1.0f, (x - edge0) / Math.max(0.0001f, edge1 - edge0)));
        return t * t * (3.0f - 2.0f * t);
    }

    @Unique
    private static int obsidian$fade(int argb, int alpha255) {
        int srcAlpha = (argb >>> 24) & 0xFF;
        int alpha = Math.max(0, Math.min(255, (srcAlpha * alpha255) / 255));
        return (alpha << 24) | (argb & 0x00FFFFFF);
    }

    @Unique
    private Component obsidian$rawDisplayName(PlayerInfo info) {
        if (info.getTabListDisplayName() != null) {
            return info.getTabListDisplayName();
        }
        String name = info.getProfile() != null ? info.getProfile().name() : "";
        return net.minecraft.world.scores.PlayerTeam.formatNameForTeam(info.getTeam(), Component.literal(name));
    }

    @Inject(method = "getNameForDisplay", at = @At("RETURN"), cancellable = true, remap = false)
    private void obsidian$reserveTabIconSpace(PlayerInfo playerInfo, CallbackInfoReturnable<Component> cir) {
        if (ObsidianHudConfig.isLiquidGlassTabListEnabled()) return;
        if (playerInfo == null || playerInfo.getProfile() == null) return;
        String name = playerInfo.getProfile().name();
        if (name == null) return;
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
        if (peer == null) return;

        Component original = cir.getReturnValue();
        if (original == null) return;

        boolean hasBadge = ObsidianSocialClient.resolveBadgeTexture(peer.badgeId) != null;
        var updated = Component.literal(hasBadge ? "     " : "   ").append(original);
        cir.setReturnValue(updated);
    }

    @Inject(method = "extractPingIcon", at = @At("HEAD"), remap = false)
    private void obsidian$renderTabBlockIcon(
            GuiGraphicsExtractor g,
            int slotWidth,
            int slotLeft,
            int y,
            PlayerInfo playerInfo,
            CallbackInfo ci
    ) {
        if (ObsidianHudConfig.isLiquidGlassTabListEnabled()) return;
        if (g == null || playerInfo == null || playerInfo.getProfile() == null) return;
        String name = playerInfo.getProfile().name();
        if (name == null) return;
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(name);
        if (peer == null) return;

        boolean hasFace = this.minecraft != null
                && this.minecraft.getConnection() != null
                && this.minecraft.getConnection().onlineMode();
        int textStartX = slotLeft + (hasFace ? 9 : 0);
        int iconX = textStartX + 1;
        int tintArgb = 0xFF000000 | ObsidianSocialClient.resolveNametagIconRgb(peer.logoColor);

        g.blit(GuiPipeline.TEXTURED, OBSIDIAN_LOGO_BLOCK, iconX, y, 0.0f, 0.0f, 8, 8, 8, 8, 8, 8, tintArgb);
        Identifier badgeTex = ObsidianSocialClient.resolveBadgeTexture(peer.badgeId);
        if (badgeTex != null) {
            g.blit(GuiPipeline.TEXTURED, badgeTex, iconX + 10, y, 0.0f, 0.0f, 8, 8, 8, 8, 8, 8, 0xFFFFFFFF);
        }
    }
}
