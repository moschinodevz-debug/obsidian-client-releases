package com.obsidian.social.cosmetics;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudEditorScreen;
import com.obsidian.social.hud.ObsidianOptionsScreen;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import com.obsidian.social.ui.ObsidianUiFont;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.client.renderer.entity.EntityRenderDispatcher;
import net.minecraft.client.renderer.entity.state.EntityRenderState;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.client.resources.DefaultPlayerSkin;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.world.entity.player.PlayerSkin;
import org.joml.Quaternionf;
import org.joml.Vector3f;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Full In-Game 3D Cosmetics Locker (Hotkey L).
 * Features live 360-degree rotatable & zoomable 3D player preview rendered via
 * EntityRenderDispatcher.extractEntity + GuiGraphicsExtractor.entity(...),
 * 9 category tabs matching src/store/useAuthStore.ts 1:1 (180 items total),
 * smooth pixel scrolling with scissor clipping, Classic/Slim toggle, Remove All,
 * and 0ms instant bidirectional sync to cosmetics.json & Electron Launcher.
 */
public class ObsidianLockerScreen extends Screen {
    private record CatalogItem(String id, String name, String subtitle, int primaryRgb, int accentRgb, String badge) {}
    private record CategoryDef(String key, String label, String slotKey, List<CatalogItem> items) {}
    private record HitRect(int x0, int y0, int x1, int y1, boolean clipped, Runnable action) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private static final List<CategoryDef> CATEGORIES = buildCatalogs();

    private final Screen parent;
    private int activeCategoryIdx = 0;
    private String searchQuery = "";
    private boolean searchFocused = false;

    // Live 3D player stage state
    private float previewYaw = 22.0f;
    private float previewPitch = -8.0f;
    private float previewZoom = 1.0f;
    private boolean autoSpin = true;
    private boolean draggingPreview = false;
    private double dragStartX = 0.0;
    private double dragStartY = 0.0;
    private float dragStartYaw = 0.0f;
    private float dragStartPitch = 0.0f;

    // Smooth pixel scroll state
    private float scrollY = 0.0f;
    private float targetScrollY = 0.0f;
    private float maxScrollPx = 0.0f;
    private boolean draggingScrollbar = false;
    private int sbTrackX = 0, sbTrackY = 0, sbTrackH = 1, sbThumbH = 24;
    private double sbGrabOffset = 0.0;

    // Cached preview bounds for drag/wheel hit-testing
    private int stageX0, stageY0, stageX1, stageY1;
    private int gridX0, gridY0, gridX1, gridY1;

    private final List<HitRect> hitRects = new ArrayList<>();
    private long lastFrameNs = 0L;

    public ObsidianLockerScreen() {
        this(null);
    }

    public ObsidianLockerScreen(Screen parent) {
        super(Component.literal("Obsidian Locker 3D"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        super.init();
        this.lastFrameNs = System.nanoTime();
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void onClose() {
        Minecraft mc = Minecraft.getInstance();
        if (mc != null) {
            mc.gui.setScreen(this.parent);
        }
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor g) {
        renderLocker(g, -1, -1);
        super.extractRenderState(g);
    }

    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
        renderLocker(g, mouseX, mouseY);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianLockerScreen.class)
                    .invoke(this, g, mouseX, mouseY, delta);
        } catch (Throwable ignored) {}
    }

    private void renderLocker(GuiGraphicsExtractor g, int mouseX, int mouseY) {
        long nowNs = System.nanoTime();
        float dt = this.lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.001f, Math.min(0.05f, (nowNs - this.lastFrameNs) / 1_000_000_000.0f));
        this.lastFrameNs = nowNs;

        if (this.autoSpin && !this.draggingPreview) {
            this.previewYaw = (this.previewYaw + dt * 16.0f) % 360.0f;
        }

        // Smooth scroll interpolation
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

        this.hitRects.clear();

        // Backdrop: translucent dark obsidian & violet liquid glass
        ObsidianThemeRenderer.renderInWorldGlassBackdrop(g, this.width, this.height);

        // Main outer shell
        int pad = Math.max(8, Math.min(18, this.width / 46));
        int shellX = pad;
        int shellY = pad;
        int shellW = Math.max(320, this.width - pad * 2);
        int shellH = Math.max(220, this.height - pad * 2);
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, shellX, shellY, shellW, shellH, 0xEA120B22);
        g.fill(shellX + 12, shellY, shellX + shellW - 12, shellY + 1, 0x99C084FC);

        // Header bar
        int hdrH = 30;
        ObsidianThemeRenderer.renderLogoIcon(g, shellX + 10, shellY + 6, 18);
        ObsidianUiFont.textBold(g, this.font, "LOCKER 3D", shellX + 34, shellY + 7, 0xFFF8FAFC, true);
        int equippedCount = countEquipped();
        String subBadge = equippedCount + " equipaggiati  •  [L]";
        int subW = ObsidianUiFont.width(this.font, subBadge) + 12;
        int subX = shellX + 34 + ObsidianUiFont.widthBold(this.font, "LOCKER 3D") + 10;
        if (subX + subW < shellX + shellW - 210) {
            ObsidianThemeRenderer.drawSmoothPill(g, subX, shellY + 7, subW, 16, false, 0xAA2E1065);
            ObsidianUiFont.centered(g, this.font, subBadge, subX + subW / 2, shellY + 11, 0xFFE9D5FF);
        }

        // Top-right quick navigation pills: HUD, OPTIONS, CLOSE
        int closeSize = 20;
        int closeX = shellX + shellW - 10 - closeSize;
        int hdrBtnY = shellY + 5;
        boolean closeHov = inside(mx, my, closeX, hdrBtnY, closeX + closeSize, hdrBtnY + closeSize);
        ObsidianThemeRenderer.drawSmoothPill(g, closeX, hdrBtnY, closeSize, closeSize, false, closeHov ? 0xE6DC2626 : 0xAA25183E);
        ObsidianUiFont.centered(g, this.font, "×", closeX + closeSize / 2, hdrBtnY + 5, 0xFFFFFFFF);
        this.hitRects.add(new HitRect(closeX, hdrBtnY, closeX + closeSize, hdrBtnY + closeSize, false, this::onClose));

        int optW = 58;
        int optX = closeX - optW - 6;
        boolean optHov = inside(mx, my, optX, hdrBtnY, optX + optW, hdrBtnY + closeSize);
        ObsidianThemeRenderer.drawSmoothPill(g, optX, hdrBtnY, optW, closeSize, false, optHov ? 0xDD4C1D95 : 0xAA23173A);
        ObsidianUiFont.centered(g, this.font, "OPTIONS", optX + optW / 2, hdrBtnY + 6, optHov ? 0xFFFFFFFF : 0xFFE2E8F0);
        this.hitRects.add(new HitRect(optX, hdrBtnY, optX + optW, hdrBtnY + closeSize, false, () -> {
            if (mc != null) mc.gui.setScreen(new ObsidianOptionsScreen(this.parent));
        }));

        int hudW = 44;
        int hudX = optX - hudW - 6;
        boolean hudHov = inside(mx, my, hudX, hdrBtnY, hudX + hudW, hdrBtnY + closeSize);
        ObsidianThemeRenderer.drawSmoothPill(g, hudX, hdrBtnY, hudW, closeSize, false, hudHov ? 0xDD4C1D95 : 0xAA23173A);
        ObsidianUiFont.centered(g, this.font, "HUD", hudX + hudW / 2, hdrBtnY + 6, hudHov ? 0xFFFFFFFF : 0xFFE2E8F0);
        this.hitRects.add(new HitRect(hudX, hdrBtnY, hudX + hudW, hdrBtnY + closeSize, false, () -> {
            if (mc != null) mc.gui.setScreen(new ObsidianHudEditorScreen(this.parent));
        }));

        // Subtle divider below header
        g.fill(shellX + 10, shellY + hdrH, shellX + shellW - 10, shellY + hdrH + 1, 0x33C084FC);

        // Two-column layout: Left 3D Stage (32% width) + Right Catalog Browser (68%)
        int bodyY = shellY + hdrH + 8;
        int bodyH = Math.max(140, shellH - hdrH - 16);
        int stageW = Math.max(138, Math.min(240, (int) Math.round(shellW * 0.31)));
        int sx = shellX + 10;
        this.stageX0 = sx;
        this.stageY0 = bodyY;
        this.stageX1 = sx + stageW;
        this.stageY1 = bodyY + bodyH - 52;

        renderLeftStage(g, mc, sx, bodyY, stageW, bodyH, mx, my);

        int rightX = sx + stageW + 10;
        int rightW = Math.max(180, shellX + shellW - 10 - rightX);
        renderRightCatalog(g, rightX, bodyY, rightW, bodyH, mx, my);
    }

    private void renderLeftStage(GuiGraphicsExtractor g, Minecraft mc, int sx, int sy, int sw, int sh, int mx, int my) {
        int cardH = Math.max(96, sh - 52);
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, sx, sy, sw, cardH, 0xD80B0716);
        // Subtle radial glow pedestal bar
        g.fillGradient(sx + 6, sy + cardH - 42, sx + sw - 6, sy + cardH - 6, 0x007C3AED, 0x447C3AED);
        g.fill(sx + 16, sy + cardH - 8, sx + sw - 16, sy + cardH - 7, 0x66C084FC);

        // Auto-spin toggle pill at top-right of stage
        int spinW = 46;
        int spinX = sx + sw - spinW - 6;
        int spinY = sy + 6;
        boolean spinHov = inside(mx, my, spinX, spinY, spinX + spinW, spinY + 15);
        ObsidianThemeRenderer.drawSmoothPill(g, spinX, spinY, spinW, 15, this.autoSpin,
                this.autoSpin ? 0xDD9333EA : (spinHov ? 0xCC3B2364 : 0x88181229));
        ObsidianUiFont.centered(g, this.font, this.autoSpin ? "SPIN ON" : "SPIN", spinX + spinW / 2, spinY + 3, 0xFFFFFFFF);
        this.hitRects.add(new HitRect(spinX, spinY, spinX + spinW, spinY + 15, false, () -> this.autoSpin = !this.autoSpin));

        // Reset camera button
        int rstW = 22;
        int rstX = spinX - rstW - 4;
        boolean rstHov = inside(mx, my, rstX, spinY, rstX + rstW, spinY + 15);
        ObsidianThemeRenderer.drawSmoothPill(g, rstX, spinY, rstW, 15, false, rstHov ? 0xCC3B2364 : 0x88181229);
        ObsidianUiFont.centered(g, this.font, "↺", rstX + rstW / 2, spinY + 3, 0xFFE9D5FF);
        this.hitRects.add(new HitRect(rstX, spinY, rstX + rstW, spinY + 15, false, () -> {
            this.previewYaw = 22.0f;
            this.previewPitch = -8.0f;
            this.previewZoom = 1.0f;
        }));

        ObsidianUiFont.text(g, this.font, "3D LIVE", sx + 8, sy + 9, 0xFFC084FC, false);

        // Live 3D Player Entity Preview (MC 26.4 GuiGraphicsExtractor.entity)
        if (mc != null && mc.player != null && mc.getEntityRenderDispatcher() != null) {
            try {
                EntityRenderDispatcher disp = mc.getEntityRenderDispatcher();
                EntityRenderState state = disp.extractEntity(mc.player, 1.0f);
                if (state instanceof LivingEntityRenderState ls) {
                    ls.bodyRot = 180.0f;
                    ls.yRot = 0.0f;
                    ls.xRot = 0.0f;
                    ls.walkAnimationSpeed = 0.0f;
                }
                int ex0 = sx + 6;
                int ey0 = sy + 22;
                int ex1 = sx + sw - 6;
                int ey1 = sy + cardH - 18;
                float entityHeight = Math.max(1.0f, state.boundingBoxHeight);
                float baseScale = Math.min((ex1 - ex0) * 0.40f, (ey1 - ey0) * 0.44f);
                float scale = Math.max(18.0f, baseScale * this.previewZoom);
                float pitchRad = (float) Math.toRadians(this.previewPitch);
                float yawRad = (float) Math.toRadians(this.previewYaw);
                Quaternionf pose = new Quaternionf()
                        .rotateZ((float) Math.PI)
                        .rotateX(pitchRad)
                        .rotateY(yawRad);
                Quaternionf cam = new Quaternionf().rotateX(-pitchRad);
                Vector3f translate = new Vector3f(0.0f, entityHeight * 0.5f + 0.06f, 0.0f);

                g.enableScissor(ex0, ey0, ex1, ey1);
                g.entity(state, scale, translate, pose, cam, ex0, ey0, ex1, ey1);
                g.disableScissor();
            } catch (Throwable t) {
                renderStageFallback(g, mc, sx, sy + 24, sw, cardH - 42);
            }
        } else {
            renderStageFallback(g, mc, sx, sy + 24, sw, cardH - 42);
        }

        // Bottom hint inside stage
        String hint = (mc != null && mc.player != null) ? "Trascina 360° • Rotella Zoom" : "Entra in gioco per il 3D live";
        ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, hint, sw - 12), sx + sw / 2, sy + cardH - 18, 0xAA94A3B8);

        // Controls below stage: Classic/Slim toggle + Remove All
        int ctrlY = sy + cardH + 6;
        ObsidianSocialClient.LocalCosmetics lc = ObsidianSocialClient.getSelfCosmetics();
        boolean isSlim = "slim".equalsIgnoreCase(lc.skinModel);
        int halfW = (sw - 4) / 2;

        boolean clsHov = inside(mx, my, sx, ctrlY, sx + halfW, ctrlY + 19);
        ObsidianThemeRenderer.drawSmoothPill(g, sx, ctrlY, halfW, 19, !isSlim,
                !isSlim ? 0xDD7C3AED : (clsHov ? 0xCC3B2364 : 0xAA19122B));
        ObsidianUiFont.centered(g, this.font, "Classic", sx + halfW / 2, ctrlY + 5, 0xFFFFFFFF);
        this.hitRects.add(new HitRect(sx, ctrlY, sx + halfW, ctrlY + 19, false,
                () -> ObsidianSocialClient.updateLocalCosmetic("skinModel", "classic")));

        int slX = sx + halfW + 4;
        boolean slHov = inside(mx, my, slX, ctrlY, slX + halfW, ctrlY + 19);
        ObsidianThemeRenderer.drawSmoothPill(g, slX, ctrlY, halfW, 19, isSlim,
                isSlim ? 0xDD7C3AED : (slHov ? 0xCC3B2364 : 0xAA19122B));
        ObsidianUiFont.centered(g, this.font, "Slim", slX + halfW / 2, ctrlY + 5, 0xFFFFFFFF);
        this.hitRects.add(new HitRect(slX, ctrlY, slX + halfW, ctrlY + 19, false,
                () -> ObsidianSocialClient.updateLocalCosmetic("skinModel", "slim")));

        int rmY = ctrlY + 23;
        boolean rmHov = inside(mx, my, sx, rmY, sx + sw, rmY + 20);
        ObsidianThemeRenderer.drawSmoothPill(g, sx, rmY, sw, 20, false, rmHov ? 0xE6BE123C : 0xAA2D1125);
        ObsidianUiFont.centered(g, this.font, "Rimuovi Tutto", sx + sw / 2, rmY + 6, rmHov ? 0xFFFFFFFF : 0xFFFDA4AF);
        this.hitRects.add(new HitRect(sx, rmY, sx + sw, rmY + 20, false, ObsidianSocialClient::clearAllLocalCosmetics));
    }

    private void renderStageFallback(GuiGraphicsExtractor g, Minecraft mc, int x, int y, int w, int h) {
        Identifier skinTex = DefaultPlayerSkin.getDefaultTexture();
        try {
            if (mc != null && mc.getSkinManager() != null && mc.getGameProfile() != null) {
                PlayerSkin skin = mc.getSkinManager().createLookup(mc.getGameProfile(), false).get();
                if (skin != null && skin.body() != null && skin.body().texturePath() != null) {
                    skinTex = skin.body().texturePath();
                }
            }
        } catch (Throwable ignored) {}
        int headSize = Math.min(48, Math.max(32, h / 3));
        int hx = x + (w - headSize) / 2;
        int hy = y + 10;
        g.fill(hx - 2, hy - 2, hx + headSize + 2, hy + headSize + 2, 0x66C084FC);
        g.blit(GuiPipeline.TEXTURED, skinTex, hx, hy, 8.0f, 8.0f, headSize, headSize, 8, 8, 64, 64, 0xFFFFFFFF);
        g.blit(GuiPipeline.TEXTURED, skinTex, hx, hy, 40.0f, 8.0f, headSize, headSize, 8, 8, 64, 64, 0xFFFFFFFF);

        int ly = hy + headSize + 10;
        ObsidianSocialClient.LocalCosmetics lc = ObsidianSocialClient.getSelfCosmetics();
        String[] active = {
                lc.suitId != null ? "Suit: " + shortName("suitId", lc.suitId) : null,
                lc.companionId != null ? "Comp: " + shortName("companionId", lc.companionId) : null,
                lc.wingsId != null ? "Ali: " + shortName("wingsId", lc.wingsId) : null,
                lc.haloId != null ? "Halo: " + shortName("haloId", lc.haloId) : null,
                lc.petId != null ? "Pet: " + shortName("petId", lc.petId) : null,
                lc.capeId != null ? "Cape: " + shortName("capeId", lc.capeId) : null
        };
        for (String line : active) {
            if (line == null || ly + 12 > y + h) continue;
            ObsidianUiFont.centered(g, this.font, ObsidianUiFont.truncate(this.font, line, w - 16), x + w / 2, ly, 0xFFE9D5FF);
            ly += 12;
        }
    }

    private void renderRightCatalog(GuiGraphicsExtractor g, int rx, int ry, int rw, int rh, int mx, int my) {
        // 1. Category Tabs (2 clean rows so all 9 fit comfortably at any resolution)
        int colsTabs = rw >= 430 ? 5 : (rw >= 320 ? 3 : 3);
        int tabGap = 4;
        int tabW = Math.max(48, (rw - tabGap * (colsTabs - 1)) / colsTabs);
        int tabH = 18;
        int tabRows = (CATEGORIES.size() + colsTabs - 1) / colsTabs;

        for (int i = 0; i < CATEGORIES.size(); i++) {
            CategoryDef cat = CATEGORIES.get(i);
            int row = i / colsTabs;
            int col = i % colsTabs;
            int tx = rx + col * (tabW + tabGap);
            int ty = ry + row * (tabH + 3);
            boolean active = i == this.activeCategoryIdx;
            boolean hov = inside(mx, my, tx, ty, tx + tabW, ty + tabH);
            ObsidianThemeRenderer.drawSmoothPill(g, tx, ty, tabW, tabH, active,
                    active ? 0xEE9333EA : (hov ? 0xCC3B2364 : 0xAA171029));
            String equippedId = ObsidianSocialClient.getSelfCosmetics().get(cat.slotKey);
            String label = ObsidianUiFont.truncate(this.font, cat.label, tabW - (equippedId != null ? 14 : 8));
            ObsidianUiFont.centered(g, this.font, label, tx + tabW / 2, ty + 5, active ? 0xFFFFFFFF : (hov ? 0xFFF3E8FF : 0xFFCBD5E1));
            if (equippedId != null) {
                g.fill(tx + tabW - 7, ty + 7, tx + tabW - 4, ty + 10, 0xFF34D399);
            }
            final int idx = i;
            this.hitRects.add(new HitRect(tx, ty, tx + tabW, ty + tabH, false, () -> {
                if (this.activeCategoryIdx != idx) {
                    this.activeCategoryIdx = idx;
                    this.scrollY = 0.0f;
                    this.targetScrollY = 0.0f;
                }
            }));
        }

        // 2. Search Bar + Active Category Clear Pill
        int searchY = ry + tabRows * (tabH + 3) + 5;
        CategoryDef cat = CATEGORIES.get(this.activeCategoryIdx);
        String activeId = ObsidianSocialClient.getSelfCosmetics().get(cat.slotKey);
        int clrW = activeId != null ? 58 : 0;
        int searchW = rw - (clrW > 0 ? clrW + 6 : 0);

        ObsidianThemeRenderer.drawSmoothPill(g, rx, searchY, searchW, 20, false,
                this.searchFocused ? 0xEE2B1B4C : 0xBB140D24);
        if (this.searchFocused) {
            g.fill(rx + 8, searchY + 19, rx + searchW - 8, searchY + 20, 0xFFA855F7);
        }
        String displaySearch = this.searchQuery.isEmpty()
                ? (this.searchFocused ? "|" : "Cerca in " + cat.label + "...")
                : this.searchQuery + (this.searchFocused && ((System.currentTimeMillis() / 480L) % 2L == 0L) ? "|" : "");
        ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, displaySearch, searchW - 18),
                rx + 10, searchY + 6, this.searchQuery.isEmpty() && !this.searchFocused ? 0xFF64748B : 0xFFF8FAFC, false);
        this.hitRects.add(new HitRect(rx, searchY, rx + searchW, searchY + 20, false, () -> this.searchFocused = true));

        if (clrW > 0) {
            int cx = rx + searchW + 6;
            boolean cHov = inside(mx, my, cx, searchY, cx + clrW, searchY + 20);
            ObsidianThemeRenderer.drawSmoothPill(g, cx, searchY, clrW, 20, false, cHov ? 0xE6DC2626 : 0xAA2E1128);
            ObsidianUiFont.centered(g, this.font, "Rimuovi", cx + clrW / 2, searchY + 6, 0xFFFDA4AF);
            this.hitRects.add(new HitRect(cx, searchY, cx + clrW, searchY + 20, false,
                    () -> ObsidianSocialClient.updateLocalCosmetic(cat.slotKey, null)));
        }

        // 3. Scrollable Scissored Item Grid
        int listY = searchY + 26;
        int listH = Math.max(40, ry + rh - listY);
        int sbSpace = 10;
        int innerW = rw - sbSpace;

        this.gridX0 = rx;
        this.gridY0 = listY;
        this.gridX1 = rx + rw;
        this.gridY1 = listY + listH;

        String q = this.searchQuery.trim().toLowerCase(Locale.ROOT);
        List<CatalogItem> filtered = new ArrayList<>();
        for (CatalogItem item : cat.items) {
            if (q.isEmpty()
                    || item.name.toLowerCase(Locale.ROOT).contains(q)
                    || item.subtitle.toLowerCase(Locale.ROOT).contains(q)
                    || item.id.toLowerCase(Locale.ROOT).contains(q)) {
                filtered.add(item);
            }
        }

        int cols = innerW >= 410 ? 3 : (innerW >= 230 ? 2 : 1);
        int cardGap = 6;
        int cardW = Math.max(96, (innerW - cardGap * (cols - 1)) / cols);
        int cardH = 44;
        int rows = (filtered.size() + cols - 1) / cols;
        int contentH = Math.max(0, rows * (cardH + cardGap) - cardGap + 6);
        this.maxScrollPx = Math.max(0.0f, contentH - listH);
        if (this.scrollY > this.maxScrollPx) this.scrollY = this.maxScrollPx;
        if (this.targetScrollY > this.maxScrollPx) this.targetScrollY = this.maxScrollPx;

        g.enableScissor(rx, listY, rx + innerW, listY + listH);
        if (filtered.isEmpty()) {
            ObsidianUiFont.centered(g, this.font, "Nessun cosmetico trovato per \"" + this.searchQuery + "\"",
                    rx + innerW / 2, listY + 24, 0xFF94A3B8);
        } else {
            int offset = Math.round(this.scrollY);
            for (int i = 0; i < filtered.size(); i++) {
                CatalogItem item = filtered.get(i);
                int row = i / cols;
                int col = i % cols;
                int cx = rx + col * (cardW + cardGap);
                int cy = listY + row * (cardH + cardGap) - offset;
                if (cy + cardH < listY || cy > listY + listH) continue;

                boolean equipped = item.id.equals(activeId);
                boolean hov = inside(mx, my, cx, cy, cx + cardW, cy + cardH) && my >= listY && my <= listY + listH;
                int tint = equipped ? 0xEE3B1D73 : (hov ? 0xDE241540 : 0xBF140E24);
                ObsidianThemeRenderer.drawSmoothGlassPanel(g, cx, cy, cardW, cardH, tint);
                if (equipped) {
                    g.fill(cx + 6, cy + 1, cx + cardW - 6, cy + 2, 0xFFD8B4FE);
                }

                // Dual-tone color swatch preview orb
                int swX = cx + 8;
                int swY = cy + 10;
                g.fill(swX, swY, swX + 18, swY + 24, 0xFF000000 | (item.primaryRgb & 0xFFFFFF));
                g.fill(swX + 9, swY, swX + 18, swY + 24, 0xFF000000 | (item.accentRgb & 0xFFFFFF));
                g.outline(swX, swY, 18, 24, equipped ? 0xFFE9D5FF : 0x55FFFFFF);

                int tx = swX + 24;
                int textMaxW = Math.max(30, cardW - 38);
                ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, item.name, textMaxW),
                        tx, cy + 8, equipped ? 0xFFFFFFFF : 0xFFF1F5F9, false);
                ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, item.subtitle, textMaxW),
                        tx, cy + 19, 0xFF94A3B8, false);

                if (equipped) {
                    ObsidianUiFont.text(g, this.font, "● ATTIVO", tx, cy + 30, 0xFF34D399, false);
                } else if (item.badge != null && !item.badge.isEmpty()) {
                    int bcol = "Mitico".equals(item.badge) ? 0xFFFBBF24 : ("Leggendario".equals(item.badge) ? 0xFFC084FC : 0xFF38BDF8);
                    ObsidianUiFont.text(g, this.font, item.badge, tx, cy + 30, bcol, false);
                }

                final String slotKey = cat.slotKey;
                final String itemId = item.id;
                this.hitRects.add(new HitRect(cx, cy, cx + cardW, cy + cardH, true, () -> {
                    String cur = ObsidianSocialClient.getSelfCosmetics().get(slotKey);
                    ObsidianSocialClient.updateLocalCosmetic(slotKey, itemId.equals(cur) ? null : itemId);
                }));
            }
        }
        g.disableScissor();

        // 4. Draggable Smooth Violet Scrollbar
        this.sbTrackX = rx + rw - 6;
        this.sbTrackY = listY;
        this.sbTrackH = listH;
        if (this.maxScrollPx > 1.0f) {
            g.fill(this.sbTrackX, listY, this.sbTrackX + 5, listY + listH, 0x441E1B4B);
            float ratio = Math.max(0.10f, Math.min(1.0f, listH / (float) (listH + this.maxScrollPx)));
            this.sbThumbH = Math.max(20, Math.round(listH * ratio));
            int thumbTravel = Math.max(1, listH - this.sbThumbH);
            int thumbY = listY + Math.round((this.scrollY / this.maxScrollPx) * thumbTravel);
            boolean sbHov = inside(mx, my, this.sbTrackX - 2, thumbY, this.sbTrackX + 7, thumbY + this.sbThumbH);
            g.fill(this.sbTrackX, thumbY, this.sbTrackX + 5, thumbY + this.sbThumbH,
                    (this.draggingScrollbar || sbHov) ? 0xFFC084FC : 0xAA7C3AED);
        }
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubled) {
        if (event == null || !event.isLeftMouse()) return super.mouseClicked(event, doubled);
        double mx = event.x();
        double my = event.y();

        // Clicking outside search bar unfocuses it
        this.searchFocused = false;

        // Scrollbar drag start
        if (this.maxScrollPx > 1.0f && mx >= this.sbTrackX - 3 && mx <= this.sbTrackX + 8
                && my >= this.sbTrackY && my <= this.sbTrackY + this.sbTrackH) {
            float ratio = Math.max(0.10f, Math.min(1.0f, this.sbTrackH / (float) (this.sbTrackH + this.maxScrollPx)));
            this.sbThumbH = Math.max(20, Math.round(this.sbTrackH * ratio));
            int thumbTravel = Math.max(1, this.sbTrackH - this.sbThumbH);
            int thumbY = this.sbTrackY + Math.round((this.scrollY / this.maxScrollPx) * thumbTravel);
            this.draggingScrollbar = true;
            this.sbGrabOffset = (my >= thumbY && my <= thumbY + this.sbThumbH) ? (my - thumbY) : (this.sbThumbH * 0.5);
            updateScrollFromThumb(my);
            return true;
        }

        // Check registered buttons/cards in reverse order (top-most first)
        for (int i = this.hitRects.size() - 1; i >= 0; i--) {
            HitRect hr = this.hitRects.get(i);
            if (hr.clipped && (my < this.gridY0 || my > this.gridY1 || mx < this.gridX0 || mx > this.gridX1)) {
                continue;
            }
            if (hr.contains(mx, my)) {
                hr.action.run();
                return true;
            }
        }

        // Start 3D player drag if clicking inside preview stage
        if (inside(mx, my, this.stageX0, this.stageY0, this.stageX1, this.stageY1)) {
            this.draggingPreview = true;
            this.autoSpin = false;
            this.dragStartX = mx;
            this.dragStartY = my;
            this.dragStartYaw = this.previewYaw;
            this.dragStartPitch = this.previewPitch;
            return true;
        }

        return super.mouseClicked(event, doubled);
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dx, double dy) {
        if (this.draggingScrollbar && event != null) {
            updateScrollFromThumb(event.y());
            return true;
        }
        if (this.draggingPreview && event != null) {
            this.previewYaw = this.dragStartYaw + (float) (event.x() - this.dragStartX) * 1.15f;
            this.previewPitch = Math.max(-30.0f, Math.min(30.0f,
                    this.dragStartPitch - (float) (event.y() - this.dragStartY) * 0.55f));
            return true;
        }
        return super.mouseDragged(event, dx, dy);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        this.draggingPreview = false;
        this.draggingScrollbar = false;
        return super.mouseReleased(event);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if (inside(mx, my, this.stageX0, this.stageY0, this.stageX1, this.stageY1)) {
            this.previewZoom = Math.max(0.70f, Math.min(1.65f, this.previewZoom + (float) scrollY * 0.12f));
            return true;
        }
        if (this.maxScrollPx > 0.0f) {
            this.targetScrollY = Math.max(0.0f, Math.min(this.maxScrollPx, this.targetScrollY - (float) scrollY * 38.0f));
            return true;
        }
        return super.mouseScrolled(mx, my, scrollX, scrollY);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event == null) return super.keyPressed(event);
        int key = event.key();
        if (key == InputConstants.KEY_ESCAPE) {
            if (this.searchFocused && !this.searchQuery.isEmpty()) {
                this.searchQuery = "";
                this.targetScrollY = 0.0f;
                return true;
            }
            if (this.searchFocused) {
                this.searchFocused = false;
                return true;
            }
            this.onClose();
            return true;
        }
        if (this.searchFocused) {
            if (key == InputConstants.KEY_BACKSPACE && !this.searchQuery.isEmpty()) {
                this.searchQuery = this.searchQuery.substring(0, this.searchQuery.length() - 1);
                this.targetScrollY = 0.0f;
                return true;
            }
            if (key == InputConstants.KEY_RETURN || key == InputConstants.KEY_NUMPADENTER) {
                this.searchFocused = false;
                return true;
            }
            return true;
        }
        if (key == InputConstants.KEY_L) {
            this.onClose();
            return true;
        }
        if (key == InputConstants.KEY_DOWN) {
            this.targetScrollY = Math.min(this.maxScrollPx, this.targetScrollY + 46.0f);
            return true;
        }
        if (key == InputConstants.KEY_UP) {
            this.targetScrollY = Math.max(0.0f, this.targetScrollY - 46.0f);
            return true;
        }
        if (key == InputConstants.KEY_PAGEDOWN) {
            this.targetScrollY = Math.min(this.maxScrollPx, this.targetScrollY + 140.0f);
            return true;
        }
        if (key == InputConstants.KEY_PAGEUP) {
            this.targetScrollY = Math.max(0.0f, this.targetScrollY - 140.0f);
            return true;
        }
        if (key == InputConstants.KEY_HOME) {
            this.targetScrollY = 0.0f;
            return true;
        }
        if (key == InputConstants.KEY_END) {
            this.targetScrollY = this.maxScrollPx;
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean charTyped(CharacterEvent event) {
        if (this.searchFocused && event != null && event.isAllowedChatCharacter() && this.searchQuery.length() < 32) {
            this.searchQuery += event.codepointAsString();
            this.targetScrollY = 0.0f;
            return true;
        }
        return super.charTyped(event);
    }

    private void updateScrollFromThumb(double my) {
        int thumbTravel = Math.max(1, this.sbTrackH - this.sbThumbH);
        double rel = Math.max(0.0, Math.min(thumbTravel, my - this.sbTrackY - this.sbGrabOffset));
        float next = (float) ((rel / thumbTravel) * this.maxScrollPx);
        this.targetScrollY = next;
        this.scrollY = next;
    }

    private static boolean inside(double mx, double my, int x0, int y0, int x1, int y1) {
        return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
    }

    private static int countEquipped() {
        ObsidianSocialClient.LocalCosmetics lc = ObsidianSocialClient.getSelfCosmetics();
        int n = 0;
        if (lc.suitId != null) n++;
        if (lc.companionId != null) n++;
        if (lc.wingsId != null) n++;
        if (lc.haloId != null) n++;
        if (lc.petId != null) n++;
        if (lc.backId != null) n++;
        if (lc.auraId != null) n++;
        if (lc.bandanaId != null) n++;
        if (lc.capeId != null) n++;
        return n;
    }

    private static String shortName(String slotKey, String id) {
        for (CategoryDef cat : CATEGORIES) {
            if (!cat.slotKey.equals(slotKey)) continue;
            for (CatalogItem it : cat.items) {
                if (it.id.equals(id)) return it.name;
            }
        }
        return id;
    }

    private static List<CategoryDef> buildCatalogs() {
        List<CategoryDef> cats = new ArrayList<>();

        cats.add(new CategoryDef("suits", "SUITS 3D", "suitId", List.of(
                new CatalogItem("suit-void", "Void Suit", "Cappuccio d ombra, occhi e sorriso bianco", 0x0F0A1E, 0xFFFFFF, "Mitico"),
                new CatalogItem("suit-elemental-fire", "Elemental Fire Suit", "Corazza ossidiana con magma incandescente", 0x2B0B0E, 0xF97316, "Mitico"),
                new CatalogItem("suit-elemental-air", "Elemental Air Suit", "Armatura bianco-ciano con pinne di vento", 0xE2E8F0, 0x38BDF8, "Leggendario"),
                new CatalogItem("suit-elemental-earth", "Elemental Earth Suit", "Piastre di basalto con cristalli smeraldo", 0x1E293B, 0x10B981, "Leggendario"),
                new CatalogItem("suit-plague-doctor", "Plague Doctor Suit", "Cappello a tesa, becco e lenti verdi", 0x111827, 0x22C55E, "Leggendario"),
                new CatalogItem("suit-samurai-gold", "Samurai Gold Suit", "Armatura rosso-oro con elmo kabuto", 0x991B1B, 0xFACC15, "Leggendario"),
                new CatalogItem("suit-cyber-exosuit", "Cyber Exosuit", "Esoscheletro titanio con reattori ciano", 0x0F172A, 0x06B6D4, "Mitico"),
                new CatalogItem("suit-reaper-cloak", "Shadow Reaper Suit", "Mantello oscuro con nucleo d anima", 0x09050F, 0xA855F7, "Mitico")
        )));

        cats.add(new CategoryDef("companions", "COMPANIONS", "companionId", List.of(
                new CatalogItem("comp-yeti", "Yeti", "Compagno artico con corna ricurve", 0xE0F2FE, 0x38BDF8, "Leggendario"),
                new CatalogItem("comp-lava-tiger", "Lava Tiger", "Tigre nera a strisce di magma", 0x111116, 0xFB923C, "Mitico"),
                new CatalogItem("comp-santa-sled", "Mini Sled", "Slitta rosso-oro con pattini ricurvi", 0xDC2626, 0xFACC15, "Leggendario"),
                new CatalogItem("comp-black-cat", "Shadow Cat", "Gatto nero dagli occhi ambrati", 0x18181B, 0xF59E0B, "Epico"),
                new CatalogItem("comp-snow-owl", "Snow Owl", "Gufo delle nevi con ali piumate", 0xF8FAFC, 0xFDE047, "Epico"),
                new CatalogItem("comp-death-hound", "Phantom Hound", "Segugio spettrale con sguardo ciano", 0x0F172A, 0x22D3EE, "Leggendario"),
                new CatalogItem("comp-mini-me", "Tiny Mini-Me", "Mini guerriero Obsidian con corona", 0x3B0764, 0xC084FC, "Mitico"),
                new CatalogItem("comp-black-spider", "Obsidian Arachnid", "Ragno d ossidiana con 8 zampe", 0x09090B, 0xEF4444, "Epico")
        )));

        cats.add(new CategoryDef("wings", "ALI 3D", "wingsId", List.of(
                new CatalogItem("wings-liquid-obsidian-glass", "Ali Liquid Glass Ossidiana", "Ali 3D scolpite", 0xA855F7, 0xE9D5FF, null),
                new CatalogItem("wings-nether-portal-abyss", "Ali Portale del Nether", "Ali 3D portale", 0x7E22CE, 0xF0ABFC, null),
                new CatalogItem("wings-crying-obsidian-seraph", "Ali Ossidiana Piangente Reale", "Ali reali viola", 0x6D28D9, 0xC084FC, null),
                new CatalogItem("wings-obsidian-amethyst", "Ali Liquid Amethyst", "Ali ametista", 0x9333EA, 0xE9D5FF, null),
                new CatalogItem("wings-obsidian-dragon", "Ali Drago Obsidian", "Drago viola/ciano", 0x7C3AED, 0x06B6D4, null),
                new CatalogItem("wings-butterfly-monarch", "Ali Farfalla Neon 3D", "Farfalla neon", 0xC026D3, 0xFDE047, null),
                new CatalogItem("wings-void-tentacles", "Tentacoli Void 3D", "Tentacoli animati", 0x581C87, 0xD946EF, null),
                new CatalogItem("wings-cyber-holo", "Ali Cyber Olografiche", "Olografiche ciano", 0x06B6D4, 0x38BDF8, null),
                new CatalogItem("wings-seraphim", "Ali Celesti Luminose", "Serafino d oro", 0xE2E8F0, 0xFDE047, null),
                new CatalogItem("wings-crystal-prism", "Ali Prisma Cristallo", "Prisma rosa", 0xEC4899, 0xA855F7, null),
                new CatalogItem("wings-inferno-phoenix", "Ali Fenice Inferno", "Fiamma ardente", 0xE11D48, 0xF59E0B, null),
                new CatalogItem("wings-valkyrie-gold", "Ali Valchiria Oro 3D", "Piume dorate", 0xFACC15, 0xFEF08A, null),
                new CatalogItem("wings-void-archangel", "Ali Arcangelo Void", "Oscure viola", 0x3B0764, 0xC084FC, null),
                new CatalogItem("wings-frost-wyvern", "Ali Viverna Glaciale", "Ghiaccio artico", 0x0284C7, 0xBAE6FD, null),
                new CatalogItem("wings-mecha-gundam", "Ali Mecha Thruster", "Propulsori mecha", 0x334155, 0x38BDF8, null),
                new CatalogItem("wings-blood-vampire", "Ali Pipistrello Cremisi", "Cremisi scuro", 0x7F1D1D, 0xFB7185, null),
                new CatalogItem("wings-galaxy-nebula", "Ali Nebulosa Cosmica", "Cosmo indaco", 0x4F46E5, 0xF472B6, null),
                new CatalogItem("wings-emerald-fairy", "Ali Fata Smeraldo", "Smeraldo brillante", 0x10B981, 0xA7F3D0, null),
                new CatalogItem("wings-thunder-raijin", "Ali Tempesta Raijin", "Saette blu", 0x2563EB, 0x22D3EE, null),
                new CatalogItem("wings-fallen-reaper", "Ali Mietitore Oscuro", "Ombra e viola", 0x18181B, 0xA855F7, null),
                new CatalogItem("wings-solar-cherub", "Ali Cherubino Solare", "Arancio solare", 0xFB923C, 0xFDE047, null),
                new CatalogItem("wings-celestial-seraph", "Ali Serafino Celeste", "Piume scolpite HD", 0xE0F2FE, 0xFDE047, "Leggendario"),
                new CatalogItem("wings-cyber-valkyrie", "Ali Valchiria Cyber", "Lame cyber HD", 0x0EA5E9, 0xA855F7, "Leggendario"),
                new CatalogItem("wings-butterfly-prism", "Ali Farfalla Prisma", "Farfalla prisma", 0xF472B6, 0x38BDF8, null),
                new CatalogItem("wings-dragon-emerald", "Ali Drago Smeraldo", "Drago verde", 0x10B981, 0x6EE7B7, null),
                new CatalogItem("wings-demon-crimson", "Ali Demone Cremisi", "Demone rosso", 0x991B1B, 0xF43F5E, null),
                new CatalogItem("wings-earth-elemental", "Ali Elemento Terra", "Basalto e lime", 0x334155, 0x84CC16, null),
                new CatalogItem("wings-crystal-amethyst", "Ali Schegge Ametista", "Cristalli magenta", 0xD946EF, 0xF5D0FE, null),
                new CatalogItem("wings-cyber-blade-orange", "Ali Lame Cyber Arancio", "Lame arancio", 0x1E293B, 0xFB923C, null),
                new CatalogItem("wings-ice-frost", "Ali Ghiaccio Boreale", "Ghiaccio ciano", 0x38BDF8, 0xE0F2FE, null),
                new CatalogItem("wings-eye-seraph", "Ali Serafino Occhi", "Occhi celesti", 0xF8FAFC, 0xA855F7, null),
                new CatalogItem("wings-galaxy-black", "Ali Cosmo Notturno", "Nero galassia", 0x09090B, 0x818CF8, null)
        )));

        cats.add(new CategoryDef("halos", "HALO & MASCHERE", "haloId", List.of(
                new CatalogItem("halo-thasup", "tha Supreme 3D", "Corna Viola + Halo", 0x7E22CE, 0xFDE047, "Mitico"),
                new CatalogItem("halo-kitsune-mask", "Maschera Kitsune 3D", "Maschera volpe scolpita", 0xF8FAFC, 0xEF4444, null),
                new CatalogItem("halo-cyber-visor", "Visiera Cyberpunk 3D", "Visiera neon ciano", 0x06B6D4, 0xE0F2FE, null),
                new CatalogItem("halo-amethyst-crown", "Corona Liquid Ametista", "Corona di cristallo", 0xC084FC, 0xF5D0FE, null),
                new CatalogItem("halo-lunar-ring", "Halo Viola Neon", "Anello luminoso", 0x8B5CF6, 0xE9D5FF, null),
                new CatalogItem("halo-solar-crown", "Corona Reale 3D", "Corona dorata", 0xF59E0B, 0xFEF08A, null),
                new CatalogItem("halo-cyber-orbit", "Orbita Ciano Quantica", "Orbita tecnologica", 0x06B6D4, 0x38BDF8, null),
                new CatalogItem("halo-demon-horns", "Corna Demone Obsidian", "Corna cremisi", 0xF43F5E, 0x18181B, null),
                new CatalogItem("halo-cat-ears", "Orecchie Cyber Neon", "Orecchie rosa neon", 0xEC4899, 0xFBCFE8, null),
                new CatalogItem("halo-oni-mask", "Maschera Oni Demone 3D", "Oni cremisi", 0xDC2626, 0xFACC15, null),
                new CatalogItem("halo-archmage-hat", "Cappello Arcimago 3D", "Cappello arcano", 0x581C87, 0xC084FC, null),
                new CatalogItem("halo-valkyrie-circlet", "Elmo Alato Valchiria", "Ali dorate", 0xFACC15, 0xFFFFFF, null),
                new CatalogItem("halo-ice-crown", "Corona Cristalli Ghiaccio", "Punte glaciali", 0x38BDF8, 0xE0F2FE, null),
                new CatalogItem("halo-angelic-double", "Doppio Halo Angelico", "Doppio anello oro", 0xFEF08A, 0xFFFFFF, null),
                new CatalogItem("halo-ram-horns", "Corna Ariete Spirale", "Spirale viola scuro", 0x4C1D95, 0xA855F7, null),
                new CatalogItem("halo-cyber-headphones", "Cuffie Gaming Cyber RGB", "Cuffie ciano RGB", 0x22D3EE, 0xA855F7, null),
                new CatalogItem("halo-void-eclipse", "Eclissi Void Rotante", "Anello eclissi", 0x7C3AED, 0x18181B, null),
                new CatalogItem("halo-laurel-wreath", "Corona Alloro Imperiale", "Foglie d oro", 0xEAB308, 0xFEF08A, null),
                new CatalogItem("halo-lightning-diadem", "Diadema Saette Ciano", "Saette luminose", 0x06B6D4, 0xBAE6FD, null),
                new CatalogItem("halo-eclipse-rings", "Anelli Eclissi 3D", "Doppio anello", 0xC084FC, 0x581C87, null),
                new CatalogItem("halo-amethyst-antlers", "Palchi Ametista 3D", "Corna ramificate", 0x9333EA, 0xF0ABFC, null),
                new CatalogItem("halo-starlight-crown", "Corona Stellare 3D", "Stelle dorate", 0xFDE047, 0xFFFFFF, null),
                new CatalogItem("halo-glitched-mask", "Maschera Glitch 3D", "Visore olografico", 0x06B6D4, 0xEC4899, "Epico"),
                new CatalogItem("halo-skull-mask", "Maschera Teschio Oro", "Teschio scolpito", 0x2563EB, 0xFACC15, "Epico"),
                new CatalogItem("halo-samurai-mask", "Maschera Samurai Menpo", "Menpo cremisi", 0xDC2626, 0xF59E0B, "Epico"),
                new CatalogItem("halo-astronaut-helm", "Casco Astronauta 3D", "Visore dorato", 0xF8FAFC, 0xF59E0B, null),
                new CatalogItem("halo-devil-horns-black", "Corna Devil Nero", "Ossidiana lucida", 0x18181B, 0xEF4444, null),
                new CatalogItem("halo-straw-hat", "Cappello di Paglia", "Fascia rossa", 0xEAB308, 0xDC2626, null)
        )));

        cats.add(new CategoryDef("pets", "PET 3D", "petId", List.of(
                new CatalogItem("pet-obsidian-cube", "Mini Blocco Obsidian 3D", "Crying Obsidian", 0x2E1065, 0xD946EF, null),
                new CatalogItem("pet-baby-axolotl", "Axolotl Viola 3D", "Branchie ametista", 0xC084FC, 0xF472B6, null),
                new CatalogItem("pet-mini-phoenix", "Mini Fenice 3D", "Piume dorate", 0xF43F5E, 0xFACC15, null),
                new CatalogItem("pet-obsidian-dragon", "Mini Drago Obsidian", "Ali battenti ciano", 0x4C1D95, 0x22D3EE, null),
                new CatalogItem("pet-cyber-drone", "Drone Cyber AI", "Scanner olografico", 0x0F172A, 0x38BDF8, null),
                new CatalogItem("pet-void-ghost", "Fantasmino Void", "Spirito ametista", 0xA855F7, 0xF0ABFC, null),
                new CatalogItem("pet-emerald-slime", "Mini Slime Smeraldo", "Nucleo cristallo", 0x10B981, 0x6EE7B7, null),
                new CatalogItem("pet-golden-bee", "Ape Dorata Reale", "Ali velocissime", 0xFACC15, 0x22D3EE, null),
                new CatalogItem("pet-kitsune-fox", "Volpe Kitsune 9-Code 3D", "Code a ventaglio", 0xF8FAFC, 0xC084FC, null),
                new CatalogItem("pet-mini-warden", "Mini Warden Sculk 3D", "Nucleo sculk", 0x0F172A, 0x2DD4BF, null),
                new CatalogItem("pet-crystal-owl", "Gufo Cristallo Notturno", "Occhi dorati", 0x312E81, 0xFACC15, null),
                new CatalogItem("pet-baby-penguin", "Pinguino Imperiale 3D", "Sciarpa viola", 0x1E293B, 0xF97316, null),
                new CatalogItem("pet-mini-golem", "Mini Golem di Ferro 3D", "Fiore di loto", 0xCBD5E1, 0xF43F5E, null),
                new CatalogItem("pet-ender-jellyfish", "Medusa Ender Luminosa", "6 tentacoli", 0x7E22CE, 0xF0ABFC, null),
                new CatalogItem("pet-cyber-shiba", "Cyber Shiba Inu 3D", "Visore ciano", 0xF59E0B, 0x22D3EE, null),
                new CatalogItem("pet-flame-imp", "Folletto Fuoco Infernale", "Corna ardenti", 0xDC2626, 0xFDE047, null),
                new CatalogItem("pet-star-whale", "Balena Cosmica Stellare", "Anello planetario", 0x1D4ED8, 0xF472B6, null),
                new CatalogItem("pet-amethyst-turtle", "Tartaruga Geode Ametista", "7 punte cristallo", 0x065F46, 0xC084FC, null),
                new CatalogItem("pet-kitsune-spirit", "Spirito Kitsune Blu", "3 code luminose", 0xE0F2FE, 0x38BDF8, null),
                new CatalogItem("pet-mini-astronaut", "Mini Astronauta 3D", "Jetpack orbitante", 0xF8FAFC, 0xFACC15, null),
                new CatalogItem("pet-dragon-black", "Drago Nero Spalla", "Drago ossidiana HD", 0x18181B, 0xA855F7, "Leggendario"),
                new CatalogItem("pet-capybara", "Capibara Chill", "Capibara scolpito", 0x92400E, 0xFCD34D, "Epico"),
                new CatalogItem("pet-cockatiel", "Calopsite Crestata", "Cresta gialla HD", 0xFEF08A, 0xFB923C, "Epico"),
                new CatalogItem("pet-black-hole", "Buco Nero Mini", "Orizzonte eventi", 0x09090B, 0xC084FC, "Mitico"),
                new CatalogItem("pet-grim-reaper", "Mini Mietitore 3D", "Falce in miniatura", 0x1E1B4B, 0x22D3EE, "Leggendario"),
                new CatalogItem("pet-bunny", "Coniglietto Neo", "Orecchie mobili HD", 0xF8FAFC, 0xF472B6, "Epico")
        )));

        cats.add(new CategoryDef("back", "SCHIENA 3D", "backId", List.of(
                new CatalogItem("back-dual-katanas", "Doppie Katane Obsidian 3D", "Tsuba oro & saya", 0x581C87, 0xFACC15, null),
                new CatalogItem("back-void-scythe", "Falce del Vuoto 3D", "Anello runico rotante", 0x9333EA, 0xF472B6, null),
                new CatalogItem("back-obsidian-jetpack", "Jetpack Plasma 3D", "Doppio propulsore", 0x334155, 0x22D3EE, null),
                new CatalogItem("back-amethyst-greatsword", "Spadone Amethyst 3D", "Guardia dorata", 0x7C3AED, 0xE9D5FF, null),
                new CatalogItem("back-excalibur-paladin", "Spada Excalibur Oro 3D", "Lama di luce", 0xF59E0B, 0xBAE6FD, null),
                new CatalogItem("back-shadow-daggers", "Doppi Pugnali Ombra 3D", "Pugnali incrociati", 0x4C1D95, 0xE879F9, null),
                new CatalogItem("back-thunder-hammer", "Martello Tempesta 3D", "Archi elettrici", 0x334155, 0x22D3EE, null),
                new CatalogItem("back-dragon-shield", "Scudo Drago Obsidian", "Nucleo cristallino", 0x1E1B4B, 0xC084FC, null),
                new CatalogItem("back-arcane-staff", "Scettro Arcano Galassia", "Sfera cosmica", 0x7E22CE, 0xF472B6, null),
                new CatalogItem("back-ranger-quiver", "Faretra & Arco Elfico", "4 frecce impennate", 0x78350F, 0x10B981, null),
                new CatalogItem("back-cyber-spine", "Esoscheletro Spinale Cyber", "Reattori ciano", 0x0F172A, 0x06B6D4, null),
                new CatalogItem("back-demon-trident", "Tridente Infernale 3D", "3 punte cremisi", 0x991B1B, 0xFB923C, null),
                new CatalogItem("back-angel-harp", "Arpa Angelica Dorata", "Corde luminescenti", 0xEAB308, 0xFEF9C3, null),
                new CatalogItem("back-mecha-cannons", "Cannoni Spalla Mecha", "Doppi railgun", 0x1E293B, 0x38BDF8, null),
                new CatalogItem("back-dual-scythes", "Doppie Falci Void 3D", "Lame ametista", 0x6D28D9, 0xE879F9, null),
                new CatalogItem("back-arcane-grimoire", "Grimorio Arcano 3D", "Libro fluttuante", 0x4C1D95, 0x38BDF8, null),
                new CatalogItem("back-katana-sheathed", "Katana Fodero Blu", "Fodero blu notte", 0x1E3A8A, 0xFACC15, null),
                new CatalogItem("back-astronaut-pack", "Zaino Astronauta 3D", "Modulo spaziale", 0xF8FAFC, 0x38BDF8, null),
                new CatalogItem("back-devil-tail", "Coda Demone Articolata", "Punta a lancia", 0x18181B, 0xEF4444, null),
                new CatalogItem("back-heart-balloon", "Palloncino Cuore 3D", "Cuore cremisi", 0xE11D48, 0xFDA4AF, null)
        )));

        cats.add(new CategoryDef("auras", "AURA 3D", "auraId", List.of(
                new CatalogItem("aura-obsidian-crystals", "Cristalli Obsidian 3D", "6 cristalli orbitanti", 0x7C3AED, 0x22D3EE, null),
                new CatalogItem("aura-arcane-circle", "Cerchio Runico 3D", "Doppio anello arcano", 0x9333EA, 0xE9D5FF, null),
                new CatalogItem("aura-lightning-storm", "Tempesta Fulmini 3D", "Saette elettriche", 0x22D3EE, 0xA855F7, null),
                new CatalogItem("aura-flame-ring", "Anello Fiamma Solare", "Sfere di fuoco", 0xF43F5E, 0xF59E0B, null),
                new CatalogItem("aura-galaxy-stars", "Stelle Galassia Void", "Anello galattico", 0xEC4899, 0x22D3EE, null),
                new CatalogItem("aura-emerald-shield", "Scudo Runico Smeraldo", "3 piastre runiche", 0x10B981, 0xA7F3D0, null),
                new CatalogItem("aura-dna-helix", "Doppia Elica DNA Neon", "Spirale viola/ciano", 0x7C3AED, 0x22D3EE, null),
                new CatalogItem("aura-sakura-vortex", "Vortice Petali Sakura", "Petali rosa", 0xEC4899, 0xFBCFE8, null),
                new CatalogItem("aura-void-blackhole", "Buco Nero Event Horizon", "Dischi relativistici", 0x3B0764, 0xE879F9, null),
                new CatalogItem("aura-frost-blizzard", "Tormenta Cristalli Ghiaccio", "Prismi glaciali", 0x0284C7, 0xBAE6FD, null),
                new CatalogItem("aura-floating-swords", "6 Spade Spettro Rotanti", "Lame olografiche", 0x9333EA, 0xFDE047, null),
                new CatalogItem("aura-musical-symphony", "Sinfonia Note Musicali", "Note prismatiche", 0xD946EF, 0x38BDF8, null),
                new CatalogItem("aura-solar-planets", "Sistema Solare Orbitante", "Pianeti con anelli", 0xF59E0B, 0x38BDF8, null),
                new CatalogItem("aura-blood-bats", "Sciame Pipistrelli Ombra", "Pipistrelli 3D", 0x991B1B, 0xF43F5E, null),
                new CatalogItem("aura-dragon-spirit", "Spirito Drago Serpente", "Serpente ametista", 0x6D28D9, 0x22D3EE, null),
                new CatalogItem("aura-emerald-lotus", "Loto Smeraldo Fiorito", "Corona floreale", 0x059669, 0x6EE7B7, null),
                new CatalogItem("aura-mini-dragons", "Orbita Mini Draghi", "Draghi smeraldo", 0x10B981, 0x6EE7B7, null),
                new CatalogItem("aura-floating-skulls", "Teschi Spettrali 3D", "Occhi ciano HD", 0x1E293B, 0x22D3EE, "Leggendario"),
                new CatalogItem("aura-koi-fish", "Carpe Koi Dorate", "Danza orbitale", 0xF97316, 0xFDE047, null),
                new CatalogItem("aura-wind-cyclone", "Ciclone Vento Oscuro", "Nastri spirale", 0x0F172A, 0x38BDF8, null)
        )));

        cats.add(new CategoryDef("bandanas", "BANDANE", "bandanaId", List.of(
                new CatalogItem("bandana-shadow", "Bandana Shadow PvP", "Viola & ciano", 0x7C3AED, 0x06B6D4, null),
                new CatalogItem("bandana-crimson", "Bandana Crimson Ace", "Cremisi & oro", 0xF43F5E, 0xFBBF24, null),
                new CatalogItem("bandana-emerald", "Bandana Emerald Ghost", "Smeraldo neon", 0x10B981, 0xA7F3D0, null),
                new CatalogItem("bandana-obsidian-gold", "Bandana Obsidian & Oro", "Viola scuro & oro", 0x3B0764, 0xFACC15, null),
                new CatalogItem("bandana-cyber-neon", "Bandana Cyber Glitch", "Blu cyber", 0x0284C7, 0x22D3EE, null),
                new CatalogItem("bandana-white-samurai", "Fascia Ronin Bianca", "Bianco & cremisi", 0xF8FAFC, 0xEF4444, null),
                new CatalogItem("bandana-pirate-corsair", "Bandana Corsaro Nero", "Nero & ambra", 0x18181B, 0xF59E0B, null),
                new CatalogItem("bandana-frost-ice", "Fascia Glaciale Ciano", "Ghiaccio artico", 0x0369A1, 0xBAE6FD, null),
                new CatalogItem("bandana-void-assassin", "Fascia Assassino Void", "Void magenta", 0x4C1D95, 0xE879F9, null),
                new CatalogItem("bandana-sakura-pink", "Bandana Sakura Rosa", "Rosa ciliegio", 0xEC4899, 0xFDF2F8, null),
                new CatalogItem("bandana-inferno-flame", "Bandana Fiamma Solare", "Rosso & oro", 0xDC2626, 0xFDE047, null),
                new CatalogItem("bandana-royal-amethyst", "Fascia Ametista Reale", "Ametista & perla", 0x7E22CE, 0xE9D5FF, null),
                new CatalogItem("bandana-monochrome-pro", "Fascia Monochrome Pro", "Nero & bianco", 0x27272A, 0xF8FAFC, null)
        )));

        cats.add(new CategoryDef("capes", "MANTELLI", "capeId", List.of(
                new CatalogItem("cape-obsidian-block", "Obsidian Block Signature", "Animato", 0x13091F, 0xD946EF, "Leggendario"),
                new CatalogItem("cape-thasup-purple", "tha Supreme Purple & Gold", "Animato", 0x3B0764, 0xFDE047, "Leggendario"),
                new CatalogItem("cape-liquid-amethyst", "Liquid Amethyst Glass", "Animato", 0x1A0B2E, 0xE9D5FF, "Leggendario"),
                new CatalogItem("cape-crying-obsidian", "Crying Obsidian Tears", "Animato", 0x0D0718, 0xC084FC, "Epico"),
                new CatalogItem("cape-royal-monarch", "Void Monarch", "Animato", 0x140B29, 0xDDD6FE, "Leggendario"),
                new CatalogItem("cape-aurora-village", "Obsidian Twilight Aurora", "Animato", 0x171036, 0xF0ABFC, "Esclusivo"),
                new CatalogItem("cape-christmas-festive", "Mantello Natale Innevato", "Animato", 0xB91C1C, 0x15803D, "Esclusivo"),
                new CatalogItem("cape-obsidian-eclipse", "Obsidian Eclipse", "Animato", 0x1E1038, 0x06B6D4, "Leggendario"),
                new CatalogItem("cape-cyber-pulse", "Cyber Neon Pulse", "Animato", 0x081826, 0x22D3EE, "Leggendario"),
                new CatalogItem("cape-void-galaxy", "Void Nebula 26.3", "Animato", 0x0B0820, 0xF472B6, "Esclusivo"),
                new CatalogItem("cape-obsidian-flame", "Inferno Crimson", "Animato", 0x26080D, 0xF59E0B, "Epico"),
                new CatalogItem("cape-emerald-aurora", "Emerald Aurora", "Animato", 0x06201A, 0x34D399, "Epico"),
                new CatalogItem("cape-dragon-emblem", "Ender Sovereign", "Animato", 0x12081F, 0xE879F9, "Leggendario"),
                new CatalogItem("cape-optifine-classic", "OptiPro Minimal", "Classico", 0x1F2433, 0x6366F1, null),
                new CatalogItem("cape-migrator-gold", "Royal Vanguard", "Classico", 0x5B1118, 0xFDE68A, null),
                new CatalogItem("cape-sakura-night", "Sakura Blossom Night", "Animato", 0x1E0B24, 0xF9A8D4, "Leggendario"),
                new CatalogItem("cape-frost-glacier", "Frostbite Glacier", "Animato", 0x082F49, 0xBAE6FD, "Epico"),
                new CatalogItem("cape-blood-moon", "Crimson Blood Moon", "Animato", 0x1A0509, 0xFB7185, "Leggendario"),
                new CatalogItem("cape-golden-imperium", "Golden Imperium", "Animato", 0x271705, 0xFEF08A, "Esclusivo"),
                new CatalogItem("cape-cyber-matrix", "Cyber Matrix Grid", "Animato", 0x031912, 0x6EE7B7, "Epico"),
                new CatalogItem("cape-starlight-cosmos", "Starlight Cosmos", "Animato", 0x070B1E, 0xE0E7FF, "Leggendario"),
                new CatalogItem("cape-samurai-ronin", "Samurai Ronin Crest", "Animato", 0x18181B, 0xFBBF24, "Esclusivo"),
                new CatalogItem("cape-thunder-storm", "Thunder Volt Storm", "Animato", 0x0C1427, 0x38BDF8, "Epico"),
                new CatalogItem("cape-abyssal-kraken", "Abyssal Deep Kraken", "Animato", 0x041C1F, 0x5EEAD4, "Leggendario"),
                new CatalogItem("cape-diamond-prestige", "Diamond Prestige", "Animato", 0x0F172A, 0xE0F2FE, "Esclusivo")
        )));

        return cats;
    }
}
