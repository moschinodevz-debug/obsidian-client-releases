package com.obsidian.social.ui;

import com.obsidian.social.ObsidianSocialClient;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.chat.GuiMessage;

import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.WeakHashMap;
import java.util.regex.Pattern;

/**
 * Tracks arrival timestamps, player mention highlights, and clickable screen hitboxes
 * for Obsidian's Liquid Glass Chat cards & 1-click Copy feature.
 */
public final class ObsidianChatController {
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final Pattern COLOR_STRIP = Pattern.compile("\u00A7[0-9a-fklmnorA-FKLMNOR]");

    public static final class MsgMeta {
        public final long arrivedAtMs;
        public final String timeLabel;
        public final String plainText;
        public final boolean mentioned;
        public final String senderLogoColor;

        MsgMeta(long arrivedAtMs, String timeLabel, String plainText, boolean mentioned, String senderLogoColor) {
            this.arrivedAtMs = arrivedAtMs;
            this.timeLabel = timeLabel;
            this.plainText = plainText;
            this.mentioned = mentioned;
            this.senderLogoColor = senderLogoColor;
        }
    }

    public static final class CardHitbox {
        public final float x0, y0, x1, y1;
        public final String plainText;

        public CardHitbox(float x0, float y0, float x1, float y1, String plainText) {
            this.x0 = x0;
            this.y0 = y0;
            this.x1 = x1;
            this.y1 = y1;
            this.plainText = plainText;
        }
    }

    private static final Map<GuiMessage, MsgMeta> META =
            Collections.synchronizedMap(new WeakHashMap<>());
    private static final List<CardHitbox> HITBOXES = new ArrayList<>();

    private ObsidianChatController() {}

    public static void registerMessage(GuiMessage msg) {
        if (msg == null) return;
        String raw = msg.content() != null ? msg.content().getString() : "";
        String clean = COLOR_STRIP.matcher(raw).replaceAll("").trim();
        boolean mentioned = false;
        Minecraft mc = Minecraft.getInstance();
        if (mc != null && mc.player != null && mc.player.getGameProfile() != null) {
            String self = mc.player.getGameProfile().name();
            if (self != null && self.length() >= 3) {
                String lower = clean.toLowerCase(Locale.ROOT);
                String selfLower = self.toLowerCase(Locale.ROOT);
                int idx = lower.indexOf(selfLower);
                // Ignore if our own username is strictly the sender prefix "<self>" at index 0..2
                if (idx >= 0) {
                    boolean onlySenderPrefix = (idx <= 1) && (lower.indexOf(selfLower, idx + selfLower.length()) < 0)
                            && (lower.startsWith("<" + selfLower + ">") || lower.startsWith(selfLower + ":"));
                    mentioned = !onlySenderPrefix;
                }
            }
        }
        String senderLogoColor = resolveSenderLogoColor(clean);
        String ts = LocalTime.now().format(TIME_FMT);
        META.put(msg, new MsgMeta(System.currentTimeMillis(), ts, clean, mentioned, senderLogoColor));
    }

    private static String resolveSenderLogoColor(String clean) {
        if (clean == null || clean.isBlank()) return null;
        int end = clean.length();
        for (int i = 0; i < Math.min(clean.length(), 48); i++) {
            char c = clean.charAt(i);
            if (c == '>' || c == ':' || c == '\u00BB') {
                end = i;
                break;
            }
        }
        String prefix = clean.substring(0, end);
        ObsidianSocialClient.PeerInfo peer = ObsidianSocialClient.findPeerInRawNameTag(prefix);
        if (peer == null) return null;
        return peer.logoColor != null ? peer.logoColor : "purple";
    }

    public static MsgMeta getOrCreateMeta(GuiMessage msg) {
        if (msg == null) return null;
        MsgMeta m = META.get(msg);
        if (m == null) {
            registerMessage(msg);
            m = META.get(msg);
        }
        return m;
    }

    public static void clearHitboxes() {
        synchronized (HITBOXES) {
            HITBOXES.clear();
        }
    }

    public static void addHitbox(float x0, float y0, float x1, float y1, String plainText) {
        if (plainText == null || plainText.isBlank()) return;
        synchronized (HITBOXES) {
            HITBOXES.add(new CardHitbox(x0, y0, x1, y1, plainText));
        }
    }

    public static String findCardTextAt(double mouseX, double mouseY) {
        synchronized (HITBOXES) {
            for (int i = HITBOXES.size() - 1; i >= 0; i--) {
                CardHitbox h = HITBOXES.get(i);
                if (mouseX >= h.x0 && mouseX <= h.x1 && mouseY >= h.y0 && mouseY <= h.y1) {
                    return h.plainText;
                }
            }
        }
        return null;
    }
}
