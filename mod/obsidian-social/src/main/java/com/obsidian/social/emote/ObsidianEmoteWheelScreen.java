package com.obsidian.social.emote;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;

/**
 * Hold-B Radial Emote Wheel Overlay in liquid purple glass.
 * Holding B opens the 8-emote radial wheel around the crosshair; hovering an emote
 * and releasing B (or clicking) immediately plays the smooth emote!
 */
public class ObsidianEmoteWheelScreen extends Screen {
    private int hoveredIndex = -1;
    private boolean stopCenterHovered = false;

    public ObsidianEmoteWheelScreen() {
        super(Component.literal("Emote Obsidian"));
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }

    @Override
    public void tick() {
        super.tick();
        if (!InputConstants.isKeyDown(InputConstants.KEY_B)) {
            confirmAndClose();
        }
    }

    private void confirmAndClose() {
        if (this.hoveredIndex >= 0 && this.hoveredIndex < ObsidianEmoteController.EMOTES.size()) {
            ObsidianEmoteController.startEmote(ObsidianEmoteController.EMOTES.get(this.hoveredIndex).id);
        } else if (this.stopCenterHovered) {
            ObsidianEmoteController.stopLocalEmote(true);
        }
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.gui != null && mc.gui.screen() == this) {
            mc.gui.setScreen(null);
        }
    }

    // Minecraft 26.4 signature
    public void extractRenderState(GuiGraphicsExtractor g) {
        renderWheel(g);
        super.extractRenderState(g);
    }

    // Minecraft 26.3 fallback signature
    public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
        renderWheel(g);
        try {
            java.lang.invoke.MethodType mt = java.lang.invoke.MethodType.methodType(
                    void.class, GuiGraphicsExtractor.class, int.class, int.class, float.class);
            java.lang.invoke.MethodHandles.lookup()
                    .findSpecial(Screen.class, "extractRenderState", mt, ObsidianEmoteWheelScreen.class)
                    .invoke(this, g, mouseX, mouseY, delta);
        } catch (Throwable ignored) {
        }
    }

    private void renderWheel(GuiGraphicsExtractor g) {
        if (!InputConstants.isKeyDown(InputConstants.KEY_B)) {
            confirmAndClose();
            return;
        }

        Minecraft mc = Minecraft.getInstance();
        int mouseX = mc != null ? (int) mc.mouseHandler.getScaledXPos(mc.getWindow()) : -1;
        int mouseY = mc != null ? (int) mc.mouseHandler.getScaledYPos(mc.getWindow()) : -1;

        int cx = this.width / 2;
        int cy = this.height / 2;

        // Subtle radial focus scrim
        g.fill(0, 0, this.width, this.height, 0x3A070410);

        double dx = mouseX - cx;
        double dy = mouseY - cy;
        double dist = Math.hypot(dx, dy);

        ObsidianEmoteController.EmoteDef active = ObsidianEmoteController.getActiveLocalEmote();
        if (dist >= 28.0 && mouseX >= 0) {
            double deg = Math.toDegrees(Math.atan2(dy, dx)) + 90.0 + 22.5;
            deg = ((deg % 360.0) + 360.0) % 360.0;
            this.hoveredIndex = ((int) Math.floor(deg / 45.0)) % ObsidianEmoteController.EMOTES.size();
            this.stopCenterHovered = false;
        } else {
            this.hoveredIndex = -1;
            this.stopCenterHovered = (active != null && dist < 28.0);
        }

        // Draw subtle outer ring arc connectors
        int ringRadius = 96;
        int count = ObsidianEmoteController.EMOTES.size();
        for (int i = 0; i < count; i++) {
            ObsidianEmoteController.EmoteDef emote = ObsidianEmoteController.EMOTES.get(i);
            double angle = -Math.PI / 2.0 + (i * Math.PI * 2.0) / count;
            int slotX = cx + (int) Math.round(Math.cos(angle) * ringRadius);
            int slotY = cy + (int) Math.round(Math.sin(angle) * ringRadius);

            boolean hovered = (i == this.hoveredIndex);
            boolean playing = (active != null && active.id.equals(emote.id));

            int cardW = 90;
            int cardH = 26;
            int px = slotX - cardW / 2;
            int py = slotY - cardH / 2;

            int topCol = hovered ? 0xEE7C3AED : (playing ? 0xDC4C1D95 : 0xC4161029);
            int botCol = hovered ? 0xEE581C87 : (playing ? 0xDC2E1065 : 0xD00D081A);
            int borderCol = hovered ? (0xFF000000 | emote.accentColor) : (playing ? 0xFFD8B4FE : 0x55A855F7);
            int glowCol = hovered ? 0x44A855F7 : 0;

            ObsidianThemeRenderer.drawStadiumCapsule(g, px, py, cardW, cardH, topCol, botCol, borderCol, glowCol);

            // Accent crystal indicator dot inside capsule
            g.fill(px + 9, py + cardH / 2 - 2, px + 14, py + cardH / 2 + 3, 0xFF000000 | emote.accentColor);
            g.text(this.font, emote.label, px + 18, py + (cardH - 8) / 2, hovered ? 0xFFFFFFFF : 0xFFE2E8F0, true);
        }

        // Center Hub Capsule
        int hubW = 112;
        int hubH = 38;
        int hx = cx - hubW / 2;
        int hy = cy - hubH / 2;
        ObsidianThemeRenderer.drawStadiumCapsule(
                g, hx, hy, hubW, hubH,
                this.stopCenterHovered ? 0xDC7F1D1D : 0xDC1B1233,
                this.stopCenterHovered ? 0xDC450A0A : 0xEC0E081C,
                this.hoveredIndex >= 0 ? 0xFFE9D5FF : 0x88C084FC,
                0x369333EA
        );

        if (this.hoveredIndex >= 0) {
            ObsidianEmoteController.EmoteDef sel = ObsidianEmoteController.EMOTES.get(this.hoveredIndex);
            g.centeredText(this.font, sel.label, cx, cy - 10, 0xFFFFFFFF);
            g.pose().pushMatrix();
            g.pose().translate((float) cx, (float) (cy + 3));
            g.pose().scale(0.75f, 0.75f);
            g.centeredText(this.font, "Rilascia B per avviare", 0, 0, 0xFFD8B4FE);
            g.pose().popMatrix();
        } else if (active != null) {
            g.centeredText(this.font, "FERMA EMOTE", cx, cy - 10, 0xFFFCA5A5);
            g.pose().pushMatrix();
            g.pose().translate((float) cx, (float) (cy + 3));
            g.pose().scale(0.72f, 0.72f);
            g.centeredText(this.font, "Rilascia B al centro", 0, 0, 0xFFE2E8F0);
            g.pose().popMatrix();
        } else {
            g.centeredText(this.font, "OBSIDIAN EMOTES", cx, cy - 10, 0xFFE9D5FF);
            g.pose().pushMatrix();
            g.pose().translate((float) cx, (float) (cy + 3));
            g.pose().scale(0.72f, 0.72f);
            g.centeredText(this.font, "Muovi mouse & rilascia B", 0, 0, 0xFFCBD5E1);
            g.pose().popMatrix();
        }
    }

    @Override
    public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
        if (event != null && event.isLeftMouse()) {
            confirmAndClose();
            return true;
        }
        if (event != null && event.isRightMouse()) {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.gui != null) mc.gui.setScreen(null);
            return true;
        }
        return super.mouseClicked(event, doubleClick);
    }

    @Override
    public boolean keyPressed(KeyEvent event) {
        if (event != null && event.key() == InputConstants.KEY_ESCAPE) {
            Minecraft mc = Minecraft.getInstance();
            if (mc != null && mc.gui != null) mc.gui.setScreen(null);
            return true;
        }
        return super.keyPressed(event);
    }
}
