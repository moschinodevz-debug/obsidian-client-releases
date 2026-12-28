package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.chest.ObsidianChestSearchScreen;
import com.obsidian.social.cosmetics.ObsidianLockerScreen;
import com.obsidian.social.emote.ObsidianEmoteWheelScreen;
import com.obsidian.social.ui.ObsidianBlurController;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import com.obsidian.social.ui.ObsidianUiFont;
import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.CharacterEvent;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;

/**
 * Obsidian Options v6.6.1 — Black/Violet Liquid Glass Mod Hub with crisp TTF typography
 * and universal smooth pixel scrolling + scissor clipping + draggable scrollbar across
 * MODS, IMPOSTAZIONI, and per-mod Inspector views.
 */
public class ObsidianOptionsScreen extends Screen {
    private static final Identifier ICON_SEARCH = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_search.png");
    private static final Identifier ICON_CLOSE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_close.png");

    private static final String[] HEADER_TABS = {"MODS", "IMPOSTAZIONI", "LOCKER 3D", "HUD", "WAYPOINTS", "EMOTES"};
    private static final String[] CATEGORIES = {"TUTTE", "HUD", "PVP", "VISUAL", "MONDO", "FPS"};
    private static final int[] COLOR_SWATCHES = {
            0xFFFFFF, 0xA855F7, 0x06B6D4, 0x10B981,
            0xEC4899, 0xF59E0B, 0xEF4444, 0x38BDF8
    };

    private record ModEntry(
            String id,
            String name,
            String category,
            boolean isHud,
            String description,
            BooleanSupplier isEnabled,
            Consumer<Boolean> setEnabled
    ) {}

    private record HitRect(int x0, int y0, int x1, int y1, boolean clipped, Runnable action) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private record SliderHit(int x0, int y0, int x1, int y1, boolean clipped, Consumer<Double> onValue) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private final Screen parent;
    private String activeTab = "MODS";
    private String activeCategory = "TUTTE";
    private String selectedModId = null;
    private String searchQuery = "";
    private boolean searchFocused = false;

    // Universal smooth pixel scroll state shared cleanly (reset on tab/category/inspector change)
    private float scrollY = 0.0f;
    private float targetScrollY = 0.0f;
    private float maxScrollPx = 0.0f;
    private boolean draggingScrollbar = false;
    private int sbTrackX = 0, sbTrackY = 0, sbTrackH = 1, sbThumbH = 24;
    private double sbGrabOffset = 0.0;
    private int clipX0 = 0, clipY0 = 0, clipX1 = 0, clipY1 = 0;
    private long lastFrameNs = 0L;

    private final List<ModEntry> allMods = new ArrayList<>();
    private final List<HitRect> hits = new ArrayList<>();
    private final List<SliderHit> sliders = new ArrayList<>();
    private SliderHit activeSlider = null;

    private int winX, winY, winW, winH;
    private int searchX0, searchY0, searchX1, searchY1;

    public ObsidianOptionsScreen(Screen parent) {
        this(parent, "MODS", null);
    }

    public ObsidianOptionsScreen(Screen parent, String initialTab, String initialModId) {
        super(Component.literal("Obsidian Options"));
        this.parent = parent;
        if (initialTab != null && !initialTab.isBlank()) {
            String t = initialTab.toUpperCase(Locale.ROOT);
            this.activeTab = "SETTINGS".equals(t) ? "IMPOSTAZIONI" : t;
        }
        if (initialModId != null && !initialModId.isBlank()) {
            this.selectedModId = initialModId;
        }
        buildModEntries();
    }

    private void buildModEntries() {
        this.allMods.clear();
        for (ObsidianHudConfig.WidgetConfig w : ObsidianHudConfig.getAllWidgets()) {
            final String wid = w.id;
            final String cat = ("reach-display".equals(wid) || "combo-counter".equals(wid)
                    || "cps-counter".equals(wid) || "keystrokes".equals(wid))
                    ? "PVP" : "HUD";
            this.allMods.add(new ModEntry(
                    wid,
                    w.label,
                    cat,
                    true,
                    "Widget HUD trascinabile e ridimensionabile",
                    () -> ObsidianHudConfig.isEnabled(wid),
                    (val) -> {
                        ObsidianHudConfig.WidgetConfig cur = ObsidianHudConfig.get(wid);
                        if (cur != null) cur.enabled = val;
                        ObsidianHudConfig.setModValue(wid, null, val);
                    }
            ));
        }
        addBoolMod("obsidian-modern-font", "Font Moderno HD", "VISUAL", "Tipografia TrueType anti-pixel in tutta la UI",
                ObsidianHudConfig::isModernFontEnabled,
                ObsidianHudConfig::setModernFontEnabled);
        addBoolMod("player-health-indicator", "Cuori sopra i Player", "PVP", "Mostra cuori/HP rimanenti sopra la testa",
                ObsidianHudConfig::isPlayerHealthIndicatorEnabled,
                (v) -> ObsidianHudConfig.setModValue("player-health-indicator", null, v));
        addBoolMod("no-hurt-cam", "No Hurt Cam", "PVP", "Riduce lo scossone danno in PvP",
                ObsidianHudConfig::isNoHurtCamEnabled,
                (v) -> ObsidianHudConfig.setModValue("no-hurt-cam", null, v));
        addBoolMod("low-fire-shield", "Low Fire", "PVP", "Abbassa la fiamma in prima persona",
                ObsidianHudConfig::isLowFireEnabled,
                (v) -> ObsidianHudConfig.setModValue("low-fire-shield", null, v));
        addBoolMod("freelook-360", "Freelook 360", "PVP", "Ruota la visuale libera con ALT",
                ObsidianHudConfig::isFreelookEnabled,
                (v) -> ObsidianHudConfig.setModValue("freelook-360", null, v));
        addBoolMod("smooth-zoom", "Smooth Zoom", "PVP", "Zoom ottico fluido [C]",
                ObsidianHudConfig::isSmoothZoomEnabled,
                (v) -> ObsidianHudConfig.setModValue("smooth-zoom", null, v));
        addBoolMod("food-material-hud", "Saturazione Oro", "PVP", "Outline dorato cibo & tooltip",
                ObsidianHudConfig::isFoodMaterialHudEnabled,
                (v) -> ObsidianHudConfig.setModValue("food-material-hud", null, v));
        addBoolMod("obsidian-dynamic-island", "Dynamic Island", "VISUAL", "Musica, DM & inviti in alto",
                ObsidianHudConfig::isDynamicIslandEnabled,
                (v) -> ObsidianHudConfig.setModValue("obsidian-dynamic-island", null, v));
        addBoolMod("epic-3d-armor", "Armature 3D", "VISUAL", "Armature scolpite 3D",
                ObsidianHudConfig::isEpicArmorSculpted3D,
                (v) -> {
                    ObsidianHudConfig.setModValue("epic-3d-armor", null, v);
                    ObsidianHudConfig.setModValue("epic-3d-armor", "sculpted3D", v);
                });
        addBoolMod("sword-3d-slash", "Sword 3D Slash", "VISUAL", "Scia spada durante i colpi",
                ObsidianHudConfig::isSword3dSlashEnabled,
                (v) -> ObsidianHudConfig.setModValue("sword-3d-slash", null, v));
        addBoolMod("enhanced-enchant-glint", "Glint Incantamento", "VISUAL", "Bagliore incanti vivace",
                ObsidianHudConfig::isEnhancedEnchantGlintEnabled,
                (v) -> ObsidianHudConfig.setModValue("enhanced-enchant-glint", null, v));
        addBoolMod("reactive-auras", "Aure Reattive", "VISUAL", "Aure in caduta e combat",
                ObsidianHudConfig::isReactiveAurasEnabled,
                (v) -> ObsidianHudConfig.setModValue("reactive-auras", null, v));
        addBoolMod("holographic-tooltips", "Tooltip Olografici", "VISUAL", "Bordi rarita e sheen cursore",
                ObsidianHudConfig::isHolographicTooltipsEnabled,
                (v) -> ObsidianHudConfig.setModValue("holographic-tooltips", null, v));
        addBoolMod("liquid-glass-chat", "Chat Senza Sfondo", "VISUAL", "Chat pulita senza card opaca",
                ObsidianHudConfig::isLiquidGlassChatEnabled,
                (v) -> ObsidianHudConfig.setModValue("liquid-glass-chat", null, v));
        addBoolMod("liquid-glass-tablist", "Tab List Obsidian", "VISUAL", "Ping numerico & icona client",
                ObsidianHudConfig::isLiquidGlassTabListEnabled,
                (v) -> ObsidianHudConfig.setModValue("liquid-glass-tablist", null, v));
        addBoolMod("kawase-blur-ui", "Blur UI (Menu)", "VISUAL", "Sfocatura morbida menu di pausa",
                ObsidianHudConfig::isKawaseBlurMenus,
                (v) -> ObsidianHudConfig.setModValue("kawase-blur-ui", "blurMenus", v));
        addBoolMod("fullbright", "Super Brightness [F7]", "MONDO", "Illuminazione massima cave",
                ObsidianHudConfig::isFullbrightEnabled,
                (v) -> ObsidianHudConfig.setModValue("fullbright", null, v));
        addBoolMod("dynamic-lights", "Luci Dinamiche", "MONDO", "Torcia in mano (zero lag)",
                ObsidianHudConfig::isDynamicLightsEnabled,
                (v) -> ObsidianHudConfig.setModValue("dynamic-lights", null, v));
        addBoolMod("time-weather-changer", "Meteo Sereno", "MONDO", "Rimuove pioggia e tuoni",
                ObsidianHudConfig::isWeatherClearEnabled,
                (v) -> ObsidianHudConfig.setModStringValue("time-weather-changer", "weather", v ? "clear" : "vanilla"));
        addBoolMod("chest-item-search", "Cerca Item Casse [G]", "MONDO", "Evidenzia casse attraverso muri",
                ObsidianHudConfig::isChestSearchEnabled,
                (v) -> ObsidianHudConfig.setModValue("chest-item-search", null, v));
        addBoolMod("freecam", "Free Camera [" + ObsidianHudConfig.getFreecamHotkey() + "]", "MONDO",
                "Visuale libera stile Spectator (Fair-Play, no X-Ray)",
                ObsidianHudConfig::isFreecamEnabled,
                (v) -> ObsidianHudConfig.setModValue("freecam", null, v));
        addBoolMod("combat-auto-optimizer", "Combat Turbo", "FPS", "Boost FPS in boss fight & PvP",
                ObsidianHudConfig::isCombatOptimizerEnabled,
                (v) -> ObsidianHudConfig.setModValue("combat-auto-optimizer", null, v));
    }

    private void addBoolMod(String id, String name, String cat, String desc, BooleanSupplier getter, Consumer<Boolean> setter) {
        this.allMods.add(new ModEntry(id, name, cat, false, desc, getter, setter));
    }

    private void resetScroll() {
        this.scrollY = 0.0f;
        this.targetScrollY = 0.0f;
    }

    @Override
    protected void init() {
        super.init();
        this.lastFrameNs = System.nanoTime();
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderLiquidGlassMenu(graphics);
        super.extractRenderState(graphics);
    }

    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderLiquidGlassMenu(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianOptionsScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {}
    }

    private void renderLiquidGlassMenu(GuiGraphicsExtractor g) {
        long nowNs = System.nanoTime();
        float dt = this.lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.001f, Math.min(0.05f, (nowNs - this.lastFrameNs) / 1_000_000_000.0f));
        this.lastFrameNs = nowNs;

        this.targetScrollY = Math.max(0.0f, Math.min(this.maxScrollPx, this.targetScrollY));
        this.scrollY += (this.targetScrollY - this.scrollY) * Math.min(1.0f, dt * 16.0f);
        if (Math.abs(this.targetScrollY - this.scrollY) < 0.25f) this.scrollY = this.targetScrollY;

        this.hits.clear();
        this.sliders.clear();

        ObsidianBlurController.requestFullScreenMenuBlur(g);
        ObsidianThemeRenderer.renderInWorldGlassBackdrop(g, this.width, this.height);

        Minecraft mc = Minecraft.getInstance();
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        winW = Math.min(this.width - 18, 608);
        winH = Math.min(this.height - 18, 366);
        winX = (this.width - winW) / 2;
        winY = (this.height - winH) / 2;

        // Black / Violet Liquid Glass Shell
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, winX, winY, winW, winH, 0xEC100A1F);
        g.fill(winX + 16, winY, winX + winW - 16, winY + 1, 0xAAC084FC);

        // Header Bar
        int hdrH = 34;
        ObsidianThemeRenderer.renderLogoIcon(g, winX + 12, winY + 9, 16);
        ObsidianUiFont.textBold(g, this.font, "OBSIDIAN", winX + 33, winY + 12, 0xFFF8FAFC, true);

        int closeX = winX + winW - 28;
        int closeY = winY + 7;
        boolean closeHov = inside(mouseX, mouseY, closeX, closeY, closeX + 20, closeY + 20);
        ObsidianThemeRenderer.drawSmoothPill(g, closeX, closeY, 20, 20, false, closeHov ? 0xE6DC2626 : 0xAA24173B);
        ObsidianUiFont.centered(g, this.font, "×", closeX + 10, closeY + 5, 0xFFFFFFFF);
        hits.add(new HitRect(closeX, closeY, closeX + 20, closeY + 20, false, this::onClose));

        // Search Box
        int searchW = Math.min(110, Math.max(76, winW - 430));
        searchX1 = closeX - 6;
        searchX0 = searchX1 - searchW;
        searchY0 = winY + 8;
        searchY1 = winY + 26;
        if (searchX0 > winX + 240) {
            ObsidianThemeRenderer.drawSmoothPill(g, searchX0, searchY0, searchW, 18, false,
                    this.searchFocused ? 0xEE2B1B4C : 0xAA171029);
            if (this.searchFocused) {
                g.fill(searchX0 + 8, searchY1 - 1, searchX1 - 8, searchY1, 0xFFA855F7);
            }
            String disp = this.searchQuery.isEmpty()
                    ? (this.searchFocused ? "|" : "Cerca...")
                    : this.searchQuery + (this.searchFocused && ((System.currentTimeMillis() / 480L) % 2L == 0L) ? "|" : "");
            ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, disp, searchW - 14),
                    searchX0 + 8, searchY0 + 5, this.searchQuery.isEmpty() && !this.searchFocused ? 0xFF64748B : 0xFFF8FAFC, false);
        } else {
            searchX0 = searchX1 = -1;
        }

        // Header Tabs
        int maxTabsRight = (searchX0 > 0 ? searchX0 - 6 : closeX - 6);
        int tabX = winX + 94;
        for (String tab : HEADER_TABS) {
            int tw = ObsidianUiFont.width(this.font, tab) + 12;
            if (tabX + tw > maxTabsRight) break;
            boolean active = tab.equals(this.activeTab) && this.selectedModId == null;
            boolean hov = inside(mouseX, mouseY, tabX, winY + 7, tabX + tw, winY + 27);
            if (active || hov) {
                ObsidianThemeRenderer.drawSmoothPill(g, tabX, winY + 8, tw, 18, active,
                        active ? 0xDD9333EA : 0x992D1B4E);
            }
            ObsidianUiFont.centered(g, this.font, tab, tabX + tw / 2, winY + 13, active ? 0xFFFFFFFF : (hov ? 0xFFF3E8FF : 0xFF94A3B8));
            final String targetTab = tab;
            hits.add(new HitRect(tabX, winY + 7, tabX + tw, winY + 27, false, () -> {
                if ("LOCKER 3D".equals(targetTab)) {
                    this.minecraft.gui.setScreen(new ObsidianLockerScreen(this.parent));
                } else if ("HUD".equals(targetTab)) {
                    this.minecraft.gui.setScreen(new ObsidianHudEditorScreen(this.parent));
                } else if ("WAYPOINTS".equals(targetTab)) {
                    this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this));
                } else if ("EMOTES".equals(targetTab)) {
                    this.minecraft.gui.setScreen(new ObsidianEmoteWheelScreen());
                } else {
                    this.activeTab = targetTab;
                    this.selectedModId = null;
                    resetScroll();
                }
            }));
            tabX += tw + 3;
        }

        g.fill(winX + 10, winY + hdrH, winX + winW - 10, winY + hdrH + 1, 0x33C084FC);

        // Scrollable Body Area
        int bodyTop = winY + hdrH + 6;
        int bodyBot = winY + winH - 36;
        if ("IMPOSTAZIONI".equals(this.activeTab) && this.selectedModId == null) {
            renderSettingsTab(g, bodyTop, bodyBot, mouseX, mouseY);
        } else if (this.selectedModId != null) {
            renderModInspector(g, bodyTop, bodyBot, mouseX, mouseY);
        } else {
            renderModsGrid(g, bodyTop, bodyBot, mouseX, mouseY);
        }

        // Footer Bar
        int footY = winY + winH - 32;
        g.fill(winX + 10, footY, winX + winW - 10, footY + 1, 0x33C084FC);

        String ver = "Obsidian v" + FabricLoader.getInstance()
                .getModContainer("obsidian_social")
                .map(c -> c.getMetadata().getVersion().getFriendlyString())
                .orElse("6.9.1");
        ObsidianUiFont.text(g, this.font, ver, winX + 14, footY + 12, 0xFF94A3B8, false);

        int bx = winX + winW - 12;
        bx = drawFooterButton(g, bx, footY + 6, "CHIUDI", false, 0xFFE2E8F0, mouseX, mouseY, this::onClose);
        bx = drawFooterButton(g, bx - 5, footY + 6, "FIGURINE [Y]", false, 0xFFF59E0B, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new com.obsidian.social.ccg.ObsidianCcgScreen(this.parent)));
        bx = drawFooterButton(g, bx - 5, footY + 6, "CASSE [G]", false, 0xFFFBBF24, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new ObsidianChestSearchScreen()));
        bx = drawFooterButton(g, bx - 5, footY + 6, "WAYPOINTS [K]", false, 0xFF38BDF8, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this)));
        bx = drawFooterButton(g, bx - 5, footY + 6, "LOCKER 3D [L]", false, 0xFFE879F9, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new ObsidianLockerScreen(this.parent)));
        drawFooterButton(g, bx - 5, footY + 6, "MODIFICA HUD", true, 0xFFFFFFFF, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new ObsidianHudEditorScreen(this.parent)));
    }

    private int drawFooterButton(GuiGraphicsExtractor g, int rightX, int y, String label, boolean primary, int fg, int mx, int my, Runnable act) {
        int bw = ObsidianUiFont.width(this.font, label) + 14;
        int x0 = rightX - bw;
        boolean hov = inside(mx, my, x0, y, rightX, y + 20);
        int tint = primary ? (hov ? 0xF0A855F7 : 0xDD7C3AED) : (hov ? 0xDD3B2364 : 0xAA1B1230);
        ObsidianThemeRenderer.drawSmoothPill(g, x0, y, bw, 20, primary, tint);
        ObsidianUiFont.centered(g, this.font, label, x0 + bw / 2, y + 6, fg);
        hits.add(new HitRect(x0, y, rightX, y + 20, false, act));
        return x0;
    }

    private void drawScrollbar(GuiGraphicsExtractor g, int trackX, int topY, int trackH, int mx, int my) {
        this.sbTrackX = trackX;
        this.sbTrackY = topY;
        this.sbTrackH = Math.max(1, trackH);
        if (this.maxScrollPx <= 1.0f) return;
        g.fill(trackX, topY, trackX + 6, topY + trackH, 0x441E1B4B);
        float ratio = Math.max(0.10f, Math.min(1.0f, trackH / (float) (trackH + this.maxScrollPx)));
        this.sbThumbH = Math.max(20, Math.round(trackH * ratio));
        int travel = Math.max(1, trackH - this.sbThumbH);
        int thumbY = topY + Math.round((this.scrollY / this.maxScrollPx) * travel);
        boolean hov = inside(mx, my, trackX - 2, thumbY, trackX + 8, thumbY + this.sbThumbH);
        g.fill(trackX, thumbY, trackX + 6, thumbY + this.sbThumbH,
                (this.draggingScrollbar || hov) ? 0xFFC084FC : 0xBB7C3AED);
    }

    private void renderModsGrid(GuiGraphicsExtractor g, int topY, int botY, int mx, int my) {
        // Category pills row (unclipped)
        int cx = winX + 14;
        for (String cat : CATEGORIES) {
            int cw = ObsidianUiFont.width(this.font, cat) + 14;
            boolean active = cat.equals(this.activeCategory);
            boolean hov = inside(mx, my, cx, topY, cx + cw, topY + 18);
            ObsidianThemeRenderer.drawSmoothPill(g, cx, topY, cw, 18, active,
                    active ? 0xEE9333EA : (hov ? 0xCC3B2364 : 0xAA171029));
            ObsidianUiFont.centered(g, this.font, cat, cx + cw / 2, topY + 5, active ? 0xFFFFFFFF : 0xFFCBD5E1);
            final String targetCat = cat;
            hits.add(new HitRect(cx, topY, cx + cw, topY + 18, false, () -> {
                this.activeCategory = targetCat;
                resetScroll();
            }));
            cx += cw + 4;
        }

        String q = this.searchQuery.trim().toLowerCase(Locale.ROOT);
        List<ModEntry> list = new ArrayList<>();
        for (ModEntry m : this.allMods) {
            if (!"TUTTE".equals(this.activeCategory) && !this.activeCategory.equals(m.category)) continue;
            if (!q.isEmpty() && !m.name.toLowerCase(Locale.ROOT).contains(q)
                    && !m.description.toLowerCase(Locale.ROOT).contains(q)
                    && !m.id.toLowerCase(Locale.ROOT).contains(q)) {
                continue;
            }
            list.add(m);
        }

        int gridTop = topY + 24;
        int gridH = Math.max(40, botY - gridTop);
        int innerW = winW - 36;
        int cols = innerW >= 460 ? 3 : 2;
        int gap = 7;
        int cardW = (innerW - gap * (cols - 1)) / cols;
        int cardH = 56;
        int totalRows = (list.size() + cols - 1) / cols;
        int contentH = Math.max(0, totalRows * (cardH + gap) - gap + 8);
        this.maxScrollPx = Math.max(0.0f, contentH - gridH);
        this.scrollY = Math.min(this.scrollY, this.maxScrollPx);
        this.targetScrollY = Math.min(this.targetScrollY, this.maxScrollPx);

        this.clipX0 = winX + 12;
        this.clipY0 = gridTop;
        this.clipX1 = winX + 14 + innerW;
        this.clipY1 = gridTop + gridH;

        g.enableScissor(this.clipX0, this.clipY0, this.clipX1, this.clipY1);
        int offset = Math.round(this.scrollY);
        for (int i = 0; i < list.size(); i++) {
            ModEntry m = list.get(i);
            int col = i % cols;
            int row = i / cols;
            int x0 = winX + 14 + col * (cardW + gap);
            int y0 = gridTop + row * (cardH + gap) - offset;
            if (y0 + cardH < gridTop || y0 > gridTop + gridH) continue;

            boolean enabled = m.isEnabled.getAsBoolean();
            boolean hov = inside(mx, my, x0, y0, x0 + cardW, y0 + cardH) && my >= gridTop && my <= gridTop + gridH;

            ObsidianThemeRenderer.drawSmoothGlassPanel(g, x0, y0, cardW, cardH,
                    enabled ? (hov ? 0xEE2E1956 : 0xDE22133F) : (hov ? 0xDA1D1430 : 0xC4130D21));
            if (enabled) {
                g.fill(x0 + 8, y0 + 1, x0 + cardW - 8, y0 + 2, 0xAAC084FC);
            }

            ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, m.name, cardW - 46),
                    x0 + 9, y0 + 8, 0xFFF8FAFC, true);
            String badge = m.isHud ? "HUD" : m.category;
            int bw = ObsidianUiFont.width(this.font, badge) + 8;
            ObsidianThemeRenderer.drawSmoothPill(g, x0 + cardW - bw - 7, y0 + 6, bw, 13, false, 0xAA291A47);
            ObsidianUiFont.centered(g, this.font, badge, x0 + cardW - 7 - bw / 2, y0 + 8, 0xFFD8B4FE);

            ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, m.description, cardW - 18),
                    x0 + 9, y0 + 21, 0xFF94A3B8, false);

            int btnY = y0 + 34;
            int btnH = 16;
            int halfW = (cardW - 22) / 2;
            int tX1 = x0 + 9 + halfW;
            boolean tHov = inside(mx, my, x0 + 9, btnY, tX1, btnY + btnH) && my >= gridTop && my <= gridTop + gridH;
            ObsidianThemeRenderer.drawSmoothPill(g, x0 + 9, btnY, halfW, btnH, enabled,
                    enabled ? (tHov ? 0xFFA855F7 : 0xEE7C3AED) : (tHov ? 0xCC3B2364 : 0xAA1F1534));
            ObsidianUiFont.centered(g, this.font, enabled ? "ATTIVA" : "OFF", x0 + 9 + halfW / 2, btnY + 4, enabled ? 0xFFFFFFFF : 0xFFCBD5E1);
            hits.add(new HitRect(x0 + 9, btnY, tX1, btnY + btnH, true, () -> m.setEnabled.accept(!m.isEnabled.getAsBoolean())));

            int oX0 = tX1 + 4;
            int oX1 = x0 + cardW - 9;
            boolean oHov = inside(mx, my, oX0, btnY, oX1, btnY + btnH) && my >= gridTop && my <= gridTop + gridH;
            ObsidianThemeRenderer.drawSmoothPill(g, oX0, btnY, oX1 - oX0, btnH, false,
                    oHov ? 0xCC4C1D95 : 0xAA1E1633);
            ObsidianUiFont.centered(g, this.font, "OPZIONI", (oX0 + oX1) / 2, btnY + 4, 0xFFE9D5FF);
            hits.add(new HitRect(oX0, btnY, oX1, btnY + btnH, true, () -> {
                this.selectedModId = m.id;
                resetScroll();
            }));
        }
        g.disableScissor();

        drawScrollbar(g, winX + winW - 13, gridTop, gridH, mx, my);
    }

    private void renderModInspector(GuiGraphicsExtractor g, int topY, int botY, int mx, int my) {
        ModEntry entry = null;
        for (ModEntry m : this.allMods) {
            if (m.id.equals(this.selectedModId)) {
                entry = m;
                break;
            }
        }
        if (entry == null) {
            this.selectedModId = null;
            return;
        }
        final ModEntry cur = entry;

        // Back button + title + switch (unclipped)
        int backW = 86;
        boolean bHov = inside(mx, my, winX + 14, topY, winX + 14 + backW, topY + 20);
        ObsidianThemeRenderer.drawSmoothPill(g, winX + 14, topY, backW, 20, false, bHov ? 0xDD3B2364 : 0xAA1B1230);
        ObsidianUiFont.centered(g, this.font, "← INDIETRO", winX + 14 + backW / 2, topY + 6, 0xFFE9D5FF);
        hits.add(new HitRect(winX + 14, topY, winX + 14 + backW, topY + 20, false, () -> {
            this.selectedModId = null;
            resetScroll();
        }));

        ObsidianUiFont.textBold(g, this.font, cur.name, winX + 110, topY + 6, 0xFFFFFFFF, true);

        boolean enabled = cur.isEnabled.getAsBoolean();
        int swX1 = winX + winW - 14;
        int swX0 = swX1 - 88;
        ObsidianThemeRenderer.drawSmoothPill(g, swX0, topY, 88, 20, enabled, enabled ? 0xEE7C3AED : 0xAA251A3E);
        ObsidianUiFont.centered(g, this.font, enabled ? "ATTIVA" : "DISATTIVA", (swX0 + swX1) / 2, topY + 6, 0xFFFFFFFF);
        hits.add(new HitRect(swX0, topY, swX1, topY + 20, false, () -> cur.setEnabled.accept(!cur.isEnabled.getAsBoolean())));

        int panelX = winX + 14;
        int panelY = topY + 28;
        int panelW = winW - 36;
        int panelH = Math.max(40, botY - panelY);
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, panelX, panelY, panelW, panelH, 0xD20F0A1D);

        this.clipX0 = panelX + 2;
        this.clipY0 = panelY + 2;
        this.clipX1 = panelX + panelW - 2;
        this.clipY1 = panelY + panelH - 2;

        // Measure dynamic content height for scrolling
        int contentH = estimateInspectorHeight(cur.id);
        this.maxScrollPx = Math.max(0.0f, contentH - (panelH - 12));
        this.scrollY = Math.min(this.scrollY, this.maxScrollPx);
        this.targetScrollY = Math.min(this.targetScrollY, this.maxScrollPx);

        g.enableScissor(this.clipX0, this.clipY0, this.clipX1, this.clipY1);
        int y = panelY + 10 - Math.round(this.scrollY);
        int rowX = panelX + 12;
        int rowW = panelW - 24;

        ObsidianHudConfig.WidgetConfig w = ObsidianHudConfig.get(cur.id);
        if (w != null) {
            y = drawToggleRow(g, rowX, y, rowW, "Bordo Riquadro", w.borderEnabled, mx, my, true,
                    () -> { w.borderEnabled = !w.borderEnabled; ObsidianHudConfig.save(); });
            y = drawToggleRow(g, rowX, y, rowW, "Ombra Testo", w.textShadow, mx, my, true,
                    () -> { w.textShadow = !w.textShadow; ObsidianHudConfig.save(); });
            y = drawToggleRow(g, rowX, y, rowW, "Modalita Chroma RGB", w.chroma, mx, my, true,
                    () -> { w.chroma = !w.chroma; ObsidianHudConfig.save(); });
            y = drawSliderRow(g, rowX, y, rowW, "Scala HUD", String.format(Locale.ROOT, "%.2fx", w.scale),
                    (w.scale - 0.5) / 2.0, true, (ratio) -> {
                        w.scale = Math.round((0.5 + ratio * 2.0) * 100.0) / 100.0;
                        ObsidianHudConfig.save();
                    });
            y = drawSliderRow(g, rowX, y, rowW, "Opacita Sfondo", Math.round(w.bgOpacity * 100.0) + "%",
                    w.bgOpacity, true, (ratio) -> {
                        w.bgOpacity = Math.round(ratio * 100.0) / 100.0;
                        ObsidianHudConfig.save();
                    });

            ObsidianUiFont.text(g, this.font, "Colore Principale", rowX + 4, y + 6, 0xFFE2E8F0, false);
            int sx = rowX + rowW - COLOR_SWATCHES.length * 22;
            for (int swCol : COLOR_SWATCHES) {
                boolean sel = (w.colorRgb & 0xFFFFFF) == swCol;
                g.fill(sx, y + 2, sx + 18, y + 18, 0xFF000000 | swCol);
                g.outline(sx - 1, y + 1, 20, 18, sel ? 0xFFFFFFFF : 0x55C084FC);
                final int pick = swCol;
                hits.add(new HitRect(sx, y + 2, sx + 18, y + 18, true, () -> {
                    w.colorRgb = pick;
                    w.chroma = false;
                    ObsidianHudConfig.save();
                }));
                sx += 22;
            }
            y += 30;

            if ("minimap-xaero".equals(w.id)) {
                boolean isCircle = "circle".equalsIgnoreCase(w.minimapShape);
                y = drawToggleRow(g, rowX, y, rowW, "Forma Circolare (ON = Cerchio / OFF = Quadrata)", isCircle, mx, my, true,
                        () -> ObsidianHudConfig.setModStringValue("minimap-xaero", "shape", isCircle ? "square" : "circle"));
                y = drawToggleRow(g, rowX, y, rowW, "Blocca Nord in Alto", w.minimapLockNorth, mx, my, true,
                        () -> ObsidianHudConfig.setModValue("minimap-xaero", "lockNorth", !w.minimapLockNorth));
                y = drawToggleRow(g, rowX, y, rowW, "Mostra Waypoints 3D", w.minimapWaypoints, mx, my, true,
                        () -> ObsidianHudConfig.setModValue("minimap-xaero", "waypoints", !w.minimapWaypoints));
                y = drawToggleRow(g, rowX, y, rowW, "Modalita Grotta", w.minimapCaveMode, mx, my, true,
                        () -> ObsidianHudConfig.setModValue("minimap-xaero", "caveMode", !w.minimapCaveMode));
                y = drawToggleRow(g, rowX, y, rowW, "Radar Entita", w.minimapRadar, mx, my, true,
                        () -> ObsidianHudConfig.setModValue("minimap-xaero", "entityRadar", !w.minimapRadar));
            }
        } else if ("player-health-indicator".equals(cur.id)) {
            String curStyle = ObsidianHudConfig.getPlayerHealthStyle();
            y = drawChoiceRow(g, rowX, y, rowW, "Stile Cuori",
                    new String[]{"hearts", "hp", "bar"},
                    new String[]{"10 Cuori", "20 HP", "Barra"},
                    curStyle, true,
                    (v) -> ObsidianHudConfig.setModStringValue("player-health-indicator", "style", v));
            y = drawToggleRow(g, rowX, y, rowW, "Mostra Cuori Oro (Absorption)",
                    ObsidianHudConfig.isPlayerHealthShowAbsorption(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("player-health-indicator", "showAbsorption", !ObsidianHudConfig.isPlayerHealthShowAbsorption()));
            y = drawChoiceRow(g, rowX, y, rowW, "Posizione rispetto al Nome",
                    new String[]{"above", "below"},
                    new String[]{"Sopra", "Sotto"},
                    ObsidianHudConfig.getPlayerHealthPosition(), true,
                    (v) -> ObsidianHudConfig.setModStringValue("player-health-indicator", "position", v));
        } else if ("epic-3d-armor".equals(cur.id)) {
            y = drawToggleRow(g, rowX, y, rowW, "Geometria 3D Scolpita",
                    ObsidianHudConfig.isEpicArmorSculpted3DRaw(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("epic-3d-armor", "sculpted3D", !ObsidianHudConfig.isEpicArmorSculpted3DRaw()));
            y = drawToggleRow(g, rowX, y, rowW, "Trim Luminescenti",
                    ObsidianHudConfig.isEpicArmorGlowingTrimsRaw(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("epic-3d-armor", "glowingTrims", !ObsidianHudConfig.isEpicArmorGlowingTrimsRaw()));
        } else if ("dynamic-lights".equals(cur.id)) {
            y = drawChoiceRow(g, rowX, y, rowW, "Modalita Luci Dinamiche",
                    new String[]{"fastest", "fast", "fancy"},
                    new String[]{"Fastest", "Fast", "Fancy"},
                    ObsidianHudConfig.getDynamicLightsMode(), true,
                    (v) -> ObsidianHudConfig.setModStringValue("dynamic-lights", "mode", v));
            y = drawToggleRow(g, rowX, y, rowW, "Sensibile all Acqua",
                    ObsidianHudConfig.isDynamicLightsWaterSensitive(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("dynamic-lights", "waterSensitive", !ObsidianHudConfig.isDynamicLightsWaterSensitive()));
        } else if ("freecam".equals(cur.id)) {
            y = drawChoiceRow(g, rowX, y, rowW, "Tasto Rapido",
                    new String[]{"F6", "F8", "H", "X"},
                    new String[]{"F6", "F8", "H", "X"},
                    ObsidianHudConfig.getFreecamHotkey(), true,
                    (v) -> {
                        ObsidianHudConfig.setModStringValue("freecam", "hotkey", v);
                        buildModEntries();
                    });
            double baseSpd = ObsidianHudConfig.getFreecamBaseSpeed();
            y = drawSliderRow(g, rowX, y, rowW, "Velocita Volo Base",
                    String.format(Locale.ROOT, "%.2fx", baseSpd),
                    (baseSpd - 0.3) / 2.7, true,
                    (ratio) -> ObsidianHudConfig.setModDoubleValue("freecam", "baseSpeed", 0.3 + ratio * 2.7));
            y = drawToggleRow(g, rowX, y, rowW, "Inerzia Fluida Stile Spectator",
                    ObsidianHudConfig.isFreecamSmoothInertia(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("freecam", "smoothInertia", !ObsidianHudConfig.isFreecamSmoothInertia()));
            y = drawToggleRow(g, rowX, y, rowW, "Volo Solo Orizzontale (WASD)",
                    ObsidianHudConfig.isFreecamHorizontalOnly(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("freecam", "horizontalOnly", !ObsidianHudConfig.isFreecamHorizontalOnly()));
            y = drawToggleRow(g, rowX, y, rowW, "Esci Subito se Colpito",
                    ObsidianHudConfig.isFreecamExitOnDamage(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("freecam", "exitOnDamage", !ObsidianHudConfig.isFreecamExitOnDamage()));
            y = drawToggleRow(g, rowX, y, rowW, "Mostra Pillola Stato HUD",
                    ObsidianHudConfig.isFreecamShowHudPill(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("freecam", "showHudPill", !ObsidianHudConfig.isFreecamShowHudPill()));
            y = drawToggleRow(g, rowX, y, rowW, "Inverti Asse Verticale",
                    ObsidianHudConfig.isFreecamInvertPitch(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("freecam", "invertPitch", !ObsidianHudConfig.isFreecamInvertPitch()));
            y = drawToggleRow(g, rowX, y, rowW, "Noclip Blocchi (Solo SP / Creative)",
                    ObsidianHudConfig.isFreecamSpNoclip(), mx, my, true,
                    () -> ObsidianHudConfig.setModValue("freecam", "spNoclip", !ObsidianHudConfig.isFreecamSpNoclip()));
            ObsidianUiFont.text(g, this.font,
                    ObsidianUiFont.truncate(this.font,
                            "Fair-Play: nei server multiplayer Survival collisione muri, zero X-Ray e limite 48m sono sempre attivi.",
                            rowW - 8),
                    rowX + 4, y + 4, 0xFF38BDF8, false);
        } else {
            ObsidianUiFont.text(g, this.font, cur.description, rowX + 4, y + 6, 0xFFE2E8F0, false);
            y += 28;
            ObsidianUiFont.text(g, this.font, "Usa l interruttore in alto a destra per attivare o disattivare questa mod.",
                    rowX + 4, y + 4, 0xFF94A3B8, false);
        }
        g.disableScissor();

        drawScrollbar(g, winX + winW - 13, panelY, panelH, mx, my);
    }

    private int estimateInspectorHeight(String id) {
        ObsidianHudConfig.WidgetConfig w = ObsidianHudConfig.get(id);
        if (w != null) {
            return "minimap-xaero".equals(id) ? 310 : 185;
        }
        if ("freecam".equals(id)) {
            return 275;
        }
        return 110;
    }

    private void renderSettingsTab(GuiGraphicsExtractor g, int topY, int botY, int mx, int my) {
        String[][] pairs = {
                {"modern-font", "Font Moderno Anti-Pixel (HD)"},
                {"dynamic-island", "Dynamic Island"},
                {"kawase-menus", "Blur Menu (Kawase)"},
                {"kawase-hud", "Blur HUD (calo FPS!)"},
                {"liquid-chat", "Chat Senza Sfondo"},
                {"tablist", "Tab List Obsidian"},
                {"armor3d", "Armature 3D Scolpite"},
                {"suit-hide-armor", "Suit copre Armatura/3D Skin"},
                {"trims", "Trim Luminescenti"},
                {"slash", "Sword 3D Slash"},
                {"glint", "Glint Incantamento"},
                {"auras", "Aure Reattive"},
                {"tooltips", "Tooltip Olografici"},
                {"freelook", "Freelook 360 [ALT]"},
                {"freecam", "Free Camera Fair-Play [" + ObsidianHudConfig.getFreecamHotkey() + "]"},
                {"zoom", "Smooth Zoom [C]"},
                {"hearts", "Cuori sopra i Player"},
                {"fullbright", "Super Brightness [F7]"},
                {"dynamic-lights", "Luci Dinamiche"},
                {"weather-clear", "Meteo Sempre Sereno"},
                {"chest-search", "Cerca Item Casse [G]"},
                {"combat-turbo", "Combat Turbo FPS"},
                {"no-hurt-cam", "No Hurt Cam"},
                {"low-fire", "Low Fire"},
                {"food-gold", "Saturazione Oro Cibo"}
        };

        int viewH = Math.max(40, botY - topY);
        int innerW = winW - 36;
        int colW = (innerW - 8) / 2;
        int rowH = 26;
        int rowGap = 5;
        int rows = (pairs.length + 1) / 2;
        int contentH = rows * (rowH + rowGap) + 12;
        this.maxScrollPx = Math.max(0.0f, contentH - viewH);
        this.scrollY = Math.min(this.scrollY, this.maxScrollPx);
        this.targetScrollY = Math.min(this.targetScrollY, this.maxScrollPx);

        this.clipX0 = winX + 12;
        this.clipY0 = topY;
        this.clipX1 = winX + 14 + innerW;
        this.clipY1 = topY + viewH;

        g.enableScissor(this.clipX0, this.clipY0, this.clipX1, this.clipY1);
        int offset = Math.round(this.scrollY);
        for (int i = 0; i < pairs.length; i++) {
            int row = i / 2;
            int col = i % 2;
            int x = winX + 14 + col * (colW + 8);
            int y = topY + 6 + row * (rowH + rowGap) - offset;
            if (y + rowH < topY || y > topY + viewH) continue;
            final String key = pairs[i][0];
            boolean on = getSettingBool(key);
            drawToggleRow(g, x, y, colW, pairs[i][1], on, mx, my, true, () -> toggleSettingBool(key));
        }
        g.disableScissor();

        drawScrollbar(g, winX + winW - 13, topY, viewH, mx, my);
    }

    private boolean getSettingBool(String key) {
        return switch (key) {
            case "modern-font" -> ObsidianHudConfig.isModernFontEnabled();
            case "dynamic-island" -> ObsidianHudConfig.isDynamicIslandEnabled();
            case "kawase-menus" -> ObsidianHudConfig.isKawaseBlurMenus();
            case "kawase-hud" -> ObsidianHudConfig.isKawaseBlurHud();
            case "liquid-chat" -> ObsidianHudConfig.isLiquidGlassChatEnabled();
            case "tablist" -> ObsidianHudConfig.isLiquidGlassTabListEnabled();
            case "armor3d" -> ObsidianHudConfig.isEpicArmorSculpted3D();
            case "suit-hide-armor" -> ObsidianHudConfig.isSuitHideArmorAndSkinLayers();
            case "trims" -> ObsidianHudConfig.isEpicArmorGlowingTrimsRaw();
            case "slash" -> ObsidianHudConfig.isSword3dSlashEnabled();
            case "glint" -> ObsidianHudConfig.isEnhancedEnchantGlintEnabled();
            case "auras" -> ObsidianHudConfig.isReactiveAurasEnabled();
            case "tooltips" -> ObsidianHudConfig.isHolographicTooltipsEnabled();
            case "freelook" -> ObsidianHudConfig.isFreelookEnabled();
            case "freecam" -> ObsidianHudConfig.isFreecamEnabled();
            case "zoom" -> ObsidianHudConfig.isSmoothZoomEnabled();
            case "hearts" -> ObsidianHudConfig.isPlayerHealthIndicatorEnabled();
            case "fullbright" -> ObsidianHudConfig.isFullbrightEnabled();
            case "dynamic-lights" -> ObsidianHudConfig.isDynamicLightsEnabled();
            case "weather-clear" -> ObsidianHudConfig.isWeatherClearEnabled();
            case "chest-search" -> ObsidianHudConfig.isChestSearchEnabled();
            case "combat-turbo" -> ObsidianHudConfig.isCombatOptimizerEnabled();
            case "no-hurt-cam" -> ObsidianHudConfig.isNoHurtCamEnabled();
            case "low-fire" -> ObsidianHudConfig.isLowFireEnabled();
            case "food-gold" -> ObsidianHudConfig.isFoodMaterialHudEnabled();
            default -> false;
        };
    }

    private void toggleSettingBool(String key) {
        switch (key) {
            case "modern-font" -> ObsidianHudConfig.setModernFontEnabled(!ObsidianHudConfig.isModernFontEnabled());
            case "dynamic-island" -> ObsidianHudConfig.setModValue("obsidian-dynamic-island", null, !ObsidianHudConfig.isDynamicIslandEnabled());
            case "kawase-menus" -> ObsidianHudConfig.setModValue("kawase-blur-ui", "blurMenus", !ObsidianHudConfig.isKawaseBlurMenus());
            case "kawase-hud" -> ObsidianHudConfig.setModValue("kawase-blur-ui", "blurHudPanels", !ObsidianHudConfig.isKawaseBlurHud());
            case "liquid-chat" -> ObsidianHudConfig.setModValue("liquid-glass-chat", null, !ObsidianHudConfig.isLiquidGlassChatEnabled());
            case "tablist" -> ObsidianHudConfig.setModValue("liquid-glass-tablist", null, !ObsidianHudConfig.isLiquidGlassTabListEnabled());
            case "armor3d" -> {
                boolean next = !ObsidianHudConfig.isEpicArmorSculpted3D();
                ObsidianHudConfig.setModValue("epic-3d-armor", null, next);
                ObsidianHudConfig.setModValue("epic-3d-armor", "sculpted3D", next);
            }
            case "suit-hide-armor" -> ObsidianHudConfig.setModValue("suit-hide-armor", null, !ObsidianHudConfig.isSuitHideArmorAndSkinLayers());
            case "trims" -> ObsidianHudConfig.setModValue("epic-3d-armor", "glowingTrims", !ObsidianHudConfig.isEpicArmorGlowingTrimsRaw());
            case "slash" -> ObsidianHudConfig.setModValue("sword-3d-slash", null, !ObsidianHudConfig.isSword3dSlashEnabled());
            case "glint" -> ObsidianHudConfig.setModValue("enhanced-enchant-glint", null, !ObsidianHudConfig.isEnhancedEnchantGlintEnabled());
            case "auras" -> ObsidianHudConfig.setModValue("reactive-auras", null, !ObsidianHudConfig.isReactiveAurasEnabled());
            case "tooltips" -> ObsidianHudConfig.setModValue("holographic-tooltips", null, !ObsidianHudConfig.isHolographicTooltipsEnabled());
            case "freelook" -> ObsidianHudConfig.setModValue("freelook-360", null, !ObsidianHudConfig.isFreelookEnabled());
            case "freecam" -> ObsidianHudConfig.setModValue("freecam", null, !ObsidianHudConfig.isFreecamEnabled());
            case "zoom" -> ObsidianHudConfig.setModValue("smooth-zoom", null, !ObsidianHudConfig.isSmoothZoomEnabled());
            case "hearts" -> ObsidianHudConfig.setModValue("player-health-indicator", null, !ObsidianHudConfig.isPlayerHealthIndicatorEnabled());
            case "fullbright" -> ObsidianHudConfig.setModValue("fullbright", null, !ObsidianHudConfig.isFullbrightEnabled());
            case "dynamic-lights" -> ObsidianHudConfig.setModValue("dynamic-lights", null, !ObsidianHudConfig.isDynamicLightsEnabled());
            case "weather-clear" -> ObsidianHudConfig.setModStringValue("time-weather-changer", "weather", ObsidianHudConfig.isWeatherClearEnabled() ? "vanilla" : "clear");
            case "chest-search" -> ObsidianHudConfig.setModValue("chest-item-search", null, !ObsidianHudConfig.isChestSearchEnabled());
            case "combat-turbo" -> ObsidianHudConfig.setModValue("combat-auto-optimizer", null, !ObsidianHudConfig.isCombatOptimizerEnabled());
            case "no-hurt-cam" -> ObsidianHudConfig.setModValue("no-hurt-cam", null, !ObsidianHudConfig.isNoHurtCamEnabled());
            case "low-fire" -> ObsidianHudConfig.setModValue("low-fire-shield", null, !ObsidianHudConfig.isLowFireEnabled());
            case "food-gold" -> ObsidianHudConfig.setModValue("food-material-hud", null, !ObsidianHudConfig.isFoodMaterialHudEnabled());
            default -> {}
        }
    }

    private int drawToggleRow(GuiGraphicsExtractor g, int x, int y, int w, String label, boolean on, int mx, int my, boolean clipped, Runnable action) {
        boolean hov = inside(mx, my, x, y, x + w, y + 24) && (!clipped || (my >= this.clipY0 && my <= this.clipY1));
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, x, y, w, 24,
                on ? (hov ? 0xE62E1956 : 0xD220123C) : (hov ? 0xDA1E1532 : 0xC2140E22));
        ObsidianUiFont.text(g, this.font, ObsidianUiFont.truncate(this.font, label, w - 50), x + 9, y + 8,
                on ? 0xFFF8FAFC : 0xFFCBD5E1, false);

        int swX1 = x + w - 8;
        int swX0 = swX1 - 30;
        ObsidianThemeRenderer.drawSmoothPill(g, swX0, y + 6, 30, 12, on, on ? 0xEE9333EA : 0xAA2B2042);
        int knobX = on ? (swX1 - 11) : (swX0 + 2);
        g.fill(knobX, y + 7, knobX + 9, y + 17, 0xFFFFFFFF);
        hits.add(new HitRect(x, y, x + w, y + 24, clipped, action));
        return y + 29;
    }

    private int drawSliderRow(GuiGraphicsExtractor g, int x, int y, int w, String label, String valText, double ratio, boolean clipped, Consumer<Double> onValue) {
        double clamped = Math.max(0.0, Math.min(1.0, ratio));
        ObsidianUiFont.text(g, this.font, label, x + 4, y + 6, 0xFFE2E8F0, false);
        int vw = ObsidianUiFont.width(this.font, valText);
        ObsidianUiFont.text(g, this.font, valText, x + w - vw - 4, y + 6, 0xFFC084FC, true);

        int trackX0 = x + 116;
        int trackX1 = x + w - vw - 14;
        if (trackX1 <= trackX0 + 30) trackX0 = x + 84;
        int trackY = y + 9;
        g.fill(trackX0, trackY, trackX1, trackY + 4, 0xAA2B2042);
        int fillEnd = trackX0 + (int) Math.round((trackX1 - trackX0) * clamped);
        g.fill(trackX0, trackY, fillEnd, trackY + 4, 0xFFA855F7);
        g.fill(fillEnd - 3, trackY - 3, fillEnd + 3, trackY + 7, 0xFFFFFFFF);

        sliders.add(new SliderHit(trackX0, y, trackX1, y + 20, clipped, onValue));
        return y + 26;
    }

    private int drawChoiceRow(GuiGraphicsExtractor g, int x, int y, int w, String label, String[] vals, String[] labels, String cur, boolean clipped, Consumer<String> onPick) {
        ObsidianUiFont.text(g, this.font, label, x + 4, y + 6, 0xFFE2E8F0, false);
        int rx = x + w;
        for (int i = vals.length - 1; i >= 0; i--) {
            int pw = ObsidianUiFont.width(this.font, labels[i]) + 14;
            int px0 = rx - pw;
            boolean sel = vals[i].equalsIgnoreCase(cur);
            ObsidianThemeRenderer.drawSmoothPill(g, px0, y + 2, pw, 18, sel, sel ? 0xEE7C3AED : 0xAA23173A);
            ObsidianUiFont.centered(g, this.font, labels[i], px0 + pw / 2, y + 7, sel ? 0xFFFFFFFF : 0xFFCBD5E1);
            final String val = vals[i];
            hits.add(new HitRect(px0, y + 2, rx, y + 20, clipped, () -> onPick.accept(val)));
            rx = px0 - 4;
        }
        return y + 28;
    }

    private void updateScrollFromThumb(double my) {
        int travel = Math.max(1, this.sbTrackH - this.sbThumbH);
        double rel = Math.max(0.0, Math.min(travel, my - this.sbTrackY - this.sbGrabOffset));
        float next = (float) ((rel / travel) * this.maxScrollPx);
        this.targetScrollY = next;
        this.scrollY = next;
    }

    private static boolean inside(double mx, double my, int x0, int y0, int x1, int y1) {
        return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (event != null && event.isLeftMouse()) {
            double mx = event.x();
            double my = event.y();
            if (searchX0 > 0 && mx >= searchX0 && mx <= searchX1 && my >= searchY0 && my <= searchY1) {
                this.searchFocused = true;
                return true;
            }
            this.searchFocused = false;

            if (this.maxScrollPx > 1.0f && mx >= this.sbTrackX - 3 && mx <= this.sbTrackX + 9
                    && my >= this.sbTrackY && my <= this.sbTrackY + this.sbTrackH) {
                float ratio = Math.max(0.10f, Math.min(1.0f, this.sbTrackH / (float) (this.sbTrackH + this.maxScrollPx)));
                this.sbThumbH = Math.max(20, Math.round(this.sbTrackH * ratio));
                int travel = Math.max(1, this.sbTrackH - this.sbThumbH);
                int thumbY = this.sbTrackY + Math.round((this.scrollY / this.maxScrollPx) * travel);
                this.draggingScrollbar = true;
                this.sbGrabOffset = (my >= thumbY && my <= thumbY + this.sbThumbH) ? (my - thumbY) : (this.sbThumbH * 0.5);
                updateScrollFromThumb(my);
                return true;
            }

            for (SliderHit sl : this.sliders) {
                if (sl.clipped && (my < this.clipY0 || my > this.clipY1 || mx < this.clipX0 || mx > this.clipX1)) continue;
                if (sl.contains(mx, my)) {
                    this.activeSlider = sl;
                    double r = Math.max(0.0, Math.min(1.0, (mx - sl.x0) / Math.max(1, sl.x1 - sl.x0)));
                    sl.onValue.accept(r);
                    return true;
                }
            }
            for (int i = this.hits.size() - 1; i >= 0; i--) {
                HitRect h = this.hits.get(i);
                if (h.clipped && (my < this.clipY0 || my > this.clipY1 || mx < this.clipX0 || mx > this.clipX1)) continue;
                if (h.contains(mx, my)) {
                    h.action.run();
                    return true;
                }
            }
        }
        return super.mouseClicked(event, doubleClick);
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dx, double dy) {
        if (this.draggingScrollbar && event != null) {
            updateScrollFromThumb(event.y());
            return true;
        }
        if (this.activeSlider != null && event != null && event.isLeftMouse()) {
            double r = Math.max(0.0, Math.min(1.0, (event.x() - activeSlider.x0) / Math.max(1, activeSlider.x1 - activeSlider.x0)));
            activeSlider.onValue.accept(r);
            return true;
        }
        return super.mouseDragged(event, dx, dy);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        this.activeSlider = null;
        this.draggingScrollbar = false;
        return super.mouseReleased(event);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if (this.maxScrollPx > 0.0f) {
            this.targetScrollY = Math.max(0.0f, Math.min(this.maxScrollPx, this.targetScrollY - (float) scrollY * 36.0f));
            return true;
        }
        return super.mouseScrolled(mx, my, scrollX, scrollY);
    }

    @Override
    public boolean charTyped(CharacterEvent event) {
        if (this.searchFocused && event != null) {
            String ch = event.codepointAsString();
            if (ch != null && !ch.isEmpty() && this.searchQuery.length() < 26) {
                char c = ch.charAt(0);
                if (!Character.isISOControl(c)) {
                    this.searchQuery += c;
                    this.selectedModId = null;
                    this.activeTab = "MODS";
                    resetScroll();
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
            if (this.searchFocused && k == InputConstants.KEY_BACKSPACE && !this.searchQuery.isEmpty()) {
                this.searchQuery = this.searchQuery.substring(0, this.searchQuery.length() - 1);
                resetScroll();
                return true;
            }
            if (k == InputConstants.KEY_ESCAPE) {
                if (this.searchFocused) {
                    this.searchFocused = false;
                    return true;
                }
                if (this.selectedModId != null) {
                    this.selectedModId = null;
                    resetScroll();
                    return true;
                }
                this.onClose();
                return true;
            }
            if (k == InputConstants.KEY_RSHIFT) {
                this.onClose();
                return true;
            }
            if (!this.searchFocused) {
                if (k == InputConstants.KEY_DOWN) { this.targetScrollY = Math.min(this.maxScrollPx, this.targetScrollY + 42.0f); return true; }
                if (k == InputConstants.KEY_UP) { this.targetScrollY = Math.max(0.0f, this.targetScrollY - 42.0f); return true; }
                if (k == InputConstants.KEY_PAGEDOWN) { this.targetScrollY = Math.min(this.maxScrollPx, this.targetScrollY + 130.0f); return true; }
                if (k == InputConstants.KEY_PAGEUP) { this.targetScrollY = Math.max(0.0f, this.targetScrollY - 130.0f); return true; }
                if (k == InputConstants.KEY_HOME) { this.targetScrollY = 0.0f; return true; }
                if (k == InputConstants.KEY_END) { this.targetScrollY = this.maxScrollPx; return true; }
            }
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void onClose() {
        ObsidianHudConfig.save();
        if (this.parent != null && this.minecraft != null) {
            this.minecraft.gui.setScreen(this.parent);
            return;
        }
        super.onClose();
    }
}
