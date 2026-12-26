package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.chest.ObsidianChestSearchScreen;
import com.obsidian.social.emote.ObsidianEmoteWheelScreen;
import com.obsidian.social.ui.ObsidianBlurController;
import com.obsidian.social.ui.ObsidianDynamicIsland;
import com.obsidian.social.ui.ObsidianThemeRenderer;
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
 * Authentic Lunar Client-style in-game Mod Menu & Options hub (v6.5.0).
 * Zero vanilla gray buttons: crisp matte-obsidian cards, category pills,
 * live search bar, emerald ATTIVA/DISATTIVA switches, and inline Per-Mod Inspector
 * with sliders, color swatches, and gameplay toggles.
 */
public class ObsidianOptionsScreen extends Screen {
    private static final Identifier ICON_SEARCH = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_search.png");
    private static final Identifier ICON_CLOSE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_close.png");

    private static final String[] HEADER_TABS = {"MODS", "SETTINGS", "WAYPOINTS", "EMOTES"};
    private static final String[] CATEGORIES = {"TUTTE", "HUD", "PVP", "VISUAL", "MONDO", "FPS"};
    private static final int[] COLOR_SWATCHES = {
            0xFFFFFF, 0x10B981, 0x06B6D4, 0xA855F7,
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

    private record HitRect(int x0, int y0, int x1, int y1, Runnable action) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private record SliderHit(int x0, int y0, int x1, int y1, Consumer<Double> onValue) {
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
    private int scrollRows = 0;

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
            this.activeTab = initialTab.toUpperCase(Locale.ROOT);
        }
        if (initialModId != null && !initialModId.isBlank()) {
            this.selectedModId = initialModId;
        }
        buildModEntries();
    }

    private void buildModEntries() {
        this.allMods.clear();
        // HUD Modules
        for (ObsidianHudConfig.WidgetConfig w : ObsidianHudConfig.getAllWidgets()) {
            final String wid = w.id;
            final String cat = ("reach-display".equals(wid) || "combo-counter".equals(wid) || "cps-counter".equals(wid) || "keystrokes".equals(wid))
                    ? "PVP" : "HUD";
            this.allMods.add(new ModEntry(
                    wid,
                    w.label,
                    cat,
                    true,
                    "Widget HUD trascinabile",
                    () -> ObsidianHudConfig.isEnabled(wid),
                    (val) -> {
                        ObsidianHudConfig.WidgetConfig cur = ObsidianHudConfig.get(wid);
                        if (cur != null) cur.enabled = val;
                        ObsidianHudConfig.setModValue(wid, null, val);
                    }
            ));
        }
        // PvP / Visual / World / FPS Modules
        addBoolMod("player-health-indicator", "Cuori sopra i Player", "PVP", "Mostra cuori/HP rimanenti sopra la testa",
                ObsidianHudConfig::isPlayerHealthIndicatorEnabled,
                (v) -> ObsidianHudConfig.setModValue("player-health-indicator", null, v));
        addBoolMod("no-hurt-cam", "No Hurt Cam", "PVP", "Riduce lo scossone danno",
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
        addBoolMod("liquid-glass-chat", "Chat Senza Sfondo", "VISUAL", "Chat pulita senza card",
                ObsidianHudConfig::isLiquidGlassChatEnabled,
                (v) -> ObsidianHudConfig.setModValue("liquid-glass-chat", null, v));
        addBoolMod("liquid-glass-tablist", "Tab List Obsidian", "VISUAL", "Ping numerico & icona client",
                ObsidianHudConfig::isLiquidGlassTabListEnabled,
                (v) -> ObsidianHudConfig.setModValue("liquid-glass-tablist", null, v));
        addBoolMod("kawase-blur-ui", "Blur UI (Menu)", "VISUAL", "Sfocatura menu di pausa",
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
        addBoolMod("combat-auto-optimizer", "Combat Turbo", "FPS", "Boost FPS in boss fight & PvP",
                ObsidianHudConfig::isCombatOptimizerEnabled,
                (v) -> ObsidianHudConfig.setModValue("combat-auto-optimizer", null, v));
    }

    private void addBoolMod(String id, String name, String cat, String desc, BooleanSupplier getter, Consumer<Boolean> setter) {
        this.allMods.add(new ModEntry(id, name, cat, false, desc, getter, setter));
    }

    @Override
    protected void init() {
        super.init();
        // No vanilla gray Buttons — all UI is drawn and hit-tested cleanly in Lunar matte style.
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderLunarMenu(graphics);
        super.extractRenderState(graphics);
    }

    // Minecraft 26.3 fallback signature
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderLunarMenu(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianOptionsScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {
        }
    }

    private void renderLunarMenu(GuiGraphicsExtractor g) {
        this.hits.clear();
        this.sliders.clear();

        ObsidianBlurController.requestFullScreenMenuBlur(g);
        g.fill(0, 0, this.width, this.height, 0x9907080D);

        Minecraft mc = Minecraft.getInstance();
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        winW = Math.min(this.width - 24, 568);
        winH = Math.min(this.height - 24, 344);
        winX = (this.width - winW) / 2;
        winY = (this.height - winH) / 2;

        // Matte Lunar Container
        g.fill(winX, winY, winX + winW, winY + winH, 0xED101218);
        g.outline(winX, winY, winW, winH, 0xFF262B3A);

        // Header bar (36px)
        g.fill(winX + 1, winY + 1, winX + winW - 1, winY + 36, 0xFF141720);
        g.horizontalLine(winX, winX + winW - 1, winY + 36, 0xFF262B3A);

        ObsidianThemeRenderer.renderLogoIcon(g, winX + 12, winY + 10, 16);
        g.text(this.font, "OBSIDIAN", winX + 34, winY + 14, 0xFFF8FAFC, true);

        // Header Navigation Tabs
        int tabX = winX + 104;
        for (String tab : HEADER_TABS) {
            int tw = this.font.width(tab) + 18;
            boolean active = tab.equals(this.activeTab);
            boolean hov = mouseX >= tabX && mouseX <= tabX + tw && mouseY >= winY + 6 && mouseY <= winY + 32;
            if (hov && !active) {
                g.fill(tabX, winY + 8, tabX + tw, winY + 29, 0x22FFFFFF);
            }
            g.centeredText(this.font, tab, tabX + tw / 2, winY + 14, active ? 0xFFFFFFFF : 0xFF94A3B8);
            if (active) {
                g.fill(tabX + 4, winY + 33, tabX + tw - 4, winY + 35, 0xFF10B981);
            }
            final String targetTab = tab;
            hits.add(new HitRect(tabX, winY + 6, tabX + tw, winY + 34, () -> {
                if ("WAYPOINTS".equals(targetTab)) {
                    this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this));
                } else if ("EMOTES".equals(targetTab)) {
                    this.minecraft.gui.setScreen(new ObsidianEmoteWheelScreen());
                } else {
                    this.activeTab = targetTab;
                    this.selectedModId = null;
                    this.scrollRows = 0;
                }
            }));
            tabX += tw + 4;
        }

        // Right Search Box + Close X
        int closeX = winX + winW - 28;
        int closeY = winY + 8;
        boolean closeHov = mouseX >= closeX && mouseX <= closeX + 20 && mouseY >= closeY && mouseY <= closeY + 20;
        g.fill(closeX, closeY, closeX + 20, closeY + 20, closeHov ? 0xFFDC2626 : 0xFF1B1F2B);
        ObsidianDynamicIsland.drawIcon(g, ICON_CLOSE, closeX + 5.0f, closeY + 5.0f, 10.0f, closeHov ? 0xFFFFFFFF : 0xFF94A3B8);
        hits.add(new HitRect(closeX, closeY, closeX + 20, closeY + 20, this::onClose));

        searchX1 = closeX - 8;
        searchX0 = Math.max(tabX + 6, searchX1 - 118);
        searchY0 = winY + 9;
        searchY1 = winY + 27;
        g.fill(searchX0, searchY0, searchX1, searchY1, this.searchFocused ? 0xFF0A0C12 : 0xFF181C26);
        g.outline(searchX0, searchY0, searchX1 - searchX0, searchY1 - searchY0,
                this.searchFocused ? 0xFF10B981 : 0xFF2B3142);
        ObsidianDynamicIsland.drawIcon(g, ICON_SEARCH, searchX0 + 5.0f, searchY0 + 4.5f, 9.0f, 0xFF64748B);
        String disp = this.searchQuery.isEmpty() ? (this.searchFocused ? "" : "Cerca...") : this.searchQuery;
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, disp, searchX1 - searchX0 - 22),
                searchX0 + 18, searchY0 + 5, this.searchQuery.isEmpty() ? 0xFF64748B : 0xFFF1F5F9, false);

        // Body Content
        int bodyTop = winY + 42;
        int bodyBot = winY + winH - 36;
        if ("SETTINGS".equals(this.activeTab)) {
            renderSettingsTab(g, bodyTop, bodyBot, mouseX, mouseY);
        } else if (this.selectedModId != null) {
            renderModInspector(g, bodyTop, bodyBot, mouseX, mouseY);
        } else {
            renderModsGrid(g, bodyTop, bodyBot, mouseX, mouseY);
        }

        // Bottom Bar
        int footY = winY + winH - 32;
        g.fill(winX + 1, footY, winX + winW - 1, winY + winH - 1, 0xFF141720);
        g.horizontalLine(winX, winX + winW - 1, footY, 0xFF262B3A);

        String ver = "Obsidian v" + FabricLoader.getInstance()
                .getModContainer("obsidian_social")
                .map(c -> c.getMetadata().getVersion().getFriendlyString())
                .orElse("6.5.0");
        g.text(this.font, ver, winX + 14, footY + 12, 0xFF64748B, false);

        int bx = winX + winW - 14;
        bx = drawFooterButton(g, bx, footY + 6, "CHIUDI", 0xFF1F2432, 0xFFE2E8F0, mouseX, mouseY, this::onClose);
        bx = drawFooterButton(g, bx - 6, footY + 6, "CASSE [G]", 0xFF1D2230, 0xFFFBBF24, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new ObsidianChestSearchScreen()));
        bx = drawFooterButton(g, bx - 6, footY + 6, "WAYPOINTS [K]", 0xFF1D2230, 0xFF38BDF8, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this)));
        drawFooterButton(g, bx - 6, footY + 6, "MODIFICA HUD", 0xFF10B981, 0xFF04130D, mouseX, mouseY,
                () -> this.minecraft.gui.setScreen(new ObsidianHudEditorScreen(this)));
    }

    private int drawFooterButton(GuiGraphicsExtractor g, int rightX, int y, String label, int bg, int fg, int mx, int my, Runnable act) {
        int bw = this.font.width(label) + 18;
        int x0 = rightX - bw;
        boolean hov = mx >= x0 && mx <= rightX && my >= y && my <= y + 20;
        int drawBg = hov ? brighten(bg, 18) : bg;
        g.fill(x0, y, rightX, y + 20, drawBg);
        g.outline(x0, y, bw, 20, hov ? 0x55FFFFFF : 0x22FFFFFF);
        g.centeredText(this.font, label, x0 + bw / 2, y + 6, fg);
        hits.add(new HitRect(x0, y, rightX, y + 20, act));
        return x0;
    }

    private void renderModsGrid(GuiGraphicsExtractor g, int topY, int botY, int mx, int my) {
        // Category pills row
        int cx = winX + 14;
        for (String cat : CATEGORIES) {
            int cw = this.font.width(cat) + 14;
            boolean active = cat.equals(this.activeCategory);
            boolean hov = mx >= cx && mx <= cx + cw && my >= topY && my <= topY + 18;
            g.fill(cx, topY, cx + cw, topY + 18, active ? 0xFF10B981 : (hov ? 0xFF222736 : 0xFF171A24));
            g.outline(cx, topY, cw, 18, active ? 0xFF34D399 : 0xFF262B3A);
            g.centeredText(this.font, cat, cx + cw / 2, topY + 5, active ? 0xFF04130D : 0xFFCBD5E1);
            final String targetCat = cat;
            hits.add(new HitRect(cx, topY, cx + cw, topY + 18, () -> {
                this.activeCategory = targetCat;
                this.scrollRows = 0;
            }));
            cx += cw + 5;
        }

        // Filter entries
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

        int gridTop = topY + 26;
        int gridH = botY - gridTop;
        int cols = winW >= 460 ? 3 : 2;
        int gap = 8;
        int cardW = (winW - 28 - gap * (cols - 1)) / cols;
        int cardH = 54;
        int visRows = Math.max(1, gridH / (cardH + gap));
        int totalRows = (list.size() + cols - 1) / cols;
        int maxScroll = Math.max(0, totalRows - visRows);
        if (this.scrollRows > maxScroll) this.scrollRows = maxScroll;
        if (this.scrollRows < 0) this.scrollRows = 0;

        int start = this.scrollRows * cols;
        int end = Math.min(list.size(), start + visRows * cols);
        for (int i = start; i < end; i++) {
            ModEntry m = list.get(i);
            int rel = i - start;
            int col = rel % cols;
            int row = rel / cols;
            int x0 = winX + 14 + col * (cardW + gap);
            int y0 = gridTop + row * (cardH + gap);
            boolean enabled = m.isEnabled.getAsBoolean();
            boolean hov = mx >= x0 && mx <= x0 + cardW && my >= y0 && my <= y0 + cardH;

            g.fill(x0, y0, x0 + cardW, y0 + cardH, hov ? 0xFF1D2130 : 0xFF161923);
            g.outline(x0, y0, cardW, cardH, enabled ? 0x6610B981 : 0xFF272C3D);

            // Title + small category/HUD pill
            g.text(this.font, ObsidianDynamicIsland.truncate(this.font, m.name, cardW - 44),
                    x0 + 9, y0 + 8, 0xFFF8FAFC, true);
            String badge = m.isHud ? "HUD" : m.category;
            int bw = this.font.width(badge) + 8;
            g.fill(x0 + cardW - bw - 8, y0 + 6, x0 + cardW - 8, y0 + 18, 0xFF222738);
            g.centeredText(this.font, badge, x0 + cardW - 8 - bw / 2, y0 + 8, 0xFF94A3B8);

            // Subtle description
            g.text(this.font, ObsidianDynamicIsland.truncate(this.font, m.description, cardW - 18),
                    x0 + 9, y0 + 20, 0xFF64748B, false);

            // Bottom split actions: ATTIVA/DISATTIVA + OPZIONI
            int btnY = y0 + 32;
            int btnH = 16;
            int halfW = (cardW - 22) / 2;
            int tX1 = x0 + 9 + halfW;
            boolean tHov = mx >= x0 + 9 && mx <= tX1 && my >= btnY && my <= btnY + btnH;
            g.fill(x0 + 9, btnY, tX1, btnY + btnH, enabled ? (tHov ? 0xFF34D399 : 0xFF10B981) : (tHov ? 0xFF31384D : 0xFF252A3A));
            g.centeredText(this.font, enabled ? "ATTIVA" : "OFF", x0 + 9 + halfW / 2, btnY + 4, enabled ? 0xFF04130D : 0xFFCBD5E1);
            hits.add(new HitRect(x0 + 9, btnY, tX1, btnY + btnH, () -> m.setEnabled.accept(!m.isEnabled.getAsBoolean())));

            int oX0 = tX1 + 4;
            int oX1 = x0 + cardW - 9;
            boolean oHov = mx >= oX0 && mx <= oX1 && my >= btnY && my <= btnY + btnH;
            g.fill(oX0, btnY, oX1, btnY + btnH, oHov ? 0xFF2B3144 : 0xFF1F2433);
            g.outline(oX0, btnY, oX1 - oX0, btnH, 0xFF32394E);
            g.centeredText(this.font, "OPZIONI", (oX0 + oX1) / 2, btnY + 4, 0xFFE2E8F0);
            hits.add(new HitRect(oX0, btnY, oX1, btnY + btnH, () -> this.selectedModId = m.id));
        }

        if (maxScroll > 0) {
            int barX = winX + winW - 8;
            g.fill(barX, gridTop, barX + 3, gridTop + gridH, 0xFF1B1F2B);
            int thumbH = Math.max(20, (gridH * visRows) / Math.max(1, totalRows));
            int thumbY = gridTop + ((gridH - thumbH) * this.scrollRows) / Math.max(1, maxScroll);
            g.fill(barX, thumbY, barX + 3, thumbY + thumbH, 0xFF10B981);
        }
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

        // Back button + Mod Title + Master Switch
        int backW = 82;
        boolean bHov = mx >= winX + 14 && mx <= winX + 14 + backW && my >= topY && my <= topY + 20;
        g.fill(winX + 14, topY, winX + 14 + backW, topY + 20, bHov ? 0xFF282E40 : 0xFF1B1F2B);
        g.outline(winX + 14, topY, backW, 20, 0xFF2E354A);
        g.centeredText(this.font, "< INDIETRO", winX + 14 + backW / 2, topY + 6, 0xFFE2E8F0);
        hits.add(new HitRect(winX + 14, topY, winX + 14 + backW, topY + 20, () -> this.selectedModId = null));

        g.text(this.font, cur.name, winX + 108, topY + 6, 0xFFFFFFFF, true);

        boolean enabled = cur.isEnabled.getAsBoolean();
        int swX1 = winX + winW - 14;
        int swX0 = swX1 - 88;
        g.fill(swX0, topY, swX1, topY + 20, enabled ? 0xFF10B981 : 0xFF252A3A);
        g.centeredText(this.font, enabled ? "ATTIVA" : "DISATTIVA", (swX0 + swX1) / 2, topY + 6, enabled ? 0xFF04130D : 0xFFCBD5E1);
        hits.add(new HitRect(swX0, topY, swX1, topY + 20, () -> cur.setEnabled.accept(!cur.isEnabled.getAsBoolean())));

        int y = topY + 32;
        int contentX = winX + 18;
        int contentW = winW - 36;
        g.fill(contentX, y - 4, contentX + contentW, botY - 6, 0xFF151822);
        g.outline(contentX, y - 4, contentW, botY - 6 - (y - 4), 0xFF262B3A);
        y += 8;

        ObsidianHudConfig.WidgetConfig w = ObsidianHudConfig.get(cur.id);
        if (w != null) {
            y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Bordo Riquadro", w.borderEnabled, mx, my,
                    () -> { w.borderEnabled = !w.borderEnabled; ObsidianHudConfig.save(); });
            y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Ombra Testo", w.textShadow, mx, my,
                    () -> { w.textShadow = !w.textShadow; ObsidianHudConfig.save(); });
            y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Modalita Chroma RGB", w.chroma, mx, my,
                    () -> { w.chroma = !w.chroma; ObsidianHudConfig.save(); });
            y = drawSliderRow(g, contentX + 12, y, contentW - 24, "Scala HUD", String.format(Locale.ROOT, "%.2fx", w.scale),
                    (w.scale - 0.5) / 2.0, (ratio) -> {
                        w.scale = Math.round((0.5 + ratio * 2.0) * 100.0) / 100.0;
                        ObsidianHudConfig.save();
                    });
            y = drawSliderRow(g, contentX + 12, y, contentW - 24, "Opacita Sfondo", Math.round(w.bgOpacity * 100.0) + "%",
                    w.bgOpacity, (ratio) -> {
                        w.bgOpacity = Math.round(ratio * 100.0) / 100.0;
                        ObsidianHudConfig.save();
                    });

            // Color swatches
            g.text(this.font, "Colore Principale", contentX + 12, y + 5, 0xFFE2E8F0, false);
            int sx = contentX + contentW - 12 - COLOR_SWATCHES.length * 22;
            for (int swCol : COLOR_SWATCHES) {
                boolean sel = (w.colorRgb & 0xFFFFFF) == swCol;
                g.fill(sx, y + 2, sx + 18, y + 18, 0xFF000000 | swCol);
                g.outline(sx - 1, y + 1, 20, 18, sel ? 0xFFFFFFFF : 0xFF2B3142);
                final int pick = swCol;
                hits.add(new HitRect(sx, y + 2, sx + 18, y + 18, () -> {
                    w.colorRgb = pick;
                    w.chroma = false;
                    ObsidianHudConfig.save();
                }));
                sx += 22;
            }
            y += 28;

            if ("minimap-xaero".equals(w.id)) {
                boolean isCircle = "circle".equalsIgnoreCase(w.minimapShape);
                y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Forma Circolare (ON = Cerchio / OFF = Quadrata)", isCircle, mx, my,
                        () -> ObsidianHudConfig.setModStringValue("minimap-xaero", "shape", isCircle ? "square" : "circle"));
                y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Blocca Nord", w.minimapLockNorth, mx, my,
                        () -> ObsidianHudConfig.setModValue("minimap-xaero", "lockNorth", !w.minimapLockNorth));
                y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Mostra Waypoints", w.minimapWaypoints, mx, my,
                        () -> ObsidianHudConfig.setModValue("minimap-xaero", "waypoints", !w.minimapWaypoints));
            }
        } else if ("player-health-indicator".equals(cur.id)) {
            String curStyle = ObsidianHudConfig.getPlayerHealthStyle();
            y = drawChoiceRow(g, contentX + 12, y, contentW - 24, "Stile Cuori",
                    new String[]{"hearts", "hp", "bar"},
                    new String[]{"10 Cuori", "20 HP", "Barra"},
                    curStyle,
                    (v) -> ObsidianHudConfig.setModStringValue("player-health-indicator", "style", v));
            y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Mostra Cuori Oro (Absorption)",
                    ObsidianHudConfig.isPlayerHealthShowAbsorption(), mx, my,
                    () -> ObsidianHudConfig.setModValue("player-health-indicator", "showAbsorption", !ObsidianHudConfig.isPlayerHealthShowAbsorption()));
            y = drawChoiceRow(g, contentX + 12, y, contentW - 24, "Posizione rispetto al Nome",
                    new String[]{"above", "below"},
                    new String[]{"Sopra", "Sotto"},
                    ObsidianHudConfig.getPlayerHealthPosition(),
                    (v) -> ObsidianHudConfig.setModStringValue("player-health-indicator", "position", v));
        } else if ("epic-3d-armor".equals(cur.id)) {
            y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Geometria 3D Scolpita",
                    ObsidianHudConfig.isEpicArmorSculpted3DRaw(), mx, my,
                    () -> ObsidianHudConfig.setModValue("epic-3d-armor", "sculpted3D", !ObsidianHudConfig.isEpicArmorSculpted3DRaw()));
            y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Trim Luminescenti",
                    ObsidianHudConfig.isEpicArmorGlowingTrimsRaw(), mx, my,
                    () -> ObsidianHudConfig.setModValue("epic-3d-armor", "glowingTrims", !ObsidianHudConfig.isEpicArmorGlowingTrimsRaw()));
        } else if ("dynamic-lights".equals(cur.id)) {
            y = drawChoiceRow(g, contentX + 12, y, contentW - 24, "Modalita Luci Dinamiche",
                    new String[]{"fastest", "fast", "fancy"},
                    new String[]{"Fastest", "Fast", "Fancy"},
                    ObsidianHudConfig.getDynamicLightsMode(),
                    (v) -> ObsidianHudConfig.setModStringValue("dynamic-lights", "mode", v));
            y = drawToggleRow(g, contentX + 12, y, contentW - 24, "Sensibile all Acqua",
                    ObsidianHudConfig.isDynamicLightsWaterSensitive(), mx, my,
                    () -> ObsidianHudConfig.setModValue("dynamic-lights", "waterSensitive", !ObsidianHudConfig.isDynamicLightsWaterSensitive()));
        } else {
            g.text(this.font, cur.description, contentX + 12, y + 6, 0xFFCBD5E1, false);
            y += 26;
            g.text(this.font, "Usa l interruttore in alto a destra per attivare o disattivare questa mod.",
                    contentX + 12, y + 6, 0xFF94A3B8, false);
        }
    }

    private void renderSettingsTab(GuiGraphicsExtractor g, int topY, int botY, int mx, int my) {
        String[][] pairs = {
                {"dynamic-island", "Dynamic Island"},
                {"kawase-menus", "Blur Menu (Kawase)"},
                {"kawase-hud", "Blur HUD (calo FPS!)"},
                {"liquid-chat", "Chat Senza Sfondo"},
                {"tablist", "Tab List Obsidian"},
                {"armor3d", "Armature 3D"},
                {"trims", "Trim Luminescenti"},
                {"slash", "Sword 3D Slash"},
                {"glint", "Glint Incantamento"},
                {"auras", "Aure Reattive"},
                {"tooltips", "Tooltip Olografici"},
                {"freelook", "Freelook 360"},
                {"zoom", "Smooth Zoom"},
                {"hearts", "Cuori sopra i Player"}
        };
        int colW = (winW - 36) / 2;
        int yLeft = topY + 6;
        int yRight = topY + 6;
        for (int i = 0; i < pairs.length; i++) {
            int x = winX + 14 + (i % 2 == 0 ? 0 : colW + 8);
            int y = i % 2 == 0 ? yLeft : yRight;
            if (y + 24 > botY) continue;
            final String key = pairs[i][0];
            boolean on = getSettingBool(key);
            drawToggleRow(g, x, y, colW, pairs[i][1], on, mx, my, () -> toggleSettingBool(key));
            if (i % 2 == 0) yLeft += 27;
            else yRight += 27;
        }
    }

    private boolean getSettingBool(String key) {
        return switch (key) {
            case "dynamic-island" -> ObsidianHudConfig.isDynamicIslandEnabled();
            case "kawase-menus" -> ObsidianHudConfig.isKawaseBlurMenus();
            case "kawase-hud" -> ObsidianHudConfig.isKawaseBlurHud();
            case "liquid-chat" -> ObsidianHudConfig.isLiquidGlassChatEnabled();
            case "tablist" -> ObsidianHudConfig.isLiquidGlassTabListEnabled();
            case "armor3d" -> ObsidianHudConfig.isEpicArmorSculpted3D();
            case "trims" -> ObsidianHudConfig.isEpicArmorGlowingTrimsRaw();
            case "slash" -> ObsidianHudConfig.isSword3dSlashEnabled();
            case "glint" -> ObsidianHudConfig.isEnhancedEnchantGlintEnabled();
            case "auras" -> ObsidianHudConfig.isReactiveAurasEnabled();
            case "tooltips" -> ObsidianHudConfig.isHolographicTooltipsEnabled();
            case "freelook" -> ObsidianHudConfig.isFreelookEnabled();
            case "zoom" -> ObsidianHudConfig.isSmoothZoomEnabled();
            case "hearts" -> ObsidianHudConfig.isPlayerHealthIndicatorEnabled();
            default -> false;
        };
    }

    private void toggleSettingBool(String key) {
        switch (key) {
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
            case "trims" -> ObsidianHudConfig.setModValue("epic-3d-armor", "glowingTrims", !ObsidianHudConfig.isEpicArmorGlowingTrimsRaw());
            case "slash" -> ObsidianHudConfig.setModValue("sword-3d-slash", null, !ObsidianHudConfig.isSword3dSlashEnabled());
            case "glint" -> ObsidianHudConfig.setModValue("enhanced-enchant-glint", null, !ObsidianHudConfig.isEnhancedEnchantGlintEnabled());
            case "auras" -> ObsidianHudConfig.setModValue("reactive-auras", null, !ObsidianHudConfig.isReactiveAurasEnabled());
            case "tooltips" -> ObsidianHudConfig.setModValue("holographic-tooltips", null, !ObsidianHudConfig.isHolographicTooltipsEnabled());
            case "freelook" -> ObsidianHudConfig.setModValue("freelook-360", null, !ObsidianHudConfig.isFreelookEnabled());
            case "zoom" -> ObsidianHudConfig.setModValue("smooth-zoom", null, !ObsidianHudConfig.isSmoothZoomEnabled());
            case "hearts" -> ObsidianHudConfig.setModValue("player-health-indicator", null, !ObsidianHudConfig.isPlayerHealthIndicatorEnabled());
            default -> {}
        }
    }

    private int drawToggleRow(GuiGraphicsExtractor g, int x, int y, int w, String label, boolean on, int mx, int my, Runnable action) {
        boolean hov = mx >= x && mx <= x + w && my >= y && my <= y + 22;
        g.fill(x, y, x + w, y + 22, hov ? 0xFF1D2230 : 0xFF181C27);
        g.outline(x, y, w, 22, 0xFF282E40);
        g.text(this.font, ObsidianDynamicIsland.truncate(this.font, label, w - 52), x + 8, y + 7, 0xFFE2E8F0, false);

        int swX1 = x + w - 8;
        int swX0 = swX1 - 30;
        g.fill(swX0, y + 5, swX1, y + 17, on ? 0xFF10B981 : 0xFF2B3142);
        int knobX = on ? (swX1 - 11) : (swX0 + 1);
        g.fill(knobX, y + 6, knobX + 10, y + 16, 0xFFFFFFFF);
        hits.add(new HitRect(x, y, x + w, y + 22, action));
        return y + 26;
    }

    private int drawSliderRow(GuiGraphicsExtractor g, int x, int y, int w, String label, String valText, double ratio, Consumer<Double> onValue) {
        double clamped = Math.max(0.0, Math.min(1.0, ratio));
        g.text(this.font, label, x, y + 6, 0xFFE2E8F0, false);
        int vw = this.font.width(valText);
        g.text(this.font, valText, x + w - vw, y + 6, 0xFF10B981, true);

        int trackX0 = x + 120;
        int trackX1 = x + w - vw - 12;
        if (trackX1 <= trackX0 + 30) trackX0 = x + 90;
        int trackY = y + 8;
        g.fill(trackX0, trackY, trackX1, trackY + 4, 0xFF272C3D);
        int fillEnd = trackX0 + (int) Math.round((trackX1 - trackX0) * clamped);
        g.fill(trackX0, trackY, fillEnd, trackY + 4, 0xFF10B981);
        g.fill(fillEnd - 3, trackY - 3, fillEnd + 3, trackY + 7, 0xFFFFFFFF);

        sliders.add(new SliderHit(trackX0, y, trackX1, y + 20, onValue));
        return y + 24;
    }

    private int drawChoiceRow(GuiGraphicsExtractor g, int x, int y, int w, String label, String[] vals, String[] labels, String cur, Consumer<String> onPick) {
        g.text(this.font, label, x, y + 6, 0xFFE2E8F0, false);
        int rx = x + w;
        for (int i = vals.length - 1; i >= 0; i--) {
            int pw = this.font.width(labels[i]) + 14;
            int px0 = rx - pw;
            boolean sel = vals[i].equalsIgnoreCase(cur);
            g.fill(px0, y + 2, rx, y + 20, sel ? 0xFF10B981 : 0xFF222738);
            g.outline(px0, y + 2, pw, 18, sel ? 0xFF34D399 : 0xFF32394E);
            g.centeredText(this.font, labels[i], px0 + pw / 2, y + 7, sel ? 0xFF04130D : 0xFFCBD5E1);
            final String val = vals[i];
            hits.add(new HitRect(px0, y + 2, rx, y + 20, () -> onPick.accept(val)));
            rx = px0 - 4;
        }
        return y + 26;
    }

    private static int brighten(int argb, int amt) {
        int a = (argb >>> 24) & 0xFF;
        int r = Math.min(255, ((argb >> 16) & 0xFF) + amt);
        int g = Math.min(255, ((argb >> 8) & 0xFF) + amt);
        int b = Math.min(255, (argb & 0xFF) + amt);
        return (a << 24) | (r << 16) | (g << 8) | b;
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (event != null && event.isLeftMouse()) {
            double mx = event.x();
            double my = event.y();
            if (mx >= searchX0 && mx <= searchX1 && my >= searchY0 && my <= searchY1) {
                this.searchFocused = true;
                return true;
            }
            this.searchFocused = false;
            for (SliderHit sl : this.sliders) {
                if (sl.contains(mx, my)) {
                    this.activeSlider = sl;
                    double r = Math.max(0.0, Math.min(1.0, (mx - sl.x0) / Math.max(1, sl.x1 - sl.x0)));
                    sl.onValue.accept(r);
                    return true;
                }
            }
            for (int i = this.hits.size() - 1; i >= 0; i--) {
                HitRect h = this.hits.get(i);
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
        return super.mouseReleased(event);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if ("MODS".equals(this.activeTab) && this.selectedModId == null) {
            this.scrollRows += scrollY > 0 ? -1 : 1;
            if (this.scrollRows < 0) this.scrollRows = 0;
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
                    this.scrollRows = 0;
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
                this.scrollRows = 0;
                return true;
            }
            if (k == InputConstants.KEY_RSHIFT) {
                this.onClose();
                return true;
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
