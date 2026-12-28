package com.obsidian.social.ccg;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.hud.ObsidianWaypointManager;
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
import java.util.List;
import java.util.Random;

/**
 * In-Game Obsidian Figurine CCG Screen (Hotkey [Y] or ESC Pause Menu dock).
 * Uses full Liquid Glass ESC theme, physics-driven pack rip & 3D card flip animations,
 * particle bursts, expanding ring waves, holographic foil sweeps, and MC 26.4 sound cues.
 */
public class ObsidianCcgScreen extends Screen {
    private static final String[] TABS = {"ALBUM", "PACKS", "MISSIONI", "SCAMBI"};
    private static final String[] RARITY_FILTERS = {"all", "common", "rare", "epic", "legendary", "mythic"};

    private enum PackAnimPhase {
        NONE,
        PACK_INTRO,
        PACK_CHARGING,
        PACK_BURST,
        CARDS_FAN_OUT
    }

    private record HitRect(int x0, int y0, int x1, int y1, boolean clipped, Runnable action) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private static final class SparkParticle {
        float x, y, vx, vy, size, life, maxLife;
        int rgb;
        SparkParticle(float x, float y, float vx, float vy, float size, int rgb, float maxLife) {
            this.x = x; this.y = y; this.vx = vx; this.vy = vy;
            this.size = size; this.rgb = rgb; this.life = 0f; this.maxLife = maxLife;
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
        int tx = hx + 74;
        for (String tab : TABS) {
            int tw = ObsidianUiFont.width(this.font, tab) + 14;
            boolean active = tab.equals(this.activeTab);
            boolean hov = inside(mx, my, tx, winY + 6, tx + tw, winY + 24);
            ObsidianThemeRenderer.drawSmoothPill(g, tx, winY + 6, tw, 18, active,
                    active ? 0xEE8B5CF6 : (hov ? 0xCC352256 : 0x881A132C));
            ObsidianUiFont.centered(g, this.font, tab, tx + tw / 2, winY + 11, active ? 0xFFFFFFFF : 0xFFCBD5E1);
            final String target = tab;
            hits.add(new HitRect(tx, winY + 6, tx + tw, winY + 24, false, () -> {
                if (this.packPhase != PackAnimPhase.NONE) return;
                playUiClick(mc);
                this.activeTab = target;
                this.scrollY = 0f;
                this.targetScrollY = 0f;
                this.spotNameFocused = false;
            }));
            tx += tw + 4;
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

        if (this.revealCards != null && this.packPhase != PackAnimPhase.NONE) {
            updateAndRenderPackCinema(g, mc, bodyTop, bodyBot, mx, my, dt);
        } else {
            switch (this.activeTab) {
                case "PACKS" -> renderPacksTab(g, mc, snap, bodyTop, bodyBot, mx, my);
                case "MISSIONI" -> renderMissionsTab(g, snap, bodyTop, bodyBot, mx, my);
                case "SCAMBI" -> renderTradingTab(g, mc, snap, bodyTop, bodyBot, mx, my);
                default -> renderAlbumTab(g, snap, bodyTop, bodyBot, mx, my);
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
                    "[Y] Apri/Chiudi • Costruisci un Posto Scambi in Survival per scambiare • [ESC] Indietro",
                    winX + 12, bodyBot + 6, 0xFF94A3B8, false);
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
                        spawnBurst(slotCx, slotCy, rCol, highRarity ? 28 : 16, highRarity ? 155f : 105f);
                        this.rings.add(new RingWave(slotCx, slotCy, highRarity ? 95f : 64f, rCol, 0.48f));
                        int rRank = rarityRank(pc.rarity);
                        if (rRank >= 4) {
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
                    ObsidianUiFont.centered(g, this.font,
                            pc.isNew ? "NUOVA!" : ObsidianCcgCatalog.rarityLabel(pc.rarity).toUpperCase(),
                            labelCx, labelY + 11, pc.isNew ? 0xFF34D399 : (0xFF000000 | rCol));
                } else {
                    ObsidianUiFont.centered(g, this.font, "SVELA", labelCx, labelY + 2, hov ? 0xFFFFFFFF : 0xFFE9D5FF);
                }

                final int idx = i;
                hits.add(new HitRect(Math.round(curX), baseY - 12, Math.round(curX) + cardW, baseY + cardH + 4, false, () -> {
                    if (!this.cardFlipping[idx] && this.cardFlip[idx] < 1f) {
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
    // ALBUM, PACKS, MISSIONI & SCAMBI TABS (Liquid Glass Polished)
    // =========================================================================
    private void renderAlbumTab(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap, int topY, int botY, int mx, int my) {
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
        renderCardInspector(g, snap, inspX, inspY, inspW, inspH, mx, my);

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
            int drawY = hov ? cy - 2 : cy;
            int rCol = ObsidianCcgCatalog.rarityColor(c.rarity);

            if (sel) {
                g.fill(cx - 2, drawY - 2, cx + cardW + 2, drawY + 76, 0x99000000 | rCol);
            }
            g.blit(GuiPipeline.TEXTURED, owned ? c.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                    cx, drawY, 0f, 0f, cardW, 74, 128, 160, 128, 160, owned ? 0xFFFFFFFF : 0xFF64748B);

            if (owned) {
                if (rarityRank(c.rarity) >= 3) {
                    int sweep = (int) ((System.currentTimeMillis() / 22L + i * 19L) % (cardW + 30)) - 15;
                    int sx0 = Math.max(cx + 3, cx + sweep);
                    int sx1 = Math.min(cx + cardW - 3, cx + sweep + 8);
                    if (sx1 > sx0) g.fill(sx0, drawY + 4, sx1, drawY + 69, 0x26FFFFFF);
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
            hits.add(new HitRect(cx, cy, cx + cardW, cy + 74, true, () -> this.selectedCardId = cid));
        }
        g.disableScissor();
    }

    private void renderCardInspector(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap,
                                     int x, int y, int w, int h, int mx, int my) {
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, y, w, h, 0xCC18102A);
        ObsidianCcgCatalog.CardDef c = ObsidianCcgCatalog.CARDS_BY_ID.getOrDefault(
                this.selectedCardId, ObsidianCcgCatalog.CARDS.get(0));
        int count = snap.owned.getOrDefault(c.id, 0);
        int rCol = ObsidianCcgCatalog.rarityColor(c.rarity);

        int artW = Math.min(96, w - 24);
        int artH = Math.round(artW * 1.25f);
        int ax = x + (w - artW) / 2;
        int ay = y + 9;
        if (count > 0) {
            g.fill(ax - 3, ay - 3, ax + artW + 3, ay + artH + 3, 0x44000000 | rCol);
        }
        g.blit(GuiPipeline.TEXTURED, count > 0 ? c.texture : ObsidianCcgCatalog.TEX_CARD_BACK,
                ax, ay, 0f, 0f, artW, artH, 128, 160, 128, 160, count > 0 ? 0xFFFFFFFF : 0xFF5A6578);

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
            int by = y + h - 26;
            drawPillBtn(g, x + 12, by, w - 24, 19, "RICICLA +" + c.salvageCoins + "C", false, mx, my,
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
            renderActiveTradePane(g, snap, snap.activeTrade, x, bodyY, w, botY - bodyY - 4, mx, my);
            return;
        }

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
            }
            if (give != null) {
                g.blit(GuiPipeline.TEXTURED, give.texture, rx + 58, ry + 6, 0f, 0f, 32, 40, 128, 160, 128, 160, 0xFFFFFFFF);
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

    private void renderActiveTradePane(GuiGraphicsExtractor g, ObsidianCcgManager.Snapshot snap,
                                       ObsidianCcgManager.TradeSession tr, int x, int y, int w, int h, int mx, int my) {
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, y, w, h, 0xDD1A1130);
        ObsidianUiFont.textBold(g, this.font, "SCAMBIO LIVE CON " + tr.partner + " @ " + tr.spotName, x + 12, y + 8, 0xFFE9D5FF, false);

        int halfW = (w - 30) / 2;
        int paneY = y + 26;
        int paneH = 74;

        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x + 10, paneY, halfW, paneH, tr.mine.ready ? 0xDD133126 : 0xCC0D0A18);
        ObsidianUiFont.text(g, this.font, "TU: " + tr.mine.coins + "C" + (tr.mine.ready ? "  [PRONTO]" : ""),
                x + 18, paneY + 6, tr.mine.ready ? 0xFF34D399 : 0xFFFFFFFF, false);
        drawOfferCards(g, tr.mine.cards, x + 18, paneY + 18, true, tr);

        int px2 = x + 20 + halfW;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px2, paneY, halfW, paneH, tr.theirs.ready ? 0xDD133126 : 0xCC0D0A18);
        ObsidianUiFont.text(g, this.font, tr.partner + ": " + tr.theirs.coins + "C" + (tr.theirs.ready ? "  [PRONTO]" : ""),
                px2 + 8, paneY + 6, tr.theirs.ready ? 0xFF34D399 : 0xFFFFFFFF, false);
        drawOfferCards(g, tr.theirs.cards, px2 + 8, paneY + 18, false, tr);

        int cy = paneY + paneH + 8;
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

        int pickY = cy + 26;
        ObsidianUiFont.text(g, this.font, "Clicca una tua figurina per aggiungerla (max 4):", x + 10, pickY, 0xFFCBD5E1, false);
        pickY += 12;
        int ix = x + 10;
        int count = 0;
        for (ObsidianCcgCatalog.CardDef c : ObsidianCcgCatalog.CARDS) {
            if (snap.owned.getOrDefault(c.id, 0) <= 0) continue;
            if (ix + 38 > x + w - 10 || count++ >= 12) break;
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

    private void drawOfferCards(GuiGraphicsExtractor g, List<String> cards, int x, int y,
                                boolean clickableRemove, ObsidianCcgManager.TradeSession tr) {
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
        if (this.packPhase == PackAnimPhase.NONE && this.maxScrollPx > 0f) {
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
