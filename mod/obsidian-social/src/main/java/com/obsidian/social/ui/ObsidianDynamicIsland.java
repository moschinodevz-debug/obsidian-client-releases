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
 * Obsidian Dynamic Island — compact dark translucent Liquid Glass pill at top center
 * that expands with damped harmonic spring physics when:
 * 1) PC music changes (Windows SMTC cover art + title + artist + equalizer)
 * 2) Host World invite / LAN publish / Friend comes online
 * 3) Advancement unlocked
 * 4) Cooldown timer (Ender Pearl countdown / Totem of Undying pop)
 * 5) Quick client notice (e.g. Liquid Glass Chat copied)
 */
public final class ObsidianDynamicIsland {
    private static final Gson GSON = new Gson();
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(2))
            .build();
    private static final Identifier COVER_TEX_ID =
            Identifier.fromNamespaceAndPath("obsidian_social", "dynamic/media_cover");
    // Lazily created AFTER Minecraft binds item DataComponent holders (never in <clinit>!)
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

    // Harmonic spring physics for width & height
    private static float curW = 118.0f;
    private static float velW = 0.0f;
    private static float curH = 20.0f;
    private static float velH = 0.0f;
    private static long lastFrameNs = 0L;

    private ObsidianDynamicIsland() {}

    public static void onTotemPop() {
        if (!ObsidianHudConfig.isIslandShowCooldowns()) return;
        activeEvent = new BannerEvent(
                Mode.TOTEM,
                "TOTEM ATTIVATO",
                "Protezione & Rigenerazione attiva",
                0xFACC15,
                getTotemStack(),
                false,
                4500L
        );
    }

    public static void onAdvancementUnlocked(String advTitle, ItemStack icon) {
        if (!ObsidianHudConfig.isIslandShowAdvancements()) return;
        String clean = (advTitle != null && !advTitle.isBlank()) ? advTitle : "Nuovo Progresso";
        activeEvent = new BannerEvent(
                Mode.ADVANCEMENT,
                "PROGRESSO SBLOCCATO",
                clean,
                0xE879F9,
                icon != null && !icon.isEmpty() ? icon : getStarStack(),
                false,
                5000L
        );
    }

    public static void onFriendOnline(String username) {
        if (!ObsidianHudConfig.isIslandShowFriends()) return;
        if (username == null || username.isBlank()) return;
        activeEvent = new BannerEvent(
                Mode.FRIEND,
                "AMICO ONLINE",
                username + " si e connesso su Obsidian",
                0x10B981,
                null,
                false,
                4200L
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
        Font font = mc.font;

        // Target dimensions for spring
        float targetW;
        float targetH;
        if (ev != null) {
            int titleW = font.width(ev.title);
            int subW = font.width(truncate(font, ev.subtitle, 195));
            int contentW = Math.max(titleW, subW);
            targetW = Math.max(198.0f, Math.min(286.0f, contentW + (ev.mode == Mode.MEDIA ? 78.0f : 56.0f)));
            targetH = 38.0f;
        } else if (showPearl) {
            targetW = 196.0f;
            targetH = 28.0f;
        } else {
            String idleText = "OBSIDIAN  •  " + mc.getFps() + " FPS";
            targetW = Math.max(114.0f, font.width(idleText) + 28.0f);
            targetH = 20.0f;
        }

        // Frame-rate independent damped spring step (stiffness=250, damping=21 -> smooth elastic feel)
        long nowNs = System.nanoTime();
        float dt = lastFrameNs == 0L ? 0.016f : Math.max(0.001f, Math.min(0.05f, (nowNs - lastFrameNs) / 1_000_000_000.0f));
        lastFrameNs = nowNs;

        float accW = 250.0f * (targetW - curW) - 21.0f * velW;
        velW += accW * dt;
        curW += velW * dt;

        float accH = 250.0f * (targetH - curH) - 21.0f * velH;
        velH += accH * dt;
        curH += velH * dt;

        int pw = Math.max(80, Math.round(curW));
        int ph = Math.max(18, Math.round(curH));
        int px = (g.guiWidth() - pw) / 2;
        int py = 6;

        // Kawase blurred dark translucent Liquid Glass capsule
        ObsidianBlurController.drawHudBlurredBackdrop(g, px, py, pw, ph, 0xDF0B0718);

        int accentRgb = ev != null ? ev.accentRgb : (showPearl ? 0xA855F7 : 0x9333EA);
        // Subtle glowing top rim accent
        g.fill(px + 8, py, px + pw - 8, py + 1, 0xCC000000 | accentRgb);

        g.enableScissor(px + 2, py + 1, px + pw - 2, py + ph - 1);
        try {
            if (ev != null && ph >= 28) {
                int iconLeft = px + 8;
                int iconTop = py + (ph - 24) / 2;
                if (ev.useMediaCover && hasMediaCover) {
                    g.fill(iconLeft - 1, iconTop - 1, iconLeft + 25, iconTop + 25, 0x88000000 | accentRgb);
                    g.blit(GuiPipeline.TEXTURED, COVER_TEX_ID, iconLeft, iconTop, 0f, 0f, 24, 24, 24, 24, 24, 24, 0xFFFFFFFF);
                } else if (ev.itemIcon != null && !ev.itemIcon.isEmpty()) {
                    g.fakeItem(ev.itemIcon, iconLeft + 4, py + (ph - 16) / 2);
                } else {
                    ObsidianThemeRenderer.renderLogoIcon(g, iconLeft + 3, py + (ph - 18) / 2, 18);
                }

                int textX = iconLeft + 30;
                int maxTextW = Math.max(40, pw - (ev.mode == Mode.MEDIA ? 66 : 44));
                g.text(font, truncate(font, ev.title, maxTextW), textX, py + 7, 0xFF000000 | accentRgb, true);
                g.text(font, truncate(font, ev.subtitle, maxTextW), textX, py + 19, 0xFFF3E8FF, true);

                // Animated 4-bar equalizer on right when playing music
                if (ev.mode == Mode.MEDIA) {
                    int eqX = px + pw - 22;
                    int eqBaseY = py + ph - 11;
                    double t = now / 140.0;
                    for (int b = 0; b < 4; b++) {
                        int barH = 4 + (int) Math.round((0.5 + 0.5 * Math.sin(t + b * 1.35)) * 10.0);
                        int bx = eqX + b * 4;
                        int col = (b % 2 == 0) ? 0xFFC084FC : 0xFF22D3EE;
                        g.fill(bx, eqBaseY - barH, bx + 2, eqBaseY, col);
                    }
                }

                // Bottom remaining-duration liquid progress line
                float rem = Math.max(0f, Math.min(1f, 1.0f - (now - ev.startMs) / (float) ev.durationMs));
                int barW = Math.round((pw - 18) * rem);
                if (barW > 0) {
                    g.fill(px + 9, py + ph - 3, px + 9 + barW, py + ph - 1, 0xDD000000 | accentRgb);
                }
            } else if (showPearl && ph >= 24) {
                if (pearlStack != null && !pearlStack.isEmpty()) {
                    g.fakeItem(pearlStack, px + 7, py + (ph - 16) / 2);
                }
                float remSec = Math.max(0.1f, pearlPct * pearlMaxObservedSec);
                String label = String.format(Locale.ROOT, "Ender Pearl  •  %.1fs", remSec);
                g.text(font, label, px + 27, py + 7, 0xFFE9D5FF, true);
                int trackW = pw - 36;
                int fillW = Math.max(1, Math.round(trackW * pearlPct));
                g.fill(px + 27, py + ph - 6, px + 27 + trackW, py + ph - 4, 0x44FFFFFF);
                g.fill(px + 27, py + ph - 6, px + 27 + fillW, py + ph - 4, 0xFFC084FC);
            } else {
                ObsidianThemeRenderer.renderLogoIcon(g, px + 6, py + (ph - 12) / 2, 12);
                String idleText = "OBSIDIAN  •  " + mc.getFps() + " FPS";
                g.text(font, idleText, px + 22, py + (ph - 8) / 2, 0xFFE9D5FF, true);
            }
        } finally {
            g.disableScissor();
        }
    }

    private static void tickAsyncPollAndLan(Minecraft mc, long now) {
        // Detect local Host World / Open to LAN publication
        IntegratedServer srv = mc.getSingleplayerServer();
        boolean published = srv != null && srv.isPublished();
        if (published && !wasLanPublished) {
            wasLanPublished = true;
            int port = srv.getPort();
            if (ObsidianHudConfig.isIslandShowFriends()) {
                activeEvent = new BannerEvent(
                        Mode.INVITE,
                        "HOST WORLD ATTIVO",
                        "Mondo aperto su porta " + port + " • Invito inviato",
                        0xA855F7,
                        null,
                        false,
                        5000L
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

        // Periodically report live activity to Obsidian Friends Network (every 5s)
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

                // 1. PC Media track change check (Windows SMTC)
                if (ObsidianHudConfig.isIslandShowMedia() && root.has("media") && root.get("media").isJsonObject()) {
                    JsonObject m = root.getAsJsonObject("media");
                    boolean active = m.has("active") && !m.get("active").isJsonNull() && m.get("active").getAsBoolean();
                    boolean playing = m.has("playing") && !m.get("playing").isJsonNull() && m.get("playing").getAsBoolean();
                    String title = m.has("title") && !m.get("title").isJsonNull() ? m.get("title").getAsString() : "";
                    String artist = m.has("artist") && !m.get("artist").isJsonNull() ? m.get("artist").getAsString() : "";
                    String thumbB64 = m.has("thumbPngBase64") && !m.get("thumbPngBase64").isJsonNull() ? m.get("thumbPngBase64").getAsString() : "";

                    if (active && playing && !title.isBlank()) {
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
                            String sub = artist.isBlank() ? title : (title + " — " + artist);
                            activeEvent = new BannerEvent(
                                    Mode.MEDIA,
                                    "IN RIPRODUZIONE",
                                    sub,
                                    0x22D3EE,
                                    null,
                                    true,
                                    5500L
                            );
                        }
                    }
                }

                // 2. Host World invites from Obsidian peers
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
                                    "INVITO HOST WORLD",
                                    from + " • " + addr,
                                    0xA855F7,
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
                            activeEvent = new BannerEvent(Mode.INVITE, title, sub, 0x10B981, null, false, 7000L);
                        } else if ("friend_request".equals(kind) || "friend_accept".equals(kind)) {
                            activeEvent = new BannerEvent(Mode.FRIEND, title, sub, 0xE879F9, null, false, 5000L);
                        } else if ("dm".equals(kind)) {
                            activeEvent = new BannerEvent(Mode.NOTICE, title, sub, 0x22D3EE, null, false, 5200L);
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
