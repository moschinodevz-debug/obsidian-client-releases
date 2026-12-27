package com.obsidian.social.ui;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.voice.ObsidianPartyManager;
import com.obsidian.social.voice.ObsidianVoiceEngine;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.player.Player;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Redesigned iPhone 16 Pro / Discord-style Expanded Dynamic Island (hotkey I / P):
 * - Flush pure-OLED bezel-merged squircle card with elastic spring open/close morph
 *   and staggered section reveal animations.
 * - Top Music Player featuring 52x52 rounded album cover, live Spotify timeline bar,
 *   5-bar accent equalizer, and crisp circular SDF transport buttons.
 * - 3 Smooth Icon Tabs: DM, Voice & Party, Inviti.
 * - Discord-style circular icon dock for Voice & Party controls with floating tooltips.
 * - All text strictly rendered at integer coords and exact 1.0f native scale (zero pixelation).
 */
public class ObsidianExpandedIslandScreen extends Screen {

    private enum Tab { DM, PARTY, INVITES }

    private record ClickZone(String key, float x0, float y0, float x1, float y1, Runnable action) {
        boolean hit(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private static final float EXPANDED_W = 368.0f;
    private static final float EXPANDED_H = 278.0f;

    private Tab activeTab = Tab.DM;
    private String initialTabRequest = null;
    private String selectedFriend = "";
    private EditBox replyBox;
    private EditBox partyInviteBox;

    // Spring physics
    private float curW;
    private float curH;
    private float velW = 0.0f;
    private float velH = 0.0f;
    private boolean closing = false;
    private long lastFrameNs = 0L;
    private long lastBgRefreshMs = 0L;

    // Micro-animations
    private float tabSlide = 0.0f;
    private float tabSlideVel = 0.0f;
    private final Map<String, Float> hoverMap = new ConcurrentHashMap<>();
    private final Map<String, Long> pressMap = new ConcurrentHashMap<>();
    private final List<ClickZone> clickZones = new ArrayList<>();
    private String hoveredTooltip = null;
    private float tipAnchorX = 0.0f;
    private float tipAnchorY = 0.0f;

    private float dmInputX0 = 0.0f;
    private float dmInputY0 = 0.0f;
    private float dmInputX1 = 0.0f;
    private float dmInputY1 = 0.0f;
    private float partyInputX0 = 0.0f;
    private float partyInputY0 = 0.0f;
    private float partyInputX1 = 0.0f;
    private float partyInputY1 = 0.0f;

    private void playClickSound() {
        try {
            if (this.minecraft != null && this.minecraft.getSoundManager() != null) {
                this.minecraft.getSoundManager().play(SimpleSoundInstance.forUI(SoundEvents.UI_BUTTON_CLICK));
            }
        } catch (Throwable ignored) {}
    }

    private static int brightenRgb(int rgb, int delta) {
        int r = Math.max(0, Math.min(255, ((rgb >> 16) & 0xFF) + delta));
        int gr = Math.max(0, Math.min(255, ((rgb >> 8) & 0xFF) + delta));
        int b = Math.max(0, Math.min(255, (rgb & 0xFF) + delta));
        return (r << 16) | (gr << 8) | b;
    }

    private static String formatMs(long ms) {
        long totalSec = Math.max(0L, ms / 1000L);
        long min = totalSec / 60L;
        long sec = totalSec % 60L;
        return min + ":" + (sec < 10 ? "0" : "") + sec;
    }

    public ObsidianExpandedIslandScreen() {
        this(null);
    }

    public ObsidianExpandedIslandScreen(String openTab) {
        super(Component.literal("Dynamic Island"));
        this.initialTabRequest = openTab;
        this.curW = Math.max(54.0f, ObsidianDynamicIsland.getIslandWidth());
        this.curH = Math.max(11.0f, ObsidianDynamicIsland.getIslandHeight());
    }

    @Override
    protected void init() {
        super.init();

        if ("PARTY".equalsIgnoreCase(this.initialTabRequest)) {
            this.activeTab = Tab.PARTY;
            this.tabSlide = 1.0f;
        } else if ("INVITES".equalsIgnoreCase(this.initialTabRequest)) {
            this.activeTab = Tab.INVITES;
            this.tabSlide = 2.0f;
        } else if ("DM".equalsIgnoreCase(this.initialTabRequest)) {
            this.activeTab = Tab.DM;
            this.tabSlide = 0.0f;
        } else {
            boolean hasInvites = !ObsidianDynamicIsland.getCachedInvites().isEmpty()
                    || !ObsidianDynamicIsland.getCachedRequests().isEmpty()
                    || !ObsidianPartyManager.getPendingInvites().isEmpty();
            if (hasInvites && ObsidianDynamicIsland.getUnreadDmCount() == 0) {
                this.activeTab = Tab.INVITES;
                this.tabSlide = 2.0f;
            } else {
                this.activeTab = Tab.DM;
                this.tabSlide = 0.0f;
            }
        }
        this.initialTabRequest = null;

        ObsidianDynamicIsland.clearUnreadDms();
        ensureSelectedFriend();

        int panelW = Math.round(Math.min(EXPANDED_W, this.width - 24.0f));
        int panelH = Math.round(Math.min(EXPANDED_H, this.height - 16.0f));
        int left = Math.round((this.width - panelW) * 0.5f);
        int boxX = left + 18;
        int boxY = panelH - 25;
        int boxW = panelW - 68;

        String prevText = this.replyBox != null ? this.replyBox.getValue() : "";
        this.replyBox = new EditBox(this.font, boxX, boxY, boxW, 14, Component.literal("Rispondi DM"));
        this.replyBox.setBordered(false);
        this.replyBox.setMaxLength(280);
        this.replyBox.setTextColor(0xFFFFFFFF);
        this.replyBox.setValue(prevText);
        updateReplyHint();
        this.addRenderableWidget(this.replyBox);

        String prevPartyInv = this.partyInviteBox != null ? this.partyInviteBox.getValue() : "";
        int pBoxW = panelW - 68;
        int pBoxY = panelH - 25;
        this.partyInviteBox = new EditBox(this.font, boxX, pBoxY, pBoxW, 14, Component.literal("Invita nickname"));
        this.partyInviteBox.setBordered(false);
        this.partyInviteBox.setMaxLength(32);
        this.partyInviteBox.setTextColor(0xFFFFFFFF);
        this.partyInviteBox.setHint(Component.literal("Invita nickname nel party...").withColor(0xFF7C7C86));
        this.partyInviteBox.setValue(prevPartyInv);
        this.addRenderableWidget(this.partyInviteBox);

        syncReplyBoxVisibility();

        if (this.minecraft != null) {
            ObsidianDynamicIsland.forcePollNow(this.minecraft, this::ensureSelectedFriend);
        }
    }

    private void updateReplyHint() {
        if (this.replyBox == null) return;
        String hint = (this.selectedFriend != null && !this.selectedFriend.isBlank())
                ? ("Rispondi a " + this.selectedFriend + "...")
                : "Seleziona un amico...";
        this.replyBox.setHint(Component.literal(hint).withColor(0xFF7C7C86));
    }

    private void syncReplyBoxVisibility() {
        float targetH = Math.min(EXPANDED_H, this.height - 16.0f);
        boolean fullyOpen = !this.closing && this.curH > targetH - 22.0f;
        if (this.replyBox != null) {
            boolean showDm = fullyOpen && this.activeTab == Tab.DM && this.tabSlide < 0.35f && !this.selectedFriend.isBlank();
            this.replyBox.setVisible(showDm);
            this.replyBox.active = showDm;
        }
        if (this.partyInviteBox != null) {
            boolean showParty = fullyOpen && this.activeTab == Tab.PARTY && Math.abs(this.tabSlide - 1.0f) < 0.35f;
            this.partyInviteBox.setVisible(showParty);
            this.partyInviteBox.active = showParty;
        }
    }

    private void startClosing() {
        if (this.closing) return;
        this.closing = true;
        if (this.replyBox != null) {
            this.replyBox.setFocused(false);
            this.replyBox.setVisible(false);
            this.replyBox.active = false;
        }
        if (this.partyInviteBox != null) {
            this.partyInviteBox.setFocused(false);
            this.partyInviteBox.setVisible(false);
            this.partyInviteBox.active = false;
        }
    }

    private void submitPartyInvite() {
        if (this.partyInviteBox == null) return;
        String target = this.partyInviteBox.getValue().trim();
        if (target.isEmpty()) return;
        this.partyInviteBox.setValue("");
        this.pressMap.put("p_inv_send", System.currentTimeMillis());
        ObsidianPartyManager.invitePlayerAsync(target);
        ObsidianDynamicIsland.showNotice("Invito Party Inviato", "Invito inviato a " + target, 0xA855F7);
    }

    private List<String> getOrderedFriends() {
        Set<String> seen = new LinkedHashSet<>();
        List<String> ordered = new ArrayList<>();
        String lastSender = ObsidianDynamicIsland.getLastDmSender();
        if (lastSender != null && !lastSender.isBlank() && seen.add(lastSender.toLowerCase(Locale.ROOT))) {
            ordered.add(lastSender);
        }
        for (ObsidianDynamicIsland.FriendItem f : ObsidianDynamicIsland.getCachedFriends()) {
            if (f.online() && seen.add(f.username().toLowerCase(Locale.ROOT))) ordered.add(f.username());
        }
        for (String key : ObsidianDynamicIsland.getDmConversationKeys()) {
            if (seen.add(key.toLowerCase(Locale.ROOT))) ordered.add(key);
        }
        for (ObsidianDynamicIsland.FriendItem f : ObsidianDynamicIsland.getCachedFriends()) {
            if (seen.add(f.username().toLowerCase(Locale.ROOT))) ordered.add(f.username());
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

    private float hover(String key, boolean isHovered, float dt) {
        float cur = this.hoverMap.getOrDefault(key, 0.0f);
        float target = isHovered ? 1.0f : 0.0f;
        float next = cur + (target - cur) * Math.min(1.0f, dt * 18.0f);
        this.hoverMap.put(key, next);
        return next;
    }

    private float pressScale(String key, long now) {
        Long ts = this.pressMap.get(key);
        if (ts == null) return 1.0f;
        long age = now - ts;
        if (age >= 170L) return 1.0f;
        return 1.0f - 0.14f * (float) Math.sin((age / 170.0) * Math.PI);
    }

    private void registerTooltip(String text, float cx, float topY) {
        if (text == null || text.isBlank()) return;
        this.hoveredTooltip = text;
        this.tipAnchorX = cx;
        this.tipAnchorY = topY;
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        if (g == null) return;
        long now = System.currentTimeMillis();
        if (!this.closing && now - this.lastBgRefreshMs > 300L && this.minecraft != null) {
            this.lastBgRefreshMs = now;
            ObsidianDynamicIsland.forcePollNow(this.minecraft, null);
        }

        float maxTargetW = Math.min(EXPANDED_W, this.width - 24.0f);
        float maxTargetH = Math.min(EXPANDED_H, this.height - 16.0f);
        float restW = ObsidianDynamicIsland.getCompactTargetWidth();
        float restH = ObsidianDynamicIsland.getCompactTargetHeight();

        float targetW = this.closing ? restW : maxTargetW;
        float targetH = this.closing ? restH : maxTargetH;

        long nowNs = System.nanoTime();
        float dt = this.lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.0005f, Math.min(0.05f, (nowNs - this.lastFrameNs) / 1_000_000_000.0f));
        this.lastFrameNs = nowNs;

        // Silky iPhone 16 Pro elastic bloom on open, crisp fast retract on close
        float stiffness = this.closing ? 620.0f : 440.0f;
        float damping = this.closing ? 44.0f : 30.0f;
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
            ObsidianDynamicIsland.handOffFromExpanded(restW, restH);
            super.onClose();
            return;
        }

        // Spring-driven tab pill indicator
        float targetSlide = this.activeTab == Tab.DM ? 0.0f : (this.activeTab == Tab.PARTY ? 1.0f : 2.0f);
        for (int step = 0; step < 4; step++) {
            float accT = 460.0f * (targetSlide - this.tabSlide) - 32.0f * this.tabSlideVel;
            this.tabSlideVel += accT * subDt;
            this.tabSlide += this.tabSlideVel * subDt;
        }

        float openP = clamp01((this.curH - restH) / Math.max(10.0f, maxTargetH - restH));
        int dimAlpha = Math.round(openP * 86.0f);
        if (dimAlpha > 1) {
            g.fill(0, 0, this.width, this.height, dimAlpha << 24);
        }

        // Snap X to integer pixel once settled so all bitmap fonts stay razor-sharp (zero pixelation)
        float rawLeftX = this.width * 0.5f - this.curW * 0.5f;
        float drawX = Math.abs(this.curW - maxTargetW) < 0.8f ? Math.round(rawLeftX) : rawLeftX;
        float w = Math.abs(this.curW - maxTargetW) < 0.8f ? Math.round(maxTargetW) : this.curW;
        float h = Math.abs(this.curH - maxTargetH) < 0.8f ? Math.round(maxTargetH) : this.curH;

        ObsidianDynamicIsland.drawBezelMergedNotchSubpixel(g, drawX, w, h);

        syncReplyBoxVisibility();
        this.clickZones.clear();
        this.hoveredTooltip = null;

        double mx = this.minecraft != null && this.minecraft.mouseHandler != null
                ? this.minecraft.mouseHandler.getScaledXPos(this.minecraft.getWindow())
                : -1;
        double my = this.minecraft != null && this.minecraft.mouseHandler != null
                ? this.minecraft.mouseHandler.getScaledYPos(this.minecraft.getWindow())
                : -1;

        float musicP = smoothstep(0.18f, 0.72f, openP);
        float tabsP = smoothstep(0.32f, 0.84f, openP);
        float bodyP = smoothstep(0.42f, 0.96f, openP);
        if (musicP <= 0.04f) {
            super.extractRenderState(g);
            return;
        }

        int ix = Math.round(drawX);
        int iw = Math.round(w);
        int accent = ObsidianDynamicIsland.getCurrentMediaAccentRgb() & 0xFFFFFF;

        g.enableScissor(Math.max(0, ix + 2), 0, Math.min(this.width, ix + iw - 2), Math.min(this.height, Math.round(h - 2)));

        // Top close circular icon button
        int musicAlpha = Math.round(musicP * 255.0f);
        float closeCx = ix + iw - 18.0f;
        float closeCy = 19.0f;
        drawCircleIconBtn(g, "close", closeCx, closeCy, 9.0f, 8.0f,
                ObsidianDynamicIsland.TEX_CLOSE, 0x262632, 0x3F3F50, 0xE4E4E7,
                musicAlpha, now, dt, mx, my, "Chiudi [ESC]", this::startClosing);

        // 1. Hero Music Player Card (staggered glide-in)
        int musicShift = Math.round((1.0f - musicP) * -8.0f);
        g.pose().pushMatrix();
        g.pose().translate(0.0f, musicShift);
        renderMusicPlayerCard(g, ix + 12, 12, iw - 24, 72, accent, musicAlpha, now, dt, mx, my);
        g.pose().popMatrix();

        // 2. 3-Tab Segmented Switcher with crisp SDF icons
        if (tabsP > 0.04f) {
            int tabsAlpha = Math.round(tabsP * 255.0f);
            int tabsShift = Math.round((1.0f - tabsP) * -6.0f);
            g.pose().pushMatrix();
            g.pose().translate(0.0f, tabsShift);

            int segX = ix + 12;
            int segY = 91;
            int segW = iw - 24;
            int segH = 22;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, segX, segY, segW, segH, argb(Math.round(tabsAlpha * 0.95f), 0x16161E));
            float tabW = (segW - 4.0f) / 3.0f;
            float pillX = segX + 2.0f + tabW * this.tabSlide;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, pillX, segY + 2, tabW, segH - 4, argb(tabsAlpha, 0x2E2E3C));

            int invTotal = ObsidianDynamicIsland.getCachedInvites().size()
                    + ObsidianDynamicIsland.getCachedRequests().size()
                    + ObsidianPartyManager.getPendingInvites().size();
            String[] labels = {
                    ObsidianDynamicIsland.getUnreadDmCount() > 0 ? "DM (" + ObsidianDynamicIsland.getUnreadDmCount() + ")" : "DM",
                    "Voice & Party",
                    invTotal > 0 ? "Inviti (" + invTotal + ")" : "Inviti"
            };
            Identifier[] tabIcons = {
                    ObsidianDynamicIsland.TEX_DM,
                    ObsidianDynamicIsland.TEX_PARTY,
                    ObsidianDynamicIsland.TEX_BELL
            };
            Tab[] tabs = { Tab.DM, Tab.PARTY, Tab.INVITES };
            for (int i = 0; i < 3; i++) {
                float tx = segX + 2.0f + tabW * i;
                boolean sel = this.activeTab == tabs[i];
                boolean tHov = mx >= tx && mx <= tx + tabW && my >= segY && my <= segY + segH;
                float thv = hover("tab_" + i, tHov, dt);
                if (!sel && thv > 0.05f) {
                    ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx + 1, segY + 2, tabW - 2, segH - 4,
                            argb(Math.round(tabsAlpha * 0.14f * thv), 0xFFFFFF));
                }
                int fgRgb = sel ? 0xFFFFFF : (tHov ? 0xE5E7EB : 0x9CA3AF);
                int lw = ObsidianUiFont.width(this.font, labels[i]);
                int groupW = 9 + 4 + lw;
                int startX = Math.round(tx + (tabW - groupW) * 0.5f);
                ObsidianDynamicIsland.drawIcon(g, tabIcons[i], startX, segY + 6.5f, 9.0f, argb(tabsAlpha, sel ? 0xC084FC : fgRgb));
                ObsidianUiFont.text(g, this.font, labels[i], startX + 13, segY + 7, argb(tabsAlpha, fgRgb), false);
                final Tab targetTab = tabs[i];
                final int ti = i;
                this.clickZones.add(new ClickZone("tab_" + i, tx, segY, tx + tabW, segY + segH, () -> {
                    this.activeTab = targetTab;
                    this.pressMap.put("tab_" + ti, System.currentTimeMillis());
                    if (targetTab == Tab.DM) ObsidianDynamicIsland.clearUnreadDms();
                    syncReplyBoxVisibility();
                }));
            }
            g.pose().popMatrix();
        }

        // 3. Active Tab Body (staggered glide-in)
        if (bodyP > 0.04f) {
            int bodyAlpha = Math.round(bodyP * 255.0f);
            int bodyShift = Math.round((1.0f - bodyP) * 8.0f);
            int bodyY = 120;
            int bodyH = Math.max(40, Math.round(h) - bodyY - 8);
            g.pose().pushMatrix();
            g.pose().translate(0.0f, bodyShift);
            if (this.activeTab == Tab.DM) {
                this.partyInputX0 = 0.0f;
                this.partyInputY0 = 0.0f;
                this.partyInputX1 = 0.0f;
                this.partyInputY1 = 0.0f;
                renderDmTab(g, ix + 12, bodyY, iw - 24, bodyH, bodyAlpha, now, dt, mx, my);
            } else {
                this.dmInputX0 = 0.0f;
                this.dmInputY0 = 0.0f;
                this.dmInputX1 = 0.0f;
                this.dmInputY1 = 0.0f;
                if (this.activeTab == Tab.PARTY) {
                    renderPartyVoiceTab(g, ix + 12, bodyY, iw - 24, bodyH, bodyAlpha, now, dt, mx, my);
                } else {
                    this.partyInputX0 = 0.0f;
                    this.partyInputY0 = 0.0f;
                    this.partyInputX1 = 0.0f;
                    this.partyInputY1 = 0.0f;
                    renderInvitesTab(g, ix + 12, bodyY, iw - 24, bodyH, bodyAlpha, now, dt, mx, my);
                }
            }
            g.pose().popMatrix();
        }

        g.disableScissor();

        // Floating crisp tooltip rendered unclipped above any hovered icon button
        if (this.hoveredTooltip != null && !this.hoveredTooltip.isBlank() && openP > 0.8f) {
            int tw = ObsidianUiFont.width(this.font, this.hoveredTooltip) + 12;
            int th = 16;
            int tx = Math.max(6, Math.min(this.width - tw - 6, Math.round(this.tipAnchorX - tw * 0.5f)));
            int ty = Math.max(4, Math.round(this.tipAnchorY - th - 5));
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, ty, tw, th, 0xF0111118);
            g.fill(tx + 5, ty, tx + tw - 5, ty + 1, 0x66A855F7);
            ObsidianUiFont.text(g, this.font, this.hoveredTooltip, tx + 6, ty + 4, 0xFFFFFFFF, false);
        }

        super.extractRenderState(g);
    }

    private void renderMusicPlayerCard(
            GuiGraphicsExtractor g, int cx, int cy, int cw, int ch,
            int accent, int alpha, long now, float dt, double mx, double my
    ) {
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, cx, cy, cw, ch, argb(Math.round(alpha * 0.14f), accent));
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, cx + 1, cy + 1, cw - 2, ch - 2, argb(Math.round(alpha * 0.90f), 0x101016));

        boolean active = ObsidianDynamicIsland.isMediaActive();
        boolean playing = ObsidianDynamicIsland.isMediaPlaying();
        boolean hasCover = ObsidianDynamicIsland.isHasMediaCover();

        // 52x52 Album Art
        int art = 52;
        int ax = cx + 10;
        int ay = cy + 10;
        if (active && hasCover) {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, ax - 1, ay - 1, art + 2, art + 2, argb(Math.round(alpha * 0.45f), accent));
            g.blit(GuiPipeline.TEXTURED, ObsidianDynamicIsland.getCoverTexId(), ax, ay, 0f, 0f, art, art, art, art, art, art, argb(alpha, 0xFFFFFF));
            ObsidianDynamicIsland.maskRoundedCornersBlack(g, ax, ay, art, art);
        } else {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, ax, ay, art, art, argb(Math.round(alpha * 0.28f), accent));
            ObsidianDynamicIsland.drawIcon(g, ObsidianDynamicIsland.TEX_MUSIC, ax + 14.0f, ay + 14.0f, 24.0f, argb(alpha, 0xE9D5FF));
        }

        // Title, Artist & Live 5-Bar Equalizer (integer-aligned 1.0f text)
        int tx = ax + art + 11;
        int maxTextW = Math.max(60, (cx + cw - 36) - tx);
        String title = active ? ObsidianDynamicIsland.getCurrentMediaTitle() : "Nessuna musica in corso";
        String artist = active
                ? (ObsidianDynamicIsland.getCurrentMediaArtist().isBlank() ? "Spotify / Media PC" : ObsidianDynamicIsland.getCurrentMediaArtist())
                : "Avvia Spotify, YouTube o Browser";
        ObsidianUiFont.text(g, this.font, ObsidianDynamicIsland.truncate(this.font, title, maxTextW), tx, cy + 10, argb(alpha, 0xFFFFFF), false);
        ObsidianUiFont.text(g, this.font, ObsidianDynamicIsland.truncate(this.font, artist, maxTextW), tx, cy + 21, argb(alpha, 0x9CA3AF), false);

        if (playing) {
            ObsidianDynamicIsland.drawIosWaveform(g, cx + cw - 32, cy + 32, 5, 13, now,
                    argb(alpha, accent), argb(alpha, 0xFFFFFF));
        }

        // Real Spotify timeline progress bar
        int barX = tx;
        int barY = cy + 36;
        int barW = Math.max(50, (cx + cw - 14) - barX);
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, barX, barY, barW, 3, argb(Math.round(alpha * 0.22f), 0xFFFFFF));
        float liveProg = ObsidianDynamicIsland.getLiveMediaProgress();
        float prog = liveProg >= 0.0f
                ? liveProg
                : (playing ? (float) ((Math.sin(now * 0.0008) * 0.5 + 0.5) * 0.55 + 0.25) : 0.0f);
        if (prog > 0.01f) {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, barX, barY, Math.max(4, barW * prog), 3, argb(alpha, accent));
        }
        long durMs = ObsidianDynamicIsland.getMediaDurationMs();
        if (active && durMs > 0L) {
            String curTime = formatMs(ObsidianDynamicIsland.getLiveMediaPositionMs());
            String totTime = formatMs(durMs);
            ObsidianUiFont.text(g, this.font, curTime, barX, cy + 43, argb(Math.round(alpha * 0.72f), 0x9CA3AF), false);
            ObsidianUiFont.text(g, this.font, totTime, barX + barW - ObsidianUiFont.width(this.font, totTime), cy + 43, argb(Math.round(alpha * 0.72f), 0x9CA3AF), false);
        }

        // Circular SDF Transport Controls (Prev / Play-Pause Hero / Next)
        float midX = barX + barW * 0.5f;
        float ctrlCy = cy + 54.5f;
        drawCircleIconBtn(g, "prev", midX - 30.0f, ctrlCy, 10.0f, 9.5f,
                ObsidianDynamicIsland.TEX_PREV, 0x23232E, 0x38384A, 0xFFFFFF,
                alpha, now, dt, mx, my, "Precedente",
                () -> ObsidianDynamicIsland.sendMediaControlAsync("previous", null));
        drawCircleIconBtn(g, "play", midX, ctrlCy, 12.0f, 11.0f,
                playing ? ObsidianDynamicIsland.TEX_PAUSE : ObsidianDynamicIsland.TEX_PLAY,
                0xF3F4F6, 0xFFFFFF, 0x09090B,
                alpha, now, dt, mx, my, playing ? "Pausa" : "Riproduci",
                () -> ObsidianDynamicIsland.sendMediaControlAsync("playpause", null));
        drawCircleIconBtn(g, "next", midX + 30.0f, ctrlCy, 10.0f, 9.5f,
                ObsidianDynamicIsland.TEX_NEXT, 0x23232E, 0x38384A, 0xFFFFFF,
                alpha, now, dt, mx, my, "Successiva",
                () -> ObsidianDynamicIsland.sendMediaControlAsync("next", null));
    }

    private void drawCircleIconBtn(
            GuiGraphicsExtractor g,
            String key,
            float cx,
            float cy,
            float radius,
            float iconSize,
            Identifier iconTex,
            int bgRgb,
            int hoverBgRgb,
            int fgRgb,
            int alpha,
            long now,
            float dt,
            double mx,
            double my,
            String tooltip,
            Runnable action
    ) {
        double dist = Math.hypot(mx - cx, my - cy);
        boolean hov = dist <= radius + 1.5;
        float hv = hover(key, hov, dt);
        float ps = pressScale(key, now);
        if (hov && tooltip != null) {
            registerTooltip(tooltip, cx, cy - radius);
        }

        int drawBg = hv > 0.05f ? lerpRgb(bgRgb, hoverBgRgb, hv) : bgRgb;
        float effR = radius * ps;
        if (hv > 0.08f) {
            ObsidianDynamicIsland.drawSmoothCircle(g, cx, cy, effR + 1.4f, argb(Math.round(alpha * 0.25f * hv), 0xFFFFFF));
        }
        ObsidianDynamicIsland.drawSmoothCircle(g, cx, cy, effR, argb(alpha, drawBg));
        float effIcon = iconSize * ps;
        ObsidianDynamicIsland.drawIcon(g, iconTex, cx - effIcon * 0.5f, cy - effIcon * 0.5f, effIcon, argb(alpha, fgRgb));

        this.clickZones.add(new ClickZone(key, cx - radius - 1.5f, cy - radius - 1.5f, cx + radius + 1.5f, cy + radius + 1.5f, () -> {
            this.pressMap.put(key, System.currentTimeMillis());
            action.run();
        }));
    }

    private static int lerpRgb(int a, int b, float t) {
        float c = clamp01(t);
        int ar = (a >> 16) & 0xFF, ag = (a >> 8) & 0xFF, ab = a & 0xFF;
        int br = (b >> 16) & 0xFF, bg = (b >> 8) & 0xFF, bb = b & 0xFF;
        int r = Math.round(ar + (br - ar) * c);
        int gr = Math.round(ag + (bg - ag) * c);
        int bl = Math.round(ab + (bb - ab) * c);
        return (r << 16) | (gr << 8) | bl;
    }

    private void renderDmTab(
            GuiGraphicsExtractor g, int tx, int ty, int tw, int th,
            int alpha, long now, float dt, double mx, double my
    ) {
        List<String> friends = getOrderedFriends();
        int chipX = tx;
        int maxChips = Math.min(4, friends.size());
        for (int i = 0; i < maxChips; i++) {
            String uname = friends.get(i);
            boolean sel = uname.equalsIgnoreCase(this.selectedFriend);
            String label = ObsidianDynamicIsland.truncate(this.font, uname, 66);
            int cw = Math.max(46, ObsidianUiFont.width(this.font, label) + 12);
            if (chipX + cw > tx + tw) break;
            boolean cHov = mx >= chipX && mx <= chipX + cw && my >= ty && my <= ty + 17;
            float chv = hover("dm_f_" + i, cHov, dt);
            int baseRgb = sel ? 0x6D28D9 : 0x1D1D26;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, chipX, ty, cw, 17,
                    argb(Math.round(alpha * (sel ? 0.96f : (0.76f + 0.2f * chv))), brightenRgb(baseRgb, Math.round(22 * chv))));
            ObsidianUiFont.text(g, this.font, label, chipX + 6, ty + 5, argb(alpha, (sel || cHov) ? 0xFFFFFF : 0xCBD5E1), false);
            final String chosen = uname;
            this.clickZones.add(new ClickZone("dm_f_" + i, chipX, ty, chipX + cw, ty + 17, () -> {
                this.selectedFriend = chosen;
                updateReplyHint();
                syncReplyBoxVisibility();
            }));
            chipX += cw + 4;
        }

        int msgTop = ty + 22;
        int msgBot = ty + th - 26;
        if (this.selectedFriend.isBlank()) {
            ObsidianUiFont.text(g, this.font, "Nessun amico con chat disponibile", tx + 8, msgTop + 18, argb(alpha, 0x9CA3AF), false);
        } else {
            List<ObsidianDynamicIsland.DmItem> thread = ObsidianDynamicIsland.getCachedDmsWith(this.selectedFriend);
            String self = ObsidianDynamicIsland.getSelfUsername();
            int y = msgBot - 4;
            for (int i = thread.size() - 1; i >= 0 && y >= msgTop + 10; i--) {
                ObsidianDynamicIsland.DmItem m = thread.get(i);
                boolean mine = !self.isBlank() && m.from().equalsIgnoreCase(self);
                String line = ObsidianDynamicIsland.truncate(this.font, m.text(), tw - 54);
                int bw = ObsidianUiFont.width(this.font, line) + 12;
                int bh = 16;
                int bx = mine ? (tx + tw - bw) : tx;
                int by = y - bh;
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, bx, by, bw, bh,
                        argb(alpha, mine ? 0x6D28D9 : 0x20202A));
                ObsidianUiFont.text(g, this.font, line, bx + 6, by + 4, argb(alpha, 0xFFFFFF), false);
                y = by - 3;
            }
        }

        // Reply input + circular send icon button
        int inpY = ty + th - 21;
        int inpW = tw - 26;
        this.dmInputX0 = tx;
        this.dmInputY0 = inpY;
        this.dmInputX1 = tx + inpW;
        this.dmInputY1 = inpY + 20;
        if (this.replyBox != null) {
            this.replyBox.setX(tx + 7);
            this.replyBox.setY(inpY + 6);
            this.replyBox.setWidth(inpW - 14);
        }
        boolean focused = this.replyBox != null && this.replyBox.isFocused();
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, inpY, inpW, 20, argb(alpha, focused ? 0x22222E : 0x181820));
        if (focused) {
            g.fill(tx + 6, inpY + 19, tx + inpW - 6, inpY + 20, argb(alpha, 0x7C3AED));
        }
        drawCircleIconBtn(g, "btn_send", tx + tw - 10.5f, inpY + 10.0f, 10.0f, 10.0f,
                ObsidianDynamicIsland.TEX_SEND, 0x7C3AED, 0x9333EA, 0xFFFFFF,
                alpha, now, dt, mx, my, "Invia DM", this::submitDmReply);
    }

    private void renderPartyVoiceTab(
            GuiGraphicsExtractor g, int tx, int ty, int tw, int th,
            int alpha, long now, float dt, double mx, double my
    ) {
        boolean voiceOn = ObsidianVoiceEngine.isVoiceEnabled();
        boolean muted = ObsidianVoiceEngine.isMuted();
        boolean ptt = ObsidianVoiceEngine.isPushToTalk();
        boolean loopback = ObsidianVoiceEngine.isLoopbackEnabled();
        boolean connected = ObsidianVoiceEngine.isMqttConnected();
        boolean aecOn = ObsidianVoiceEngine.isEchoCancellation();
        boolean globalOn = ObsidianVoiceEngine.isPartyGlobalVoice();
        boolean inParty = ObsidianPartyManager.isInParty();
        boolean noMic = voiceOn && !muted && "no-mic".equals(ObsidianVoiceEngine.getMicStatus());

        // 1. Discord-Style Voice Control Dock (height 54px)
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, ty, tw, 54, argb(alpha, 0x14141D));

        int dotRgb = !voiceOn ? 0x6B7280 : (connected ? 0x34D399 : 0xFBBF24);
        ObsidianDynamicIsland.drawSmoothCircle(g, tx + 11.5f, ty + 11.5f, 3.0f, argb(alpha, dotRgb));

        String vTitle = !voiceOn
                ? "Voice Disattivo"
                : (loopback
                        ? "Test Microfono (Eco)"
                        : (muted
                                ? "Mic Mutato"
                                : (noMic
                                        ? "Nessun Microfono"
                                        : (ptt ? "Push-to-Talk [V]" : "Voice Connesso"))));
        int vColor = !voiceOn ? 0x9CA3AF : (loopback ? 0x22D3EE : (muted ? 0xF87171 : (noMic ? 0xFBBF24 : 0x34D399)));
        ObsidianUiFont.text(g, this.font, vTitle, tx + 19, ty + 8, argb(alpha, vColor), false);

        // Live 12-segment rounded mic level meter on top-right
        float lvl = ObsidianVoiceEngine.getSelfLevel();
        int barX = tx + tw - 58;
        int barY = ty + 8;
        for (int s = 0; s < 12; s++) {
            float thresh = (s + 1) * 0.075f;
            boolean lit = !muted && voiceOn && lvl >= thresh;
            int segCol = lit ? (s >= 9 ? 0xF59E0B : (loopback ? 0x22D3EE : 0x34D399)) : 0x272734;
            g.fill(barX + s * 4, barY, barX + s * 4 + 3, barY + 7, argb(alpha, segCol));
        }

        // Centered Discord-Style Circular Icon Bar (zero cramped text labels!)
        int btnCount = inParty ? 8 : 7;
        float spacing = 34.0f;
        float btnCy = ty + 36.0f;
        float firstCx = tx + tw * 0.5f - (btnCount - 1) * spacing * 0.5f;
        float r = 12.0f;
        float ic = 11.5f;
        int slot = 0;

        // 1. Mute / Unmute Mic
        drawCircleIconBtn(g, "v_mute", firstCx + spacing * slot++, btnCy, r, ic,
                muted ? ObsidianDynamicIsland.TEX_MIC_OFF : ObsidianDynamicIsland.TEX_MIC_ON,
                muted ? 0xDC2626 : 0x272733, muted ? 0xEF4444 : 0x3B3B4E, 0xFFFFFF,
                alpha, now, dt, mx, my, muted ? "Attiva Mic [V]" : "Muta Mic [V]",
                ObsidianVoiceEngine::toggleMute);

        // 2. Push-to-Talk
        drawCircleIconBtn(g, "v_ptt", firstCx + spacing * slot++, btnCy, r, ic,
                ObsidianDynamicIsland.TEX_PTT,
                ptt ? 0x7C3AED : 0x272733, ptt ? 0x9333EA : 0x3B3B4E, 0xFFFFFF,
                alpha, now, dt, mx, my, ptt ? "Push-to-Talk: ON [Tieni V]" : "Rilevamento Voce Auto",
                ObsidianVoiceEngine::togglePushToTalk);

        // 3. AEC Echo Cancellation
        drawCircleIconBtn(g, "v_aec", firstCx + spacing * slot++, btnCy, r, ic,
                ObsidianDynamicIsland.TEX_AEC,
                aecOn ? 0x7C3AED : 0x272733, aecOn ? 0x9333EA : 0x3B3B4E, 0xFFFFFF,
                alpha, now, dt, mx, my, aecOn ? "Filtro Anti-Eco AEC: ON" : "Filtro Anti-Eco AEC: OFF",
                ObsidianVoiceEngine::toggleEchoCancellation);

        // 4. Echo Test Loopback (Headphones)
        drawCircleIconBtn(g, "v_loop", firstCx + spacing * slot++, btnCy, r, ic,
                ObsidianDynamicIsland.TEX_HEADPHONES,
                loopback ? 0x0891B2 : 0x272733, loopback ? 0x06B6D4 : 0x3B3B4E, 0xFFFFFF,
                alpha, now, dt, mx, my, loopback ? "Disattiva Test Eco" : "Test Microfono (Eco)",
                ObsidianVoiceEngine::toggleLoopback);

        // 5. Global Party Voice vs 3D Proximity
        drawCircleIconBtn(g, "v_glob", firstCx + spacing * slot++, btnCy, r, ic,
                ObsidianDynamicIsland.TEX_GLOBE,
                globalOn ? 0x6D28D9 : 0x272733, globalOn ? 0x7C3AED : 0x3B3B4E, 0xFFFFFF,
                alpha, now, dt, mx, my, globalOn ? "Voce Party Ovunque: ON" : "Solo Prossimita 3D",
                ObsidianVoiceEngine::togglePartyGlobalVoice);

        // 6. Switch Active Microphone Device
        String micRaw = ObsidianVoiceEngine.getActiveMicName();
        String micTip = (micRaw == null || micRaw.isBlank() || "default".equalsIgnoreCase(micRaw))
                ? "Cambia Mic (Default)"
                : "Mic: " + ObsidianDynamicIsland.truncate(this.font, micRaw, 120);
        drawCircleIconBtn(g, "v_dev", firstCx + spacing * slot++, btnCy, r, ic,
                ObsidianDynamicIsland.TEX_MIC_SWITCH,
                0x272733, 0x3B3B4E, 0xE2E8F0,
                alpha, now, dt, mx, my, micTip,
                ObsidianVoiceEngine::cycleInputDevice);

        if (inParty) {
            // 7. Warp Party
            drawCircleIconBtn(g, "p_warp", firstCx + spacing * slot++, btnCy, r, ic,
                    ObsidianDynamicIsland.TEX_WARP,
                    0x6D28D9, 0x7C3AED, 0xFFFFFF,
                    alpha, now, dt, mx, my, "Warp Party qui",
                    ObsidianPartyManager::warpPartyAsync);
            // 8. Leave / Hangup Party (Discord red)
            drawCircleIconBtn(g, "p_leave", firstCx + spacing * slot, btnCy, r, ic,
                    ObsidianDynamicIsland.TEX_LEAVE,
                    0xDC2626, 0xEF4444, 0xFFFFFF,
                    alpha, now, dt, mx, my, "Esci dal Party",
                    ObsidianPartyManager::leavePartyAsync);
        } else {
            // 7. Create Party
            drawCircleIconBtn(g, "p_create", firstCx + spacing * slot, btnCy, r, ic,
                    ObsidianDynamicIsland.TEX_PLUS,
                    0x7C3AED, 0x9333EA, 0xFFFFFF,
                    alpha, now, dt, mx, my, "Crea Nuovo Party",
                    ObsidianPartyManager::createPartyAsync);
        }

        // 2. Pending Party Invite Banner (if any)
        int rowY = ty + 59;
        int inpY = ty + th - 21;
        List<ObsidianPartyManager.PartyInviteState> pInvs = ObsidianPartyManager.getPendingInvites();
        if (!pInvs.isEmpty()) {
            ObsidianPartyManager.PartyInviteState pi = pInvs.get(0);
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 20, argb(alpha, 0x2E1065));
            ObsidianUiFont.text(g, this.font, ObsidianDynamicIsland.truncate(this.font, "Invito da " + pi.from(), tw - 108),
                    tx + 8, rowY + 6, argb(alpha, 0xE9D5FF), false);
            drawSmallActionPill(g, "p_acc_top", tx + tw - 96, rowY + 2, 46, 16, "Entra", 0x059669, alpha, now, dt, mx, my,
                    () -> ObsidianPartyManager.acceptInviteAsync(pi.partyId(), pi.from()));
            drawSmallActionPill(g, "p_dec_top", tx + tw - 46, rowY + 2, 40, 16, "No", 0x3F3F46, alpha, now, dt, mx, my,
                    () -> ObsidianPartyManager.declineInviteAsync(pi.partyId()));
            rowY += 24;
        }

        // 3. Party Members List
        List<ObsidianPartyManager.PartyMemberState> members = ObsidianPartyManager.getPartyMembers();
        if (!inParty) {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 22, argb(alpha, 0x15151E));
            ObsidianUiFont.text(g, this.font, "Nessun party attivo - invita qui sotto", tx + 10, rowY + 7, argb(alpha, 0x9CA3AF), false);
            rowY += 26;
        } else {
            int maxRows = Math.min(3, members.size());
            for (int i = 0; i < maxRows && rowY + 16 < inpY - 18; i++) {
                ObsidianPartyManager.PartyMemberState m = members.get(i);
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 16, argb(alpha, 0x171722));
                String roleTag = "leader".equalsIgnoreCase(m.role()) ? "Leader" : "Membro";
                ObsidianUiFont.text(g, this.font, m.username() + " \u2022 " + roleTag, tx + 8, rowY + 4, argb(alpha, 0xFFFFFF), false);
                String hp = m.hp() + " HP";
                ObsidianUiFont.text(g, this.font, hp, tx + tw - ObsidianUiFont.width(this.font, hp) - 8, rowY + 4, argb(alpha, 0xFB7185), false);
                rowY += 18;
            }
        }

        // 4. Quick-invite chips
        Set<String> excluded = new LinkedHashSet<>();
        String selfName = ObsidianDynamicIsland.getSelfUsername();
        if (selfName != null && !selfName.isBlank()) excluded.add(selfName.toLowerCase(Locale.ROOT));
        if (this.minecraft != null && this.minecraft.player != null && this.minecraft.player.getGameProfile() != null) {
            excluded.add(this.minecraft.player.getGameProfile().name().toLowerCase(Locale.ROOT));
        }
        for (ObsidianPartyManager.PartyMemberState m : members) {
            excluded.add(m.username().toLowerCase(Locale.ROOT));
        }
        List<String> candidates = new ArrayList<>();
        Set<String> addedLow = new LinkedHashSet<>();
        for (ObsidianDynamicIsland.FriendItem f : ObsidianDynamicIsland.getCachedFriends()) {
            String fl = f.username().toLowerCase(Locale.ROOT);
            if (f.online() && !excluded.contains(fl) && addedLow.add(fl)) {
                candidates.add(f.username());
                if (candidates.size() >= 3) break;
            }
        }
        if (candidates.size() < 3 && this.minecraft != null && this.minecraft.level != null) {
            for (Player p : this.minecraft.level.players()) {
                if (p.getGameProfile() == null) continue;
                String pn = p.getGameProfile().name();
                String pl = pn.toLowerCase(Locale.ROOT);
                if (!excluded.contains(pl) && addedLow.add(pl)) {
                    candidates.add(pn);
                    if (candidates.size() >= 3) break;
                }
            }
        }
        if (candidates.size() < 3) {
            for (ObsidianDynamicIsland.FriendItem f : ObsidianDynamicIsland.getCachedFriends()) {
                String fl = f.username().toLowerCase(Locale.ROOT);
                if (!excluded.contains(fl) && addedLow.add(fl)) {
                    candidates.add(f.username());
                    if (candidates.size() >= 3) break;
                }
            }
        }
        if (!candidates.isEmpty() && rowY + 16 <= inpY - 4) {
            int ix = tx;
            for (int i = 0; i < candidates.size(); i++) {
                final String target = candidates.get(i);
                String lbl = "+ " + ObsidianDynamicIsland.truncate(this.font, target, 62);
                int cw = Math.min(104, ObsidianUiFont.width(this.font, lbl) + 12);
                if (ix + cw > tx + tw) break;
                drawSmallActionPill(g, "p_inv_" + i, ix, rowY, cw, 16, lbl, 0x2E1065, alpha, now, dt, mx, my, () -> {
                    ObsidianPartyManager.invitePlayerAsync(target);
                    ObsidianDynamicIsland.showNotice("Invito Party Inviato", "Invito inviato a " + target, 0xA855F7);
                });
                ix += cw + 4;
            }
        }

        // 5. Direct Party Invite Input + Circular Plus Invite Button
        int inpW = tw - 26;
        this.partyInputX0 = tx;
        this.partyInputY0 = inpY;
        this.partyInputX1 = tx + inpW;
        this.partyInputY1 = inpY + 20;
        if (this.partyInviteBox != null) {
            this.partyInviteBox.setX(tx + 7);
            this.partyInviteBox.setY(inpY + 6);
            this.partyInviteBox.setWidth(inpW - 14);
        }
        boolean focused = this.partyInviteBox != null && this.partyInviteBox.isFocused();
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, inpY, inpW, 20, argb(alpha, focused ? 0x22222E : 0x181820));
        if (focused) {
            g.fill(tx + 6, inpY + 19, tx + inpW - 6, inpY + 20, argb(alpha, 0x7C3AED));
        }
        drawCircleIconBtn(g, "p_inv_send", tx + tw - 10.5f, inpY + 10.0f, 10.0f, 10.0f,
                ObsidianDynamicIsland.TEX_PLUS, 0x7C3AED, 0x9333EA, 0xFFFFFF,
                alpha, now, dt, mx, my, "Invita nel Party", this::submitPartyInvite);
    }

    private void renderInvitesTab(
            GuiGraphicsExtractor g, int tx, int ty, int tw, int th,
            int alpha, long now, float dt, double mx, double my
    ) {
        List<ObsidianPartyManager.PartyInviteState> pInvs = ObsidianPartyManager.getPendingInvites();
        List<ObsidianDynamicIsland.InviteItem> wInvs = ObsidianDynamicIsland.getCachedInvites();
        List<String> fReqs = ObsidianDynamicIsland.getCachedRequests();

        int rowY = ty;
        int rendered = 0;

        for (ObsidianPartyManager.PartyInviteState pi : pInvs) {
            if (rowY + 26 > ty + th) break;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 24, argb(alpha, 0x1E1633));
            ObsidianUiFont.text(g, this.font, "Party da " + pi.from(), tx + 8, rowY + 8, argb(alpha, 0xE9D5FF), false);
            drawSmallActionPill(g, "pa_" + rendered, tx + tw - 104, rowY + 4, 48, 16, "Entra", 0x059669, alpha, now, dt, mx, my,
                    () -> ObsidianPartyManager.acceptInviteAsync(pi.partyId(), pi.from()));
            drawSmallActionPill(g, "pd_" + rendered, tx + tw - 52, rowY + 4, 46, 16, "Rifiuta", 0x3F3F46, alpha, now, dt, mx, my,
                    () -> ObsidianPartyManager.declineInviteAsync(pi.partyId()));
            rowY += 28;
            rendered++;
        }

        for (ObsidianDynamicIsland.InviteItem wi : wInvs) {
            if (rowY + 26 > ty + th) break;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 24, argb(alpha, 0x11241E));
            ObsidianUiFont.text(g, this.font, "Mondo: " + ObsidianDynamicIsland.truncate(this.font, wi.from() + " - " + wi.worldName(), 178),
                    tx + 8, rowY + 8, argb(alpha, 0xA7F3D0), false);
            final String code = wi.roomCode();
            final String dir = wi.directAddress();
            final String wn = wi.worldName();
            drawSmallActionPill(g, "wa_" + rendered, tx + tw - 58, rowY + 4, 52, 16, "Entra", 0x059669, alpha, now, dt, mx, my, () -> {
                if (this.minecraft != null) {
                    startClosing();
                    ObsidianFriendsScreen.joinHostedWorldAsync(this.minecraft, code, dir, wn);
                }
            });
            rowY += 28;
            rendered++;
        }

        for (String req : fReqs) {
            if (rowY + 26 > ty + th) break;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 24, argb(alpha, 0x171A26));
            ObsidianUiFont.text(g, this.font, "Amicizia da " + req, tx + 8, rowY + 8, argb(alpha, 0xE2E8F0), false);
            drawSmallActionPill(g, "fa_" + rendered, tx + tw - 104, rowY + 4, 48, 16, "Accetta", 0x059669, alpha, now, dt, mx, my,
                    () -> ObsidianDynamicIsland.sendFriendActionAsync("accept", req, null));
            drawSmallActionPill(g, "fd_" + rendered, tx + tw - 52, rowY + 4, 46, 16, "No", 0x3F3F46, alpha, now, dt, mx, my,
                    () -> ObsidianDynamicIsland.sendFriendActionAsync("decline", req, null));
            rowY += 28;
            rendered++;
        }

        if (rendered == 0) {
            ObsidianUiFont.text(g, this.font, "Nessun invito o richiesta in attesa", tx + 10, ty + 22, argb(alpha, 0x9CA3AF), false);
        }
    }

    private void drawSmallActionPill(
            GuiGraphicsExtractor g, String key, float bx, float by, float bw, float bh,
            String label, int rgb, int alpha, long now, float dt, double mx, double my, Runnable action
    ) {
        boolean hov = mx >= bx && mx <= bx + bw && my >= by && my <= by + bh;
        float hv = hover(key, hov, dt);
        int shaded = brightenRgb(rgb, Math.round(28 * hv));
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, bx, by, bw, bh, argb(alpha, shaded));
        if (hv > 0.1f && bw > 14) {
            g.fill(Math.round(bx + 4), Math.round(by),
                    Math.round(bx + bw - 4), Math.round(by + 1),
                    argb(Math.round(alpha * 0.35f * hv), 0xFFFFFF));
        }
        int lw = ObsidianUiFont.width(this.font, label);
        // Integer-aligned exact 1.0f text (zero scaling pixelation)
        ObsidianUiFont.text(g, this.font, label, Math.round(bx + (bw - lw) * 0.5f), Math.round(by + (bh - 8) * 0.5f), argb(alpha, 0xFFFFFF), false);

        this.clickZones.add(new ClickZone(key, bx, by, bx + bw, by + bh, action));
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        if (this.closing) return true;
        if (event != null && event.isLeftMouse()) {
            double mx = event.x();
            double my = event.y();
            for (int i = this.clickZones.size() - 1; i >= 0; i--) {
                ClickZone z = this.clickZones.get(i);
                if (z.hit(mx, my)) {
                    playClickSound();
                    this.pressMap.put(z.key(), System.currentTimeMillis());
                    z.action().run();
                    return true;
                }
            }
            if (this.activeTab == Tab.DM && this.replyBox != null && this.replyBox.isVisible()
                    && mx >= this.dmInputX0 && mx <= this.dmInputX1
                    && my >= this.dmInputY0 && my <= this.dmInputY1) {
                this.setFocused(this.replyBox);
                this.replyBox.setFocused(true);
                super.mouseClicked(event, doubled);
                return true;
            }
            if (this.activeTab == Tab.PARTY && this.partyInviteBox != null && this.partyInviteBox.isVisible()
                    && mx >= this.partyInputX0 && mx <= this.partyInputX1
                    && my >= this.partyInputY0 && my <= this.partyInputY1) {
                this.setFocused(this.partyInviteBox);
                this.partyInviteBox.setFocused(true);
                super.mouseClicked(event, doubled);
                return true;
            }
            float panelW = Math.min(EXPANDED_W, this.width - 24.0f);
            float panelH = Math.min(EXPANDED_H, this.height - 16.0f);
            float left = (this.width - panelW) * 0.5f;
            if (mx < left || mx > left + panelW || my > panelH) {
                startClosing();
                return true;
            }
        }
        return super.mouseClicked(event, doubled);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event != null) {
            int k = event.key();
            boolean boxFocused = (this.replyBox != null && this.replyBox.isFocused())
                    || (this.partyInviteBox != null && this.partyInviteBox.isFocused());
            if (k == InputConstants.KEY_ESCAPE
                    || ((k == InputConstants.KEY_I || k == InputConstants.KEY_P) && !boxFocused)) {
                startClosing();
                return true;
            }
            if (k == InputConstants.KEY_RETURN || k == InputConstants.KEY_NUMPADENTER) {
                if (this.replyBox != null && this.replyBox.isFocused() && this.activeTab == Tab.DM) {
                    submitDmReply();
                    return true;
                }
                if (this.partyInviteBox != null && this.partyInviteBox.isFocused() && this.activeTab == Tab.PARTY) {
                    submitPartyInvite();
                    return true;
                }
            }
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

    private static float smoothstep(float edge0, float edge1, float x) {
        float t = clamp01((x - edge0) / Math.max(0.0001f, edge1 - edge0));
        return t * t * (3.0f - 2.0f * t);
    }

    private static float clamp01(float v) {
        return v < 0.0f ? 0.0f : (v > 1.0f ? 1.0f : v);
    }

    private static int argb(int alpha, int rgb) {
        return ((Math.max(0, Math.min(255, alpha))) << 24) | (rgb & 0xFFFFFF);
    }
}
