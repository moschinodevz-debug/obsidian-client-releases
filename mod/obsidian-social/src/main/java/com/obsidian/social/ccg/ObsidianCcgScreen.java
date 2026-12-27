package com.obsidian.social.ccg;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.hud.ObsidianWaypointManager;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import com.obsidian.social.ui.ObsidianUiFont;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * In-Game Obsidian Figurine CCG Screen (Hotkey [Y]).
 * 4 tabs: ALBUM (36 cards + Card Inspector + salvage dupes), PACKS (4 packs + daily free pack
 * + animated reveal overlay), MISSIONI (survival missions -> Coins), and SCAMBI
 * (build & select Survival Trading Posts + live P2P trade table + Daily Stall Merchant).
 */
public class ObsidianCcgScreen extends Screen {
    private static final String[] TABS = {"ALBUM", "PACKS", "MISSIONI", "SCAMBI"};
    private static final String[] RARITY_FILTERS = {"all", "common", "rare", "epic", "legendary", "mythic"};

    private record HitRect(int x0, int y0, int x1, int y1, boolean clipped, Runnable action) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private final Screen parent;
    private String activeTab = "ALBUM";
    private String rarityFilter = "all";
    private String selectedCardId = "ender_dragon";
    private String spotNameInput = "Banco Scambi";
    private boolean spotNameFocused = false;

    // Pack reveal overlay state
    private List<ObsidianCcgManager.PulledCard> revealCards = null;
    private final Set<Integer> revealedIdx = new HashSet<>();
    private long revealOpenedAtMs = 0L;

    // Smooth scrolling
    private float scrollY = 0.0f;
    private float targetScrollY = 0.0f;
    private float maxScrollPx = 0.0f;
    private int clipX0, clipY0, clipX1, clipY1;

    private int winX, winY, winW, winH;
    private long lastFrameNs = 0L;
    private final List<HitRect> hits = new ArrayList<>();

    public ObsidianCcgScreen() {
        this(null);
    }

    public ObsidianCcgScreen(Screen parent) {
        super(Component.literal("Obsidian Figurine CCG"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        super.init();
        this.lastFrameNs = System.nanoTime();
        ObsidianCcgManager.requestRefreshNow();
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void onClose() {
        Minecraft mc = Minecraft.getInstance();
        if (mc != null) mc.gui.setScreen(this.parent);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        renderCcg(g, -1, -1);
        super.extractRenderState(g);
    }

    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
        renderCcg(g, mouseX, mouseY);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianCcgScreen.class)
                    .invoke(this, g, mouseX, mouseY, delta);
        } catch (Throwable ignored) {}
    }

    private void renderCcg(GuiGraphicsExtractor g, int mouseX, int mouseY) {
        long nowNs = System.nanoTime();
        float dt = this.lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.001f, Math.min(0.05f, (nowNs - this.lastFrameNs) / 1_000_000_000.0f));
        this.lastFrameNs = nowNs;

        this.targetScrollY = Math.max(0.0f, Math.min(this.maxScrollPx, this.targetScrollY));
        this.scrollY += (this.targetScrollY - this.scrollY) * Math.min(1.0f, dt * 16.0f);
        if (Math.abs(this.targetScrollY - this.scrollY) < 0.25f) this.scrollY = this.targetScrollY;

        Minecraft mc = Minecraft.getInstance();
        int mx = mouseX;
        int my = mouseY;
        if (mx < 0 && mc != null && mc.mouseHandler != null && mc.getWindow() != null) {
            mx = (int) Math.round(mc.mouseHandler.getScaledXPos(mc.getWindow()));
            my = (int) Math.round(mc.mouseHandler.getScaledYPos(mc.getWindow()));
        }

        this.hits.clear();
        ObsidianCcgManager.Snapshot snap = ObsidianCcgManager.getSnapshot();

        g.fill(0, 0, this.width, this.height, 0xA806070B);

        this.winW = Math.min(620, Math.max(380, this.width - 28));
        this.winH = Math.min(390, Math.max(250, this.height - 24));
        this.winX = (this.width - this.winW) / 2;
        this.winY = (this.height - this.winH) / 2;

        // Lunar matte obsidian container
        g.fill(winX, winY, winX + winW, winY + winH, 0xF5101218);
        g.outline(winX, winY, winW, winH, 0xFF282C3C);
        g.fill(winX + 1, winY + 1, winX + winW - 1, winY + 2, 0x70A855F7);

        // Header bar
        ObsidianThemeRenderer.renderLogoIcon(g, winX + 10, winY + 7, 16);
        ObsidianUiFont.textBold(g, this.font, "FIGURINE CCG", winX + 31, winY + 9, 0xFFF8FAFC, false);

        // Tabs centered/left
        int tx = winX + 124;
        for (String tab : TABS) {
            int tw = ObsidianUiFont.width(this.font, tab) + 14;
            boolean active = tab.equals(this.activeTab);
            boolean hov = inside(mx, my, tx, winY + 6, tx + tw, winY + 24);
            g.fill(tx, winY + 6, tx + tw, winY + 24, active ? 0xFF2A1C46 : (hov ? 0xFF1C202E : 0x00000000));
            if (active) g.fill(tx + 2, winY + 23, tx + tw - 2, winY + 24, 0xFFC084FC);
            ObsidianUiFont.centered(g, this.font, tab, tx + tw / 2, winY + 11, active ? 0xFFFFFFFF : 0xFF94A3B8);
            final String target = tab;
            hits.add(new HitRect(tx, winY + 6, tx + tw, winY + 24, false, () -> {
                this.activeTab = target;
                this.scrollY = 0f;
                this.targetScrollY = 0f;
                this.spotNameFocused = false;
            }));
            tx += tw + 4;
        }

        // Right header badges: Coins, Album count, Close
        int closeX = winX + winW - 24;
        boolean closeHov = inside(mx, my, closeX, winY + 6, closeX + 18, winY + 24);
        g.fill(closeX, winY + 6, closeX + 18, winY + 24, closeHov ? 0xCCDC2626 : 0xFF1B1F2B);
        ObsidianUiFont.centered(g, this.font, "X", closeX + 9, winY + 11, 0xFFFFFFFF);
        hits.add(new HitRect(closeX, winY + 6, closeX + 18, winY + 24, false, this::onClose));

        String progTxt = snap.uniqueCount + "/" + snap.totalCards;
        int progW = ObsidianUiFont.width(this.font, progTxt) + 12;
        int progX = closeX - progW - 6;
        g.fill(progX, winY + 7, progX + progW, winY + 23, 0xFF1B1F2B);
        g.outline(progX, winY + 7, progW, 16, 0x55C084FC);
        ObsidianUiFont.centered(g, this.font, progTxt, progX + progW / 2, winY + 11, 0xFFE9D5FF);

        String coinTxt = snap.coins + " C";
        int coinW = ObsidianUiFont.width(this.font, coinTxt) + 14;
        int coinX = progX - coinW - 6;
        g.fill(coinX, winY + 7, coinX + coinW, winY + 23, 0xFF281D0A);
        g.outline(coinX, winY + 7, coinW, 16, 0xAAFBBF24);
        ObsidianUiFont.centered(g, this.font, coinTxt, coinX + coinW / 2, winY + 11, 0xFFFDE047);

        g.fill(winX + 8, winY + 29, winX + winW - 8, winY + 30, 0xFF222636);

        int bodyTop = winY + 36;
        int bodyBot = winY + winH - 22;

        if (this.revealCards != null) {
            renderPackRevealOverlay(g, bodyTop, bodyBot, mx, my);
        } else {
            switch (this.activeTab) {
                case "PACKS" -> renderPacksTab(g, snap, bodyTop, bodyBot, mx, my);
                case "MISSIONI" -> renderMissionsTab(g, snap, bodyTop, bodyBot, mx, my);
                case "SCAMBI" -> renderTradingTab(g, mc, snap, bodyTop, bodyBot, mx, my);
                default -> renderAlbumTab(g, snap, bodyTop, bodyBot, mx, my);
            }
        }

        // Toast / status footer
        g.fill(winX + 8, bodyBot + 1, winX + winW - 8, bodyBot + 2, 0xFF1F2433);
        String toast = ObsidianCcgManager.getActiveToast();
        if (!toast.isEmpty()) {
            ObsidianUiFont.text(g, this.font, toast, winX + 12, bodyBot + 6, 0xFF34D399, false);
        } else if (snap.inTradingSpot) {
            ObsidianUiFont.text(g, this.font,
                    "Posto Scambi attivo: " + (snap.activeSpotName != null ? snap.activeSpotName : "Banco"),
                    winX + 12, bodyBot + 6, 0xFF10B981, false);
        } else {
            ObsidianUiFont.text(g, this.font,
                    "Premi [Y] per aprire/chiudere • Costruisci un Posto Scambi in Survival per scambiare",
                    winX + 12, bodyBot + 6, 0xFF64748B, false);
        }
    }

    private void renderAlbumTab(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap, int topY, int botY, int mx, int my) {
        // Rarity filter pills
        int fx = winX + 12;
        for (String rf : RARITY_FILTERS) {
            String lbl = "all".equals(rf) ? "TUTTE" : ObsidianCcgCatalog.rarityLabel(rf).toUpperCase();
            int fw = ObsidianUiFont.width(this.font, lbl) + 12;
            boolean act = rf.equals(this.rarityFilter);
            int rCol = "all".equals(rf) ? 0xC084FC : ObsidianCcgCatalog.rarityColor(rf);
            g.fill(fx, topY, fx + fw, topY + 15, act ? (0x44000000 | rCol) : 0xFF171A24);
            g.outline(fx, topY, fw, 15, act ? (0xFF000000 | rCol) : 0xFF282C3C);
            ObsidianUiFont.centered(g, this.font, lbl, fx + fw / 2, topY + 4, act ? 0xFFFFFFFF : 0xFF94A3B8);
            final String fKey = rf;
            hits.add(new HitRect(fx, topY, fx + fw, topY + 15, false, () -> {
                this.rarityFilter = fKey;
                this.scrollY = 0f;
                this.targetScrollY = 0f;
            }));
            fx += fw + 4;
        }

        // Right-side Card Inspector
        int inspW = 152;
        int inspX = winX + winW - inspW - 12;
        int inspY = topY + 20;
        int inspH = Math.max(120, botY - inspY - 4);
        renderCardInspector(g, snap, inspX, inspY, inspW, inspH, mx, my);

        // Left-side scrollable card grid
        int gridX = winX + 12;
        int gridW = Math.max(180, inspX - gridX - 10);
        int gridY = topY + 20;
        int gridH = Math.max(80, botY - gridY - 4);

        List<ObsidianCcgCatalog.CardDef> list = new ArrayList<>();
        for (ObsidianCcgCatalog.CardDef c : ObsidianCcgCatalog.CARDS) {
            if ("all".equals(this.rarityFilter) || c.rarity.equals(this.rarityFilter)) {
                list.add(c);
            }
        }

        int cardW = 64;
        int cardH = 82;
        int gap = 7;
        int cols = Math.max(2, (gridW - 6) / (cardW + gap));
        int rows = (list.size() + cols - 1) / cols;
        int contentH = rows * (cardH + gap) + 8;
        this.maxScrollPx = Math.max(0f, contentH - gridH);
        this.scrollY = Math.min(this.scrollY, this.maxScrollPx);
        this.targetScrollY = Math.min(this.targetScrollY, this.maxScrollPx);

        this.clipX0 = gridX;
        this.clipY0 = gridY;
        this.clipX1 = gridX + gridW;
        this.clipY1 = gridY + gridH;

        g.enableScissor(clipX0, clipY0, clipX1, clipY1);
        int off = Math.round(this.scrollY);
        for (int i = 0; i < list.size(); i++) {
            ObsidianCcgCatalog.CardDef c = list.get(i);
            int r = i / cols;
            int col = i % cols;
            int cx = gridX + col * (cardW + gap);
            int cy = gridY + 2 + r * (cardH + gap) - off;
            if (cy + cardH < gridY || cy > gridY + gridH) continue;

            int count = snap.owned.getOrDefault(c.id, 0);
            boolean owned = count > 0;
            boolean sel = c.id.equals(this.selectedCardId);
            boolean hov = inside(mx, my, cx, cy, cx + cardW, cy + cardH) && my >= gridY && my <= gridY + gridH;
            int rCol = ObsidianCcgCatalog.rarityColor(c.rarity);

            int tint = owned ? 0xFFFFFFFF : 0xFF475569;
            g.blit(GuiPipeline.TEXTURED, owned ? c.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                    cx, cy, 0f, 0f, cardW, 72, 128, 160, 128, 160, tint);

            if (sel || hov) {
                g.outline(cx - 1, cy - 1, cardW + 2, 74, sel ? (0xFF000000 | rCol) : 0xAAFFFFFF);
            }
            if (owned) {
                // Holo sweep shimmer on high rarity
                if ("epic".equals(c.rarity) || "legendary".equals(c.rarity) || "mythic".equals(c.rarity)) {
                    int sweep = (int) ((System.currentTimeMillis() / 22L + i * 19L) % (cardW + 30)) - 15;
                    int sx0 = Math.max(cx + 3, cx + sweep);
                    int sx1 = Math.min(cx + cardW - 3, cx + sweep + 8);
                    if (sx1 > sx0) g.fill(sx0, cy + 4, sx1, cy + 68, 0x26FFFFFF);
                }
                ObsidianUiFont.centered(g, this.font,
                        ObsidianUiFont.truncate(this.font, c.name, cardW - 8),
                        cx + cardW / 2, cy + 59, 0xFFFFFFFF);
                if (count >= 2) {
                    String cntStr = "x" + count;
                    int bw = ObsidianUiFont.width(this.font, cntStr) + 6;
                    g.fill(cx + cardW - bw - 3, cy + 4, cx + cardW - 3, cy + 14, 0xDD0B0D14);
                    ObsidianUiFont.centered(g, this.font, cntStr, cx + cardW - 3 - bw / 2, cy + 5, 0xFFFDE047);
                }
            } else {
                ObsidianUiFont.centered(g, this.font, "?", cx + cardW / 2, cy + 30, 0xFFCBD5E1);
                ObsidianUiFont.centered(g, this.font, "#" + c.number, cx + cardW / 2, cy + 59, 0xFF94A3B8);
            }
            final String cid = c.id;
            hits.add(new HitRect(cx, cy, cx + cardW, cy + 72, true, () -> this.selectedCardId = cid));
        }
        g.disableScissor();
    }

    private void renderCardInspector(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap,
                                     int x, int y, int w, int h, int mx, int my) {
        g.fill(x, y, x + w, y + h, 0xFF141722);
        ObsidianCcgCatalog.CardDef c = ObsidianCcgCatalog.CARDS_BY_ID.getOrDefault(
                this.selectedCardId, ObsidianCcgCatalog.CARDS.get(0));
        int count = snap.owned.getOrDefault(c.id, 0);
        int rCol = ObsidianCcgCatalog.rarityColor(c.rarity);
        g.outline(x, y, w, h, count > 0 ? (0x88000000 | rCol) : 0xFF282C3C);

        int artW = Math.min(96, w - 24);
        int artH = Math.round(artW * 1.25f);
        int ax = x + (w - artW) / 2;
        int ay = y + 8;
        g.blit(GuiPipeline.TEXTURED, count > 0 ? c.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                ax, ay, 0f, 0f, artW, artH, 128, 160, 128, 160, count > 0 ? 0xFFFFFFFF : 0xFF556070);

        int ty = ay + artH + 8;
        ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, count > 0 ? c.name : "Non trovata", w - 12),
                x + w / 2, ty, 0xFFFFFFFF);
        ty += 12;
        ObsidianUiFont.centered(g, this.font,
                ObsidianCcgCatalog.rarityLabel(c.rarity).toUpperCase() + "  #" + c.number,
                x + w / 2, ty, 0xFF000000 | rCol);
        ty += 12;
        ObsidianUiFont.centered(g, this.font, "ATK " + c.atk + "  |  DEF " + c.def + "  |  " + c.biome,
                x + w / 2, ty, 0xFFCBD5E1);
        ty += 12;
        ObsidianUiFont.centered(g, this.font, count > 0 ? ("Possedute: x" + count) : "Apri pack o scambia!",
                x + w / 2, ty, count > 0 ? 0xFF34D399 : 0xFF94A3B8);

        if (count >= 2 && ty + 24 < y + h) {
            int bx = x + 12;
            int by = y + h - 26;
            int bw = w - 24;
            boolean hov = inside(mx, my, bx, by, bx + bw, by + 20);
            g.fill(bx, by, bx + bw, by + 20, hov ? 0xFF059669 : 0xFF047857);
            ObsidianUiFont.centered(g, this.font, "RICICLA DOPPIA +" + c.salvageCoins + "C", bx + bw / 2, by + 6, 0xFFFFFFFF);
            final String cid = c.id;
            hits.add(new HitRect(bx, by, bx + bw, by + 20, false, () -> ObsidianCcgManager.salvageCardAsync(cid)));
        }
    }

    private void renderPacksTab(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap, int topY, int botY, int mx, int my) {
        int curY = topY + 4;
        if (snap.canClaimDailyPack) {
            int bx = winX + 12;
            int bw = winW - 24;
            boolean hov = inside(mx, my, bx, curY, bx + bw, curY + 28);
            g.fill(bx, curY, bx + bw, curY + 28, hov ? 0xFF1A3A2E : 0xFF122821);
            g.outline(bx, curY, bw, 28, 0xFF10B981);
            ObsidianUiFont.textBold(g, this.font, "PACK GRATIS GIORNALIERO DISPONIBILE", bx + 10, curY + 9, 0xFF6EE7B7, false);
            ObsidianUiFont.text(g, this.font, "[ APRI GRATIS ]", bx + bw - 82, curY + 9, 0xFFFFFFFF, false);
            hits.add(new HitRect(bx, curY, bx + bw, curY + 28, false, () ->
                    ObsidianCcgManager.openPackAsync("starter", true, this::startRevealOverlay)));
            curY += 36;
        }

        int gap = 10;
        int colW = (winW - 24 - gap * 3) / 4;
        int cardH = Math.max(170, botY - curY - 12);
        for (int i = 0; i < ObsidianCcgCatalog.PACKS.size(); i++) {
            ObsidianCcgCatalog.PackDef p = ObsidianCcgCatalog.PACKS.get(i);
            int px = winX + 12 + i * (colW + gap);
            boolean canAfford = snap.coins >= p.costCoins;
            boolean hov = inside(mx, my, px, curY, px + colW, curY + cardH);

            g.fill(px, curY, px + colW, curY + cardH, hov ? 0xFF181C28 : 0xFF131620);
            g.outline(px, curY, colW, cardH, hov ? (0xFF000000 | p.accentRgb) : 0xFF282C3C);

            int artW = Math.min(92, colW - 20);
            int artH = Math.round(artW * 1.25f);
            g.blit(GuiPipeline.TEXTURED, p.texture, px + (colW - artW) / 2, curY + 10,
                    0f, 0f, artW, artH, 128, 160, 128, 160, 0xFFFFFFFF);

            int ty = curY + 16 + artH;
            ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, p.name, colW - 8),
                    px + colW / 2, ty, 0xFFFFFFFF);
            ty += 12;
            ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, p.subtitle, colW - 8),
                    px + colW / 2, ty, 0xFF94A3B8);
            ty += 12;
            ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, p.oddsLabel, colW - 6),
                    px + colW / 2, ty, 0xFF000000 | p.accentRgb);

            int by = curY + cardH - 28;
            boolean btnHov = inside(mx, my, px + 10, by, px + colW - 10, by + 20);
            g.fill(px + 10, by, px + colW - 10, by + 20,
                    canAfford ? (btnHov ? 0xFF9333EA : 0xFF7C3AED) : 0xFF232734);
            ObsidianUiFont.centered(g, this.font, p.costCoins + " COINS",
                    px + colW / 2, by + 6, canAfford ? 0xFFFFFFFF : 0xFF64748B);
            if (canAfford) {
                final String pid = p.id;
                hits.add(new HitRect(px + 10, by, px + colW - 10, by + 20, false, () ->
                        ObsidianCcgManager.openPackAsync(pid, false, this::startRevealOverlay)));
            }
        }
    }

    private void startRevealOverlay(List<ObsidianCcgManager.PulledCard> cards) {
        this.revealCards = new ArrayList<>(cards);
        this.revealedIdx.clear();
        this.revealOpenedAtMs = System.currentTimeMillis();
    }

    private void renderPackRevealOverlay(GuiGraphicsExtractor g, int topY, int botY, int mx, int my) {
        List<ObsidianCcgManager.PulledCard> cards = this.revealCards;
        if (cards == null || cards.isEmpty()) {
            this.revealCards = null;
            return;
        }
        ObsidianUiFont.centered(g, this.font, "CLICCA OGNI CARTA PER RIVELARLA!", winX + winW / 2, topY + 12, 0xFFFDE047);

        int n = cards.size();
        int cardW = Math.min(92, (winW - 40 - (n - 1) * 10) / n);
        int cardH = Math.round(cardW * 1.25f);
        int totalW = n * cardW + (n - 1) * 10;
        int startX = winX + (winW - totalW) / 2;
        int cy = topY + Math.max(36, ((botY - topY) - cardH) / 2 - 12);
        long ageMs = System.currentTimeMillis() - this.revealOpenedAtMs;

        for (int i = 0; i < n; i++) {
            ObsidianCcgManager.PulledCard pc = cards.get(i);
            ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(pc.cardId);
            boolean rev = revealedIdx.contains(i);
            int cx = startX + i * (cardW + 10);
            int hop = (int) Math.round(Math.max(0, 1.0 - ageMs / 350.0) * (16 + i * 6));
            int drawY = cy - hop;
            int rCol = ObsidianCcgCatalog.rarityColor(pc.rarity);

            if (rev && def != null) {
                g.fill(cx - 3, drawY - 3, cx + cardW + 3, drawY + cardH + 3, 0x55000000 | rCol);
                g.blit(GuiPipeline.TEXTURED, def.texture, cx, drawY, 0f, 0f, cardW, cardH, 128, 160, 128, 160, 0xFFFFFFFF);
                ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, def.name, cardW - 6),
                        cx + cardW / 2, drawY + cardH + 6, 0xFFFFFFFF);
                ObsidianUiFont.centered(g, this.font, pc.isNew ? "NUOVA!" : "DOPPIA",
                        cx + cardW / 2, drawY + cardH + 17, pc.isNew ? 0xFF34D399 : 0xFF94A3B8);
            } else {
                g.blit(GuiPipeline.TEXTURED, ObsidianCcgCatalog.TEX_CARD_BACK, cx, drawY, 0f, 0f, cardW, cardH, 128, 160, 128, 160, 0xFFFFFFFF);
                g.outline(cx - 1, drawY - 1, cardW + 2, cardH + 2, 0x88C084FC);
                ObsidianUiFont.centered(g, this.font, "RIVELA", cx + cardW / 2, drawY + cardH + 8, 0xFFE9D5FF);
            }
            final int idx = i;
            hits.add(new HitRect(cx, drawY, cx + cardW, drawY + cardH, false, () -> this.revealedIdx.add(idx)));
        }

        int by = botY - 28;
        boolean allDone = this.revealedIdx.size() >= n;
        String btnLbl = allDone ? "TORNA AI PACKS" : "RIVELA TUTTE";
        int bw = 136;
        int bx = winX + (winW - bw) / 2;
        boolean hov = inside(mx, my, bx, by, bx + bw, by + 22);
        g.fill(bx, by, bx + bw, by + 22, allDone ? (hov ? 0xFF10B981 : 0xFF059669) : (hov ? 0xFF9333EA : 0xFF7C3AED));
        ObsidianUiFont.centered(g, this.font, btnLbl, bx + bw / 2, by + 7, 0xFFFFFFFF);
        hits.add(new HitRect(bx, by, bx + bw, by + 22, false, () -> {
            if (allDone) {
                this.revealCards = null;
                this.revealedIdx.clear();
            } else {
                for (int i = 0; i < n; i++) this.revealedIdx.add(i);
            }
        }));
    }

    private void renderMissionsTab(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap, int topY, int botY, int mx, int my) {
        int listX = winX + 12;
        int listW = winW - 24;
        int viewH = Math.max(60, botY - topY - 4);
        int rowH = 38;
        int gap = 6;
        int contentH = snap.missions.size() * (rowH + gap) + 8;
        this.maxScrollPx = Math.max(0f, contentH - viewH);
        this.scrollY = Math.min(this.scrollY, this.maxScrollPx);
        this.targetScrollY = Math.min(this.targetScrollY, this.maxScrollPx);

        this.clipX0 = listX;
        this.clipY0 = topY;
        this.clipX1 = listX + listW;
        this.clipY1 = topY + viewH;

        g.enableScissor(clipX0, clipY0, clipX1, clipY1);
        int off = Math.round(this.scrollY);
        for (int i = 0; i < snap.missions.size(); i++) {
            ObsidianCcgManager.MissionItem m = snap.missions.get(i);
            int y = topY + 2 + i * (rowH + gap) - off;
            if (y + rowH < topY || y > topY + viewH) continue;

            boolean done = m.progress >= m.target;
            g.fill(listX, y, listX + listW, y + rowH, m.claimed ? 0xFF12151E : 0xFF161A26);
            g.outline(listX, y, listW, rowH, done && !m.claimed ? 0xFF10B981 : 0xFF282C3C);

            String tag = m.daily ? "[OGGI] " : "[TRAGUARDO] ";
            ObsidianUiFont.textBold(g, this.font, tag + m.title, listX + 10, y + 6,
                    m.claimed ? 0xFF64748B : 0xFFFFFFFF, false);
            ObsidianUiFont.text(g, this.font, m.description, listX + 10, y + 18, 0xFF94A3B8, false);

            // Progress bar
            int barX = listX + 10;
            int barY = y + 30;
            int barW = listW - 140;
            g.fill(barX, barY, barX + barW, barY + 4, 0xFF232734);
            float ratio = m.target > 0 ? Math.min(1f, m.progress / (float) m.target) : 1f;
            int fillW = Math.round(barW * ratio);
            if (fillW > 0) g.fill(barX, barY, barX + fillW, barY + 4, done ? 0xFF10B981 : 0xFFA855F7);

            // Right button
            int bx = listX + listW - 116;
            int by = y + 9;
            int bw = 106;
            if (m.claimed) {
                g.fill(bx, by, bx + bw, by + 20, 0xFF1D2230);
                ObsidianUiFont.centered(g, this.font, "RISCATTATA", bx + bw / 2, by + 6, 0xFF64748B);
            } else if (done) {
                boolean hov = inside(mx, my, bx, by, bx + bw, by + 20);
                g.fill(bx, by, bx + bw, by + 20, hov ? 0xFF10B981 : 0xFF059669);
                ObsidianUiFont.centered(g, this.font, "RISCATTA +" + m.rewardCoins + "C", bx + bw / 2, by + 6, 0xFFFFFFFF);
                final String mid = m.id;
                hits.add(new HitRect(bx, by, bx + bw, by + 20, true, () -> ObsidianCcgManager.claimMissionAsync(mid)));
            } else {
                g.fill(bx, by, bx + bw, by + 20, 0xFF1C202E);
                ObsidianUiFont.centered(g, this.font, m.progress + "/" + m.target + "  (+" + m.rewardCoins + "C)",
                        bx + bw / 2, by + 6, 0xFFFDE047);
            }
        }
        g.disableScissor();
    }

    private void renderTradingTab(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                  int topY, int botY, int mx, int my) {
        int x = winX + 12;
        int w = winW - 24;

        // Top Trading Post Creation & Status Bar
        g.fill(x, topY, x + w, topY + 28, snap.inTradingSpot ? 0xFF102820 : 0xFF171A26);
        g.outline(x, topY, w, 28, snap.inTradingSpot ? 0xFF10B981 : 0xFF33394E);

        int inputW = 148;
        int inputX = x + 6;
        g.fill(inputX, topY + 5, inputX + inputW, topY + 23, 0xFF0B0D14);
        g.outline(inputX, topY + 5, inputW, 18, this.spotNameFocused ? 0xFFC084FC : 0xFF2F354A);
        ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, this.spotNameInput, inputW - 10),
                inputX + 5, topY + 10, 0xFFFFFFFF, false);
        hits.add(new HitRect(inputX, topY + 5, inputX + inputW, topY + 23, false, () -> this.spotNameFocused = true));

        int addBtnX = inputX + inputW + 6;
        int addBtnW = 160;
        boolean addHov = inside(mx, my, addBtnX, topY + 5, addBtnX + addBtnW, topY + 23);
        g.fill(addBtnX, topY + 5, addBtnX + addBtnW, topY + 23, addHov ? 0xFF10B981 : 0xFF059669);
        ObsidianUiFont.centered(g, this.font, "+ IMPOSTA BLOCCO MIRATO", addBtnX + addBtnW / 2, topY + 10, 0xFFFFFFFF);
        hits.add(new HitRect(addBtnX, topY + 5, addBtnX + addBtnW, topY + 23, false,
                () -> ObsidianCcgManager.createSpotAtLookedBlock(mc, this.spotNameInput)));

        String stTxt = snap.inTradingSpot
                ? ("AL BANCO: " + ObsidianUiFont.truncate(this.font, snap.activeSpotName == null ? "OK" : snap.activeSpotName, 140))
                : "Fuori da un Posto Scambi";
        ObsidianUiFont.text(g, this.font, stTxt, addBtnX + addBtnW + 10, topY + 10,
                snap.inTradingSpot ? 0xFF6EE7B7 : 0xFFFDE68A, false);

        int bodyY = topY + 36;
        if (snap.activeTrade != null) {
            renderActiveTradePane(g, snap, snap.activeTrade, x, bodyY, w, botY - bodyY - 4, mx, my);
            return;
        }

        // Two-column view: Left = Trading Posts + Online Players + Invites, Right = Daily Stall Merchant
        int halfW = (w - 10) / 2;
        int rx = x + halfW + 10;

        // Left Column
        int ly = bodyY;
        ObsidianUiFont.textBold(g, this.font, "POSTI SCAMBI IN QUESTO MONDO", x, ly, 0xFFE9D5FF, false);
        ly += 12;
        if (snap.tradingSpots.isEmpty()) {
            ObsidianUiFont.text(g, this.font, "Costruisci un banco e clicca + IMPOSTA BLOCCO!", x, ly + 4, 0xFF64748B, false);
            ly += 24;
        } else {
            int shown = 0;
            for (ObsidianCcgManager.TradingSpot sp : snap.tradingSpots) {
                if (shown++ >= 3) break;
                g.fill(x, ly, x + halfW, ly + 22, sp.inRange ? 0xFF132D24 : 0xFF161924);
                g.outline(x, ly, halfW, 22, sp.inRange ? 0x8810B981 : 0xFF262A3A);
                String spLabel = sp.name + " (" + Math.round(sp.distance) + "m)";
                ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, spLabel, halfW - 76),
                        x + 6, ly + 7, sp.inRange ? 0xFF6EE7B7 : 0xFFE2E8F0, false);
                // Waypoint shortcut
                int wx = x + halfW - 66;
                g.fill(wx, ly + 3, wx + 30, ly + 19, 0xFF1F2A3E);
                ObsidianUiFont.centered(g, this.font, "WP", wx + 15, ly + 7, 0xFF38BDF8);
                final ObsidianCcgManager.TradingSpot fsp = sp;
                hits.add(new HitRect(wx, ly + 3, wx + 30, ly + 19, false, () -> {
                    ObsidianWaypointManager.addWaypoint(mc, fsp.name, fsp.x, fsp.y, fsp.z, 0x10B981, false);
                    ObsidianCcgManager.showToast("Waypoint aggiunto: " + fsp.name, 2200L);
                }));
                if (sp.owner.equalsIgnoreCase(snap.username)) {
                    int dx = x + halfW - 32;
                    g.fill(dx, ly + 3, dx + 28, ly + 19, 0xFF3B151D);
                    ObsidianUiFont.centered(g, this.font, "DEL", dx + 14, ly + 7, 0xFFFDA4AF);
                    final String sid = sp.id;
                    hits.add(new HitRect(dx, ly + 3, dx + 28, ly + 19, false, () -> ObsidianCcgManager.deleteSpotAsync(sid)));
                }
                ly += 25;
            }
        }

        // Incoming P2P Trade Invites
        if (!snap.incomingInvites.isEmpty()) {
            ly += 6;
            ObsidianUiFont.textBold(g, this.font, "INVITI SCAMBIO IN ARRIVO", x, ly, 0xFF34D399, false);
            ly += 12;
            for (ObsidianCcgManager.TradeInvite inv : snap.incomingInvites) {
                g.fill(x, ly, x + halfW, ly + 22, 0xFF132C24);
                g.outline(x, ly, halfW, 22, 0xFF10B981);
                ObsidianUiFont.text(g, this.font, inv.from + " @ " + ObsidianUiFont.truncate(this.font, inv.spotName, 80),
                        x + 6, ly + 7, 0xFFFFFFFF, false);
                int ax = x + halfW - 62;
                g.fill(ax, ly + 3, ax + 34, ly + 19, 0xFF059669);
                ObsidianUiFont.centered(g, this.font, "OK", ax + 17, ly + 7, 0xFFFFFFFF);
                final String tid = inv.tradeId;
                hits.add(new HitRect(ax, ly + 3, ax + 34, ly + 19, false, () -> {
                    JsonObject o = new JsonObject();
                    o.addProperty("action", "accept");
                    o.addProperty("tradeId", tid);
                    ObsidianCcgManager.tradeActionAsync(o);
                }));
                int nx = x + halfW - 24;
                g.fill(nx, ly + 3, nx + 20, ly + 19, 0xFF3B151D);
                ObsidianUiFont.centered(g, this.font, "X", nx + 10, ly + 7, 0xFFFDA4AF);
                hits.add(new HitRect(nx, ly + 3, nx + 20, ly + 19, false, () -> {
                    JsonObject o = new JsonObject();
                    o.addProperty("action", "decline");
                    o.addProperty("tradeId", tid);
                    ObsidianCcgManager.tradeActionAsync(o);
                }));
                ly += 25;
            }
        }

        // Players at Trading Posts
        ly += 8;
        ObsidianUiFont.textBold(g, this.font, "GIOCATORI AL POSTO SCAMBI", x, ly, 0xFF38BDF8, false);
        ly += 12;
        if (snap.nearbySpotPlayers.isEmpty()) {
            ObsidianUiFont.text(g, this.font, "Nessun altro player al banco ora", x, ly + 4, 0xFF64748B, false);
        } else {
            for (ObsidianCcgManager.SpotPlayer sp : snap.nearbySpotPlayers) {
                if (ly + 22 > botY) break;
                g.fill(x, ly, x + halfW, ly + 22, 0xFF161A26);
                g.outline(x, ly, halfW, 22, 0xFF282C3C);
                ObsidianUiFont.text(g, this.font, sp.username, x + 6, ly + 7, 0xFFFFFFFF, false);
                int ix = x + halfW - 64;
                g.fill(ix, ly + 3, ix + 58, ly + 19, snap.inTradingSpot ? 0xFF7C3AED : 0xFF242836);
                ObsidianUiFont.centered(g, this.font, "SCAMBIA", ix + 29, ly + 7, snap.inTradingSpot ? 0xFFFFFFFF : 0xFF64748B);
                if (snap.inTradingSpot) {
                    final String target = sp.username;
                    final String spotId = snap.activeSpotId;
                    final String spotName = snap.activeSpotName;
                    hits.add(new HitRect(ix, ly + 3, ix + 58, ly + 19, false, () -> {
                        JsonObject o = new JsonObject();
                        o.addProperty("action", "invite");
                        o.addProperty("target", target);
                        o.addProperty("spotId", spotId);
                        o.addProperty("spotName", spotName == null ? "Banco" : spotName);
                        ObsidianCcgManager.tradeActionAsync(o);
                    }));
                }
                ly += 25;
            }
        }

        // Right Column: Daily Stall Merchant (usable right at any Survival Trading Post!)
        int ry = bodyY;
        ObsidianUiFont.textBold(g, this.font, "MERCANTE DEL BANCO (OGGI)", rx, ry, 0xFFFDE047, false);
        ry += 12;
        for (ObsidianCcgManager.NpcDeal d : snap.npcDailyDeals) {
            ObsidianCcgCatalog.CardDef want = ObsidianCcgCatalog.CARDS_BY_ID.get(d.wantCardId);
            ObsidianCcgCatalog.CardDef give = ObsidianCcgCatalog.CARDS_BY_ID.get(d.giveCardId);
            int have = snap.owned.getOrDefault(d.wantCardId, 0);
            boolean canDo = snap.inTradingSpot && !d.completed && have >= d.wantCount && snap.coins >= d.wantCoins;

            g.fill(rx, ry, rx + halfW, ry + 52, d.completed ? 0xFF12151E : 0xFF161A26);
            g.outline(rx, ry, halfW, 52, canDo ? 0xFF10B981 : 0xFF282C3C);
            if (want != null) {
                g.blit(GuiPipeline.TEXTURED, want.texture, rx + 6, ry + 6, 0f, 0f, 32, 40, 128, 160, 128, 160, 0xFFFFFFFF);
            }
            if (give != null) {
                g.blit(GuiPipeline.TEXTURED, give.texture, rx + 58, ry + 6, 0f, 0f, 32, 40, 128, 160, 128, 160, 0xFFFFFFFF);
            }
            ObsidianUiFont.centered(g, this.font, "->", rx + 48, ry + 22, 0xFF34D399);

            int infoX = rx + 96;
            ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, d.title, halfW - 102), infoX, ry + 7, 0xFFFFFFFF, false);
            String req = "Hai " + have + "/" + d.wantCount + (d.wantCoins > 0 ? (" + " + d.wantCoins + "C") : "");
            ObsidianUiFont.text(g, this.font, req, infoX, ry + 18, have >= d.wantCount ? 0xFF6EE7B7 : 0xFFFDA4AF, false);

            int bx = infoX;
            int by = ry + 30;
            int bw = halfW - 104;
            g.fill(bx, by, bx + bw, by + 16, d.completed ? 0xFF1F2330 : (canDo ? 0xFF059669 : 0xFF232734));
            String btn = d.completed ? "FATTO" : (snap.inTradingSpot ? "SCAMBIA" : "VAI AL BANCO");
            ObsidianUiFont.centered(g, this.font, btn, bx + bw / 2, by + 4, d.completed ? 0xFF64748B : (canDo ? 0xFFFFFFFF : 0xFF94A3B8));
            if (canDo) {
                final String did = d.id;
                hits.add(new HitRect(bx, by, bx + bw, by + 16, false, () -> ObsidianCcgManager.npcTradeAsync(did)));
            }
            ry += 58;
        }
    }

    private void renderActiveTradePane(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap,
                                       ObsidianCcgManager.TradeSession tr, int x, int y, int w, int h, int mx, int my) {
        g.fill(x, y, x + w, y + h, 0xFF141722);
        g.outline(x, y, w, h, 0xFF7C3AED);
        ObsidianUiFont.textBold(g, this.font, "SCAMBIO LIVE CON " + tr.partner + " @ " + tr.spotName, x + 10, y + 8, 0xFFE9D5FF, false);

        int halfW = (w - 30) / 2;
        int paneY = y + 26;
        int paneH = 74;

        // My Offer
        g.fill(x + 10, paneY, x + 10 + halfW, paneY + paneH, 0xFF0D1018);
        g.outline(x + 10, paneY, halfW, paneH, tr.mine.ready ? 0xFF10B981 : 0xFF33394E);
        ObsidianUiFont.text(g, this.font, "TU: " + tr.mine.coins + "C" + (tr.mine.ready ? "  [PRONTO]" : ""),
                x + 16, paneY + 6, tr.mine.ready ? 0xFF34D399 : 0xFFFFFFFF, false);
        drawOfferCards(g, tr.mine.cards, x + 16, paneY + 18, true, tr);

        // Partner Offer
        int px2 = x + 20 + halfW;
        g.fill(px2, paneY, px2 + halfW, paneY + paneH, 0xFF0D1018);
        g.outline(px2, paneY, halfW, paneH, tr.theirs.ready ? 0xFF10B981 : 0xFF33394E);
        ObsidianUiFont.text(g, this.font, tr.partner + ": " + tr.theirs.coins + "C" + (tr.theirs.ready ? "  [PRONTO]" : ""),
                px2 + 6, paneY + 6, tr.theirs.ready ? 0xFF34D399 : 0xFFFFFFFF, false);
        drawOfferCards(g, tr.theirs.cards, px2 + 6, paneY + 18, false, tr);

        // Coin +/- controls
        int cy = paneY + paneH + 8;
        drawMiniBtn(g, x + 10, cy, 48, 18, "-50C", 0xFF232734, () -> sendTradeOffer(tr, tr.mine.cards, Math.max(0, tr.mine.coins - 50)));
        drawMiniBtn(g, x + 64, cy, 48, 18, "+50C", 0xFF232734, () -> sendTradeOffer(tr, tr.mine.cards, Math.min(snap.coins, tr.mine.coins + 50)));

        // Action buttons
        drawMiniBtn(g, x + w - 196, cy, 108, 18, tr.mine.ready ? "ANNULLA PRONTO" : "CONFERMA SCAMBIO",
                tr.mine.ready ? 0xFFB45309 : 0xFF059669, () -> {
                    JsonObject o = new JsonObject();
                    o.addProperty("action", "ready");
                    o.addProperty("ready", !tr.mine.ready);
                    ObsidianCcgManager.tradeActionAsync(o);
                });
        drawMiniBtn(g, x + w - 82, cy, 72, 18, "CHIUDI", 0xFF7F1D1D, () -> {
            JsonObject o = new JsonObject();
            o.addProperty("action", "cancel");
            ObsidianCcgManager.tradeActionAsync(o);
        });

        // Quick pick from owned cards
        int pickY = cy + 26;
        ObsidianUiFont.text(g, this.font, "Clicca una tua figurina per aggiungerla (max 4):", x + 10, pickY, 0xFF94A3B8, false);
        pickY += 12;
        int ix = x + 10;
        int count = 0;
        for (ObsidianCcgCatalog.CardDef c : ObsidianCcgCatalog.CARDS) {
            if (snap.owned.getOrDefault(c.id, 0) <= 0) continue;
            if (ix + 38 > x + w - 10) break;
            if (count++ >= 12) break;
            g.blit(GuiPipeline.TEXTURED, c.texture, ix, pickY, 0f, 0f, 36, 45, 128, 160, 128, 160, 0xFFFFFFFF);
            final String cid = c.id;
            hits.add(new HitRect(ix, pickY, ix + 36, pickY + 45, false, () -> {
                if (tr.mine.cards.size() < 4) {
                    List<String> next = new ArrayList<>(tr.mine.cards);
                    next.add(cid);
                    sendTradeOffer(tr, next, tr.mine.coins);
                }
            }));
            ix += 40;
        }
    }

    private void drawOfferCards(GuiGraphicsExtractor g, List<String> cards, int x, int y, boolean clickableRemove,
                                ObsidianCcgManager.TradeSession tr) {
        for (int i = 0; i < cards.size(); i++) {
            ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(cards.get(i));
            if (def == null) continue;
            int cx = x + i * 44;
            g.blit(GuiPipeline.TEXTURED, def.texture, cx, y, 0f, 0f, 38, 48, 128, 160, 128, 160, 0xFFFFFFFF);
            if (clickableRemove) {
                final int idx = i;
                hits.add(new HitRect(cx, y, cx + 38, y + 48, false, () -> {
                    List<String> next = new ArrayList<>(tr.mine.cards);
                    if (idx < next.size()) next.remove(idx);
                    sendTradeOffer(tr, next, tr.mine.coins);
                }));
            }
        }
    }

    private void sendTradeOffer(ObsidianCcgManager.TradeSession tr, List<String> cards, int coins) {
        JsonObject o = new JsonObject();
        o.addProperty("action", "update");
        JsonArray arr = new JsonArray();
        for (String c : cards) arr.add(c);
        o.add("cards", arr);
        o.addProperty("coins", coins);
        ObsidianCcgManager.tradeActionAsync(o);
    }

    private void drawMiniBtn(GuiGraphicsExtractor g, int x, int y, int w, int h, String label, int bg, Runnable action) {
        g.fill(x, y, x + w, y + h, bg);
        ObsidianUiFont.centered(g, this.font, label, x + w / 2, y + (h - 8) / 2, 0xFFFFFFFF);
        hits.add(new HitRect(x, y, x + w, y + h, false, action));
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        if (event == null || !event.isLeftMouse()) return super.mouseClicked(event, doubled);
        double mx = event.x();
        double my = event.y();
        this.spotNameFocused = false;
        for (int i = hits.size() - 1; i >= 0; i--) {
            HitRect hr = hits.get(i);
            if (hr.clipped && (my < clipY0 || my > clipY1 || mx < clipX0 || mx > clipX1)) continue;
            if (hr.contains(mx, my)) {
                hr.action.run();
                return true;
            }
        }
        return super.mouseClicked(event, doubled);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if (this.maxScrollPx > 0f) {
            this.targetScrollY = Math.max(0f, Math.min(this.maxScrollPx, this.targetScrollY - (float) scrollY * 36f));
            return true;
        }
        return super.mouseScrolled(mx, my, scrollX, scrollY);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event == null) return super.keyPressed(event);
        int k = event.key();
        if (k == InputConstants.KEY_ESCAPE) {
            if (this.revealCards != null) {
                this.revealCards = null;
                this.revealedIdx.clear();
                return true;
            }
            if (this.spotNameFocused) {
                this.spotNameFocused = false;
                return true;
            }
            onClose();
            return true;
        }
        if (this.spotNameFocused) {
            if (k == InputConstants.KEY_BACKSPACE && !this.spotNameInput.isEmpty()) {
                this.spotNameInput = this.spotNameInput.substring(0, this.spotNameInput.length() - 1);
                return true;
            }
            if (k == InputConstants.KEY_RETURN || k == InputConstants.KEY_NUMPADENTER) {
                this.spotNameFocused = false;
                return true;
            }
            return true;
        }
        if (k == InputConstants.KEY_Y) {
            onClose();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean charTyped(CharacterEvent event) {
        if (this.spotNameFocused && event != null && event.isAllowedChatCharacter() && this.spotNameInput.length() < 26) {
            this.spotNameInput += event.codepointAsString();
            return true;
        }
        return super.charTyped(event);
    }

    private static boolean inside(double mx, double my, int x0, int y0, int x1, int y1) {
        return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
    }
}
