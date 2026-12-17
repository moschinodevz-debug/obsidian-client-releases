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
import java.util.Set;

/**
 * Interactive iPhone-style Expanded Dynamic Island (hotkey I).
 *
 * <p>Morphs directly out of the bezel-merged OLED top notch into an interactive
 * control card over the live game where the player can control PC music
 * (previous, play/pause, next), read & reply to friend DMs in real time, and
 * accept or decline World Host invites & friend requests.</p>
 */
public class ObsidianExpandedIslandScreen extends Screen {

    private enum Tab { DM, INVITES }

    private record ClickZone(int x0, int y0, int x1, int y1, Runnable action) {
        boolean hit(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private static final float EXPANDED_W = 318.0f;
    private static final float EXPANDED_H = 204.0f;

    private Tab activeTab = Tab.DM;
    private String selectedFriend = "";
    private EditBox replyBox;

    private float curW;
    private float curH;
    private float velW = 0.0f;
    private float velH = 0.0f;
    private long lastFrameNs = 0L;
    private long lastBgRefreshMs = 0L;

    private final List<ClickZone> clickZones = new ArrayList<>();

    public ObsidianExpandedIslandScreen() {
        super(Component.literal("Dynamic Island"));
        this.curW = Math.max(54.0f, ObsidianDynamicIsland.getIslandWidth());
        this.curH = Math.max(12.0f, ObsidianDynamicIsland.getIslandHeight());
    }

    @Override
    protected void init() {
        super.init();

        boolean hasInvitesOrReqs = !ObsidianDynamicIsland.getCachedInvites().isEmpty()
                || !ObsidianDynamicIsland.getCachedRequests().isEmpty();
        if (hasInvitesOrReqs && ObsidianDynamicIsland.getUnreadDmCount() == 0) {
            this.activeTab = Tab.INVITES;
        } else {
            this.activeTab = Tab.DM;
        }

        ObsidianDynamicIsland.clearUnreadDms();
        ensureSelectedFriend();

        int left = Math.round((this.width - EXPANDED_W) * 0.5f);
        int boxX = left + 16;
        int boxY = Math.round(EXPANDED_H) - 27;
        int boxW = Math.round(EXPANDED_W) - 82;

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
                : "Seleziona un amico per scrivere...";
        this.replyBox.setHint(Component.literal(hint).withColor(0x8E8E93));
    }

    private void syncReplyBoxVisibility() {
        if (this.replyBox == null) return;
        boolean show = (this.activeTab == Tab.DM && this.curH > EXPANDED_H - 22.0f && !this.selectedFriend.isBlank());
        this.replyBox.setVisible(show);
        this.replyBox.active = show;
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
        ObsidianDynamicIsland.sendDirectMessageAsync(this.selectedFriend, txt, this::ensureSelectedFriend);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        if (g == null) return;
        long now = System.currentTimeMillis();
        if (now - this.lastBgRefreshMs > 1500L && this.minecraft != null) {
            this.lastBgRefreshMs = now;
            ObsidianDynamicIsland.forcePollNow(this.minecraft, null);
        }

        // Subtle dim behind the expanded OLED island without hiding the world
        g.fill(0, 0, this.width, this.height, 0x3A000000);

        float targetW = Math.min(EXPANDED_W, this.width - 24.0f);
        float targetH = Math.min(EXPANDED_H, this.height - 20.0f);

        long nowNs = System.nanoTime();
        float dt = this.lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.0005f, Math.min(0.05f, (nowNs - this.lastFrameNs) / 1_000_000_000.0f));
        this.lastFrameNs = nowNs;

        float subDt = dt * 0.25f;
        for (int step = 0; step < 4; step++) {
            float accW = 340.0f * (targetW - this.curW) - 34.0f * this.velW;
            this.velW += accW * subDt;
            this.curW += this.velW * subDt;

            float accH = 340.0f * (targetH - this.curH) - 34.0f * this.velH;
            this.velH += accH * subDt;
            this.curH += this.velH * subDt;
        }
        this.curW = Math.max(54.0f, this.curW);
        this.curH = Math.max(12.0f, this.curH);

        float leftF = (this.width - this.curW) * 0.5f;
        ObsidianDynamicIsland.drawBezelMergedNotchSubpixel(g, leftF, this.curW, this.curH);

        this.clickZones.clear();
        syncReplyBoxVisibility();

        int ix = Math.round(leftF);
        int iw = Math.round(this.curW);
        int ih = Math.round(this.curH);
        int scLeft = Math.max(0, ix + 6);
        int scRight = Math.min(this.width, ix + iw - 6);
        int scBot = Math.max(4, ih - 4);

        if (ih >= 70 && scRight > scLeft) {
            g.enableScissor(scLeft, 0, scRight, scBot);
            try {
                renderExpandedContents(g, ix, iw, ih, now);
            } finally {
                g.disableScissor();
            }
        }

        // Update replyBox exact position once settled
        if (this.replyBox != null && this.replyBox.isVisible()) {
            this.replyBox.setX(ix + 16);
            this.replyBox.setY(ih - 26);
            this.replyBox.setWidth(Math.max(80, iw - 82));
        }

        super.extractRenderState(g);
    }

    private void renderExpandedContents(GuiGraphicsExtractor g, int ix, int iw, int ih, long now) {
        int pad = 13;
        int innerLeft = ix + pad;
        int innerRight = ix + iw - pad;
        int innerW = Math.max(80, innerRight - innerLeft);

        // 1. Top Music Control Bar (Always accessible inside expanded island)
        int artSize = 26;
        int artX = innerLeft;
        int artY = 12;
        boolean hasMusic = ObsidianDynamicIsland.isMediaActive();
        boolean isPlaying = ObsidianDynamicIsland.isMediaPlaying();

        if (hasMusic && ObsidianDynamicIsland.isHasMediaCover()) {
            g.blit(GuiPipeline.TEXTURED, ObsidianDynamicIsland.getCoverTexId(),
                    artX, artY, 0f, 0f, artSize, artSize, artSize, artSize, artSize, artSize, 0xFFFFFFFF);
            ObsidianDynamicIsland.maskRoundedCornersBlack(g, artX, artY, artSize, artSize);
        } else {
            g.fill(artX, artY, artX + artSize, artY + artSize, 0xFF1C1C1E);
            ObsidianDynamicIsland.drawFilledCircle(g, artX + artSize / 2, artY + artSize / 2, 7,
                    hasMusic ? 0xFFFA2D48 : 0xFF3A3A3C);
            ObsidianDynamicIsland.drawFilledCircle(g, artX + artSize / 2, artY + artSize / 2, 2, 0xFFFFFFFF);
        }

        int btnSize = 18;
        int nextX = innerRight - btnSize;
        int playX = nextX - btnSize - 4;
        int prevX = playX - btnSize - 4;
        int ctrlY = 16;

        drawMiniPillButton(g, prevX, ctrlY, btnSize, btnSize, "|<", 0xFF1C1C1E, 0xFFE5E5EA);
        this.clickZones.add(new ClickZone(prevX, ctrlY, prevX + btnSize, ctrlY + btnSize,
                () -> ObsidianDynamicIsland.sendMediaControlAsync("previous", null)));

        drawMiniPillButton(g, playX, ctrlY, btnSize, btnSize, isPlaying ? "||" : ">",
                isPlaying ? 0xFF2C2C2E : 0xFF7C3AED, 0xFFFFFFFF);
        this.clickZones.add(new ClickZone(playX, ctrlY, playX + btnSize, ctrlY + btnSize,
                () -> ObsidianDynamicIsland.sendMediaControlAsync("playpause", null)));

        drawMiniPillButton(g, nextX, ctrlY, btnSize, btnSize, ">|", 0xFF1C1C1E, 0xFFE5E5EA);
        this.clickZones.add(new ClickZone(nextX, ctrlY, nextX + btnSize, ctrlY + btnSize,
                () -> ObsidianDynamicIsland.sendMediaControlAsync("next", null)));

        int metaX = artX + artSize + 8;
        int metaMaxW = Math.max(40, prevX - metaX - 8);
        String trackTitle = hasMusic ? ObsidianDynamicIsland.getCurrentMediaTitle() : "Nessuna musica attiva";
        String trackArtist = hasMusic
                ? (ObsidianDynamicIsland.getCurrentMediaArtist().isBlank() ? "In riproduzione su PC" : ObsidianDynamicIsland.getCurrentMediaArtist())
                : "Avvia Spotify o un brano sul PC";
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, trackTitle, metaMaxW),
                metaX, 15, hasMusic ? 0xFFFFFFFF : 0xFF8E8E93, false);
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, trackArtist, metaMaxW),
                metaX, 27, 0xFF8E8E93, false);

        if (isPlaying) {
            ObsidianDynamicIsland.drawIosWaveform(g, prevX - 18, 25, 4, 10, now, 0xFFFA2D48, 0xFFFFFFFF);
        }

        // Hairline separator
        g.fill(innerLeft, 45, innerRight, 46, 0xFF1C1C22);

        // 2. Segmented Tab Switcher (DM & CHAT vs INVITI & AMICI)
        int segY = 51;
        int segW = (innerW - 6) / 2;
        int invCount = ObsidianDynamicIsland.getCachedInvites().size() + ObsidianDynamicIsland.getCachedRequests().size();
        int dmBadge = ObsidianDynamicIsland.getUnreadDmCount();
        String dmLabel = dmBadge > 0 ? ("DM & CHAT (" + dmBadge + ")") : "DM & CHAT";
        String invLabel = invCount > 0 ? ("INVITI & AMICI (" + invCount + ")") : "INVITI & AMICI";

        drawMiniPillButton(g, innerLeft, segY, segW, 16, dmLabel,
                this.activeTab == Tab.DM ? 0xFF7C3AED : 0xFF16161B,
                this.activeTab == Tab.DM ? 0xFFFFFFFF : 0xFFAEAEB2);
        this.clickZones.add(new ClickZone(innerLeft, segY, innerLeft + segW, segY + 16, () -> {
            this.activeTab = Tab.DM;
            ObsidianDynamicIsland.clearUnreadDms();
            ensureSelectedFriend();
            syncReplyBoxVisibility();
        }));

        int seg2X = innerLeft + segW + 6;
        drawMiniPillButton(g, seg2X, segY, segW, 16, invLabel,
                this.activeTab == Tab.INVITES ? 0xFF7C3AED : 0xFF16161B,
                invCount > 0 && this.activeTab != Tab.INVITES ? 0xFF34D399 : (this.activeTab == Tab.INVITES ? 0xFFFFFFFF : 0xFFAEAEB2));
        this.clickZones.add(new ClickZone(seg2X, segY, seg2X + segW, segY + 16, () -> {
            this.activeTab = Tab.INVITES;
            syncReplyBoxVisibility();
        }));

        // 3. Tab Body
        if (this.activeTab == Tab.DM) {
            renderDmTab(g, innerLeft, innerRight, innerW, ih);
        } else {
            renderInvitesTab(g, innerLeft, innerRight, innerW, ih);
        }
    }

    private void renderDmTab(GuiGraphicsExtractor g, int innerLeft, int innerRight, int innerW, int ih) {
        List<String> friends = getOrderedFriends();
        int chipY = 73;

        if (friends.isEmpty()) {
            g.text(this.font, "Nessun amico Obsidian disponibile.", innerLeft + 4, 102, 0xFF8E8E93, false);
            g.text(this.font, "Aggiungi amici dal Launcher o premi [O].", innerLeft + 4, 116, 0xFF636366, false);
            return;
        }

        // Friend switcher chips
        int cx = innerLeft;
        int shown = 0;
        for (String uname : friends) {
            if (shown >= 5) break;
            String chipTxt = ObsidianDynamicIsland.truncate(this.font, uname, 58);
            int chipW = this.font.width(chipTxt) + 12;
            if (cx + chipW > innerRight) break;
            boolean sel = uname.equalsIgnoreCase(this.selectedFriend);
            drawMiniPillButton(g, cx, chipY, chipW, 14, chipTxt,
                    sel ? 0xFF2E1A59 : 0xFF18181D,
                    sel ? 0xFFE9D5FF : 0xFFAEAEB2);
            final String pick = uname;
            this.clickZones.add(new ClickZone(cx, chipY, cx + chipW, chipY + 14, () -> {
                this.selectedFriend = pick;
                updateReplyHint();
                if (this.replyBox != null) this.replyBox.setFocused(true);
            }));
            cx += chipW + 4;
            shown++;
        }

        // Message thread card (up to 4 latest messages)
        int boxTop = 92;
        int boxBot = ih - 35;
        g.fill(innerLeft, boxTop, innerRight, boxBot, 0xFF0E0E13);

        List<ObsidianDynamicIsland.DmItem> thread = ObsidianDynamicIsland.getCachedDmsWith(this.selectedFriend);
        if (thread.isEmpty()) {
            g.text(this.font, "Nessun DM recente con " + this.selectedFriend + ".",
                    innerLeft + 8, boxTop + 16, 0xFF8E8E93, false);
            g.text(this.font, "Scrivi sotto e premi Invio!", innerLeft + 8, boxTop + 30, 0xFF636366, false);
        } else {
            int maxMsgs = Math.min(4, thread.size());
            int startIdx = thread.size() - maxMsgs;
            int my = boxTop + 5;
            for (int i = startIdx; i < thread.size(); i++) {
                ObsidianDynamicIsland.DmItem dm = thread.get(i);
                boolean outgoing = this.selectedFriend != null && !dm.from().equalsIgnoreCase(this.selectedFriend);
                String line = ObsidianDynamicIsland.truncate(this.font, dm.text(), innerW - 38);
                int bw = this.font.width(line) + 10;
                int bx = outgoing ? (innerRight - bw - 5) : (innerLeft + 5);
                g.fill(bx, my, bx + bw, my + 13, outgoing ? 0xFF5B21B6 : 0xFF23232A);
                g.text(this.font, line, bx + 5, my + 3, 0xFFFFFFFF, false);
                my += 16;
            }
        }

        // Dark input pill background + SEND button
        int inpY = ih - 30;
        g.fill(innerLeft, inpY, innerRight - 52, inpY + 18, 0xFF1A1A20);
        drawMiniPillButton(g, innerRight - 48, inpY, 48, 18, "INVIA", 0xFF7C3AED, 0xFFFFFFFF);
        this.clickZones.add(new ClickZone(innerRight - 48, inpY, innerRight, inpY + 18, this::submitDmReply));
    }

    private void renderInvitesTab(GuiGraphicsExtractor g, int innerLeft, int innerRight, int innerW, int ih) {
        int y = 76;
        List<ObsidianDynamicIsland.InviteItem> invites = ObsidianDynamicIsland.getCachedInvites();
        List<String> reqs = ObsidianDynamicIsland.getCachedRequests();

        if (!invites.isEmpty()) {
            g.text(this.font, "INVITI MONDO (" + invites.size() + ")", innerLeft, y, 0xFF34D399, false);
            y += 12;
            int maxInv = Math.min(2, invites.size());
            for (int i = 0; i < maxInv; i++) {
                ObsidianDynamicIsland.InviteItem inv = invites.get(i);
                g.fill(innerLeft, y, innerRight, y + 22, 0xFF11231B);
                String lbl = ObsidianDynamicIsland.truncate(this.font, inv.from() + " • " + inv.worldName(), innerW - 82);
                g.text(this.font, lbl, innerLeft + 6, y + 7, 0xFFFFFFFF, false);

                int joinX = innerRight - 66;
                drawMiniPillButton(g, joinX, y + 3, 44, 16, "ENTRA", 0xFF10B981, 0xFF042F1E);
                this.clickZones.add(new ClickZone(joinX, y + 3, joinX + 44, y + 19, () -> {
                    ObsidianDynamicIsland.dismissInvite(inv.roomCode());
                    Minecraft mc = Minecraft.getInstance();
                    ObsidianFriendsScreen.joinHostedWorldAsync(mc, inv.roomCode(), inv.directAddress(), inv.worldName());
                    this.onClose();
                }));

                int disX = innerRight - 18;
                drawMiniPillButton(g, disX, y + 3, 15, 16, "X", 0xFF27272A, 0xFFA1A1AA);
                this.clickZones.add(new ClickZone(disX, y + 3, disX + 15, y + 19,
                        () -> ObsidianDynamicIsland.dismissInvite(inv.roomCode())));

                y += 26;
            }
        }

        if (!reqs.isEmpty() && y + 28 < ih - 24) {
            g.text(this.font, "RICHIESTE AMICIZIA (" + reqs.size() + ")", innerLeft, y, 0xFF60A5FA, false);
            y += 12;
            int maxReq = Math.min(2, reqs.size());
            for (int i = 0; i < maxReq && y + 20 < ih - 24; i++) {
                final String reqUser = reqs.get(i);
                g.fill(innerLeft, y, innerRight, y + 20, 0xFF161622);
                g.text(this.font, ObsidianDynamicIsland.truncate(this.font, reqUser, innerW - 92),
                        innerLeft + 6, y + 6, 0xFFFFFFFF, false);

                int accX = innerRight - 84;
                drawMiniPillButton(g, accX, y + 2, 54, 16, "ACCETTA", 0xFF10B981, 0xFF042F1E);
                this.clickZones.add(new ClickZone(accX, y + 2, accX + 54, y + 18,
                        () -> ObsidianDynamicIsland.sendFriendActionAsync("accept", reqUser, null)));

                int decX = innerRight - 26;
                drawMiniPillButton(g, decX, y + 2, 23, 16, "NO", 0xFF3F1D2B, 0xFFFDA4AF);
                this.clickZones.add(new ClickZone(decX, y + 2, decX + 23, y + 18,
                        () -> ObsidianDynamicIsland.sendFriendActionAsync("decline", reqUser, null)));

                y += 24;
            }
        }

        if (invites.isEmpty() && reqs.isEmpty()) {
            g.text(this.font, "Nessun invito o richiesta in sospeso.", innerLeft + 4, 102, 0xFF8E8E93, false);
            long onlineCount = ObsidianDynamicIsland.getCachedFriends().stream()
                    .filter(ObsidianDynamicIsland.FriendItem::online)
                    .count();
            g.text(this.font, "Amici online su Obsidian: " + onlineCount, innerLeft + 4, 118, 0xFFA855F7, false);
        }

        int hubY = ih - 28;
        drawMiniPillButton(g, innerLeft, hubY, innerW, 18, "APRI HUB AMICI & HOST WORLD [O]", 0xFF1E1B4B, 0xFFE9D5FF);
        this.clickZones.add(new ClickZone(innerLeft, hubY, innerRight, hubY + 18, () -> {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.gui != null) {
                mc.gui.setScreen(new ObsidianFriendsScreen(null));
            }
        }));
    }

    private void drawMiniPillButton(GuiGraphicsExtractor g, int x, int y, int w, int h, String label, int bgArgb, int textArgb) {
        g.fill(x, y, x + w, y + h, bgArgb);
        g.fill(x + 1, y, x + w - 1, y + 1, 0x26FFFFFF);
        int lw = this.font.width(label);
        g.text(this.font, label, x + Math.max(2, (w - lw) / 2), y + Math.max(2, (h - 8) / 2), textArgb, false);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        double mx = event.x();
        double my = event.y();

        float left = (this.width - this.curW) * 0.5f;
        float right = left + this.curW;
        if (mx < left - 4.0f || mx > right + 4.0f || my > this.curH + 6.0f) {
            this.onClose();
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
            this.onClose();
            return true;
        }
        if (event.key() == InputConstants.KEY_I && (this.replyBox == null || !this.replyBox.isFocused())) {
            this.onClose();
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
    public boolean isPauseScreen() {
        return false;
    }
}
