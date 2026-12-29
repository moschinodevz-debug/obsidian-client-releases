package com.obsidian.social.ccg;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.hud.ObsidianWaypointManager;
import net.minecraft.world.item.ItemStack;
import com.obsidian.social.ui.ObsidianBlurController;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import com.obsidian.social.ui.ObsidianUiFont;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.resources.sounds.SimpleSoundInstance;
import net.minecraft.core.Holder;
import net.minecraft.network.chat.Component;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * In-Game Obsidian Figurine CCG Screen (Hotkey [Y] or ESC Pause Menu dock).
 * Uses full Liquid Glass ESC theme, physics-driven pack rip & 3D card flip animations,
 * particle bursts, expanding ring waves, holographic foil sweeps, and MC 26.4 sound cues.
 */
public class ObsidianCcgScreen extends Screen {
    private static final String[] TABS = {"ALBUM", "PACKS", "RUOTA", "MISSIONI", "SCAMBI"};
    private static final String[] RARITY_FILTERS = {"all", "common", "rare", "epic", "legendary", "mythic"};

    private enum PackAnimPhase {
        NONE,
        PACK_INTRO,
        PACK_CHARGING,
        PACK_BURST,
        CARDS_FAN_OUT
    }

    private enum WheelAnimPhase {
        NONE,
        SPINNING,
        REWARD_REVEAL
    }

    private record HitRect(int x0, int y0, int x1, int y1, boolean clipped, Runnable action) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private static final class SparkParticle {
        float x, y, vx, vy, size, life, maxLife, gravity;
        int rgb;
        SparkParticle(float x, float y, float vx, float vy, float size, int rgb, float maxLife) {
            this(x, y, vx, vy, size, rgb, maxLife, 170f);
        }
        SparkParticle(float x, float y, float vx, float vy, float size, int rgb, float maxLife, float gravity) {
            this.x = x; this.y = y; this.vx = vx; this.vy = vy;
            this.size = size; this.rgb = rgb; this.life = 0f; this.maxLife = maxLife; this.gravity = gravity;
        }
    }

    private static final class RingWave {
        float cx, cy, maxR, life, maxLife;
        int rgb;
        RingWave(float cx, float cy, float maxR, int rgb, float maxLife) {
            this.cx = cx; this.cy = cy; this.maxR = maxR; this.rgb = rgb;
            this.life = 0f; this.maxLife = maxLife;
        }
    }

    private final Screen parent;
    private final Random rng = new Random();
    private String activeTab = "ALBUM";
    private String rarityFilter = "all";
    private String tradeRarityFilter = "all";
    private String selectedCardId = "obsidian_void_dragon";
    private String spotNameInput = "Banco Scambi";
    private boolean spotNameFocused = false;

    // Physics-driven Pack Opening & 3D Card Reveal Cinema state
    private List<ObsidianCcgManager.PulledCard> revealCards = null;
    private ObsidianCcgCatalog.PackDef openingPackDef = null;
    private PackAnimPhase packPhase = PackAnimPhase.NONE;
    private float phaseTime = 0f;
    private int bestRarityRgb = 0xC084FC;
    private float burstFlashAlpha = 0f;
    private float[] cardFlip = new float[0];
    private boolean[] cardFlipping = new boolean[0];
    private boolean[] cardPopped = new boolean[0];
    private float[] cardHoverLift = new float[0];
    private float[] cardPopBounce = new float[0];
    private float[] cardCascadeDelay = new float[0];
    private final List<SparkParticle> particles = new ArrayList<>();
    private final List<RingWave> rings = new ArrayList<>();

    // CoD-Style Set Roulette Wheel Cinema state
    private ObsidianCcgManager.WheelSpinResult activeWheelSpin = null;
    private WheelAnimPhase wheelPhase = WheelAnimPhase.NONE;
    private float wheelTime = 0f;
    private float wheelJitterPx = 0f;
    private int wheelLastSlot = -1;
    private boolean wheelDeliveryTriggered = false;
    private boolean wheelRequestInFlight = false;

    // Interactive 3D Card Inspection Showcase Modal state
    private String showcaseCardId = null;
    private float showcaseTime = 0f;
    private float showcaseFlip = 0f;
    private float showcaseFlipTarget = 0f;
    private float showcaseTiltX = 0f;
    private float showcaseTiltY = 0f;
    private float showcasePulseTimer = 0f;
    private float showcaseEmitAccum = 0f;
    private float lightningTimer = 0f;
    private int lightningSeed = 1;
    private final List<SparkParticle> showcaseParticles = new ArrayList<>();
    private final List<RingWave> showcaseRings = new ArrayList<>();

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
        return this.parent instanceof PauseScreen;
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

        // Matching ESC / Locker real-time Kawase blur + purple Liquid Glass backdrop
        ObsidianBlurController.requestFullScreenMenuBlur(g);
        ObsidianThemeRenderer.renderInWorldGlassBackdrop(g, this.width, this.height);

        this.winW = Math.min(640, Math.max(380, this.width - 24));
        this.winH = Math.min(396, Math.max(250, this.height - 22));
        this.winX = (this.width - this.winW) / 2;
        this.winY = (this.height - this.winH) / 2;

        // Smooth SDF Liquid Glass main shell
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, winX, winY, winW, winH, 0xEB120A22);
        g.fill(winX + 12, winY, winX + winW - 12, winY + 1, 0x99C084FC);

        // Header bar
        int hx = winX + 10;
        if (this.parent != null) {
            boolean backHov = inside(mx, my, hx, winY + 6, hx + 44, winY + 24);
            ObsidianThemeRenderer.drawSmoothPill(g, hx, winY + 6, 44, 18, false, backHov ? 0xDD4C1D95 : 0xAA23173A);
            ObsidianUiFont.centered(g, this.font, "<- ESC", hx + 22, winY + 11, backHov ? 0xFFFFFFFF : 0xFFE2E8F0);
            hits.add(new HitRect(hx, winY + 6, hx + 44, winY + 24, false, this::onClose));
            hx += 50;
        }
        ObsidianThemeRenderer.renderLogoIcon(g, hx, winY + 7, 16);
        ObsidianUiFont.textBold(g, this.font, "FIGURINE", hx + 21, winY + 9, 0xFFF8FAFC, true);

        // Header Tabs as smooth pills
        int tx = hx + 72;
        for (String tab : TABS) {
            int tw = ObsidianUiFont.width(this.font, tab) + 12;
            boolean active = tab.equals(this.activeTab);
            boolean hov = inside(mx, my, tx, winY + 6, tx + tw, winY + 24);
            ObsidianThemeRenderer.drawSmoothPill(g, tx, winY + 6, tw, 18, active,
                    active ? 0xEE8B5CF6 : (hov ? 0xCC352256 : 0x881A132C));
            ObsidianUiFont.centered(g, this.font, tab, tx + tw / 2, winY + 11, active ? 0xFFFFFFFF : 0xFFCBD5E1);
            if ("RUOTA".equals(tab) && snap.availableFreeWheels > 0) {
                float pulse = 0.5f + 0.5f * (float) Math.sin(System.currentTimeMillis() / 180.0);
                int dotA = (int) (180 + pulse * 75);
                g.fill(tx + tw - 5, winY + 5, tx + tw - 1, winY + 9, (dotA << 24) | 0xFBBF24);
            }
            final String target = tab;
            hits.add(new HitRect(tx, winY + 6, tx + tw, winY + 24, false, () -> {
                if (this.packPhase != PackAnimPhase.NONE || this.wheelPhase != WheelAnimPhase.NONE) return;
                playUiClick(mc);
                this.activeTab = target;
                this.scrollY = 0f;
                this.targetScrollY = 0f;
                this.spotNameFocused = false;
            }));
            tx += tw + 3;
        }

        // Right header badges: Coins, Album count, Close
        int closeX = winX + winW - 28;
        boolean closeHov = inside(mx, my, closeX, winY + 6, closeX + 18, winY + 24);
        ObsidianThemeRenderer.drawSmoothPill(g, closeX, winY + 6, 18, 18, false, closeHov ? 0xE6DC2626 : 0xAA25183E);
        ObsidianUiFont.centered(g, this.font, "X", closeX + 9, winY + 11, 0xFFFFFFFF);
        hits.add(new HitRect(closeX, winY + 6, closeX + 18, winY + 24, false, this::onClose));

        String progTxt = snap.uniqueCount + "/" + snap.totalCards;
        int progW = ObsidianUiFont.width(this.font, progTxt) + 12;
        int progX = closeX - progW - 5;
        ObsidianThemeRenderer.drawSmoothPill(g, progX, winY + 6, progW, 18, false, 0xAA2A184C);
        ObsidianUiFont.centered(g, this.font, progTxt, progX + progW / 2, winY + 11, 0xFFE9D5FF);

        String coinTxt = snap.coins + " C";
        int coinW = ObsidianUiFont.width(this.font, coinTxt) + 14;
        int coinX = progX - coinW - 5;
        ObsidianThemeRenderer.drawSmoothPill(g, coinX, winY + 6, coinW, 18, false, 0xCC422E09);
        ObsidianUiFont.centered(g, this.font, coinTxt, coinX + coinW / 2, winY + 11, 0xFFFDE047);

        g.fill(winX + 10, winY + 29, winX + winW - 10, winY + 30, 0x38C084FC);

        int bodyTop = winY + 36;
        int bodyBot = winY + winH - 22;

        if (this.activeWheelSpin != null && this.wheelPhase != WheelAnimPhase.NONE) {
            updateAndRenderWheelCinema(g, mc, snap, bodyTop, bodyBot, mx, my, dt);
        } else if (this.revealCards != null && this.packPhase != PackAnimPhase.NONE) {
            updateAndRenderPackCinema(g, mc, bodyTop, bodyBot, mx, my, dt);
        } else {
            switch (this.activeTab) {
                case "PACKS" -> renderPacksTab(g, mc, snap, bodyTop, bodyBot, mx, my);
                case "RUOTA" -> renderWheelTab(g, mc, snap, bodyTop, bodyBot, mx, my);
                case "MISSIONI" -> renderMissionsTab(g, snap, bodyTop, bodyBot, mx, my);
                case "SCAMBI" -> renderTradingTab(g, mc, snap, bodyTop, bodyBot, mx, my);
                default -> renderAlbumTab(g, mc, snap, bodyTop, bodyBot, mx, my);
            }
        }

        // Footer status line
        g.fill(winX + 10, bodyBot + 1, winX + winW - 10, bodyBot + 2, 0x2EC084FC);
        String toast = ObsidianCcgManager.getActiveToast();
        if (!toast.isEmpty()) {
            ObsidianUiFont.text(g, this.font, toast, winX + 12, bodyBot + 6, 0xFF34D399, false);
        } else if (snap.inTradingSpot) {
            ObsidianUiFont.text(g, this.font,
                    "Posto Scambi attivo: " + (snap.activeSpotName != null ? snap.activeSpotName : "Banco"),
                    winX + 12, bodyBot + 6, 0xFF34D399, false);
        } else {
            ObsidianUiFont.text(g, this.font,
                    "[Y] Apri/Chiudi • Clicca una figurina per ispezionarla in 3D • [ESC] Indietro",
                    winX + 12, bodyBot + 6, 0xFF94A3B8, false);
        }

        // Render Interactive 3D Card Showcase Modal cleanly on top of any active tab or Pack Reveal
        if (this.showcaseCardId != null) {
            updateAndRenderCardShowcase(g, mc, snap, mx, my, dt);
        }
    }

    // =========================================================================
    // COD-STYLE SET ROULETTE WHEEL TAB & CINEMA
    // =========================================================================
    private void triggerWheelSpin(Minecraft mc, String setId) {
        if (this.wheelRequestInFlight || setId == null || setId.isBlank()) return;
        this.wheelRequestInFlight = true;
        playUiClick(mc);
        ObsidianCcgManager.spinSetWheelAsync(setId, res -> {
            this.wheelRequestInFlight = false;
            if (res != null && res.ok && res.reel != null && !res.reel.isEmpty()) {
                startWheelCinema(mc, res);
            }
        });
    }

    private void startWheelCinema(Minecraft mc, ObsidianCcgManager.WheelSpinResult result) {
        this.activeWheelSpin = result;
        this.wheelPhase = WheelAnimPhase.SPINNING;
        this.wheelTime = 0f;
        this.wheelJitterPx = (rng.nextFloat() - 0.5f) * 28f;
        this.wheelLastSlot = 2;
        this.wheelDeliveryTriggered = false;
        this.particles.clear();
        this.rings.clear();
        this.burstFlashAlpha = 0f;
        playUiSound(mc, SoundEvents.UI_BUTTON_CLICK, 1.45f, 0.8f);
    }

    private void deliverCurrentWheelRewardNow(Minecraft mc, ObsidianCcgManager.Snapshot snap) {
        if (this.wheelDeliveryTriggered || this.activeWheelSpin == null) return;
        this.wheelDeliveryTriggered = true;
        ObsidianCcgManager.WheelSpinResult spin = this.activeWheelSpin;
        if (spin.items == null || spin.items.isEmpty() || spin.rewardId == null) return;
        ObsidianCcgManager.WheelPrize pr = spin.prize;
        ObsidianCcgManager.PendingItemReward one = new ObsidianCcgManager.PendingItemReward(
                spin.rewardId,
                spin.setId,
                pr != null ? pr.id : "",
                pr != null ? pr.title : "Premio",
                pr != null ? pr.rarity : "common",
                pr != null ? pr.accentRgb : 0xFBBF24,
                spin.items
        );
        ObsidianCcgItemGrant.deliverRewards(mc, snap, java.util.List.of(one));
    }

    private void finishWheelSpin(Minecraft mc, ObsidianCcgManager.Snapshot snap, float cx, float cy) {
        if (this.wheelPhase == WheelAnimPhase.REWARD_REVEAL || this.activeWheelSpin == null) return;
        this.wheelPhase = WheelAnimPhase.REWARD_REVEAL;
        this.wheelTime = 0f;
        deliverCurrentWheelRewardNow(mc, snap);
        ObsidianCcgManager.WheelPrize prize = this.activeWheelSpin.prize;
        int col = prize != null ? prize.accentRgb : 0xFBBF24;
        int rCol = prize != null ? ObsidianCcgCatalog.rarityColor(prize.rarity) : 0xFBBF24;
        this.burstFlashAlpha = 0.75f;
        this.rings.add(new RingWave(cx, cy, 175f, col, 0.68f));
        this.rings.add(new RingWave(cx, cy, 118f, rCol, 0.54f));
        for (int i = 0; i < 56; i++) {
            float ang = rng.nextFloat() * (float) (Math.PI * 2.0);
            float spd = 85f + rng.nextFloat() * 190f;
            int pCol = (i % 3 == 0) ? col : ((i % 3 == 1) ? rCol : 0xFFFFFF);
            this.particles.add(new SparkParticle(cx, cy,
                    (float) Math.cos(ang) * spd, (float) Math.sin(ang) * spd,
                    2.0f + rng.nextFloat() * 3.0f, pCol, 0.70f + rng.nextFloat() * 0.65f, 90f));
        }
        playUiSound(mc, SoundEvents.UI_TOAST_CHALLENGE_COMPLETE, 1.05f, 0.72f);
        playSoundAmbience(mc, SoundEvents.BEACON_ACTIVATE, 1.22f, 0.34f);
    }

    private void renderWheelTab(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                int topY, int botY, int mx, int my) {
        int padX = winX + 12;
        int availW = winW - 24;
        ObsidianCcgItemGrant.DeliveryMode dMode = ObsidianCcgItemGrant.detectDeliveryMode(mc, snap);
        String dHeadline = ObsidianCcgItemGrant.deliveryModeHeadline(dMode);
        int dColor = 0xFF000000 | ObsidianCcgItemGrant.deliveryModeColor(dMode);

        // Top info banner + live delivery status
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, padX, topY, availW, 30, 0xCC1B1130);
        g.fill(padX + 10, topY, padX + availW - 10, topY + 2, dColor);
        ObsidianUiFont.textBold(g, this.font, "RUOTA ITEM MINECRAFT PER SET (STILE COD)", padX + 10, topY + 6, 0xFFFDE047, true);
        ObsidianUiFont.text(g, this.font, trimToWidth(dHeadline, availW - 20), padX + 10, topY + 17, dColor, false);

        int nextY = topY + 34;

        // Pending Item Rewards Stash bar if any rewards wait to be claimed
        if (!snap.pendingItemRewards.isEmpty()) {
            boolean canDeliver = dMode != ObsidianCcgItemGrant.DeliveryMode.DEPOSIT_ONLY;
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, padX, nextY, availW, 24, 0xD80E221D);
            g.fill(padX + 8, nextY, padX + availW - 8, nextY + 1, 0xCC34D399);
            String depTxt = "DEPOSITO PREMI: " + snap.pendingItemRewards.size() + " kit di item pronti";
            ObsidianUiFont.textBold(g, this.font, depTxt, padX + 10, nextY + 8, 0xFF6EE7B7, false);
            int btnW = canDeliver ? 124 : 138;
            String btnLbl = canDeliver ? "RISCATTA TUTTO ORA" : "SOLO SP / HOST / OP";
            drawPillBtn(g, padX + availW - btnW - 6, nextY + 4, btnW, 16, btnLbl,
                    canDeliver, mx, my,
                    canDeliver ? () -> {
                        playUiClick(mc);
                        ObsidianCcgItemGrant.deliverRewards(mc, snap, snap.pendingItemRewards);
                    } : () -> ObsidianCcgManager.showToast(
                            "Entra in Singleplayer, Host World o Server OP per riscattare!", 3400L));
            nextY += 28;
        }

        int listTop = nextY;
        int listH = Math.max(60, botY - listTop - 4);
        this.clipX0 = padX;
        this.clipY0 = listTop;
        this.clipX1 = padX + availW;
        this.clipY1 = listTop + listH;

        List<ObsidianCcgManager.SetProgress> sets = snap.sets;
        int cols = availW >= 460 ? 2 : 1;
        int gapX = 8;
        int gapY = 8;
        int cardW = (availW - 8 - (cols - 1) * gapX) / cols;
        int cardH = 104;
        int rows = (sets.size() + cols - 1) / cols;
        int histH = snap.wheelHistory.isEmpty() ? 0 : (24 + Math.min(4, snap.wheelHistory.size()) * 16);
        int contentH = Math.max(listH, rows * (cardH + gapY) + histH + 6);
        this.maxScrollPx = Math.max(0f, contentH - listH);

        g.enableScissor(this.clipX0, this.clipY0, this.clipX1, this.clipY1);

        if (sets.isEmpty()) {
            ObsidianUiFont.centered(g, this.font,
                    "Sincronizzazione Ruota Set in corso...", padX + availW / 2, listTop + 34, 0xFF94A3B8);
        } else {
            for (int i = 0; i < sets.size(); i++) {
                ObsidianCcgManager.SetProgress s = sets.get(i);
                int colIdx = i % cols;
                int rowIdx = i / cols;
                int cx = padX + colIdx * (cardW + gapX);
                int cy = listTop + rowIdx * (cardH + gapY) - Math.round(this.scrollY);
                if (cy + cardH < listTop - 6 || cy > listTop + listH + 6) continue;

                int bgTint = s.freeSpinAvailable ? 0xDE241908 : (s.completed ? 0xD81B1230 : 0xC8140E24);
                ObsidianThemeRenderer.drawSmoothGlassPanel(g, cx, cy, cardW, cardH, bgTint);
                g.fill(cx + 8, cy, cx + cardW - 8, cy + 2, 0xEE000000 | s.accentRgb);

                // Title & progress counter
                ObsidianUiFont.textBold(g, this.font, s.name, cx + 8, cy + 7, 0xFFFFFFFF, true);
                String cntTxt = s.ownedCount + "/" + s.totalCount;
                int cntW = ObsidianUiFont.width(this.font, cntTxt) + 8;
                ObsidianThemeRenderer.drawSmoothPill(g, cx + cardW - cntW - 7, cy + 5, cntW, 13, false,
                        s.completed ? 0xCC065F46 : 0xAA22183A);
                ObsidianUiFont.centered(g, this.font, cntTxt, cx + cardW - cntW / 2 - 7, cy + 8,
                        s.completed ? 0xFF6EE7B7 : (0xFF000000 | s.accentRgb));

                // Progress bar
                int barX = cx + 8;
                int barY = cy + 20;
                int barW = cardW - 16;
                g.fill(barX, barY, barX + barW, barY + 4, 0x66090612);
                int fillW = Math.round(barW * Math.min(1f, s.ownedCount / (float) Math.max(1, s.totalCount)));
                g.fill(barX, barY, barX + fillW, barY + 4, 0xFF000000 | (s.completed ? 0x10B981 : s.accentRgb));

                // Top 3 item prize previews
                int py = cy + 28;
                int maxPreviews = Math.min(3, s.prizePool.size());
                for (int k = 0; k < maxPreviews; k++) {
                    ObsidianCcgManager.WheelPrize pr = s.prizePool.get(k);
                    String line = trimToWidth(pr.title, cardW - 18);
                    int prCol = 0xFF000000 | ObsidianCcgCatalog.rarityColor(pr.rarity);
                    ObsidianUiFont.text(g, this.font, line, cx + 8, py, prCol, false);
                    py += 11;
                }
                if (s.prizePool.size() > 3) {
                    ObsidianUiFont.text(g, this.font, "+" + (s.prizePool.size() - 3) + " altri premi Minecraft nella ruota",
                            cx + 8, py, 0xFF94A3B8, false);
                }

                // Spin button
                int btnX = cx + 8;
                int btnY = cy + cardH - 22;
                int btnW = cardW - 16;
                int btnH = 16;
                if (s.freeSpinAvailable) {
                    boolean hov = inside(mx, my, btnX, btnY, btnX + btnW, btnY + btnH)
                            && my >= this.clipY0 && my <= this.clipY1;
                    ObsidianThemeRenderer.drawSmoothPill(g, btnX, btnY, btnW, btnH, true,
                            hov ? 0xFFFACC15 : 0xEEF59E0B);
                    ObsidianUiFont.centered(g, this.font, "GIRA RUOTA GRATIS!", btnX + btnW / 2, btnY + 4, 0xFF0B0D14);
                    final String targetId = s.id;
                    hits.add(new HitRect(btnX, btnY, btnX + btnW, btnY + btnH, true,
                            () -> triggerWheelSpin(mc, targetId)));
                } else if (s.completed) {
                    boolean canAfford = snap.coins >= s.reSpinCost && !this.wheelRequestInFlight;
                    boolean hov = canAfford && inside(mx, my, btnX, btnY, btnX + btnW, btnY + btnH)
                            && my >= this.clipY0 && my <= this.clipY1;
                    ObsidianThemeRenderer.drawSmoothPill(g, btnX, btnY, btnW, btnH, canAfford,
                            canAfford ? (hov ? 0xF0A855F7 : 0xDD7C3AED) : 0x661A1426);
                    ObsidianUiFont.centered(g, this.font, "RIGIRA RUOTA (" + s.reSpinCost + " C)",
                            btnX + btnW / 2, btnY + 4, canAfford ? 0xFFFFFFFF : 0xFF64748B);
                    if (canAfford) {
                        final String targetId = s.id;
                        hits.add(new HitRect(btnX, btnY, btnX + btnW, btnY + btnH, true,
                                () -> triggerWheelSpin(mc, targetId)));
                    }
                } else {
                    ObsidianThemeRenderer.drawSmoothPill(g, btnX, btnY, btnW, btnH, false, 0x55141022);
                    int miss = Math.max(0, s.totalCount - s.ownedCount);
                    ObsidianUiFont.centered(g, this.font, "MANCANO " + miss + " FIGURINE",
                            btnX + btnW / 2, btnY + 4, 0xFF64748B);
                }
            }

            // Recent Wheel Wins footer section
            if (!snap.wheelHistory.isEmpty()) {
                int hy = listTop + rows * (cardH + gapY) + 4 - Math.round(this.scrollY);
                ObsidianUiFont.textBold(g, this.font, "ULTIME VINCITE RUOTA", padX + 4, hy, 0xFFFDE047, true);
                hy += 14;
                int showN = Math.min(4, snap.wheelHistory.size());
                for (int i = 0; i < showN; i++) {
                    ObsidianCcgManager.WheelHistoryItem h = snap.wheelHistory.get(i);
                    g.fill(padX, hy, padX + availW - 8, hy + 14, 0x88120B22);
                    g.fill(padX, hy, padX + 3, hy + 14, 0xFF000000 | h.accentRgb);
                    ObsidianUiFont.text(g, this.font, h.prizeTitle, padX + 8, hy + 3, 0xFFFFFFFF, false);
                    String rLbl = ObsidianCcgCatalog.rarityLabel(h.rarity).toUpperCase();
                    int rw = ObsidianUiFont.width(this.font, rLbl);
                    ObsidianUiFont.text(g, this.font, rLbl, padX + availW - rw - 14, hy + 3,
                            0xFF000000 | ObsidianCcgCatalog.rarityColor(h.rarity), false);
                    hy += 16;
                }
            }
        }
        g.disableScissor();

        if (this.maxScrollPx > 1f) {
            int sbX = padX + availW - 4;
            g.fill(sbX, listTop, sbX + 4, listTop + listH, 0x55221A36);
            float ratio = Math.min(1f, listH / (float) Math.max(1, contentH));
            int thumbH = Math.max(18, Math.round(listH * ratio));
            int thumbY = listTop + Math.round((this.scrollY / this.maxScrollPx) * (listH - thumbH));
            g.fill(sbX, thumbY, sbX + 4, thumbY + thumbH, 0xDDFBBF24);
        }
    }

    private void updateAndRenderWheelCinema(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                            int topY, int botY, int mx, int my, float dt) {
        ObsidianCcgManager.WheelSpinResult spin = this.activeWheelSpin;
        if (spin == null || spin.reel == null || spin.reel.isEmpty()) {
            this.wheelPhase = WheelAnimPhase.NONE;
            this.activeWheelSpin = null;
            return;
        }
        this.wheelTime += dt;
        this.burstFlashAlpha = Math.max(0f, this.burstFlashAlpha - dt * 2.1f);
        float centerX = winX + winW * 0.5f;
        float centerY = (topY + botY) * 0.5f;

        List<ObsidianCcgManager.WheelPrize> reel = spin.reel;
        int winIdx = Math.max(0, Math.min(reel.size() - 1, spin.winnerIndex));
        ObsidianCcgManager.WheelPrize prize = spin.prize != null ? spin.prize : reel.get(winIdx);
        int prizeCol = prize != null ? prize.accentRgb : 0xFBBF24;
        net.minecraft.core.RegistryAccess ra = (mc != null && mc.level != null) ? mc.level.registryAccess() : null;

        // Ambient glow tint
        g.fillGradient(winX + 6, topY, winX + winW - 6, botY,
                (0x30 << 24) | prizeCol, 0x00100720);

        int reelX0 = winX + 16;
        int reelX1 = winX + winW - 16;
        int reelW = reelX1 - reelX0;
        int reelH = 74;
        int reelY = this.wheelPhase == WheelAnimPhase.SPINNING ? (topY + 42) : (topY + 14);
        int tileW = 86;
        int gap = 6;
        int stride = tileW + gap;
        float startOffset = 2f * stride + tileW * 0.5f;
        float targetOffset = winIdx * stride + tileW * 0.5f - this.wheelJitterPx;

        float curOffset;
        int activeSlot;
        if (this.wheelPhase == WheelAnimPhase.SPINNING) {
            float u = Math.min(1f, this.wheelTime / 5.2f);
            float eased = 1f - (float) Math.pow(1f - u, 4.2);
            curOffset = startOffset + (targetOffset - startOffset) * eased;
            activeSlot = Math.max(0, Math.min(reel.size() - 1, (int) Math.floor(curOffset / stride)));
            if (activeSlot != this.wheelLastSlot) {
                this.wheelLastSlot = activeSlot;
                float pitch = 1.55f - u * 0.70f;
                playUiSound(mc, SoundEvents.UI_BUTTON_CLICK, pitch, 0.72f);
            }
            if (u >= 1f) {
                finishWheelSpin(mc, snap, centerX, centerY + 26f);
            }
        } else {
            curOffset = targetOffset;
            activeSlot = winIdx;
        }

        // Title header
        if (this.wheelPhase == WheelAnimPhase.SPINNING) {
            ObsidianUiFont.centered(g, this.font, "RUOTA DELLA FORTUNA - " + spin.setName.toUpperCase(),
                    Math.round(centerX), topY + 10, 0xFFFDE047);
            ObsidianUiFont.centered(g, this.font, "Estrazione Supply Drop in corso...",
                    Math.round(centerX), topY + 23, 0xFFCBD5E1);
        }

        // Reel container
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, reelX0 - 2, reelY - 4, reelW + 4, reelH + 8, 0xEE0A0816);
        g.enableScissor(reelX0, reelY, reelX1, reelY + reelH);

        for (int i = 0; i < reel.size(); i++) {
            float tx = centerX - curOffset + i * stride;
            int ix = Math.round(tx);
            if (ix + tileW < reelX0 - 4 || ix > reelX1 + 4) continue;
            ObsidianCcgManager.WheelPrize tile = reel.get(i);
            int rmCol = ObsidianCcgCatalog.rarityColor(tile.rarity);
            boolean isCenter = (i == activeSlot);
            boolean isWin = (this.wheelPhase == WheelAnimPhase.REWARD_REVEAL && i == winIdx);

            int tileBg = isWin ? 0xEE261B3E : (isCenter ? 0xDD1C1530 : 0xCC120E20);
            g.fill(ix, reelY + 3, ix + tileW, reelY + reelH - 3, tileBg);
            g.fill(ix, reelY + 3, ix + tileW, reelY + 6, 0xFF000000 | rmCol);
            int borderCol = isWin ? 0xFFFFFFFF : (isCenter ? (0xEE000000 | tile.accentRgb) : (0x66000000 | rmCol));
            drawHollowRect(g, ix, reelY + 3, tileW, reelH - 6, borderCol);

            ObsidianUiFont.text(g, this.font, tile.category, ix + 4, reelY + 8, 0xFF000000 | rmCol, false);

            // Real native Minecraft item icon + enchant glint + stack count!
            ItemStack previewStack = ObsidianCcgItemGrant.buildItemStack(tile.primaryDrop(), ra);
            int iconX = ix + tileW / 2 - 8;
            int iconY = reelY + 19;
            g.item(previewStack, iconX, iconY);
            if (previewStack.getCount() > 1) {
                g.itemDecorations(this.font, previewStack, iconX, iconY);
            }

            String shortTitle = trimToWidth(tile.title, tileW - 8);
            ObsidianUiFont.centered(g, this.font, shortTitle, ix + tileW / 2, reelY + 40, 0xFFFFFFFF);
            ObsidianUiFont.centered(g, this.font, ObsidianCcgCatalog.rarityLabel(tile.rarity).toUpperCase(),
                    ix + tileW / 2, reelY + reelH - 13, 0xFF000000 | rmCol);
        }

        // Edge vignette masks
        g.fill(reelX0, reelY, reelX0 + 36, reelY + reelH, 0x88090612);
        g.fill(reelX1 - 36, reelY, reelX1, reelY + reelH, 0x88090612);

        // Glowing neon center laser needle
        int laserX = Math.round(centerX);
        g.fill(laserX - 2, reelY, laserX + 3, reelY + reelH, 0x44FBBF24);
        g.fill(laserX - 1, reelY, laserX + 2, reelY + reelH, 0xFFFBBF24);
        g.fill(laserX, reelY, laserX + 1, reelY + reelH, 0xFFFFFFFF);
        g.disableScissor();

        // Top & bottom chevron pointers outside scissor
        for (int k = 0; k < 5; k++) {
            g.fill(laserX - (5 - k), reelY - 5 + k, laserX + (6 - k), reelY - 4 + k, 0xFFFBBF24);
            g.fill(laserX - (5 - k), reelY + reelH + 4 - k, laserX + (6 - k), reelY + reelH + 5 - k, 0xFFFBBF24);
        }

        if (this.wheelPhase == WheelAnimPhase.SPINNING) {
            ObsidianCcgManager.WheelPrize cur = reel.get(activeSlot);
            ObsidianUiFont.centered(g, this.font, "Sotto il mirino: " + cur.title,
                    laserX, reelY + reelH + 16, 0xFF000000 | cur.accentRgb);
            drawPillBtn(g, laserX - 58, botY - 26, 116, 18, "SALTA ANIMAZIONE", false, mx, my,
                    () -> finishWheelSpin(mc, snap, centerX, centerY + 26f));
        } else {
            // REWARD_REVEAL burst & reward showcase card
            int boxW = Math.min(440, winW - 36);
            int boxH = Math.max(122, botY - (reelY + reelH + 16) - 6);
            int boxX = laserX - boxW / 2;
            int boxY = reelY + reelH + 14;
            float boxCy = boxY + boxH * 0.5f;

            g.enableScissor(winX + 6, topY, winX + winW - 6, botY);
            drawRotatingSunburst(g, laserX, boxCy, 12, 145f, 12f, this.wheelTime * 0.45f, prizeCol, 0x2E);
            updateAndDrawParticles(g, dt);
            g.disableScissor();

            ObsidianThemeRenderer.drawSmoothGlassPanel(g, boxX, boxY, boxW, boxH, 0xEC130C24);
            drawHollowRect(g, boxX, boxY, boxW, boxH, 0xEE000000 | prizeCol);

            ObsidianCcgItemGrant.DeliveryMode dMode = ObsidianCcgItemGrant.detectDeliveryMode(mc, snap);
            String delivTag = dMode == ObsidianCcgItemGrant.DeliveryMode.DEPOSIT_ONLY
                    ? "SALVATO NEL DEPOSITO PREMI (PER SP / HOST / OP)"
                    : "CONSEGNATO NEL TUO INVENTARIO";
            String topTag = ObsidianCcgCatalog.rarityLabel(prize.rarity).toUpperCase() + " - " + prize.category + "  |  " + delivTag;
            ObsidianUiFont.centered(g, this.font, trimToWidth(topTag, boxW - 18), laserX, boxY + 8,
                    dMode == ObsidianCcgItemGrant.DeliveryMode.DEPOSIT_ONLY ? 0xFFFDE047 : 0xFF34D399);
            ObsidianUiFont.centered(g, this.font, prize.title, laserX, boxY + 21, 0xFFFFFFFF);
            ObsidianUiFont.centered(g, this.font, trimToWidth(prize.subtitle, boxW - 24), laserX, boxY + 34, 0xFFCBD5E1);

            // Real Minecraft ItemStack grid with live vanilla tooltips!
            if (spin.items != null && !spin.items.isEmpty()) {
                int showN = Math.min(8, spin.items.size());
                int slotSize = 24;
                int sg = 6;
                int totalW = showN * slotSize + (showN - 1) * sg;
                int sx = laserX - totalW / 2;
                int sy = boxY + 50;
                for (int i = 0; i < showN; i++) {
                    ObsidianCcgManager.WheelItemDrop drop = spin.items.get(i);
                    ItemStack st = ObsidianCcgItemGrant.buildItemStack(drop, ra);
                    int x0 = sx + i * (slotSize + sg);
                    g.fill(x0, sy, x0 + slotSize, sy + slotSize, 0xAA17102B);
                    drawHollowRect(g, x0, sy, slotSize, slotSize, 0xBB000000 | prizeCol);
                    g.item(st, x0 + 4, sy + 4);
                    g.itemDecorations(this.font, st, x0 + 4, sy + 4);
                    if (inside(mx, my, x0, sy, x0 + slotSize, sy + slotSize)) {
                        g.setTooltipForNextFrame(this.font, st, mx, my);
                    }
                }
            }

            // Action buttons (Respin + Continue)
            int respinCost = 999999;
            for (ObsidianCcgManager.SetProgress sp : snap.sets) {
                if (sp.id.equals(spin.setId)) {
                    respinCost = sp.reSpinCost;
                    break;
                }
            }
            boolean canRespin = respinCost < 999999 && snap.coins >= respinCost && !this.wheelRequestInFlight;
            int btnY = boxY + boxH - 22;
            drawPillBtn(g, laserX - 118, btnY, 114, 17, "RIGIRA (" + respinCost + " C)",
                    false, mx, my, canRespin ? () -> triggerWheelSpin(mc, spin.setId) : null);
            drawPillBtn(g, laserX + 4, btnY, 114, 17, "CONTINUA", true, mx, my, () -> {
                playUiClick(mc);
                this.wheelPhase = WheelAnimPhase.NONE;
                this.activeWheelSpin = null;
                this.particles.clear();
                this.rings.clear();
            });
        }

        if (this.burstFlashAlpha > 0.01f) {
            int fa = (int) (Math.min(1f, this.burstFlashAlpha) * 145);
            g.fill(winX + 4, topY, winX + winW - 4, botY, (fa << 24) | 0xFFFFFF);
        }
    }

    private String trimToWidth(String text, int maxPx) {
        if (text == null || text.isEmpty()) return "";
        if (ObsidianUiFont.width(this.font, text) <= maxPx) return text;
        String t = text;
        while (t.length() > 3 && ObsidianUiFont.width(this.font, t + "..") > maxPx) {
            t = t.substring(0, t.length() - 1);
        }
        return t + "..";
    }

    private static void drawHollowRect(GuiGraphicsExtractor g, int x, int y, int w, int h, int argb) {
        g.outline(x, y, w, h, argb);
    }

    private void updateAndDrawParticles(GuiGraphicsExtractor g, float dt) {
        for (int i = this.rings.size() - 1; i >= 0; i--) {
            RingWave rw = this.rings.get(i);
            rw.life += dt;
            if (rw.life >= rw.maxLife) {
                this.rings.remove(i);
                continue;
            }
            float p = rw.life / rw.maxLife;
            int rad = Math.max(4, Math.round(rw.maxR * (1f - (1f - p) * (1f - p))));
            int a = Math.max(0, Math.round((1f - p) * 185f));
            g.outline(Math.round(rw.cx) - rad, Math.round(rw.cy) - Math.round(rad * 0.65f),
                    rad * 2, Math.round(rad * 1.3f), (a << 24) | rw.rgb);
        }
        for (int i = this.particles.size() - 1; i >= 0; i--) {
            SparkParticle sp = this.particles.get(i);
            sp.life += dt;
            if (sp.life >= sp.maxLife) {
                this.particles.remove(i);
                continue;
            }
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += sp.gravity * dt;
            sp.vx *= 0.96f;
            float fade = 1f - (sp.life / sp.maxLife);
            int a = Math.max(0, Math.min(255, Math.round(fade * 255f)));
            int sz = Math.max(1, Math.round(sp.size * (0.4f + fade * 0.6f)));
            g.fill(Math.round(sp.x), Math.round(sp.y), Math.round(sp.x) + sz, Math.round(sp.y) + sz, (a << 24) | sp.rgb);
        }
    }

    // =========================================================================
    // PHYSICS-DRIVEN PACK RIP, PARTICLE BURST & 3D CARD FLIP CINEMA
    // =========================================================================
    private void startPackCinema(ObsidianCcgCatalog.PackDef packDef, List<ObsidianCcgManager.PulledCard> cards) {
        this.openingPackDef = packDef;
        this.revealCards = new ArrayList<>(cards);
        int n = cards.size();
        this.cardFlip = new float[n];
        this.cardFlipping = new boolean[n];
        this.cardPopped = new boolean[n];
        this.cardHoverLift = new float[n];
        this.cardPopBounce = new float[n];
        this.cardCascadeDelay = new float[n];
        for (int i = 0; i < n; i++) this.cardCascadeDelay[i] = -1f;

        int bestRank = 0;
        int bestRgb = 0x94A3B8;
        for (ObsidianCcgManager.PulledCard pc : cards) {
            int rank = rarityRank(pc.rarity);
            if (rank > bestRank) {
                bestRank = rank;
                bestRgb = ObsidianCcgCatalog.rarityColor(pc.rarity);
            }
        }
        this.bestRarityRgb = bestRgb;
        this.particles.clear();
        this.rings.clear();
        this.burstFlashAlpha = 0f;
        this.phaseTime = 0f;
        this.packPhase = PackAnimPhase.PACK_INTRO;
    }

    private void updateAndRenderPackCinema(GuiGraphicsExtractor g, Minecraft mc,
                                           int topY, int botY, int mx, int my, float dt) {
        List<ObsidianCcgManager.PulledCard> cards = this.revealCards;
        if (cards == null || cards.isEmpty()) {
            this.packPhase = PackAnimPhase.NONE;
            this.revealCards = null;
            return;
        }
        this.phaseTime += dt;
        this.burstFlashAlpha = Math.max(0f, this.burstFlashAlpha - dt * 2.2f);
        float centerX = winX + winW * 0.5f;
        float centerY = (topY + botY) * 0.5f - 8f;

        // Soft glowing backdrop halo tinted by best pulled rarity
        int auraAlpha = this.packPhase == PackAnimPhase.PACK_CHARGING ? 0x3A : 0x22;
        g.fillGradient(winX + 6, topY, winX + winW - 6, botY,
                (auraAlpha << 24) | this.bestRarityRgb, 0x00100720);

        if (this.packPhase == PackAnimPhase.PACK_INTRO || this.packPhase == PackAnimPhase.PACK_CHARGING
                || this.packPhase == PackAnimPhase.PACK_BURST) {
            ObsidianCcgCatalog.PackDef pdef = this.openingPackDef != null
                    ? this.openingPackDef
                    : ObsidianCcgCatalog.PACKS.get(0);
            int packW = 108;
            int packH = 135;

            if (this.packPhase == PackAnimPhase.PACK_INTRO) {
                float u = Math.min(1f, this.phaseTime / 0.42f);
                float eased = easeOutBack(u);
                float sway = (float) Math.sin(this.phaseTime * 3.1f) * 3.0f;
                int px = Math.round(centerX - packW * 0.5f + sway);
                int py = Math.round(centerY - packH * 0.5f + (1f - eased) * 90f);
                float pulse = 0.85f + 0.15f * (float) Math.sin(this.phaseTime * 5.2f);

                g.fill(px - 8, py - 8, px + packW + 8, py + packH + 8,
                        (Math.round(52 * pulse) << 24) | this.bestRarityRgb);
                g.blit(GuiPipeline.TEXTURED, pdef.texture, px, py, 0f, 0f, packW, packH, 128, 160, 128, 160, 0xFFFFFFFF);
                // Moving diagonal sheen sweep across unopened pack
                int sweepX = (int) ((System.currentTimeMillis() / 12L) % (packW + 44)) - 22;
                int sx0 = Math.max(px + 3, px + sweepX);
                int sx1 = Math.min(px + packW - 3, px + sweepX + 12);
                if (sx1 > sx0) g.fill(sx0, py + 14, sx1, py + packH - 14, 0x33FFFFFF);

                ObsidianUiFont.centered(g, this.font, "CLICCA IL PACK PER STRAPPARLO!",
                        Math.round(centerX), py + packH + 14, 0xFFFDE047);

                hits.add(new HitRect(px - 6, py - 6, px + packW + 6, py + packH + 6, false, () -> {
                    this.packPhase = PackAnimPhase.PACK_CHARGING;
                    this.phaseTime = 0f;
                    playUiClick(mc);
                }));
            } else if (this.packPhase == PackAnimPhase.PACK_CHARGING) {
                float u = Math.min(1f, this.phaseTime / 0.42f);
                float shake = (2.5f + u * 6.5f);
                int jx = Math.round((float) Math.sin(this.phaseTime * 68f) * shake);
                int jy = Math.round((float) Math.cos(this.phaseTime * 54f) * (shake * 0.45f));
                int px = Math.round(centerX - packW * 0.5f) + jx;
                int py = Math.round(centerY - packH * 0.5f) + jy;

                int glowA = Math.round(60 + u * 130);
                g.fill(px - 12, py - 12, px + packW + 12, py + packH + 12, (glowA << 24) | this.bestRarityRgb);
                g.blit(GuiPipeline.TEXTURED, pdef.texture, px, py, 0f, 0f, packW, packH, 128, 160, 128, 160, 0xFFFFFFFF);
                // Glowing energy tear-line zipping across perforated top seam
                int seamY = py + Math.round(packH * (18f / 160f));
                int zipW = Math.round(packW * u);
                g.fill(px, seamY - 1, px + zipW, seamY + 2, 0xFFFFFFFF);
                g.fill(px, seamY - 3, px + zipW, seamY + 4, 0xAA000000 | this.bestRarityRgb);

                if (u >= 1f) {
                    this.packPhase = PackAnimPhase.PACK_BURST;
                    this.phaseTime = 0f;
                    this.burstFlashAlpha = 0.85f;
                    spawnBurst(centerX, centerY - 20f, this.bestRarityRgb, 48, 220f);
                    this.rings.add(new RingWave(centerX, centerY - 6f, 165f, this.bestRarityRgb, 0.55f));
                    playSoundAmbience(mc, SoundEvents.BUNDLE_DROP_CONTENTS, 1.15f, 0.9f);
                    playSoundAmbience(mc, SoundEvents.EXPERIENCE_ORB_PICKUP, 0.95f, 0.6f);
                }
            } else {
                // PACK_BURST: top foil strip rips cleanly upward-right while bottom pouch drops & fades
                float u = Math.min(1f, this.phaseTime / 0.38f);
                float ease = 1f - (1f - u) * (1f - u);
                int px = Math.round(centerX - packW * 0.5f);
                int py = Math.round(centerY - packH * 0.5f);
                int alphaByte = Math.max(0, Math.min(255, Math.round((1f - ease) * 255f)));
                int tint = (alphaByte << 24) | 0xFFFFFF;
                int splitPxH = Math.round(packH * (20f / 160f));

                // Top ripped strip flying up-right
                g.blit(GuiPipeline.TEXTURED, pdef.texture,
                        px + Math.round(ease * 38f), py - Math.round(ease * 56f),
                        0f, 0f, packW, splitPxH, 128, 20, 128, 160, tint);
                // Bottom pouch dropping away
                g.blit(GuiPipeline.TEXTURED, pdef.texture,
                        px, py + splitPxH + Math.round(ease * 42f),
                        0f, 20f, packW, packH - splitPxH, 128, 140, 128, 160, tint);

                if (u >= 1f) {
                    this.packPhase = PackAnimPhase.CARDS_FAN_OUT;
                    this.phaseTime = 0f;
                }
            }

            // Skip button during intro
            drawPillBtn(g, Math.round(centerX) - 48, botY - 28, 96, 20, "SALTA", false, mx, my, () -> {
                this.packPhase = PackAnimPhase.CARDS_FAN_OUT;
                this.phaseTime = 0f;
                spawnBurst(centerX, centerY, this.bestRarityRgb, 32, 180f);
                this.rings.add(new RingWave(centerX, centerY, 150f, this.bestRarityRgb, 0.5f));
            });
        } else {
            // CARDS_FAN_OUT: smooth spring fan-out + 3D cosine-squash card flip + hover lift + cascade wave
            int n = cards.size();
            int cardW = Math.min(92, (winW - 44 - (n - 1) * 10) / n);
            int cardH = Math.round(cardW * 1.25f);
            int totalW = n * cardW + (n - 1) * 10;
            int startX = winX + (winW - totalW) / 2;
            int baseY = topY + Math.max(30, ((botY - topY) - cardH) / 2 - 14);
            boolean allRevealed = true;

            ObsidianUiFont.centered(g, this.font, "CLICCA LE FIGURINE PER SVELARLE!",
                    Math.round(centerX), topY + 10, 0xFFFDE047);

            for (int i = 0; i < n; i++) {
                ObsidianCcgManager.PulledCard pc = cards.get(i);
                ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(pc.cardId);
                int rCol = ObsidianCcgCatalog.rarityColor(pc.rarity);
                boolean highRarity = rarityRank(pc.rarity) >= 3;

                // Cascading wave trigger
                if (this.cardCascadeDelay[i] >= 0f) {
                    this.cardCascadeDelay[i] -= dt;
                    if (this.cardCascadeDelay[i] <= 0f) {
                        this.cardCascadeDelay[i] = -1f;
                        if (!this.cardFlipping[i] && this.cardFlip[i] < 1f) {
                            this.cardFlipping[i] = true;
                            playUiSound(mc, SoundEvents.BOOK_PAGE_TURN, 1.15f + i * 0.05f, 0.8f);
                        }
                    }
                }

                // Update 3D flip progress
                if (this.cardFlipping[i]) {
                    this.cardFlip[i] = Math.min(1f, this.cardFlip[i] + dt * 2.55f);
                    if (this.cardFlip[i] >= 0.5f && !this.cardPopped[i]) {
                        this.cardPopped[i] = true;
                        this.cardPopBounce[i] = 1.0f;
                        float slotCx = startX + i * (cardW + 10) + cardW * 0.5f;
                        float slotCy = baseY + cardH * 0.5f;
                        int rRank = rarityRank(pc.rarity);
                        spawnBurst(slotCx, slotCy, rCol, rRank >= 4 ? 42 : (highRarity ? 28 : 16), rRank >= 4 ? 195f : (highRarity ? 155f : 105f));
                        this.rings.add(new RingWave(slotCx, slotCy, rRank >= 4 ? 112f : (highRarity ? 95f : 64f), rCol, 0.52f));
                        if (rRank >= 4) {
                            this.rings.add(new RingWave(slotCx, slotCy, 74f, 0xFFFFFF, 0.42f));
                            this.burstFlashAlpha = Math.max(this.burstFlashAlpha, rRank >= 5 ? 0.55f : 0.35f);
                            playSoundAmbience(mc, SoundEvents.BEACON_ACTIVATE, rRank >= 5 ? 1.18f : 1.35f, 0.28f);
                            playUiSound(mc, SoundEvents.UI_TOAST_CHALLENGE_COMPLETE, 1.0f, 0.8f);
                        } else {
                            playSoundAmbience(mc, SoundEvents.AMETHYST_BLOCK_CHIME, 0.95f + rRank * 0.14f, 0.85f);
                        }
                    }
                    if (this.cardFlip[i] >= 1f) this.cardFlipping[i] = false;
                }
                if (this.cardFlip[i] < 1f) allRevealed = false;
                this.cardPopBounce[i] = Math.max(0f, this.cardPopBounce[i] - dt * 3.8f);

                // Fan-out easing from center
                float fanU = Math.max(0f, Math.min(1f, (this.phaseTime - i * 0.065f) / 0.42f));
                float fanE = easeOutBack(fanU);
                float targetX = startX + i * (cardW + 10);
                float curX = centerX - cardW * 0.5f + (targetX - (centerX - cardW * 0.5f)) * fanE;
                float bob = (float) Math.sin(this.phaseTime * 2.6f + i * 0.9f) * 2.5f;

                boolean hov = fanU >= 0.6f && inside(mx, my, Math.round(curX), baseY - 12,
                        Math.round(curX) + cardW, baseY + cardH + 6);
                float liftGoal = hov ? 9.0f : 0.0f;
                this.cardHoverLift[i] += (liftGoal - this.cardHoverLift[i]) * Math.min(1f, dt * 14f);

                float scaleFactor = 1.0f + (hov ? 0.055f : 0f) + this.cardPopBounce[i] * 0.13f;
                float flipCos = (float) Math.abs(Math.cos(this.cardFlip[i] * Math.PI));
                int drawW = Math.max(4, Math.round(cardW * flipCos * scaleFactor));
                int drawH = Math.round(cardH * scaleFactor);
                int drawX = Math.round(curX + (cardW - drawW) * 0.5f);
                int drawY = Math.round(baseY - this.cardHoverLift[i] + bob - (drawH - cardH) * 0.5f);
                boolean showFront = this.cardFlip[i] >= 0.5f && def != null;

                // Teaser aura behind high-rarity unrevealed cards or glowing frame on revealed
                if (showFront) {
                    int pulseA = highRarity ? (int) Math.round(80 + 45 * Math.sin(this.phaseTime * 5.2f + i)) : 65;
                    g.fill(drawX - 4, drawY - 4, drawX + drawW + 4, drawY + drawH + 4, (pulseA << 24) | rCol);
                } else if (hov && highRarity) {
                    g.fill(drawX - 4, drawY - 4, drawX + drawW + 4, drawY + drawH + 4, 0x44000000 | rCol);
                }

                g.blit(GuiPipeline.TEXTURED,
                        showFront ? def.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                        drawX, drawY, 0f, 0f, drawW, drawH, 128, 160, 128, 160, 0xFFFFFFFF);

                if (showFront && highRarity && drawW > 20) {
                    int sweep = (int) ((System.currentTimeMillis() / 16L + i * 27L) % (drawW + 30)) - 15;
                    int sx0 = Math.max(drawX + 3, drawX + sweep);
                    int sx1 = Math.min(drawX + drawW - 3, drawX + sweep + 10);
                    if (sx1 > sx0) g.fill(sx0, drawY + 5, sx1, drawY + drawH - 5, 0x36FFFFFF);
                }

                // Labels cleanly anchored below final card slot
                int labelCx = Math.round(curX + cardW * 0.5f);
                int labelY = baseY + cardH + 7;
                if (showFront) {
                    ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, def.name, cardW + 4),
                            labelCx, labelY, 0xFFFFFFFF);
                    if (hov && this.cardFlip[i] >= 0.99f) {
                        ObsidianUiFont.centered(g, this.font, "CLICCA: ISPEZIONA",
                                labelCx, labelY + 11, 0xFF38BDF8);
                    } else {
                        ObsidianUiFont.centered(g, this.font,
                                pc.isNew ? "NUOVA!" : ObsidianCcgCatalog.rarityLabel(pc.rarity).toUpperCase(),
                                labelCx, labelY + 11, pc.isNew ? 0xFF34D399 : (0xFF000000 | rCol));
                    }
                } else {
                    ObsidianUiFont.centered(g, this.font, "SVELA", labelCx, labelY + 2, hov ? 0xFFFFFFFF : 0xFFE9D5FF);
                }

                final int idx = i;
                final String pulledId = pc.cardId;
                hits.add(new HitRect(Math.round(curX), baseY - 12, Math.round(curX) + cardW, baseY + cardH + 4, false, () -> {
                    if (this.cardFlip[idx] >= 0.99f) {
                        openShowcase(mc, pulledId, true);
                    } else if (!this.cardFlipping[idx] && this.cardFlip[idx] < 1f) {
                        this.cardFlipping[idx] = true;
                        playUiSound(mc, SoundEvents.BOOK_PAGE_TURN, 1.2f, 0.85f);
                    }
                }));
            }

            // Bottom action pills
            int btnY = botY - 26;
            if (!allRevealed) {
                drawPillBtn(g, Math.round(centerX) - 66, btnY, 132, 20, "RIVELA TUTTE", true, mx, my, () -> {
                    int delayIdx = 0;
                    for (int i = 0; i < n; i++) {
                        if (!this.cardFlipping[i] && this.cardFlip[i] < 1f && this.cardCascadeDelay[i] < 0f) {
                            this.cardCascadeDelay[i] = delayIdx * 0.13f;
                            delayIdx++;
                        }
                    }
                });
            } else {
                drawPillBtn(g, Math.round(centerX) - 66, btnY, 132, 20, "CONTINUA", true, mx, my, () -> {
                    this.packPhase = PackAnimPhase.NONE;
                    this.revealCards = null;
                    this.openingPackDef = null;
                    this.particles.clear();
                    this.rings.clear();
                    playUiClick(mc);
                });
            }
        }

        // Update & render expanding ring waves
        for (int i = this.rings.size() - 1; i >= 0; i--) {
            RingWave rw = this.rings.get(i);
            rw.life += dt;
            if (rw.life >= rw.maxLife) {
                this.rings.remove(i);
                continue;
            }
            float p = rw.life / rw.maxLife;
            int rad = Math.max(4, Math.round(rw.maxR * (1f - (1f - p) * (1f - p))));
            int a = Math.max(0, Math.round((1f - p) * 185f));
            g.outline(Math.round(rw.cx) - rad, Math.round(rw.cy) - Math.round(rad * 0.65f),
                    rad * 2, Math.round(rad * 1.3f), (a << 24) | rw.rgb);
        }

        // Update & render sparkle particles
        for (int i = this.particles.size() - 1; i >= 0; i--) {
            SparkParticle sp = this.particles.get(i);
            sp.life += dt;
            if (sp.life >= sp.maxLife) {
                this.particles.remove(i);
                continue;
            }
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += 170f * dt; // soft gravity
            sp.vx *= 0.96f;
            float fade = 1f - (sp.life / sp.maxLife);
            int a = Math.max(0, Math.min(255, Math.round(fade * 255f)));
            int sz = Math.max(1, Math.round(sp.size * (0.4f + fade * 0.6f)));
            g.fill(Math.round(sp.x), Math.round(sp.y), Math.round(sp.x) + sz, Math.round(sp.y) + sz, (a << 24) | sp.rgb);
        }

        // Additive burst flash veil
        if (this.burstFlashAlpha > 0.02f) {
            int fa = Math.min(180, Math.round(this.burstFlashAlpha * 165f));
            g.fill(winX + 4, topY, winX + winW - 4, botY, (fa << 24) | 0xFFFFFF);
        }
    }

    private void spawnBurst(float cx, float cy, int rgb, int count, float speed) {
        for (int i = 0; i < count; i++) {
            float ang = rng.nextFloat() * (float) (Math.PI * 2.0);
            float spd = speed * (0.35f + rng.nextFloat() * 0.85f);
            int col = rng.nextBoolean() ? rgb : 0xFFFFFF;
            float sz = 2.0f + rng.nextFloat() * 3.0f;
            float life = 0.45f + rng.nextFloat() * 0.55f;
            this.particles.add(new SparkParticle(cx, cy,
                    (float) Math.cos(ang) * spd, (float) Math.sin(ang) * spd - 45f, sz, col, life));
        }
    }

    // =========================================================================
    // INTERACTIVE 3D CARD SHOWCASE MODAL & BESPOKE LEGENDARY / MYTHIC FX
    // =========================================================================
    private void openShowcase(Minecraft mc, String cardId, boolean owned) {
        if (cardId == null) return;
        this.showcaseCardId = cardId;
        this.selectedCardId = cardId;
        this.showcaseTime = 0f;
        this.showcaseFlip = 0f;
        this.showcaseFlipTarget = 0f;
        this.showcasePulseTimer = 0f;
        this.showcaseEmitAccum = 0f;
        this.lightningTimer = 0f;
        this.showcaseParticles.clear();
        this.showcaseRings.clear();

        ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(cardId);
        if (def == null || !owned) {
            playUiClick(mc);
            return;
        }
        int rank = rarityRank(def.rarity);
        int mw = Math.min(548, Math.max(360, this.width - 28));
        int mh = Math.min(346, Math.max(236, this.height - 24));
        int mx0 = (this.width - mw) / 2;
        int my0 = (this.height - mh) / 2;
        float stageCx = mx0 + Math.round(mw * 0.47f) * 0.5f;
        float stageCy = my0 + mh * 0.5f;
        int secCol = ObsidianCcgCatalog.secondaryFxColor(def);

        if (rank >= 5) {
            playSoundAmbience(mc, "warden_sonic_lord".equals(cardId)
                    ? SoundEvents.WARDEN_SONIC_BOOM : SoundEvents.BEACON_ACTIVATE, 1.12f, 0.30f);
            playUiSound(mc, SoundEvents.UI_TOAST_CHALLENGE_COMPLETE, 1.08f, 0.55f);
            spawnShowcaseBurst(stageCx, stageCy, def.accentRgb, secCol, 44, 195f);
            this.showcaseRings.add(new RingWave(stageCx, stageCy, 140f, def.accentRgb, 0.65f));
            this.showcaseRings.add(new RingWave(stageCx, stageCy, 96f, secCol, 0.52f));
        } else if (rank == 4) {
            playSoundAmbience(mc, SoundEvents.BEACON_ACTIVATE, 1.32f, 0.28f);
            playSoundAmbience(mc, SoundEvents.AMETHYST_BLOCK_CHIME, 1.15f, 0.72f);
            spawnShowcaseBurst(stageCx, stageCy, 0xFBBF24, def.accentRgb, 32, 160f);
            this.showcaseRings.add(new RingWave(stageCx, stageCy, 115f, 0xFBBF24, 0.58f));
        } else if (rank == 3) {
            playSoundAmbience(mc, SoundEvents.ENCHANTMENT_TABLE_USE, 1.15f, 0.42f);
            spawnShowcaseBurst(stageCx, stageCy, 0xC084FC, secCol, 20, 125f);
            this.showcaseRings.add(new RingWave(stageCx, stageCy, 82f, 0xC084FC, 0.48f));
        } else if (rank == 2) {
            playSoundAmbience(mc, SoundEvents.AMETHYST_BLOCK_CHIME, 1.35f, 0.50f);
            spawnShowcaseBurst(stageCx, stageCy, 0x38BDF8, 0xFFFFFF, 12, 95f);
        } else {
            playUiClick(mc);
        }
    }

    private void spawnShowcaseBurst(float cx, float cy, int col1, int col2, int count, float speed) {
        for (int i = 0; i < count; i++) {
            float ang = rng.nextFloat() * (float) (Math.PI * 2.0);
            float spd = speed * (0.30f + rng.nextFloat() * 0.85f);
            int pick = i % 3;
            int col = pick == 0 ? col1 : (pick == 1 ? col2 : 0xFFFFFF);
            float sz = 2.0f + rng.nextFloat() * 3.0f;
            float life = 0.55f + rng.nextFloat() * 0.55f;
            this.showcaseParticles.add(new SparkParticle(cx, cy,
                    (float) Math.cos(ang) * spd, (float) Math.sin(ang) * spd, sz, col, life, 35f));
        }
    }

    private void stepShowcaseCard(Minecraft mc, ObsidianCcgManager.Snapshot snap, int dir) {
        List<ObsidianCcgCatalog.CardDef> pool = new ArrayList<>();
        for (ObsidianCcgCatalog.CardDef c : ObsidianCcgCatalog.CARDS) {
            if ("all".equals(this.rarityFilter) || c.rarity.equals(this.rarityFilter)) pool.add(c);
        }
        if (pool.isEmpty()) pool = ObsidianCcgCatalog.CARDS;
        int idx = 0;
        for (int i = 0; i < pool.size(); i++) {
            if (pool.get(i).id.equals(this.showcaseCardId)) {
                idx = i;
                break;
            }
        }
        int nextIdx = (idx + dir + pool.size()) % pool.size();
        ObsidianCcgCatalog.CardDef nextDef = pool.get(nextIdx);
        boolean nextOwned = snap.owned.getOrDefault(nextDef.id, 0) > 0;
        openShowcase(mc, nextDef.id, nextOwned);
    }

    private void updateAndRenderCardShowcase(GuiGraphicsExtractor g, Minecraft mc,
                                             ObsidianCcgManager.Snapshot snap, int mx, int my, float dt) {
        ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(this.showcaseCardId);
        if (def == null) {
            this.showcaseCardId = null;
            return;
        }
        // Modal exclusively owns all hit-testing
        this.hits.clear();

        int count = snap.owned.getOrDefault(def.id, 0);
        boolean owned = count > 0;
        int rank = rarityRank(def.rarity);
        int rCol = ObsidianCcgCatalog.rarityColor(def.rarity);
        int secCol = ObsidianCcgCatalog.secondaryFxColor(def);

        this.showcaseTime += dt;
        this.showcasePulseTimer += dt;
        this.lightningTimer += dt;
        if (this.lightningTimer >= 0.09f) {
            this.lightningTimer = 0f;
            this.lightningSeed = rng.nextInt(100000);
        }
        this.showcaseFlip += (this.showcaseFlipTarget - this.showcaseFlip) * Math.min(1f, dt * 11.5f);
        if (Math.abs(this.showcaseFlipTarget - this.showcaseFlip) < 0.004f) {
            this.showcaseFlip = this.showcaseFlipTarget;
        }

        // Fullscreen Liquid Glass modal scrim (click outside to close)
        g.fill(0, 0, this.width, this.height, 0xCC06030E);

        int mw = Math.min(548, Math.max(360, this.width - 28));
        int mh = Math.min(346, Math.max(236, this.height - 24));
        int mx0 = (this.width - mw) / 2;
        int my0 = (this.height - mh) / 2;

        // Register click-outside-to-close BEFORE modal widgets so inner widgets win hit-test (reversed loop)
        hits.add(new HitRect(0, 0, this.width, this.height, false, () -> {
            if (!inside(mx, my, mx0, my0, mx0 + mw, my0 + mh)) {
                this.showcaseCardId = null;
                playUiClick(mc);
            }
        }));

        int topAccent = (owned && rank >= 5) ? hsvToRgb((this.showcaseTime * 0.28f) % 1f, 0.78f, 1.0f) : rCol;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, mx0, my0, mw, mh, 0xF2100820);
        g.fill(mx0 + 16, my0, mx0 + mw - 16, my0 + 2, 0xDD000000 | topAccent);

        // Split left 3D showcase stage & right info sheet
        int stageW = Math.round(mw * 0.47f);
        int stageX = mx0 + 8;
        int stageY = my0 + 8;
        int stageH = mh - 16;
        float cardCx = stageX + stageW * 0.5f;
        float cardCy = stageY + stageH * 0.5f;

        // Smooth mouse-tracked tilt
        float rawTx = Math.max(-1f, Math.min(1f, (mx - cardCx) / Math.max(60f, stageW * 0.5f)));
        float rawTy = Math.max(-1f, Math.min(1f, (my - cardCy) / Math.max(60f, stageH * 0.5f)));
        this.showcaseTiltX += (rawTx - this.showcaseTiltX) * Math.min(1f, dt * 10f);
        this.showcaseTiltY += (rawTy - this.showcaseTiltY) * Math.min(1f, dt * 10f);

        // Atmospheric stage backdrop tinted by rarity
        if (owned) {
            int bgA = rank >= 5 ? 0x42 : (rank == 4 ? 0x36 : (rank == 3 ? 0x28 : 0x1A));
            g.fillGradient(stageX, stageY, stageX + stageW, stageY + stageH,
                    (bgA << 24) | def.accentRgb, (0x18 << 24) | secCol);
        } else {
            g.fill(stageX, stageY, stageX + stageW, stageY + stageH, 0x55090612);
        }

        // Clip all behind-card & particle FX cleanly inside the modal
        g.enableScissor(mx0 + 4, my0 + 4, mx0 + mw - 4, my0 + mh - 4);

        // ---- BEHIND-CARD ROTATING SUNBURSTS & SIGNATURE FX (OWNED) ----
        int baseCardW = Math.min(152, Math.min(stageW - 44, Math.round((stageH - 52) * 0.8f)));
        int baseCardH = Math.round(baseCardW * 1.25f);
        if (owned) {
            if (rank >= 5) {
                drawRotatingSunburst(g, cardCx, cardCy, 14, baseCardH * 0.78f, 14f,
                        this.showcaseTime * 0.35f, def.accentRgb, 0x32);
                drawRotatingSunburst(g, cardCx, cardCy, 8, baseCardH * 0.62f, 10f,
                        -this.showcaseTime * 0.55f, secCol, 0x2C);
            } else if (rank == 4) {
                drawRotatingSunburst(g, cardCx, cardCy, 12, baseCardH * 0.74f, 12f,
                        this.showcaseTime * 0.42f, 0xFBBF24, 0x34);
                drawRotatingSunburst(g, cardCx, cardCy, 6, baseCardH * 0.56f, 8f,
                        -this.showcaseTime * 0.25f, def.accentRgb, 0x22);
            } else if (rank == 3) {
                drawRotatingSunburst(g, cardCx, cardCy, 6, baseCardH * 0.58f, 10f,
                        this.showcaseTime * 0.24f, 0xC084FC, 0x20);
            }

            // Card-specific behind-card FX
            if ("beacon_pyramid".equals(def.id)) {
                float pulse = 0.75f + 0.25f * (float) Math.sin(this.showcaseTime * 4.5f);
                int beamW = Math.round(28 * pulse);
                g.fillGradient(Math.round(cardCx) - beamW, stageY, Math.round(cardCx) + beamW, stageY + stageH,
                        0x58E0F2FE, 0x1867E8F9);
                g.fill(Math.round(cardCx) - 7, stageY, Math.round(cardCx) + 7, stageY + stageH, 0x44FFFFFF);
            } else if ("ender_dragon".equals(def.id)) {
                drawRotatingSunburst(g, cardCx, cardCy, 4, baseCardH * 0.72f, 7f,
                        (float) (Math.PI * 0.25) + (float) Math.sin(this.showcaseTime * 1.4f) * 0.12f, 0xE879F9, 0x3E);
            }

            // Continuous ambient particle & pulse emitter
            emitShowcaseAmbientFx(def, rank, cardCx, cardCy, baseCardW, baseCardH, dt);
        }

        // Expanding showcase rings (behind card)
        for (int i = this.showcaseRings.size() - 1; i >= 0; i--) {
            RingWave rw = this.showcaseRings.get(i);
            rw.life += dt;
            if (rw.life >= rw.maxLife) {
                this.showcaseRings.remove(i);
                continue;
            }
            float p = rw.life / rw.maxLife;
            int rad = Math.max(6, Math.round(rw.maxR * (1f - (1f - p) * (1f - p))));
            int a = Math.max(0, Math.round((1f - p) * 200f));
            g.outline(Math.round(rw.cx) - rad, Math.round(rw.cy) - Math.round(rad * 0.85f),
                    rad * 2, Math.round(rad * 1.7f), (a << 24) | rw.rgb);
        }

        // ---- INTERACTIVE 3D TILTING & FLIPPING CARD SURFACE ----
        float introScale = easeOutBack(Math.min(1f, this.showcaseTime / 0.34f));
        float bobY = (float) Math.sin(this.showcaseTime * 2.2f) * 3.5f;
        float flipCos = (float) Math.abs(Math.cos(this.showcaseFlip * Math.PI));
        boolean showFront = owned && this.showcaseFlip < 0.5f;

        int drawW = Math.max(6, Math.round(baseCardW * flipCos * introScale));
        int drawH = Math.max(8, Math.round(baseCardH * introScale));
        float parX = this.showcaseTiltX * 6.0f;
        float parY = this.showcaseTiltY * 4.5f;
        int cxInt = Math.round(cardCx + parX);
        int cyInt = Math.round(cardCy + bobY + parY);
        int dx0 = cxInt - drawW / 2;
        int dy0 = cyInt - drawH / 2;

        g.pose().pushMatrix();
        g.pose().translate(cxInt, cyInt);
        g.pose().rotate(this.showcaseTiltX * 0.055f);
        g.pose().translate(-cxInt, -cyInt);

        // Glowing multi-layer frame halo
        if (owned) {
            int frameCol = rank >= 5
                    ? hsvToRgb((this.showcaseTime * 0.32f) % 1f, 0.82f, 1.0f)
                    : (rank == 4 ? 0xFBBF24 : rCol);
            int pulseA = (int) Math.round((rank >= 4 ? 115 : 70) + 45 * Math.sin(this.showcaseTime * 5.0f));
            g.fill(dx0 - 6, dy0 - 6, dx0 + drawW + 6, dy0 + drawH + 6, ((pulseA / 2) << 24) | frameCol);
            g.fill(dx0 - 3, dy0 - 3, dx0 + drawW + 3, dy0 + drawH + 3, (pulseA << 24) | frameCol);
            if (rank >= 4) {
                g.outline(dx0 - 4, dy0 - 4, drawW + 8, drawH + 8, 0xCC000000 | frameCol);
            }
        } else {
            g.fill(dx0 - 2, dy0 - 2, dx0 + drawW + 2, dy0 + drawH + 2, 0x66334155);
        }

        // Card texture (front or ornate Obsidian back)
        g.blit(GuiPipeline.TEXTURED,
                showFront ? def.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                dx0, dy0, 0f, 0f, drawW, drawH, 128, 160, 128, 160,
                owned ? 0xFFFFFFFF : 0xFF6B7280);

        // Interactive multi-band Holographic Foil Glare on front face
        if (showFront && drawW > 24) {
            renderShowcaseHoloGlare(g, def, rank, dx0, dy0, drawW, drawH);
        } else if (!owned && drawW > 24) {
            ObsidianUiFont.centered(g, this.font, "BLOCCATA", cxInt, cyInt - 4, 0xFFE2E8F0);
        }

        // Corner sparkles on Legendary / Mythic cards
        if (owned && rank >= 4 && drawW > 40) {
            int glintCol = rank >= 5 ? hsvToRgb((this.showcaseTime * 0.45f + 0.5f) % 1f, 0.7f, 1f) : 0xFEF08A;
            drawStarSparkle(g, dx0 + 4, dy0 + 4, 5, glintCol, this.showcaseTime * 4.2f);
            drawStarSparkle(g, dx0 + drawW - 4, dy0 + 4, 5, 0xFFFFFF, this.showcaseTime * 4.2f + 1.5f);
            drawStarSparkle(g, dx0 + 4, dy0 + drawH - 4, 4, 0xFFFFFF, this.showcaseTime * 4.2f + 3.0f);
            drawStarSparkle(g, dx0 + drawW - 4, dy0 + drawH - 4, 5, glintCol, this.showcaseTime * 4.2f + 4.5f);
        }
        g.pose().popMatrix();

        // Foreground Void / Soul Lightning Arcs for Obsidian Void Dragon & Wither Boss
        if (owned && ("obsidian_void_dragon".equals(def.id) || "wither_boss".equals(def.id))) {
            int boltPrimary = "obsidian_void_dragon".equals(def.id) ? 0xF472B6 : 0x38BDF8;
            int boltSecondary = "obsidian_void_dragon".equals(def.id) ? 0xC084FC : 0xE0F2FE;
            drawLightningPerimeter(g, dx0 - 8, dy0 - 8, drawW + 16, drawH + 16, boltPrimary, boltSecondary);
        }

        // Render foreground ambient particles
        for (int i = this.showcaseParticles.size() - 1; i >= 0; i--) {
            SparkParticle sp = this.showcaseParticles.get(i);
            sp.life += dt;
            if (sp.life >= sp.maxLife) {
                this.showcaseParticles.remove(i);
                continue;
            }
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.vy += sp.gravity * dt;
            sp.vx *= 0.985f;
            float fade = 1f - (sp.life / sp.maxLife);
            int a = Math.max(0, Math.min(255, Math.round(fade * 255f)));
            int sz = Math.max(1, Math.round(sp.size * (0.45f + fade * 0.55f)));
            g.fill(Math.round(sp.x), Math.round(sp.y), Math.round(sp.x) + sz, Math.round(sp.y) + sz, (a << 24) | sp.rgb);
        }
        g.disableScissor();

        // Click directly on the card to flip 180 degrees
        hits.add(new HitRect(dx0 - 4, dy0 - 4, dx0 + drawW + 4, dy0 + drawH + 4, false, () -> {
            this.showcaseFlipTarget = this.showcaseFlipTarget < 0.5f ? 1f : 0f;
            playUiSound(mc, SoundEvents.BOOK_PAGE_TURN, 1.15f, 0.85f);
        }));

        // Small hint below card
        ObsidianUiFont.centered(g, this.font, "Clicca la figurina o [SPAZIO] per girarla",
                Math.round(cardCx), my0 + mh - 18, 0xFF94A3B8);

        // ---- RIGHT SIDE DETAILED INFO PANEL ----
        int infoX = stageX + stageW + 12;
        int infoW = (mx0 + mw - 12) - infoX;
        int iy = my0 + 12;

        // Close X pill
        int closeX = mx0 + mw - 28;
        boolean closeHov = inside(mx, my, closeX, my0 + 10, closeX + 18, my0 + 28);
        ObsidianThemeRenderer.drawSmoothPill(g, closeX, my0 + 10, 18, 18, false, closeHov ? 0xE6DC2626 : 0xAA25183E);
        ObsidianUiFont.centered(g, this.font, "X", closeX + 9, my0 + 15, 0xFFFFFFFF);
        hits.add(new HitRect(closeX, my0 + 10, closeX + 18, my0 + 28, false, () -> {
            this.showcaseCardId = null;
            playUiClick(mc);
        }));

        // Rarity pill + Number + Biome
        String rarText = ObsidianCcgCatalog.rarityLabel(def.rarity).toUpperCase();
        int rarW = ObsidianUiFont.width(this.font, rarText) + 14;
        ObsidianThemeRenderer.drawSmoothPill(g, infoX, iy, rarW, 16, true, 0xDD000000 | topAccent);
        ObsidianUiFont.centered(g, this.font, rarText, infoX + rarW / 2, iy + 4, 0xFFFFFFFF);

        String numBiome = "#" + String.format("%02d", def.number) + "  •  " + def.biome;
        ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, numBiome, infoW - rarW - 28),
                infoX + rarW + 8, iy + 4, 0xFFCBD5E1, false);
        iy += 24;

        // Card Name
        ObsidianUiFont.textBold(g, this.font,
                ObsidianUiFont.truncate(this.font, owned ? def.name : "Figurina Bloccata", infoW - 6),
                infoX, iy, 0xFFFFFFFF, true);
        iy += 16;

        // Special Effect badge pill
        String fxLabel = "FX: " + ObsidianCcgCatalog.specialEffectLabel(def);
        int fxPillH = 17;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, infoX, iy, infoW, fxPillH,
                rank >= 4 ? (0xAA000000 | ((topAccent >> 1) & 0x7F7F7F)) : 0x991C1430);
        g.fill(infoX + 3, iy + 3, infoX + 5, iy + fxPillH - 3, 0xFF000000 | topAccent);
        ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, fxLabel, infoW - 14),
                infoX + 9, iy + 5, rank >= 4 ? 0xFFFDE68A : 0xFFE9D5FF, false);
        iy += 24;

        // Word-wrapped lore text
        String loreStr = owned
                ? def.lore
                : "Apri pacchetti Figurine oppure scambia in un Posto Scambi Survival per sbloccare questa figurina.";
        List<String> loreLines = wrapText(loreStr, infoW - 6);
        int maxLoreLines = Math.min(3, loreLines.size());
        for (int li = 0; li < maxLoreLines; li++) {
            ObsidianUiFont.text(g, this.font, loreLines.get(li), infoX, iy, 0xFFCBD5E1, false);
            iy += 11;
        }
        iy += 8;

        // Animated ATK & DEF Stat Bars
        float statEase = Math.min(1f, this.showcaseTime / 0.42f);
        statEase = 1f - (1f - statEase) * (1f - statEase);
        iy = drawShowcaseStatBar(g, infoX, iy, infoW, "ATTACCO (ATK)", def.atk, 20, 0xFB7185, statEase);
        iy = drawShowcaseStatBar(g, infoX, iy, infoW, "DIFESA (DEF)", def.def, 20, 0x22D3EE, statEase);
        iy += 4;

        // Collection count & salvage value
        ObsidianUiFont.text(g, this.font,
                owned ? ("Possedute: x" + count + "   |   Riciclo: +" + def.salvageCoins + "C")
                      : ("Non trovata   |   Riciclo doppia: +" + def.salvageCoins + "C"),
                infoX, iy, owned ? 0xFF34D399 : 0xFF94A3B8, false);

        // Action Buttons anchored cleanly at bottom of right info column
        int navY = my0 + mh - 30;
        int actY = navY - 25;
        int halfAct = (infoW - 6) / 2;
        drawPillBtn(g, infoX, actY, count >= 2 ? halfAct : infoW, 20, "GIRA [SPAZIO]", false, mx, my, () -> {
            this.showcaseFlipTarget = this.showcaseFlipTarget < 0.5f ? 1f : 0f;
            playUiSound(mc, SoundEvents.BOOK_PAGE_TURN, 1.15f, 0.85f);
        });
        if (count >= 2) {
            final String cid = def.id;
            drawPillBtn(g, infoX + halfAct + 6, actY, infoW - halfAct - 6, 20,
                    "RICICLA +" + def.salvageCoins + "C", true, mx, my,
                    () -> ObsidianCcgManager.salvageCardAsync(cid));
        }

        // Prev / Next navigation pills
        int halfNav = (infoW - 6) / 2;
        drawPillBtn(g, infoX, navY, halfNav, 20, "< PREC", false, mx, my,
                () -> stepShowcaseCard(mc, snap, -1));
        drawPillBtn(g, infoX + halfNav + 6, navY, infoW - halfNav - 6, 20, "SUCC >", false, mx, my,
                () -> stepShowcaseCard(mc, snap, 1));
    }

    private void emitShowcaseAmbientFx(ObsidianCcgCatalog.CardDef def, int rank,
                                       float cx, float cy, int cardW, int cardH, float dt) {
        if (rank < 2) return;
        int secCol = ObsidianCcgCatalog.secondaryFxColor(def);

        // Periodic pulse rings for Warden Sonic Boom & Dragon Egg Teleport
        if ("warden_sonic_lord".equals(def.id) && this.showcasePulseTimer >= 1.05f) {
            this.showcasePulseTimer = 0f;
            this.showcaseRings.add(new RingWave(cx, cy, cardH * 0.78f, 0x2DD4BF, 0.92f));
            this.showcaseRings.add(new RingWave(cx, cy, cardH * 0.58f, 0x67E8F9, 0.74f));
        } else if ("dragon_egg".equals(def.id) && this.showcasePulseTimer >= 1.35f) {
            this.showcasePulseTimer = 0f;
            this.showcaseRings.add(new RingWave(cx, cy, cardH * 0.68f, 0xC084FC, 0.85f));
            this.showcaseRings.add(new RingWave(cx, cy, cardH * 0.48f, 0xE879F9, 0.65f));
        } else if ("obsidian_void_dragon".equals(def.id) && this.showcasePulseTimer >= 1.45f) {
            this.showcasePulseTimer = 0f;
            this.showcaseRings.add(new RingWave(cx, cy, cardH * 0.74f, 0xF472B6, 0.82f));
        }

        float rate = rank >= 5 ? 28f : (rank == 4 ? 20f : (rank == 3 ? 11f : 5f));
        this.showcaseEmitAccum += dt * rate;
        while (this.showcaseEmitAccum >= 1f) {
            this.showcaseEmitAccum -= 1f;
            if (this.showcaseParticles.size() > 95) break;

            if ("netherite_forge".equals(def.id)) {
                float px = cx + (rng.nextFloat() - 0.5f) * (cardW + 24);
                float py = cy + cardH * 0.5f + rng.nextFloat() * 10f;
                int col = rng.nextFloat() < 0.5f ? 0xF97316 : (rng.nextBoolean() ? 0xFACC15 : 0xFFFFFF);
                this.showcaseParticles.add(new SparkParticle(px, py,
                        (rng.nextFloat() - 0.5f) * 28f, -45f - rng.nextFloat() * 55f,
                        2.0f + rng.nextFloat() * 2.5f, col, 0.85f + rng.nextFloat() * 0.7f, -24f));
            } else if ("beacon_pyramid".equals(def.id)) {
                float px = cx + (rng.nextFloat() - 0.5f) * (cardW + 30);
                float py = cy + (rng.nextFloat() - 0.5f) * (cardH + 30);
                int col = rng.nextBoolean() ? 0x67E8F9 : 0xFFFFFF;
                this.showcaseParticles.add(new SparkParticle(px, py,
                        0f, -26f - rng.nextFloat() * 35f,
                        1.8f + rng.nextFloat() * 2.4f, col, 0.7f + rng.nextFloat() * 0.6f, 0f));
            } else {
                float ang = rng.nextFloat() * (float) (Math.PI * 2.0);
                float rx = (cardW * 0.52f + 6f) * (float) Math.cos(ang);
                float ry = (cardH * 0.52f + 6f) * (float) Math.sin(ang);
                float spd = 16f + rng.nextFloat() * 32f;
                int col = rng.nextInt(3) == 0 ? def.accentRgb : (rng.nextBoolean() ? secCol : 0xFFFFFF);
                this.showcaseParticles.add(new SparkParticle(cx + rx, cy + ry,
                        (float) Math.cos(ang) * spd, (float) Math.sin(ang) * spd - 8f,
                        1.8f + rng.nextFloat() * 2.4f, col, 0.75f + rng.nextFloat() * 0.65f, 0f));
            }
        }
    }

    private void drawRotatingSunburst(GuiGraphicsExtractor g, float cx, float cy,
                                      int rays, float radius, float halfThick, float rotOffset, int rgb, int alpha) {
        int rInt = Math.round(radius);
        int tInt = Math.max(2, Math.round(halfThick));
        int cStart = (alpha << 24) | (rgb & 0xFFFFFF);
        int cEnd = rgb & 0xFFFFFF;
        for (int i = 0; i < rays; i++) {
            float ang = rotOffset + (float) (i * (Math.PI * 2.0 / rays));
            g.pose().pushMatrix();
            g.pose().translate(cx, cy);
            g.pose().rotate(ang);
            g.fillGradient(-tInt, 0, tInt, rInt, cStart, cEnd);
            g.pose().popMatrix();
        }
    }

    private void renderShowcaseHoloGlare(GuiGraphicsExtractor g, ObsidianCcgCatalog.CardDef def,
                                         int rank, int x, int y, int w, int h) {
        int bands = rank >= 5 ? 5 : (rank == 4 ? 3 : (rank == 3 ? 2 : (rank == 2 ? 1 : 0)));
        if (bands <= 0) return;
        float tiltShift = this.showcaseTiltX * (w * 0.45f);
        for (int b = 0; b < bands; b++) {
            float phase = (this.showcaseTime * (42f + b * 14f) + b * (w * 0.45f) + tiltShift) % (w + 46f);
            if (phase < 0f) phase += (w + 46f);
            int sx0 = Math.max(x + 3, x + Math.round(phase) - 20);
            int sx1 = Math.min(x + w - 3, sx0 + (rank >= 4 ? 14 : 10));
            if (sx1 <= sx0) continue;
            int bandCol;
            if (rank >= 5) {
                bandCol = (0x34 << 24) | hsvToRgb((this.showcaseTime * 0.35f + b * 0.18f) % 1f, 0.72f, 1.0f);
            } else if (rank == 4) {
                bandCol = b == 1 ? 0x42FFFFFF : ((0x2E << 24) | (b == 0 ? 0xFBBF24 : def.accentRgb));
            } else if (rank == 3) {
                bandCol = b == 0 ? 0x34C084FC : 0x2838BDF8;
            } else {
                bandCol = 0x2E93C5FD;
            }
            g.fill(sx0, y + 4, sx1, y + h - 4, bandCol);
        }
    }

    private void drawLightningPerimeter(GuiGraphicsExtractor g, int x, int y, int w, int h, int col1, int col2) {
        Random lr = new Random(this.lightningSeed * 31L + 7L);
        for (int b = 0; b < 4; b++) {
            int side = (b + this.lightningSeed) % 4;
            float sx, sy, ex, ey;
            if (side == 0) {
                sx = x + lr.nextFloat() * w * 0.4f; sy = y;
                ex = x + w * 0.55f + lr.nextFloat() * w * 0.45f; ey = y;
            } else if (side == 1) {
                sx = x + w; sy = y + lr.nextFloat() * h * 0.35f;
                ex = x + w; ey = y + h * 0.55f + lr.nextFloat() * h * 0.45f;
            } else if (side == 2) {
                sx = x + lr.nextFloat() * w * 0.4f; sy = y + h;
                ex = x + w * 0.55f + lr.nextFloat() * w * 0.45f; ey = y + h;
            } else {
                sx = x; sy = y + lr.nextFloat() * h * 0.35f;
                ex = x; ey = y + h * 0.55f + lr.nextFloat() * h * 0.45f;
            }
            float px = sx;
            float py = sy;
            int segs = 4;
            for (int s = 1; s <= segs; s++) {
                float u = s / (float) segs;
                float nx = sx + (ex - sx) * u + (s < segs ? (lr.nextFloat() - 0.5f) * 14f : 0f);
                float ny = sy + (ey - sy) * u + (s < segs ? (lr.nextFloat() - 0.5f) * 14f : 0f);
                drawBoltSegment(g, px, py, nx, ny, 3.0f, 0x88000000 | (b % 2 == 0 ? col1 : col2));
                drawBoltSegment(g, px, py, nx, ny, 1.3f, 0xEEFFFFFF);
                px = nx;
                py = ny;
            }
        }
    }

    private void drawBoltSegment(GuiGraphicsExtractor g, float x1, float y1, float x2, float y2, float thick, int argb) {
        float dx = x2 - x1;
        float dy = y2 - y1;
        float len = (float) Math.hypot(dx, dy);
        if (len < 1f) return;
        float ang = (float) Math.atan2(dy, dx);
        int tHalf = Math.max(1, Math.round(thick * 0.5f));
        g.pose().pushMatrix();
        g.pose().translate(x1, y1);
        g.pose().rotate(ang);
        g.fill(0, -tHalf, Math.round(len), tHalf, argb);
        g.pose().popMatrix();
    }

    private void drawStarSparkle(GuiGraphicsExtractor g, int cx, int cy, int arm, int rgb, float phase) {
        float pulse = 0.45f + 0.55f * (float) Math.sin(phase);
        int a = Math.max(40, Math.min(255, Math.round(pulse * 255f)));
        int len = Math.max(2, Math.round(arm * pulse));
        int col = (a << 24) | (rgb & 0xFFFFFF);
        g.fill(cx - len, cy, cx + len + 1, cy + 1, col);
        g.fill(cx, cy - len, cx + 1, cy + len + 1, col);
    }

    private int drawShowcaseStatBar(GuiGraphicsExtractor g, int x, int y, int w,
                                    String label, int val, int maxVal, int rgb, float ease) {
        ObsidianUiFont.text(g, this.font, label, x, y, 0xFFE2E8F0, false);
        String valStr = val + " / " + maxVal;
        int vw = ObsidianUiFont.width(this.font, valStr);
        ObsidianUiFont.textBold(g, this.font, valStr, x + w - vw, y, 0xFF000000 | rgb, false);
        int barY = y + 11;
        g.fill(x, barY, x + w, barY + 5, 0x661F1B33);
        int fillW = Math.round(w * Math.min(1f, (val / (float) maxVal) * ease));
        if (fillW > 0) {
            g.fill(x, barY, x + fillW, barY + 5, 0xFF000000 | rgb);
            g.fill(x, barY, x + fillW, barY + 2, 0x66FFFFFF);
        }
        return y + 22;
    }

    private List<String> wrapText(String text, int maxW) {
        List<String> out = new ArrayList<>();
        if (text == null || text.isBlank()) return out;
        String[] words = text.split("\\s+");
        StringBuilder line = new StringBuilder();
        for (String w : words) {
            String cand = line.length() == 0 ? w : (line + " " + w);
            if (ObsidianUiFont.width(this.font, cand) <= maxW) {
                line.setLength(0);
                line.append(cand);
            } else {
                if (line.length() > 0) out.add(line.toString());
                line.setLength(0);
                line.append(w);
            }
        }
        if (line.length() > 0) out.add(line.toString());
        return out;
    }

    private static int hsvToRgb(float h, float s, float v) {
        float hh = (h - (float) Math.floor(h)) * 6f;
        int sector = (int) hh;
        float f = hh - sector;
        float p = v * (1f - s);
        float q = v * (1f - s * f);
        float t = v * (1f - s * (1f - f));
        float r, g, b;
        switch (sector % 6) {
            case 0 -> { r = v; g = t; b = p; }
            case 1 -> { r = q; g = v; b = p; }
            case 2 -> { r = p; g = v; b = t; }
            case 3 -> { r = p; g = q; b = v; }
            case 4 -> { r = t; g = p; b = v; }
            default -> { r = v; g = p; b = q; }
        }
        return ((Math.round(r * 255f) & 0xFF) << 16)
                | ((Math.round(g * 255f) & 0xFF) << 8)
                | (Math.round(b * 255f) & 0xFF);
    }

    // =========================================================================
    // ALBUM, PACKS, MISSIONI & SCAMBI TABS (Liquid Glass Polished)
    // =========================================================================
    private void renderAlbumTab(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap, int topY, int botY, int mx, int my) {
        int fx = winX + 12;
        for (String rf : RARITY_FILTERS) {
            String lbl = "all".equals(rf) ? "TUTTE" : ObsidianCcgCatalog.rarityLabel(rf).toUpperCase();
            int fw = ObsidianUiFont.width(this.font, lbl) + 12;
            boolean act = rf.equals(this.rarityFilter);
            int rCol = "all".equals(rf) ? 0xC084FC : ObsidianCcgCatalog.rarityColor(rf);
            ObsidianThemeRenderer.drawSmoothPill(g, fx, topY, fw, 16, act, act ? (0xEE000000 | rCol) : 0x991A132C);
            ObsidianUiFont.centered(g, this.font, lbl, fx + fw / 2, topY + 4, act ? 0xFFFFFFFF : 0xFFCBD5E1);
            final String fKey = rf;
            hits.add(new HitRect(fx, topY, fx + fw, topY + 16, false, () -> {
                this.rarityFilter = fKey;
                this.scrollY = 0f;
                this.targetScrollY = 0f;
            }));
            fx += fw + 4;
        }

        int inspW = 156;
        int inspX = winX + winW - inspW - 12;
        int inspY = topY + 21;
        int inspH = Math.max(120, botY - inspY - 4);
        renderCardInspector(g, mc, snap, inspX, inspY, inspW, inspH, mx, my);

        int gridX = winX + 12;
        int gridW = Math.max(180, inspX - gridX - 10);
        int gridY = topY + 21;
        int gridH = Math.max(80, botY - gridY - 4);

        List<ObsidianCcgCatalog.CardDef> list = new ArrayList<>();
        for (ObsidianCcgCatalog.CardDef c : ObsidianCcgCatalog.CARDS) {
            if ("all".equals(this.rarityFilter) || c.rarity.equals(this.rarityFilter)) list.add(c);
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
            boolean hov = inside(mx, my, cx, cy, cx + cardW, cy + 74) && my >= gridY && my <= gridY + gridH;
            if (hov && this.showcaseCardId == null) {
                this.selectedCardId = c.id;
            }
            int drawY = hov ? cy - 2 : cy;
            int rCol = ObsidianCcgCatalog.rarityColor(c.rarity);
            int rRank = rarityRank(c.rarity);

            if (owned && rRank >= 5) {
                int prism = hsvToRgb(((System.currentTimeMillis() % 3200L) / 3200f + i * 0.08f) % 1f, 0.82f, 1.0f);
                g.fill(cx - 2, drawY - 2, cx + cardW + 2, drawY + 76, 0xCC000000 | prism);
            } else if (owned && rRank == 4) {
                int goldA = (int) Math.round(130 + 60 * Math.sin(System.currentTimeMillis() / 260.0 + i));
                g.fill(cx - 2, drawY - 2, cx + cardW + 2, drawY + 76, (goldA << 24) | 0xFBBF24);
            } else if (sel) {
                g.fill(cx - 2, drawY - 2, cx + cardW + 2, drawY + 76, 0x99000000 | rCol);
            }
            g.blit(GuiPipeline.TEXTURED, owned ? c.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                    cx, drawY, 0f, 0f, cardW, 74, 128, 160, 128, 160, owned ? 0xFFFFFFFF : 0xFF64748B);

            if (owned) {
                if (rRank >= 3) {
                    int sweep = (int) ((System.currentTimeMillis() / (rRank >= 4 ? 15L : 22L) + i * 19L) % (cardW + 30)) - 15;
                    int sx0 = Math.max(cx + 3, cx + sweep);
                    int sx1 = Math.min(cx + cardW - 3, cx + sweep + (rRank >= 4 ? 11 : 8));
                    if (sx1 > sx0) g.fill(sx0, drawY + 4, sx1, drawY + 69, rRank >= 4 ? 0x3CFFFFFF : 0x26FFFFFF);
                }
                if (rRank >= 4) {
                    drawStarSparkle(g, cx + 6, drawY + 6, 3, rRank >= 5 ? 0x67E8F9 : 0xFEF08A,
                            (float) (System.currentTimeMillis() / 220.0 + i));
                }
                ObsidianUiFont.centered(g, this.font,
                        ObsidianUiFont.truncate(this.font, c.name, cardW - 8),
                        cx + cardW / 2, drawY + 61, 0xFFFFFFFF);
                if (count >= 2) {
                    String cntStr = "x" + count;
                    int bw = ObsidianUiFont.width(this.font, cntStr) + 6;
                    ObsidianThemeRenderer.drawSmoothPill(g, cx + cardW - bw - 3, drawY + 4, bw, 12, false, 0xEE1A1228);
                    ObsidianUiFont.centered(g, this.font, cntStr, cx + cardW - 3 - bw / 2, drawY + 6, 0xFFFDE047);
                }
            } else {
                ObsidianUiFont.centered(g, this.font, "?", cx + cardW / 2, drawY + 30, 0xFFCBD5E1);
                ObsidianUiFont.centered(g, this.font, "#" + c.number, cx + cardW / 2, drawY + 61, 0xFF94A3B8);
            }
            final String cid = c.id;
            final boolean isOwned = owned;
            hits.add(new HitRect(cx, cy, cx + cardW, cy + 74, true, () -> openShowcase(mc, cid, isOwned)));
        }
        g.disableScissor();
    }

    private void renderCardInspector(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                     int x, int y, int w, int h, int mx, int my) {
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, y, w, h, 0xCC18102A);
        ObsidianCcgCatalog.CardDef c = ObsidianCcgCatalog.CARDS_BY_ID.getOrDefault(
                this.selectedCardId, ObsidianCcgCatalog.CARDS.get(0));
        int count = snap.owned.getOrDefault(c.id, 0);
        boolean owned = count > 0;
        int rCol = ObsidianCcgCatalog.rarityColor(c.rarity);
        int rRank = rarityRank(c.rarity);

        int artW = Math.min(92, w - 28);
        int artH = Math.round(artW * 1.25f);
        int ax = x + (w - artW) / 2;
        int ay = y + 8;
        if (owned) {
            int haloCol = rRank >= 5
                    ? hsvToRgb(((System.currentTimeMillis() % 3000L) / 3000f), 0.8f, 1.0f)
                    : rCol;
            g.fill(ax - 3, ay - 3, ax + artW + 3, ay + artH + 3, (rRank >= 4 ? 0x77000000 : 0x44000000) | haloCol);
        }
        g.blit(GuiPipeline.TEXTURED, owned ? c.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                ax, ay, 0f, 0f, artW, artH, 128, 160, 128, 160, owned ? 0xFFFFFFFF : 0xFF5A6578);
        final String inspectId = c.id;
        hits.add(new HitRect(ax, ay, ax + artW, ay + artH, false, () -> openShowcase(mc, inspectId, owned)));

        int ty = ay + artH + 7;
        ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, owned ? c.name : "Non trovata", w - 12),
                x + w / 2, ty, 0xFFFFFFFF);
        ty += 11;
        ObsidianUiFont.centered(g, this.font,
                ObsidianCcgCatalog.rarityLabel(c.rarity).toUpperCase() + "  #" + c.number,
                x + w / 2, ty, 0xFF000000 | rCol);
        ty += 11;
        ObsidianUiFont.centered(g, this.font, "ATK " + c.atk + "  |  DEF " + c.def + "  |  " + c.biome,
                x + w / 2, ty, 0xFFCBD5E1);
        ty += 11;
        if (owned && ty + 48 < y + h) {
            List<String> lines = wrapText(c.lore, w - 16);
            for (int li = 0; li < Math.min(2, lines.size()); li++) {
                ObsidianUiFont.centered(g, this.font, lines.get(li), x + w / 2, ty, 0xFF94A3B8);
                ty += 10;
            }
        } else {
            ObsidianUiFont.centered(g, this.font, owned ? ("Possedute: x" + count) : "Apri pack o scambia!",
                    x + w / 2, ty, owned ? 0xFF34D399 : 0xFF94A3B8);
        }

        int inspectY = y + h - (count >= 2 ? 48 : 25);
        drawPillBtn(g, x + 12, inspectY, w - 24, 18, "ISPEZIONA 3D", true, mx, my,
                () -> openShowcase(mc, inspectId, owned));
        if (count >= 2) {
            int by = y + h - 25;
            drawPillBtn(g, x + 12, by, w - 24, 18, "RICICLA +" + c.salvageCoins + "C", false, mx, my,
                    () -> ObsidianCcgManager.salvageCardAsync(c.id));
        }
    }

    private void renderPacksTab(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                int topY, int botY, int mx, int my) {
        int curY = topY + 4;
        if (snap.canClaimDailyPack) {
            int bx = winX + 12;
            int bw = winW - 24;
            boolean hov = inside(mx, my, bx, curY, bx + bw, curY + 28);
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, bx, curY, bw, 28, hov ? 0xE6144234 : 0xCC0E2E24);
            ObsidianUiFont.textBold(g, this.font, "PACK GRATIS GIORNALIERO DISPONIBILE", bx + 12, curY + 10, 0xFF6EE7B7, false);
            ObsidianUiFont.text(g, this.font, "[ APRI GRATIS ]", bx + bw - 82, curY + 10, 0xFFFFFFFF, false);
            ObsidianCcgCatalog.PackDef starterDef = ObsidianCcgCatalog.PACKS.get(0);
            hits.add(new HitRect(bx, curY, bx + bw, curY + 28, false, () -> {
                playUiClick(mc);
                ObsidianCcgManager.openPackAsync("starter", true, cards -> startPackCinema(starterDef, cards));
            }));
            curY += 36;
        }

        int gap = 10;
        int colW = (winW - 24 - gap * 3) / 4;
        int cardH = Math.max(170, botY - curY - 10);
        for (int i = 0; i < ObsidianCcgCatalog.PACKS.size(); i++) {
            ObsidianCcgCatalog.PackDef p = ObsidianCcgCatalog.PACKS.get(i);
            int px = winX + 12 + i * (colW + gap);
            boolean canAfford = snap.coins >= p.costCoins;
            boolean hov = inside(mx, my, px, curY, px + colW, curY + cardH);

            ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, curY, colW, cardH, hov ? 0xE0251742 : 0xCC160F26);

            int artW = Math.min(96, colW - 18);
            int artH = Math.round(artW * 1.25f);
            int ax = px + (colW - artW) / 2;
            int ay = curY + (hov ? 6 : 10);
            g.blit(GuiPipeline.TEXTURED, p.texture, ax, ay, 0f, 0f, artW, artH, 128, 160, 128, 160, 0xFFFFFFFF);
            if (hov) {
                int sweep = (int) ((System.currentTimeMillis() / 15L + i * 31L) % (artW + 30)) - 15;
                int sx0 = Math.max(ax + 2, ax + sweep);
                int sx1 = Math.min(ax + artW - 2, ax + sweep + 10);
                if (sx1 > sx0) g.fill(sx0, ay + 12, sx1, ay + artH - 12, 0x33FFFFFF);
            }

            int ty = curY + 18 + artH;
            ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, p.name, colW - 8),
                    px + colW / 2, ty, 0xFFFFFFFF);
            ty += 12;
            ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, p.subtitle, colW - 8),
                    px + colW / 2, ty, 0xFFCBD5E1);
            ty += 12;
            ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, p.oddsLabel, colW - 6),
                    px + colW / 2, ty, 0xFF000000 | p.accentRgb);

            int by = curY + cardH - 28;
            drawPillBtn(g, px + 10, by, colW - 20, 20, p.costCoins + " COINS", canAfford, mx, my,
                    canAfford ? () -> {
                        playUiClick(mc);
                        ObsidianCcgManager.openPackAsync(p.id, false, cards -> startPackCinema(p, cards));
                    } : null);
        }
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
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, listX, y, listW, rowH,
                    m.claimed ? 0x99120D1F : (done ? 0xDD15332A : 0xCC19112A));

            String tag = m.daily ? "[OGGI] " : "[TRAGUARDO] ";
            ObsidianUiFont.textBold(g, this.font, tag + m.title, listX + 12, y + 6,
                    m.claimed ? 0xFF64748B : 0xFFFFFFFF, false);
            ObsidianUiFont.text(g, this.font, m.description, listX + 12, y + 18, 0xFF94A3B8, false);

            int barX = listX + 12;
            int barY = y + 30;
            int barW = listW - 144;
            g.fill(barX, barY, barX + barW, barY + 4, 0x66282C3C);
            float ratio = m.target > 0 ? Math.min(1f, m.progress / (float) m.target) : 1f;
            int fillW = Math.round(barW * ratio);
            if (fillW > 0) g.fill(barX, barY, barX + fillW, barY + 4, done ? 0xFF10B981 : 0xFFA855F7);

            int bx = listX + listW - 118;
            int by = y + 9;
            int bw = 108;
            if (m.claimed) {
                ObsidianThemeRenderer.drawSmoothPill(g, bx, by, bw, 20, false, 0x661D2230);
                ObsidianUiFont.centered(g, this.font, "RISCATTATA", bx + bw / 2, by + 6, 0xFF64748B);
            } else if (done) {
                final String mid = m.id;
                boolean hov = inside(mx, my, bx, by, bx + bw, by + 20);
                ObsidianThemeRenderer.drawSmoothPill(g, bx, by, bw, 20, true, hov ? 0xFF10B981 : 0xDD059669);
                ObsidianUiFont.centered(g, this.font, "RISCATTA +" + m.rewardCoins + "C", bx + bw / 2, by + 6, 0xFFFFFFFF);
                hits.add(new HitRect(bx, by, bx + bw, by + 20, true, () -> ObsidianCcgManager.claimMissionAsync(mid)));
            } else {
                ObsidianThemeRenderer.drawSmoothPill(g, bx, by, bw, 20, false, 0x99231B36);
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

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, topY, w, 28, snap.inTradingSpot ? 0xDD102E24 : 0xCC19112A);

        int inputW = 148;
        int inputX = x + 6;
        g.fill(inputX, topY + 5, inputX + inputW, topY + 23, 0xCC0B0816);
        g.outline(inputX, topY + 5, inputW, 18, this.spotNameFocused ? 0xFFC084FC : 0x553B2F56);
        ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, this.spotNameInput, inputW - 10),
                inputX + 5, topY + 10, 0xFFFFFFFF, false);
        hits.add(new HitRect(inputX, topY + 5, inputX + inputW, topY + 23, false, () -> this.spotNameFocused = true));

        int addBtnX = inputX + inputW + 6;
        int addBtnW = 160;
        drawPillBtn(g, addBtnX, topY + 5, addBtnW, 18, "+ IMPOSTA BLOCCO MIRATO", true, mx, my,
                () -> ObsidianCcgManager.createSpotAtLookedBlock(mc, this.spotNameInput));

        String stTxt = snap.inTradingSpot
                ? ("AL BANCO: " + ObsidianUiFont.truncate(this.font, snap.activeSpotName == null ? "OK" : snap.activeSpotName, 140))
                : "Fuori da un Posto Scambi";
        ObsidianUiFont.text(g, this.font, stTxt, addBtnX + addBtnW + 10, topY + 10,
                snap.inTradingSpot ? 0xFF6EE7B7 : 0xFFFDE68A, false);

        int bodyY = topY + 36;
        if (snap.activeTrade != null) {
            renderActiveTradePane(g, mc, snap, snap.activeTrade, x, bodyY, w, botY - bodyY - 4, mx, my);
            return;
        }
        this.maxScrollPx = 0f;

        int halfW = (w - 10) / 2;
        int rx = x + halfW + 10;

        int ly = bodyY;
        ObsidianUiFont.textBold(g, this.font, "POSTI SCAMBI IN QUESTO MONDO", x, ly, 0xFFE9D5FF, false);
        ly += 12;
        if (snap.tradingSpots.isEmpty()) {
            ObsidianUiFont.text(g, this.font, "Costruisci un banco e clicca + IMPOSTA BLOCCO!", x, ly + 4, 0xFF94A3B8, false);
            ly += 24;
        } else {
            int shown = 0;
            for (ObsidianCcgManager.TradingSpot sp : snap.tradingSpots) {
                if (shown++ >= 3) break;
                ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, ly, halfW, 22, sp.inRange ? 0xDD133126 : 0xCC19112A);
                String spLabel = sp.name + " (" + Math.round(sp.distance) + "m)";
                ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, spLabel, halfW - 76),
                        x + 7, ly + 7, sp.inRange ? 0xFF6EE7B7 : 0xFFE2E8F0, false);
                final ObsidianCcgManager.TradingSpot fsp = sp;
                drawPillBtn(g, x + halfW - 66, ly + 3, 30, 16, "WP", false, mx, my, () -> {
                    ObsidianWaypointManager.addWaypoint(mc, fsp.name, fsp.x, fsp.y, fsp.z, 0x10B981, false);
                    ObsidianCcgManager.showToast("Waypoint aggiunto: " + fsp.name, 2200L);
                });
                if (sp.owner.equalsIgnoreCase(snap.username)) {
                    final String sid = sp.id;
                    drawPillBtn(g, x + halfW - 32, ly + 3, 28, 16, "DEL", false, mx, my,
                            () -> ObsidianCcgManager.deleteSpotAsync(sid));
                }
                ly += 25;
            }
        }

        if (!snap.incomingInvites.isEmpty()) {
            ly += 6;
            ObsidianUiFont.textBold(g, this.font, "INVITI SCAMBIO IN ARRIVO", x, ly, 0xFF34D399, false);
            ly += 12;
            for (ObsidianCcgManager.TradeInvite inv : snap.incomingInvites) {
                ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, ly, halfW, 22, 0xDD133126);
                ObsidianUiFont.text(g, this.font, inv.from + " @ " + ObsidianUiFont.truncate(this.font, inv.spotName, 80),
                        x + 7, ly + 7, 0xFFFFFFFF, false);
                final String tid = inv.tradeId;
                drawPillBtn(g, x + halfW - 62, ly + 3, 34, 16, "OK", true, mx, my, () -> {
                    JsonObject o = new JsonObject();
                    o.addProperty("action", "accept");
                    o.addProperty("tradeId", tid);
                    ObsidianCcgManager.tradeActionAsync(o);
                });
                drawPillBtn(g, x + halfW - 24, ly + 3, 20, 16, "X", false, mx, my, () -> {
                    JsonObject o = new JsonObject();
                    o.addProperty("action", "decline");
                    o.addProperty("tradeId", tid);
                    ObsidianCcgManager.tradeActionAsync(o);
                });
                ly += 25;
            }
        }

        ly += 8;
        ObsidianUiFont.textBold(g, this.font, "GIOCATORI AL POSTO SCAMBI", x, ly, 0xFF38BDF8, false);
        ly += 12;
        if (snap.nearbySpotPlayers.isEmpty()) {
            ObsidianUiFont.text(g, this.font, "Nessun altro player al banco ora", x, ly + 4, 0xFF94A3B8, false);
        } else {
            for (ObsidianCcgManager.SpotPlayer sp : snap.nearbySpotPlayers) {
                if (ly + 22 > botY) break;
                ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, ly, halfW, 22, 0xCC19112A);
                ObsidianUiFont.text(g, this.font, sp.username, x + 7, ly + 7, 0xFFFFFFFF, false);
                final String target = sp.username;
                final String spotId = snap.activeSpotId;
                final String spotName = snap.activeSpotName;
                drawPillBtn(g, x + halfW - 64, ly + 3, 58, 16, "SCAMBIA", snap.inTradingSpot, mx, my,
                        snap.inTradingSpot ? () -> {
                            JsonObject o = new JsonObject();
                            o.addProperty("action", "invite");
                            o.addProperty("target", target);
                            o.addProperty("spotId", spotId);
                            o.addProperty("spotName", spotName == null ? "Banco" : spotName);
                            ObsidianCcgManager.tradeActionAsync(o);
                        } : null);
                ly += 25;
            }
        }

        int ry = bodyY;
        ObsidianUiFont.textBold(g, this.font, "MERCANTE DEL BANCO (OGGI)", rx, ry, 0xFFFDE047, false);
        ry += 12;
        for (ObsidianCcgManager.NpcDeal d : snap.npcDailyDeals) {
            ObsidianCcgCatalog.CardDef want = ObsidianCcgCatalog.CARDS_BY_ID.get(d.wantCardId);
            ObsidianCcgCatalog.CardDef give = ObsidianCcgCatalog.CARDS_BY_ID.get(d.giveCardId);
            int have = snap.owned.getOrDefault(d.wantCardId, 0);
            boolean canDo = snap.inTradingSpot && !d.completed && have >= d.wantCount && snap.coins >= d.wantCoins;

            ObsidianThemeRenderer.drawSmoothGlassPanel(g, rx, ry, halfW, 52,
                    d.completed ? 0x99120D1F : (canDo ? 0xDD15332A : 0xCC19112A));
            if (want != null) {
                g.blit(GuiPipeline.TEXTURED, want.texture, rx + 6, ry + 6, 0f, 0f, 32, 40, 128, 160, 128, 160, 0xFFFFFFFF);
                final String wid = want.id;
                final boolean wOwned = snap.owned.getOrDefault(wid, 0) > 0;
                hits.add(new HitRect(rx + 6, ry + 6, rx + 38, ry + 46, false, () -> openShowcase(mc, wid, wOwned)));
            }
            if (give != null) {
                g.blit(GuiPipeline.TEXTURED, give.texture, rx + 58, ry + 6, 0f, 0f, 32, 40, 128, 160, 128, 160, 0xFFFFFFFF);
                final String gid = give.id;
                final boolean gOwned = snap.owned.getOrDefault(gid, 0) > 0;
                hits.add(new HitRect(rx + 58, ry + 6, rx + 90, ry + 46, false, () -> openShowcase(mc, gid, gOwned)));
            }
            ObsidianUiFont.centered(g, this.font, "->", rx + 48, ry + 22, 0xFF34D399);

            int infoX = rx + 96;
            ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, d.title, halfW - 102), infoX, ry + 7, 0xFFFFFFFF, false);
            String req = "Hai " + have + "/" + d.wantCount + (d.wantCoins > 0 ? (" + " + d.wantCoins + "C") : "");
            ObsidianUiFont.text(g, this.font, req, infoX, ry + 18, have >= d.wantCount ? 0xFF6EE7B7 : 0xFFFDA4AF, false);

            String btn = d.completed ? "FATTO" : (snap.inTradingSpot ? "SCAMBIA" : "VAI AL BANCO");
            final String did = d.id;
            drawPillBtn(g, infoX, ry + 30, halfW - 104, 16, btn, canDo, mx, my,
                    canDo ? () -> ObsidianCcgManager.npcTradeAsync(did) : null);
            ry += 58;
        }
    }

    private void renderActiveTradePane(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                       ObsidianCcgManager.TradeSession tr, int x, int y, int w, int h, int mx, int my) {
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, y, w, h, 0xDD1A1130);
        ObsidianUiFont.textBold(g, this.font, "SCAMBIO LIVE CON " + tr.partner + " @ " + tr.spotName, x + 12, y + 6, 0xFFE9D5FF, false);

        int halfW = (w - 30) / 2;
        int paneY = y + 20;
        int paneH = 66;

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x + 10, paneY, halfW, paneH, tr.mine.ready ? 0xDD133126 : 0xCC0D0A18);
        ObsidianUiFont.text(g, this.font, "TU: " + tr.mine.coins + "C" + (tr.mine.ready ? "  [PRONTO]" : ""),
                x + 18, paneY + 5, tr.mine.ready ? 0xFF34D399 : 0xFFFFFFFF, false);
        drawOfferCards(g, mc, snap, tr.mine.cards, x + 18, paneY + 17, true, tr);

        int px2 = x + 20 + halfW;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px2, paneY, halfW, paneH, tr.theirs.ready ? 0xDD133126 : 0xCC0D0A18);
        ObsidianUiFont.text(g, this.font, tr.partner + ": " + tr.theirs.coins + "C" + (tr.theirs.ready ? "  [PRONTO]" : ""),
                px2 + 8, paneY + 5, tr.theirs.ready ? 0xFF34D399 : 0xFFFFFFFF, false);
        drawOfferCards(g, mc, snap, tr.theirs.cards, px2 + 8, paneY + 17, false, tr);

        int cy = paneY + paneH + 5;
        drawPillBtn(g, x + 10, cy, 52, 18, "-50C", false, mx, my,
                () -> sendTradeOffer(tr, tr.mine.cards, Math.max(0, tr.mine.coins - 50)));
        drawPillBtn(g, x + 66, cy, 52, 18, "+50C", false, mx, my,
                () -> sendTradeOffer(tr, tr.mine.cards, Math.min(snap.coins, tr.mine.coins + 50)));

        drawPillBtn(g, x + w - 196, cy, 114, 18,
                tr.mine.ready ? "ANNULLA PRONTO" : "CONFERMA SCAMBIO", true, mx, my, () -> {
                    JsonObject o = new JsonObject();
                    o.addProperty("action", "ready");
                    o.addProperty("ready", !tr.mine.ready);
                    ObsidianCcgManager.tradeActionAsync(o);
                });
        drawPillBtn(g, x + w - 76, cy, 66, 18, "CHIUDI", false, mx, my, () -> {
            JsonObject o = new JsonObject();
            o.addProperty("action", "cancel");
            ObsidianCcgManager.tradeActionAsync(o);
        });

        // Build complete owned cards list (no 12-card cutoff!), sorted Mythic -> Legendary -> Epic -> Rare -> Common
        Map<String, Integer> offeredCounts = new HashMap<>();
        for (String oc : tr.mine.cards) {
            offeredCounts.put(oc, offeredCounts.getOrDefault(oc, 0) + 1);
        }
        List<ObsidianCcgCatalog.CardDef> ownedList = new ArrayList<>();
        for (ObsidianCcgCatalog.CardDef c : ObsidianCcgCatalog.CARDS) {
            if (snap.owned.getOrDefault(c.id, 0) <= 0) continue;
            if (!"all".equals(this.tradeRarityFilter) && !c.rarity.equals(this.tradeRarityFilter)) continue;
            ownedList.add(c);
        }
        ownedList.sort((a, b) -> {
            int cmp = Integer.compare(rarityRank(b.rarity), rarityRank(a.rarity));
            return cmp != 0 ? cmp : Integer.compare(a.number, b.number);
        });

        int pickHdrY = cy + 23;
        ObsidianUiFont.text(g, this.font,
                "Le tue figurine (" + ownedList.size() + ") - scorri e clicca (max 4):",
                x + 10, pickHdrY + 3, 0xFFCBD5E1, false);

        // Compact rarity filter pills on right side of picker header
        String[][] tradeFilters = {
                {"all", "TUTTE"}, {"mythic", "MIT"}, {"legendary", "LEG"},
                {"epic", "EPI"}, {"rare", "RAR"}, {"common", "COM"}
        };
        int fxRight = x + w - 10;
        for (int fi = tradeFilters.length - 1; fi >= 0; fi--) {
            String fKey = tradeFilters[fi][0];
            String fLbl = tradeFilters[fi][1];
            int fw = ObsidianUiFont.width(this.font, fLbl) + 10;
            int fx0 = fxRight - fw;
            boolean act = fKey.equals(this.tradeRarityFilter);
            int rCol = "all".equals(fKey) ? 0xC084FC : ObsidianCcgCatalog.rarityColor(fKey);
            ObsidianThemeRenderer.drawSmoothPill(g, fx0, pickHdrY, fw, 14, act,
                    act ? (0xEE000000 | rCol) : 0x991A132C);
            ObsidianUiFont.centered(g, this.font, fLbl, fx0 + fw / 2, pickHdrY + 3, act ? 0xFFFFFFFF : 0xFFCBD5E1);
            final String targetFilter = fKey;
            hits.add(new HitRect(fx0, pickHdrY, fx0 + fw, pickHdrY + 14, false, () -> {
                this.tradeRarityFilter = targetFilter;
                this.scrollY = 0f;
                this.targetScrollY = 0f;
                playUiClick(mc);
            }));
            fxRight = fx0 - 3;
        }

        // Full scissored scrollable multi-row grid showing ALL owned cards
        int gridX = x + 10;
        int gridY = pickHdrY + 17;
        int gridW = Math.max(120, w - 28);
        int gridH = Math.max(54, (y + h) - gridY - 6);
        int cardW = 44;
        int cardH = 56;
        int gap = 6;
        int cols = Math.max(3, (gridW + gap) / (cardW + gap));
        int rows = (ownedList.size() + cols - 1) / cols;
        int contentH = rows * (cardH + gap) + 4;

        this.maxScrollPx = Math.max(0f, contentH - gridH);
        this.scrollY = Math.max(0f, Math.min(this.scrollY, this.maxScrollPx));
        this.targetScrollY = Math.max(0f, Math.min(this.targetScrollY, this.maxScrollPx));
        this.clipX0 = gridX;
        this.clipY0 = gridY;
        this.clipX1 = gridX + gridW;
        this.clipY1 = gridY + gridH;

        g.enableScissor(clipX0, clipY0, clipX1, clipY1);
        if (ownedList.isEmpty()) {
            ObsidianUiFont.centered(g, this.font, "Nessuna figurina in questo filtro",
                    gridX + gridW / 2, gridY + gridH / 2 - 4, 0xFF94A3B8);
        } else {
            int off = Math.round(this.scrollY);
            for (int i = 0; i < ownedList.size(); i++) {
                ObsidianCcgCatalog.CardDef c = ownedList.get(i);
                int row = i / cols;
                int col = i % cols;
                int cx = gridX + col * (cardW + gap);
                int cY = gridY + 2 + row * (cardH + gap) - off;
                if (cY + cardH < gridY || cY > gridY + gridH) continue;

                int totalOwned = snap.owned.getOrDefault(c.id, 0);
                int avail = Math.max(0, totalOwned - offeredCounts.getOrDefault(c.id, 0));
                boolean hov = inside(mx, my, cx, cY, cx + cardW, cY + cardH)
                        && my >= gridY && my <= gridY + gridH;
                int rRank = rarityRank(c.rarity);
                int rCol = ObsidianCcgCatalog.rarityColor(c.rarity);

                if (avail > 0) {
                    if (rRank >= 5) {
                        int prism = hsvToRgb(((System.currentTimeMillis() % 3200L) / 3200f + i * 0.08f) % 1f, 0.82f, 1.0f);
                        g.fill(cx - 1, cY - 1, cx + cardW + 1, cY + cardH + 1, 0xCC000000 | prism);
                    } else if (rRank == 4) {
                        g.fill(cx - 1, cY - 1, cx + cardW + 1, cY + cardH + 1, 0xBBFBBF24);
                    } else if (hov) {
                        g.fill(cx - 1, cY - 1, cx + cardW + 1, cY + cardH + 1, 0x99000000 | rCol);
                    }
                }

                g.blit(GuiPipeline.TEXTURED, c.texture, cx, cY, 0f, 0f, cardW, 55, 128, 160, 128, 160,
                        avail > 0 ? 0xFFFFFFFF : 0xFF64748B);

                // Remaining available count badge
                String cntStr = "x" + avail;
                int bw = ObsidianUiFont.width(this.font, cntStr) + 5;
                ObsidianThemeRenderer.drawSmoothPill(g, cx + cardW - bw - 2, cY + 2, bw, 11, false, 0xEE140E22);
                ObsidianUiFont.centered(g, this.font, cntStr, cx + cardW - 2 - bw / 2, cY + 4,
                        avail > 0 ? 0xFFFDE047 : 0xFF94A3B8);

                // Compact name at bottom
                ObsidianUiFont.centered(g, this.font,
                        ObsidianUiFont.truncate(this.font, c.name, cardW - 4),
                        cx + cardW / 2, cY + 44, avail > 0 ? 0xFFFFFFFF : 0xFF94A3B8);

                final String cid = c.id;
                final boolean canAdd = avail > 0 && tr.mine.cards.size() < 4;
                hits.add(new HitRect(cx, cY, cx + cardW, cY + cardH, true, () -> {
                    if (canAdd) {
                        List<String> next = new ArrayList<>(tr.mine.cards);
                        next.add(cid);
                        sendTradeOffer(tr, next, tr.mine.coins);
                        playUiClick(mc);
                    }
                }));
            }
        }
        g.disableScissor();

        // Vertical scrollbar when content exceeds viewport
        if (this.maxScrollPx > 1f) {
            int sbX = gridX + gridW + 3;
            g.fill(sbX, gridY, sbX + 4, gridY + gridH, 0x55221A36);
            float ratio = Math.min(1f, gridH / (float) Math.max(1, contentH));
            int thumbH = Math.max(16, Math.round(gridH * ratio));
            int thumbY = gridY + Math.round((this.scrollY / this.maxScrollPx) * (gridH - thumbH));
            g.fill(sbX, thumbY, sbX + 4, thumbY + thumbH, 0xDDA855F7);
        }
    }

    private void drawOfferCards(GuiGraphicsExtractor g, Minecraft mc, ObsidianCcgManager.Snapshot snap,
                                List<String> cards, int x, int y,
                                boolean clickableRemove, ObsidianCcgManager.TradeSession tr) {
        for (int i = 0; i < cards.size(); i++) {
            ObsidianCcgCatalog.CardDef def = ObsidianCcgCatalog.CARDS_BY_ID.get(cards.get(i));
            if (def == null) continue;
            int cx = x + i * 40;
            g.blit(GuiPipeline.TEXTURED, def.texture, cx, y, 0f, 0f, 36, 44, 128, 160, 128, 160, 0xFFFFFFFF);
            if (clickableRemove) {
                final int idx = i;
                hits.add(new HitRect(cx, y, cx + 36, y + 44, false, () -> {
                    List<String> next = new ArrayList<>(tr.mine.cards);
                    if (idx < next.size()) next.remove(idx);
                    sendTradeOffer(tr, next, tr.mine.coins);
                }));
            } else {
                final String cid = def.id;
                hits.add(new HitRect(cx, y, cx + 36, y + 44, false, () -> openShowcase(mc, cid, true)));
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

    private void drawPillBtn(GuiGraphicsExtractor g, int x, int y, int w, int h, String label,
                             boolean primary, int mx, int my, Runnable action) {
        boolean enabled = action != null;
        boolean hov = enabled && inside(mx, my, x, y, x + w, y + h);
        int tint = !enabled
                ? 0x661A1426
                : primary
                    ? (hov ? 0xF0A855F7 : 0xDD7C3AED)
                    : (hov ? 0xDD3B2364 : 0xAA22183A);
        ObsidianThemeRenderer.drawSmoothPill(g, x, y, w, h, primary && enabled, tint);
        ObsidianUiFont.centered(g, this.font, label, x + w / 2, y + Math.max(2, (h - 8) / 2),
                enabled ? 0xFFFFFFFF : 0xFF64748B);
        if (enabled) hits.add(new HitRect(x, y, x + w, y + h, false, action));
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
        if (this.showcaseCardId != null) return true;
        if (this.packPhase == PackAnimPhase.NONE && this.wheelPhase == WheelAnimPhase.NONE && this.maxScrollPx > 0f) {
            this.targetScrollY = Math.max(0f, Math.min(this.maxScrollPx, this.targetScrollY - (float) scrollY * 36f));
            return true;
        }
        return super.mouseScrolled(mx, my, scrollX, scrollY);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event == null) return super.keyPressed(event);
        int k = event.key();
        if (this.showcaseCardId != null) {
            Minecraft mc = Minecraft.getInstance();
            if (k == InputConstants.KEY_ESCAPE) {
                this.showcaseCardId = null;
                playUiClick(mc);
                return true;
            }
            if (k == InputConstants.KEY_SPACE || k == InputConstants.KEY_RETURN) {
                this.showcaseFlipTarget = this.showcaseFlipTarget < 0.5f ? 1f : 0f;
                playUiSound(mc, SoundEvents.BOOK_PAGE_TURN, 1.15f, 0.85f);
                return true;
            }
            if (k == InputConstants.KEY_LEFT) {
                stepShowcaseCard(mc, ObsidianCcgManager.getSnapshot(), -1);
                return true;
            }
            if (k == InputConstants.KEY_RIGHT) {
                stepShowcaseCard(mc, ObsidianCcgManager.getSnapshot(), 1);
                return true;
            }
            return true;
        }
        if (k == InputConstants.KEY_ESCAPE) {
            if (this.wheelPhase != WheelAnimPhase.NONE) {
                deliverCurrentWheelRewardNow(Minecraft.getInstance(), ObsidianCcgManager.getSnapshot());
                this.wheelPhase = WheelAnimPhase.NONE;
                this.activeWheelSpin = null;
                this.particles.clear();
                this.rings.clear();
                return true;
            }
            if (this.packPhase != PackAnimPhase.NONE) {
                this.packPhase = PackAnimPhase.NONE;
                this.revealCards = null;
                this.openingPackDef = null;
                this.particles.clear();
                this.rings.clear();
                return true;
            }
            if (this.spotNameFocused) {
                this.spotNameFocused = false;
                return true;
            }
            onClose();
            return true;
        }
        if (this.packPhase == PackAnimPhase.PACK_INTRO && (k == InputConstants.KEY_SPACE || k == InputConstants.KEY_RETURN)) {
            this.packPhase = PackAnimPhase.PACK_CHARGING;
            this.phaseTime = 0f;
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

    private static void playUiClick(Minecraft mc) {
        playUiSound(mc, SoundEvents.UI_BUTTON_CLICK, 1.0f, 0.7f);
    }

    private static void playUiSound(Minecraft mc, Holder<SoundEvent> sound, float pitch, float volume) {
        try {
            if (mc != null && mc.getSoundManager() != null) {
                mc.getSoundManager().play(SimpleSoundInstance.forUI(sound, pitch, volume));
            }
        } catch (Throwable ignored) {}
    }

    private static void playSoundAmbience(Minecraft mc, SoundEvent sound, float pitch, float volume) {
        try {
            if (mc != null && mc.getSoundManager() != null) {
                mc.getSoundManager().play(SimpleSoundInstance.forLocalAmbience(sound, pitch, volume));
            }
        } catch (Throwable ignored) {}
    }

    private static int rarityRank(String rarity) {
        if (rarity == null) return 1;
        return switch (rarity) {
            case "mythic" -> 5;
            case "legendary" -> 4;
            case "epic" -> 3;
            case "rare" -> 2;
            default -> 1;
        };
    }

    private static float easeOutBack(float t) {
        final float c1 = 1.70158f;
        final float c3 = c1 + 1.0f;
        float x = t - 1.0f;
        return 1.0f + c3 * x * x * x + c1 * x * x;
    }

    private static boolean inside(double mx, double my, int x0, int y0, int x1, int y1) {
        return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
    }
}
