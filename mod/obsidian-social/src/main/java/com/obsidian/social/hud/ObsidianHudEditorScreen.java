package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Authentic Lunar Client Right-Shift HUD Layout Hub (v6.5.0).
 * - Clean centered/bottom floating hub (Obsidian logo + emerald MODS pill + OPZIONI / WAYPOINTS / RESET / FATTO)
 * - Magnetic center & widget-edge snap guides
 * - Hover outline with corner handles, label pill, and quick gear icon opening the widget's inspector
 */
public class ObsidianHudEditorScreen extends Screen {
    private record HubBtn(int x0, int y0, int x1, int y1, Runnable action) {
        boolean contains(double mx, double my) {
            return mx >= x0 && mx <= x1 && my >= y0 && my <= y1;
        }
    }

    private final Screen parent;
    private List<ObsidianHudRenderer.WidgetBounds> lastBounds = List.of();
    private final List<HubBtn> hubBtns = new ArrayList<>();
    private ObsidianHudConfig.WidgetConfig draggingWidget = null;
    private double dragOffsetX = 0.0;
    private double dragOffsetY = 0.0;
    private boolean snapXCenter = false;
    private boolean snapYCenter = false;
    private int snapEdgeX = -1;
    private int snapEdgeY = -1;

    public ObsidianHudEditorScreen() {
        this(null);
    }

    public ObsidianHudEditorScreen(Screen parent) {
        super(Component.literal("Obsidian Client HUD Editor"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        super.init();
    }

    // Minecraft 26.4 signature
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderEditor(graphics);
        super.extractRenderState(graphics);
    }

    // Minecraft 26.3 fallback signature
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderEditor(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianHudEditorScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {
        }
    }

    private void renderEditor(GuiGraphicsExtractor g) {
        this.hubBtns.clear();
        g.fill(0, 0, this.width, this.height, 0x5508090E);

        Minecraft mc = Minecraft.getInstance();
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        // Magnetic center & edge snap guides
        if (snapXCenter) g.verticalLine(this.width / 2, 0, this.height, 0xCC10B981);
        if (snapYCenter) g.horizontalLine(0, this.width, this.height / 2, 0xCC10B981);
        if (snapEdgeX >= 0) g.verticalLine(snapEdgeX, 0, this.height, 0x8838BDF8);
        if (snapEdgeY >= 0) g.horizontalLine(0, this.width, snapEdgeY, 0x8838BDF8);

        // Render live draggable HUD widgets
        this.lastBounds = ObsidianHudRenderer.renderAllWidgets(g, mc, true);

        for (ObsidianHudRenderer.WidgetBounds wb : this.lastBounds) {
            if (!wb.config.enabled) continue;
            boolean hovered = mouseX >= wb.x - 2 && mouseX <= wb.x + wb.width + 2 && mouseY >= wb.y - 12 && mouseY <= wb.y + wb.height + 2;
            boolean active = draggingWidget == wb.config;
            int borderCol = active ? 0xFF10B981 : (hovered ? 0xFFFFFFFF : 0x55CBD5E1);
            g.outline(wb.x - 1, wb.y - 1, wb.width + 2, wb.height + 2, borderCol);

            if (hovered || active) {
                // 4 corner resize markers
                g.fill(wb.x - 2, wb.y - 2, wb.x + 1, wb.y + 1, borderCol);
                g.fill(wb.x + wb.width - 1, wb.y - 2, wb.x + wb.width + 2, wb.y + 1, borderCol);
                g.fill(wb.x - 2, wb.y + wb.height - 1, wb.x + 1, wb.y + wb.height + 2, borderCol);
                g.fill(wb.x + wb.width - 1, wb.y + wb.height - 1, wb.x + wb.width + 2, wb.y + wb.height + 2, borderCol);

                // Top-left label pill & quick settings button
                int lw = this.font.width(wb.config.label) + 8;
                int py = Math.max(2, wb.y - 13);
                g.fill(wb.x - 1, py, wb.x - 1 + lw, py + 11, 0xE6101218);
                g.text(this.font, wb.config.label, wb.x + 3, py + 2, 0xFFF8FAFC, false);

                int gx0 = wb.x + lw + 1;
                int gx1 = gx0 + 13;
                g.fill(gx0, py, gx1, py + 11, 0xE610B981);
                g.centeredText(this.font, "O", (gx0 + gx1) / 2, py + 2, 0xFF04130D);
                final String targetId = wb.config.id;
                hubBtns.add(new HubBtn(gx0, py, gx1, py + 11, () ->
                        this.minecraft.gui.setScreen(new ObsidianOptionsScreen(this, "MODS", targetId))
                ));
            }
        }

        // Sleek Lunar Center Hub (compact floating card)
        int hubW = 286;
        int hubH = 74;
        int hx = (this.width - hubW) / 2;
        int hy = (this.height - hubH) / 2;
        g.fill(hx, hy, hx + hubW, hy + hubH, 0xE6101218);
        g.outline(hx, hy, hubW, hubH, 0xFF282E40);

        ObsidianThemeRenderer.renderLogoIcon(g, hx + 14, hy + 11, 14);
        g.text(this.font, "OBSIDIAN HUD", hx + 33, hy + 14, 0xFFF8FAFC, true);

        // Big emerald MODS button
        int mx0 = hx + hubW - 92;
        int my0 = hy + 9;
        boolean mHov = mouseX >= mx0 && mouseX <= mx0 + 80 && mouseY >= my0 && mouseY <= my0 + 20;
        g.fill(mx0, my0, mx0 + 80, my0 + 20, mHov ? 0xFF34D399 : 0xFF10B981);
        g.centeredText(this.font, "MODS", mx0 + 40, my0 + 6, 0xFF04130D);
        hubBtns.add(new HubBtn(mx0, my0, mx0 + 80, my0 + 20, () ->
                this.minecraft.gui.setScreen(new ObsidianOptionsScreen(this, "MODS", null))
        ));

        // 4 compact secondary action pills
        String[] labels = {"OPZIONI", "WAYPOINTS", "RESET", "FATTO"};
        int[] textCols = {0xFFE2E8F0, 0xFF38BDF8, 0xFFFBBF24, 0xFF10B981};
        Runnable[] actions = {
                () -> this.minecraft.gui.setScreen(new ObsidianOptionsScreen(this, "SETTINGS", null)),
                () -> this.minecraft.gui.setScreen(new ObsidianWaypointScreen(this)),
                ObsidianHudConfig::resetToDefaults,
                this::onClose
        };
        int gap = 5;
        int bw = (hubW - 24 - gap * 3) / 4;
        int by = hy + 38;
        for (int i = 0; i < 4; i++) {
            int bx0 = hx + 12 + i * (bw + gap);
            boolean hov = mouseX >= bx0 && mouseX <= bx0 + bw && mouseY >= by && mouseY <= by + 20;
            g.fill(bx0, by, bx0 + bw, by + 20, hov ? 0xFF262C3D : 0xFF181C27);
            g.outline(bx0, by, bw, 20, hov ? 0x55FFFFFF : 0xFF2B3142);
            g.centeredText(this.font, labels[i], bx0 + bw / 2, by + 6, textCols[i]);
            hubBtns.add(new HubBtn(bx0, by, bx0 + bw, by + 20, actions[i]));
        }

        g.centeredText(
                this.font,
                "Trascina widget  •  Rotellina = Scala  •  Click Destro = Chroma  •  ESC = Salva",
                this.width / 2,
                this.height - 16,
                0xCCCBD5E1
        );
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (event == null) return super.mouseClicked(event, doubleClick);
        double mx = event.x();
        double my = event.y();

        if (event.isLeftMouse()) {
            for (int i = this.hubBtns.size() - 1; i >= 0; i--) {
                HubBtn b = this.hubBtns.get(i);
                if (b.contains(mx, my)) {
                    b.action.run();
                    return true;
                }
            }
        }

        for (int i = this.lastBounds.size() - 1; i >= 0; i--) {
            ObsidianHudRenderer.WidgetBounds wb = this.lastBounds.get(i);
            if (!wb.config.enabled) continue;
            if (mx >= wb.x && mx <= wb.x + wb.width && my >= wb.y && my <= wb.y + wb.height) {
                if (event.isRightMouse()) {
                    wb.config.chroma = !wb.config.chroma;
                    ObsidianHudConfig.save();
                    return true;
                }
                if (event.isLeftMouse()) {
                    this.draggingWidget = wb.config;
                    this.dragOffsetX = mx - wb.x;
                    this.dragOffsetY = my - wb.y;
                    return true;
                }
            }
        }
        return false;
    }

    @Override
    public boolean mouseDragged(MouseButtonEvent event, double dx, double dy) {
        if (this.draggingWidget != null && event != null && event.isLeftMouse()) {
            double newPx = event.x() - this.dragOffsetX;
            double newPy = event.y() - this.dragOffsetY;
            this.snapEdgeX = -1;
            this.snapEdgeY = -1;

            // Widget-to-widget edge snap (<= 4px)
            for (ObsidianHudRenderer.WidgetBounds wb : this.lastBounds) {
                if (!wb.config.enabled || wb.config == this.draggingWidget) continue;
                if (Math.abs(newPx - wb.x) <= 4.0) { newPx = wb.x; this.snapEdgeX = wb.x; }
                if (Math.abs(newPy - wb.y) <= 4.0) { newPy = wb.y; this.snapEdgeY = wb.y; }
            }

            double pctX = Math.max(0.5, Math.min(94.0, (newPx / Math.max(1, this.width)) * 100.0));
            double pctY = Math.max(1.0, Math.min(92.0, (newPy / Math.max(1, this.height)) * 100.0));

            this.snapXCenter = Math.abs(pctX - 50.0) < 1.5;
            if (this.snapXCenter) pctX = 50.0;
            this.snapYCenter = Math.abs(pctY - 50.0) < 1.5;
            if (this.snapYCenter) pctY = 50.0;

            this.draggingWidget.xPercent = pctX;
            this.draggingWidget.yPercent = pctY;
            return true;
        }
        return super.mouseDragged(event, dx, dy);
    }

    @Override
    public boolean mouseReleased(MouseButtonEvent event) {
        if (this.draggingWidget != null) {
            this.draggingWidget = null;
            this.snapXCenter = false;
            this.snapYCenter = false;
            this.snapEdgeX = -1;
            this.snapEdgeY = -1;
            ObsidianHudConfig.save();
            return true;
        }
        return super.mouseReleased(event);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        for (int i = this.lastBounds.size() - 1; i >= 0; i--) {
            ObsidianHudRenderer.WidgetBounds wb = this.lastBounds.get(i);
            if (!wb.config.enabled) continue;
            if (mx >= wb.x && mx <= wb.x + wb.width && my >= wb.y && my <= wb.y + wb.height) {
                double delta = scrollY > 0 ? 0.08 : -0.08;
                wb.config.scale = Math.max(0.5, Math.min(2.5, wb.config.scale + delta));
                ObsidianHudConfig.save();
                return true;
            }
        }
        return super.mouseScrolled(mx, my, scrollX, scrollY);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event != null && event.key() == InputConstants.KEY_RSHIFT) {
            this.onClose();
            return true;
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
