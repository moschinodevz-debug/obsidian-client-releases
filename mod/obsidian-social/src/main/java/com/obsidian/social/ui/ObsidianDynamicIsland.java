package com.obsidian.social.ui;

import com.google.gson.Gson;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.obsidian.social.ObsidianSocialClient;
import com.obsidian.social.hud.ObsidianHudConfig;
import com.obsidian.social.voice.ObsidianVoiceEngine;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.GuiPipeline;
import net.minecraft.client.renderer.texture.Base64TextureProvider2d;
import net.minecraft.client.server.IntegratedServer;
import net.minecraft.resources.Identifier;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Bezel-Merged iPhone / MacBook-Notch Dynamic Island (v4.1.1):
 * - Flush at y = 0 against the top edge of the PC monitor with C1 concave bezel fillet ears
 *   so it conjugates organically into the top screen border.
 * - Pure solid OLED pitch-black (#000000) 16x-supersampled SDF notch (NO Liquid Glass, NO blur, NO FPS).
 * - Automatically hides completely whenever ESC / Pause Menu / Inventory / Chat / any Screen is open.
 * - Sleek, compact dimensions & sub-pixel floating-point Matrix3x2fStack spring morphs for 144/240Hz fluidity.
 */
public final class ObsidianDynamicIsland {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();
    private static final Identifier COVER_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "dynamic/media_cover");
    private static final Identifier NOTCH_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/dynamic_notch_black.png");
    private static final Identifier CARD_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/dynamic_card_black.png");
    private static final Identifier EARS_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/dynamic_ears_black.png");
    private static final Identifier PILL_WHITE_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/ui_pill_white.png");

    // 21 Anti-Aliased 4x4-Supersampled Pure-White SDF Icons (64x64)
    public static final Identifier TEX_CIRCLE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_circle.png");
    public static final Identifier TEX_MIC_ON = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_mic_on.png");
    public static final Identifier TEX_MIC_OFF = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_mic_off.png");
    public static final Identifier TEX_PLAY = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_play.png");
    public static final Identifier TEX_PAUSE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_pause.png");
    public static final Identifier TEX_PREV = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_prev.png");
    public static final Identifier TEX_NEXT = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_next.png");
    public static final Identifier TEX_MUSIC = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_music.png");
    public static final Identifier TEX_DM = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_dm.png");
    public static final Identifier TEX_PARTY = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_party.png");
    public static final Identifier TEX_BELL = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_bell.png");
    public static final Identifier TEX_PTT = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_ptt.png");
    public static final Identifier TEX_HEADPHONES = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_headphones.png");
    public static final Identifier TEX_AEC = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_aec.png");
    public static final Identifier TEX_MIC_SWITCH = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_mic_switch.png");
    public static final Identifier TEX_GLOBE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_globe.png");
    public static final Identifier TEX_WARP = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_warp.png");
    public static final Identifier TEX_LEAVE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_leave.png");
    public static final Identifier TEX_CLOSE = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_close.png");
    public static final Identifier TEX_SEND = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_send.png");
    public static final Identifier TEX_PLUS = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_plus.png");
    public static final Identifier TEX_SEARCH = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_search.png");
    public static final Identifier TEX_PIN = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_pin.png");
    public static final Identifier TEX_COPY = Identifier.fromNamespaceAndPath("obsidian_social", "textures/ui/di_copy.png");

    public static void drawIcon(GuiGraphicsExtractor g, Identifier tex, float x, float y, float size, int argb) {
        if (g == null || tex == null || size <= 0.1f || ((argb >>> 24) & 0xFF) == 0) return;
        float s = size / 64.0f;
        g.pose().pushMatrix();
        g.pose().translate(x, y);
        g.pose().scale(s, s);
        g.blit(GuiPipeline.TEXTURED, tex, 0, 0, 0.0f, 0.0f, 64, 64, 64, 64, 64, 64, argb);
        g.pose().popMatrix();
    }

    public static void drawSmoothCircle(GuiGraphicsExtractor g, float cx, float cy, float radius, int argb) {
        drawIcon(g, TEX_CIRCLE, cx - radius, cy - radius, radius * 2.0f, argb);
    }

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

    private enum Mode { IDLE, MEDIA, FRIEND, DM, INVITE, ADVANCEMENT, TOTEM, PEARL, NOTICE }

    public record FriendItem(String username, boolean online, String activity) {}
    public record InviteItem(String id, String from, String worldName, String roomCode, String directAddress, long timestamp) {}
    public record DmItem(String id, String from, String to, String text, long timestamp) {}

    private static final class BannerEvent {
        final Mode mode;
        final String title;
        final String subtitle;
        final int accentRgb;
        final ItemStack itemIcon;
        final boolean useMediaCover;
        final long startMs;
        final long durationMs;
        String cachedTitle180;
        String cachedSub180;
        int cachedDrawMaxW = Integer.MIN_VALUE;
        String cachedDrawTitle = "";
        String cachedDrawSub = "";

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
    private static volatile String lastCoverHash = "";
    private static volatile int currentMediaAccentRgb = 0xA855F7;
    private static volatile boolean mediaActiveNow = false;
    private static volatile boolean mediaPlayingNow = false;
    private static volatile String currentMediaTitle = "";
    private static volatile String currentMediaArtist = "";
    private static volatile long mediaPositionMs = 0L;
    private static volatile long mediaDurationMs = 0L;
    private static volatile long mediaTimelineAtMs = 0L;
    private static volatile long ignoreMediaPollsUntilMs = 0L;
    private static volatile long controlRequestGen = 0L;
    private static volatile boolean hasMediaCover = false;
    private static volatile boolean wasLanPublished = false;
    private static volatile long lastLanStateCheckMs = 0L;
    private static volatile int lastStateBodyHash = 0;
    private static volatile int lastStateBodyLen = -1;
    private static volatile int lastRoomChatBodyHash = 0;
    private static volatile int lastRoomChatBodyLen = -1;
    private static volatile boolean pendingMediaApply = false;
    private static final Set<String> SEEN_INVITES = new HashSet<>();
    private static volatile String pendingInviteRoomCode = null;
    private static volatile String pendingInviteDirect = null;
    private static volatile String pendingInviteWorld = null;
    private static volatile long pendingInviteExpiresMs = 0L;
    private static volatile long lastActivityReportMs = 0L;

    private static volatile String selfUsername = "";
    private static volatile String lastDmSender = "";
    private static volatile int unreadDmCount = 0;
    private static volatile List<FriendItem> cachedFriends = Collections.emptyList();
    private static volatile List<InviteItem> cachedInvites = Collections.emptyList();
    private static volatile List<String> cachedRequests = Collections.emptyList();
    private static final Map<String, List<DmItem>> CACHED_DMS = new ConcurrentHashMap<>();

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

    // Sub-pixel harmonic spring physics (critically damped smooth glide, zero pixel stair-stepping)
    private static float curW = 54.0f;
    private static float velW = 0.0f;
    private static float curH = 10.5f;
    private static float velH = 0.0f;
    private static float contentAlpha = 1.0f;
    private static int lastRenderStateKey = 0;
    private static long lastFrameNs = 0L;

    // Tab List -> Dynamic Island morph hand-off (the tab renderer owns the expanded panel).
    private static volatile long tabPanelSeenMs = 0L;
    private static volatile boolean tabPanelWasVisible = false;
    private static volatile int tabPanelX = 0;
    private static volatile int tabPanelY = 0;
    private static volatile int tabPanelW = 0;
    private static volatile int tabPanelH = 0;

    private ObsidianDynamicIsland() {}

    /** Live notch width (GUI pixels) so the Tab List can morph out of the exact island silhouette. */
    public static float getIslandWidth() {
        return curW;
    }

    /** Live notch height (GUI pixels). */
    public static float getIslandHeight() {
        return curH;
    }

    public static float getCompactTargetWidth() {
        boolean muted = ObsidianVoiceEngine.isVoiceEnabled() && ObsidianVoiceEngine.isMuted();
        boolean music = mediaPlayingNow && ObsidianHudConfig.isIslandShowMedia();
        if (music && muted) return 100.0f;
        if (music) return 88.0f;
        if (muted) return 74.0f;
        return 54.0f;
    }

    public static float getCompactTargetHeight() {
        boolean muted = ObsidianVoiceEngine.isVoiceEnabled() && ObsidianVoiceEngine.isMuted();
        boolean music = mediaPlayingNow && ObsidianHudConfig.isIslandShowMedia();
        if (music && muted) return 16.0f;
        if (music) return 15.5f;
        if (muted) return 15.0f;
        return 11.0f;
    }

    public static float getLiveMediaProgress() {
        if (mediaDurationMs <= 0L) return -1.0f;
        long pos = mediaPositionMs;
        if (mediaPlayingNow && mediaTimelineAtMs > 0L) {
            pos += Math.max(0L, System.currentTimeMillis() - mediaTimelineAtMs);
        }
        return Math.max(0.0f, Math.min(1.0f, (float) pos / (float) mediaDurationMs));
    }

    public static long getMediaDurationMs() {
        return mediaDurationMs;
    }

    public static long getLiveMediaPositionMs() {
        long pos = mediaPositionMs;
        if (mediaPlayingNow && mediaTimelineAtMs > 0L) {
            pos += Math.max(0L, System.currentTimeMillis() - mediaTimelineAtMs);
        }
        return mediaDurationMs > 0L ? Math.min(mediaDurationMs, Math.max(0L, pos)) : Math.max(0L, pos);
    }

    /** Seamless hand-off back to the compact HUD notch when ObsidianExpandedIslandScreen finishes retracting. */
    public static void handOffFromExpanded(float w, float h) {
        curW = Math.max(46.0f, w);
        curH = Math.max(9.5f, h);
        velW = 0.0f;
        velH = 0.0f;
        lastFrameNs = 0L;
        contentAlpha = 0.85f;
    }

    public static Identifier getCoverTexId() {
        return COVER_TEX_ID;
    }

    public static boolean isHasMediaCover() {
        return hasMediaCover;
    }

    public static int getCurrentMediaAccentRgb() {
        return currentMediaAccentRgb;
    }

    public static void showNotice(String title, String subtitle, int accentRgb) {
        pushQuickNotice(title, subtitle, accentRgb, 4200L);
    }

    public static void openExpandedIslandOnTab(Minecraft mc, String tab) {
        if (mc == null || !ObsidianHudConfig.isDynamicIslandEnabled()) return;
        mc.execute(() -> {
            if (mc.gui.screen() == null) {
                mc.gui.setScreen(new ObsidianExpandedIslandScreen(tab));
            }
        });
    }

    public static boolean isMediaActive() {
        return mediaActiveNow && !currentMediaTitle.isBlank();
    }

    public static boolean isMediaPlaying() {
        return mediaPlayingNow;
    }

    public static String getCurrentMediaTitle() {
        return currentMediaTitle;
    }

    public static String getCurrentMediaArtist() {
        return currentMediaArtist;
    }

    public static String getSelfUsername() {
        return selfUsername;
    }

    public static String getLastDmSender() {
        return lastDmSender;
    }

    public static int getUnreadDmCount() {
        return unreadDmCount;
    }

    public static void clearUnreadDms() {
        unreadDmCount = 0;
    }

    public static List<FriendItem> getCachedFriends() {
        return cachedFriends;
    }

    public static List<InviteItem> getCachedInvites() {
        return cachedInvites;
    }

    public static List<String> getCachedRequests() {
        return cachedRequests;
    }

    public static List<DmItem> getCachedDmsWith(String username) {
        if (username == null || username.isBlank()) return Collections.emptyList();
        List<DmItem> list = CACHED_DMS.get(username.trim().toLowerCase(Locale.ROOT));
        return list != null ? list : Collections.emptyList();
    }

    public static List<String> getDmConversationKeys() {
        return new ArrayList<>(CACHED_DMS.keySet());
    }

    public static void dismissInvite(String roomCode) {
        if (roomCode == null || roomCode.isBlank()) return;
        List<InviteItem> filtered = new ArrayList<>();
        for (InviteItem item : cachedInvites) {
            if (!roomCode.equalsIgnoreCase(item.roomCode())) {
                filtered.add(item);
            }
        }
        cachedInvites = Collections.unmodifiableList(filtered);
    }

    public static void sendMediaControlAsync(String action, Runnable onDone) {
        if (action == null || action.isBlank()) return;
        final String cleanAction = action.trim().toLowerCase(Locale.ROOT);
        final long gen = ++controlRequestGen;
        ignoreMediaPollsUntilMs = System.currentTimeMillis() + 900L;
        final String prevTitle = currentMediaTitle;

        if ("playpause".equals(cleanAction) && mediaActiveNow) {
            long livePos = getLiveMediaPositionMs();
            mediaPositionMs = livePos;
            mediaTimelineAtMs = System.currentTimeMillis();
            mediaPlayingNow = !mediaPlayingNow;
            if (!mediaPlayingNow && activeEvent != null && activeEvent.mode == Mode.MEDIA) {
                activeEvent = null;
            }
        } else if ("next".equals(cleanAction) || "previous".equals(cleanAction)) {
            mediaPositionMs = 0L;
            mediaTimelineAtMs = System.currentTimeMillis();
        }

        ObsidianSocialClient.IO_POOL.execute(() -> {
            Minecraft mc = Minecraft.getInstance();
            boolean needFollowUp = false;
            try {
                String q = URLEncoder.encode(cleanAction, StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/media/control?action=" + q))
                        .timeout(Duration.ofSeconds(2))
                        .GET()
                        .build();
                HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
                if (resp.statusCode() == 200 && resp.body() != null && gen == controlRequestGen) {
                    JsonObject obj = GSON.fromJson(resp.body(), JsonObject.class);
                    if (obj != null && obj.has("media") && obj.get("media").isJsonObject()) {
                        JsonObject mediaObj = obj.getAsJsonObject("media");
                        applyMediaJson(mc, mediaObj, false);
                        if (("next".equals(cleanAction) || "previous".equals(cleanAction))
                                && !prevTitle.isBlank()
                                && prevTitle.equals(str(mediaObj, "title"))) {
                            needFollowUp = true;
                        }
                    }
                    ignoreMediaPollsUntilMs = System.currentTimeMillis() + 180L;
                }
            } catch (Throwable ignored) {}
            if (onDone != null && mc != null) {
                mc.execute(onDone);
            }
            if (needFollowUp && gen == controlRequestGen) {
                try {
                    Thread.sleep(250L);
                } catch (Throwable ignored) {}
                if (gen == controlRequestGen) {
                    forcePollNow(mc, null);
                }
            }
        });
    }

    public static void sendDirectMessageAsync(String toUser, String text, Runnable onDone) {
        if (toUser == null || toUser.isBlank() || text == null || text.isBlank()) return;
        final String cleanTo = toUser.trim();
        final String cleanText = text.trim();
        String self = selfUsername != null && !selfUsername.isBlank() ? selfUsername : "Tu";
        long now = System.currentTimeMillis();
        String key = cleanTo.toLowerCase(Locale.ROOT);
        List<DmItem> cur = new ArrayList<>(getCachedDmsWith(cleanTo));
        cur.add(new DmItem("local-" + now, self, cleanTo, cleanText, now));
        if (cur.size() > 16) cur = new ArrayList<>(cur.subList(cur.size() - 16, cur.size()));
        CACHED_DMS.put(key, Collections.unmodifiableList(cur));
        lastDmSender = cleanTo;

        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String q = "to=" + URLEncoder.encode(cleanTo, StandardCharsets.UTF_8)
                        + "&text=" + URLEncoder.encode(cleanText, StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/friends/dm?" + q))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Throwable ignored) {}
            forcePollNow(Minecraft.getInstance(), onDone);
        });
    }

    public static void sendFriendActionAsync(String op, String user, Runnable onDone) {
        if (op == null || op.isBlank()) return;
        if (("accept".equals(op) || "decline".equals(op)) && user != null) {
            List<String> nextReqs = new ArrayList<>();
            for (String r : cachedRequests) {
                if (!r.equalsIgnoreCase(user)) nextReqs.add(r);
            }
            cachedRequests = Collections.unmodifiableList(nextReqs);
        }
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                String q = "op=" + URLEncoder.encode(op, StandardCharsets.UTF_8)
                        + "&user=" + URLEncoder.encode(user != null ? user : "", StandardCharsets.UTF_8);
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/friends/action?" + q))
                        .timeout(Duration.ofSeconds(3))
                        .GET()
                        .build();
                HTTP.send(req, HttpResponse.BodyHandlers.discarding());
            } catch (Throwable ignored) {}
            forcePollNow(Minecraft.getInstance(), onDone);
        });
    }

    public static void forcePollNow(Minecraft mc, Runnable onDone) {
        if (mc == null) {
            if (onDone != null) onDone.run();
            return;
        }
        ObsidianSocialClient.IO_POOL.execute(() -> {
            try {
                fetchStateOnce(mc, false);
            } catch (Throwable ignored) {}
            if (onDone != null) {
                mc.execute(onDone);
            }
        });
    }

    /**
     * Called every frame by the Tab List renderer while the Tab overlay is open.
     * Suppresses the island (the Tab panel itself is the visual continuation) and
     * remembers the last expanded panel so it can retract into the notch on close.
     */
    public static void captureTabPanel(int x, int y, int w, int h) {
        tabPanelX = x;
        tabPanelY = y;
        tabPanelW = w;
        tabPanelH = h;
        tabPanelSeenMs = System.currentTimeMillis();
        tabPanelWasVisible = true;
    }

    /** Draws the pitch-black notch silhouette (used behind the expanding Tab List panel). */
    public static void renderNotchSilhouette(GuiGraphicsExtractor g) {
        if (g == null) return;
        if (!ObsidianHudConfig.isDynamicIslandEnabled()) return;
        float bodyLeftX = g.guiWidth() * 0.5f - curW * 0.5f;
        drawBezelMergedNotchSubpixel(g, bodyLeftX, curW, curH);
    }

    private static void drawTabCollapse(GuiGraphicsExtractor g, long sinceMs) {
        if (tabPanelW < 6 || tabPanelH < 6) return;
        // Retract the unified bezel-merged Dynamic Island silhouette straight upward at y = 0.
        float p = Math.max(0.0f, Math.min(1.0f, (sinceMs - 70.0f) / 240.0f));
        float ease = 1.0f - (float) Math.pow(1.0f - p, 3.0);
        float targetW = getCompactTargetWidth();
        float targetH = getCompactTargetHeight();
        float w = tabPanelW + (targetW - tabPanelW) * ease;
        float h = tabPanelH + (targetH - tabPanelH) * ease;
        float leftX = g.guiWidth() * 0.5f - w * 0.5f;
        drawBezelMergedNotchSubpixel(g, leftX, w, h);
    }

    public static void onTotemPop() {
        if (!ObsidianHudConfig.isIslandShowCooldowns()) return;
        activeEvent = new BannerEvent(
                Mode.TOTEM,
                "Totem Attivato",
                "Protezione attiva",
                0xFFD60A,
                getTotemStack(),
                false,
                4000L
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
                4500L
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
                3800L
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

    /** Called from the 20 Hz Minecraft client tick instead of the per-frame HUD render hook. */
    public static void tick(Minecraft mc) {
        if (mc == null || mc.level == null || mc.player == null) return;
        try {
            tickAsyncPollAndLan(mc, System.currentTimeMillis());
        } catch (Throwable ignored) {}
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

        // Tab List hand-off: while Tab is held the unified bezel-merged Tab panel replaces the island.
        // When released, retract straight upward into the resting notch with zero jump.
        if (tabPanelWasVisible) {
            long since = now - tabPanelSeenMs;
            if (since < 70L) {
                lastFrameNs = 0L;
                return;
            }
            if (since < 310L) {
                lastFrameNs = 0L;
                drawTabCollapse(g, since);
                return;
            }
            handOffFromExpanded(getCompactTargetWidth(), getCompactTargetHeight());
            tabPanelWasVisible = false;
        }

        // Polling now runs at 20 Hz from MinecraftTickMixin (ObsidianDynamicIsland.tick)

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
        boolean voiceMuted = ObsidianVoiceEngine.isVoiceEnabled() && ObsidianVoiceEngine.isMuted();
        boolean showCompactMusic = (ev == null && !showPearl && mediaPlayingNow && ObsidianHudConfig.isIslandShowMedia());
        Font font = mc.font;

        // Sleek, unobtrusive bezel-merged target dimensions (flush at y = 0, exact 1.0f native text scale)
        float targetW;
        float targetH;
        int stateKey;
        if (ev != null) {
            if (ev.cachedTitle180 == null) {
                ev.cachedTitle180 = truncate(font, ev.title, 180);
                ev.cachedSub180 = truncate(font, ev.subtitle, 180);
            }
            int titleW = ObsidianUiFont.width(font, ev.cachedTitle180);
            int subW = ObsidianUiFont.width(font, ev.cachedSub180);
            int contentW = Math.max(titleW, subW);
            float rightPad = (ev.mode == Mode.MEDIA || ev.mode == Mode.DM || ev.mode == Mode.INVITE || voiceMuted) ? 30.0f : 12.0f;
            float muteExtra = (voiceMuted && (ev.mode == Mode.MEDIA || ev.mode == Mode.DM || ev.mode == Mode.INVITE)) ? 14.0f : 0.0f;
            targetW = Math.max(170.0f, Math.min(256.0f, contentW + 36.0f + rightPad + muteExtra));
            targetH = 31.0f;
            stateKey = 100 + ev.mode.ordinal() + (ev.title.hashCode() & 0xFF) + (voiceMuted ? 1024 : 0);
        } else if (showPearl) {
            targetW = voiceMuted ? 168.0f : 154.0f;
            targetH = 23.0f;
            stateKey = voiceMuted ? 13 : 3;
        } else if (showCompactMusic) {
            targetW = voiceMuted ? 100.0f : 88.0f;
            targetH = voiceMuted ? 16.0f : 15.5f;
            stateKey = voiceMuted ? 12 : 2;
        } else if (voiceMuted) {
            targetW = 74.0f;
            targetH = 15.0f;
            stateKey = 11;
        } else {
            // Minimal bezel-merged camera notch resting at top edge (NO FPS, NO text)
            targetW = 54.0f;
            targetH = 11.0f;
            stateKey = 1;
        }

        if (stateKey != lastRenderStateKey) {
            lastRenderStateKey = stateKey;
            contentAlpha = 0.15f;
        }

        // 4x sub-stepped critically-damped smooth spring (stiffness=340, damping=35 -> fluid glide, zero jitter)
        long nowNs = System.nanoTime();
        float dt = lastFrameNs == 0L
                ? 0.016f
                : Math.max(0.0005f, Math.min(0.05f, (nowNs - lastFrameNs) / 1_000_000_000.0f));
        lastFrameNs = nowNs;

        float subDt = dt * 0.25f;
        for (int step = 0; step < 4; step++) {
            float accW = 340.0f * (targetW - curW) - 35.0f * velW;
            velW += accW * subDt;
            curW += velW * subDt;

            float accH = 340.0f * (targetH - curH) - 35.0f * velH;
            velH += accH * subDt;
            curH += velH * subDt;
        }
        curW = Math.max(46.0f, curW);
        curH = Math.max(9.5f, curH);
        contentAlpha = Math.min(1.0f, contentAlpha + dt * 6.5f);

        float screenCenterX = g.guiWidth() * 0.5f;
        float bodyLeftX = screenCenterX - curW * 0.5f;

        // Draw pure OLED #000000 Bezel-Merged Notch flush at y = 0 using sub-pixel floating-point matrix transforms
        drawBezelMergedNotchSubpixel(g, bodyLeftX, curW, curH);

        int scLeft = Math.max(0, (int) Math.floor(bodyLeftX + 3.0f));
        int scRight = Math.min(g.guiWidth(), (int) Math.ceil(bodyLeftX + curW - 3.0f));
        int scBot = Math.max(2, (int) Math.floor(curH - 1.5f));
        if (scRight <= scLeft) return;

        int alphaByte = Math.max(24, Math.min(255, Math.round(contentAlpha * 255.0f)));
        int whiteCol = (alphaByte << 24) | 0xFFFFFF;
        int grayCol = (alphaByte << 24) | 0x8E8E93;

        g.enableScissor(scLeft, 0, scRight, scBot);
        g.pose().pushMatrix();
        g.pose().translate(Math.round(bodyLeftX), 0.0f);
        try {
            if (ev != null && curH >= 24.0f) {
                int iconSize = 18;
                int iconLeft = 8;
                int iconTop = Math.round((curH - iconSize) * 0.5f - 0.5f);

                if (ev.useMediaCover && hasMediaCover) {
                    g.blit(GuiPipeline.TEXTURED, COVER_TEX_ID, iconLeft, iconTop, 0f, 0f, iconSize, iconSize, iconSize, iconSize, iconSize, iconSize, whiteCol);
                    maskRoundedCornersBlack(g, iconLeft, iconTop, iconSize, iconSize);
                } else if (ev.itemIcon != null && !ev.itemIcon.isEmpty()) {
                    g.fakeItem(ev.itemIcon, iconLeft, Math.round((curH - 16.0f) * 0.5f - 0.5f));
                } else {
                    float badgeCx = iconLeft + 9.0f;
                    float badgeCy = curH * 0.5f - 0.5f;
                    drawSmoothCircle(g, badgeCx, badgeCy, 9.0f, (Math.min(72, alphaByte / 3) << 24) | (ev.accentRgb & 0xFFFFFF));
                    Identifier modeTex = switch (ev.mode) {
                        case MEDIA -> TEX_MUSIC;
                        case DM -> TEX_DM;
                        case INVITE -> TEX_PARTY;
                        case FRIEND -> TEX_PARTY;
                        default -> TEX_BELL;
                    };
                    drawIcon(g, modeTex, badgeCx - 5.0f, badgeCy - 5.0f, 10.0f, (alphaByte << 24) | (ev.accentRgb & 0xFFFFFF));
                }

                int textX = iconLeft + iconSize + 6;
                float muteReserve = voiceMuted ? 16.0f : 0.0f;
                float rightReserve = ((ev.mode == Mode.MEDIA || ev.mode == Mode.DM || ev.mode == Mode.INVITE) ? 26.0f : 10.0f) + muteReserve;
                int maxTextW = Math.max(40, Math.round(curW - rightReserve - textX));

                int textTop = Math.round((curH - 18.0f) * 0.5f - 0.5f);
                if (ev.cachedDrawMaxW != maxTextW) {
                    ev.cachedDrawMaxW = maxTextW;
                    ev.cachedDrawTitle = truncate(font, ev.title, maxTextW);
                    ev.cachedDrawSub = truncate(font, ev.subtitle, maxTextW);
                }
                ObsidianUiFont.text(g, font, ev.cachedDrawTitle, textX, textTop, whiteCol, false);
                ObsidianUiFont.text(g, font, ev.cachedDrawSub, textX, textTop + 10, grayCol, false);

                if (voiceMuted) {
                    float mCx = curW - ((ev.mode == Mode.MEDIA || ev.mode == Mode.DM || ev.mode == Mode.INVITE) ? 33.0f : 15.0f);
                    float mCy = curH * 0.5f - 0.5f;
                    drawSmoothCircle(g, mCx, mCy, 6.5f, (Math.min(200, alphaByte) << 24) | 0x450A0A);
                    drawIcon(g, TEX_MIC_OFF, mCx - 4.0f, mCy - 4.0f, 8.0f, (alphaByte << 24) | 0xF87171);
                }

                if (ev.mode == Mode.MEDIA) {
                    if (mediaPlayingNow) {
                        drawIosWaveform(g, Math.round(curW - 20.0f), Math.round(curH * 0.5f - 0.5f), 4, 11, now,
                                (alphaByte << 24) | (currentMediaAccentRgb & 0xFFFFFF), whiteCol);
                    } else {
                        drawIcon(g, TEX_PAUSE, curW - 18.0f, curH * 0.5f - 5.0f, 9.0f, (alphaByte << 24) | 0x9CA3AF);
                    }
                } else if (ev.mode == Mode.DM) {
                    float bCx = curW - 14.0f;
                    float bCy = curH * 0.5f - 0.5f;
                    drawSmoothCircle(g, bCx, bCy, 7.5f, (Math.min(230, alphaByte) << 24) | 0x2E1065);
                    drawIcon(g, TEX_DM, bCx - 4.5f, bCy - 4.5f, 9.0f, (alphaByte << 24) | 0xC084FC);
                } else if (ev.mode == Mode.INVITE) {
                    float bCx = curW - 14.0f;
                    float bCy = curH * 0.5f - 0.5f;
                    drawSmoothCircle(g, bCx, bCy, 7.5f, (Math.min(230, alphaByte) << 24) | 0x052E16);
                    drawIcon(g, TEX_PARTY, bCx - 4.5f, bCy - 4.5f, 9.0f, (alphaByte << 24) | 0x6EE7B7);
                }
            } else if (showPearl && curH >= 18.0f) {
                if (pearlStack != null && !pearlStack.isEmpty()) {
                    g.fakeItem(pearlStack, 7, Math.round((curH - 16.0f) * 0.5f - 0.5f));
                }
                float remSec = Math.max(0.1f, pearlPct * pearlMaxObservedSec);
                String leftLbl = "Ender Pearl";
                String rightLbl = String.format(Locale.ROOT, "%.1fs", remSec);
                int rightMargin = voiceMuted ? 22 : 9;
                ObsidianUiFont.text(g, font, leftLbl, 26, 4, whiteCol, false);
                int rw = ObsidianUiFont.width(font, rightLbl);
                ObsidianUiFont.text(g, font, rightLbl, Math.max(82, Math.round(curW) - rightMargin - rw), 4, grayCol, false);
                if (voiceMuted) {
                    drawIcon(g, TEX_MIC_OFF, curW - 16.5f, curH * 0.5f - 4.5f, 9.0f, (alphaByte << 24) | 0xF87171);
                }

                int trackX = 26;
                int trackW = Math.max(24, Math.round(curW) - trackX - rightMargin);
                int fillW = Math.max(1, Math.round(trackW * pearlPct));
                int barY = Math.round(curH) - 6;
                g.fill(trackX, barY, trackX + trackW, barY + 2, (alphaByte << 24) | 0x2C2C2E);
                g.fill(trackX, barY, trackX + fillW, barY + 2, (alphaByte << 24) | 0x30D158);
            } else if (showCompactMusic && curH >= 12.5f) {
                int mini = 11;
                int mLeft = 6;
                int mTop = Math.max(1, Math.round((curH - mini) * 0.5f - 0.3f));
                if (hasMediaCover) {
                    g.blit(GuiPipeline.TEXTURED, COVER_TEX_ID, mLeft, mTop, 0f, 0f, mini, mini, mini, mini, mini, mini, whiteCol);
                    maskRoundedCornersBlack(g, mLeft, mTop, mini, mini);
                } else {
                    drawSmoothCircle(g, mLeft + 5.5f, curH * 0.5f - 0.3f, 5.5f, (Math.min(180, alphaByte) << 24) | (currentMediaAccentRgb & 0xFFFFFF));
                    drawIcon(g, TEX_MUSIC, mLeft + 2.0f, curH * 0.5f - 3.8f, 7.0f, whiteCol);
                }
                if (voiceMuted) {
                    float mCx = curW - 29.0f;
                    float mCy = curH * 0.5f - 0.3f;
                    drawSmoothCircle(g, mCx, mCy, 5.5f, (Math.min(200, alphaByte) << 24) | 0x450A0A);
                    drawIcon(g, TEX_MIC_OFF, mCx - 4.0f, mCy - 4.0f, 8.0f, (alphaByte << 24) | 0xF87171);
                }
                drawIosWaveform(g, Math.round(curW - 18.0f), Math.round(curH * 0.5f - 0.3f), 4, 8, now,
                        (alphaByte << 24) | (currentMediaAccentRgb & 0xFFFFFF), (alphaByte << 24) | 0xE9D5FF);
            } else if (voiceMuted) {
                float midY = curH * 0.5f - 0.4f;
                drawSmoothCircle(g, 13.0f, midY, 5.6f, (Math.min(220, alphaByte) << 24) | 0x450A0A);
                drawIcon(g, TEX_MIC_OFF, 8.5f, midY - 4.5f, 9.0f, (alphaByte << 24) | 0xF87171);
                float camCx = curW - 10.5f;
                drawSmoothCircle(g, camCx, midY, 2.8f, 0xFF0E1320);
                drawSmoothCircle(g, camCx, midY, 1.5f, 0xFF1A2D54);
                drawSmoothCircle(g, camCx - 0.4f, midY - 0.4f, 0.7f, 0x808AB4FF);
            } else {
                // Sleek idle bezel-merged notch: discrete TrueDepth optical lens on right + subtle crisp icon if unread
                boolean hasDm = unreadDmCount > 0;
                boolean hasInv = !cachedInvites.isEmpty() || !cachedRequests.isEmpty();
                float midY = Math.max(4.5f, curH * 0.5f - 0.4f);
                if (hasDm || hasInv) {
                    int alertColor = hasDm ? 0xFF60A5FA : 0xFF34D399;
                    drawIcon(g, hasDm ? TEX_DM : TEX_BELL, 7.0f, midY - 3.8f, 7.6f, alertColor);
                }
                float camCx = curW - 10.0f;
                drawSmoothCircle(g, camCx, midY, 2.6f, 0xFF0E1320);
                drawSmoothCircle(g, camCx, midY, 1.4f, 0xFF1A2D54);
                drawSmoothCircle(g, camCx - 0.4f, midY - 0.4f, 0.65f, 0x808AB4FF);
            }
        } finally {
            g.pose().popMatrix();
            g.disableScissor();
        }
    }

    /**
     * Renders the 16x-supersampled pure-OLED #000000 Bezel-Merged Notch flush at y = 0
     * using exact floating-point Matrix3x2fStack translation & scale (zero pixel stair-stepping).
     * Texture layout (256x64): body spans y=0..58, outward bezel ear spans x=0..24 and x=232..256.
     */
    public static void drawBezelMergedNotchSubpixel(GuiGraphicsExtractor g, float bodyLeftX, float bodyW, float bodyH) {
        if (bodyH > 29.0f) {
            drawBezelExpandedCard(g, bodyLeftX, bodyW, bodyH);
            return;
        }
        float capScale = bodyH / 58.0f;
        float earOutW = 24.0f * capScale;
        float capBodyW = 40.0f * capScale;
        float midW = Math.max(0.5f, bodyW - capBodyW * 2.0f);

        // 1. Left Cap + Top-Left Concave Bezel Fillet Ear
        g.pose().pushMatrix();
        g.pose().translate(bodyLeftX - earOutW, 0.0f);
        g.pose().scale(capScale, capScale);
        g.blit(GuiPipeline.TEXTURED, NOTCH_TEX_ID, 0, 0, 0.0f, 0.0f, 64, 64, 64, 64, 256, 64, 0xFFFFFFFF);
        g.pose().popMatrix();

        // 2. Center Solid #000000 Bezel Span (0.2px seam overlap avoids sub-pixel fractional gap)
        g.pose().pushMatrix();
        g.pose().translate(bodyLeftX + capBodyW - 0.2f, 0.0f);
        g.pose().scale((midW + 0.4f) / 128.0f, capScale);
        g.blit(GuiPipeline.TEXTURED, NOTCH_TEX_ID, 0, 0, 64.0f, 0.0f, 128, 64, 128, 64, 256, 64, 0xFFFFFFFF);
        g.pose().popMatrix();

        // 3. Right Cap + Top-Right Concave Bezel Fillet Ear
        g.pose().pushMatrix();
        g.pose().translate(bodyLeftX + capBodyW + midW, 0.0f);
        g.pose().scale(capScale, capScale);
        g.blit(GuiPipeline.TEXTURED, NOTCH_TEX_ID, 0, 0, 192.0f, 0.0f, 64, 64, 64, 64, 256, 64, 0xFFFFFFFF);
        g.pose().popMatrix();
    }

    /**
     * Renders the expanded iPhone-style OLED card flush at y=0 with crisp non-stretched 9-slice
     * rounded bottom corners and sleek fixed-proportion concave top bezel fillet ears.
     */
    public static void drawBezelExpandedCard(GuiGraphicsExtractor g, float leftX, float bodyW, float bodyH) {
        float s = Math.max(0.25f, Math.min(1.0f, Math.min(bodyW / 72.0f, bodyH / 56.0f)));
        float marginX = 4.0f * s;
        float marginBot = 8.0f * s;

        float ox = leftX - marginX;
        float totalW = bodyW + marginX * 2.0f;
        float totalH = bodyH + marginBot;

        float colL = 28.0f * s;
        float colR = 28.0f * s;
        float colM = Math.max(0.5f, totalW - colL - colR);

        float rowT = 24.0f * s;
        float rowB = 32.0f * s;
        float rowM = Math.max(0.5f, totalH - rowT - rowB);

        float x0 = ox;
        float x1 = ox + colL;
        float x2 = x1 + colM;
        float y0 = 0.0f;
        float y1 = rowT;
        float y2 = rowT + rowM;

        // 3x3 crisp 9-slice of dynamic_card_black.png (96x96)
        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 0, 0, 28, 24, x0, y0, colL + 0.15f, rowT + 0.15f, 0xFFFFFFFF);
        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 28, 0, 40, 24, x1 - 0.1f, y0, colM + 0.25f, rowT + 0.15f, 0xFFFFFFFF);
        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 68, 0, 28, 24, x2 - 0.1f, y0, colR + 0.1f, rowT + 0.15f, 0xFFFFFFFF);

        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 0, 24, 28, 40, x0, y1 - 0.1f, colL + 0.15f, rowM + 0.25f, 0xFFFFFFFF);
        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 28, 24, 40, 40, x1 - 0.1f, y1 - 0.1f, colM + 0.25f, rowM + 0.25f, 0xFFFFFFFF);
        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 68, 24, 28, 40, x2 - 0.1f, y1 - 0.1f, colR + 0.1f, rowM + 0.25f, 0xFFFFFFFF);

        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 0, 64, 28, 32, x0, y2 - 0.1f, colL + 0.15f, rowB + 0.1f, 0xFFFFFFFF);
        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 28, 64, 40, 32, x1 - 0.1f, y2 - 0.1f, colM + 0.25f, rowB + 0.1f, 0xFFFFFFFF);
        drawScaledTexPatch(g, CARD_TEX_ID, 96, 96, 68, 64, 28, 32, x2 - 0.1f, y2 - 0.1f, colR + 0.1f, rowB + 0.1f, 0xFFFFFFFF);

        // Fixed-proportion concave bezel fillet ears at top-left & top-right (never stretched!)
        float earSize = Math.min(11.0f, bodyH * 0.40f);
        drawScaledTexPatch(g, EARS_TEX_ID, 64, 32, 0, 0, 32, 32, leftX - earSize + 0.2f, 0.0f, earSize, earSize, 0xFFFFFFFF);
        drawScaledTexPatch(g, EARS_TEX_ID, 64, 32, 32, 0, 32, 32, leftX + bodyW - 0.2f, 0.0f, earSize, earSize, 0xFFFFFFFF);
    }

    /** Draws a silky 16x-supersampled tinted rounded rectangle/pill using ui_pill_white.png 9-slice. */
    public static void drawSmoothRoundedPill(GuiGraphicsExtractor g, float x, float y, float w, float h, int argb) {
        if (w <= 1.0f || h <= 1.0f || ((argb >>> 24) & 0xFF) == 0) return;
        float ps = Math.max(0.15f, Math.min(1.0f, Math.min(w, h) / 40.0f));
        float c = 20.0f * ps;
        float midW = Math.max(0.2f, w - 2.0f * c);
        float midH = Math.max(0.2f, h - 2.0f * c);

        float x1 = x + c;
        float x2 = x1 + midW;
        float y1 = y + c;
        float y2 = y1 + midH;

        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 0, 0, 20, 20, x, y, c + 0.1f, c + 0.1f, argb);
        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 20, 0, 24, 20, x1 - 0.05f, y, midW + 0.1f, c + 0.1f, argb);
        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 44, 0, 20, 20, x2 - 0.05f, y, c + 0.05f, c + 0.1f, argb);

        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 0, 20, 20, 24, x, y1 - 0.05f, c + 0.1f, midH + 0.1f, argb);
        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 20, 20, 24, 24, x1 - 0.05f, y1 - 0.05f, midW + 0.1f, midH + 0.1f, argb);
        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 44, 20, 20, 24, x2 - 0.05f, y1 - 0.05f, c + 0.05f, midH + 0.1f, argb);

        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 0, 44, 20, 20, x, y2 - 0.05f, c + 0.1f, c + 0.05f, argb);
        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 20, 44, 24, 20, x1 - 0.05f, y2 - 0.05f, midW + 0.1f, c + 0.05f, argb);
        drawScaledTexPatch(g, PILL_WHITE_TEX_ID, 64, 64, 44, 44, 20, 20, x2 - 0.05f, y2 - 0.05f, c + 0.05f, c + 0.05f, argb);
    }

    private static void drawScaledTexPatch(
            GuiGraphicsExtractor g,
            Identifier tex,
            int texW,
            int texH,
            int srcX,
            int srcY,
            int srcW,
            int srcH,
            float dstX,
            float dstY,
            float dstW,
            float dstH,
            int argb
    ) {
        if (dstW <= 0.01f || dstH <= 0.01f) return;
        g.pose().pushMatrix();
        g.pose().translate(dstX, dstY);
        g.pose().scale(dstW / (float) srcW, dstH / (float) srcH);
        g.blit(GuiPipeline.TEXTURED, tex, 0, 0, (float) srcX, (float) srcY, srcW, srcH, srcW, srcH, texW, texH, argb);
        g.pose().popMatrix();
    }

    public static void maskRoundedCornersBlack(GuiGraphicsExtractor g, int x, int y, int w, int h) {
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

    public static void drawFilledCircle(GuiGraphicsExtractor g, int cx, int cy, int r, int argb) {
        for (int dy = -r; dy <= r; dy++) {
            int dx = (int) Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
            g.fill(cx - dx, cy + dy, cx + dx + 1, cy + dy + 1, argb);
        }
    }

    public static void drawIosWaveform(GuiGraphicsExtractor g, int startX, int centerY, int bars, int maxH, long nowMs, int colorA, int colorB) {
        double t = nowMs / 135.0;
        for (int i = 0; i < bars; i++) {
            double wave = 0.25 + 0.75 * Math.abs(Math.sin(t + i * 1.15));
            int bh = Math.max(2, (int) Math.round(wave * maxH));
            int half = bh / 2;
            int bx = startX + i * 3;
            int col = (i % 2 == 0) ? colorA : colorB;
            g.fill(bx, centerY - half, bx + 2, centerY + bh - half, col);
        }
    }

    private static void tickAsyncPollAndLan(Minecraft mc, long now) {
        IntegratedServer srv = mc.getSingleplayerServer();
        if (now - lastLanStateCheckMs >= 500L) {
            lastLanStateCheckMs = now;
            boolean published = srv != null && srv.isPublished();
            if (published && !wasLanPublished) {
                wasLanPublished = true;
                // Automatically provision an Obsidian Room Code and write it in chat even for vanilla "Open to LAN"
                ObsidianFriendsScreen.ensureAutoHostForPublishedLan(mc, srv);
            } else if (!published) {
                if (wasLanPublished) {
                    ObsidianFriendsScreen.clearChatAnnouncedCode();
                }
                wasLanPublished = false;
            }
        }

        long pollInterval = mediaActiveNow ? 300L : 650L;
        if (pollInFlight || now - lastPollMs < pollInterval) return;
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
                fetchStateOnce(mc, true);
            } catch (Exception ignored) {
            } finally {
                pollInFlight = false;
            }
        });
    }

    private static void fetchStateOnce(Minecraft mc, boolean reportRoomChat) throws Exception {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(ObsidianSocialClient.getServerBaseUrl() + "/obsidian/media.json"))
                .timeout(Duration.ofSeconds(2))
                .GET()
                .build();
        HttpResponse<String> resp = HTTP.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() != 200 || resp.body() == null) return;
        String body = resp.body();
        int bodyHash = body.hashCode();
        int bodyLen = body.length();
        boolean sameBody = bodyLen == lastStateBodyLen && bodyHash == lastStateBodyHash;
        boolean needRoomChat = reportRoomChat
                && (bodyLen != lastRoomChatBodyLen || bodyHash != lastRoomChatBodyHash);
        boolean mediaBlocked = System.currentTimeMillis() < ignoreMediaPollsUntilMs;
        boolean resumePendingMedia = sameBody && pendingMediaApply && !mediaBlocked;
        if (sameBody && !needRoomChat && !resumePendingMedia) return;
        JsonObject root = GSON.fromJson(body, JsonObject.class);
        if (root == null) return;

        // 0. If World Host was started from the Launcher window while in-game, announce Room Code in chat too
        if (needRoomChat) {
            lastRoomChatBodyLen = bodyLen;
            lastRoomChatBodyHash = bodyHash;
            if (root.has("activeHost") && root.get("activeHost").isJsonObject()) {
                JsonObject ah = root.getAsJsonObject("activeHost");
                String hCode = str(ah, "roomCode");
                String hWorld = str(ah, "worldName");
                if (!hCode.isBlank()) {
                    ObsidianFriendsScreen.announceHostRoomCodeInChat(mc, hCode, hWorld.isBlank() ? "Mondo Singleplayer" : hWorld);
                }
            } else {
                ObsidianFriendsScreen.clearChatAnnouncedCode();
            }
        }

        if (sameBody) {
            // Same payload requested only to finish a deferred media apply or room-chat report.
            if (resumePendingMedia) {
                applyMediaSection(mc, root);
                pendingMediaApply = false;
            }
            return;
        }
        lastStateBodyLen = bodyLen;
        lastStateBodyHash = bodyHash;

        // 1. PC Media state & track change check (Windows SMTC)
        if (mediaBlocked) {
            pendingMediaApply = true;
        } else {
            applyMediaSection(mc, root);
            pendingMediaApply = false;
        }

        // 1b. Update cached social snapshot for Expanded Dynamic Island
        String self = str(root, "selfUsername");
        if (!self.isBlank()) selfUsername = self;

        if (root.has("friends") && root.get("friends").isJsonArray()) {
            List<FriendItem> nextFriends = new ArrayList<>();
            for (JsonElement el : root.getAsJsonArray("friends")) {
                if (!el.isJsonObject()) continue;
                JsonObject fo = el.getAsJsonObject();
                String uname = str(fo, "username");
                if (uname.isBlank()) continue;
                boolean on = fo.has("online") && !fo.get("online").isJsonNull() && fo.get("online").getAsBoolean();
                nextFriends.add(new FriendItem(uname, on, str(fo, "activity")));
            }
            cachedFriends = Collections.unmodifiableList(nextFriends);
        }

        if (root.has("pendingInvites") && root.get("pendingInvites").isJsonArray()) {
            List<InviteItem> nextInvs = new ArrayList<>();
            for (JsonElement el : root.getAsJsonArray("pendingInvites")) {
                if (!el.isJsonObject()) continue;
                JsonObject io = el.getAsJsonObject();
                String code = str(io, "roomCode");
                String from = str(io, "from");
                if (code.isBlank() || from.isBlank()) continue;
                String direct = io.has("directAddress") && !io.get("directAddress").isJsonNull() ? io.get("directAddress").getAsString() : null;
                long ts = io.has("timestamp") && !io.get("timestamp").isJsonNull() ? io.get("timestamp").getAsLong() : 0L;
                nextInvs.add(new InviteItem(str(io, "id"), from, str(io, "worldName"), code, direct, ts));
            }
            cachedInvites = Collections.unmodifiableList(nextInvs);
        }

        if (root.has("pendingRequests") && root.get("pendingRequests").isJsonArray()) {
            List<String> nextReqs = new ArrayList<>();
            for (JsonElement el : root.getAsJsonArray("pendingRequests")) {
                if (!el.isJsonObject()) continue;
                String uname = str(el.getAsJsonObject(), "username");
                if (!uname.isBlank()) nextReqs.add(uname);
            }
            cachedRequests = Collections.unmodifiableList(nextReqs);
        }

        if (root.has("messagesByFriend") && root.get("messagesByFriend").isJsonObject()) {
            JsonObject mbf = root.getAsJsonObject("messagesByFriend");
            for (Map.Entry<String, JsonElement> entry : mbf.entrySet()) {
                if (entry.getValue() == null || !entry.getValue().isJsonArray()) continue;
                List<DmItem> thread = new ArrayList<>();
                for (JsonElement mel : entry.getValue().getAsJsonArray()) {
                    if (!mel.isJsonObject()) continue;
                    JsonObject mo = mel.getAsJsonObject();
                    String txt = str(mo, "text");
                    if (txt.isBlank()) continue;
                    long ts = mo.has("timestamp") && !mo.get("timestamp").isJsonNull() ? mo.get("timestamp").getAsLong() : 0L;
                    thread.add(new DmItem(str(mo, "id"), str(mo, "from"), str(mo, "to"), txt, ts));
                }
                CACHED_DMS.put(entry.getKey().toLowerCase(Locale.ROOT), Collections.unmodifiableList(thread));
            }
        }

        // 2. Legacy Host World invites from Obsidian peers
        if (ObsidianHudConfig.isIslandShowFriends() && root.has("invites") && root.get("invites").isJsonArray()) {
            JsonArray invs = root.getAsJsonArray("invites");
            for (JsonElement el : invs) {
                if (!el.isJsonObject()) continue;
                JsonObject inv = el.getAsJsonObject();
                String from = str(inv, "username");
                String addr = str(inv, "serverOrPort");
                long ts = inv.has("timestamp") && !inv.get("timestamp").isJsonNull() ? inv.get("timestamp").getAsLong() : 0L;
                String sig = from + "@" + ts;
                if (!from.isBlank() && SEEN_INVITES.add(sig)) {
                    activeEvent = new BannerEvent(
                            Mode.INVITE,
                            "Invito Mondo • " + from,
                            addr,
                            0x30D158,
                            null,
                            false,
                            5000L
                    );
                }
            }
        }

        // 3. Social Events from FriendsService (World Host Invites [J], Friend Requests, Live DMs [I])
        if (ObsidianHudConfig.isIslandShowFriends() && root.has("socialEvents") && root.get("socialEvents").isJsonArray()) {
            JsonArray evs = root.getAsJsonArray("socialEvents");
            for (JsonElement el : evs) {
                if (!el.isJsonObject()) continue;
                JsonObject ev = el.getAsJsonObject();
                String kind = str(ev, "kind");
                String from = str(ev, "from");
                String title = str(ev, "title");
                String sub = str(ev, "subtitle");
                if ("invite".equals(kind)) {
                    String code = str(ev, "roomCode");
                    String direct = ev.has("directAddress") && !ev.get("directAddress").isJsonNull() ? ev.get("directAddress").getAsString() : null;
                    if (!code.isBlank()) {
                        pendingInviteRoomCode = code;
                        pendingInviteDirect = direct;
                        pendingInviteWorld = sub;
                        pendingInviteExpiresMs = System.currentTimeMillis() + 45_000L;
                    }
                    activeEvent = new BannerEvent(Mode.INVITE, title, sub, 0x30D158, null, false, 6500L);
                } else if ("friend_request".equals(kind) || "friend_accept".equals(kind)) {
                    activeEvent = new BannerEvent(Mode.FRIEND, title, sub, 0x0A84FF, null, false, 5200L);
                } else if ("dm".equals(kind)) {
                    String senderName = !from.isBlank() ? from : title;
                    lastDmSender = senderName;
                    unreadDmCount++;
                    activeEvent = new BannerEvent(
                            Mode.DM,
                            senderName + " (DM)",
                            sub,
                            0x0A84FF,
                            null,
                            false,
                            6800L
                    );
                    mc.execute(() -> {
                        try {
                            if (mc.player != null) {
                                mc.player.playSound(SoundEvents.EXPERIENCE_ORB_PICKUP, 0.25f, 1.55f);
                            }
                        } catch (Throwable ignored) {}
                    });
                }
            }
        }
    }

    private static void applyMediaSection(Minecraft mc, JsonObject root) {
        if (ObsidianHudConfig.isIslandShowMedia() && root.has("media") && root.get("media").isJsonObject()) {
            applyMediaJson(mc, root.getAsJsonObject("media"), true);
        } else {
            mediaActiveNow = false;
            mediaPlayingNow = false;
            mediaPositionMs = 0L;
            mediaDurationMs = 0L;
            if (activeEvent != null && activeEvent.mode == Mode.MEDIA) {
                activeEvent = null;
            }
        }
    }

    private static void applyMediaJson(Minecraft mc, JsonObject m, boolean showBannerOnChange) {
        if (m == null) return;
        boolean active = m.has("active") && !m.get("active").isJsonNull() && m.get("active").getAsBoolean();
        boolean playing = m.has("playing") && !m.get("playing").isJsonNull() && m.get("playing").getAsBoolean();
        String title = str(m, "title");
        String artist = str(m, "artist");
        String thumbB64 = str(m, "thumbPngBase64");
        String coverHash = str(m, "coverHash");
        if (m.has("accentRgb") && !m.get("accentRgb").isJsonNull()) {
            try {
                currentMediaAccentRgb = m.get("accentRgb").getAsInt() & 0xFFFFFF;
            } catch (Throwable ignored) {}
        }
        if (m.has("positionMs") && !m.get("positionMs").isJsonNull()) {
            try {
                mediaPositionMs = Math.max(0L, m.get("positionMs").getAsLong());
            } catch (Throwable ignored) {}
        }
        if (m.has("durationMs") && !m.get("durationMs").isJsonNull()) {
            try {
                mediaDurationMs = Math.max(0L, m.get("durationMs").getAsLong());
            } catch (Throwable ignored) {}
        }
        mediaTimelineAtMs = System.currentTimeMillis();

        mediaActiveNow = active && !title.isBlank();
        mediaPlayingNow = mediaActiveNow && playing;
        if (!mediaPlayingNow && activeEvent != null && activeEvent.mode == Mode.MEDIA) {
            activeEvent = null;
        }
        if (mediaActiveNow) {
            currentMediaTitle = title;
            currentMediaArtist = artist;
            String key = title + "|" + artist;
            boolean trackChanged = !key.equals(lastTrackKey);
            if (trackChanged) {
                lastTrackKey = key;
                lastCoverHash = "";
                hasMediaCover = false;
            }

            String effectiveHash = coverHash.isBlank()
                    ? (thumbB64.length() > 0 ? Integer.toHexString(thumbB64.hashCode()) : "")
                    : coverHash;
            if (!thumbB64.isBlank() && (!effectiveHash.equals(lastCoverHash) || !hasMediaCover)) {
                lastCoverHash = effectiveHash;
                final String b64 = thumbB64;
                if (mc != null) {
                    mc.execute(() -> {
                        try {
                            mc.getTextureManager().release(COVER_TEX_ID);
                            mc.getTextureManager().registerProvider(COVER_TEX_ID, new Base64TextureProvider2d(b64));
                            hasMediaCover = true;
                        } catch (Throwable ignored) {
                            hasMediaCover = false;
                        }
                    });
                }
            }

            if (showBannerOnChange && trackChanged && playing) {
                activeEvent = new BannerEvent(
                        Mode.MEDIA,
                        title,
                        artist.isBlank() ? "In riproduzione" : artist,
                        currentMediaAccentRgb,
                        null,
                        true,
                        4800L
                );
            }
        } else {
            currentMediaTitle = "";
            currentMediaArtist = "";
            mediaPositionMs = 0L;
            mediaDurationMs = 0L;
            hasMediaCover = false;
            lastTrackKey = "";
            lastCoverHash = "";
        }
    }

    private static String str(JsonObject obj, String key) {
        if (obj == null || !obj.has(key) || obj.get(key).isJsonNull()) return "";
        try {
            return obj.get(key).getAsString();
        } catch (Throwable ignored) {
            return "";
        }
    }

    public static String truncate(Font font, String s, int maxW) {
        if (s == null || s.isEmpty()) return "";
        if (ObsidianUiFont.width(font, s) <= maxW) return s;
        int lo = 1;
        int hi = s.length();
        int best = 0;
        StringBuilder sb = new StringBuilder(s.length() + 3);
        while (lo <= hi) {
            int mid = (lo + hi) >>> 1;
            sb.setLength(0);
            sb.append(s, 0, mid).append("...");
            if (ObsidianUiFont.width(font, sb.toString()) <= maxW) {
                best = mid;
                lo = mid + 1;
            } else {
                hi = mid - 1;
            }
        }
        return best == 0 ? "..." : s.substring(0, best) + "...";
    }
}
