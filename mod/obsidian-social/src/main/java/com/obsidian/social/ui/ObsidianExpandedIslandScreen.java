package com.obsidian.social.ui;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Interactive iPhone-style Expanded Dynamic Island (hotkey I).
 *
 * <p>Features authentic iOS spring expand & close retraction physics, crisp
 * 9-slice OLED squircle corners with non-stretched concave top bezel ears,
 * staggered content reveal, sliding segmented tab indicator, cursor hover glow,
 * tactile press bounce, live music album glow & spectrum + controls, real-time
 * rounded DM chat bubbles, and 1-click World Host Invites & Friend Requests.</p>
 */
public class ObsidianExpandedIslandScreen extends Screen {

    private enum Tab { DM, INVITES }

    private record ClickZone(String key, float x0, float y0, float x1, float y1, Runnable action) {
        boolean hit(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private static final float EXPANDED_W = 324.0f;
    private static final float EXPANDED_H = 212.0f;

    private Tab activeTab = Tab.DM;
    private String selectedFriend = "";
    private EditBox replyBox;

    // Harmonic spring physics (open elastic bounce & smooth retraction on close)
    private float curW;
    private float curH;
    private float velW = 0.0f;
    private float velH = 0.0f;
    private boolean closing = false;
    private long lastFrameNs = 0L;
    private long lastBgRefreshMs = 0L;

    // Interactive micro-animation states
    private float tabSlide = 0.0f; // 0.0 = DM, 1.0 = INVITES
    private float musicPulsePhase = 0.0f;
    private String lastObservedTrack = "";
    private long trackChangedAtMs = 0L;

    private final Map<String, Float> hoverMap = new ConcurrentHashMap<>();
    private final Map<String, Long> pressMap = new ConcurrentHashMap<>();
    private final List<ClickZone> clickZones = new ArrayList<>();

    public ObsidianExpandedIslandScreen() {
        super(Component.literal("Dynamic Island"));
        this.curW = Math.max(54.0f, ObsidianDynamicIsland.getIslandWidth());
        this.curH = Math.max(10.5f, ObsidianDynamicIsland.getIslandHeight());
    }

    @Override
    protected void init() {
        super.init();

        boolean hasInvitesOrReqs = !ObsidianDynamicIsland.getCachedInvites().isEmpty()
                || !ObsidianDynamicIsland.getCachedRequests().isEmpty();
        if (hasInvitesOrReqs && ObsidianDynamicIsland.getUnreadDmCount() == 0) {
            this.activeTab = Tab.INVITES;
            this.tabSlide = 1.0f;
        } else {
            this.activeTab = Tab.DM;
            this.tabSlide = 0.0f;
        }

        ObsidianDynamicIsland.clearUnreadDms();
        ensureSelectedFriend();

        int left = Math.round((this.width - EXPANDED_W) * 0.5f);
        int boxX = left + 18;
        int boxY = Math.round(EXPANDED_H) - 27;
        int boxW = Math.round(EXPANDED_W) - 88;

        String prevText = this.replyBox != null ? this.replyBox.getValue() : "";
        this.replyBox = new EditBox(this.font, boxX, boxY, boxW, 14, Component.literal("Rispondi DM"));
        this.replyBox.setBordered(false);
        this.replyBox.setMaxLength(280);
        this.replyBox.setTextColor(0xFFFFFFFF);
        this.replyBox.setValue(prevText);
        updateReplyHint();
        this.addRenderableWidget(this.replyBox);
        syncReplyBoxVisibility();

        if (this.minecraft != null) {
            ObsidianDynamicIsland.forcePollNow(this.minecraft, this::ensureSelectedFriend);
        }
    }

    private void updateReplyHint() {
        if (this.replyBox == null) return;
        String hint = (this.selectedFriend != null && !this.selectedFriend.isBlank())
                ? ("Scrivi a " + this.selectedFriend + "...")
                : "Seleziona un amico...";
        this.replyBox.setHint(Component.literal(hint).withColor(0xFF7C7C86));
    }

    private void syncReplyBoxVisibility() {
        if (this.replyBox == null) return;
        boolean show = !this.closing
                && this.activeTab == Tab.DM
                && this.tabSlide < 0.25f
                && this.curH > EXPANDED_H - 22.0f
                && !this.selectedFriend.isBlank();
        this.replyBox.setVisible(show);
        this.replyBox.active = show;
    }

    private void startClosing() {
        if (this.closing) return;
        this.closing = true;
        if (this.replyBox != null) {
            this.replyBox.setFocused(false);
            this.replyBox.setVisible(false);
            this.replyBox.active = false;
        }
    }

    private List<String> getOrderedFriends() {
        Set<String> seen = new LinkedHashSet<>();
        List<String> ordered = new ArrayList<>();

        String lastSender = ObsidianDynamicIsland.getLastDmSender();
        if (lastSender != null && !lastSender.isBlank() && seen.add(lastSender.toLowerCase(Locale.ROOT))) {
            ordered.add(lastSender);
        }

        for (ObsidianDynamicIsland.FriendItem f : ObsidianDynamicIsland.getCachedFriends()) {
            if (f.online() && seen.add(f.username().toLowerCase(Locale.ROOT))) {
                ordered.add(f.username());
            }
        }
        for (String key : ObsidianDynamicIsland.getDmConversationKeys()) {
            if (seen.add(key.toLowerCase(Locale.ROOT))) {
                ordered.add(key);
            }
        }
        for (ObsidianDynamicIsland.FriendItem f : ObsidianDynamicIsland.getCachedFriends()) {
            if (seen.add(f.username().toLowerCase(Locale.ROOT))) {
                ordered.add(f.username());
            }
        }
        return ordered;
    }

    private void ensureSelectedFriend() {
        List<String> ordered = getOrderedFriends();
        if (ordered.isEmpty()) {
            this.selectedFriend = "";
        } else if (this.selectedFriend.isBlank()
                || ordered.stream().noneMatch(u -> u.equalsIgnoreCase(this.selectedFriend))) {
            this.selectedFriend = ordered.get(0);
        }
        updateReplyHint();
    }

    private void submitDmReply() {
        if (this.replyBox == null || this.selectedFriend == null || this.selectedFriend.isBlank()) return;
        String txt = this.replyBox.getValue().trim();
        if (txt.isEmpty()) return;
        this.replyBox.setValue("");
        this.pressMap.put("btn_send", System.currentTimeMillis());
        ObsidianDynamicIsland.sendDirectMessageAsync(this.selectedFriend, txt, this::ensureSelectedFriend);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        if (g == null) return;
        long now = System.currentTimeMillis();
        if (!this.closing && now - this.lastBgRefreshMs > 1300L && this.minecraft != null) {
            this.lastBgRefreshMs = now;
            ObsidianDynamicIsland.forcePollNow(this.minecraft, null);
        }

        float maxTargetW = Math.min(EXPANDED_W, this.width - 24.0f);
        float maxTargetH = Math.min(EXPANDED_H, this.height - 20.0f);
        float restW = ObsidianDynamicIsland.getCompactTargetWidth();
        float restH = ObsidianDynamicIsland.getCompactTargetHeight();

        float targetW = this.closing ? restW : maxTargetW;
        float targetH = this.closing ? restH : maxTargetH;

        long nowNs = System.nanoTime();
        float dt = this.lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.0005f, Math.min(0.05f, (nowNs - this.lastFrameNs) / 1_000_000_000.0f));
        this.lastFrameNs = nowNs;

        // Lively elastic Apple spring when opening (stiffness=400, damping=27), snappy retraction when closing
        float stiffness = this.closing ? 520.0f : 400.0f;
        float damping = this.closing ? 38.0f : 27.0f;
        float subDt = dt * 0.25f;
        for (int step = 0; step < 4; step++) {
            float accW = stiffness * (targetW - this.curW) - damping * this.velW;
            this.velW += accW * subDt;
            this.curW += this.velW * subDt;

            float accH = stiffness * (targetH - this.curH) - damping * this.velH;
            this.velH += accH * subDt;
            this.curH += this.velH * subDt;
        }
        this.curW = Math.max(restW - 4.0f, this.curW);
        this.curH = Math.max(restH - 2.0f, this.curH);

        if (this.closing && Math.abs(this.curW - restW) < 4.5f && Math.abs(this.curH - restH) < 3.5f) {
            ObsidianDynamicIsland.handOffFromExpanded(this.curW, this.curH);
            super.onClose();
            return;
        }

        // Compute smooth open progress [0..1] for staggered fade & ambient backdrop dim
        float openP = clamp01((this.curH - restH) / Math.max(10.0f, maxTargetH - restH));
        int dimAlpha = Math.round(openP * 68.0f);
        if (dimAlpha > 1) {
            g.fill(0, 0, this.width, this.height, dimAlpha << 24);
        }

        // Sliding segmented tab animation
        float targetSlide = this.activeTab == Tab.INVITES ? 1.0f : 0.0f;
        this.tabSlide += (targetSlide - this.tabSlide) * Math.min(1.0f, dt * 16.0f);
        if (ObsidianDynamicIsland.isMediaPlaying()) {
            this.musicPulsePhase += dt * 3.8f;
        }

        // Scaled cursor coordinates for hover states
        double mouseX = -9999.0;
        double mouseY = -9999.0;
        if (this.minecraft != null && this.minecraft.mouseHandler != null && this.minecraft.getWindow() != null) {
            mouseX = this.minecraft.mouseHandler.getScaledXPos(this.minecraft.getWindow());
            mouseY = this.minecraft.mouseHandler.getScaledYPos(this.minecraft.getWindow());
        }

        float leftF = (this.width - this.curW) * 0.5f;
        ObsidianDynamicIsland.drawBezelMergedNotchSubpixel(g, leftF, this.curW, this.curH);

        this.clickZones.clear();
        syncReplyBoxVisibility();

        float ix = leftF;
        int scLeft = Math.max(0, Math.round(ix + 5.0f));
        int scRight = Math.min(this.width, Math.round(ix + this.curW - 5.0f));
        int scBot = Math.max(4, Math.round(this.curH - 4.0f));

        if (!this.closing && openP > 0.14f && scRight > scLeft) {
            g.enableScissor(scLeft, 0, scRight, scBot);
            try {
                renderAnimatedContents(g, ix, this.curW, this.curH, openP, dt, mouseX, mouseY, now);
            } finally {
                g.disableScissor();
            }
        }

        // Sync EditBox position when settled
        if (this.replyBox != null && this.replyBox.isVisible()) {
            this.replyBox.setX(Math.round(ix) + 20);
            this.replyBox.setY(Math.round(this.curH) - 27);
            this.replyBox.setWidth(Math.max(80, Math.round(this.curW) - 88));
        }

        super.extractRenderState(g);
    }

    private void renderAnimatedContents(
            GuiGraphicsExtractor g,
            float ix,
            float iw,
            float ih,
            float openP,
            float dt,
            double mouseX,
            double mouseY,
            long now
    ) {
        float pad = 14.0f;
        float innerLeft = ix + pad;
        float innerRight = ix + iw - pad;
        float innerW = Math.max(80.0f, innerRight - innerLeft);

        // Staggered reveal curves (Apple-style spring stagger)
        float musicAlphaF = smoothstep(0.14f, 0.56f, openP);
        float tabBarAlphaF = smoothstep(0.28f, 0.70f, openP);
        float bodyAlphaF = smoothstep(0.42f, 0.88f, openP);

        int mAlpha = clamp255(musicAlphaF * 255.0f);
        float musicSlideY = (1.0f - musicAlphaF) * -6.0f;

        // 1. Music Control Header with Album Glow + Spectrum + Animated Track Transition
        if (mAlpha > 8) {
            g.pose().pushMatrix();
            g.pose().translate(0.0f, musicSlideY);

            int artSize = 28;
            int artX = Math.round(innerLeft);
            int artY = 11;
            boolean hasMusic = ObsidianDynamicIsland.isMediaActive();
            boolean isPlaying = ObsidianDynamicIsland.isMediaPlaying();
            String trackKey = ObsidianDynamicIsland.getCurrentMediaTitle() + "|" + ObsidianDynamicIsland.getCurrentMediaArtist();
            if (!trackKey.equals(this.lastObservedTrack)) {
                this.lastObservedTrack = trackKey;
                this.trackChangedAtMs = now;
            }
            float trackSlideP = clamp01((now - this.trackChangedAtMs) / 280.0f);
            float trackEase = 1.0f - (float) Math.pow(1.0f - trackSlideP, 3.0);

            if (isPlaying) {
                float glow = 0.5f + 0.5f * (float) Math.sin(this.musicPulsePhase);
                int glowA = Math.round((28 + glow * 28) * musicAlphaF);
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, artX - 2.0f, artY - 2.0f, artSize + 4.0f, artSize + 4.0f,
                        (glowA << 24) | 0xFA2D48);
            }

            if (hasMusic && ObsidianDynamicIsland.isHasMediaCover()) {
                float artScale = isPlaying ? (1.0f + 0.025f * (float) Math.sin(this.musicPulsePhase)) : 0.96f;
                g.pose().pushMatrix();
                g.pose().translate(artX + artSize * 0.5f, artY + artSize * 0.5f);
                g.pose().scale(artScale, artScale);
                g.pose().translate(-artSize * 0.5f, -artSize * 0.5f);
                g.blit(GuiPipeline.TEXTURED, ObsidianDynamicIsland.getCoverTexId(),
                        0, 0, 0f, 0f, artSize, artSize, artSize, artSize, artSize, artSize, (mAlpha << 24) | 0xFFFFFF);
                ObsidianDynamicIsland.maskRoundedCornersBlack(g, 0, 0, artSize, artSize);
                g.pose().popMatrix();
            } else {
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, artX, artY, artSize, artSize, (mAlpha << 24) | 0x1A1A20);
                ObsidianDynamicIsland.drawFilledCircle(g, artX + artSize / 2, artY + artSize / 2, 7,
                        (mAlpha << 24) | (hasMusic ? 0xFA2D48 : 0x3A3A40));
                ObsidianDynamicIsland.drawFilledCircle(g, artX + artSize / 2, artY + artSize / 2, 2, (mAlpha << 24) | 0xFFFFFF);
            }

            float btnSize = 20.0f;
            float nextX = innerRight - btnSize;
            float playX = nextX - btnSize - 4.0f;
            float prevX = playX - btnSize - 4.0f;
            float ctrlY = 15.0f;

            drawInteractivePill(g, "ctrl_prev", prevX, ctrlY, btnSize, btnSize, "|<",
                    0x1C1C22, 0x2C2C36, 0xF5F5F7, mAlpha, mouseX, mouseY, dt, now,
                    () -> ObsidianDynamicIsland.sendMediaControlAsync("previous", null));

            drawInteractivePill(g, "ctrl_play", playX, ctrlY, btnSize, btnSize, isPlaying ? "||" : ">",
                    isPlaying ? 0x2C2C34 : 0x7C3AED, isPlaying ? 0x3E3E4A : 0x9333EA, 0xFFFFFF, mAlpha, mouseX, mouseY, dt, now,
                    () -> ObsidianDynamicIsland.sendMediaControlAsync("playpause", null));

            drawInteractivePill(g, "ctrl_next", nextX, ctrlY, btnSize, btnSize, ">|",
                    0x1C1C22, 0x2C2C36, 0xF5F5F7, mAlpha, mouseX, mouseY, dt, now,
                    () -> ObsidianDynamicIsland.sendMediaControlAsync("next", null));

            float waveReserve = isPlaying ? 20.0f : 6.0f;
            int metaX = artX + artSize + 9;
            int metaMaxW = Math.max(40, Math.round(prevX - metaX - waveReserve - 4.0f));
            String trackTitle = hasMusic ? ObsidianDynamicIsland.getCurrentMediaTitle() : "Nessuna musica attiva";
            String trackArtist = hasMusic
                    ? (ObsidianDynamicIsland.getCurrentMediaArtist().isBlank() ? "In riproduzione su PC" : ObsidianDynamicIsland.getCurrentMediaArtist())
                    : "Avvia Spotify o un brano sul PC";

            float textOffsetX = (1.0f - trackEase) * 10.0f;
            g.pose().pushMatrix();
            g.pose().translate(textOffsetX, 0.0f);
            g.text(this.font, ObsidianDynamicIsland.truncate(this.font, trackTitle, metaMaxW),
                    metaX, 15, (mAlpha << 24) | (hasMusic ? 0xFFFFFF : 0x8E8E93), false);
            g.text(this.font, ObsidianDynamicIsland.truncate(this.font, trackArtist, metaMaxW),
                    metaX, 27, (mAlpha << 24) | 0x8E8E93, false);
            g.pose().popMatrix();

            if (isPlaying) {
                ObsidianDynamicIsland.drawIosWaveform(g, Math.round(prevX - 18.0f), 25, 4, 11, now,
                        (mAlpha << 24) | 0xFA2D48, (mAlpha << 24) | 0xFFFFFF);
            }

            // Sleek animated playback shimmer bar below music header
            int barY = 44;
            int barW = Math.round(innerW);
            g.fill(Math.round(innerLeft), barY, Math.round(innerRight), barY + 1, (Math.round(mAlpha * 0.25f) << 24) | 0x2C2C34);
            if (isPlaying) {
                float sweep = (float) ((now % 2400L) / 2400.0);
                int shW = Math.max(24, barW / 4);
                int shX = Math.round(innerLeft + (barW - shW) * (0.5f - 0.5f * (float) Math.cos(sweep * Math.PI * 2.0)));
                g.fill(shX, barY, shX + shW, barY + 1, (Math.round(mAlpha * 0.85f) << 24) | 0xFA2D48);
            }

            g.pose().popMatrix();
        }

        // 2. Smooth Sliding Segmented Pill Track (DM & CHAT  <->  INVITI & AMICI)
        int tAlpha = clamp255(tabBarAlphaF * 255.0f);
        if (tAlpha > 8) {
            float segY = 51.0f + (1.0f - tabBarAlphaF) * -4.0f;
            float segH = 18.0f;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, innerLeft, segY, innerW, segH, (tAlpha << 24) | 0x121218);

            float pillW = (innerW - 4.0f) * 0.5f;
            float pillX = innerLeft + 2.0f + this.tabSlide * pillW;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, pillX, segY + 2.0f, pillW, segH - 4.0f,
                    (tAlpha << 24) | 0x7C3AED);

            int invCount = ObsidianDynamicIsland.getCachedInvites().size() + ObsidianDynamicIsland.getCachedRequests().size();
            int dmBadge = ObsidianDynamicIsland.getUnreadDmCount();
            String dmLabel = dmBadge > 0 ? ("DM & CHAT (" + dmBadge + ")") : "DM & CHAT";
            String invLabel = invCount > 0 ? ("INVITI & AMICI (" + invCount + ")") : "INVITI & AMICI";

            int dmTextX = Math.round(innerLeft + 2.0f + (pillW - this.font.width(dmLabel)) * 0.5f);
            int invTextX = Math.round(innerLeft + 2.0f + pillW + (pillW - this.font.width(invLabel)) * 0.5f);
            int lblY = Math.round(segY + 5.0f);

            int dmCol = lerpRgb(0x9CA3AF, 0xFFFFFF, 1.0f - this.tabSlide);
            int invBase = invCount > 0 ? 0x34D399 : 0x9CA3AF;
            int invCol = lerpRgb(invBase, 0xFFFFFF, this.tabSlide);

            g.text(this.font, dmLabel, dmTextX, lblY, (tAlpha << 24) | dmCol, false);
            g.text(this.font, invLabel, invTextX, lblY, (tAlpha << 24) | invCol, false);

            this.clickZones.add(new ClickZone("tab_dm", innerLeft, segY, innerLeft + innerW * 0.5f, segY + segH, () -> {
                this.activeTab = Tab.DM;
                ObsidianDynamicIsland.clearUnreadDms();
                ensureSelectedFriend();
                syncReplyBoxVisibility();
            }));
            this.clickZones.add(new ClickZone("tab_inv", innerLeft + innerW * 0.5f, segY, innerRight, segY + segH, () -> {
                this.activeTab = Tab.INVITES;
                syncReplyBoxVisibility();
            }));
        }

        // 3. Tab Body with Cross-Slide & Fade
        int bAlpha = clamp255(bodyAlphaF * 255.0f);
        if (bAlpha > 8) {
            float slideShift = (this.activeTab == Tab.DM) ? (-this.tabSlide * 14.0f) : ((1.0f - this.tabSlide) * 14.0f);
            g.pose().pushMatrix();
            g.pose().translate(slideShift, (1.0f - bodyAlphaF) * 5.0f);
            if (this.activeTab == Tab.DM) {
                renderDmTab(g, innerLeft, innerRight, innerW, ih, bAlpha, mouseX, mouseY, dt, now);
            } else {
                renderInvitesTab(g, innerLeft, innerRight, innerW, ih, bAlpha, mouseX, mouseY, dt, now);
            }
            g.pose().popMatrix();
        }
    }

    private void renderDmTab(
            GuiGraphicsExtractor g,
            float innerLeft,
            float innerRight,
            float innerW,
            float ih,
            int alpha,
            double mouseX,
            double mouseY,
            float dt,
            long now
    ) {
        List<String> friends = getOrderedFriends();
        float chipY = 74.0f;

        if (friends.isEmpty()) {
            g.text(this.font, "Nessun amico Obsidian disponibile.", Math.round(innerLeft + 4), 106, (alpha << 24) | 0x8E8E93, false);
            g.text(this.font, "Aggiungi amici dal Launcher o premi [O].", Math.round(innerLeft + 4), 120, (alpha << 24) | 0x636366, false);
            return;
        }

        float cx = innerLeft;
        int shown = 0;
        for (String uname : friends) {
            if (shown >= 5) break;
            String chipTxt = ObsidianDynamicIsland.truncate(this.font, uname, 58);
            float chipW = this.font.width(chipTxt) + 14.0f;
            if (cx + chipW > innerRight) break;
            boolean sel = uname.equalsIgnoreCase(this.selectedFriend);
            final String pick = uname;
            drawInteractivePill(g, "chip_" + uname, cx, chipY, chipW, 15.0f, chipTxt,
                    sel ? 0x3B1D73 : 0x18181F,
                    sel ? 0x4C2494 : 0x262632,
                    sel ? 0xF3E8FF : 0xAEAEB2,
                    alpha, mouseX, mouseY, dt, now, () -> {
                        this.selectedFriend = pick;
                        updateReplyHint();
                        if (this.replyBox != null) this.replyBox.setFocused(true);
                    });
            cx += chipW + 4.0f;
            shown++;
        }

        // Rounded dark chat surface
        float boxTop = 94.0f;
        float boxBot = ih - 35.0f;
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, innerLeft, boxTop, innerW, Math.max(20.0f, boxBot - boxTop),
                (alpha << 24) | 0x0C0C11);

        List<ObsidianDynamicIsland.DmItem> thread = ObsidianDynamicIsland.getCachedDmsWith(this.selectedFriend);
        if (thread.isEmpty()) {
            g.text(this.font, "Nessun DM recente con " + this.selectedFriend + ".",
                    Math.round(innerLeft + 9), Math.round(boxTop + 14), (alpha << 24) | 0x8E8E93, false);
            g.text(this.font, "Scrivi sotto e premi Invio!",
                    Math.round(innerLeft + 9), Math.round(boxTop + 28), (alpha << 24) | 0x636366, false);
        } else {
            int maxMsgs = Math.min(4, thread.size());
            int startIdx = thread.size() - maxMsgs;
            float my = boxTop + 6.0f;
            for (int i = startIdx; i < thread.size(); i++) {
                ObsidianDynamicIsland.DmItem dm = thread.get(i);
                boolean outgoing = this.selectedFriend != null && !dm.from().equalsIgnoreCase(this.selectedFriend);
                String line = ObsidianDynamicIsland.truncate(this.font, dm.text(), Math.round(innerW - 42));
                float bw = this.font.width(line) + 12.0f;
                float bx = outgoing ? (innerRight - bw - 6.0f) : (innerLeft + 6.0f);
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, bx, my, bw, 13.5f,
                        (alpha << 24) | (outgoing ? 0x6D28D9 : 0x22222B));
                g.text(this.font, line, Math.round(bx + 6), Math.round(my + 3), (alpha << 24) | 0xFFFFFF, false);
                my += 16.5f;
            }
        }

        // Rounded input pill + animated INVIA button
        float inpY = ih - 31.0f;
        float inpW = Math.max(60.0f, innerW - 54.0f);
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, innerLeft, inpY, inpW, 19.0f, (alpha << 24) | 0x16161E);
        drawInteractivePill(g, "btn_send", innerRight - 50.0f, inpY, 50.0f, 19.0f, "INVIA",
                0x7C3AED, 0x9333EA, 0xFFFFFF, alpha, mouseX, mouseY, dt, now, this::submitDmReply);
    }

    private void renderInvitesTab(
            GuiGraphicsExtractor g,
            float innerLeft,
            float innerRight,
            float innerW,
            float ih,
            int alpha,
            double mouseX,
            double mouseY,
            float dt,
            long now
    ) {
        float y = 76.0f;
        List<ObsidianDynamicIsland.InviteItem> invites = ObsidianDynamicIsland.getCachedInvites();
        List<String> reqs = ObsidianDynamicIsland.getCachedRequests();

        if (!invites.isEmpty()) {
            g.text(this.font, "INVITI MONDO (" + invites.size() + ")", Math.round(innerLeft + 2), Math.round(y),
                    (alpha << 24) | 0x34D399, false);
            y += 12.0f;
            int maxInv = Math.min(2, invites.size());
            for (int i = 0; i < maxInv; i++) {
                ObsidianDynamicIsland.InviteItem inv = invites.get(i);
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, innerLeft, y, innerW, 22.0f, (alpha << 24) | 0x0F221A);
                String lbl = ObsidianDynamicIsland.truncate(this.font, inv.from() + " • " + inv.worldName(), Math.round(innerW - 86));
                g.text(this.font, lbl, Math.round(innerLeft + 8), Math.round(y + 7), (alpha << 24) | 0xFFFFFF, false);

                float joinX = innerRight - 68.0f;
                drawInteractivePill(g, "inv_join_" + inv.roomCode(), joinX, y + 3.0f, 44.0f, 16.0f, "ENTRA",
                        0x10B981, 0x34D399, 0x042F1E, alpha, mouseX, mouseY, dt, now, () -> {
                            ObsidianDynamicIsland.dismissInvite(inv.roomCode());
                            Minecraft mc = Minecraft.getInstance();
                            ObsidianFriendsScreen.joinHostedWorldAsync(mc, inv.roomCode(), inv.directAddress(), inv.worldName());
                            startClosing();
                        });

                float disX = innerRight - 20.0f;
                drawInteractivePill(g, "inv_dis_" + inv.roomCode(), disX, y + 3.0f, 16.0f, 16.0f, "X",
                        0x27272E, 0x3F3F48, 0xD4D4D8, alpha, mouseX, mouseY, dt, now,
                        () -> ObsidianDynamicIsland.dismissInvite(inv.roomCode()));

                y += 26.0f;
            }
        }

        if (!reqs.isEmpty() && y + 28.0f < ih - 24.0f) {
            g.text(this.font, "RICHIESTE AMICIZIA (" + reqs.size() + ")", Math.round(innerLeft + 2), Math.round(y),
                    (alpha << 24) | 0x60A5FA, false);
            y += 12.0f;
            int maxReq = Math.min(2, reqs.size());
            for (int i = 0; i < maxReq && y + 20.0f < ih - 24.0f; i++) {
                final String reqUser = reqs.get(i);
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, innerLeft, y, innerW, 21.0f, (alpha << 24) | 0x151520);
                g.text(this.font, ObsidianDynamicIsland.truncate(this.font, reqUser, Math.round(innerW - 96)),
                        Math.round(innerLeft + 8), Math.round(y + 6.5f), (alpha << 24) | 0xFFFFFF, false);

                float accX = innerRight - 86.0f;
                drawInteractivePill(g, "req_acc_" + reqUser, accX, y + 2.5f, 54.0f, 16.0f, "ACCETTA",
                        0x10B981, 0x34D399, 0x042F1E, alpha, mouseX, mouseY, dt, now,
                        () -> ObsidianDynamicIsland.sendFriendActionAsync("accept", reqUser, null));

                float decX = innerRight - 28.0f;
                drawInteractivePill(g, "req_dec_" + reqUser, decX, y + 2.5f, 24.0f, 16.0f, "NO",
                        0x3F1D2B, 0x5B253A, 0xFDA4AF, alpha, mouseX, mouseY, dt, now,
                        () -> ObsidianDynamicIsland.sendFriendActionAsync("decline", reqUser, null));

                y += 24.0f;
            }
        }

        if (invites.isEmpty() && reqs.isEmpty()) {
            g.text(this.font, "Nessun invito o richiesta in sospeso.", Math.round(innerLeft + 6), 104,
                    (alpha << 24) | 0x8E8E93, false);
            long onlineCount = ObsidianDynamicIsland.getCachedFriends().stream()
                    .filter(ObsidianDynamicIsland.FriendItem::online)
                    .count();
            g.text(this.font, "Amici online su Obsidian: " + onlineCount, Math.round(innerLeft + 6), 120,
                    (alpha << 24) | 0xC084FC, false);
        }

        float hubY = ih - 29.0f;
        drawInteractivePill(g, "btn_hub", innerLeft, hubY, innerW, 19.0f, "APRI HUB AMICI & HOST WORLD [O]",
                0x1E1B4B, 0x312E81, 0xF3E8FF, alpha, mouseX, mouseY, dt, now, () -> {
                    Minecraft mc = Minecraft.getInstance();
                    if (mc != null && mc.gui != null) {
                        mc.gui.setScreen(new ObsidianFriendsScreen(null));
                    }
                });
    }

    private void drawInteractivePill(
            GuiGraphicsExtractor g,
            String key,
            float x,
            float y,
            float w,
            float h,
            String label,
            int baseRgb,
            int hoverRgb,
            int textRgb,
            int alpha,
            double mouseX,
            double mouseY,
            float dt,
            long now,
            Runnable action
    ) {
        boolean hovered = mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
        float hVal = this.hoverMap.getOrDefault(key, 0.0f);
        hVal += ((hovered ? 1.0f : 0.0f) - hVal) * Math.min(1.0f, dt * 15.0f);
        this.hoverMap.put(key, hVal);

        float scale = 1.0f + hVal * 0.035f;
        Long pressedAt = this.pressMap.get(key);
        if (pressedAt != null) {
            long age = now - pressedAt;
            if (age < 170L) {
                float p = age / 170.0f;
                scale -= (float) Math.sin(p * Math.PI) * 0.10f;
            } else {
                this.pressMap.remove(key);
            }
        }

        int colRgb = lerpRgb(baseRgb, hoverRgb, hVal);
        float cx = x + w * 0.5f;
        float cy = y + h * 0.5f;

        g.pose().pushMatrix();
        g.pose().translate(cx, cy);
        g.pose().scale(scale, scale);
        g.pose().translate(-cx, -cy);

        ObsidianDynamicIsland.drawSmoothRoundedPill(g, x, y, w, h, (alpha << 24) | colRgb);
        int lw = this.font.width(label);
        g.text(this.font, label, Math.round(x + Math.max(2.0f, (w - lw) * 0.5f)),
                Math.round(y + Math.max(2.0f, (h - 8.0f) * 0.5f)), (alpha << 24) | textRgb, false);

        g.pose().popMatrix();

        this.clickZones.add(new ClickZone(key, x, y, x + w, y + h, () -> {
            this.pressMap.put(key, System.currentTimeMillis());
            action.run();
        }));
    }

    private static float clamp01(float v) {
        return Math.max(0.0f, Math.min(1.0f, v));
    }

    private static int clamp255(float v) {
        return Math.max(0, Math.min(255, Math.round(v)));
    }

    private static float smoothstep(float edge0, float edge1, float x) {
        float t = clamp01((x - edge0) / Math.max(0.0001f, edge1 - edge0));
        return t * t * (3.0f - 2.0f * t);
    }

    private static int lerpRgb(int c0, int c1, float t) {
        float k = clamp01(t);
        int r0 = (c0 >> 16) & 0xFF, g0 = (c0 >> 8) & 0xFF, b0 = c0 & 0xFF;
        int r1 = (c1 >> 16) & 0xFF, g1 = (c1 >> 8) & 0xFF, b1 = c1 & 0xFF;
        int r = Math.round(r0 + (r1 - r0) * k);
        int gr = Math.round(g0 + (g1 - g0) * k);
        int b = Math.round(b0 + (b1 - b0) * k);
        return (r << 16) | (gr << 8) | b;
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (this.closing) return true;
        double mx = event.x();
        double my = event.y();

        float left = (this.width - this.curW) * 0.5f;
        float right = left + this.curW;
        if (mx < left - 4.0f || mx > right + 4.0f || my > this.curH + 6.0f) {
            startClosing();
            return true;
        }

        for (int i = this.clickZones.size() - 1; i >= 0; i--) {
            ClickZone z = this.clickZones.get(i);
            if (z.hit(mx, my)) {
                z.action().run();
                return true;
            }
        }

        return super.mouseClicked(event, doubleClick);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == InputConstants.KEY_ESCAPE) {
            startClosing();
            return true;
        }
        if (event.key() == InputConstants.KEY_I && (this.replyBox == null || !this.replyBox.isFocused())) {
            startClosing();
            return true;
        }
        if ((event.key() == InputConstants.KEY_RETURN || event.key() == InputConstants.KEY_NUMPADENTER)
                && this.activeTab == Tab.DM
                && this.replyBox != null
                && this.replyBox.isFocused()) {
            submitDmReply();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public void onClose() {
        startClosing();
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
