package com.obsidian.social.emote;

import com.mojang.blaze3d.platform.InputConstants;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.KeyEvent;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;

import java.util.List;

/**
 * Modern anti-aliased Hold-B Radial Emote Wheel in Lunar/Obsidian frosted liquid glass.
 * Displays the user's 8 customized emote slots from the 30-emote catalog with smooth SDF ring,
 * rotated glowing highlight wedge, crisp 64x64 icons, center preview hub, and 1-8 quick keys.
 */
public class ObsidianEmoteWheelScreen extends Screen {
    private int hoveredIndex = -1;
    private boolean stopCenterHovered = false;
    private final long openedAtMs = System.currentTimeMillis();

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
        List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();
        if (this.hoveredIndex >= 0 && this.hoveredIndex < wheel.size()) {
            ObsidianEmoteController.startEmote(wheel.get(this.hoveredIndex).id);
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

        // Smooth ease-out spring pop-in over 140ms
        float openProg = Math.min(1.0f, (System.currentTimeMillis() - openedAtMs) / 140.0f);
        float ease = 1.0f - (float) Math.pow(1.0f - openProg, 3.0);
        float wheelScale = 0.84f + ease * 0.16f;
        int scrimAlpha = Math.round(ease * 0x4E);
        g.fill(0, 0, this.width, this.height, (scrimAlpha << 24) | 0x06030E);

        List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();
        int count = Math.max(1, wheel.size());
        ObsidianEmoteController.EmoteDef active = ObsidianEmoteController.getActiveLocalEmote();

        double dx = mouseX - cx;
        double dy = mouseY - cy;
        double dist = Math.hypot(dx, dy);
        double deadzone = 42.0;

        if (dist >= deadzone && mouseX >= 0) {
            double deg = Math.toDegrees(Math.atan2(dy, dx)) + 90.0 + (180.0 / count);
            deg = ((deg % 360.0) + 360.0) % 360.0;
            this.hoveredIndex = ((int) Math.floor(deg / (360.0 / count))) % count;
            this.stopCenterHovered = false;
        } else {
            this.hoveredIndex = -1;
            this.stopCenterHovered = (active != null && dist < deadzone);
        }

        int wheelSize = 264;
        int halfWheel = wheelSize / 2;
        int hubSize = 98;
        int halfHub = hubSize / 2;

        g.pose().pushMatrix();
        g.pose().translate((float) cx, (float) cy);
        g.pose().scale(wheelScale, wheelScale);

        // 1. Modern smooth SDF anti-aliased frosted ring backdrop
        g.blit(GuiPipeline.TEXTURED, ObsidianThemeRenderer.TEX_WHEEL_RING,
                -halfWheel, -halfWheel, 0f, 0f,
                wheelSize, wheelSize, 512, 512, 512, 512, 0xF5FFFFFF);

        // 2. Rotated illuminated sector highlight wedge for hovered emote
        if (this.hoveredIndex >= 0 && this.hoveredIndex < count) {
            ObsidianEmoteController.EmoteDef hDef = wheel.get(this.hoveredIndex);
            float sectorAng = (float) ((this.hoveredIndex * Math.PI * 2.0) / count);
            g.pose().pushMatrix();
            g.pose().rotate(sectorAng);
            g.blit(GuiPipeline.TEXTURED, ObsidianThemeRenderer.TEX_WHEEL_WEDGE,
                    -halfWheel, -halfWheel, 0f, 0f,
                    wheelSize, wheelSize, 512, 512, 512, 512, 0xFF000000 | hDef.accentColor);
            g.pose().popMatrix();
        }

        // 3. Draw each of the 8 Emote Slots (icon + crisp compact title + slot index 1..8)
        int iconRingR = 88;
        for (int i = 0; i < count; i++) {
            ObsidianEmoteController.EmoteDef emote = wheel.get(i);
            double ang = -Math.PI / 2.0 + (i * Math.PI * 2.0) / count;
            int sx = (int) Math.round(Math.cos(ang) * iconRingR);
            int sy = (int) Math.round(Math.sin(ang) * iconRingR);

            boolean hovered = (i == this.hoveredIndex);
            boolean playing = (active != null && active.id.equals(emote.id));

            int iconSize = hovered ? 22 : 18;
            int iconYOff = -10;
            int iconColor = hovered ? 0xFFFFFFFF : (playing ? (0xFF000000 | emote.accentColor) : (0xE8000000 | emote.accentColor));

            Identifier tex = ObsidianThemeRenderer.emoteIcon(emote.iconKey);
            g.blit(GuiPipeline.TEXTURED, tex,
                    sx - iconSize / 2, sy + iconYOff - iconSize / 2,
                    0f, 0f, iconSize, iconSize, 64, 64, 64, 64, iconColor);

            // Compact emote label below icon
            g.pose().pushMatrix();
            g.pose().translate((float) sx, (float) (sy + 6));
            float textScale = hovered ? 0.72f : 0.64f;
            g.pose().scale(textScale, textScale);
            g.centeredText(this.font, emote.label, 0, 0, hovered ? 0xFFFFFFFF : (playing ? 0xFFE9D5FF : 0xFFCBD5E1));
            g.pose().popMatrix();
        }

        // 4. Center frosted circular hub with preview info
        int hubTint = this.stopCenterHovered ? 0xFFEF4444 : (this.hoveredIndex >= 0 ? (0xFF000000 | wheel.get(this.hoveredIndex).accentColor) : 0xFFF3E8FF);
        g.blit(GuiPipeline.TEXTURED, ObsidianThemeRenderer.TEX_WHEEL_HUB,
                -halfHub, -halfHub, 0f, 0f,
                hubSize, hubSize, 256, 256, 256, 256, hubTint);

        if (this.hoveredIndex >= 0 && this.hoveredIndex < count) {
            ObsidianEmoteController.EmoteDef sel = wheel.get(this.hoveredIndex);
            Identifier selTex = ObsidianThemeRenderer.emoteIcon(sel.iconKey);
            g.blit(GuiPipeline.TEXTURED, selTex, -11, -30, 0f, 0f, 22, 22, 64, 64, 64, 64, 0xFF000000 | sel.accentColor);

            g.pose().pushMatrix();
            g.pose().translate(0f, -2f);
            g.pose().scale(0.86f, 0.86f);
            g.centeredText(this.font, sel.label, 0, 0, 0xFFFFFFFF);
            g.pose().popMatrix();

            g.pose().pushMatrix();
            g.pose().translate(0f, 12f);
            g.pose().scale(0.60f, 0.60f);
            g.centeredText(this.font, "Slot " + (this.hoveredIndex + 1) + " • Rilascia B", 0, 0, 0xFFE9D5FF);
            g.pose().popMatrix();
        } else if (active != null) {
            Identifier stopTex = ObsidianThemeRenderer.emoteIcon("stop");
            g.blit(GuiPipeline.TEXTURED, stopTex, -10, -28, 0f, 0f, 20, 20, 64, 64, 64, 64, 0xFFFCA5A5);

            g.pose().pushMatrix();
            g.pose().translate(0f, -1f);
            g.pose().scale(0.76f, 0.76f);
            g.centeredText(this.font, "FERMA EMOTE", 0, 0, 0xFFFECACA);
            g.pose().popMatrix();

            g.pose().pushMatrix();
            g.pose().translate(0f, 11f);
            g.pose().scale(0.58f, 0.58f);
            g.centeredText(this.font, active.label, 0, 0, 0xFFE2E8F0);
            g.pose().popMatrix();
        } else {
            Identifier starTex = ObsidianThemeRenderer.emoteIcon("star");
            g.blit(GuiPipeline.TEXTURED, starTex, -9, -29, 0f, 0f, 18, 18, 64, 64, 64, 64, 0xFFD8B4FE);

            g.pose().pushMatrix();
            g.pose().translate(0f, -3f);
            g.pose().scale(0.75f, 0.75f);
            g.centeredText(this.font, "EMOTE WHEEL", 0, 0, 0xFFF3E8FF);
            g.pose().popMatrix();

            g.pose().pushMatrix();
            g.pose().translate(0f, 9f);
            g.pose().scale(0.56f, 0.56f);
            String pack = ObsidianSocialClient.getLocalAnimationPack();
            String packInfo = (pack != null && !"default".equalsIgnoreCase(pack)) ? "Pack: " + pack.toUpperCase() : "Tasti 1-8 o Mouse";
            g.centeredText(this.font, packInfo, 0, 0, 0xFFCBD5E1);
            g.pose().popMatrix();
        }

        g.pose().popMatrix();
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
        if (event != null) {
            int k = event.key();
            if (k == InputConstants.KEY_ESCAPE) {
                Minecraft mc = Minecraft.getInstance();
                if (mc != null && mc.gui != null) mc.gui.setScreen(null);
                return true;
            }
            // Instant 1..8 quick select while Emote Wheel is open
            int numIdx = k - InputConstants.KEY_1;
            if (numIdx >= 0 && numIdx < 8) {
                List<ObsidianEmoteController.EmoteDef> wheel = ObsidianEmoteController.getWheelEmotes();
                if (numIdx < wheel.size()) {
                    this.hoveredIndex = numIdx;
                    confirmAndClose();
                    return true;
                }
            }
        }
        return super.keyPressed(event);
    }
}
