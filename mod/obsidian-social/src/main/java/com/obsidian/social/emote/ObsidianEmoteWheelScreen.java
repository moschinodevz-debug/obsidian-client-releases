package com.obsidian.social.emote;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Full-screen Lunar/Obsidian Emote Selector matching the Obsidian Client radial mockup:
 * - Top glass navbar with 6 category tabs (FAVORITE, TUTTE, BALLI, AZIONI, CUSTOM, GESTIONE EMOTE) & Search
 * - Segmented 8-petal Radial Wheel on left + full searchable 30-emote Locker grid in management tabs
 * - Live interactive 3D Player Doll Preview card on right with Play/Pause, 360 Rotation, Zoom, & Progress Scrubber
 */
public class ObsidianEmoteWheelScreen extends Screen {
    private static final String[] TAB_IDS = {"favorite", "tutte", "balli", "azioni", "custom", "gestione"};
    private static final String[] TAB_LABELS = {"FAVORITE", "TUTTE", "BALLI", "AZIONI", "CUSTOM", "GESTIONE EMOTE"};

    private String activeTab = "favorite";
    private String searchQuery = "";
    private boolean searchFocused = false;
    private boolean lockedOpen = false;
    private int hoveredWheelIdx = -1;
    private int selectedSlotIdx = 0;
    private int scrollRowOffset = 0;

    private String selectedPreviewId = "meditate";
    private boolean previewPlaying = true;
    private boolean autoSpin = false;
    private float dollYawDeg = 22.0f;
    private float dollZoom = 1.0f;
    private boolean draggingDoll = false;
    private long previewTimerMs = 0L;
    private long lastFrameMs = System.currentTimeMillis();
    private final long openedAtMs = System.currentTimeMillis();

    // Cached layout hitboxes
    private int closeX0, closeY0, closeX1, closeY1;
    private int searchX0, searchY0, searchX1, searchY1;
    private final int[][] tabRects = new int[TAB_IDS.length][4];
    private int cardBoxX0, cardBoxY0, cardBoxX1, cardBoxY1;
    private int playBtnX0, playBtnY0, playBtnX1, playBtnY1;
    private int spinBtnX0, spinBtnY0, spinBtnX1, spinBtnY1;
    private int zoomOutX0, zoomOutY0, zoomOutX1, zoomOutY1;
    private int zoomInX0, zoomInY0, zoomInX1, zoomInY1;
    private int actionBtnX0, actionBtnY0, actionBtnX1, actionBtnY1;

    private static final class GridCardHit {
        final int x0, y0, x1, y1;
        final ObsidianEmoteController.EmoteDef emote;

        GridCardHit(int x0, int y0, int x1, int y1, ObsidianEmoteController.EmoteDef emote) {
            this.x0 = x0;
            this.y0 = y0;
            this.x1 = x1;
            this.y1 = y1;
            this.emote = emote;
        }
    }

    private final List<GridCardHit> gridHits = new ArrayList<>();
    private final int[][] slotPillRects = new int[8][4];

    public ObsidianEmoteWheelScreen() {
        super(Component.literal("Obsidian Selettore Emote"));
        List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();
        if (!wheel.isEmpty()) {
            this.selectedPreviewId = wheel.get(0).id;
        }
        ObsidianEmoteController.guiPreviewEmoteId = this.selectedPreviewId;
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void onClose() {
        ObsidianEmoteController.guiPreviewEmoteId = null;
        ObsidianEmoteController.renderingGuiPreview = false;
        super.onClose();
    }

    @Override
    public void tick() {
        super.tick();
        if (!this.lockedOpen && !InputConstants.isKeyDown(InputConstants.KEY_B)) {
            long heldMs = System.currentTimeMillis() - this.openedAtMs;
            if (heldMs < 230L && this.hoveredWheelIdx < 0) {
                // Quick tap B keeps interactive selector + 3D preview open
                this.lockedOpen = true;
            } else {
                confirmWheelSelectionAndClose();
            }
        }
    }

    private void confirmWheelSelectionAndClose() {
        List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();
        if (this.hoveredWheelIdx >= 0 && this.hoveredWheelIdx < wheel.size()) {
            ObsidianEmoteController.startEmote(wheel.get(this.hoveredWheelIdx).id);
        }
        closeClean();
    }

    private void closeClean() {
        ObsidianEmoteController.guiPreviewEmoteId = null;
        ObsidianEmoteController.renderingGuiPreview = false;
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.gui != null && mc.gui.screen() == this) {
            mc.gui.setScreen(null);
        }
    }

    // Minecraft 26.4 signature
    public void extractRenderState(GuiGraphicsExtractor g) {
        renderSelector(g);
        super.extractRenderState(g);
    }

    // Minecraft 26.3 fallback signature
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
        renderSelector(g);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianEmoteWheelScreen.class)
                    .invoke(this, g, mouseX, mouseY, delta);
        } catch (Throwable ignored) {
        }
    }

    private void renderSelector(GuiGraphicsExtractor g) {
        long now = System.currentTimeMillis();
        long dt = Math.max(0L, Math.min(60L, now - this.lastFrameMs));
        this.lastFrameMs = now;
        if (this.previewPlaying) {
            this.previewTimerMs += dt;
        }
        if (this.autoSpin && !this.draggingDoll) {
            this.dollYawDeg = (this.dollYawDeg + dt * 0.085f) % 360.0f;
        }

        if (!this.lockedOpen && !InputConstants.isKeyDown(InputConstants.KEY_B)) {
            long heldMs = now - this.openedAtMs;
            if (heldMs < 230L && this.hoveredWheelIdx < 0) {
                this.lockedOpen = true;
            } else {
                confirmWheelSelectionAndClose();
                return;
            }
        }

        Minecraft mc = Minecraft.getInstance();
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        // Atmospheric obsidian-plum scrim
        float openEase = Math.min(1.0f, (now - openedAtMs) / 140.0f);
        openEase = 1.0f - (float) Math.pow(1.0f - openEase, 3.0);
        int bgAlpha = Math.round(openEase * 0x7A);
        g.fillGradient(0, 0, this.width, this.height, (bgAlpha << 24) | 0x0B0617, ((bgAlpha + 0x22) << 24) | 0x06030D);

        // 1. TOP HEADER BAR
        int topH = 30;
        g.fill(0, 0, this.width, topH, 0xDF0D0819);
        g.fill(0, topH, this.width, topH + 1, 0x55A855F7);

        ObsidianThemeRenderer.renderLogoIcon(g, 10, 8, 14);
        g.text(this.font, "OBSIDIAN • SELETTORE EMOTE", 28, 11, 0xFFF1F5F9, true);

        // Close [X] right-most
        this.closeX1 = this.width - 10;
        this.closeX0 = this.closeX1 - 20;
        this.closeY0 = 5;
        this.closeY1 = 25;
        boolean closeHov = mouseX >= closeX0 && mouseX <= closeX1 && mouseY >= closeY0 && mouseY <= closeY1;
        ObsidianThemeRenderer.drawRoundedGlassSquare(g, closeX0, closeY0, 20, closeHov);
        g.centeredText(this.font, "X", (closeX0 + closeX1) / 2, 11, closeHov ? 0xFFFCA5A5 : 0xFFE2E8F0);

        // Search Box left of [X]
        int searchW = Math.max(92, Math.min(138, this.width / 5));
        this.searchX1 = this.closeX0 - 6;
        this.searchX0 = this.searchX1 - searchW;
        this.searchY0 = 5;
        this.searchY1 = 25;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, searchX0, searchY0, searchW, 20,
                this.searchFocused ? 0xF02B1952 : 0xB8160F29);
        String searchDisp = this.searchQuery.isEmpty()
                ? (this.searchFocused ? "|" : "Cerca emote...")
                : (this.searchQuery + (this.searchFocused && (now / 450) % 2 == 0 ? "_" : ""));
        g.text(this.font, searchDisp, searchX0 + 8, 11, this.searchQuery.isEmpty() ? 0xFF94A3B8 : 0xFFFFFFFF, false);

        // Center category filter tabs
        int tabsTotalW = 0;
        int[] tabWidths = new int[TAB_IDS.length];
        for (int i = 0; i < TAB_IDS.length; i++) {
            tabWidths[i] = this.font.width(TAB_LABELS[i]) + 16;
            tabsTotalW += tabWidths[i] + 4;
        }
        int leftLimit = 185;
        int rightLimit = searchX0 - 8;
        int tabX = Math.max(leftLimit, (leftLimit + rightLimit - tabsTotalW) / 2);
        for (int i = 0; i < TAB_IDS.length; i++) {
            int tw = tabWidths[i];
            int tx0 = tabX;
            int ty0 = 5;
            int tx1 = tx0 + tw;
            int ty1 = 25;
            this.tabRects[i][0] = tx0;
            this.tabRects[i][1] = ty0;
            this.tabRects[i][2] = tx1;
            this.tabRects[i][3] = ty1;

            boolean sel = this.activeTab.equals(TAB_IDS[i]);
            boolean hov = mouseX >= tx0 && mouseX <= tx1 && mouseY >= ty0 && mouseY <= ty1;
            if (tx1 <= searchX0 - 4) {
                ObsidianThemeRenderer.drawSmoothGlassPanel(g, tx0, ty0, tw, 20,
                        sel ? 0xF07C3AED : (hov ? 0xD82B1952 : 0xA818102B));
                g.centeredText(this.font, TAB_LABELS[i], tx0 + tw / 2, 11, sel ? 0xFFFFFFFF : 0xFFCBD5E1);
            }
            tabX += tw + 4;
        }

        // Compute Right Preview Card geometry & Left Stage geometry
        int availH = this.height - topH - 12;
        int cardW = Math.max(152, Math.min(188, (int) (this.width * 0.25f)));
        int cardH = Math.max(200, Math.min(278, availH - 16));
        int totalBodyW = Math.min(this.width - 24, 520);
        int groupLeft = Math.max(12, (this.width - totalBodyW) / 2);
        int leftAreaW = totalBodyW - cardW - 18;
        int cardX = groupLeft + leftAreaW + 18;
        int cardY = topH + Math.max(8, (availH - cardH) / 2);
        this.cardBoxX0 = cardX;
        this.cardBoxY0 = cardY;
        this.cardBoxX1 = cardX + cardW;
        this.cardBoxY1 = cardY + cardH;

        List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();

        // 2. LEFT STAGE: Radial Wheel on FAVORITE (when not searching), or Full Emote Grid Locker
        boolean showWheel = "favorite".equals(this.activeTab) && this.searchQuery.isBlank();
        this.gridHits.clear();
        if (showWheel) {
            int wheelCx = groupLeft + leftAreaW / 2;
            int wheelCy = topH + availH / 2 + 6;
            int wheelSize = Math.max(180, Math.min(254, Math.min(leftAreaW - 8, availH - 28)));
            int halfW = wheelSize / 2;
            int hubSize = Math.round(wheelSize * 0.34f);
            int halfH = hubSize / 2;

            g.centeredText(this.font, "RUOTA EMOTE", wheelCx, wheelCy - halfW - 14, 0xFFF8FAFC);

            double dx = mouseX - wheelCx;
            double dy = mouseY - wheelCy;
            double dist = Math.hypot(dx, dy);
            double innerR = halfH + 4;
            double outerR = halfW + 10;

            if (mouseX >= 0 && dist >= innerR && dist <= outerR) {
                double deg = Math.toDegrees(Math.atan2(dy, dx)) + 90.0 + 22.5;
                deg = ((deg % 360.0) + 360.0) % 360.0;
                this.hoveredWheelIdx = ((int) Math.floor(deg / 45.0)) % wheel.size();
                this.selectedPreviewId = wheel.get(this.hoveredWheelIdx).id;
            } else {
                this.hoveredWheelIdx = -1;
            }

            // Segmented 8-petal Wheel Base Ring
            g.blit(GuiPipeline.TEXTURED, ObsidianThemeRenderer.TEX_WHEEL_RING,
                    wheelCx - halfW, wheelCy - halfW, 0f, 0f,
                    wheelSize, wheelSize, 512, 512, 512, 512, 0xF5FFFFFF);

            // Highlight petal (follows hover OR currently previewed wheel slot)
            int highlightIdx = this.hoveredWheelIdx >= 0 ? this.hoveredWheelIdx : findWheelIdx(wheel, this.selectedPreviewId);
            if (highlightIdx >= 0 && highlightIdx < wheel.size()) {
                float sectorAng = (float) ((highlightIdx * Math.PI * 2.0) / wheel.size());
                g.pose().pushMatrix();
                g.pose().translate((float) wheelCx, (float) wheelCy);
                g.pose().rotate(sectorAng);
                g.blit(GuiPipeline.TEXTURED, ObsidianThemeRenderer.TEX_WHEEL_WEDGE,
                        -halfW, -halfW, 0f, 0f,
                        wheelSize, wheelSize, 512, 512, 512, 512, 0xFFFFFFFF);
                g.pose().popMatrix();
            }

            // 8 Petal Icons + Uppercase Labels
            float iconRing = wheelSize * 0.345f;
            for (int i = 0; i < wheel.size(); i++) {
                ObsidianEmoteController.EmoteDef em = wheel.get(i);
                double ang = -Math.PI / 2.0 + (i * Math.PI * 2.0) / wheel.size();
                int sx = wheelCx + (int) Math.round(Math.cos(ang) * iconRing);
                int sy = wheelCy + (int) Math.round(Math.sin(ang) * iconRing);
                boolean lit = (i == highlightIdx);

                int icSize = lit ? 22 : 19;
                Identifier icTex = ObsidianThemeRenderer.emoteIcon(em.iconKey);
                g.blit(GuiPipeline.TEXTURED, icTex,
                        sx - icSize / 2, sy - 10 - icSize / 2,
                        0f, 0f, icSize, icSize, 64, 64, 64, 64,
                        lit ? 0xFFFFFFFF : 0xFFE2E8F0);

                String shortLbl = em.label.toUpperCase(Locale.ROOT);
                if (this.font.width(shortLbl) > 74) {
                    int sp = shortLbl.indexOf(' ');
                    if (sp > 2) {
                        drawTinyCentered(g, shortLbl.substring(0, sp), sx, sy + 4, lit ? 0xFFFFFFFF : 0xFFE2E8F0, 0.56f);
                        drawTinyCentered(g, shortLbl.substring(sp + 1), sx, sy + 11, lit ? 0xFFE9D5FF : 0xFFCBD5E1, 0.54f);
                    } else {
                        drawTinyCentered(g, shortLbl, sx, sy + 5, lit ? 0xFFFFFFFF : 0xFFE2E8F0, 0.54f);
                    }
                } else {
                    drawTinyCentered(g, shortLbl, sx, sy + 5, lit ? 0xFFFFFFFF : 0xFFE2E8F0, 0.56f);
                }
            }

            // Center Hub Ring + Iconic Crying-Obsidian Cube inside!
            g.blit(GuiPipeline.TEXTURED, ObsidianThemeRenderer.TEX_WHEEL_HUB,
                    wheelCx - halfH, wheelCy - halfH, 0f, 0f,
                    hubSize, hubSize, 256, 256, 256, 256, 0xFFFFFFFF);
            int cubeSz = Math.round(hubSize * 0.50f);
            ObsidianThemeRenderer.renderLogoIcon(g, wheelCx - cubeSz / 2, wheelCy - cubeSz / 2, cubeSz);
        } else {
            renderEmoteCatalogPanel(g, wheel, groupLeft, topH + 10, leftAreaW, availH - 16, mouseX, mouseY);
        }

        // 3. RIGHT CARD: Live 3D Emote Hologram Preview Card
        renderPreviewCard(g, cardX, cardY, cardW, cardH, wheel, mouseX, mouseY);
    }

    private void renderEmoteCatalogPanel(
            GuiGraphicsExtractor g,
            List<ObsidianEmoteController.EmoteDef> wheel,
            int x, int y, int w, int h,
            int mouseX, int mouseY
    ) {
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, y, w, h, 0xCC120B24);

        // Top 8-Slot Wheel bar for custom slot assignment
        g.text(this.font, "SLOT RUOTA (Seleziona slot #" + (this.selectedSlotIdx + 1) + " da personalizzare)",
                x + 10, y + 8, 0xFFE9D5FF, false);

        int slotW = Math.max(24, (w - 20 - 21) / 8);
        for (int i = 0; i < 8 && i < wheel.size(); i++) {
            int sx = x + 10 + i * (slotW + 3);
            int sy = y + 20;
            this.slotPillRects[i][0] = sx;
            this.slotPillRects[i][1] = sy;
            this.slotPillRects[i][2] = sx + slotW;
            this.slotPillRects[i][3] = sy + 18;
            boolean selSlot = (i == this.selectedSlotIdx);
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, sx, sy, slotW, 18,
                    selSlot ? 0xF07C3AED : 0xB01D1238);
            drawTinyCentered(g, "#" + (i + 1), sx + slotW / 2, sy + 6, 0xFFFFFFFF, 0.65f);
        }

        // Filtered Emote Cards
        List<ObsidianEmoteController.EmoteDef> filtered = getFilteredEmotes();
        int cols = Math.max(2, w / 92);
        int gap = 6;
        int cardW = (w - 20 - (cols - 1) * gap) / cols;
        int cardH = 44;
        int gridTop = y + 44;
        int visibleRows = Math.max(1, (h - 54) / (cardH + gap));
        int maxScroll = Math.max(0, (int) Math.ceil(filtered.size() / (double) cols) - visibleRows);
        if (this.scrollRowOffset > maxScroll) this.scrollRowOffset = maxScroll;
        if (this.scrollRowOffset < 0) this.scrollRowOffset = 0;

        int startIdx = this.scrollRowOffset * cols;
        int maxItems = visibleRows * cols;
        for (int idx = startIdx; idx < filtered.size() && idx < startIdx + maxItems; idx++) {
            int rel = idx - startIdx;
            int col = rel % cols;
            int row = rel / cols;
            int cx0 = x + 10 + col * (cardW + gap);
            int cy0 = gridTop + row * (cardH + gap);

            ObsidianEmoteController.EmoteDef em = filtered.get(idx);
            boolean isPrev = em.id.equals(this.selectedPreviewId);
            boolean hov = mouseX >= cx0 && mouseX <= cx0 + cardW && mouseY >= cy0 && mouseY <= cy0 + cardH;

            ObsidianThemeRenderer.drawSmoothGlassPanel(g, cx0, cy0, cardW, cardH,
                    isPrev ? 0xF05B21B6 : (hov ? 0xD82A194E : 0xA8160F2A));

            Identifier ic = ObsidianThemeRenderer.emoteIcon(em.iconKey);
            g.blit(GuiPipeline.TEXTURED, ic, cx0 + 6, cy0 + 8, 0f, 0f, 16, 16, 64, 64, 64, 64, 0xFF000000 | em.accentColor);

            int slotMatch = findWheelIdx(wheel, em.id);
            if (slotMatch >= 0) {
                drawTinyCentered(g, "#" + (slotMatch + 1), cx0 + cardW - 11, cy0 + 8, 0xFF34D399, 0.58f);
            }

            g.pose().pushMatrix();
            g.pose().translate((float) (cx0 + 6), (float) (cy0 + 28));
            g.pose().scale(0.66f, 0.66f);
            g.text(this.font, em.label, 0, 0, 0xFFFFFFFF, true);
            g.pose().popMatrix();

            this.gridHits.add(new GridCardHit(cx0, cy0, cx0 + cardW, cy0 + cardH, em));
        }

        if (maxScroll > 0) {
            drawTinyCentered(g, "Rotellina per scorrere (" + filtered.size() + " emote)", x + w / 2, y + h - 10, 0xFF94A3B8, 0.58f);
        }
    }

    private void renderPreviewCard(
            GuiGraphicsExtractor g,
            int cardX, int cardY, int cardW, int cardH,
            List<ObsidianEmoteController.EmoteDef> wheel,
            int mouseX, int mouseY
    ) {
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, cardX, cardY, cardW, cardH, 0xE2120B26);

        ObsidianEmoteController.EmoteDef em = ObsidianEmoteController.findById(this.selectedPreviewId);
        if (em == null && !wheel.isEmpty()) em = wheel.get(0);
        if (em == null) em = ObsidianEmoteController.EMOTES.get(0);

        ObsidianEmoteController.guiPreviewEmoteId = em.id;
        ObsidianEmoteController.guiPreviewElapsedMs = this.previewTimerMs;

        // Top Card Metadata
        g.pose().pushMatrix();
        g.pose().translate((float) (cardX + 12), (float) (cardY + 11));
        g.pose().scale(0.68f, 0.68f);
        g.text(this.font, "ANTEPRIMA EMOTE:", 0, 0, 0xFFCBD5E1, false);
        g.pose().popMatrix();

        g.pose().pushMatrix();
        g.pose().translate((float) (cardX + 12), (float) (cardY + 21));
        g.pose().scale(0.95f, 0.95f);
        g.text(this.font, em.label.toUpperCase(Locale.ROOT), 0, 0, 0xFFFFFFFF, true);
        g.pose().popMatrix();

        // Rarity badge pill
        int rarW = Math.round(this.font.width(em.rarity) * 0.64f) + 14;
        ObsidianThemeRenderer.drawSmoothPill(g, cardX + 12, cardY + 34, rarW, 13, true, 0xE89333EA);
        g.pose().pushMatrix();
        g.pose().translate((float) (cardX + 12 + rarW / 2), (float) (cardY + 38));
        g.pose().scale(0.58f, 0.58f);
        g.centeredText(this.font, em.rarity, 0, 0, 0xFFFDF4FF);
        g.pose().popMatrix();

        // Hologram Pedestal Ring under the 3D Player Doll
        int pedCx = cardX + cardW / 2;
        int pedCy = cardY + cardH - 58;
        int pedRx = Math.round(cardW * 0.34f);
        g.fillGradient(pedCx - pedRx, pedCy - 18, pedCx + pedRx, pedCy + 6, 0x00A855F7, 0x389333EA);
        ObsidianThemeRenderer.drawSmoothPill(g, pedCx - pedRx, pedCy - 4, pedRx * 2, 10, true, 0xC8A855F7);

        // Live 3D Player Entity Doll performing the Emote!
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.player != null) {
            try {
                EntityRenderer<? super net.minecraft.client.player.LocalPlayer, ?> renderer =
                        mc.getEntityRenderDispatcher().getRenderer(mc.player);
                EntityRenderState state = renderer.createRenderState(mc.player, 1.0f);
                state.shadowPieces.clear();
                state.outlineColor = 0;
                if (state instanceof LivingEntityRenderState lers) {
                    if (lers.scale > 0.01f && lers.scale != 1.0f) {
                        lers.boundingBoxWidth /= lers.scale;
                        lers.boundingBoxHeight /= lers.scale;
                        lers.eyeHeight /= lers.scale;
                        lers.scale = 1.0f;
                    }
                    lers.bodyRot = 180.0f + this.dollYawDeg;
                    lers.yRot = 0.0f;
                    lers.xRot = 0.0f;
                }
                int stageY0 = cardY + 46;
                int stageY1 = pedCy + 4;
                float dollScale = Math.max(24.0f, (stageY1 - stageY0) * 0.42f * this.dollZoom);
                Quaternionf baseQ = new Quaternionf().rotateZ((float) Math.PI).rotateX(-0.08f);
                Quaternionf camQ = new Quaternionf().rotateX(-0.08f);
                Vector3f pos = new Vector3f(0.0f, state.boundingBoxHeight * 0.5f + 0.06f, 0.0f);
                g.entity(state, dollScale, pos, baseQ, camQ, cardX + 6, stageY0, cardX + cardW - 6, stageY1);
            } catch (Throwable ignored) {
            }
        }

        // Bottom Controls Strip ([▶] [❚❚] [<⟳>] [-] [+] + Progress bar + Action button)
        int ctrlY = cardY + cardH - 42;
        int cx = cardX + 12;

        // Play / Pause pill
        this.playBtnX0 = cx;
        this.playBtnY0 = ctrlY;
        this.playBtnX1 = cx + 26;
        this.playBtnY1 = ctrlY + 14;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, playBtnX0, playBtnY0, 26, 14, 0xCC241640);
        drawTinyCentered(g, this.previewPlaying ? "II" : ">", (playBtnX0 + playBtnX1) / 2, ctrlY + 4, 0xFFFFFFFF, 0.65f);

        // Rotate 360 toggle
        this.spinBtnX0 = cx + 30;
        this.spinBtnY0 = ctrlY;
        this.spinBtnX1 = cx + 66;
        this.spinBtnY1 = ctrlY + 14;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, spinBtnX0, spinBtnY0, 36, 14, this.autoSpin ? 0xE87C3AED : 0xCC241640);
        drawTinyCentered(g, "< 360 >", (spinBtnX0 + spinBtnX1) / 2, ctrlY + 4, 0xFFE2E8F0, 0.56f);

        // Zoom - / +
        this.zoomOutX0 = cardX + cardW - 42;
        this.zoomOutY0 = ctrlY;
        this.zoomOutX1 = cardX + cardW - 28;
        this.zoomOutY1 = ctrlY + 14;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, zoomOutX0, zoomOutY0, 14, 14, 0xCC241640);
        drawTinyCentered(g, "-", zoomOutX0 + 7, ctrlY + 4, 0xFFFFFFFF, 0.68f);

        this.zoomInX0 = cardX + cardW - 26;
        this.zoomInY0 = ctrlY;
        this.zoomInX1 = cardX + cardW - 12;
        this.zoomInY1 = ctrlY + 14;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, zoomInX0, zoomInY0, 14, 14, 0xCC241640);
        drawTinyCentered(g, "+", zoomInX0 + 7, ctrlY + 4, 0xFFFFFFFF, 0.68f);

        // Purple Progress Scrubber Bar
        int barX = cardX + 12;
        int barY = ctrlY + 19;
        int barW = cardW - 56;
        float loopSec = em.looping ? 4.0f : (em.durationMs / 1000.0f);
        float frac = ((this.previewTimerMs / 1000.0f) % loopSec) / loopSec;
        g.fill(barX, barY + 2, barX + barW, barY + 4, 0x55332458);
        int fillW = Math.max(4, Math.round(barW * frac));
        g.fill(barX, barY + 2, barX + fillW, barY + 4, 0xFFC084FC);
        g.fill(barX + fillW - 2, barY + 1, barX + fillW + 2, barY + 5, 0xFFFFFFFF);

        String timeStr = String.format("0:%02d / %s", Math.min(59, (int) ((this.previewTimerMs / 1000L) % 60)),
                em.looping ? "LOOP" : String.format("0:%02ds", Math.max(1, (int) Math.round(em.durationMs / 1000.0))));
        g.pose().pushMatrix();
        g.pose().translate((float) (barX + barW + 4), (float) barY);
        g.pose().scale(0.54f, 0.54f);
        g.text(this.font, timeStr, 0, 0, 0xFFCBD5E1, false);
        g.pose().popMatrix();

        // Bottom Primary CTA button ("ESEGUI EMOTE" or "METTI IN SLOT #X")
        this.actionBtnX0 = cardX + 12;
        this.actionBtnY0 = cardY + cardH - 17;
        this.actionBtnX1 = cardX + cardW - 12;
        this.actionBtnY1 = cardY + cardH - 4;
        boolean assignMode = !"favorite".equals(this.activeTab) && !this.activeTab.equals("tutte");
        if ("gestione".equals(this.activeTab)) assignMode = true;
        boolean actHov = mouseX >= actionBtnX0 && mouseX <= actionBtnX1 && mouseY >= actionBtnY0 && mouseY <= actionBtnY1;
        ObsidianThemeRenderer.drawSmoothPill(g, actionBtnX0, actionBtnY0, actionBtnX1 - actionBtnX0, 13, true, actHov ? 0xFFFFFFFF : 0xE6F3E8FF);
        String ctaText = assignMode ? ("METTI IN SLOT #" + (this.selectedSlotIdx + 1)) : "AVVIA EMOTE";
        drawTinyCentered(g, ctaText, (actionBtnX0 + actionBtnX1) / 2, actionBtnY0 + 4, 0xFFFFFFFF, 0.62f);
    }

    private List<ObsidianEmoteController.EmoteDef> getFilteredEmotes() {
        String q = this.searchQuery.trim().toLowerCase(Locale.ROOT);
        List<ObsidianEmoteController.EmoteDef> out = new ArrayList<>();
        for (ObsidianEmoteController.EmoteDef em : ObsidianEmoteController.EMOTES) {
            boolean catOk = "tutte".equals(this.activeTab)
                    || "gestione".equals(this.activeTab)
                    || "favorite".equals(this.activeTab)
                    || this.activeTab.equalsIgnoreCase(em.category);
            boolean qOk = q.isEmpty() || em.label.toLowerCase(Locale.ROOT).contains(q) || em.subtitle.toLowerCase(Locale.ROOT).contains(q);
            if (catOk && qOk) out.add(em);
        }
        return out;
    }

    private int findWheelIdx(List<ObsidianEmoteController.EmoteDef> wheel, String id) {
        if (id == null) return -1;
        for (int i = 0; i < wheel.size(); i++) {
            if (wheel.get(i).id.equals(id)) return i;
        }
        return -1;
    }

    private void drawTinyCentered(GuiGraphicsExtractor g, String text, int cx, int y, int color, float scale) {
        g.pose().pushMatrix();
        g.pose().translate((float) cx, (float) y);
        g.pose().scale(scale, scale);
        g.centeredText(this.font, text, 0, 0, color);
        g.pose().popMatrix();
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (event == null) return super.mouseClicked(event, doubleClick);
        double mx = event.x();
        double my = event.y();

        if (event.isRightMouse()) {
            closeClean();
            return true;
        }
        if (!event.isLeftMouse()) return super.mouseClicked(event, doubleClick);

        this.lockedOpen = true;

        if (mx >= closeX0 && mx <= closeX1 && my >= closeY0 && my <= closeY1) {
            closeClean();
            return true;
        }
        if (mx >= searchX0 && mx <= searchX1 && my >= searchY0 && my <= searchY1) {
            this.searchFocused = true;
            return true;
        }
        this.searchFocused = false;

        for (int i = 0; i < TAB_IDS.length; i++) {
            int[] r = tabRects[i];
            if (mx >= r[0] && mx <= r[2] && my >= r[1] && my <= r[3]) {
                this.activeTab = TAB_IDS[i];
                this.scrollRowOffset = 0;
                return true;
            }
        }

        if (mx >= playBtnX0 && mx <= playBtnX1 && my >= playBtnY0 && my <= playBtnY1) {
            this.previewPlaying = !this.previewPlaying;
            return true;
        }
        if (mx >= spinBtnX0 && mx <= spinBtnX1 && my >= spinBtnY0 && my <= spinBtnY1) {
            this.autoSpin = !this.autoSpin;
            return true;
        }
        if (mx >= zoomOutX0 && mx <= zoomOutX1 && my >= zoomOutY0 && my <= zoomOutY1) {
            this.dollZoom = Math.max(0.65f, this.dollZoom - 0.12f);
            return true;
        }
        if (mx >= zoomInX0 && mx <= zoomInX1 && my >= zoomInY0 && my <= zoomInY1) {
            this.dollZoom = Math.min(1.55f, this.dollZoom + 0.12f);
            return true;
        }
        if (mx >= actionBtnX0 && mx <= actionBtnX1 && my >= actionBtnY0 && my <= actionBtnY1) {
            boolean assignMode = "gestione".equals(this.activeTab);
            if (assignMode) {
                ObsidianSocialClient.setLocalEmoteWheelSlot(this.selectedSlotIdx, this.selectedPreviewId);
            } else if (this.selectedPreviewId != null) {
                ObsidianEmoteController.startEmote(this.selectedPreviewId);
                closeClean();
            }
            return true;
        }

        // 8-slot bar clicks
        for (int i = 0; i < 8; i++) {
            int[] r = slotPillRects[i];
            if (mx >= r[0] && mx <= r[2] && my >= r[1] && my <= r[3]) {
                this.selectedSlotIdx = i;
                List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();
                if (i < wheel.size()) {
                    this.selectedPreviewId = wheel.get(i).id;
                    this.previewTimerMs = 0L;
                }
                return true;
            }
        }

        // Catalog grid card clicks
        for (GridCardHit hit : this.gridHits) {
            if (mx >= hit.x0 && mx <= hit.x1 && my >= hit.y0 && my <= hit.y1) {
                this.selectedPreviewId = hit.emote.id;
                this.previewTimerMs = 0L;
                this.previewPlaying = true;
                if ("gestione".equals(this.activeTab)) {
                    ObsidianSocialClient.setLocalEmoteWheelSlot(this.selectedSlotIdx, hit.emote.id);
                } else if (doubleClick) {
                    ObsidianEmoteController.startEmote(hit.emote.id);
                    closeClean();
                }
                return true;
            }
        }

        // Dragging inside 3D doll preview area rotates character smoothly
        if (mx >= cardBoxX0 && mx <= cardBoxX1 && my >= cardBoxY0 + 44 && my <= cardBoxY1 - 48) {
            this.draggingDoll = true;
            this.autoSpin = false;
            return true;
        }

        // Radial wheel petal click -> plays emote immediately!
        if ("favorite".equals(this.activeTab) && this.searchQuery.isBlank() && this.hoveredWheelIdx >= 0) {
            confirmWheelSelectionAndClose();
            return true;
        }

        return super.mouseClicked(event, doubleClick);
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dx, double dy) {
        if (this.draggingDoll) {
            this.dollYawDeg = (this.dollYawDeg + (float) dx * 1.4f) % 360.0f;
            return true;
        }
        return super.mouseDragged(event, dx, dy);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        this.draggingDoll = false;
        return super.mouseReleased(event);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if (mx >= cardBoxX0 && mx <= cardBoxX1 && my >= cardBoxY0 && my <= cardBoxY1) {
            this.dollZoom = Math.max(0.65f, Math.min(1.55f, this.dollZoom + (float) scrollY * 0.08f));
            return true;
        }
        if (!"favorite".equals(this.activeTab) || !this.searchQuery.isBlank()) {
            this.scrollRowOffset = Math.max(0, this.scrollRowOffset - (scrollY > 0 ? 1 : -1));
            return true;
        }
        return super.mouseScrolled(mx, my, scrollX, scrollY);
    }

    @Override
    public boolean charTyped(CharacterEvent event) {
        if (this.searchFocused && event != null) {
            String ch = event.codepointAsString();
            if (ch != null && !ch.isEmpty() && this.searchQuery.length() < 24) {
                char c = ch.charAt(0);
                if (!Character.isISOControl(c)) {
                    this.searchQuery += c;
                    this.scrollRowOffset = 0;
                    return true;
                }
            }
        }
        return super.charTyped(event);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event != null) {
            int k = event.key();
            if (k == InputConstants.KEY_ESCAPE) {
                closeClean();
                return true;
            }
            if (this.searchFocused && k == InputConstants.KEY_BACKSPACE && !this.searchQuery.isEmpty()) {
                this.searchQuery = this.searchQuery.substring(0, this.searchQuery.length() - 1);
                this.scrollRowOffset = 0;
                return true;
            }
            if (!this.searchFocused) {
                int numIdx = k - InputConstants.KEY_1;
                if (numIdx >= 0 && numIdx < 8) {
                    List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();
                    if (numIdx < wheel.size()) {
                        this.hoveredWheelIdx = numIdx;
                        confirmWheelSelectionAndClose();
                        return true;
                    }
                }
            }
        }
        return super.keyPressed(event);
    }
}
