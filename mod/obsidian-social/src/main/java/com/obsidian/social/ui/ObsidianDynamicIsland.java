package com.obsidian.social.ui;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.renderer.texture.Base64TextureProvider2d;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;

/**
 * Authentic iPhone-style Dynamic Island:
 * - Pure solid OLED pitch-black (#000000) pill with mathematically anti-aliased stadium/squircle corners
 *   (NO Liquid Glass, NO blur, NO FPS counter).
 * - Automatically hides completely whenever ESC / Pause Menu / Inventory / any Screen is open.
 * - Idle: compact black iPhone pill with subtle TrueDepth camera lens detail on the right.
 * - Live Music Compact: mini album cover left + animated iOS audio waveform right while PC music plays.
 * - Expanded spring morph: PC track change (cover + title + artist + waveform), Host World invites [J],
 *   Friend online / requests / DMs, Advancements, Ender Pearl cooldown, and Totem activation.
 */
public final class ObsidianDynamicIsland {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();
    private static final Identifier COVER_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "dynamic/media_cover");

    // Lazily created AFTER Minecraft binds item DataComponent holders (never in <clinit>)
    private static ItemStack pearlStackCache = null;
    private static ItemStack totemStackCache = null;
    private static ItemStack starStackCache = null;

    private static ItemStack getPearlStack() {
        if (pearlStackCache == null) {
            try {
                pearlStackCache = new ItemStack(Items.ENDER_PEARL);
            } catch (Throwable ignored) {
                return null;
            }
        }
        return pearlStackCache;
    }

    private static ItemStack getTotemStack() {
        if (totemStackCache == null) {
            try {
                totemStackCache = new ItemStack(Items.TOTEM_OF_UNDYING);
            } catch (Throwable ignored) {
                return null;
            }
        }
        return totemStackCache;
    }

    private static ItemStack getStarStack() {
        if (starStackCache == null) {
            try {
                starStackCache = new ItemStack(Items.NETHER_STAR);
            } catch (Throwable ignored) {
                return null;
            }
        }
        return starStackCache;
    }

    private enum Mode { IDLE, MEDIA, FRIEND, INVITE, ADVANCEMENT, TOTEM, PEARL, NOTICE }

    private static final class BannerEvent {
        final Mode mode;
        final String title;
        final String subtitle;
        final int accentRgb;
        final ItemStack itemIcon;
        final boolean useMediaCover;
        final long startMs;
        final long durationMs;

        BannerEvent(Mode mode, String title, String subtitle, int accentRgb, ItemStack itemIcon, boolean useMediaCover, long durationMs) {
            this.mode = mode;
            this.title = title != null ? title : "";
            this.subtitle = subtitle != null ? subtitle : "";
            this.accentRgb = accentRgb;
            this.itemIcon = itemIcon;
            this.useMediaCover = useMediaCover;
            this.startMs = System.currentTimeMillis();
            this.durationMs = Math.max(1200L, durationMs);
        }
    }

    private static volatile BannerEvent activeEvent = null;
    private static volatile long lastPollMs = 0L;
    private static volatile boolean pollInFlight = false;
    private static volatile String lastTrackKey = "";
    private static volatile boolean mediaPlayingNow = false;
    private static volatile boolean hasMediaCover = false;
    private static volatile boolean wasLanPublished = false;
    private static final Set<String> SEEN_INVITES = new HashSet<>();
    private static volatile String pendingInviteRoomCode = null;
    private static volatile String pendingInviteDirect = null;
    private static volatile String pendingInviteWorld = null;
    private static volatile long pendingInviteExpiresMs = 0L;
    private static volatile long lastActivityReportMs = 0L;

    public static boolean tryAcceptPendingInvite(Minecraft mc) {
        String code = pendingInviteRoomCode;
        if (code == null || code.isBlank() || System.currentTimeMillis() > pendingInviteExpiresMs) {
            return false;
        }
        String direct = pendingInviteDirect;
        String world = pendingInviteWorld;
        pendingInviteRoomCode = null;
        pendingInviteExpiresMs = 0L;
        ObsidianFriendsScreen.joinHostedWorldAsync(mc, code, direct, world);
        return true;
    }

    // Ender Pearl live cooldown tracking
    private static float pearlMaxObservedSec = 1.0f;
    private static long pearlStartMs = 0L;
    private static boolean pearlWasActive = false;

    // iOS-style harmonic spring physics for width & height
    private static float curW = 78.0f;
    private static float velW = 0.0f;
    private static float curH = 18.0f;
    private static float velH = 0.0f;
    private static long lastFrameNs = 0L;

    private ObsidianDynamicIsland() {}

    public static void onTotemPop() {
        if (!ObsidianHudConfig.isIslandShowCooldowns()) return;
        activeEvent = new BannerEvent(
                Mode.TOTEM,
                "Totem Attivato",
                "Protezione attiva",
                0xFFD60A,
                getTotemStack(),
                false,
                4200L
        );
    }

    public static void onAdvancementUnlocked(String advTitle, ItemStack icon) {
        if (!ObsidianHudConfig.isIslandShowAdvancements()) return;
        String clean = (advTitle != null && !advTitle.isBlank()) ? advTitle : "Nuovo Progresso";
        activeEvent = new BannerEvent(
                Mode.ADVANCEMENT,
                clean,
                "Progresso sbloccato",
                0xFFD60A,
                icon != null && !icon.isEmpty() ? icon : getStarStack(),
                false,
                4800L
        );
    }

    public static void onFriendOnline(String username) {
        if (!ObsidianHudConfig.isIslandShowFriends()) return;
        if (username == null || username.isBlank()) return;
        activeEvent = new BannerEvent(
                Mode.FRIEND,
                username,
                "Online su Obsidian",
                0x30D158,
                null,
                false,
                4000L
        );
    }

    public static void pushQuickNotice(String title, String subtitle, int accentRgb, long durationMs) {
        if (!ObsidianHudConfig.isDynamicIslandEnabled()) return;
        activeEvent = new BannerEvent(
                Mode.NOTICE,
                title,
                subtitle,
                accentRgb,
                null,
                false,
                durationMs
        );
    }

    public static void render(GuiGraphicsExtractor g) {
        if (g == null || !ObsidianHudConfig.isDynamicIslandEnabled()) return;
        Minecraft mc = Minecraft.getInstance();
        if (mc == null || mc.font == null || mc.options == null) return;
        if (mc.level == null || mc.player == null) return;

        // Hide completely whenever ESC (Pause Menu), Inventory, Chat, or ANY Screen is open
        if (mc.gui == null || mc.gui.screen() != null || mc.isPaused()) {
            lastFrameNs = 0L;
            return;
        }

        long now = System.currentTimeMillis();
        tickAsyncPollAndLan(mc, now);

        // Expire finished banner event
        BannerEvent ev = activeEvent;
        if (ev != null && now - ev.startMs >= ev.durationMs) {
            activeEvent = null;
            ev = null;
        }

        // Check Ender Pearl cooldown when no higher-priority banner is active
        float pearlPct = 0.0f;
        ItemStack pearlStack = getPearlStack();
        if (ObsidianHudConfig.isIslandShowCooldowns() && pearlStack != null) {
            try {
                pearlPct = mc.player.getCooldowns().getCooldownPercent(pearlStack, 0.0f);
            } catch (Throwable ignored) {}
            if (pearlPct > 0.01f) {
                if (!pearlWasActive) {
                    pearlWasActive = true;
                    pearlStartMs = now;
                    pearlMaxObservedSec = 1.0f;
                } else {
                    float elapsed = Math.max(0.05f, (now - pearlStartMs) / 1000.0f);
                    if (pearlPct < 0.92f) {
                        float estTotal = elapsed / Math.max(0.05f, 1.0f - pearlPct);
                        if (estTotal > 0.5f && estTotal < 60.0f) {
                            pearlMaxObservedSec = pearlMaxObservedSec * 0.85f + estTotal * 0.15f;
                        }
                    }
                }
            } else {
                pearlWasActive = false;
            }
        }

        boolean showPearl = (ev == null && pearlPct > 0.01f);
        boolean showCompactMusic = (ev == null && !showPearl && mediaPlayingNow && ObsidianHudConfig.isIslandShowMedia());
        Font font = mc.font;

        // Target iPhone Dynamic Island dimensions
        float targetW;
        float targetH;
        if (ev != null) {
            int titleW = font.width(truncate(font, ev.title, 180));
            int subW = font.width(truncate(font, ev.subtitle, 180));
            int contentW = Math.max(titleW, subW);
            targetW = Math.max(196.0f, Math.min(268.0f, contentW + (ev.mode == Mode.MEDIA ? 82.0f : 60.0f)));
            targetH = 40.0f;
        } else if (showPearl) {
            targetW = 178.0f;
            targetH = 26.0f;
        } else if (showCompactMusic) {
            targetW = 112.0f;
            targetH = 20.0f;
        } else {
            // Classic minimal iPhone 15/16 Pro Dynamic Island resting pill (NO FPS, NO text)
            targetW = 78.0f;
            targetH = 18.0f;
        }

        // Authentic iOS spring physics (stiffness=290, damping=23 -> snappy elastic morph)
        long nowNs = System.nanoTime();
        float dt = lastFrameNs == 0L ? 0.016f : Math.max(0.001f, Math.min(0.05f, (nowNs - lastFrameNs) / 1_000_000_000.0f));
        lastFrameNs = nowNs;

        float accW = 290.0f * (targetW - curW) - 23.0f * velW;
        velW += accW * dt;
        curW += velW * dt;

        float accH = 290.0f * (targetH - curH) - 23.0f * velH;
        velH += accH * dt;
        curH += velH * dt;

        int pw = Math.max(66, Math.round(curW));
        int ph = Math.max(16, Math.round(curH));
        int px = (g.guiWidth() - pw) / 2;
        int py = 6;

        // Pure OLED Pitch-Black iPhone Dynamic Island (NO blur, NO liquid glass, NO purple tint)
        drawIphoneDynamicPill(g, px, py, pw, ph);

        g.enableScissor(px + 3, py + 2, px + pw - 3, py + ph - 2);
        try {
            if (ev != null && ph >= 30) {
                int iconSize = 24;
                int iconLeft = px + 10;
                int iconTop = py + (ph - iconSize) / 2;

                if (ev.useMediaCover && hasMediaCover) {
                    g.blit(GuiPipeline.TEXTURED, COVER_TEX_ID, iconLeft, iconTop, 0f, 0f, iconSize, iconSize, iconSize, iconSize, iconSize, iconSize, 0xFFFFFFFF);
                    // Round the 4 corners of the album art into pure OLED black like iOS rounded square artwork
                    maskRoundedCornersBlack(g, iconLeft, iconTop, iconSize, iconSize);
                } else if (ev.itemIcon != null && !ev.itemIcon.isEmpty()) {
                    g.fakeItem(ev.itemIcon, iconLeft + 4, py + (ph - 16) / 2);
                } else {
                    // Clean iOS circular status dot badge on left
                    drawFilledCircle(g, iconLeft + 11, py + ph / 2, 6, 0x33000000 | ev.accentRgb);
                    drawFilledCircle(g, iconLeft + 11, py + ph / 2, 3, 0xFF000000 | ev.accentRgb);
                }

                int textX = iconLeft + iconSize + 7;
                int rightReserve = (ev.mode == Mode.MEDIA) ? 34 : 14;
                int maxTextW = Math.max(40, (px + pw - rightReserve) - textX);

                // Clean iOS typography: crisp white headline + muted iOS gray (#8E8E93) subtitle
                g.text(font, truncate(font, ev.title, maxTextW), textX, py + 9, 0xFFFFFFFF, false);
                g.text(font, truncate(font, ev.subtitle, maxTextW), textX, py + 21, 0xFF8E8E93, false);

                // Animated 5-bar iOS waveform on right for Music
                if (ev.mode == Mode.MEDIA) {
                    drawIosWaveform(g, px + pw - 26, py + ph / 2, 5, 13, now, 0xFFFA2D48, 0xFFFFFFFF);
                }
            } else if (showPearl && ph >= 22) {
                if (pearlStack != null && !pearlStack.isEmpty()) {
                    g.fakeItem(pearlStack, px + 8, py + (ph - 16) / 2);
                }
                float remSec = Math.max(0.1f, pearlPct * pearlMaxObservedSec);
                String leftLbl = "Ender Pearl";
                String rightLbl = String.format(Locale.ROOT, "%.1fs", remSec);
                g.text(font, leftLbl, px + 28, py + 6, 0xFFFFFFFF, false);
                int rw = font.width(rightLbl);
                g.text(font, rightLbl, px + pw - 10 - rw, py + 6, 0xFFAEAEB2, false);

                int trackX = px + 28;
                int trackW = Math.max(20, pw - 38);
                int fillW = Math.max(1, Math.round(trackW * pearlPct));
                g.fill(trackX, py + ph - 6, trackX + trackW, py + ph - 4, 0xFF2C2C2E);
                g.fill(trackX, py + ph - 6, trackX + fillW, py + ph - 4, 0xFF30D158);
            } else if (showCompactMusic && ph >= 18) {
                // Iconic iPhone Compact Live Activity Music Pill: mini cover left + animated waveform right
                int mini = 12;
                int mLeft = px + 7;
                int mTop = py + (ph - mini) / 2;
                if (hasMediaCover) {
                    g.blit(GuiPipeline.TEXTURED, COVER_TEX_ID, mLeft, mTop, 0f, 0f, mini, mini, mini, mini, mini, mini, 0xFFFFFFFF);
                    maskRoundedCornersBlack(g, mLeft, mTop, mini, mini);
                } else {
                    drawFilledCircle(g, mLeft + 6, py + ph / 2, 4, 0xFFFA2D48);
                }
                drawIosWaveform(g, px + pw - 24, py + ph / 2, 5, 9, now, 0xFFFA2D48, 0xFF30D158);
            } else {
                // Authentic iPhone idle Dynamic Island: solid OLED black with subtle TrueDepth camera lens on right
                int camCx = px + pw - 13;
                int camCy = py + ph / 2;
                drawFilledCircle(g, camCx, camCy, 4, 0xFF0C0E14);
                drawFilledCircle(g, camCx, camCy, 2, 0xFF152038);
                // Tiny sapphire optical lens glint
                g.fill(camCx - 1, camCy - 1, camCx, camCy, 0x667CA4FF);
            }
        } finally {
            g.disableScissor();
        }
    }

    /**
     * Draws an authentic solid pitch-black (#000000) iPhone Dynamic Island pill using exact
     * circular rounded-end math with 1px anti-aliased fringes and a subtle dark-bezel hairline.
     */
    private static void drawIphoneDynamicPill(GuiGraphicsExtractor g, int x, int y, int w, int h) {
        float r = Math.min(h / 2.0f, 16.0f);

        // Soft ambient iOS shadow beneath the pill
        for (int row = 0; row < h; row++) {
            float inset = computeRoundedInset(row, h, r);
            int ix = (int) Math.floor(inset);
            int sx0 = x + ix;
            int sx1 = x + w - ix;
            if (sx1 > sx0) {
                g.fill(sx0, y + row + 2, sx1, y + row + 3, 0x26000000);
            }
        }

        // Solid OLED black body + sub-pixel anti-aliased outer edge + subtle dark titanium rim
        for (int row = 0; row < h; row++) {
            float inset = computeRoundedInset(row, h, r);
            int floorInset = (int) Math.floor(inset);
            float frac = inset - floorInset;
            int aaAlpha = Math.max(0, Math.min(255, Math.round((1.0f - frac) * 255.0f)));

            int leftCore = x + floorInset + 1;
            int rightCore = x + w - floorInset - 1;
            if (rightCore > leftCore) {
                g.fill(leftCore, y + row, rightCore, y + row + 1, 0xFF000000);
            }
            // Anti-aliased left & right curved boundary pixels
            if (aaAlpha > 12) {
                int edgeCol = (aaAlpha << 24);
                g.fill(x + floorInset, y + row, x + floorInset + 1, y + row + 1, edgeCol);
                g.fill(x + w - floorInset - 1, y + row, x + w - floorInset, y + row + 1, edgeCol);
            }

            // Ultra-subtle iOS bezel separation hairline (visible against pitch-black night skies)
            if (row == 0 || row == h - 1) {
                int rimX0 = x + floorInset + 2;
                int rimX1 = x + w - floorInset - 2;
                if (rimX1 > rimX0) {
                    g.fill(rimX0, y + row, rimX1, y + row + 1, row == 0 ? 0x26FFFFFF : 0x18FFFFFF);
                }
            } else {
                g.fill(x + floorInset + 1, y + row, x + floorInset + 2, y + row + 1, 0x18FFFFFF);
                g.fill(x + w - floorInset - 2, y + row, x + w - floorInset - 1, y + row + 1, 0x18FFFFFF);
            }
        }
    }

    private static float computeRoundedInset(int row, int h, float r) {
        float cy = row + 0.5f;
        if (cy < r) {
            float dy = r - cy;
            return (float) (r - Math.sqrt(Math.max(0.0, r * r - dy * dy)));
        }
        if (cy > h - r) {
            float dy = cy - (h - r);
            return (float) (r - Math.sqrt(Math.max(0.0, r * r - dy * dy)));
        }
        return 0.0f;
    }

    private static void maskRoundedCornersBlack(GuiGraphicsExtractor g, int x, int y, int w, int h) {
        // Masks the 4 sharp 2px corners into OLED black for authentic iOS rounded album cover art
        int black = 0xFF000000;
        g.fill(x, y, x + 2, y + 1, black);
        g.fill(x, y + 1, x + 1, y + 2, black);
        g.fill(x + w - 2, y, x + w, y + 1, black);
        g.fill(x + w - 1, y + 1, x + w, y + 2, black);
        g.fill(x, y + h - 1, x + 2, y + h, black);
        g.fill(x, y + h - 2, x + 1, y + h - 1, black);
        g.fill(x + w - 2, y + h - 1, x + w, y + h, black);
        g.fill(x + w - 1, y + h - 2, x + w, y + h - 1, black);
    }

    private static void drawFilledCircle(GuiGraphicsExtractor g, int cx, int cy, int r, int argb) {
        for (int dy = -r; dy <= r; dy++) {
            int dx = (int) Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
            g.fill(cx - dx, cy + dy, cx + dx + 1, cy + dy + 1, argb);
        }
    }

    private static void drawIosWaveform(GuiGraphicsExtractor g, int startX, int centerY, int bars, int maxH, long nowMs, int colorA, int colorB) {
        double t = nowMs / 135.0;
        for (int i = 0; i < bars; i++) {
            double wave = 0.25 + 0.75 * Math.abs(Math.sin(t + i * 1.15));
            int bh = Math.max(3, (int) Math.round(wave * maxH));
            int half = bh / 2;
            int bx = startX + i * 3;
            int col = (i % 2 == 0) ? colorA : colorB;
            g.fill(bx, centerY - half, bx + 2, centerY + bh - half, col);
        }
    }

    private static void tickAsyncPollAndLan(Minecraft mc, long now) {
        IntegratedServer srv = mc.getSingleplayerServer();
        boolean published = srv != null && srv.isPublished();
        if (published && !wasLanPublished) {
            wasLanPublished = true;
            int port = srv.getPort();
            if (ObsidianHudConfig.isIslandShowFriends()) {
                activeEvent = new BannerEvent(
                        Mode.INVITE,
                        "Host World Attivo",
                        "Mondo aperto su porta " + port,
                        0x30D158,
                        null,
                        false,
                        4800L
                );
            }
            ObsidianSocialClient.IO_POOL.execute(() -> {
                try {
                    String enc = URLEncoder.encode("LAN:" + port, StandardCharsets.UTF_8);
                    HttpRequest req = HttpRequest.newBuilder()
                            .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/host-invite?address=" + enc))
                            .timeout(Duration.ofSeconds(2))
                            .GET()
                            .build();
                    HTTP.send(req, HttpResponse.BodyHandlers.discarding());
                } catch (Exception ignored) {}
            });
        } else if (!published) {
            wasLanPublished = false;
        }

        if (pollInFlight || now - lastPollMs < 2200L) return;
        lastPollMs = now;
        pollInFlight = true;

        final boolean shouldReportActivity = (now - lastActivityReportMs) > 5000L;
        String activityLabel = "In Gioco";
        String serverAddr = "";
        if (srv != null) {
            String wName = "Singleplayer";
            try {
                if (srv.getWorldData() != null && srv.getWorldData().getLevelName() != null) {
                    wName = srv.getWorldData().getLevelName();
                }
            } catch (Throwable ignored) {}
            activityLabel = (ObsidianFriendsScreen.getActiveRoomCode() != null)
                    ? ("Hostando " + wName)
                    : ("Singleplayer: " + wName);
        } else if (mc.getConnection() != null && mc.getConnection().getServerData() != null
                && mc.getConnection().getServerData().ip != null) {
            serverAddr = mc.getConnection().getServerData().ip;
            activityLabel = "Su " + serverAddr;
        }
        final String finalActivity = activityLabel;
        final String finalServer = serverAddr;
        if (shouldReportActivity) lastActivityReportMs = now;

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                if (shouldReportActivity) {
                    try {
                        String aq = "state=" + URLEncoder.encode(finalActivity, StandardCharsets.UTF_8)
                                + "&server=" + URLEncoder.encode(finalServer, StandardCharsets.UTF_8);
                        HttpRequest actReq = HttpRequest.newBuilder()
                                .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/activity?" + aq))
                                .timeout(Duration.ofSeconds(2))
                                .GET()
                                .build();
                        HTTP.send(actReq, HttpResponse.BodyHandlers.discarding());
                    } catch (Throwable ignored) {}
                }
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/media.json"))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() != 200 || resp.body() == null) return;
                JsonObject root = GSON.fromJson(resp.body(), JsonObject.class);
                if (root == null) return;

                // 1. PC Media state & track change check (Windows SMTC)
                if (ObsidianHudConfig.isIslandShowMedia() && root.has("media") && root.get("media").isJsonObject()) {
                    JsonObject m = root.getAsJsonObject("media");
                    boolean active = m.has("active") && !m.get("active").isJsonNull() && m.get("active").getAsBoolean();
                    boolean playing = m.has("playing") && !m.get("playing").isJsonNull() && m.get("playing").getAsBoolean();
                    String title = m.has("title") && !m.get("title").isJsonNull() ? m.get("title").getAsString() : "";
                    String artist = m.has("artist") && !m.get("artist").isJsonNull() ? m.get("artist").getAsString() : "";
                    String thumbB64 = m.has("thumbPngBase64") && !m.get("thumbPngBase64").isJsonNull() ? m.get("thumbPngBase64").getAsString() : "";

                    mediaPlayingNow = active && playing && !title.isBlank();

                    if (mediaPlayingNow) {
                        String key = title + "|" + artist;
                        if (!key.equals(lastTrackKey)) {
                            lastTrackKey = key;
                            if (!thumbB64.isBlank()) {
                                final String b64 = thumbB64;
                                mc.execute(() -> {
                                    try {
                                        mc.getTextureManager().release(COVER_TEX_ID);
                                        mc.getTextureManager().registerProvider(COVER_TEX_ID, new Base64TextureProvider2d(b64));
                                        hasMediaCover = true;
                                    } catch (Throwable ignored) {
                                        hasMediaCover = false;
                                    }
                                });
                            } else {
                                hasMediaCover = false;
                            }
                            activeEvent = new BannerEvent(
                                    Mode.MEDIA,
                                    title,
                                    artist.isBlank() ? "In riproduzione" : artist,
                                    0xFA2D48,
                                    null,
                                    true,
                                    5500L
                            );
                        }
                    }
                } else {
                    mediaPlayingNow = false;
                }

                // 2. Legacy Host World invites from Obsidian peers
                if (ObsidianHudConfig.isIslandShowFriends() && root.has("invites") && root.get("invites").isJsonArray()) {
                    JsonArray invs = root.getAsJsonArray("invites");
                    for (JsonElement el : invs) {
                        if (!el.isJsonObject()) continue;
                        JsonObject inv = el.getAsJsonObject();
                        String from = inv.has("username") ? inv.get("username").getAsString() : "";
                        String addr = inv.has("serverOrPort") ? inv.get("serverOrPort").getAsString() : "";
                        long ts = inv.has("timestamp") ? inv.get("timestamp").getAsLong() : 0L;
                        String sig = from + "@" + ts;
                        if (!from.isBlank() && SEEN_INVITES.add(sig)) {
                            activeEvent = new BannerEvent(
                                    Mode.INVITE,
                                    "Invito Mondo • " + from,
                                    addr,
                                    0x30D158,
                                    null,
                                    false,
                                    5500L
                            );
                        }
                    }
                }

                // 3. Social Events from FriendsService (World Host Invites [J], Friend Requests, DMs)
                if (ObsidianHudConfig.isIslandShowFriends() && root.has("socialEvents") && root.get("socialEvents").isJsonArray()) {
                    JsonArray evs = root.getAsJsonArray("socialEvents");
                    for (JsonElement el : evs) {
                        if (!el.isJsonObject()) continue;
                        JsonObject ev = el.getAsJsonObject();
                        String kind = ev.has("kind") && !ev.get("kind").isJsonNull() ? ev.get("kind").getAsString() : "";
                        String title = ev.has("title") && !ev.get("title").isJsonNull() ? ev.get("title").getAsString() : "";
                        String sub = ev.has("subtitle") && !ev.get("subtitle").isJsonNull() ? ev.get("subtitle").getAsString() : "";
                        if ("invite".equals(kind)) {
                            String code = ev.has("roomCode") && !ev.get("roomCode").isJsonNull() ? ev.get("roomCode").getAsString() : "";
                            String direct = ev.has("directAddress") && !ev.get("directAddress").isJsonNull() ? ev.get("directAddress").getAsString() : null;
                            if (!code.isBlank()) {
                                pendingInviteRoomCode = code;
                                pendingInviteDirect = direct;
                                pendingInviteWorld = sub;
                                pendingInviteExpiresMs = System.currentTimeMillis() + 45_000L;
                            }
                            activeEvent = new BannerEvent(Mode.INVITE, title, sub, 0x30D158, null, false, 7000L);
                        } else if ("friend_request".equals(kind) || "friend_accept".equals(kind)) {
                            activeEvent = new BannerEvent(Mode.FRIEND, title, sub, 0x0A84FF, null, false, 5000L);
                        } else if ("dm".equals(kind)) {
                            activeEvent = new BannerEvent(Mode.NOTICE, title, sub, 0x0A84FF, null, false, 5200L);
                        }
                    }
                }
            } catch (Exception ignored) {
            } finally {
                pollInFlight = false;
            }
        });
    }

    private static String truncate(Font font, String s, int maxW) {
        if (s == null || s.isEmpty()) return "";
        if (font.width(s) <= maxW) return s;
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            if (font.width(sb.toString() + s.charAt(i) + "...") > maxW) break;
            sb.append(s.charAt(i));
        }
        return sb + "...";
    }
}
