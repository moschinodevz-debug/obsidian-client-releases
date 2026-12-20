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
 * Redesigned iPhone 16 Pro Live Activity Expanded Dynamic Island (hotkey I / P):
 * - Flush pure-OLED bezel-merged squircle card with spring physics.
 * - Top Music Player featuring 52x52 rounded album cover art + ambient cover glow,
 *   live 5-bar accent equalizer, animated progress bar, and crisp transport controls.
 * - 3 Smooth Tabs: DM, Party & Voice, Inviti.
 */
public class ObsidianExpandedIslandScreen extends Screen {

    private enum Tab { DM, PARTY, INVITES }

    private record ClickZone(String key, float x0, float y0, float x1, float y1, Runnable action) {
        boolean hit(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private static final float EXPANDED_W = 352.0f;
    private static final float EXPANDED_H = 266.0f;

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
    private float tabSlide = 0.0f; // 0 = DM, 1 = PARTY, 2 = INVITES
    private final Map<String, Float> hoverMap = new ConcurrentHashMap<>();
    private final Map<String, Long> pressMap = new ConcurrentHashMap<>();
    private final List<ClickZone> clickZones = new ArrayList<>();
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
        int r = Math.min(255, ((rgb >> 16) & 0xFF) + delta);
        int gr = Math.min(255, ((rgb >> 8) & 0xFF) + delta);
        int b = Math.min(255, (rgb & 0xFF) + delta);
        return (r << 16) | (gr << 8) | b;
    }

    public ObsidianExpandedIslandScreen() {
        this(null);
    }

    public ObsidianExpandedIslandScreen(String openTab) {
        super(Component.literal("Dynamic Island"));
        this.initialTabRequest = openTab;
        this.curW = Math.max(54.0f, ObsidianDynamicIsland.getIslandWidth());
        this.curH = Math.max(10.5f, ObsidianDynamicIsland.getIslandHeight());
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

        int left = Math.round((this.width - Math.min(EXPANDED_W, this.width - 24.0f)) * 0.5f);
        int panelW = Math.round(Math.min(EXPANDED_W, this.width - 24.0f));
        int panelH = Math.round(Math.min(EXPANDED_H, this.height - 20.0f));
        int boxX = left + 18;
        int boxY = panelH - 27;
        int boxW = panelW - 86;

        String prevText = this.replyBox != null ? this.replyBox.getValue() : "";
        this.replyBox = new EditBox(this.font, boxX, boxY, boxW, 14, Component.literal("Rispondi DM"));
        this.replyBox.setBordered(false);
        this.replyBox.setMaxLength(280);
        this.replyBox.setTextColor(0xFFFFFFFF);
        this.replyBox.setValue(prevText);
        updateReplyHint();
        this.addRenderableWidget(this.replyBox);

        String prevPartyInv = this.partyInviteBox != null ? this.partyInviteBox.getValue() : "";
        int pBoxW = panelW - 88;
        int pBoxY = panelH - 46;
        this.partyInviteBox = new EditBox(this.font, boxX, pBoxY, pBoxW, 14, Component.literal("Invita nickname"));
        this.partyInviteBox.setBordered(false);
        this.partyInviteBox.setMaxLength(32);
        this.partyInviteBox.setTextColor(0xFFFFFFFF);
        this.partyInviteBox.setHint(Component.literal("Invita nickname...").withColor(0xFF7C7C86));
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
        boolean fullyOpen = !this.closing && this.curH > Math.min(EXPANDED_H, this.height - 20.0f) - 24.0f;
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
        float next = cur + (target - cur) * Math.min(1.0f, dt * 16.0f);
        this.hoverMap.put(key, next);
        return next;
    }

    private float pressScale(String key, long now) {
        Long ts = this.pressMap.get(key);
        if (ts == null) return 1.0f;
        long age = now - ts;
        if (age >= 180L) return 1.0f;
        return 1.0f - 0.11f * (float) Math.sin((age / 180.0) * Math.PI);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        if (g == null) return;
        long now = System.currentTimeMillis();
        if (!this.closing && now - this.lastBgRefreshMs > 1200L && this.minecraft != null) {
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

        float stiffness = this.closing ? 520.0f : 390.0f;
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

        float openP = clamp01((this.curH - restH) / Math.max(10.0f, maxTargetH - restH));
        int dimAlpha = Math.round(openP * 76.0f);
        if (dimAlpha > 1) {
            g.fill(0, 0, this.width, this.height, dimAlpha << 24);
        }

        float targetSlide = this.activeTab == Tab.DM ? 0.0f : (this.activeTab == Tab.PARTY ? 1.0f : 2.0f);
        this.tabSlide += (targetSlide - this.tabSlide) * Math.min(1.0f, dt * 15.0f);

        float bodyLeftX = this.width * 0.5f - this.curW * 0.5f;
        ObsidianDynamicIsland.drawBezelMergedNotchSubpixel(g, bodyLeftX, this.curW, this.curH);

        syncReplyBoxVisibility();
        this.clickZones.clear();

        double mx = this.minecraft != null && this.minecraft.mouseHandler != null
                ? this.minecraft.mouseHandler.getScaledXPos(this.minecraft.getWindow())
                : -1;
        double my = this.minecraft != null && this.minecraft.mouseHandler != null
                ? this.minecraft.mouseHandler.getScaledYPos(this.minecraft.getWindow())
                : -1;

        float contentP = clamp01((openP - 0.25f) / 0.72f);
        if (contentP <= 0.04f) {
            super.extractRenderState(g);
            return;
        }
        int alpha = Math.min(255, Math.max(0, Math.round(contentP * 255.0f)));
        int accent = ObsidianDynamicIsland.getCurrentMediaAccentRgb() & 0xFFFFFF;

        float x = bodyLeftX;
        float w = this.curW;
        float h = this.curH;

        g.enableScissor(Math.max(0, Math.round(x + 2)), 0, Math.min(this.width, Math.round(x + w - 2)), Math.min(this.height, Math.round(h - 2)));

        // Top close pill
        float closeX = x + w - 24;
        float closeY = 10;
        boolean closeHov = mx >= closeX && mx <= closeX + 14 && my >= closeY && my <= closeY + 14;
        float cHv = hover("close", closeHov, dt);
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, closeX, closeY, 14, 14,
                argb(Math.round((0.14f + 0.16f * cHv) * alpha), 0xFFFFFF));
        g.text(this.font, "x", Math.round(closeX + 4.5f), Math.round(closeY + 2.5f), argb(alpha, 0xD4D4D8), false);
        this.clickZones.add(new ClickZone("close", closeX, closeY, closeX + 14, closeY + 14, this::startClosing));

        // 1. Hero Music Player Card (y = 14 .. 84)
        renderMusicPlayerCard(g, x + 12, 14, w - 24, 68, accent, alpha, now, dt, mx, my);

        // 2. 3-Tab Segmented Switcher (y = 90 .. 110)
        float segX = x + 12;
        float segY = 90;
        float segW = w - 24;
        float segH = 20;
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, segX, segY, segW, segH, argb(Math.round(alpha * 0.92f), 0x18181D));
        float tabW = (segW - 4) / 3.0f;
        float pillX = segX + 2 + tabW * this.tabSlide;
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, pillX, segY + 2, tabW, segH - 4, argb(alpha, 0x2D2D36));

        int invTotal = ObsidianDynamicIsland.getCachedInvites().size()
                + ObsidianDynamicIsland.getCachedRequests().size()
                + ObsidianPartyManager.getPendingInvites().size();
        String[] labels = {
                "DM" + (ObsidianDynamicIsland.getUnreadDmCount() > 0 ? " (" + ObsidianDynamicIsland.getUnreadDmCount() + ")" : ""),
                "Party & Voice",
                invTotal > 0 ? "Inviti (" + invTotal + ")" : "Inviti"
        };
        Tab[] tabs = { Tab.DM, Tab.PARTY, Tab.INVITES };
        for (int i = 0; i < 3; i++) {
            float tx = segX + 2 + tabW * i;
            boolean sel = this.activeTab == tabs[i];
            boolean tHov = mx >= tx && mx <= tx + tabW && my >= segY && my <= segY + segH;
            float thv = hover("tab_" + i, tHov, dt);
            if (!sel && thv > 0.05f) {
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx + 1, segY + 2, tabW - 2, segH - 4,
                        argb(Math.round(alpha * 0.16f * thv), 0xFFFFFF));
            }
            int lw = this.font.width(labels[i]);
            g.text(this.font, labels[i],
                    Math.round(tx + (tabW - lw) * 0.5f),
                    Math.round(segY + 6),
                    argb(alpha, sel ? 0xFFFFFF : (tHov ? 0xE5E7EB : 0x9CA3AF)),
                    false);
            final Tab targetTab = tabs[i];
            final int ti = i;
            this.clickZones.add(new ClickZone("tab_" + i, tx, segY, tx + tabW, segY + segH, () -> {
                this.activeTab = targetTab;
                this.pressMap.put("tab_" + ti, System.currentTimeMillis());
                if (targetTab == Tab.DM) ObsidianDynamicIsland.clearUnreadDms();
                syncReplyBoxVisibility();
            }));
        }

        // 3. Active Tab Content (y = 117 .. h - 10)
        float bodyY = 117;
        float bodyH = Math.max(40, h - bodyY - 8);
        if (this.activeTab == Tab.DM) {
            this.partyInputX0 = 0.0f;
            this.partyInputY0 = 0.0f;
            this.partyInputX1 = 0.0f;
            this.partyInputY1 = 0.0f;
            renderDmTab(g, x + 12, bodyY, w - 24, bodyH, alpha, now, dt, mx, my);
        } else {
            this.dmInputX0 = 0.0f;
            this.dmInputY0 = 0.0f;
            this.dmInputX1 = 0.0f;
            this.dmInputY1 = 0.0f;
            if (this.activeTab == Tab.PARTY) {
                renderPartyVoiceTab(g, x + 12, bodyY, w - 24, bodyH, alpha, now, dt, mx, my);
            } else {
                this.partyInputX0 = 0.0f;
                this.partyInputY0 = 0.0f;
                this.partyInputX1 = 0.0f;
                this.partyInputY1 = 0.0f;
                renderInvitesTab(g, x + 12, bodyY, w - 24, bodyH, alpha, now, dt, mx, my);
            }
        }

        g.disableScissor();
        super.extractRenderState(g);
    }

    private void renderMusicPlayerCard(
            GuiGraphicsExtractor g, float cx, float cy, float cw, float ch,
            int accent, int alpha, long now, float dt, double mx, double my
    ) {
        // Subtle ambient cover glow behind card
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, cx, cy, cw, ch, argb(Math.round(alpha * 0.16f), accent));
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, cx + 1, cy + 1, cw - 2, ch - 2, argb(Math.round(alpha * 0.88f), 0x111116));

        boolean active = ObsidianDynamicIsland.isMediaActive();
        boolean playing = ObsidianDynamicIsland.isMediaPlaying();
        boolean hasCover = ObsidianDynamicIsland.isHasMediaCover();

        // 52x52 Album Art
        int art = 52;
        int ax = Math.round(cx + 8);
        int ay = Math.round(cy + 8);
        if (active && hasCover) {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, ax - 1, ay - 1, art + 2, art + 2, argb(Math.round(alpha * 0.45f), accent));
            g.blit(GuiPipeline.TEXTURED, ObsidianDynamicIsland.getCoverTexId(), ax, ay, 0f, 0f, art, art, art, art, art, art, argb(alpha, 0xFFFFFF));
        } else {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, ax, ay, art, art, argb(Math.round(alpha * 0.30f), accent));
            String glyph = active ? "♪" : "II";
            int gw = this.font.width(glyph);
            g.text(this.font, glyph, ax + (art - gw) / 2, ay + 22, argb(alpha, 0xE9D5FF), false);
        }

        // Title, Artist & Live 5-Bar Equalizer
        float tx = ax + art + 11;
        float maxTextW = cw - art - 32 - 36;
        String title = active ? ObsidianDynamicIsland.getCurrentMediaTitle() : "Nessuna musica in corso";
        String artist = active
                ? (ObsidianDynamicIsland.getCurrentMediaArtist().isBlank() ? "Media Windows" : ObsidianDynamicIsland.getCurrentMediaArtist())
                : "Avvia Spotify, YouTube o Browser";
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, title, Math.round(maxTextW)), Math.round(tx), Math.round(cy + 13), argb(alpha, 0xFFFFFF), false);
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, artist, Math.round(maxTextW)), Math.round(tx), Math.round(cy + 25), argb(alpha, 0x9CA3AF), false);

        if (playing) {
            ObsidianDynamicIsland.drawIosWaveform(g, Math.round(cx + cw - 28), Math.round(cy + 22), 5, 13, now,
                    argb(alpha, accent), argb(alpha, 0xFFFFFF));
        }

        // Animated sleek progress track
        float barX = tx;
        float barY = cy + 40;
        float barW = Math.max(40, cw - art - 40);
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, barX, barY, barW, 3, argb(Math.round(alpha * 0.25f), 0xFFFFFF));
        float prog = playing ? (float) ((Math.sin(now * 0.0008) * 0.5 + 0.5) * 0.6 + 0.25) : 0.18f;
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, barX, barY, Math.max(6, barW * prog), 3, argb(alpha, accent));

        // Transport controls (Prev / Play-Pause Hero / Next)
        float midX = tx + barW * 0.5f;
        float ctrlY = cy + 47;
        drawMediaBtn(g, "prev", midX - 42, ctrlY, 22, 16, "|<", false, accent, alpha, now, dt, mx, my,
                () -> ObsidianDynamicIsland.sendMediaControlAsync("previous", null));
        drawMediaBtn(g, "play", midX - 15, ctrlY, 30, 16, playing ? "II" : ">", true, accent, alpha, now, dt, mx, my,
                () -> ObsidianDynamicIsland.sendMediaControlAsync("playpause", null));
        drawMediaBtn(g, "next", midX + 20, ctrlY, 22, 16, ">|", false, accent, alpha, now, dt, mx, my,
                () -> ObsidianDynamicIsland.sendMediaControlAsync("next", null));
    }

    private void drawMediaBtn(
            GuiGraphicsExtractor g, String key, float bx, float by, float bw, float bh,
            String label, boolean hero, int accent, int alpha, long now, float dt,
            double mx, double my, Runnable action
    ) {
        boolean hov = mx >= bx && mx <= bx + bw && my >= by && my <= by + bh;
        float hv = hover(key, hov, dt);
        float ps = pressScale(key, now);
        int bg = hero
                ? argb(alpha, hv > 0.2f ? 0xFFFFFF : 0xF3F4F6)
                : argb(Math.round(alpha * (0.20f + 0.20f * hv)), 0xFFFFFF);
        int fg = hero ? argb(alpha, 0x09090B) : argb(alpha, 0xFFFFFF);

        g.pose().pushMatrix();
        g.pose().translate(bx + bw * 0.5f, by + bh * 0.5f);
        g.pose().scale(ps, ps);
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, -bw * 0.5f, -bh * 0.5f, bw, bh, bg);
        int lw = this.font.width(label);
        g.text(this.font, label, Math.round(-lw * 0.5f), -4, fg, false);
        g.pose().popMatrix();

        this.clickZones.add(new ClickZone(key, bx, by, bx + bw, by + bh, () -> {
            this.pressMap.put(key, System.currentTimeMillis());
            action.run();
        }));
    }

    private void renderDmTab(
            GuiGraphicsExtractor g, float tx, float ty, float tw, float th,
            int alpha, long now, float dt, double mx, double my
    ) {
        List<String> friends = getOrderedFriends();
        // Friend chips row
        float chipX = tx;
        int maxChips = Math.min(4, friends.size());
        for (int i = 0; i < maxChips; i++) {
            String uname = friends.get(i);
            boolean sel = uname.equalsIgnoreCase(this.selectedFriend);
            String label = ObsidianDynamicIsland.truncate(this.font, uname, 60);
            float cw = Math.max(46, this.font.width(label) + 12);
            if (chipX + cw > tx + tw) break;
            boolean cHov = mx >= chipX && mx <= chipX + cw && my >= ty && my <= ty + 16;
            float chv = hover("dm_f_" + i, cHov, dt);
            int baseRgb = sel ? 0x6D28D9 : 0x1D1D24;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, chipX, ty, cw, 16,
                    argb(Math.round(alpha * (sel ? 0.96f : (0.72f + 0.2f * chv))), brightenRgb(baseRgb, Math.round(22 * chv))));
            g.text(this.font, label, Math.round(chipX + 6), Math.round(ty + 4), argb(alpha, (sel || cHov) ? 0xFFFFFF : 0xCBD5E1), false);
            final String chosen = uname;
            this.clickZones.add(new ClickZone("dm_f_" + i, chipX, ty, chipX + cw, ty + 16, () -> {
                this.selectedFriend = chosen;
                updateReplyHint();
                syncReplyBoxVisibility();
            }));
            chipX += cw + 4;
        }

        // Messages area
        float msgTop = ty + 21;
        float msgBot = ty + th - 26;
        if (this.selectedFriend.isBlank()) {
            g.text(this.font, "Nessun amico con chat disponibile", Math.round(tx + 8), Math.round(msgTop + 18), argb(alpha, 0x9CA3AF), false);
        } else {
            List<ObsidianDynamicIsland.DmItem> thread = ObsidianDynamicIsland.getCachedDmsWith(this.selectedFriend);
            String self = ObsidianDynamicIsland.getSelfUsername();
            int y = Math.round(msgBot - 4);
            for (int i = thread.size() - 1; i >= 0 && y >= msgTop + 10; i--) {
                ObsidianDynamicIsland.DmItem m = thread.get(i);
                boolean mine = !self.isBlank() && m.from().equalsIgnoreCase(self);
                String line = ObsidianDynamicIsland.truncate(this.font, m.text(), Math.round(tw - 58));
                int bw = this.font.width(line) + 12;
                int bh = 15;
                int bx = mine ? Math.round(tx + tw - bw) : Math.round(tx);
                int by = y - bh;
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, bx, by, bw, bh,
                        argb(alpha, mine ? 0x6D28D9 : 0x20202A));
                g.text(this.font, line, bx + 6, by + 3, argb(alpha, 0xFFFFFF), false);
                y = by - 3;
            }
        }

        // Reply input background + Send button
        float inpY = ty + th - 21;
        float sendW = 48;
        float inpW = tw - sendW - 6;
        this.dmInputX0 = tx;
        this.dmInputY0 = inpY;
        this.dmInputX1 = tx + inpW;
        this.dmInputY1 = inpY + 19;
        boolean focused = this.replyBox != null && this.replyBox.isFocused();
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, inpY, inpW, 19, argb(alpha, focused ? 0x22222E : 0x181820));
        if (focused) {
            g.fill(Math.round(tx + 6), Math.round(inpY + 18), Math.round(tx + inpW - 6), Math.round(inpY + 19), argb(alpha, 0x7C3AED));
        }
        drawSmallActionPill(g, "btn_send", tx + tw - sendW, inpY, sendW, 19, "Invia", 0x7C3AED, alpha, now, dt, mx, my, this::submitDmReply);
    }

    private void renderPartyVoiceTab(
            GuiGraphicsExtractor g, float tx, float ty, float tw, float th,
            int alpha, long now, float dt, double mx, double my
    ) {
        // 1. Proximity Voice Control Card (height 44px)
        boolean voiceOn = ObsidianVoiceEngine.isVoiceEnabled();
        boolean muted = ObsidianVoiceEngine.isMuted();
        boolean ptt = ObsidianVoiceEngine.isPushToTalk();
        boolean loopback = ObsidianVoiceEngine.isLoopbackEnabled();
        boolean connected = ObsidianVoiceEngine.isMqttConnected();
        boolean noMic = voiceOn && !muted && "no-mic".equals(ObsidianVoiceEngine.getMicStatus());
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, ty, tw, 44, argb(alpha, 0x15151E));

        // Status dot (emerald if MQTT connected, amber if reconnecting)
        int dotRgb = !voiceOn ? 0x6B7280 : (connected ? 0x34D399 : 0xFBBF24);
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx + 8, ty + 8, 6, 6, argb(alpha, dotRgb));

        String vTitle = !voiceOn
                ? "Voice Off"
                : (loopback
                        ? "Test Eco ON"
                        : (muted
                                ? "Mic Mutato [V]"
                                : (noMic
                                        ? "Nessun Mic rilevato"
                                        : (ptt ? "PTT [Tieni V]" : "Mic Attivo [V]"))));
        int vColor = !voiceOn ? 0x9CA3AF : (loopback ? 0x22D3EE : (muted ? 0xF87171 : (noMic ? 0xFBBF24 : 0x34D399)));
        g.text(this.font, vTitle, Math.round(tx + 18), Math.round(ty + 7), argb(alpha, vColor), false);

        // Live 10-segment mic level meter on top-right
        float lvl = ObsidianVoiceEngine.getSelfLevel();
        int barX = Math.round(tx + tw - 52);
        int barY = Math.round(ty + 8);
        for (int s = 0; s < 10; s++) {
            float thresh = (s + 1) * 0.09f;
            boolean lit = !muted && voiceOn && lvl >= thresh;
            int segCol = lit ? (s >= 7 ? 0xF59E0B : (loopback ? 0x22D3EE : 0xA855F7)) : 0x272732;
            g.fill(barX + s * 4, barY, barX + s * 4 + 3, barY + 6, argb(alpha, segCol));
        }

        // Action pills row: Muta, PTT, Eco, AEC, Mic cycle
        boolean aecOn = ObsidianVoiceEngine.isEchoCancellation();
        float btnY = ty + 22;
        drawSmallActionPill(g, "v_mute", tx + 8, btnY, 40, 16, muted ? "Attiva" : "Muta", muted ? 0x7F1D1D : 0x272732, alpha, now, dt, mx, my,
                ObsidianVoiceEngine::toggleMute);
        drawSmallActionPill(g, "v_ptt", tx + 51, btnY, 40, 16, ptt ? "PTT" : "Auto", ptt ? 0x6D28D9 : 0x272732, alpha, now, dt, mx, my,
                ObsidianVoiceEngine::togglePushToTalk);
        drawSmallActionPill(g, "v_loop", tx + 94, btnY, 36, 16, loopback ? "Stop" : "Eco", loopback ? 0x0891B2 : 0x272732, alpha, now, dt, mx, my,
                ObsidianVoiceEngine::toggleLoopback);
        drawSmallActionPill(g, "v_aec", tx + 133, btnY, 46, 16, aecOn ? "AEC ON" : "AEC", aecOn ? 0x6D28D9 : 0x272732, alpha, now, dt, mx, my,
                ObsidianVoiceEngine::toggleEchoCancellation);
        String micRaw = ObsidianVoiceEngine.getActiveMicName();
        String micLabel = (micRaw == null || micRaw.isBlank() || "default".equalsIgnoreCase(micRaw))
                ? "Mic: Default"
                : "Mic: " + ObsidianDynamicIsland.truncate(this.font, micRaw, Math.round(tw - 220));
        drawSmallActionPill(g, "v_dev", tx + 182, btnY, Math.max(60, tw - 190), 16, micLabel, 0x1F2030, alpha, now, dt, mx, my,
                ObsidianVoiceEngine::cycleInputDevice);

        // 2. Pending Party Invite Banner (if any)
        float rowY = ty + 49;
        List<ObsidianPartyManager.PartyInviteState> pInvs = ObsidianPartyManager.getPendingInvites();
        if (!pInvs.isEmpty()) {
            ObsidianPartyManager.PartyInviteState pi = pInvs.get(0);
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 20, argb(alpha, 0x2E1065));
            g.text(this.font, ObsidianDynamicIsland.truncate(this.font, "Invito da " + pi.from(), Math.round(tw - 108)),
                    Math.round(tx + 8), Math.round(rowY + 6), argb(alpha, 0xE9D5FF), false);
            drawSmallActionPill(g, "p_acc_top", tx + tw - 96, rowY + 2, 46, 16, "Entra", 0x059669, alpha, now, dt, mx, my,
                    () -> ObsidianPartyManager.acceptInviteAsync(pi.partyId(), pi.from()));
            drawSmallActionPill(g, "p_dec_top", tx + tw - 46, rowY + 2, 40, 16, "No", 0x3F3F46, alpha, now, dt, mx, my,
                    () -> ObsidianPartyManager.declineInviteAsync(pi.partyId()));
            rowY += 23;
        }

        // 3. Party Members / Create Section
        boolean inParty = ObsidianPartyManager.isInParty();
        List<ObsidianPartyManager.PartyMemberState> members = ObsidianPartyManager.getPartyMembers();
        float inpY = ty + th - 38;
        float footY = ty + th - 17;

        if (!inParty) {
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 26, argb(alpha, 0x15151E));
            g.text(this.font, "Nessun party attivo", Math.round(tx + 10), Math.round(rowY + 9), argb(alpha, 0xE2E8F0), false);
            drawSmallActionPill(g, "p_create", tx + tw - 74, rowY + 5, 68, 16, "Crea Party", 0x7C3AED, alpha, now, dt, mx, my,
                    ObsidianPartyManager::createPartyAsync);
            rowY += 30;
        } else {
            int maxRows = Math.min(3, members.size());
            for (int i = 0; i < maxRows && rowY + 16 < inpY - 18; i++) {
                ObsidianPartyManager.PartyMemberState m = members.get(i);
                ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 15, argb(alpha, 0x171722));
                String roleTag = "leader".equalsIgnoreCase(m.role()) ? "Leader" : "Membro";
                g.text(this.font, m.username() + " \u2022 " + roleTag, Math.round(tx + 8), Math.round(rowY + 3), argb(alpha, 0xFFFFFF), false);
                String hp = m.hp() + " HP";
                g.text(this.font, hp, Math.round(tx + tw - this.font.width(hp) - 8), Math.round(rowY + 3), argb(alpha, 0xFB7185), false);
                rowY += 17;
            }
        }

        // 4. Quick-invite chips (online friends + nearby MC players + remaining friends, works even before creating a party!)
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
        if (!candidates.isEmpty() && rowY + 15 <= inpY - 2) {
            float ix = tx;
            for (int i = 0; i < candidates.size(); i++) {
                final String target = candidates.get(i);
                String lbl = "+ " + ObsidianDynamicIsland.truncate(this.font, target, 58);
                float cw = Math.min(96, this.font.width(lbl) + 12);
                if (ix + cw > tx + tw) break;
                drawSmallActionPill(g, "p_inv_" + i, ix, rowY, cw, 15, lbl, 0x2E1065, alpha, now, dt, mx, my, () -> {
                    ObsidianPartyManager.invitePlayerAsync(target);
                    ObsidianDynamicIsland.showNotice("Invito Party Inviato", "Invito inviato a " + target, 0xA855F7);
                });
                ix += cw + 4;
            }
        }

        // 5. Direct Party Invite Input + Invita Button
        float sendW = 54;
        float inpW = tw - sendW - 6;
        this.partyInputX0 = tx;
        this.partyInputY0 = inpY;
        this.partyInputX1 = tx + inpW;
        this.partyInputY1 = inpY + 18;
        if (this.partyInviteBox != null) {
            this.partyInviteBox.setX(Math.round(tx + 6));
            this.partyInviteBox.setY(Math.round(inpY + 5));
            this.partyInviteBox.setWidth(Math.round(inpW - 12));
        }
        boolean focused = this.partyInviteBox != null && this.partyInviteBox.isFocused();
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, inpY, inpW, 18, argb(alpha, focused ? 0x22222E : 0x181820));
        if (focused) {
            g.fill(Math.round(tx + 6), Math.round(inpY + 17), Math.round(tx + inpW - 6), Math.round(inpY + 18), argb(alpha, 0x7C3AED));
        }
        drawSmallActionPill(g, "p_inv_send", tx + tw - sendW, inpY, sendW, 18, "+ Invita", 0x7C3AED, alpha, now, dt, mx, my, this::submitPartyInvite);

        // 6. Footer controls
        if (inParty) {
            drawSmallActionPill(g, "p_warp", tx, footY, 72, 16, "Warp Party", 0x6D28D9, alpha, now, dt, mx, my,
                    ObsidianPartyManager::warpPartyAsync);
            drawSmallActionPill(g, "p_leave", tx + tw - 56, footY, 56, 16, "Esci", 0x7F1D1D, alpha, now, dt, mx, my,
                    ObsidianPartyManager::leavePartyAsync);
        } else {
            boolean globalOn = ObsidianVoiceEngine.isPartyGlobalVoice();
            drawSmallActionPill(g, "p_global", tx, footY, 128, 16,
                    globalOn ? "Voce Party Ovunque: ON" : "Solo Prossimita",
                    globalOn ? 0x2E1065 : 0x272732, alpha, now, dt, mx, my,
                    ObsidianVoiceEngine::togglePartyGlobalVoice);
        }
    }

    private void renderInvitesTab(
            GuiGraphicsExtractor g, float tx, float ty, float tw, float th,
            int alpha, long now, float dt, double mx, double my
    ) {
        List<ObsidianPartyManager.PartyInviteState> pInvs = ObsidianPartyManager.getPendingInvites();
        List<ObsidianDynamicIsland.InviteItem> wInvs = ObsidianDynamicIsland.getCachedInvites();
        List<String> fReqs = ObsidianDynamicIsland.getCachedRequests();

        float rowY = ty;
        int rendered = 0;

        for (ObsidianPartyManager.PartyInviteState pi : pInvs) {
            if (rowY + 26 > ty + th) break;
            ObsidianDynamicIsland.drawSmoothRoundedPill(g, tx, rowY, tw, 24, argb(alpha, 0x1E1633));
            g.text(this.font, "Party da " + pi.from(), Math.round(tx + 8), Math.round(rowY + 8), argb(alpha, 0xE9D5FF), false);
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
            g.text(this.font, "Mondo: " + ObsidianDynamicIsland.truncate(this.font, wi.from() + " - " + wi.worldName(), 170),
                    Math.round(tx + 8), Math.round(rowY + 8), argb(alpha, 0xA7F3D0), false);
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
            g.text(this.font, "Amicizia da " + req, Math.round(tx + 8), Math.round(rowY + 8), argb(alpha, 0xE2E8F0), false);
            drawSmallActionPill(g, "fa_" + rendered, tx + tw - 104, rowY + 4, 48, 16, "Accetta", 0x059669, alpha, now, dt, mx, my,
                    () -> ObsidianDynamicIsland.sendFriendActionAsync("accept", req, null));
            drawSmallActionPill(g, "fd_" + rendered, tx + tw - 52, rowY + 4, 46, 16, "No", 0x3F3F46, alpha, now, dt, mx, my,
                    () -> ObsidianDynamicIsland.sendFriendActionAsync("decline", req, null));
            rowY += 28;
            rendered++;
        }

        if (rendered == 0) {
            g.text(this.font, "Nessun invito o richiesta in attesa", Math.round(tx + 10), Math.round(ty + 22), argb(alpha, 0x9CA3AF), false);
        }
    }

    private void drawSmallActionPill(
            GuiGraphicsExtractor g, String key, float bx, float by, float bw, float bh,
            String label, int rgb, int alpha, long now, float dt, double mx, double my, Runnable action
    ) {
        boolean hov = mx >= bx && mx <= bx + bw && my >= by && my <= by + bh;
        float hv = hover(key, hov, dt);
        float ps = pressScale(key, now);
        int shaded = brightenRgb(rgb, Math.round(28 * hv));

        g.pose().pushMatrix();
        g.pose().translate(bx + bw * 0.5f, by + bh * 0.5f);
        g.pose().scale(ps, ps);
        ObsidianDynamicIsland.drawSmoothRoundedPill(g, -bw * 0.5f, -bh * 0.5f, bw, bh, argb(alpha, shaded));
        if (hv > 0.1f && bw > 14) {
            g.fill(Math.round(-bw * 0.5f + 4), Math.round(-bh * 0.5f),
                    Math.round(bw * 0.5f - 4), Math.round(-bh * 0.5f + 1),
                    argb(Math.round(alpha * 0.35f * hv), 0xFFFFFF));
        }
        int lw = this.font.width(label);
        g.text(this.font, label, Math.round(-lw * 0.5f), -4, argb(alpha, 0xFFFFFF), false);
        g.pose().popMatrix();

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
            float panelH = Math.min(EXPANDED_H, this.height - 20.0f);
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

    private static float clamp01(float v) {
        return v < 0.0f ? 0.0f : (v > 1.0f ? 1.0f : v);
    }

    private static int argb(int alpha, int rgb) {
        return ((Math.max(0, Math.min(255, alpha))) << 24) | (rgb & 0xFFFFFF);
    }
}
