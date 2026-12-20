package com.obsidian.social.hud;

import com.mojang.blaze3d.platform.InputConstants;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.List;

public class ObsidianHudEditorScreen extends Screen {
    private final Screen parent;
    private List<ObsidianHudRenderer.WidgetBounds> lastBounds = List.of();
    private ObsidianHudConfig.WidgetConfig draggingWidget = null;
    private double dragOffsetX = 0.0;
    private double dragOffsetY = 0.0;
    private boolean snapXCenter = false;
    private boolean snapYCenter = false;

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

        // Top action buttons
        int topY = 12;
        this.addRenderableWidget(
                Button.builder(Component.literal("Salva & Chiudi"), btn -> this.onClose())
                        .bounds(this.width / 2 - 115, topY, 110, 20)
                        .build()
        );
        this.addRenderableWidget(
                Button.builder(Component.literal("Reset HUD"), btn -> ObsidianHudConfig.resetToDefaults())
                        .bounds(this.width / 2 + 5, topY, 90, 20)
                        .build()
        );

        // Quick-toggle bar at the bottom for every HUD widget
        List<ObsidianHudConfig.WidgetConfig> all = ObsidianHudConfig.getAllWidgets();
        int btnW = 74;
        int gap = 4;
        int cols = Math.max(1, Math.min(all.size(), (this.width - 24) / (btnW + gap)));
        int rows = (int) Math.ceil(all.size() / (double) cols);
        int baseY = this.height - rows * 20 - 10;

        for (int i = 0; i < all.size(); i++) {
            ObsidianHudConfig.WidgetConfig w = all.get(i);
            int row = i / cols;
            int col = i % cols;
            int itemsInRow = Math.min(cols, all.size() - row * cols);
            int rowStartX = (this.width - (itemsInRow * btnW + (itemsInRow - 1) * gap)) / 2;
            int bx = rowStartX + col * (btnW + gap);
            int by = baseY + row * 20;

            this.addRenderableWidget(
                    Button.builder(buildToggleLabel(w), btn -> {
                        w.enabled = !w.enabled;
                        btn.setMessage(buildToggleLabel(w));
                        ObsidianHudConfig.save();
                    }).bounds(bx, by, btnW, 18).build()
            );
        }
    }

    private static Component buildToggleLabel(ObsidianHudConfig.WidgetConfig w) {
        return Component.literal((w.enabled ? "[ON] " : "[OFF] ") + w.label)
                .withColor(w.enabled ? 0xD8B4FE : 0x94A3B8);
    }

    // Minecraft 26.4 Screen signature
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderEditor(graphics);
        super.extractRenderState(graphics);
    }

    // Minecraft 26.3 Screen signature fallback (invokes super via MethodHandles so 26.4 javac compiles cleanly)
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

    private void renderEditor(GuiGraphicsExtractor graphics) {
        // Subtle dark overlay
        graphics.fill(0, 0, this.width, this.height, 0x66090A0F);

        Minecraft mc = Minecraft.getInstance();
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        // Magnetic center snap guidelines
        if (snapXCenter) {
            graphics.verticalLine(this.width / 2, 0, this.height, 0xAA06B6D4);
        }
        if (snapYCenter) {
            graphics.horizontalLine(0, this.width, this.height / 2, 0xAA7C3AED);
        }

        // Render active HUD widgets in preview mode
        this.lastBounds = ObsidianHudRenderer.renderAllWidgets(graphics, mc, true);

        // Draw selection/hover outlines
        for (ObsidianHudRenderer.WidgetBounds wb : this.lastBounds) {
            if (!wb.config.enabled) continue;
            boolean hovered = mouseX >= wb.x && mouseX <= wb.x + wb.width && mouseY >= wb.y && mouseY <= wb.y + wb.height;
            boolean active = draggingWidget == wb.config;
            int boxCol = active ? 0xFF22D3EE : hovered ? 0xFFA855F7 : 0x55FFFFFF;
            graphics.outline(wb.x - 1, wb.y - 1, wb.width + 2, wb.height + 2, boxCol);
        }

        graphics.centeredText(
                this.font,
                "Trascina i widget • Rotellina = Scala (0.5x–2.5x) • Click Destro = Chroma • ESC = Salva",
                this.width / 2,
                38,
                0xFFE2E8F0
        );
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (super.mouseClicked(event, doubleClick)) return true;

        double mx = event.x();
        double my = event.y();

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
        if (this.draggingWidget != null && event.isLeftMouse()) {
            double newPx = event.x() - this.dragOffsetX;
            double newPy = event.y() - this.dragOffsetY;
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
        if (event.key() == InputConstants.KEY_RSHIFT) { // Right Shift closes editor too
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
