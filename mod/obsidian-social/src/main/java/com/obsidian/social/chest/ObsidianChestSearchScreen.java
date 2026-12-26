package com.obsidian.social.chest;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

import java.util.List;

/**
 * Sleek Obsidian Glass overlay to search any item across locally indexed chests (Key G).
 * Clicking an entry or pressing Enter highlights every matching chest through walls!
 */
public class ObsidianChestSearchScreen extends Screen {
    private EditBox searchBox;
    private int scrollOffset = 0;
    private List<ObsidianChestSearchManager.ItemSummary> results = List.of();

    public ObsidianChestSearchScreen() {
        super(Component.literal("Cerca Item nelle Casse"));
    }

    @Override
    protected void init() {
        super.init();
        int px = Math.max(16, (this.width - 380) / 2);
        int pw = Math.min(380, this.width - 32);
        int py = 24;

        this.searchBox = new EditBox(this.font, px + 14, py + 36, pw - 28, 20, Component.literal("Cerca"));
        this.searchBox.setMaxLength(48);
        this.searchBox.setHint(Component.literal("Cerca item nelle casse aperte..."));
        this.searchBox.setResponder(q -> {
            scrollOffset = 0;
            refreshResults();
        });
        this.addRenderableWidget(this.searchBox);
        this.setFocused(this.searchBox);
        this.searchBox.setFocused(true);

        if (ObsidianChestSearchManager.hasActiveHighlights()) {
            this.addRenderableWidget(
                    Button.builder(Component.literal("Cancella Highlight").withColor(0xFDA4AF), btn -> {
                        ObsidianChestSearchManager.clearHighlights();
                        this.onClose();
                    }).bounds(px + 14, this.height - 46, 118, 18).build()
            );
        }

        this.addRenderableWidget(
                Button.builder(Component.literal("Chiudi"), btn -> this.onClose())
                        .bounds(px + pw - 74, this.height - 46, 60, 18)
                        .build()
        );

        refreshResults();
    }

    private void refreshResults() {
        String q = searchBox != null ? searchBox.getValue() : "";
        results = ObsidianChestSearchManager.listAllIndexedItems(Minecraft.getInstance(), q);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderOverlay(graphics);
        super.extractRenderState(graphics);
    }

    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderOverlay(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianChestSearchScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {}
    }

    private void renderOverlay(GuiGraphicsExtractor g) {
        g.fill(0, 0, this.width, this.height, 0xCC07090F);
        int px = Math.max(16, (this.width - 380) / 2);
        int pw = Math.min(380, this.width - 32);
        int py = 24;
        int ph = this.height - 48;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, pw, ph, 0xEA0D101B);

        g.text(this.font, "CERCA ITEM NELLE CASSE", px + 14, py + 12, 0xFFFBBF24, true);
        int count = ObsidianChestSearchManager.getIndexedContainerCount(this.minecraft);
        String badge = count + (count == 1 ? " cassa" : " casse");
        g.text(this.font, badge, px + pw - 14 - this.font.width(badge), py + 12, 0xFF94A3B8, false);

        int listTop = py + 64;
        int rowH = 24;
        int listBottom = this.height - 54;
        int maxRows = Math.max(1, (listBottom - listTop) / rowH);
        scrollOffset = Math.max(0, Math.min(scrollOffset, Math.max(0, results.size() - maxRows)));

        if (results.isEmpty()) {
            String msg = count == 0
                    ? "Apri almeno una cassa per indicizzarla localmente!"
                    : "Nessun item trovato per questa ricerca.";
            g.centeredText(this.font, msg, px + pw / 2, listTop + 26, 0xFF94A3B8);
            g.centeredText(this.font, "Tip: passa sopra un item in inventario + [G]", px + pw / 2, listTop + 42, 0xFF64748B);
        } else {
            Minecraft mc = Minecraft.getInstance();
            int mx = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
            int my = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;
            for (int i = 0; i < maxRows && (i + scrollOffset) < results.size(); i++) {
                ObsidianChestSearchManager.ItemSummary item = results.get(i + scrollOffset);
                int ry = listTop + i * rowH;
                boolean hovered = mx >= px + 14 && mx <= px + pw - 14 && my >= ry && my <= ry + 21;
                g.fill(px + 14, ry, px + pw - 14, ry + 21, hovered ? 0xCC2A1E3D : 0x88151926);
                if (hovered) {
                    g.outline(px + 14, ry, pw - 28, 21, 0xAAF59E0B);
                }
                g.fakeItem(item.iconStack(), px + 18, ry + 2);
                g.text(this.font, item.displayName(), px + 40, ry + 6, 0xFFF8FAFC, true);
                String right = "x" + item.totalCount() + "  (" + item.chestCount() + " • " + Math.round(item.nearestDist()) + "m)";
                g.text(this.font, right, px + pw - 20 - this.font.width(right), ry + 6, 0xFFFBBF24, false);
            }
        }

        String hint = "Hover su item in inventario + [G] = ricerca istantanea";
        g.text(this.font, hint, px + 14, this.height - 62, 0x8094A3B8, false);
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (super.mouseClicked(event, doubleClick)) return true;
        if (!event.isLeftMouse()) return false;
        int px = Math.max(16, (this.width - 380) / 2);
        int pw = Math.min(380, this.width - 32);
        int py = 24;
        int listTop = py + 64;
        int rowH = 24;
        int listBottom = this.height - 54;
        int maxRows = Math.max(1, (listBottom - listTop) / rowH);

        if (event.x() >= px + 14 && event.x() <= px + pw - 14 && event.y() >= listTop && event.y() <= listBottom) {
            int idx = (int) Math.floor((event.y() - listTop) / rowH) + scrollOffset;
            if (idx >= 0 && idx < results.size() && idx < scrollOffset + maxRows) {
                ObsidianChestSearchManager.ItemSummary picked = results.get(idx);
                ObsidianChestSearchManager.searchByItemId(this.minecraft, picked.itemId(), picked.displayName());
                this.onClose();
                return true;
            }
        }
        return false;
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double scrollX, double scrollY) {
        if (scrollY < 0) scrollOffset++;
        else if (scrollY > 0) scrollOffset = Math.max(0, scrollOffset - 1);
        return true;
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event.key() == InputConstants.KEY_RETURN || event.key() == InputConstants.KEY_NUMPADENTER) {
            if (!results.isEmpty()) {
                ObsidianChestSearchManager.ItemSummary first = results.get(0);
                ObsidianChestSearchManager.searchByItemId(this.minecraft, first.itemId(), first.displayName());
                this.onClose();
                return true;
            }
        }
        if (event.key() == InputConstants.KEY_G && !(this.getFocused() instanceof EditBox)) {
            this.onClose();
            return true;
        }
        return super.keyPressed(event);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
