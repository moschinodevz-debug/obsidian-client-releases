package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianBlurController;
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
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/logo_nametag.png");

    @Inject(method = "extractRenderState", at = @At("HEAD"), cancellable = true, remap = false)
    private void obsidian$renderLiquidGlassTabList(GuiGraphicsExtractor g, CallbackInfo ci) {
        if (!ObsidianHudConfig.isLiquidGlassTabListEnabled()) return;
        if (this.minecraft == null || this.minecraft.level == null || this.minecraft.player == null || this.minecraft.font == null) {
            return;
        }

        Scoreboard scoreboard = this.minecraft.level.getScoreboard();
        Objective objective = scoreboard.getDisplayObjective(DisplaySlot.LIST);
        boolean keyDown = this.minecraft.options != null && this.minecraft.options.keyPlayerList.isDown();
        int onlineListed = this.minecraft.player.connection != null
                ? this.minecraft.player.connection.getListedOnlinePlayers().size()
                : 0;

        if (!keyDown || (this.minecraft.isLocalServer() && onlineListed <= 1 && objective == null)) {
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

        Font font = this.minecraft.font;
        int guiW = g.guiWidth();
        int cols = 1;
        int rowsPerCol = count;
        while (rowsPerCol > 20) {
            cols++;
            rowsPerCol = (count + cols - 1) / cols;
        }

        boolean showPing = ObsidianHudConfig.isTabNumericPing();
        boolean showHeads = ObsidianHudConfig.isTabRoundedHeads();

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
        int iconColW = 12;
        int colW = Math.min(220, Math.max(128, headColW + iconColW + maxNameW + maxScoreW + pingColW + 16));
        int colGap = 6;
        int gridW = cols * colW + (cols - 1) * colGap;

        int maxHeaderW = Math.min(guiW - 40, Math.max(gridW, 180));
        List<FormattedCharSequence> headerLines = this.header != null ? font.split(this.header, maxHeaderW) : List.of();
        List<FormattedCharSequence> footerLines = this.footer != null ? font.split(this.footer, maxHeaderW) : List.of();

        int contentW = gridW;
        for (FormattedCharSequence s : headerLines) contentW = Math.max(contentW, font.width(s));
        for (FormattedCharSequence s : footerLines) contentW = Math.max(contentW, font.width(s));

        int padX = 10;
        int padY = 8;
        int topBrandH = 14;
        int rowH = 13;
        int headerH = headerLines.isEmpty() ? 0 : (headerLines.size() * 9 + 5);
        int footerH = footerLines.isEmpty() ? 0 : (footerLines.size() * 9 + 6);
        int gridH = rowsPerCol * rowH + Math.max(0, rowsPerCol - 1) * 2;

        int winW = Math.min(guiW - 16, contentW + padX * 2);
        int winH = padY * 2 + topBrandH + headerH + gridH + footerH;
        int winX = (guiW - winW) / 2;
        int winY = 30; // Leaves room cleanly below Obsidian Dynamic Island

        // Kawase-blurred rounded Liquid Glass Tab Window
        ObsidianBlurController.drawHudBlurredBackdrop(g, winX, winY, winW, winH, 0xDF0B071A);
        g.fill(winX + 10, winY, winX + winW - 10, winY + 1, 0xCCA855F7);

        int y = winY + padY;
        // Top Obsidian Client header bar inside Tab List
        ObsidianThemeRenderer.renderLogoIcon(g, winX + padX, y, 10);
        g.text(font, "OBSIDIAN CLIENT", winX + padX + 14, y + 1, 0xFFE9D5FF, true);
        String onlineTxt = count + " ONLINE";
        g.text(font, onlineTxt, winX + winW - padX - font.width(onlineTxt), y + 1, 0xFF34D399, true);
        y += topBrandH;
        g.fill(winX + padX, y - 3, winX + winW - padX, y - 2, 0x2EFFFFFF);

        // Optional Server Header
        if (!headerLines.isEmpty()) {
            for (FormattedCharSequence line : headerLines) {
                int lw = font.width(line);
                g.text(font, line, winX + (winW - lw) / 2, y, 0xFFF1F5F9, true);
                y += 9;
            }
            y += 5;
        }

        // Player Columns Grid
        int gridLeft = winX + (winW - gridW) / 2;
        for (int idx = 0; idx < count; idx++) {
            int col = idx / rowsPerCol;
            int row = idx % rowsPerCol;
            int rx = gridLeft + col * (colW + colGap);
            int ry = y + row * (rowH + 2);

            PlayerInfo pi = players.get(idx);
            String rawUsername = pi.getProfile() != null ? pi.getProfile().name() : "";
            ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.getPeer(rawUsername);
            boolean isObsidian = peer != null;

            // Rounded row glass pill (highlighted purple sheen for Obsidian users!)
            int rowBg = isObsidian ? 0x622B1454 : 0x3C141026;
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, rx, ry, colW, rowH, rowBg);
            if (isObsidian) {
                g.fill(rx + 1, ry + 2, rx + 2, ry + rowH - 2, 0xDDA855F7);
            }

            int cx = rx + 4;
            // Framed/rounded player skin head
            if (showHeads) {
                g.fill(cx - 1, ry + 2, cx + 9, ry + 11, isObsidian ? 0x88A855F7 : 0x55FFFFFF);
                PlayerFaceExtractor.extractRenderState(g, pi.getSkin(), cx, ry + 2, 8);
                cx += 12;
            }

            // Obsidian Client block emblem
            if (isObsidian) {
                int tint = 0xFF000000 | ObsidianSocialClient.resolveLogoTintRgb(peer.logoColor);
                g.blit(GuiPipeline.TEXTURED, OBSIDIAN_LOGO_BLOCK, cx, ry + 2, 0f, 0f, 8, 8, 8, 8, 8, 8, tint);
                cx += 10;
            }

            // Player Display Name
            Component displayName = obsidian$rawDisplayName(pi);
            int nameColor = pi.getGameMode() == GameType.SPECTATOR ? 0x90FFFFFF : 0xFFFFFFFF;
            int availNameW = Math.max(24, (rx + colW - pingColW - maxScoreW - 6) - cx);
            if (font.width(displayName) > availNameW) {
                g.enableScissor(cx, ry, cx + availNameW, ry + rowH);
                g.text(font, displayName, cx, ry + 3, nameColor, true);
                g.disableScissor();
            } else {
                g.text(font, displayName, cx, ry + 3, nameColor, true);
                // Optional Obsidian badge right next to name
                if (isObsidian && !"clean".equalsIgnoreCase(peer.nametagStyle) && peer.badgeId != null && !peer.badgeId.isBlank()) {
                    int bx = cx + font.width(displayName) + 3;
                    if (bx + 9 < rx + colW - pingColW - maxScoreW) {
                        Identifier bTex = Identifier.fromNamespaceAndPath("obsidian_social", "textures/badges/" + peer.badgeId + ".png");
                        g.blit(GuiPipeline.TEXTURED, bTex, bx, ry + 2, 0f, 0f, 8, 8, 8, 8, 8, 8, 0xFFFFFFFF);
                    }
                }
            }

            // Optional Objective Score
            if (objective != null && pi.getProfile() != null && pi.getGameMode() != GameType.SPECTATOR) {
                ReadOnlyScoreInfo sInfo = scoreboard.getPlayerScoreInfo(ScoreHolder.fromGameProfile(pi.getProfile()), objective);
                if (sInfo != null) {
                    NumberFormat fmt = objective.numberFormatOrDefault(StyledFormat.PLAYER_LIST_DEFAULT);
                    Component scoreComp = sInfo.formatValue(fmt);
                    int sw = font.width(scoreComp);
                    g.text(font, scoreComp, rx + colW - pingColW - sw - 5, ry + 3, 0xFFFDE047, true);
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
                g.fill(px, ry + 2, px + pw, ry + rowH - 2, 0x45000000);
                g.text(font, pTxt, px + 3, ry + 3, pColor, false);
            }
        }

        // Optional Server Footer
        if (!footerLines.isEmpty()) {
            int fy = y + gridH + 5;
            g.fill(winX + padX, fy - 3, winX + winW - padX, fy - 2, 0x26FFFFFF);
            for (FormattedCharSequence line : footerLines) {
                int lw = font.width(line);
                g.text(font, line, winX + (winW - lw) / 2, fy, 0xFFCBD5E1, true);
                fy += 9;
            }
        }

        ci.cancel();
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

        var updated = Component.literal("   ").append(original);
        if (!"clean".equalsIgnoreCase(peer.nametagStyle) && peer.badgeId != null && !peer.badgeId.isBlank()) {
            updated = updated.append(Component.literal("   "));
        }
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
        int tintArgb = 0xFF000000 | ObsidianSocialClient.resolveLogoTintRgb(peer.logoColor);

        g.blit(GuiPipeline.TEXTURED, OBSIDIAN_LOGO_BLOCK, iconX, y, 0.0f, 0.0f, 8, 8, 8, 8, 8, 8, tintArgb);

        if (!"clean".equalsIgnoreCase(peer.nametagStyle)
                && peer.badgeId != null
                && !peer.badgeId.isBlank()
                && this.minecraft != null
                && this.minecraft.font != null) {
            Component displayName = this.getNameForDisplay(playerInfo);
            int fullTextW = displayName != null ? this.minecraft.font.width(displayName) : 48;
            int maxBadgeX = slotLeft + slotWidth - 20;
            int badgeX = Math.min(maxBadgeX, textStartX + fullTextW - 9);
            if (badgeX > iconX + 10) {
                Identifier badgeTex = Identifier.fromNamespaceAndPath(
                        "obsidian_social",
                        "textures/badges/" + peer.badgeId + ".png"
                );
                g.blit(GuiPipeline.TEXTURED, badgeTex, badgeX, y, 0.0f, 0.0f, 8, 8, 8, 8, 8, 8, 0xFFFFFFFF);
            }
        }
    }
}
