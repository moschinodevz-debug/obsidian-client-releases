package com.obsidian.social.mixin;

import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.ui.ObsidianChatController;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.gui.components.ChatComponent;
import net.minecraft.client.multiplayer.chat.GuiMessage;
import net.minecraft.resources.Identifier;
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

    private static final Identifier OBSIDIAN_CHAT_LOGO =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/logo_block.png");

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

        // Fast zero-allocation exit when chat is closed and the newest visible line already faded out
        if (!isOpen) {
            int newestIdx = Math.max(0, this.chatScrollbarPos);
            if (newestIdx < totalTrimmed && (guiTicks - this.trimmedMessages.get(newestIdx).addedTime()) >= 200) {
                ci.cancel();
                return;
            }
        }

        // Collect visible lines bottom-to-top, grouped by parent GuiMessage.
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

        int lineStep = 9;
        int groupGap = 1;
        int groupPadY = 1;
        int groupPadH = 2;
        int cardX = 4;
        int textPadX = 5;
        int chatWidth = Math.max(160, Math.round(this.getWidth() / scale));
        int cardW = chatWidth + 8;
        int baseBottomY = Math.round((g.guiHeight() - 42) / scale);

        boolean showTs = ObsidianHudConfig.isChatTimestamps();
        boolean highlightMention = ObsidianHudConfig.isChatHighlightMentions();
        boolean slideAnim = ObsidianHudConfig.isChatSlideAnimation();

        // Completely background-free chat (no blur wall, no dark message boxes in either open or closed state)
        g.pose().pushMatrix();
        g.pose().scale(scale, scale);

        int cursorY = baseBottomY;
        for (VisibleGroup vg : groups) {
            int cardH = vg.lines().size() * lineStep + groupPadH;
            int cardTop = cursorY - cardH;
            cursorY = cardTop - groupGap;

            float slidePx = 0.0f;
            float animAlpha = vg.alpha();
            if (slideAnim && vg.meta() != null) {
                long ageMs = Math.max(0L, now - vg.meta().arrivedAtMs);
                if (ageMs < 180L) {
                    float p = ageMs / 180.0f;
                    float ease = 1.0f - (float) Math.pow(1.0f - p, 3.0);
                    slidePx = (1.0f - ease) * 4.0f;
                    animAlpha *= ease;
                }
            }

            int y0 = cardTop + Math.round(slidePx);
            boolean isMention = highlightMention && vg.meta() != null && vg.meta().mentioned;
            int textAlpha = Math.max(16, Math.min(255, Math.round(animAlpha * 255)));

            if (isMention) {
                // Only a slim 2px left accent rail for mentions (zero background fill behind text)
                g.fill(cardX, y0, cardX + 2, y0 + cardH, (Math.min(235, Math.max(80, textAlpha)) << 24) | 0xA855F7);
            }

            int textColor = (textAlpha << 24) | 0xFFFFFF;
            int tsOffset = 0;

            if (showTs && vg.meta() != null && vg.meta().timeLabel != null) {
                String ts = vg.meta().timeLabel;
                int tsAlpha = Math.max(16, Math.round(animAlpha * 185));
                g.text(font, ts, cardX + textPadX, y0 + groupPadY, (tsAlpha << 24) | 0xCBD5E1, true);
                tsOffset = font.width(ts) + 4;
            }

            int logoOffset = 0;
            if (vg.meta() != null && vg.meta().senderLogoColor != null) {
                int logoX = cardX + textPadX + tsOffset;
                int logoTint = (textAlpha << 24) | ObsidianSocialClient.resolveNametagIconRgb(vg.meta().senderLogoColor);
                g.blit(GuiPipeline.TEXTURED, OBSIDIAN_CHAT_LOGO, logoX, y0 + groupPadY, 0f, 0f, 8, 8, 8, 8, 8, 8, logoTint);
                logoOffset = 10;
            }

            for (int li = 0; li < vg.lines().size(); li++) {
                int lineY = y0 + groupPadY + li * lineStep;
                int lineX = cardX + textPadX + (li == 0 ? (tsOffset + logoOffset) : 2);
                g.text(font, vg.lines().get(li).content(), lineX, lineY, textColor, true);

                if (isOpen && li == 0 && vg.meta() != null && vg.meta().parsedCoords != null) {
                    int[] cc = vg.meta().parsedCoords;
                    String lbl = vg.meta().parsedLabel != null ? vg.meta().parsedLabel : "Chat";
                    int btnX = lineX + font.width(vg.lines().get(li).content()) + 5;
                    int btnY = lineY - 1;
                    String copyTxt = "Copia";
                    int copyW = font.width(copyTxt) + 6;
                    g.fill(btnX, btnY, btnX + copyW, btnY + 9, 0xD80E2A3A);
                    g.text(font, copyTxt, btnX + 3, lineY, 0xFF38BDF8, false);
                    ObsidianChatController.addActionHitbox(
                            btnX * scale, btnY * scale, (btnX + copyW) * scale, (btnY + 9) * scale,
                            ObsidianChatController.ActionKind.COPY_COORDS, lbl, cc[0], cc[1], cc[2]
                    );

                    int wpX = btnX + copyW + 3;
                    String wpTxt = "+ WP";
                    int wpW = font.width(wpTxt) + 6;
                    g.fill(wpX, btnY, wpX + wpW, btnY + 9, 0xD80D2E20);
                    g.text(font, wpTxt, wpX + 3, lineY, 0xFF4ADE80, false);
                    ObsidianChatController.addActionHitbox(
                            wpX * scale, btnY * scale, (wpX + wpW) * scale, (btnY + 9) * scale,
                            ObsidianChatController.ActionKind.ADD_WAYPOINT, lbl, cc[0], cc[1], cc[2]
                    );
                }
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
