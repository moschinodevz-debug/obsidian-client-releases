package com.obsidian.social.hud;

import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;

/**
 * In-game Obsidian Options hub.
 *
 * <p>Opened from the title screen ("OBSIDIAN OPTIONS") and from the ESC pause menu.
 * Every switch writes straight into {@code config/obsidian/lunar-client-config.json}
 * so the launcher's Mods page and the in-game UI always stay in sync.</p>
 */
public class ObsidianOptionsScreen extends Screen {

    private record Toggle(String modId, String settingKey, String label, BooleanSupplier state) {}

    private final Screen parent;
    private final List<Toggle> toggles = new ArrayList<>();

    public ObsidianOptionsScreen(Screen parent) {
        super(Component.literal("Obsidian Options"));
        this.parent = parent;
    }

    @Override
    protected void init() {
        super.init();
        this.toggles.clear();

        // Interfaccia
        this.toggles.add(new Toggle("obsidian-dynamic-island", null,
                "Dynamic Island", ObsidianHudConfig::isDynamicIslandEnabled));
        this.toggles.add(new Toggle("minimap-xaero", null,
                "Minimappa", () -> ObsidianHudConfig.isEnabled("minimap-xaero")));
        this.toggles.add(new Toggle("liquid-glass-chat", null,
                "Chat Compatta", ObsidianHudConfig::isLiquidGlassChatEnabled));
        this.toggles.add(new Toggle("liquid-glass-chat", "compact",
                "Chat su una riga", ObsidianHudConfig::isChatCompactRaw));
        this.toggles.add(new Toggle("liquid-glass-tablist", null,
                "Tab List Glass", ObsidianHudConfig::isLiquidGlassTabListEnabled));
        this.toggles.add(new Toggle("kawase-blur-ui", null,
                "Blur UI (Kawase)", ObsidianHudConfig::isKawaseBlurEnabled));

        // Armature & cosmetici
        this.toggles.add(new Toggle("epic-3d-armor", null,
                "Armature 3D", ObsidianHudConfig::isEpicArmorSculpted3D));
        this.toggles.add(new Toggle("epic-3d-armor", "glowingTrims",
                "Trim Luminescenti", ObsidianHudConfig::isEpicArmorGlowingTrimsRaw));
        this.toggles.add(new Toggle("sword-3d-slash", null,
                "Sword 3D Slash", ObsidianHudConfig::isSword3dSlashEnabled));
        this.toggles.add(new Toggle("enhanced-enchant-glint", null,
                "Glint Incantamento", ObsidianHudConfig::isEnhancedEnchantGlintEnabled));
        this.toggles.add(new Toggle("reactive-auras", null,
                "Aura Reattive", ObsidianHudConfig::isReactiveAurasEnabled));

        // Tooltip & input
        this.toggles.add(new Toggle("holographic-tooltips", null,
                "Tooltip Olografici", ObsidianHudConfig::isHolographicTooltipsEnabled));
        this.toggles.add(new Toggle("freelook-360", null,
                "Freelook 360", ObsidianHudConfig::isFreelookEnabled));
        this.toggles.add(new Toggle("smooth-zoom", null,
                "Smooth Zoom", ObsidianHudConfig::isSmoothZoomEnabled));
        this.toggles.add(new Toggle("food-material-hud", null,
                "Saturazione Oro & Info Cibo", ObsidianHudConfig::isFoodMaterialHudEnabled));

        int cols = this.width >= 560 ? 3 : 2;
        int gap = 8;
        int btnW = Math.min(190, (this.width - 48 - (cols - 1) * gap) / cols);
        int rows = (this.toggles.size() + cols - 1) / cols;
        int startY = this.height < 300 ? 54 : 60;
        int rowH = this.height < 300 ? 18 : 20;
        int rowGap = this.height < 300 ? 3 : 4;

        for (int i = 0; i < this.toggles.size(); i++) {
            Toggle t = this.toggles.get(i);
            int row = i / cols;
            int col = i % cols;
            int itemsInRow = Math.min(cols, this.toggles.size() - row * cols);
            int rowStartX = (this.width - (itemsInRow * btnW + (itemsInRow - 1) * gap)) / 2;
            int bx = rowStartX + col * (btnW + gap);
            int by = startY + row * (rowH + rowGap);

            this.addRenderableWidget(
                    Button.builder(buildLabel(t), btn -> {
                        boolean next = !t.state().getAsBoolean();
                        if ("epic-3d-armor".equals(t.modId()) && t.settingKey() == null) {
                            ObsidianHudConfig.setModValue("epic-3d-armor", null, next);
                            ObsidianHudConfig.setModValue("epic-3d-armor", "sculpted3D", next);
                        } else {
                            ObsidianHudConfig.setModValue(t.modId(), t.settingKey(), next);
                        }
                        btn.setMessage(buildLabel(t));
                    }).bounds(bx, by, btnW, rowH).build()
            );
        }

        int bottomY = Math.max(startY + rows * (rowH + 4) + 10, this.height - 34);
        bottomY = Math.min(bottomY, this.height - 26);

        this.addRenderableWidget(
                Button.builder(Component.literal("HUD EDITOR").withColor(0xC084FC),
                                btn -> this.minecraft.gui.setScreen(new ObsidianHudEditorScreen(this)))
                        .bounds(this.width / 2 - 158, bottomY, 150, 20)
                        .build()
        );
        this.addRenderableWidget(
                Button.builder(Component.literal("SALVA & CHIUDI").withColor(0x6EE7B7),
                                btn -> this.onClose())
                        .bounds(this.width / 2 + 8, bottomY, 150, 20)
                        .build()
        );
    }

    private static Component buildLabel(Toggle t) {
        boolean on = t.state().getAsBoolean();
        return Component.literal((on ? "ON  " : "OFF ") + t.label())
                .withColor(on ? 0xD8B4FE : 0x94A3B8);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics) {
        renderOptions(graphics);
        super.extractRenderState(graphics);
    }

    // Minecraft 26.3 Screen signature fallback
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        renderOptions(graphics);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianOptionsScreen.class)
                    .invoke(this, graphics, mouseX, mouseY, delta);
        } catch (Throwable ignored) {
        }
    }

    private void renderOptions(GuiGraphicsExtractor g) {
        g.fill(0, 0, this.width, this.height, 0xCC080A12);

        int px = 14;
        int py = 12;
        int pw = this.width - 28;
        int ph = this.height - 24;
        ObsidianThemeRenderer.drawSmoothGlassPanel(g, px, py, pw, ph, 0xE60B071A);

        ObsidianThemeRenderer.renderLogoIcon(g, px + 14, py + 10, 12);
        g.text(this.font, "OBSIDIAN OPTIONS", px + 32, py + 12, 0xFFE9D5FF, true);
        g.text(this.font, "Configura mod, cosmetici e HUD • Esc per chiudere",
                px + 32, py + 25, 0xFF94A3B8, false);
        g.fill(px + 14, py + 40, px + pw - 14, py + 41, 0x55A855F7);

        String footer = "Obsidian Client v" + net.fabricmc.loader.api.FabricLoader.getInstance()
                .getModContainer("obsidian_social")
                .map(c -> c.getMetadata().getVersion().getFriendlyString())
                .orElse("5.0.10");
        g.text(this.font, footer, px + 14, py + ph - 16, 0x8094A3B8, false);
        String hint = "Le modifiche si applicano subito";
        g.text(this.font, hint, px + pw - 14 - this.font.width(hint), py + ph - 16, 0x8094A3B8, false);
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
