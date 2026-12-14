package com.obsidian.social.mixin;

import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianBlurController;
import com.obsidian.social.ui.ObsidianChatController;
import com.obsidian.social.ui.ObsidianThemeRenderer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.ChatComponent;
import net.minecraft.client.multiplayer.chat.GuiMessage;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

import java.util.ArrayList;
import java.util.List;

@Mixin(value = ChatComponent.class, remap = false)
public abstract class ChatComponentMixin {

    @Shadow(remap = false)
    @Final
    private Minecraft minecraft;

    @Shadow(remap = false)
    @Final
    private List<GuiMessage.Line> trimmedMessages;

    @Shadow(remap = false)
    private int chatScrollbarPos;

    @Shadow(remap = false)
    public abstract int getLinesPerPage();

    @Shadow(remap = false)
    private double getScale() { return 1.0; }

    @Shadow(remap = false)
    private int getWidth() { return 320; }

    @Inject(method = "addMessageToDisplayQueue", at = @At("HEAD"), remap = false)
    private void obsidian$trackChatArrival(GuiMessage msg, CallbackInfo ci) {
        ObsidianChatController.registerMessage(msg);
    }

    @Inject(
            method = "extractRenderState(Lnet/minecraft/client/gui/GuiGraphicsExtractor;Lnet/minecraft/client/gui/Font;ILnet/minecraft/client/gui/components/ChatComponent$DisplayMode;Z)V",
            at = @At("HEAD"),
            cancellable = true,
            remap = false
    )
    private void obsidian$renderLiquidGlassChat(
            GuiGraphicsExtractor g,
            Font font,
            int guiTicks,
            ChatComponent.DisplayMode displayMode,
            boolean focused,
            CallbackInfo ci
    ) {
        if (!ObsidianHudConfig.isLiquidGlassChatEnabled()) return;
        if (g == null || font == null || this.trimmedMessages == null) return;

        boolean isOpen = (displayMode != null && displayMode.foreground) || focused;
        if (isOpen) {
            ObsidianChatController.clearHitboxes();
        }
        if (this.trimmedMessages.isEmpty()) {
            ci.cancel();
            return;
        }

        float scale = (float) Math.max(0.5, this.getScale());
        int linesPerPage = Math.max(1, this.getLinesPerPage());
        int totalTrimmed = this.trimmedMessages.size();
        int maxIdx = Math.min(totalTrimmed - this.chatScrollbarPos, linesPerPage);
        if (maxIdx <= 0) {
            ci.cancel();
            return;
        }

        // Collect visible lines bottom-to-top, grouped by parent GuiMessage into Liquid Glass cards
        record VisibleGroup(GuiMessage parent, ObsidianChatController.MsgMeta meta, List<GuiMessage.Line> lines, float alpha) {}
        List<VisibleGroup> groups = new ArrayList<>();
        long now = System.currentTimeMillis();

        for (int i = 0; i < maxIdx; i++) {
            int idx = i + this.chatScrollbarPos;
            if (idx < 0 || idx >= totalTrimmed) continue;
            GuiMessage.Line line = this.trimmedMessages.get(idx);
            float alpha = 1.0f;
            if (!isOpen) {
                int ageTicks = guiTicks - line.addedTime();
                if (ageTicks >= 200) continue;
                double fade = 1.0 - (ageTicks / 200.0);
                alpha = (float) Math.max(0.0, Math.min(1.0, fade * 10.0));
                alpha = alpha * alpha;
            }
            if (alpha <= 0.04f) continue;

            GuiMessage parent = line.parent();
            if (!groups.isEmpty() && groups.get(groups.size() - 1).parent() == parent) {
                groups.get(groups.size() - 1).lines().add(0, line);
            } else {
                List<GuiMessage.Line> gLines = new ArrayList<>();
                gLines.add(line);
                groups.add(new VisibleGroup(parent, ObsidianChatController.getOrCreateMeta(parent), gLines, alpha));
            }
        }

        if (groups.isEmpty()) {
            ci.cancel();
            return;
        }

        int lineStep = 10;
        int chatWidth = Math.max(180, Math.round(this.getWidth() / scale));
        int baseBottomY = Math.round((g.guiHeight() - 42) / scale);
        int cursorY = baseBottomY;
        boolean showTs = ObsidianHudConfig.isChatTimestamps();
        boolean highlightMention = ObsidianHudConfig.isChatHighlightMentions();
        boolean slideAnim = ObsidianHudConfig.isChatSlideAnimation();

        // Compute overall bounding box for a single crisp localized Kawase blur pass
        int totalH = 0;
        for (VisibleGroup vg : groups) {
            totalH += vg.lines().size() * lineStep + 7;
        }
        int blurX = 4;
        int blurY = Math.max(4, Math.round((baseBottomY - totalH - 4) * scale));
        int blurW = Math.min(g.guiWidth() - 12, Math.round((chatWidth + 18) * scale));
        int blurH = Math.min(g.guiHeight() - blurY - 30, Math.round((totalH + 6) * scale));
        if (blurW > 12 && blurH > 12) {
            ObsidianBlurController.drawHudBlurredBackdrop(g, blurX, blurY, blurW, blurH, isOpen ? 0x620A0716 : 0x380A0716);
        }

        g.pose().pushMatrix();
        g.pose().scale(scale, scale);

        for (VisibleGroup vg : groups) {
            int cardH = vg.lines().size() * lineStep + 4;
            int cardTop = cursorY - cardH;
            cursorY = cardTop - 3;

            float slidePx = 0.0f;
            float animAlpha = vg.alpha();
            if (slideAnim && vg.meta() != null) {
                long ageMs = Math.max(0L, now - vg.meta().arrivedAtMs);
                if (ageMs < 240L) {
                    float p = ageMs / 240.0f;
                    float ease = 1.0f - (float) Math.pow(1.0f - p, 3.0);
                    slidePx = (1.0f - ease) * 9.0f;
                    animAlpha *= ease;
                }
            }

            int y0 = cardTop + Math.round(slidePx);
            int cardX = 6;
            int cardW = chatWidth + 12;
            boolean isMention = highlightMention && vg.meta() != null && vg.meta().mentioned;

            int bgAlpha = Math.max(24, Math.min(220, Math.round(animAlpha * (isMention ? 202 : 148))));
            int tintRgb = isMention ? 0x2B1056 : 0x0E091E;
            ObsidianThemeRenderer.drawSmoothGlassPanel(g, cardX, y0, cardW, cardH, (bgAlpha << 24) | tintRgb);

            if (isMention) {
                int borderA = Math.max(30, Math.min(255, Math.round(animAlpha * 235)));
                int purple = (borderA << 24) | 0xA855F7;
                g.fill(cardX + 1, y0 + 1, cardX + 3, y0 + cardH - 1, purple);
                g.fill(cardX + 2, y0, cardX + cardW - 2, y0 + 1, purple);
                g.fill(cardX + 2, y0 + cardH - 1, cardX + cardW - 2, y0 + cardH, purple);
            }

            int textAlpha = Math.max(16, Math.min(255, Math.round(animAlpha * 255)));
            int textColor = (textAlpha << 24) | 0xFFFFFF;
            int tsOffset = 0;

            if (showTs && vg.meta() != null && vg.meta().timeLabel != null) {
                String ts = vg.meta().timeLabel;
                int tsColor = (Math.max(16, Math.round(animAlpha * 180)) << 24) | 0x94A3B8;
                g.text(font, ts, cardX + 6, y0 + 3, tsColor, false);
                tsOffset = font.width(ts) + 5;
            }

            for (int li = 0; li < vg.lines().size(); li++) {
                int lineY = y0 + 3 + li * lineStep;
                int lineX = cardX + 6 + (li == 0 ? tsOffset : 4);
                g.text(font, vg.lines().get(li).content(), lineX, lineY, textColor, true);
            }

            if (isOpen && vg.meta() != null) {
                ObsidianChatController.addHitbox(
                        cardX * scale,
                        y0 * scale,
                        (cardX + cardW) * scale,
                        (y0 + cardH) * scale,
                        vg.meta().plainText
                );
            }
        }

        g.pose().popMatrix();
        ci.cancel();
    }
}
