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
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tracks arrival timestamps, player mention highlights, parsed coordinates,
 * and clickable screen hitboxes for Obsidian's background-free chat (click-to-copy,
 * inline [Copia] / [+ WP] coordinate pills).
 */
public final class ObsidianChatController {
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm");
    private static final Pattern COLOR_STRIP = Pattern.compile("\u00A7[0-9a-fklmnorA-FKLMNOR]");
    private static final Pattern COORDS_LABELED = Pattern.compile(
            "(?i)x\\s*[:=]?\\s*(-?\\d{1,7})[\\s,;]+y\\s*[:=]?\\s*(-?\\d{1,4})[\\s,;]+z\\s*[:=]?\\s*(-?\\d{1,7})"
    );
    private static final Pattern COORDS_COMMA = Pattern.compile(
            "(?:^|[\\s(\\[\\:])(-?\\d{1,7})\\s*,\\s*(-?\\d{1,4})\\s*,\\s*(-?\\d{1,7})(?:$|[\\s)\\].!,;])"
    );
    private static final Pattern WAYPOINT_LABEL = Pattern.compile("(?i)\\[waypoint\\]\\s*([^:]{1,24}):");

    public enum ActionKind {
        COPY_COORDS,
        ADD_WAYPOINT
    }

    public static final class ActionHitbox {
        public final float x0, y0, x1, y1;
        public final ActionKind kind;
        public final String label;
        public final int x, y, z;

        public ActionHitbox(float x0, float y0, float x1, float y1, ActionKind kind, String label, int x, int y, int z) {
            this.x0 = x0;
            this.y0 = y0;
            this.x1 = x1;
            this.y1 = y1;
            this.kind = kind;
            this.label = label;
            this.x = x;
            this.y = y;
            this.z = z;
        }
    }

    public static final class MsgMeta {
        public final long arrivedAtMs;
        public final String timeLabel;
        public final String plainText;
        public final boolean mentioned;
        public final String senderLogoColor;
        public final int[] parsedCoords;
        public final String parsedLabel;

        MsgMeta(
                long arrivedAtMs, String timeLabel, String plainText,
                boolean mentioned, String senderLogoColor,
                int[] parsedCoords, String parsedLabel
        ) {
            this.arrivedAtMs = arrivedAtMs;
            this.timeLabel = timeLabel;
            this.plainText = plainText;
            this.mentioned = mentioned;
            this.senderLogoColor = senderLogoColor;
            this.parsedCoords = parsedCoords;
            this.parsedLabel = parsedLabel;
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
    private static final List<ActionHitbox> ACTION_HITBOXES = new ArrayList<>();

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
                if (idx >= 0) {
                    boolean onlySenderPrefix = (idx <= 1) && (lower.indexOf(selfLower, idx + selfLower.length()) < 0)
                            && (lower.startsWith("<" + selfLower + ">") || lower.startsWith(selfLower + ":"));
                    mentioned = !onlySenderPrefix;
                }
            }
        }
        String senderLogoColor = resolveSenderLogoColor(clean);
        int[] coords = parseCoords(clean);
        String label = coords != null ? parseCoordLabel(clean) : null;
        String ts = LocalTime.now().format(TIME_FMT);
        META.put(msg, new MsgMeta(System.currentTimeMillis(), ts, clean, mentioned, senderLogoColor, coords, label));
    }

    private static int[] parseCoords(String clean) {
        if (clean == null || clean.length() < 5) return null;
        Matcher m1 = COORDS_LABELED.matcher(clean);
        if (m1.find()) {
            return validateCoords(m1.group(1), m1.group(2), m1.group(3));
        }
        Matcher m2 = COORDS_COMMA.matcher(clean);
        if (m2.find()) {
            return validateCoords(m2.group(1), m2.group(2), m2.group(3));
        }
        return null;
    }

    private static int[] validateCoords(String sx, String sy, String sz) {
        try {
            int x = Integer.parseInt(sx);
            int y = Integer.parseInt(sy);
            int z = Integer.parseInt(sz);
            if (y < -128 || y > 512) return null;
            return new int[]{x, y, z};
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private static String parseCoordLabel(String clean) {
        Matcher wm = WAYPOINT_LABEL.matcher(clean);
        if (wm.find()) {
            String name = wm.group(1).trim();
            if (!name.isEmpty()) return name;
        }
        int angle = clean.indexOf('>');
        if (angle > 1 && angle < 24 && clean.startsWith("<")) {
            return clean.substring(1, angle).trim();
        }
        int colon = clean.indexOf(':');
        if (colon > 1 && colon < 20) {
            String pref = clean.substring(0, colon).trim();
            if (!pref.toLowerCase(Locale.ROOT).startsWith("x")) return pref;
        }
        return "Chat";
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
        synchronized (ACTION_HITBOXES) {
            ACTION_HITBOXES.clear();
        }
    }

    public static void addHitbox(float x0, float y0, float x1, float y1, String plainText) {
        if (plainText == null || plainText.isBlank()) return;
        synchronized (HITBOXES) {
            HITBOXES.add(new CardHitbox(x0, y0, x1, y1, plainText));
        }
    }

    public static void addActionHitbox(
            float x0, float y0, float x1, float y1,
            ActionKind kind, String label, int x, int y, int z
    ) {
        synchronized (ACTION_HITBOXES) {
            ACTION_HITBOXES.add(new ActionHitbox(x0, y0, x1, y1, kind, label, x, y, z));
        }
    }

    public static ActionHitbox findActionAt(double mouseX, double mouseY) {
        synchronized (ACTION_HITBOXES) {
            for (int i = ACTION_HITBOXES.size() - 1; i >= 0; i--) {
                ActionHitbox h = ACTION_HITBOXES.get(i);
                if (mouseX >= h.x0 && mouseX <= h.x1 && mouseY >= h.y0 && mouseY <= h.y1) {
                    return h;
                }
            }
        }
        return null;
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
